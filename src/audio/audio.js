// 合成民乐：古筝/琵琶（Karplus-Strong 拨弦）、箫、二胡、编钟、大鼓。旋律为手写简谱，不依赖任何音频文件。
const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
let ctx, out, music, sfxBus, rev, mSend, sSend, noiseBuf, timer = null;
const vol = { music: .7, sfx: .8 };
let duckV = 1, cur = null, next = 0, step = 0, loopN = 0, gen = 0;
const hz = m => 440 * 2 ** ((m - 69) / 12), rnd = (a = 1, b = 0) => b + Math.random() * (a - b);

// 简谱：数字为音级，' 高八度，, 低八度，_ 半拍，. 附点，- 延长，0 休止
const SONGS = {
  title: { do: 65, bpm: 58, lead: 'xiao', second: 'zheng', arp: 'slow', pad: .5, perc: 'gong', m: "6, 1 2 3 | 5. 3_ 2 - | 3 5 6 1' | 6 - - - | 1' 6 5 3 | 2. 3_ 5 - | 3 2 1 6, | 6, - - - | 3 5 6 1' | 2'. 1'_ 6 - | 5 6 5 3 | 2 - - - | 3 5 3 2 | 1. 2_ 6, - | 1 2 3 2 | 6, - - -" },
  r0: { do: 67, bpm: 86, lead: 'zheng', second: 'xiao', arp: 'walk', pad: .3, perc: 'wood', m: "6, 6,_ 1_ 2 3 | 5 5_ 6_ 5 3 | 2 3_ 5_ 3 2 | 1_ 2_ 1_ 6,_ 6, - | 3 3_ 5_ 6 1' | 1' 6_ 5_ 6 - | 5 6_ 5_ 3 2 | 3_ 2_ 1_ 6,_ 6, - | 6 6_ 1'_ 6 5 | 3_ 5_ 6 5 - | 3 5_ 3_ 2 1 | 2 - - - | 3 2_ 3_ 5 6 | 5_ 3_ 2 3 - | 1 2_ 3_ 2 1 | 6, - - -" },
  r1: { do: 62, bpm: 62, lead: 'xiao', second: 'bell', arp: 'slow', pad: .55, perc: 'temple', m: "3 - 6 - | 5_ 6_ 5 3 - | 2 - 3 5 | 2 - - - | 1 - 2 - | 3_ 5_ 3 2 1 | 6, - 1 2 | 6, - - - | 6 - 1' - | 6_ 5_ 6 3 - | 5 - 3 2 | 3 - - - | 2 - 5 3 | 2_ 1_ 2 6, - | 1 - 2 1 | 6, - - -" },
  r2: { do: 60, bpm: 98, lead: 'erhu', second: 'pipa', arp: 'ride', pad: .3, perc: 'caravan', m: "6 6_ 7_ 1' 7 | 6_ 5_ 3 3 - | 6_ 7_ 1'_ 2'_ 3' 2' | 1'_ 7_ 6 6 - | 3' 2'_ 1'_ 7 6 | 5_ 6_ 5_ 3_ 2 3 | 6, 1_ 2_ 3 5 | 6 - - - | 3 3_ 5_ 6 5 | 3_ 2_ 1 2 - | 3 5_ 6_ 7 1' | 7 - - - | 6 1'_ 7_ 6 5 | 3_ 5_ 6 3 - | 2 3_ 2_ 1 7, | 6, - - -" },
  r3: { do: 64, bpm: 60, lead: 'bell', second: 'xiao', arp: 'water', pad: .6, perc: 'none', m: "1' - 6 5 | 6 - - 3 | 5 - 3 2 | 3 - - - | 2 - 3 5 | 6 - 5 3 | 2 - 1 6, | 1 - - - | 6 - 5 3 | 5 - - 6 | 1' - 2' 1' | 6 - - - | 5 - 6 3 | 2 - 3 1 | 2 - 1 6, | 6, - - -" },
  r4: { do: 60, bpm: 124, lead: 'pipa', second: 'erhu', arp: 'drive', pad: .35, perc: 'war', m: "6_ 6_ 6_ 1'_ 6 5 | 3_ 3_ 5_ 3_ 2 1 | 6,_ 1_ 2_ 3_ 5 3 | 6 - 6 - | 6_ 6_ 1'_ 2'_ 3' 2' | 1'_ 6_ 5_ 3_ 5 6 | 3_ 5_ 3_ 2_ 1 2 | 6, - 6, - | 3' 3'_ 2'_ 1' 6 | 2' 2'_ 1'_ 6 5 | 3_ 5_ 6_ 1'_ 6_ 5_ 3 | 5 - - - | 6_ 5_ 6_ 1'_ 2' 1' | 6_ 5_ 3_ 2_ 3 5 | 6_ 5_ 3_ 2_ 1_ 2_ 1_ 7,_ | 6, - - -" },
  r5: { do: 65, bpm: 78, lead: 'xiao', second: 'zheng', arp: 'walk', pad: .5, perc: 'soft', m: "3. 5_ 6 5 | 3_ 2_ 1 2 - | 3 5_ 6_ 1' 6 | 5 - - - | 6 1'_ 6_ 5 3 | 2_ 3_ 5 3 - | 2 3_ 2_ 1 6, | 1 - - - | 5. 6_ 1' 2' | 3'_ 2'_ 1' 6 - | 5 6_ 5_ 3 5 | 2 - - - | 3 5_ 3_ 2 1 | 6,_ 1_ 2 3 - | 2_ 3_ 2_ 1_ 6, 5, | 1 - - -" },
  r6: { do: 57, bpm: 58, lead: 'erhu', second: 'bell', arp: 'slow', pad: .7, perc: 'doom', m: "6, - - 7, | 1 - 7, 6, | 3 - - 2 | 1 - 7, - | 6, - 1 3 | 6 - 5 3 | 4 - 3 2 | 3 - - - | 6 - - 5 | 4 - 3 1 | 2 - 1 7, | 3 - - - | 6, 1 3 6 | 5 - 4 3 | 2 - 7, - | 6, - - -" },
  r7: { do: 62, bpm: 100, lead: 'pipa', second: 'bell', arp: 'spider', pad: .45, perc: 'tick', m: "3_ 4_ 3_ 1_ 7, 1 | 3 - 4 3 | 6_ 5_ 4_ 3_ 4 3 | 1 - 7, - | 3_ 4_ 6_ 7_ 1' 7 | 6_ 4_ 3 4 - | 3_ 1_ 7,_ 1_ 3 4 | 3 - - - | 6 6_ 7_ 1' 6 | 4_ 6_ 4_ 3_ 1 3 | 7, 1_ 3_ 4 6 | 7 - 6 - | 1' 7_ 6_ 4 3 | 4_ 3_ 1_ 7,_ 1 - | 7,_ 1_ 3_ 4_ 3 1 | 6, - - -" },
  r8: { do: 64, bpm: 66, lead: 'zheng', second: 'xiao', arp: 'water', pad: .8, perc: 'gong', m: "5, - 1 2 | 3 - 5 3 | 2 - 3 2 | 1 - - - | 3 - 5 6 | 1' - 6 5 | 6 - 5 3 | 5 - - - | 6 - 1' 6 | 5 - 3 2 | 3 5 2 3 | 1 - - - | 1' - 2' 1' | 6 - 5 6 | 5 3 2 3 | 1 - - -" },
  boss: { do: 60, bpm: 140, lead: 'pipa', second: 'erhu', arp: 'drive', pad: .5, perc: 'war', m: "6_ 6_ 0_ 6_ 5_ 6_ 1' | 6_ 6_ 0_ 5_ 3_ 2_ 3 | 6_ 6_ 0_ 6_ 5_ 6_ 2' | 1'_ 6_ 5_ 3_ 6 - | 3'_ 3'_ 2'_ 1'_ 2' 6 | 1'_ 1'_ 6_ 5_ 6 3 | 2_ 3_ 5_ 6_ 1'_ 6_ 5_ 3_ | 6 - 6 0 | 6, 0_ 6,_ 1 2 | 3 0_ 3_ 5 3 | 6 0_ 6_ 1' 6 | 2' - 1' 6 | 3'_ 2'_ 1'_ 6_ 2'_ 1'_ 6_ 5_ | 1'_ 6_ 5_ 3_ 6_ 5_ 3_ 2_ | 3_ 5_ 6_ 1'_ 2'_ 1'_ 2'_ 3'_ | 6 - 6 0" },
  final: { do: 62, bpm: 104, lead: 'erhu', second: 'pipa', arp: 'drive', pad: .95, perc: 'war', m: "6, 1 2 3 | 5. 3_ 2 - | 3 5 6 1' | 6 - - - | 1' 6 5 3 | 2. 3_ 5 - | 3 2 1 6, | 6, - - - | 3' - 2' 1' | 6 - 1' 2' | 3'_ 2'_ 1'_ 6_ 5 6 | 3 - - - | 6 1' 2' 3' | 5'. 3'_ 2' - | 1' 6 5 3 | 6 - - -" },
  mind: { do: 62, bpm: 50, lead: 'xiao', second: 'bell', arp: 'slow', pad: .8, perc: 'doom', m: "6, - 1 - | 2 - 3 - | 5 - 3 2 | 6, - - - | 0 - - - | 6 - 5 - | 3 - 2 1 | 6, - - -" },
  end: { do: 65, bpm: 72, lead: 'erhu', second: 'zheng', arp: 'water', pad: .8, perc: 'soft', m: "1 2 3 5 | 6. 5_ 3 - | 5 6 1' 2' | 1' - - - | 3' 1' 6 5 | 3. 5_ 6 - | 5 3 2 1 | 1 - - - | 5 6 1' 3' | 2'. 1'_ 6 - | 1' 6 5 3 | 5 - - - | 3 5 6 1' | 5. 3_ 2 - | 3 2 6, 1 | 1 - - -" },
};
const DEG = [0, 0, 2, 4, 5, 7, 9, 11], PENT = [0, 2, 4, 7, 9];
function parse(song) {
  const ev = []; let beat = 0; const bars = song.m.split('|');
  bars.forEach(b => { for (const tk of b.trim().split(/\s+/)) { if (tk === '-') { if (ev.length) ev[ev.length - 1].len += 1; beat += 1; continue; } let len = 1; if (tk.includes('_')) len = .5; if (tk.includes('.')) len = 1.5; const d = +tk[0]; const oct = (tk.match(/'/g) || []).length - (tk.match(/,/g) || []).length; ev.push({ beat, len, n: d ? song.do + DEG[d] + oct * 12 : null, d }); beat += len; } });
  const chord = bars.map((_, i) => { const s = ev.filter(e => e.beat >= i * 4 && e.beat < i * 4 + 4 && e.d).sort((a, b) => b.len - a.len)[0]; return s ? { 1: 1, 2: 2, 3: 6, 4: 2, 5: 5, 6: 6, 7: 3 }[s.d] : 6; });
  return { ev, beats: bars.length * 4, chord };
}
const cache = {};

function init() {
  if (ctx || !AC) return !!ctx; ctx = new AC();
  out = ctx.createGain(); out.gain.value = .9; const c = ctx.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 3.5; c.attack.value = .004; c.release.value = .22; out.connect(c).connect(ctx.destination);
  music = ctx.createGain(); music.gain.value = 0; music.connect(out); sfxBus = ctx.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(out);
  const L = ctx.sampleRate * 3.2 | 0, ir = ctx.createBuffer(2, L, ctx.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < L; i++) { const e = (1 - i / L) ** 3.2; lp += (Math.random() * 2 - 1 - lp) * (.25 + .6 * (1 - i / L)); d[i] = lp * e; } }
  rev = ctx.createConvolver(); rev.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 1.1; rev.connect(rg).connect(out);
  mSend = ctx.createGain(); mSend.gain.value = .42; music.connect(mSend).connect(rev); sSend = ctx.createGain(); sSend.gain.value = .2; sfxBus.connect(sSend).connect(rev);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const n = noiseBuf.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1; return true;
}
const strings = new Map();
function pluckBuf(m, kind) {
  const id = kind + m; if (strings.has(id)) return strings.get(id);
  const sr = ctx.sampleRate, f = hz(m), N = Math.max(2, Math.round(sr / f)), dur = kind === 'pipa' ? .9 : 2.6, len = sr * dur | 0, b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0), ring = new Float32Array(N); let lp = 0;
  const bright = kind === 'pipa' ? .85 : .55, pos = Math.floor(N * (kind === 'pipa' ? .12 : .2)); for (let i = 0; i < N; i++) { lp += (Math.random() * 2 - 1 - lp) * bright; ring[i] = lp; } const cp = ring.slice(); for (let i = 0; i < N; i++) ring[i] = cp[i] - cp[(i + pos) % N] * .9;
  const damp = kind === 'pipa' ? .989 : .9965 - Math.max(0, m - 60) * .00006, mixv = kind === 'pipa' ? .32 : .5; let p = 0; for (let i = 0; i < len; i++) { const q = (p + 1) % N, y = ring[p]; ring[p] = damp * (ring[p] * (1 - mixv) + ring[q] * mixv); d[i] = y * Math.min(1, i / 30) * Math.min(1, (len - i) / 2000); p = q; }
  strings.set(id, b); return b;
}
function env(g, t, a, peak, d, end = .0001) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(end, t + d); }
function pluck(t, m, g = .3, kind = 'zheng', bus = music, pan = 0, bend = 0) { const s = ctx.createBufferSource(); s.buffer = pluckBuf(Math.round(m), kind); const a = ctx.createGain(); a.gain.value = g; if (bend) { s.playbackRate.setValueAtTime(2 ** (-bend / 12), t); s.playbackRate.linearRampToValueAtTime(1, t + .13); } let n = s.connect(a); if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n = n.connect(p); } n.connect(bus); s.start(t); }
function xiao(t, m, len, g = .13, bus = music) {
  const f = hz(m), a = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 4.8; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .009, t + Math.min(.5, len * .6)); v.connect(vg);
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .09); a.gain.linearRampToValueAtTime(g * .75, t + len * .7); a.gain.linearRampToValueAtTime(0, t + len + .12);
  for (const [k, q] of [[1, 1], [2, .22], [3, .1], [4, .03]]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(f * k * .985, t); o.frequency.linearRampToValueAtTime(f * k, t + .07); og.gain.value = q; vg.connect(o.frequency); o.connect(og).connect(a); o.start(t); o.stop(t + len + .2); }
  const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain(); n.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 3; ng.gain.value = .16; n.connect(bp).connect(ng).connect(a); n.start(t, Math.random()); n.stop(t + len + .2); v.start(t); v.stop(t + len + .2); a.connect(bus);
}
let lastE = 0;
function erhu(t, m, len, g = .1, bus = music) {
  const f = hz(m), o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), pk = ctx.createBiquadFilter(), a = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain(); o.type = 'sawtooth'; const from = lastE && Math.abs(lastE - m) < 6 ? hz(lastE) : f * .97; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(f, t + .08); lastE = m;
  lp.type = 'lowpass'; lp.frequency.value = Math.min(4200, f * 5); lp.Q.value = .8; pk.type = 'peaking'; pk.frequency.value = 1100; pk.gain.value = 7; pk.Q.value = 1.4; v.frequency.value = 5.6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .011, t + Math.min(.4, len * .5)); v.connect(vg).connect(o.frequency);
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .07); a.gain.linearRampToValueAtTime(g * .8, t + len * .8); a.gain.linearRampToValueAtTime(0, t + len + .07); o.connect(lp).connect(pk).connect(a).connect(bus); o.start(t); v.start(t); o.stop(t + len + .1); v.stop(t + len + .1);
}
function bell(t, m, g = .1, dur = 2.6, bus = music) { const f = hz(m); for (const [k, q, d] of [[1, 1, 1], [2.01, .45, .7], [2.76, .3, .45], [5.4, .16, .22]]) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = f * k; env(a, t, .004, g * q, dur * d); o.connect(a).connect(bus); o.start(t); o.stop(t + dur * d + .05); } }
function noise(t, dur, g, f, type = 'bandpass', q = 1, bus = music, f2 = 0) { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur); b.Q.value = q; env(a, t, .003, g, dur); s.connect(b).connect(a).connect(bus); s.start(t, Math.random()); s.stop(t + dur + .03); }
function drum(t, g = .6, f = 95, dur = .55, bus = music) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f * .55, t + .16); env(a, t, .003, g, dur); o.connect(a).connect(bus); o.start(t); o.stop(t + dur + .03); noise(t, .05, g * .25, 900, 'lowpass', .7, bus); }
const wood = (t, g = .14, f = 900, bus = music) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .8, t + .05); env(a, t, .002, g, .09); o.connect(a).connect(bus); o.start(t); o.stop(t + .12); };
function gong(t, g = .3, m = 40, bus = music) { for (const [k, q] of [[1, 1], [1.41, .6], [1.93, .5], [2.63, .4], [3.4, .3], [4.71, .2]]) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.setValueAtTime(hz(m) * k * 1.02, t); o.frequency.linearRampToValueAtTime(hz(m) * k, t + .4); env(a, t, .01 + k * .02, g * q * .5, 4.2 / Math.sqrt(k)); o.connect(a).connect(bus); o.start(t); o.stop(t + 4.4); } noise(t, 1.6, g * .14, 2600, 'bandpass', .6, bus, 900); }
function pad(t, ms, len, g) { for (const m of ms) for (const d of [-6, 6]) { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), a = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = d; f.type = 'lowpass'; f.frequency.setValueAtTime(320, t); f.frequency.linearRampToValueAtTime(760, t + len * .5); f.frequency.linearRampToValueAtTime(320, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + len * .35); a.gain.linearRampToValueAtTime(0, t + len * 1.15); o.connect(f).connect(a).connect(music); o.start(t); o.stop(t + len * 1.2); } }

