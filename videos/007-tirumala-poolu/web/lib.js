import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
export { THREE };

export const W = 1080, H = 1920;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const backOut = (t) => { t = clamp(t); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const noise = new SimplexNoise({ random: rng(7) });

export let ENV = null;
export function setEnv(t) { ENV = t; }

export const FONT = '"Nirmala UI","Gautami","Noto Sans Telugu",sans-serif';

// ---------- materials ----------
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });
export const gold = () => new THREE.MeshStandardMaterial({ color: 0xffc04a, metalness: 1, roughness: 0.27, envMapIntensity: 1.3 });
export const brass = () => new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.95, roughness: 0.35 });

export function mesh(geo, mat, { cast = true, recv = true } = {}) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; return m;
}
export function box(w, h, d, mat, o) { return mesh(new THREE.BoxGeometry(w, h, d), mat, o); }

// ---------- scene basics ----------
export function newScene({ env = 0.6, bg = null, fog = null } = {}) {
  const s = new THREE.Scene();
  s.environment = ENV; s.environmentIntensity = env;
  if (bg !== null) s.background = new THREE.Color(bg);
  if (fog) s.fog = new THREE.Fog(fog[0], fog[1], fog[2]);
  return s;
}
export function newCam(fov = 40) { return new THREE.PerspectiveCamera(fov, W / H, 0.05, 4000); }

function cloudTexture(seed) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'); const r = rng(seed);
  for (let i = 0; i < 26; i++) {
    const x = 90 + r() * 330, y = 120 + (r() - 0.5) * 70 - (Math.abs(x - 256) < 120 ? 25 : 0), rad = 40 + r() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.55, 'rgba(250,252,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  }
  // soft grey underside
  const sh = g.createLinearGradient(0, 120, 0, 240); sh.addColorStop(0, 'rgba(160,175,200,0)'); sh.addColorStop(1, 'rgba(150,165,190,0.35)');
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = sh; g.fillRect(0, 0, 512, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeSky(scene, { top = 0x2b6bd1, mid = 0xb5d8ff, bottom = 0xeaf4ff, clouds = 14, seed = 1, cloudOpacity = 0.95, cloudTint = 0xffffff, radius = 1500 } = {}) {
  const g = new THREE.SphereGeometry(radius, 48, 24);
  const pos = g.attributes.position; const cols = [];
  const ct = new THREE.Color(top), cm = new THREE.Color(mid), cb = new THREE.Color(bottom), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / radius;
    if (y >= 0) c.copy(cm).lerp(ct, Math.pow(y, 0.55)); else c.copy(cm).lerp(cb, Math.min(1, -y * 5));
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }));
  sky.renderOrder = -10; scene.add(sky);
  const r = rng(seed);
  for (let i = 0; i < clouds; i++) {
    const m = new THREE.SpriteMaterial({ map: cloudTexture(seed * 100 + i), transparent: true, depthWrite: false, fog: false, opacity: cloudOpacity, color: cloudTint, toneMapped: false });
    const s = new THREE.Sprite(m);
    const a = (r() - 0.5) * Math.PI * 1.3 - Math.PI / 2, d = 700 + r() * 500;
    s.position.set(Math.cos(a) * d, 120 + r() * 320, Math.sin(a) * d);
    const sc = 260 + r() * 260; s.scale.set(sc, sc * 0.5, 1); s.renderOrder = -9;
    scene.add(s);
  }
  return sky;
}

export function dayLights(scene, { sun = [60, 90, 40], intensity = 2.8, hemi = 1.0, size = 60, target = [0, 0, 0], color = 0xfff0d8, sky = 0xcfe4ff, ground = 0x7a6a4a, far = 400, mapSize = 2048 } = {}) {
  const h = new THREE.HemisphereLight(sky, ground, hemi); scene.add(h);
  const d = new THREE.DirectionalLight(color, intensity);
  d.position.set(target[0] + sun[0], target[1] + sun[1], target[2] + sun[2]);
  d.target.position.set(...target); scene.add(d.target);
  d.castShadow = true; d.shadow.mapSize.set(mapSize, mapSize);
  const s = d.shadow.camera; s.left = -size; s.right = size; s.top = size; s.bottom = -size; s.near = 1; s.far = far;
  d.shadow.bias = -0.0004; d.shadow.normalBias = 0.03; d.shadow.radius = 3;
  scene.add(d);
  return { h, d };
}

