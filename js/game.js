// Main loop: input, player physics, camera, interactions, objectives and menus.
import { THREE, World, U, M, FY, makeMaterials, loadImages, clamp, lerp, smooth, Builder, act, images, mat4 } from './engine.js';
import { CONFIG, INFO, ICONS, GIFT_NAMES, EMBLEM } from './config.js';
import { buildGarden, skyDome, SUN } from './garden.js';
import { buildHospital, floors, roofGroup, prizeModel } from './hospital.js';
import { makeCharacter } from './character.js';
import { sound } from './audio.js';
import { prizes, odds, totalWeight, spin, wheel, buildWheel, face, drawFace, savePrizes, resetPrizes, prizeAt } from './wheel.js';

const $ = (id) => document.getElementById(id), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const START = [0, 0, 42.5], RAD = .34, STEP = .38;
let renderer, scene, cam, sun, hero, mode = 'title', panel = null, talk = null, shadowR = 17;
const P = { x: START[0], y: 0, z: START[2], vx: 0, vy: 0, vz: 0, yaw: Math.PI, ground: true, vyRender: 0 };
const C = { yaw: 0, pitch: .3, dist: 6.2, want: 6.2, tx: 0, ty: 1.4, tz: 42.5, mouseT: -9 };
const G = { found: [], prizes: [], spins: CONFIG.freeSpins, done: new Set(), spots: new Set(), rooms: new Set(), t0: 0, time: 0, finished: false, extra: 0 };
const keys = new Set(), stick = { x: 0, y: 0, run: false }; let now = 0, focus = null, fl = -1, intro = null, trunk = null;

// ───────── boot ─────────
export async function boot(progress) {
  const step = async (p, t) => { progress(p, t); await new Promise((r) => setTimeout(r, 16)); };
  await step(.1, 'Loading lettering…'); await Promise.race([Promise.all([500, 700, 800].map((w) => document.fonts.load(`${w} 40px "Baloo Chettan 2"`))).catch(() => {}), new Promise((r) => setTimeout(r, 3500))]);
  await loadImages(); const em = CONFIG.logo && images.logo.src.startsWith('http') ? images.logo.src : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(EMBLEM); document.querySelectorAll('.emblem').forEach((e) => { e.style.backgroundImage = `url("${em}")`; });
  await step(.2, 'Mixing colours…');
  renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe2d8, 75, 330); cam = new THREE.PerspectiveCamera(55, 1, .12, 900);
  { const s = new THREE.Scene(); s.add(skyDome(false)); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, 0, .1, 1000).texture; pm.dispose(); }
  scene.add(new THREE.HemisphereLight(0xe6f0f6, 0xa89a62, 1.25)); sun = new THREE.DirectionalLight(0xffe2b0, 3.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; scene.add(sun, sun.target); setShadow(30);
  makeMaterials(); await step(.35, 'Planting coconut palms…'); buildGarden(scene);
  await step(.6, 'Building three floors…'); const top = buildHospital(scene); await step(.78, 'Painting the prize wheel…'); buildWheel(floors[2]);
  await step(.85, 'Welcoming the staff…'); people(); gifts(); setupActs(); effects(); lights();
  bind(); resize(); addEventListener('resize', resize); hudGifts(); hudGoal();
  await step(.95, 'Opening the doors…'); view(0); renderer.compile(scene, cam); renderer.render(scene, cam);
  progress(1, 'Ready'); $('title').hidden = false; document.body.classList.remove('loading'); $('load').classList.add('out'); setTimeout(() => { $('load').hidden = true; }, 700); wheel.idle = !reduced; if (reduced) U.uWind.value = .25;
  let last = performance.now(); const frame = (t) => { requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000); quality(t - last); last = t; if (!document.hidden && !(window.PVA && window.PVA.manual)) { sim(dt); renderer.render(scene, cam); } }; requestAnimationFrame(frame);
  window.PVA = { P, C, G, World, U, sim, support, keys, prizes, wheel, prizeAt, get mode() { return mode; }, get panel() { return panel; }, get focus() { return focus; }, hero, renderer, render: () => renderer.render(scene, cam) }; // handy in the console and for automated tests
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6) * Q.k); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 68 : 55; cam.updateProjectionMatrix(); for (const m of World.emitters) m.uniforms.R.value = h * renderer.getPixelRatio() * .95; const c = $('confetti'); c.width = w; c.height = h; }
const Q = { k: 1, a: 16, n: 0 }; // adaptive resolution keeps slow computers playable
function quality(ms) { if (ms > 250 || mode === 'title') return; Q.a += (ms - Q.a) * .04; if (++Q.n < 90) return; if (Q.a > 25 && Q.k > .55) { Q.k -= .15; Q.n = 0; Q.a = 18; resize(); } else if (Q.a > 34 && Q.k <= .56 && renderer.shadowMap.enabled && sun.castShadow) { sun.castShadow = false; Q.n = 0; } }
function setShadow(r) { if (r === shadowR) return; shadowR = r; const s = sun.shadow.camera; s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 130; s.updateProjectionMatrix(); }

