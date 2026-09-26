// 三档难度通关模拟：直接复用 game.js 中的数据、地图生成与数值规则，用几类不同水平的“玩家”跑完 81 难。
// 用法：node tests/balance-sim.mjs            → 断言三档难度均可通关
//       node tests/balance-sim.mjs report     → 额外打印每档难度各阶段的属性与气血
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
const SIZE = 11, TOTAL = 81;
const slice = (from, to) => { const a = source.indexOf(from), b = source.indexOf(to, a); if (a < 0 || b < 0) throw new Error(`找不到源码片段 ${from}`); return source.slice(a, b); };
function literal(name, next) {
  const prefix = `const ${name} = `;
  const start = source.indexOf(prefix) + prefix.length;
  const end = source.indexOf(`\n\n  const ${next}`, start);
  return Function(`return (${source.slice(start, end).trim().replace(/;$/, '')})`)();
}
export const data = {
  chapters: literal('chapters', 'enemyBook'), enemyBook: literal('enemyBook', 'bosses'), bosses: literal('bosses', 'helpers'),
  helpers: literal('helpers', 'mentors'), mentors: literal('mentors', 'adventures'), adventures: literal('adventures', 'eliteBosses'),
  eliteBosses: literal('eliteBosses', 'artifactBook'), artifactBook: literal('artifactBook', 'skillBook'), skillBook: literal('skillBook', 'difficultyBook'),
  difficultyBook: literal('difficultyBook', '$'),
};
const sixEarBoss = Function(`return (${slice('const sixEarBoss = ', '\n  const ui').replace('const sixEarBoss = ', '').trim().replace(/;$/, '')})`)();
const rng = Function(`${slice('function rng', 'const keyOf').trim()}; return rng`)();
const doorName = k => ({ yellow: '黄', blue: '蓝', red: '红' })[k];
const genSrc = slice('function generateFloor', '\n\n  function getFloorMeta');
const rulesSrc = slice('const artifactCount', '\n  async function runBattle');
const expSrc = slice('const expToNext', '\n\n  function rng');
const artifactSrc = slice('function registerArtifact', '\n\n  function collect');
const skillSrc = slice('function unlockSkill', '\n\n  function meetMentor');
const adventureSrc = slice('function getAdventureRewards', '\n\n  function resolveAdventure');

export function bindRules(state) {
  const rules = Function('state', 'difficultyBook', 'sixEarBoss', 'artifactBook', `${rulesSrc}; ${expSrc}; ${artifactSrc}; ${skillSrc}; ${adventureSrc};
    return { getDifficulty, applyDifficulty, potionHeal, floorEntryHeal, secretBonus, getBattleRewards, getShopOffers, getTightFilletBacklash, getSixEarStats,
      getBattleEffects, getCompanionAid, gainExperience, expToNext, registerArtifact, unlockSkill, getAdventureRewards, artifactCount };`)(state, data.difficultyBook, sixEarBoss, data.artifactBook);
  const d = data;
  rules.generateFloor = Function('SIZE', 'TOTAL_FLOORS', 'enemyBook', 'bosses', 'helpers', 'mentors', 'adventures', 'eliteBosses', 'rng', 'isRemoved', 'doorName', 'applyDifficulty',
    `${genSrc}; return generateFloor`)(SIZE, TOTAL, d.enemyBook, d.bosses, d.helpers, d.mentors, d.adventures, d.eliteBosses, rng, () => false, doorName, rules.applyDifficulty);
  return rules;
}

const floorCache = {};
function floorsFor(difficulty) {
  if (floorCache[difficulty]) return floorCache[difficulty];
  const rules = bindRules({ difficulty });
  return floorCache[difficulty] = Array.from({ length: TOTAL + 1 }, (_, f) => f ? rules.generateFloor(f) : null);
}

// th：普通战斗可接受的损血比例；big：Boss/劫主；revisit：回头清理旧关时的比例
export const profiles = {
  expert: { label: '老练玩家', th: .15, big: .4, revisit: .15, backtrack: true, shop: true },
  steady: { label: '普通玩家', th: .3, big: .3, revisit: .05, backtrack: true, shop: true },
  hasty: { label: '赶路玩家', th: .12, big: .25, revisit: .05, backtrack: true, shop: true },
  casual: { label: '休闲玩家', th: .12, big: .2, revisit: 0, backtrack: false, shop: true },
};

