// Ramappa (Rudreshwara) temple built in code, matched to reference photos:
// - star-shaped raised platform (upapitha) with moulded, carved bands
// - cruciform pillared hall (mandapa) open on three sides, with low sloping seat walls
//   and the deep, angled overhanging eave (chajja) the temple is known for
// - sanctum with a stepped, tiered brick tower (shikhara) on the west side, kalasha on top
// The temple faces east (+X). Platform top is at y = PH. Units are metres.
import { THREE, mesh, box, noise, rng, clamp } from './lib.js';
import { hasProp, prop } from '/lib3d/props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- textures ----------
function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; return t;
}
// grain + stains for sandstone; base colour as [r,g,b] 0..255
function grain(g, w, h, base, seed, amt = 26) {
  const img = g.createImageData(w, h); const d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = noise.noise(x * 0.012 + seed, y * 0.012) * 0.55 + noise.noise(x * 0.06 + seed, y * 0.06) * 0.3 + noise.noise(x * 0.3, y * 0.3 + seed) * 0.15;
    const st = clamp(noise.noise(x * 0.004 + seed * 3, y * 0.006) * 1.4 - 0.4) * 0.22; // vertical rain stains
    const k = 1 + n * amt / 100 - st; const i = (y * w + x) * 4;
    d[i] = base[0] * k; d[i + 1] = base[1] * k; d[i + 2] = base[2] * k; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}
