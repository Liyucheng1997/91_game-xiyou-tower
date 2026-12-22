// 八十一难 · 倒悬塔 —— 入口：流程、输入、事件播放
import * as THREE from 'three';
import DATA from './gen/floors.js';
import atlasUrl from './gen/atlas.webp';
import aMind from './gen/story-mind.webp';
import aWu from './gen/story-wu.webp';
import aZhan from './gen/story-zhan.webp';
import aMi from './gen/story-mi.webp';
import aReveal from './gen/story-reveal.webp';
import aCamel from './gen/story-camel.webp';
import { SIZE, FLOORS, REGIONS, RELICS, SKILLS, EVENTS, DIFFS, TRAITS, regionOf, cn } from './data/world.js';
import * as STORY from './data/story.js';
import { Game, freshState, DIRS, isFoe } from './core/game.js';
import { Engine, clock, tween, wait, Ease } from './render/engine.js';
import { loadAtlas, updateBillboard, icon } from './render/sprites.js';
import { Sky } from './render/sky.js';
import { FX } from './render/fx.js';
import { Stage, wx, wz, terrU } from './render/stage.js';
import { Tower, floorY } from './render/tower.js';
import { THEMES } from './render/themes.js';
import { UI, $, el, fmt } from './ui/ui.js';
import { audio } from './audio/audio.js';
import { playBattle, sixEar } from './battle.js';

const SAVE = 'journey-tower-save-v3', MARKS = 'journey-tower-marks-v3', OPT = 'journey-tower-opt-v3';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 存储不可用时照常游玩 */ } };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const KEYDIR = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };

class App {
  async boot() {
    this.opt = { music: .7, sfx: .8, speed: 0, quality: 'auto', ...read(OPT, {}) };
    this.audio = audio; this.clock = clock; audio.vol.music = this.opt.music; audio.vol.sfx = this.opt.sfx;
    this.art = { mind: aMind, wu: aWu, zhan: aZhan, mi: aMi, reveal: aReveal, camel: aCamel };
    await Promise.all([loadAtlas(atlasUrl), document.fonts.load('40px ZT', '八十一难').catch(() => {}), document.fonts.load('16px WK', '八十一难').catch(() => {})]);
    const e = this.eng = new Engine($('#gl'));
    this.sky = new Sky(e); this.fx = new FX(e); this.stage = new Stage(e, this.sky, this.fx); this.tower = new Tower(e); this.ui = new UI(this);
    this.mode = 'boot'; this.held = new Set();
    e.setQuality(this.opt.quality);
    e.updates.add(() => {
      updateBillboard(e.rig); this.sky.update();
      if (!this.inTower && this.game) { const h = this.stage.hero.g.position; e.focusPt.set((e.rig.x + h.x) / 2, .4, (e.rig.z + h.z) / 2); } else e.focusPt.set(e.rig.x, e.rig.y, e.rig.z);
    });
    e.onresize = () => { this.insets(); if (this.mode === 'play') Object.assign(e.goal, this.home); if (this.inTower && this.mode !== 'fx') Object.assign(e.goal, this.towerCam()); };
    this.insets(); this.input(); e.start();
    this.title(true);
    $('#boot').style.opacity = 0; setTimeout(() => $('#boot').remove(), 900);
    const jump = /[?&]floor=(\d+)/.exec(location.search);
    if (jump) this.roam(Math.min(FLOORS, Math.max(1, +jump[1])));
  }
  /** 棋盘要避开界面占用的区域 */
  insets() {
    const w = innerWidth, h = innerHeight, wide = w > h;
    this.eng.view = wide ? (w < 1080 ? { left: 196, right: 150, top: 8, bottom: 62 } : { left: 236, right: 190, top: 6, bottom: 70 }) : { left: 0, right: 0, top: 128, bottom: 150 };
    this.home = this.eng.frame(wide ? 12.1 : 11.7, wide ? .9 : 1);
  }