// ───────── people ─────────
const NOTE = 'A physician can tell you what suits you.';
const CAST = [
  { name: 'Receptionist', id: 'recep', look: { wear: 'sari', hairdo: 'bun', top: 0x1f7a4d, bottom: 0xfbf1d8, trim: 0xe3ab33, skin: 0xc68a5b, scale: .95 }, at: [0, FY[0], -4.6, 0], r: 3.2, say: { start: ['Welcome to PVA Ayurvedic Hospital! Explore our hospital and discover the world of Ayurveda.', [['Tell me about PVA', 'about'], ['Do you have a gift for me?', 'gift'], ['Thank you', null]]], about: ['We are in Kannur, Kerala. Treatment rooms are on the first floor. The wellness and game zone is on the second.', [['Where are the stairs?', 'stairs'], ['Do you have a gift for me?', 'gift']]], stairs: ['Walk to the back right corner of this hall. The staircase is just past the courtyard.', [['Do you have a gift for me?', 'gift'], ['Thank you', null]]], gift: ['!welcome', [['Thank you!', null]]] } },
  { name: 'Registration staff', look: { wear: 'scrubs', hairdo: 'bun', top: 0x2f8f8a, bottom: 0x2f8f8a, trim: 0xffffff, skin: 0xb9764a, scale: .95 }, at: [13, FY[0], 7.4, Math.PI], r: 3, say: { start: ['Hello! This is patient registration. In the real hospital, your visit begins here.', [['What comes next?', 'next'], ['Thank you', null]]], next: ['A physician sees you first, in the consultation room on the first floor.', [['Good to know', null]]] } },
  { name: 'Ayurvedic doctor', look: { wear: 'coat', top: 0xf7f7f2, skin: 0xa9683f, glasses: 1, stache: 1 }, at: [-13, FY[1], 9.4, Math.PI], r: 3.2, say: { start: ['Welcome! Ayurveda focuses on supporting overall wellness through traditional approaches.', [['What is Panchakarma?', 'pk'], ['What are doshas?', 'do'], ['Thank you, doctor', null]]], pk: ['It is a group of five classical therapies, done in stages under supervision. ' + NOTE, [['What are doshas?', 'do'], ['Thank you, doctor', null]]], do: ['Vata, Pitta and Kapha: three qualities that Ayurveda uses to describe the body.', [['Thank you, doctor', null]]] } },
  { name: 'Therapist', look: { wear: 'scrubs', top: 0x6da34d, bottom: 0xf4ead2, trim: 0xe3ab33, skin: 0xb9764a }, at: [-10, FY[1], -2.4, 0], path: [[-14, -2.2], [-4, -2.2], [3, -2.4], [-4, -2]], r: 2.3, say: { start: ['Namaskaram! The rooms along this corridor are open. Try the doors.', [['Any hidden gifts here?', 'g'], ['Thank you', null]]], g: ['I saw boxes behind the treatment tables. Check the staircase landings too!', [['Great tip!', null]]] } },
  { name: 'Wellness guide', look: { wear: 'sari', hairdo: 'bun', top: 0xb8412a, bottom: 0xf0c65a, trim: 0x8a2a1c, skin: 0xc68a5b, scale: .95 }, at: [4.6, FY[2], 3.4, .4], r: 2.4, say: { start: ['You found the wellness and game zone! Step up to the big wheel and press E to play.', [['How do I get more spins?', 's'], ['I will try it', null]]], s: ['You start with one spin. Every four gift boxes you find give you one more.', [['Off to find more!', null]]] } },
  { name: 'Visitor', look: { wear: 'mundu', top: 0x3f77a8, bottom: 0xfbf5e4, trim: 0xe3ab33, skin: 0x9c5f39, stache: 1 }, at: [6, 0, 36, 2], path: [[9.300, 36], [9.300, 24.6], [-9.3, 24.6], [-9.3, 36]], r: 2.3, say: { start: ['Lovely garden, isn\'t it? The herb beds are on the left, the pavilion is on the right.', [['Thanks!', null]]] } },
  { name: 'Visitor', look: { wear: 'kurta', hairdo: 'bun', top: 0xc2578a, bottom: 0xf4ead2, trim: 0xffe08a, skin: 0xc68a5b, scale: .94 }, at: [-10, FY[0], 3, 0], path: [[-4.5, 3.4], [-4.5, 9], [3.2, 9.6], [3.2, 3.6]], r: 2.3, say: { start: ['I am waiting for a friend. Have you seen the tulsi courtyard behind reception?', [['I will take a look', null]]] } },
  { name: 'Gardener', look: { wear: 'shirt', top: 0xd98c3a, bottom: 0x6b5a3a, trim: 0xd98c3a, skin: 0x8a5230 }, at: [-28.7, 0, 27.4, Math.PI], path: [[-34.6, 27.2], [-23.4, 27.2]], r: 2.3, say: { start: ['These beds grow tulsi, aloe vera, brahmi and ashwagandha. Read the signs to learn more.', [['Did you see a gift box?', 'g'], ['Thank you', null]]], g: ['Look between the herb beds!', [['Thanks!', null]]] } },
];
function people() {
  hero = makeCharacter({ wear: 'kurta', top: 0x1f8a5a, trim: 0xf0b93a, bottom: 0xf6ecd4, skin: 0xb9764a, shoe: 0x6b3b1e, pack: 1 }); scene.add(hero.root);
  for (const n of CAST) { const a = makeCharacter(n.look); a.root.position.set(n.at[0], n.at[1], n.at[2]); a.root.rotation.y = n.at[3]; scene.add(a.root); Object.assign(n, { a, x: n.at[0], y: n.at[1], z: n.at[2], yaw: n.at[3], home: n.at[3], i: 0, wait: 0 }); World.npcs.push(n); act({ npc: n, r: n.r, label: `Talk to the ${n.name.toLowerCase()}` }); }
}
const turn = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
function stepNpcs(dt) {
  for (const n of World.npcs) { const dx = P.x - n.x, dz = P.z - n.z, d = Math.hypot(dx, dz), near = d < 2.4 && Math.abs(P.y - n.y) < 1.5, k = 1 - Math.exp(-7 * dt); let sp = 0;
    if (near || (talk && talk.n === n)) n.yaw = turn(n.yaw, Math.atan2(dx, dz), k); else if (n.path) { if (n.wait > 0) n.wait -= dt; else { const [tx, tz] = n.path[n.i], ex = tx - n.x, ez = tz - n.z, e = Math.hypot(ex, ez); if (e < .15) { n.i = (n.i + 1) % n.path.length; n.wait = 1.5 + Math.random() * 2.5; } else { sp = 1.05; n.yaw = turn(n.yaw, Math.atan2(ex, ez), k); n.x += ex / e * sp * dt; n.z += ez / e * sp * dt; } } } else n.yaw = turn(n.yaw, n.home, k);
    n.a.speed = sp; n.a.root.position.set(n.x, n.y, n.z); n.a.root.rotation.y = n.yaw; n.a.root.visible = !inside || n.y <= FY[viewFloor] + .2; if (Math.hypot(n.x - cam.position.x, n.z - cam.position.z) < 45) n.a.update(dt, now); }
}
// ───────── gifts ─────────
const RIB = [0xe3ab33, 0xfff6dd, 0xffd45e], BOX = [0xc2452d, 0x1f7a4d, 0x1c6f8c, 0x8a3b78, 0xe2703a];
function gifts() {
  World.gifts.forEach((g, i) => { const root = new THREE.Group(), body = new THREE.Group(), lid = new THREE.Group(); root.position.set(g.x, g.y, g.z); root.add(body, lid); const c = BOX[i % 5], r = RIB[i % 3]; let b = new Builder(body); b.rbox('paint', 0, 0, 0, .44, .34, .44, c, .03); b.box('gloss', 0, .001, 0, .09, .342, .448, r); b.box('gloss', 0, .001, 0, .448, .342, .09, r); b.build();
    b = new Builder(lid); b.rbox('paint', 0, 0, 0, .5, .1, .5, c, .025); b.box('gloss', 0, .001, 0, .1, .102, .508, r); b.box('gloss', 0, .001, 0, .508, .102, .1, r); for (const s of [-1, 1]) b.add('gloss', new THREE.TorusGeometry(.075, .024, 8, 16), r, mat4(s * .075, .16, 0, 0, .5 * s, s * -.55)); b.ball('gloss', 0, .13, 0, .035, r); b.build(); lid.position.y = .34;
    const glow = new THREE.Mesh(new THREE.RingGeometry(.4, .56, 32), new THREE.MeshBasicMaterial({ color: 0xffd45e, transparent: true, opacity: .7, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = .03; root.add(glow); scene.add(root); Object.assign(g, { root, body, lid, glow, i, got: false, k: 0 }); act({ x: g.x, y: g.y, z: g.z, r: 1.7, gift: g, label: 'Collect the gift box' }); });
}
function stepGifts(dt) {
  for (const g of World.gifts) { if (g.k >= 1.5) continue; g.root.visible = !inside || g.y <= FY[viewFloor] + 3; if (!g.got) { const b = reduced ? 0 : Math.abs(Math.sin(now * 2 + g.i)) * .09; g.body.position.y = .06 + b; g.lid.position.y = .4 + b; g.body.rotation.y = g.lid.rotation.y = now * .5 + g.i; g.glow.scale.setScalar(1 + Math.sin(now * 3 + g.i) * .1); }
    else { g.k += dt; const t = g.k; g.glow.visible = false; g.lid.position.y += dt * 2.4 * Math.max(0, 1 - t); g.lid.rotation.x += dt * 5; const s = t < .25 ? 1 + t * 1.2 : Math.max(.001, 1.3 * (1 - smooth(.55, 1.2, t))); g.body.scale.setScalar(s); g.lid.scale.setScalar(s); const m = smooth(.5, 1.2, t); g.root.position.set(lerp(g.x, P.x, m), g.y + smooth(0, .4, t) * .5 + m * .6, lerp(g.z, P.z, m)); if (t >= 1.5) scene.remove(g.root); } }
}
function collect(g) { if (g.got) return; g.got = true; act.off = g; World.acts = World.acts.filter((a) => a.gift !== g); hero.reach = .7; sound.gift(); burst(g.x, g.y + .6, g.z, 50); G.found.push(GIFT_NAMES[g.i % GIFT_NAMES.length]); hudGifts(); toast(`${GIFT_NAMES[g.i % GIFT_NAMES.length]} added to your inventory`); extraSpin(); }
function extraSpin() { const e = Math.floor(G.found.length / CONFIG.giftsPerExtraSpin); if (e > G.extra) { G.spins += e - G.extra; G.extra = e; setTimeout(() => toast('Bonus! You earned one more spin'), 2300); } }
// ───────── effects ─────────
let conf, cp = [], ci = 0; const cd = [];
function effects() { conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.075, .11), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 260); conf.frustumCulled = false; const o = new THREE.Matrix4().makeScale(0, 0, 0), c = new THREE.Color(); for (let i = 0; i < 260; i++) { conf.setMatrixAt(i, o); conf.setColorAt(i, c.set([0xffd45e, 0xc2452d, 0x3fa06a, 0x4aa8d8, 0xff8fb0, 0xffffff][i % 6])); cp.push({ l: 0 }); } scene.add(conf);
  trunk = new THREE.Group(); trunk.position.copy(World.rewardSpot); floors[2].add(trunk); }
function burst(x, y, z, n) { if (reduced) n = Math.min(n, 12); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 1 + Math.random() * 2.4; Object.assign(cp[ci], { x, y, z, vx: Math.cos(a) * s, vy: 2.5 + Math.random() * 3.6, vz: Math.sin(a) * s, l: 2.2 + Math.random(), r: Math.random() * 6 }); ci = (ci + 1) % cp.length; } }
const co = new THREE.Object3D();
function stepConfetti(dt) { let any = false; cp.forEach((p, i) => { if (p.l <= 0) return; any = true; p.l -= dt; p.vy -= 6 * dt; p.vx *= 1 - dt; p.vz *= 1 - dt; p.vy = Math.max(p.vy, -1.5); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; co.position.set(p.x, p.y, p.z); co.rotation.set(p.r + now * 7, p.r * 2 + now * 5, 0); co.scale.setScalar(p.l > 0 ? Math.min(1, p.l * 2) : 0); co.updateMatrix(); conf.setMatrixAt(i, co.matrix); }); if (any) conf.instanceMatrix.needsUpdate = true; }
let c2 = [], c2on = false; function domConfetti() { if (reduced) return; const w = innerWidth; for (let i = 0; i < 170; i++) c2.push({ x: Math.random() * w, y: -20 - Math.random() * innerHeight * .7, v: 130 + Math.random() * 190, s: 6 + Math.random() * 8, r: Math.random() * 6, c: ['#ffd45e', '#c2452d', '#3fa06a', '#4aa8d8', '#ff8fb0', '#fff'][i % 6] }); c2on = true; }
function stepDom(dt) { if (!c2on) return; const c = $('confetti'), x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); c2 = c2.filter((p) => p.y < c.height + 20); for (const p of c2) { p.y += p.v * dt; p.r += dt * 5; x.save(); x.translate(p.x + Math.sin(p.r) * 14, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66 * Math.cos(p.r * 1.7)); x.restore(); } if (!c2.length) c2on = false; }
const pool = []; function lights() { for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffc67a, 0, 9, 1.8); scene.add(l); pool.push(l); } }
let lt = 0; function stepLights(dt) { lt -= dt; if (lt > 0) return; lt = .3; const s = inside ? World.lamps.filter((p) => Math.abs(p.y - P.y - 2.5) < 2).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)) : []; pool.forEach((l, i) => { if (s[i]) { l.position.copy(s[i]); l.intensity = 9; } else l.intensity = 0; }); }

