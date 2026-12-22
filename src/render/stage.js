// 舞台：把一层塔（Game 的格子）变成立体沙盘，并随状态增量同步
import * as THREE from 'three';
import { SIZE, NPCS, RELIC_FLOORS, regionOf, cn, REGIONS } from '../data/world.js';
import { isFoe, isWind, windDir } from '../core/game.js';
import { THEMES, PROPS, door, stairs, altarV, well, raft, lampOff } from './themes.js';
import { heightfield, voxels, col, mix, hash, VX, VS } from './voxel.js';
import { Actor, rimU, FRAMES } from './sprites.js';
import { tween, Ease, clock, wait, clamp } from './engine.js';

export const wx = x => x - 5, wz = y => y - 5;
const M = 2, W = (SIZE + M * 2) * VX, OFF = -(SIZE / 2 + M);
export const terrU = { uBuild: { value: 1 }, uDrop: { value: 1 }, uSink: { value: new THREE.Vector4(0, 0, 3, 0) }, uGlowK: { value: 1 }, uTime: { value: 0 } };
const VERT = `
  vec4 wq = modelMatrix*vec4(transformed,1.); vec2 ti = floor(wq.xz+.5); float rr = fract(sin(dot(ti, vec2(12.98,78.23)))*43758.5);
  float kk = clamp((uBuild*2.1 - length(ti)*.09 - rr*.45)/.55, 0., 1.); float ek = 1.-pow(1.-kk, 3.); 
  if(uBuild < .001) transformed.y += 400.; else if(uBuild < 1.) transformed.y += (1.-ek)*(7.+rr*7.)*uDrop - (kk>=1.?0.:sin(kk*3.14)*.12);
  float sk = uSink.w*smoothstep(uSink.z, uSink.z*.62, distance(wq.xz, uSink.xy)); if(wq.y > .03) transformed.y -= (wq.y-.02)*sk*.97;`;
function patch(m, depth) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, terrU);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform float uBuild, uDrop, uTime; uniform vec4 uSink; ${depth ? '' : 'attribute vec4 tint; varying vec4 vTint;'}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      ${depth ? '' : 'vTint = tint;'} ${VERT}`);
    if (!depth) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint; uniform float uGlowK;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint.rgb;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vTint.rgb*vTint.a*uGlowK;');
  };
  m.customProgramCacheKey = () => depth ? 'terrD' : 'terr'; return m;
}
export const terrMat = patch(new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 }));
const depthMat = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), true);
const farMat = patch(new THREE.MeshStandardMaterial({ roughness: 1 })); farMat.onBeforeCompile = s => { s.uniforms.uGlowK = terrU.uGlowK; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; varying vec4 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint.rgb;'); }; farMat.customProgramCacheKey = () => 'far';
export { farMat };

const models = new Map();
const model = (k, f) => { if (!models.has(k)) models.set(k, f()); return models.get(k); };
const solidMesh = (g, cast = true) => { const m = new THREE.Mesh(g, terrMat); m.castShadow = cast; m.receiveShadow = true; m.customDepthMaterial = depthMat; return m; };
const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const GV = 'varying vec2 u; varying vec3 w; void main(){ u=uv; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }';
const time = { value: 0 };
const NS = 'float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }';
const shader = (fs, u = {}, add = true) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { t: time, ...u }, vertexShader: GV, fragmentShader: `varying vec2 u; varying vec3 w; uniform float t; ${NS} ${fs}` });
const decal = (mat, x, z, y = .03, s = 1) => { const m = new THREE.Mesh(flat, mat); m.position.set(x, y, z); m.scale.setScalar(s); m.renderOrder = 2; return m; };
const halo = (hex, k = 1) => shader('uniform vec3 c; uniform float k; void main(){ float d=length(u*2.-1.); gl_FragColor=vec4(c*k*pow(max(0.,1.-d),1.8)*(.85+.15*sin(t*3.+w.x*2.+w.z)),1.); }', { c: { value: new THREE.Color(hex) }, k: { value: k } });

export function glyphTexture(text, { size = 128, color = '#ffe9b0', font = 'ZT', bg = null, w = size, h = size, glow = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.font = `${size * .8}px ${font}, KaiTi, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (glow) { g.shadowColor = glow; g.shadowBlur = size * .12; } g.fillStyle = color; g.fillText(text, w / 2, h / 2 + size * .04);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const gemGeo = new THREE.OctahedronGeometry(.2, 0); gemGeo.scale(.8, 1.25, .8);
const gemMat = hex => new THREE.MeshStandardMaterial({ color: hex, roughness: .12, metalness: .1, emissive: hex, emissiveIntensity: .75, flatShading: true });
const GEM = { a: gemMat(0xff4a38), d: gemMat(0x3a9cff) };
const ITEM = { Y: ['key-yellow', 0xffc850], B: ['key-blue', 0x58a8ff], R: ['key-red', 0xff6048], p: ['peach', 0xff9a80], P: ['peach', 0xffd070], h: ['rescue-hair', 0xffe48a] };