  // ---------- 标题与塔 ----------
  towerMode(on) {
    this.inTower = on; this.tower.show(on);
    this.stage.g.visible = this.stage.hero.g.visible = !on; this.stage.cursor.visible = false; this.stage.showPath(null);
    terrU.uBuild.value = 1; terrU.uSink.value.w = 0; this.stage.cine = 0;
    const F = this.eng.scene.fog, P = this.eng.post;
    if (on) { F.density = this.stage.region === 8 ? .0022 : .0042; P.dof = P.tilt = 0; } else { P.dof = .8; P.tilt = .55; F.density = THEMES[this.stage.region].fog[1] * .55; }
  }
  towerCam() {
    const wide = innerWidth > innerHeight, t = this.mode === 'title';
    return { x: 0, y: wide ? 42 : t ? 26 : 40, z: 0, pitch: .05, dist: wide ? 176 : 250, fov: 34, ox: wide && t ? -.2 : 0, oy: 0 };
  }
  title(first) {
    this.mode = 'title'; this.ui.hideLabels(true); this.roaming = false;
    const s = read(SAVE), e = this.eng;
    this.stage.setRegion(s ? regionOf(s.floor) : 0); this.stage.dark = 0; this.towerMode(true); this.tower.paint(s ? s.seen : [1], 0);
    e.moveId++; e.locked = false; Object.assign(e.goal, this.towerCam(), { yaw: .5 }); Object.assign(e.rig, e.goal, { dist: first ? 260 : 176 }); e.follow = first ? .9 : 3;
    e.post.fade = 1; tween(2, k => { e.post.fade = 1 - k; }, Ease.io, true); audio.play('title');
    const t = $('#title');
    const main = () => {
      t.innerHTML = `<h1>${[...'八十一难'].map((c, i) => `<span style="animation-delay:${.35 + i * .14}s">${c}</span>`).join('')}</h1><p>倒悬塔</p><nav></nav><div class="foot">塔尖朝下，扎进云海。往上打，打到底便是天。</div>`;
      const nav = t.querySelector('nav');
      const add = (l, d, f) => { el(`<button><span>${l}</span>${d ? `<small>${d}</small>` : ''}</button>`, nav).onclick = () => { audio.unlock(); audio.sfx('ui'); f(); }; };
      const sv = read(SAVE);
      if (sv && !sv.done) add('续缘', `第${cn(sv.floor)}难 · ${REGIONS[regionOf(sv.floor)].name}`, () => this.resume(sv));
      add('入塔', sv && !sv.done ? '从头再来，会盖掉现有进度' : '', diff);
      add('神游', '任选一难看看，不动存档', () => { t.classList.add('off'); this.openTower(true); });
      add('旧版', '今年夏天的那座塔', () => { location.href = 'classic/index.html'; });
    };
    const diff = () => {
      const nav = t.querySelector('nav'); nav.className = 'diff'; nav.innerHTML = '';
      for (const [k, d] of Object.entries(DIFFS)) el(`<button><i>${d.seal}</i><span>${d.name}<small>${d.text}</small></span></button>`, nav).onclick = () => { audio.sfx('title'); this.newGame(k); };
      el('<button><span><small>返回</small></span></button>', nav).onclick = main;
    };
    main(); t.classList.remove('off');
  }
  leaveTitle() { $('#title').classList.add('off'); this.mode = 'fx'; this.eng.follow = 6; }
  async newGame(d) {
    this.leaveTitle(); this.marks = {}; write(MARKS, {}); this.game = new Game(DATA, freshState(d)); this.roaming = false;
    const e = this.eng, cam = [[{ y: 62, dist: 96, yaw: 1.2, ox: 0, oy: 0, pitch: -.12 }, 9], null, [{ y: 40, dist: 128, yaw: 2.2, pitch: .04 }, 8], null, [{ y: -2, dist: 26, yaw: 3.4, pitch: .3 }, 6]];
    for (const [i, p] of STORY.PROLOGUE.entries()) { if (cam[i]) e.moveTo(cam[i][0], cam[i][1], Ease.io, true); await this.ui.prologue(p); }
    await this.enter(true);
  }
  async resume(s) {
    this.leaveTitle(); this.marks = read(MARKS, {}); this.game = new Game(DATA, s); this.roaming = false;
    this.eng.moveTo({ y: floorY(s.floor), dist: 24, ox: 0, oy: 0, pitch: .35 }, 1.5, Ease.in, true); await wait(1, true);
    await this.enter(false);
  }
  /** 从塔图或标题落进当前楼层 */
  async enter(first) {
    const e = this.eng, g = this.game;
    await this.ui.veil(true, true, 420);
    this.towerMode(false); this.stage.build(g); this.shownHp = g.st.hp; terrU.uBuild.value = 0; this.stage.hero.pop = 0; this.stage.g.visible = false;
    e.moveId++; e.locked = false; e.post.fade = 0; e.follow = 6;
    e.snapTo({ ...this.home, dist: this.home.dist * 1.5, pitch: this.home.pitch - .35, yaw: .5 }); audio.play('r' + regionOf(g.st.floor));
    this.ui.veil(false, true, 700); e.moveTo(this.home, 2, Ease.out, true);
    if (first) await this.ui.chapter(0, STORY.CHAPTERS[0]);
    this.stage.g.visible = true; audio.sfx('stairs'); await this.stage.assemble(1); this.ready();
    if (first) { this.markFloor(); this.ui.toast('方向键或 WASD 走动，也可直接点格子。先去见太白金星。', 5000); } else if (this.stage.dark > .5) this.ui.toast('这一层没有光。找到长明灯。', 3000);
  }
  ready() {
    this.mode = 'play'; this.shownHp = this.game.st.hp; Object.assign(this.eng.goal, this.home); this.hv = -2;
    this.ui.cinema(false); this.ui.hideLabels(false); this.ui.hud(); this.save();
  }
  save() { if (!this.roaming) write(SAVE, this.game.st); }
  markFloor() { const s = this.game.st; if (this.roaming || this.marks[s.floor]) return; this.marks[s.floor] = JSON.stringify(s); write(MARKS, this.marks); }
  async roam(f) {
    this.leaveTitle();
    const s = { ...freshState('normal'), ...(DATA.ref?.[f - 1] || {}), floor: f, seen: Array.from({ length: FLOORS }, (_, i) => i + 1), top: FLOORS, cloud: true, f: {}, flags: { shards: 3, told: 3, revealed: f > 45 ? 1 : 0 } };
    this.game = new Game(DATA, s); [s.x, s.y] = this.game.find('S', f); this.roaming = true; this.marks = {};
    await this.enter(false); this.ui.toast(`神游第${cn(f)}难。按 M 换一难，按 Esc 可回标题。`, 4200);
  }
  openTower(roam = this.roaming) {
    if (this.mode !== 'play' && this.mode !== 'title') return;
    const back = this.mode, g = this.game, e = this.eng, n = $('#towerui'), seen = roam ? 'all' : g.st.seen, cur = back === 'title' ? 1 : g.st.floor;
    this.mode = 'tower'; $('#toast').classList.remove('show'); this.ui.hideLabels(true); this.ui.card(null); audio.sfx('cloud'); this.path = null;
    this.towerMode(true); this.tower.paint(seen, cur); e.moveId++; e.locked = false; e.follow = 2.4;
    if (back === 'play') Object.assign(e.rig, { x: 0, z: 0, y: floorY(cur), dist: 20, pitch: .3, fov: 34, ox: 0, oy: 0 });
    Object.assign(e.goal, this.towerCam(), { yaw: .5 });
    let sel = cur; const can = f => roam || seen.includes(f);
    const info = this.towerInfo = f => {
      sel = f; this.tower.mark(f);
      const ok = can(f), go = ok && (roam || (g.st.cloud && f !== g.st.floor)), box = n.querySelector('.fi');
      box.innerHTML = `<b>第${cn(f)}难</b><em>${ok ? REGIONS[regionOf(f)].trials[(f - 1) % 9].split(' · ').join('<br>') : '云深不知处'}</em><div>${ok ? (roam ? '' : this.left(f)) : '还没有走到这里。'}</div>${go ? `<button class="btn pri" data-go>${roam ? '神游此难' : '驾云前往'}</button>` : ''}<button class="btn" data-x>${back === 'title' ? '返回标题' : '回到塔里'}</button>`;
      box.querySelector('[data-go]')?.addEventListener('click', () => this.flyTo(f, roam)); box.querySelector('[data-x]').onclick = () => this.closeTower();
      n.querySelectorAll('.ns button').forEach((b, i) => b.classList.toggle('on', i === regionOf(f)));
    };
    this.closeTower = () => {
      n.classList.add('off'); e.follow = 6;
      if (back === 'title') return this.title(false);
      this.towerMode(false); e.snapTo({ ...this.home, dist: this.home.dist * 1.3 }); this.ready();
    };
    this.towerSel = d => info(Math.min(FLOORS, Math.max(1, sel + d)));
    this.towerGo = () => n.querySelector('[data-go]')?.click();
    n.innerHTML = `<div class="hd"><b>${roam ? '神游' : g.st.cloud ? '筋斗云' : '倒悬塔'}</b><p>${roam ? '任选一难看看。属性按常人进度给足，不动正式存档。' : g.st.cloud ? '一个筋斗十万八千里，只落在亲自走过的地方。' : '亮灯的，是你走过的。'}</p></div><div class="fi"></div><div class="ns">${REGIONS.map((R, i) => `<button${roam || seen.some(f => regionOf(f) === i) ? '' : ' disabled'}>${R.name}</button>`).join('')}</div>`;
    n.querySelectorAll('.ns button').forEach((b, i) => { b.onclick = () => { info(roam ? i * 9 + 1 : Math.min(...seen.filter(f => regionOf(f) === i))); Object.assign(e.goal, { y: floorY(i * 9 + 5), dist: 46, pitch: .1 }); }; });
    n.classList.remove('off'); info(cur);
  }
  left(f) { let foes = 0, it = 0; this.game.each(f, c => { if (isFoe(c)) foes++; if ('adPp*hYBR'.includes(c)) it++; }); return foes || it ? `余下妖怪 ${foes} 只，宝物 ${it} 件。` : '此难已净。'; }
  async flyTo(f, roam) {
    $('#towerui').classList.add('off'); this.mode = 'fx'; const e = this.eng; e.follow = 6; audio.sfx('cloud');
    e.moveTo({ y: floorY(f), dist: 16, pitch: .3, yaw: e.rig.yaw + 1.6, ox: 0, oy: 0 }, 1.2, Ease.in, true); await wait(1, true);
    if (roam) return this.roam(f);
    if (!this.game.fly(f)) { this.towerMode(false); return this.ready(); }
    await this.enter(false);
  }