// ───────── physics ─────────
const hY = (s, z) => s.disc ? s.y : s.y + (s.y1 - s.y) * clamp((z - s.z0) / (s.z1 - s.z0), 0, 1);
function support(x, z, y) { let b = -50; for (const s of World.surfs) { if (s.disc ? Math.hypot(x - s.x, z - s.z) > s.r : x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue; const h = hY(s, z); if (h <= y + STEP && h > b) b = h; } for (const o of World.boxes) if (o.on && x > o.x0 - .1 && x < o.x1 + .1 && z > o.z0 - .1 && z < o.z1 + .1 && o.y1 <= y + STEP && o.y1 > b) b = o.y1; return b; }
function pushOut() {
  for (let it = 0; it < 3; it++) { let hit = false; for (const o of World.boxes) { if (!o.on || P.y + STEP >= o.y1 || P.y + 1.65 <= o.y0) continue; if (P.x < o.x0 - RAD || P.x > o.x1 + RAD || P.z < o.z0 - RAD || P.z > o.z1 + RAD) continue; const cx = clamp(P.x, o.x0, o.x1), cz = clamp(P.z, o.z0, o.z1); let dx = P.x - cx, dz = P.z - cz; const d = Math.hypot(dx, dz);
      if (d >= RAD) continue; hit = true; if (d > 1e-5) { P.x = cx + dx / d * RAD; P.z = cz + dz / d * RAD; dx /= d; dz /= d; } else { const e = [P.x - o.x0, o.x1 - P.x, P.z - o.z0, o.z1 - P.z], m = e.indexOf(Math.min(...e)); dx = dz = 0; if (m === 0) { P.x = o.x0 - RAD; dx = -1; } else if (m === 1) { P.x = o.x1 + RAD; dx = 1; } else if (m === 2) { P.z = o.z0 - RAD; dz = -1; } else { P.z = o.z1 + RAD; dz = 1; } }
      const v = P.vx * dx + P.vz * dz; if (v < 0) { P.vx -= v * dx; P.vz -= v * dz; } } if (!hit) break; }
  for (const n of World.npcs) { if (Math.abs(n.y - P.y) > 1.5) continue; const dx = P.x - n.x, dz = P.z - n.z, d = Math.hypot(dx, dz); if (d < .62 && d > 1e-4) { P.x = n.x + dx / d * .62; P.z = n.z + dz / d * .62; } }
}
function move(dt) {
  let mx = 0, mz = 0; const on = mode === 'play'; if (on) { const k = (...a) => a.some((e) => keys.has(e)); mz = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0); mx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0); if (stick.x || stick.y) { mx = stick.x; mz = -stick.y; } }
  const L = Math.hypot(mx, mz), run = on && (keys.has('ShiftLeft') || keys.has('ShiftRight') || stick.run); const sp = L ? (run ? 6.3 : 2.9) * Math.min(1, L) : 0; const s = Math.sin(C.yaw), c = Math.cos(C.yaw), wx = L ? (-s * mz + c * mx) / L * sp : 0, wz = L ? (-c * mz - s * mx) / L * sp : 0; const k = 1 - Math.exp(-(P.ground ? 13 : 4) * dt); P.vx += (wx - P.vx) * k; P.vz += (wz - P.vz) * k;
  if (on && L && Math.abs(mx) > .2 && mz >= -.1 && now - C.mouseT > 1.2) C.yaw -= mx / L * dt * (run ? 1.25 : .85); // camera eases round behind you when steering by keyboard
  if (L) P.yaw = turn(P.yaw, Math.atan2(wx, wz), 1 - Math.exp(-12 * dt));
  const n = Math.max(1, Math.ceil(dt / .009)), h = dt / n; for (let i = 0; i < n; i++) { P.x += P.vx * h; P.z += P.vz * h; pushOut(); const was = P.y; if (!P.ground) { P.vy -= 15 * h; P.y += P.vy * h; } const f = support(P.x, P.z, Math.max(P.y, was)); if (P.ground) { if (f >= P.y - .5) P.y = f; else { P.ground = false; P.vy = 0; } } else if (P.vy <= 0 && P.y <= f) { P.y = f; P.ground = true; if (P.vy < -3) sound.land(); P.vy = 0; } }
  if (P.y < -20) respawn();
  P.vyRender += (P.y - P.vyRender) * (1 - Math.exp(-(P.ground ? 18 : 60) * dt)); hero.speed = Math.hypot(P.vx, P.vz); hero.air = !P.ground; hero.vy = P.vy; hero.root.position.set(P.x, P.vyRender, P.z); hero.root.rotation.y = P.yaw; hero.update(dt, now); if (hero.step) sound.step(hero.speed > 4, P.y > .2);
}
function jump() { if (mode === 'play' && P.ground) { P.vy = 5.6; P.y += .02; P.ground = false; sound.jump(); } }
function respawn() { Object.assign(P, { x: START[0], y: 0, z: START[2], vx: 0, vy: 0, vz: 0, yaw: Math.PI, ground: true, vyRender: 0 }); C.yaw = 0; C.pitch = .3; C.tx = P.x; C.tz = P.z; C.ty = 1.4; }

