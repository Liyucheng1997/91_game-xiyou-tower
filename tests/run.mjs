// 回归测试：地图结构、战斗规则、悔步、机关、三档难度通关。运行：npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import DATA from '../src/gen/floors.js';
import { Game, freshState } from '../src/core/game.js';
import { check, AUTHORED } from '../tools/floorgen.mjs';
import { play } from '../tools/sim.mjs';
import { FLOORS, SIZE, NPCS, EVENTS, SHOP_FLOORS, RELIC_FLOORS, ELITES, RELICS, REGIONS, SPECIES, TRAITS } from '../src/data/world.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('✓', name); };
const count = (f, c) => DATA.maps[f - 1].rows.join('').split(c).length - 1;
/** 用几行字符搭一块小棋盘 */
const board = (rows, over = {}, extra = {}) => {
  const full = [...rows, ...Array(SIZE - rows.length).fill('')].map(r => r.padEnd(SIZE, '#'));
  const g = new Game({ ...DATA, maps: [{ rows: full, ...extra }, ...DATA.maps.slice(1)] }, { ...freshState(), ...over });
  [g.st.x, g.st.y] = g.find('S');
  return g;
};

test('81 层都可走通，主路不需要钥匙，也没有走进去出不来的地方', () => {
  assert.equal(DATA.maps.length, FLOORS);
  DATA.maps.forEach((m, i) => { const c = { ...m }; assert.ok(check(c, i + 1), `第 ${i + 1} 层：${c.bad}`); });
});

test('上一层的云梯正对下一层的落脚点', () => {
  const g = new Game(DATA, freshState());
  for (let f = 1; f < FLOORS; f++) assert.deepEqual(g.find('E', f), g.find('S', f + 1), `第 ${f} 层`);
});

test('人物、奇遇、庙宇、法宝、首领都在该在的楼层', () => {
  for (let f = 1; f <= FLOORS; f++) {
    assert.equal(count(f, 'n'), NPCS[f] ? 1 : 0, `第 ${f} 层人物`);
    assert.equal(count(f, 'e'), EVENTS[f] ? 1 : 0, `第 ${f} 层奇遇`);
    assert.equal(count(f, '$'), SHOP_FLOORS.includes(f) ? 1 : 0, `第 ${f} 层庙`);
    assert.equal(count(f, '*'), RELIC_FLOORS[f] ? 1 : 0, `第 ${f} 层法宝`);
    assert.equal(count(f, '@'), f % 9 ? 0 : 1, `第 ${f} 层首领`);
    assert.equal(count(f, '&'), ELITES[f] ? 1 : 0, `第 ${f} 层劫主`);
  }
  assert.equal(Object.keys(AUTHORED).length, 10);
  REGIONS.forEach(r => assert.equal(r.trials.length, 9));
  SPECIES.flat().forEach(s => s[2].forEach(t => assert.ok(TRAITS[t], t)));
});

test('妖怪脚下显示的损血就是真实结算', () => {
  let fights = 0;
  for (let f = 1; f <= FLOORS; f += 2) {
    const g = new Game(DATA, { ...freshState(), ...DATA.ref[f - 1], floor: f, hp: 1e7, f: {} });
    g.each(f, (c, x, y) => {
      const e = g.foe(x, y); if (!e || !g.forecast(e).can) return;
      const side = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(([a, b]) => '.S'.includes(g.cell(x + a, y + b))); if (!side) return;
      const h = new Game(DATA, JSON.parse(g.snap())); h.st.x = x + side[0]; h.st.y = y + side[1];
      const fc = h.forecast(h.foe(x, y)), before = h.st.hp, ev = h.act(-side[0], -side[1]), b = ev.find(v => v.t === 'battle');
      assert.ok(b, `第 ${f} 层 ${e.name}`);
      const other = ev.filter(v => v.t === 'hurt').reduce((s, v) => s + v.v, 0) - (b.lv?.hp || 0) - (b.spoils?.hp || 0);
      assert.equal(before - h.st.hp - other, fc.loss, `第 ${f} 层 ${e.name}`); fights++;
    });
  }
  assert.ok(fights > 100);
});

