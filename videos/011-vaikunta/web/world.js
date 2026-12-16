// 011 Vaikunta Ekadasi: Tirumala hill town (temple, mada streets, queue complex, pushkarini, chariot) + a studio scene.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THREE, std, gold, brass, mesh, box, makeSky, dayLights, makeTerrain, makeForest, noise, rng, clamp, lerp, makeVimana, makeGopuram, kalasam, Garland, inst, setInst, hideInst, doneInst, softTexture, newScene, flame, flicker } from './lib.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- instanced low-poly crowd (far / mid distance) ----------
// three instanced parts: male clothes (shirt + trousers), female clothes (saree/kurta to the ankles), skin+hair. Vertex colours shade parts; instance colour tints.
const CLOTH = [0xf4f1e8, 0xf4f1e8, 0xeee6d2, 0xff8c1a, 0xc8102e, 0x7a1f3d, 0x2c5aa0, 0x2e7d5b, 0xe84d8a, 0xf2c14e, 0x6b3fa0, 0xffffff, 0x3d3d48, 0xd96b2b, 0x1f8a8a, 0x8fb8de];
const SKIN = [0x8d5a3b, 0x7a4b30, 0x9c6a47, 0x6e4229, 0xa87652];
function vc(g, k) { const n = g.attributes.position.count; const c = new Float32Array(n * 3).fill(k); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
function cyl(r0, r1, h, y, x = 0, z = 0, rz = 0, k = 1, seg = 8) { const g = new THREE.CylinderGeometry(r0, r1, h, seg); if (rz) g.rotateZ(rz); g.translate(x, y, z); return vc(g.toNonIndexed(), k); }
function sph(r, y, x = 0, z = 0, sy = 1, k = 1, part = 1) { const g = new THREE.SphereGeometry(r, 10, 7, 0, Math.PI * 2, 0, Math.PI * part); g.scale(1, sy, 1); g.translate(x, y, z); return vc(g.toNonIndexed(), k); }
function bx(w, h, d, y, x = 0, z = 0, k = 1) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return vc(g.toNonIndexed(), k); }
const merge = (a) => mergeGeometries(a.map((g) => { g.deleteAttribute('uv'); return g; }));
function personGeos(seated) {
  const L = seated ? -0.5 : 0; // seated: hips at 0.36
  const male = merge(seated ? [cyl(0.19, 0.16, 0.56, 0.68 + 0, 0, 0, 0, 1), bx(0.62, 0.16, 0.5, 0.1, 0, 0.12, 0.42), cyl(0.06, 0.055, 0.3, 0.82, 0.24, 0, 0.15, 1), cyl(0.06, 0.055, 0.3, 0.82, -0.24, 0, -0.15, 1)]
    : [cyl(0.2, 0.16, 0.62, 1.2, 0, 0, 0, 1), cyl(0.075, 0.06, 0.86, 0.45, 0.09, 0, 0, 0.38), cyl(0.075, 0.06, 0.86, 0.45, -0.09, 0, 0, 0.38), cyl(0.06, 0.055, 0.32, 1.34, 0.25, 0, 0.12, 1), cyl(0.06, 0.055, 0.32, 1.34, -0.25, 0, -0.12, 1)]);
  const female = merge(seated ? [cyl(0.17, 0.2, 0.56, 0.66, 0, 0, 0, 1), bx(0.66, 0.18, 0.55, 0.1, 0, 0.12, 0.9), cyl(0.055, 0.05, 0.28, 0.8, 0.22, 0, 0.15, 1), cyl(0.055, 0.05, 0.28, 0.8, -0.22, 0, -0.15, 1)]
    : [cyl(0.17, 0.2, 0.5, 1.22, 0, 0, 0, 1), cyl(0.2, 0.27, 0.98, 0.49, 0, 0, 0, 0.88, 10), cyl(0.055, 0.05, 0.3, 1.34, 0.22, 0, 0.12, 1), cyl(0.055, 0.05, 0.3, 1.34, -0.22, 0, -0.12, 1)]);
  const hy = seated ? 1.1 : 1.64;
  const skin = merge([sph(0.105, hy, 0, 0, 1.12, 1), cyl(0.045, 0.05, 0.1, hy - 0.14, 0, 0, 0, 1), sph(0.112, hy + 0.02, 0, -0.012, 1.1, 0.06, 0.55),
    cyl(0.04, 0.036, 0.3, (seated ? 0.6 : 1.05), (seated ? 0.27 : 0.29), (seated ? 0.12 : 0), seated ? 1.2 : 0.06, 1), cyl(0.04, 0.036, 0.3, (seated ? 0.6 : 1.05), (seated ? -0.27 : -0.29), (seated ? 0.12 : 0), seated ? -1.2 : -0.06, 1)]);
  const bun = merge([sph(0.07, hy - 0.02, 0, -0.11, 1, 0.06)]);
  return { male, female, skin, bun };
}
// real Rocketbox people baked into poses (see bakePose); used for crowd members close enough to read as people
const REAL = { stand: [], walk: [], sit: [] }; const CROWDS = [];
export function setRealCrowd(kinds) { Object.assign(REAL, kinds); }
// per frame, after the camera is placed: members that would be taller than ~minPx on screen use the real meshes
export function lodCrowds(cam, minPx = 34) {
  const k = 1.7 * 1920 / (2 * Math.tan(cam.fov * Math.PI / 360)); const RD = k / minPx; const lc = new THREE.Vector3();
  for (const H of CROWDS) { if (!H.real.length) continue; H.group.updateMatrixWorld(true); lc.copy(cam.position); H.group.worldToLocal(lc); H.lod(lc, RD); }
}
export function crowd(n, { seed = 1, seated = false, walk = false } = {}) {
  const G = personGeos(seated);
  const mk = (geo, rough) => inst(geo, n, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough }));
  const male = mk(G.male, 0.85), female = mk(G.female, 0.8), skin = mk(G.skin, 0.6), bun = mk(G.bun, 0.6);
  const r = rng(seed), c = new THREE.Color(); const fem = [];
  for (let i = 0; i < n; i++) {
    fem.push(r() < 0.45); c.setHex(CLOTH[(r() * CLOTH.length) | 0]); male.setColorAt(i, c); female.setColorAt(i, c);
    c.setHex(SKIN[(r() * SKIN.length) | 0]); skin.setColorAt(i, c); bun.setColorAt(i, c);
  }
  const g = new THREE.Group(); g.add(male, female, skin, bun);
  const kinds = REAL[seated ? 'sit' : walk ? 'walk' : 'stand'] || [];
  const real = kinds.map((kd) => { const im = new THREE.InstancedMesh(kd.geo, kd.mats, n); im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(im); return im; });
  const kindOf = new Uint8Array(n), sc = new Float32Array(n); for (let i = 0; i < n; i++) { kindOf[i] = (r() * Math.max(1, kinds.length)) | 0; sc[i] = 0.94 + r() * 0.1; }
  const S = new Float32Array(n * 5), vis = new Uint8Array(n); const o = new THREE.Object3D();
  const blk = (i) => { const f = fem[i], x = S[i * 5], y = S[i * 5 + 1], z = S[i * 5 + 2], ry = S[i * 5 + 3], s = S[i * 5 + 4]; setInst(f ? female : male, i, x, y, z, s, 0, ry); hideInst(f ? male : female, i); setInst(skin, i, x, y, z, s, 0, ry); if (f) setInst(bun, i, x, y, z, s, 0, ry); else hideInst(bun, i); };
  const hb = (i) => { hideInst(male, i); hideInst(female, i); hideInst(skin, i); hideInst(bun, i); };
  const H = { group: g, n, real,
    set(i, x, y, z, ry = 0, s = 1) { S.set([x, y, z, ry, s], i * 5); vis[i] = 1; blk(i); },
    hide(i) { vis[i] = 0; hb(i); },
    done() { doneInst(male); doneInst(female); doneInst(skin); doneInst(bun); },
    lod(c, RD) { const RD2 = RD * RD; for (const im of real) im.count = 0;
      for (let i = 0; i < n; i++) { if (!vis[i]) continue; const dx = S[i * 5] - c.x, dy = S[i * 5 + 1] - c.y, dz = S[i * 5 + 2] - c.z;
        if (dx * dx + dy * dy + dz * dz < RD2) { hb(i); const im = real[kindOf[i]]; const s = S[i * 5 + 4] * sc[i]; o.position.set(S[i * 5], S[i * 5 + 1], S[i * 5 + 2]); o.rotation.set(0, S[i * 5 + 3], 0); o.scale.set(s, s, s); o.updateMatrix(); im.setMatrixAt(im.count++, o.matrix); }
        else blk(i); }
      for (const im of real) im.instanceMatrix.needsUpdate = true; H.done(); } };
  for (let i = 0; i < n; i++) H.hide(i); H.done(); CROWDS.push(H);
  return H;
}