export function simulate({ difficulty = 'normal', profile = 'steady', seed = 1, harmless = false, skipElites = false }) {
  const P = profiles[profile], R = rng(seed * 7919 + 13), floors = floorsFor(difficulty);
  const S = { floor: 1, hp: 1000, maxHp: 1000, atk: 24, def: 10, coin: 0, level: 1, exp: 0, difficulty, shopBuys: 0, keys: { yellow: 0, blue: 0, red: 0 },
    removed: {}, companions: [], artifacts: {}, skills: {}, hasMirror: false, flags: { shards: 0 }, trace: [], events: [], deaths: 0, rescues: 0, lossTotal: 0 };
  const rules = bindRules(S);
  const key = (f, x, y) => `${f}:${x}:${y}`;
  const predict = e => {
    const ef = rules.getBattleEffects(e);
    if (ef.heroHit <= 0) return Infinity;
    return Math.max(0, (Math.ceil(Math.max(1, e.hp - ef.openingDamage) / ef.heroHit) - 1) * ef.enemyHit);
  };
  function fight(e, f) {
    if (harmless) e = { ...e, atk: 0 };
    const ef = rules.getBattleEffects(e), aid = rules.getCompanionAid(e, R);
    const opening = ef.openingDamage + (aid ? Math.min(aid.damage, Math.max(0, e.hp - 1 - ef.openingDamage)) : 0);
    const rounds = ef.heroHit > 0 ? Math.ceil(Math.max(1, e.hp - opening) / ef.heroHit) : Infinity;
    const loss = Number.isFinite(rounds) ? Math.max(0, (rounds - 1) * ef.enemyHit) : Infinity;
    const back = rules.getTightFilletBacklash(loss, R), start = Math.max(0, S.hp - back);
    if (loss >= start) {
      const hair = S.skills['rescue-hair'];
      if (hair?.charges) { hair.charges--; S.rescues++; S.hp = Math.max(1, Math.ceil(S.maxHp * .35)); S.events.push(`F${f} 毫毛替命 ${e.name}`); return 'rescued'; }
      S.deaths++; S.events.push(`F${f} 败亡 ${e.name}`); return 'dead';
    }
    const g = rules.getBattleRewards(e, f);
    S.hp = start - loss; S.low = Math.min(S.low ?? 1, S.hp / S.maxHp); S.coin += e.coin; S.atk += g.atk; S.def += g.def; S.maxHp += g.hp; S.hp += g.hp; S.keys.red += g.red; S.lossTotal += loss + back;
    rules.gainExperience(g.xp);
    if (!e.hiddenBoss) S.removed[key(f, e.x, e.y)] = 1;
    if (e.elite) S.flags.shards++;
    if (e.boss || e.elite) S.events.push(`F${S.floor}${f !== S.floor ? `→${f}` : ''} ${e.name} -${loss + back}/${S.maxHp}`);
    return 'won';
  }
  function interactFree(e, f) {
    if (e.type === 'item') {
      if (e.item === 'mirror') S.hasMirror = true;
      else if (e.item === 'skill') rules.unlockSkill(e.skillId);
      else if (['bossRelic', 'gemAtk', 'gemDef'].includes(e.item)) rules.registerArtifact(e);
      else if (e.item === 'potion') { S.hp += rules.potionHeal(f); S.maxHp = Math.max(S.maxHp, S.hp); }
      else S.keys[e.item]++;
    } else if (e.type === 'npc') {
      if (e.mentor) { if (e.artifactId) rules.registerArtifact({ artifactId: e.artifactId, art: e.artifactId, name: e.artifactId }); else rules.unlockSkill(e.skillId); }
      else {
        for (const [k, v] of Object.entries(e.reward || {})) { if (k in S.keys) S.keys[k] += v; else { S[k] += v; if (k === 'hp') S.maxHp = Math.max(S.maxHp, S.hp); } }
        if (['bajie', 'shaseng', 'bailong'].includes(e.npc) && !S.companions.includes(e.npc)) S.companions.push(e.npc);
      }
    } else if (e.type === 'secret') {
      const n = rules.secretBonus(f);
      if (e.secret === 0) S.atk += n; else if (e.secret === 1) S.def += n; else { S.coin += 18 + f; S.keys.yellow++; }
    } else if (e.type === 'adventure') {
      const r = rules.getAdventureRewards(f);
      if (f % 14 !== 0) { S.atk += r.braveAtk; S.maxHp += r.braveHp; S.hp += r.braveHp; S.coin += r.braveCoin; }
      else { S.def += r.calmDef; S.maxHp += r.calmHp; S.hp += r.calmHp; S.coin += r.calmCoin; }
    }
    S.removed[key(f, e.x, e.y)] = 1;
  }
  function shop(f) {
    for (let guard = 0; guard < 200; guard++) {
      const o = rules.getShopOffers(f), kind = S.hp < S.maxHp * .3 ? 'hp' : S.shopBuys % 2 ? 'def' : 'atk';
      if (S.coin < o[kind].cost) break;
      S.coin -= o[kind].cost; S.shopBuys++;
      if (kind === 'hp') { S.hp += o.hp.gain; S.maxHp += o.hp.gain; } else S[kind] += o[kind].gain;
    }
  }
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function playFloor(f, mode) {
    const map = floors[f]; let shopped = false;
    for (let step = 0; step < 500; step++) {
      const ents = map.entities.filter(e => !S.removed[key(f, e.x, e.y)]), at = new Map(ents.map(e => [`${e.x},${e.y}`, e]));
      const seen = new Set(['1,9']), queue = [[1, 9]];
      while (queue.length) {
        const [x, y] = queue.shift();
        for (const [dx, dy] of dirs) {
          const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
          if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || seen.has(k) || map.grid[ny][nx] === 'wall') continue;
          const e = at.get(k); if (e && e.type !== 'shop') continue;
          seen.add(k); queue.push([nx, ny]);
        }
      }
      const frontier = ents.filter(e => !seen.has(`${e.x},${e.y}`) && dirs.some(([dx, dy]) => seen.has(`${e.x + dx},${e.y + dy}`)));
      if (P.shop && !shopped && ents.some(e => e.type === 'shop' && seen.has(`${e.x},${e.y}`))) { shop(f); shopped = true; }
      const free = frontier.find(e => (e.type === 'item' && (!e.sealedBy || S.removed[e.sealedBy])) || (e.type === 'npc' && e.npc !== 'tangseng') || e.type === 'secret' || e.type === 'adventure');
      if (free) { interactFree(free, f); continue; }
      const reserved = color => ents.some(g => g.mainGate && g.door === color) && !ents.some(g => g.gateKey && g.item === color) ? 1 : 0;
      const door = frontier.find(e => e.type === 'door' && S.keys[e.door] > (e.vault ? reserved(e.door) : 0));
      if (door) { S.keys[door.door]--; S.removed[key(f, door.x, door.y)] = 1; continue; }
      const up = frontier.find(e => e.type === 'stairs' && e.direction === 'up' && !(f === TOTAL && ents.some(x => x.final)));
      const foes = frontier.filter(e => e.type === 'enemy').map(e => ({ e, loss: harmless ? 0 : predict(e) })).filter(o => o.loss < S.hp && !(skipElites && o.e.elite)).sort((a, b) => a.loss - b.loss);
      let pick = foes.find(o => o.loss <= S.hp * (o.e.elite || (o.e.boss && !o.e.final) ? P.big : mode === 'revisit' ? P.revisit : P.th));
      if (!pick && mode === 'first' && f === TOTAL) pick = foes.find(o => o.e.final && !frontier.some(x => x.type === 'item' || x.type === 'door'));
      if (!pick && mode === 'first' && !up) pick = foes.find(o => !o.e.elite);
      if (pick) {
        const r = fight(pick.e, f);
        if (r === 'dead') return 'dead';
        if (r === 'won' && pick.e.final) {
          if (S.flags.shards >= 3) {
            S.hp = Math.max(S.hp, S.maxHp);
            const six = rules.getSixEarStats();
            if (fight({ ...six, x: 0, y: 0 }, f) !== 'won') return 'dead';
            S.events.push('六耳猕猴 已伏');
          }
          return 'win';
        }
        continue;
      }
      return mode === 'revisit' ? 'ok' : up ? 'up' : 'stuck';
    }
    return 'loop';
  }
  for (let f = 1; f <= TOTAL; f++) {
    S.floor = f;
    if (f > 1) { rules.gainExperience(3 + Math.ceil(f / 3)); S.hp += Math.min(f === TOTAL ? S.maxHp : rules.floorEntryHeal(), Math.max(0, S.maxHp - Math.floor(S.hp))); }
    if (P.backtrack) for (let g = 1; g < f; g++) if (playFloor(g, 'revisit') === 'dead') return { ...S, result: 'dead', at: f };
    const snapshot = { f, hp: Math.floor(S.hp), maxHp: S.maxHp, atk: S.atk, def: S.def, level: S.level, coin: S.coin, artifacts: JSON.parse(JSON.stringify(S.artifacts)), skills: JSON.parse(JSON.stringify(S.skills)), companions: [...S.companions], hasMirror: S.hasMirror };
    S.trace.push(snapshot);
    let r = playFloor(f, 'first');
    // 卡住时像真人一样主动拔毛疗伤再试
    while (r === 'stuck' && S.skills['rescue-hair']?.charges && S.hp < Math.ceil(S.maxHp * .35)) { S.skills['rescue-hair'].charges--; S.hp = Math.ceil(S.maxHp * .35); S.rescues++; S.events.push(`F${f} 拔毛疗伤`); r = playFloor(f, 'first'); }
    if (r === 'win') return { ...S, result: 'win', at: f };
    if (r !== 'up') return { ...S, result: r, at: f };
  }
  return { ...S, result: 'unfinished', at: TOTAL };
}