// ───────── camera and cutaway ─────────
let inside = false, viewFloor = 0;
const inBox = (x, y, z) => Math.abs(x) < 18.4 && z > -12.4 && z < 15.5 && y > .3;
function view(dt) {
  inside = mode !== 'title' && !(intro && intro.t < 1) && inBox(P.x, P.y, P.z); viewFloor = P.y > FY[2] - 2.4 ? 2 : P.y > FY[1] - 2.4 ? 1 : 0;
  const cut = inside ? FY[viewFloor] + 4.19 : 22; U.uCutY.value = dt ? lerp(U.uCutY.value, cut, 1 - Math.exp(-7 * dt)) : cut; if (Math.abs(U.uCutY.value - cut) < .03) U.uCutY.value = cut; floors.forEach((f, i) => { f.visible = U.uCutY.value > FY[i] - .29; }); roofGroup.visible = U.uCutY.value > FY[2] + 4.25;
  if (mode === 'title') { const a = reduced ? .5 : .42 + Math.sin(now * .09) * .42; cam.position.set(Math.sin(a) * 35, 7.5 + Math.sin(now * .13), Math.cos(a) * 35 + 3); cam.lookAt(0, 7.8, 2); if (cam.aspect < 1) { cam.position.multiplyScalar(1.5); cam.lookAt(0, 6, 2); } sun.target.position.set(0, 4, 8); setShadow(34); U.uHole.value = 0; }
  else {
    const k = 1 - Math.exp(-14 * dt); C.tx = lerp(C.tx, P.x, k); C.tz = lerp(C.tz, P.z, k); C.ty = lerp(C.ty, P.vyRender + 1.42, 1 - Math.exp(-9 * dt)); C.pitch = clamp(C.pitch, -.12, 1.25); const pt = inside ? Math.max(C.pitch, .2) : C.pitch;
    const dx = Math.sin(C.yaw) * Math.cos(pt), dy = Math.sin(pt), dz = Math.cos(C.yaw) * Math.cos(pt); let d = C.want; if (!inside) { for (const [B, m] of [[[-18.6, 18.6, 0, 14, -12.6, 12.5], .35]]) { const h = rayBox(C.tx, C.ty, C.tz, dx, dy, dz, B); if (h > 0) d = Math.min(d, Math.max(1.1, h - m)); } if (dy < 0) d = Math.min(d, (C.ty - .25) / -dy); }
    C.dist = lerp(C.dist, d, 1 - Math.exp(-(d < C.dist ? 22 : 4) * dt)); const px = C.tx + dx * C.dist, pz = C.tz + dz * C.dist; let py = C.ty + dy * C.dist; py = Math.max(py, inside ? FY[viewFloor] - (P.y < FY[viewFloor] - .3 ? 2 : 0) + .4 : .3);
    if (intro) { intro.t = Math.min(1, intro.t + dt / 2.6); const e = smooth(0, 1, intro.t); cam.position.set(lerp(intro.p.x, px, e), lerp(intro.p.y, py, e) + Math.sin(e * Math.PI) * 3, lerp(intro.p.z, pz, e)); cam.lookAt(lerp(0, C.tx, e), lerp(7.8, C.ty, e), lerp(2, C.tz, e)); if (intro.t >= 1) { intro = null; mode = 'play'; toast('Follow the gold marker'); } }
    else { cam.position.set(px, py, pz); cam.lookAt(C.tx, C.ty, C.tz); }
    U.uHole.value = lerp(U.uHole.value, intro ? 0 : inside ? 2.7 : 1.3, 1 - Math.exp(-6 * dt)); U.uPlayer.value.set(P.x, P.vyRender + 1.0, P.z); U.uFeet.value = P.vyRender; sun.target.position.set(P.x, P.vyRender, P.z); setShadow(inside ? 19 : 30);
  }
  const q = sun.target.position, tx = shadowR * 2 / 1024; q.x = Math.round(q.x / tx) * tx; q.z = Math.round(q.z / tx) * tx; sun.position.copy(q).addScaledVector(SUN, 60);
}
function rayBox(ox, oy, oz, dx, dy, dz, b) { let a = -1e9, c = 1e9; for (const [o, d, lo, hi] of [[ox, dx, b[0], b[1]], [oy, dy, b[2], b[3]], [oz, dz, b[4], b[5]]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return -1; continue; } let p = (lo - o) / d, q = (hi - o) / d; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); c = Math.min(c, q); } return a <= c && a > 0 ? a : -1; }

