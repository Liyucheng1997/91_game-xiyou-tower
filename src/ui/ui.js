// 界面层：HUD、头顶损血、对话、面板。只读 Game，不改状态。
import * as THREE from 'three';
import { RELICS, SKILLS, TRAITS, REGIONS, COMPANIONS, regionOf, cn, DIFFS } from '../data/world.js';
import { isFoe } from '../core/game.js';
import { icon, FRAMES } from '../render/sprites.js';
import { wx, wz } from '../render/stage.js';

export const $ = s => document.querySelector(s);
export const el = (h, p) => { const t = document.createElement('template'); t.innerHTML = h.trim(); const n = t.content.firstElementChild; p?.append(n); return n; };
export const fmt = n => { const v = Math.round(n); return Math.abs(v) >= 100000 ? v.toLocaleString('en-US') : String(v); };
const NAME = { atk: '攻击', def: '防御', hp: '气血', gold: '功德', hair: '毫毛', y: '黄钥匙', b: '蓝钥匙', r: '红钥匙' };
const KEYI = { y: 'key-yellow', b: 'key-blue', r: 'key-red' };
const pause = ms => new Promise(r => setTimeout(r, ms));

export class UI {
  constructor(app) {
    this.app = app; this.L = $('#labels'); this.F = $('#fxlayer');
    this.lb = new Map(); this.bars = new Map(); this.floats = new Set(); this.v = new THREE.Vector3(); this.last = {};
    app.eng.updates.add(() => this.place());
  }

  // ---------- 跟随世界坐标的元素 ----------
  put(n, p) { const s = this.app.eng.project(p); n.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; }
  place() {
    if (this.app.game && this.app.mode === 'play') for (const [i, n] of this.lb) { this.v.set(wx(i % 11), .02, wz(i / 11 | 0) + .5); this.put(n.n, this.v); }
    for (const f of this.floats) this.put(f.n, f.p);
    for (const [a, n] of this.bars) { this.v.copy(a.g.position).add(a.off); this.v.y += a.h + .12; this.put(n, this.v); }
  }
  attach(html, p) {
    const n = el(html, this.F), f = { n, p }; this.floats.add(f); this.put(n, p);
    n.firstChild.onanimationend = () => { n.remove(); this.floats.delete(f); };
  }
  float(text, p, cls = 'hit') { this.attach(`<div class="fl ${cls}"><b>${typeof text === 'number' ? fmt(text) : text}</b></div>`, p.clone().add(new THREE.Vector3((Math.random() - .5) * .25, 0, 0))); }
  stamp(text, p) { this.attach(`<div class="stamp"><b>${text}</b></div>`, p.clone()); }
  bar(a, k) {
    let n = this.bars.get(a);
    if (k == null) { n?.remove(); this.bars.delete(a); return; }
    if (!n) { n = el('<div class="eb"><i></i></div>', this.F); this.bars.set(a, n); }
    n.firstChild.style.width = k * 100 + '%';
  }
  hideLabels(v) { this.L.classList.toggle('hide', v); $('#hud').classList.toggle('off', v); }
  /** 每只妖怪脚下的损血数字，与真实结算同源 */
  labels() {
    const g = this.app.game, seen = new Set(), s = g.st, dark = g.dark();
    if (g.has('demon-mirror')) g.each(s.floor, (c, x, y) => {
      if (!isFoe(c) || (dark && Math.hypot(x - s.x, y - s.y) > 3.2)) return;
      const i = y * 11 + x, f = g.forecast(g.foe(x, y));
      const t = f.never ? '打不动' : f.loss === 0 ? '无伤' : fmt(f.loss);
      const k = f.never ? 'no' : !f.can ? 'bad' : f.loss === 0 ? 'safe' : f.loss > s.hp * .33 ? 'warn' : 'ok';
      seen.add(i);
      let n = this.lb.get(i);
      if (!n) { n = { n: el('<div class="lb"><b></b></div>', this.L) }; this.lb.set(i, n); }
      const cls = `lb ${k}${g.armed.size ? ' armed' : ''}`;
      if (n.n.className !== cls) n.n.className = cls;
      if (n.t !== t) n.n.firstChild.textContent = n.t = t;
    });
    for (const [i, n] of this.lb) if (!seen.has(i)) { n.n.remove(); this.lb.delete(i); }
  }

