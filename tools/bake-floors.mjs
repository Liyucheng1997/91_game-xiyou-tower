// 烘焙 81 层地图与九域数值 → src/gen/floors.js。运行：npm run floors
import fs from 'node:fs';
import { AUTHORED, generate, check } from './floorgen.mjs';
import { play } from './sim.mjs';
import { Game, freshState } from '../src/core/game.js';
import { SPECIES, NPCS, EVENTS, regionOf, BOSSES, ELITES } from '../src/data/world.js';

const G = 1.6, TRIES = +process.env.TRIES || 2600, HPR = 14, A0 = 48, D0 = 30, P0 = 100;
const find = (rows, c) => { for (let y = 0; y < 11; y++) { const x = rows[y].indexOf(c); if (x >= 0) return [x, y]; } };

function maps(salt) {
  const out = []; let S = [5, 10];
  for (let f = 1; f <= 81; f++) {
    if (AUTHORED[f]) { const m = AUTHORED[f]; if (!check(m, f)) throw new Error(`手绘层 ${f} 不合法：${m.bad}`); const at = find(m.rows, 'S'); if (`${at}` !== `${S}`) throw new Error(`第 ${f} 层入口 ${at} 与上层出口 ${S} 不衔接`); out.push({ ...m }); S = find(m.rows, 'E'); continue; }
    const target = AUTHORED[f + 1] ? find(AUTHORED[f + 1].rows, 'S') : null; let best = null;
    for (let k = 1; k <= TRIES || (!best && k < 40000); k++) { const m = generate(f, S, target, k * 7919 + f * 104729 + salt); if (m && AUTHORED[f + 2]) { const e = find(m.rows, 'E'), t = find(AUTHORED[f + 2].rows, 'S'); if (Math.abs(e[0] - t[0]) + Math.abs(e[1] - t[1]) < 8) continue; } if (m && (!best || m.score > best.score)) best = m; }
    if (!best) throw new Error(`第 ${f} 层生成失败`);
    delete best.score; out.push(best); S = find(best.rows, 'E');
  }
  return out;
}