  // ---------- 输入 ----------
  input() {
    addEventListener('pointerdown', () => audio.unlock(), true);
    addEventListener('keydown', ev => {
      audio.unlock();
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const k = KEYDIR[ev.key], onBtn = document.activeElement?.tagName === 'BUTTON';
      if (this.ui.panelOpen) { if (ev.key === 'Escape') this.ui.closePanel(); return; }
      if (this.mode === 'tower') {
        if (['Escape', 'm', 'M'].includes(ev.key)) this.closeTower();
        else if (k) { ev.preventDefault(); this.towerSel({ up: 1, down: -1, left: -9, right: 9 }[k]); } else if (ev.key === 'Enter' && !onBtn) this.towerGo();
        return;
      }
      if (this.mode !== 'play' && this.mode !== 'fx') return;
      if (k) { ev.preventDefault(); this.path = null; this.held.delete(k); this.held.add(k); if (!ev.repeat) this.tap = k; this.pump(); return; }
      if (this.mode !== 'play') return;
      const s = { 1: 'ding', 2: 'fen', 3: 'po', 4: 'bian' }[ev.key];
      if (s) this.arm(s);
      else if (['z', 'Z', 'Backspace'].includes(ev.key)) this.undo();
      else if (['e', 'E'].includes(ev.key)) this.bestiary();
      else if (['m', 'M'].includes(ev.key)) this.openTower();
      else if (ev.key === 'Escape') this.menu();
      else if (ev.key === 'Enter' && !onBtn) this.descend();
    });
    addEventListener('keyup', ev => { const k = KEYDIR[ev.key]; if (k) this.held.delete(k); });
    addEventListener('blur', () => this.held.clear());
    const c = $('#gl'), ray = new THREE.Raycaster(), plane = new THREE.Plane(V(0, 1, 0), 0), hit = V(0, 0, 0);
    const ndc = ev => new THREE.Vector2(ev.clientX / innerWidth * 2 - 1, 1 - ev.clientY / innerHeight * 2);
    const cellAt = ev => {
      ray.setFromCamera(ndc(ev), this.eng.cam); if (!ray.ray.intersectPlane(plane, hit)) return null;
      const x = Math.floor(hit.x + 5.5), y = Math.floor(hit.z + 5.5); return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? [x, y] : null;
    };
    let drag = null;
    c.addEventListener('pointermove', ev => {
      if (this.mode === 'tower' || this.mode === 'title') {
        const e = this.eng;
        if (drag) { e.goal.yaw -= (ev.clientX - drag.x) * .006; if (this.mode === 'tower') e.goal.y = Math.min(82, Math.max(-4, e.goal.y + (ev.clientY - drag.y) * .1)); drag.x = ev.clientX; drag.y = ev.clientY; drag.m++; } else if (this.mode === 'tower') { const n = ndc(ev); c.style.cursor = this.tower.pick(n.x, n.y) ? 'pointer' : 'grab'; }
      } else if (this.mode === 'play' && ev.pointerType !== 'touch') this.hover(cellAt(ev));
    });
    c.addEventListener('wheel', ev => { if (this.mode === 'tower') this.eng.goal.dist = Math.min(200, Math.max(24, this.eng.goal.dist * (1 + ev.deltaY * .001))); }, { passive: true });
    c.addEventListener('pointerdown', ev => { drag = { x: ev.clientX, y: ev.clientY, m: 0, p: cellAt(ev) }; });
    addEventListener('pointerup', ev => {
      const d = drag; drag = null; if (!d) return;
      if (this.mode === 'tower') { if (d.m < 4) { const n = ndc(ev), f = this.tower.pick(n.x, n.y); if (f) this.towerInfo(f); } return; }
      if (this.mode !== 'play') { this.path = null; return; }
      const dx = ev.clientX - d.x, dy = ev.clientY - d.y;
      if (ev.pointerType === 'touch' && Math.hypot(dx, dy) > 34) { this.tap = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; this.pump(); return; }
      if (d.p) this.click(...d.p);
    });
  }
  hover(p) {
    const s = this.stage, id = p ? p[1] * 11 + p[0] : -1; if (id === this.hv) return; this.hv = id;
    s.cursor.visible = !!p; if (!p) { s.showPath(null); this.ui.card(null); return; }
    s.cursor.position.set(wx(p[0]), .06, wz(p[1])); this.ui.card(...p);
    const r = this.game.path(...p); s.showPath(r); $('#gl').style.cursor = r ? 'pointer' : 'default';
  }
  click(x, y) {
    const g = this.game, s = g.st, d = Math.abs(x - s.x) + Math.abs(y - s.y);
    if (!d) return this.descend();
    this.ui.card(x, y);
    if (d > 1 && (g.armed.has('po') || g.armed.has('bian'))) return this.ui.toast('先走到它旁边');
    const p = d === 1 ? [[x, y]] : g.path(x, y);
    if (!p) { this.ui.toast('路不通'); audio.sfx('deny'); return; }
    this.path = p; this.pump();
  }
  async pump() {
    if (this.busy || this.mode !== 'play') return; this.busy = true;
    try {
      while (this.mode === 'play' && !this.ui.panelOpen) {
        const s = this.game.st, from = { x: s.x, y: s.y }; let d;
        if (this.path?.length) { const [x, y] = this.path.shift(); d = [x - s.x, y - s.y]; if (Math.abs(d[0]) + Math.abs(d[1]) !== 1) { this.path = null; continue; } } else if (this.tap) { d = DIRS[this.tap]; this.tap = null; } else if (this.held.size) d = DIRS[[...this.held].pop()];
        if (!d) break;
        const ev = this.game.act(...d);
        if (ev.some(e => !['step', 'pick', 'crumble'].includes(e.t) || e.slide)) this.path = null;
        await this.perform(ev, from, d);
        if (ev.some(e => e.t === 'bump' || e.t === 'deny')) { if (ev[0].t === 'deny') this.held.clear(); await wait(.08, true); }
      }
    } catch (err) { console.error(err); this.stage.build(this.game); this.ready(); } finally { this.busy = false; }
  }
  arm(id) {
    if (this.mode !== 'play') return;
    const r = this.game.arm(id); if (!r.ok) { this.ui.toast(r.msg); audio.sfx('deny'); return; }
    audio.sfx('arm');
    if (r.on) { const h = this.stage.hero.g.position; this.fx.ring(h, 0xffd060, 2.6, .4); this.fx.sparks(V(h.x, .5, h.z), 0xffd060, 18, { speed: 2 }); this.ui.toast(`${SKILLS[id].name}：${SKILLS[id].text}`, 3200); }
    this.ui.skills(); this.ui.labels();
  }
  undo() {
    if (this.mode !== 'play' || this.busy) return;
    if (!this.game.undo()) return this.ui.toast('没有可以悔的步子了');
    audio.sfx('undo'); const P = this.eng.post, sat = THEMES[regionOf(this.game.st.floor)].grade.sat;
    tween(.35, k => { P.sat = sat * k; P.ab = .012 * (1 - k) + .0012; }, Ease.out, true);
    if (this.game.st.floor !== this.stage.floor) this.stage.build(this.game); else { this.stage.sync(); this.stage.placeHero(); this.stage.applyDark(true); }
    this.ready();
  }
  async descend() {
    if (this.busy || this.mode !== 'play') return;
    const from = { x: this.game.st.x, y: this.game.st.y }, ev = this.game.descend(); if (!ev) return;
    this.busy = true; try { await this.perform(ev, from, [0, 0]); } finally { this.busy = false; }
  }