  // ---------- 常驻 HUD ----------
  hud() {
    const g = this.app.game, s = g.st, L = this.last, R = REGIONS[regionOf(s.floor)], stat = $('#stat');
    const up = k => (L[k] != null && s[k] > L[k] ? ' up' : '');
    const relics = s.relics.map(r => `<button data-tip="${RELICS[r].name} · ${RELICS[r].skill}：${RELICS[r].text}" aria-label="${RELICS[r].name}"><img src="${icon(r)}" alt=""></button>`)
      .concat(s.pals.map(p => `<button data-tip="${COMPANIONS[p].name}：${COMPANIONS[p].text}" aria-label="${COMPANIONS[p].name}"><img src="${icon(COMPANIONS[p].sprite + '0')}" alt=""></button>`));
    stat.innerHTML = `
      <div class="who"><div class="face"><img src="${icon('wukong0', 180)}" alt=""></div><div><strong>孙悟空</strong><span>${s.lv} 级 · ${DIFFS[s.diff].name}</span></div></div>
      <div class="xp" title="修为 ${s.exp} / ${g.need()}"><i style="width:${s.exp / g.need() * 100}%"></i></div>
      <div class="hp${s.hp < g.stats.peach * 2.5 ? ' low' : ''}"><label>气血</label><b>${fmt(s.hp)}</b></div>
      <div class="row${up('atk')}"><label>攻击</label><b>${fmt(s.atk)}</b></div>
      <div class="row${up('def')}"><label>防御</label><b>${fmt(s.def)}</b></div>
      <div class="row${up('gold')}"><label>功德</label><b>${fmt(s.gold)}</b></div>
      <div class="keys">${['y', 'b', 'r'].map(k => `<span class="${s.keys[k] ? '' : 'z'}"><img src="${icon(KEYI[k])}" alt="${NAME[k]}">${s.keys[k]}</span>`).join('')}</div>
      ${relics.length ? `<div class="relics">${relics.join('')}</div>` : ''}`;
    stat.querySelectorAll('[data-tip]').forEach(b => { b.title = b.dataset.tip; b.onclick = () => this.toast(b.dataset.tip, 4200); });
    if (L.floor !== s.floor) {
      const [a, b] = R.trials[(s.floor - 1) % 9].split(' · ');
      $('#where').innerHTML = `<div class="no">第${cn(s.floor)}难</div><div class="po">${a}<br>${b}</div><div class="rg">${R.name}</div>`;
    }
    this.last = { atk: s.atk, def: s.def, gold: s.gold, floor: s.floor };
    document.documentElement.style.setProperty('--accent', this.app.stage.T?.accent || '#e2b566');
    this.skills(); this.tools(); this.labels();
  }
  skills() {
    const g = this.app.game, s = g.st, n = $('#skills');
    if (!s.skills.length && !s.hair) { n.innerHTML = ''; return; }
    n.innerHTML = Object.entries(SKILLS).filter(([k]) => s.skills.includes(k)).map(([k, v]) => {
      const on = g.armed.has(k);
      return `<button class="sk${on ? ' on' : ''}${s.hair < v.cost && !on ? ' lock' : ''}" data-k="${k}" aria-pressed="${on}" aria-label="${v.name}" title="${v.name}（耗 ${v.cost} 根毫毛）：${v.text}">${v.glyph}<small>${v.cost}</small><kbd>${v.key}</kbd></button>`;
    }).join('') + `<div class="hair${s.hair > (this.hairN ?? 0) ? ' pop' : ''}" title="毫毛：施展神通所用"><img src="${icon('rescue-hair')}" alt="毫毛">${s.hair}</div>`;
    this.hairN = s.hair;
    n.querySelectorAll('.sk').forEach(b => { b.onclick = () => this.app.arm(b.dataset.k); });
  }
  tools() {
    const a = this.app, g = a.game, n = $('#tools');
    const list = [['悔', '撤回上一次行动（Z）', () => a.undo(), !g.hist.length], ['鉴', '本层妖鉴（E）', () => a.bestiary()]];
    if (g.st.floor > 1 && g.cell(g.st.x, g.st.y) === 'S') list.push(['下', '下楼（Enter）', () => a.descend()]);
    list.push(g.st.cloud ? ['云', '筋斗云（M）', () => a.openTower()] : ['塔', '看塔（M）', () => a.openTower()]);
    list.push(['歇', '歇脚与设置（Esc）', () => a.menu()]);
    n.innerHTML = '';
    for (const [t, d, f, dis] of list) el(`<button title="${d}" aria-label="${d}"${dis ? ' disabled' : ''}>${t}</button>`, n).onclick = f;
  }
  hpDrop(v) {
    this.app.shownHp -= v;
    const n = $('#stat .hp'); if (!n) return;
    n.querySelector('b').textContent = fmt(Math.max(0, this.app.shownHp));
    n.classList.remove('drop'); void n.offsetWidth; n.classList.add('drop');
  }
  toast(t, ms = 2000) { const n = $('#toast'); n.textContent = t; n.classList.add('show'); clearTimeout(this.tt); this.tt = setTimeout(() => n.classList.remove('show'), ms); }

