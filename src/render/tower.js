// 倒悬塔全景：81 层，塔尖朝下。用于标题、筋斗云选层与结局翻塔。
import * as THREE from 'three';
import { THEMES, PROPS } from './themes.js';
import { terrMat } from './stage.js';
import { heightfield, voxels, col, mix, hash, noise } from './voxel.js';
import { regionOf } from '../data/world.js';
import { clock, tween, Ease } from './engine.js';

const N = 81, HY = 1.02, w = i => 1.7 + i * .135 + Math.pow(i / 81, 3) * 3 + (i % 9 === 0 ? .7 : 0);
export const floorY = f => (f - 1) * HY - 6;

function eave() { // 四坡翘檐（倒置：檐口翻向下）
  const p = [], ix = [], S = 4, prof = [[.6, -.04], [.76, .16], [.9, .28], [1.02, .32], [1.1, .24]]; // r, y
  const pt = (r, y, a) => { const s = a % 4, t = s % 1, k = Math.floor(s), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]], A = c[k], B = c[(k + 1) % 4], x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t, cr = Math.pow(Math.abs(t * 2 - 1), 4); return [x * r * (1 + cr * .06), y - cr * .9 * Math.max(0, r - .75), z * r * (1 + cr * .06)]; };
  const seg = 8 * S; for (let j = 0; j < prof.length; j++) for (let i = 0; i <= seg; i++) p.push(...pt(prof[j][0], prof[j][1], (i / 8) % 4));
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export class Tower {
  constructor(eng) {
    this.e = eng; this.g = new THREE.Group(); this.g.visible = false; eng.scene.add(this.g); this.pivot = new THREE.Group(); this.g.add(this.pivot);
    const body = new THREE.BoxGeometry(2, .74, 2), lit = this.lit = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), hot = this.hot = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); body.setAttribute('lit', lit); body.setAttribute('hot', hot);
    const bm = new THREE.MeshStandardMaterial({ roughness: .85 }); this.t = { value: 0 };
    bm.onBeforeCompile = s => { s.uniforms.t = this.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit, hot; varying float vL, vH; varying vec3 vP, vN2; varying float vW, vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=lit; vH=hot; vP=position; vN2=normal; vW=length(instanceMatrix[0].xyz); vI=float(gl_InstanceID);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL, vH, vW, vI; varying vec3 vP, vN2; uniform float t; float hh(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }').replace('#include <emissivemap_fragment>', `
        float side = step(abs(vN2.y), .5); float a = (abs(vN2.x)>.5 ? vP.z : vP.x)*vW; float u = a/.42; float c = floor(u); float fx = abs(fract(u)-.5); float y = vP.y/.74+.5;
        float win = side*step(fx,.32)*step(.24,y)*step(y,.78); float bar = step(.04, abs(fx-.0))*step(.05,abs(y-.52)); float on = step(.62-.5*step(.5,vL), hh(vec2(c, vI+floor(abs(vN2.x)*7.)*3.)));
        float fl = .82+.18*sin(t*2.2+c*3.+vI*1.7);
        vec3 warm = mix(vec3(1.15,.5,.2), vec3(4.4,2.1,.7)*fl, vL);
        totalEmissiveRadiance += warm*win*bar*on + vec3(1.5,1.,.35)*vH*(side*.5+win*2.);
        diffuseColor.rgb *= mix(1., .35, win) * (side>.5 && (y<.1||y>.9) ? 1.5 : 1.);`); };
    this.body = new THREE.InstancedMesh(body, bm, N); this.roof = new THREE.InstancedMesh(eave(), new THREE.MeshStandardMaterial({ roughness: .7, side: THREE.DoubleSide }), N);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); 
    for (let i = 0; i < N; i++) { const f = i + 1, T = THEMES[regionOf(f)], k = w(f); m.compose(new THREE.Vector3(0, floorY(f), 0), q, new THREE.Vector3(k * .8, 1, k * .8)); this.body.setMatrixAt(i, m); this.body.setColorAt(i, c.set(T.rail).lerp(new THREE.Color(0x5a4238), .4).multiplyScalar(1.25)); m.compose(new THREE.Vector3(0, floorY(f) - .42, 0), q, new THREE.Vector3(k, 1.15, k)); this.roof.setMatrixAt(i, m); this.roof.setColorAt(i, c.set(f % 9 === 0 ? T.trim : T.roof).multiplyScalar(f % 9 === 0 ? .95 : 1.15)); }
    this.pivot.add(this.body, this.roof);
    // 塔尖与塔基（倒悬的灵山）
    const tip = new THREE.Mesh(new THREE.ConeGeometry(.3, 3.4, 8).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: 0xe0b050, metalness: .6, roughness: .3, emissive: 0x805010 })); tip.position.y = floorY(1) - 2.2; this.pivot.add(tip);
    const W = 84, S = .62, top = floorY(81) + .6;
    const isle = heightfield(W, W, (x, z) => { const r = Math.hypot(x - W / 2, z - W / 2) / (W / 2), n = noise(x * .13, z * .13, 5); if (r > .74 + n * .26) return null; return Math.round((1 - r) ** 1.25 * 46 * (.45 + n * .8) + 2); }, (x, y, z) => { const n = hash(x, y, z), k = .75 + n * .35, c0 = y < 3 ? mix(col(0x5c7a4c), col(0xb09a5a), n) : mix(col(0x4c4550), col(0x8a7464), noise(x * .2 + z * .2, y * .25, 3)); return [c0[0] * k, c0[1] * k, c0[2] * k]; }, { ox: -W / 2 * S, oz: -W / 2 * S, s: S, floor: 0 });
    const im = new THREE.Mesh(isle, terrMat); im.position.y = top; this.pivot.add(im);
    // 倒挂的地面：草木屋舍都朝下长，等塔翻正时才站起来
    const turf = heightfield(W, W, (x, z) => { const r = Math.hypot(x - W / 2, W / 2 - 1 - z - .5 + .5) / (W / 2), n = noise(x * .13, (W - 1 - z) * .13, 5); return r > .74 + n * .26 ? null : 1 + (hash(x, z) > .9 ? 1 : 0); }, (x, y, z) => { const n = hash(x, y, z), g = mix(mix(col(0x6d8a4c), col(0xc8a850), noise(x * .1, z * .1, 8)), col(0xe8dcc0), Math.hypot(x - W / 2, z - W / 2) < 26 ? .7 : 0); const k = .7 + n * .4; return [g[0] * k, g[1] * k, g[2] * k]; }, { ox: -W / 2 * S, oz: -W / 2 * S, s: S, floor: 0 });
    const under = new THREE.Group(); under.rotation.x = Math.PI; under.position.y = top + .02; under.add(new THREE.Mesh(turf, terrMat)); this.pivot.add(under);
    const pine = PROPS.pine(), gold = PROPS.goldtree();
    for (let i = 0; i < 70; i++) { const a = hash(i, 11) * 6.28, d = 15.5 + hash(i, 12) * 5, t = new THREE.Mesh(hash(i, 13) > .5 ? pine : gold, terrMat); t.position.set(Math.cos(a) * d, .6, Math.sin(a) * d); t.scale.setScalar(1.3 + hash(i, 14) * 1.5); t.rotation.y = a * 5; under.add(t); }
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.62, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, .9), transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); this.pivot.add(this.ring);
    this.ray = new THREE.Raycaster(); this.sel = 0;
    // 碎石环
    const rg = voxels(6, 5, 6, (x, y, z) => Math.hypot(x - 2.5, y - 2, z - 2.5) < 2.6 + hash(x, y, z) ? mix(col(0x5a4e48), col(0x8a7a68), hash(x, y, z)) : null, .22); this.rocks = [];
    for (let i = 0; i < 46; i++) { const r = new THREE.Mesh(rg, terrMat), a = hash(i, 1) * 6.28, y = hash(i, 2) * 84 - 6, d = w((y + 6) / HY) * 1.5 + 2 + hash(i, 3) * 9; r.scale.setScalar(.4 + hash(i, 4) * 1.7); this.rocks.push({ r, a, y, d, v: .02 + hash(i, 5) * .05 }); this.pivot.add(r); }
    eng.updates.add(() => { if (!this.g.visible) return; this.t.value = clock.t; for (const o of this.rocks) { const a = o.a + clock.t * o.v; o.r.position.set(Math.cos(a) * o.d, o.y + Math.sin(clock.t * .4 + o.a * 5) * .5, Math.sin(a) * o.d); o.r.rotation.set(a * 2, a * 3, 0); } this.ring.material.opacity = .6 + .4 * Math.sin(clock.t * 4); });
  }
  paint(seen, cur) { for (let i = 0; i < N; i++) { this.lit.array[i] = seen === 'all' || seen.includes(i + 1) ? 1 : 0; } this.lit.needsUpdate = true; this.cur = cur; this.mark(cur); }
  mark(f) { this.sel = f; for (let i = 0; i < N; i++) this.hot.array[i] = i + 1 === f ? 1 : 0; this.hot.needsUpdate = true; this.ring.visible = !!f; if (f) { this.ring.position.y = floorY(f) - .3; const k = w(f) * 1.18; this.ring.scale.set(k, 1, k); } }
  pick(nx, ny) { this.ray.setFromCamera(new THREE.Vector2(nx, ny), this.e.cam); const h = this.ray.intersectObjects([this.body, this.roof], false)[0]; return h ? h.instanceId + 1 : 0; }
  show(v) { this.g.visible = v; }
  /** 灵山归位：整座塔翻正 */
  async flip(dur = 7) { const mid = (floorY(1) + floorY(81)) / 2; this.pivot.position.y = mid; for (const c of this.pivot.children) c.position.y -= mid; for (const o of this.rocks) o.y -= mid; await tween(dur, k => { this.pivot.rotation.z = Math.PI * k; }, Ease.io); }
}