// ───────── interactions ─────────
function setupActs() { const w = World.wheelFront; act({ x: w.x, y: w.y, z: w.z, r: 2.5, label: 'Play Spin & Win', kind: 'wheel' }); }
function findFocus() {
  focus = null; if (mode !== 'play') return; let best = 1e9; const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
  for (const a of World.acts) { const o = a.npc || a, dx = o.x - P.x, dz = o.z - P.z, d = Math.hypot(dx, dz); if (d > a.r || Math.abs(o.y - P.y) > 1.3) continue; const s = d - (d > .01 ? (dx * fx + dz * fz) / d : 1) * .7 - (a.gift ? .5 : 0) + (a.door && a.door.open ? 1.2 : 0); if (s < best) { best = s; focus = a; } }
}
function interact() {
  if (mode !== 'play' || !focus) return; const a = focus, o = a.npc || a; if (!a.door) P.yaw = Math.atan2(o.x - P.x, o.z - P.z);
  if (a.gift) collect(a.gift); else if (a.door) { const d = a.door; d.open = !d.open; hero.reach = .3; sound.door(); } else if (a.npc) startTalk(a.npc); else if (a.info) openInfo(a.info); else if (a.kind === 'wheel') open('spin'); else if (a.kind === 'lamp') { a.flame.visible = !a.flame.visible; hero.reach = .5; sound.bell(); } else if (a.kind === 'bell') { a.run(); hero.reach = .3; sound.bell(); }
}
function stepDoors(dt) { for (const d of World.doors) { d.k = lerp(d.k, d.open ? 1 : 0, 1 - Math.exp(-5 * dt)); d.leaves.forEach(([p, r, s]) => { p.rotation.y = r + d.dir * s * d.k * 1.65; }); const want = !d.open && d.k < .25; if (want && !d.c.on) { const c = d.c, m = RAD + .05; if (!(P.x > c.x0 - m && P.x < c.x1 + m && P.z > c.z0 - m && P.z < c.z1 + m && Math.abs(P.y - c.y0) < 2)) c.on = true; } else if (!want) d.c.on = false; } }
function startTalk(n) { mode = 'talk'; talk = { n }; keys.clear(); unlock(); line('start'); if (n.id === 'recep') goal(2); }
function line(k) { let [t, opts] = talk.n.say[k]; if (t === '!welcome') { if (!G.welcome) { G.welcome = true; t = 'Of course! Here is your welcome gift: a PVA welcome kit.'; G.found.push('PVA welcome kit'); hudGifts(); sound.gift(); burst(P.x, P.y + 1.6, P.z, 40); toast('PVA welcome kit added to your inventory'); extraSpin(); } else t = 'You already have your welcome gift. More boxes are hidden on every floor and in the garden!'; }
  talk.n.a.talk = 3; sound.talk(); $('tname').textContent = talk.n.name; $('ttext').textContent = t; $('topts').replaceChildren(...opts.map(([l, to], i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? '' : ' gold'); b.textContent = l; b.onclick = () => (to ? line(to) : endTalk()); return b; })); $('talk').hidden = false; $('topts').firstChild.focus({ preventScroll: true }); }
function endTalk() { $('talk').hidden = true; talk = null; mode = 'play'; $('view').focus(); }
function openInfo(k) { const f = INFO[k]; $('ihead').textContent = f.title; $('ibody').replaceChildren(...f.text.map((t) => { const p = document.createElement('p'); p.textContent = t; return p; })); $('inote').textContent = f.note || ''; $('inote').hidden = !f.note; open('info'); }

