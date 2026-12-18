// South Indian temple-town kit, built in code to match reference photos of Tiruvannamalai:
//  - houses: instanced flat-roof concrete houses (2-4 floors) in pastel paints, with windows drawn in the shader
//  - gopuram(): tiered white stucco temple tower (granite base, tapering talas with niches, barrel-vault top with kalasams)
//  - templeWall(), tank(): compound walls and stepped water tanks
import * as THREE from 'three';

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
// paints seen in the reference street photos (cream, pink, sky blue, yellow, white, peach, mint, lilac, grey concrete)
export const PAINT = [0xd9d0bc, 0xcfa9a0, 0x9fb4c0, 0xd8c486, 0xe2ded3, 0xd6b391, 0xb2c4ae, 0xbdb7ae, 0xa9a49b, 0xcdc3ad, 0xe0cdb5, 0xd5d2c8, 0xc8c2b6, 0xe6e2d8];
const FLOOR = 3.1;

// ---------- houses ----------
export function houses(list, heightAt, { maxN = 1e6 } = {}) {
  const n = Math.min(list.length, maxN);
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  const uNight = { value: 0 }; mat.userData.night = uNight;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = uNight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vSz; varying vec3 vNl;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vSz = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vL = position * vSz; vNl = normal;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vSz; varying vec3 vNl; uniform float uNight; float gWin = 0.0;\nfloat h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 n = abs(vNl);
  if (n.y > 0.5) { diffuseColor.rgb = vec3(0.56,0.54,0.5) * (0.85 + 0.15*h21(floor(vL.xz*0.7))); } // flat concrete roof
  else {
    float u = n.x > 0.5 ? vL.z : vL.x; float y = vL.y;
    float fl = floor(y / ${FLOOR.toFixed(2)}); float fy = fract(y / ${FLOOR.toFixed(2)});
    float wu = fract(u / 2.6 + 0.5);
    float win = step(0.3, wu) * step(wu, 0.7) * step(0.32, fy) * step(fy, 0.78);
    float rnd = h21(vec2(floor(u / 2.6), fl) + vSz.xz);
    if (fl < 0.5 && rnd > 0.55) win = step(0.25, wu) * step(wu, 0.75) * step(fy, 0.8); // doors / shutters at street level
    vec3 glass = mix(vec3(0.12,0.13,0.15), vec3(0.32,0.25,0.18), step(0.8, rnd));
    float band = step(0.94, fy) * 0.18; // floor slab line
    float parapet = step(vSz.y - 0.9, y);
    vec3 wall = diffuseColor.rgb * (1.0 - band) * (0.92 + 0.08 * h21(floor(vec2(u, y) * 0.5)));
    wall = mix(wall, wall * 0.9, parapet);
    float grime = smoothstep(1.6, 0.0, y) * 0.22;
    diffuseColor.rgb = mix(wall * (1.0 - grime), glass, win * (1.0 - parapet));
    gWin = win * (1.0 - parapet) * step(0.45, h21(vec2(floor(u / 2.6) + 7.0, fl) + vSz.zx));
  }
}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(1.0, 0.72, 0.38) * gWin * uNight * 1.6;`);
  };
  const im = new THREE.InstancedMesh(geo, mat, n); im.castShadow = true; im.receiveShadow = true;
  const o = new THREE.Object3D(); const c = new THREE.Color(); const r = rng(5);
  const tanks = []; // black plastic water tanks on some roofs
  for (let i = 0; i < n; i++) {
    const [x, z, w, d, ang, fl, ci] = list[i];
    const y = Math.min(heightAt(x - w / 2, z - d / 2), heightAt(x + w / 2, z + d / 2), heightAt(x, z)) - 0.3;
    const h = fl * FLOOR + 0.9 + 0.3;
    o.position.set(x, y, z); o.rotation.set(0, -ang, 0); o.scale.set(w, h, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    c.setHex(PAINT[(ci + (r() * 14 | 0)) % PAINT.length]); const k = 0.8 + r() * 0.2; c.multiplyScalar(k); im.setColorAt(i, c);
    if (r() < 0.35) tanks.push([x + (r() - 0.5) * w * 0.5, y + h, z + (r() - 0.5) * d * 0.5]);
  }
  im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
  const g = new THREE.Group(); g.add(im);
  const tg = new THREE.CylinderGeometry(0.6, 0.6, 1.2, 10); tg.translate(0, 0.6, 0);
  const ti = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.6 }), tanks.length); ti.castShadow = true;
  tanks.forEach((p, i) => { o.position.set(...p); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); ti.setMatrixAt(i, o.matrix); });
  g.add(ti);
  return g;
}

// ---------- gopuram (matched to photos of the Annamalaiyar gopurams) ----------
// Each tala (tier): a tapering wall with pilasters and sculpture niches, three proud vertical projections per long face,
// a projecting cornice (kapota), and above it a parapet row of miniature shrines (hara): domed kutas at the corners and
// barrel-roofed shalas between. Granite base with a tall dark doorway. Barrel-vault crown with horseshoe gable ends and kalasams.
function heightToNormal(hc, strength = 2.5) { // canvas height (grey) -> tangent-space normal map
  const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const out = g.createImageData(w, h);
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength; const n = Math.hypot(dx, dy, 1);
    const i = (y * w + x) * 4; out.data[i] = (-dx / n * 0.5 + 0.5) * 255; out.data[i + 1] = (dy / n * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / n * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0); return c;
}
function talaTex(seed) { // colour + relief for one tier facade: 512 x 256 covers ~6 m x one tier
  const r = rng(seed);
  const hc = document.createElement('canvas'); hc.width = 512; hc.height = 256; const h = hc.getContext('2d');
  const cc = document.createElement('canvas'); cc.width = 512; cc.height = 256; const g = cc.getContext('2d');
  g.fillStyle = '#ddd6c8'; g.fillRect(0, 0, 512, 256); h.fillStyle = '#808080'; h.fillRect(0, 0, 512, 256);
  const both = (fn) => { fn(g, true); fn(h, false); };
  for (let x = 0; x < 512; x += 64) {
    // pilasters
    both((k, col) => { k.fillStyle = col ? '#d6d2ca' : '#b0b0b0'; k.fillRect(x + 2, 20, 8, 226); k.fillRect(x + 54, 20, 8, 226); });
    // niche (deep) with a sculpted figure (raised)
    both((k, col) => { k.fillStyle = col ? '#3b3731' : '#262626'; k.fillRect(x + 16, 62, 32, 164); k.beginPath(); k.arc(x + 32, 64, 16, Math.PI, 0); k.fill(); });
    const fx = x + 32, fs = 0.8 + r() * 0.4;
    both((k, col) => { k.fillStyle = col ? `rgb(${195 + r() * 30 | 0},${190 + r() * 30 | 0},${180 + r() * 30 | 0})` : '#e6e6e6';
      k.beginPath(); k.arc(fx, 96, 9 * fs, 0, 7); k.fill(); k.fillRect(fx - 9 * fs, 106, 18 * fs, 60); k.fillRect(fx - 14 * fs, 112, 5, 40); k.fillRect(fx + 9 * fs, 112, 5, 40); k.fillRect(fx - 11 * fs, 166, 22 * fs, 52);
      k.beginPath(); k.moveTo(fx - 12, 88); k.lineTo(fx, 70); k.lineTo(fx + 12, 88); k.fill(); }); // crown
    // horseshoe arch (torana) over the niche
    both((k, col) => { k.strokeStyle = col ? '#e2ded6' : '#d0d0d0'; k.lineWidth = 6; k.beginPath(); k.arc(x + 32, 58, 22, Math.PI * 1.05, Math.PI * 1.95); k.stroke(); });
  }
  // base moulding of the tier + top band
  both((k, col) => { k.fillStyle = col ? '#a9a49b' : '#5a5a5a'; k.fillRect(0, 238, 512, 18); k.fillStyle = col ? '#e0dcd4' : '#c0c0c0'; k.fillRect(0, 0, 512, 16); });
  // weathering streaks
  for (let i = 0; i < 70; i++) { const x = r() * 512, w = 2 + r() * 6; const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(60,58,52,0.0)'); gr.addColorStop(1, `rgba(60,58,52,${0.1 + r() * 0.25})`); g.fillStyle = gr; g.fillRect(x, 0, w, 256); }
  const col = new THREE.CanvasTexture(cc); col.colorSpace = THREE.SRGBColorSpace; col.wrapS = THREE.RepeatWrapping; col.anisotropy = 8;
  const nrm = new THREE.CanvasTexture(heightToNormal(hc, 3.0)); nrm.wrapS = THREE.RepeatWrapping; nrm.anisotropy = 8;
  return { col, nrm };
}
export function graniteTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); const r = rng(9);
  g.fillStyle = '#857e73'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 9000; i++) { const v = 95 + r() * 70; g.fillStyle = `rgba(${v},${v - 4},${v - 10},0.35)`; g.fillRect(r() * 512, r() * 256, 2, 2); }
  for (let x = 0; x < 512; x += 42) { g.fillStyle = 'rgba(45,42,36,0.6)'; g.fillRect(x, 0, 4, 256); g.fillStyle = 'rgba(200,195,185,0.3)'; g.fillRect(x + 4, 0, 7, 256); }
  for (let y = 0; y < 256; y += 64) { g.fillStyle = 'rgba(35,32,28,0.55)'; g.fillRect(0, y, 512, 6); g.fillStyle = 'rgba(210,205,195,0.35)'; g.fillRect(0, y + 6, 512, 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const TEX = {};
function frustum(w0, d0, w1, d1, h, mat, repX) { // box whose top is w1 x d1 (tapered sides); uv.x in metres / repX
  const g = new THREE.BoxGeometry(w0, h, d0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * w1 / w0); p.setZ(i, p.getZ(i) * d1 / d0); }
  const uv = g.attributes.uv, nrm = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) { const nx = Math.abs(nrm.getX(i)); uv.setX(i, uv.getX(i) * (nx > 0.5 ? d0 : w0) / repX); }
  g.computeVertexNormals(); return new THREE.Mesh(g, mat);
}
function boxUV(w, h, d, mat, repX) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv; const nrm = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) { const nx = Math.abs(nrm.getX(i)); uv.setX(i, uv.getX(i) * (nx > 0.5 ? d : w) / repX); }
  return new THREE.Mesh(g, mat);
}
// small-shrine pieces for the hara (unit size; instanced)
function kutaGeo() { const b = new THREE.BoxGeometry(1, 0.7, 1); b.translate(0, 0.35, 0); const d = new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); d.scale(1, 0.75, 1); d.translate(0, 0.7, 0);
  const f = new THREE.ConeGeometry(0.1, 0.35, 6); f.translate(0, 1.25, 0); return mergeG([b, d, f]); }
function shalaGeo() { const b = new THREE.BoxGeometry(1, 0.7, 1); b.translate(0, 0.35, 0); const v = new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, false, 0, Math.PI); v.rotateZ(Math.PI / 2); v.rotateY(Math.PI / 2); v.scale(1, 0.8, 1); v.translate(0, 0.7, 0);
  return mergeG([b, v]); }
function mergeG(list) { // tiny merge (positions + normals + uvs), all non-indexed
  const P = [], N = [], U = [];
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return o;
}
export function gopuram({ len = 30, wid = 20, H = 60, tiers = 11, seed = 1 } = {}) {
  TEX.granite ||= graniteTex(); TEX.tala ||= [talaTex(3), talaTex(4), talaTex(5)];
  TEX.kuta ||= kutaGeo(); TEX.shala ||= shalaGeo();
  const g = new THREE.Group();
  const granite = new THREE.MeshStandardMaterial({ map: TEX.granite, roughness: 0.95 });
  const stucco = new THREE.MeshStandardMaterial({ color: 0xe6dfcf, roughness: 0.88 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 1 });
  const baseH = H * 0.21;
  // granite base: two storeys with mouldings and a tall doorway
  const b1 = boxUV(len, baseH * 0.55, wid, granite, 10); b1.position.y = baseH * 0.275; g.add(b1);
  const m1 = new THREE.Mesh(new THREE.BoxGeometry(len * 1.02, baseH * 0.05, wid * 1.03), granite); m1.position.y = baseH * 0.56; g.add(m1);
  const b2 = boxUV(len * 0.97, baseH * 0.42, wid * 0.97, granite, 10); b2.position.y = baseH * 0.58 + baseH * 0.21; g.add(b2);
  const door = new THREE.Mesh(new THREE.BoxGeometry(len * 0.15, baseH * 0.78, wid * 1.02), dark); door.position.y = baseH * 0.39; g.add(door);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(len * 0.2, baseH * 0.05, wid * 1.04), granite); lintel.position.y = baseH * 0.79; g.add(lintel);
  const towerH = H - baseH - H * 0.1; const th = towerH / tiers;
  const kutas = [], shalas = [];
  let y = baseH;
  for (let i = 0; i < tiers; i++) {
    const k = 1 - (i / tiers) * 0.6, k2 = 1 - ((i + 1) / tiers) * 0.6;
    const L0 = len * 0.92 * k, L1 = len * 0.92 * k2, D0 = wid * 0.88 * (0.56 + 0.44 * k), D1 = wid * 0.88 * (0.56 + 0.44 * k2);
    const tx = TEX.tala[(i + seed) % 3]; const shade = 0.86 + 0.14 * (i / tiers); // lower tiers more weathered
    const m = new THREE.MeshStandardMaterial({ map: tx.col, normalMap: tx.nrm, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.9, color: new THREE.Color(shade, shade * 0.97, shade * 0.92) });
    const wallH = th * 0.72;
    const t = frustum(L0 * 0.94, D0 * 0.94, L1 * 0.94, D1 * 0.94, wallH, m, 13); t.position.y = y + wallH / 2; g.add(t);
    for (const [fx, fw] of [[0, 0.22], [-0.33, 0.13], [0.33, 0.13]]) { // projections on the long faces
      const p = frustum(L0 * fw, D0 * 1.0, L1 * fw, D1 * 1.0, wallH * 0.99, m, 13); p.position.set(fx * (L0 + L1) / 2, y + wallH / 2, 0); g.add(p); }
    const L = L1 * 1.0, D = D1 * 1.0;
    // cornice
    const cor = new THREE.Mesh(new THREE.BoxGeometry(L * 1.025, th * 0.07, D * 1.045), stucco); cor.position.y = y + wallH + th * 0.035; g.add(cor);
    const under = new THREE.Mesh(new THREE.BoxGeometry(L * 1.0, th * 0.03, D * 1.03), new THREE.MeshStandardMaterial({ color: 0x6a645a, roughness: 1 })); under.position.y = y + wallH - th * 0.005; g.add(under);
    // hara: kutas at the corners, shalas along the faces
    const hy = y + wallH + th * 0.07, hs = th * 0.17;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kutas.push([sx * L * 0.47, hy, sz * D * 0.46, hs * 1.15, hs]);
    const nL = Math.max(2, Math.floor(L / (hs * 2.3))); for (let q = 1; q < nL; q++) for (const sz of [-1, 1]) shalas.push([-L * 0.47 + q * (L * 0.94 / nL), hy, sz * D * 0.46, hs * 1.4, hs, 0]);
    const nD = Math.max(1, Math.floor(D / (hs * 2.3))); for (let q = 1; q < nD; q++) for (const sx of [-1, 1]) shalas.push([sx * L * 0.47, hy, -D * 0.46 + q * (D * 0.92 / nD), hs * 1.4, hs, Math.PI / 2]);
    y += th;
  }
  const inst = (geo, list, mat) => { const im = new THREE.InstancedMesh(geo, mat, list.length); const o = new THREE.Object3D();
    list.forEach(([x, yy, z, w, hh, ry = 0], i) => { o.position.set(x, yy, z); o.rotation.set(0, ry, 0); o.scale.set(w, hh * 1.2, w); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = im.receiveShadow = true; return im; };
  g.add(inst(TEX.kuta, kutas, stucco), inst(TEX.shala, shalas, stucco));
  // crown: barrel vault with horseshoe gables + kalasams
  const topL = len * 0.92 * 0.4 * 1.05, topD = wid * 0.88 * (0.56 + 0.44 * 0.4);
  const vb = new THREE.Mesh(new THREE.BoxGeometry(topL, H * 0.025, topD), stucco); vb.position.y = y + H * 0.0125; g.add(vb);
  const VR = topD * 0.36; const vault = new THREE.Mesh(new THREE.CylinderGeometry(VR, VR, topL, 28, 1, false, 0, Math.PI), stucco);
  vault.rotation.z = Math.PI / 2; vault.rotation.x = Math.PI / 2; vault.rotation.set(0, 0, Math.PI / 2); vault.position.y = y + H * 0.025; vault.scale.set(1.45, 1, 1); g.add(vault);
  const vh = VR * 1.45;
  for (const sx of [-1, 1]) { // gable ends (kirtimukha arch with a dark window)
    const ring = new THREE.Mesh(new THREE.RingGeometry(VR * 0.6, VR * 1.08, 24, 1, 0, Math.PI), stucco); ring.rotation.y = sx * Math.PI / 2; ring.position.set(sx * (topL / 2 + 0.05), y + H * 0.025, 0); ring.scale.set(1, 1.45, 1); g.add(ring);
    const win = new THREE.Mesh(new THREE.CircleGeometry(VR * 0.6, 20, 0, Math.PI), dark); win.rotation.y = sx * Math.PI / 2; win.position.set(sx * (topL / 2 + 0.04), y + H * 0.025, 0); win.scale.set(1, 1.45, 1); g.add(win);
  }
  const nk = Math.max(5, Math.round(topL / 1.5)) | 1;
  const kal = new THREE.LatheGeometry([[0, 0], [0.45, 0.1], [0.55, 0.5], [0.3, 0.9], [0.4, 1.2], [0.12, 1.7], [0.05, 2.3], [0, 2.4]].map(([a, b]) => new THREE.Vector2(a, b)), 12);
  const kmat = new THREE.MeshStandardMaterial({ color: 0xc9a25a, metalness: 0.85, roughness: 0.3 });
  for (let i = 0; i < nk; i++) { const m = new THREE.Mesh(kal, kmat); m.position.set(-topL / 2 + (i + 0.5) * topL / nk, y + H * 0.025 + vh * 0.97, 0); m.scale.setScalar(H / 55); g.add(m); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ---------- walls and tanks ----------
export function wallAlong(poly, heightAt, { h = 8, t = 1.4, color = 0xd8d2c4 } = {}) {
  const g = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  for (let i = 0; i < poly.length - 1; i++) {
    const [x1, z1] = poly[i], [x2, z2] = poly[i + 1]; const L = Math.hypot(x2 - x1, z2 - z1); if (L < 0.5) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(L + t, h, t), mat); const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    m.position.set(cx, heightAt(cx, cz) + h / 2 - 0.5, cz); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1); m.castShadow = m.receiveShadow = true; g.add(m);
  }
  return g;
}
export function tank(poly, heightAt) {
  const g = new THREE.Group(); const sh = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cz = poly.reduce((a, p) => a + p[1], 0) / poly.length; const y = heightAt(cx, cz);
  const water = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: 0x3f5a3a, roughness: 0.15, metalness: 0.1 }));
  water.rotation.x = -Math.PI / 2; water.position.y = y - 1.6; g.add(water);
  g.add(wallAlong([...poly, poly[0]], () => y - 1.4, { h: 2.2, t: 1.0, color: 0xc9b9a0 }));
  return g;
}
