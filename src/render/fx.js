// 特效：体素碎裂、刀光、震环、光柱、金箍棒、五指山
import * as THREE from 'three';
import { tween, Ease, clock, wait, lerp } from './engine.js';
import { palm } from './themes.js';

const V3 = THREE.Vector3;
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const vs = 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';

const cubeBase = new THREE.BoxGeometry(1, 1, 1);
const burstMat = new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 } },
  vertexShader: `attribute vec3 aP, aV, aC; attribute vec4 aS; uniform float t; uniform float uLife, uG, uHome, uGlow, uFloor; uniform vec3 uTo; varying vec3 c; varying float sh;
  mat3 rot(vec3 a, float r){ a = normalize(a); float s = sin(r), q = cos(r), o = 1.-q; return mat3(o*a.x*a.x+q,o*a.x*a.y-a.z*s,o*a.z*a.x+a.y*s,o*a.x*a.y+a.z*s,o*a.y*a.y+q,o*a.y*a.z-a.x*s,o*a.z*a.x-a.y*s,o*a.y*a.z+a.x*s,o*a.z*a.z+q); }
  void main(){ float q = max(0., t-aS.x), L = uLife*aS.z; vec3 v = aV; float dr = (1.-exp(-q*1.6))/1.6;
    vec3 p = aP + v*dr; p.y = aP.y + v.y*q*.9 - .5*uG*q*q;
    if(p.y < uFloor){ float b = abs(sin(q*7.+aS.w*6.))*.12*max(0.,1.-q); p.y = uFloor + b; }
    float h = uHome*smoothstep(.32,1.,q/L); h = h*h; p = mix(p, uTo + aV*.02, h); p.y += uHome*sin(h*3.1416)*1.2;
    float life = clamp(1.-q/L, 0., 1.); float s = aS.y*(uHome>0.5 ? mix(1.,.45,h)*step(.001,life) : smoothstep(0.,.35,life));
    mat3 r = rot(vec3(aS.w-.5, .7, aS.z-.6), q*(4.+aS.w*9.)*(1.-uHome*.5)); vec3 n = r*normal; sh = .55+.45*max(0., dot(n, normalize(vec3(-.4,.8,.5))));
    c = aC*(1.+uGlow*(uHome*h*3.+.35)); gl_Position = projectionMatrix*viewMatrix*vec4(p + r*position*s, 1.); }`,
  fragmentShader: 'varying vec3 c; varying float sh; void main(){ gl_FragColor = vec4(c*sh, 1.); }',
});