const cnt = (ms, c) => ms.reduce((s, m) => s + m.rows.join('').split(c).length - 1, 0);
function baseStats(M) {
  const data = { maps: M, stats: [], elites: {}, summitHp: 0 };
  for (let r = 0; r < 9; r++) {
    const ms = M.slice(r * 9, r * 9 + 9), A = A0 * G ** r, D = D0 * G ** r, p = Math.round(P0 * G ** r);
    let na = cnt(ms, 'a') * .85 + 2, nd = cnt(ms, 'd') * .85 + 2;
    for (let f = r * 9 + 1; f <= r * 9 + 9; f++) { na += NPCS[f]?.gift?.a || 0; nd += NPCS[f]?.gift?.d || 0; na += EVENTS[f]?.a[1].a || 0; }
    na += cnt(ms, '+') + cnt(ms, '$') * 3; nd += cnt(ms, '+') + cnt(ms, '$') * 3;
    data.stats.push({
      gemA: Math.max(1, Math.round((G - 1) * A * .68 / na)), gemD: Math.max(1, Math.round((G - 1) * D * .68 / nd)), peach: p, unit: p, lava: Math.round(p * .4),
      lvA: Math.max(1, Math.round((G - 1) * A * .32 / 7)), lvD: Math.max(1, Math.round((G - 1) * D * .32 / 7)), lvHp: Math.round(p * .5), shop: Math.round(36 * 1.35 ** r), foes: [], boss: null,
    });
  }
  return data;
}
/** 给定参考英雄，反解妖怪攻击使其恰好造成目标损血 */
function solveAtk(e, st, want) {
  const g = new Game({ maps: [{ rows: [] }], stats: [] }, st);
  const loss = a => { const f = g.forecast({ ...e, atk: a, floor: 1, pack: e.traits.includes('pack') ? 1 : 0 }); return f.loss - f.drain; };
  let lo = 0, hi = 4; while (loss(hi) < want && hi < 1e7) hi *= 2;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; loss(m) < want ? lo = m : hi = m; }
  return Math.max(1, Math.round(hi));
}
const SLOT = [{ ref: 1.02, d: .34, n: 3.2, w: .55 }, { ref: 1.12, d: .42, n: 4.2, w: 1 }, { ref: 1.25, d: .48, n: 5, w: 1.55 }, { ref: 1.4, d: .55, n: 6.2, w: 2.4 }];
function setFoes(data, r, m, from) {
  // 以“真正走到这一域的英雄”为参考：已得法宝的加成一并算进去
  const S = data.stats[r], now = from ? JSON.parse(from) : { ...freshState(), relics: ['demon-mirror'] }, has = new Game(data, now);
  const boost = (1 + has.sum('rage')) * (1 + has.sum('mob')), pierce = 1 - has.sum('pierce'), A = now.atk * boost, D = now.def;
  S.foes = SLOT.map((q, k) => {
    const traits = SPECIES[r][k][2], atk = A * q.ref, def = Math.round(A * q.d / pierce);
    const iron = traits.includes('iron') && !has.has('giant-edge');
    const rounds = iron ? 8 : q.n, hp = Math.round((atk - def * pierce) * rounds * (iron ? .8 : 1) / (1 - has.sum('burn')));
    const st = { ...freshState(), relics: now.relics, atk: Math.round(atk / boost), def: Math.round(D * q.ref), hp: 1e9, f: {} };
    const e = { traits, hp, def, gold: Math.round([2, 3, 4, 6][k] * 1.35 ** r), exp: [2, 3, 4, 6][k] };
    e.atk = solveAtk(e, st, S.unit * q.w * m * (traits.includes('aura') ? .7 : 1));
    if (traits.includes('aura')) e.zone = Math.max(1, Math.round(S.unit * .3));
    const { traits: _, ...o } = e; return o;
  });
}
function lazyBoss(data, hooks = {}) {
  return {
    elites: true,
    meet(g, e) {
      if (e.key === '@' && data.stats[regionOf(e.floor)].tbd) {
        const r = regionOf(e.floor), s = g.st, final = r === 8, b = BOSSES[r];
        const o = { traits: b.traits, boss: true, floor: 1, def: Math.round(s.atk * .42), hp: 1, atk: 1, gold: Math.round(40 * 1.35 ** r), exp: 26 };
        const hit = g.forecast({ ...o, traits: [], hp: 1e9 }).hit; o.hp = Math.round(hit * (final ? 15 : 11.5));
        const gg = JSON.parse(JSON.stringify(s)); gg.hp = 1e9; o.atk = solveAtk(o, gg, data.stats[r].unit * (final ? 13 : 5.5));
        const { traits, boss, floor, ...keep } = o; data.stats[r].boss = keep; data.stats[r].tbd = false;
      }
    },
    floor(g, f) {
      const when = { 13: 4, 25: 11, 38: 17 }[f]; if (!when || data.elites[when]?.atk < 9e8) return;
      const s = g.st, b = ELITES[when], o = { traits: b.traits, boss: true, floor: 1, def: Math.round(s.atk * .45), hp: 1, atk: 1, gold: Math.round(60 * 1.35 ** regionOf(f)), exp: 34 };
      o.hp = Math.round(g.forecast({ ...o, traits: [], hp: 1e9 }).hit * 9.5);
      const gg = JSON.parse(JSON.stringify(s)); gg.hp = 1e9; o.atk = solveAtk(o, gg, data.stats[regionOf(f)].unit * 4);
      const { traits, boss, floor, ...keep } = o; data.elites[when] = keep;
    }, ...hooks,
  };
}

