// Shared materials, geometry batching, colliders, signs.
import * as THREE from './lib/three.module.min.js';
import { CONFIG, EMBLEM, ICONS } from './config.js';
export { THREE };

export const FY = [0.45, 4.95, 9.45, 13.95], WALL_H = 4.2;    // floor heights
export const World = { boxes: [], surfs: [], acts: [], gifts: [], npcs: [], doors: [], seats: [], lifts: [], lamps: [], rooms: [], tick: [], emitters: [] };
const v3 = () => new THREE.Vector3(), FN = 3;
export const U = { uTime: { value: 0 }, uWind: { value: 1 }, uFA: { value: [v3(), v3(), v3()] }, uFB: { value: [v3(), v3(), v3()] }, uFK: { value: [0, 0, 0] }, uAO: { value: null } };

let seed = 7;
export const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

// ── shared shader additions ──
// Walls are always solid. Only the piece of wall listed in uFA/uFB (at most three) fades while it
// stands between the camera and the player. Indoors, a baked map darkens corners and contact lines.
const ENV = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(/envMapIntensity/g, '(envMapIntensity*gEnv)');
export function patch(mat) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vWP;varying vec3 vWN;uniform float uTime;uniform float uWind;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef WIND
          vec4 w0=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            w0=instanceMatrix*w0;
          #endif
          w0=modelMatrix*w0;
          float sw=uWind*uv.x*(sin(uTime*1.5+w0.x*.35+w0.z*.45)+.45*sin(uTime*3.7+w0.x*1.7+w0.y*1.3));
          transformed.x+=sw*.16; transformed.z+=sw*.10;
        #endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wpp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wpp=instanceMatrix*wpp;
        #endif
        vWP=(modelMatrix*wpp).xyz; vWN=mat3(modelMatrix)*normal;`);
    s.fragmentShader = `varying vec3 vWP;varying vec3 vWN;uniform vec3 uFA[${FN}],uFB[${FN}];uniform float uFK[${FN}];uniform sampler2D uAO;float gEnv=1.,gIn=0.;\n` + s.fragmentShader
      .replace('#include <envmap_physical_pars_fragment>', ENV)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        for(int i=0;i<${FN};i++){ if(uFK[i]>.01){ vec3 q=min(vWP-uFA[i],uFB[i]-vWP); float e=min(q.x,min(q.y,q.z)); if(e>0.){ vec3 sz=uFB[i]-uFA[i]; float along=sz.x>sz.z?q.x:q.z; float k=uFK[i]*smoothstep(0.,.45,along)*smoothstep(0.,.2,q.y); if(k>ign) discard; } } }
        #ifndef SOLID
        if(smoothstep(.95,.45,distance(vWP,cameraPosition))>ign) discard;
        #endif
        gIn=step(abs(vWP.x),18.02)*step(abs(vWP.z),12.02)*step(.44,vWP.y)*step(vWP.y,18.2); gEnv=mix(1.,.4,gIn);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if(gIn>.5){ vec3 wn=normalize(vWN); float ly=vWP.y-.45, fl=clamp(floor(ly/4.5+.0005),0.,3.), h=ly-fl*4.5; vec2 p=vWP.xz+wn.xz*.42; vec4 o3=texture2D(uAO,(p+vec2(20.,14.))/vec2(40.,28.)); float oc=fl<.5?o3.r:fl<1.5?o3.g:fl<2.5?o3.b:o3.a;
          float up=abs(wn.y); float low=1.-smoothstep(.0,1.3,h), hi=smoothstep(3.1,4.2,h);
          float ao=1.-oc*(.62*low+.4*hi+.22); ao*=mix(1.-.26*(1.-smoothstep(0.,.55,h))-.22*smoothstep(3.55,4.2,h),1.,up); diffuseColor.rgb*=clamp(ao,.3,1.); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(1.12,1.02,.90),gIn);`);
  };
  mat.customProgramCacheKey = () => 'pva2' + (mat.defines && mat.defines.WIND ? 'w' : '') + (mat.defines && mat.defines.SOLID ? 's' : '');
  return mat;
}
// blurred plan of every wall and piece of furniture, one colour channel per floor
export function bakeAO() {
  const W = 400, H = 280, N = W * H, data = new Uint8Array(N * 4);
  FY.forEach((fy, f) => { let a = new Float32Array(N); for (const o of World.boxes) { if (o.y0 > fy + 1 || o.y1 < fy + .3 || o.noAO) continue; const k = Math.min(1, (o.y1 - fy) / 1.1); for (let j = Math.max(0, Math.floor((o.z0 + 14) * 10)); j < Math.min(H, (o.z1 + 14) * 10); j++) for (let i = Math.max(0, Math.floor((o.x0 + 20) * 10)); i < Math.min(W, (o.x1 + 20) * 10); i++) a[j * W + i] = Math.max(a[j * W + i], k); }
    for (let it = 0; it < 3; it++) for (const [s, n, m, t] of [[1, W, H, W], [W, H, W, 1]]) { const b = new Float32Array(N), r = 4; for (let q = 0; q < m; q++) { let sum = 0; for (let i = -r; i < n + r; i++) { if (i + r < n) sum += a[q * t + (i + r) * s]; if (i - r - 1 >= 0) sum -= a[q * t + (i - r - 1) * s]; if (i >= 0 && i < n) b[q * t + i * s] = sum / (2 * r + 1); } } a = b; }
    for (let i = 0; i < N; i++) data[i * 4 + f] = Math.min(255, a[i] * 255); });
  const t = new THREE.DataTexture(data, W, H); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.uAO.value = t;
}