// carved band: a row of small figures / niches drawn as relief (light top edges, dark bottom edges)
function relief(g, x, y, w, h, light = 'rgba(255,230,200,0.35)', dark = 'rgba(30,15,8,0.55)') {
  g.fillStyle = dark; g.fillRect(x, y + h - 3, w, 3); g.fillRect(x + w - 3, y, 3, h);
  g.fillStyle = light; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h);
}
export function stoneTextures() {
  const SAND = [136, 98, 80], SAND2 = [128, 96, 82];
  // plain dressed stone blocks (walls, slabs)
  const blocks = canvasTex(1024, 1024, (g, w, h) => {
    grain(g, w, h, SAND, 1, 18);
    // per-block tone so it reads as cut stone, not planks
    const r = rng(4); const rows = 6, rh = h / rows;
    for (let row = 0; row < rows; row++) { const y = row * rh; let x = -r() * 150;
      while (x < w) { const bw = rh * (1.1 + r() * 1.1); const k = r();
        g.fillStyle = k < 0.5 ? `rgba(40,25,18,${0.05 + k * 0.18})` : `rgba(255,235,215,${(k - 0.5) * 0.16})`; g.fillRect(x, y, bw, rh);
        g.fillStyle = 'rgba(35,20,12,0.55)'; g.fillRect(x, y, 4, rh); g.fillStyle = 'rgba(255,230,210,0.12)'; g.fillRect(x + 4, y + 4, bw - 8, 3); x += bw; }
      g.fillStyle = 'rgba(35,20,12,0.55)'; g.fillRect(0, y, w, 4); }
  });
  // moulded platform face: horizontal bands, a frieze of elephants/figures, lotus petals
  const frieze = canvasTex(2048, 512, (g, w, h) => {
    grain(g, w, h, SAND2, 7, 30);
    const bands = [[0, 40], [40, 70], [110, 30], [140, 120], [260, 40], [300, 90], [390, 50], [440, 72]];
    bands.forEach(([y, bh], i) => { relief(g, 0, y, w, bh); if (i % 2) { g.fillStyle = 'rgba(20,10,5,0.18)'; g.fillRect(0, y + bh * 0.55, w, bh * 0.45); } });
    // elephant / figure frieze (row at 140..260)
    const r = rng(11); for (let x = 6; x < w; x += 64) {
      g.fillStyle = 'rgba(25,12,6,0.45)'; g.fillRect(x + 54, 146, 6, 108);
      const hh = 70 + r() * 25; g.fillStyle = 'rgba(255,220,190,0.12)'; g.beginPath(); g.ellipse(x + 28, 254 - hh / 2, 22, hh / 2, 0, 0, Math.PI * 2); g.fill();
      relief(g, x + 6, 254 - hh, 44, hh, 'rgba(255,225,195,0.3)', 'rgba(20,10,5,0.5)');
    }
    // lotus petal band (300..390)
    for (let x = 0; x < w; x += 36) { g.fillStyle = 'rgba(20,10,5,0.4)'; g.beginPath(); g.moveTo(x, 390); g.quadraticCurveTo(x + 18, 290, x + 36, 390); g.stroke(); g.fill(); g.fillStyle = 'rgba(255,225,195,0.18)'; g.beginPath(); g.moveTo(x + 4, 388); g.quadraticCurveTo(x + 18, 305, x + 32, 388); g.fill(); }
  });
  // tower tiers: small repeated niches (kudu arches) on brick plaster, greyer than the stone
  const tower = canvasTex(1024, 512, (g, w, h) => {
    grain(g, w, h, [118, 104, 96], 21, 34);
    for (let x = 0; x < w; x += 86) { relief(g, x + 10, 140, 66, 250, 'rgba(240,220,200,0.32)', 'rgba(25,15,10,0.6)');
      g.fillStyle = 'rgba(20,12,8,0.45)'; g.beginPath(); g.arc(x + 43, 140, 30, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(30,18,12,0.35)'; g.fillRect(x + 22, 190, 42, 170); }
    relief(g, 0, 0, w, 60); relief(g, 0, 420, w, 92);
  });
  // polished black basalt (pillars, brackets)
  const basalt = canvasTex(512, 512, (g, w, h) => grain(g, w, h, [46, 42, 40], 33, 40));
  return { blocks, frieze, tower, basalt };
}

// ---------- geometry helpers ----------
// star polygon in plan (points around y axis); returns THREE.Shape in (x, -z)
function starShape(R, r, n, rot = 0) {
  const s = new THREE.Shape();
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? r : R; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  s.closePath(); return s;
}
function prism(shape, h, mat, y0 = 0) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, steps: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
  // wrap UVs around the outline (u = perimeter distance) so the frieze runs along the sides
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, x / 8, z / 8); else uv.setXY(i, (Math.atan2(z, x) + Math.PI) * 6 / Math.PI, (y - y0) / h); }
  const m = mesh(g, mat); m.userData.keepUV = true; return m;
}
// box-projected UVs in metres (so textures keep a real-world scale instead of stretching per face)
function worldUV(geo, scale = 3) {
  if (geo.userData.wuv) return; geo.userData.wuv = true;
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv; if (!uv || !n) return;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ay >= ax && ay >= az) uv.setXY(i, x / scale, z / scale); else if (ax >= az) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale); }
  uv.needsUpdate = true;
}
// cruciform plan outline: centre square c, porch arms of width a and length l on +X, +Z, -Z (west side joins the sanctum)
function crossShape(c, a, l) {
  const h = c / 2, q = a / 2; const pts = [[h, -h], [h, -q], [h + l, -q], [h + l, q], [h, q], [h, h], [q, h], [q, h + l], [-q, h + l], [-q, h], [-h, h], [-h, -h], [-q, -h], [-q, -h - l], [q, -h - l], [q, -h]];
  return pts.map(([x, z]) => V(x, 0, z));
}
function shapeFrom(pts) { const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p.x, -p.z) : s.moveTo(p.x, -p.z))); s.closePath(); return s; }
// angled eave along a closed outline: outward-sloping slab, inner edge at y, sticking out `out`, dropping `drop`
function eave(pts, y, out, drop, thick, mat) {
  const g = new THREE.Group(); const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n]; const d = b.clone().sub(a); const L = d.length(); d.normalize();
    const nrm = V(d.z, 0, -d.x); // outward normal for a clockwise-in-plan outline (checked visually)
    const slope = Math.atan2(drop, out); const w = Math.hypot(out, drop);
    const geo = new THREE.BoxGeometry(L + out * 2, thick, w); geo.translate(0, 0, w / 2);
    const m = mesh(geo, mat); m.position.copy(a.clone().add(b).multiplyScalar(0.5)); m.position.y = y;
    m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(nrm.x, nrm.z); m.rotation.x = slope; g.add(m);
  }
  return g;
}

