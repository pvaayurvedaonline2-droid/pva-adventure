// Outdoor world: sky, garden, fountain, pavilion, herb beds, palms, birds, butterflies.
import { THREE, World, U, M, Builder, blade, mat4, rnd, clamp, sign, particles, act, surf, patch } from './engine.js';
import { INFO } from './config.js';

// areas kept clear for the obstacle course and the plant challenge
const keep = (x, z, m) => (z < -15.5 + m) || (x > -42 - m && x < -19.5 + m && z > -7 - m && z < 11 + m);
export const SUN = new THREE.Vector3(.5, .78, .52).normalize();
export function skyDome(clouds) {
  return new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: U.uTime, S: { value: SUN } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float uTime;uniform vec3 S;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(vec3(.86,.93,.93),vec3(.33,.66,.95),pow(y,.55));c=mix(c,vec3(.09,.32,.66),smoothstep(.25,1.,y)*.7);float s=max(dot(v,S),0.);c+=vec3(1.,.85,.55)*(pow(s,900.)*4.+pow(s,24.)*.22);
    ${clouds ? 'if(v.y>.03){vec2 p=v.xz/(v.y+.22)*1.6+vec2(uTime*.006,uTime*.002);float k=fb(p*1.5);float a=smoothstep(.5,.78,k)*smoothstep(.03,.2,v.y);c=mix(c,mix(vec3(.80,.86,.92),vec3(1.),smoothstep(.5,.85,fb(p*1.5+vec2(.09,.05)))),a*.85);}' : ''}
    if(v.y<0.)c=mix(vec3(.80,.90,.90),vec3(.45,.55,.36),smoothstep(0.,-.12,v.y));gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` }));
}
const inB = (x, z, m) => Math.abs(x) < 18 + m && z > -12 - m && z < 16 + m;
const free = (x, z, m = 0) => !keep(x, z, m) && !inB(x, z, 2 + m) && !(Math.abs(x) < 3.6 + m && z > 14) && Math.hypot(x, z - 30) > 8 + m && !(x < -19 + m && x > -35 - m && z > 15 - m && z < 30 + m) && Math.hypot(x - 28, z - 21) > 5.4 + m && !(Math.abs(z - 21) < 2.2 + m && Math.abs(x) < 28);
const shot = (x, z) => { const a = Math.max(-.1, Math.min(.95, Math.atan2(x, z - 3))); return Math.hypot(x - Math.sin(a) * 40, z - Math.cos(a) * 40 - 3); }; // keep the opening camera's path clear
const scatter = (n, X0, X1, Z0, Z1, m, gap, f = free) => { const o = []; for (let i = 0; i < n * 30 && o.length < n; i++) { const x = rnd(X0, X1), z = rnd(Z0, Z1); if (f(x, z, m) && !o.some((q) => Math.hypot(q.x - x, q.z - z) < gap)) o.push({ x, z, ry: rnd(6.28), s: rnd(.82, 1.2) }); } return o; };

export function palmGeo(B, h, lean, n = 15, leafW = .085) {
  const p = []; for (let i = 0; i <= 9; i++) { const t = i / 9; p.push([lean * t * t, h * t, 0]); }
  for (let i = 0; i < 9; i++) { B.rod('bark', p[i], p[i + 1], .2 - i * .011, i % 2 ? 0x9a8468 : 0x8a755a, 8); B.cyl('bark', p[i + 1][0], p[i + 1][1] - .05, 0, .205 - i * .011, .215 - i * .011, .09, 0x6f5d47, 8); }
  B.cyl('bark', 0, 0, 0, .22, .38, .5, 0x7d684f, 9);
  const top = p[9];
  for (let i = 0; i < 6; i++) { const a = i * 1.05; B.ball('gloss', top[0] + Math.cos(a) * .27, h - .28 - (i % 2) * .15, Math.sin(a) * .27, .17, i % 3 ? 0x6d9a38 : 0xc98f35, 1, 1.15, 1, 9); }
  for (let f = 0; f < 17; f++) { const a = f * 2.4, up = f < 6 ? .35 : f < 12 ? .95 : 1.5, L = rnd(2.9, 3.5), m = mat4(top[0], h, 0, up, a, 0); let y = 0, z = 0; let py = 0, pz = 0;
    for (let i = 1; i <= n; i++) { const t = i / n, an = 1.25 * t; y += Math.cos(an) * L / n; z += Math.sin(an) * L / n; B.with(m, () => { if (i % 3 === 0 || i === n) { B.rod('leaf', [0, py, pz], [0, y, z], .028 * (1.2 - t), 0x9fae4f, 4); py = y; pz = z; }
      const l = .95 * Math.sin(Math.PI * (.14 + t * .8)) + .12; for (const s of [1, -1]) B.add('leaf', blade(l, leafW, .9, { seg: 1, tip: .25, flex: .25 + t, c0: f % 3 ? 0x3d7a2c : 0x55872f, c1: 0x86b548, fold: 0 }), 0xffffff, mat4(0, y, z, an * .9 + .1, 0, s * -1.12)); }); } }
}
export function bush(B, x, y, z, s, flower, n = 110) {
  B.ball('leaf', x, y + .36 * s, z, .42 * s, 0x2c5a26, 1.15, .9, 1.1, 9);
  for (let i = 0; i < n; i++) { const a = i * 2.399, u = 1 - i / n * 1.15, r = Math.sqrt(Math.max(0, 1 - u * u)), k = .44 * s; const p = [x + Math.cos(a) * r * k * 1.15, y + (.38 + u * .4) * s, z + Math.sin(a) * r * k * 1.1]; B.add('leaf', blade(.21 * s, .1 * s, .7, { seg: 2, flex: .5, c0: 0x356b2b, c1: i % 4 ? 0x67a544 : 0x8fc25a }), 0xffffff, mat4(...p, 1.35 - u * .8 + rnd(-.3, .3), Math.PI / 2 - a, rnd(-.4, .4)));
    if (flower && rnd() < .17) flowerHead(B, p[0] + Math.cos(a) * r * .1 * s, p[1] + .11 * s, p[2] + Math.sin(a) * r * .1 * s, .1 * s, flower); }
}
export function flowerHead(B, x, y, z, r, c) { for (let k = 0; k < 5; k++) B.add('leaf', blade(r * 1.5, r * 1.1, 1.1, { seg: 2, flex: .4, c0: c, c1: c, fold: 0 }), 0xffffff, mat4(x, y, z, .75, k * 1.257, 0)); B.ball('paint', x, y + r * .25, z, r * .32, 0xffd34d, 1, 1, 1, 6); }
export function bench(B, x, z, ry) { B.at(x, 0, z, ry, () => { for (const s of [-.45, .45]) { const p = B.pos(s, 0, 0), o = B.pos(s, 0, .75); World.seats.push({ x: p.x, y: 0, z: p.z, yaw: ry, ox: o.x, oz: o.z }); } for (const s of [-.75, .75]) { B.box('laterite', s, 0, 0, .16, .42, .5, 0xc97a55); B.rod('metal', [s, .4, -.2], [s, .95, -.32], .025, 0x8a6a30); } for (let i = 0; i < 4; i++) B.rbox('wood', 0, .42, -.18 + i * .13, 1.9, .05, .11, 0x9a6234, .015); for (let i = 0; i < 3; i++) B.rbox('wood', 0, .56 + i * .15, -.24 - i * .035, 1.9, .11, .04, 0x9a6234, .015); B.solid(0, 0, -.05, 1.9, .46, .55); }); }
export function lampPost(B, x, z) { B.at(x, 0, z, 0, () => { B.cyl('stone', 0, 0, 0, .16, .2, .25, 0xd8cdb8, 8); B.cyl('metal', 0, .2, 0, .04, .055, 2.4, 0x6b5426, 8); B.cyl('metal', 0, 2.95, 0, .02, .24, .16, 0x6b5426, 6); B.cyl('glow', 0, 2.62, 0, .15, .11, .33, 0xffe2a0, 6); B.cyl('metal', 0, 2.56, 0, .13, .09, .06, 0x6b5426, 6); B.solid(0, 0, 0, .3, 2.5, .3); }); }

export function buildGarden(scene) {
  const G = new THREE.Group(); scene.add(G); const B = new Builder(G);
  scene.add(skyDome(true));
  // ground
  const gg = new THREE.PlaneGeometry(420, 420, 70, 70); gg.rotateX(-Math.PI / 2); { const p = gg.attributes.position; for (let i = 0; i < p.count; i++) { const d = Math.max(Math.abs(p.getX(i)), Math.abs(p.getZ(i) - 10)); if (d > 82) p.setY(i, Math.min(30, (d - 82) * .2 * (1 + Math.sin(p.getX(i) * .045) * Math.cos(p.getZ(i) * .06)))); } gg.computeVertexNormals(); } B.add('grass', gg, 0xffffff);
  surf(-300, 300, -300, 300, 0);
  // paths
  const slab = (x, z, w, d, y = .02) => B.box('stone', x, y - .3, z, w, .3, d, 0xe9d3ae);
  slab(0, 43.5, 5, 13); slab(0, 20.4, 5, 7.2, .024); slab(0, 21, 56, 2.6, .016); slab(-21.4, 3, 2.4, 38, .012); slab(21.4, 3, 2.4, 38, .012); slab(0, -15.4, 45, 2.4, .02);
  B.add('stone', new THREE.CylinderGeometry(7.2, 7.2, .3, 48), 0xe9d3ae, mat4(0, -.12, 30));
  for (const s of [-1, 1]) B.box('laterite', s * 2.6, 0, 43.6, .2, .12, 12.6, 0xc4704c);
  // fountain
  B.at(0, 0, 30, 0, () => {
    B.lathe('stone', 0, 0, 0, [[2.9, 0], [2.9, .5], [3.1, .55], [3.1, .68], [2.6, .68], [2.6, .2], [0, .2]], 0xe8dcc6, 40); B.cyl('water', 0, .46, 0, 2.62, 2.62, .08, 0x4fb3b0, 36);
    B.lathe('stone', 0, 0, 0, [[.55, .2], [.38, .4], [.24, .8], [.28, 1.2], [.7, 1.38], [1.25, 1.62], [1.3, 1.72], [1.15, 1.72], [.3, 1.5], [0, 1.5]], 0xf0e4cd, 28); B.cyl('water', 0, 1.63, 0, 1.14, 1.14, .04, 0x6cc7c2, 24);
    B.lathe('stone', 0, 0, 0, [[.2, 1.5], [.12, 1.9], [.14, 2.1], [.48, 2.34], [.52, 2.42], [.1, 2.36], [0, 2.7]], 0xf0e4cd, 20);
    for (let i = 0; i < 8; i++) { const a = i * .785; for (let k = 0; k < 7; k++) B.add('leaf', blade(.2, .11, .5, { seg: 2, flex: 0, c0: 0xf49ac0, c1: 0xffe3ee }), 0xffffff, mat4(Math.cos(a) * 1.95, .53, Math.sin(a) * 1.95, .7 - (k % 2) * .35, k * .9, 0)); B.cyl('leaf', Math.cos(a + .3) * 2.1, .535, Math.sin(a + .3) * 2.1, .24, .24, .01, 0x4f9a48, 12); }
    for (const [x, w, d] of [[0, 4.4, 5.6], [0, 5.6, 4.4], [0, 6.1, 2.6], [0, 2.6, 6.1]]) B.solid(x, 0, 0, w, 1.7, d);
  });
  particles(G, 'fountain', 420, 0, 2.55, 30, { w: .95, h: 2.9, color: 0xe4fbff }); particles(G, 'fountain', 200, 0, 1.75, 30, { w: 1.5, h: 1.6, color: 0xe4fbff });
  for (const a of [.62, 2.52, 3.76, 5.66]) bench(B, Math.cos(a) * 6.2, 30 + Math.sin(a) * 6.2, -a - Math.PI / 2);
  for (const [x, z] of [[-3.4, 48], [3.4, 48], [-3.4, 39.500], [3.4, 39.5], [-3.6, 18.6], [3.6, 18.6], [-15, 23], [15, 23], [-23, 10], [23, 10], [-23, -8], [23, -8]]) lampPost(B, x, z);
  // pavilion
  B.at(28, 0, 21, 0, () => {
    B.cyl('laterite', 0, 0, 0, 3.7, 3.8, .3, 0xc97a55, 8); B.cyl('tile', 0, .3, 0, 3.5, 3.5, .02, 0xd98c5f, 8); surf(25.2, 30.8, 18.2, 23.8, .32);
    for (let i = 0; i < 8; i++) { const a = (i + .5) * .785, x = Math.cos(a) * 3.1, z = Math.sin(a) * 3.1; B.cyl('wood', x, .3, z, .11, .13, 2.6, 0x7a4523, 10); B.cyl('wood', x, .3, z, .2, .22, .3, 0x5c3218, 8); B.box('wood', x, 2.7, z, .34, .16, .34, 0x5c3218); B.solid(x, 0, z, .26, 3, .26); const a2 = a + .785; if (i !== 3 && i !== 4 && i !== 7 && i !== 0) { B.rod('wood', [x, .95, z], [Math.cos(a2) * 3.1, .95, Math.sin(a2) * 3.1], .05, 0x7a4523); } B.rod('wood', [x, 2.9, z], [Math.cos(a2) * 3.1, 2.9, Math.sin(a2) * 3.1], .1, 0x5c3218); }
    const c = new THREE.ConeGeometry(4.6, 2.1, 8, 1, true); { const u = c.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 29, u.getY(i) * 5); c.userData.keep = 1; } B.add('roof', c, 0xc9603b, mat4(0, 3.95, 0, 0, Math.PI / 8)); B.lathe('metal', 0, 4.9, 0, [[.16, 0], [.2, .1], [.05, .25], [.12, .38], [0, .75]], 0xe3ab33, 12);
    B.cyl('stone', 0, .32, 0, .5, .3, .5, 0xe8dcc6, 16); B.solid(0, .3, 0, .9, .55, .9); lampDeepa(B, 0, .82, 0, .7);
  });
  // herb garden
  const herbs = [['tulsi', -31.500, 24, 0x4d7a3a], ['aloe', -26, 24, 0x7fae8a], ['brahmi', -31.500, 18, 0x79b74d], ['ashwa', -26, 18, 0x6f9a4a]];
  slab(-28.7, 21, 13, 10.4, .03);
  for (const [k, x, z, c] of herbs) { B.at(x, 0, z, 0, () => { B.box('laterite', 0, 0, 0, 3.8, .42, 2.8, 0xc4704c); B.box('bark', 0, .36, 0, 3.5, .1, 2.5, 0x4d3524); B.solid(0, 0, 0, 3.8, .6, 2.8);
      for (let i = 0; i < 24; i++) { const px = -1.45 + (i % 6) * .58 + rnd(-.1, .1), pz = -.9 + (i / 6 | 0) * .6 + rnd(-.1, .1); const n = k === 'aloe' ? 9 : 14; for (let j = 0; j < n; j++) B.add('leaf', k === 'aloe' ? blade(.42, .075, .5, { seg: 2, flex: .1, c0: 0x4f8a66, c1: 0xa2cfa4, tip: 0 }) : blade(k === 'brahmi' ? .13 : .2, k === 'brahmi' ? .09 : .11, .8, { seg: 2, flex: .5, c0: c, c1: 0x9bcf6b }), 0xffffff, mat4(px, .44 + (k === 'aloe' ? 0 : k === 'brahmi' ? .04 : .06 + j * .028), pz, k === 'aloe' ? .15 + (j % 3) * .3 : 1, j * 2.4, 0)); if (k === 'tulsi' && i % 2) B.cyl('leaf', px, .8, pz, .01, .03, .2, 0x7b4a86, 5); if (k === 'ashwa' && i % 2) B.ball('gloss', px + .08, .62, pz + .08, .035, 0xe5622d, 1, 1, 1, 6); } });
    const ry = 0, sz = z + 1.62; B.rod('wood', [x, 0, sz], [x, .8, sz], .035, 0x7a4523); sign(G, INFO[k].title.split(' (')[0], x, .92, sz + .05, ry, 1.5, .4, { size: .5 }); act({ x, z: z + 2, y: 0, r: 1.8, label: `Read about ${INFO[k].title.split(' (')[0]}`, info: k }); }
  // compound wall and gate
  const wall = (x, z, w, d) => { B.box('laterite', x, 0, z, w, 1.7, d, 0xc4704c); B.box('stone', x, 1.7, z, w + .16, .14, d + .16, 0xf0e4cd); B.solid(x, 0, z, w, 6, d); World.occ.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: 0, y1: 1.95, slab: 1 }); };
  wall(-24.5, 50, 43, .5); wall(24.5, 50, 43, .5); wall(0, -34, 92, .5); wall(-46, 8, .5, 84.5); wall(46, 8, .5, 84.5);
  for (const s of [-1, 1]) { B.box('laterite', s * 3.1, 0, 50, 1, 3.3, 1, 0xb9623f); B.box('stone', s * 3.1, 3.3, 50, 1.3, .2, 1.3, 0xf0e4cd); B.solid(s * 3.1, 0, 50, 1, 6, 1); B.at(s * 2.55, 0, 51.25, Math.PI / 2, () => { for (let i = 0; i < 8; i++) B.rod('metal', [-1.2 + i * .34, .1, 0], [-1.2 + i * .34, 1.8 + Math.sin(i) * .1, 0], .022, 0x5b4a22); B.box('metal', 0, .3, 0, 2.6, .06, .05, 0x5b4a22); B.box('metal', 0, 1.5, 0, 2.6, .06, .05, 0x5b4a22); }); }
  for (const s of [-1, 1]) B.solid(s * 2.55, 0, 51.3, .2, 2, 2.4);
  { const r = roofPrism(8.4, 1.1, 2.6); B.add('roof', r, 0xc9603b, mat4(0, 3.9, 50)); B.box('wood', 0, 3.5, 50, 7.4, .36, .5, 0x6b3b1e); } sign(G, 'PVA Ayurvedic Hospital', 0, 3.02, 49.7, Math.PI, 4.6, .82, { sub: 'Panchakarma Institute, Kannur', logo: true, size: .4 }); sign(G, 'PVA Ayurvedic Hospital', 0, 3.02, 50.3, 0, 4.6, .82, { sub: 'Panchakarma Institute, Kannur', logo: true, size: .4 });
  // wayfinding posts
  for (const [x, z, a, b] of [[-4.2, 23, 'Herb garden', 1], [4.2, 23, 'Garden pavilion', -1]]) { B.rod('wood', [x, 0, z], [x, 1.7, z], .06, 0x7a4523); B.solid(x, 0, z, .2, 1.8, .2); sign(G, a, x, 1.45, z + .08, 0, 1.7, .42, { size: .5, bg: '#7a3b1f' }); }
  B.build();

  // ── instanced plants
  const P1 = new Builder(G); palmGeo(P1, 8.6, 1.5); const pa = scatter(17, -43, 43, -31, 47, 1.2, 6.5, (x, z, m) => free(x, z, m) && shot(x, z) > 8); P1.instanced(pa);
  const P2 = new Builder(G); palmGeo(P2, 6.6, .7); const pb = scatter(13, -43, 43, -31, 47, .6, 5.500, (x, z, m) => free(x, z, m) && shot(x, z) > 8 && !pa.some((q) => Math.hypot(q.x - x, q.z - z) < 5)); P2.instanced(pb);
  for (const p of [...pa, ...pb]) World.boxes.push({ x0: p.x - .3, x1: p.x + .3, z0: p.z - .3, z1: p.z + .3, y0: 0, y1: 6, on: true });
  const P3 = new Builder(G); palmGeo(P3, 9.5, 2, 7, .2); const ring = []; for (let i = 0; i < 64; i++) { const a = i / 64 * 6.283 + rnd(-.04, .04), r = rnd(104, 134); const x = Math.cos(a) * r, z = 10 + Math.sin(a) * r, d = Math.max(Math.abs(x), Math.abs(z - 10)); ring.push({ x, z, y: d > 82 ? Math.min(30, (d - 82) * .2 * .7) - .6 : -.2, ry: rnd(6), s: rnd(1, 1.6) }); } P3.instanced(ring, false);
  const T1 = new Builder(G); { T1.cyl('bark', 0, 0, 0, .22, .42, 2.6, 0x6e523a, 9); for (let i = 0; i < 5; i++) { const a = i * 1.257; T1.rod('bark', [0, 2.3, 0], [Math.cos(a) * 1.2, 3.8, Math.sin(a) * 1.2], .1, 0x6e523a); } for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? 1.35 : 0; bush(T1, Math.cos(a) * r, 3.1 + (i % 3) * .55, Math.sin(a) * r, 2.5, i % 3 === 1 ? 0xf5b02e : 0, 90); } } const tr = [[-37, 38], [41, 41], [-42, 14.5], [40, 2], [43, -10], [28, -6], [-14, 40]].map(([x, z]) => ({ x, z, ry: rnd(6), s: rnd(.95, 1.25) })); T1.instanced(tr); for (const p of tr) World.boxes.push({ x0: p.x - .4, x1: p.x + .4, z0: p.z - .4, z1: p.z + .4, y0: 0, y1: 5, on: true });
  const beds = (c, n, m, list) => { const b = new Builder(G); bush(b, 0, 0, 0, 1.1, c); b.instanced(list || scatter(n, -44, 44, -32, 48, m, 2.4)); };
  const hedge = []; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) hedge.push({ x: s * 3.55, z: 38.4 + i * 1.9 + .6, s: .85, ry: i }); const front = []; for (const s of [-1, 1]) for (let i = 0; i < 8; i++) front.push({ x: s * (9.3 + i * 1.12), z: 13.3, s: rnd(.8, 1), ry: i * 2 });
  beds(0xe8364f, 26, .5); beds(0xffa927, 0, 0, hedge); beds(0xff6f9f, 0, 0, front); beds(0xf7f0ff, 20, .5); beds(0, 26, .3);
  for (const p of hedge) World.boxes.push({ x0: p.x - .4, x1: p.x + .4, z0: p.z - .4, z1: p.z + .4, y0: 0, y1: .8, on: true });
  const Bn = new Builder(G); for (let i = 0; i < 9; i++) Bn.add('leaf', blade(2.1, .52, 1.25, { seg: 7, flex: .8, c0: 0x4f8f35, c1: 0x9fd05a, fold: .12 }), 0xffffff, mat4(0, .55 + i * .06, 0, .22 + (i % 3) * .22, i * 2.4, 0)); Bn.cyl('bark', 0, 0, 0, .12, .17, 1.1, 0x93a452, 9); Bn.instanced(scatter(18, -44, 44, -32, 48, .8, 4).concat([{ x: -19.6, z: 13, s: .9 }, { x: 19.6, z: 13, s: .9, ry: 2 }]));
  const Gr = new Builder(G); for (let i = 0; i < 5; i++) Gr.add('leaf', blade(.3, .045, .6, { seg: 1, tip: 0, flex: .55, c0: 0x4c7a2c, c1: 0xa5c95a, fold: 0 }), 0xffffff, mat4(rnd(-.08, .08), 0, rnd(-.08, .08), rnd(.1, .4), i * 1.3, 0)); Gr.instanced(scatter(2600, -45, 45, -33, 49, .1, 0), false);
  const Fl = new Builder(G); for (const [x, z, c] of [[0, 0, 0xffe26b], [.3, .15, 0xffffff], [-.2, .28, 0xff8a5c], [.1, -.3, 0xd99cff]]) { Fl.cyl('leaf', x, 0, z, .008, .01, .24, 0x4c7a2c, 4); flowerHead(Fl, x, .24, z, .055, c); } Fl.instanced(scatter(150, -45, 45, -33, 49, .2, 1), false);

  // ── sky life
  const cg = new Builder(G); for (let i = 0; i < 7; i++) cg.add('paint', new THREE.SphereGeometry(rnd(2.5, 4.6), 14, 10), 0xffffff, mat4(-9 + i * 3, rnd(-.6, .8), rnd(-2, 2)));
  const cm = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xe4edf2, emissiveIntensity: .78, fog: false, transparent: true, opacity: .94 }); const geo = cg.geometry('paint'); geo.deleteAttribute('color'); geo.scale(1, .55, 1); const clouds = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(geo, cm); m.position.set(rnd(-150, 150), rnd(46, 72), rnd(-150, 60)); m.scale.setScalar(rnd(.7, 1.7)); m.rotation.y = rnd(-.4, .4); G.add(m); clouds.push(m); }
  const wing = (w, h, c) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -h / 2, w * .6, 0, -h * .75, w, 0, -h * .1, w * .7, 0, h * .6, 0, 0, h / 2], 3)); q.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4]); q.computeVertexNormals(); return q; };
  const flock = (n, w, h, mat) => { const a = new THREE.InstancedMesh(wing(w, h), mat, n), b = new THREE.InstancedMesh(wing(w, h), mat, n); a.frustumCulled = b.frustumCulled = false; G.add(a, b); return [a, b]; };
  const birdM = new THREE.MeshBasicMaterial({ color: 0x33424a, side: THREE.DoubleSide }), butM = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8, emissive: 0x443018 }));
  const nb = 14, nf = 24, [bl, br] = flock(nb, .95, .42, birdM), [fl, fr] = flock(nf, .13, .15, butM), o = new THREE.Object3D(), C = new THREE.Color();
  const bf = Array.from({ length: nf }, (_, i) => { const c = [0xff8a1f, 0xffd23f, 0x4aa8ff, 0xffffff, 0xff5d8f][i % 5]; fl.setColorAt(i, C.set(c)); fr.setColorAt(i, C.set(c)); const h = i < 8 ? { x: 0, z: 33 } : i < 14 ? { x: -28, z: 21 } : i < 18 ? { x: 27, z: 24 } : { x: rnd(-16, 16), z: 14.8 }; return { ...h, a: rnd(6), r: rnd(1.4, 5), v: rnd(.25, .6), h: rnd(.8, 1.8) }; });
  const L = new THREE.Matrix4();
  const put = (a, b, i, flap) => { for (const [m, s] of [[a, 1], [b, -1]]) { o.updateMatrix(); L.makeRotationZ(s * flap); if (s < 0) L.multiply(new THREE.Matrix4().makeScale(-1, 1, 1)); m.setMatrixAt(i, L.premultiply(o.matrix)); } };
  World.tick.push((dt, t) => {
    for (const c of clouds) { c.position.x += dt * 1.1; if (c.position.x > 190) c.position.x = -190; }
    for (let i = 0; i < nb; i++) { const g = i < 8 ? 0 : 1, a = t * (g ? -.06 : .075) + (i % 8) * .07 + g * 2, r = g ? 62 : 46; o.position.set(Math.cos(a) * r + (i % 3) * 2, 27 + g * 9 + Math.sin(t * .5 + i) * 1.4, Math.sin(a) * r + ((i * 7) % 5) * 1.5); o.rotation.set(0, g ? -a + Math.PI : -a, 0); o.scale.setScalar(1.1); put(bl, br, i, Math.sin(t * (7 + i % 3) + i) * .55 + .12); }
    bf.forEach((b, i) => { const a = b.a + t * b.v; o.position.set(b.x + Math.cos(a) * b.r, b.h + Math.sin(t * 1.9 + i) * .3, b.z + Math.sin(a * 1.3) * b.r * .8); o.rotation.set(-.3, -a, 0); o.scale.setScalar(1); put(fl, fr, i, Math.abs(Math.sin(t * 9 + i)) * 1.2 - .1); });
    for (const m of [bl, br, fl, fr]) m.instanceMatrix.needsUpdate = true;
  });
  return G;
}
export function lampDeepa(B, x, y, z, s = 1) { // Kerala brass lamp (nilavilakku)
  B.with(mat4(x, y, z, 0, 0, 0, s), () => { B.lathe('metal', 0, 0, 0, [[.24, 0], [.24, .04], [.14, .09], [.05, .16], [.035, .5], [.06, .54], [.035, .58], [.035, .92], [.07, .95], [.22, 1.0], [.24, 1.05], [.08, 1.02], [.03, 1.08], [.03, 1.2], [.055, 1.26], [0, 1.42]], 0xe3ab33, 20); });
}
export function roofPrism(len, h, dep) { // simple gable roof along x
  const L = len / 2, D = dep / 2, s = Math.hypot(D, h), p = [], u = [], ix = []; const q = (a, b, c, d, w, l) => { const o = p.length / 3; p.push(...a, ...b, ...c, ...d); u.push(0, 0, w, 0, w, l, 0, l); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  q([-L, 0, D], [L, 0, D], [L, h, 0], [-L, h, 0], len, s); q([L, 0, -D], [-L, 0, -D], [-L, h, 0], [L, h, 0], len, s);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); g.userData.keep = 1; return g;
}