// ── procedural textures ──
function tex(size, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
const g = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
const speck = (x, s, n, lo, hi, a, r = 2) => { for (let i = 0; i < n; i++) { x.fillStyle = g(rnd(lo, hi) | 0, a); const q = rnd(.5, r); x.fillRect(rnd(s), rnd(s), q, q); } };
const T = {
  plaster: () => tex(512, (x, s) => { x.fillStyle = g(243); x.fillRect(0, 0, s, s); for (let i = 0; i < 900; i++) { x.strokeStyle = g(rnd(222, 255) | 0, .22); x.lineWidth = rnd(3, 14); const a = rnd(s), b = rnd(s), r = rnd(12, 60), q = rnd(6.3); x.beginPath(); x.arc(a, b, r, q, q + 1.3); x.stroke(); } speck(x, s, 6000, 212, 255, .2, 2); }),
  marble: () => tex(1024, (x, s) => { const n = 4, q = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.save(); x.beginPath(); x.rect(i * q, j * q, q, q); x.clip(); const l = rnd(234, 250) | 0; x.fillStyle = g(l); x.fillRect(i * q, j * q, q, q); for (let k = 0; k < 26; k++) { const gr = rnd(170, 226) | 0; x.strokeStyle = g(gr, rnd(.05, .26)); x.lineWidth = rnd(.5, k < 6 ? 11 : 2.4); let a = i * q + rnd(-40, q), b = j * q + rnd(-40, q); const d = rnd(.5, 1.1); x.beginPath(); x.moveTo(a, b); for (let e = 0; e < 9; e++) x.lineTo(a += Math.cos(d + rnd(-.7, .7)) * 38, b += Math.sin(d + rnd(-.7, .7)) * 38); x.stroke(); } x.restore(); } x.strokeStyle = g(176); x.lineWidth = 2.5; for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * q, 0); x.lineTo(i * q, s); x.moveTo(0, i * q); x.lineTo(s, i * q); x.stroke(); } }),
  parquet: () => tex(1024, (x, s) => { const n = 12, h = s / n; for (let j = 0; j < n; j++) { let a = -rnd(300); while (a < s) { const w = rnd(220, 420), l = rnd(178, 246) | 0; x.fillStyle = g(l); x.fillRect(a, j * h, w, h); x.save(); x.beginPath(); x.rect(a, j * h, w, h); x.clip(); for (let k = 0; k < 16; k++) { x.strokeStyle = g(l - rnd(18, 60) | 0, .3); x.lineWidth = rnd(.6, 2.6); const y = j * h + rnd(h); x.beginPath(); x.moveTo(a, y); x.bezierCurveTo(a + w * .3, y + rnd(-7, 7), a + w * .6, y + rnd(-7, 7), a + w, y); x.stroke(); } x.restore(); x.fillStyle = g(70, .8); x.fillRect(a, j * h, 2, h); a += w; } x.fillStyle = g(70, .8); x.fillRect(0, j * h, s, 2); } }),
  tile: () => tex(512, (x, s) => { const n = 4, q = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = g(rnd(232, 250) | 0); x.fillRect(i * q, j * q, q, q); }
    x.lineWidth = 1; for (let i = 0; i < 40; i++) { x.strokeStyle = g(200, .25); x.beginPath(); let a = rnd(s), b = rnd(s); x.moveTo(a, b); for (let k = 0; k < 5; k++) x.lineTo(a += rnd(-30, 40), b += rnd(-30, 30)); x.stroke(); }
    x.strokeStyle = g(188); x.lineWidth = 2.5; for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * q, 0); x.lineTo(i * q, s); x.moveTo(0, i * q); x.lineTo(s, i * q); x.stroke(); } }),
  wood: () => tex(512, (x, s) => { x.fillStyle = g(225); x.fillRect(0, 0, s, s); for (let i = 0; i < 260; i++) { x.strokeStyle = g(rnd(140, 250) | 0, .28); x.lineWidth = rnd(.6, 3); const y = rnd(s); x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(s * .3, y + rnd(-9, 9), s * .7, y + rnd(-9, 9), s, y); x.stroke(); }
    x.fillStyle = g(120, .7); for (let i = 0; i < 4; i++) x.fillRect(0, i * s / 4, s, 2); }),
  roof: () => tex(512, (x, s) => { const n = 8, q = s / n; x.fillStyle = g(150); x.fillRect(0, 0, s, s); for (let j = 0; j <= n; j++) for (let i = -1; i <= n; i++) { const px = i * q + (j % 2 ? q / 2 : 0), py = j * q; const l = rnd(190, 250) | 0; const gr = x.createLinearGradient(px, 0, px + q, 0); gr.addColorStop(0, g(l - 90)); gr.addColorStop(.35, g(l)); gr.addColorStop(.8, g(l - 25)); gr.addColorStop(1, g(l - 100)); x.fillStyle = gr; x.beginPath(); x.moveTo(px + 1, py - q * .7); x.lineTo(px + 1, py + q * .55); x.quadraticCurveTo(px + q / 2, py + q * 1.0, px + q - 1, py + q * .55); x.lineTo(px + q - 1, py - q * .7); x.fill(); x.strokeStyle = g(60, .55); x.lineWidth = 3; x.beginPath(); x.moveTo(px + 1, py + q * .55); x.quadraticCurveTo(px + q / 2, py + q * 1.02, px + q - 1, py + q * .55); x.stroke(); } }),
  stone: () => tex(512, (x, s) => { x.fillStyle = g(165); x.fillRect(0, 0, s, s); const n = 6, q = s / n; for (let j = 0; j < n; j++) for (let i = -1; i < n; i++) { const o = j % 2 ? q / 2 : 0; x.fillStyle = g(rnd(205, 250) | 0); x.beginPath(); x.roundRect(i * q + o + 3, j * q + 3, q - 6, q - 6, 8); x.fill(); if (i === -1 && o) { x.beginPath(); x.roundRect(s - q / 2 + 3, j * q + 3, q - 6, q - 6, 8); x.fill(); } } speck(x, s, 7000, 120, 255, .16, 3); }),
  laterite: () => tex(512, (x, s) => { x.fillStyle = g(150); x.fillRect(0, 0, s, s); const n = 8, m = 4; for (let j = 0; j < n; j++) for (let i = -1; i < m; i++) { const w = s / m, h = s / n; x.fillStyle = g(rnd(190, 245) | 0); x.fillRect(i * w + (j % 2 ? w / 2 : 0) + 2, j * h + 2, w - 4, h - 4); } speck(x, s, 5000, 70, 200, .3, 5); }),
  fabric: () => tex(128, (x, s) => { x.fillStyle = g(238); x.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 3) { x.fillStyle = g(205, .5); x.fillRect(i, 0, 1, s); x.fillRect(0, i, s, 1); } }),
  grass: () => tex(512, (x, s) => { x.fillStyle = '#7fa648'; x.fillRect(0, 0, s, s); for (let i = 0; i < 16000; i++) { x.strokeStyle = `hsla(${rnd(72, 105)},${rnd(35, 58)}%,${rnd(24, 52)}%,.5)`; const a = rnd(s), b = rnd(s); x.beginPath(); x.moveTo(a, b); x.lineTo(a + rnd(-3, 3), b - rnd(3, 9)); x.stroke(); } }),
  water: () => tex(256, (x, s) => { x.fillStyle = g(128); x.fillRect(0, 0, s, s); for (let i = 0; i < 130; i++) { x.strokeStyle = g(rnd(90, 230) | 0, .5); x.lineWidth = rnd(1, 4); x.beginPath(); x.arc(rnd(s), rnd(s), rnd(5, 34), 0, 7); x.stroke(); } }, false),
};
export const M = {};
export function makeMaterials() {
  const std = (o, s = 1, d) => { const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, envMapIntensity: .38, ...o })); m.userData.s = 1 / s; if (d) m.defines = { ...m.defines, ...d }; return m; };
  const rt = T.roof(), st = T.stone(), lt = T.laterite(), pl = T.plaster(), pq = T.parquet(), wd = T.wood(), fb = T.fabric();
  Object.assign(M, {
    plaster: std({ map: pl, bumpMap: pl, bumpScale: .8, roughness: .9 }, 3),
    marble: std({ map: T.marble(), roughness: .16, envMapIntensity: .9 }, 4.8),
    parquet: std({ map: pq, bumpMap: pq, bumpScale: .5, roughness: .36, envMapIntensity: .6 }, 2.6),
    tile: std({ map: T.tile(), roughness: .32, envMapIntensity: .7 }, 4),
    wood: std({ map: wd, bumpMap: wd, bumpScale: .6, roughness: .48 }, 1.6),
    roof: std({ map: rt, bumpMap: rt, bumpScale: 2.2, roughness: .8, side: THREE.DoubleSide }, 2.6),
    stone: std({ map: st, bumpMap: st, bumpScale: 1, roughness: .9 }, 3),
    laterite: std({ map: lt, bumpMap: lt, bumpScale: 1.5, roughness: .95 }, 2),
    fabric: std({ map: fb, bumpMap: fb, bumpScale: .7, roughness: .95 }, .7),
    paint: std({ roughness: .55 }),
    gloss: std({ roughness: .18, envMapIntensity: 1.1 }),
    metal: std({ roughness: .28, metalness: .92, envMapIntensity: 1.5 }),
    leaf: std({ roughness: .62, side: THREE.DoubleSide }, 1, { WIND: 1 }),
    bark: std({ roughness: .95 }),
    glow: patch(new THREE.MeshBasicMaterial({ vertexColors: true })),
    glassx: std({ color: 0x8fb4b8, transparent: true, opacity: .9, roughness: .04, metalness: .55, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }),
    glass: std({ transparent: true, opacity: .26, roughness: .06, metalness: .1, envMapIntensity: 1.8, depthWrite: false, side: THREE.DoubleSide }),
    water: std({ color: 0xffffff, transparent: true, opacity: .82, roughness: .06, bumpMap: T.water(), bumpScale: 3, envMapIntensity: 1.4 }, 1.6),
    grass: std({ map: T.grass(), roughness: 1 }, 5),
  });
  for (const k of ['plaster', 'marble', 'parquet', 'tile', 'roof', 'laterite', 'glassx']) M[k].defines = { ...M[k].defines, SOLID: 1 }; // building shell: never dissolves near the camera
  M.glow.userData.s = 1;
  World.tick.push((dt, t) => { M.water.bumpMap.offset.set(t * .05, t * .08); });
}