// ---------- terrain ----------
export function makeTerrain({ size = 400, seg = 200, h, colorFn, cx = 0, cz = 0 }) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2); g.translate(cx, 0, cz);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const n = g.attributes.normal; const cols = new Float32Array(p.count * 3); const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { colorFn(c, p.getX(i), p.getY(i), p.getZ(i), n.getY(i)); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }), { cast: false, recv: true });
  return m;
}
export function grassColor(c, x, y, z, ny) {
  const n1 = noise.noise(x * 0.04, z * 0.04), n2 = noise.noise(x * 0.25, z * 0.25);
  c.setRGB(0.28 + 0.06 * n1, 0.46 + 0.07 * n1 + 0.03 * n2, 0.17 + 0.03 * n2);
  const rock = clamp((0.86 - ny) * 4) * 0.8 + clamp((y - 30) / 14) * 0.25;
  if (rock > 0) c.lerp(new THREE.Color(0.55 + 0.05 * n2, 0.40, 0.30), clamp(rock));
  c.convertSRGBToLinear();
}

export function makeForest(n, sampler, { seed = 3, smin = 1.2, smax = 2.8, hue = [0.24, 0.33] } = {}) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), n);
  im.castShadow = true; im.receiveShadow = true;
  const r = rng(seed), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const [x, y, z] = sampler(r); const s = lerp(smin, smax, r());
    o.position.set(x, y + s * 0.7, z); o.scale.set(s, s * (1.1 + r() * 0.5), s); o.rotation.set(0, r() * 6, 0); o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
    c.setHSL(lerp(hue[0], hue[1], r()), 0.45 + r() * 0.2, 0.2 + r() * 0.12); im.setColorAt(i, c);
  }
  return im;
}

export function makeRocks(n, sampler, { seed = 5, smin = 0.6, smax = 2.2 } = {}) {
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), n);
  im.castShadow = true; im.receiveShadow = true;
  const r = rng(seed), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const [x, y, z] = sampler(r); const s = lerp(smin, smax, r());
    o.position.set(x, y + s * 0.3, z); o.scale.set(s * (1 + r() * 0.6), s * 0.8, s); o.rotation.set(r(), r() * 6, r()); o.updateMatrix();
    im.setMatrixAt(i, o.matrix); c.setRGB(0.55 + r() * 0.12, 0.42 + r() * 0.08, 0.34 + r() * 0.06).convertSRGBToLinear(); im.setColorAt(i, c);
  }
  return im;
}

// ---------- flowers ----------
function ruffled(detail, amp, freq, seed, sy = 0.85) {
  const g = new THREE.IcosahedronGeometry(1, detail); const p = g.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + amp * noise.noise3d(v.x * freq + seed, v.y * freq, v.z * freq); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y * sy, v.z); }
  g.computeVertexNormals(); return g;
}
function jasmineGeo() {
  const parts = [];
  for (let k = 0; k < 6; k++) {
    const g = new THREE.SphereGeometry(1, 10, 6); g.scale(0.55, 0.14, 0.24); g.translate(0.5, 0, 0); g.rotateY(k * Math.PI / 3); parts.push(g);
  }
  const c = new THREE.SphereGeometry(0.22, 8, 6); parts.push(c);
  return mergeGeometries(parts);
}
export const GEO = {
  marigold: ruffled(3, 0.2, 5.5, 0),
  rose: ruffled(2, 0.16, 3.2, 3, 0.9),
  bud: (() => { const g = new THREE.SphereGeometry(1, 12, 8); g.scale(0.55, 1, 0.55); return g; })(),
  blob: new THREE.IcosahedronGeometry(1, 2),
  jasmine: jasmineGeo(),
  leaf: (() => { const g = new THREE.SphereGeometry(1, 12, 6); g.scale(1, 0.12, 0.42); return g; })(),
  petal: (() => { const g = new THREE.SphereGeometry(1, 8, 5); g.scale(1, 0.18, 0.62); return g; })(),
};
export const FLOWER_COLORS = [0xff7b00, 0xffb300, 0xfffaf0, 0xc8102e, 0xff5c8a, 0xffd23f, 0xf5f0e6, 0x9b3fb5, 0xff9a5c, 0xf7a1c4, 0xe63946, 0xfff3b0];
export const LEAF_COLORS = [0x2f7d32, 0x4c8c2b, 0x1e5e2a, 0x6aa84f, 0x3b6e3b, 0x7fae5a];
export const WILT = { m: 0x6a4520, j: 0x9a8650, r: 0x4a1a16 };