export function balance(M, verbose) {
  const data = baseStats(M); let from = null;
  const huge = { hp: 1e12, atk: 1e9, def: 1e9, gold: 0, exp: 0 };
  for (const f of [4, 11, 17]) data.elites[f] = huge;
  for (let r = 0; r < 9; r++) { setFoes(data, r, 1); data.stats[r].boss = huge; }
  for (let r = 0; r < 9; r++) {
    let best = null;
    const goal = HPR * P0 * G ** (r + 1) * (r === 8 ? .5 : 1), end = r * 9 + 9, elites = JSON.stringify(data.elites);
    for (const rich of [1, 1.15, 1.3, 1.5, 1.75, 2]) {
    let lo = .15, hi = 9; best = null; data.stats[r].peach = Math.round(data.stats[r].unit * rich);
    for (let k = 0; k < 11; k++) {
      const m = Math.sqrt(lo * hi); setFoes(data, r, m, from); data.stats[r].tbd = true; data.stats[r].boss = huge; data.elites = JSON.parse(elites);
      const res = play(data, { who: 'steady', from, until: end, hooks: lazyBoss(data) });
      const good = ['until', 'win'].includes(res.result) && res.g.st.hp >= goal;
      if (good) { lo = m; best = { m, st: JSON.stringify(res.g.st), S: JSON.stringify(data.stats[r]), E: JSON.stringify(data.elites), hp: res.g.st.hp, tr: res.trace.at(-1) }; } else hi = m;
    }
    if (best?.m > .8) break;
    }
    if (!best) { if (verbose) { const l = []; setFoes(data, r, .3, from); data.stats[r].tbd = true; data.stats[r].boss = huge; const q = play(data, { from, until: end, hooks: lazyBoss(data), log: l }); console.log('域', r + 1, '无解', q.result, q.at, q.trace, l); for (let y = 0; y < 11; y++) console.log([...Array(11)].map((_, x) => x === q.g.st.x && y === q.g.st.y ? 'H' : q.g.cell(x, y)).join('')); } return null; }
    data.stats[r] = JSON.parse(best.S); data.elites = JSON.parse(best.E);
    if (verbose) console.log(`域${r + 1} m=${best.m.toFixed(2)} 桃=${data.stats[r].peach / data.stats[r].unit}`, best.tr, 'boss', data.stats[r].boss.atk, data.stats[r].boss.hp);
    if (r < 8) { const g = new Game(data, JSON.parse(best.st)); g.push = () => {}; g.go(end + 1, 'S', []); from = JSON.stringify(g.st); if (r === 7) data.summitHp = Math.round(HPR * P0 * G ** 9 * .75); }
  }
  for (const S of data.stats) { delete S.tbd; delete S.unit; }
  return data;
}

// 逐个种子尝试，直到三档难度都满足通关要求
const NEED = [['easy', 'careful', 3], ['easy', 'steady', 3], ['easy', 'rusher', 0], ['normal', 'careful', 3], ['normal', 'steady', 3], ['hard', 'careful', 2]];
let data = null;
for (let salt = +process.env.SALT || 0, n = 0; n < 40 && !data; salt += 1000003, n++) {
  const d = balance(maps(salt), !!process.env.VERBOSE);
  if (!d) { console.log(`种子 ${salt}：数值无解`); continue; }
  let ok = true;
  for (const [diff, who, shards] of NEED) {
    const r = play(d, { diff, who, hooks: { elites: true } }), s = r.g.st;
    console.log(`种子 ${salt} ${diff}/${who} ${r.result}@${r.at} 气血${s.hp} 残心${s.flags.shards} 毫毛${s.hair}`);
    if (r.result !== 'win' || s.flags.shards < shards) { ok = false; break; }
  }
  if (ok) data = d;
}
if (!data) { console.error('没有找到合格的塔'); process.exit(1); }
// 每层“常人走到这里时”的属性，供神游模式使用
const ref = [];
play(data, { who: 'steady', hooks: { floor(g, f) { const { hp, atk, def, gold, lv, exp, keys, hair, relics, skills, pals, eyes } = g.st; ref[f - 1] = { hp, atk, def, gold, lv, exp, keys: { ...keys }, hair: Math.min(hair, 12), relics: [...relics], skills: [...skills], pals: [...pals], eyes }; } } });
data.ref = ref;
fs.mkdirSync('src/gen', { recursive: true });
fs.writeFileSync(process.env.OUT || 'src/gen/floors.js', '// 由 tools/bake-floors.mjs 生成，请勿手改\nexport default ' + JSON.stringify(data).replace(/\{"rows"/g, '\n{"rows"').replace(/"(stats|ref)":/g, '\n"$1":') + ';\n');
console.log('已写入 src/gen/floors.js');
