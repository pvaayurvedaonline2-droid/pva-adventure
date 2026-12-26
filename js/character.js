// Skinned characters built in code, with blended procedural animation.
import { THREE, patch, clamp, lerp, smooth } from './engine.js';

const BONES = { hips: [null, 0, .93, 0], spine: ['hips', 0, 1.08, 0], chest: ['spine', 0, 1.24, 0], neck: ['chest', 0, 1.45, 0], head: ['neck', 0, 1.53, 0] };
for (const [s, q] of [['L', 1], ['R', -1]]) Object.assign(BONES, { ['arm' + s]: ['chest', q * .185, 1.385, 0], ['fore' + s]: ['arm' + s, q * .205, 1.11, 0], ['hand' + s]: ['fore' + s, q * .215, .87, 0], ['leg' + s]: ['hips', q * .09, .9, 0], ['shin' + s]: ['leg' + s, q * .095, .5, 0], ['foot' + s]: ['shin' + s, q * .095, .09, 0] });
const NAMES = Object.keys(BONES), ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));
let bodyMat;

export function makeCharacter(o = {}) {
  o = { skin: 0xb9764a, hair: 0x1b1210, top: 0x1f7a4d, trim: 0xe8b53a, bottom: 0xf4ead2, shoe: 0x5a3218, wear: 'kurta', hairdo: 'short', ...o };
  const P = [], C = [], N = [], SI = [], SW = [], IX = [], c = new THREE.Color();
  const push = (x, y, z, color, w) => { P.push(x, y, z); c.set(color); C.push(c.r, c.g, c.b); const q = [...w, [0, 0], [0, 0], [0, 0], [0, 0]].slice(0, 4); const s = q.reduce((a, e) => a + e[1], 0) || 1; q.forEach((e) => { SI.push(typeof e[0] === 'string' ? ID[e[0]] : e[0]); SW.push(e[1] / s); }); };
  const finish = (start, ist) => { // smooth normals for this part
    const n = new Float32Array(P.length - start * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
    for (let i = ist; i < IX.length; i += 3) { const [p, q, r] = [IX[i], IX[i + 1], IX[i + 2]]; a.fromArray(P, p * 3); b.fromArray(P, q * 3).sub(a); d.fromArray(P, r * 3).sub(a); b.cross(d); for (const k of [p, q, r]) { n[(k - start) * 3] += b.x; n[(k - start) * 3 + 1] += b.y; n[(k - start) * 3 + 2] += b.z; } }
    for (let i = 0; i < n.length; i += 3) { a.set(n[i], n[i + 1], n[i + 2]).normalize(); N.push(a.x, a.y, a.z); }
  };
  // rings: [y, rx, rz, color, cx, cz] top → bottom; wf(x,y,z) gives weights
  const tube = (rings, wf, seg = 16, ex = 1) => {
    const st = P.length / 3, ist = IX.length;
    rings.forEach((r) => { for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a), e = Math.pow(Math.pow(Math.abs(sx), 2 * ex) + Math.pow(Math.abs(cz), 2 * ex), -.5 / ex); const x = (r[4] || 0) + sx * r[1] * e, z = (r[5] || 0) + cz * r[2] * e; push(x, r[0], z, typeof r[3] === 'function' ? r[3](sx, cz) : r[3], wf(x, r[0], z)); } });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const a = st + j * seg + i, b = st + j * seg + (i + 1) % seg; IX.push(a, a + seg, b, b, a + seg, b + seg); }
    for (const [j, f] of [[0, 1], [rings.length - 1, 0]]) { const r = rings[j], cc = st + rings.length * seg + (f ? 0 : 1); push(r[4] || 0, r[0], r[5] || 0, typeof r[3] === 'function' ? r[3](0, -1) : r[3], wf(r[4] || 0, r[0], 0)); for (let i = 0; i < seg; i++) { const a = st + j * seg + i, b = st + j * seg + (i + 1) % seg; f ? IX.push(cc, a, b) : IX.push(cc, b, a); } }
    finish(st, ist);
  };
  const part = (geo, color, bone, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)); geo.applyMatrix4(m);
    const st = P.length / 3, p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { push(p.getX(i), p.getY(i), p.getZ(i), color, [[bone, 1]]); N.push(n.getX(i), n.getY(i), n.getZ(i)); } for (let i = 0; i < geo.index.count; i++) IX.push(st + geo.index.getX(i)); geo.dispose();
  };
  const ball = (r, s = 14) => new THREE.SphereGeometry(r, s, Math.ceil(s * .7));
  const long = o.wear === 'sari' || o.wear === 'mundu', coat = o.wear === 'coat', shirt = o.wear === 'shirt' || o.wear === 'mundu';
  const hem = o.wear === 'sari' ? .1 : coat ? .5 : shirt ? .84 : .6;
  // ── torso + clothing
  const wT = (x, y) => {
    if (y > 1.44) return [['neck', smooth(1.42, 1.5, y)], ['chest', 1 - smooth(1.42, 1.5, y)]];
    if (y > 1.02) { const a = smooth(1.06, 1.26, y); return [['chest', a], ['spine', 1 - a]]; }
    const l = smooth(-.07, .07, x), d = smooth(.94, .62, y) * .82, k = long ? smooth(.62, .3, y) * .85 : 0;
    return [['hips', Math.max(.02, 1 - d)], ['legL', d * l * (1 - k)], ['legR', d * (1 - l) * (1 - k)], k > .4 ? (l > .5 ? ['shinL', d * k] : ['shinR', d * k]) : ['spine', smooth(.95, 1.04, y) * .5]];
  };
  const front = (a, b, w = .16) => (sx, cz) => (cz > 0 && Math.abs(sx) < w ? b : a);
  const tc = coat ? front(0xf7f7f2, 0x7fb3c9, .3) : o.wear === 'kurta' ? front(o.top, o.trim, .1) : o.top;
  const R = [[1.475, .058, .058, o.skin], [1.445, .066, .064, o.skin], [1.445, .07, .07, tc], [1.43, .115, .078, tc], [1.405, .168, .09, tc], [1.36, .19, .104, tc], [1.27, .188, .114, tc], [1.17, .172, .112, tc], [1.06, .158, .106, tc], [.97, .168, .112, tc], [.88, .182, .122, tc]];
  if (o.wear === 'sari') R.push([.88, .184, .124, o.bottom], [.7, .192, .14, o.bottom], [.5, .19, .15, o.bottom], [.3, .2, .165, o.bottom], [.17, .215, .182, o.bottom], [.17, .216, .183, o.trim], [hem, .222, .19, o.trim]);
  else if (hem < .8) { R.push([.75, .195, .136, tc], [hem + .05, .208, .152, tc], [hem + .05, .21, .154, coat ? 0xf7f7f2 : o.trim], [hem, .214, .158, coat ? 0xf7f7f2 : o.trim]); }
  else R.push([hem, .186, .126, tc]);
  if (o.wear === 'mundu') { R.push([.84, .186, .126, o.bottom], [.6, .195, .14, o.bottom], [.35, .2, .16, o.bottom], [.16, .205, .17, o.bottom], [.16, .206, .171, o.trim], [.11, .21, .175, o.trim]); }
  tube(R, wT, 22, 1.15);
  for (const [s, q] of [['L', 1], ['R', -1]]) {
    // ── legs
    const lc = o.wear === 'sari' || o.wear === 'mundu' ? o.skin : coat ? 0x3b4a58 : o.bottom;
    const wL = (x, y) => { if (y > .4) { const a = smooth(.42, .58, y); return [['leg' + s, a], ['shin' + s, 1 - a]]; } const a = smooth(.06, .14, y); return [['shin' + s, a], ['foot' + s, 1 - a]]; };
    tube([[.93, .06, .07, lc], [.86, .088, .098, lc], [.7, .083, .09, lc], [.54, .068, .073, lc], [.48, .066, .07, lc], [.36, .064, .068, lc, 0, -.006], [.2, .055, .058, lc], [.13, .054, .06, lc], [.12, .04, .044, o.skin], [.06, .042, .05, o.skin]].map((r) => { r[4] = q * lerp(.095, .09, r[0]); r[5] = r[5] || 0; return r; }), wL, 14);
    part(ball(1, 14), o.shoe, 'foot' + s, q * .097, .052, .045, 0, 0, 0, .056, .05, .128); part(ball(1, 12), 0xf0e6d0, 'foot' + s, q * .097, .02, .045, 0, 0, 0, .059, .022, .132);
    // ── arms
    const sl = o.wear === 'sari' || shirt ? 1.2 : coat ? .9 : .98, slc = coat ? 0xf7f7f2 : o.wear === 'sari' ? o.trim : o.top;
    const wA = (x, y) => { if (y > 1.36) return [['arm' + s, .75], ['chest', .25]]; const a = smooth(1.05, 1.17, y); if (y > .92) return [['arm' + s, a], ['fore' + s, 1 - a]]; return [['fore' + s, .5], ['hand' + s, .5]]; };
    const ar = [[1.435, .03, .032], [1.415, .05, .055], [1.37, .063, .066], [1.28, .056, .06], [1.2, .051, .054], [1.11, .046, .048], [1.02, .044, .046], [.94, .036, .038], [.89, .03, .034]], RR = []; let cut = false;
    for (const r of ar) { const cx = q * lerp(.215, .18, clamp((r[0] - .87) / .55, 0, 1)); if (!cut && r[0] < sl) { const p = RR[RR.length - 1]; RR.push([sl + .02, p[1] * .97 + .006, p[2] * .97 + .006, coat ? slc : o.trim, cx, 0], [sl, p[1] * .97 + .006, p[2] * .97 + .006, coat ? slc : o.trim, cx, 0]); RR.push([sl, r[1], r[2], o.skin, cx, 0]); cut = true; } RR.push([r[0], r[1] + (cut ? 0 : .006), r[2] + (cut ? 0 : .006), cut ? o.skin : slc, cx, 0]); }
    tube(RR, wA, 14);
    const hx = q * .216; part(ball(1, 12), o.skin, 'hand' + s, hx, .835, .004, 0, 0, 0, .026, .05, .04);
    for (let f = 0; f < 4; f++) part(new THREE.CapsuleGeometry(.0095, .045, 3, 6), o.skin, 'hand' + s, hx - q * .004, .772 + (f === 0 || f === 3 ? .008 : 0), .03 - f * .018, .12, 0, q * -.12);
    part(new THREE.CapsuleGeometry(.0105, .035, 3, 6), o.skin, 'hand' + s, hx - q * .012, .825, .046, -.6, 0, 0);
  }
  // ── head
  const H = 1.665, hr = .142; let hg = new THREE.SphereGeometry(hr, 28, 22), hp = hg.attributes.position;
  for (let i = 0; i < hp.count; i++) { let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); const d = clamp(-y / hr, 0, 1); x *= .96 - .27 * Math.pow(d, 1.6); z *= z > 0 ? 1 - .1 * d : 1.02 - .16 * d; y *= 1.13; hp.setXYZ(i, x, y, z); } hg.computeVertexNormals(); part(hg, o.skin, 'head', 0, H, 0);
  for (const q of [1, -1]) {
    part(ball(1, 14), 0xffffff, 'head', q * .05, H + .004, .118, 0, q * .3, 0, .027, .031, .017); part(ball(1, 12), 0x3a1f12, 'head', q * .049, H + .003, .1305, 0, q * .2, 0, .0155, .0185, .008); part(ball(1, 10), 0x0a0605, 'head', q * .049, H + .003, .1362, 0, 0, 0, .008, .010, .004); part(ball(1, 8), 0xffffff, 'head', q * .049 + .005, H + .011, .1385, 0, 0, 0, .0035);
    part(new THREE.CapsuleGeometry(.0052, .034, 3, 6), o.hair, 'head', q * .051, H + .049, .1265, .2, 0, Math.PI / 2 + q * -.14); part(ball(1, 10), o.skin, 'head', q * .139, H - .005, -.004, 0, 0, 0, .017, .033, .024);
    if (o.wear === 'sari') part(ball(.009, 8), 0xf0b93a, 'head', q * .146, H - .042, .004);
  }
  part(ball(1, 12), o.skin, 'head', 0, H - .026, .142, 0, 0, 0, .0165, .02, .018); part(new THREE.TorusGeometry(.03, .0052, 6, 14, Math.PI * .8), 0x8d3a30, 'head', 0, H - .046, .1175, -.25, 0, Math.PI * 1.1);
  if (o.stache) part(new THREE.TorusGeometry(.028, .009, 6, 12, Math.PI * .9), o.hair, 'head', 0, H - .077, .122, .1, 0, Math.PI * .05);
  if (o.glasses) for (const q of [1, -1]) { part(new THREE.TorusGeometry(.034, .0036, 6, 20), 0x2a2320, 'head', q * .05, H + .003, .142, 0, q * .15, 0); part(new THREE.CapsuleGeometry(.0032, .13, 2, 5), 0x2a2320, 'head', q * .115, H + .01, .075, Math.PI / 2, 0, 0); }
  if (o.wear === 'sari') part(ball(.0075, 8), 0xb3261e, 'head', 0, H + .052, .137);
  // hair: a larger shell pushed inside the skull over the face
  hg = new THREE.SphereGeometry(hr * 1.09, 32, 24); hp = hg.attributes.position; const fem = o.hairdo !== 'short';
  for (let i = 0; i < hp.count; i++) { let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); const ny = y / hr, nz = z / hr; const line = fem ? .42 + .25 * Math.abs(x / hr) * -1 : .48; const face = smooth(line + .1, line - .1, ny) * smooth(-.12, .14, nz) , low = smooth(-.38, -.62, ny); const k = 1 - .2 * Math.max(face, low); const v = fem ? 1 : 1 + .05 * smooth(.3, 1, ny) + .05 * smooth(.2, .8, nz) * smooth(.4, .8, ny); hp.setXYZ(i, x * k * .98, y * 1.12 * k * v, z * k * 1.0); } hg.computeVertexNormals(); part(hg, o.hair, 'head', 0, H + .006, -.006);
  if (o.hairdo === 'short') for (let i = 0; i < 6; i++) part(ball(1, 10), o.hair, 'head', -.075 + i * .03, H + .142 - Math.abs(i - 2) * .006, .078 - i * .004, -.5, 0, -.35, .034, .026, .058);
  if (fem) { part(ball(1, 16), o.hair, 'head', 0, H + .03, -.165, 0, 0, 0, .07, .068, .055); for (let i = 0; i < 9; i++) { const a = -.3 + i / 8 * 3.74; part(ball(.0155, 7), 0xfffbe8, 'head', Math.cos(a) * .075, H + .03 + Math.sin(a) * .07, -.145); } }
  // ── accessories
  if (o.wear === 'sari') { part(new THREE.TorusGeometry(.2, .035, 8, 28), o.bottom, 'chest', .0, 1.24, 0, Math.PI / 2, .62, 0, 1.0, .66, .8); part(new THREE.TorusGeometry(.2, .009, 6, 28), o.trim, 'chest', .012, 1.262, 0, Math.PI / 2, .62, 0, 1.12, .78, .8); part(new THREE.BoxGeometry(.12, .5, .02, 1, 4, 1), o.bottom, 'chest', .1, 1.15, -.13, .06, 0, 0); part(new THREE.BoxGeometry(.12, .04, .024), o.trim, 'chest', .1, .915, -.146, .06, 0, 0); }
  if (coat) { part(new THREE.TorusGeometry(.085, .0085, 6, 24, Math.PI * 1.15), 0x23303a, 'chest', 0, 1.38, .055, .35, 0, Math.PI * .925); part(new THREE.CylinderGeometry(.021, .021, .012, 12), 0xc9ced2, 'chest', .055, 1.21, .127, Math.PI / 2); part(new THREE.CapsuleGeometry(.006, .1, 2, 6), 0x23303a, 'chest', .056, 1.27, .12); part(new THREE.BoxGeometry(.06, .036, .006), 0x1f7a4d, 'chest', -.1, 1.285, .118); }
  if (o.pack) { const b = new THREE.SphereGeometry(1, 16, 12), bp = b.attributes.position; for (let i = 0; i < bp.count; i++) { const q = (e) => Math.sign(e) * Math.pow(Math.abs(e), .55); bp.setXYZ(i, q(bp.getX(i)), q(bp.getY(i)), q(bp.getZ(i))); } b.computeVertexNormals(); part(b.clone(), 0xa8482c, 'chest', 0, 1.225, -.17, 0, 0, 0, .122, .155, .066); part(b.clone(), 0x7f3420, 'chest', 0, 1.18, -.232, 0, 0, 0, .085, .075, .024); part(b, 0xe8b53a, 'chest', 0, 1.31, -.225, 0, 0, 0, .1, .016, .018); for (const q of [1, -1]) part(new THREE.TorusGeometry(.1, .0135, 6, 20, Math.PI * 1.1), 0x7f3420, 'chest', q * .108, 1.31, 0, 0, Math.PI / 2, -.1, 1.15, 1.18, 1.1); }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); geo.setIndex(IX);
  bodyMat = bodyMat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, envMapIntensity: .4 });
  const mesh = new THREE.SkinnedMesh(geo, bodyMat), bones = {}; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  for (const n of NAMES) { const b = bones[n] = new THREE.Bone(), [p, x, y, z] = BONES[n]; if (p) { const q = BONES[p]; b.position.set(x - q[1], y - q[2], z - q[3]); bones[p].add(b); } else b.position.set(x, y, z); }
  mesh.add(bones.hips); mesh.bind(new THREE.Skeleton(NAMES.map((n) => bones[n])));
  const root = new THREE.Group(); root.add(mesh); root.scale.setScalar(o.scale || 1);
  return new Actor(root, bones, mesh);
}