  // ---------- 事件播放 ----------
  async perform(list, from, dir) {
    const { stage, fx, ui, eng, game: g } = this, hero = stage.hero;
    let pos = from, changed = false; this.mode = 'fx';
    for (const e of list) {
      const P = V(wx(e.x ?? pos.x), 0, wz(e.y ?? pos.y)), key = (e.y ?? 0) * 11 + (e.x ?? 0), o = stage.cells.get(key);
      const remove = () => { if (o) { stage.drop(o); if (stage.cells.get(key) === o) stage.cells.delete(key); } };
      if (!['step', 'bump', 'deny', 'shop', 'altar'].includes(e.t)) changed = true;
      switch (e.t) {
        case 'bump': hero.face(dir[0]); audio.sfx('bump'); await hero.knock(dir[0], dir[1], .1, .1); break;
        case 'deny':
          hero.face(dir[0]); audio.sfx('deny'); ui.toast(e.msg);
          if (e.foe && o?.actor) { o.actor.lunge(-dir[0], -dir[1], .12, .07).then(() => o.actor.back(.1)); eng.kick(.25); }
          await hero.knock(dir[0], dir[1], .1, .12); break;
        case 'step':
          hero.face(e.x - e.fx);
          if (e.slide) { audio.sfx('wind'); fx.sparks(V(wx(e.fx), .3, wz(e.fy)), 0xffe8b8, 6, { speed: 1.4, size: .035, life: .35 }); } else audio.sfx('step');
          await hero.hop(wx(e.fx), wz(e.fy) + .1, wx(e.x), wz(e.y) + .1, e.slide ? .075 : .125, e.slide ? .05 : .2);
          if (!e.slide) fx.sparks(V(P.x, .05, P.z + .1), 0x9a8a70, 4, { speed: 1.1, up: .7, size: .035, life: .3, glow: 0 });
          pos = { x: e.x, y: e.y }; break;
        case 'battle':
          await playBattle(this, e, pos);
          if (e.foe.boss) audio.play('r' + regionOf(g.st.floor));
          if (e.spoils && !e.foe.final) await this.spoils(e);
          if (e.lv) this.levelUp(e.lv);
          break;
        case 'pick': await this.pickup(e, o, remove); break;
        case 'door': case 'gate': {
          const hex = { y: 0xffc040, b: 0x4aa0ff, r: 0xff5040 }[e.c] || 0xffe0b0;
          audio.sfx(e.t); fx.sparks(V(P.x, .6, P.z), hex, 36, { speed: 3 }); fx.flashLight(V(P.x, .4, P.z), hex, 36, .5);
          if (o?.door) await tween(e.t === 'gate' ? .55 : .24, k => { o.door.position.y = -1.25 * k; }, Ease.in);
          remove(); break;
        }
        case 'break': await this.smash(P, from, dir); if (e.secret) ui.toast('墙后竟藏着暗格'); break;
        case 'secret': audio.sfx('break'); audio.sfx('secret'); eng.kick(.5); this.debris(P); stage.sync(); ui.toast('石壁松动，露出一处暗格'); await wait(.2); break;
        case 'leap':
          audio.sfx('fen'); fx.sparks(V(wx(e.fx), .6, wz(e.fy)), 0xffe9a0, 30, { speed: 2.4 }); hero.k = .22;
          await hero.hop(wx(e.fx), wz(e.fy) + .1, P.x, P.z + .1, .6, 1.3);
          hero.k = 1; fx.sparks(V(P.x, .6, P.z), 0xffe9a0, 30, { speed: 2.4 }); pos = { x: e.x, y: e.y }; break;
        case 'warp':
          audio.sfx('warp'); fx.pillar(V(wx(e.fx), 0, wz(e.fy)), 0xff90d0, 1, 4, .5); await tween(.2, k => { hero.pop = 1 - k; });
          hero.at(P.x, P.z + .1); fx.pillar(P, 0x90c0ff, 1, 4, .5); await tween(.22, k => { hero.pop = k; }, Ease.back); pos = { x: e.x, y: e.y }; break;
        case 'crumble':
          audio.sfx(e.gone ? 'sink' : 'crumble');
          if (e.gone) { fx.sparks(V(P.x, 0, P.z), 0xa0e8e8, 34, { up: 4, speed: 1.8 }); if (o?.raft) tween(.45, k => { o.raft.position.y = -.62 - k * .7; }, Ease.in); } else fx.sparks(V(P.x, .05, P.z), 0xe0d8b8, 10, { speed: 1.4 });
          break;
        case 'hurt': {
          const lava = e.kind === 'lava', h = hero.g.position;
          audio.sfx(lava ? 'lava' : 'hurt'); hero.flash(lava ? 0xff7020 : 0xb030ff, .7, .25); fx.sparks(V(h.x, .2, h.z), lava ? 0xff7020 : 0xb040ff, 20, { up: 3 });
          ui.float(`-${fmt(e.v)}`, V(h.x, 1, h.z), 'hurt'); ui.hpDrop(e.v); eng.kick(.3); break;
        }
        case 'web':
          audio.sfx('web'); fx.sparks(V(P.x, .1, P.z), 0xe0d8ff, 26, { speed: 2 }); remove();
          if (!this.webTold) { this.webTold = true; ui.toast('情丝一断，满洞的妖怪都躁动起来'); } break;
        case 'lit': audio.sfx('lamp'); fx.pillar(P, 0xffc060, 1.6, 6, 1.1); fx.ring(P, 0xffc060, 14, 1.2); fx.flashLight(P, 0xffb050, 90, 1.2); remove(); await stage.applyDark(); break;
        case 'shop': this.shop(); break;
        case 'altar': this.altar(e); break;
        case 'event': {
          const d = EVENTS[e.id], i = await ui.talk({ who: d.title, head: '奇遇', text: d.text, opts: [[d.a[0], this.giftText(d.a[1])], [d.b[0], this.giftText(d.b[1])], '再想想'] });
          if (i < 2) { const got = g.event(e.x, e.y, 'ab'[i]); audio.sfx('relic'); fx.pillar(P, 0xc080ff, 1.4, 5, .8); remove(); this.gains(got); } break;
        }
        case 'npc': await this.meet(e, o, remove, pos); break;
        case 'floor': await this.travel(e); this.ready(); return;
        case 'final': case 'tang': await this.finale(); return;
      }
    }
    await this.aftermath();
    if (changed) stage.sync();
    if ((g.dark() ? 1 : 0) !== Math.round(stage.dark)) stage.applyDark();
    this.ready();
  }
  /** 残心与真相，只在合适的时候说一次 */
  async aftermath() {
    const F = this.game.st.flags, r = regionOf(this.game.st.floor);
    if (F.shards > (F.told || 0)) { F.told = F.shards; await this.ui.talk({ who: `心魔残片 · ${cn(F.shards)}`, sprite: 'heart-shard', head: '与你同源', text: STORY.SHARD[F.shards - 1] }); }
    if (this.game.st.floor === 45 && !F.revealed && !this.alive('@')) { F.revealed = 1; audio.play('mind'); await this.ui.talk({ who: STORY.REVEAL.title, head: STORY.REVEAL.head, text: STORY.REVEAL.body, art: 'reveal' }); audio.play('r' + r); }
  }
  alive(c) { let n = 0; this.game.each(this.game.st.floor, k => { if (k === c) n++; }); return n; }
  async meet(e, o, remove, pos) {
    const { ui, fx, stage, game: g, eng } = this, n = e.npc, h = stage.hero.g.position;
    if (e.choice === 'fillet') {
      const i = await ui.talk({ who: n.name, sprite: n.sprite, head: n.head, text: n.text, opts: [['戴上紧箍', RELICS['tight-fillet'].text], ['合十谢过', `防御 +${g.stats.gemD * 3}，毫毛 +1`], '再想想'] });
      if (i > 1) return;
      const got = g.fillet(e.x, e.y, i === 0); audio.sfx(i ? 'gem' : 'relic');
      if (!i) { fx.ring(h, 0xffd040, 3, .7); eng.kick(.5); stage.hero.flash(0xffd040, .9, .6); }
      if (o?.actor) fx.shatter(o.actor, [0, 0], { max: 900, power: .4, life: 1.2 }); remove(); this.gains(got); return;
    }
    audio.sfx('relic');
    await ui.talk({ who: n.name, sprite: n.sprite, head: n.head, text: n.text, got: { ...(n.join ? { join: n.join } : {}), ...e.got } });
    if (o?.actor) fx.shatter(o.actor, [0, 0], { max: 1100, power: .4, life: 1.1, to: V(wx(pos.x), .8, wz(pos.y)) });
    remove(); this.gains(e.got, true);
    if (n.relic === 'demon-mirror') {
      for (const c of stage.cells.values()) if (c.foe) { fx.ring(c.actor.g.position, 0x80e0ff, 2, .8); c.actor.flash(0xa0f0ff, .7, .6); }
      audio.sfx('warp'); ui.toast('妖怪脚下的数字，就是这一战要损的气血。先挑小的打。', 5200);
    }
  }
  giftText(q) {
    const S = this.game.stats, o = [];
    if (q.hpLoss) o.push(`损当前气血 ${Math.round(q.hpLoss * 100)}%`); if (q.gold) o.push(`功德 ${Math.round(q.gold * 100)}%`);
    if (q.a) o.push(`攻击 +${S.gemA * q.a}`); if (q.d) o.push(`防御 +${S.gemD * q.d}`); if (q.p) o.push(`气血 +${this.game.peach(q.p)}`); if (q.hair) o.push(`毫毛 +${q.hair}`);
    return o.join('，');
  }
  gains(got, quiet) {
    if (!got) return; const h = this.stage.hero.g.position; let i = 0;
    for (const [k, l] of [['atk', '攻击'], ['def', '防御'], ['hp', '气血'], ['hair', '毫毛'], ['gold', '功德']]) if (got[k]) { const v = got[k]; wait(i++ * .18).then(() => this.ui.float(`${l} ${v > 0 ? '+' : ''}${fmt(v)}`, V(h.x, 1.1, h.z), v > 0 ? 'gain' : 'hurt')); }
    if (!quiet) this.fx.sparks(V(h.x, .6, h.z), 0xffd070, 30, { speed: 3 });
  }
  async spoils(e) {
    audio.sfx('relic'); const r = e.relic && RELICS[e.relic];
    await this.ui.talk({ who: r ? r.name : '尘埃落定', sprite: e.relic || 'peach', head: `${e.foe.name}所遗`, text: r ? `此物主「${r.skill}」。` : '', got: { ...(e.relic ? { relic: e.relic } : {}), ...e.spoils } });
  }
  levelUp(l) {
    const h = this.stage.hero.g.position; audio.sfx('level'); this.fx.pillar(h, 0xffd060, 1.3, 5, .9); this.fx.ring(h, 0xffd060, 4, .7); this.stage.hero.flash(0xffe090, .7, .5);
    this.ui.float('修为精进', V(h.x, 1.45, h.z), 'gain'); wait(.2).then(() => this.gains({ atk: l.a, def: l.d, hp: l.hp }, true));
  }
  async smash(P, from, dir) {
    const { fx, stage, eng } = this, st = fx.staff(), hero = stage.hero; audio.sfx('staff'); hero.face(dir[0]); hero.frame(1); st.visible = true;
    const pose = (L, r) => { st.scale.set(r, L, r); st.rotation.set(Math.PI / 2, Math.atan2(dir[0], dir[1]), 0, 'YXZ'); st.position.set(wx(from.x) + dir[0] * L * 5, .55, wz(from.y) + dir[1] * L * 5); };
    await tween(.2, k => pose(.03 + .16 * k, .1), Ease.in);
    audio.sfx('break'); eng.kick(.9); eng.shockAt(V(P.x, .4, P.z), .7, .5); this.debris(P); stage.sync(); await wait(.16);
    tween(.15, k => pose(.19 * (1 - k) + .01, .1 * (1 - k))).then(() => { st.visible = false; }); hero.frame(0);
  }
  debris(P) {
    const w = THEMES[this.stage.region].wall, l = [], r = Math.random;
    for (let i = 0; i < 320; i++) { const k = w(i % 90, (i * 7) % 90, 3).side(i % 24, i % 7), x = r() - .5, z = r() - .5; l.push([P.x + x, r() * .75, P.z + z, k[0], k[1], k[2], x * 5, 1 + r() * 4, z * 5, .085 * (.6 + r() * .7), 0]); }
    this.fx.burst(l, { life: 1.1, g: 11, glow: .1 });
  }
  async pickup(e, o, remove) {
    const { fx, ui, stage } = this, h = stage.hero.g.position, P = V(wx(e.x), .5, wz(e.y));
    const [text, hex, snd] = { Y: ['黄钥匙', 0xffc850, 'key'], B: ['蓝钥匙', 0x58a8ff, 'key'], R: ['红钥匙', 0xff6048, 'key'], a: [`攻击 +${e.v}`, 0xff5040, 'gem'], d: [`防御 +${e.v}`, 0x4090ff, 'gem'], p: [`气血 +${e.v}`, 0xff9a90, 'heal'], P: [`气血 +${e.v}`, 0xffd070, 'heal'], h: ['毫毛 +1', 0xffe48a, 'key'], '*': ['', 0xffe080, 'relic'] }[e.c];
    audio.sfx(snd); fx.sparks(P, hex, 'P*'.includes(e.c) ? 44 : 18, { speed: 2.6, to: V(h.x, .7, h.z), life: .55 }); if ('adP*'.includes(e.c)) fx.ring(V(P.x, 0, P.z), hex, 2.4, .4);
    if (o?.actor) { stage.cells.delete(e.y * 11 + e.x); o.g?.removeFromParent(); tween(.3, k => { o.actor.off.y = k * .7; o.actor.pop = 1 - k * k; }).then(() => stage.drop(o)); } else remove();
    if (text) ui.float(text, V(h.x, 1.05, h.z), 'gain');
    if ('pP'.includes(e.c)) this.shownHp += e.v;
    if (e.c === '*') await ui.talk({ who: RELICS[e.relic].name, sprite: e.relic, head: '塔中遗宝', text: `此物主「${RELICS[e.relic].skill}」。`, got: { relic: e.relic } });
  }