// ───────── panels ─────────
let back = null;
function open(id, from) { if (panel) $('p-' + panel).hidden = true; back = from || null; panel = id; if (mode !== 'title') mode = 'ui'; keys.clear(); stickOff(); unlock(); if (id === 'inv') fillInv(); if (id === 'spin') { wheel.idle = false; fillSpin(); } if (id === 'setup') fillSetup(); $('veil').hidden = false; const p = $('p-' + id); p.hidden = false; (p.querySelector('.btn.gold:not(:disabled)') || p.querySelector('button')).focus({ preventScroll: true }); }
function close() { if (!panel || (panel === 'spin' && wheel.spinning) || panel === 'win') return; $('p-' + panel).hidden = true; const b = back; panel = null; back = null; if (b) return open(b); $('veil').hidden = true; if (mode === 'ui') mode = 'play'; $('view').focus(); }
const pic = (k) => { const d = document.createElement('div'); d.className = 'pic'; d.innerHTML = ICONS[k]; return d; };
function fillInv() { const N = World.gifts.length + 1; $('invsum').textContent = `${G.found.length} of ${N} gifts found. Spins left: ${G.spins}.`; const L = []; for (const w of G.prizes) { const d = document.createElement('div'); d.className = 'it prize'; const s = document.createElement('small'); s.textContent = w.code; d.append(pic(w.id), w.name, s); L.push(d); } for (const f of G.found) { const d = document.createElement('div'); d.className = 'it'; d.append(pic('gift'), f); L.push(d); } for (let i = G.found.length; i < N; i++) { const d = document.createElement('div'); d.className = 'it no'; d.append(pic('gift'), 'Not found yet'); L.push(d); } $('invgrid').replaceChildren(...L); }
const pct = (p) => (p.stock > 0 ? +(odds(p) * 100).toFixed(1) + '%' : 'Out of stock');
function fillSpin() { $('wface').getContext('2d').clearRect(0, 0, 1024, 1024); $('wface').getContext('2d').drawImage(face, 0, 0); $('wface').style.transform = `rotate(${wheel.angle}rad)`; $('odds').replaceChildren(...prizes.map((p) => { const d = document.createElement('div'), i = document.createElement('i'), b = document.createElement('b'), s = document.createElement('span'); d.className = 'od' + (p.stock > 0 && odds(p) ? '' : ' out'); i.style.background = p.color; s.textContent = p.name; b.textContent = pct(p); d.append(i, s, b); return d; }));
  const none = !totalWeight(); $('spinleft').textContent = none ? 'All prizes are out of stock.' : G.spins ? `Spins left: ${G.spins}. Your chances:` : `No spins left. Find ${CONFIG.giftsPerExtraSpin - G.found.length % CONFIG.giftsPerExtraSpin} more gift boxes to earn one.`; $('spinbtn').disabled = none || !G.spins; $('spinclose').disabled = false; }
async function doSpin() { if (wheel.spinning || !G.spins || !totalWeight()) return; G.spins--; $('spinbtn').disabled = $('spinclose').disabled = true; $('spinleft').textContent = 'Round and round it goes…'; let fk = 0; goal(7);
  const w = await spin({ reduced, instant: window.PVA.fast, onTick: (v) => { sound.tick(v); fk = -24; }, onFrame: (a) => { $('wface').style.transform = `rotate(${a}rad)`; fk *= .8; $('ptr').style.transform = `translateX(-50%) rotate(${fk}deg)`; } });
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(8)); const code = 'PVA-' + [...r].map((e, i) => (i === 4 ? '-' : '') + A[e % A.length]).join(''); G.pending = { id: w.id, name: w.name, code }; await new Promise((r2) => setTimeout(r2, window.PVA.fast ? 0 : 550));
  $('wicon').innerHTML = ICONS[w.id]; $('wicon').style.background = w.color; $('wname').textContent = (/^PVA/.test(w.name) ? 'a ' : /^[aeiou]/i.test(w.name) ? 'an ' : 'a ') + w.name; $('wcode').textContent = code; open('win'); sound.win(); domConfetti(); hero.cheer = 5; burst(P.x, P.y + 2.2, P.z, 120); }
function claim() { if (!G.pending) return; const w = G.pending; G.pending = null; G.prizes.push(w); $('p-win').hidden = true; $('veil').hidden = true; panel = null; mode = 'play'; $('view').focus(); sound.gift(); hero.cheer = 3; hudGifts(); toast(`${w.name} is in your inventory`); while (trunk.children.length) { const c = trunk.children[0]; c.geometry.dispose(); trunk.remove(c); } const b = new Builder(trunk); prizeModel(b, w.id, 0, 0, 0); b.build(); trunk.scale.setScalar(1.3); burst(World.rewardSpot.x, World.rewardSpot.y + .5, World.rewardSpot.z, 60); goal(8); }
function fillSetup() { const h = document.createElement('div'); h.className = 'set hd'; ['', 'Prize', 'Weight', 'Stock', 'Odds'].forEach((t) => { const s = document.createElement('span'); s.textContent = t; h.append(s); }); $('setrows').replaceChildren(h, ...prizes.map((p, i) => { const d = document.createElement('div'); d.className = 'set'; const c = document.createElement('i'); c.style.background = p.color; const mk = (k, t) => { const e = document.createElement('input'); e.id = `set-${k}-${i}`; e.type = t; e.value = p[k]; e.setAttribute('aria-label', `${k} of ${p.name}`); if (t === 'number') { e.min = 0; e.max = 9999; e.step = k === 'stock' ? 1 : 'any'; } else e.maxLength = 40; return e; }; const o = document.createElement('b'); o.textContent = p.stock > 0 ? pct(p) : '0%'; d.append(c, mk('name', 'text'), mk('weight', 'number'), mk('stock', 'number'), o); return d; })); }
function saveSetup() { prizes.forEach((p, i) => { p.name = $(`set-name-${i}`).value.trim() || p.name; p.weight = clamp(+$(`set-weight-${i}`).value || 0, 0, 9999); p.stock = clamp(Math.floor(+$(`set-stock-${i}`).value || 0), 0, 9999); }); savePrizes(); drawFace(); fillSetup(); toast('Prizes saved'); }

