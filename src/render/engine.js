// 渲染引擎：场景 → HDR → 泛光 / 景深 → 调色输出；附带全局时钟、补间与镜头机位。
import * as THREE from 'three';

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const Ease = {
  lin: t => t, out: t => 1 - (1 - t) ** 3, in: t => t * t * t, io: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2,
  back: t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; }, expo: t => t >= 1 ? 1 : 1 - 2 ** (-10 * t), sine: t => .5 - Math.cos(Math.PI * t) / 2,
};

// ---------- 时钟与补间 ----------
const tweens = new Set();
export const clock = { t: 0, raw: 0, dt: 0, scale: 1, speed: 1 };
export function tween(dur, fn, ease = Ease.out, raw = false) {
  return new Promise(done => { const w = { t: 0, dur: Math.max(.001, dur), fn, ease, raw, done }; tweens.add(w); fn(ease(0), 0); });
}
export const wait = (s, raw = false) => tween(s, () => {}, Ease.lin, raw);
function stepTweens(dt, raw) {
  for (const w of [...tweens]) {
    w.t += w.raw ? raw : dt;
    const k = Math.min(1, w.t / w.dur);
    w.fn(w.ease(k), k);
    if (k >= 1) { tweens.delete(w); w.done(); }
  }
}

const FS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const DOWN = `varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform float first; uniform float knee;
vec3 s(vec2 o){ return min(texture2D(tex, vUv + o*px).rgb, vec3(40.)); }
void main(){
  vec3 c = s(vec2(0.))*.25 + (s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125 + (s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.)))*.0625;
  if(first>.5){ float l = max(c.r, max(c.g, c.b)); c *= smoothstep(knee, knee+.9, l); }
  gl_FragColor = vec4(c, 1.);
}`;
const UP = `varying vec2 vUv; uniform sampler2D tex; uniform sampler2D base; uniform vec2 px; uniform float mixv;
void main(){ vec3 c = vec3(0.);
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ float w = (x==0?2.:1.)*(y==0?2.:1.); c += texture2D(tex, vUv + vec2(float(x),float(y))*px).rgb*w; }
  gl_FragColor = vec4(texture2D(base, vUv).rgb + c/16.*mixv, 1.); }`;
const BLUR = `varying vec2 vUv; uniform sampler2D tex; uniform vec2 dir;
void main(){ vec3 c = vec3(0.); float n = 0.;
  for(int i=-6;i<=6;i++){ float w = exp(-float(i*i)/18.); c += min(texture2D(tex, vUv + dir*float(i)).rgb, vec3(12.))*w; n += w; }
  gl_FragColor = vec4(c/n, 1.); }`;
