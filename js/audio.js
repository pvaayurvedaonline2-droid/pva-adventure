// All sound is synthesised, so there are no audio files to download.
let ctx, master, fx, amb, noiseBuf, water; const st = { on: true, music: true };
export const sound = {
  get on() { return st.on; }, get music() { return st.music; },
  start() {
    if (ctx) { ctx.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ctx = new AC(); } catch { return; }
    master = ctx.createGain(); master.gain.value = st.on ? .8 : 0; const lim = ctx.createDynamicsCompressor(); master.connect(lim); lim.connect(ctx.destination);
    fx = ctx.createGain(); fx.connect(master); amb = ctx.createGain(); amb.gain.value = st.music ? 1 : 0; amb.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (freq, q, g, type = 'lowpass') => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const a = ctx.createGain(); a.gain.value = g; s.connect(f); f.connect(a); a.connect(amb); s.start(); return a; };
    const wind = loop(420, .4, .035); const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = .09; lg.gain.value = .018; l.connect(lg); lg.connect(wind.gain); l.start();
    water = loop(1900, .5, 0, 'bandpass');
    ctx.resume(); this.birds(); this.flute();
  },
  set(on) { st.on = on; if (ctx) { master.gain.setTargetAtTime(on ? .8 : 0, ctx.currentTime, .05); if (on) ctx.resume(); } },
  setMusic(on) { st.music = on; if (ctx) amb.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .1); },
  water(v) { if (water) water.gain.setTargetAtTime(v * .11, ctx.currentTime, .2); },
  outdoors: 1,
  tone(f, t = 0, d = .3, g = .2, type = 'sine', to, out) { if (!ctx || !st.on) return; const n = ctx.currentTime + t, o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + d); a.gain.setValueAtTime(0, n); a.gain.linearRampToValueAtTime(g, n + Math.min(.02, d * .2)); a.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(a); a.connect(out || fx); o.start(n); o.stop(n + d + .05); },
  noise(t, d, g, f, q = 1, type = 'bandpass', to) { if (!ctx || !st.on) return; const n = ctx.currentTime + t, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = noiseBuf; b.type = type; b.frequency.setValueAtTime(f, n); if (to) b.frequency.exponentialRampToValueAtTime(to, n + d); b.Q.value = q; a.gain.setValueAtTime(g, n); a.gain.exponentialRampToValueAtTime(.0001, n + d); s.connect(b); b.connect(a); a.connect(fx); s.start(n, Math.random() * 2); s.stop(n + d + .02); },
  step(run, hard) { const r = .85 + Math.random() * .3; if (hard) { this.noise(0, .07, run ? .34 : .2, 900 * r, 1.2); this.tone(110 * r, 0, .07, run ? .16 : .09); } else this.noise(0, run ? .13 : .1, run ? .3 : .17, 480 * r, .8); },
  jump() { this.noise(0, .14, .12, 700, .8, 'bandpass', 1500); }, land() { this.noise(0, .13, .35, 260, .8); this.tone(85, 0, .12, .25); },
  door() { for (let i = 0; i < 7; i++) this.tone(170 + i * 22 + Math.random() * 20, i * .06, .08, .035, 'sawtooth'); this.noise(0, .06, .3, 1400, 3); this.noise(.62, .12, .25, 200); },
  gift() { [523, 659, 784, 1047, 1319].forEach((f, i) => { this.tone(f, i * .07, .45, .16, 'triangle'); this.tone(f * 2, i * .07, .3, .05); }); },
  splash() { this.noise(0, .5, .5, 900, .6, 'bandpass', 300); this.noise(.08, .5, .25, 2400, .7); }, coin() { this.tone(988, 0, .08, .12, 'triangle'); this.tone(1319, .07, .3, .13, 'triangle'); }, wrong() { this.tone(220, 0, .18, .14, 'sawtooth', 160); this.tone(165, .16, .28, .14, 'sawtooth', 120); }, flip() { this.noise(0, .05, .2, 1800, 2); this.tone(520, 0, .05, .05); },
  click() { this.tone(660, 0, .08, .1, 'triangle'); }, talk() { [0, .08, .17].forEach((t) => this.tone(260 + Math.random() * 90, t, .07, .07, 'triangle')); },
  tick(v = 1) { this.noise(0, .03, .3 * v, 2600, 4); this.tone(1250, 0, .03, .08 * v, 'square'); },
  bell() { [440, 1102, 1846, 2570].forEach((f, i) => this.tone(f, 0, 3.4 - i * .6, .2 / (i + 1))); }, goal() { [392, 494, 587, 784].forEach((f, i) => this.tone(f, i * .1, .5, .13, 'triangle')); },
  win() { const n = [523, 523, 523, 698, 880, 784, 880, 1047], t = [0, .12, .24, .38, .62, .86, 1.0, 1.16]; n.forEach((f, i) => { this.tone(f, t[i], i === 7 ? 1.4 : .3, .16, 'triangle'); this.tone(f / 2, t[i], i === 7 ? 1.4 : .3, .1, 'sawtooth'); this.tone(f * 1.5, t[i], .4, .05); }); for (let i = 0; i < 10; i++) this.noise(1.2 + i * .13 + Math.random() * .1, .25, .12, 3000 + Math.random() * 3000, 1); },
  birds() { const go = () => { if (ctx.state === 'running' && st.on && st.music && !document.hidden) { const b = 2100 + Math.random() * 1900, n = 2 + Math.random() * 5 | 0, g = .035 * this.outdoors; for (let i = 0; i < n; i++) this.tone(b * (1 + Math.random() * .15), i * .13, .1, g, 'sine', b * (Math.random() < .5 ? 1.35 : .78), amb); } setTimeout(go, 900 + Math.random() * 3200); }; go(); },
  flute() { // slow bansuri-like phrases on the Mohanam scale
    const sc = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4], root = 293.66; let i = 3;
    const go = () => { let t = 0; if (ctx.state === 'running' && st.on && st.music && !document.hidden) { const n = 3 + Math.random() * 4 | 0; for (let k = 0; k < n; k++) { i = Math.max(0, Math.min(6, i + (Math.random() * 5 | 0) - 2)); const d = [.6, .9, 1.4][Math.random() * 3 | 0]; const now = ctx.currentTime + t, o = ctx.createOscillator(), o2 = ctx.createOscillator(), a = ctx.createGain(), g2 = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain(); o.frequency.value = root * sc[i]; o2.frequency.value = root * sc[i] * 2; g2.gain.value = .18; v.frequency.value = 5; vg.gain.value = 4; v.connect(vg); vg.connect(o.frequency); a.gain.setValueAtTime(0, now); a.gain.linearRampToValueAtTime(.038, now + .14); a.gain.setValueAtTime(.038, now + d * .7); a.gain.linearRampToValueAtTime(0, now + d + .25); o.connect(a); o2.connect(g2); g2.connect(a); a.connect(amb); [o, o2, v].forEach((x) => { x.start(now); x.stop(now + d + .3); }); t += d; } } setTimeout(go, (t + 2.5 + Math.random() * 4) * 1000); }; setTimeout(go, 1500); },
};
