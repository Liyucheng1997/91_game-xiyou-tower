// 关卡生成：首领层手绘，其余层按“房间树 + 守卫代价 + 战利品预算”生成。
// 原则：主路永远不需要钥匙，钥匙只决定你拿到什么，不决定你能不能过。
import { SIZE, NPCS, EVENTS, RELIC_FLOORS, SHOP_FLOORS, ELITES, regionOf } from '../src/data/world.js';

export const AUTHORED = {
  1: { rows: ['#ap.#E#.pd#', '#..1#.#2..#', '##y##.##y##', '#...2.1...#', '#Y#.###.#Y#', '#.#..p..#.#', '#.##.1.##.#', '#..#...#..#', '##1##.##1##', '#....n....#', '#p..#S#..p#'] },
  9: { shape: '王', rows: ['#####E#####', '#####.#####', '#P.y.@.y.P#', '####.4.####', '####...####', '#Y.2...2.Y#', '#####1#####', '####...####', '#a..b.b..d#', '#p.##1##.p#', '#..##S##..#'] },
  18: { shape: '钟', dark: true, rows: ['##P##E##P##', '##.##.##.##', '##y#.@.#y##', '#..#...#..#', '##3#.4.#3##', '#..##.##..#', '##.4...4.##', '#Y.#.L.#.Y#', '####.2.####', '#p.2...2.p#', '#h##.S.##B#'] },
  27: { shape: '涡', rows: ['.>>>>>>>>.a', '.#########.', '^#p..3..d#v', '^#.#####.#v', '^#.#P@.#.#v', '^#2#.#E#4#v', '^#.#.###.#v', '^#.#.###.#v', '^#.#..2..#v', '3#4#######.', 'Y..<.S.2...'] },
  36: { shape: '渡', rows: ['Po__#E#__oP', '_o__#.#__o_', '_o__.@.__o_', '_.o.._..o._', '_._.4_4._._', '_.__...__._', 'Y.4.o1o.4.Y', '_p_.#.#._p_', '_o_.#.#._o_', '_..2...2.._', '_hB##S##ah_'] },
  45: { shape: '炉', rows: ['#P~##E##~P#', '#~~##.##~~#', '##~..@..~##', '#.~.....~.#', '#Y#~4.4~#Y#', '#.#..3..#.#', '#..2.~.2..#', '###.~n~.###', '#a~.....~d#', '##~##1##~##', '#pB.#S#.hp#'] },
  54: { shape: '心', rows: ['#####E#####', '#pY##.##Yp#', '#..y.@.y..#', '#%.#...#.P#', '##.#.4.#.##', '##h##.##h##', '#a.2...2.d#', '#..#.%.#..#', '####.1.####', '#p.4...4.B#', '####.S.####'] },
  63: { shape: '翼', rows: ['#####E#####', 'P.3##.##3.P', '..y..@..y..', '#+.#...#.+#', '##.##4##.##', 'Y..2...2..Y', '#..##.##..#', '##p#.3.#p##', 'h.1.....1.h', '###B#2#a###', '#####S#####'] },
  72: { shape: '网', rows: ['Pw###E###wP', '..w##.##w..', '#w.w.@.w.w#', '##w.w.w.w##', 'Y.4w.4.w4.Y', '.w.3...3.w.', 'p.w.w.w.w.d', '##w.3w3.w##', '#w.w...w.w#', '.2w##1##w2.', 'a.w##S##w.B'] },
  81: { shape: '掌', rows: ['#P#a#t#d#P#', '#.#.#.#.#.#', '#3#4#.#4#3#', '#.#.#@#.#.#', '#.#.#.#.#.#', '#....4....#', '#.#2#.#2#.#', '#%..3.3..%#', '##p.....p##', '#..y.1.y..#', '#hh#.S.#PP#'] },
};

export const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const VALUE = { p: 1, P: 3, a: 3, d: 3, Y: 1.2, B: 3, R: 6, h: 2.5 };