const FINAL = `varying vec2 vUv; uniform sampler2D scene, bloom, blur, depth; uniform vec2 res; uniform float time, bloomAmt, near, far, focus, range, dof, tilt, vig, grain, expo, fade, white, ab, sat, radial;
uniform vec3 lift, gain, fadeCol; uniform vec4 shock; uniform vec2 focusUv;
float lin(float d){ float z = d*2.-1.; return 2.*near*far/(far+near-z*(far-near)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
void main(){
  vec2 uv = vUv; float asp = res.x/res.y;
  if(shock.w>0.){ vec2 d = (uv-shock.xy)*vec2(asp,1.); float l = length(d); float r = shock.z; float w = smoothstep(.09,0.,abs(l-r))*shock.w; uv -= normalize(d+1e-5)/vec2(asp,1.)*w*.045; }
  vec2 off = (uv-.5)*ab;
  vec3 c = vec3(texture2D(scene, uv+off).r, texture2D(scene, uv).g, texture2D(scene, uv-off).b);
  if(radial>0.){ vec3 a = c; for(int i=1;i<9;i++) a += texture2D(scene, mix(uv, focusUv, float(i)*.012*radial)).rgb; c = a/9.; }
  float z = lin(texture2D(depth, uv).x);
  float coc = clamp(abs(z-focus)-range, 0., 8.)/8.*dof;
  coc = max(coc, tilt*smoothstep(.34,.72,abs(uv.y-focusUv.y)));
  c = mix(c, texture2D(blur, uv).rgb, clamp(coc*1.5, 0., 1.));
  c += texture2D(bloom, uv).rgb*bloomAmt;
  c *= expo;
  c = aces(c);
  float l = dot(c, vec3(.299,.587,.114));
  c = mix(vec3(l), c, sat);
  c = c*gain + lift*(1.-c);
  vec2 q = uv-.5; q.x *= mix(1., asp, .35); c *= 1.-vig*smoothstep(.28,.95,length(q));
  c = mix(c, vec3(1.,.97,.9), white);
  c = mix(c, fadeCol, fade);
  c = pow(max(c, 0.), vec3(1./2.2));
  c += (hash(vUv*res+fract(time)*91.)-.5)*grain;
  gl_FragColor = vec4(c, 1.);
}`;

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, 1, .5, 420);
    this.rig = { x: 0, y: 0, z: 0, yaw: 0, pitch: .9, dist: 24, fov: 30, ox: 0, oy: 0 };
    this.goal = { ...this.rig };
    this.follow = 6; this.shake = 0; this.shakeT = 0;
    this.q = 1; this.quality = 'auto'; this.slow = 0; this.good = 0;
    this.post = { bloom: .85, knee: .85, dof: .8, tilt: .55, range: 3.4, vig: .55, grain: .022, expo: 1.05, fade: 1, white: 0, ab: .0012, sat: 1.08, radial: 0,
      lift: new THREE.Color(0, 0, 0), gain: new THREE.Color(1, 1, 1), fadeCol: new THREE.Color(.012, .01, .016), shock: new THREE.Vector4(.5, .5, 0, 0) };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false });
    this.mDown = mat(DOWN, { tex: null, px: new THREE.Vector2(), first: 0, knee: .8 });
    this.mUp = mat(UP, { tex: null, base: null, px: new THREE.Vector2(), mixv: 1 });
    this.mBlur = mat(BLUR, { tex: null, dir: new THREE.Vector2() });
    this.mFinal = mat(FINAL, { scene: null, bloom: null, blur: null, depth: null, res: new THREE.Vector2(), time: 0, bloomAmt: 1, near: .5, far: 420, focus: 20, range: 3, dof: 1, tilt: .5, vig: .5, grain: .02, expo: 1, fade: 0, white: 0, ab: 0, sat: 1, radial: 0,
      lift: this.post.lift, gain: this.post.gain, fadeCol: this.post.fadeCol, shock: this.post.shock, focusUv: new THREE.Vector2(.5, .5) });
    this.updates = new Set(); this.focusPt = new THREE.Vector3(); this.view = { left: 0, right: 0, top: 0, bottom: 0 };
    addEventListener('resize', () => this.resize());
    this.resize();
  }
  setQuality(q) { this.quality = q; this.q = { low: .6, mid: .8, high: 1, auto: this.q }[q]; this.resize(); }
  resize() {
    const w = innerWidth || 1280, h = innerHeight || 720, dpr = Math.min(devicePixelRatio || 1, 2);
    let s = dpr * this.q; const cap = 2560 * 1500; if (w * h * s * s > cap) s = Math.sqrt(cap / (w * h));
    this.w = w; this.h = h; this.r.setPixelRatio(1); this.r.setSize(Math.round(w * s), Math.round(h * s), false);
    const W = Math.round(w * s), H = Math.round(h * s); this.W = W; this.H = H;
    for (const t of this.targets || []) t.dispose();
    const opt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...opt, depthBuffer: true, samples: this.q >= .8 ? 4 : 0 });
    this.rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    this.mips = []; let a = W, b = H;
    for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push([new THREE.WebGLRenderTarget(a, b, opt), new THREE.WebGLRenderTarget(a, b, opt)]); }
    this.bl = [new THREE.WebGLRenderTarget(W >> 1, H >> 1, opt), new THREE.WebGLRenderTarget(W >> 1, H >> 1, opt)];
    this.targets = [this.rt, ...this.mips.flat(), ...this.bl];
    this.cam.aspect = w / h; this.onresize?.();
  }
  /** 让 size×size 的棋盘落进界面留白区 */
  frame(size = 12.4, pitch = .9, insets = this.view) {
    const w = this.w, h = this.h, aw = Math.max(120, w - insets.left - insets.right), ah = Math.max(120, h - insets.top - insets.bottom), fov = 28;
    const t = Math.tan(fov * Math.PI / 360), hh = size * (Math.sin(pitch) + .16) / 2, ww = size / 2;
    const dist = Math.max(hh / (t * ah / h), ww / (t * (w / h) * aw / w)) + size * .5 * Math.cos(pitch);
    return { x: 0, y: 0, z: .25, yaw: 0, pitch, dist, fov, ox: (insets.right - insets.left) / 2 / w, oy: (insets.top - insets.bottom) / 2 / h };
  }
  snapTo(g) { Object.assign(this.goal, g); Object.assign(this.rig, this.goal); }
  moveTo(g, dur, ease = Ease.io, raw = false) {
    const a = { ...this.rig }; Object.assign(this.goal, this.rig, g); const b = { ...this.goal }; this.locked = true; const id = this.moveId = (this.moveId || 0) + 1;
    return tween(dur, k => { if (id !== this.moveId) return; for (const p in b) this.rig[p] = lerp(a[p], b[p], k); }, ease, raw).then(() => { if (id === this.moveId) this.locked = false; });
  }
  kick(v) { this.shake = Math.min(1.6, Math.max(this.shake, v)); }
  project(v) { const p = v.clone().project(this.cam); return { x: (p.x * .5 + .5) * this.w, y: (-p.y * .5 + .5) * this.h, z: p.z }; }
  shockAt(v, amt = 1, dur = .7) { const p = v.clone().project(this.cam), s = this.post.shock; s.x = p.x * .5 + .5; s.y = p.y * .5 + .5; return tween(dur, k => { s.z = k * .95; s.w = (1 - k) * amt; }, Ease.out, true); }
  updateCam(raw) {
    const r = this.rig, g = this.goal, c = this.cam;
    if (!this.locked) { const k = 1 - Math.exp(-raw * this.follow); for (const p in g) r[p] += (g[p] - r[p]) * k; }
    this.shake *= Math.exp(-raw * 5.5); this.shakeT += raw * 34;
    const s = this.shake * this.shake * r.dist * .012, sx = Math.sin(this.shakeT * 1.3) * s, sy = Math.cos(this.shakeT * 1.7) * s;
    const cp = Math.cos(r.pitch), sp = Math.sin(r.pitch);
    c.position.set(r.x + Math.sin(r.yaw) * cp * r.dist + sx, r.y + sp * r.dist + sy, r.z + Math.cos(r.yaw) * cp * r.dist);
    c.up.set(Math.sin(this.shakeT * .7) * s * .02, 1, 0);
    c.lookAt(r.x + sx * .6, r.y + sy * .6, r.z);
    if (c.fov !== r.fov) c.fov = r.fov;
    if (Math.abs(r.ox) + Math.abs(r.oy) > .0005) c.setViewOffset(this.w, this.h, r.ox * this.w, -r.oy * this.h, this.w, this.h); else c.clearViewOffset();
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }
  tick(now) {
    const raw = clamp((now - (this.last || now)) / 1000, 0, .1); this.last = now;
    clock.raw += raw; clock.dt = raw * clock.scale * clock.speed; clock.t += clock.dt;
    stepTweens(clock.dt, raw);
    for (const u of this.updates) u(clock.dt, raw);
    this.updateCam(raw);
    this.render(raw);
    if (this.quality === 'auto' && !document.hidden && raw > 0) {
      this.slow = lerp(this.slow, raw, .03);
      if (this.slow > .026 && this.q > .5 && (this.good = 0, ++this.bad > 90)) { this.q = Math.max(.5, this.q - .15); this.bad = 0; this.slow = .016; this.resize(); } else if (this.slow <= .026) this.bad = 0;
    }
  }
  render() {
    const R = this.r, P = this.post, F = this.mFinal.uniforms;
    R.info.reset();
    R.setRenderTarget(this.rt); R.render(this.scene, this.cam);
    let src = this.rt.texture;
    this.mips.forEach(([a], i) => { const u = this.mDown.uniforms; u.tex.value = src; u.px.value.set(1 / (i ? this.mips[i - 1][0].width : this.W), 1 / (i ? this.mips[i - 1][0].height : this.H)); u.first.value = i ? 0 : 1; u.knee.value = P.knee; this.pass(this.mDown, a); src = a.texture; });
    for (let i = this.mips.length - 2; i >= 0; i--) { const u = this.mUp.uniforms, [a, b] = this.mips[i], lo = this.mips[i + 1]; u.tex.value = i === this.mips.length - 2 ? lo[0].texture : lo[1].texture; u.base.value = a.texture; u.px.value.set(1 / lo[0].width, 1 / lo[0].height); u.mixv.value = .9; this.pass(this.mUp, b); }
    if (P.dof + P.tilt > .01) {
      const u = this.mBlur.uniforms, [a, b] = this.bl;
      u.tex.value = this.rt.texture; u.dir.value.set(1.15 / a.width, 0); this.pass(this.mBlur, a);
      u.tex.value = a.texture; u.dir.value.set(0, 1.15 / a.height); this.pass(this.mBlur, b);
    }
    const f = this.focusPt.clone().project(this.cam);
    F.scene.value = this.rt.texture; F.bloom.value = this.mips[0][1].texture; F.blur.value = this.bl[1].texture; F.depth.value = this.rt.depthTexture;
    F.res.value.set(this.W, this.H); F.time.value = clock.raw % 60; F.near.value = this.cam.near; F.far.value = this.cam.far;
    F.focus.value = Math.max(1, this.focusPt.distanceTo(this.cam.position)); F.focusUv.value.set(clamp(f.x * .5 + .5), clamp(f.y * .5 + .5, .3, .7));
    for (const k of ['range', 'dof', 'tilt', 'vig', 'grain', 'expo', 'fade', 'white', 'ab', 'sat', 'radial']) F[k].value = P[k];
    F.bloomAmt.value = P.bloom;
    this.pass(this.mFinal, null);
  }
  start() {
    const loop = () => { if (document.hidden) setTimeout(loop, 40); else requestAnimationFrame(loop); this.tick(performance.now()); };
    this.bad = 0; loop();
  }
}