export class Stage {
  constructor(eng, sky, fx) {
    this.e = eng; this.sky = sky; this.fx = fx; this.g = new THREE.Group(); eng.scene.add(this.g); this.cells = new Map(); this.region = -1;
    this.sun = new THREE.DirectionalLight(0xffffff, 2); const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.set(2048, 2048); s.camera.left = s.camera.bottom = -11; s.camera.right = s.camera.top = 11; s.camera.near = 1; s.camera.far = 50; s.bias = -.0006; s.normalBias = .03; s.radius = 3;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); this.torch = new THREE.PointLight(0xffc080, 8, 7.5, 1.5); this.lamps = [0, 1, 2, 3].map(() => new THREE.PointLight(0xffb060, 10, 8, 1.7));
    eng.scene.add(this.sun, this.sun.target, this.hemi, this.torch, ...this.lamps); eng.scene.fog = new THREE.FogExp2(0, .01);
    this.actors = new Set(); this.dark = 0;
    this.hero = new Actor('wukong', { scale: 1.1, glow: .22 }); this.actors.add(this.hero); eng.scene.add(this.hero.g);
    this.heroRing = decal(halo(0xffc870, .5), 0, 0, .02, 1.7); eng.scene.add(this.heroRing);
    this.cursor = decal(shader('void main(){ vec2 p=abs(u*2.-1.); float e=max(p.x,p.y); float k=smoothstep(.78,.84,e)*smoothstep(.98,.92,e)*step(.45,min(p.x,p.y)+.0); k+=.12*step(e,.9); gl_FragColor=vec4(vec3(1.,.85,.5)*k*(1.1+.3*sin(t*5.)),1.); }'), 0, 0, .05); this.cursor.visible = false; eng.scene.add(this.cursor);
    this.dots = Array.from({ length: 40 }, () => { const d = decal(this.dotMat || (this.dotMat = halo(0xffe0a0, 1.6)), 0, 0, .06, .42); d.visible = false; eng.scene.add(d); return d; });
    eng.updates.add(dt => this.update(dt));
  }
  // ---------- 天光 ----------
  setRegion(r) {
    if (r === this.region) return; this.region = r; const T = this.T = THEMES[r], P = this.e.post;
    this.sky.set(T, r, farMat);
    const [kc, ki, kp] = T.key; this.sun.color.set(kc); this.keyI = ki; this.sun.position.set(...kp).multiplyScalar(1.6);
    this.hemi.color.set(T.hemi[0]); this.hemi.groundColor.set(T.hemi[1]); this.hemiI = T.hemi[2]; this.torch.color.set(T.hero[0]); this.torchI = T.hero[1];
    this.e.scene.fog.color.set(T.fog[0]); this.e.scene.fog.density = T.fog[1] * .55;
    const g = T.grade; P.lift.setRGB(...g.lift); P.gain.setRGB(...g.gain); P.expo = g.expo; P.sat = g.sat; P.bloom = g.bloom;
    rimU.uRim.value.set(kc).multiplyScalar(.9); rimU.uRimDir.value.set(Math.sign(kp[0]) * .75, .65);
    const L = { stone: 0xffa850, brazier: 0xff7a30, lotus: 0xffd080, palace: 0xff8a60, mushroom: 0x60ffb0 }[T.lamp]; for (const l of this.lamps) l.color.set(L);
  }
  // ---------- 地形 ----------
  terrain() {
    const G = this.game, T = this.T, R = this.region, cell = []; for (let y = 0; y < SIZE; y++) { cell.push([]); for (let x = 0; x < SIZE; x++) cell[y].push(G.cell(x, y)); }
    const cAt = (x, y) => cell[y]?.[x], wall = (x, y) => { const c = cAt(x, y); return c === '#' || c === 'x'; };
    const H = new Int16Array(W * W), K = new Array(W * W), roof = col(T.roof), trim = col(T.trim), rail = col(T.rail);
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
      const tx = Math.floor(x / VX) - M, ty = Math.floor(z / VX) - M, u = x % VX, v = z % VX, c = cAt(tx, ty), i = z * W + x; let h, k;
      if (c !== undefined) {
        if (wall(tx, ty)) {
          let e = 99; if (!wall(tx - 1, ty) && tx > 0) e = Math.min(e, u); if (!wall(tx + 1, ty) && tx < 10) e = Math.min(e, 11 - u); if (!wall(tx, ty - 1) && ty > 0) e = Math.min(e, v); if (!wall(tx, ty + 1) && ty < 10) e = Math.min(e, 11 - v);
          for (const [a, b, p, q] of [[-1, -1, u, v], [1, -1, 11 - u, v], [-1, 1, u, 11 - v], [1, 1, 11 - u, 11 - v]]) if (cAt(tx + a, ty + b) !== undefined && !wall(tx + a, ty + b)) e = Math.min(e, Math.max(p, q));
          const w = T.wall(x, z, Math.min(e, 6)); h = w.h; k = w;
          if (c === 'x' && (Math.abs(u - 5.5 - Math.sin(v * 1.3) * 1.4) < .8)) { const t = w.top; k = { h, top: () => { const q = t(); return [q[0] * .25, q[1] * .25, q[2] * .25]; }, side: (a, y) => { const q = w.side(a, y); return [q[0] * .3, q[1] * .3, q[2] * .3]; } }; }
        } else if (c === '_' || c === 'o') { h = -5 - (hash(x >> 2, z >> 2, 3) > .6 ? 1 : 0); k = mix(col(0x16323a), col(0x2c5458), hash(x, z)); }
        else if (c === '~') { h = -3; k = [.2, .04, .02, .2]; }
        else if (c === '%') { h = Math.hypot(u - 5.5, v - 5.5) < 4.5 ? -6 : 0; k = h ? [.05, .05, .08] : T.floor(x, z)[1]; }
        else { const [a, b] = T.floor(x, z); h = Math.min(a, 0); k = b; if (a > 0 && c === '.') h = 1; if (isWind(c)) h = 0; }
      } else {
        const d = Math.max(M * VX - 1 - Math.min(x, z), Math.max(x, z) - (W - M * VX)), along = Math.abs(x - W / 2) > Math.abs(z - W / 2) ? z : x, corner = Math.min(Math.min(x, W - 1 - x), Math.min(z, W - 1 - z)), cu = Math.max(0, 1 - Math.hypot(Math.min(x, W - 1 - x), Math.min(z, W - 1 - z)) / 30);
        if (d < 3) { h = 0; k = mix(rail, col(0x181818), .5); }
        else if (d < 6) { const post = along % 12 < 3; h = post ? 7 : d === 4 ? 4 : 1; k = post ? (d === 4 && along % 12 === 1 ? trim : rail) : d === 4 ? mix(rail, trim, along % 6 === 3 ? .7 : .12) : mix(rail, col(0x101010), .4); }
        else if (d < 8) { h = 0; k = trim; }
        else { h = -1 - Math.floor((d - 8) * .5) + Math.round(cu * cu * 9); const rib = along % 4; if (rib === 0) h += 1; k = mix(roof, col(0x050505), rib === 2 ? .35 : rib === 0 ? 0 : .15); const q = .8 + hash(x, z) * .3; k = [k[0] * q, k[1] * q, k[2] * q]; if (d > 21) k = trim; }
        void corner;
      }
      H[i] = h; K[i] = k;
    }
    return heightfield(W, W, (x, z) => H[z * W + x], (x, y, z, top) => { const k = K[z * W + x]; if (k.top) return top ? k.top() : k.side((x + z) | 0, Math.max(0, y)); return top ? k : y < H[z * W + x] - 1 ? [k[0] * .6, k[1] * .6, k[2] * .6, 0] : k; }, { ox: OFF, oz: OFF, floor: -16 });
  }
  wallKey() { let s = ''; this.game.each(this.game.st.floor, c => { s += c === '#' || c === 'x' ? '#' : c === '_' ? '_' : c === '~' ? '~' : '.'; }); return s; }
  rebuildTerrain() { const g = this.terrain(); this.ground.geometry.dispose(); this.ground.geometry = g; this.tk = this.wallKey(); }

  // ---------- 换层 ----------
  build(game) {
    this.game = game; const f = game.st.floor, R = regionOf(f); this.floor = f; this.clear(); this.setRegion(R); const T = this.T, g = this.g;
    this.ground = solidMesh(this.terrain()); g.add(this.ground); this.tk = this.wallKey();
    this.decor(f, T); this.plaque(f, T);
    let water = false, lava = []; game.each(f, (c, x, y) => { if (c === '_' || c === 'o') water = true; if (c === '~') lava.push([x, y]); });
    if (water) {
      const [a, b, s] = (T.water || [0x6a5a3c, 0xd8b070, 0xfff0c8]).map(h => new THREE.Color(h));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), shader(`uniform vec3 a,b,s; void main(){ vec2 p=w.xz*1.3; float f=n2(p*1.6+vec2(t*.5,t*.2))+.5*n2(p*3.7-vec2(t*.6,-t*.3)); float g=n2(p*1.6+vec2(t*.5,t*.2)+vec2(.09,.05))+.5*n2(p*3.7-vec2(t*.6,-t*.3)+vec2(.09,.05)); float k=clamp((f-g)*3.5+.4,0.,1.); vec3 c=mix(a,b,f*.55); c+=s*pow(k,7.)*1.6; float r=smoothstep(.95,1.05,f)*smoothstep(1.16,1.06,f); c+=s*r*.4; gl_FragColor=vec4(c,.86); }`, { a: { value: a }, b: { value: b }, s: { value: s } }, false)); m.position.y = -.2; g.add(m);
    }
    if (lava.length) { const mat = this.lavaMat = this.lavaMat || shader('void main(){ vec2 p=w.xz*1.1; float a=n2(p*1.5+vec2(t*.16,t*.1)), b=n2(p*3.2+a*2.-vec2(t*.2,0.)); float k=smoothstep(.35,.62,b*.6+a*.4); vec3 c=mix(vec3(1.5,.24,.02),vec3(.1,.02,.02),k); c+=vec3(1.3,.55,.08)*smoothstep(.36,.24,b*.6+a*.4); gl_FragColor=vec4(c,1.); }', {}, false); for (const [x, y] of lava) { const d = decal(mat, wx(x), wz(y), -.12); g.add(d); } }
    this.placeHero(); this.sync(true); this.applyDark(true);
  }
  clear() { for (const [, o] of this.cells) this.drop(o); this.cells.clear(); for (const c of [...this.g.children]) { c.removeFromParent(); if (c === this.ground) c.geometry.dispose(); } this.plaqueTex?.dispose(); }
  drop(o) { if (!o) return; if (o.actor) { this.actors.delete(o.actor); o.actor.dispose(); } o.g?.removeFromParent(); }
  decor(f, T) {
    const wall = (x, y) => { const c = this.game.cell(x, y); return c === '#' || c === 'x'; }, g = this.g; let n = 0;
    const top = (x, y) => { const cx = (x + M) * VX + 6, cz = (y + M) * VX + 6; return (T.wall(cx, cz, 6).h - .5) * VS; };
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (!wall(x, y) || this.game.cell(x, y) === 'x') continue; const h = hash(x, y, f * 13);
      const open = y === 0 || wall(x, y - 1); if (!open || h > .5 || n > 14) continue;
      const k = T.props[Math.floor(hash(x, y, f * 7) * T.props.length)], m = solidMesh(model(k, PROPS[k])); const s = (.62 + hash(x, f, y) * .3) * (y > 0 && !wall(x, y - 2) && y > 1 ? .66 : 1);
      m.position.set(wx(x), top(x, y) - .04, wz(y) - .05); m.scale.setScalar(s); m.rotation.y = (hash(y, x, f) - .5) * 1.6; g.add(m); n++;
    }
    for (let i = 0; i < 16; i++) { // 栏外点缀
      const side = i % 4, a = (hash(i, f, 3) - .5) * 10; if (side === 2) continue; const k = T.props[i % T.props.length], m = solidMesh(model(k, PROPS[k])), d = 6.05;
      const [px, pz] = side === 0 ? [a, -d] : side === 1 ? [-d, a] : [d, a]; if (side === 0 && Math.abs(a) < 3.2) continue; m.position.set(px, .0, pz); m.scale.setScalar(.6 + hash(i, f, 5) * .35); m.rotation.y = hash(i, f, 9) * 6; g.add(m);
    }
    [[-5.95, -5.95], [5.95, -5.95], [-5.95, 5.95], [5.95, 5.95]].forEach(([x, z], i) => { const m = solidMesh(model('L' + T.lamp, PROPS[T.lamp])); m.position.set(x, 0, z); m.scale.setScalar(.95); g.add(m); this.lamps[i].position.set(x * .88, 1.9, z * .88); });
  }
  plaque(f, T) {
    const k = this.region, g = solidMesh(model('gate' + k, () => { const rail = col(T.rail), roof = col(T.roof), trim = col(T.trim), q = (c, a) => [c[0] * a, c[1] * a, c[2] * a]; return voxels(72, 34, 8, (x, y, z) => {
      const ax = Math.abs(x - 35.5), d = hash(x, y, z) * .25 + .85; if ((Math.abs(ax - 31) < 2 || Math.abs(ax - 20) < 1.6) && z > 1 && z < 6 && y < 26) return y < 3 ? q(col(0x8a8478), d) : q(rail, d);
      if (y > 14 && y < 17 && ax < 34 && z > 2 && z < 5) return x % 8 < 2 ? trim : q(rail, d); if (y > 23 && y < 26 && ax < 35 && z > 1 && z < 6) return (x % 6 < 2) ? trim : q(rail, d);
      const ry = y - 26, up = Math.round(Math.max(0, ax - 27) * .35); if (ry - up >= 0 && ry - up < 4 && ax < 36 && Math.abs(z - 3.5) < 4.2 - (ry - up)) return ry - up === 3 ? trim : x % 3 ? q(roof, d) : q(roof, d * .7); return null; }); }));
    g.position.set(0, 0, -6.25); this.g.add(g);
    this.plaqueTex = glyphTexture(f > 80 ? '雷音寺' : `第${cn(f)}难`, { size: 72, w: 300, h: 84, color: '#ffe2a0', bg: '#2a120c' });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.15, .6), new THREE.MeshStandardMaterial({ map: this.plaqueTex, emissiveMap: this.plaqueTex, emissive: 0xffffff, emissiveIntensity: .75, roughness: .7 })); p.position.set(0, 1.68, -5.93); p.rotation.x = -.12; this.g.add(p); this.plq = p;
  }

  // ---------- 单元格实体 ----------
  sync(first = false) {
    const G = this.game, f = G.st.floor; if (f !== this.floor) return this.build(G);
    if (!first && this.wallKey() !== this.tk) this.rebuildTerrain();
    G.each(f, (c, x, y) => {
      const i = y * SIZE + x, o = this.cells.get(i), key = c === 'x' ? 'x' + (G.st.eyes ? 1 : 0) : c === 'o' ? 'o' + (G.mark().o?.[i] || 0) : c;
      if (o && o.c === key) return; if (o) { this.drop(o); this.cells.delete(i); }
      const n = this.make(c, x, y, key); if (n) { n.c = key; n.x = x; n.y = y; this.cells.set(i, n); if (n.actor) { this.actors.add(n.actor); this.g.add(n.actor.g); } if (n.g) this.g.add(n.g); }
    });
  }
  make(c, x, y) {
    const G = this.game, X = wx(x), Z = wz(y), grp = () => { const g = new THREE.Group(); g.position.set(X, 0, Z); return g; }, f = G.st.floor;
    if ('.#_'.includes(c)) return null;
    if (isFoe(c)) {
      const e = G.foe(x, y), sc = e.final ? 1.75 : e.boss ? 1.45 : e.slot === 4 ? 1.06 : .98, a = new Actor(e.sprite, { hue: e.hue, sat: e.sat, lum: e.lum, scale: sc * 1.1, glow: e.boss ? .34 : .3 }).at(X, Z + .12); a.face(x > 5 ? -1 : 1);
      const g = grp(); if (e.traits.includes('aura')) { const m = decal(shader('void main(){ vec2 p=u*2.-1.; float d=length(p); float a=atan(p.y,p.x); float k=smoothstep(1.,.5,d)*(.4+.6*n2(vec2(a*2.+t*.5,d*4.-t*.8))); gl_FragColor=vec4(vec3(.75,.12,.35)*k*.55,1.); }'), 0, 0, .04, 2.9); g.add(m); }
      if (e.boss) { g.add(decal(shader(`uniform vec3 c; void main(){ vec2 p=u*2.-1.; float d=length(p), a=atan(p.y,p.x)+t*.3; float r=smoothstep(.04,0.,abs(d-.86))+smoothstep(.03,0.,abs(d-.7))*step(.3,fract(a*2.55)); r+=.3*pow(max(0.,1.-d),1.5); gl_FragColor=vec4(c*r*1.5,1.); }`, { c: { value: new THREE.Color(e.elite ? 0xb060ff : 0xff5a30) } }), 0, 0, .035, 2)); }
      return { actor: a, foe: e, g };
    }
    if ('ybrG'.includes(c)) {
      const G2 = grp(), m = solidMesh(model('door' + c, () => door(c))), open = (a, b) => { const k = G.cell(a, b); return k !== '#' && k !== 'x' && k !== '_'; }; const side = open(x - 1, y) && open(x + 1, y) && !(open(x, y - 1) && open(x, y + 1)); if (side) m.rotation.y = Math.PI / 2; G2.add(m);
      const hex = { y: 0xffc040, b: 0x4aa0ff, r: 0xff5040, G: 0xffe0b0 }[c]; G2.add(decal(halo(hex, .55), 0, .1, .03, 1.7)); return { g: G2, door: m };
    }
    if (ITEM[c] || c === '*') {
      const [spr, hex] = c === '*' ? [RELIC_FLOORS[f], 0xffe080] : ITEM[c]; const a = new Actor(spr, { scale: c === 'P' ? 1.02 : c === '*' ? 1.05 : .8, float: .16, rim: .15, glow: c === 'P' || c === '*' ? .22 : .14, bob: .3, shadow: true }).at(X, Z + .08); const g = grp(); g.add(decal(halo(hex, c === '*' ? 1 : c === 'P' ? .5 : .28), 0, 0, .03, c === '*' ? 1.8 : 1.25)); return { actor: a, g };
    }
    if (c === 'a' || c === 'd') { const g = grp(), m = new THREE.Mesh(gemGeo, GEM[c]); m.position.y = .42; m.castShadow = true; g.add(m, decal(halo(c === 'a' ? 0xff5040 : 0x4090ff, .8), 0, 0, .03, 1.35)); return { g, tick: () => { m.rotation.y = clock.t * 1.3 + x; m.position.y = .42 + Math.sin(clock.t * 2 + x + y) * .05; } }; }
    if (c === 'n' || c === 't' || c === '$') { const n = c === 'n' ? NPCS[f] : null, spr = c === 't' ? 'tangseng' : c === '$' ? 'landgod' : n.sprite; const a = new Actor(spr, { scale: n?.item ? .9 : c === '$' ? 1 : 1.04, float: n?.item ? .2 : 0, glow: .2, left: spr === 'bailong' }).at(X, Z + .1); const g = grp(); g.add(decal(halo(n?.item ? 0xff7030 : 0xffe8b0, .4), 0, 0, .03, 1.8)); if (spr.startsWith('bodhi') || spr.startsWith('guanyin')) a.o.glow = .3; return { actor: a, g, npc: 1 }; }
    if (c === 'e') { const g = grp(), t = this.yuan = this.yuan || glyphTexture('缘', { color: '#f4d8ff', glow: '#b060ff' }), m = new THREE.Mesh(new THREE.PlaneGeometry(.8, .8), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: new THREE.Color(1.6, 1.4, 1.9) })); m.position.y = .62; m.renderOrder = 6; g.add(m, decal(halo(0xb070ff, 1), 0, 0, .03, 1.7)); return { g, tick: q => { m.quaternion.copy(q); m.position.y = .62 + Math.sin(clock.t * 1.8) * .07; } }; }
    if (c === 'E' || c === 'S') {
      const g = grp(), up = c === 'E', m = solidMesh(model('st' + c, () => stairs(up)), up); g.add(m);
      if (up) {
        const d = new THREE.Mesh(new THREE.CircleGeometry(.45, 28), shader('void main(){ vec2 p=u*2.-1.; float r=length(p), a=atan(p.y,p.x); float s=n2(vec2(a*1.6+t*.4,r*4.-t*.7))*.6+n2(p*3.+t*.2)*.4; vec3 c=mix(vec3(.95,.55,.16),vec3(1.,.93,.7),s); gl_FragColor=vec4(mix(vec3(.8,.42,.1),c,s)*(.22+.5*s)*smoothstep(1.,.86,r),1.); }'));
        d.position.set(0, .62, -.34); g.add(d, decal(halo(0xffd890, .5), 0, .1, .04, 2)); return { g };
      }
      return { g };
    }
    if (c === '%') { const g = grp(); g.add(solidMesh(model('well', () => well(0xc8a0a8)))); g.add(decal(shader('void main(){ vec2 p=u*2.-1.; float d=length(p), a=atan(p.y,p.x); float s=.5+.5*sin(a*3.+d*9.-t*4.); float k=smoothstep(.8,.6,d); gl_FragColor=vec4(mix(vec3(.9,.3,.7),vec3(.4,.7,1.),s)*k*(.25+s*1.3)+vec3(1.)*k*smoothstep(.3,0.,d),1.); }'), 0, 0, .12)); return { g }; }
    if (c === '+') { const g = grp(); g.add(solidMesh(model('altar', altarV))); const p = new THREE.Mesh(new THREE.PlaneGeometry(.7, 1), shader('void main(){ vec2 p=vec2(u.x*2.-1.,u.y); float n=n2(vec2(p.x*3.,p.y*3.-t*2.4)); float k=smoothstep(.75*(1.-p.y)*(.6+.5*n),0.,abs(p.x))*smoothstep(1.,.3,p.y+n*.35); gl_FragColor=vec4(vec3(2.4,.18,.2)*k,1.); }')); p.position.y = .92; p.renderOrder = 6; g.add(p, decal(halo(0xff2020, .8), 0, 0, .03, 2)); return { g, tick: () => { p.rotation.y = this.e.rig.yaw; } }; }
    if (c === 'L') { const g = grp(); g.add(solidMesh(model('lampOff', lampOff)), decal(halo(0xffb060, .7), 0, 0, .03, 1.5)); return { g }; }
    if (c === 'o') { const g = grp(), used = G.mark().o?.[y * SIZE + x] || 0, m = solidMesh(model('raft', raft)); m.position.y = used ? -.62 : -.54; m.rotation.set(used ? .1 : 0, hash(x, y) * 3, used ? .12 : 0); g.add(m); return { g, tick: () => { m.position.y = (used ? -.62 : -.54) + Math.sin(clock.t * 1.6 + x * 2 + y) * .02; }, raft: m }; }
    if (c === 'w') { const g = grp(); g.add(decal(this.webMat = this.webMat || shader('void main(){ vec2 p=u*2.-1.; float r=length(p)*(1.+.06*sin(atan(p.y,p.x)*8.)), a=atan(p.y,p.x)/6.2832*8.; float sp=smoothstep(.06,.0,abs(fract(a)-.5)*length(p)*1.2), rg=smoothstep(.12,.02,abs(fract(r*4.4)-.5)); float k=max(sp,rg)*smoothstep(1.02,.9,r); gl_FragColor=vec4(vec3(.85,.8,1.)*(.7+.25*sin(t*1.5+w.x)),k*.8); }', {}, false), 0, 0, .06, 1.02)); return { g }; }
    if (isWind(c)) { const [dx, dy] = windDir(c), g = grp(), hex = this.region === 2 ? 0xfff0c8 : 0xffe8b0, d = decal(shader('uniform vec3 c; void main(){ vec2 p=vec2(u.x,u.y); float s=n2(vec2(p.x*2.2-t*2.6,p.y*9.)); float l=smoothstep(.62,.8,s)*smoothstep(0.,.25,p.x)*smoothstep(1.,.75,p.x); float x=fract(p.x*1.-t*.9), q=abs(p.y-.5); float ch=smoothstep(.07,.02,abs(x-.35-(.5-q)*.5))*step(q,.32); gl_FragColor=vec4(c*(l*.9+ch*.85*smoothstep(0.,.2,p.x)*smoothstep(1.,.8,p.x)),1.); }', { c: { value: new THREE.Color(hex) } }), 0, 0, .05); d.rotation.y = -Math.atan2(dy, dx); g.add(d); return { g }; }
    if (c === '~') return null;
    if (c === 'x' && G.st.eyes) { const g = grp(); g.add(decal(halo(0xffb030, 1.3), 0, 0, 1.05, 1.4)); return { g }; }
    return null;
  }
  at(x, y) { return this.cells.get(y * SIZE + x); }
  placeHero() { const s = this.game.st; this.hero.at(wx(s.x), wz(s.y) + .1); }
  actorPos(o) { return new THREE.Vector3(o.g.position.x, o.g.position.y, o.g.position.z); }

  applyDark(now) { const to = this.game.dark() ? 1 : 0; if (now) { this.dark = to; return; } const a = this.dark; return tween(1.2, k => { this.dark = a + (to - a) * k; }, Ease.io); }
  async assemble(dir = 1) {
    terrU.uDrop.value = dir; this.hero.pop = 0; const items = [...this.cells.values()]; for (const o of items) { if (o.actor) o.actor.pop = 0; if (o.g) o.g.visible = false; } this.plq.visible = false;
    await tween(1.05, k => { terrU.uBuild.value = k; }, Ease.lin); terrU.uBuild.value = 1; this.plq.visible = true;
    const h = this.game.st; items.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y));
    tween(.35, k => { this.hero.pop = k; }, Ease.back);
    items.forEach((o, i) => { wait(.05 + i * .012).then(() => { if (o.g) o.g.visible = true; if (o.actor) tween(.3, k => { o.actor.pop = Math.max(0, k); }, Ease.back); }); });
    await wait(.35 + items.length * .012);
  }
  async dismantle(dir = -1) { terrU.uDrop.value = dir; for (const o of this.cells.values()) if (o.actor) tween(.2, k => { o.actor.pop = 1 - k; }); else if (o.g) o.g.visible = false; this.plq.visible = false; await tween(.75, k => { terrU.uBuild.value = .999 - k * .999; }, Ease.lin); }
  sink(x, z, r, to, dur = .7) { const s = terrU.uSink.value; s.x = x; s.y = z; s.z = r; const a = s.w; return tween(dur, k => { s.w = a + (to - a) * k; }, Ease.io, true); }

  /** 首领战清场：只留主角与首领 */
  spotlight(on, keep = null) {
    this.plq.visible = !on; const a = this.cine || 0; tween(.6, k => { this.cine = a + ((on ? 1 : 0) - a) * k; }, Ease.io, true);
    for (const o of this.cells.values()) { if (o === keep) continue; if (o.g) o.g.visible = !on; if (o.actor) { const p = o.actor.pop; tween(.35, k => { o.actor.pop = p + ((on ? 0 : 1) - p) * k; }, Ease.io, true); } }
  }
  showPath(list) { this.dots.forEach((d, i) => { const p = list?.[i]; d.visible = !!p; if (p) d.position.set(wx(p[0]), .06, wz(p[1])); }); }
  update() {
    time.value = clock.t; terrU.uTime.value = clock.t; const d = 1 - this.dark * .955, fl = 1 + Math.sin(clock.t * 11) * .04 + Math.sin(clock.t * 7.3) * .04;
    if (this.keyI == null) return;
    this.sun.intensity = this.keyI * d; this.hemi.intensity = this.hemiI * (1 - this.dark * .9); this.torch.intensity = (this.torchI * .55 + this.dark * 16) * fl * (1 - .72 * (this.cine || 0)); for (const l of this.lamps) l.intensity = 4.6 * d * fl; terrU.uGlowK.value = 1 - this.dark * .8;
    const h = this.hero.g.position; this.torch.position.set(h.x + this.hero.off.x, .95 + this.hero.off.y + 1.5 * (this.cine || 0), h.z + .35 + .6 * (this.cine || 0)); this.heroRing.position.set(h.x + this.hero.off.x, .022, h.z); this.heroRing.visible = this.hero.pop > .5 && !(this.cine > .5); this.hero.u.uGlow.value = .22 - .12 * (this.cine || 0);
    for (const a of this.actors) { if (a !== this.hero && this.dark > .02) { const q = Math.hypot(a.g.position.x - h.x, a.g.position.z - h.z); a.u.uFlash.value.x = a.u.uFlash.value.x; a.u.uGlow.value = (a.o.glow ?? .3) * clamp(1 - this.dark * clamp((q - 1.6) / 1.6)); } else if (a !== this.hero) a.u.uGlow.value = a.o.glow ?? .3; a.update(); }
    const q = this.e.cam.quaternion; for (const o of this.cells.values()) o.tick?.(q);
  }
}