  // ---------- 换层 ----------
  async travel(e) {
    const { eng, stage, ui, fx } = this, up = e.to > e.from, r0 = regionOf(e.from), r1 = regionOf(e.to), fresh = r0 !== r1, h = stage.hero, H = h.g.position, home = this.home;
    ui.hideLabels(true); ui.card(null); $('#toast').classList.remove('show'); audio.sfx('stairs'); stage.cursor.visible = false; stage.showPath(null); this.path = null; this.tap = null; this.held.clear();
    fx.pillar(H, 0xffe0a0, 1.6, 9, .9); tween(.55, k => { h.off.y = (up ? 5 : -1.5) * k * k; h.pop = 1 - k; }, Ease.in);
    eng.moveTo({ ...home, y: up ? 4 : -3, dist: home.dist * .9, pitch: home.pitch - (up ? .22 : -.12) }, .95, Ease.in, true);
    await stage.dismantle(up ? -1 : 1); if (fresh) await ui.veil(true, false, 450);
    h.off.set(0, 0, 0); h.pop = 0; stage.build(this.game); terrU.uBuild.value = 0; stage.g.visible = false; for (const c of stage.cells.values()) { if (c.actor) c.actor.pop = 0; if (c.g) c.g.visible = false; } stage.plq.visible = false;
    this.shownHp = this.game.st.hp; if (fresh) audio.play('r' + r1);
    eng.moveId++; eng.locked = false; eng.snapTo({ ...home, y: up ? -5 : 5, dist: home.dist * 1.12, pitch: home.pitch - .16 }); eng.moveTo(home, 1.15, Ease.out, true);
    if (fresh) {
      ui.veil(false, false, 900);
      if (e.first && !this.roaming) { const c = STORY.CHAPTERS[r1]; if (c.art) await ui.talk({ who: c.title, head: `第${cn(r1 + 1)}域 · ${REGIONS[r1].name}`, text: c.body, art: c.art }); await ui.chapter(r1, c.art ? { ...c, body: '尸岭连云暗，一步一具骨。' } : c); }
    }
    stage.g.visible = true; await stage.assemble(up ? 1 : -1); if (e.first) this.markFloor();
    if (e.heal) { audio.sfx('heal'); ui.float(`白龙相送 气血 +${fmt(e.heal)}`, V(H.x, 1.1, H.z), 'gain'); }
    if (e.summit && !this.roaming) { fx.pillar(H, 0xffe0a0, 2.4, 10, 1.6); await ui.talk({ who: STORY.SUMMIT.title, sprite: 'tangseng', head: '第八十一难', text: STORY.SUMMIT.body }); } else if (stage.dark > .5) ui.toast('这一层没有光。找到长明灯。', 3000);
  }