// 每档难度必须满足的通关要求：简单连从不回头的休闲玩家也能稳过；中等要求会回头清怪的普通/赶路玩家稳过；困难要求老练玩家稳过。
export const requirements = { easy: ['casual', 'hasty', 'steady', 'expert'], normal: ['hasty', 'steady', 'expert'], hard: ['expert'] };

function main() {
  const report = process.argv.includes('report'), runs = 12, failures = [];
  const summary = [];
  for (const difficulty of ['easy', 'normal', 'hard']) {
    for (const profile of Object.keys(profiles)) {
      const results = Array.from({ length: runs }, (_, i) => simulate({ difficulty, profile, seed: i + 1 }));
      const wins = results.filter(r => r.result === 'win').length, required = requirements[difficulty].includes(profile);
      const fails = results.filter(r => r.result !== 'win').map(r => `${r.result}@${r.at}`);
      const avg = k => Math.round(results.reduce((s, r) => s + r[k], 0) / runs * 10) / 10;
      summary.push(`${data.difficultyBook[difficulty].name} · ${profiles[profile].label}：通关 ${wins}/${runs} · 气血消耗率 ${Math.round(results.reduce((t, r) => t + r.lossTotal / (r.lossTotal + r.hp), 0) / runs * 100)}% · 最低血线 ${Math.round(Math.min(...results.map(r => r.low ?? 1)) * 100)}%${fails.length ? `（${[...new Set(fails)].join('、')}）` : ''} · 平均毫毛替命 ${avg('rescues')} 次 · 等级 LV${avg('level')}${required ? '' : ' · 不作要求'}`);
      if (required && wins < runs) failures.push(`${data.difficultyBook[difficulty].name}难度下${profiles[profile].label}无法稳定通关：${fails.join('、')}`);
      if (report && profile === requirements[difficulty][0]) {
        const r = results[0];
        console.log(`\n== ${data.difficultyBook[difficulty].name} · ${profiles[profile].label} ==`);
        for (const t of r.trace.filter(t => t.f % 9 === 1 || t.f === r.trace.length)) console.log(`  第 ${String(t.f).padStart(2)} 难  LV${t.level}  攻 ${t.atk}  防 ${t.def}  气血 ${t.hp}/${t.maxHp}  功德 ${t.coin}`);
        console.log('  ' + r.events.filter(e => /败亡|替命|如来|六耳/.test(e)).join('；'));
      }
    }
  }
  console.log(summary.join('\n'));
  if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
  console.log('三档难度通关模拟通过。');
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