function play(inst, t, m, len, k = 1) { if (inst === 'zheng') { pluck(t, m, .42 * k, 'zheng', music, -.15, Math.random() < .22 ? 2 : 0); if (len >= 2) for (let i = 1; i < 5; i++) pluck(t + len * .5 + i * .07, m, .1 * k * (1 - i * .15), 'zheng', music, .2); } else if (inst === 'pipa') { pluck(t, m, .5 * k, 'pipa', music, .15); if (len >= 1.4) for (let i = 1; i < len * 6; i++) pluck(t + i * .085, m, .22 * k * (1 - i / (len * 8)), 'pipa', music, .15); } else if (inst === 'xiao') xiao(t, m + 12 * (m < 64), len * .95, .15 * k); else if (inst === 'erhu') erhu(t, m, len * .96, .1 * k); else bell(t, m + 12 * (m < 66), .12 * k, 2.4); }
const PERC = { // 每 16 分音符一格
  none: () => {}, gong: (t, s, b) => { if (s === 0 && b % 4 === 0) gong(t, .16); if (s === 8 && b % 2) drum(t, .16, 70); }, wood: (t, s, b) => { if (s % 8 === 0) drum(t, s ? .13 : .22, 85, .4); if (s === 4 || s === 12 || (s === 14 && b % 2)) wood(t, .07, s === 14 ? 1150 : 880); }, temple: (t, s, b) => { if (s % 8 === 0) wood(t, .09, 420); if (s === 0 && b % 4 === 0) bell(t, 50, .14, 5); }, caravan: (t, s) => { if ([0, 6, 8].includes(s)) drum(t, s ? .15 : .28, 88, .35); if (s % 2 === 0) noise(t, .04, s % 4 ? .022 : .035, 7000, 'highpass'); if (s === 4 || s === 12) wood(t, .05, 1300); }, war: (t, s, b) => { if ([0, 3, 6, 8, 11, 14].includes(s)) drum(t, s % 8 ? .3 : .5, 82, .42); if (s === 4 || s === 12) noise(t, .13, .1, 1900, 'bandpass', .8); if (s === 0 && b % 8 === 0) gong(t, .22, 38); if (b % 4 === 3 && s > 11) drum(t, .2 + s * .015, 130, .2); }, soft: (t, s) => { if (s === 0) drum(t, .14, 78, .5); if (s === 8) wood(t, .035, 1000); }, doom: (t, s, b) => { if (s === 0) drum(t, .42, 58, 1.1); if (s === 3) drum(t, .2, 56, .8); if (s === 0 && b % 4 === 2) gong(t, .13, 33); }, tick: (t, s, b) => { if (s % 3 === 0) wood(t, .04, 1500 + s * 40); if (s === 0 || s === 10) drum(t, .22, 90, .3); if (s === 7 && b % 2) wood(t, .05, 620); },
};
const ARP = { slow: [0, null, null, null, 2, null, null, null, 4, null, null, null, 3, null, null, null], walk: [0, null, 2, null, 3, null, 4, null, 2, null, 3, null, 5, null, 3, null], ride: [0, null, null, 2, 3, null, 2, null, 0, null, null, 2, 4, null, 3, null], water: [0, 2, 3, 4, 5, 4, 3, 2, 0, 2, 3, 5, 7, 5, 3, 2], drive: [0, 0, null, 0, 3, null, 0, 0, 0, 0, null, 0, 4, null, 3, 2], spider: [0, null, 5, null, null, 4, null, 2, null, 5, null, 0, null, 3, null, null] };