  // ---------- 面板 ----------
  shop() {
    const g = this.game;
    this.ui.panel('<h2>土地庙</h2><p class="sub">土地公捻须道：功德可换仙缘。每求一次，香火钱便贵上一分。</p><div class="bd"></div>', n => {
      const draw = () => {
        const o = g.shopOffer(), ok = g.st.gold >= o.price;
        n.querySelector('.bd').innerHTML = `<p>功德 ${fmt(g.st.gold)}，此番要 ${fmt(o.price)}。</p><div class="shop">${[['a', '攻击', o.a], ['d', '防御', o.d], ['p', '气血', o.hp]].map(([k, l, v]) => `<button class="btn" data-b="${k}"${ok ? '' : ' disabled'}>${l}<b>+${fmt(v)}</b></button>`).join('')}</div>`;
        n.querySelectorAll('[data-b]').forEach(b => { b.onclick = () => { if (!g.buy(b.dataset.b)) return; audio.sfx('gem'); this.fx.ring(this.stage.hero.g.position, 0xffd060, 3, .5); this.shownHp = g.st.hp; this.ui.hud(); this.save(); draw(); }; });
      };
      draw();
    });
  }
  altar({ x, y }) {
    const g = this.game, o = g.altarOffer();
    this.ui.panel(`<h2>血祭坛</h2><p class="sub">坛上的血还没有干。献出气血，它便给你力气。血少时来，更便宜。</p><p>献 ${fmt(o.cost)} 气血，换攻击 +${o.atk}、防御 +${o.def}。祭坛只应一次。</p><div class="opts"><button class="btn pri" data-y>献祭</button><button class="btn" data-n>离开</button></div>`, (n, close) => {
      n.querySelector('[data-n]').onclick = close;
      n.querySelector('[data-y]').onclick = () => {
        close(); g.altar(x, y); const P = V(wx(x), 0, wz(y)), h = this.stage.hero;
        audio.sfx('quake'); this.eng.kick(.8); this.fx.pillar(P, 0xff2020, 1.6, 7, 1); this.fx.motes(h.g.position, V(P.x, .8, P.z), 0xff2020, 40, .9); h.flash(0xff1010, .9, .5);
        this.stage.sync(); this.gains({ hp: -o.cost, atk: o.atk, def: o.def }, true); this.ready();
      };
    });
  }
  bestiary() {
    if (this.mode !== 'play') return;
    const g = this.game, by = new Map(), m = g.has('demon-mirror');
    g.each(g.st.floor, (c, x, y) => { const e = g.foe(x, y); if (e) by.has(c) ? by.get(c).n++ : by.set(c, { e, n: 1 }); });
    const row = ({ e, n }) => {
      const f = g.forecast(e), cr = m && g.critical(e), hue = e.hue || (e.sat ?? 1) !== 1 ? [e.hue || 0, e.sat ?? 1, e.lum ?? 1] : null;
      return `<div class="bl"><img src="${icon(e.sprite + '0', 120, hue)}" alt=""><div><b>${e.name}${n > 1 ? ` × ${n}` : ''}</b><small>气血 ${fmt(e.hp)}　攻 ${fmt(f.eAtk || e.atk)}　防 ${fmt(e.def)}</small>${e.traits.map(t => `<small><span style="color:#ffd27a">${TRAITS[t][0]}</span>　${TRAITS[t][1]}</small>`).join('')}${cr && cr.loss > 0 ? `<small>攻击再加 ${cr.atk}，少损 ${fmt(cr.loss)}</small>` : ''}</div><div class="r">${!m ? '未知' : f.never ? '<span class="bad">打不动</span>' : `损血<b class="${f.can ? (f.loss ? '' : 'good') : 'bad'}">${fmt(f.loss)}</b>`}</div></div>`;
    };
    this.ui.panel(`<h2>妖鉴</h2><p class="sub">第${cn(g.st.floor)}难。你先出手，此后一人一下；最后一棒落下，妖怪便还不了手。</p>${[...by.values()].sort((a, b) => a.e.slot - b.e.slot).map(row).join('') || '<p>此难已净。</p>'}`);
  }
  menu() {
    if (this.mode !== 'play') return;
    const s = this.game.st, o = this.opt;
    const seg = (k, l) => `<div class="seg" data-seg="${k}">${l.map(([v, t]) => `<button data-v="${v}" class="${String(o[k]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    const vol = (k, t) => `<div class="set"><span>${t}</span><input type="range" min="0" max="1" step=".05" value="${o[k]}" data-r="${k}" aria-label="${t}音量"></div>`;
    const marks = Object.keys(this.marks).map(Number).sort((a, b) => a - b);
    this.ui.panel(`<h2>歇脚</h2><p class="sub">${this.roaming ? '神游之中，不动正式存档。' : `第${cn(s.floor)}难，走了 ${s.steps} 步，伏妖 ${s.kills}，悔步 ${s.undos || 0}。每一步都已自动存下。`}</p>
      ${vol('music', '音乐')}${vol('sfx', '音效')}
      <div class="set"><span>寻常战斗</span>${seg('speed', [[0, '细看'], [1, '加快'], [2, '一闪而过']])}</div>
      <div class="set"><span>画质</span>${seg('quality', [['auto', '自动'], ['high', '高'], ['mid', '中'], ['low', '低']])}</div>
      ${marks.length ? `<h3>回溯</h3><p class="sub">回到初登某一难时的样子，此后的经历一笔勾销。</p><div class="marks">${marks.map(f => `<button data-m="${f}" class="${f === s.floor ? 'cur' : ''}">${f}</button>`).join('')}</div>` : ''}
      <h3>要诀</h3><p class="sub">主路从来不需要钥匙，钥匙只决定你多拿到什么。妖怪脚下的数字随你的攻防实时变化：绿字无伤，红字必败。卡住时回头清旧关，或用神通。悔步不限次数。</p>
      <div class="opts"><button class="btn pri" data-c>接着打</button><button class="btn" data-t>回标题</button></div>`, (n, close) => {
      n.querySelectorAll('[data-r]').forEach(i => { i.oninput = () => { o[i.dataset.r] = +i.value; audio.set(i.dataset.r, +i.value); write(OPT, o); }; });
      n.querySelectorAll('[data-seg] button').forEach(b => { b.onclick = () => { const k = b.parentNode.dataset.seg; o[k] = k === 'speed' ? +b.dataset.v : b.dataset.v; write(OPT, o); for (const q of b.parentNode.children) q.classList.toggle('on', q === b); if (k === 'quality') this.eng.setQuality(o.quality); }; });
      n.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { if (b.dataset.ok) { close(); this.rewind(+b.dataset.m); return; } n.querySelectorAll('[data-ok]').forEach(q => { delete q.dataset.ok; q.textContent = q.dataset.m; }); b.dataset.ok = 1; b.textContent = '确定?'; }; });
      n.querySelector('[data-c]').onclick = close; n.querySelector('[data-t]').onclick = () => { close(); this.title(false); };
    });
  }
  async rewind(f) {
    this.game.st = JSON.parse(this.marks[f]); this.game.hist = []; for (const k of Object.keys(this.marks)) if (+k > f) delete this.marks[k];
    write(MARKS, this.marks); this.mode = 'fx'; audio.sfx('undo'); await this.enter(false);
  }

  // ---------- 终局 ----------
  async finale() {
    const { ui, eng, stage, tower, game: g } = this, s = g.st; let end = 'zhan';
    this.mode = 'fx'; stage.sync(); stage.placeHero(); this.shownHp = s.hp;
    if (s.flags.shards >= 3) { audio.play('mind'); await ui.talk({ who: STORY.SIXEAR.title, head: '三片残心', text: STORY.SIXEAR.body, art: 'mind' }); end = await sixEar(this, STORY.SIXEAR); }
    const E = STORY.ENDINGS[end], dark = end === 'mi';
    await ui.veil(true, !dark, 1200); ui.cinema(true); ui.hideLabels(true); stage.setRegion(dark ? 6 : 8); eng.post.sat = 1.05; this.towerMode(true); tower.paint(dark ? [] : 'all', 0);
    eng.moveId++; eng.locked = false; eng.snapTo({ x: 0, y: 42, z: 0, yaw: .2, pitch: .02, dist: 170, fov: 34, ox: 0, oy: 0 }); audio.duck(1); audio.play(dark ? 'mind' : 'end'); ui.veil(false, !dark, 1800);
    if (end === 'wu') {
      eng.moveTo({ yaw: 1.1, dist: 205, pitch: .06 }, 9, Ease.io, true); await wait(1.4, true); audio.sfx('quake'); eng.kick(.8); await tower.flip(7);
      tween(1.5, k => { eng.post.white = .5 * (1 - k); }, Ease.out, true); audio.sfx('relic'); await wait(1.4, true);
    } else { eng.moveTo({ yaw: .9, dist: 150 }, 6, Ease.io, true); await wait(3.5, true); }
    ui.cinema(false); if (!this.roaming) { s.done = end; this.save(); }
    const n = el(`<div class="end"><div class="bx"><img class="pic" src="${this.art[E.art]}" alt=""><b>${E.name}</b><h2>${E.title}</h2><p>${E.body}</p><p class="rec">${DIFFS[s.diff].name}　${s.lv} 级　行 ${s.steps} 步　伏妖 ${s.kills}　损血 ${fmt(s.lost)}　悔步 ${s.undos || 0}　残心 ${s.flags.shards}/3</p>${s.flags.shards < 3 ? '<p class="rec">残心未齐，塔顶的真相只露出了一半。</p>' : ''}<div class="opts"><button class="btn pri">回到标题</button></div></div></div>`, document.body);
    n.querySelector('button').onclick = () => { location.href = location.pathname; };
  }
}

const app = globalThis.__app = new App();
app.boot().catch(err => {
  console.error(err); const b = $('#boot');
  if (b) { b.style.opacity = 1; b.innerHTML = '<b>塔没能立起来</b><span>这台设备的浏览器可能不支持 WebGL2。</span><a href="classic/index.html" style="color:#f0cd86">去玩旧版</a>'; }
});
