// Playable outdoor challenges: obstacle course, plant challenge, garden race. Also the treasure items.
import { THREE, World, FY, Builder, act, blade, mat4, sign, particles, M, rnd, clamp } from './engine.js';
import { bush, flowerHead } from './garden.js';
import { sound } from './audio.js';
let X, scene; // X = the services game.js hands over (player, points, toast ...)
export const run = { kind: null, t: 0 }; // the challenge in progress
const POND = { x0: -36.6, x1: 34.6, z0: -31.5, z1: -18.6 }, LANE = -25;
const STONE = 0xe6d6b8, WOODC = 0x9a5c30;

// ───────── obstacle course ─────────
const course = { cps: [], coins: [], movers: [], start: null };
export const COURSE_SCORES = [['Athif', 41], ['Safwan', 49], ['Musaamil', 60], ['Midhuna', 68], ['Sandra', 82]];
function platform(B, x, z, w, d, y, c = STONE, mat = 'stone') { B.box(mat, x, y - .3, z, w, .3, d, c); B.box('wood', x, y - .36, z, w - .1, .08, d - .1, 0x5c3218); for (const a of [-1, 1]) for (const b of [-1, 1]) B.cyl('wood', x + a * (w / 2 - .18), -.2, z + b * (d / 2 - .18), .08, .09, y - .1, 0x5c3218, 8); World.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y - .3, y1: y, on: true }); }
function mover(w, h, d, fn, color, hazard) { const g = new THREE.Group(), B = new Builder(g); if (hazard) { B.with(mat4(0, 0, 0, 0, 0, Math.PI / 2), () => { B.cyl('wood', 0, -w / 2, 0, h / 2, h / 2, w, 0x8a4f28, 14); for (const s of [-1, 1]) B.cyl('paint', 0, s * w * .33 - .08, 0, h / 2 + .015, h / 2 + .015, .16, 0xd9402b, 14); }); } else { B.rbox('paint', 0, -h, 0, w, h, d, color, .06); B.box('metal', 0, -.05, 0, w + .02, .05, d + .02, 0xe3ab33); } B.build(); scene.add(g); const box = { on: true, x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0, noAO: 1 }; World.boxes.push(box); const m = { g, box, fn, p: [0, 0, 0], d: [0, 0, 0], w, h, dd: d, hazard }; course.movers.push(m); return m; }
function buildCourse() {
  const G = new THREE.Group(); scene.add(G); const B = new Builder(G), P = POND;
  B.box('water', (P.x0 + P.x1) / 2, -.12, LANE - .05, P.x1 - P.x0, .24, P.z1 - P.z0, 0x3fa3a6); for (const [x, z, w, d] of [[-1, P.z1, 72, .5], [-1, P.z0, 72, .5]]) B.box('laterite', x, 0, z, w, .3, d, 0xc4704c);
  const start = [-38.6, LANE], fin = [37.2, LANE]; for (const [x] of [start, fin]) { B.box('stone', x, 0, LANE, 4.4, .6, 6, STONE); World.boxes.push({ x0: x - 2.2, x1: x + 2.2, z0: LANE - 3, z1: LANE + 3, y0: 0, y1: .6, on: true }); for (const s of [1]) { B.box('stone', x, 0, LANE + 3.35, 2.4, .3, .7, 0xf0e4cd); World.boxes.push({ x0: x - 1.2, x1: x + 1.2, z0: LANE + 3, z1: LANE + 3.7, y0: 0, y1: .3, on: true }); } }
  for (const [x, t, c] of [[-36.7, 'Start', '#1f7a4d'], [35.3, 'Finish', '#b8412a']]) { for (const s of [-1, 1]) B.cyl('wood', x, .6, LANE + s * 2.6, .1, .12, 3.2, 0x7a4523, 10); B.box('wood', x, 3.6, LANE, .2, .2, 5.8, 0x55301a); for (const r of [-1, 1]) sign(G, t, x + r * .12, 3.2, LANE, r * Math.PI / 2, 2.6, .7, { bg: c, size: .6 }); for (const s of [-1, 1]) World.boxes.push({ x0: x - .15, x1: x + .15, z0: LANE + s * 2.6 - .15, z1: LANE + s * 2.6 + .15, y0: .6, y1: 3.8, on: true }); }
  const pf = (...a) => platform(B, ...a);
  pf(-33.9, LANE, 1.7, 1.7, .7); pf(-31, LANE + 1, 1.6, 1.6, .95); pf(-28.1, LANE - .6, 1.6, 1.6, 1.2); pf(-24.2, LANE, 3, 3, 1.3, 0xd98c5f);
  pf(-18.7, LANE, 8.2, .95, 1.3, WOODC, 'wood'); pf(-12.8, LANE, 3.6, 3, 1.3, 0xd98c5f);
  pf(-.6, LANE, 3, 3, 1.4, 0xd98c5f); pf(2.9, LANE + .8, 1.5, 1.5, 1.95); pf(5.5, LANE - .8, 1.5, 1.5, 2.5); pf(8.1, LANE + .4, 1.5, 1.5, 3.05); pf(11.2, LANE, 2.8, 3, 3.1, 0xd98c5f);
  pf(16, LANE, 6.8, .95, 3.1, WOODC, 'wood'); pf(20.8, LANE, 2.8, 3, 3.1, 0xd98c5f); pf(28.2, LANE, 1.9, 1.9, 1.5); pf(31.3, LANE, 1.9, 1.9, 1.1);
  mover(1.5, .28, .3, (t) => [-20.6, 2.0, LANE + Math.sin(t * 1.7) * 2.1], 0, 1).long = 1; mover(1.5, .28, .3, (t) => [-16.9, 2.0, LANE + Math.sin(t * 1.7 + 2.3) * 2.1], 0, 1).long = 1;
  mover(1.9, .25, 1.9, (t) => [-9.1, 1.35, LANE + Math.sin(t * .9) * 2.3], 0x1c6f8c); mover(1.9, .25, 1.9, (t) => [-4.9 + Math.sin(t * .8 + 1) * 1.3, 1.4, LANE], 0xe2703a);
  mover(1.4, .28, .3, (t) => [14.6, 3.8, LANE + Math.sin(t * 2) * 2], 0, 1).long = 1; mover(1.4, .28, .3, (t) => [17.4, 3.8, LANE + Math.sin(t * 2 + 1.6) * 2], 0, 1).long = 1;
  mover(1.9, .25, 1.9, (t) => [24.700, 2.35 + Math.sin(t * .9) * .8, LANE], 0x8a3b78);
  // coins
  for (const [x, y, z] of [[-33.9, 1.5, 0], [-31, 1.8, 1], [-28.1, 2, -.6], [-21.8, 2.1, 0], [-15.600, 2.1, 0], [-9.1, 2.3, 0], [-4.9, 2.3, 0], [2.9, 2.8, .8], [5.5, 3.3, -.8], [8.1, 3.9, .4], [16, 3.9, 0], [28.2, 2.3, 0]]) { const g = new THREE.Group(), b = new Builder(g); b.add('metal', new THREE.CylinderGeometry(.24, .24, .06, 22), 0xffcf4a, mat4(0, 0, 0, Math.PI / 2)); b.add('metal', new THREE.TorusGeometry(.2, .03, 8, 22), 0xe39a1f); b.build(); g.position.set(x, y, LANE + z); scene.add(g); course.coins.push({ g, x, y, z: LANE + z, on: true }); }
  course.cps = [[-38.6, .6], [-24.2, 1.3], [-12.8, 1.3], [-.6, 1.4], [11.2, 3.1], [20.8, 3.1]]; B.build(); sign(G, 'Obstacle course', -38.6, 1.45, LANE + 3.05, 0, 2.6, .6, { sub: 'Press E to start', size: .4 });
  act({ x: -38.6, y: .6, z: LANE, r: 2.1, kind: 'course', label: 'Start the obstacle course', run: startCourse, when: () => run.kind !== 'course' }); act({ x: -38.6, y: 0, z: LANE + 4.2, r: 1.9, kind: 'course', label: 'Start the obstacle course', run: startCourse, when: () => run.kind !== 'course' });
}
export function startCourse() { const P = X.P; stop(); run.kind = 'course'; run.t = 0; run.coins = 0; run.cp = 0; run.falls = 0; run.count = 3.2; for (const c of course.coins) { c.on = true; c.g.visible = true; } Object.assign(P, { x: -38.6, y: .6, z: LANE, vx: 0, vy: 0, vz: 0, ground: true, yaw: Math.PI / 2, vyRender: .6 }); X.C.yaw = -Math.PI / 2; X.C.pitch = .32; }
function stepCourse(dt, t) {
  const P = X.P; for (const m of course.movers) { const p = m.fn(t), b = m.box; m.d = [p[0] - m.p[0], p[1] - m.p[1], p[2] - m.p[2]]; m.p = p; if (Math.abs(m.d[0]) > 1) m.d = [0, 0, 0]; m.g.position.set(...p); if (m.hazard) { const w = m.long ? .16 : m.w / 2, dd = m.w / 2; m.g.rotation.y = 0; Object.assign(b, { x0: p[0] - dd, x1: p[0] + dd, z0: p[2] - .16, z1: p[2] + .16, y0: p[1] - .25, y1: p[1] + .7 }); } else Object.assign(b, { x0: p[0] - m.w / 2, x1: p[0] + m.w / 2, z0: p[2] - m.dd / 2, z1: p[2] + m.dd / 2, y0: p[1] - m.h, y1: p[1] }); if (P.ground && P.sup === b && !m.hazard) { P.x += m.d[0]; P.z += m.d[2]; } }
  for (const c of course.coins) c.g.rotation.y = t * 2.4;
  const wet = P.y < .2 && P.x > POND.x0 && P.x < POND.x1 && P.z > POND.z0 + .2 && P.z < POND.z1 - .2; if (wet) { sound.splash(); X.burst(P.x, .3, P.z, 24, 1); const cp = run.kind === 'course' ? course.cps[run.cp] : null; if (cp) { run.falls++; X.toast('Splash! Back to the last platform'); Object.assign(P, { x: cp[0], y: cp[1], z: LANE, vx: 0, vy: 0, vz: 0, ground: true, vyRender: cp[1] }); } else Object.assign(P, { x: clamp(P.x, -40, 40), y: 0, z: -17.4, vx: 0, vy: 0, vz: 0, ground: true, vyRender: 0 }); }
  if (run.kind !== 'course') return; if (countdown(dt)) { P.vx = P.vz = 0; P.x = -38.6; P.z = LANE; return; } run.t += dt;
  for (const c of course.coins) if (c.on && Math.hypot(c.x - P.x, c.z - P.z) < .9 && Math.abs(c.y - P.y - .9) < 1.2) { c.on = c.g.visible = false; run.coins++; sound.coin(); X.burst(c.x, c.y, c.z, 10); }
  course.cps.forEach(([x, y], i) => { if (i > run.cp && Math.abs(P.x - x) < 1.4 && Math.abs(P.z - LANE) < 1.6 && P.ground && P.y > y - .1) { run.cp = i; sound.click(); } });
  X.hud('Obstacle course', X.time(run.t), `Coins ${run.coins}/${course.coins.length}`); if (P.x > 35.5 && P.ground && P.y > .5) { const s = run.t, coins = run.coins, falls = run.falls; stop(); X.finishCourse(s, coins, falls); }
}
let last = 0; function countdown(dt) { if (run.count <= 0) return false; run.count -= dt; const n = Math.ceil(run.count - .2); if (n !== last) { last = n; X.big(n > 0 ? String(n) : 'Go!'); n > 0 ? sound.tick(1) : sound.goal(); } return run.count > .2; }
export function stop() { run.kind = null; last = 0; X.hud(null); rings.forEach((r) => { r.visible = false; }); }

