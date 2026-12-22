// 体素网格：带顶点环境光遮蔽的高度场（整层地形）与小模型。
import * as THREE from 'three';

export const VX = 12, VS = 1 / VX; // 每格 12 体素
export function hash(x, y = 0, z = 0) { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise(x, y, s = 0) { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, f = t => t * t * (3 - 2 * t), L = (p, q, t) => p + (q - p) * t; return L(L(hash(a, b, s), hash(a + 1, b, s), f(u)), L(hash(a, b + 1, s), hash(a + 1, b + 1, s), f(u)), f(v)); }
export const fbm = (x, y, s = 0) => noise(x, y, s) * .55 + noise(x * 2.1, y * 2.1, s + 7) * .3 + noise(x * 4.3, y * 4.3, s + 13) * .15;

const cache = new Map();
/** 0xRRGGBB → 线性 rgb，按亮度系数缩放 */
export function col(hex, k = 1) { let c = cache.get(hex); if (!c) { const t = new THREE.Color(hex); c = [t.r, t.g, t.b]; cache.set(hex, c); } return [c[0] * k, c[1] * k, c[2] * k]; }
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

class Builder {
  constructor(cap = 4096) { this.q = 0; this.cap = cap; this.p = new Float32Array(cap * 12); this.n = new Int8Array(cap * 16); this.c = new Float32Array(cap * 16); this.i = new Uint32Array(cap * 6); }
  grow() { this.cap *= 2; for (const k of ['p', 'n', 'c', 'i']) { const a = new this[k].constructor(this[k].length * 2); a.set(this[k]); this[k] = a; } }
  quad(a, b, c, d, n, col, ao, glow) {
    if (this.q >= this.cap) this.grow();
    const q = this.q++, k = q * 4, P = this.p, N = this.n, C = this.c, I = this.i, V = [a, b, c, d];
    for (let j = 0; j < 4; j++) {
      const v = V[j], o = glow > 0 ? 1 : .4 + .2 * ao[j], pi = (k + j) * 3, ci = (k + j) * 4;
      P[pi] = v[0]; P[pi + 1] = v[1]; P[pi + 2] = v[2];
      N[ci] = n[0] * 127; N[ci + 1] = n[1] * 127; N[ci + 2] = n[2] * 127;
      C[ci] = col[0] * o; C[ci + 1] = col[1] * o; C[ci + 2] = col[2] * o; C[ci + 3] = glow;
    }
    const f = ao[0] + ao[2] < ao[1] + ao[3], ii = q * 6;
    I[ii] = k + (f ? 1 : 0); I[ii + 1] = k + (f ? 2 : 1); I[ii + 2] = k + (f ? 3 : 2); I[ii + 3] = k + (f ? 1 : 0); I[ii + 4] = k + (f ? 3 : 2); I[ii + 5] = k + (f ? 0 : 3);
  }
  done() {
    const g = new THREE.BufferGeometry(), q = this.q;
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, q * 12), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.n.slice(0, q * 16), 4, true));
    g.setAttribute('tint', new THREE.BufferAttribute(this.c.slice(0, q * 16), 4));
    g.setIndex(new THREE.BufferAttribute(this.i.slice(0, q * 6), 1)); g.computeBoundingSphere(); return g;
  }
}
const aoV = (s1, s2, c) => s1 && s2 ? 0 : 3 - (s1 + s2 + c);