function stripeMat(len) { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d');
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f3ead6' : '#b8322a'; g.fillRect(i * 16, 0, 16, 8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(len / 3.2, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.88 }); }
function sculptMat(seed) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); const r = rng(seed);
  g.fillStyle = '#efe3c6'; g.fillRect(0, 0, 512, 128);
  const pal = ['#2e7d5b', '#c8102e', '#2c5aa0', '#f2c14e', '#e86a2b', '#8e44ad', '#f7f1e0'];
  for (let x = 6; x < 512; x += 42) { g.fillStyle = '#d6c49c'; g.fillRect(x, 14, 34, 100); g.fillStyle = pal[(r() * pal.length) | 0]; g.beginPath(); g.ellipse(x + 17, 46, 8, 9, 0, 0, 7); g.fill(); g.fillRect(x + 9, 56, 16, 40); g.fillStyle = pal[(r() * pal.length) | 0]; g.fillRect(x + 6, 96, 22, 14); }
  g.fillStyle = '#c9772f'; g.fillRect(0, 0, 512, 8); g.fillRect(0, 120, 512, 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }); }
function dressGopuram(gp, seed) { const m = sculptMat(seed); gp.traverse((o) => { if (o.isMesh && o.geometry.type === 'BoxGeometry' && o.position.y > 3.2 && o.geometry.parameters.height > 1) o.material = m; }); }


// ---------- reference-matched Tirumala pieces (white rajagopuram, arched frontage, clock tower, plaza) ----------
function ctex(w, h, draw, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; }
const T = {
  niche: (rx) => ctex(256, 128, (g, w, h) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h); for (let x = 10; x < w; x += 32) { g.fillStyle = '#d9d4c8'; g.fillRect(x - 4, 18, 22, 96); g.fillStyle = '#3b3530'; g.fillRect(x + 2, 34, 10, 56); g.fillStyle = '#e4dfd4'; g.beginPath(); g.arc(x + 7, 30, 9, Math.PI, 0); g.fill(); } g.fillStyle = '#cfc8ba'; g.fillRect(0, 0, w, 7); g.fillRect(0, h - 9, w, 9); }, rx, 1),
  arches: (rx) => ctex(512, 256, (g, w, h) => { g.fillStyle = '#f6f4ef'; g.fillRect(0, 0, w, h); for (let x = 8; x < w; x += 42) { g.fillStyle = '#2f5d9a'; g.beginPath(); g.moveTo(x, 150); g.lineTo(x, 70); g.arc(x + 15, 70, 15, Math.PI, 0); g.lineTo(x + 30, 150); g.fill(); g.fillStyle = '#dfe9f5'; g.beginPath(); g.moveTo(x + 5, 145); g.lineTo(x + 5, 72); g.arc(x + 15, 72, 10, Math.PI, 0); g.lineTo(x + 25, 145); g.fill(); }
    g.fillStyle = '#7a4a2a'; g.fillRect(0, 175, w, 81); for (let x = 0; x < w; x += 9) { g.fillStyle = x % 18 ? '#6a3f22' : '#86542f'; g.fillRect(x, 175, 9, 81); } g.fillStyle = '#2a1a10'; for (let x = 20; x < w; x += 64) g.fillRect(x, 200, 40, 56); }, rx, 1),
  wood: (rx) => ctex(128, 64, (g, w, h) => { for (let x = 0; x < w; x += 8) { g.fillStyle = (x / 8) % 2 ? '#6e4226' : '#7f4f2e'; g.fillRect(x, 0, 8, h); } }, rx, 1),
  windows: (rx, ry) => ctex(128, 128, (g, w, h) => { g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, h); for (let y = 8; y < h; y += 32) for (let x = 8; x < w; x += 30) { g.fillStyle = '#5d6670'; g.fillRect(x, y, 18, 16); g.fillStyle = '#e9e6de'; g.fillRect(x + 8, y, 2, 16); } }, rx, ry),
  grill: (rx, ry) => ctex(128, 128, (g, w, h) => { g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, w, h); for (let y = 10; y < h; y += 42) { g.fillStyle = '#4b535c'; g.fillRect(4, y, w - 8, 26); g.fillStyle = '#c9ced3'; for (let x = 6; x < w - 4; x += 6) g.fillRect(x, y, 2, 26); } }, rx, ry),
  tiles: (rx, ry) => ctex(128, 128, (g, w, h) => { g.fillStyle = '#c9c6c0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a9a59d'; g.lineWidth = 2; for (let i = 0; i <= w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }, rx, ry),
  lotus: (rx) => ctex(512, 96, (g, w, h) => { g.fillStyle = '#2d5fb0'; g.fillRect(0, 0, w, h); for (let x = 40; x < w; x += 128) { g.fillStyle = '#f4a6c0'; for (let k = -2; k <= 2; k++) { g.beginPath(); g.ellipse(x + k * 12, 52 - Math.abs(k) * 2, 9, 26, k * 0.35, 0, 7); g.fill(); } g.fillStyle = '#3e9a4a'; g.fillRect(x - 30, 72, 60, 6); } g.fillStyle = '#f2c14e'; g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6); }, rx, 1),
};
const tm = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, ...o });
function makeRajagopuram() {
  const g = new THREE.Group(); const white = std(0xf4f1ea, { roughness: 0.85 }); const G = gold();
  const low = box(26, 4.5, 14.2, tm(T.wood(10))); low.position.y = 2.25; g.add(low);
  const up = box(26, 6.5, 14, tm(T.niche(5))); up.position.y = 7.75; g.add(up);
  const door = box(5, 8.5, 0.3, std(0x1d140e)); door.position.set(0, 4.25, 7.15); g.add(door);
  let y = 11; let w = 24, d = 12.4;
  for (let k = 0; k < 9; k++) { const t = box(w, 3.1, d, tm(T.niche(Math.max(1, w / 5)))); t.position.y = y + 1.55; g.add(t); const c = box(w + 0.7, 0.35, d + 0.7, white); c.position.y = y + 3.1; g.add(c); y += 3.45; w -= 2.0; d -= 0.82; }
  const bg = new THREE.CylinderGeometry(d * 0.42, d * 0.42, w, 24, 1, false, 0, Math.PI); bg.rotateZ(Math.PI / 2); const br = mesh(bg, white); br.position.y = y; g.add(br);
  for (let i = 0; i < 7; i++) { const k = kalasam(G, 0.75); k.position.set((i - 3) * w / 7.5, y + d * 0.4, 0); g.add(k); }
  for (const sx of [-1, 1]) { const h = mesh(new THREE.ConeGeometry(0.55, 2.6, 10), white); h.position.set(sx * (w / 2 + 0.6), y + 1.0, 0); h.rotation.z = -sx * 0.5; g.add(h); }
  return g;
}
function makeClockTower() {
  const g = new THREE.Group(); const wd = std(0x3a2618, { roughness: 0.7 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = box(0.45, 15, 0.45, wd); p.position.set(sx * 1.8, 7.5, sz * 1.8); g.add(p); }
  for (const y of [4, 8, 11.5]) for (const [w, d, x, z] of [[4, 0.3, 0, 1.8], [4, 0.3, 0, -1.8], [0.3, 4, 1.8, 0], [0.3, 4, -1.8, 0]]) { const b = box(w, 0.3, d, wd); b.position.set(x, y, z); g.add(b); }
  const top = box(4.6, 4.2, 4.6, wd); top.position.y = 15.4; g.add(top); const cap = box(5.2, 0.5, 5.2, std(0x2a1a10)); cap.position.y = 17.7; g.add(cap);
  const nt = ctex(256, 256, (c, w, h) => { c.fillStyle = '#8a1c1c'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.strokeStyle = '#f2c14e'; c.lineWidth = 10; c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(70, 50); c.lineTo(100, 50); c.lineTo(108, 170); c.quadraticCurveTo(128, 196, 148, 170); c.lineTo(156, 50); c.lineTo(186, 50); c.lineTo(176, 180); c.quadraticCurveTo(128, 232, 80, 180); c.closePath(); c.fill(); c.fillStyle = '#e0262b'; c.fillRect(120, 60, 16, 130); });
  for (const sd of [1, -1]) { const disc = new THREE.Mesh(new THREE.CircleGeometry(1.8, 40), new THREE.MeshStandardMaterial({ map: nt, roughness: 0.6 })); disc.position.set(0, 15.4, sd * 2.32); if (sd < 0) disc.rotation.y = Math.PI; g.add(disc); }
  return g;
}
function makeKiosk() { const g = new THREE.Group(); const c = mesh(new THREE.CylinderGeometry(0.9, 0.9, 6, 20), std(0x23467e, { roughness: 0.6 })); c.position.y = 3; g.add(c);
  const ring = mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.5, 20), gold()); ring.position.y = 6.2; g.add(ring); const dm = mesh(new THREE.SphereGeometry(1.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold()); dm.scale.y = 1.2; dm.position.y = 6.4; g.add(dm);
  const k = kalasam(gold(), 0.5); k.position.y = 7.7; g.add(k); return g; }