export function inst(geo, n, mat) {
  const im = new THREE.InstancedMesh(geo, mat || new THREE.MeshStandardMaterial({ roughness: 0.72 }), n);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
  const c = new THREE.Color(1, 1, 1); for (let i = 0; i < n; i++) im.setColorAt(i, c);
  return im;
}
const _o = new THREE.Object3D();
export function setInst(im, i, x, y, z, s, rx = 0, ry = 0, rz = 0, sy = null) {
  _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.scale.set(s, sy === null ? s : sy, s); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix);
}
export function hideInst(im, i) { _o.position.set(0, -9999, 0); _o.scale.set(0.0001, 0.0001, 0.0001); _o.rotation.set(0, 0, 0); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix); }
export function doneInst(im) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }

// Garland: beads along a curve; marigold / jasmine / rose families
export class Garland {
  constructor({ points, beads = 90, scale = 0.12, pattern = 'mmmjjmmmjjr', seed = 11, closed = false }) {
    this.curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed);
    this.group = new THREE.Group(); this.scale = scale; this.n = beads;
    const r = rng(seed); this.beads = [];
    const counts = { m: 0, j: 0, r: 0 };
    for (let i = 0; i < beads; i++) { const ty = pattern[i % pattern.length]; counts[ty]++; this.beads.push({ ty, u: closed ? i / beads : i / (beads - 1), k: 0, rot: [r() * 6, r() * 6, r() * 6], js: 0.85 + r() * 0.3, shade: r() }); }
    this.im = { m: inst(GEO.marigold, counts.m), j: inst(GEO.jasmine, counts.j), r: inst(GEO.rose, counts.r) };
    const idx = { m: 0, j: 0, r: 0 };
    for (const b of this.beads) b.k = idx[b.ty]++;
    for (const k in this.im) this.group.add(this.im[k]);
    this.base = { m: [0xff7300, 0xff8c00, 0xffa31a], j: [0xfffbf2, 0xfff6e0], r: [0xc8102e, 0xb5002a] };
    this.tmp = new THREE.Color(); this.tw = new THREE.Color(); this.p = new THREE.Vector3();
    this.update({});
  }
  update({ wilt = 0, appear = 1, droop = 0, t = 0, sway = 0 }) {
    const w = clamp(wilt);
    for (const b of this.beads) {
      const im = this.im[b.ty];
      const a = clamp((appear - b.u) * 12 + 1);
      if (a <= 0) { hideInst(im, b.k); continue; }
      this.curve.getPointAt(b.u, this.p);
      const sag = Math.sin(Math.PI * b.u);
      const y = this.p.y - (droop + w * 0.18) * sag + Math.sin(t * 1.3 + b.u * 6) * sway * sag;
      const s = this.scale * b.js * (1 - 0.32 * w) * backOut(a) * (b.ty === 'j' ? 0.95 : b.ty === 'r' ? 0.9 : 1);
      setInst(im, b.k, this.p.x, y, this.p.z, s, b.rot[0] + w * 0.6, b.rot[1], b.rot[2], s * (1 - 0.25 * w));
      const pal = this.base[b.ty]; this.tmp.set(pal[Math.floor(b.shade * pal.length) % pal.length]);
      this.tw.set(WILT[b.ty]).offsetHSL(0, 0, (b.shade - 0.5) * 0.06);
      this.tmp.lerp(this.tw, Math.pow(w, 0.8)); im.setColorAt(b.k, this.tmp);
    }
    for (const k in this.im) doneInst(this.im[k]);
  }
}

