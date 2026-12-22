// 纯逻辑核心：不碰渲染与 DOM。游戏与 tools/ 里的求解器共用同一份实现，因此头顶显示的损血就是真实结算。
import { SIZE, FLOORS, SPECIES, BOSSES, ELITES, RELICS, SKILLS, NPCS, EVENTS, RELIC_FLOORS, DIFFS, regionOf } from '../data/world.js';

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const WIND = { '^': [0, -1], 'v': [0, 1], '<': [-1, 0], '>': [1, 0] };
const DOOR = { y: '黄', b: '蓝', r: '红' };
const PICK = 'YBRadpPh*';
export const isWind = c => c in WIND;
export const windDir = c => WIND[c];
export const isFoe = c => '1234@&'.includes(c);
const at = (x, y) => y * SIZE + x;
const inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;

export function freshState(diff = 'normal') {
  return { v: 3, diff, floor: 1, x: 5, y: 10, hp: 1000, atk: 48, def: 30, gold: 0, lv: 1, exp: 0, keys: { y: 1, b: 0, r: 0 }, hair: 0,
    relics: [], skills: [], pals: [], cloud: false, eyes: false, f: {}, seen: [1], top: 1, flags: { shards: 0 }, steps: 0, kills: 0, lost: 0, time: 0, undos: 0 };
}

export class Game {
  constructor(data, state) { this.data = data; this.st = state; this.hist = []; this.armed = new Set(); }
  get map() { return this.data.maps[this.st.floor - 1]; }
  get stats() { return this.data.stats[regionOf(this.st.floor)]; }
  statsAt(f) { return this.data.stats[regionOf(f)]; }
  mark(f = this.st.floor) { return this.st.f[f] || (this.st.f[f] = { x: {} }); }
  has(id) { return this.st.relics.includes(id); }
  sum(k) { let v = 0; for (const r of this.st.relics) v += RELICS[r]?.[k] || 0; return v; }