function railings(scene, segs) { // segs: [x0,z0,x1,z1]
  const pts = []; for (const [x0, z0, x1, z1] of segs) { const L = Math.hypot(x1 - x0, z1 - z0); const n = Math.ceil(L / 2.2); for (let i = 0; i <= n; i++) pts.push([lerp(x0, x1, i / n), lerp(z0, z1, i / n), Math.atan2(x1 - x0, z1 - z0), L / n]); }
  const m = std(0x9aa2aa, { metalness: 0.6, roughness: 0.35 });
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 1.0, 0.06), m, pts.length); const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.05, 1), m, pts.length * 2);
  const o = new THREE.Object3D(); pts.forEach(([x, z, a, l], i) => { o.position.set(x, 0.62, z); o.rotation.set(0, a, 0); o.scale.set(1, 1, 1); o.updateMatrix(); posts.setMatrixAt(i, o.matrix);
    for (const [k, yy] of [[0, 1.05], [1, 0.6]]) { o.position.set(x + Math.sin(a) * l / 2, yy, z + Math.cos(a) * l / 2); o.scale.set(1, 1, l); o.updateMatrix(); rails.setMatrixAt(i * 2 + k, o.matrix); } });
  posts.castShadow = rails.castShadow = true; scene.add(posts, rails); }
function buntings(scene, strings) { // strings: [x0,z0,x1,z1,y]
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.22, 0, 0, 0.22, 0, 0, 0, -0.42, 0]), 3)); tri.computeVertexNormals();
  const per = 46; const im = new THREE.InstancedMesh(tri, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), strings.length * per);
  const o = new THREE.Object3D(), c = new THREE.Color(); const pal = [0xe84d8a, 0xf2c14e, 0x2e9d5b, 0x2c7ad6, 0xff8c1a, 0xffffff]; let i = 0;
  for (const [x0, z0, x1, z1, y] of strings) for (let k = 0; k < per; k++) { const u = k / (per - 1); o.position.set(lerp(x0, x1, u), y - Math.sin(Math.PI * u) * 1.6, lerp(z0, z1, u)); o.rotation.set(0, Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); c.setHex(pal[k % pal.length]); im.setColorAt(i, c); i++; }
  scene.add(im); for (const [x0, z0, x1, z1] of strings) for (const [x, z] of [[x0, z0], [x1, z1]]) { const p = mesh(new THREE.CylinderGeometry(0.1, 0.12, 14, 8), std(0xd8d0c0)); p.position.set(x, 7, z); scene.add(p); } }

// ---------- the Vaikunta Dwaram door ----------
function makeDoor() {
  const g = new THREE.Group(); const G = gold(), Br = brass();
  const wallM = std(0xe9dcc0, { roughness: 0.9 });
  // wall with an opening 3.4 x 5.2
  const wl = box(8, 7.5, 1.2, wallM); wl.position.set(-5.7, 3.75, 0); g.add(wl);
  const wr = box(8, 7.5, 1.2, wallM); wr.position.set(5.7, 3.75, 0); g.add(wr);
  const wt = box(3.4, 2.3, 1.2, wallM); wt.position.set(0, 6.35, 0); g.add(wt);
  for (const sx of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.2, 20), G); p.position.set(sx * 2.0, 2.6, -0.75); g.add(p);
    const cap = box(0.95, 0.35, 0.95, G); cap.position.set(sx * 2.0, 5.3, -0.75); g.add(cap); }
  const lintel = box(4.8, 0.55, 0.5, G); lintel.position.set(0, 5.6, -0.75); g.add(lintel);
  const arch = mesh(new THREE.TorusGeometry(2.25, 0.16, 10, 40, Math.PI), G); arch.position.set(0, 5.85, -0.8); g.add(arch);
  for (let i = -2; i <= 2; i++) { const k = kalasam(G, 0.32); k.position.set(i * 0.9, 5.88 + (2 - Math.abs(i)) * 0.6, -0.8); g.add(k); }
  // light behind
  const glowM = new THREE.MeshBasicMaterial({ color: 0xfff0b0, toneMapped: false });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.2), glowM); back.position.set(0, 2.6, 1.0); back.rotation.y = Math.PI; g.add(back);
  // leaves
  const leaves = [];
  const studG = new THREE.SphereGeometry(0.06, 8, 6);
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * 1.7, 0, -0.1); g.add(piv);
    const leaf = new THREE.Group(); piv.add(leaf);
    const pnl = box(1.68, 5.1, 0.16, G); pnl.position.set(-sx * 0.84, 2.58, 0); leaf.add(pnl);
    for (let r = 0; r < 5; r++) { const bar = box(1.6, 0.08, 0.06, G); bar.position.set(-sx * 0.84, 0.6 + r * 1.05, -0.11); leaf.add(bar); }
    const studs = new THREE.InstancedMesh(studG, G, 4 * 18); let k = 0; const o = new THREE.Object3D();
    for (let r = 0; r < 18; r++) for (let c = 0; c < 4; c++) { o.position.set(-sx * (0.2 + c * 0.42), 0.3 + r * 0.27, -0.1); o.updateMatrix(); studs.setMatrixAt(k++, o.matrix); }
    leaf.add(studs);
    const ring = mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 16), G); ring.position.set(-sx * 1.5, 2.6, -0.16); leaf.add(ring);
    leaves.push({ piv, sx });
  }
  // garlands on the frame
  const gar = []; for (const sx of [-1, 1]) { const ga = new Garland({ points: [[sx * 2.3, 5.4, -1.0], [sx * 1.2, 4.6, -1.05], [0, 4.4, -1.08]], beads: 40, scale: 0.13, seed: sx + 5 }); g.add(ga.group); gar.push(ga); }
  const light = new THREE.PointLight(0xffd48a, 0, 30, 1.6); light.position.set(0, 2.8, -1.5); g.add(light);
  g.userData = { leaves, light, glowM };
  return g;
}

