// 战斗演出：小怪一秒内解决；首领进入电影机位
import * as THREE from 'three';
import { tween, Ease, wait, clock } from './render/engine.js';
import { Actor } from './render/sprites.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FXCOL = { slash: 0xff6a4a, dark: 0x9060ff, wind: 0xffe0a0, water: 0x60d0ff, fire: 0xff7a30, petal: 0xff90c0, wing: 0xffe890, eye: 0xd090ff, palm: 0xffd060 };
/** 把 total 拆成 n 份近似均匀、有起伏的伤害数字 */
function chunks(total, n) { const out = []; let left = total; for (let i = 0; i < n; i++) { const v = i === n - 1 ? left : Math.max(0, Math.round(left / (n - i) * (.85 + Math.random() * .3))); out.push(v); left -= v; } return out; }

export async function playBattle(app, ev, from) {
  const { stage, fx, eng, ui, audio } = app, o = stage.at(ev.x, ev.y), foe = ev.foe, fc = ev.fc, hero = stage.hero; if (!o?.actor) return;
  if (foe.boss) return bossBattle(app, ev, from, o);
  const a = o.actor, dx = ev.x - from.x, dz = ev.y - from.y, P = a.g.position.clone(), H = hero.g.position.clone(), chest = V(P.x, .62, P.z + .1), mine = V(H.x, .62, H.z + .1), fast = app.opt.speed;
  if (fast === 2) { audio.sfx('hit'); fx.shatter(a, [dx, dz], { max: 500, life: .7 }); stage.drop(o); stage.cells.delete(ev.y * 11 + ev.x); if (fc.loss) ui.float(`-${fc.loss}`, mine, 'hurt'); return; }
  const n = Math.min(3, fc.rounds), m = fc.loss ? Math.min(n - (fc.swift ? 0 : 1) || 1, 2) : 0, hits = chunks(foe.hp, n), takes = chunks(fc.loss, Math.max(1, m)), sp = fast ? .65 : 1;
  eng.goal.x = (P.x + H.x) * .12; eng.goal.z = .25 + (P.z + H.z) * .1; eng.goal.dist = app.home.dist * .955;
  hero.face(dx || hero.flip); a.face(-dx || (P.x > H.x ? -1 : 1));
  if (ev.used.includes('ding')) await seal(app, a);
  const clones = ev.used.includes('fen') ? await split(app, H, P) : [];
  let hp = foe.hp; ui.bar(a, 1); let taken = 0;
  const counter = async () => { if (taken >= m) return; const v = takes[taken++]; await a.lunge(-dx, -dz, .4, .07 * sp); audio.sfx('hurt'); hero.flash(0xff3020, .8, .18); hero.knock(-dx, -dz, .12, .16); fx.sparks(mine, 0xff5a40, 10, { size: .04, life: .4 }); ui.float(`-${v}`, mine, 'hurt'); eng.kick(.28); ui.hpDrop(v); await a.back(.1 * sp); };
  if (fc.swift) await counter();
  for (let i = 0; i < n; i++) {
    const last = i === n - 1; audio.sfx('whoosh'); for (const c of clones) c.lunge(c.dir.x, c.dir.z, .5, .08 * sp);
    await hero.lunge(dx, dz, .5, .075 * sp); hp -= hits[i]; ui.bar(a, Math.max(0, hp / foe.hp));
    fx.slash(chest, i % 2 ? 2.4 : -.4 + Math.random() * .5, clones.length ? 0xffd040 : 0xffe6b0, last ? 2.1 : 1.6, .2); fx.impact(chest, 0xffd080, last ? 2 : 1.4); fx.sparks(chest, 0xffc060, last ? 26 : 12, { speed: 4 }); fx.flashLight(chest, 0xffc070, last ? 46 : 22, .25);
    audio.sfx(last ? 'crit' : 'hit'); a.flash(0xffffff, 1, .14); ui.float(hits[i], chest, last ? 'crit' : 'hit'); eng.kick(last ? .62 : .34);
    clock.scale = .05; await wait(last ? .075 * sp : .035 * sp, true); clock.scale = 1;
    for (const c of clones) c.back(.1); if (last) { hero.back(.12); break; }
    a.knock(dx, dz, .14, .15 * sp); await hero.back(.09 * sp); await counter();
  }
  while (taken < m) await counter();
  for (const c of clones) { fx.shatter(c, [0, 0], { max: 220, life: .5, power: .5 }); stage.actors.delete(c); c.dispose(); }
  audio.sfx('shatter'); ui.bar(a, null); fx.shatter(a, [dx, dz], { life: 1.05, to: null }); fx.ring(P, 0xffc070, 3, .4);
  stage.drop(o); stage.cells.delete(ev.y * 11 + ev.x);
  fx.motes(P, V(H.x + dx * .5, .7, H.z + dz * .5), 0xffd060, 8 + foe.slot * 3); if (ev.gold) { ui.float(`功德 +${ev.gold}`, V(P.x, 1.15, P.z), 'gold'); wait(.4).then(() => audio.sfx('coin')); }
  if (fc.drain) { fx.motes(H, P, 0xb050ff, 16); ui.float(`吸魂 -${fc.drain}`, V(H.x, 1.2, H.z), 'hurt'); }
  eng.goal.x = app.home.x; eng.goal.z = app.home.z; eng.goal.dist = app.home.dist;
  await wait(.08 * sp);
}

