// 求解器玩家：用真实的 Game.act 一步步走完全塔，用于平衡与回归测试。
import { Game, freshState, isFoe, isWind, DIRS } from '../src/core/game.js';
import { SIZE, FLOORS, regionOf } from '../src/data/world.js';

const D = Object.values(DIRS), idx = (x, y) => y * SIZE + x;
export const PLAYERS = {
  careful: { name: '精打细算', th: .22, boss: .85, back: true, risk: true, skill: true },
  steady: { name: '普通玩家', th: .16, boss: .85, back: true, risk: false },
  rusher: { name: '赶路玩家', th: .13, boss: .85, back: false, risk: false },
};

function flood(g) {
  const s = g.st, n = SIZE * SIZE, dist = new Float64Array(n).fill(Infinity), prev = new Int16Array(n).fill(-1), st = idx(s.x, s.y), pq = [[0, st]];
  const cells = [], aura = g.has('scorpion-pipa') ? null : new Set();
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) cells.push(g.cell(x, y));
  if (aura) cells.forEach((c, i) => { if (isFoe(c) && g.foe(i % SIZE, (i / SIZE) | 0).traits.includes('aura')) for (const [dx, dy] of D) { const x = i % SIZE + dx, y = ((i / SIZE) | 0) + dy; if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) aura.add(idx(x, y)); } });
  dist[st] = 0;
  const pass = (c, i) => '.S~oLw%'.includes(c) || 'YBRadpPh*'.includes(c) || isWind(c) || i === st;
  while (pq.length) {
    let b = 0; for (let i = 1; i < pq.length; i++) if (pq[i][0] < pq[b][0]) b = i;
    const [d, i] = pq.splice(b, 1)[0];
    if (d > dist[i]) continue;
    if (!pass(cells[i], i)) continue;
    if (cells[i] === '%' && i !== st) cells.forEach((c, j) => { if (c === '%' && j !== i && j !== st && d + 1 < dist[j]) { dist[j] = d + 1; prev[j] = i; pq.push([d + 1, j]); } });
    const x = i % SIZE, y = (i / SIZE) | 0;
    for (const [dx, dy] of D) {
      const u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= SIZE || v >= SIZE) continue;
      const j = idx(u, v), c = cells[j]; if (c === '#' || c === '_') continue;
      if ((c === '<' && dx > 0) || (c === '>' && dx < 0) || (c === '^' && dy > 0) || (c === 'v' && dy < 0)) continue;
      const w = d + 1 + (c === '~' && !g.has('fire-spear') ? 100 : 0) + (aura?.has(j) ? 80 : 0) + (c === 'w' ? 60 : 0) + (c === 'o' ? 10 : 0) + (isWind(c) ? 25 : 0) + (c === '%' ? 12 : 0);
      if (w < dist[j]) { dist[j] = w; prev[j] = i; pq.push([w, j]); }
    }
  }
  return { dist, prev, cells };
}
/** 站在井口上时，先挪开一步才能再跳回去 */
function offPortal(g) {
  if (g.cell(g.st.x, g.st.y) !== '%') return false;
  for (const [dx, dy] of D) if ('.S'.includes(g.cell(g.st.x + dx, g.st.y + dy))) { g.act(dx, dy); return true; }
  return false;
}
/** 走到目标并与之交互；中途被风吹走或传送则重新规划 */
function goTo(g, target, budget = 60) {
  const f0 = g.st.floor;
  while (budget-- > 0) {
    const { dist, prev } = flood(g); if (!isFinite(dist[target])) return false;
    let i = target; const start = idx(g.st.x, g.st.y); if (i === start) return true;
    while (prev[i] !== start) { i = prev[i]; if (i < 0) return false; }
    const ev = g.act(i % SIZE - g.st.x, ((i / SIZE) | 0) - g.st.y);
    if (ev.some(e => e.t === 'deny')) return false;
    if (i === target || g.st.floor !== f0) return ev;
  }
  return false;
}