function layout(r) {
  const g = Array.from({ length: SIZE }, () => Array(SIZE).fill('.'));
  const cut = (x0, y0, x1, y1, d) => {
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w * h <= 6 || (w <= 2 && h <= 4) || (h <= 2 && w <= 4) || (d > 1 && w * h <= 12 && r() < .45)) return;
    const vert = w === h ? r() < .5 : w > h ? r() < .82 : r() < .18;
    if (vert && w >= 3) {
      const c = x0 + 1 + Math.floor(r() * (w - 2));
      for (let y = y0; y <= y1; y++) g[y][c] = '#';
      cut(x0, y0, c - 1, y1, d + 1); cut(c + 1, y0, x1, y1, d + 1);
    } else if (h >= 3) {
      const c = y0 + 1 + Math.floor(r() * (h - 2));
      for (let x = x0; x <= x1; x++) g[c][x] = '#';
      cut(x0, y0, x1, c - 1, d + 1); cut(x0, c + 1, x1, y1, d + 1);
    }
  };
  const style = r();
  if (style < .55) {
    cut(0, 0, 4, 10, 0);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < 5; x++) g[y][10 - x] = g[y][x];
    let mode = r() < .5;
    for (let y = 0; y < SIZE; y++) { if (g[y][4] === '#') { g[y][5] = '#'; mode = r() < .55; } else g[y][5] = mode ? '#' : '.'; }
  } else cut(0, 0, 10, 10, 0);
  return g;
}

function roomsOf(g) {
  const id = Array.from({ length: SIZE }, () => Array(SIZE).fill(-1)), rooms = [];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (g[y][x] !== '.' || id[y][x] >= 0) continue;
    const cells = [], q = [[x, y]]; id[y][x] = rooms.length;
    while (q.length) { const [a, b] = q.pop(); cells.push([a, b]); for (const [dx, dy] of D4) { const u = a + dx, v = b + dy; if (g[v]?.[u] === '.' && id[v][u] < 0) { id[v][u] = rooms.length; q.push([u, v]); } } }
    rooms.push({ cells, edges: [] });
  }
  return { id, rooms };
}