// ---------- golden chariot ----------
function makeRatham() {
  const g = new THREE.Group(); const G = gold(), wood = std(0x6b3a1e, { roughness: 0.8 });
  const base = box(5, 1.6, 6, wood); base.position.y = 1.9; g.add(base);
  const wheelG = new THREE.CylinderGeometry(1.35, 1.35, 0.5, 28); const wheels = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = mesh(wheelG, std(0x3a2414)); w.rotation.z = Math.PI / 2; w.position.set(sx * 2.7, 1.35, sz * 1.9); g.add(w); wheels.push(w);
    const hub = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.56, 16), G); hub.rotation.z = Math.PI / 2; hub.position.copy(w.position); g.add(hub); }
  let y = 2.7; for (let k = 0; k < 3; k++) { const s = 4.6 - k * 0.7; const t = box(s, 0.7, s * 1.1, G); t.position.y = y + 0.35; g.add(t); y += 0.7; }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.2, 12), G); p.position.set(sx * 1.3, y + 1.6, sz * 1.5); g.add(p); }
  const inner = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffe7a0, toneMapped: false })); inner.position.y = y + 1.2; inner.scale.set(0.8, 1.3, 0.8); g.add(inner);
  const curtain = box(2.6, 1.0, 3.0, std(0xc8102e)); curtain.position.y = y + 3.0; g.add(curtain);
  const dome = mesh(new THREE.SphereGeometry(1.9, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), G); dome.scale.y = 1.4; dome.position.y = y + 3.5; g.add(dome);
  const k = kalasam(G, 0.9); k.position.y = y + 6.1; g.add(k);
  for (const sx of [-1, 1]) { const f = box(0.04, 1.2, 0.8, std(0xff8c1a)); f.position.set(sx * 2.3, y + 4.2, 0); g.add(f); }
  const lt = new THREE.PointLight(0xffd27a, 20, 12, 1.5); lt.position.y = y + 1.2; g.add(lt);
  g.userData = { wheels };
  return g;
}

// ---------- queue complex ----------
export const QC = { x0: 130, z0: -152, cw: 16, cd: 12, cols: 6, corr: 4 };
function qcCell(col, row) { const x = QC.x0 + col * QC.cw, z = row === 0 ? QC.z0 : QC.z0 + QC.cd + QC.corr; return { x, z, cx: x + QC.cw / 2, cz: z + QC.cd / 2 }; }
function makeQC(scene) {
  const g = new THREE.Group(); scene.add(g);
  const floorM = std(0x8e8780, { roughness: 0.45 }), wallM = std(0xf0dfb4, { roughness: 0.85 }), bandM = std(0x2f6fb0, { roughness: 0.7 }), steel = std(0xb8bec4, { metalness: 0.6, roughness: 0.35 });
  const W = QC.cols * QC.cw, D = QC.cd * 2 + QC.corr;
  const fl = box(W + 2, 0.3, D + 2, floorM); fl.position.set(QC.x0 + W / 2, 0.15, QC.z0 + D / 2); g.add(fl);
  const barG = new THREE.CylinderGeometry(0.035, 0.035, 2.6, 6);
  const nBars = QC.cols * 2 * 60; const bars = new THREE.InstancedMesh(barG, steel, nBars); let bi = 0; const o = new THREE.Object3D();
  const gates = [], benches = [];
  const benchG = new THREE.BoxGeometry(QC.cw - 3, 0.12, 0.5);
  for (let row = 0; row < 2; row++) for (let col = 0; col < QC.cols; col++) {
    const c = qcCell(col, row);
    // side walls (x) between cells + outer wall
    for (const xx of [c.x, c.x + QC.cw]) { const wl = box(0.3, 3.0, QC.cd, wallM); wl.position.set(xx, 1.8, c.cz); g.add(wl); const b = box(0.32, 0.8, QC.cd, bandM); b.position.set(xx, 0.7, c.cz); g.add(b); }
    // outer wall (away from corridor)
    const oz = row === 0 ? c.z : c.z + QC.cd; const ow = box(QC.cw, 3.0, 0.3, wallM); ow.position.set(c.cx, 1.8, oz); g.add(ow);
    const ob = box(QC.cw, 0.8, 0.32, bandM); ob.position.set(c.cx, 0.7, oz); g.add(ob);
    // grill on corridor side, with a 4 m gate in the middle
    const gz = row === 0 ? c.z + QC.cd : c.z;
    for (let i = 0; i <= 52; i++) { const xx = c.x + 0.3 + i * (QC.cw - 0.6) / 52; if (Math.abs(xx - c.cx) < 2) continue; o.position.set(xx, 1.6, gz); o.updateMatrix(); bars.setMatrixAt(bi++, o.matrix); }
    const rail = box(QC.cw, 0.1, 0.12, steel); rail.position.set(c.cx, 2.9, gz); g.add(rail);
    const gate = new THREE.Group(); for (let i = 0; i < 14; i++) { const b = mesh(barG, steel); b.position.set(-1.95 + i * 0.3, 1.6, 0); gate.add(b); }
    const gr = box(4, 0.1, 0.1, steel); gr.position.y = 2.9; gate.add(gr); const gr2 = gr.clone(); gr2.position.y = 0.4; gate.add(gr2);
    gate.position.set(c.cx, 0, gz); g.add(gate); gates.push({ gate, cx: c.cx, row, col });
    // benches
    for (let k = 0; k < 4; k++) { const bz = row === 0 ? c.z + 1.6 + k * 2.3 : c.z + QC.cd - 1.6 - k * 2.3; const bn = mesh(benchG, steel); bn.position.set(c.cx, 0.75, bz); g.add(bn);
      for (const sx of [-1, 1]) { const lg = box(0.08, 0.45, 0.4, steel); lg.position.set(c.cx + sx * (QC.cw / 2 - 2), 0.52, bz); g.add(lg); } benches.push(bz); }
    // tube lights
    const tl = mesh(new THREE.BoxGeometry(1.2, 0.06, 0.08), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); tl.position.set(c.cx, 2.95, oz + (row === 0 ? 0.25 : -0.25)); g.add(tl);
  }
  for (let i = bi; i < nBars; i++) { o.position.set(0, -999, 0); o.updateMatrix(); bars.setMatrixAt(i, o.matrix); }
  bars.castShadow = true; g.add(bars);
  // corridor end walls
  const roof = new THREE.Group(); g.add(roof);
  for (let row = 0; row < 2; row++) { const c = qcCell(0, row); const r = box(W, 0.3, QC.cd, std(0xd8d0c0)); r.position.set(QC.x0 + W / 2, 3.45, c.cz); roof.add(r); }
  const cr = box(W, 0.3, QC.corr, std(0xc9c0ae)); cr.position.set(QC.x0 + W / 2, 3.45, QC.z0 + QC.cd + QC.corr / 2); roof.add(cr);
  // cups / plates props (inside cell 0 row 1)
  return { g, gates, roof, cell: qcCell };
}

