// 九域的地貌、配色、天光与装饰
import { col, mix, hash, noise, fbm, voxels, VX } from './voxel.js';

const C = col, R = Math.round, fl = Math.floor;
const dith = (x, y, z = 0) => hash(x * 3 + 11, y * 5 + 7, z * 7 + 3);
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const brick = (a, y, w, h) => { const row = fl(y / h), o = row % 2 ? w / 2 : 0, u = ((a + o) % w + w) % w, v = y % h; return { gap: u === 0 || v === 0, id: hash(fl((a + o) / w), row, 5) }; };

// 每域：floor(x,z,u,v) → [高, 色]；wall(x,z,e) → {h, top(y), side(a,y)}；e 为距墙边体素数
export const THEMES = [
  { // 双叉岭：秋夜山林
    floor(x, z) {
      const n = fbm(x * .06, z * .06, 1), cx = fl((x + noise(z * .15, 3, 2) * 4) / 7), cz = fl((z + (cx % 2) * 3) / 6), id = hash(cx, cz, 9), gap = (x + fl(noise(z * .15, 3, 2) * 4)) % 7 === 0 || (z + (cx % 2) * 3) % 6 === 0;
      if (n > .53 || id > .82) { const g = mix(C(0x4d6b2c), C(0x8a7a30), noise(x * .1, z * .1, 4)); return [dith(x, z) > .93 ? 1 : 0, shade(g, .75 + dith(x, z) * .5)]; }
      return [gap ? -1 : 0, gap ? C(0x2f3320) : shade(mix(C(0x85806c), C(0x9c8f70), id), .82 + dith(x, z) * .26)];
    },
    wall(x, z, e) {
      const n = fbm(x * .1, z * .1, 21), h = 8 + R(n * 6) - (e < 1 ? 2 : e < 2 ? 1 : 0), aut = noise(x * .07, z * .07, 30);
      const g = mix(mix(C(0x3f6b34), C(0x7f8a34), n), C(0xb06a28), Math.max(0, aut * 2 - 1.1));
      return { h, top: () => shade(g, .7 + dith(x, z) * .55), side: (a, y) => y > h - 3 - dith(a, 1) * 2 ? shade(g, .62) : shade(mix(C(0x6e675a), C(0x4c4a48), noise(a * .2, y * .5, 3)), .7 + dith(a, y) * .4) };
    },
    roof: 0x4a6a58, trim: 0xb08d4a, rail: 0x7d3a2a, props: ['pine', 'maple', 'pine', 'rock'], lamp: 'stone', far: [0x4d6a58, 0x7e8c60, 0x93a070],
    sky: { top: 0x0a1230, mid: 0x2a4a78, low: 0xd98f62, cloud: 0x8fa3c4, cloudLo: 0x24365c, disc: [-.55, .3, -.75], discCol: 0xffe6b8, disk: 1 },
    key: [0xffd2a0, 2.6, [-6, 10, 5]], hemi: [0x86a8e0, 0x4a4032, 1.15], hero: [0xffc080, 9], weather: ['leaf', 90, [0xe08a35, 0xd8b84a, 0xb5482a]], extra: ['fly', 46, [0xd6ff70]], fog: [0x3a5074, .011], grade: { lift: [.0, .004, .012], gain: [1.02, 1, .98], expo: 1.08, sat: 1.12, bloom: .75 }, accent: '#e2b566',
  },
  { // 黑风山：月夜禅院
    floor(x, z) { const b = brick(x, z, 12, 6); const m = noise(x * .08, z * .08, 12) > .68; return [b.gap ? -1 : 0, b.gap ? C(0x20262e) : m ? shade(C(0x4b6148), .7 + dith(x, z) * .4) : shade(mix(C(0x67717c), C(0x7f8488), b.id), .8 + dith(x, z) * .22)]; },
    wall(x, z, e) {
      const h = 8 + Math.min(e, 4), ridge = e >= 4;
      return { h, top: () => ridge ? shade(C(0x3b4c4e), 1.2) : e === 0 ? C(0x9a7a3c) : shade(C((x + z) % 3 ? 0x2d4a52 : 0x1c3238), .8 + dith(x, z) * .3), side: (a, y) => y >= 7 ? shade(C(0x24404a), .9) : a % 12 < 2 ? shade(C(0x7c2f22), .9 + dith(a, y) * .2) : y === 6 ? C(0xa07b36) : y === 0 ? C(0x4d5258) : shade(C(0x5b3a2a), .75 + dith(a, y) * .22) };
    },
    roof: 0x27434c, trim: 0xc09a4a, rail: 0x6d2f24, props: ['bamboo', 'bamboo', 'censer', 'bush'], lamp: 'stone', far: [0x2c3f52, 0x3d5a58, 0x52725a],
    sky: { top: 0x050a1c, mid: 0x14264a, low: 0x3a5a86, cloud: 0x6f8cc0, cloudLo: 0x101c38, disc: [.45, .42, -.8], discCol: 0xe6f0ff, disk: 1.6 },
    key: [0xa4c4ff, 1.9, [6, 10, 3]], hemi: [0x6f92d8, 0x2a2a36, .85], hero: [0xffb870, 13], weather: ['fly', 70, [0xffd890, 0x9fe0ff]], fog: [0x182a4a, .014], grade: { lift: [.0, .004, .016], gain: [.98, 1, 1.05], expo: 1.12, sat: 1.05, bloom: 1 }, accent: '#8fc4e8',
  },
  { // 黄风岭：大漠残阳
    floor(x, z) { const w = Math.sin(x * .34 + noise(x * .05, z * .07, 5) * 14 + z * .12), s = hash(fl(x / 5), fl(z / 5), 3) > .95; return s ? [1, shade(C(0xa77c50), .8 + dith(x, z) * .3)] : [w > .72 ? 1 : 0, shade(mix(C(0xc4a274), C(0xdcc49a), w * .5 + .5), .84 + dith(x, z) * .16)]; },
    wall(x, z, e) {
      const n = fbm(x * .08, z * .08, 41), h = 7 + R(n * 7) - (e < 1 ? 1 : 0), bands = [0x9a5638, 0xb87a4c, 0x84442e, 0xc89060, 0xa06240];
      const b = (a, y) => shade(C(bands[(y + fl(noise(a * .1, 7, 3) * 3)) % 5]), .8 + dith(a, y) * .25);
      return { h, top: () => shade(mix(C(0xb8744a), C(0xcf9460), n), .85 + dith(x, z) * .25), side: b };
    },
    roof: 0x9a5a30, trim: 0xe0b45c, rail: 0x7a3e22, props: ['deadtree', 'stele', 'rib', 'rock'], lamp: 'brazier', far: [0xb9824c, 0xd9a766, 0xeac78a],
    sky: { top: 0x4a3a5c, mid: 0xc8743c, low: 0xffcf86, cloud: 0xf0b878, cloudLo: 0x8a5030, disc: [-.4, .16, -.9], discCol: 0xfff0c0, disk: 2.2 },
    key: [0xffd6a0, 2.7, [-8, 7, 3]], hemi: [0x9aa4d8, 0x6a5040, 1.15], hero: [0xffc080, 5], weather: ['streak', 170, [0xffe0a8, 0xe8b878]], fog: [0xd09458, .017], grade: { lift: [.006, .004, .008], gain: [1.02, 1, .97], expo: .95, sat: 1.02, bloom: .55 }, accent: '#f0bf62',
  },
  { // 流沙河：寒雨弱水
    floor(x, z) { const b = brick(z, x, 14, 5), wet = noise(x * .07, z * .07, 14); return [b.gap ? -1 : 0, b.gap ? C(0x142a34) : shade(mix(C(0x587f86), C(0x7e9a92), b.id), .72 + wet * .25 + dith(x, z) * .16)]; },
    wall(x, z, e) {
      const n = fbm(x * .11, z * .11, 61), h = 6 + R(n * 7) - (e < 1 ? 2 : e < 2 ? 1 : 0), t = mix(C(0x3f6f72), C(0x7ab0a2), n);
      return { h, top: () => dith(x, z, 4) > .94 ? [.35, .95, .85, .5] : shade(t, .7 + dith(x, z) * .4), side: (a, y) => y < 2 ? shade(C(0x1c4a50), .8) : shade(mix(C(0x35505c), C(0x52737a), noise(a * .2, y * .4, 9)), .75 + dith(a, y) * .35) };
    },
    roof: 0x2c5a68, trim: 0x9fc2b0, rail: 0x3c5a62, props: ['reed', 'coral', 'reed', 'skullpost'], lamp: 'lotus', far: [0x2a4d5e, 0x477a80, 0x6fa29a],
    sky: { top: 0x0b1a2c, mid: 0x285068, low: 0x86b4bc, cloud: 0x8fb8c4, cloudLo: 0x173446, disc: [.2, .5, -.8], discCol: 0xd8f0f0, disk: 1 },
    key: [0xb8e0ea, 1.9, [4, 11, 4]], hemi: [0x86bccc, 0x283c40, 1.15], hero: [0xffcf90, 9], weather: ['rain', 220, [0xbfe6f0]], fog: [0x2f5a6c, .014], grade: { lift: [0, .008, .014], gain: [.96, 1.01, 1.04], expo: 1.06, sat: 1.05, bloom: .85 }, water: [0x123c48, 0x2e8088, 0xbff4ea], accent: '#7fd4cf',
  },
  { // 火云洞：熔岩炼狱
    floor(x, z) { const b = brick(x, z, 10, 10), cr = Math.abs(fbm(x * .07, z * .07, 15) - .5); if (cr < .006) return [-1, [.9, .2, .03, .9]]; return [b.gap ? -1 : 0, b.gap ? C(0x120b0d) : shade(mix(C(0x3a2e33), C(0x4c3a3c), b.id), .8 + dith(x, z) * .3)]; },
    wall(x, z, e) {
      const cx = fl(x / 4), cz = fl((z + (cx & 1) * 2) / 4), id = hash(cx, cz, 71), edge = x % 4 === 0 || (z + (cx & 1) * 2) % 4 === 0, h = 7 + R(id * 6) - (edge ? 1 : 0) - (e < 1 ? 1 : 0), hot = hash(cx, cz, 72) > .86;
      return { h, top: () => shade(mix(C(0x8a5a48), C(0xa87458), id), edge ? .62 : .85 + dith(x, z) * .25), side: (a, y) => (hot && a % 4 === 0 && y < h - 2 && dith(a, y) > .25) ? [1, .3 + .15 * dith(a, y), .06, .9] : shade(C(0x553a36), .7 + dith(a, y) * .4 - (a % 4 === 0 ? .25 : 0)) };
    },
    roof: 0x5a2a22, trim: 0xe0803a, rail: 0x3c2424, props: ['crystal', 'brazier', 'rock', 'crystal'], lamp: 'brazier', far: [0x3a2226, 0x5c2f2a, 0x8a3c28],
    sky: { top: 0x12060c, mid: 0x5a1a16, low: 0xff7a30, cloud: 0x9a3a22, cloudLo: 0x260c0c, disc: [0, .1, -1], discCol: 0xff9050, disk: 0 },
    key: [0xffc49a, 2.7, [-6, 10, 3]], hemi: [0xb07a80, 0x6a2414, 1.1], hero: [0xffa860, 8], weather: ['ember', 150, [0xffa040, 0xff5a20]], fog: [0x5a1c14, .016], grade: { lift: [.012, .0, .002], gain: [1.03, .99, .96], expo: 1.02, sat: 1.05, bloom: .7 }, lava: 1, accent: '#ff9a4a',
  },
  { // 女儿国：暮春宫墙
    floor(x, z) { const u = x % 12, v = z % 12, d = Math.abs(u - 5.5) + Math.abs(v - 5.5), gap = u === 0 || v === 0; if (dith(x, z, 8) > .965) return [1, shade(C(0xf39ab4), 1)]; return [gap ? -1 : 0, gap ? C(0xa88a86) : d < 3 ? C(0xcf7f8c) : d > 4 && d < 5.2 ? C(0xd8b27a) : shade(C(0xe8dace), .88 + dith(x, z) * .12)]; },
    wall(x, z, e) {
      const h = e < 2 ? 9 : 10;
      return { h: h + (e === 3 ? 1 : 0), top: () => e < 1 ? C(0xe0b25c) : shade(C((x + z) % 3 ? 0xb4475c : 0x8c3048), .85 + dith(x, z) * .25), side: (a, y) => y >= 8 ? shade(C(0xc05468), .9) : y === 7 ? C(0xe0b25c) : y < 1 ? C(0x8d7672) : a % 12 === 6 && y === 4 ? [1, .8, .45, .5] : shade(C(0xf0d8d0), .84 + dith(a, y) * .12) };
    },
    roof: 0xa84458, trim: 0xf0c878, rail: 0xc85a68, props: ['peach', 'peach', 'bush', 'vase'], lamp: 'palace', far: [0x9a7a96, 0xd09aa8, 0xf0bcc4],
    sky: { top: 0x5a6ab0, mid: 0xe0a0b8, low: 0xffe2c8, cloud: 0xffe0e4, cloudLo: 0xb07aa0, disc: [.5, .3, -.7], discCol: 0xfff4d8, disk: 1.6 },
    key: [0xffe4c4, 2.7, [5, 10, 5]], hemi: [0xe8c4e0, 0x9a6a6a, 1.05], hero: [0xffd0a0, 4], weather: ['petal', 190, [0xffb0c8, 0xffd4e0, 0xf27fa2]], fog: [0xd8a0b4, .012], grade: { lift: [.012, .004, .012], gain: [1.02, .99, 1], expo: .86, sat: 1.05, bloom: .5 }, accent: '#ffb3c4',
  },
  { // 狮驼岭：白骨尸山
    floor(x, z) { const n = fbm(x * .08, z * .08, 17), chip = hash(fl(x / 3), fl(z / 2), 6) > .94; return chip ? [1, shade(C(0xb8a888), .6 + dith(x, z) * .3)] : [n > .62 ? -1 : 0, shade(mix(C(0x57403c), C(0x74584c), n), .74 + dith(x, z) * .24)]; },
    wall(x, z, e) {
      const n = fbm(x * .12, z * .12, 81), h = 6 + R(n * 8) - (e < 1 ? 2 : e < 2 ? 1 : 0), bone = noise(x * .2, z * .2, 82) > .4;
      const sk = (a, y) => { const u = a % 6, v = y % 5, id = hash(fl(a / 6), fl(y / 5), 9); if (id > .45) return (v === 2 && (u === 1 || u === 4)) || (v === 0 && u % 2) ? C(0x1e1210) : u === 0 || v === 4 ? C(0x6e5a48) : shade(C(0xd6caaa), .8 + dith(a, y) * .25); return shade(C(0x8a745e), .7 + dith(a, y) * .3); };
      return { h, top: () => bone ? shade(C(0xd2c4a2), .8 + dith(x, z) * .22) : shade(C(0xa08a70), .78 + dith(x, z) * .25), side: sk };
    },
    roof: 0x4a2a2a, trim: 0xb39a70, rail: 0x5a4438, props: ['spike', 'rib', 'banner', 'skullpost'], lamp: 'brazier', far: [0x4a2a2c, 0x6e4038, 0x9a6a50],
    sky: { top: 0x14080c, mid: 0x5c1c1e, low: 0xc84a30, cloud: 0x9a4038, cloudLo: 0x240c10, disc: [-.3, .22, -.9], discCol: 0xff5a3a, disk: 2 },
    key: [0xffb49a, 2.5, [-7, 9, 3]], hemi: [0x9a86a0, 0x4a2420, 1.1], hero: [0xffb880, 9], weather: ['ash', 120, [0xd0b8a8, 0x9a8078]], fog: [0x4c1c1c, .016], grade: { lift: [.01, .0, .002], gain: [1.02, .97, .95], expo: 1.1, sat: .92, bloom: .8 }, accent: '#e07a5e',
  },
  { // 盘丝洞：幽紫蛛窟
    floor(x, z) { const n = fbm(x * .07, z * .07, 19), g = noise(x * .22, z * .22, 20) > .8 && dith(x, z) > .5; return g ? [0, [.16, .6, .42, .35]] : [dith(x, z, 2) > .95 ? 1 : 0, shade(mix(C(0x4c3a60), C(0x6c5480), n), .72 + dith(x, z) * .34)]; },
    wall(x, z, e) {
      const n = fbm(x * .1, z * .1, 91), h = 7 + R(n * 7) - (e < 1 ? 2 : e < 2 ? 1 : 0), silk = noise(x * .16, z * .16, 92) > .56;
      return { h, top: () => silk ? shade(C(0xd8d0ea), .8 + dith(x, z) * .3) : shade(mix(C(0x5a4478), C(0x7d5f9c), n), .72 + dith(x, z) * .4), side: (a, y) => silk && dith(a, 3) > .55 && y > h - 5 ? shade(C(0xc4bada), .75) : shade(mix(C(0x3c2c54), C(0x5c4678), noise(a * .2, y * .4, 9)), .75 + dith(a, y) * .35) };
    },
    roof: 0x3c2a58, trim: 0xa88ad0, rail: 0x4a3666, props: ['web', 'mushroom', 'egg', 'mushroom'], lamp: 'mushroom', far: [0x2e2248, 0x4c3670, 0x6e4e92],
    sky: { top: 0x080614, mid: 0x2c1a50, low: 0x8a4aa0, cloud: 0x7a5ab0, cloudLo: 0x160e2c, disc: [.3, .4, -.8], discCol: 0xc8ffb0, disk: 1.2 },
    key: [0xc8b0ff, 2, [5, 10, 4]], hemi: [0x9a7ae0, 0x2c4038, .95], hero: [0xffc890, 10], weather: ['fly', 110, [0x9affc0, 0xd0a0ff]], fog: [0x2c1c4c, .016], grade: { lift: [.006, .0, .014], gain: [1, .99, 1.05], expo: 1.14, sat: 1.1, bloom: 1.05 }, accent: '#c7a2ff',
  },
  { // 灵山：金顶佛光
    floor(x, z) { const u = x % 12 - 5.5, v = z % 12 - 5.5, r = Math.hypot(u, v), a = Math.atan2(v, u), pet = 3.6 + 1.1 * Math.cos(a * 8), gap = x % 12 === 0 || z % 12 === 0, on = hash(fl(x / 12), fl(z / 12), 7) > .72; return [gap ? -1 : 0, gap ? C(0x9a7438) : on && Math.abs(r - pet) < .55 ? C(0xd8a850) : on && r < 1.6 ? C(0xe8bc60) : shade(C(0xc9bda4), .9 + dith(x, z) * .1)]; },
    wall(x, z, e) {
      const h = e < 1 ? 9 : e < 2 ? 10 : 9;
      return { h, top: () => e < 1 ? C(0xe0b050) : e < 2 ? C(0xf0e8d6) : shade(C(0xf4eee2), .92 + dith(x, z) * .08), side: (a, y) => y === 8 || y === 1 ? C(0xe0ac48) : y === 0 ? C(0xb8a88c) : (Math.abs((a % 12) - 5.5) + Math.abs(y - 4.5) < 2.2) ? [.9, .62, .24, .1] : shade(C(0xe8e0d0), .9 + dith(a, y) * .08) };
    },
    roof: 0xd0973c, trim: 0xffe09a, rail: 0xe6d8bc, props: ['goldtree', 'lotus', 'goldtree', 'cloudrock'], lamp: 'lotus', far: [0xb8926a, 0xe0b884, 0xf8dcae],
    sky: { top: 0x2c52a8, mid: 0x7f9ad8, low: 0xffcf90, cloud: 0xffe2b8, cloudLo: 0xa86a5c, disc: [-.5, .24, -.8], discCol: 0xfff0c0, disk: 2.6 },
    key: [0xffe2b0, 2.4, [-6, 9, 4]], hemi: [0xb8c0e8, 0x9a7a5a, .95], hero: [0xffdca0, 3], weather: ['mote', 130, [0xffe9a8, 0xfff6dc]], fog: [0xe0a878, .01], grade: { lift: [.012, .008, .0], gain: [1.02, 1, .97], expo: .82, sat: 1.08, bloom: .45 }, accent: '#ffd98a',
  },
];

