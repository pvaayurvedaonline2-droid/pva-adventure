// Spin & Win. One angle drives both the 3D wheel and the on-screen wheel, and the
// prize is read back from where the wheel actually stops.
import { THREE, World, FY, Builder, M, images, FONT, patch, mat4 } from './engine.js';
import { CONFIG } from './config.js';

const KEY = 'pva-prizes-v1', DEF = CONFIG.prizes.map((p) => ({ ...p })), TAU = Math.PI * 2;
export const prizes = CONFIG.prizes;
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (Array.isArray(s)) for (const q of s) { const p = prizes.find((e) => e.id === q.id); if (p) Object.assign(p, { name: String(q.name).slice(0, 40), weight: Math.max(0, +q.weight || 0), stock: Math.max(0, Math.floor(+q.stock || 0)) }); } } catch { /* storage unavailable */ }
export const savePrizes = () => { try { localStorage.setItem(KEY, JSON.stringify(prizes.map(({ id, name, weight, stock }) => ({ id, name, weight, stock })))); } catch { /* storage unavailable */ } };
export const resetPrizes = () => { DEF.forEach((d, i) => Object.assign(prizes[i], d)); savePrizes(); };
const live = (p) => (p.stock > 0 ? p.weight : 0);
export const totalWeight = () => prizes.reduce((a, p) => a + live(p), 0);
export const odds = (p) => { const t = totalWeight(); return t ? live(p) / t : 0; };
export const SEG = prizes.length * 2, SA = TAU / SEG;           // every prize appears twice
export const prizeAt = (angle) => prizes[Math.floor((((-angle % TAU) + TAU) % TAU) / SA) % prizes.length]; // under the pointer at the top
export function pick(r = Math.random()) { let x = r * totalWeight(); for (const p of prizes) { x -= live(p); if (live(p) > 0 && x < 0) return p; } return prizes.filter((p) => live(p) > 0).pop() || null; }

