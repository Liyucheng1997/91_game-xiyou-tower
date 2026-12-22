// 图集精灵：受光的立绘纸片，带轮廓光、闪白、换色与消散
import * as THREE from 'three';
import atlas from '../gen/atlas.json';
import { tween, Ease, clock, wait } from './engine.js';

export const FRAMES = atlas.frames;
let tex, pixels, imgEl;
export async function loadAtlas(url) {
  const img = imgEl = new Image(); img.src = url; await img.decode();
  const cv = document.createElement('canvas'); cv.width = atlas.w; cv.height = atlas.h;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); pixels = g.getImageData(0, 0, atlas.w, atlas.h).data;
  tex = new THREE.Texture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.flipY = false; tex.needsUpdate = true;
}
const iconCache = new Map();
/** 给界面用的小图（dataURL） */
const ALIAS = { 'chaos-armor': ['dragon-shield', [150, .8, .75]], 'giant-edge': ['tiger-saber', [170, .9, 1.1]], 'nine-dragon-scale': ['dragon-shield', [40, 1.6, 1]] };
export function icon(name, size = 96, hue = null) {
  if (ALIAS[name]) [name, hue] = ALIAS[name];
  const id = name + size + (hue || ''); if (iconCache.has(id)) return iconCache.get(id);
  const f = FRAMES[name]; if (!f) return '';
  const cv = document.createElement('canvas'), k = Math.min(size / f[2], size / f[3]); cv.width = cv.height = size;
  const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; if (hue) g.filter = `hue-rotate(${hue[0]}deg) saturate(${hue[1]}) brightness(${hue[2]})`;
  g.drawImage(imgEl, f[0], f[1], f[2], f[3], (size - f[2] * k) / 2, size - f[3] * k, f[2] * k, f[3] * k);
  const u = cv.toDataURL(); iconCache.set(id, u); return u;
}

export const PX = .0078; // 图集像素 → 世界单位
const geos = new Map();
function geo(name) {
  if (geos.has(name)) return geos.get(name);
  const [x, y, w, h, ax] = FRAMES[name], g = new THREE.BufferGeometry(), L = -ax * PX, R = (w - ax) * PX, T = h * PX;
  g.setAttribute('position', new THREE.Float32BufferAttribute([L, 0, 0, R, 0, 0, R, T, 0, L, T, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, .55, .83, 0, .55, .83, 0, .55, .83, 0, .55, .83], 3));
  const W = atlas.w, H = atlas.h; g.setAttribute('uv', new THREE.Float32BufferAttribute([x / W, (y + h) / H, (x + w) / W, (y + h) / H, (x + w) / W, y / H, x / W, y / H], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]); geos.set(name, g); return g;
}
export const rimU = { uRim: { value: new THREE.Color(1, .8, .5) }, uRimDir: { value: new THREE.Vector2(-.7, .7) } };
function material(o = {}) {
  const u = { uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uHSL: { value: new THREE.Vector3((o.hue || 0) * Math.PI / 180, o.sat ?? 1, o.lum ?? 1) }, uDis: { value: 0 }, uGlow: { value: o.glow ?? .3 }, uAlpha: { value: 1 }, uRimK: { value: o.rim ?? .75 }, ...rimU };
  const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide });
  m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec4 uFlash; uniform vec3 uHSL, uRim; uniform vec2 uRimDir; uniform float uDis, uGlow, uAlpha, uRimK;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); }
      vec3 hueRot(vec3 c, float a){ const vec3 k = vec3(.57735); float q = cos(a); return c*q + cross(k,c)*sin(a) + k*dot(k,c)*(1.-q); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 raw = hueRot(diffuseColor.rgb, uHSL.x); float ll = dot(raw, vec3(.3,.59,.11)); raw = max(mix(vec3(ll), raw, uHSL.y)*uHSL.z, 0.); diffuseColor.rgb = raw;
      vec2 cell = floor(vMapUv*vec2(${(atlas.w / 3).toFixed(1)},${(atlas.h / 3).toFixed(1)})); float dn = h21(cell);
      if(uDis > 0. && dn < uDis) discard;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 px = vec2(${1 / atlas.w}, ${1 / atlas.h})*2.2; float na = texture2D(map, vMapUv + vec2(uRimDir.x, -uRimDir.y)*px).a, nb = texture2D(map, vMapUv + vec2(uRimDir.x, -uRimDir.y)*px*2.2).a;
      float rim = (1.-na)*.8 + (1.-nb)*.35;
      totalEmissiveRadiance += raw*uGlow + uRim*rim*uRimK*(.12+raw*1.1);
      if(uDis > 0.) totalEmissiveRadiance += vec3(1.,.55,.15)*smoothstep(uDis+.12, uDis, dn)*2.;`)
      .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, uFlash.rgb, uFlash.a);
      #include <opaque_fragment>
      gl_FragColor.a = uAlpha;`);
  };
  m.customProgramCacheKey = () => 'spr';
  return m;
}

export const bill = { q: new THREE.Quaternion(), yaw: 0, tilt: .5 };
export function updateBillboard(cam) {
  const pitch = Math.max(0, cam.pitch); bill.tilt = pitch * .56; bill.yaw = cam.yaw;
  bill.q.setFromEuler(new THREE.Euler(-bill.tilt, cam.yaw, 0, 'YXZ'));
}
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const blobMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: .5 } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float a; void main(){float d=length(u);gl_FragColor=vec4(0.,0.,0.,smoothstep(1.,.2,d)*a);}' });