  /** 当前格子字符（已计入拾取、击杀、塌陷等变化） */
  cell(x, y, f = this.st.floor) {
    if (!inside(x, y)) return '#';
    const c = this.data.maps[f - 1].rows[y][x], m = this.st.f[f];
    if (!m) return c;
    const i = at(x, y);
    if (m.x[i]) return '.';
    if (c === 'o' && m.o?.[i] >= 2) return '_';
    return c;
  }
  each(f, fn) { for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) fn(this.cell(x, y, f), x, y); }
  dark(f = this.st.floor) { return !!this.data.maps[f - 1].dark && !this.st.f[f]?.lit; }

  /** 取得某格妖怪的完整数据 */
  foe(x, y, f = this.st.floor) {
    const c = this.cell(x, y, f);
    if (!isFoe(c)) return null;
    const r = regionOf(f), S = this.data.stats[r];
    let e;
    if (c === '@') e = { ...BOSSES[r], ...S.boss, boss: true, final: r === 8, slot: 5 };
    else if (c === '&') e = { ...ELITES[f], ...this.data.elites[f], boss: true, elite: true, slot: 6 };
    else {
      const [sprite, name, traits, hue = 0, sat = 1, lum = 1] = SPECIES[r][c - 1];
      e = { sprite, name, traits, hue, sat, lum, ...S.foes[c - 1], slot: +c };
    }
    e.key = c; e.x = x; e.y = y; e.floor = f;
    if (e.traits.includes('pack')) {
      let n = -1;
      this.each(f, k => { if (k === c) n++; });
      e.pack = n;
    }
    return e;
  }

  /** 战斗推演：完全确定，没有随机数 */
  forecast(e, over = {}) {
    const s = this.st, T = t => e.traits.includes(t), armed = over.armed || this.armed;
    const heroAtk = (over.atk ?? s.atk) * (1 + this.sum('rage')) * (1 + (e.boss ? this.sum('boss') : this.sum('mob')));
    let hit = Math.floor(heroAtk - e.def * (1 - this.sum('pierce')));
    if (armed.has('fen')) hit *= 2;
    const iron = T('iron') && !this.has('giant-edge');
    if (iron) hit = Math.min(hit, Math.ceil(e.hp / 8));
    if (hit <= 0) return { can: false, never: true, hit: 0, loss: Infinity, rounds: Infinity, need: Math.ceil((e.def * (1 - this.sum('pierce')) + 1) / ((1 + this.sum('rage')) * (1 + (e.boss ? this.sum('boss') : this.sum('mob'))))) };
    const burn = Math.floor(e.hp * this.sum('burn')), opening = this.sum('opening') * hit;
    const rounds = Math.max(1, Math.ceil((e.hp - burn - opening) / hit));
    const webs = s.f[e.floor]?.webs || 0;
    const eAtk = e.atk * (1 - this.sum('weak')) * (1 + .1 * (e.pack || 0)) * (1 + .05 * webs);
    const per = Math.max(0, T('magic') ? eAtk * (1 - this.sum('magicWard')) : eAtk - s.def);
    const times = T('multi') && !this.has('wind-pearl') ? 2 : 1;
    let turns = rounds - 1 + (T('swift') && !this.has('nine-dragon-scale') ? 1 : 0);
    turns = Math.max(0, turns - (armed.has('ding') ? 3 : 0) - this.sum('block'));
    let loss = turns * times * per * (1 - Math.min(.5, this.sum('ward'))) * DIFFS[s.diff].loss;
    if (loss > 0) loss *= 1 + this.sum('pain');
    loss = Math.ceil(loss - 1e-6);
    const blow = turns ? loss / turns : 0;
    let drain = 0;
    if (T('drain') && !this.has('twogas-vase')) drain = Math.floor(Math.max(0, s.hp - loss) * .1);
    const total = loss + drain;
    return { can: total < s.hp, hit, rounds, turns, blow, times, loss: total, drain, burn, opening, eAtk: Math.round(eAtk), swift: T('swift') && !this.has('nine-dragon-scale') };
  }
  /** 临界：再加多少攻击能少挨一次打 */
  critical(e) {
    const now = this.forecast(e);
    if (now.never) return { atk: now.need - this.st.atk, loss: null };
    if (now.loss <= 0) return null;
    let hi = Math.ceil(e.hp / (1 + this.sum('mob')) + e.def) + 1, lo = this.st.atk + 1;
    if (this.forecast(e, { atk: Math.max(hi, lo) }).rounds >= now.rounds) return null;
    hi = Math.max(hi, lo);
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.forecast(e, { atk: m }).rounds < now.rounds) hi = m; else lo = m + 1; }
    return { atk: lo - this.st.atk, loss: now.loss - this.forecast(e, { atk: lo }).loss };
  }
  /** 站到某格会受到的煞气伤害 */
  auraAt(x, y, f = this.st.floor) {
    if (this.has('scorpion-pipa')) return 0;
    let d = 0;
    for (const [dx, dy] of Object.values(DIRS)) { const e = this.foe(x + dx, y + dy, f); if (e?.traits.includes('aura')) d += Math.ceil(e.zone * DIFFS[this.st.diff].loss); }
    return d;
  }
  lavaCost() { return this.has('fire-spear') ? 0 : Math.ceil(this.stats.lava * DIFFS[this.st.diff].loss); }

  // ---------- 历史 ----------
  snap() { return JSON.stringify(this.st); }
  push(s) { this.hist.push(s); if (this.hist.length > 400) this.hist.shift(); }
  undo() {
    if (!this.hist.length) return false;
    const { time, undos, steps } = this.st;
    this.st = JSON.parse(this.hist.pop());
    Object.assign(this.st, { time, steps, undos: (undos || 0) + 1 });
    this.armed.clear();
    return true;
  }

  // ---------- 神通 ----------
  arm(id) {
    const k = SKILLS[id];
    if (!this.st.skills.includes(id)) return { ok: false, msg: '这门神通还没想起来' };
    if (this.armed.has(id)) { this.armed.delete(id); return { ok: true, on: false }; }
    if (k.kind === 'aim') this.armed.clear(); else { this.armed.delete('po'); this.armed.delete('bian'); }
    let cost = k.cost;
    for (const a of this.armed) cost += SKILLS[a].cost;
    if (cost > this.st.hair) return { ok: false, msg: `毫毛不够，${k.name}要 ${k.cost} 根` };
    this.armed.add(id);
    return { ok: true, on: true };
  }
  spend() { let c = 0; for (const a of this.armed) c += SKILLS[a].cost; this.st.hair -= c; this.armed.clear(); return c; }

  // ---------- 行动 ----------
  /** 朝一个方向行动一次。返回事件列表，由表现层逐条播放。 */
  act(dx, dy) {
    const s = this.st, x = s.x + dx, y = s.y + dy, ev = [], before = this.snap(), c = this.cell(x, y);
    const deny = msg => [{ t: 'deny', x, y, msg }];
    let big = true;

    if (this.armed.has('po')) {
      if (!inside(x, y)) return deny('这是塔的外壁，外头就是云海');
      if (c !== '#' && c !== 'x') return deny('身旁得有一面墙');
      this.spend(); this.push(before); this.mark().x[at(x, y)] = 1;
      return [{ t: 'break', x, y, secret: c === 'x' }];
    }
    if (this.armed.has('bian')) {
      const tx = x + dx, ty = y + dy, d = this.cell(tx, ty);
      if (!(isFoe(c) || 'ybrG'.includes(c)) || c === '@') return deny(c === '@' ? '首领的眼睛瞒不过去' : '得挨着妖怪或门，才能从它身上越过去');
      if (!('.S%~o'.includes(d) || isWind(d) || PICK.includes(d))) return deny('它背后没有落脚的地方');
      this.spend(); this.push(before);
      const from = { x: s.x, y: s.y };
      s.x = tx; s.y = ty; s.steps++;
      ev.push({ t: 'leap', x: tx, y: ty, fx: from.x, fy: from.y });
      this.land(tx, ty, d, ev, dx, dy);
      return ev;
    }

    if (c === '#' || c === '_') return [{ t: 'bump', x, y }];
    if (c === 'x') { this.push(before); this.mark().x[at(x, y)] = 1; return [{ t: 'secret', x, y }]; }
    if (isWind(c)) { const [wx, wy] = WIND[c]; if (wx === -dx && wy === -dy && !this.has('wind-pearl')) return deny('风太急，逆不过去'); }
    if (isFoe(c)) {
      const e = this.foe(x, y), fc = this.forecast(e);
      if (!fc.can) return [{ t: 'deny', x, y, foe: e, msg: fc.never ? `打不动它，攻击还差 ${fc.need - s.atk}` : `此战要损 ${fc.loss}，你只有 ${s.hp}` }];
      const zone = this.auraAt(x, y);
      this.push(before);
      const used = [...this.armed]; this.spend();
      s.hp -= fc.loss; s.lost += fc.loss; s.kills++;
      this.mark().x[at(x, y)] = 1;
      const gold = Math.round(e.gold * (s.pals.includes('shaseng') ? 1.2 : 1));
      s.gold += gold;
      const lv = this.gainExp(e.exp);
      const b = { t: 'battle', x, y, foe: e, fc, used, gold, lv };
      if (e.relic) { s.relics.push(e.relic); b.relic = e.relic; }
      if (e.flag) s.flags[e.flag] = 1;
      if (e.elite) { s.flags.shards++; b.shard = s.flags.shards; }
      if (e.boss) { b.spoils = this.gift({ a: 2, d: 2, hair: 1 }); }
      ev.push(b);
      if (e.final) { s.flags.buddha = 1; ev.push({ t: 'final' }); return ev; }
      this.gates(ev);
      const zoneNow = Math.min(zone, this.auraAt(x, y));
      if (zoneNow >= s.hp) return ev;
    } else if ('ybr'.includes(c)) {
      if (!s.keys[c]) return deny(`缺一把${DOOR[c]}钥匙`);
      this.push(before); s.keys[c]--; this.mark().x[at(x, y)] = 1;
      ev.push({ t: 'door', x, y, c });
    } else if (c === 'G') return deny('两侧的守卫还活着，这门不会开');
    else if (c === '$') return [{ t: 'shop', x, y }];
    else if (c === '+') return [{ t: 'altar', x, y }];
    else if (c === 'e') return [{ t: 'event', x, y, id: s.floor }];
    else if (c === 't') return s.flags.buddha ? [{ t: 'tang' }] : deny('师父就在眼前。先过了「如来」这一关');
    else if (c === 'n') {
      const n = NPCS[s.floor];
      if (n.choice) return [{ t: 'npc', x, y, npc: n, choice: n.choice }];
      this.push(before); this.mark().x[at(x, y)] = 1;
      const got = this.giftNpc(n);
      return [{ t: 'npc', x, y, npc: n, got }];
    } else if (c === 'E') {
      if (s.floor >= FLOORS) return deny('再往上，就是天了');
      this.push(before); this.go(s.floor + 1, 'S', ev); return ev;
    } else big = false;

    if (!this.stepTo(x, y, ev, before, big)) return ev;
    return ev;
  }

  stepTo(x, y, ev, before, big) {
    const s = this.st, c = this.cell(x, y), zone = this.auraAt(x, y), lava = c === '~' ? this.lavaCost() : 0;
    if (zone + lava >= s.hp) { ev.push({ t: 'deny', x, y, msg: lava ? '再踏上去，就要化成灰了' : '煞气太重，撑不过去' }); return false; }
    if (!big && (zone || lava || PICK.includes(c) || 'wLo%'.includes(c) || isWind(c) || this.cell(s.x, s.y) === 'o')) this.push(before);
    const fx = s.x, fy = s.y;
    this.leave(fx, fy, ev);
    s.x = x; s.y = y; s.steps++;
    ev.push({ t: 'step', x, y, fx, fy });
    this.land(x, y, c, ev, x - fx, y - fy);
    return true;
  }
  leave(x, y, ev) {
    if (this.cell(x, y) !== 'o') return;
    const m = this.mark(), i = at(x, y);
    m.o = m.o || {}; m.o[i] = (m.o[i] || 0) + 1;
    ev.push({ t: 'crumble', x, y, gone: m.o[i] >= 2 });
  }
  land(x, y, c, ev, dx, dy, depth = 0) {
    const s = this.st;
    if (c === '~') { const v = this.lavaCost(); if (v) { s.hp -= v; s.lost += v; ev.push({ t: 'hurt', kind: 'lava', v }); } }
    const zone = Math.min(this.auraAt(x, y), s.hp - 1);
    if (zone > 0) { s.hp -= zone; s.lost += zone; ev.push({ t: 'hurt', kind: 'aura', v: zone }); }
    if (PICK.includes(c)) this.pick(c, x, y, ev);
    if (c === 'w') { const m = this.mark(); m.x[at(x, y)] = 1; m.webs = (m.webs || 0) + 1; ev.push({ t: 'web', x, y, n: m.webs }); }
    if (c === 'L') { this.mark().lit = 1; this.mark().x[at(x, y)] = 1; ev.push({ t: 'lit', x, y }); }
    if (c === '%') {
      let to = null;
      this.each(s.floor, (k, px, py) => { if (k === '%' && (px !== x || py !== y)) to = [px, py]; });
      if (to) { [s.x, s.y] = to; ev.push({ t: 'warp', x: to[0], y: to[1], fx: x, fy: y }); }
    }
    if (isWind(c) && !this.has('wind-pearl') && depth < 24) {
      const [wx, wy] = WIND[c], nx = x + wx, ny = y + wy, n = this.cell(nx, ny);
      if ('.S~oLw%'.includes(n) || PICK.includes(n) || (isWind(n) && !(WIND[n][0] === -wx && WIND[n][1] === -wy))) {
        if (this.auraAt(nx, ny) + (n === '~' ? this.lavaCost() : 0) >= s.hp) return;
        s.x = nx; s.y = ny;
        ev.push({ t: 'step', slide: true, x: nx, y: ny, fx: x, fy: y });
        this.land(nx, ny, n, ev, wx, wy, depth + 1);
      }
    }
  }
  pick(c, x, y, ev) {
    const s = this.st, S = this.stats, e = { t: 'pick', c, x, y };
    this.mark().x[at(x, y)] = 1;
    if ('YBR'.includes(c)) s.keys[c.toLowerCase()]++;
    else if (c === 'a') { s.atk += S.gemA; e.v = S.gemA; }
    else if (c === 'd') { s.def += S.gemD; e.v = S.gemD; }
    else if (c === 'p' || c === 'P') { e.v = this.peach(c === 'P' ? 3 : 1); s.hp += e.v; }
    else if (c === 'h') s.hair++;
    else if (c === '*') { e.relic = RELIC_FLOORS[s.floor]; s.relics.push(e.relic); }
    ev.push(e);
  }
  peach(n, f = this.st.floor) { return Math.round(this.statsAt(f).peach * n * (this.st.pals.includes('bajie') ? 1.15 : 1)); }
  gates(ev) {
    if (!this.map.guards || this.map.guards.some(([x, y]) => isFoe(this.cell(x, y)))) return;
    this.each(this.st.floor, (c, x, y) => { if (c === 'G') { this.mark().x[at(x, y)] = 1; ev.push({ t: 'gate', x, y }); } });
  }
  need(lv = this.st.lv) { return 16 + lv * 2; }
  gainExp(v) {
    const s = this.st, S = this.stats; let n = 0, a = 0, d = 0, hp = 0;
    s.exp += v;
    while (s.exp >= this.need()) { s.exp -= this.need(); s.lv++; n++; a += S.lvA; d += S.lvD; hp += S.lvHp; }
    s.atk += a; s.def += d; s.hp += hp;
    return n ? { n, a, d, hp } : null;
  }
  gift(g) {
    const s = this.st, S = this.stats, out = {};
    if (g.hpLoss) { out.hp = -Math.floor(s.hp * g.hpLoss); }
    if (g.a) { out.atk = S.gemA * g.a; s.atk += out.atk; }
    if (g.d) { out.def = S.gemD * g.d; s.def += out.def; }
    if (g.p) out.hp = (out.hp || 0) + this.peach(g.p);
    if (out.hp) s.hp += out.hp;
    if (g.gold) { out.gold = Math.round(s.gold * g.gold); s.gold += out.gold; }
    for (const k of 'ybr') if (g[k]) { s.keys[k] += g[k]; out[k] = g[k]; }
    if (g.hair) { s.hair += g.hair; out.hair = g.hair; }
    return out;
  }
  giftNpc(n) {
    const s = this.st;
    if (n.join && !s.pals.includes(n.join)) s.pals.push(n.join);
    const got = this.gift({ ...(n.gift || {}), hair: n.hair });
    if (n.relic) { s.relics.push(n.relic); got.relic = n.relic; }
    if (n.skill) { s.skills.push(n.skill); got.skill = n.skill; }
    if (n.cloud) { s.cloud = true; got.cloud = true; }
    if (n.eyes) { s.eyes = true; got.eyes = true; }
    return got;
  }
  /** 观音紧箍：戴 / 不戴 */
  fillet(x, y, wear) {
    this.push(this.snap()); this.mark().x[at(x, y)] = 1;
    if (wear) { this.st.relics.push('tight-fillet'); this.st.flags.fillet = 1; return { relic: 'tight-fillet' }; }
    return this.gift({ d: 3, hair: 1 });
  }
  event(x, y, side) { this.push(this.snap()); this.mark().x[at(x, y)] = 1; return this.gift(EVENTS[this.st.floor][side][1]); }
  altarOffer() { const S = this.stats; return { cost: Math.max(1, Math.floor(this.st.hp * .15)), atk: S.gemA, def: S.gemD }; }
  altar(x, y) { const o = this.altarOffer(); this.push(this.snap()); const s = this.st; s.hp -= o.cost; s.atk += o.atk; s.def += o.def; this.mark().x[at(x, y)] = 1; return o; }
  shopOffer() { const S = this.stats, n = this.mark().buys || 0; return { price: Math.round(S.shop * Math.pow(1.35, n)), a: S.gemA * 2, d: S.gemD * 2, hp: this.peach(3), n }; }
  buy(kind) {
    const o = this.shopOffer(), s = this.st;
    if (s.gold < o.price) return null;
    this.push(this.snap()); s.gold -= o.price; this.mark().buys = o.n + 1;
    if (kind === 'a') s.atk += o.a; else if (kind === 'd') s.def += o.d; else s.hp += o.hp;
    return o;
  }

  find(c, f = this.st.floor) { let p = null; const rows = this.data.maps[f - 1].rows; for (let y = 0; y < SIZE && !p; y++) { const x = rows[y].indexOf(c); if (x >= 0) p = [x, y]; } return p; }
  go(f, spot, ev, fly = false) {
    const s = this.st, from = s.floor, first = !s.seen.includes(f);
    s.floor = f; [s.x, s.y] = this.find(spot, f) || this.find('S', f);
    if (first) { s.seen.push(f); s.top = Math.max(s.top, f); }
    const e = { t: 'floor', from, to: f, first, fly };
    if (first && s.pals.includes('bailong')) { e.heal = this.peach(.5); s.hp += e.heal; }
    if (first && f === FLOORS) { e.summit = true; const h = Math.max(0, this.data.summitHp - s.hp); s.hp += h; }
    ev.push(e);
  }
  /** 站在下行阶梯上主动下楼 */
  descend() {
    if (this.st.floor <= 1 || this.cell(this.st.x, this.st.y) !== 'S') return null;
    this.push(this.snap()); const ev = []; this.go(this.st.floor - 1, 'E', ev); return ev;
  }
  fly(f) {
    if (!this.st.cloud || !this.st.seen.includes(f) || f === this.st.floor) return null;
    this.push(this.snap()); const ev = []; this.go(f, 'S', ev, true); return ev;
  }

  /** 从当前位置出发的安全寻路：不经过妖怪、门、机关；终点可以是任何东西 */
  path(tx, ty) {
    const s = this.st, start = at(s.x, s.y), goal = at(tx, ty), prev = new Map([[start, -1]]), dist = new Map([[start, 0]]);
    const pq = [[0, start]];
    while (pq.length) {
      let bi = 0; for (let i = 1; i < pq.length; i++) if (pq[i][0] < pq[bi][0]) bi = i;
      const [d, i] = pq.splice(bi, 1)[0];
      if (i === goal) break;
      if (d > dist.get(i)) continue;
      const x = i % SIZE, y = (i / SIZE) | 0;
      for (const [dx, dy] of Object.values(DIRS)) {
        const nx = x + dx, ny = y + dy, j = at(nx, ny);
        if (!inside(nx, ny)) continue;
        const c = this.cell(nx, ny);
        if (j !== goal) {
          if (!('.S~oL'.includes(c) || PICK.includes(c))) continue;
        } else if (c === '#' || c === '_') continue;
        const w = 1 + (c === '~' && !this.has('fire-spear') ? 60 : 0) + (this.auraAt(nx, ny) ? 50 : 0) + (c === 'o' ? 40 : 0);
        if (d + w < (dist.get(j) ?? Infinity)) { dist.set(j, d + w); prev.set(j, i); pq.push([d + w, j]); }
      }
    }
    if (!prev.has(goal) || goal === start) return null;
    const out = [];
    for (let i = goal; i !== start; i = prev.get(i)) out.unshift([i % SIZE, (i / SIZE) | 0]);
    return out;
  }
}