  // ---------- 悬停信息 ----------
  card(x, y) {
    const g = this.app.game, n = $('#card'), s = g.st;
    if (x == null || (g.dark() && Math.hypot(x - s.x, y - s.y) > 3.2)) return n.classList.remove('show');
    const c = g.cell(x, y), S = g.stats;
    let html = '';
    if (isFoe(c)) html = this.foeHtml(g.foe(x, y));
    else {
      const K = {
        a: ['定海神铁', `攻击 +${S.gemA}`], d: ['护心龙鳞', `防御 +${S.gemD}`], p: ['蟠桃', `气血 +${g.peach(1)}`], P: ['九千年蟠桃', `气血 +${g.peach(3)}`], h: ['毫毛', '施展神通所用。'],
        y: ['黄门', '要一把黄钥匙。'], b: ['蓝门', '要一把蓝钥匙，里面多半是好东西。'], r: ['红门', '要一把红钥匙，一域只有一把。'], G: ['诛妖门', '打倒守在两侧的妖怪，它自己会开。'],
        '~': ['业火', g.lavaCost() ? `踏一步，损 ${g.lavaCost()} 气血。` : '火尖枪在手，烧不着你。'], o: ['浮骨', `还承得住 ${2 - (g.mark().o?.[y * 11 + x] || 0)} 次。`], w: ['情丝', '扯断它，本层妖怪攻击涨半成。'],
        '+': ['血祭坛', '献一成半当前气血，换攻防。'], '%': ['子母井', '通向另一口井。'], L: ['长明灯', '触亮它，整层复明。'], $: ['土地庙', '功德可换仙缘，每求一次更贵。'], e: ['奇遇', '停下来看看。'],
        E: ['云梯', '登临下一难。'], S: ['来路', s.floor > 1 ? '站上去按 Enter 下楼。' : '塔尖之下，只有云。'],
        Y: ['黄钥匙', '开黄门。'], B: ['蓝钥匙', '开蓝门。'], R: ['红钥匙', '开红门，一域只有一把。'],
      }[c] || (c === 'x' && s.eyes ? ['暗格', '火眼看得见，墙后有东西。'] : '<>^v'.includes(c) ? ['风道', '会被一路吹走，且不能逆行。'] : null);
      if (K) html = `<h4>${K[0]}</h4><p>${K[1]}</p>`;
    }
    if (!html) return n.classList.remove('show');
    if (this.ch !== html) { n.innerHTML = html; this.ch = html; }
    n.classList.add('show');
  }
  foeHtml(e) {
    const g = this.app.game, f = g.forecast(e), cr = g.critical(e), known = g.has('demon-mirror');
    const res = !known ? '尚无照妖镜，算不出胜负。'
      : f.never ? `<span class="bad">打不动。攻击还差 ${f.need - g.st.atk}。</span>`
      : f.can ? `${f.rounds} 回合，损 <b class="${f.loss ? '' : 'good'}">${fmt(f.loss)}</b>` : `<span class="bad">必败。要损 <b>${fmt(f.loss)}</b></span>`;
    return `<h4>${e.name}<small>${e.elite ? '远古劫主' : e.boss ? '本域首领' : ''}</small></h4>
      <div class="st"><span>气血<b>${fmt(e.hp)}</b></span><span>攻击<b>${fmt(f.eAtk || e.atk)}</b></span><span>防御<b>${fmt(e.def)}</b></span></div>
      <div class="res">${res}</div>${known && cr && cr.loss > 0 ? `<p>攻击再加 ${cr.atk}，少损 ${fmt(cr.loss)}。</p>` : ''}
      ${e.traits.map(t => `<p><em>${TRAITS[t][0]}</em>${TRAITS[t][1]}</p>`).join('')}`;
  }