// channels: every pose writes the same list of joint angles; poses are blended by weight
const CH = ['hy', 'hx', 'hz', 'hr', 'sx', 'sy', 'sz', 'nx', 'ny', 'aLx', 'aLz', 'aRx', 'aRz', 'eL', 'eR', 'lLx', 'lRx', 'lLz', 'lRz', 'kL', 'kR', 'fL', 'fR'];
export class Actor {
  constructor(root, bones, mesh) { this.root = root; this.b = bones; this.mesh = mesh; this.phase = 0; this.w = { loco: 0, run: 0, air: 0, cheer: 0, reach: 0 }; this.speed = 0; this.air = false; this.vy = 0; this.cheer = 0; this.reach = 0; this.seed = Math.random() * 9; this.talk = 0; this.step = 0; }
  update(dt, t) {
    const w = this.w, k = (a, b, r) => a + (b - a) * (1 - Math.exp(-r * dt)); t += this.seed;
    this.cheer = Math.max(0, this.cheer - dt); this.reach = Math.max(0, this.reach - dt); this.talk = Math.max(0, this.talk - dt);
    w.loco = k(w.loco, clamp(this.speed / 1.4, 0, 1), 11); w.run = k(w.run, smooth(3, 5.6, this.speed), 8); w.air = k(w.air, this.air ? 1 : 0, this.air ? 14 : 11); w.cheer = k(w.cheer, this.cheer > 0 ? 1 : 0, 8); w.reach = k(w.reach, this.reach > 0 ? 1 : 0, 11);
    const old = Math.floor(this.phase / Math.PI - .5); this.phase += dt * this.speed * lerp(4.3, 2.62, w.run); this.step = Math.floor(this.phase / Math.PI - .5) !== old && this.speed > .4 && !this.air ? 1 : 0;
    const p = this.phase, r = w.run, s = Math.sin(p), c = Math.cos(p), br = Math.sin(t * 1.7);
    const idle = { hy: br * .003, hz: Math.sin(t * .55) * .02, hr: 0, sx: .01 + br * .012, sz: -Math.sin(t * .55) * .022, nx: Math.sin(t * .4) * .03, ny: Math.sin(t * .33) * .22, aLx: .03 + br * .015, aRx: .03 - br * .015, aLz: .1, aRz: -.1, eL: -.22, eR: -.22, lLz: .04, lRz: -.04, kL: .03, kR: .03 };
    if (this.talk > 0) { idle.aRx = -.55 + Math.sin(t * 3.1) * .16; idle.eR = -1.15 + Math.sin(t * 4.3) * .25; idle.nx = Math.sin(t * 5) * .05; idle.ny = 0; }
    const A = lerp(.48, .92, r), K = lerp(.85, 1.75, r), B = lerp(.42, .95, r);
    const loco = { hy: lerp(-.022, -.05, r) + Math.cos(2 * p) * -lerp(.016, .045, r), hx: lerp(.03, .16, r), hr: s * lerp(.07, .13, r), hz: c * lerp(.025, .04, r), sx: lerp(.02, .1, r), sy: -s * lerp(.13, .28, r), sz: -c * .03, nx: lerp(-.03, -.2, r), ny: s * .06, aLx: s * B, aRx: -s * B, aLz: lerp(.08, .16, r), aRz: -lerp(.08, .16, r), eL: lerp(-.32, -1.5, r) + Math.min(0, s * .3), eR: lerp(-.32, -1.5, r) + Math.min(0, -s * .3), lLx: -s * A - .06 * r, lRx: s * A - .06 * r, kL: lerp(.12, .28, r) + K * Math.pow(Math.max(0, c), 1.4), kR: lerp(.12, .28, r) + K * Math.pow(Math.max(0, -c), 1.4), fL: s * .3 * (1 - r * .3), fR: -s * .3 * (1 - r * .3) };
    const up = clamp(this.vy / 5, -1, 1), air = { sx: .1, aLx: -.5 - up * .5, aRx: -.2 - up * .4, aLz: .75, aRz: -.75, eL: -.6, eR: -.6, lLx: -.75 - up * .15, lRx: .12, kL: 1.15 + up * .3, kR: .55 + up * .3, fL: .3, fR: .5, nx: up * .12 };
    const j = Math.abs(Math.sin(t * 7)), cheer = { hy: j * .16 - .04, aLx: -2.8, aRx: -2.8, aLz: .35 + Math.sin(t * 14) * .2, aRz: -.35 - Math.sin(t * 14) * .2, eL: -.35, eR: -.35, lLx: -.25 * (1 - j), lRx: -.25 * (1 - j), kL: .5 * (1 - j), kR: .5 * (1 - j), fL: .5 * j, fR: .5 * j, sx: -.08, nx: -.2 };
    const reach = { hy: -.16, hx: .3, sx: .28, aLx: -1.05, aRx: -1.15, aLz: -.05, aRz: .05, eL: -.4, eR: -.35, lLx: -.85, lRx: -.35, kL: .85, kR: .8, fL: -.2, fR: -.2, nx: .1 };
    const o = {}; for (const q of CH) { let v = lerp(idle[q] || 0, loco[q] || 0, w.loco); v = lerp(v, reach[q] || 0, w.reach); v = lerp(v, cheer[q] || 0, w.cheer); o[q] = lerp(v, air[q] || 0, w.air); }
    const b = this.b; b.hips.position.y = .93 + o.hy; b.hips.rotation.set(o.hx, o.hr, o.hz); b.spine.rotation.set(o.sx * .5, o.sy * .5, o.sz * .5); b.chest.rotation.set(o.sx * .5, o.sy * .5, o.sz * .5); b.neck.rotation.set(o.nx * .4, o.ny * .4, 0); b.head.rotation.set(o.nx * .6, o.ny * .6, -o.sz * .5);
    b.armL.rotation.set(o.aLx, 0, o.aLz); b.armR.rotation.set(o.aRx, 0, o.aRz); b.foreL.rotation.x = o.eL; b.foreR.rotation.x = o.eR; b.legL.rotation.set(o.lLx - o.hx, 0, o.lLz); b.legR.rotation.set(o.lRx - o.hx, 0, o.lRz); b.shinL.rotation.x = o.kL; b.shinR.rotation.x = o.kR; b.footL.rotation.x = o.fL; b.footR.rotation.x = o.fR;
  }
}