// ───────── objectives ─────────
const GOALS = [['Explore the garden', () => `${G.spots.size}/3 places`], ['Enter the hospital'], ['Talk to the receptionist'], ['Climb to the first floor'], ['Discover three treatment rooms', () => `${Math.min(3, G.rooms.size)}/3 rooms`], ['Reach the second floor'], ['Find the Spin & Win wheel'], ['Spin the wheel'], ['Claim your reward']];
const SPOTS = [['fountain', 0, 30, 8.6, 0, 37.8], ['herbs', -28.7, 21, 8, -23.4, 21], ['pavilion', 28, 21, 4.6, 26, 21]];
const cur = () => GOALS.findIndex((_, i) => !G.done.has(i));
function goal(i) { if (G.done.has(i)) return; G.done.add(i); sound.goal(); hudGoal(); $('goal').classList.remove('pop'); void $('goal').offsetWidth; $('goal').classList.add('pop'); if (G.done.size === GOALS.length && !G.finished) { G.finished = true; hero.cheer = 6; setTimeout(finish, window.PVA.fast ? 0 : 2600); } }
function finish() { if (mode !== 'play') return setTimeout(finish, 800); const s = Math.round(G.time); $('dtime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; $('dgifts').textContent = `${G.found.length}/${World.gifts.length + 1}`; $('dprizes').textContent = G.prizes.length; $('dicon').innerHTML = ICONS.star; hero.cheer = 6; sound.win(); domConfetti(); burst(P.x, P.y + 2.2, P.z, 140); open('done'); }
function hudGoal() { const i = cur(); $('arc').style.strokeDasharray = `${G.done.size} 9`; if (i < 0) { $('gnum').textContent = '9'; $('gstep').textContent = 'All objectives complete'; const l = World.gifts.length + 1 - G.found.length; $('gtext').textContent = l ? `Find the last ${l} gifts` : 'You found everything!'; return; } $('gnum').textContent = i + 1; $('gstep').textContent = `Objective ${i + 1} of 9` + (GOALS[i][1] ? `, ${GOALS[i][1]()}` : ''); $('gtext').textContent = GOALS[i][0]; }
function hudGifts() { $('gcount').textContent = `${G.found.length}/${World.gifts.length + 1}`; if (G.finished) hudGoal(); }
let rm = null;
function where() {
  const f = inside ? viewFloor : -1; let name = null; if (inside) { const flat = Math.abs(P.y - FY[f]) < 1.2; const r = flat && World.rooms.find((q) => q.floor === f && P.x > q.x0 && P.x < q.x1 && P.z > q.z0 && P.z < q.z1); name = P.x > 11 && P.z < -4.2 ? 'Staircase' : r ? r.name : 'Staircase'; if (r && r.treat && name !== 'Staircase' && !G.rooms.has(r.name)) { G.rooms.add(r.name); hudGoal(); if (G.rooms.size >= 3) goal(4); }
    if (P.z < 11.6 && f === 0) goal(1); if (f === 1 && flat) goal(3); if (f === 2 && flat) { goal(5); if (Math.hypot(P.x, P.z) < 5.6) goal(6); } }
  else { name = P.z < -12 ? 'Rear garden' : 'Front garden'; for (const [k, x, z, r] of SPOTS) if (Math.hypot(P.x - x, P.z - z) < r) { name = { fountain: 'Fountain', herbs: 'Herb garden', pavilion: 'Garden pavilion' }[k]; if (!G.spots.has(k)) { G.spots.add(k); toast(`${name} discovered`); hudGoal(); if (G.spots.size === 3) goal(0); } } if (P.z > 41) name = 'Main gate'; }
  if (f !== fl || name !== rm) { fl = f; rm = name; $('floor').textContent = ['Garden', 'Ground floor', 'First floor', 'Second floor'][f + 1]; $('room').textContent = name; }
}
function target() { // where the marker points: the goal itself, or the next door or stair on the way
  const i = cur(); let t; if (i === 0) { t = SPOTS.filter((s) => !G.spots.has(s[0])).map((s) => [s[4], 0, s[5], -1]).sort((a, b) => Math.hypot(a[0] - P.x, a[2] - P.z) - Math.hypot(b[0] - P.x, b[2] - P.z))[0]; } else if (i === 1) t = [0, FY[0], 11, 0]; else if (i === 2) t = [0, FY[0], -3.5, 0]; else if (i === 3) t = [16.2, FY[1], -3.4, 1]; else if (i === 4) { t = World.rooms.filter((r) => r.treat && !G.rooms.has(r.name)).map((r) => [(r.x0 + r.x1) / 2, FY[1], (r.z0 + r.z1) / 2, 1]).sort((a, b) => Math.hypot(a[0] - P.x, a[2] - P.z) - Math.hypot(b[0] - P.x, b[2] - P.z))[0]; } else if (i === 5) t = [16.2, FY[2], -3.4, 2]; else if (i >= 6) t = [World.wheelFront.x, FY[2], World.wheelFront.z, 2]; if (!t) return null;
  const f = inside ? viewFloor : -1; if (f === t[3]) return t; if (f < 0) return [0, FY[0], 12.8, 0]; if (t[3] < 0) return f === 0 ? [0, 0, 16, -1] : [16.2, FY[f], -5, f]; if (f < t[3]) { const st = P.x > 10.9 && P.z < -4; return st ? [14.4, FY[f] + 2.3, -10.4, f] : [12.5, FY[f], -4.6, f]; }
  if (P.y < FY[f] - .4) return f - 1 < t[3] ? [16.2, FY[f], -3.4, f] : [14.4, FY[f - 1], -4, f]; return [16.2, FY[f], -4.8, f];
}
const pv = new THREE.Vector3(); function marker() { const w = $('way'), t = mode === 'play' && target(); if (!t) { w.style.display = 'none'; return; } const d = Math.hypot(t[0] - P.x, t[2] - P.z, t[1] - P.y); if (d < 1.6) { w.style.display = 'none'; return; } w.style.display = ''; pv.set(t[0], t[1] + 2.5, t[2]).project(cam); const W = innerWidth, H = innerHeight; let x = pv.x, y = pv.y; if (pv.z > 1) { x = -x; y = -1; x *= 3; } const mx = 1 - 90 / W, my = 1 - 230 / H; x = clamp(x, -mx, mx); y = clamp(y, -my + .1, my); w.style.transform = `translate(${(x + 1) / 2 * W}px,${(1 - y) / 2 * H - 34}px)`; w.lastElementChild.textContent = `${Math.round(d)} m`; }

// ───────── HUD helpers, input ─────────
let tt; function toast(s) { const e = $('toast'); e.textContent = s; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2100); }
let pl = ''; function prompt() { const s = focus ? (typeof focus.label === 'function' ? focus.label() : focus.label) : ''; if (s === pl) return; pl = s; if (s) $('prompt').lastElementChild.textContent = s; $('prompt').classList.toggle('on', !!s); }
let locked = false, unl = false; function unlock() { if (document.pointerLockElement) { unl = true; document.exitPointerLock(); } }
function stickOff() { stick.x = stick.y = 0; $('stick').firstElementChild.style.transform = ''; }
function setSound(on) { sound.set(on); $('sndbtn').textContent = on ? 'Sound on' : 'Sound off'; for (const b of ['sndbtn', 'mute']) $(b).setAttribute('aria-pressed', on); try { localStorage.setItem('pva-sound', on ? '1' : '0'); } catch { /* storage unavailable */ } }
function play() { if (mode !== 'title') return; sound.start(); sound.click(); $('title').classList.add('out'); setTimeout(() => { $('title').hidden = true; }, 520); $('hud').hidden = false; intro = { t: reduced ? .99 : 0, p: cam.position.clone() }; mode = 'intro'; respawn(); C.dist = C.want; $('view').focus(); }
function newGame() { location.reload(); }
function bind() {
  let on = true; try { on = localStorage.getItem('pva-sound') !== '0'; } catch { /* storage unavailable */ } setSound(on);
  $('play').onclick = play; $('howbtn').onclick = () => open('how'); $('sndbtn').onclick = $('mute').onclick = () => { sound.start(); setSound(!sound.on); }; $('invbtn').onclick = () => mode === 'play' && open('inv'); $('pausebtn').onclick = () => mode === 'play' && open('pause');
  $('musicbtn').onclick = () => { sound.setMusic(!sound.music); $('musicbtn').textContent = `Nature sounds and music: ${sound.music ? 'on' : 'off'}`; $('musicbtn').setAttribute('aria-pressed', sound.music); }; $('resetpos').onclick = () => { close(); respawn(); }; $('newgame').onclick = newGame; $('spinbtn').onclick = doSpin; $('claim').onclick = claim; $('setsave').onclick = saveSetup; $('setreset').onclick = () => { resetPrizes(); drawFace(); fillSetup(); };
  document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => { sound.click(); close(); }; }); document.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => open(b.dataset.open, panel); });
  addEventListener('keydown', (e) => { const typing = /^(INPUT|TEXTAREA)$/.test(e.target.tagName); if (typing && e.code !== 'Escape') return; const c = e.code; if (/^(Arrow|Space)/.test(c) && mode === 'play') e.preventDefault(); if (e.repeat || e.ctrlKey || e.metaKey) return;
    if (mode === 'play') { keys.add(c); if (c === 'Space') jump(); else if (c === 'KeyE') interact(); else if (c === 'KeyR') { respawn(); toast('Back at the start'); } else if (c === 'KeyI') open('inv'); else if (c === 'KeyM') setSound(!sound.on); else if (c === 'Escape' || c === 'KeyP') open('pause'); return; }
    if (mode === 'talk') { if (c === 'Escape') endTalk(); else if (c === 'KeyE') $('topts').firstChild.click(); else if (/^Digit[123]$/.test(c)) { const b = $('topts').children[+c[5] - 1]; if (b) b.click(); } return; }
    if (panel) { if (c === 'Escape') close(); else if (c === 'KeyE' && panel === 'info') close(); else if (c === 'KeyI' && panel === 'inv') close(); } });
  addEventListener('keyup', (e) => { keys.delete(e.code); if (e.key === 'Shift') { keys.delete('ShiftLeft'); keys.delete('ShiftRight'); } }); addEventListener('blur', () => { keys.clear(); stickOff(); });
  const v = $('view'); v.addEventListener('contextmenu', (e) => e.preventDefault()); let drag = null; const look = (dx, dy, s) => { C.yaw -= dx * s; C.pitch += dy * s * .8; C.mouseT = now; };
  v.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touchOn(); if (drag === null) { drag = e.pointerId; v._x = e.clientX; v._y = e.clientY; v._d = 0; try { v.setPointerCapture(e.pointerId); } catch { /* not capturable */ } } v.focus(); });
  v.addEventListener('pointermove', (e) => { if (locked || e.pointerId !== drag || mode !== 'play') return; const dx = e.clientX - v._x, dy = e.clientY - v._y; v._x = e.clientX; v._y = e.clientY; v._d += Math.abs(dx) + Math.abs(dy); look(dx, dy, e.pointerType === 'touch' ? .0065 : .005); });
  const up = (e) => { if (e.pointerId === drag) drag = null; }; v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
  v.addEventListener('click', () => { if (mode !== 'play' || v._d > 6 || document.body.classList.contains('touch') || !v.requestPointerLock) return; try { const r = v.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch { /* dragging still works */ } });
  document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === v; if (locked && !l && !unl && mode === 'play') open('pause'); locked = l; unl = false; }); document.addEventListener('mousemove', (e) => { if (locked && mode === 'play') look(clamp(e.movementX, -120, 120), clamp(e.movementY, -120, 120), .0024); });
  v.addEventListener('wheel', (e) => { e.preventDefault(); C.want = clamp(C.want + Math.sign(e.deltaY) * .6, 2.6, 10); }, { passive: false });
  const touchOn = () => document.body.classList.add('touch'); if (matchMedia('(pointer:coarse)').matches) touchOn(); $('prompt').onclick = interact; $('prompt').style.pointerEvents = 'auto';
  const s = $('stick'); let sid = null; const sm = (e) => { if (e.pointerId !== sid) return; const r = s.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } s.firstElementChild.style.transform = `translate(${x * 40}px,${y * 40}px)`; if (l < .15) x = y = 0; stick.x = x; stick.y = y; }; s.addEventListener('pointerdown', (e) => { sid = e.pointerId; try { s.setPointerCapture(sid); } catch { /* not capturable */ } sm(e); }); s.addEventListener('pointermove', sm); for (const k of ['pointerup', 'pointercancel']) s.addEventListener(k, (e) => { if (e.pointerId === sid) { sid = null; stickOff(); } });
  $('tjump').addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); }); $('tuse').onclick = interact; $('trun').onclick = () => { stick.run = !stick.run; $('trun').setAttribute('aria-pressed', stick.run); };
}

// ───────── main step ─────────
function sim(dt) {
  if (panel === 'pause' || panel === 'setup') { stepDom(dt); return; } now += dt; U.uTime.value = now; if (mode === 'play') G.time += dt; for (const f of World.tick) f(dt, now);
  if (mode !== 'title') { move(dt); where(); } stepDoors(dt); view(dt); stepNpcs(dt); stepGifts(dt); stepConfetti(dt); stepDom(dt); stepLights(dt); findFocus(); prompt(); marker(); if (trunk) trunk.rotation.y = now * .8;
  sound.outdoors = inside ? .45 : 1; sound.water(clamp(1 - Math.hypot(P.x, P.z - 30) / 18, 0, 1) * (mode === 'title' ? .3 : 1));
}