  // ---------- 电影层 ----------
  cinema(v) { if (v) $('#toast').classList.remove('show'); $('#cine').classList.toggle('on', v); }
  veil(on, white = false, ms = 500) {
    const n = $('#veil'); n.style.transitionDuration = ms + 'ms'; n.classList.toggle('white', white); n.classList.toggle('on', on);
    return pause(ms);
  }
  /** 等一次点击或按键；auto 毫秒后自动继续 */
  press(auto = 0) {
    return new Promise(done => {
      let t = 0;
      const off = () => { removeEventListener('pointerdown', d, true); removeEventListener('keydown', k, true); clearTimeout(t); done(); };
      const d = e => { e.stopPropagation(); this.app.audio.unlock(); off(); };
      const k = e => { if (e.repeat || ['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); off(); };
      setTimeout(() => { addEventListener('pointerdown', d, true); addEventListener('keydown', k, true); }, 140);
      if (auto) t = setTimeout(off, auto);
    });
  }
  async type(n, text, cps = 36) {
    let skip = false;
    const d = e => { skip = true; e.stopPropagation(); }, k = e => { if (!e.repeat && e.key !== 'Tab') { skip = true; e.stopPropagation(); e.preventDefault(); } };
    addEventListener('pointerdown', d, true); addEventListener('keydown', k, true);
    n.textContent = '';
    const vis = document.createTextNode(''), ghost = document.createElement('span'); ghost.style.opacity = 0; ghost.textContent = text; n.append(vis, ghost);
    for (let i = 1; i <= text.length && !skip; i++) {
      vis.data = text.slice(0, i); ghost.textContent = text.slice(i);
      if (i % 3 === 0) this.app.audio.sfx('voice');
      await pause(1000 / cps * ('，。！？…\n'.includes(text[i - 1]) ? 4 : 1));
    }
    vis.data = text; ghost.textContent = '';
    removeEventListener('pointerdown', d, true); removeEventListener('keydown', k, true);
  }
  async bossCard(e, side) {
    this.side = side;
    const n = el(`<div class="nm ${side}"><small>${e.title}</small><b>${e.name}</b><p></p></div>`, $('#boss'));
    this.app.audio.sfx('title'); await pause(420); await this.type(n.querySelector('p'), e.intro); await this.press(3600); n.remove();
  }
  bossBars(e, mine, foe) {
    const b = $('#boss'); let n = b.querySelector('.bars');
    if (!e) { n?.remove(); return; }
    if (!n) { this.bm = Math.max(mine, 1); n = el(`<div class="bars"><div><span>孙悟空<em></em></span><u><i></i></u></div><div class="foe"><span>${e.name}<em></em></span><u><i></i></u></div></div>`, b); }
    const [i1, i2] = n.querySelectorAll('i'), [m1, m2] = n.querySelectorAll('em');
    i1.style.width = Math.max(0, mine / this.bm * 100) + '%'; i2.style.width = Math.max(0, foe / e.hp * 100) + '%';
    m1.textContent = fmt(Math.max(0, mine)); m2.textContent = fmt(Math.max(0, foe));
  }
  shout(t) { const n = el(`<div class="shout">${t}</div>`, $('#boss')); n.onanimationend = () => n.remove(); }
  async bossDefeat(e) {
    const n = el(`<div class="nm fin ${this.side}"><small>心魔一破</small><b>${e.name.split(' ')[0]}·伏</b><p></p></div>`, $('#boss'));
    this.app.audio.sfx('relic'); await this.type(n.querySelector('p'), e.defeat); await this.press(5000); n.remove();
  }

  // ---------- 对话 ----------
  gotHtml(got) {
    if (!got) return '';
    const im = n => `<img src="${icon(n)}" alt="">`, out = [];
    for (const [k, v] of Object.entries(got)) {
      if (!v) continue;
      if (k === 'relic') out.push(`${im(v)}${RELICS[v].name}<em>${RELICS[v].text}</em>`);
      else if (k === 'skill') out.push(`<i>${SKILLS[v].glyph}</i>${SKILLS[v].name}<em>${SKILLS[v].text}（按 ${SKILLS[v].key}，耗 ${SKILLS[v].cost} 根毫毛）</em>`);
      else if (k === 'cloud') out.push(`${im('somersault-cloud')}筋斗云<em>按 M 看塔，飞回去过的任意一难</em>`);
      else if (k === 'eyes') out.push(`${im('fiery-eyes')}火眼金睛<em>墙后的暗格，从此看得见</em>`);
      else if (k === 'join') out.push(`${im(COMPANIONS[v].sprite + '0')}${COMPANIONS[v].name}同行<em>${COMPANIONS[v].text}</em>`);
      else if (NAME[k]) { const i = KEYI[k] || { hair: 'rescue-hair', hp: 'peach' }[k]; out.push(`${i ? im(i) : `<i>${{ atk: '攻', def: '防', gold: '德' }[k]}</i>`}${NAME[k]} ${v > 0 ? '+' : ''}${fmt(v)}`); }
    }
    return out.length ? `<div class="got">${out.map(o => `<span>${o}</span>`).join('')}</div>` : '';
  }
  async talk({ who = '', sprite, head = '', text = '', got, art, opts }) {
    const n = $('#talk'); n.className = art ? 'art' : '';
    const src = sprite ? icon(FRAMES[sprite + '0'] ? sprite + '0' : sprite, 360) : '';
    n.innerHTML = `${art ? `<div class="pic" style="background-image:url(${this.app.art[art]})"></div>` : ''}<div class="in">${src ? `<img src="${src}" alt="">` : ''}<div class="tx"><small>${head}</small><h3>${who}</h3><p></p><div class="more"></div></div>${opts ? '' : '<span class="go">点击继续</span>'}</div>`;
    if (text) await this.type(n.querySelector('p'), text);
    const more = n.querySelector('.more'); more.innerHTML = this.gotHtml(got);
    const pick = opts ? await this.pickOne(more, opts) : (await this.press(), 0);
    n.classList.add('off');
    return pick;
  }
  pickOne(parent, opts, cls = 'opts') {
    return new Promise(done => {
      const box = el(`<div class="${cls}">${opts.map((o, i) => `<button class="btn${i ? '' : ' pri'}">${Array.isArray(o) ? `${o[0]}<small>${o[1]}</small>` : o}</button>`).join('')}</div>`, parent);
      box.querySelectorAll('button').forEach((b, i) => { b.onclick = e => { e.stopPropagation(); this.app.audio.sfx('ui'); box.remove(); done(i); }; });
      box.querySelector('button').focus({ preventScroll: true });
    });
  }
  async line(who, text) {
    const n = $('#talk'); n.className = '';
    n.innerHTML = `<div class="in"><div class="tx" style="text-align:center"><h3>${who}</h3><p></p></div></div>`;
    await this.type(n.querySelector('p'), text); await this.press(3200); n.classList.add('off');
  }
  async choose(opts) { const n = $('#talk'); n.className = ''; n.innerHTML = ''; const i = await this.pickOne(n, opts, 'corner'); n.classList.add('off'); return i; }

  // ---------- 面板与章节 ----------
  panel(html, bind) {
    const n = $('#panel'), close = () => n.classList.add('off');
    n.innerHTML = `<div class="bx"><button class="x" aria-label="关闭">×</button>${html}</div>`; n.classList.remove('off');
    this.closePanel = close; n.onpointerdown = e => { if (e.target === n) close(); }; n.querySelector('.x').onclick = close;
    bind?.(n, close);
  }
  get panelOpen() { return !$('#panel').classList.contains('off'); }
  async prologue(text) {
    const n = el('<div class="chap pro"><p></p></div>', document.body); n.querySelector('p').textContent = text;
    await this.press(5200); this.fadeOut(n);
  }
  async chapter(r, story) {
    const R = REGIONS[r];
    const n = el(`<div class="chap"><small>第${cn(r + 1)}域 · 心猿「${R.stage}」</small><b>${R.name}</b><h4>${story.title}</h4><p></p>${R.rule ? `<div class="rule"><em>${R.rule[0]}</em>${R.rule[1]}</div>` : ''}<div class="go">点击继续</div></div>`, document.body);
    this.app.audio.sfx('title'); await pause(900); await this.type(n.querySelector('p'), story.body, 44); await this.press(); this.fadeOut(n);
  }
  fadeOut(n) { n.style.transition = 'opacity .5s'; n.style.opacity = 0; n.style.pointerEvents = 'none'; setTimeout(() => n.remove(), 520); }
}
