// 天穹、云海、群峰与天候
import * as THREE from 'three';
import { clock } from './engine.js';
import { heightfield, fbm, noise, hash, col, mix } from './voxel.js';

const N = `float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n2(p); p=p*2.03+17.; a*=.5; } return s; }`;
const C = h => new THREE.Color(h);

export class Sky {
  constructor(eng) {
    this.e = eng; this.g = new THREE.Group(); eng.scene.add(this.g);
    this.u = { top: { value: C(0) }, mid: { value: C(0) }, low: { value: C(0) }, disc: { value: new THREE.Vector3(0, .3, -1) }, discCol: { value: C(0xffffff) }, disk: { value: 1 }, t: { value: 0 }, cl: { value: C(0) }, cd: { value: C(0) }, flash: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; uniform vec3 top,mid,low,disc,discCol,cl; uniform float disk,t,flash; ${N}
      void main(){ vec3 v=normalize(d); float y=v.y; vec3 c=mix(low,mid,smoothstep(-.05,.28,y)); c=mix(c,top,smoothstep(.2,.75,y)); c=mix(c,low*.7,smoothstep(0.,-.4,y));
        float star=step(.9972,h2(floor(v.xy/max(.2,abs(v.z))*140.)))*smoothstep(.15,.5,y); c+=star*(.4+.6*sin(t*2.+v.x*90.))*(1.-smoothstep(.05,.3,dot(top,vec3(.33))))*1.4;
        float a=dot(v,normalize(disc)); float r=disk*.0011; c+=discCol*(smoothstep(1.-r*1.25,1.-r,a)*step(.01,disk)*2.6 + pow(max(a,0.),48.)*.55*min(1.,disk) + pow(max(a,0.),8.)*.18);
        float k=fb(vec2(atan(v.x,-v.z)*2.6+t*.006, y*7.)); c=mix(c, cl*(.55+.6*k), smoothstep(.48,.78,k)*smoothstep(.55,.02,y)*smoothstep(-.1,.08,y)*.75);
        gl_FragColor=vec4(c+flash,1.); }` })); this.dome.renderOrder = -10; this.g.add(this.dome);
    this.sea = new THREE.Mesh(new THREE.CircleGeometry(290, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: `varying vec3 w; uniform vec3 cl,cd,low,discCol,disc; uniform float t; ${N}
      void main(){ vec2 p=w.xz*.045; vec2 q=vec2(fb(p+t*.01),fb(p+vec2(5.2,1.3)-t*.008)); float f=fb(p*1.2+q*1.7+vec2(t*.016,0.)); float f2=fb(p*1.2+q*1.7+vec2(t*.016,0.)+normalize(disc.xz+.001)*.07);
        float lit=clamp(.5+(f-f2)*5.,0.,1.); vec3 c=mix(cd,cl,smoothstep(.25,.75,f)*.8+.1); c+=discCol*pow(lit,3.)*.22*smoothstep(.4,.7,f); float far=smoothstep(30.,200.,length(w.xz)); c=mix(c,low,far*.85); gl_FragColor=vec4(c,1.); }` })); this.sea.position.y = -11; this.sea.renderOrder = -9; this.g.add(this.sea);
    this.mist = new THREE.Mesh(new THREE.CircleGeometry(90, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: `varying vec3 w; uniform vec3 cl; uniform float t; ${N} void main(){ float f=fb(w.xz*.09+vec2(t*.03,t*.012)); float r=length(w.xz); gl_FragColor=vec4(cl, smoothstep(.5,.85,f)*.6*smoothstep(8.,16.,r)*smoothstep(90.,40.,r)); }` })); this.mist.position.y = -6.5; this.mist.renderOrder = -7; this.g.add(this.mist);
    this.sys = []; this.farCache = new Map(); this.mat = null;
  }
  set(T, i, mat) {
    const s = T.sky, u = this.u; u.top.value.set(s.top); u.mid.value.set(s.mid); u.low.value.set(s.low); u.cl.value.set(s.cloud); u.cd.value.set(s.cloudLo); u.disc.value.set(...s.disc); u.discCol.value.set(s.discCol); u.disk.value = s.disk;
    if (this.far) this.far.visible = false;
    if (!this.farCache.has(i)) this.farCache.set(i, this.peaks(T, i, mat));
    this.far = this.farCache.get(i); this.far.visible = true;
    for (const w of this.sys) { w.removeFromParent(); w.geometry.dispose(); w.material.dispose(); } this.sys = [];
    this.weather(...T.weather); if (T.extra) this.weather(...T.extra);
  }
  /** 云海中的石峰 */
  peaks(T, i, mat) {
    const S = .74, W = 230, H = (x, z) => {
      const dx = x - W / 2, dz = z - W / 2, r = Math.hypot(dx, dz) * S; if (r < 15 || r > 85) return null;
      const n = noise(x * .115, z * .115, 200 + i) * .8 + noise(x * .3, z * .3, 210 + i) * .2, k = Math.max(0, n - .6) / .4; if (k <= 0) return null;
      const front = dz > 0 && Math.abs(dx) < dz * 1.2 ? .4 : 1, big = .45 + .75 * noise(x * .03, z * .03, 220 + i); return Math.round((Math.pow(k, .38) * (20 + r * .42) * big + noise(x * .5, z * .5, i) * 3) * front) - 17;
    };
    const [a, b, c] = T.far.map(h => col(h));
    const g = heightfield(W, W, H, (x, y, z, top) => { const n = hash(x, y, z), k = top ? 1.05 : .75 + (noise(x * .4 + z * .4, y * .5, 3) - .5) * .4; const m = top ? mix(b, c, n) : mix(a, b, Math.min(1, Math.max(0, (y + 14) / 44)) * .7 + n * .2); return [m[0] * k, m[1] * k, m[2] * k]; }, { ox: -W / 2 * S, oz: -W / 2 * S, s: S, floor: -18 });
    const m = new THREE.Mesh(g, mat); m.renderOrder = -8; this.g.add(m); return m;
  }
  weather(kind, n, cols) {
    const K = { leaf: [1, .11, [16, 9, 16], [.5, -.7, .25], 1], petal: [1, .1, [17, 9, 17], [.8, -.6, .3], 1], fly: [0, .07, [15, 4, 15], [.05, .06, .05], 3.4], streak: [2, .5, [22, 7, 18], [9, -.3, 1.6], .9], rain: [3, .34, [18, 12, 18], [.8, -11, .3], .55], ember: [0, .065, [16, 9, 16], [.35, 1.1, .1], 5], ash: [1, .08, [17, 9, 17], [.35, -.45, .2], .55], mote: [0, .06, [16, 8, 16], [.06, .22, .05], 3] }[kind];
    const [shape, size, box, vel, glow] = K, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n;
    const S = new Float32Array(n * 4), CC = new Float32Array(n * 3); for (let i = 0; i < n; i++) { S.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); const c = C(cols[i % cols.length]); CC.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('s', new THREE.InstancedBufferAttribute(S, 4)); g.setAttribute('c', new THREE.InstancedBufferAttribute(CC, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: shape === 1 ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { t: { value: 0 }, box: { value: new THREE.Vector3(...box) }, vel: { value: new THREE.Vector3(...vel) }, size: { value: size }, glow: { value: glow } },
      vertexShader: `attribute vec4 s; attribute vec3 c; uniform float t,size,glow; uniform vec3 box,vel; varying vec2 u; varying vec3 k; varying float a;
      void main(){ u=uv; vec3 p=fract(s.xyz+vel*t*(.6+.8*s.w)/box); float e=smoothstep(0.,.12,p.y)*smoothstep(1.,.85,p.y); p=(p-.5)*box; p.y+=box.y*.5-.6; float w=s.w*6.28; p.x+=sin(t*(.6+s.w)+w)*.5*float(${shape < 2}); p.z+=cos(t*(.5+s.x)+w)*.4*float(${shape < 2});
      vec2 q=position.xy; ${shape === 1 ? 'float r=t*(1.+s.w*2.)+w; q=mat2(cos(r),-sin(r),sin(r),cos(r))*q; q.x*=.35+.65*abs(sin(t*2.3+w)); q.y*=.62;' : shape === 2 ? 'q*=vec2(1.8,.035);' : shape === 3 ? 'q*=vec2(.03,1.3);' : ''}
      k=c*glow*${shape === 0 ? '(.35+.65*pow(.5+.5*sin(t*1.7+w*3.),2.))' : '1.'}; a=e*${shape === 2 ? '.42' : shape === 3 ? '.4' : '1.'};
      vec4 mv=viewMatrix*vec4(p,1.); a*=smoothstep(3.,8.,-mv.z); mv.xy+=q*size*(.6+s.w*.8); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 u; varying vec3 k; varying float a; void main(){ vec2 p=u*2.-1.; float d=length(p); float m=${shape === 0 ? 'pow(max(0.,1.-d),2.)' : shape === 1 ? 'step(d,.95)' : 'smoothstep(1.,.2,abs(p.x))*smoothstep(1.,.2,abs(p.y))'}; if(m*a<.01) discard; gl_FragColor=vec4(k,m*a); }` });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; this.g.add(mesh); this.sys.push(mesh);
  }
  update() { this.dome.position.copy(this.e.cam.position); this.u.t.value = clock.t; for (const w of this.sys) w.material.uniforms.t.value = clock.t + 40; }
}