async function seal(app, a) {
  const { ui, audio, fx } = app; const p = V(a.g.position.x, a.h * .55, a.g.position.z + .1); audio.sfx('ding'); ui.stamp('定', p); fx.ring(a.g.position, 0xffe070, 3.4, .5); a.bob = 0; const h = a.u.uHSL.value.y; tween(.25, k => { a.u.uHSL.value.y = h * (1 - k * .85); }); await wait(.42);
}
async function split(app, H, P) {
  const { stage, fx, audio, eng } = app; audio.sfx('fen'); const out = []; const base = Math.atan2(H.z - P.z, H.x - P.x);
  for (const d of [-1.05, 1.05]) { const x = P.x + Math.cos(base + d) * 1.05, z = P.z + Math.sin(base + d) * .95, c = new Actor('wukong', { scale: .88, glow: .6, hue: 0, sat: .8, lum: 1.15 }).at(x, z + .1); c.dir = V(P.x - x, 0, P.z - z); c.face(c.dir.x); c.pop = 0; stage.actors.add(c); eng.scene.add(c.g); tween(.2, k => { c.pop = Math.max(0, k); }, Ease.back); fx.sparks(V(x, .6, z), 0xffe9a0, 16, { speed: 2, size: .05 }); out.push(c); }
  await wait(.24); return out;
}