test('定身、身外身、破壁、变化各按说明生效', () => {
  const g = board(['S2.', '#..', '...'], { skills: ['ding', 'fen', 'po', 'bian'], hair: 9 }), e = g.foe(1, 0), base = g.forecast(e);
  g.arm('ding'); assert.ok(g.forecast(e).loss < base.loss);
  g.arm('fen'); assert.equal(g.forecast(e).hit, base.hit * 2);
  g.arm('ding'); g.arm('fen'); assert.equal(g.armed.size, 0);
  g.arm('bian'); g.act(1, 0);
  assert.deepEqual([g.st.x, g.st.y, g.st.hair], [2, 0, 7]); assert.equal(g.cell(1, 0), '2', '越过去的妖怪还在');
  g.st.x = 0; g.st.y = 0; g.arm('po'); g.act(0, 1);
  assert.equal(g.cell(0, 1), '.'); assert.equal(g.st.hair, 5);
});

test('风道只能顺行，得了定风珠便可逆行', () => {
  const g = board(['S>>..']); g.act(1, 0); assert.equal(g.st.x, 3, '一路吹到风停');
  assert.equal(g.act(-1, 0)[0].t, 'deny');
  g.st.relics.push('wind-pearl'); g.act(-1, 0); assert.equal(g.st.x, 2);
});

test('浮骨走两次便沉；情丝越断妖怪越凶；业火灼人但不会烧死', () => {
  const o = board(['So.', '..#']); o.act(1, 0); o.act(1, 0); o.act(-1, 0); o.act(0, 1); assert.equal(o.cell(1, 0), '_');
  const w = board(['Sw2']), a = w.forecast(w.foe(2, 0)).eAtk; w.act(1, 0); assert.ok(w.forecast(w.foe(2, 0)).eAtk > a);
  const l = board(['S~.']), hp = l.st.hp; l.act(1, 0); assert.ok(l.st.hp < hp);
  l.st.hp = 1; l.st.x = 2; assert.equal(l.act(-1, 0)[0].t, 'deny');
});

test('子母井互通；诛妖门在守卫死后打开', () => {
  const g = board(['S%#%.']); g.act(1, 0); assert.equal(g.st.x, 3);
  const d = board(['S1G.'], { hp: 1e5 }, { guards: [[1, 0]] }), ev = d.act(1, 0);
  assert.ok(ev.some(e => e.t === 'gate')); assert.equal(d.cell(2, 0), '.');
});

test('打不赢的仗不会开打，悔步能完整还原', () => {
  const g = board(['S4a'], { hp: 1 }); assert.equal(g.act(1, 0)[0].t, 'deny'); assert.equal(g.st.hp, 1);
  g.st.hp = 9999; const before = JSON.parse(g.snap()); g.act(1, 0); g.act(1, 0);
  assert.ok(g.undo()); assert.ok(g.undo()); const after = JSON.parse(g.snap());
  for (const k of ['steps', 'undos', 'time']) { delete before[k]; delete after[k]; }
  assert.deepEqual(after, before); assert.equal(g.undo(), false);
});

test('每件法宝都有图、有说明', () => {
  const frames = JSON.parse(fs.readFileSync('src/gen/atlas.json', 'utf8')).frames, src = fs.readFileSync('src/render/sprites.js', 'utf8');
  for (const [k, v] of Object.entries(RELICS)) { assert.ok(frames[k] || src.includes(`'${k}': [`), k); assert.ok(v.text); }
});

test('三档难度都能通关', () => {
  for (const [diff, who, shards] of [['easy', 'rusher', 0], ['easy', 'steady', 3], ['normal', 'steady', 3], ['normal', 'careful', 3], ['hard', 'careful', 2]]) {
    const r = play(DATA, { diff, who, hooks: { elites: true } });
    assert.equal(r.result, 'win', `${diff}/${who} 停在第 ${r.at} 层`); assert.ok(r.g.st.flags.shards >= shards);
    console.log(`   ${diff}/${who}：通关，余血 ${r.g.st.hp}，余毫毛 ${r.g.st.hair}`);
  }
});

console.log(`全部通过：${passed} 项`);