export class FX {
  constructor(eng) { this.e = eng; this.root = new THREE.Group(); eng.scene.add(this.root); this.light = new THREE.PointLight(0xffc080, 0, 9, 1.6); eng.scene.add(this.light); }
  /** list: [x,y,z,r,g,b,vx,vy,vz,size?,delay?] */
  burst(list, { life = 1, g = 9, to = null, glow = 1, size = .05, floor = .03 } = {}) {
    const n = list.length; if (!n) return Promise.resolve();
    const geo = new THREE.InstancedBufferGeometry(); geo.index = cubeBase.index; geo.setAttribute('position', cubeBase.attributes.position); geo.setAttribute('normal', cubeBase.attributes.normal); geo.instanceCount = n;
    const P = new Float32Array(n * 3), V = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n * 4);
    list.forEach((a, i) => { P.set([a[0], a[1], a[2]], i * 3); C.set([a[3], a[4], a[5]], i * 3); V.set([a[6], a[7], a[8]], i * 3); S.set([a[10] || 0, a[9] || size, .65 + Math.random() * .35, Math.random()], i * 4); });
    geo.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 3)); geo.setAttribute('aV', new THREE.InstancedBufferAttribute(V, 3)); geo.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 3)); geo.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4));
    const m = burstMat.clone(); m.uniforms = { t: { value: 0 }, uLife: { value: life }, uG: { value: g }, uHome: { value: to ? 1 : 0 }, uTo: { value: to || new V3() }, uGlow: { value: glow }, uFloor: { value: floor } };
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; this.root.add(mesh);
    return tween(life + .35, (_, k) => { m.uniforms.t.value = k * (life + .35); }, Ease.lin).then(() => { mesh.removeFromParent(); geo.dispose(); m.dispose(); });
  }
  shatter(actor, dir = [0, 0], { to = null, power = 1, life = 1.15, max = 1500 } = {}) {
    const { list, size } = actor.cells(max), c = actor.g.position, h = actor.h;
    return this.burst(list.map(([x, y, z, r, g, b]) => { const ox = x - c.x, oz = z - c.z, up = (y - c.y) / h; return [x, y, z, r, g, b, (dir[0] * 2.6 + ox * 3 + (Math.random() - .5) * 2.2) * power, (1.2 + up * 2.4 + Math.random() * 2.4) * power, (dir[1] * 2.6 + oz * 3 + (Math.random() - .5) * 2.2) * power, size * .92, 0]; }), { life, g: 8, to, glow: .6 });
  }
  sparks(p, hex, n = 26, { speed = 3.4, size = .05, life = .5, up = 1.6, glow = 5, g = 9, to = null, spread = .1 } = {}) {
    const c = new THREE.Color(hex), l = [];
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random(), s = speed * (.3 + Math.random() * .7), k = .7 + Math.random() * .6; l.push([p.x + (Math.random() - .5) * spread, p.y + (Math.random() - .5) * spread, p.z + (Math.random() - .5) * spread, c.r * k, c.g * k, c.b * k, Math.cos(a) * s * (1 - e * .5), up * (.4 + e * 1.4), Math.sin(a) * s * (1 - e * .5), size * (.5 + Math.random() * .8), 0]); }
    return this.burst(l, { life, g, glow, to });
  }
  quad(w, h, fs, u, o = {}) {
    const m = new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, ...Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])) }, vertexShader: vs, fragmentShader: 'varying vec2 u; uniform float t;' + fs, depthTest: o.depthTest ?? true });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.renderOrder = o.order ?? 6; this.root.add(q); return q;
  }
  async run(q, dur, ease = Ease.lin, fn = null) { await tween(dur, k => { q.material.uniforms.t.value = k; fn?.(k); }, ease); q.removeFromParent(); q.geometry.dispose(); q.material.dispose(); }
  slash(p, ang, hex = 0xffe0a0, size = 1.7, dur = .2) {
    const c = new THREE.Color(hex), q = this.quad(size, size, `uniform vec3 c; void main(){ vec2 p=u*2.-1.; float r=length(p), a=atan(p.y,p.x); float w=smoothstep(.98,.86,r)*smoothstep(.5-.1*t,.8,r); float s=mix(-2.6,2.6,clamp(t*1.7,0.,1.)), e=mix(-2.6,2.6,clamp(t*1.7-.65,0.,1.)); float m=smoothstep(e-.2,s,a)*step(a,s); gl_FragColor=vec4(c*7.*w*m*m + vec3(1.)*4.*w*smoothstep(s-.5,s,a)*step(a,s), 1.); }`, { c });
    q.position.copy(p); q.quaternion.copy(this.e.cam.quaternion); q.rotateZ(ang); return this.run(q, dur);
  }
  ring(p, hex = 0xffd080, size = 4, dur = .5, y = .05) {
    const c = new THREE.Color(hex), q = this.quad(size, size, `uniform vec3 c; void main(){ float r=length(u*2.-1.); float w=smoothstep(.22,0.,abs(r-t*.92))*smoothstep(1.,.7,r); gl_FragColor=vec4(c*4.*w*(1.-t)*(1.-t),1.); }`, { c });
    q.rotation.x = -Math.PI / 2; q.position.set(p.x, p.y + y, p.z); return this.run(q, dur, Ease.out);
  }
  pillar(p, hex = 0xffe0a0, w = 1.1, h = 7, dur = .9) {
    const c = new THREE.Color(hex), q = this.quad(w, h, `uniform vec3 c; void main(){ float x=abs(u.x*2.-1.); float k=smoothstep(1.,0.,x/(1.-t*.7)); float n=.75+.25*sin(u.y*40.-t*30.); gl_FragColor=vec4(c*3.*k*k*n*smoothstep(0.,.08,t)*(1.-t)*smoothstep(1.,.5,u.y),1.); }`, { c });
    q.position.set(p.x, p.y + h / 2, p.z); q.rotation.y = this.e.rig.yaw; return this.run(q, dur);
  }
  impact(p, hex = 0xffffff, size = 1.6, dur = .16) {
    const c = new THREE.Color(hex), q = this.quad(size, size, `uniform vec3 c; void main(){ vec2 p=u*2.-1.; float r=length(p), a=atan(p.y,p.x); float s=pow(abs(cos(a*2.+.6)),18.)+.6*pow(abs(cos(a*3.+1.7)),30.); float k=smoothstep(1.,0.,r/(.25+s*(.4+t*.6)))*(1.-t); gl_FragColor=vec4(mix(c,vec3(1.),k)*k*7.,1.); }`, { c }, { depthTest: false, order: 9 });
    q.position.copy(p); q.quaternion.copy(this.e.cam.quaternion); q.rotateZ(Math.random() * 3); return this.run(q, dur);
  }
  flashLight(p, hex, i = 40, dur = .35) { this.light.color.set(hex); this.light.position.set(p.x, p.y + .9, p.z + .3); const id = this.lid = (this.lid || 0) + 1; return tween(dur, k => { if (id === this.lid) this.light.intensity = i * (1 - k); }, Ease.out); }
  /** 如意金箍棒 */
  staff() {
    if (this._staff) return this._staff;
    const g = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: 0xb01a14, roughness: .35, metalness: .3, emissive: 0x500a06 }), gold = new THREE.MeshStandardMaterial({ color: 0xffc040, roughness: .25, metalness: .7, emissive: 0xc07010, emissiveIntensity: 1.1 });
    const add = (r, h, y, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), m); c.position.y = y; c.castShadow = true; g.add(c); };
    add(.5, 7, 0, red); for (const s of [-1, 1]) { add(.58, 1.5, s * 4.2, gold); add(.66, .2, s * 3.5, gold); add(.66, .2, s * 4.9, gold); add(.54, .1, s * 3.1, gold); } add(.53, .12, 0, gold);
    g.visible = false; this.e.scene.add(g); return this._staff = g;
  }
  /** 定海神针自天而降 */
  async pillarStrike(p, k = 1, onHit) {
    const s = this.staff(); s.visible = true; s.scale.setScalar(.34 * k); s.rotation.set(0, 0, 0);
    await tween(.3, t => { s.position.set(p.x, lerp(17, 1.55 * k, t), p.z); s.rotation.z = (1 - t) * .12; }, Ease.in);
    this.e.kick(1.5); this.flashLight(p, 0xffd080, 160, .7); this.ring(p, 0xffc060, 11, .8); this.ring(p, 0xffffff, 6, .5); this.e.shockAt(new V3(p.x, .4, p.z), 1.4, .8); this.sparks(new V3(p.x, .1, p.z), 0xffb050, 160, { speed: 9, up: 5, life: 1, size: .08 });
    onHit?.();
    await wait(.55);
    await tween(.4, t => { s.scale.set(.34 * k * (1 - t), .34 * k * (1 + t), .34 * k * (1 - t)); s.position.y = 1.55 * k + t * 4; }, Ease.in); s.visible = false;
  }
  async palmStrike(p, onHit) {
    if (!this._palm) { this._palm = new THREE.Mesh(palm(), new THREE.ShaderMaterial({ uniforms: { a: { value: 1 } }, vertexShader: 'attribute vec4 tint; varying vec4 c; varying float s; void main(){ c=tint; vec3 n=normalize(mat3(modelMatrix)*normal); s=.55+.6*max(0.,dot(n,normalize(vec3(-.3,.8,.5)))); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec4 c; varying float s; uniform float a; void main(){ gl_FragColor=vec4(c.rgb*(s*1.5+c.a*2.), 1.); }' })); this.e.scene.add(this._palm); }
    const m = this._palm; m.visible = true; m.rotation.set(0, 0, 0);
    const shadow = this.quad(6, 7, 'void main(){ float r=length(u*2.-1.); gl_FragColor=vec4(0.,0.,0.,smoothstep(1.,.2,r)*t*.75); }', {}); shadow.material.blending = THREE.NormalBlending; shadow.rotation.x = -Math.PI / 2; shadow.position.set(p.x, .04, p.z);
    await tween(.95, k => { shadow.material.uniforms.t.value = k; m.position.set(p.x, lerp(16, 5.2, Ease.out(k)), p.z - .5); m.rotation.x = -.25 * (1 - k); m.scale.setScalar(.85); }, Ease.lin);
    await tween(.16, k => { m.position.y = lerp(5.2, .25, k); }, Ease.in);
    this.e.kick(1.6); this.e.shockAt(new V3(p.x, .2, p.z), 1.5, .9); this.flashLight(p, 0xffd060, 180, .8); this.ring(p, 0xffd060, 12, .9); this.sparks(new V3(p.x, .1, p.z), 0xffc050, 200, { speed: 10, up: 4, life: 1.1, size: .08 }); onHit?.();
    await wait(.5); shadow.removeFromParent();
    await tween(.6, k => { m.position.y = lerp(.25, 14, k); }, Ease.in); m.visible = false;
  }
  motes(from, to, hex, n = 14, life = .75, size = .06) { const c = new THREE.Color(hex), l = []; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; l.push([from.x, from.y + .3, from.z, c.r, c.g, c.b, Math.cos(a) * 2.2, 2 + Math.random() * 2, Math.sin(a) * 2.2, size * (.6 + Math.random() * .7), Math.random() * .12]); } return this.burst(l, { life, g: 5, to, glow: 5 }); }
}