export class Actor {
  constructor(sprite, o = {}) {
    this.sprite = sprite; this.o = o; this.g = new THREE.Group(); this.mat = material(o); this.u = this.mat.userData.u;
    this.frames = [0, 1].map(i => FRAMES[sprite + i] ? sprite + i : sprite);
    this.mesh = new THREE.Mesh(geo(this.frames[0]), this.mat); this.mesh.castShadow = o.shadow !== false; this.mesh.receiveShadow = false;
    this.pivot = new THREE.Group(); this.pivot.add(this.mesh); this.g.add(this.pivot);
    this.k = o.scale || 1; this.flip = o.flip ? -1 : 1; this.phase = Math.random() * 6.28; this.float = o.float || 0; this.bob = o.bob ?? 1;
    this.off = new THREE.Vector3(); this.sq = 0; this.spin = 0; this.pop = 1;
    if (o.blob !== false) { this.blob = new THREE.Mesh(blobGeo, blobMat()); const w = FRAMES[this.frames[0]][2] * PX * this.k; this.blob.scale.set(Math.min(1.5 * this.k, w * .8), 1, Math.min(.7 * this.k, w * .42)); this.blob.position.y = .012; this.blob.renderOrder = 1; this.g.add(this.blob); }
    this.update(0);
  }
  get h() { return FRAMES[this.frames[0]][3] * PX * this.k; }
  at(x, z, y = 0) { this.g.position.set(x, y, z); return this; }
  frame(i) { this.mesh.geometry = geo(this.frames[i]); return this; }
  face(dir) { if (dir) this.flip = (this.o.left ? -1 : 1) * (dir < 0 ? -1 : 1); return this; }
  update() {
    const t = clock.t + this.phase, b = Math.sin(t * 2.4) * .018 * this.bob + this.sq, fy = this.float ? this.float + Math.sin(t * 2.1) * .06 : 0;
    this.pivot.quaternion.copy(bill.q);
    this.pivot.position.set(this.off.x, this.off.y + fy, this.off.z);
    if (this.spin) this.mesh.rotation.z = this.spin; else this.mesh.rotation.z = 0;
    const k = this.k * this.pop; this.mesh.scale.set(k * this.flip * (1 - b * .8), k * (1 + b), k);
    if (this.blob) { this.blob.position.x = this.off.x; this.blob.position.z = this.off.z; this.blob.material.uniforms.a.value = .55 * this.pop * (1 - Math.min(1, this.off.y * .5)) * (1 - this.u.uDis.value); }
  }
  flash(hex = 0xffffff, a = 1, dur = .16) { const c = new THREE.Color(hex), f = this.u.uFlash.value; f.set(c.r * 1.6, c.g * 1.6, c.b * 1.6, a); return tween(dur, k => { f.w = a * (1 - k); }, Ease.in); }
  async lunge(dx, dz, d = .55, dur = .09) { this.frame(1); await tween(dur, k => { this.off.x = dx * d * k; this.off.z = dz * d * k; this.off.y = Math.sin(k * Math.PI) * .14; }, Ease.in); }
  async back(dur = .14) { const a = this.off.clone(); await tween(dur, k => { this.off.copy(a).multiplyScalar(1 - k); }, Ease.out); this.frame(0); }
  async knock(dx, dz, d = .16, dur = .2) { const s = k => Math.sin(k * Math.PI); await tween(dur, k => { this.off.x = dx * d * s(k); this.off.z = dz * d * s(k); this.sq = -s(k) * .1; }, Ease.out); this.sq = 0; }
  hop(x0, z0, x1, z1, dur, h = .22) { return tween(dur, k => { this.g.position.x = x0 + (x1 - x0) * k; this.g.position.z = z0 + (z1 - z0) * k; this.off.y = Math.sin(k * Math.PI) * h; this.sq = Math.sin(k * Math.PI) * .07; }, Ease.lin).then(() => { this.off.y = 0; this.sq = -.09; tween(.12, k => { this.sq = -.09 * (1 - k); }); }); }
  /** 立绘每个像素块的世界坐标与颜色，供碎裂特效使用 */
  cells(max = 1500) {
    const f = FRAMES[this.mesh.geometry === geo(this.frames[1]) ? this.frames[1] : this.frames[0]], [fx, fy, w, h, ax] = f, out = []; let st = 2; while (w * h * .5 / st / st > max) st++;
    const c = new THREE.Color(), v = new THREE.Vector3(), hue = this.u.uHSL.value; this.mesh.updateWorldMatrix(true, false);
    for (let y = 0; y < h; y += st) for (let x = 0; x < w; x += st) {
      const i = ((fy + y) * atlas.w + fx + x) * 4; if (pixels[i + 3] < 128) continue;
      c.setRGB(pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255, THREE.SRGBColorSpace);
      let r = c.r, g = c.g, b = c.b;
      if (hue.x || hue.y !== 1 || hue.z !== 1) { const q = Math.cos(hue.x), s = Math.sin(hue.x) * .57735, d = (r + g + b) / 3 * (1 - q), R = r * q + (b - g) * s + d, G = g * q + (r - b) * s + d, B = b * q + (g - r) * s + d, l = R * .3 + G * .59 + B * .11; r = Math.max(0, (l + (R - l) * hue.y) * hue.z); g = Math.max(0, (l + (G - l) * hue.y) * hue.z); b = Math.max(0, (l + (B - l) * hue.y) * hue.z); }
      v.set((x - ax) * PX, (h - y) * PX, 0).applyMatrix4(this.mesh.matrixWorld);
      out.push([v.x, v.y, v.z, r, g, b]);
    }
    return { list: out, size: st * PX * this.k };
  }
  dispose() { this.g.removeFromParent(); this.mat.dispose(); this.blob?.material.dispose(); }
}
export { wait };