// ---------- pushkarini ----------
export const PK = { x: -100, z: -10, hs: 24, depth: 5 };
function makePushkarini(scene) {
  const g = new THREE.Group(); g.position.set(PK.x, 0, PK.z); scene.add(g);
  const stone = std(0xb59f84, { roughness: 0.92 }), stone2 = std(0xc9b496, { roughness: 0.92 });
  const steps = 10; const top = PK.depth;
  // rim platform (raised) and steps going down inward to the water
  for (let k = 0; k < steps; k++) {
    const hs = PK.hs - k * 1.0, y = top - k * (top - 0.4) / steps; const m = k % 2 ? stone : stone2;
    for (const [w, d, x, z] of [[hs * 2, 1.0, 0, -hs + 0.5], [hs * 2, 1.0, 0, hs - 0.5], [1.0, hs * 2, -hs + 0.5, 0], [1.0, hs * 2, hs - 0.5, 0]]) { const b = box(w, y, d, m); b.position.set(x, y / 2, z); g.add(b); }
  }
  const rim = box(PK.hs * 2 + 8, top, 4, stone2); for (const [x, z, ry] of [[0, -PK.hs - 2, 0], [0, PK.hs + 2, 0], [-PK.hs - 2, 0, Math.PI / 2], [PK.hs + 2, 0, Math.PI / 2]]) { const r = rim.clone(); r.position.set(x, top / 2, z); r.rotation.y = ry; g.add(r); }
  const waterM = new THREE.MeshStandardMaterial({ color: 0x2f7f86, roughness: 0.08, metalness: 0.15, envMapIntensity: 1.4 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(PK.hs * 2, PK.hs * 2, 80, 80), waterM); water.rotation.x = -Math.PI / 2; water.position.y = 0.7; water.receiveShadow = true; g.add(water);
  // central mandapam
  const md = new THREE.Group(); g.add(md);
  const pl = box(6, 1.2, 6, stone2); pl.position.y = 0.6; md.add(pl);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(0.25, 0.25, 3.2, 12), stone); p.position.set(sx * 2.3, 2.8, sz * 2.3); md.add(p); }
  const rf = box(6.4, 0.5, 6.4, stone2); rf.position.y = 4.6; md.add(rf);
  const dm = mesh(new THREE.SphereGeometry(1.6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold()); dm.position.y = 4.85; md.add(dm);
  // ripples (for chakra snanam)
  const ripM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const rips = []; for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 48), ripM.clone()); r.rotation.x = -Math.PI / 2; r.position.set(0, 0.72, 7); g.add(r); rips.push(r); }
  // chakra (Sudarshana)
  const ch = new THREE.Group(); const G = gold();
  const rr = mesh(new THREE.TorusGeometry(0.9, 0.11, 12, 40), G); ch.add(rr);
  for (let i = 0; i < 12; i++) { const s = box(0.07, 0.9, 0.06, G); s.rotation.z = i * Math.PI / 6; s.position.set(Math.sin(-i * Math.PI / 6) * 0.45, Math.cos(i * Math.PI / 6) * 0.45, 0); ch.add(s); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const f = mesh(new THREE.ConeGeometry(0.1, 0.3, 6), G); f.position.set(Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0); f.rotation.z = a - Math.PI / 2; ch.add(f); }
  const hub = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16), G); hub.rotation.x = Math.PI / 2; ch.add(hub);
  ch.position.set(0, 3, 7); g.add(ch);
  return { g, water, rips, chakra: ch };
}

// ---------- town buildings ----------
function makeTown(scene, avoid) {
  const n = 520; const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const im = new THREE.InstancedMesh(geo, tm(T.windows(2, 3)), n); im.castShadow = true; im.receiveShadow = true;
  const r = rng(11), o = new THREE.Object3D(), c = new THREE.Color(); let k = 0; const pal = [0xffffff, 0xfbfaf6, 0xf3efe6, 0xfff7ee, 0xeef3f6, 0xfdf3f3];
  for (let tries = 0; tries < 6000 && k < n; tries++) {
    const a = r() * Math.PI * 2, rad = 95 + r() * 150; const x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.9;
    if (avoid(x, z)) continue;
    const w = 8 + r() * 10, d = 8 + r() * 10, h = 5 + r() * 12;
    o.position.set(x, 0, z); o.scale.set(w, h, d); o.rotation.y = Math.round(a / (Math.PI / 2)) * Math.PI / 2 + (r() - 0.5) * 0.1; o.updateMatrix(); im.setMatrixAt(k, o.matrix);
    c.setHex(pal[(r() * pal.length) | 0]); im.setColorAt(k, c); k++;
  }
  im.count = k; scene.add(im);
  const tn = 700; const tg = new THREE.IcosahedronGeometry(1, 1); const trees = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), tn); trees.castShadow = true; let q = 0;
  for (let tries = 0; tries < 9000 && q < tn; tries++) { const a = r() * Math.PI * 2, rad = 70 + r() * 220; const x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.95; if (avoid(x, z)) continue;
    const s2 = 2.2 + r() * 2.6; o.position.set(x, s2 * 0.9, z); o.scale.set(s2, s2 * 1.1, s2); o.rotation.set(0, r() * 6, 0); o.updateMatrix(); trees.setMatrixAt(q, o.matrix); c.setHSL(0.26 + r() * 0.06, 0.45, 0.22 + r() * 0.1); trees.setColorAt(q, c); q++; }
  trees.count = q; scene.add(trees);
  return im;
}