export const face = document.createElement('canvas'); face.width = face.height = 1024;
export function drawFace() {
  const c = face.getContext('2d'), R = 512; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 1024, 1024); c.translate(R, R);
  let g = c.createLinearGradient(-R, -R, R, R); g.addColorStop(0, '#fff0b0'); g.addColorStop(.35, '#d9982a'); g.addColorStop(.6, '#ffe08a'); g.addColorStop(1, '#9c6416'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 510, 0, TAU); c.fill();
  for (let i = 0; i < SEG; i++) { const p = prizes[i % prizes.length]; c.save(); c.rotate(i * SA - Math.PI / 2); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 462, 0, SA); c.closePath(); c.fillStyle = p.color; c.fill(); g = c.createRadialGradient(0, 0, 60, 0, 0, 462); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,255,255,.16)'); c.fillStyle = g; c.fill(); c.strokeStyle = '#ffe08a'; c.lineWidth = 6; c.stroke();
    c.rotate(SA / 2); c.save(); c.translate(398, 0); c.rotate(Math.PI / 2); if (images[p.id]) c.drawImage(images[p.id], -48, -48, 96, 96); c.restore();
    c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 5; c.textAlign = 'right'; c.textBaseline = 'middle'; c.font = `700 29px ${FONT}`; const w = p.name.split(' '), L = ['']; for (const q of w) { if ((L[L.length - 1] + ' ' + q).trim().length > 14 && L[L.length - 1]) L.push(q); else L[L.length - 1] = (L[L.length - 1] + ' ' + q).trim(); } L.slice(0, 3).forEach((t, k, a) => c.fillText(t, 338, (k - (a.length - 1) / 2) * 31, 215)); c.restore(); }
  for (let i = 0; i < SEG * 2; i++) { const a = i * SA / 2; c.beginPath(); c.arc(Math.cos(a) * 486, Math.sin(a) * 486, 11, 0, TAU); c.fillStyle = i % 2 ? '#fffbe6' : '#c2452d'; c.fill(); }
  g = c.createRadialGradient(-24, -24, 8, 0, 0, 100); g.addColorStop(0, '#fff3bd'); g.addColorStop(1, '#b97a1c'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 100, 0, TAU); c.fill(); if (images.logo) c.drawImage(images.logo, -82, -82, 164, 164);
  if (tex) tex.needsUpdate = true;
}
let tex, disc, flick; export const wheel = { angle: 0, spinning: false, idle: 0 };
export function buildWheel(group) {
  tex = new THREE.CanvasTexture(face); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; drawFace();
  const G = new THREE.Group(), RY = .62, y = FY[2] + .22; G.position.set(0, y, 0); G.rotation.y = RY; group.add(G); const B = new Builder(G), R = 1.78, cy = 2.02;
  for (const s of [-1, 1]) { B.rod('wood', [s * 1.25, 0, -.35], [s * .12, cy, -.3], .11, 0x6b3b1e, 10); B.rod('metal', [s * 1.25, .02, -.35], [s * 1.25, .16, -.35], .19, 0xe3ab33, 12); } B.rbox('wood', 0, 0, -.35, 3.1, .16, .7, 0x6b3b1e, .05);
  B.add('metal', new THREE.TorusGeometry(R + .03, .085, 12, 64), 0xe3ab33, mat4(0, cy, 0)); B.add('metal', new THREE.CylinderGeometry(R, R, .14, 64), 0xc78a22, mat4(0, cy, -.09, Math.PI / 2)); B.add('metal', new THREE.CylinderGeometry(.09, .09, .5, 16), 0xe3ab33, mat4(0, cy, -.25, Math.PI / 2));
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; B.ball('glow', Math.cos(a) * (R + .03), cy + Math.sin(a) * (R + .03), .085, .038, i % 2 ? 0xfff2b0 : 0xff8f5c, 1, 1, 1, 7); } B.build();
  disc = new THREE.Mesh(new THREE.CircleGeometry(R - .02, 64), patch(new THREE.MeshStandardMaterial({ map: tex, color: 0xc4c4c4, roughness: .55, envMapIntensity: .25, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .06 }))); disc.position.set(0, cy, .012); G.add(disc);
  flick = new THREE.Group(); flick.position.set(0, cy + R + .12, .1); const p = new Builder(flick); p.add('metal', new THREE.ConeGeometry(.13, .42, 4), 0xc2452d, mat4(0, -.2, 0, Math.PI)); p.ball('metal', 0, .02, 0, .1, 0xe3ab33); p.build(); G.add(flick);
  for (const s of [-1.2, 0, 1.2]) World.boxes.push({ x0: Math.cos(RY) * s - .5, x1: Math.cos(RY) * s + .5, z0: -Math.sin(RY) * s - .5, z1: -Math.sin(RY) * s + .5, y0: y, y1: y + 3.6, on: true });
  World.wheelFront = new THREE.Vector3(Math.sin(RY) * 1.9, y, Math.cos(RY) * 1.9); World.wheelYaw = RY;
  World.tick.push((dt) => { if (!wheel.spinning && wheel.idle) wheel.angle += dt * .12; disc.rotation.z = -wheel.angle; flick.rotation.z *= Math.exp(-dt * 14); });
}
// smooth speed-up, then a long slow-down. Returns the prize under the pointer when it stops.
export function spin({ onTick, onFrame, reduced, instant }) {
  const target = pick(); if (!target || wheel.spinning) return Promise.resolve(null);
  const n = prizes.length, i = prizes.indexOf(target) + (Math.random() < .5 ? 0 : n), rest = -(i + .12 + Math.random() * .76) * SA; // stop inside the segment, never on a line
  const from = wheel.angle, turns = reduced ? 2 : 7; const D = turns * TAU + ((((rest - from) % TAU) + TAU) % TAU), ta = reduced ? .4 : .9, td = reduced ? 2 : 6.2, V = D / (ta / 2 + td / 3); wheel.spinning = true;
  let t0 = 0, last = Math.floor(from / SA);
  return new Promise((res) => { let el = 0; const f = (now) => { const dt = t0 ? Math.min(.1, (now - t0) / 1000) : 0; t0 = now; el += instant ? 1 : dt; const t = Math.min(el, ta + td);
    if (t < ta) wheel.angle = from + V * t * t / (2 * ta); else { const u = (t - ta) / td; wheel.angle = from + V * ta / 2 + V * td * (1 - Math.pow(1 - u, 3)) / 3; }
    const s = Math.floor(wheel.angle / SA); if (s !== last) { last = s; if (flick) flick.rotation.z = -.5; onTick && onTick(t < ta ? 1 : Math.max(.35, 1 - (t - ta) / td)); } onFrame && onFrame(wheel.angle);
    if (t >= ta + td) { wheel.angle %= TAU; wheel.spinning = false; const won = prizeAt(wheel.angle); won.stock = Math.max(0, won.stock - 1); savePrizes(); res(won); } else requestAnimationFrame(f); }; requestAnimationFrame(f); });
}
