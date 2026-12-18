// Girivalam road street life, built along a resampled route R (from terrain.js resampleRoute):
//  - shop rows on both sides in town stretches: building body (via houses()), open shop front, awning, abstract signboard, goods
//  - concrete power poles with street-lamp arms and sagging wires on the hill side
//  - granite pillared mandapams (rest halls) on open stretches
//  - small painted shrines at the 8 lingam positions
// Everything placed here is a 2D oriented rectangle in `foot`, so callers can drop houses / trees that would overlap it.
import * as THREE from 'three';
import { graniteTex } from '/lib3d/town.js';

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

// ---------- 2D oriented rectangles: [cx, cz, halfW, halfD, ang]  (W along (cos a, sin a)) ----------
function corners([x, z, hw, hd, a]) { const c = Math.cos(a), s = Math.sin(a);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + c * u * hw - s * v * hd, z + s * u * hw + c * v * hd]); }
function sepAxis(A, B) {
  for (const P of [A, B]) for (let i = 0; i < 4; i++) {
    const p = P[i], q = P[(i + 1) % 4]; const nx = q[1] - p[1], nz = p[0] - q[0];
    let a0 = 1e18, a1 = -1e18, b0 = 1e18, b1 = -1e18;
    for (const k of A) { const d = k[0] * nx + k[1] * nz; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const k of B) { const d = k[0] * nx + k[1] * nz; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (a1 < b0 || b1 < a0) return true;
  }
  return false;
}
export class RectSet { // grid-hashed rectangles with an overlap query
  constructor(cell = 30) { this.cell = cell; this.map = new Map(); this.list = []; }
  _keys(r) { const C = corners(r); const xs = C.map((c) => c[0]), zs = C.map((c) => c[1]); const k = [];
    for (let i = Math.floor(Math.min(...xs) / this.cell); i <= Math.floor(Math.max(...xs) / this.cell); i++)
      for (let j = Math.floor(Math.min(...zs) / this.cell); j <= Math.floor(Math.max(...zs) / this.cell); j++) k.push(i + ',' + j);
    return { k, C }; }
  add(r) { const { k, C } = this._keys(r); const e = { r, C, id: this.list.length }; this.list.push(e); for (const kk of k) { if (!this.map.has(kk)) this.map.set(kk, []); this.map.get(kk).push(e); } }
  hits(r, pad = 0) { const rr = [r[0], r[1], r[2] + pad, r[3] + pad, r[4]]; const { k, C } = this._keys(rr); const seen = new Set();
    for (const kk of k) for (const e of this.map.get(kk) || []) { if (seen.has(e.id)) continue; seen.add(e.id); if (!sepAxis(C, e.C)) return true; }
    return false; }
}
// nearest distance from a point to the route polyline (grid of route samples)
export function routeDist(R) { const cell = 25, g = new Map();
  R.pts.forEach((p, i) => { const k = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell); if (!g.has(k)) g.set(k, []); g.get(k).push(i); });
  return (x, z) => { let best = 1e9; const i0 = Math.floor(x / cell), j0 = Math.floor(z / cell);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const n of g.get(i + ',' + j) || []) {
      const a = R.pts[n], b = R.pts[(n + 1) % R.pts.length]; const dx = b.x - a.x, dz = b.z - a.z; const L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2)); best = Math.min(best, Math.hypot(x - a.x - t * dx, z - a.z - t * dz)); }
    return best; }; }