export function buildWorld(scene) {
  const sky = makeSky(scene, { top: 0x3a78d6, mid: 0xbcdcff, bottom: 0xf3f8ff, clouds: 16, seed: 4 });
  const { h: hemi, d: sun } = dayLights(scene, { sun: [-70, 110, 60], intensity: 3.0, hemi: 0.95, size: 80, far: 500, mapSize: 2048 });
  // terrain: Tirumala plateau ringed by Seshachalam hills
  const hgt = (x, z) => { const r = Math.hypot(x, z * 1.1); const n = noise.noise(x * 0.006, z * 0.006), n2 = noise.noise(x * 0.03, z * 0.03);
    return smooth(300, 470, r) * (55 + 45 * n) + smooth(285, 340, r) * 4 * n2; };
  const ter = makeTerrain({ size: 1600, seg: 160, h: hgt, colorFn: (c, x, y, z, ny) => {
    const n = noise.noise(x * 0.05, z * 0.05); const r = Math.hypot(x, z);
    if (r < 295) { const gN = noise.noise(x * 0.012 + 3, z * 0.012); if (gN > 0.25 && !(x > 80 && x < 260 && z > -200 && z < -90)) c.setRGB(0.3 + 0.04 * n, 0.44 + 0.05 * n, 0.2); else c.setRGB(0.33 + 0.03 * n, 0.32 + 0.03 * n, 0.31 + 0.03 * n); } else c.setRGB(0.25 + 0.05 * n, 0.4 + 0.06 * n, 0.18 + 0.03 * n);
    if (ny < 0.8 && r > 295) c.lerp(new THREE.Color(0.48, 0.38, 0.3), 0.6); c.convertSRGBToLinear(); } });
  scene.add(ter);
  scene.add(makeForest(2600, (r) => { for (;;) { const a = r() * Math.PI * 2, rad = 325 + r() * 420; const x = Math.cos(a) * rad, z = Math.sin(a) * rad; return [x, hgt(x, z), z]; } }, { seed: 9, smin: 3, smax: 7 }));
  // paved plaza + mada streets
  const court = box(70, 0.12, 100, std(0x8c7d6c, { roughness: 0.9 }), { cast: false }); court.position.set(0, 0.06, 0); scene.add(court);
  const madaM = tm(T.tiles(30, 6), { roughness: 0.9 });
  for (const [w, d, x, z] of [[124, 22, 0, -61], [14, 122, -42, 0], [14, 122, 42, 0]]) { const m = box(w, 0.14, d, madaM, { cast: false }); m.position.set(x, 0.08, z); scene.add(m); }
  const plaza = box(140, 0.14, 56, tm(T.tiles(36, 14), { roughness: 0.9 }), { cast: false }); plaza.position.set(0, 0.08, 78); scene.add(plaza);
  const carpet = box(3.2, 0.05, 48, std(0xb3121c, { roughness: 0.9 }), { cast: false }); carpet.position.set(4.5, 0.17, 82); scene.add(carpet);
  railings(scene, [[2.6, 76, 2.6, 106], [6.4, 76, 6.4, 106], [-6, 78, -6, 104], [-14, 78, -14, 104], [-22, 78, -22, 104], [19, 78, 19, 104]]);
  const fr = [[-41, 53, 30], [41, 53, 30]]; for (const [x, z, w] of fr) { const lo = box(w, 4.5, 6, tm(T.wood(w / 3))); lo.position.set(x, 2.25, z); scene.add(lo);
    const hi = box(w, 5, 6, tm(T.arches(w / 10))); hi.position.set(x, 7, z); scene.add(hi); const rf = box(w + 0.6, 0.6, 6.6, std(0x6e4226)); rf.position.set(x, 9.8, z); scene.add(rf);
    const hd = box(w - 2, 2.2, 0.3, tm(T.lotus(w / 12))); hd.position.set(x, 1.1, z + 3.6); scene.add(hd); }
  const ct = makeClockTower(); ct.position.set(0, 0, 61); scene.add(ct);
  for (const sx of [-1, 1]) { const k = makeKiosk(); k.position.set(sx * 11, 0, 59); scene.add(k); }
  buntings(scene, [[-60, 70, 60, 70, 13], [-60, 90, 60, 90, 13], [-48, 58, -48, 104, 13], [-30, 58, -30, 104, 13], [30, 58, 30, 104, 13], [48, 58, 48, 104, 13]]);

  // temple: outer prakaram
  const wallM = std(0xf2efe8, { roughness: 0.88 }), roofM = std(0x7a5a40, { roughness: 0.9 });
  const ow = (w, d, x, z) => { const b = box(w, 7, d, wallM); b.position.set(x, 3.5, z); scene.add(b); };
  ow(70, 1.6, 0, -50); ow(1.6, 100, -35, 0); ow(1.6, 100, 35, 0); ow(25.6, 1.6, -22.2, 50); ow(25.6, 1.6, 22.2, 50);
  // prakaram mandapam roofs (brown) with white parapet + small domes
  const domeG = new THREE.SphereGeometry(0.9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const [w, d, x, z] of [[68, 8, 0, -45.2], [68, 8, 0, 45.2], [8, 84, -30.2, 0], [8, 84, 30.2, 0]]) { const r = box(w, 0.5, d, roofM); r.position.set(x, 6.6, z); scene.add(r);
    const pp = d > w ? box(0.3, 0.8, d, wallM) : box(w, 0.8, 0.3, wallM); if (d > w) pp.position.set(x + (x > 0 ? -w / 2 : w / 2), 7.2, z); else pp.position.set(x, 7.2, z + (z > 0 ? -d / 2 : d / 2)); scene.add(pp); }
  for (const [x, z] of [[-34, -49], [34, -49], [-34, 49], [34, 49], [-34, 0], [34, 0], [-17, -49], [17, -49], [-17, 49], [17, 49], [-34, -25], [34, -25], [-34, 25], [34, 25]]) { const dm = mesh(domeG, wallM); dm.position.set(x, 7.6, z); dm.scale.y = 1.3; scene.add(dm); const kk = kalasam(gold(), 0.3); kk.position.set(x, 8.7, z); scene.add(kk); }
  const gop = makeRajagopuram(); gop.scale.setScalar(0.72); gop.position.set(0, 0, 50); scene.add(gop);
  // inner prakaram
  const iw = (w, d, x, z) => { const b = box(w, 5, d, wallM); b.position.set(x, 2.5, z); scene.add(b); };
  iw(1.4, 44, -18, 0); iw(1.4, 44, 18, 0); iw(36, 1.4, 0, 22);
  iw(12.6, 1.4, -11.7, -22); iw(12.6, 1.4, 11.7, -22);
  const door = makeDoor(); door.position.set(0, 0, -22.3); door.scale.setScalar(0.8); scene.add(door);
  const lamps = []; for (const x of [-9, -6, -3.4, 3.4, 6, 9]) { const st = mesh(new THREE.CylinderGeometry(0.08, 0.2, 1.6, 12), brass()); st.position.set(x, 0.8, -24.2); scene.add(st);
    const f = flame(); f.scale.setScalar(2.2); f.position.set(x, 1.75, -24.2); scene.add(f); const pl = new THREE.PointLight(0xffa040, 0, 9, 1.8); pl.position.set(x, 2.1, -24.5); scene.add(pl); lamps.push({ f, pl }); }
  // Ananda Nilayam (sanctum + gold vimana)
  const vim = makeVimana({ s: 0.85 }); vim.position.set(0, 0, 0); scene.add(vim);
  // vaikunta path glow (square ring around the sanctum)
  const pathM = new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const pathG = new THREE.Group(); scene.add(pathG);
  for (const [w, d, x, z] of [[19, 2.2, 0, -8.6], [19, 2.2, 0, 8.6], [2.2, 15, -8.6, 0], [2.2, 15, 8.6, 0]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), pathM); p.position.set(x, 0.2, z); pathG.add(p); }
  // dhwaja stambham
  const dh = mesh(new THREE.CylinderGeometry(0.35, 0.5, 14, 16), gold()); dh.position.set(0, 7, 32); scene.add(dh);
  // queue complex + pushkarini + town
  const qc = makeQC(scene);
  const pk = makePushkarini(scene);
  { const sx0 = QC.x0 - 1, sx1 = QC.x0 + QC.cols * QC.cw + 1, sz0 = QC.z0 - 1, sz1 = QC.z0 + QC.cd * 2 + QC.corr + 1; const Wd2 = sx1 - sx0, Dd = sz1 - sz0, Hh = 13;
    const shell = qc.roof; const gm = tm(T.grill(Wd2 / 6, 3)), gm2 = tm(T.grill(Dd / 6, 3));
    for (const [w, d, x, z, m] of [[Wd2, 0.4, (sx0 + sx1) / 2, sz1, gm], [Wd2, 0.4, (sx0 + sx1) / 2, sz0, gm], [0.4, Dd, sx1, (sz0 + sz1) / 2, gm2]]) { const b = box(w, Hh, d, m); b.position.set(x, Hh / 2, z); shell.add(b); }
    const wl = box(0.4, Hh - 3.6, Dd, gm2); wl.position.set(sx0, 3.6 + (Hh - 3.6) / 2, (sz0 + sz1) / 2); shell.add(wl);
    const top = box(Wd2, 0.5, Dd, std(0xe9e6df)); top.position.set((sx0 + sx1) / 2, Hh, (sz0 + sz1) / 2); shell.add(top);
    const sg = ctex(1024, 256, (g, w, h) => { g.fillStyle = '#1f6b3a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 74px "Nirmala UI","Gautami",sans-serif'; g.fillText('వైకుంఠం క్యూ కాంప్లెక్స్ - 2', w / 2, 100); g.font = 'bold 64px "Segoe UI",Arial'; g.fillText('VAIKUNTAM QUEUE COMPLEX - II', w / 2, 200); });
    for (const [x, z, ry] of [[QC.x0 + 22, sz1 + 0.3, 0], [sx0 - 0.3, sz0 + 8, -Math.PI / 2]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(16, 4), new THREE.MeshStandardMaterial({ map: sg, roughness: 0.6 })); b.position.set(x, 9.5, z); b.rotation.y = ry; shell.add(b); }
    // caged queue line leading to the corridor (z = corridor centre)
    const cz = QC.z0 + QC.cd + QC.corr / 2; const steel = std(0xaab1b8, { metalness: 0.6, roughness: 0.35 }); const barG = new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6);
    const nb = 2 * 110; const bars = new THREE.InstancedMesh(barG, steel, nb); const o = new THREE.Object3D(); let bi = 0;
    for (const sd of [-1.8, 1.8]) for (let i = 0; i < 110; i++) { o.position.set(100 + i * 0.27, 1.45, cz + sd); o.updateMatrix(); bars.setMatrixAt(bi++, o.matrix); } scene.add(bars);
    const roof = box(30, 0.08, 4.2, new THREE.MeshStandardMaterial({ color: 0xc9d2da, roughness: 0.4, metalness: 0.3 })); roof.position.set(115, 2.95, cz); scene.add(roof);
    for (const sd of [-1.8, 1.8]) { const rl = box(30, 0.08, 0.08, steel); rl.position.set(115, 2.75, cz + sd); scene.add(rl); }
    const redM = std(0xc8102e, { roughness: 0.5 }); for (const sd of [-1, 1]) { const fr = new THREE.Group(); for (const [w, h, x, y] of [[0.08, 2.4, 0, 1.2], [0.08, 2.4, 1.7, 1.2], [1.7, 0.08, 0.85, 2.4], [1.7, 0.08, 0.85, 0.3]]) { const b = box(w, h, 0.08, redM); b.position.set(x, y, 0); fr.add(b); }
      for (let i = 1; i < 6; i++) { const b = box(0.04, 2.1, 0.04, redM); b.position.set(i * 0.28, 1.35, 0); fr.add(b); } fr.position.set(127.4, 0.14, cz + sd * 1.75); fr.rotation.y = sd > 0 ? -Math.PI / 2 : Math.PI / 2; scene.add(fr); }
    const ql = ctex(512, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1d4fa3'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#1d4fa3'; g.font = 'bold 54px "Nirmala UI",sans-serif'; g.textAlign = 'center'; g.fillText('క్యూ లైన్ | QUEUE LINE', w / 2, 84); });
    const qs = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), new THREE.MeshBasicMaterial({ map: ql })); qs.position.set(100.2, 3.6, cz); qs.rotation.y = -Math.PI / 2; scene.add(qs); }
  const town = makeTown(scene, (x, z) => (Math.abs(x) < 72 && Math.abs(z) < 108) || (x > 92 && x < 132 && z > -146 && z < -130) || (x > 80 && x < 260 && z > -200 && z < -90) || (x > -140 && x < -55 && z > -50 && z < 30) || (x > 160 && x < 215 && z > 95 && z < 150));
  // local temple (for the ending) — in a plain village plot far away
  const lt = new THREE.Group(); lt.position.set(185, 0, 122); scene.add(lt);
  const ltg = makeRajagopuram(); ltg.scale.setScalar(0.42); lt.add(ltg);
  const ltw = box(30, 3, 1, wallM); ltw.position.set(0, 1.5, 0); lt.add(ltw);
  const ltp = box(40, 0.1, 30, std(0xcfc6b4), { cast: false }); ltp.position.set(0, 0.05, 10); lt.add(ltp);
  const ltgar = []; for (const sx of [-1, 1]) { const ga = new Garland({ points: [[sx * 1.3, 3.7, 3.2], [sx * 0.6, 3.2, 3.22], [0, 3.05, 3.25]], beads: 40, scale: 0.12, seed: sx + 9 }); lt.add(ga.group); ltgar.push(ga); }
  const ltDoor = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.4), new THREE.MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false })); ltDoor.position.set(0, 1.72, 3.08); lt.add(ltDoor);
  // chariot
  const ratham = makeRatham(); ratham.position.set(-30, 0, 66); ratham.rotation.y = Math.PI / 2; scene.add(ratham);
  // devata lights (mukkoti)
  const nL = 900; const lp = new Float32Array(nL * 3); const lr = rng(3); const lseed = [];
  for (let i = 0; i < nL; i++) { lseed.push([lr() * 2 - 1, lr() * 2 - 1, lr()]); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  const lights = new THREE.Points(lg, new THREE.PointsMaterial({ map: softTexture('255,214,120'), size: 2.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd27a, opacity: 0 }));
  lights.frustumCulled = false; scene.add(lights);
  return { sky, sun, hemi, door, lamps, vim, pathM, qc, pk, ratham, lights, lseed, lt, ltDoor, hgt };
}

