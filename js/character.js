// Blended procedural animation for the skinned people in people.js.
import { clamp, lerp, smooth } from './engine.js';

// channels: every pose writes the same list of joint angles; poses are blended by weight
const CH = ['hy', 'hx', 'hz', 'hr', 'sx', 'sy', 'sz', 'nx', 'ny', 'aLx', 'aLz', 'aRx', 'aRz', 'eL', 'eR', 'lLx', 'lRx', 'lLz', 'lRz', 'kL', 'kR', 'fL', 'fR'];
export class Actor {
  constructor(root, bones, mesh, real) { this.hy = bones.hips.position.y; this.k = real ? .55 : 1; this.root = root; this.b = bones; this.mesh = mesh; this.phase = 0; this.w = { loco: 0, run: 0, air: 0, cheer: 0, reach: 0, sit: 0 }; this.sit = 0; this.speed = 0; this.air = false; this.vy = 0; this.cheer = 0; this.reach = 0; this.seed = Math.random() * 9; this.talk = 0; this.step = 0; }
  update(dt, t) {
    const w = this.w, k = (a, b, r) => a + (b - a) * (1 - Math.exp(-r * dt)); t += this.seed;
    this.cheer = Math.max(0, this.cheer - dt); this.reach = Math.max(0, this.reach - dt); this.talk = Math.max(0, this.talk - dt);
    w.loco = k(w.loco, clamp(this.speed / 1.4, 0, 1), 11); w.run = k(w.run, smooth(3, 5.6, this.speed), 8); w.air = k(w.air, this.air ? 1 : 0, this.air ? 14 : 11); w.cheer = k(w.cheer, this.cheer > 0 ? 1 : 0, 8); w.sit = k(w.sit, this.sit ? 1 : 0, 5); w.reach = k(w.reach, this.reach > 0 ? 1 : 0, 11);
    const old = Math.floor(this.phase / Math.PI - .5); this.phase += dt * this.speed * lerp(4.3, 2.62, w.run); this.step = Math.floor(this.phase / Math.PI - .5) !== old && this.speed > .4 && !this.air ? 1 : 0;
    const p = this.phase, r = w.run, s = Math.sin(p), c = Math.cos(p), br = Math.sin(t * 1.7);
    const idle = { hy: br * .003, hz: Math.sin(t * .55) * .02, hr: 0, sx: .01 + br * .012, sz: -Math.sin(t * .55) * .022, nx: Math.sin(t * .4) * .03, ny: Math.sin(t * .33) * .22, aLx: .03 + br * .015, aRx: .03 - br * .015, aLz: .1 * this.k, aRz: -.1 * this.k, eL: -.22, eR: -.22, lLz: .04 * this.k, lRz: -.04 * this.k, kL: .03, kR: .03 };
    if (this.talk > 0) { idle.aRx = -.55 + Math.sin(t * 3.1) * .16; idle.eR = -1.15 + Math.sin(t * 4.3) * .25; idle.nx = Math.sin(t * 5) * .05; idle.ny = 0; }
    const A = lerp(.48, .92, r), K = lerp(.85, 1.75, r), B = lerp(.42, .95, r);
    const loco = { hy: lerp(-.022, -.05, r) + Math.cos(2 * p) * -lerp(.016, .045, r), hx: lerp(.03, .16, r), hr: s * lerp(.07, .13, r), hz: c * lerp(.025, .04, r), sx: lerp(.02, .1, r), sy: -s * lerp(.13, .28, r), sz: -c * .03, nx: lerp(-.03, -.2, r), ny: s * .06, aLx: s * B, aRx: -s * B, aLz: lerp(.08, .16, r), aRz: -lerp(.08, .16, r), eL: lerp(-.32, -1.5, r) + Math.min(0, s * .3), eR: lerp(-.32, -1.5, r) + Math.min(0, -s * .3), lLx: -s * A - .06 * r, lRx: s * A - .06 * r, kL: lerp(.12, .28, r) + K * Math.pow(Math.max(0, c), 1.4), kR: lerp(.12, .28, r) + K * Math.pow(Math.max(0, -c), 1.4), fL: s * .3 * (1 - r * .3), fR: -s * .3 * (1 - r * .3) };
    const up = clamp(this.vy / 5, -1, 1), air = { sx: .1, aLx: -.5 - up * .5, aRx: -.2 - up * .4, aLz: .75, aRz: -.75, eL: -.6, eR: -.6, lLx: -.75 - up * .15, lRx: .12, kL: 1.15 + up * .3, kR: .55 + up * .3, fL: .3, fR: .5, nx: up * .12 };
    const j = Math.abs(Math.sin(t * 7)), cheer = { hy: j * .16 - .04, aLx: -2.8, aRx: -2.8, aLz: .35 + Math.sin(t * 14) * .2, aRz: -.35 - Math.sin(t * 14) * .2, eL: -.35, eR: -.35, lLx: -.25 * (1 - j), lRx: -.25 * (1 - j), kL: .5 * (1 - j), kR: .5 * (1 - j), fL: .5 * j, fR: .5 * j, sx: -.08, nx: -.2 };
    const reach = { hy: -.16, hx: .3, sx: .28, aLx: -1.05, aRx: -1.15, aLz: -.05, aRz: .05, eL: -.4, eR: -.35, lLx: -.85, lRx: -.35, kL: .85, kR: .8, fL: -.2, fR: -.2, nx: .1 };
    const sit = { hy: .50 - this.hy, hx: -.1, sx: .05 + br * .012, nx: Math.sin(t * .4) * .04, ny: Math.sin(t * .3) * .3, aLx: -.42, aRx: -.42, aLz: .02, aRz: -.02, eL: -.85, eR: -.85, lLx: -1.5, lRx: -1.5, lLz: .1, lRz: -.1, kL: 1.45, kR: 1.45 }; if (this.talk > 0) { sit.aRx = -.8 + Math.sin(t * 3) * .15; sit.eR = -1.3 + Math.sin(t * 4.1) * .2; }
    const o = {}; for (const q of CH) { let v = lerp(idle[q] || 0, loco[q] || 0, w.loco); v = lerp(v, sit[q] || 0, w.sit); v = lerp(v, reach[q] || 0, w.reach); v = lerp(v, cheer[q] || 0, w.cheer); o[q] = lerp(v, air[q] || 0, w.air); }
    const b = this.b; b.hips.position.y = this.hy + o.hy; b.hips.rotation.set(o.hx, o.hr, o.hz); b.spine.rotation.set(o.sx * .5, o.sy * .5, o.sz * .5); b.chest.rotation.set(o.sx * .5, o.sy * .5, o.sz * .5); b.neck.rotation.set(o.nx * .4, o.ny * .4, 0); b.head.rotation.set(o.nx * .6, o.ny * .6, -o.sz * .5);
    b.armL.rotation.set(o.aLx, 0, o.aLz); b.armR.rotation.set(o.aRx, 0, o.aRz); b.foreL.rotation.x = o.eL; b.foreR.rotation.x = o.eR; b.legL.rotation.set(o.lLx - o.hx, 0, o.lLz); b.legR.rotation.set(o.lRx - o.hx, 0, o.lRz); b.shinL.rotation.x = o.kL; b.shinR.rotation.x = o.kR; b.footL.rotation.x = o.fL; b.footR.rotation.x = o.fR;
  }
}