const BOSSFX = {
  async slash(c) { for (let i = 0; i < 3; i++) { c.fx.slash(c.mine, i * 1.1, 0xff5030, 2.8, .22); c.audio.sfx('whoosh'); await wait(.07); } },
  async dark(c) { c.fx.pillar(V(c.mine.x, 0, c.mine.z), 0x8040ff, 1.8, 6, .6); c.fx.sparks(c.mine, 0x7a50e0, 60, { speed: 5, size: .07 }); await wait(.12); },
  async wind(c) { for (let i = 0; i < 4; i++) { c.fx.ring(V(c.mine.x, i * .4, c.mine.z), 0xffd890, 3.4, .4); c.fx.sparks(c.foeP, 0xf0c880, 26, { speed: 7, to: c.mine, life: .5, size: .05 }); await wait(.05); } },
  async water(c) { for (let i = 0; i < 3; i++) { c.fx.pillar(V(c.mine.x + (i - 1) * .5, 0, c.mine.z), 0x50c0ff, .8, 4, .5); c.fx.sparks(V(c.mine.x + (i - 1) * .5, .1, c.mine.z), 0x80e0ff, 34, { up: 5, speed: 2 }); await wait(.06); } },
  async fire(c) { for (let i = 0; i < 4; i++) { const p = c.foeP.clone().lerp(c.mine, (i + 1) / 4); c.fx.pillar(V(p.x, 0, p.z), 0xff6020, 1, 3.4, .5); c.fx.sparks(V(p.x, .1, p.z), 0xff8030, 30, { up: 5, speed: 2.4 }); await wait(.055); } },
  async petal(c) { c.fx.sparks(c.foeP, 0xff80b0, 90, { speed: 8, to: c.mine, life: .6, size: .07 }); await wait(.3); },
  async wing(c) { c.fx.sparks(c.foeP, 0xffe080, 80, { speed: 9, to: c.mine, life: .45, size: .08 }); for (let i = 0; i < 2; i++) { c.fx.slash(c.mine, i ? .7 : -.7, 0xffe080, 3.2, .24); await wait(.09); } },
  async eye(c) { for (let i = 0; i < 6; i++) { c.fx.pillar(V(c.mine.x + (Math.random() - .5) * 1.6, 0, c.mine.z + (Math.random() - .5) * 1.2), i % 2 ? 0xffd060 : 0xc070ff, .5, 7, .4); await wait(.045); } },
  async palm(c) { c.audio.sfx('staff'); await c.fx.palmStrike(V(c.mine.x, 0, c.mine.z), () => { c.audio.sfx('quake'); c.onHit?.(); }); },
};