// ───────── race around the building ─────────
const LAP = [[-10, 21], [-21.4, 21], [-21.4, 3], [-21.4, -14.8], [0, -15.2], [21.4, -14.8], [21.4, 3], [21.4, 21], [3.2, 21]], rings = [];
export const RACE_START = [4.500, 20.400]; let rival;
function buildRace() { for (let i = 0; i < LAP.length; i++) { const g = new THREE.Group(), last = i === LAP.length - 1; const r = new THREE.Mesh(new THREE.TorusGeometry(1.5, .09, 10, 40), new THREE.MeshBasicMaterial({ color: last ? 0xff6a4a : 0xffd45e })); r.position.y = 1.5; g.add(r); g.position.set(LAP[i][0], 0, LAP[i][1]); const n = LAP[(i + 1) % LAP.length], p = LAP[i - 1] || RACE_START; g.rotation.y = Math.atan2(n[0] - p[0], n[1] - p[1]); g.visible = false; scene.add(g); rings.push(g); } }
export function startRace(npc) { stop(); rival = npc; run.kind = 'race'; run.t = 0; run.cp = 0; run.count = 3.2; run.rt = 0; const P = X.P; Object.assign(P, { x: 2.6, y: .02, z: 20.4, vx: 0, vy: 0, vz: 0, ground: true, yaw: -Math.PI / 2, vyRender: 0 }); X.C.yaw = Math.PI / 2; X.C.pitch = .3; Object.assign(npc, { x: 2.6, y: 0, z: 21.8, yaw: -Math.PI / 2, racing: true, ri: 0 }); }
function stepRace(dt) {
  if (run.kind !== 'race') return; const P = X.P; if (countdown(dt)) { P.vx = P.vz = 0; P.x = 2.6; P.z = 20.4; return; } run.t += dt; rings.forEach((r, i) => { r.visible = i === run.cp; });
  const n = rival; if (n.ri < LAP.length) { const [tx, tz] = LAP[n.ri], dx = tx - n.x, dz = tz + (n.ri ? .8 : .9) - n.z, d = Math.hypot(dx, dz), sp = 5.55 + Math.sin(run.t * .7) * .25; if (d < 1) n.ri++; else { n.x += dx / d * sp * dt; n.z += dz / d * sp * dt; n.yaw = X.turn(n.yaw, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt)); n.speed = sp; } } else n.speed = 0;
  const [x, z] = LAP[run.cp]; if (Math.hypot(P.x - x, P.z - z) < 2.6) { run.cp++; sound.coin(); } X.hud('Garden race', X.time(run.t), `Ring ${Math.min(run.cp + 1, LAP.length)}/${LAP.length}. ${run.cp > n.ri || (run.cp === n.ri && Math.hypot(P.x - x, P.z - z) < Math.hypot(n.x - x, n.z - z)) ? 'You lead!' : 'Athif leads'}`);
  if (run.cp >= LAP.length || n.ri >= LAP.length) { const win = run.cp >= LAP.length, t = run.t; n.racing = false; n.speed = 0; stop(); X.finishRace(win, t); }
}
export const raceTarget = () => (run.kind === 'race' && LAP[run.cp] ? [LAP[run.cp][0], 0, LAP[run.cp][1], -1] : null);