// ---------- 装饰模型 ----------
const ball = (x, y, z, cx, cy, cz, r) => (x - cx) ** 2 + (y - cy) ** 2 * 1.3 + (z - cz) ** 2 < r * r + (dith(x * 7 + y, z + y * 3) - .5) * r * 2;
const tree = (trunk, leaves, H = 22, r = 5.5) => () => voxels(14, H, 14, (x, y, z) => {
  const d = Math.hypot(x - 6.5 - Math.sin(y * .3) * .8, z - 6.5); if (y < H - 7 && d < 1.3 - y * .02) return shade(C(trunk), .7 + dith(x, y, z) * .5);
  if (ball(x, y, z, 6.5, H - 6, 6.5, r) || ball(x, y, z, 3.5, H - 9, 7.5, r * .6) || ball(x, y, z, 9.5, H - 10, 5, r * .62)) return shade(C(leaves[fl(dith(x, y, z) * leaves.length)]), .7 + (y / H) * .5); return null;
});
export const PROPS = {
  pine: () => voxels(13, 24, 13, (x, y, z) => { const d = Math.hypot(x - 6, z - 6); if (y < 6 && d < 1.2) return shade(C(0x5a4030), .8 + dith(x, y, z) * .3); if (y < 4) return null; const k = (y - 4) % 6, r = (24 - y) * .27 + 1.4 - k * .42; return d < r ? shade(mix(C(0x24503a), C(0x4a7a44), k / 6), .7 + dith(x, y, z) * .5) : null; }),
  maple: tree(0x4c3528, [0xd8642a, 0xe8963a, 0xb8401f]), peach: tree(0x5c3a34, [0xffb4c8, 0xff94b4, 0xffd8e2], 22, 6), goldtree: tree(0xb89868, [0xffd870, 0xf0b840, 0xfff0b0], 22, 5.5),
  rock: () => voxels(10, 7, 10, (x, y, z) => ball(x, y, z, 4.5, 1, 4.5, 4.6) ? shade(C(0x7a746a), .6 + dith(x, y, z) * .4 + y * .04) : null),
  bush: () => voxels(10, 6, 10, (x, y, z) => ball(x, y, z, 4.5, 1, 4.5, 4.4) ? shade(C(0x4c7440), .6 + dith(x, y, z) * .5) : null),
  bamboo: () => voxels(12, 24, 12, (x, y, z) => { for (const [a, b, h] of [[3, 3, 22], [7, 5, 24], [4, 8, 19], [9, 9, 21]]) { if (x === a && z === b && y < h) return y % 5 === 4 ? C(0x9ab860) : shade(C(0x5a8a48), .8 + dith(x, y, z) * .3); if (y > 8 && y < h && Math.abs(x - a) + Math.abs(z - b) < 3 && dith(x, y, z) > .8) return C(0x4f8a4a); } return null; }),
  censer: () => voxels(9, 10, 9, (x, y, z) => { const d = Math.hypot(x - 4, z - 4); if (y < 3) return (Math.abs(x - 4) === 3 && Math.abs(z - 4) === 3) ? C(0x7a5c34) : null; if (y < 7) return d < 4 && d > 2.2 || y === 3 && d < 4 ? shade(C(0xa07c40), .8 + dith(x, y, z) * .3) : null; if (y === 6 || (x === 4 && z === 4)) return y > 8 ? [1, .4, .1, 3] : C(0x8a6a50); return null; }),
  deadtree: () => voxels(16, 20, 10, (x, y, z) => { const tr = Math.hypot(x - 7 - Math.sin(y * .4) * 1.2, z - 5) < 1.5 - y * .05, b1 = y > 8 && Math.abs(x - 7 - (y - 8) * .8) < 1 && Math.abs(z - 5) < 1, b2 = y > 11 && Math.abs(x - 7 + (y - 11) * .7) < 1 && Math.abs(z - 4) < 1; return tr && y < 15 || b1 && y < 16 || b2 && y < 19 ? shade(C(0x7a5a3c), .7 + dith(x, y, z) * .4) : null; }),
  stele: () => voxels(8, 14, 4, (x, y, z) => y < 2 ? C(0x8a6844) : x > 0 && x < 7 && z > 0 && z < 3 && !(y === 13 && (x < 2 || x > 5)) ? (z === 2 && x > 2 && x < 5 && y % 2 && y < 12 && y > 2 ? C(0x5a3c28) : shade(C(0xb08a5c), .8 + dith(x, y, z) * .3)) : null),
  rib: () => voxels(18, 14, 12, (x, y, z) => { if (z % 4 !== 1) return y < 2 && Math.abs(x - 8.5) < 1.2 ? C(0xcfc0a0) : null; const r = Math.hypot((x - 8.5) * 1, (y - 2) * .9); return r < 8.4 - z * .2 && r > 6.8 - z * .2 ? shade(C(0xdccfae), .75 + dith(x, y, z) * .3) : null; }),
  reed: () => voxels(10, 14, 10, (x, y, z) => { const h = hash(x, z, 3); if (h < .82) return null; const H = 6 + h * 9; return y < H ? y > H - 4 && h > .9 ? C(0x9a6a3a) : shade(C(0x5a9078), .8 + dith(x, y, z) * .4) : null; }),
  coral: () => voxels(12, 12, 8, (x, y, z) => { const a = Math.abs(x - 6 - Math.sin(y * .7) * (y * .25)) < 1.1 && Math.abs(z - 4) < 1.1, b = y > 3 && Math.abs(x - 6 - (y - 3) * .7) < 1 && Math.abs(z - 4) < 1, c = y > 2 && Math.abs(x - 6 + (y - 2) * .6) < 1 && Math.abs(z - 3) < 1; return a || b || c ? shade(mix(C(0xc05a6a), C(0xffa8a0), y / 12), .8 + dith(x, y, z) * .3) : null; }),
  skullpost: () => voxels(7, 15, 7, (x, y, z) => { if (y < 9) return x === 3 && z === 3 ? C(0x5a4030) : null; const d = ball(x, y, z, 3, 12, 3, 3.1); if (!d) return null; return z > 4 && y === 12 && (x === 2 || x === 4) ? [.4, 1, .9, 2] : shade(C(0xded2b4), .8 + dith(x, y, z) * .2); }),
  crystal: () => voxels(12, 16, 10, (x, y, z) => { for (const [a, b, h, t] of [[5, 5, 15, .06], [8, 4, 10, .22], [3, 6, 8, -.22]]) { const r = 1.7 * Math.min(1, (h - y) / 3); if (y < h && Math.abs(x - a - y * t) + Math.abs(z - b) < r + .5) return [.62, .13 + y * .012, .04, .3]; } return y < 2 && dith(x, 1, z) > .4 ? C(0x3a2a2c) : null; }),
  brazier: () => voxels(9, 14, 9, (x, y, z) => { const d = Math.hypot(x - 4, z - 4); if (y < 7) return d < 1.2 ? C(0x4a3830) : y < 1 && d < 3 ? C(0x4a3830) : null; if (y < 10) return d < 2 + (y - 7) * .8 ? (y === 9 && d < 2.6 ? [1, .45, .1, 3] : C(0x6a4a34)) : null; return d < 2.4 - (y - 10) * .6 + (dith(x, y, z) - .5) ? [1, .55 - (y - 10) * .08, .12, 3.4] : null; }),
  vase: () => voxels(7, 12, 7, (x, y, z) => { const r = [2, 3, 3.3, 3.3, 3, 2.4, 1.6, 1.4, 1.8][y]; if (r == null) return dith(x, y, z) > .5 && Math.hypot(x - 3, z - 3) < 3 ? C(0xff9ab8) : null; return Math.hypot(x - 3, z - 3) < r ? (y === 3 ? C(0x4a78c0) : C(0xf0f0f4)) : null; }),
  spike: () => voxels(10, 18, 8, (x, y, z) => { for (const [a, b, h, t] of [[4, 4, 17, .1], [7, 3, 11, .2], [2, 5, 9, -.15]]) if (y < h && Math.abs(x - a - y * t) < 1.6 * (1 - y / h) + .3 && Math.abs(z - b) < 1.4 * (1 - y / h) + .3) return shade(C(0xd8ccae), .6 + y * .025 + dith(x, y, z) * .15); return null; }),
  banner: () => voxels(12, 22, 3, (x, y, z) => { if (x === 1 && z === 1) return C(0x3c2a24); if (z === 1 && x > 1 && y > 9 && y < 21 && x < 10 - (y < 12 && x % 3 === 0 ? 2 : 0) && dith(x, y) > .08) return Math.hypot(x - 5.5, y - 15.5) < 2.4 ? C(0xd8c49a) : shade(C(0x8a2420), .8 + dith(x, y, z) * .3); return null; }),
  web: () => voxels(14, 16, 3, (x, y, z) => { if ((x === 0 || x === 13) && z === 1) return C(0x4a3a5c); if (z !== 1) return null; const dx = x - 6.5, dy = y - 9, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx); const sp = Math.abs(((a / (Math.PI / 4)) % 1 + 1) % 1 - .5) > .5 - .5 / Math.max(1, r), ring = Math.abs(r % 2.6 - 1.3) < .42; return r < 7 && (sp || ring) ? [.7, .66, .85, .12] : null; }),
  mushroom: () => voxels(11, 11, 11, (x, y, z) => { for (const [a, b, h, r] of [[4, 5, 8, 3.6], [8, 8, 5, 2.4], [8, 2, 4, 2]]) { const d = Math.hypot(x - a, z - b); if (y < h - 1 && d < 1) return C(0xd8ccc0); if (y >= h - 2 && y <= h && d < r - (y - h + 2) * .9) return dith(x, y, z) > .75 ? [.6, .95, .8, .5] : [.14, .62, .48, .4]; } return null; }),
  egg: () => voxels(12, 8, 10, (x, y, z) => { for (const [a, b, r] of [[4, 4, 3.4], [8, 6, 2.6], [8, 2, 2.2]]) if (ball(x, y, z, a, r * .8, b, r)) return shade(C(0xd8d0e6), .75 + dith(x, y, z) * .3); return null; }),
  lotus: () => voxels(13, 9, 13, (x, y, z) => { const u = x - 6, v = z - 6, r = Math.hypot(u, v), a = Math.atan2(v, u); if (y < 2) return r < 1 ? C(0x7aa870) : null; const p = 2 + (y - 2) * 1 + Math.cos(a * 6 + (y > 4 ? .5 : 0)) * .9; if (r < 1.6 && y < 6) return [1, .72, .3, .9]; return Math.abs(r - p) < .9 ? shade(mix(C(0xd87a90), C(0xf0c8c8), y / 9), .8) : null; }),
  cloudrock: () => voxels(14, 9, 10, (x, y, z) => ball(x, y, z, 5, 2, 5, 4) || ball(x, y, z, 9, 1.5, 5, 3.4) || ball(x, y, z, 6, 5, 5, 2.6) ? shade(C(0xe0d6c2), .85 + dith(x, y, z) * .12) : null),
  stone: () => voxels(8, 14, 8, (x, y, z) => { const d = Math.max(Math.abs(x - 3.5), Math.abs(z - 3.5)); if (y < 2) return d < 3 ? C(0x7c7a74) : null; if (y < 6) return d < 1 ? C(0x8a8780) : null; if (y === 6) return d < 3 ? C(0x7c7a74) : null; if (y < 10) return d < 2 ? [1, .66, .28, 2.6] : d < 3 && Math.abs(x - 3.5) === Math.abs(z - 3.5) ? C(0x6c6a64) : null; if (y < 12) return d < 4 - (y - 10) ? C(0x6e6c68) : null; return d < 1 ? C(0x8a8780) : null; }),
  palace: () => voxels(8, 16, 8, (x, y, z) => { const d = Math.hypot(x - 3.5, z - 3.5); if (y < 7) return d < 1 ? C(0x8a3a44) : y < 1 && d < 3 ? C(0xc09050) : null; if (y < 13) return d < [2, 3, 3.4, 3.4, 3, 2][y - 7] ? [1, .36, .22, 1.6] : null; return d < 1.2 ? C(0xe8bc60) : null; }),
};