// ring garland (small torus of beads) — used far away
export function ringGarland(radius = 0.6, n = 26, seed = 3) {
  const pts = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([Math.cos(a) * radius, 0, Math.sin(a) * radius * 0.85 - 0.1 * Math.sin(a * 2)]); }
  return new Garland({ points: pts, beads: n, scale: radius * 0.2, closed: true, seed });
}

// ---------- architecture ----------
function lathe(profile, seg = 32) { return new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p[0], p[1])), seg); }
export function kalasam(mat, s = 1) {
  const g = mesh(lathe([[0, 0], [0.35, 0], [0.42, 0.12], [0.3, 0.3], [0.45, 0.55], [0.3, 0.85], [0.12, 1.0], [0.16, 1.15], [0.05, 1.5], [0, 1.65]].map(p => [p[0] * s, p[1] * s])), mat);
  return g;
}
export function makeVimana({ s = 1 } = {}) {
  const g = new THREE.Group(); const G = gold();
  const stone = std(0xd8c9a8, { roughness: 0.9 });
  g.add(box(14, 1.2, 14, stone)).position.y = 0.6;
  const wall = box(10, 5, 10, std(0xf1e6cc, { roughness: 0.85 })); wall.position.y = 3.7; g.add(wall);
  // gold tiers with little kudu ornaments
  let y = 6.2;
  for (let k = 0; k < 3; k++) {
    const w = 10.6 - k * 2.4, hh = 1.7;
    const t = box(w, hh, w, G); t.position.y = y + hh / 2; g.add(t);
    const n = 5 - k; const og = new THREE.SphereGeometry(0.42 - k * 0.06, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    for (let side = 0; side < 4; side++) for (let i = 0; i < n; i++) {
      const o = mesh(og, G); const off = (i - (n - 1) / 2) * (w / n);
      const a = side * Math.PI / 2; o.position.set(Math.cos(a) * (w / 2) + Math.sin(a) * off, y + hh, Math.sin(a) * (w / 2) - Math.cos(a) * off); g.add(o);
    }
    const lip = box(w + 0.5, 0.25, w + 0.5, G); lip.position.y = y + 0.12; g.add(lip);
    y += hh;
  }
  const neck = mesh(new THREE.CylinderGeometry(2.0, 2.4, 1.0, 32), G); neck.position.y = y + 0.5; g.add(neck); y += 1;
  const dome = mesh(new THREE.SphereGeometry(3.0, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), G); dome.scale.y = 1.25; dome.position.y = y; g.add(dome);
  const k = kalasam(G, 1.6); k.position.y = y + 3.6; g.add(k);
  g.scale.setScalar(s);
  return g;
}
export function makeGopuram({ tiers = 5, w = 7, d = 4.5, color = 0xeee2c8, accent = 0xc9772f, s = 1 } = {}) {
  const g = new THREE.Group(); const m1 = std(color, { roughness: 0.85 }), m2 = std(accent, { roughness: 0.8 }), G = gold();
  const base = box(w, 3.2, d, m1); base.position.y = 1.6; g.add(base);
  const door = box(1.4, 2.2, 0.1, std(0x3a2414)); door.position.set(0, 1.1, d / 2 + 0.02); g.add(door);
  let y = 3.2;
  for (let k = 0; k < tiers; k++) {
    const f = 1 - k * 0.14; const tw = w * f, td = d * (1 - k * 0.1), th = 1.25;
    const t = box(tw, th, td, k % 2 ? m1 : m1); t.position.y = y + th / 2; g.add(t);
    const band = box(tw + 0.12, 0.18, td + 0.12, m2); band.position.y = y + th - 0.09; g.add(band);
    y += th;
  }
  const topW = w * (1 - tiers * 0.14);
  const barrel = mesh(new THREE.CylinderGeometry(d * 0.32, d * 0.32, topW, 24, 1, false, 0, Math.PI), m2);
  barrel.rotation.z = Math.PI / 2; barrel.rotation.y = Math.PI / 2; barrel.position.y = y; g.add(barrel);
  for (let i = 0; i < 5; i++) { const kk = kalasam(G, 0.45); kk.position.set((i - 2) * topW / 5, y + d * 0.3, 0); g.add(kk); }
  g.scale.setScalar(s);
  return g;
}

export function makePerson({ body = 0xb5223a, accent = 0xf2c14e, skin = 0x8d5a3b, hair = 0x16100b, female = true, seated = false, s = 1 } = {}) {
  const g = new THREE.Group(); const sk = std(skin, { roughness: 0.6 });
  const len = seated ? 0.45 : 0.9;
  const b = mesh(new THREE.CapsuleGeometry(0.28, len, 6, 14), std(body, { roughness: 0.75 })); b.position.y = (seated ? 0.62 : 0.28 + len / 2 + 0.05); g.add(b);
  if (female) { const sash = box(0.12, len + 0.4, 0.6, std(accent)); sash.rotation.z = 0.55; sash.position.set(0.02, b.position.y + 0.05, 0.02); g.add(sash); }
  const head = mesh(new THREE.SphereGeometry(0.21, 18, 12), sk); head.position.y = b.position.y + len / 2 + 0.43; g.add(head);
  const hm = std(hair, { roughness: 0.55 });
  const cap = mesh(new THREE.SphereGeometry(0.225, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hm); cap.position.copy(head.position); cap.position.z -= 0.02; cap.rotation.x = -0.35; g.add(cap);
  if (female) { const bun = mesh(new THREE.SphereGeometry(0.11, 12, 8), hm); bun.position.set(0, head.position.y - 0.02, -0.21); g.add(bun); }
  g.userData.head = head; g.scale.setScalar(s);
  return g;
}

export function makeBin(s = 1) {
  const g = new THREE.Group(); const m = std(0x5d6b62, { roughness: 0.55, metalness: 0.3 });
  const b = mesh(new THREE.CylinderGeometry(0.55, 0.45, 1.3, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x5d6b62, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide })); b.position.y = 0.65; g.add(b);
  const bottom = mesh(new THREE.CircleGeometry(0.45, 24), m); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.02; g.add(bottom);
  const lid = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 28), std(0x45514a, { roughness: 0.5, metalness: 0.3 })); lid.position.y = 1.36; g.add(lid);
  const h = mesh(new THREE.TorusGeometry(0.15, 0.03, 8, 16, Math.PI), m); h.position.y = 1.42; g.add(h);
  g.userData.lid = lid; g.scale.setScalar(s); return g;
}