function tick() {
  if (!cur) return; const S = cur.song, P = cur.parsed, q = 60 / S.bpm / 4; if (next < ctx.currentTime - .4) next = ctx.currentTime + .05;
  while (next < ctx.currentTime + .18) {
    const s16 = step % 16, bar = Math.floor(step / 16) % P.chord.length, beat = (step % (P.beats * 4)) / 4, t = next, q4 = q * 4; if (step && step % (P.beats * 4) === 0) loopN++;
    const swap = loopN % 3 === 1, quiet = loopN % 4 === 3 && bar < 8;
    for (const e of P.ev) if (e.n && Math.abs(e.beat - beat) < .01) { play(swap ? S.second : S.lead, t + rnd(.012), e.n, e.len * q4, quiet ? .55 : 1); if (loopN % 3 === 2 && e.len >= 1) play(S.second, t + .02, e.n - (S.second === 'bell' ? 0 : 12), e.len * q4, .5); }
    const root = S.do + DEG[P.chord[bar]] - 12, a = ARP[S.arp][s16];
    if (a != null) { const base = PENT.map(x => x), i0 = PENT.indexOf((DEG[P.chord[bar]]) % 12), k = (i0 < 0 ? 0 : i0) + a, m = S.do - 12 + base[k % 5] + 12 * Math.floor(k / 5); pluck(t + rnd(.01), m, S.arp === 'drive' ? .2 : .17, S.arp === 'drive' || S.arp === 'spider' ? 'pipa' : 'zheng', music, Math.sin(k) * .5); }
    if (s16 === 0) { pluck(t, root - 12, .42, 'zheng'); pad(t, [root, root + 7, root + 12], q * 16, .011 * S.pad); }
    if (!quiet) PERC[S.perc](t, s16, bar); next += q; step++;
  }
}
const setG = (n, v, s = .3) => n && n.gain.setTargetAtTime(v, ctx.currentTime, s);