/** 高度场地形。h(x,z) 返回整数高度（null = 空洞），c(x,y,z,top) 返回 [r,g,b,glow?] */
export function heightfield(W, D, h, c, { ox = 0, oz = 0, s = VS, floor = -14 } = {}) {
  const H = new Int16Array((W + 2) * (D + 2)).fill(-999), at = (x, z) => H[(z + 1) * (W + 2) + x + 1], B = new Builder();
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const v = h(x, z); H[(z + 1) * (W + 2) + x + 1] = v == null ? -999 : v; }
  const S = (x, y, z) => (at(x, z) > y ? 1 : 0);
  const P = (x, y, z) => [ox + x * s, y * s, oz + z * s];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const y = at(x, z); if (y === -999) continue;
    const k = c(x, y - 1, z, true), ao = (dx, dz) => aoV(S(x + dx, y, z), S(x, y, z + dz), S(x + dx, y, z + dz));
    B.quad(P(x, y, z), P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y, z), [0, 1, 0], k, [ao(-1, -1), ao(-1, 1), ao(1, 1), ao(1, -1)], k[3] || 0);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const lo = Math.max(floor, at(x + dx, z + dz));
      for (let v = lo; v < y; v++) {
        const q = c(x, v, z, false), nx = x + dx, nz = z + dz;
        // 侧面遮蔽：底边贴地更暗，左右看相邻柱
        const L = dx ? S(nx, v, nz - 1) : S(nx - 1, v, nz), R = dx ? S(nx, v, nz + 1) : S(nx + 1, v, nz), bt = v === lo && lo > floor ? 1 : 0;
        const a0 = aoV(L, bt, bt && L), a1 = aoV(R, bt, bt && R), a2 = 3 - R, a3 = 3 - L;
        const fx = x + (dx > 0 ? 1 : 0), fz = z + (dz > 0 ? 1 : 0);
        let A, Bq, C, Dq;
        if (dx) { A = P(fx, v, z); Bq = P(fx, v, z + 1); C = P(fx, v + 1, z + 1); Dq = P(fx, v + 1, z); if (dx > 0) B.quad(Bq, A, Dq, C, [1, 0, 0], q, [a1, a0, a3, a2], q[3] || 0); else B.quad(A, Bq, C, Dq, [-1, 0, 0], q, [a0, a1, a2, a3], q[3] || 0); }
        else { A = P(x, v, fz); Bq = P(x + 1, v, fz); C = P(x + 1, v + 1, fz); Dq = P(x, v + 1, fz); if (dz > 0) B.quad(A, Bq, C, Dq, [0, 0, 1], q, [a0, a1, a2, a3], q[3] || 0); else B.quad(Bq, A, Dq, C, [0, 0, -1], q, [a1, a0, a3, a2], q[3] || 0); }
      }
    }
  }
  return B.done();
}

/** 任意体素小模型。fn(x,y,z) 返回 [r,g,b,glow?] 或 null。原点在底面中心 */
export function voxels(W, H, D, fn, s = VS) {
  const G = new Array(W * H * D), at = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D ? null : G[(y * D + z) * W + x], B = new Builder();
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) G[(y * D + z) * W + x] = fn(x, y, z) || null;
  const S = (x, y, z) => (at(x, y, z) ? 1 : 0), ax = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const k = at(x, y, z); if (!k) continue;
    for (const n of ax) {
      if (S(x + n[0], y + n[1], z + n[2]) || (y === 0 && n[1] < 0)) continue;
      const u = n[0] ? [0, 1, 0] : [1, 0, 0], v = n[2] ? [0, 1, 0] : [0, 0, 1], o = [x + n[0], y + n[1], z + n[2]];
      const f = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
        const s1 = S(o[0] + u[0] * a, o[1] + u[1] * a, o[2] + u[2] * a), s2 = S(o[0] + v[0] * b, o[1] + v[1] * b, o[2] + v[2] * b), c = S(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b);
        const p = [x + Math.max(0, n[0]), y + Math.max(0, n[1]), z + Math.max(0, n[2])];
        if (a > 0) { p[0] += u[0]; p[1] += u[1]; p[2] += u[2]; } if (b > 0) { p[0] += v[0]; p[1] += v[1]; p[2] += v[2]; }
        return { p: [(p[0] - W / 2) * s, p[1] * s, (p[2] - D / 2) * s], ao: aoV(s1, s2, c) };
      });
      const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], flip = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0;
      const q = flip ? [f[0], f[3], f[2], f[1]] : f;
      B.quad(q[0].p, q[1].p, q[2].p, q[3].p, n, k, q.map(e => e.ao), k[3] || 0);
    }
  }
  return B.done();
}