export function textTexture(lines, { w = 1024, h = 256, bg = '#7a1f1f', fg = '#ffe9a8', size = 100, border = '#e8b44a' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const L = Array.isArray(lines) ? lines : [lines];
  L.forEach((ln, i) => { const sz = i === 0 ? size : size * 0.62; g.font = `bold ${sz}px ${FONT}`; g.fillText(ln, w / 2, h * (L.length === 1 ? 0.52 : (i === 0 ? 0.4 : 0.76))); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function softTexture(color = '255,255,255') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, `rgba(${color},1)`); gr.addColorStop(0.4, `rgba(${color},0.45)`); gr.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function glow(color = 0xffd27a, size = 4, opacity = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  s.scale.set(size, size, 1); return s;
}

export function flame() {
  const g = new THREE.Group();
  const outer = mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffa226, toneMapped: false }), { cast: false, recv: false }); outer.scale.set(1, 2.3, 1);
  const inner = mesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff2b0, toneMapped: false }), { cast: false, recv: false }); inner.scale.set(1, 2.0, 1); inner.position.y = -0.015;
  g.add(outer, inner); const gl = glow(0xffa53a, 0.7, 0.9); g.add(gl);
  g.userData = { outer, inner, gl };
  return g;
}
export function diya(mat) {
  const g = new THREE.Group();
  const bowl = mesh(lathe([[0, 0], [0.12, 0], [0.2, 0.04], [0.24, 0.1], [0.22, 0.12], [0.1, 0.08], [0, 0.08]], 28), mat); g.add(bowl);
  const f = flame(); f.position.set(0.15, 0.2, 0); g.add(f); g.userData.flame = f;
  return g;
}
export function flicker(f, t, k = 1) {
  const n = 1 + 0.12 * Math.sin(t * 23 * k) + 0.08 * Math.sin(t * 37 * k + 1.3);
  f.userData.outer.scale.set(1, 2.3 * n, 1); f.userData.inner.scale.set(1, 2.0 * n, 1); f.userData.gl.material.opacity = 0.75 + 0.15 * n - 0.15;
  return n;
}