export const audio = {
  unlock() { if (!init()) return; if (ctx.state === 'suspended') ctx.resume(); if (this.want) this.play(this.want); },
  play(key) {
    this.want = key; if (!ctx || ctx.state === 'suspended' && !this.want) return; if (cur?.key === key) return; const id = ++gen; setG(music, 0, .22);
    setTimeout(() => { if (id !== gen) return; const song = SONGS[key]; if (!song) return; cur = { key, song, parsed: cache[key] ||= parse(song) }; step = 0; loopN = 0; next = ctx.currentTime + .08; lastE = 0; setG(music, vol.music * duckV, .35); if (!timer) timer = setInterval(tick, 40); }, cur ? 520 : 10);
  },
  duck(v) { duckV = v; if (ctx) setG(music, vol.music * v, .25); },
  set(k, v) { vol[k] = v; if (!ctx) return; if (k === 'music') setG(music, v * duckV, .1); else setG(sfxBus, v, .05); }, vol,
  sfx(name, o = {}) {
    if (!ctx || ctx.state !== 'running' || !vol.sfx) return; const t = ctx.currentTime + .001, B = sfxBus;
    const run = (ms, gap, g = .3, k = 'zheng') => ms.forEach((m, i) => pluck(t + i * gap, m, g, k, B));
    switch (name) {
      case 'step': noise(t, .05, .055, rnd(700, 420), 'bandpass', 1.4, B); break;
      case 'bump': drum(t, .16, 120, .12, B); break;
      case 'deny': wood(t, .16, 300, B); wood(t + .09, .13, 240, B); break;
      case 'whoosh': noise(t, .2, .2, 500, 'bandpass', 1.2, B, 2600); break;
      case 'hit': { const k = o.k || 1; noise(t, .13, .42 * k, 2400, 'bandpass', .7, B, 500); drum(t, .5 * k, 130, .2, B); bell(t, rnd(92, 86), .05 * k, .35, B); break; }
      case 'crit': noise(t, .3, .6, 3400, 'bandpass', .6, B, 300); drum(t, .9, 95, .5, B); bell(t, 88, .1, .9, B); bell(t + .01, 95, .06, .7, B); break;
      case 'hurt': noise(t, .12, .24, 700, 'lowpass', .8, B); drum(t, .32, 150, .16, B); break;
      case 'shatter': for (let i = 0; i < 12; i++) { noise(t + i * .026 + rnd(.02), .06, .13 * (1 - i / 14), rnd(5200, 1500), 'bandpass', 5, B); } drum(t, .4, 90, .3, B); break;
      case 'coin': bell(t, 91, .05, .4, B); bell(t + .06, 96, .05, .5, B); break;
      case 'key': run([79, 84, 91], .05, .3, 'pipa'); break;
      case 'gem': run([72, 76, 79, 84], .045, .3); bell(t + .16, 96, .06, .8, B); break;
      case 'heal': run([67, 72, 74, 79], .07, .26); xiao(t, 79, .4, .05, B); break;
      case 'relic': run([60, 64, 67, 72, 76, 79, 84], .07, .3); bell(t + .5, 84, .16, 3, B); gong(t + .45, .14, 48, B); break;
      case 'level': run([67, 69, 72, 74, 79, 84], .06, .34, 'pipa'); gong(t + .3, .1, 50, B); break;
      case 'door': noise(t, .4, .2, 260, 'lowpass', 2, B, 120); wood(t, .2, 520, B); wood(t + .12, .16, 400, B); break;
      case 'gate': noise(t, 1.1, .3, 180, 'lowpass', 1, B, 80); gong(t, .2, 44, B); break;
      case 'break': noise(t, .5, .55, 900, 'lowpass', .7, B, 120); drum(t, .8, 70, .5, B); for (let i = 0; i < 7; i++) noise(t + .06 + i * .05, .05, .12, rnd(2600, 700), 'bandpass', 4, B); break;
      case 'secret': run([64, 71, 76, 83], .1, .24); break;
      case 'stairs': run([60, 62, 67, 69, 72, 74, 79, 81], .055, .24); noise(t, .9, .1, 400, 'bandpass', .8, B, 2400); break;
      case 'cloud': noise(t, 1, .2, 300, 'bandpass', .7, B, 3000); run([72, 74, 79, 81, 84, 86], .06, .2); break;
      case 'warp': for (let i = 0; i < 9; i++) bell(t + i * .035, 72 + i * 2.4, .04, .4, B); break;
      case 'wind': noise(t, .45, .16, 600, 'bandpass', 1.6, B, 1600); break;
      case 'lava': noise(t, .3, .2, 3000, 'highpass', .6, B); drum(t, .15, 160, .1, B); break;
      case 'crumble': for (let i = 0; i < 5; i++) noise(t + i * .05, .07, .16, rnd(800, 300), 'bandpass', 3, B); break;
      case 'sink': noise(t, .7, .25, 500, 'lowpass', 1, B, 90); break;
      case 'web': noise(t, .18, .12, 4200, 'bandpass', 3, B, 1200); break;
      case 'lamp': bell(t, 72, .1, 2, B); bell(t + .1, 79, .08, 2, B); noise(t, .5, .1, 800, 'bandpass', 1, B, 2200); break;
      case 'arm': pluck(t, 79, .3, 'pipa', B); bell(t, 91, .04, .5, B); break;
      case 'ding': bell(t, 60, .2, 2.4, B); gong(t, .24, 52, B); break;
      case 'fen': for (let i = 0; i < 6; i++) noise(t + i * .05, .1, .1, 900 + i * 500, 'bandpass', 2, B); break;
      case 'staff': noise(t, .32, .3, 200, 'bandpass', .8, B, 1800); break;
      case 'quake': drum(t, .8, 52, 1.4, B); drum(t + .02, .55, 90, .5, B); noise(t, 1.3, .4, 500, 'lowpass', .6, B, 60); gong(t, .4, 36, B); break;
      case 'boss': gong(t, .5, 38, B); drum(t, .8, 56, 1.4, B); drum(t + .42, .5, 56, 1, B); break;
      case 'title': gong(t, .34, 43, B); break;
      case 'page': noise(t, .16, .07, 2600, 'bandpass', 1, B, 900); break;
      case 'ui': wood(t, .06, 1100, B); break;
      case 'undo': run([79, 74, 69], .05, .2, 'pipa'); noise(t, .25, .08, 2400, 'bandpass', 1, B, 500); break;
      case 'staffdrop': bell(t, 76, .22, 3, B); bell(t + .28, 76, .12, 2, B); bell(t + .45, 76, .07, 1.6, B); noise(t, .1, .2, 2800, 'bandpass', 1, B); break;
      case 'voice': wood(t, .02, rnd(520, 420), B); break;
    }
  },
};