// ---------- 功能物件 ----------
const metal = k => ({ y: [C(0xe0a830), C(0x8a5a18)], b: [C(0x4a8ee0), C(0x1e3e78)], r: [C(0xe0483a), C(0x7a1c1c)], G: [C(0xb8a888), C(0x4a4038)] })[k];
export const door = k => voxels(12, 14, 4, (x, y, z) => {
  const [hi, lo] = metal(k), fr = x < 1 || x > 10 || y > 12;
  if (fr) return shade(hi, .8 + dith(x, y, z) * .15);
  if (z === 0 || z === 3) return (x === 5 || x === 6) ? shade(lo, .35) : (y % 4 === 2 && (x === 2 || x === 9 || x === 4 || x === 7)) ? shade(hi, 1.3) : null;
  const ring = Math.hypot(x - 5.5, y - 6.5); return ring < 1.2 ? [hi[0], hi[1], hi[2], 2.4] : shade(lo, .85 + dith(x, y, z) * .3);
});
export const stairs = up => voxels(12, up ? 15 : 3, 12, (x, y, z) => {
  const r = Math.hypot(x - 5.5, up ? y - 7 : z - 5.5);
  if (!up) return r < 5.6 && y < 1 ? (r > 4.5 ? C(0xa89a80) : shade(C(0x6a7488), .7)) : null;
  if (z > 2 && x > 0 && x < 11) { const st = Math.floor((11 - z) / 3); if (y <= st) return y === st ? shade(C(0xb89c6c), .9 + dith(x, y, z) * .15) : shade(C(0x8a7452), .85); }
  if (z > 0 && z < 3 && r < 7 && r > 5.2) return (x + y) % 5 === 0 ? [1, .7, .25, .5] : shade(C(0xd8a040), .85 + dith(x, y, z) * .2);
  return null;
});
export const altarV = () => voxels(12, 9, 12, (x, y, z) => { const d = Math.max(Math.abs(x - 5.5), Math.abs(z - 5.5)); if (y < 2) return d < 6 ? shade(C(0x5a3a34), .8 + dith(x, y, z) * .3) : null; if (y < 5) return d < 4 ? shade(C(0x6e463c), .8 + dith(x, y, z) * .3) : null; if (y === 5) return d < 5 ? (d < 3.6 ? [.9, .06, .05, 1.2] : C(0x8a5a48)) : null; return d > 4 && Math.abs(x - 5.5) === Math.abs(z - 5.5) ? C(0xd8caa8) : null; });
export const well = tint => voxels(12, 5, 12, (x, y, z) => { const r = Math.hypot(x - 5.5, z - 5.5); return r < 5.8 && r > 4 ? shade(C(tint), .8 + dith(x, y, z) * .25) : null; });
export const raft = () => voxels(12, 7, 12, (x, y, z) => { if (y < 4) return null; const u = Math.hypot(x - 5.5, z - 5.5); if (u > 5.7) return null; return (z % 3 === 0) ? (y < 6 ? C(0x8a7a5c) : null) : y < 6 + (x % 5 === 2 ? 1 : 0) ? shade(C(0xd6caa6), .78 + dith(x, y, z) * .3) : null; });
export const lampOff = () => voxels(9, 13, 9, (x, y, z) => { const d = Math.hypot(x - 4, z - 4); if (y < 2) return d < 4 ? C(0x6a5a44) : null; if (y < 8) return d < 1.2 ? C(0x8a7040) : null; if (y < 11) return d < 2 + (y - 8) ? shade(C(0xa88848), .9) : null; return d < 1.2 ? C(0xe8e0d0) : null; });
/** 五指山 */
export const palm = () => voxels(44, 13, 62, (x, y, z) => {
  const gold = k => shade(mix(C(0xc8862a), C(0xffd070), k), .85 + dith(x, y, z) * .2), W = (x - 21.5), cy = 6;
  const inE = (cx, cz, rx, rz, ry) => ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 + ((y - cy) / ry) ** 2 < 1;
  if (inE(21.5, 42, 17, 18, 6.4)) { const line = y < 2 && (Math.abs(z - 38 - Math.sin(x * .16) * 4) < 1 || Math.abs(z - 46 - Math.cos(x * .14) * 3) < 1); return line ? [1, .7, .2, 2.4] : gold(y / 12); }
  const F = [[9, 4, 3.8, 24], [17, 0, 4, 28], [25.5, 1, 4, 27], [33.5, 6, 3.7, 22]];
  for (const [cx, z0, r, len] of F) if (z > z0 && z < z0 + len + 6 && Math.hypot(x - cx, (y - cy) * 1.05) < r - (z < z0 + 4 ? (z0 + 4 - z) * .5 : 0) - ((z - z0) % 9 === 8 ? .6 : 0)) return gold(y / 12);
  if (Math.hypot((x - 4 - (z - 24) * .28), (y - cy) * 1.05) < 4 && z > 22 && z < 44) return gold(y / 12);
  return null;
}, .11);