async function bossBattle(app, ev, from, o) {
  const { stage, fx, eng, ui, audio } = app, foe = ev.foe, fc = ev.fc, hero = stage.hero, a = o.actor, dx = ev.x - from.x, dz = ev.y - from.y, col = FXCOL[foe.fx];
  const P = a.g.position, H = hero.g.position, cx = (P.x + H.x) / 2, cz = (P.z + H.z) / 2, back = { ...app.home };
  ui.cinema(true); ui.hideLabels(true); audio.play(foe.final ? 'final' : 'boss'); audio.sfx('boss');
  let yaw = Math.atan2(-dz, dx), scr = 1; if (Math.abs(yaw) > 1.7) { yaw = 0; scr = -1; } if (dz) yaw *= .78;
  const rx = Math.cos(yaw), rz = -Math.sin(yaw), sgn = scr; // 画面右方向
  stage.sink(cx, cz, 6.2, 1, 1); stage.spotlight(true, o);
  const base = { h: V(-dx * .55, 0, -dz * .55), b: V(dx * .75, 0, dz * .75) };
  tween(.9, k => { hero.off.copy(base.h).multiplyScalar(k); a.off.copy(base.b).multiplyScalar(k); }, Ease.io);
  hero.face(sgn); a.face(-sgn); const P2 = { dof: eng.post.dof, tilt: eng.post.tilt }; tween(.9, k => { eng.post.tilt = P2.tilt * (1 - k * .75); eng.post.range = 3.4 - k * 1.4; }, Ease.io, true);
  const big = Math.max(0, a.h - 1.7) * 2.2, shot = (o2, d, e) => eng.moveTo({ x: cx, y: .9, z: cz, yaw, pitch: .27, dist: 8.6 + big, fov: 30, ox: 0, oy: 0, ...o2 }, d, e, true);
  await shot({ x: cx + dx * .8, z: cz + dz * .8, dist: 5.2 + big * .8, y: a.h * .5, pitch: .16, yaw: yaw + .25 * sgn }, 1.25);
  fx.ring(V(P.x + a.off.x, 0, P.z + a.off.z), col, 6, .8); fx.sparks(V(P.x + a.off.x, .2, P.z + a.off.z), col, 60, { up: 4, speed: 4 }); a.frame(1); eng.kick(.7); eng.shockAt(V(P.x + a.off.x, a.h * .5, P.z + a.off.z), .9);
  await ui.bossCard(foe, sgn > 0 ? 'l' : 'r'); a.frame(0);
  await shot({}, .8);
  const chest = () => V(P.x + a.off.x, a.h * .5, P.z + a.off.z + .1), mine = () => V(H.x + hero.off.x, .7, H.z + hero.off.z + .1);
  const back2 = async (who, b, d) => { const s = who.off.clone(); await tween(d, k => { who.off.lerpVectors(s, b, k); }, Ease.out); who.frame(0); };
  const dash = async (who, to, d) => { const s = who.off.clone(); who.frame(1); await tween(d, k => { who.off.lerpVectors(s, to, k); who.off.y = Math.sin(k * Math.PI) * .25; }, Ease.in); };
  ui.bossBars(foe, app.shownHp, foe.hp);
  if (ev.used.includes('ding')) await seal(app, a);
  const clones = []; if (ev.used.includes('fen')) { audio.sfx('fen'); for (const q of [-.9, .9]) { const c = new Actor('wukong', { scale: .9, glow: .6, lum: 1.15 }).at(H.x + base.h.x * 1.3 - rz * q, H.z + base.h.z * 1.3 + rx * q); c.face(sgn); stage.actors.add(c); eng.scene.add(c.g); clones.push(c); fx.sparks(V(c.g.position.x, .6, c.g.position.z), 0xffe9a0, 24, {}); } await wait(.3); }
  const n = Math.min(foe.final ? 7 : 5, Math.max(3, fc.rounds)), hits = chunks(foe.hp, n + 1), m = fc.loss ? Math.min(n, foe.final ? 5 : 4) : 0, takes = chunks(fc.loss, Math.max(1, m)); let hp = foe.hp, mhp = app.shownHp, t = 0;
  const counter = async () => {
    if (t >= m) return; const v = takes[t++], big = foe.fx && (t === 2 || t === m || foe.fx === 'palm' && t % 2 === 0); mhp -= v;
    const hurt = () => { hero.flash(0xff2010, .9, .25); hero.knock(-dx * .6, -dz * .6, .3, .24); ui.float(`-${v}`, mine(), 'hurt big'); ui.bossBars(foe, mhp, hp); ui.hpDrop(v); audio.sfx('hurt'); eng.kick(.75); };
    if (big) { a.frame(1); a.flash(col, .6, .3); fx.sparks(chest(), col, 40, { speed: 3 }); audio.sfx('staff'); await wait(.24); const c = { fx, audio, mine: mine(), foeP: chest(), onHit: foe.fx === 'palm' ? hurt : null }; await BOSSFX[foe.fx](c); if (foe.fx !== 'palm') { hurt(); fx.flashLight(mine(), col, 90, .4); eng.shockAt(mine(), .8, .5); } await wait(.2); a.frame(0); }
    else { await dash(a, V(-dx * .15, 0, -dz * .15), .13); fx.slash(mine(), 2 + Math.random(), col, 2.2); fx.impact(mine(), col, 2); hurt(); await wait(.06); await back2(a, base.b, .2); }
  };
  if (fc.swift) await counter();
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1; shot({ yaw: yaw + side * .16, dist: 7.6 + big - i * .22, pitch: .22 + (i % 3) * .06 }, .5, Ease.out);
    audio.sfx('whoosh'); for (const c of clones) c.lunge(dx, dz, 1.1, .12); await dash(hero, V(dx * .42, 0, dz * .42), .13); hp -= hits[i];
    const p = chest(); fx.slash(p, side * .9 + (side > 0 ? 0 : 2.6), 0xffdc90, 2.8, .22); if (i % 2) fx.slash(p, side * -.6, 0xfff4d0, 2.2, .26); fx.impact(p, 0xffc060, 2.8); fx.sparks(p, 0xffb850, 44, { speed: 6 }); fx.flashLight(p, 0xffc070, 80, .3);
    audio.sfx('hit', { k: 1.3 }); a.flash(0xffffff, 1, .16); ui.float(hits[i], p, 'crit'); ui.bossBars(foe, mhp, hp); eng.kick(.7); clock.scale = .04; await wait(.06, true); clock.scale = 1;
    a.knock(dx, dz, .1, .18); a.off.copy(base.b); for (const c of clones) c.back(.15); await back2(hero, base.h, .2); if (i < n - 1 || t < m) await counter();
  }
  while (t < m) await counter();
  // 终结：棒长万丈
  await wait(.15); hero.frame(1); audio.sfx('staff'); fx.pillar(V(H.x + hero.off.x, 0, H.z + hero.off.z), 0xffc050, 1.4, 9, .9); fx.ring(V(H.x + hero.off.x, 0, H.z + hero.off.z), 0xffd070, 5, .6);
  shot({ pitch: .1, dist: 9.6, y: 2.1, yaw: yaw + .08 }, .7, Ease.io); const s0 = hero.off.clone(); await tween(.5, k => { hero.off.lerpVectors(s0, V(dx * .3, 5.6, dz * .3), k); }, Ease.out);
  ui.shout(foe.final ? '破相' : '如意金箍棒'); clock.scale = .55;
  await fx.pillarStrike(V(P.x + a.off.x, 0, P.z + a.off.z), foe.final ? 1.4 : 1.1, async () => {
    audio.sfx('quake'); eng.post.white = .6; tween(.4, k => { eng.post.white = .6 * (1 - k); }, Ease.out, true); eng.post.radial = 1; tween(.6, k => { eng.post.radial = 1 - k; }, Ease.out, true);
    ui.float(hits[n], V(P.x + a.off.x, 1.8, P.z + a.off.z), 'crit huge'); ui.bossBars(foe, mhp, 0); clock.scale = .16; a.flash(0xffffff, 1, .2); fx.shatter(a, [dx * .4, dz * .4], { max: foe.final ? 3600 : 2600, power: 1.7, life: 2.1 }); audio.sfx('shatter'); a.pop = 0; tween(1.4, k => { clock.scale = .16 + k * .84; }, Ease.in, true);
  });
  clock.scale = 1; stage.drop(o); stage.cells.delete(ev.y * 11 + ev.x);
  for (const c of clones) { fx.shatter(c, [0, 0], { max: 300, life: .6, power: .5 }); stage.actors.delete(c); c.dispose(); }
  hero.frame(0); const top = hero.off.clone(); await tween(.32, k => { hero.off.lerpVectors(top, V(0, 0, 0), k); hero.off.y = top.y * (1 - k * k); }, Ease.lin); hero.off.set(0, 0, 0); fx.ring(H, 0xffe0a0, 3, .4); eng.kick(.35);
  shot({ x: H.x, z: H.z, y: .8, dist: 5, pitch: .2, yaw: yaw * .6 }, 1.1);
  ui.bossBars(null); await ui.bossDefeat(foe);
  tween(.8, k => { eng.post.tilt = P2.tilt * (.25 + .75 * k); eng.post.range = 2 + 1.4 * k; }, Ease.io, true); stage.sink(cx, cz, 6.2, 0, .9); stage.spotlight(false); eng.locked = false; await eng.moveTo(back, 1, Ease.io, true); ui.cinema(false); ui.hideLabels(false)
}