export function generate(f, S, target, seed) {
  const r = rng(seed), R = regionOf(f), i = (f - 1) % 9, g = layout(r);
  const pickOne = a => a[Math.floor(r() * a.length)], shuffle = a => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  if (g[S[1]][S[0]] !== '.' || (target && g[target[1]][target[0]] !== '.')) return null;
  const { id, rooms } = roomsOf(g);
  if (rooms.length < 7 || rooms.length > 15 || rooms.some(m => m.cells.length > 20)) return null;
  const cand = [];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (g[y][x] !== '#') continue;
    const L = id[y][x - 1] ?? -1, Q = id[y][x + 1] ?? -1, U = id[y - 1]?.[x] ?? -1, B = id[y + 1]?.[x] ?? -1;
    if (L >= 0 && Q >= 0 && L !== Q && U < 0 && B < 0) cand.push({ x, y, a: L, b: Q, d: [1, 0] });
    if (U >= 0 && B >= 0 && U !== B && L < 0 && Q < 0) cand.push({ x, y, a: U, b: B, d: [0, 1] });
  }
  // 随机生成树
  const root = id[S[1]][S[0]], seen = new Set([root]), parent = new Map(), depth = new Map([[root, 0]]), tree = [];
  shuffle(cand);
  while (seen.size < rooms.length) {
    const opts = cand.filter(c => seen.has(c.a) !== seen.has(c.b) && !tree.some(t => Math.abs(t.x - c.x) + Math.abs(t.y - c.y) < 2));
    if (!opts.length) return null;
    const e = r() < .6 ? opts.reduce((m, c) => (depth.get(seen.has(c.a) ? c.a : c.b) > depth.get(seen.has(m.a) ? m.a : m.b) ? c : m)) : pickOne(opts);
    const from = seen.has(e.a) ? e.a : e.b, to = from === e.a ? e.b : e.a;
    seen.add(to); parent.set(to, { e, from }); depth.set(to, depth.get(from) + 1); tree.push(e); e.to = to; e.from = from;
  }
  const border = ([x, y]) => x === 0 || y === 0 || x === 10 || y === 10;
  let exitRoom, E;
  if (target) { E = target; exitRoom = id[E[1]][E[0]]; }
  else {
    const o = rooms.map((_, k) => k).filter(k => depth.get(k) >= 3 && depth.get(k) <= 6 && rooms[k].cells.some(border));
    if (!o.length) return null;
    exitRoom = pickOne(o);
    const cs = rooms[exitRoom].cells.filter(border).filter(([x, y]) => Math.abs(x - S[0]) + Math.abs(y - S[1]) >= 6);
    if (!cs.length) return null;
    E = pickOne(cs);
  }
  if (depth.get(exitRoom) < 3) return null;
  const main = [], onMain = new Set([exitRoom]);
  for (let k = exitRoom; k !== root; k = parent.get(k).from) { main.unshift(parent.get(k).e); onMain.add(parent.get(k).from); }
  if (main.length > 6) return null;
  const side = tree.filter(e => !main.includes(e));
  if (side.length < 3) return null;

  const put = (x, y, c) => { g[y][x] = c; };
  const used = new Set([`${S}`, `${E}`]);
  const free = k => rooms[k].cells.filter(c => !used.has(`${c}`) && g[c[1]][c[0]] === '.');
  const links = [...tree];
  const doorDist = (k, c) => Math.min(99, ...links.filter(e => e.a === k || e.b === k).map(e => Math.abs(e.x - c[0]) + Math.abs(e.y - c[1])));
  const solid = (k, [x, y]) => {
    const rest = rooms[k].cells.filter(q => q[0] !== x || q[1] !== y); if (!rest.length) return false;
    const left = new Set(rest.map(String)), q = [rest[0]]; left.delete(`${rest[0]}`);
    while (q.length) { const [a, b] = q.pop(); for (const [dx, dy] of D4) { const n = `${a + dx},${b + dy}`; if (left.delete(n)) q.push([a + dx, b + dy]); } }
    return !left.size;
  };
  const place = (k, c, far = true) => {
    let fs = free(k);
    if ('$+'.includes(c)) fs = fs.filter(q => doorDist(k, q) >= 2 && solid(k, q)); // 神龛会一直挡着路，不能堵门
    if (c === '%') fs = fs.filter(q => !links.some(e => e.a === k || e.b === k) || (doorDist(k, q) >= 2 && solid(k, q)));
    if (!fs.length) return false;
    fs.sort((p, q) => (doorDist(k, q) - doorDist(k, p)) * (far ? 1 : -1) || r() - .5);
    const s = fs[Math.min(fs.length - 1, Math.floor(r() * 2 * (fs.length > 3)))]; used.add(`${s}`); put(s[0], s[1], c); return s;
  };
  const meta = {}, foe = lo => String(Math.max(1, Math.min(4, lo)));
  const tough = i < 3 ? 1 : i < 6 ? 2 : 3;

  // 主路守卫
  let gate = null;
  main.forEach((e, k) => {
    const last = k === main.length - 1;
    if (last && (i === 4 || i === 7) && main.length >= 4) { put(e.x, e.y, 'G'); gate = e; }
    else if (main.length >= 5 && k === 0) put(e.x, e.y, '.');
    else put(e.x, e.y, foe(1 + Math.floor((k / main.length) * tough + r() * 1.3)));
  });
  if (gate) {
    const near = gate.from, guards = [];
    for (const [dx, dy] of [[gate.d[1], gate.d[0]], [-gate.d[1], -gate.d[0]]]) {
      const cx = gate.x + (id[gate.y][gate.x + 1] === near && gate.d[0] ? 1 : id[gate.y][gate.x - 1] === near && gate.d[0] ? -1 : 0), cy = gate.y + (!gate.d[0] ? (id[gate.y + 1]?.[gate.x] === near ? 1 : -1) : 0);
      const c = [cx + dx, cy + dy];
      if (id[c[1]]?.[c[0]] === near && !used.has(`${c}`)) { used.add(`${c}`); put(c[0], c[1], foe(tough + 1)); guards.push(c); }
    }
    if (!guards.length) { const s = place(near, foe(tough + 1)); if (!s) return null; guards.push(s); }
    meta.guards = guards;
  }
  // 支路守卫与战利品
  const lava = R === 4, budget = new Map(), sideRooms = side.map(e => e.to).filter(k => !onMain.has(k));
  let blueLeft = i % 2 ? 1 : 0, redLeft = i === 6 ? 1 : 0, yDoors = 0;
  const elite = ELITES[f]; let elitePlaced = false;
  const leaf = k => !tree.some(e => e.from === k);
  for (const e of shuffle([...side])) {
    const k = e.to, size = rooms[k].cells.length; let c, v;
    const roll = r();
    if (elite && !elitePlaced && leaf(k) && size >= 3) { c = '&'; v = 9; elitePlaced = true; }
    else if (redLeft && size >= 3) { c = 'r'; v = 9; redLeft--; }
    else if (blueLeft && size >= 2) { c = 'b'; v = 6; blueLeft--; }
    else if (R === 3 && roll < .3 && leaf(k)) { c = 'o'; v = 2.4; place(k, foe(tough + 1), false); }
    else if (R === 8 && roll < .15 && leaf(k)) { c = 'o'; v = 3; place(k, foe(3), false); }
    else if (lava && roll < .3) { c = '~'; v = 2.2; }
    else if (R === 7 && roll < .28) { c = 'w'; v = 2.6; }
    else if (roll < .52 && yDoors < 4) { c = 'y'; v = 3.2; yDoors++; }
    else if (roll < .62 && leaf(k)) { c = 'x'; v = 3; }
    else { c = foe(tough + (r() < .6 ? 1 : 0)); v = 1.4 + c * .6; }
    put(e.x, e.y, c); budget.set(k, v);
  }
  if (elite && !elitePlaced) return null;

  // 固定要素
  const mainRooms = [...onMain].filter(k => k !== exitRoom || main.length < 3);
  const need = [];
  if (NPCS[f]) need.push(['n', mainRooms]);
  if (EVENTS[f]) need.push(['e', [...mainRooms, ...sideRooms]]);
  if (SHOP_FLOORS.includes(f)) need.push(['$', mainRooms]);
  if (RELIC_FLOORS[f]) need.push(['*', [...sideRooms].sort((a, b) => budget.get(b) - budget.get(a)).slice(0, 1)]);
  if (R === 1 && [2, 4, 5, 7].includes(i)) { meta.dark = true; need.push(['L', [...mainRooms, ...sideRooms].filter(k => k !== root)]); }
  if (R === 6 && i % 2 === 1) need.push(['+', sideRooms]);
  for (const [c, where] of need) { let ok = false; for (const k of c === '*' ? where : shuffle([...where])) { if (free(k).length && (ok = place(k, c, c !== '$'))) { if (c === '*') budget.set(k, .8); break; } } if (!ok) return null; }

  // 房内守卫
  for (const k of sideRooms) if (rooms[k].cells.length >= 5 && r() < .5) { if (place(k, foe(tough + (r() < .4 ? 1 : 0)), false)) budget.set(k, budget.get(k) + 1.6); }
  for (const k of onMain) if (rooms[k].cells.length >= 7 && r() < .55) place(k, foe(tough), false);

  // 钥匙：略少于门，逼出取舍
  let yKeys = Math.max(1, Math.round(yDoors * .62 + (r() < .3 ? 1 : 0)));
  const openRooms = shuffle([...onMain, ...sideRooms.filter(k => !'ybr'.includes(g[parent.get(k).e.y][parent.get(k).e.x]))]);
  for (let n = 0; yKeys > 0 && n < 20; n++) if (place(openRooms[n % openRooms.length], 'Y')) yKeys--;
  const strong = [...sideRooms].filter(k => /[34y&]/.test(g[parent.get(k).e.y][parent.get(k).e.x])).sort((a, b) => budget.get(b) - budget.get(a));
  if (i % 4 === 0 || (i === 2 && R % 2 === 0) || i === 6) { if (!strong.some(k => place(k, 'B'))) place(sideRooms[0], 'B'); }
  if (i === 4) { if (!strong.some(k => place(k, 'R'))) return null; }
  if (i % 2 === 1 || i === 6) { const k = pickOne(sideRooms); place(k, 'h'); }

  let gems = [r() < .5 ? 'a' : 'd'];
  gems.push(gems[0] === 'a' ? 'd' : 'a');
  for (const k of shuffle([...sideRooms]).sort((a, b) => budget.get(b) - budget.get(a))) {
    let v = budget.get(k);
    while (v > .5 && free(k).length) {
      let c = v >= 2.6 && gems.length ? gems.shift() : v >= 2.8 && r() < .6 ? 'P' : v >= 2.8 && r() < .5 ? pickOne(['a', 'd']) : 'p';
      if (!place(k, c)) break;
      v -= VALUE[c];
    }
  }
  for (let n = 0, want = 1 + (r() < .5 ? 1 : 0); n < 8 && want; n++) if (place(pickOne([...onMain]), 'p')) want--;

  // 额外回路：风道 / 业火 / 情丝 / 强敌
  const extra = shuffle(cand.filter(c => g[c.y][c.x] === '#' && Math.abs(depth.get(c.a) - depth.get(c.b)) <= 3 && !tree.some(t => Math.abs(t.x - c.x) + Math.abs(t.y - c.y) < 2)));
  const windy = R === 2 || (R === 8 && i % 3 === 0), loops = windy ? 3 : lava ? 2 : 1;
  const past = gate ? new Set([exitRoom]) : new Set();
  let made = 0, winds = 0;
  for (const c of extra) {
    if (made >= loops) break;
    if (past.has(c.a) || past.has(c.b)) continue;
    const closed = k => { const e = parent.get(k)?.e; return e && '&*xr'.includes(g[e.y][e.x]); };
    if (closed(c.a) || closed(c.b) || [c.a, c.b].some(k => rooms[k].cells.some(([x, y]) => g[y][x] === '*'))) continue;
    if (windy) {
      const down = depth.get(c.a) >= depth.get(c.b) ? c.b : c.a; // 顺风回程，或赌一把顺风直入
      const toB = (down === c.b) !== (r() < .3);
      const [dx, dy] = c.d, dir = [dx * (toB ? 1 : -1), dy * (toB ? 1 : -1)];
      put(c.x, c.y, dir[0] > 0 ? '>' : dir[0] < 0 ? '<' : dir[1] > 0 ? 'v' : '^'); winds++;
    } else if (lava) put(c.x, c.y, '~');
    else if (R === 7) put(c.x, c.y, 'w');
    else put(c.x, c.y, foe(4));
    made++; links.push(c);
  }
  if (windy && !winds) return null;

  // 子母井
  if (R === 5 || (R === 8 && i % 3 === 1)) {
    const ks = sideRooms.filter(k => leaf(k) && free(k).length && !'&'.includes(g[parent.get(k).e.y][parent.get(k).e.x]) && !rooms[k].cells.some(([x, y]) => 'n*'.includes(g[y][x])));
    const hosts = [...onMain].filter(k => k !== root && k !== exitRoom && free(k).length);
    if (!ks.length || !hosts.length) return null;
    const k = pickOne(ks), e = parent.get(k).e;
    if (r() < .6 || rooms[k].cells.length < 3) { put(e.x, e.y, '#'); links.splice(links.indexOf(e), 1); }
    if (!place(k, '%', false) || !place(pickOne(hosts), '%')) return null;
  }
  if (lava) for (const k of [...sideRooms]) for (const c of free(k)) if (r() < .4) { put(c[0], c[1], '~'); used.add(`${c}`); }
  if (R === 7) for (const k of [...sideRooms, ...mainRooms]) for (const c of free(k)) if (r() < (onMain.has(k) ? .12 : .4)) { put(c[0], c[1], 'w'); used.add(`${c}`); }
  if (R === 3 || (R === 8 && i % 3 === 2)) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (g[y][x] === '#' && r() < .5) g[y][x] = '_';

  put(S[0], S[1], 'S'); put(E[0], E[1], 'E');
  const rows = g.map(a => a.join(''));
  const cnt = c => rows.join('').split(c).length - 1, foes = cnt('1') + cnt('2') + cnt('3') + cnt('4');
  if (foes < 5 || foes > 11 || cnt('a') + cnt('d') < 1) return null;
  if (!check({ rows, ...meta }, f)) return null;
  const items = 'pPadYBRh'.split('').reduce((s, c) => s + cnt(c), 0), floorN = 121 - cnt('#') - cnt('_');
  const score = -Math.abs(items - 9) * 1.2 - Math.abs(foes - 8) - Math.abs(side.length - 5) * 1.5 - Math.abs(main.length - 4) * 1.5 - Math.abs(floorN - 72) * .15
    - Math.abs(cnt('a') + cnt('d') - 2.2) * 3 - Math.abs(cnt('p') + 3 * cnt('P') - 5) * .8 + (R === 7 ? -Math.abs(cnt('w') - 6) : 0) + r();
  return { rows, ...meta, score };
}