// ---------- canvas textures ----------
function shopTex(seed) { // open shop front: dark interior, shelves, colourful goods, half-raised shutter
  const r = rng(seed); const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#211c17'; g.fillRect(0, 0, 256, 128);
  const kind = seed % 4; const pal = [['#c9452f', '#e0a83a', '#2f6db0', '#e8e2d0', '#3c8a4a'], ['#e06a2a', '#f2c94c', '#b13a6e', '#e8e8e8'], ['#7a5a3a', '#b98c55', '#d8c39a'], ['#3b78b8', '#d94141', '#f1f1f1', '#2f9a6a', '#f2b632']][kind];
  for (let y = 40; y < 122; y += 20) { g.fillStyle = '#4a3b2c'; g.fillRect(6, y + 14, 244, 3);
    for (let x = 8; x < 248;) { const w = 4 + r() * 10; g.fillStyle = pal[(r() * pal.length) | 0]; g.globalAlpha = 0.65 + r() * 0.35; g.fillRect(x, y + 14 - (6 + r() * 8), w - 1, 6 + r() * 8); x += w; } g.globalAlpha = 1; }
  // shutter rolled up at the top + side shutters
  g.fillStyle = '#7d7f80'; g.fillRect(0, 0, 256, 26); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 2; y < 26; y += 4) g.fillRect(0, y, 256, 1);
  g.fillStyle = '#5f5a52'; g.fillRect(0, 0, 6, 128); g.fillRect(250, 0, 6, 128);
  // counter
  g.fillStyle = kind === 2 ? '#6b4b2e' : '#8a8478'; g.fillRect(8, 108, 240, 20);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function signTex(seed) { // abstract signboard: band colour, blocky glyph-like marks (not readable text), border
  const r = rng(seed); const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  const bgs = ['#c62f2f', '#1f5fae', '#e9e4d6', '#f2c230', '#2c8a4e', '#7a2a6e', '#e86a1f', '#ffffff'];
  const bg = bgs[seed % bgs.length]; g.fillStyle = bg; g.fillRect(0, 0, 256, 64);
  const ink = /e9e4d6|f2c230|ffffff/.test(bg) ? ['#b32020', '#1d2e6b', '#202020'] : ['#ffffff', '#f6e27a'];
  g.fillStyle = ink[0]; let x = 18; while (x < 238) { const w = 6 + r() * 10; const h = 14 + r() * 18; g.fillRect(x, 32 - h / 2, w, h * 0.35); g.fillRect(x, 32 - h / 2, w * 0.3, h); g.fillRect(x + w * 0.6, 32, w * 0.4, h / 2); x += w + 3 + (r() < 0.15 ? 10 : 0); }
  g.fillStyle = ink[1 % ink.length]; g.fillRect(8, 52, 240, 4);
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 60);
  const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(40,30,20,0.25)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 64); // dust
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function stripeTex() { const c = document.createElement('canvas'); c.width = 128; c.height = 8; const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#d8d8d8'; g.fillRect(i * 16, 0, 16, 8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; }
function templeWallTex() { // red ochre and white vertical stripes of Tamil temple walls
  const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d');
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#efe9dc' : '#a8432c'; g.fillRect(i * 32, 0, 32, 32); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; }

// instanced helper: list of {p:[x,y,z], ry, s:[sx,sy,sz], rx?, color?}
function inst(geo, mat, list, { shadow = true } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); im.count = list.length; const o = new THREE.Object3D(); const c = new THREE.Color();
  list.forEach((e, i) => { o.position.set(...e.p); o.rotation.set(e.rx || 0, e.ry || 0, 0, 'YXZ'); o.scale.set(...(e.s || [1, 1, 1])); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    if (e.color != null) { c.setHex(e.color); im.setColorAt(i, c); } });
  if (im.instanceColor) im.instanceColor.needsUpdate = true; im.castShadow = shadow; im.receiveShadow = true; return im;
}

// ---------- main ----------
// opts: houses (list for density), blockers (RectSet of things to keep clear, e.g. gopurams), lingams [{s, name}], seed
export function street(R, heightAt, { houses = [], blockers = new RectSet(), lingams = [], seed = 3, roadHalf = 5 } = {}) {
  const r = rng(seed); const G = new THREE.Group(); const foot = new RectSet(); const dist = routeDist(R);
  const yaw = (t) => Math.atan2(t.x, t.z); // object +z along t
  const L = R.length;

  // town stretches from house density (houses within 70 m of the road point)
  const hc = 50, hg = new Map(); for (const h of houses) { const k = Math.floor(h[0] / hc) + ',' + Math.floor(h[1] / hc); hg.set(k, (hg.get(k) || 0) + 1); }
  const STEP = 10, dens = [];
  for (let s = 0; s < L; s += STEP) { const a = R.at(s, 0); let n = 0; const i0 = Math.floor(a.p.x / hc), j0 = Math.floor(a.p.z / hc);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) n += hg.get(i + ',' + j) || 0; dens.push(n); }
  const townAt = (s) => { const i = Math.floor(((s % L) + L) % L / STEP); let m = 0; for (let k = -3; k <= 3; k++) m += dens[(i + k + dens.length) % dens.length]; return m / 7 >= 26; };

  // 1) lingam shrines (hill side = right of travel), then mandapams on open stretches
  const shrines = [], mandapams = [];
  for (const lg of lingams) { const a = R.at(lg.s, 15); const t = a.t; const ang = Math.atan2(t.z, t.x);
    const rect = [a.p.x, a.p.z, 9.5, 8.2, ang]; // W along road; room for a pradakshina walk around the compound
    if (blockers.hits(rect, 0.5)) continue; foot.add(rect); shrines.push({ a, rect, name: lg.name }); }
  for (let s = 250; s < L; s += 560 + r() * 160) { if (townAt(s)) continue; const side = r() < 0.7 ? 1 : -1; const a = R.at(s, side * 11.5); const ang = Math.atan2(a.t.z, a.t.x);
    const rect = [a.p.x, a.p.z, 6.0, 4.2, ang]; if (blockers.hits(rect, 0.5) || foot.hits(rect, 1.0) || dist(a.p.x, a.p.z) < 9.5) continue; foot.add(rect); mandapams.push({ a, rect, side }); }

  // 2) shop rows
  const shops = [];
  for (const side of [-1, 1]) {
    let s = 0;
    while (s < L) {
      if (!townAt(s)) { s += STEP; continue; }
      const w = 3.6 + r() * 3.6, d = 8 + r() * 5, gap = r() < 0.25 ? 1.0 + r() * 2 : 0.15; const front = roadHalf + (side < 0 ? 2.2 : 1.2) + r() * 0.5; // left side keeps an earth shoulder (camera path)
      const sc = s + w / 2; const a = R.at(sc, side * (front + d / 2)); const ang = Math.atan2(a.t.z, a.t.x);
      const rect = [a.p.x, a.p.z, w / 2, d / 2, ang];
      const C = corners(rect); const ok = C.every(([x, z]) => dist(x, z) > roadHalf + 0.9) && !blockers.hits(rect, 0.3) && !foot.hits(rect, 0.15);
      if (ok) { foot.add(rect); shops.push({ s: sc, side, w, d, front, rect, a, fl: 1 + ((r() * 2.6) | 0), v: (r() * 8) | 0, sg: (r() * 8) | 0, awn: r() < 0.8 }); }
      s += w + gap;
    }
  }
  // shop bodies as houses-format rows (caller merges into houses()): [x, z, w, d, ang, floors, colourIndex]
  const shopHouses = shops.map((p) => [p.rect[0], p.rect[1], p.w, p.d, p.rect[4], p.fl, (p.v * 3) % 12]);

  // shop fronts, awnings, signs, goods
  const frontsByV = Array.from({ length: 8 }, () => []), signsByV = Array.from({ length: 8 }, () => []), awn = [], goods = [], posts = [];
  const AWN = [0x2f6fb5, 0x3a8a4c, 0xd9622a, 0xc23a32, 0x2f6fb5, 0xe2b13a, 0x5a5a62, 0x2d8fa0];
  for (const p of shops) {
    const fr = R.at(p.s, p.side * (p.front - 0.06)); const gy = Math.min(heightAt(fr.p.x, fr.p.z), heightAt(p.rect[0], p.rect[1])) - 0.05;
    const ry = yaw(fr.t) + (p.side > 0 ? Math.PI / 2 : -Math.PI / 2); // plane +z faces the road
    frontsByV[p.v].push({ p: [fr.p.x, gy + 1.35, fr.p.z], ry, s: [p.w - 0.5, 2.7, 1] });
    const sg = R.at(p.s, p.side * (p.front - 0.1)); signsByV[p.sg].push({ p: [sg.p.x, gy + 3.55, sg.p.z], ry, s: [p.w - 0.3, 0.85, 1] });
    if (p.awn) { let dep = 1.25 + r() * 0.3; dep = Math.min(dep, p.side > 0 ? p.front - (roadHalf - 0.3) - 0.4 : p.front - roadHalf - 1.1); const am = R.at(p.s, p.side * (p.front - dep / 2)); // awning depth clear of the power poles / camera path
      awn.push({ p: [am.p.x, gy + 2.82, am.p.z], ry, rx: 0.28, s: [p.w - 0.2, dep / Math.cos(0.28), 1], color: AWN[(p.v + p.sg) % AWN.length] });
      if (r() < 0.5) for (const u of [-1, 1]) { const pp = R.at(p.s + u * (p.w / 2 - 0.3), p.side * (p.front - dep + 0.06)); posts.push({ p: [pp.p.x, gy + 1.3, pp.p.z], s: [1, 2.6, 1] }); } }
    const ng = (r() * 3) | 0; for (let k = 0; k < ng; k++) { const gp = R.at(p.s + (r() - 0.5) * 2 * (p.w / 2 - 1.2), p.side * (p.front - 0.45 - r() * 0.15));
      const sz = 0.32 + r() * 0.16; goods.push({ p: [gp.p.x, heightAt(gp.p.x, gp.p.z), gp.p.z], ry: r() * 3, s: [sz, sz * (0.8 + r() * 0.5), sz], color: [0x8a6a44, 0xa98458, 0x7a5c3a, 0xb89566, 0x6f5a40][(r() * 5) | 0] }); } // jute sacks / cane baskets
  }
  const plane = new THREE.PlaneGeometry(1, 1);
  const frontMats = [];
  frontsByV.forEach((l, v) => { if (!l.length) return; const t = shopTex(v + seed * 8); const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, roughness: 0.95, emissive: 0xffd8a0, emissiveIntensity: 0 }); frontMats.push(m); G.add(inst(plane, m, l, { shadow: false })); });
  const signMats = signsByV.map((l, v) => new THREE.MeshStandardMaterial({ map: signTex(v + seed * 8), roughness: 0.7, side: THREE.DoubleSide }));
  signsByV.forEach((l, v) => { if (l.length) G.add(inst(new THREE.BoxGeometry(1, 1, 0.08), signMats[v], l)); });
  const awnGeo = new THREE.BoxGeometry(1, 0.04, 1); awnGeo.translate(0, 0, 0);
  if (awn.length) G.add(inst(awnGeo, new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.85, side: THREE.DoubleSide }), awn));
  if (posts.length) G.add(inst(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), new THREE.MeshStandardMaterial({ color: 0x6b6b6b, metalness: 0.6, roughness: 0.5 }), posts));
  if (goods.length) { const sack = new THREE.CylinderGeometry(0.42, 0.5, 1, 10); sack.translate(0, 0.5, 0); G.add(inst(sack, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), goods)); }

  // 3) power poles + lamps + wires (hill side, on the road edge)
  const PLAT = roadHalf - 0.3, polesL = [], arms = [], lamps = [], wireP = [];
  let s = 0; const poleS = [];
  while (s < L) { let step = 34; while (step > 9) { const a = R.at(s, PLAT), b = R.at(s + step, PLAT), m = R.at(s + step / 2, PLAT);
      if (Math.hypot((a.p.x + b.p.x) / 2 - m.p.x, (a.p.z + b.p.z) / 2 - m.p.z) < 0.6) break; step /= 2; }
    poleS.push(s); s += step; }
  const poleTop = 8.6;
  for (const ps of poleS) { const a = R.at(ps, PLAT); const rect = [a.p.x, a.p.z, 0.2, 0.2, 0]; if (foot.hits(rect, 0.2) || blockers.hits(rect, 0.2)) { polesL.push(null); continue; }
    const y = heightAt(a.p.x, a.p.z) - 0.2; polesL.push({ x: a.p.x, y, z: a.p.z, t: a.t });
    const ry = yaw(a.t); polesL[polesL.length - 1].ry = ry;
    // crossarm toward the road (along -right), wires hang from it
    const ca = R.at(ps, PLAT - 0.55); arms.push({ p: [ca.p.x, y + poleTop - 0.3, ca.p.z], ry, s: [1.3, 0.12, 0.12] });
    const la = R.at(ps, PLAT - 1.6); arms.push({ p: [ (a.p.x + la.p.x) / 2, y + 6.9, (a.p.z + la.p.z) / 2], ry, s: [1.7, 0.07, 0.07] });
    lamps.push(new THREE.Vector3(la.p.x, y + 6.8, la.p.z)); }
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.15, poleTop, 6); poleGeo.translate(0, poleTop / 2, 0);
  const PL = polesL.filter(Boolean);
  G.add(inst(poleGeo, new THREE.MeshStandardMaterial({ color: 0x9a978f, roughness: 0.85 }), PL.map((p) => ({ p: [p.x, p.y, p.z], ry: p.ry }))));
  G.add(inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x4a4a48, roughness: 0.7, metalness: 0.3 }), arms));
  const lampGeo = new THREE.BoxGeometry(0.5, 0.14, 0.24);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, emissive: 0xffd9a0, emissiveIntensity: 0 });
  G.add(inst(lampGeo, lampMat, lamps.map((v) => ({ p: [v.x, v.y, v.z] })), { shadow: false }));
  for (let i = 0; i < polesL.length; i++) { const a = polesL[i], b = polesL[(i + 1) % polesL.length]; if (!a || !b) continue;
    const span = Math.hypot(b.x - a.x, b.z - a.z); if (span > 40) continue;
    for (const lat of [0.0, -0.55, -1.1]) { // three conductors on the crossarm
      const sa = R.at(poleS[i], PLAT + lat), sb = R.at(poleS[(i + 1) % poleS.length], PLAT + lat);
      const ya = a.y + poleTop - 0.22, yb = b.y + poleTop - 0.22; const sag = 0.25 + span * span * 0.0006;
      let prev = null; for (let k = 0; k <= 10; k++) { const u = k / 10; const p = [sa.p.x + (sb.p.x - sa.p.x) * u, ya + (yb - ya) * u - sag * 4 * u * (1 - u), sa.p.z + (sb.p.z - sa.p.z) * u]; if (prev) wireP.push(...prev, ...p); prev = p; } } }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wireP, 3));
  G.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x1b1b1b, transparent: true, opacity: 0.85 })));

  // 4) mandapams: platform, 4 x 3 square granite pillars with brackets, flat slab + parapet
  const gran = new THREE.MeshStandardMaterial({ map: graniteTex(), roughness: 0.95 });
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.95 });
  for (const m of mandapams) { const g = new THREE.Group(); const y = Math.min(...corners(m.rect).map(([x, z]) => heightAt(x, z))) - 0.1;
    g.position.set(m.a.p.x, y, m.a.p.z); g.rotation.y = -m.rect[4];
    const W = 12, D = 8.4; const plat = new THREE.Mesh(new THREE.BoxGeometry(W, 0.8, D), gran); plat.position.y = 0.4; g.add(plat);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = -W / 2 + 1 + i * (W - 2) / 3, z = -D / 2 + 1 + j * (D - 2) / 2;
      const pl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.0, 0.42), gran); pl.position.set(x, 0.8 + 1.5, z); g.add(pl);
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.9), gran); br.position.set(x, 3.75, z); g.add(br); }
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.38, D + 0.6), slabMat); slab.position.y = 4.05; g.add(slab);
    const par = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.5, 0.2), slabMat); par.position.set(0, 4.5, (D + 0.4) / 2); g.add(par); const par2 = par.clone(); par2.position.z *= -1; g.add(par2);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); G.add(g); }

  // 5) lingam shrines: white vimana (sanctum + tier + dome + kalasam), small front mandapa, striped compound wall
  const white = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.9 }), dark = new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 1 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a25a, metalness: 0.85, roughness: 0.3 });
  const stripe = new THREE.MeshStandardMaterial({ map: templeWallTex(), roughness: 0.9 });
  const kal = new THREE.LatheGeometry([[0, 0], [0.45, 0.1], [0.55, 0.5], [0.3, 0.9], [0.4, 1.2], [0.12, 1.7], [0.05, 2.3], [0, 2.4]].map(([a, b]) => new THREE.Vector2(a, b)), 12);
  for (const sh of shrines) { const g = new THREE.Group(); const y = Math.min(...corners(sh.rect).map(([x, z]) => heightAt(x, z))) - 0.1;
    g.position.set(sh.a.p.x, y, sh.a.p.z); g.rotation.y = -sh.rect[4]; // local x = along road, local -z = toward road (right side: road is at -lateral)
    // road side is local -z for a right-side shrine? right = (-t.z, t.x); local z axis = (-sin(-ang)... ) -> computed: local +z maps to (−sin a, cos a)=right; so road is -z.
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(10, 0.6, 9), gran); plinth.position.set(0, 0.3, 1.2); g.add(plinth);
    const cell = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 4.2), white); cell.position.set(0, 0.6 + 1.7, 3.2); g.add(cell);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.1), dark); door.position.set(0, 0.6 + 1.0, 3.2 - 2.12); g.add(door);
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.35, 4.8), white); t1.position.set(0, 4.15, 3.2); g.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 3.2), white); t2.position.set(0, 4.9, 3.2); g.add(t2);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), white); dome.scale.set(1, 1.15, 1); dome.position.set(0, 5.5, 3.2); g.add(dome);
    const k = new THREE.Mesh(kal, gold); k.scale.setScalar(0.45); k.position.set(0, 5.5 + 1.95, 3.2); g.add(k);
    for (const u of [-1.5, 1.5]) for (const v of [-0.2, -2.2]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.6, 0.3), gran); pl.position.set(u, 0.6 + 1.3, v); g.add(pl); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 3.0), white); roof.position.set(0, 3.34, -1.0); g.add(roof);
    for (const [wx, wz, wl, rot] of [[0, 5.9, 12, 0], [-5.9, 0.9, 10, Math.PI / 2], [5.9, 0.9, 10, Math.PI / 2], [-3.9, -4.1, 4, 0], [3.9, -4.1, 4, 0]]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(wl, 1.7, 0.35), stripe); w.material = stripe.clone(); w.material.map = stripe.map.clone(); w.material.map.repeat.set(wl / 2.2, 1); w.material.map.needsUpdate = true;
      w.position.set(wx, 0.85, wz); w.rotation.y = rot; g.add(w); }
    // the lingam in the front mandapa: black stone bana on its pitha, marigold garland, a brass oil lamp
    const stone = new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 0.35, metalness: 0.1 });
    const pitha = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.42, 24), stone); pitha.position.set(0, 0.6 + 0.21, -1.2); g.add(pitha);
    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.55), stone); spout.position.set(0.0, 0.6 + 0.3, -1.2 - 0.75); g.add(spout);
    const bana = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.62, 24), stone); bana.position.set(0, 0.6 + 0.42 + 0.31, -1.2); g.add(bana);
    const capS = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), stone); capS.position.set(0, 0.6 + 0.42 + 0.62, -1.2); g.add(capS);
    const marigold = new THREE.MeshStandardMaterial({ color: 0xf08a12, roughness: 0.8 });
    const gar = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.07, 8, 24), marigold); gar.rotation.x = Math.PI / 2 - 0.35; gar.position.set(0, 0.6 + 0.42 + 0.42, -1.25); g.add(gar);
    { const vm = new THREE.MeshStandardMaterial({ color: 0xece6d8, roughness: 0.9, side: THREE.DoubleSide }); // vibhuti: three thin stripes wrapped on the front of the bana
      for (let k = 0; k < 3; k++) { const vib = new THREE.Mesh(new THREE.CylinderGeometry(0.272, 0.272, 0.022, 16, 1, true, Math.PI - 0.75, 1.5), vm); vib.position.set(0, 0.6 + 0.42 + 0.44 + k * 0.05, -1.2); g.add(vib); } }
    const brass = new THREE.MeshStandardMaterial({ color: 0xc79a3a, metalness: 0.9, roughness: 0.3 });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.08, 12), brass); lamp.position.set(0.55, 0.6 + 0.04, -1.85); g.add(lamp);
    sh.lampPos = new THREE.Vector3(0.55, 0.6 + 0.16, -1.85); sh.group = g;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); G.add(g); }

  return { group: G, foot, shopHouses, lamps, lampMat, frontMats, dist, obst: [...PL.map((q) => ({ x: q.x, z: q.z, r: 0.15 })), ...posts.map((q) => ({ x: q.p[0], z: q.p[2], r: 0.04 })), ...goods.map((q) => ({ x: q.p[0], z: q.p[2], r: q.s[0] * 0.5 }))], shrinePos: shrines.map((sh) => ({ name: sh.name, p: sh.a.p.clone(), group: sh.group, lampPos: sh.lampPos })), mandPos: mandapams.map((m) => m.a.p.clone()), stats: { shops: shops.length, poles: PL.length, mandapams: mandapams.length, shrines: shrines.length, wires: wireP.length / 6 } };
}