// ---------- the temple ----------
export const PH = 1.9; // platform height
export function buildTemple({ T = stoneTextures() } = {}) {
  const g = new THREE.Group(); g.name = 'ramappa';
  const stone = new THREE.MeshStandardMaterial({ map: T.blocks, roughness: 0.92, color: 0xffffff });
  const friezeM = new THREE.MeshStandardMaterial({ map: T.frieze, roughness: 0.9 });
  const basalt = new THREE.MeshStandardMaterial({ map: T.basalt, roughness: 0.35, metalness: 0.05, color: 0xffffff });
  const towerM = new THREE.MeshStandardMaterial({ map: T.tower, roughness: 0.95 });
  const towerPlain = new THREE.MeshStandardMaterial({ map: T.blocks, roughness: 0.95, color: 0xc9b4a6 });
  const mats = { stone, friezeM, basalt, towerM, towerPlain };

  // platform: three stacked star prisms (wider at the bottom), the middle one carries the carved frieze
  const plat = new THREE.Group(); g.add(plat);
  plat.add(prism(starShape(20.5, 18.2, 20, 0.08), 0.45, stone, 0));
  plat.add(prism(starShape(20.0, 17.8, 20, 0.08), 1.05, friezeM, 0.45));
  plat.add(prism(starShape(20.3, 18.0, 20, 0.08), 0.4, stone, 1.5));
  // entrance steps (east)
  for (let i = 0; i < 5; i++) { const s = box(1.0, PH * (i + 1) / 5, 5, stone); s.position.set(22.6 - i * 0.9, PH * (i + 1) / 10, 0); plat.add(s); }

  // mandapa: centre 13 m, porches 6.5 m wide and 3.5 m long (E, N, S); centred at x = 3
  const MX = 3, C = 13, A = 6.5, L = 3.5;
  const hall = new THREE.Group(); hall.position.set(MX, PH, 0); g.add(hall);
  const outline = crossShape(C, A, L);
  // floor slab
  hall.add(prism(shapeFrom(outline.map((p) => p.clone().multiplyScalar(1.04))), 0.35, stone, 0));
  // low seat walls (kakshasana) along the outline, open at the three porch ends
  const seatM = friezeM; const n = outline.length;
  for (let i = 0; i < n; i++) { const a = outline[i], b = outline[(i + 1) % n]; const isEnd = (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.x) > C / 2 + 1) || (Math.abs(a.z - b.z) < 0.01 && Math.abs(a.z) > C / 2 + 1);
    if (isEnd) continue; if (a.x < -C / 2 + 0.1 && b.x < -C / 2 + 0.1) continue; // west side joins the sanctum
    const d = b.clone().sub(a); const Ld = d.length(); const w = box(Ld, 1.0, 0.55, seatM); w.position.copy(a.clone().add(b).multiplyScalar(0.5)); w.position.y = 0.85; w.rotation.y = -Math.atan2(d.z, d.x); hall.add(w);
    const back = box(Ld, 0.7, 0.18, stone); back.position.copy(w.position); back.position.y = 1.55; back.rotation.copy(w.rotation); back.rotateX(-0.35); hall.add(back); }
  // pillars: basalt, square base, turned (lathe) shaft, bracket capital
  const prof = [[0, 0], [0.42, 0], [0.42, 0.9], [0.3, 1.0], [0.3, 1.3], [0.36, 1.45], [0.26, 1.7], [0.26, 2.3], [0.38, 2.45], [0.22, 2.7], [0.34, 2.95], [0.4, 3.05], [0.2, 3.2], [0.2, 3.5], [0.5, 3.6], [0, 3.6]];
  const shaftG = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 16);
  const baseG = new THREE.BoxGeometry(0.9, 0.9, 0.9); baseG.translate(0, 0.45, 0);
  const capG = new THREE.BoxGeometry(1.25, 0.32, 1.25); capG.translate(0, 3.75, 0);
  const pillar = () => { const p = new THREE.Group(); p.add(mesh(shaftG, basalt), mesh(baseG, basalt), mesh(capG, basalt)); return p; };
  const PILLARS = [];
  const addP = (x, z) => { const p = pillar(); p.position.set(x, 0.35, z); hall.add(p); PILLARS.push(p); };
  for (const x of [-4.5, -1.5, 1.5, 4.5]) for (const z of [-4.5, -1.5, 1.5, 4.5]) if (Math.abs(x) > 2 || Math.abs(z) > 2) addP(x, z);
  for (const [x, z] of [[8.8, -2.2], [8.8, 2.2], [2.2, 8.8], [-2.2, 8.8], [2.2, -8.8], [-2.2, -8.8]]) addP(x, z);
  // beams + roof slab
  const roofY = 4.4;
  hall.add(prism(shapeFrom(outline), 0.5, stone, roofY));
  const eaveM = new THREE.MeshStandardMaterial({ map: T.blocks, roughness: 0.9, color: 0xb59a8c }); mats.eaveM = eaveM;
  hall.add(eave(outline, roofY + 0.05, 1.8, 1.0, 0.1, eaveM));
  // bracket figures (madanikas) under the eave: dark slanted slabs at the outer pillars
  for (const p of PILLARS) { const o = p.position; if (Math.max(Math.abs(o.x), Math.abs(o.z)) < 6) continue;
    const br = box(0.35, 1.5, 0.2, basalt); br.position.set(o.x + Math.sign(Math.round(o.x / 6)) * 0.8, 3.4, o.z + Math.sign(Math.round(o.z / 6)) * 0.8); br.rotation.set(Math.sign(Math.round(o.z / 6)) * 0.5, 0, -Math.sign(Math.round(o.x / 6)) * 0.5); hall.add(br); }
  // roof parapet with small shrine-like blocks
  for (let i = 0; i < n; i++) { const a = outline[i], b = outline[(i + 1) % n]; const d = b.clone().sub(a); const Ld = d.length(); const w = box(Ld, 0.55, 0.4, stone); w.position.copy(a.clone().add(b).multiplyScalar(0.5)); w.position.y = roofY + 0.75; w.rotation.y = -Math.atan2(d.z, d.x); hall.add(w); }

  // sanctum (garbhagriha) + vestibule, west of the hall
  const SX = MX - C / 2 - 4.6; const sanc = new THREE.Group(); sanc.position.set(SX, PH, 0); g.add(sanc);
  const sw = 9.2; const wall = box(sw, 5.6, sw, friezeM); wall.position.y = 2.8 + 0.35; sanc.add(wall);
  const vest = box(0.5, 5.0, 5.5, stone); vest.position.set(sw / 2 + 0.2, 2.85, 0); sanc.add(vest);
  // wall pilasters + niches
  for (const s of [-1, 1]) for (const k of [-3, 0, 3]) { const pl = box(0.9, 5.2, 0.5, stone); pl.position.set(k, 2.9, s * (sw / 2 + 0.2)); sanc.add(pl); const pl2 = box(0.5, 5.2, 0.9, stone); pl2.position.set(-sw / 2 - 0.2, 2.9, k); if (s > 0) sanc.add(pl2); }
  const cornice = box(sw + 1.6, 0.4, sw + 1.6, stone); cornice.position.y = 6.15; sanc.add(cornice);
  sanc.add(eave([V(-sw / 2, 0, -sw / 2), V(sw / 2, 0, -sw / 2), V(sw / 2, 0, sw / 2), V(-sw / 2, 0, sw / 2)].reverse(), 6.0, 1.3, 0.7, 0.14, stone));
  // stepped tower: 7 tiers, each a core + central offset (ratha) + cornice, shrinking upward
  const TOWER = new THREE.Group(); TOWER.position.set(0, 6.35, 0); sanc.add(TOWER);
  let y = 0, w = 8.6; const tiers = [];
  for (let i = 0; i < 9; i++) { const th = 1.25 - i * 0.05; const tier = new THREE.Group(); tier.position.y = y; TOWER.add(tier);
    const core = box(w, th, w, towerM); core.position.y = th / 2; tier.add(core);
    for (const r of [0, Math.PI / 2]) { const ra = box(w * 0.42, th * 0.92, w + 0.5, towerM); ra.position.y = th / 2; ra.rotation.y = r; tier.add(ra); }
    for (const [cx, cz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const k = box(0.9, 0.9, 0.9, towerPlain); k.position.set(cx * (w / 2 - 0.2), th + 0.3, cz * (w / 2 - 0.2)); tier.add(k); }
    const cor = box(w + 0.5, 0.24, w + 0.5, towerPlain); cor.position.y = th; tier.add(cor);
    tiers.push(tier); y += th + 0.1; w *= 0.885; }
  // front gable (sukanasa) over the vestibule
  const sk = new THREE.Shape(); sk.moveTo(-2.6, 0); sk.lineTo(2.6, 0); sk.lineTo(0, 4.2); sk.closePath();
  const skg = new THREE.ExtrudeGeometry(sk, { depth: 1.0, bevelEnabled: false }); skg.rotateY(Math.PI / 2); const skm = mesh(skg, towerM); skm.position.set(sw / 2 - 0.6, 0, 0); TOWER.add(skm);
  // crown: neck, ribbed dome, kalasha
  const neck = box(w * 0.9, 0.7, w * 0.9, towerPlain); neck.position.y = y + 0.35; TOWER.add(neck);
  const dome = mesh(new THREE.SphereGeometry(w * 0.68, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), towerM); dome.scale.y = 0.75; dome.position.y = y + 0.7; TOWER.add(dome);
  const kal = mesh(new THREE.LatheGeometry([[0, 0], [0.5, 0], [0.62, 0.3], [0.4, 0.7], [0.55, 1.0], [0.25, 1.4], [0.1, 1.9], [0, 2.1]].map(([r, yy]) => new THREE.Vector2(r, yy)), 16), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.6, roughness: 0.4 }));
  kal.position.y = y + 0.7 + w * 0.68 * 0.75 - 0.1; TOWER.add(kal);
  const towerTop = y + 3.0;
  // Nandi pavilion in front (east), small, open
  const nandi = new THREE.Group(); nandi.position.set(31, 0, 0); g.add(nandi);
  nandi.add(prism(starShape(4.2, 3.7, 8, 0.39), 1.2, friezeM, 0));
  for (const [x, z] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) { const p = pillar(); p.position.set(x, 1.2, z); p.scale.setScalar(0.85); nandi.add(p); }
  const nr = box(5.4, 0.45, 5.4, stone); nr.position.y = 4.55; nandi.add(nr); nandi.add(eave([V(-2.5, 0, -2.5), V(2.5, 0, -2.5), V(2.5, 0, 2.5), V(-2.5, 0, 2.5)].reverse(), 4.5, 1.0, 0.55, 0.12, stone));
  const bull = new THREE.Group(); const bm = basalt; const body = mesh(new THREE.SphereGeometry(0.6, 16, 10), bm); body.scale.set(1.6, 0.8, 0.8); body.position.y = 1.75; bull.add(body);
  const head = mesh(new THREE.SphereGeometry(0.32, 12, 8), bm); head.position.set(-0.95, 2.15, 0); bull.add(head); const hump = mesh(new THREE.SphereGeometry(0.3, 12, 8), bm); hump.position.set(-0.5, 2.25, 0); bull.add(hump);
  const plinth = box(2.4, 0.4, 1.2, stone); plinth.position.y = 1.4; bull.add(plinth); nandi.add(bull);

  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (!o.userData.keepUV && o.geometry.type !== 'LatheGeometry') worldUV(o.geometry, o.material === friezeM ? 2.2 : o.material === towerM ? 4 : 3.2); } });
  return { group: g, mats, hall, sanc, TOWER, tiers, towerTop, PILLARS, plat, SX, MX, towerWorld: () => TOWER.getWorldPosition(V(0, 0, 0)) };
}