export function lathed(profile, mat, seg) { return mesh(lathe(profile, seg), mat); }

// pattern painters for portraits (u,v in [-1,1])
export function namamColor(u, v, c) {
  const border = Math.max(Math.abs(u), Math.abs(v)) > 0.9;
  if (border) return c.set(0xffa500);
  const inBar = (Math.abs(Math.abs(u) - 0.42) < 0.09) && v > -0.2 && v < 0.78;
  const dx = u, dy = v + 0.2, rr = Math.hypot(dx, dy);
  const inArc = dy < 0 && Math.abs(rr - 0.42) < 0.09;
  const inLine = Math.abs(u) < 0.055 && v > -0.48 && v < 0.62;
  if (inLine) return c.set(0xff3d14);
  if (inBar || inArc) return c.set(0xfffaf0);
  const sp = Math.hypot(u, v + 0.05);
  return c.set(sp < 0.86 ? 0x7a1220 : 0x5a0c18);
}
export function lotusColor(u, v, c) {
  if (Math.max(Math.abs(u), Math.abs(v)) > 0.9) return c.set(0xffa500);
  const r = Math.hypot(u, v * 0.95), a = Math.atan2(v, u);
  if (r < 0.17) return c.set(0xffd23f);
  const pr = 0.68 * (0.55 + 0.45 * Math.pow(Math.abs(Math.cos(a * 4)), 0.7));
  const pr2 = 0.46 * (0.55 + 0.45 * Math.pow(Math.abs(Math.cos(a * 4 + Math.PI / 4)), 0.7));
  if (r < pr2) return c.set(0xff8fb1);
  if (r < pr) return c.set(0xe2457a);
  return c.set(0x1f5f3a);
}
export function patternCanvas(fn, w = 256, h = 320) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); const c = new THREE.Color();
  const r = rng(9);
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
    fn((x / w) * 2 - 1, -((y / h) * 2 - 1), c); const k = 0.85 + r() * 0.25;
    g.fillStyle = `rgb(${Math.min(255, c.r * 255 * k) | 0},${Math.min(255, c.g * 255 * k) | 0},${Math.min(255, c.b * 255 * k) | 0})`;
    g.beginPath(); g.ellipse(x + 2, y + 2, 3.2, 2.2, r() * 3, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// camera rig: keys [t, [px,py,pz], [tx,ty,tz], fov?]
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function cr(p0, p1, p2, p3, s) { const s2 = s * s, s3 = s2 * s; return 0.5 * ((2 * p1) + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s2 + (-p0 + 3 * p1 - 3 * p2 + p3) * s3); }
export function rig(cam, keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const k1 = keys[i], k2 = keys[Math.min(i + 1, keys.length - 1)];
  const k0 = keys[Math.max(i - 1, 0)], k3 = keys[Math.min(i + 2, keys.length - 1)];
  let s = k2[0] === k1[0] ? 0 : clamp((t - k1[0]) / (k2[0] - k1[0]));
  s = s * s * (3 - 2 * s) * 0.35 + s * 0.65;
  for (let j = 0; j < 3; j++) { _a.setComponent(j, cr(k0[1][j], k1[1][j], k2[1][j], k3[1][j], s)); _b.setComponent(j, cr(k0[2][j], k1[2][j], k2[2][j], k3[2][j], s)); }
  cam.position.copy(_a); cam.lookAt(_b);
  const f1 = k1[3] || cam.userData.fov0 || 40, f2 = k2[3] || f1; const f = lerp(f1, f2, s);
  if (Math.abs(cam.fov - f) > 1e-3) { cam.fov = f; cam.updateProjectionMatrix(); }
}
export function project(v, cam) { const p = v.clone().project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z]; }