// ───────── plant challenge ─────────
export const PLANTS = {
  tulsi: ['Tulsi', 'Also called holy basil. Many Kerala homes grow it in the courtyard, and its leaves go into teas.', 'Look for small green leaves with purple flower spikes.'],
  aloe: ['Aloe vera', 'Thick leaves hold a clear gel that is traditionally used on the skin.', 'Look for thick, pointed leaves growing straight from the ground.'],
  neem: ['Neem', 'A tree with bitter leaves. Its twigs were traditionally used to clean teeth.', 'It is a small tree with long, narrow leaflets and no fruit.'],
  turmeric: ['Turmeric', 'The golden root is dried and ground into the spice used in kitchens all over India.', 'Look for very broad leaves and golden roots at the base.'],
  amla: ['Amla', 'Indian gooseberry. The sour green fruit is one of the three fruits in Triphala.', 'It is a small tree with round, pale green fruit.'],
  brahmi: ['Brahmi', 'A small creeping herb that loves wet soil. It is a classic ingredient in hair oils.', 'It creeps low over wet ground with tiny round leaves.'],
};
const SPOTS = [[-38, -2.4], [-32.5, -2.4], [-27, -2.4], [-38, 6.4], [-32.5, 6.4], [-27, 6.4]], beds = {};
function buildPlants() {
  const G = new THREE.Group(); scene.add(G); const B = new Builder(G); B.box('stone', -32.5, -.28, 2, 17, .3, 14.6, 0xe9d3ae); B.box('stone', -22.8, -.28, 2, 3, .3, 2.6, 0xe9d3ae); SPOTS.forEach(([x, z], i) => { B.cyl('laterite', x, 0, z, 1.45, 1.5, .42, 0xc4704c, 24); B.cyl('bark', x, .38, z, 1.28, 1.28, .07, 0x4d3524, 24); World.boxes.push({ x0: x - 1.2, x1: x + 1.2, z0: z - 1.2, z1: z + 1.2, y0: 0, y1: .9, on: true }); sign(G, String(i + 1), x, .75, z + 1.52, 0, .5, .42, { size: .6 }); B.rod('wood', [x, 0, z + 1.5], [x, .6, z + 1.5], .03, 0x7a4523); });
  sign(G, 'Plant challenge', -24, 1.5, 3.4, Math.PI / 2, 2.3, .56, { sub: 'Do you know these herbs?', size: .42 }); B.rod('wood', [-24.04, 0, 3.4], [-24.04, 1.7, 3.4], .05, 0x7a4523); World.boxes.push({ x0: -24.2, x1: -23.9, z0: 2.3, z1: 4.5, y0: 0, y1: 1.8, on: true }); B.build();
  const L = (b, l, w, n, m, o) => b.add('leaf', blade(l, w, n, { seg: 3, flex: .5, ...o }), 0xffffff, m);
  const make = { tulsi: (b) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? .55 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r; b.cyl('leaf', x, 0, z, .012, .02, .7, 0x6a5a3a, 6); for (let j = 0; j < 26; j++) L(b, .17, .09, .7, mat4(x, .15 + j * .022, z, 1.05, j * 2.4, 0), { c0: 0x47743a, c1: 0x7aa758 }); for (let k = 0; k < 3; k++) b.cyl('leaf', x + (k - 1) * .06, .68, z, .012, .026, .24, 0x8a55a0, 6); } },
    aloe: (b) => { for (const [x, z, s] of [[0, 0, 1.25], [.7, .35, .7], [-.6, .5, .75], [.1, -.7, .7]]) for (let j = 0; j < 15; j++) L(b, .62 * s, .13 * s, .55, mat4(x, 0, z, .12 + (j % 4) * .24, j * 2.4, 0), { c0: 0x4a8a68, c1: 0xa9d3a8, tip: 0, flex: .08, fold: .35 }); },
    neem: (b) => { b.rod('bark', [0, 0, 0], [.05, 1.7, 0], .07, 0x6e523a, 9); for (let i = 0; i < 26; i++) { const a = i * 2.4, up = (i % 5) / 5; const c = [Math.cos(a) * .75, 1.55 + up * 1.0, Math.sin(a) * .75]; b.rod('bark', [.05, 1.3 + up * .5, 0], c, .018, 0x6e523a, 5); for (let k = 0; k < 9; k++) for (const s of [-1, 1]) L(b, .24, .05, .6, mat4(c[0] + Math.cos(a) * k * .055, c[1] - k * k * .004, c[2] + Math.sin(a) * k * .055, 1.3, Math.PI / 2 - a + s * .95, 0), { c0: 0x3f7a2e, c1: 0x7db04c, fold: 0 }); } },
    turmeric: (b) => { for (const [x, z] of [[0, 0], [.65, .3], [-.6, .35], [.15, -.65]]) { for (let j = 0; j < 6; j++) L(b, 1.05, .3, .75, mat4(x, 0, z, .1 + (j % 3) * .2, j * 2.4, 0), { seg: 6, c0: 0x4f8f35, c1: 0x9fd05a, flex: .4, fold: .2 }); for (let k = 0; k < 4; k++) b.ball('paint', x + Math.cos(k * 1.6) * .13, .03, z + Math.sin(k * 1.6) * .13, .065, 0xe8961e, 1.7, .9, .9, 9); } b.add('leaf', new THREE.ConeGeometry(.09, .4, 10), 0xf3f0d8, mat4(.3, .55, .1)); },
    amla: (b) => { b.rod('bark', [0, 0, 0], [0, 1.6, 0], .075, 0x8a7457, 9); for (let i = 0; i < 22; i++) { const a = i * 2.4, up = (i % 4) / 4, c = [Math.cos(a) * .7, 1.5 + up * .95, Math.sin(a) * .7]; b.rod('bark', [0, 1.2 + up * .5, 0], c, .02, 0x8a7457, 5); for (let k = 0; k < 12; k++) for (const s of [-1, 1]) L(b, .09, .028, .3, mat4(c[0] + Math.cos(a) * k * .04, c[1] - k * .012, c[2] + Math.sin(a) * k * .04, 1.4, Math.PI / 2 - a + s * 1.4, 0), { seg: 1, c0: 0x5c9440, c1: 0x9cc866, fold: 0 }); if (i % 2) for (let k = 0; k < 2; k++) b.ball('gloss', c[0] * (.8 + k * .22), c[1] - .11, c[2] * (.8 + k * .22), .07, 0xc6dc7a, 1, .92, 1, 10); } },
    brahmi: (b) => { b.cyl('water', 0, 0, 0, 1.15, 1.15, .03, 0x5fb0a8, 20); for (let i = 0; i < 210; i++) { const a = i * 2.4, r = 1.1 * Math.sqrt(i / 210), x = Math.cos(a) * r, z = Math.sin(a) * r; for (let k = 0; k < 3; k++) L(b, .1, .085, .5, mat4(x, .05 + rnd(.08), z, 1.1, i + k * 2.1, 0), { seg: 1, c0: 0x5a9a3c, c1: 0x9ad05f, tip: .3, fold: 0 }); if (i % 19 === 0) flowerHead(b, x, .16, z, .035, 0xeadcff); } } };
  Object.keys(PLANTS).forEach((k, i) => { const g = new THREE.Group(), b = new Builder(g); make[k](b); b.build(); g.position.set(SPOTS[i][0], .44, SPOTS[i][1]); scene.add(g); beds[k] = { g, i }; });
  SPOTS.forEach(([x, z], i) => act({ x, y: 0, z, r: 2.5, kind: 'plant', label: () => `Choose plant ${i + 1}`, when: () => run.kind === 'plants' && !run.lock, run: () => choosePlant(i) })); act({ x: -22.9, y: 0, z: 2.6, r: 2.2, kind: 'plants', label: 'Start the plant challenge', when: () => run.kind !== 'plants', run: startPlants });
}
export function startPlants() { stop(); run.kind = 'plants'; run.t = 0; run.score = 0; run.first = 0; run.tries = 0; run.lock = 0; const ks = Object.keys(PLANTS); const o = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - .5); ks.forEach((k, j) => { beds[k].i = o[j]; beds[k].g.position.x = SPOTS[o[j]][0]; beds[k].g.position.z = SPOTS[o[j]][1]; }); run.order = ks.sort(() => Math.random() - .5); run.q = 0; X.toast(`Find the ${PLANTS[run.order[0]][0]}`); }
export const plantAnswer = () => (run.kind === 'plants' ? beds[run.order[run.q]].i : -1);
function choosePlant(i) { const k = run.order[run.q], p = PLANTS[k]; run.tries++; if (beds[k].i === i) { const pts = run.tries === 1 ? 20 : run.tries === 2 ? 10 : 5; if (run.tries === 1) run.first++; run.score += pts; sound.gift(); X.hero().cheer = 1; X.burst(SPOTS[i][0], 1.6, SPOTS[i][1], 40); X.card(p[0], p[1]); run.lock = 3.2; run.next = 1; } else { sound.wrong(); const n = Object.keys(beds).find((q) => beds[q].i === i); X.card('Not this one', `That is ${PLANTS[n][0]}. Hint: ${p[2]}`); run.lock = 1.6; run.next = 0; } }
function stepPlants(dt) { if (run.kind !== 'plants') return; run.t += dt; if (run.lock > 0) { run.lock -= dt; if (run.lock <= 0) { run.lock = 0; if (run.next) { run.q++; run.tries = 0; if (run.q >= run.order.length) { const s = run.score, f = run.first; stop(); return X.finishPlants(s, f); } X.toast(`Now find the ${PLANTS[run.order[run.q]][0]}`); } } } X.hud(`Find: ${PLANTS[run.order[Math.min(run.q, 5)]][0]}`, `${run.score} pts`, `Plant ${Math.min(run.q + 1, 6)} of 6`); }