// ---------- studio scene: hundi, laddus, annaprasadam, bag, home ----------
export function buildStudio() {
  const scene = newScene({ env: 0.5 });
  makeSky(scene, { top: 0xf6d9a8, mid: 0xfbe9cc, bottom: 0xfff6e8, clouds: 0, seed: 8 });
  const { h: hemi, d: sun } = dayLights(scene, { sun: [30, 60, 40], intensity: 2.6, hemi: 1.1, size: 40, target: [40, 0, 0], color: 0xfff1d8, sky: 0xfff3e0, ground: 0x8a6a4a, far: 300 });
  const floor = box(400, 0.2, 120, std(0xe8d9bf, { roughness: 0.9 }), { cast: false }); floor.position.set(80, -0.1, 0); scene.add(floor);
  // --- hundi (x=0): big brass vessel with white cloth mouth
  const hd = new THREE.Group(); hd.scale.setScalar(0.42); scene.add(hd);
  const prof = [[0, 0], [1.6, 0.1], [2.2, 0.9], [2.4, 1.9], [2.1, 2.8], [1.5, 3.3], [1.55, 3.6]].map(([a, b]) => new THREE.Vector2(a, b));
  const pot = mesh(new THREE.LatheGeometry(prof, 48), brass()); pot.position.y = 0.6; hd.add(pot);
  const stand = box(5.4, 0.6, 5.4, std(0x6b3a1e)); stand.position.y = 0.3; hd.add(stand);
  const cloth = mesh(new THREE.SphereGeometry(1.7, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), std(0xf4f1e8, { roughness: 0.95 })); cloth.scale.y = 0.6; cloth.position.y = 4.1; hd.add(cloth);
  const slit = box(1.4, 0.1, 0.25, std(0x222222)); slit.position.y = 5.1; hd.add(slit);
  const nM = 200; const noteG = new THREE.BoxGeometry(0.6, 0.02, 0.28); const notes = inst(noteG, nM, std(0xffffff, { roughness: 0.7 }));
  const nc = new THREE.Color(); const nr = rng(4); const noteSeed = [];
  for (let i = 0; i < nM; i++) { nc.setHex([0xc98bb0, 0x8fbf7f, 0xe6c35c, 0xb7a6d6, 0xf0a868][(nr() * 5) | 0]); notes.setColorAt(i, nc); noteSeed.push([nr(), nr(), nr(), nr()]); }
  scene.add(notes);
  const coinG = new THREE.CylinderGeometry(0.14, 0.14, 0.03, 14); const coins = inst(coinG, 600, gold());
  const cr = rng(6); for (let i = 0; i < 600; i++) { const a = cr() * 6.28, rad = Math.sqrt(cr()) * 2.4; const x = Math.cos(a) * rad, z = Math.sin(a) * rad; if (rad < 1.25) { hideInst(coins, i); continue; } setInst(coins, i, x, 0.02 + (2.4 - rad) * 0.05 * cr(), z, 0.6, (cr() - 0.5) * 0.6, cr() * 6, (cr() - 0.5) * 0.6); } doneInst(coins); scene.add(coins);
  // --- laddus (x=30): pyramid of laddus + trays
  const ld = new THREE.Group(); ld.position.x = 30; scene.add(ld);
  const ladG = new THREE.IcosahedronGeometry(0.32, 2);
  { const p = ladG.attributes.position; const v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.08 * noise.noise3d(v.x * 14, v.y * 14, v.z * 14); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); } ladG.computeVertexNormals(); }
  const NL = 1400; const lads = inst(ladG, NL, std(0xe89a2c, { roughness: 0.75 }));
  const lc = new THREE.Color(); const lr = rng(8); let li = 0;
  for (let layer = 0; layer < 14 && li < NL; layer++) { const R = 6.2 - layer * 0.44; const nn = Math.max(1, Math.floor(R * R * 2.6)); for (let k = 0; k < nn && li < NL; k++) { const a = lr() * 6.28, rr = Math.sqrt(lr()) * R; setInst(lads, li, Math.cos(a) * rr, 0.5 + layer * 0.5 + lr() * 0.1, Math.sin(a) * rr, 1 + lr() * 0.15, lr() * 3, lr() * 3, 0); lc.setHSL(0.085 + lr() * 0.02, 0.8, 0.5 + lr() * 0.08); lads.setColorAt(li, lc); li++; } }
  for (; li < NL; li++) hideInst(lads, li); doneInst(lads); ld.add(lads);
  const ldBase = mesh(new THREE.CylinderGeometry(7, 7.4, 0.5, 48), std(0xc9a46a)); ldBase.position.y = 0.25; ld.add(ldBase);
  // --- annaprasadam hall (x=70): long rows sitting on the floor with leaf plates
  const an = new THREE.Group(); an.position.x = 70; scene.add(an);
  const hallF = box(36, 0.1, 40, std(0xd8cdb8)); hallF.position.y = 0.05; an.add(hallF);
  const sitC = crowd(8 * 24, { seed: 21, seated: true }); an.add(sitC.group);
  const leafG = new THREE.CircleGeometry(0.34, 20); leafG.rotateX(-Math.PI / 2); const leaves = inst(leafG, 8 * 24, std(0x3f8a2e, { roughness: 0.7 })); an.add(leaves);
  const riceG = new THREE.SphereGeometry(0.13, 10, 6); riceG.scale(1, 0.5, 1); const rice = inst(riceG, 8 * 24, std(0xfaf7ef)); an.add(rice);
  let si = 0; for (let row = 0; row < 8; row++) for (let k = 0; k < 24; k++) { const x = -15 + k * 1.3, z = -14 + row * 3.6 + (row % 2) * 1.0, ry = row % 2 ? Math.PI : 0; sitC.set(si, x, 0.1, z, ry); const fz = z + (ry ? -0.75 : 0.75); setInst(leaves, si, x, 0.13, fz, 1); setInst(rice, si, x, 0.16, fz, 1); si++; }
  sitC.done(); doneInst(leaves); doneInst(rice);
  // --- bag (x=110)
  const bg = new THREE.Group(); bg.position.x = 110; scene.add(bg);
  const bagM = std(0x2c4f7c, { roughness: 0.8 }); for (const [w, h, d, x, y, z] of [[2.4, 0.12, 1.2, 0, 0.06, 0], [2.4, 2.2, 0.1, 0, 1.1, -0.55], [2.4, 2.2, 0.1, 0, 1.1, 0.55], [0.1, 2.2, 1.2, -1.15, 1.1, 0], [0.1, 2.2, 1.2, 1.15, 1.1, 0]]) { const b = box(w, h, d, bagM); b.position.set(x, y, z); bg.add(b); }
  const pocket = box(1.8, 0.9, 0.2, std(0x223f66)); pocket.position.set(0, 0.8, 0.66); bg.add(pocket);
  for (const sz of [-0.55, 0.55]) { const strap = mesh(new THREE.TorusGeometry(0.5, 0.07, 8, 20, Math.PI), std(0x1c3555)); strap.position.set(0, 2.2, sz); bg.add(strap); }
  const bottle = new THREE.Group(); { const b = mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.4, 20), new THREE.MeshStandardMaterial({ color: 0x9fd3ff, roughness: 0.1, transparent: true, opacity: 0.7 })); b.position.y = 0.7; bottle.add(b); const c = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 16), std(0x1f6fd1)); c.position.y = 1.5; bottle.add(c); } bg.add(bottle);
  const meds = new THREE.Group(); { const s = box(0.9, 0.06, 0.45, new THREE.MeshStandardMaterial({ color: 0xd8dde3, metalness: 0.7, roughness: 0.3 })); meds.add(s); for (let i = 0; i < 8; i++) { const p = mesh(new THREE.SphereGeometry(0.07, 10, 6), std(0xf4f4f4)); p.scale.y = 0.5; p.position.set(-0.32 + (i % 4) * 0.21, 0.04, i < 4 ? -0.1 : 0.1); meds.add(p); } } bg.add(meds);
  const sweater = new THREE.Group(); { const b = box(1.6, 0.35, 1.1, std(0xb0303a, { roughness: 1 })); sweater.add(b); for (let i = 0; i < 4; i++) { const s = box(1.62, 0.04, 0.06, std(0xe8c070)); s.position.set(0, 0.18, -0.4 + i * 0.27); sweater.add(s); } } bg.add(sweater);
  // --- phone (x=140): screen is a canvas texture
  const ph = new THREE.Group(); ph.position.set(140, 3, 0); scene.add(ph);
  const body = box(1.6, 3.2, 0.16, std(0x111317, { roughness: 0.3, metalness: 0.4 })); ph.add(body);
  const scv = document.createElement('canvas'); scv.width = 540; scv.height = 1080; const sct = new THREE.CanvasTexture(scv); sct.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 2.92), new THREE.MeshBasicMaterial({ map: sct, toneMapped: false })); scr.position.z = 0.085; ph.add(scr);
  // --- home (x=175): small room, sofa, window
  const hm = new THREE.Group(); hm.position.x = 175; scene.add(hm);
  const wl = box(14, 6, 0.3, std(0xe9c48f)); wl.position.set(0, 3, -4); hm.add(wl); const rug = box(5, 0.04, 3, std(0x9a2f2f)); rug.position.set(-1, 0.02, -0.6); hm.add(rug);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.2), new THREE.MeshBasicMaterial({ color: 0xbfe3ff, toneMapped: false })); win.position.set(3, 3.4, -3.84); hm.add(win);
  const sofa = box(4, 0.9, 1.4, std(0x7a4a2a)); sofa.position.set(-1, 0.45, -2.6); hm.add(sofa); const back = box(4, 1.2, 0.3, std(0x6a3e22)); back.position.set(-1, 1.3, -3.25); hm.add(back);
  const pic = box(1.4, 1.8, 0.08, gold()); pic.position.set(-1, 3.6, -3.82); hm.add(pic);
  const picIn = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.5), new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false })); picIn.position.set(-1, 3.6, -3.77); hm.add(picIn);
  return { scene, sun, hemi, hundi: { notes, noteSeed, nM }, ld, an, sitC, bag: { bottle, meds, sweater }, phone: { ph, scv, sct }, hm };
}