/** 结构校验：不计战力时所有格子可达；且不用任何钥匙、不过业火蛛网也能走到出口 */
export function check(m, f) {
  const rows = m.rows, flood = (blocked, s = null) => {
    const seen = new Set(), q = [];
    if (!s) rows.forEach((row, y) => { const x = row.indexOf('S'); if (x >= 0) s = [x, y]; });
    if (!s) return seen;
    q.push(s); seen.add(`${s}`);
    while (q.length) {
      const [x, y] = q.pop(), c = rows[y][x];
      if ((c === 'E' && f !== 81) || '$+'.includes(c)) continue;
      const warp = c === '%' && rows.join('').split('%').length > 2;
      if (warp) rows.forEach((row, v) => [...row].forEach((k, u) => { if (k === '%' && !seen.has(`${u},${v}`)) { seen.add(`${u},${v}`); q.push([u, v]); } }));
      for (const [dx, dy] of D4) {
        const u = x + dx, v = y + dy, k = rows[v]?.[u];
        if (!k || '#_'.includes(k) || blocked.includes(k) || seen.has(`${u},${v}`)) continue;
        if ((k === '<' && dx > 0) || (k === '>' && dx < 0) || (k === '^' && dy > 0) || (k === 'v' && dy < 0)) continue;
        seen.add(`${u},${v}`); q.push([u, v]);
      }
    }
    return seen;
  };
  if (rows.length !== SIZE || rows.some(r => r.length !== SIZE)) return false;
  const all = flood(''), goal = f === 81 ? 't' : 'E';
  let ok = true, out = false; const free = flood('ybrx~wo');
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (!'#_'.includes(c) && !all.has(`${x},${y}`)) { ok = false; m.bad = [x, y]; } if (c === goal && free.has(`${x},${y}`)) out = true; }));
  if (!out) m.bad = 'no key-free route';
  // 不许有陷阱：走到任何地方都还能走到出口（风道、浮骨旁尤其要紧）
  if (ok && out && /[<>^v]/.test(rows.join(''))) {
    const bare = flood('ybrx'), escapes = (p, blocked) => {
      const [x, y] = p.split(',').map(Number); if ('<>^v$+'.includes(rows[y][x])) return true;
      for (const q of flood(blocked, [x, y])) { const [u, v] = q.split(','); if (rows[v][u] === goal) return true; }
      return false;
    };
    for (const p of all) if (!escapes(p, bare.has(p) ? 'ybrx' : '')) { m.bad = `trap ${p}`; return false; }
  }
  return ok && out;
}