// ── geometry batching: thousands of shapes become a handful of draw calls ──
const v = new THREE.Vector3(), n3 = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color();
export class Builder {
  constructor(group) { this.group = group; this.b = {}; this.m = new THREE.Matrix4(); }
  at(x, y, z, ry, fn) { const s = this.m; this.m = s.clone().multiply(new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z)); fn(); this.m = s; }
  with(mat, fn) { const s = this.m; this.m = s.clone().multiply(mat); fn(); this.m = s; }
  add(k, geo, color = 0xffffff, local) {
    const a = this.b[k] || (this.b[k] = { p: [], n: [], u: [], c: [], i: [] });
    const m = local ? this.m.clone().multiply(local) : this.m; nm.getNormalMatrix(m);
    const P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv, C = geo.attributes.color, base = a.p.length / 3;
    const s = M[k] ? M[k].userData.s : 1, keep = geo.userData.keep || k === 'leaf'; col.set(color);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); n3.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      a.p.push(v.x, v.y, v.z); a.n.push(n3.x, n3.y, n3.z);
      if (k === 'leaf' && !geo.userData.flex) a.u.push(0, 0); else if (keep) a.u.push(UV ? UV.getX(i) * (geo.userData.keep ? s : 1) : 0, UV ? UV.getY(i) * (geo.userData.keep ? s : 1) : 0);
      else { const ax = Math.abs(n3.x), ay = Math.abs(n3.y), az = Math.abs(n3.z); if (ay > ax && ay > az) a.u.push(v.x * s, v.z * s); else if (ax > az) a.u.push(v.z * s, v.y * s); else a.u.push(v.x * s, v.y * s); }
      if (C) a.c.push(C.getX(i) * col.r, C.getY(i) * col.g, C.getZ(i) * col.b); else a.c.push(col.r, col.g, col.b);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) a.i.push(base + geo.index.getX(i)); else for (let i = 0; i < P.count; i++) a.i.push(base + i);
    geo.dispose();
  }
  box(k, x, y, z, w, h, d, c) { this.add(k, new THREE.BoxGeometry(w, h, d), c, new THREE.Matrix4().makeTranslation(x, y + h / 2, z)); }
  rbox(k, x, y, z, w, h, d, c, r = .05) { this.add(k, rounded(w, h, d, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), c, new THREE.Matrix4().makeTranslation(x, y + h / 2, z)); }
  cyl(k, x, y, z, rt, rb, h, c, seg = 16) { this.add(k, new THREE.CylinderGeometry(rt, rb, h, seg), c, new THREE.Matrix4().makeTranslation(x, y + h / 2, z)); }
  ball(k, x, y, z, r, c, sx = 1, sy = 1, sz = 1, seg = 12) { this.add(k, new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7)), c, new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)); }
  lathe(k, x, y, z, pts, c, seg = 20) { this.add(k, new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg), c, new THREE.Matrix4().makeTranslation(x, y, z)); }
  rod(k, a, b, r, c, seg = 8) { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()); this.add(k, new THREE.CylinderGeometry(r, r, L, seg), c, new THREE.Matrix4().compose(A.addScaledVector(D, L / 2), q, new THREE.Vector3(1, 1, 1))); }
  // solid box in local space → axis-aligned collider in world space
  solid(x, y, z, w, h, d) {
    const p = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => new THREE.Vector3(x + a * w / 2, y, z + b * d / 2).applyMatrix4(this.m));
    const o = { x0: Math.min(...p.map((q) => q.x)), x1: Math.max(...p.map((q) => q.x)), z0: Math.min(...p.map((q) => q.z)), z1: Math.max(...p.map((q) => q.z)), y0: p[0].y, y1: p[0].y + h, on: true };
    World.boxes.push(o); return o;
  }
  pos(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }
  geometry(k) {
    const a = this.b[k], q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(a.p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(a.n, 3));
    q.setAttribute('uv', new THREE.Float32BufferAttribute(a.u, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(a.c, 3)); q.setIndex(a.i); return q;
  }
  build() {
    for (const k in this.b) { const mesh = new THREE.Mesh(this.geometry(k), M[k]); const tr = k === 'glass' || k === 'glassx' || k === 'water' || k === 'glow'; mesh.castShadow = !tr && k !== 'grass'; mesh.receiveShadow = !tr; if (tr) mesh.renderOrder = 2; this.group.add(mesh); }
    this.b = {}; return this.group;
  }
  instanced(list, sway = true) { // list of {x,y,z,s,ry}
    const o = new THREE.Object3D();
    for (const k in this.b) { const im = new THREE.InstancedMesh(this.geometry(k), M[k], list.length); list.forEach((p, i) => { o.position.set(p.x, p.y || 0, p.z); o.rotation.set(0, p.ry || 0, 0); o.scale.setScalar(p.s || 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (p.c) im.setColorAt(i, col.set(p.c)); }); im.castShadow = sway; im.receiveShadow = true; im.computeBoundingSphere(); this.group.add(im); }
    this.b = {};
  }
}
function rounded(w, h, d, r) {
  const q = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5), P = q.attributes.position, N = q.attributes.normal, H = [w / 2, h / 2, d / 2];
  const tb = H.map((e) => [-e, -e + .35 * r, -e + r, e - r, e - .35 * r, e]);
  for (let i = 0; i < P.count; i++) { const o = [P.getX(i), P.getY(i), P.getZ(i)].map((c, a) => tb[a][Math.round((c + .5) * 5)]); const inn = o.map((c, a) => clamp(c, -H[a] + r, H[a] - r)); const e = new THREE.Vector3(o[0] - inn[0], o[1] - inn[1], o[2] - inn[2]).normalize(); P.setXYZ(i, inn[0] + e.x * r, inn[1] + e.y * r, inn[2] + e.z * r); N.setXYZ(i, e.x, e.y, e.z); }
  return q;
}
// a curved leaf: grows along +y, bends toward +z. uv.x carries how much it sways.
export function blade(len, wid, bend, { seg = 5, flex = 1, fold = .15, c0 = 0x3c7a35, c1 = 0x7db852, tip = .05 } = {}) {
  const p = [], u = [], c = [], ix = [], A = new THREE.Color(c0), B = new THREE.Color(c1); let y = 0, z = 0;
  for (let i = 0; i <= seg; i++) { const t = i / seg, a = bend * t, w = wid * (Math.sin(Math.PI * Math.min(1, .16 + t * .84)) + tip); if (i) { y += Math.cos(a) * len / seg; z += Math.sin(a) * len / seg; } const q = A.clone().lerp(B, t), dz = fold * w;
    p.push(-w / 2, y + dz * Math.sin(a), z + -dz * Math.cos(a) + dz, 0, y, z, w / 2, y + dz * Math.sin(a), z - dz * Math.cos(a) + dz); for (let k = 0; k < 3; k++) { u.push(flex * t * t, 0); const s = k === 1 ? .82 : 1; c.push(q.r * s, q.g * s, q.b * s); }
    if (i < seg) { const o = i * 3; ix.push(o, o + 1, o + 3, o + 1, o + 4, o + 3, o + 1, o + 2, o + 4, o + 2, o + 5, o + 4); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.setIndex(ix); geo.computeVertexNormals(); geo.userData.flex = 1; return geo;
}
export const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));