// ───────── treasure items ─────────
export const items = {};
const SHAPES = {
  garland: (b) => { for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; b.ball('paint', Math.cos(a) * .2, .3 + Math.sin(a) * .24, 0, .045, i % 6 ? 0xfffbe8 : 0xffa927, 1, 1, 1, 8); } },
  book: (b) => { b.rbox('paint', 0, .1, 0, .34, .08, .44, 0x8a2f22, .015); b.box('paint', .01, .115, 0, .33, .05, .42, 0xfaf0d8); b.box('metal', 0, .18, 0, .12, .005, .16, 0xe3ab33); },
  compass: (b) => { b.add('metal', new THREE.CylinderGeometry(.17, .17, .06, 24), 0xe3ab33, mat4(0, .3, 0, Math.PI / 2)); b.add('paint', new THREE.CylinderGeometry(.14, .14, .064, 24), 0xfaf5e4, mat4(0, .3, 0, Math.PI / 2)); b.box('paint', 0, .3, .036, .02, .1, .006, 0xc2452d); b.box('paint', 0, .2, .036, .02, .1, .006, 0x24303a); b.add('metal', new THREE.TorusGeometry(.045, .012, 6, 14), 0xe3ab33, mat4(0, .51, 0)); },
  watch: (b) => { b.add('metal', new THREE.CylinderGeometry(.16, .16, .07, 24), 0xc9d2d8, mat4(0, .3, 0, Math.PI / 2)); b.add('paint', new THREE.CylinderGeometry(.13, .13, .074, 24), 0xffffff, mat4(0, .3, 0, Math.PI / 2)); b.box('paint', 0, .3, .04, .014, .1, .004, 0xd9402b); b.cyl('metal', 0, .46, 0, .03, .03, .07, 0xc9d2d8, 10); },
  marble: (b) => { b.ball('gloss', 0, .22, 0, .14, 0x2fa8e0, 1, 1, 1, 20); b.ball('gloss', .03, .25, .06, .09, 0xff8fb0, 1, 1, 1, 14); },
  lotus: (b) => { for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) b.add('metal', blade(.34 - r * .06, .16, .6, { seg: 3, flex: 0, c0: 0xffffff, c1: 0xffffff }), 0xffc93c, mat4(0, .1 + r * .03, 0, .95 - r * .33, i * .785 + r * .4)); b.ball('metal', 0, .18, 0, .07, 0xe39a1f); },
};
function buildItems(quests) { for (const q of quests) { const g = new THREE.Group(), b = new Builder(g); SHAPES[q.shape](b); b.build(); const h = new THREE.Mesh(new THREE.RingGeometry(.3, .42, 28), new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: .75, depthWrite: false })); h.rotation.x = -Math.PI / 2; h.position.y = .02; g.add(h); g.position.set(...q.at); g.visible = false; scene.add(g); items[q.id] = g; act({ x: q.at[0], y: q.at[1], z: q.at[2], r: 1.7, kind: 'item', label: `Pick up the ${q.item}`, when: () => X.G.quests[q.id] === 1, run: () => X.pickItem(q) }); } }

export function buildChallenges(s, api, quests) { scene = s; X = api; buildCourse(); buildPlants(); buildRace(); buildItems(quests); }
export function stepChallenges(dt, t) { stepCourse(dt, t); stepRace(dt); stepPlants(dt); for (const k in items) { const on = X.G.quests[k] === 1; items[k].visible = on; if (on) { items[k].rotation.y = t * 1.2; } } }