/** 六耳猕猴：你打多重，他还多重。打不赢，只能放下。返回 'wu' 或 'mi' */
export async function sixEar(app, script) {
  const { stage, fx, eng, ui, audio } = app, hero = stage.hero, H = hero.g.position; ui.cinema(true); ui.hideLabels(true); audio.play('mind');
  const a = new Actor('sixear', { scale: 1, glow: .5 }).at(H.x + 1.9, H.z); a.face(-1); a.pop = 0; stage.actors.add(a); eng.scene.add(a.g); hero.face(1);
  const cx = H.x + .95, cz = H.z, shot = (o, d, e) => eng.moveTo({ x: cx, y: .85, z: cz, yaw: 0, pitch: .2, dist: 7, fov: 30, ox: 0, oy: 0, ...o }, d, e, true);
  stage.sink(cx, cz, 6.5, 1, 1.2); stage.spotlight(true); tween(1, k => { eng.post.sat = 1.05 - k * .5; }, Ease.io, true); await shot({ dist: 8.4 }, 1.4);
  fx.sparks(V(a.g.position.x, .8, a.g.position.z), 0x9060ff, 120, { speed: 5, life: 1 }); audio.sfx('boss'); eng.kick(.9); await tween(.5, k => { a.pop = k; }, Ease.back);
  let pow = 1, i = 0;
  await ui.line('六耳猕猴', script.lines[0], 'sixear');
  for (;;) {
    const pick = await ui.choose(i < 1 ? ['举棒'] : ['再打一棒', '放下金箍棒']);
    if (i >= 1 && pick === 1) break;
    i++; if (i >= 7) {
      eng.post.sat = 1.05; audio.sfx('quake'); await fx.pillarStrike(V(a.g.position.x, 0, a.g.position.z), 1.3, () => { fx.shatter(a, [1, 0], { max: 2600, power: 1.6, life: 2 }); a.pop = 0; eng.post.white = .8; tween(.6, k => { eng.post.white = .8 * (1 - k); }); }); stage.actors.delete(a); a.dispose(); await wait(.8); return 'mi';
    }
    pow = 1 + i * .25; audio.sfx('whoosh'); shot({ yaw: (i % 2 ? .2 : -.2), dist: 7 - i * .3 }, .3, Ease.out);
    hero.frame(1); a.frame(1); await tween(.14, k => { hero.off.x = .62 * k; a.off.x = -.62 * k; }, Ease.in); const mid = V(cx, .8, cz + .1);
    fx.impact(mid, 0xffffff, 3 * pow); fx.slash(mid, .8, 0xffd080, 3); fx.slash(mid, 3.9, 0xa070ff, 3); fx.sparks(mid, 0xffd080, 50 * pow | 0, { speed: 7 }); fx.sparks(mid, 0x9060ff, 50 * pow | 0, { speed: 7 }); audio.sfx('crit'); eng.kick(.8 * pow); eng.shockAt(mid, pow, .6); clock.scale = .05; await wait(.1, true); clock.scale = 1;
    const v = Math.max(1, Math.floor(app.shownHp * .5)); ui.float(`-${v}`, V(H.x, 1.3, H.z), 'hurt big'); ui.float(`-${v}`, V(a.g.position.x, 1.3, a.g.position.z), 'hurt big'); ui.hpDrop(v); hero.flash(0xff3020, .8); a.flash(0xff3020, .8);
    await tween(.3, k => { hero.off.x = .62 * (1 - k); a.off.x = -.62 * (1 - k); }, Ease.out); hero.frame(0); a.frame(0); await ui.line('六耳猕猴', script.lines[Math.min(i, script.lines.length - 1)], 'sixear');
  }
  // 放下
  audio.play(null); audio.duck(0); await wait(.4); audio.sfx('staffdrop'); const st = fx.staff(); st.visible = true; st.scale.set(.09, .13, .09); hero.frames[0] = 'wukongx0'; hero.frame(0); await tween(.5, k => { st.position.set(H.x + .35, .8 - k * .72, H.z + .4); st.rotation.set(0, .3, Math.PI / 2 * Math.min(1, k * 1.05)); }, Ease.in); await ui.line('', script.letgo);
  audio.duck(1); audio.play('end'); await shot({ dist: 6, yaw: 0 }, 1.6); tween(2.4, k => { eng.post.sat = .55 + k * .55; a.u.uHSL.value.y = 1; }, Ease.io, true);
  await tween(1.5, k => { a.off.x = -1.5 * k; a.u.uGlow.value = .5 + k; }, Ease.io); fx.pillar(V(H.x, 0, H.z), 0xffe0a0, 2.2, 12, 2.2); fx.shatter(a, [0, 0], { max: 2200, power: .7, life: 1.8, to: V(H.x, .8, H.z) }); a.pop = 0; audio.sfx('relic'); await wait(1.7); hero.flash(0xffe0a0, .9, .8); fx.ring(H, 0xffe0a0, 9, 1.2); stage.actors.delete(a); a.dispose(); await wait(1); st.visible = false; hero.frames[0] = 'wukong0'; return 'wu';
}