export function play(data, { diff = 'normal', who = 'steady', from = null, until = FLOORS, hooks = {}, log = null } = {}) {
  const P = PLAYERS[who], g = new Game(data, from ? JSON.parse(from) : freshState(diff)); g.push = () => {};
  const s = () => g.st; let result = null, guard = 0;
  const bad = new Set();
  const floorLoop = mode => {
    let shopped = false, boughtA = false, retry = 0;
    for (let k = 0; k < 400; k++) {
      if (++guard > 60000) return 'loop';
      offPortal(g);
      const F = flood(g), list = [];
      F.cells.forEach((c, i) => { if (c !== '.' && c !== 'S' && isFinite(F.dist[i]) && i !== idx(s().x, s().y) && !bad.has(s().floor + ':' + i)) list.push({ c, i, d: F.dist[i], x: i % SIZE, y: (i / SIZE) | 0 }); });
      const doit = o => { const r = goTo(g, o.i); if (!r) bad.add(s().floor + ':' + o.i); return r; };
      const cheap = o => o.d < 60 || (P.risk && o.d < 400) || (o.d < 260 && 'adPBR*'.includes(o.c));
      let o = list.filter(o => 'YBRadpPhLn*'.includes(o.c) && cheap(o)).sort((a, b) => a.d - b.d)[0];
      if (o) {
        if (o.c === 'n' && s().floor === 16) { const p = list.find(q => q === o); if (goToAdj(g, o)) { g.fillet(p.x, p.y, true); continue; } bad.add(s().floor + ':' + o.i); continue; }
        doit(o); continue;
      }
      if ((o = list.find(o => o.c === 'e' && cheap(o)))) { if (goToAdj(g, o)) g.event(o.x, o.y, 'a'); else bad.add(s().floor + ':' + o.i); continue; }
      if ((o = list.find(o => o.c === '+' && cheap(o)))) { if (goToAdj(g, o)) g.altar(o.x, o.y); else bad.add(s().floor + ':' + o.i); continue; }
      if (!shopped && (o = list.find(o => o.c === '$' && cheap(o)))) { shopped = true; if (goToAdj(g, o)) while (g.buy((boughtA = !boughtA) ? 'a' : 'd')); continue; }
      if ((o = list.filter(o => 'rby'.includes(o.c) && s().keys[o.c] > 0).sort((a, b) => 'rby'.indexOf(a.c) - 'rby'.indexOf(b.c) || a.d - b.d)[0])) { doit(o); continue; }
      if ((o = list.find(o => o.c === 'x' && (s().eyes || (o.i * 7 + s().floor) % 10 < 5)))) { const [ax, ay] = goToAdj(g, o) || []; if (ax != null) g.act(ax, ay); else bad.add(s().floor + ':' + o.i); continue; }
      const foes = list.filter(o => isFoe(o.c)).map(o => { const e = g.foe(o.x, o.y); hooks.meet?.(g, e); const e2 = g.foe(o.x, o.y); return { ...o, e: e2, fc: g.forecast(e2) }; });
      if (P.skill && s().hair > 0) { // 精打细算的玩家会在硬仗里用神通
        const hard = foes.filter(o => o.fc.loss > s().hp * .1).sort((a, b) => b.fc.loss - a.fc.loss);
        for (const o of hard) {
          let best = null;
          for (const set of [['ding'], ['fen'], ['ding', 'fen']]) {
            if (set.length > s().hair || !set.every(k => s().skills.includes(k))) continue;
            const fc = g.forecast(o.e, { armed: new Set(set) }), save = (o.fc.loss - fc.loss) / set.length;
            if (fc.can && save > g.stats.peach * 1.2 && fc.loss <= s().hp * (o.e.boss ? .7 : P.th) && (!best || save > best.save)) best = { set, save };
          }
          if (best && !(o.e.boss && foes.some(q => !q.e.boss && q.fc.loss < s().hp * P.th))) { best.set.forEach(k => g.arm(k)); doit(o); g.armed.clear(); o.used = true; break; }
        }
        if (hard.some(o => o.used)) { if (s().flags.buddha) return 'win'; continue; }
      }
      const small = foes.filter(o => o.fc.can && !o.e.boss && o.fc.loss <= s().hp * (mode === 'back' ? .03 : P.th)).sort((a, b) => a.fc.loss - b.fc.loss)[0];
      if (small) { doit(small); continue; }
      const boss = foes.find(o => o.fc.can && o.e.boss && !o.e.elite && o.fc.loss <= s().hp * P.boss) || foes.find(o => o.fc.can && o.e.elite && o.fc.loss <= s().hp * .4);
      if (boss) { const loss = boss.fc.loss, hp = s().hp; const r = doit(boss); if (r) log?.push(`F${s().floor} ${boss.e.name} -${loss}/${hp}`); if (r && r.some(e => e.t === 'final')) return 'win'; continue; }
      if (mode === 'back') return 'ok';
      const exit = list.find(o => o.c === 'E');
      if (exit) return exit;
      const force = foes.filter(o => o.fc.can && !o.e.elite).sort((a, b) => a.fc.loss - b.fc.loss)[0];
      if (force) { const r = doit(force); if (r && r.some(e => e.t === 'final')) return 'win'; if (r) continue; }
      if (bad.size && retry++ < 4) { bad.clear(); for (const [dx, dy] of D) if ('.S'.includes(g.cell(s().x + dx, s().y + dy))) { g.act(dx, dy); break; } continue; }
      return 'stuck';
    }
    return 'loop';
  };
  const trace = [];
  while (!result) {
    const f = s().floor;
    if (P.back && s().cloud && f % 3 === 1) { // 隔几层回头清一次旧关
      for (let b = Math.max(1, f - 14); b < f; b++) { if (s().seen.includes(b) && b !== s().floor && g.fly(b)) floorLoop('back'); }
      if (hooks.elites) for (const b of [4, 11, 17]) if (b < f - 14 && s().seen.includes(b)) { g.fly(b); floorLoop('back'); }
      if (s().floor !== f) g.fly(f);
    }
    hooks.floor?.(g, f);
    const r = floorLoop('first');
    trace.push({ f, hp: s().hp, atk: s().atk, def: s().def, lv: s().lv, gold: s().gold, hair: s().hair });
    if (typeof r === 'string') result = r;
    else if (f >= until) { result = 'until'; }
    else if (!goTo(g, r.i) || s().floor === f) result = 'stuck';
  }
  return { result, g, trace, at: s().floor };
}
function goToAdj(g, o) {
  const F = flood(g), p = F.prev[o.i]; if (p < 0) return null;
  if (p !== idx(g.st.x, g.st.y)) { const r = goTo(g, p); if (!r) return null; if (idx(g.st.x, g.st.y) !== p) return null; }
  return [o.x - g.st.x, o.y - g.st.y];
}