// ── signs ──
export const images = {};
export async function loadImages() {
  const load = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  const svg = (s) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  images.logo = (CONFIG.logo && await load(CONFIG.logo)) || await load(svg(EMBLEM));
  await Promise.all(Object.keys(ICONS).map(async (k) => { images[k] = await load(svg(ICONS[k])); }));
}
export const FONT = '"Baloo Chettan 2","Trebuchet MS",sans-serif';
export function canvasPlane(w, h, px, draw, { emissive = false, transparent = false } = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); draw(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = patch(emissive ? new THREE.MeshBasicMaterial({ map: t, transparent }) : new THREE.MeshStandardMaterial({ map: t, roughness: .6, transparent }));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); mesh.receiveShadow = true; return mesh;
}
export function wrapText(x, text, X, Y, W, L) { let line = ''; for (const w of text.split(' ')) { if (x.measureText(line + w).width > W && line) { x.fillText(line.trim(), X, Y); line = ''; Y += L; } line += w + ' '; } x.fillText(line.trim(), X, Y); return Y + L; }
export function sign(group, text, x, y, z, ry, w, h, { sub, bg = '#0d4a35', fg = '#fff6dd', size = .42, logo = false } = {}) {
  const m = canvasPlane(w, h, Math.min(200, 1000 / w), (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = '#e3ab33'; c.lineWidth = H * .035; c.strokeRect(H * .05, H * .05, W - H * .1, H - H * .1);
    let l = 0; if (logo) { const s = H * .74; c.drawImage(images.logo, H * .16, H * .13, s, s); l = s + H * .1; }
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let f = H * size; c.font = `700 ${f}px ${FONT}`; const mw = W - l - H * .4; const tw = c.measureText(text).width; if (tw > mw) f *= mw / tw; c.font = `700 ${f}px ${FONT}`;
    c.fillText(text, l + (W - l) / 2, H * (sub ? .4 : .54)); if (sub) { let q = H * size * .52; c.font = `500 ${q}px ${FONT}`; const sw = c.measureText(sub).width; if (sw > mw) q *= mw / sw; c.font = `500 ${q}px ${FONT}`; c.fillStyle = '#f0c65a'; c.fillText(sub, l + (W - l) / 2, H * .74); }
  }); m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m;
}
// GPU particles: steam, fountain, drifting leaves
export function particles(group, kind, n, x, y, z, o = {}) {
  const s = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) s[i] = rnd();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('s', new THREE.BufferAttribute(s, 4));
  const move = { steam: `float t=fract(uTime*.16+s.x);p=vec3((s.y-.5)*W,t*H,(s.z-.5)*W);p.x+=sin(t*5.+s.w*6.)*.18*t;a=sin(t*3.14)*.34;z=mix(.25,.95,t);`,
    fountain: `float t=fract(uTime*.75+s.x);float an=s.y*6.283;float v=W*(.75+.5*s.z);float T=t*1.25;p=vec3(cos(an)*v*T,H*T-4.9*T*T,sin(an)*v*T);if(p.y<-1.6)a=0.;else a=.75;z=.075+.05*s.w;`,
    leaf: `float t=fract(uTime*.05+s.x);p=vec3((s.y-.5)*W+sin(uTime*.8+s.w*9.)*.7,H*(1.-t),(s.z-.5)*W+cos(uTime*.6+s.w*5.)*.7);a=.9*smoothstep(0.,.1,t)*smoothstep(1.,.92,t);z=.11;` }[kind];
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, C: { value: new THREE.Color(o.color || 0xffffff) }, W: { value: o.w || 1 }, H: { value: o.h || 1 }, R: { value: 800 } },
    vertexShader: `attribute vec4 s;uniform float uTime,W,H,R;varying float va;void main(){vec3 p;float a=1.,z=.1;${move}va=a;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(z*R/-mv.z,220.);}`,
    fragmentShader: `uniform vec3 C;varying float va;void main(){vec2 q=gl_PointCoord-.5;float d=${kind === 'leaf' ? 'length(vec2(q.x+q.y,(q.x-q.y)*2.3))' : 'length(q)*2.'};float a=va*${kind === 'steam' ? '(1.-smoothstep(0.,1.,d))' : '(1.-smoothstep(.6,1.,d))'};if(a<.01)discard;gl_FragColor=vec4(C,a);}` });
  const pt = new THREE.Points(geo, m); pt.position.set(x, y, z); pt.frustumCulled = false; pt.renderOrder = 4; group.add(pt); World.emitters.push(m); return pt;
}
export const act = (o) => { World.acts.push({ r: 1.9, ...o }); return o; };
export const surf = (x0, x1, z0, z1, y, y1) => World.surfs.push({ x0, x1, z0, z1, y, y1: y1 === undefined ? y : y1 }); // y at z0 → y1 at z1
