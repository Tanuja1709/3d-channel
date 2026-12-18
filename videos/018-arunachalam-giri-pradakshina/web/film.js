// 018 Arunachalam giri pradakshina: the full film (49 shots from storyboard.md, timed by web/beats.json).
// One real 3D world: AWS terrain + Sentinel-2 imagery, OSM road/temple, our own town, street and ground kits, realistic walkers.
// The legend (shots 9-16) is built above the real summit (legend.js) and settles into the hill in one camera move.
// Hard cuts only (no crossfades). Every frame passes the overlap check (people, props, buildings, ground, camera).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildTerrain, resampleRoute, ribbon } from '/lib3d/terrain.js';
import { loadNature, useSky, NAT, scatterCards, bakeCard } from '/lib3d/nature.js';
import { loadClip, loadPerson, person } from '/lib3d/realpeople.js';
import { houses, gopuram, wallAlong, tank } from '/lib3d/town.js';
import { street, RectSet } from '/lib3d/street.js';
import { roadside, instModel } from '/lib3d/ground.js';
import { buildLegend } from './legend.js';
import { label, dot, ringTube, ringLights, crowdDots, ridge, lingamOutline, board, moon } from './overlay.js';

const W = 1080, H = 1920;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GEO = '/assets/geo/arunachala/';
const WALK = 'm_walk_neutral_01', IDLE = 'm_idle_neutral_01', ARGUE = 'm_gestic_talk_excited_01';
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function roadTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d'); const r = rng(7);
  g.fillStyle = '#4f4d49'; g.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 26000; i++) { const v = 60 + r() * 60; g.fillStyle = `rgba(${v},${v - 2},${v - 6},${0.25 + r() * 0.3})`; g.fillRect(r() * 256, r() * 1024, 1 + r() * 2, 1 + r() * 2); }
  const edge = g.createLinearGradient(0, 0, 256, 0); edge.addColorStop(0, 'rgba(150,128,100,1)'); edge.addColorStop(0.1, 'rgba(150,128,100,0)'); edge.addColorStop(0.9, 'rgba(150,128,100,0)'); edge.addColorStop(1, 'rgba(150,128,100,1)');
  g.fillStyle = edge; g.fillRect(0, 0, 256, 1024);
  g.fillStyle = 'rgba(230,228,215,0.7)'; g.fillRect(26, 0, 5, 1024); g.fillRect(225, 0, 5, 1024);
  for (let y = 0; y < 1024; y += 128) { g.fillStyle = 'rgba(230,228,215,0.55)'; g.fillRect(126, y, 4, 64); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t;
}

function pathTex() { // trodden granite grit: pale grey-buff with darker stones
  const c = document.createElement('canvas'); c.width = 256; c.height = 768; const g = c.getContext('2d'); const r = rng(31);
  g.fillStyle = '#a39a8c'; g.fillRect(0, 0, 256, 768);
  for (let i = 0; i < 14000; i++) { const v = 120 + r() * 80; g.fillStyle = `rgba(${v},${v - 6},${v - 16},${0.3 + r() * 0.4})`; g.fillRect(r() * 256, r() * 768, 1 + r() * 3, 1 + r() * 3); }
  for (let i = 0; i < 260; i++) { const v = 70 + r() * 50; g.fillStyle = `rgba(${v},${v - 4},${v - 8},0.8)`; g.beginPath(); g.ellipse(r() * 256, r() * 768, 2 + r() * 7, 2 + r() * 5, r() * 3, 0, 6.3); g.fill(); }
  const e = g.createLinearGradient(0, 0, 256, 0); e.addColorStop(0, 'rgba(120,80,55,0.9)'); e.addColorStop(0.18, 'rgba(120,80,55,0)'); e.addColorStop(0.82, 'rgba(120,80,55,0)'); e.addColorStop(1, 'rgba(120,80,55,0.9)'); g.fillStyle = e; g.fillRect(0, 0, 256, 768);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t;
}

export async function buildFilm(renderer, beats) {
  const END = beats.end;
  const T = await fetch('./terrain.json').then((r) => r.json());
  const RT = await fetch('./route.json').then((r) => r.json());
  const F = await fetch('./features.json').then((r) => r.json());
  await loadNature(renderer, { models: ['island_tree_02', 'namaqualand_boulder_02', 'namaqualand_boulder_05', 'boulder_01', 'shrub_03', 'shrub_04'], hdris: ['mpumalanga_veld_puresky', 'moonlit_golf'] });
  try { NAT.models.coconut = (await new GLTFLoader().loadAsync('/assets/coconut_palm/scene.gltf')).scene; } catch (e) { console.warn('coconut missing'); }
  const TL = new THREE.TextureLoader(); const tex = async (u, rep = true) => { const t = await TL.loadAsync(u).catch(() => null); if (t) { if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; } return t; };
  const rockTex = await tex('/assets/ph/rocky_terrain_02/textures/rocky_terrain_02_diff_1k.jpg');
  const dryTex = await tex('/assets/ph/red_laterite_soil_stones/textures/red_laterite_soil_stones_diff_1k.jpg');

  const R = resampleRoute(RT.poly, { step: 2, closed: true, smoothY: 80 });
  const TR = await buildTerrain(GEO, T, { stride: 1, flatten: [{ poly: R.pts.map((p) => [p.x, p.y, p.z]), half: 18, blend: 30, drop: 0.12 }], detail: { map: dryTex, repeat: 2.6, far: 220 },
    grade: { contrast: 1.15, sat: 0.95, warm: 0.05, gain: 1.08 }, hill: { y0: F.plain + 18, rock: rockTex, rockRep: 7 } });
  const H0 = TR.heightAt;
  const scene = new THREE.Scene(); scene.add(TR.mesh);
  const road = ribbon(R, 10, new THREE.MeshStandardMaterial({ map: roadTex(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { lift: 0.06, tile: 10 });
  scene.add(road);
  const roadY = (s, lat = 0) => R.at(s, lat).p.y + 0.06;
  const WP = RT.waypoints.map((w) => { let best = 0, bd = 1e18; R.pts.forEach((p, i) => { const d = (p.x - w.pos[0]) ** 2 + (p.z - w.pos[2]) ** 2; if (d < bd) { bd = d; best = i; } }); return { ...w, s: R.cum[best] }; });
  const sOf = (name) => WP.find((w) => w.name.startsWith(name)).s;
  let summit = V(0, H0(0, 0), 0); for (let x = -400; x <= 400; x += 4) for (let z = -400; z <= 400; z += 4) { const y = H0(x, z); if (y > summit.y) summit = V(x, y, z); } // the DEM's highest point
  const yawOf = (t) => Math.atan2(t.x, t.z);

  // ---- footpath from the road (hill side, between Indra and Agni lingams) up to the summit ----
  let sP = 0; { let bd = 1e18; const a0 = sOf('Indra'), a1 = sOf('Agni'); for (let s = a0; s < a1; s += 4) { const p = R.at(s, 0).p; const d = Math.hypot(p.x - summit.x, p.z - summit.z); if (d < bd) { bd = d; sP = s; } } }
  const P0 = R.at(sP, 7).p; const pathPts = []; { const rr = rng(21); const L0 = Math.hypot(P0.x - summit.x, P0.z - summit.z); const n = Math.round(L0 / 4);
    const dir = V(summit.x - P0.x, 0, summit.z - P0.z).normalize(), side = V(-dir.z, 0, dir.x);
    for (let i = 0; i <= n; i++) { const u = i / n; const w = Math.sin(u * 9.0) * 14 * Math.sin(Math.PI * u) + Math.sin(u * 23 + 1) * 4 * Math.sin(Math.PI * u);
      const x = P0.x + dir.x * L0 * u + side.x * w, z = P0.z + dir.z * L0 * u + side.z * w; pathPts.push(V(x, 0, z)); }
    pathPts[pathPts.length - 1].set(summit.x + 6, 0, summit.z + 6); }
  const PR = resampleRoute(pathPts.map((p) => [p.x, H0(p.x, p.z), p.z]), { step: 1, closed: false, smoothY: 1 });
  const pathAt = (d, lat = 0) => { const a = PR.at(clamp(d, 0, PR.length - 0.01), lat); a.p.y = H0(a.p.x, a.p.z) + 0.05; return a; };
  const pathMat = new THREE.MeshStandardMaterial({ map: pathTex(), color: 0xffffff, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  { const n = PR.pts.length; const pos = [], uv = [], idx = [];
    for (let i = 0; i < n; i++) { const a = PR.at(Math.min(PR.cum[i], PR.length - 0.01), 0); for (const s of [-1, 1]) { const q = a.p.clone().addScaledVector(a.right, s * 0.7); pos.push(q.x, H0(q.x, q.z) + 0.05, q.z); uv.push(s * 0.5 + 0.5, PR.cum[i] / 3); }
      if (i < n - 1) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    const pm = new THREE.Mesh(g, pathMat); pm.receiveShadow = true; scene.add(pm); }
  const pathSet = new RectSet(20); for (let d = 0; d < PR.length; d += 6) { const a = PR.at(d, 0); pathSet.add([a.p.x, a.p.z, 4, 3.4, Math.atan2(a.t.z, a.t.x)]); }

  // ---- street life; keeps clear of gopurams, the temple wall and the footpath ----
  const GH = { 'Raja Gopuram': [66, 11], 'Ammani Amman Gopuram': [52, 9], 'Thirumanjana Gopuram': [48, 9], 'Pey Gopuram': [44, 9] };
  const blockers = new RectSet();
  F.towers.forEach((t) => { const long = Math.max(t.len, t.wid), short = Math.min(t.len, t.wid); blockers.add([t.c[0], t.c[1], long / 2 + 1, short / 2 + 1, t.len >= t.wid ? t.ang : t.ang + Math.PI / 2]); });
  if (F.temple) for (let i = 0; i < F.temple.length; i++) { const a = F.temple[i], b = F.temple[(i + 1) % F.temple.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.5) blockers.add([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, 1.5, Math.atan2(b[1] - a[1], b[0] - a[0])]); }
  pathSet.list.forEach((e) => blockers.add(e.r));
  // road boards: Indra lingam (before its shrine) and Nandi darsanam (past Nairuti); placed where nothing else stands
  const boards = [];
  function placeBoard(s0, lines, opt) { for (let k = 0; k < 40; k++) { const s = s0 + k * 6; const a = R.at(s, 7.4); const rect = [a.p.x, a.p.z, 1.6, 0.6, Math.atan2(a.t.z, a.t.x)];
      if (blockers.hits(rect, 0.4)) continue; blockers.add(rect); const b = board(lines, opt); b.position.set(a.p.x, H0(a.p.x, a.p.z) - 0.05, a.p.z); b.rotation.y = Math.atan2(-a.t.x, -a.t.z); scene.add(b); boards.push({ s, b, rect }); return boards[boards.length - 1]; } }
  const indraBoard = placeBoard(sOf('Indra') + 30, [{ t: 'ఇంద్ర లింగం', size: 60 }], { w: 2.6, h: 1.1, bg: '#9a1f1a' });
  const nandiBoard = placeBoard(sOf('Niruthi') + 380, [{ t: 'నంది దర్శనం', size: 60 }], { w: 2.6, h: 1.1, bg: '#1d5ca8' });
  const ST = street(R, H0, { houses: F.houses, blockers, lingams: WP.filter((w) => /Lingam/.test(w.name)).map((w) => ({ s: w.s, name: w.name })), seed: 3 });
  scene.add(ST.group);
  const keptHouses = F.houses.filter((h) => { const r = [h[0], h[1], h[2] / 2, h[3] / 2, h[4]]; return !ST.foot.hits(r, 0.3) && !blockers.hits(r, 0.3); });
  F.trees = F.trees.filter((t) => { const r = [t[0], t[1], 1.5, 1.5, 0]; return !ST.foot.hits(r, 0) && !blockers.hits(r, 0); });
  const town = houses(keptHouses.concat(ST.shopHouses), H0); scene.add(town);
  const houseSet = new RectSet(30); keptHouses.concat(ST.shopHouses).forEach((h) => houseSet.add([h[0], h[1], h[2] / 2, h[3] / 2, h[4]]));
  const nightU = town.children[0].material.userData.night;
  const tow = [];
  F.towers.forEach((t, i) => {
    const [Hh, tiers] = GH[t.name] || [24 + Math.min(14, t.len * t.wid / 40), 5 + (i % 3)];
    const long = Math.max(t.len, t.wid), short = Math.min(t.len, t.wid); const ang = t.len >= t.wid ? t.ang : t.ang + Math.PI / 2;
    const gp = gopuram({ len: long, wid: short, H: Hh, tiers, seed: i }); gp.position.set(t.c[0], H0(t.c[0], t.c[1]) - 0.3, t.c[1]); gp.rotation.y = -ang; scene.add(gp); tow.push({ ...t, H: Hh, g: gp, ang });
  });
  if (F.temple) scene.add(wallAlong(F.temple, H0, { h: 8, t: 1.6, color: 0xd6cfbf }));
  F.water.forEach((w) => { if (w.length > 3 && w.length < 400) scene.add(tank(w, H0)); });
  const raja = tow.find((t) => t.name === 'Raja Gopuram');
  const rajaP = V(raja.c[0], H0(raja.c[0], raja.c[1]), raja.c[1]);

  // ---- trees ----
  const broad = bakeCard('island_tree_02', { view: 0, size: 512 });
  const palm = NAT.models.coconut ? bakeCard('coconut', { view: 0, size: 512 }) : null;
  const tb = F.trees.filter((t) => !t[3]), tp = F.trees.filter((t) => t[3]);
  let ib = 0, ip = 0;
  scene.add(scatterCards(broad, tb.length, () => { const t = tb[ib++]; return t ? [t[0], H0(t[0], t[1]) - 0.2, t[1], t[2] * 0.85] : null; }, { planes: 3, jitter: 0.16, seed: 5, tint: 0xd8dcc4 }));
  if (palm) scene.add(scatterCards(palm, tp.length, () => { const t = tp[ip++]; return t ? [t[0], H0(t[0], t[1]) - 0.2, t[1], t[2] * 1.1] : null; }, { planes: 2, jitter: 0.12, seed: 6 }));

  // ---- ground-level foreground ----
  const solid = new RectSet(20); ST.foot.list.forEach((e) => solid.add(e.r)); blockers.list.forEach((e) => solid.add(e.r));
  keptHouses.forEach((h) => { if (ST.dist(h[0], h[1]) < 70) solid.add([h[0], h[1], h[2] / 2, h[3] / 2, h[4]]); });
  F.trees.forEach((t) => { if (ST.dist(t[0], t[1]) < 60) solid.add([t[0], t[1], 1.0, 1.0, 0]); });
  const GR = roadside(R, H0, { solid, dist: ST.dist, seed: 11,
    boulders: [{ id: 'namaqualand_boulder_02', tint: 0xb9b2a8 }, { id: 'namaqualand_boulder_05', tint: 0xb4aea6 }, { id: 'boulder_01' }],
    shrubs: [{ id: 'shrub_03' }, { id: 'shrub_04' }] });
  scene.add(GR.group);
  // boulders beside the footpath (outside its corridor) and on the bare summit (4 m clear of the Deepam cauldron)
  const ROCKS = [];
  { const rr = rng(77); const lists = [[], [], []]; const put = ROCKS;
    const tryPut = (x, z, size, k) => { if (put.some((q) => Math.hypot(q[0] - x, q[1] - z) < (q[2] + size) * 0.55)) return; put.push([x, z, size]); lists[k % 3].push([x, H0(x, z), z, size, rr() * 6.28, 0.25]); };
    for (let k = 0; k < 500 && put.length < 70; k++) { const ang = rr() * 6.283, d = 4.5 + rr() * rr() * 55, size = 0.8 + rr() * rr() * 3.8; const x = summit.x + Math.cos(ang) * d, z = summit.z + Math.sin(ang) * d;
      if (Math.hypot(x - summit.x, z - summit.z) < 4 + size * 0.6 || pathSet.hits([x, z, size * 0.5, size * 0.5, 0], 0)) continue; tryPut(x, z, size, k); }
    for (let d = 20; d < PR.length - 60; d += 7) for (const sd of [-1, 1]) { if (rr() < 0.45) continue; const size = 0.6 + rr() * rr() * 3; const a = PR.at(d + rr() * 5, sd * (4.2 + size * 0.6 + rr() * 9));
      if (pathSet.hits([a.p.x, a.p.z, size * 0.5, size * 0.5, 0], 0) || solid.hits([a.p.x, a.p.z, size * 0.5, size * 0.5, 0], 0)) continue; tryPut(a.p.x, a.p.z, size, (d | 0) + (sd > 0 ? 1 : 0)); }
    ['namaqualand_boulder_02', 'namaqualand_boulder_05', 'boulder_01'].forEach((id, i) => scene.add(instModel(id, lists[i], { tint: i < 2 ? 0xa9a39a : null }))); }
  // barricade across the footpath and the forest department board (no landslide imagery)
  const BARD = 46; const barA = pathAt(BARD, 0);
  { const g = new THREE.Group(); const red = new THREE.MeshStandardMaterial({ color: 0xc4231c, roughness: 0.6 }), wht = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.6 });
    for (const x of [-1.5, 1.5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8), wht); p.position.set(x, 0.6, 0); g.add(p); const f = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.4), wht); f.position.set(x, 0.03, 0); g.add(f); }
    for (const y of [0.45, 0.9]) for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.05), k % 2 ? wht : red); b.position.set(-1.25 + k * 0.5, y, 0); g.add(b); }
    g.position.copy(barA.p).add(V(0, -0.03, 0)); g.rotation.y = yawOf(barA.t); g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); scene.add(g);
    const fb = board([{ t: 'ప్రవేశం నిషేధం', size: 66 }, { t: 'అటవీ శాఖ', size: 46 }], { w: 1.7, h: 1.1, bg: '#1f5a2a', post: 1.2 }); const fa = pathAt(BARD - 1.5, 2.6);
    fb.position.set(fa.p.x, H0(fa.p.x, fa.p.z) - 0.05, fa.p.z); fb.rotation.y = Math.atan2(-barA.t.x, -barA.t.z); scene.add(fb); }

  // ---- light, sky ----
  const hemi = new THREE.HemisphereLight(0xe6eefc, 0x6b5a45, 0.35); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2bf, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; scene.add(sun, sun.target);
  function sunAt(center, size, dirV, intensity = 3.4, color = 0xffe2bf) {
    sun.target.position.copy(center); sun.position.copy(center).addScaledVector(dirV.clone().normalize(), Math.max(size * 2, 3000));
    const sc = sun.shadow.camera; sc.left = -size; sc.right = size; sc.top = size; sc.bottom = -size; sc.near = 10; sc.far = Math.max(size * 2, 3000) + size * 3; sc.updateProjectionMatrix(); sun.intensity = intensity; sun.color.setHex(color);
  }
  const MORNING = V(0.78, 0.5, 0.3), GOLDEN = V(-0.85, 0.22, 0.35), DUSK = V(-0.9, 0.12, 0.25);

  // ---- people ----
  await loadClip(WALK); await loadClip(IDLE); await loadClip(ARGUE);
  await loadPerson('man', '/assets/indian_man/scene.gltf');
  const KURTA = [0xf1ede2, 0xe9e1cc, 0xe08a2e, 0xf0efe9, 0x8c2a2a, 0xd9c48f, 0xf3f2ec, 0xc96a1e];
  const grayMap = new Map();
  function makeMan(i, col = KURTA[i % KURTA.length], h = null) {
    const rr = rng(100 + i * 7); const P = person('man', { height: h || 1.62 + rr() * 0.16 });
    P.obj.traverse((o) => {
      if (!o.isMesh) return; const n = o.material.name || '';
      if (/Default_0[12]_Default/.test(n)) o.visible = false; // barefoot
      if (/FABRIC_2/.test(n)) { const m = o.material.clone(); const src = m.map;
        if (!grayMap.has(src)) { const img = src.image; const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.filter = 'grayscale(1) brightness(1.45) contrast(0.85)'; g.drawImage(img, 0, 0);
          const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = src.flipY; grayMap.set(src, t); }
        m.map = grayMap.get(src); m.color = new THREE.Color(col); o.material = m; }
      if (/Skin/.test(n)) { const m = o.material.clone(); const k = 0.78 + rr() * 0.22; m.color = new THREE.Color(k, k * 0.97, k * 0.95); o.material = m; }
      o.castShadow = true;
    });
    scene.add(P.group); P.group.visible = false; return P;
  }
  const actors = []; // every person: { P, ground(x,z) } for the check
  // road crowd: 4 lanes on the left of the road, one speed per lane
  const LANES = [-1.4, -2.35, -3.3, -4.25];
  const walkers = []; { const rr = rng(9); LANES.forEach((lat, li) => { const f = 0.9 + 0.04 * li; let s = rr() * 2;
    for (let k = 0; k < 5; k++) { s += 1.9 + rr() * 12; walkers.push({ lat: lat + (rr() - 0.5) * 0.3, s, f, ph: rr() * 1.2 }); } }); }
  walkers.forEach((w, i) => { w.P = makeMan(i); actors.push({ P: w.P, ground: (x, z) => null, road: true }); });
  const SPD = walkers[0].P.speed(WALK);
  let crowdOn = false;
  function placeCrowd(base, t, slow = 1) { crowdOn = true; for (const w of walkers) { const tt = t * slow; const s = base + w.s + SPD * w.f * tt; const a = R.at(s, w.lat);
    w.P.group.visible = true; w.P.group.position.set(a.p.x, roadY(s, w.lat) + 0.025, a.p.z); w.P.group.rotation.set(0, yawOf(a.t), 0); w.P.pose(WALK, tt * w.f + w.ph); } }
  // devotee at the Indra lingam shrine
  const shr = ST.shrinePos.find((q) => /Indra/.test(q.name)) || ST.shrinePos[0]; shr.group.updateMatrixWorld(true);
  const SL = (x, y, z) => shr.group.localToWorld(V(x, y, z));
  const dev = makeMan(40, 0xf3f2ec, 1.72); actors.push({ P: dev, ground: H0 });
  const RRX = 7.5, RZ0 = -5.68, RZ1 = 7.48, RC = 2.0; // rounded-rect pradakshina path (local), shrine on the walker's right
  function rrPath(u) { const segs = []; const x0 = -RRX, x1 = RRX, z0 = RZ0, z1 = RZ1; const lx = (x1 - x0) - 2 * RC, lz = (z1 - z0) - 2 * RC, la = Math.PI * RC / 2;
    const P = []; // [kind, len]
    P.push(['L', lx / 2, [0, z0], [1, 0]], ['A', la, [x1 - RC, z0 + RC], -Math.PI / 2], ['L', lz, [x1, z0 + RC], [0, 1]], ['A', la, [x1 - RC, z1 - RC], 0], ['L', lx, [x1 - RC, z1], [-1, 0]],
      ['A', la, [x0 + RC, z1 - RC], Math.PI / 2], ['L', lz, [x0, z1 - RC], [0, -1]], ['A', la, [x0 + RC, z0 + RC], Math.PI], ['L', lx / 2, [x0 + RC, z0], [1, 0]]);
    const per = P.reduce((a, p) => a + p[1], 0); u = ((u % per) + per) % per;
    for (const p of P) { if (u <= p[1]) { if (p[0] === 'L') { return { x: p[2][0] + p[3][0] * u, z: p[2][1] + p[3][1] * u, tx: p[3][0], tz: p[3][1] }; }
        const th = p[3] + u / RC; return { x: p[2][0] + RC * Math.cos(th), z: p[2][1] + RC * Math.sin(th), tx: -Math.sin(th), tz: Math.cos(th) }; } u -= p[1]; }
    return { x: 0, z: z0, tx: 1, tz: 0 }; }
  function placeDevotee(mode, t) { dev.group.visible = true;
    if (mode === 'stand') { const p = SL(0, 0, -5.0); dev.group.position.set(p.x, H0(p.x, p.z), p.z); const f = SL(0, 0, 1).sub(SL(0, 0, 0)); dev.group.rotation.set(0, yawOf(f), 0); dev.pose(IDLE, t); return; }
    const q = rrPath(SPD * 0.85 * t); const p = SL(q.x, 0, q.z); const d = SL(q.x + q.tx, 0, q.z + q.tz).sub(p); dev.group.position.set(p.x, H0(p.x, p.z), p.z); dev.group.rotation.set(0, yawOf(d), 0); dev.pose(WALK, t * 0.85); }
  // footpath people: three men carrying ghee tins up at dusk, one walker turning back from the barricade
  const team = [0, 1, 2].map((k) => { const P = makeMan(50 + k, [0xd96d1f, 0xf0ede4, 0xc95a1a][k]); actors.push({ P, ground: (x, z) => H0(x, z) + 0.05 });
    const tin = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.26), new THREE.MeshStandardMaterial({ color: 0x847c70, metalness: 0.3, roughness: 0.5 })); tin.castShadow = true; tin.visible = false; scene.add(tin); return { P, tin }; });
  const back = makeMan(60, 0xf3f2ec); actors.push({ P: back, ground: (x, z) => H0(x, z) + 0.05 });
  function onPath(P, d, dir, t, ph = 0) { const a = pathAt(d, 0); const g = (dir > 0 ? a.t : a.t.clone().multiplyScalar(-1)); const b = pathAt(d + 0.6 * dir, 0); const slope = (b.p.y - a.p.y) / 0.6;
    P.group.visible = true; P.group.position.copy(a.p); P.group.rotation.set(-Math.atan(slope) * 0.55, yawOf(g), 0, 'YXZ'); P.pose(WALK, t + ph); }
  // legend figures: two glowing robed silhouettes (gold, blue), giant, no faces (flat glow)
  const legend = buildLegend(summit); scene.add(legend.G); const LY = legend.LY;
  const gods = [0xffc54a, 0x5ab0ff].map((col, k) => { const P = person('man', { height: 46 }); P.obj.traverse((o) => { if (o.isMesh) { o.visible = !/Default_0[12]_Default/.test(o.material.name || ''); o.material = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92, fog: false }); o.castShadow = false; } });
    legend.G.add(P.group); return P; });

  // ---- night set ----
  const cauldron = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [1.0, 0.05], [1.45, 0.6], [1.55, 1.4], [1.4, 2.1], [1.5, 2.25], [1.2, 2.25]].map(([a, b]) => new THREE.Vector2(a, b)), 24),
    new THREE.MeshStandardMaterial({ color: 0x8a4a2a, metalness: 0.8, roughness: 0.45, side: THREE.DoubleSide }));
  cauldron.position.copy(summit).add(V(0, -0.2, 0)); cauldron.castShadow = true; scene.add(cauldron);
  function flameTex(seed) { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); const r = rng(seed);
    for (let k = 0; k < 3; k++) { const w = [52, 36, 18][k]; const col = [['rgba(255,110,20,0.55)', 'rgba(255,70,10,0)'], ['rgba(255,190,70,0.85)', 'rgba(255,120,30,0)'], ['rgba(255,250,225,1)', 'rgba(255,220,140,0)']][k];
      g.beginPath(); g.moveTo(64 - w, 236); for (let y = 236; y > 20; y -= 12) { const f = (236 - y) / 216; g.lineTo(64 - w * (1 - f) * (0.9 + r() * 0.2) * Math.sin(Math.PI * (0.35 + 0.65 * (1 - f))) + (r() - 0.5) * 8 * f, y); }
      g.lineTo(64 + (r() - 0.5) * 10, 20 + k * 30); for (let y = 20; y <= 236; y += 12) { const f = (236 - y) / 216; g.lineTo(64 + w * (1 - f) * (0.9 + r() * 0.2) * Math.sin(Math.PI * (0.35 + 0.65 * (1 - f))) + (r() - 0.5) * 8 * f, y); }
      g.closePath(); const gr = g.createLinearGradient(0, 236, 0, 20); gr.addColorStop(0, col[0]); gr.addColorStop(0.55, col[0]); gr.addColorStop(1, col[1]); g.fillStyle = gr; g.filter = 'blur(3px)'; g.fill(); g.filter = 'none'; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  const flames = [0, 1, 2].map((k) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex(5 + k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }));
    m.center.set(0.5, 0.08); m.position.copy(summit).add(V((k - 1) * 0.5, 2.0, 0)); scene.add(m); return m; });
  const glowTex = legend.glowT;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff9a4a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  scene.add(glow, halo);
  let flameOn = 0;
  function flameFrame(t) {
    const vis = flameOn > 0.001; flames.forEach((f) => (f.visible = vis)); glow.visible = halo.visible = vis; if (!vis) return;
    const D = cam.position.distanceTo(summit); const Hf = Math.max(7, D * 0.011) * flameOn;
    flames.forEach((f, k) => { const fl = 1 + 0.09 * Math.sin(t * (11 + k * 3.7) + k) + 0.06 * Math.sin(t * (23 + k * 5.1) + 2 * k);
      f.scale.set(Hf * 0.5 * (1.0 - k * 0.12) * (2 - fl), Hf * fl * (1.0 - k * 0.1), 1); f.material.opacity = 0.9; });
    glow.scale.setScalar(Math.max(30, D * 0.075) * flameOn); glow.material.opacity = 0.95; halo.scale.setScalar(Math.max(120, D * 0.32) * flameOn); halo.material.opacity = 0.22;
    glow.position.set(summit.x, summit.y + Hf * 0.45, summit.z); halo.position.set(summit.x, summit.y + Hf * 0.4, summit.z); flameLight.intensity = 5e3 * flameOn; }
  const flameLight = new THREE.PointLight(0xffa040, 0, 500, 2); flameLight.position.copy(summit).add(V(0, 22, 0)); scene.add(flameLight);
  const streetL = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffc98a, 0, 45, 2); scene.add(l); return l; });
  const lampLight = new THREE.PointLight(0xffb060, 0, 6, 2); scene.add(lampLight); // the shrine's oil lamp
  const lampFlame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex(12), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); lampFlame.center.set(0.5, 0.08); lampFlame.scale.set(0.05, 0.11, 1); scene.add(lampFlame);
  { const p = shr.group.localToWorld(shr.lampPos.clone()); lampFlame.position.copy(p); lampLight.position.copy(p).add(V(0, 0.15, 0)); }

  // ---- overlays ----
  const ring = ringTube(R); scene.add(ring);
  const lightsRing = ringLights(R); scene.add(lightsRing);
  const dots = crowdDots(R); scene.add(dots);
  const theMoon = moon(); scene.add(theMoon);
  const L = { height: label('2,600 అడుగులు', { gold: true, h: 0.045 }), town: label('తిరువణ్ణామలై', { h: 0.06 }), state: label('తమిళనాడు', { h: 0.04 }), name: label('అరుణాచలం', { gold: true, h: 0.07 }) };
  Object.values(L).forEach((s) => scene.add(s));
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 160, 8), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, depthWrite: false, toneMapped: false, fog: false })); pin.visible = false; scene.add(pin);
  const LNAMES = { Indra: 'ఇంద్ర', Agni: 'అగ్ని', Yama: 'యమ', Niruthi: 'నైరుతి', Varuna: 'వరుణ', Vayu: 'వాయు', Kubera: 'కుబేర', Esanya: 'ఈశాన్య' };
  const lingWP = WP.filter((w) => /Lingam/.test(w.name)).map((w) => { const key = Object.keys(LNAMES).find((k) => w.name.startsWith(k)); const d = dot(0xffd23f, 0.03); const lb = label(LNAMES[key], { h: 0.032 });
    d.position.set(w.pos[0], w.pos[1] + 30, w.pos[2]); lb.position.set(w.pos[0], w.pos[1] + 30, w.pos[2]); lb.center.set(0.5, -0.45); scene.add(d, lb); return { w, d, lb }; });
  const lingOut = lingamOutline(); scene.add(lingOut);
  const handLine = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  handLine.renderOrder = 21; handLine.frustumCulled = false; handLine.visible = false; scene.add(handLine);
  function setStrip(m, a, b, w) { const d = b.clone().sub(a); const n = V(-d.z, 0, d.x).normalize().multiplyScalar(w); const q = [a.clone().add(n), a.clone().sub(n), b.clone().add(n), b.clone().sub(n)];
    m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap((v) => [v.x, v.y, v.z]), 3)); m.geometry.setIndex([0, 1, 2, 1, 3, 2]); m.geometry.attributes.position.needsUpdate = true; }
  const arrow = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, toneMapped: false });
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), m); sh.rotation.z = -Math.PI / 2; sh.position.x = 0.5; arrow.add(sh); arrow.userData.shaft = sh;
    const hd = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 12), m); hd.rotation.z = -Math.PI / 2; arrow.add(hd); arrow.userData.head = hd; } arrow.visible = false; scene.add(arrow);
  let ridges = {}; const pk = [1, 2, 3, 4, 5].map((k) => { const s = label(String(k), { gold: true, h: 0.055 }); scene.add(s); return s; });

  // ---- world on/off for the legend ----
  const world = scene.children.filter((o) => o !== legend.G && !o.isLight && !gods.includes(o));
  const setWorld = (v) => world.forEach((o) => { if (o.userData.__keep === undefined) o.userData.__keep = o.visible; o.visible = v ? o.userData.__keep : false; });
  [ring, lightsRing, dots, theMoon, pin, handLine, arrow, lingOut, glow, halo, ...flames, ...Object.values(L), ...lingWP.flatMap((q) => [q.d, q.lb]), ...pk, dev.group, back.group, ...team.flatMap((m) => [m.P.group, m.tin]), ...walkers.map((w) => w.P.group)].forEach((o) => (o.userData.__keep = false));

  // ---- camera, looks ----
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 80000);
  const fogDay = new THREE.FogExp2(0xcfd6da, 0.00005), fogDusk = new THREE.FogExp2(0xb79a86, 0.00006), fogNight = new THREE.FogExp2(0x0b111c, 0.00007), fogLegend = new THREE.FogExp2(0x120a22, 0.00004);
  function reset() {
    setWorld(true); legend.G.visible = false; crowdOn = false; walkers.forEach((w) => (w.P.group.visible = false)); dev.group.visible = false; back.group.visible = false; team.forEach((m) => { m.P.group.visible = false; m.tin.visible = false; });
    [ring, lightsRing, dots, theMoon, pin, handLine, arrow, lingOut, ...Object.values(L), ...lingWP.flatMap((q) => [q.d, q.lb]), ...pk].forEach((o) => (o.visible = false));
    Object.values(ridges).forEach((r) => (r.mesh.visible = false)); lingOut.material.opacity = 0; flameOn = 0; lampLight.intensity = 0; lampFlame.visible = false; scene.backgroundIntensity = 1;
  }
  function day(I = 3.4) { useSky(scene, 'mpumalanga_veld_puresky', { env: 0.9, bg: 1.0, rotY: 2.2 }); scene.fog = fogDay; hemi.intensity = 0.35; hemi.color.setHex(0xe6eefc); nightU.value = 0;
    ST.lampMat.emissiveIntensity = 0; ST.frontMats.forEach((m) => (m.emissiveIntensity = 0)); streetL.forEach((l) => (l.intensity = 0)); sun.intensity = I; }
  function dusk() { useSky(scene, 'mpumalanga_veld_puresky', { env: 0.75, bg: 0.8, rotY: 2.2 }); scene.fog = fogDusk; hemi.intensity = 0.45; hemi.color.setHex(0xffc8a0); nightU.value = 0.6;
    ST.lampMat.emissiveIntensity = 1.5; ST.frontMats.forEach((m) => (m.emissiveIntensity = 0.3)); streetL.forEach((l) => (l.intensity = 0)); }
  function night(s) { useSky(scene, 'moonlit_golf', { env: 0.35, bg: 0.5, rotY: 1.0 }); scene.fog = fogNight; hemi.intensity = 0.05; hemi.color.setHex(0xe6eefc); nightU.value = 1;
    sunAt(V(0, 300, 0), 4200, V(-0.4, 0.8, 0.3), 0.32, 0xb8c8ff); ST.lampMat.emissiveIntensity = 3; ST.frontMats.forEach((m) => (m.emissiveIntensity = 0.55)); flameOn = 1;
    theMoon.visible = true; theMoon.position.copy(cam.position).add(V(0.55, 0.32, -0.77).multiplyScalar(30000));
    if (s !== undefined) { const c = R.at(s, 0).p; const near = ST.lamps.map((v) => [v.distanceToSquared(c), v]).sort((a, b) => a[0] - b[0]).slice(0, 4); streetL.forEach((l, k) => { l.position.copy(near[k][1]).add(V(0, -0.3, 0)); l.intensity = 120; }); }
    else streetL.forEach((l) => (l.intensity = 0)); }
  function legendLook(k = 1) { setWorld(false); legend.G.visible = true; scene.background = new THREE.Color(0x05030f); scene.environment = null; scene.fog = fogLegend;
    sun.intensity = 0; hemi.intensity = 0; legend.moonFill.intensity = 1.1; legend.sky.material.opacity = 1; legend.stars.material.opacity = 1; legend.U.uFade.value = 1; legend.U.uCool.value = 0;
    legend.earth.visible = legend.shaft.visible = false; legend.swan.visible = legend.boar.visible = legend.debris.visible = false; gods.forEach((g) => (g.group.visible = true));
    legend.column.visible = legend.halo.visible = true; legend.colRockMat.opacity = 0; legend.column.scale.set(1, 1, 1); legend.column.position.y = LY; legend.halo.position.y = LY; legend.flash.material.opacity = 0; legend.fireLight.intensity = 0; legend.earthLight.intensity = 0; }
  const look = (p, at, fov = 40) => { cam.position.copy(p); cam.fov = fov; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(at); };
  const lookDown = (p, at, fov, upv) => { cam.position.copy(p); cam.fov = fov; cam.updateProjectionMatrix(); cam.up.copy(upv); cam.lookAt(at); };
  const camOnRoad = (s, lat, h) => { const a = R.at(s, lat); return V(a.p.x, roadY(s, lat) + h, a.p.z); };
  const show = (s, p, a = 1) => { s.visible = a > 0.01; s.position.copy(p); s.material.opacity = a; const b = s.userData.base; if (b) s.scale.copy(b).multiplyScalar(0.85 + 0.15 * a); };
  const B = beats.s; // sentence starts per paragraph
  const S0 = sOf('Agni') - 260;                // town stretch used for the main walking shots
  const SH = sOf('Indra') - 60;                 // crowd passing the Indra shrine
  const SN = nandiBoard.s - 40;                 // crowd passing the Nandi board
  const POLES = ST.obst.filter((o) => o.r === 0.15);
  const nandiCam = (() => { const bp = nandiBoard.b.position; let best = nandiBoard.s - 10, bd = -1;
    for (let ds = 6; ds <= 26; ds += 0.5) { const c = camOnRoad(nandiBoard.s - ds, 1.0, 1.7); let m = 1e9;
      for (const o of POLES) { const ax = bp.x - c.x, az = bp.z - c.z, L2 = ax * ax + az * az; const u = clamp(((o.x - c.x) * ax + (o.z - c.z) * az) / L2); m = Math.min(m, Math.hypot(c.x + ax * u - o.x, c.z + az * u - o.z)); }
      if (m > bd) { bd = m; best = nandiBoard.s - ds; } if (m > 4 && ds >= 9) { best = nandiBoard.s - ds; break; } }
    window.__nandi = { best, bd };
    return best; })();
  const SY = sOf('Yama') + 380, SK = sOf('Kubera') + 380, SNi = sOf('Niruthi') + 330;
  const hill = (k) => summit.clone().add(V(0, -k, 0));
  // hero direction: from the south-east, like the reference photos
  const HERO = V(0.82, 0, 0.57).normalize();
  const legendSide = (dist, h, ang = 0) => V(summit.x + Math.sin(ang) * dist, LY + h, summit.z + Math.cos(ang) * dist);
  function godsPose(t, mode, k = 0) {
    gods.forEach((g, i) => { const sx = i ? 1 : -1; g.group.position.set(summit.x + sx * 60, LY - 2, summit.z + 20);
      const face = Math.atan2(-sx, 0); g.group.rotation.set(0, face + (mode === 'turn' ? sx * 0.0 : 0), 0);
      if (mode === 'argue') g.pose(ARGUE, t * (i ? 1.0 : 0.93) + i * 0.6); else g.pose(IDLE, t + i);
      if (mode === 'turn') { const hd = g.bones.head; if (hd) { hd.rotation.x += (i ? 0.5 : -0.55) * ss(0, 0.8, k); } } }); }

  // ---- shots ----
  const SHOTS = [
    // 1 hook: dawn drone rising over the fields toward the real hill; the height label on the summit
    { t0: 0, t1: B[0][1], f(t, k) { day(); sunAt(summit, 4200, MORNING); const a = HERO.clone().multiplyScalar(lerp(5200, 4300, k)); look(V(a.x, lerp(330, 620, k), a.z), hill(lerp(120, 60, k)), 34);
      pin.visible = true; pin.position.copy(summit).add(V(0, 95, 0)); pin.scale.setScalar(1 + 1.5 * k); show(L.height, summit.clone().add(V(0, 260, 0)), ss(0.25, 0.6, k)); return 1.0; } },
    // 2 the footpath going up the slope, camera follows it uphill
    { t0: B[0][1], t1: B[0][2], f(t, k) { day(); const d = PR.length * 0.45 + 12 * k; const a = pathAt(d - 70, 0), b = pathAt(d + 90, 0); const c = V(a.p.x, H0(a.p.x, a.p.z) + 30, a.p.z); sunAt(b.p, 200, MORNING); look(c, b.p.clone().add(V(0, 10, 0)), 48); return 1.0; } },
    // 3 the foot of the hill: empty footpath, the road behind full of walkers
    { t0: B[0][2], t1: B[0][3], f(t, k) { day(); placeCrowd(sP - 34, t - 6.28 + 0); const a = pathAt(lerp(26, 24, k), 0), b = R.at(sP, -2).p; sunAt(a.p, 90, MORNING); look(V(a.p.x, a.p.y + 2.4, a.p.z), V(b.x, b.y + 0.6, b.z), 44); return 1.0; } },
    // 4a bare feet on the road (low, beside the walkers)
    { t0: B[0][3], t1: 13.0, f(t, k) { day(); placeCrowd(S0, t); const w = walkers[16]; const s = S0 + w.s + SPD * w.f * t; const c = camOnRoad(s + 1.4, w.lat - 0.95, 0.32); const tg = camOnRoad(s - 0.2, w.lat, 0.15);
      sunAt(tg, 40, MORNING); look(c, tg, 38); return 1.0; } },
    // 4b drone pull-up while the 13.9 km ring draws itself around the hill
    { t0: 13.0, t1: B[0][4], f(t, k) { day(); sunAt(summit, 4200, MORNING); const a = R.at(S0 + 60, 0).p; const e = ss(0, 1, k); look(V(lerp(a.x, a.x * 0.4, e), lerp(a.y + 60, 5200, e), lerp(a.z + 80, a.z * 0.4 + 2600, e)), V(lerp(a.x, 0, e), lerp(a.y, 200, e), lerp(a.z, 0, e)), 40);
      ring.visible = true; ring.userData.draw(ss(0.15, 0.95, k)); return 1.0; } },
    // 5 top-down full ring, hold
    { t0: B[0][4], t1: B[1][0], f(t, k) { day(); sunAt(summit, 4200, MORNING); lookDown(V(80, 11500, 600), V(80, 200, 0), 36, V(0, 0, -1)); ring.visible = true; ring.userData.draw(1); return 1.0; } },
    // 6 slow push in toward the summit
    { t0: B[1][0], t1: B[1][1], f(t, k) { day(); sunAt(summit, 4200, MORNING); const a = HERO.clone().multiplyScalar(lerp(3800, 2300, k)); look(V(a.x, lerp(900, 760, k), a.z), hill(60), 36); return 1.0; } },
    // 7 Tiruvannamalai, Tamil Nadu: pull out high over the town and the hill
    { t0: B[1][1], t1: B[1][2], f(t, k) { day(); sunAt(summit, 4200, MORNING); const c = rajaP.clone().add(V(900, lerp(5200, 13000, k), 2600)); look(c, rajaP.clone().add(V(-500, 0, -200)), 40);
      show(L.town, rajaP.clone().add(V(0, 60, 0)), ss(0.1, 0.35, k)); show(L.state, rajaP.clone().add(V(0, 60, 0)), ss(0.35, 0.6, k)); L.state.center.set(0.5, 1.7); return 1.0; } },
    // 8 the hill at sunrise, its name on the summit
    { t0: B[1][2], t1: B[2][0], f(t, k) { day(3.0); sunAt(summit, 4200, V(0.9, 0.22, 0.25), 3.0, 0xffc890); const a = HERO.clone().multiplyScalar(4600); look(V(a.x, 420, a.z), hill(lerp(170, 150, k)), 32);
      show(L.name, summit.clone().add(V(0, 210, 0)), ss(0.15, 0.45, k)); return 1.0; } },
    // 9 legend: Brahma and Vishnu quarrel, glowing silhouettes from behind and to the side
    { t0: B[2][0], t1: B[2][1], f(t, k) { legendLook(); legend.column.visible = legend.halo.visible = false; godsPose(t, 'argue'); legend.frame(t);
      look(legendSide(370, 110, lerp(0.3, 0.2, k)), V(summit.x, LY + 20, summit.z), 44); return 1.0; } },
    // 10 the column of fire bursts between them, from beyond the clouds into the ground; tilt up its height
    { t0: B[2][1], t1: B[2][2], f(t, k) { legendLook(); godsPose(t, 'idle'); legend.frame(t); const b = ss(0, 0.12, k); legend.column.scale.set(lerp(0.03, 1, b), 1, lerp(0.03, 1, b)); legend.U.uBurst.value = b;
      legend.flash.material.opacity = Math.max(0, 1 - Math.abs(k - 0.08) * 6) * 0.9; legend.fireLight.intensity = 6e5 * b;
      const e = ss(0.15, 1, k); look(legendSide(400, 80, 0.2), V(summit.x, LY + lerp(30, 1500, e), summit.z), 46); return 1.0; } },
    // 11 the column pulses, the camera circles it: no top, no bottom
    { t0: B[2][2], t1: B[2][3], f(t, k) { legendLook(); godsPose(t, 'idle'); legend.frame(t); legend.U.uBurst.value = 0.9 + 0.1 * Math.sin(t * 5); legend.fireLight.intensity = 6e5;
      look(legendSide(420, 260, 0.2 + k * 1.6), V(summit.x, LY + 380, summit.z), 52); return 1.0; } },
    // 12 they start searching: one looks up, one looks down
    { t0: B[2][3], t1: B[2][4], f(t, k) { legendLook(); godsPose(t, 'turn', k); legend.frame(t); legend.U.uBurst.value = 1; legend.fireLight.intensity = 6e5; look(legendSide(340, 100, -2.6), V(summit.x, LY + 22, summit.z), 44); return 1.0; } },
    // 13 Brahma as a swan flies up along the column, through the clouds
    { t0: B[2][4], t1: B[2][5], f(t, k) { legendLook(); legend.frame(t); legend.U.uBurst.value = 1; legend.fireLight.intensity = 6e5; gods.forEach((g) => (g.group.visible = false));
      const sw = legend.swan; sw.visible = true; sw.scale.setScalar(6); const a = 1.0 + k * 1.2; const y = LY + lerp(30, 900, ss(0, 1, k)); sw.position.set(summit.x + Math.sin(a) * 75, y, summit.z + Math.cos(a) * 75);
      sw.rotation.set(-0.7, a + Math.PI / 2, 0, 'YXZ'); legend.flap(t);
      look(V(summit.x + Math.sin(a - 0.35) * 150, y - 60, summit.z + Math.cos(a - 0.35) * 150), sw.position.clone().add(V(0, 20, 0)), 44); return 1.0; } },
    // 14 Vishnu as a boar digs down beside the column, the ground cut open to show the rock layers
    { t0: B[2][5], t1: B[2][6], f(t, k) { legendLook(); legend.frame(t); legend.U.uBurst.value = 1; legend.fireLight.intensity = 1.5e5; legend.earthLight.intensity = 1.2e5; gods.forEach((g) => (g.group.visible = false));
      legend.earth.visible = legend.shaft.visible = true; const bo = legend.boar; bo.visible = true; bo.scale.setScalar(10); const y = LY - lerp(70, 520, k); bo.position.set(summit.x + 70, y, summit.z + 14); bo.rotation.set(Math.PI / 2, 0, 0); legend.trot(t);
      legend.shaft.scale.y = Math.max(1, LY - 40 - y + 30); legend.shaft.position.y = LY - 40 - legend.shaft.scale.y / 2;
      legend.debris.visible = true; const o = new THREE.Object3D(); const rr = rng(3); for (let i = 0; i < 60; i++) { const ph = (t * 0.9 + rr()) % 1; o.position.set(bo.position.x + (rr() - 0.5) * 24, y + 30 + ph * 60, summit.z + 16 + rr() * 10); o.scale.setScalar(0.5 + rr() * 1.1); o.rotation.set(rr() * 6, rr() * 6, 0); o.updateMatrix(); legend.debris.setMatrixAt(i, o.matrix); } legend.debris.instanceMatrix.needsUpdate = true;
      look(V(summit.x + 150, y + 30, summit.z + 210), V(summit.x + 60, y - 10, summit.z + 14), 44); return 1.1; } },
    // 15 the search never ends: swan tiny above, boar tiny below, the column endless both ways
    { t0: B[2][6], t1: B[2][7], f(t, k) { legendLook(); legend.frame(t); legend.U.uBurst.value = 1; legend.fireLight.intensity = 6e5; legend.earthLight.intensity = 4e5; gods.forEach((g) => (g.group.visible = false));
      legend.earth.visible = legend.shaft.visible = true; const sw = legend.swan, bo = legend.boar; sw.visible = bo.visible = true; sw.scale.setScalar(25); bo.scale.setScalar(30); sw.position.set(summit.x - 60, LY + lerp(1050, 1250, k), summit.z + 40); sw.rotation.set(-1.1, Math.PI / 2, 0, 'YXZ'); legend.flap(t);
      bo.position.set(summit.x + 70, LY - lerp(700, 820, k), summit.z + 14); bo.rotation.set(Math.PI / 2, 0, 0); legend.trot(t); legend.shaft.scale.y = 790; legend.shaft.position.y = LY - 40 - 395;
      look(V(summit.x + 260, LY + 120, summit.z + 4300), V(summit.x, LY + 160, summit.z), 40); return 1.1; } },
    // 16 the column cools and settles into the real hill; the legend look fades into daylight in the same camera move
    { t0: B[2][7], t1: B[3][0], f(t, k) { legendLook(); legend.frame(t); gods.forEach((g) => (g.group.visible = false)); legend.earth.visible = legend.shaft.visible = false; setWorld(true);
      const e = ss(0, 1, k); legend.U.uCool.value = ss(0.05, 0.45, k); legend.U.uFade.value = 1 - ss(0.25, 0.7, k); legend.sky.material.opacity = 1 - ss(0.35, 0.85, k); legend.stars.material.opacity = 1 - ss(0.2, 0.6, k);
      const topH = lerp(LY + 4500 - summit.y, 1, ss(0.2, 0.95, k)); legend.column.scale.set(1, topH / 9000, 1); legend.column.position.y = summit.y + topH / 2; legend.halo.visible = k < 0.3; legend.fireLight.intensity = 6e5 * (1 - ss(0, 0.5, k));
      useSky(scene, 'mpumalanga_veld_puresky', { env: 0.9 * e, bg: e, rotY: 2.2 }); scene.fog = e > 0.5 ? fogDay : fogLegend; hemi.intensity = 0.35 * e; nightU.value = 0; sunAt(summit, 4200, MORNING, 3.4 * e); legend.moonFill.intensity = 1.1 * (1 - e);
      const a = HERO.clone().multiplyScalar(lerp(2600, 4400, e)); look(V(a.x, lerp(LY + 300, 520, e), a.z), V(0, lerp(LY + 200, summit.y - 120, e), 0), lerp(44, 34, e)); return 1.0; } },
    // 17 hero view of the hill in morning light
    { t0: B[3][0], t1: B[3][1], f(t, k) { day(); sunAt(summit, 4200, MORNING); const a = HERO.clone().applyAxisAngle(V(0, 1, 0), lerp(0, 0.08, k)).multiplyScalar(4300); look(V(a.x, 480, a.z), hill(130), 34); return 1.0; } },
    // 18 a faint gold lingam outline traces the hill, then fades
    { t0: B[3][1], t1: B[3][2], f(t, k) { day(); sunAt(summit, 4200, MORNING); const a = HERO.clone().multiplyScalar(4300); look(V(a.x, 480, a.z), hill(130), 34);
      lingOut.visible = true; lingOut.position.copy(summit).add(V(0, -230, 0)).addScaledVector(HERO, 600); lingOut.scale.set(1300, 1300, 1); lingOut.material.opacity = ss(0.05, 0.3, k) * (1 - ss(0.75, 1, k)) * 0.95; return 1.0; } },
    // 19 a small shrine lingam close up, garland and lamp
    { t0: B[3][2], t1: B[3][3], inside: true, f(t, k) { day(); const c = SL(lerp(0.3, 0.0, k), 1.5, -5.5), at = SL(0, 1.2, -1.2); sunAt(at, 25, MORNING); lampFlame.visible = true; lampLight.intensity = 3; look(c, at, 34); return 1.05; } },
    // 20 he does not climb it: a devotee stands before it
    { t0: B[3][3], t1: B[3][4], inside: true, f(t, k) { day(); placeDevotee('stand', t); const c = SL(0.9, 1.75, -8.4), at = SL(0, 1.2, -1.2); sunAt(at, 30, MORNING); lampFlame.visible = true; lampLight.intensity = 3; look(c, at, 40); return 1.0; } },
    // 21 he walks around it, keeping it on his right
    { t0: B[3][4], t1: B[3][5], inside: true, f(t, k) { day(); placeDevotee('walk', t - B[3][4]); const c = SL(-8.8, 4.5, -7.8), at = dev.group.position.clone().add(V(0, 1.0, 0)).lerp(SL(0, 1.2, 0), 0.3); sunAt(at, 30, MORNING); look(c, at, 44); return 1.0; } },
    // 22 the same walk scales up: drone rising from the shrine to the crowds circling the whole hill
    { t0: B[3][5], t1: B[4][0], f(t, k) { day(); sunAt(summit, 4200, MORNING); dots.visible = true; dots.userData.place(t); const e = ss(0, 1, k); const p0 = SL(0, 0, 0);
      look(V(lerp(p0.x + 60, p0.x * 0.5 + 900, e), lerp(p0.y + 30, 3800, e), lerp(p0.z + 60, p0.z * 0.5 + 2600, e)), V(lerp(p0.x, 0, e), lerp(p0.y, 150, e), lerp(p0.z, 0, e)), 42);
      ring.visible = e > 0.5; ring.material.opacity = 0.6 * ss(0.5, 0.9, e); ring.userData.draw(1); return 1.0; } },
    // 23 ground level on the road, behind two walkers
    { t0: B[4][0], t1: B[4][1], f(t, k) { day(); placeCrowd(S0, t); const s = S0 + SPD * 0.9 * t; const c = camOnRoad(s + 20, -0.4, 1.6), tg = camOnRoad(s + 34, -1.6, 1.3); sunAt(tg, 60, MORNING); look(c, tg, 40); return 1.0; } },
    // 24 hill on their right: walkers on the left, a thin gold arrow from a walker's right hand to the hill
    { t0: B[4][1], t1: B[4][2], f(t, k) { day(); const w = walkers[1]; const tm = (B[4][1] + B[4][2]) / 2; const base = sP - 1 - w.s - SPD * w.f * tm; placeCrowd(base, t); const s = base + w.s + SPD * w.f * t; const c = camOnRoad(sP - 15, 0.3, 2.0); const d1 = camOnRoad(sP + 10, -1.5, 1.0).sub(c).normalize(), d2 = hill(200).sub(c).normalize(); const tg = c.clone().addScaledVector(d1.multiplyScalar(1.3).add(d2).normalize(), 30); sunAt(c, 70, MORNING); look(c, tg, 54);
      const a = R.at(s, w.lat); const from = V(a.p.x, roadY(s, w.lat) + 1.05, a.p.z).addScaledVector(a.right, 0.32); const len = 0.3 + 11 * ss(0.15, 0.7, k);
      arrow.visible = true; arrow.userData.shaft.scale.x = arrow.userData.shaft.scale.z = 2.2; arrow.userData.head.scale.setScalar(2.2); arrow.position.copy(from); arrow.rotation.set(0, yawOf(a.right) - Math.PI / 2, 0); arrow.userData.shaft.scale.y = len; arrow.userData.shaft.position.x = len / 2; arrow.userData.head.position.x = len + 0.15; return 1.0; } },
    // 25 clockwise: top-down map, a clock hand sweeps clockwise around the ring
    { t0: B[4][2], t1: B[4][3], f(t, k) { day(); sunAt(summit, 4200, MORNING); lookDown(V(80, 11500, 600), V(80, 200, 0), 36, V(0, 0, -1)); const f = ss(0, 1, k); ring.visible = true; ring.userData.draw(f);
      const q = R.at(f * R.length, 0).p; handLine.visible = true; setStrip(handLine, V(summit.x, summit.y + 40, summit.z), V(q.x, q.y + 40, q.z), 26); return 1.0; } },
    // 26 pradakshina: a devotee walks around the sanctum, keeping it on his right (seen from higher)
    { t0: B[4][3], t1: B[4][4], inside: true, f(t, k) { day(); placeDevotee('walk', t - B[3][4]); const u = SPD * 0.85 * (t - B[3][4]); const q = rrPath(u), qc = rrPath(u - 4.2); const c = SL(qc.x, 2.9, qc.z), at = SL(q.x + q.tx * 1.5, 0.9, q.z + q.tz * 1.5); sunAt(at, 30, MORNING); look(c, at, 46); return 1.0; } },
    // 27 bare feet, barefoot devotion
    { t0: B[4][4], t1: B[4][5], f(t, k) { day(); placeCrowd(S0, t); const w = walkers[17]; const s = S0 + w.s + SPD * w.f * t; const c = camOnRoad(s - 1.6, w.lat - 0.7, 0.42), tg = camOnRoad(s, w.lat, 0.2); sunAt(tg, 40, MORNING); look(c, tg, 36); return 1.0; } },
    // 28 Ramana Maharshi: walk slowly. Slow-motion walk at golden hour (he is not depicted)
    { t0: B[4][5], t1: B[5][0], f(t, k) { day(2.8); sunAt(camOnRoad(S0 + 100, 0, 0), 80, GOLDEN, 2.8, 0xffb070); const tt = B[4][5] + (t - B[4][5]) * 0.42; placeCrowd(S0, tt);
      const s = S0 + SPD * 0.9 * tt; const c = camOnRoad(s + 26 + 2 * k, 1.0, 1.3), tg = camOnRoad(s + 14, -2.6, 1.1); look(c, tg, 38); return 0.95; } },
    // 29 from the Indra lingam: drone over the town down to the shrine and its road board
    { t0: B[5][0], t1: B[5][1], f(t, k) { day(); placeCrowd(SH, t); const e = ss(0, 1, k); const sh = SL(0, 2, 0), bp = indraBoard.b.position; sunAt(sh, 200, MORNING);
      const c = camOnRoad(lerp(indraBoard.s - 200, indraBoard.s - 22, e), lerp(0, -0.4, e), lerp(70, 3.2, Math.sqrt(e))); look(c, sh.clone().lerp(bp.clone().add(V(0, 2.0, 0)), ss(0.5, 1, k)), 44); return 1.0; } },
    // 30 eight directions, eight lingams: map view, points pop in clockwise at their real positions
    { t0: B[5][1], t1: B[6][0], f(t, k) { day(); sunAt(summit, 4200, MORNING); lookDown(V(80, 11500, 600), V(80, 200, 0), 36, V(0, 0, -1)); ring.visible = true; ring.material.opacity = 0.5; ring.userData.draw(1);
      lingWP.forEach((q, i) => { const a = ss(i / 9, i / 9 + 0.08, k); show(q.d, q.d.position, a); show(q.lb, q.lb.position, a); }); return 1.0; } },
    // 31 the real wonder: drop to ground level at the temple, looking at the hill
    { t0: B[6][0], t1: B[6][1], f(t, k) { day(); sunAt(rajaP, 300, MORNING); const e = ss(0, 1, k); const dir = summit.clone().sub(rajaP).setY(0).normalize(); const p = rajaP.clone().addScaledVector(dir, -260);
      look(V(p.x, lerp(p.y + 160, H0(p.x, p.z) + 22, e), p.z), V(0, lerp(rajaP.y, summit.y - 80, e), 0), 42); return 1.0; } },
    // 32 the hill's outline changes as you go round: quick orbit
    { t0: B[6][1], t1: B[6][2], f(t, k) { day(); sunAt(summit, 4200, MORNING); const a = Math.atan2(HERO.x, HERO.z) + ss(0, 1, k) * 2.2; look(V(Math.sin(a) * 4500, 520, Math.cos(a) * 4500), hill(130), 32); return 1.0; } },
    // 33 near the temple: one hill (gold line on the real silhouette)
    { t0: B[6][2], t1: B[6][3], f(t, k) { day(); const dir = summit.clone().sub(rajaP).setY(0).normalize(); const p = rajaP.clone().addScaledVector(dir, -380); sunAt(summit, 4200, MORNING); look(V(p.x, H0(p.x, p.z) + 40, p.z), hill(150), 40);
      ridgeOn('temple', 0, k); return 1.0; } },
    // 34 past Yama lingam: three peaks
    { t0: B[6][3], t1: B[6][4], f(t, k) { day(); sunAt(summit, 4200, MORNING); look(camOnRoad(SY, 0, 14), hill(200), 46); ridgeOn('yama', 3, k); return 1.0; } },
    // 35 past Nairuti lingam: the ridge seen as Nandi's face (they say)
    { t0: B[6][4], t1: B[6][5], f(t, k) { day(); sunAt(summit, 4200, MORNING); look(camOnRoad(SNi, 0, 14), hill(200), 46); ridgeOn('nandi', 0, k); return 1.0; } },
    // 36 the Nandi darsanam road board, walkers passing it
    { t0: B[6][5], t1: B[6][6], f(t, k) { day(); placeCrowd(SN, t); const bp = nandiBoard.b.position; const c = camOnRoad(nandiCam + k * 1.2, 1.0, 1.7); sunAt(bp, 50, MORNING); look(c, bp.clone().add(V(0, 1.6, 0)), 38); return 1.0; } },
    // 37 past Kubera lingam: five peaks
    { t0: B[6][6], t1: B[7][0], f(t, k) { day(); sunAt(summit, 4200, MORNING); look(camOnRoad(SK, 0, 14), hill(200), 46); ridgeOn('kubera', 5, k); return 1.0; } },
    // 38 3 to 5 hours: time-lapse, the sun crosses the sky and the hill's shadow sweeps the ground
    { t0: B[7][0], t1: B[7][1], f(t, k) { day(); const a = lerp(-1.25, 1.25, k); const dirv = V(Math.cos(a) * 0.95, Math.max(0.18, Math.cos(a * 0.9)) * 0.9, -Math.sin(a) * 0.2 + 0.25); sunAt(summit, 4200, V(dirv.x, dirv.y, dirv.z), 3.2, k < 0.15 || k > 0.85 ? 0xffc080 : 0xffe2bf);
      const p = HERO.clone().applyAxisAngle(V(0, 1, 0), -0.5).multiplyScalar(6500); look(V(p.x, 2600, p.z), V(0, 150, 0), 42); return 1.0; } },
    // 39 full-moon night: lamps along the road, drone low over the crowd
    { t0: B[7][1], t1: B[7][2], f(t, k) { placeCrowd(S0, t); const s = S0 + 6 + SPD * 0.9 * t; const c = camOnRoad(s - 6, -2.8, lerp(7.5, 6.5, k)); look(c, camOnRoad(s + 16, -2.6, 0.6), 44); night(s); flameOn = 0; return 1.0; } },
    // 40 Karthika Deepam: push up the hill to the summit, the big flame lights up
    { t0: B[7][2], t1: B[7][3], f(t, k) { const e = ss(0, 1, k); const a = HERO.clone().multiplyScalar(lerp(1700, 330, e)); look(V(a.x, summit.y + lerp(-250, 70, e), a.z), summit.clone().add(V(0, 8, 0)), 40); night(); flameOn = ss(0.12, 0.35, k); return 1.25; } },
    // 41 forty lakh people: wide night, lit summit, a ring of lights round the hill
    { t0: B[7][3], t1: B[8][0], f(t, k) { const p = HERO.clone().applyAxisAngle(V(0, 1, 0), 0.2 + k * 0.1).multiplyScalar(6800); look(V(p.x, 2300, p.z), hill(220), 40); night(); lightsRing.visible = true; return 1.25; } },
    // 42 and today, to climb it? day, the foot of the footpath
    { t0: B[8][0], t1: B[8][1], f(t, k) { day(); const a = pathAt(2, 0), b = pathAt(60, 0); sunAt(a.p, 80, MORNING); look(V(a.p.x, a.p.y + 1.7, a.p.z), b.p.clone().add(V(0, 1.6, 0)), 44); return 1.0; } },
    // 43 for safety, a ban: the barricade and forest board across the path; a walker turns back toward the road
    { t0: B[8][1], t1: B[8][2], f(t, k) { day(); onPath(back, BARD - 2.2 - SPD * 0.85 * (t - B[8][1]), -1, t * 0.85); const c = pathAt(BARD - 12, -1.2), at = pathAt(BARD, 0); sunAt(at.p, 40, MORNING); look(c.p.clone().add(V(0, 1.7, 0)), at.p.clone().add(V(0, 1.0, 0)), 42); return 1.0; } },
    // 44 only those who light the lamp go up: a small team carrying ghee tins climbs the path at dusk
    { t0: B[8][2], t1: B[9][0], f(t, k) { dusk(); team.forEach((m, i) => { const d = 150 + SPD * 0.8 * (t - B[8][2]) - i * 2.6; onPath(m.P, d, 1, t * 0.8, i * 0.4); m.tin.visible = true; });
      const d0 = 150 + SPD * 0.8 * (t - B[8][2]); const c = pathAt(d0 - 14, 3.2), at = pathAt(d0 - 2, 0); sunAt(at.p, 60, DUSK, 2.0, 0xff9a50); look(c.p.clone().add(V(0, 2.2, 0)), at.p.clone().add(V(0, 1.3, 0)), 42); return 1.15; } },
    // 45 next time you go: ground level with the walkers at dusk, the hill ahead
    { t0: B[9][0], t1: B[9][1], f(t, k) { dusk(); placeCrowd(SY - 60, t); const s = SY - 60 + SPD * 0.9 * t; sunAt(camOnRoad(s + 30, 0, 0), 80, DUSK, 2.0, 0xff9a50); look(camOnRoad(s - 4, 1.2, 1.6), hill(300), 44); return 1.15; } },
    // 46 not around a hill: the camera rises from the road up over the ring
    { t0: B[9][1], t1: B[9][2], f(t, k) { dusk(); sunAt(summit, 4200, DUSK, 2.0, 0xff9a50); const e = ss(0, 1, k); const p = R.at(SY + 200, 0).p; look(V(lerp(p.x, p.x * 1.4, e), lerp(p.y + 10, 2400, e), lerp(p.z, p.z * 1.4, e)), V(lerp(p.x * 0.5, 0, e), lerp(summit.y - 200, 200, e), lerp(p.z * 0.5, 0, e)), 44);
      dots.visible = e > 0.3; dots.userData.place(t); return 1.15; } },
    // 47 around a column of fire: from the summit flame a faint column rises into the sky, the ring of lamps below
    { t0: B[9][2], t1: B[10][0], f(t, k) { const p = HERO.clone().multiplyScalar(5200); look(V(p.x, 1500, p.z), summit.clone().add(V(0, 500, 0)), 44); night(); lightsRing.visible = true;
      legend.G.visible = true; [legend.sky, legend.stars, legend.cloud, legend.cloud2, legend.earth, legend.shaft, legend.swan, legend.boar, legend.debris, legend.flash, ...gods.map((g) => g.group)].forEach((o) => (o.visible = false));
      legend.column.visible = true; legend.halo.visible = true; legend.U.uCool.value = 0; legend.frame(t); const h = lerp(10, 5000, ss(0.05, 0.9, k)); legend.column.scale.set(0.8, h / 9000, 0.8); legend.column.position.y = summit.y + h / 2;
      legend.halo.scale.set(1, h / 9000, 1); legend.halo.position.y = summit.y + h / 2; legend.U.uBurst.value = 0.55; legend.fireLight.intensity = 0; legend.moonFill.intensity = 0; return 1.2; } },
    // 48 Om Arunachaleswaraya namaha: hill and flame at night, the camera holds
    { t0: B[10][0], t1: B[11][0], f(t, k) { const p = HERO.clone().multiplyScalar(4800); look(V(p.x, 700, p.z), hill(140), 36); night(); lightsRing.visible = true; return 1.2; } },
    // 49 CTA: the same view, the follow card (drawn by the hud)
    { t0: B[11][0], t1: END + 1, f(t, k) { const p = HERO.clone().multiplyScalar(4800); look(V(p.x, 700, p.z), hill(140), 36); night(); lightsRing.visible = true; return 1.2; } },
  ];
  function ridgeOn(key, peaks, k) {
    cam.updateMatrixWorld(true); if (!ridges[key]) { ridges[key] = ridge(H0, cam, { peaks }); scene.add(ridges[key].mesh); ridges[key].mesh.userData.__keep = false; }
    const r = ridges[key]; r.mesh.visible = true; r.mesh.userData.draw(ss(0.05, 0.6, k));
    r.peaks.forEach((p, i) => { show(pk[i], p.q.clone().add(V(0, 60, 0)), ss(0.45 + i * 0.07, 0.55 + i * 0.07, k)); pk[i].center.set(0.5, -0.2); }); }

  let TG = 0; let cur = null;
  function update(t) {
    const sh = SHOTS.find((s) => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1]; TG = t; cur = sh; reset();
    const k = clamp((t - sh.t0) / (sh.t1 - sh.t0)); const exposure = sh.f(t, k); flameFrame(t);
    lampFlame.scale.set(0.05, 0.11 * (1 + 0.1 * Math.sin(t * 17)), 1);
    team.forEach((m) => { if (!m.tin.visible) return; const B2 = m.P.bones; const hb = B2.headTop || B2.head; m.P.group.updateMatrixWorld(true); const hp = hb.getWorldPosition(V(0, 0, 0)); m.tin.position.copy(hp).add(V(0, B2.headTop ? 0.15 : 0.27, 0)); m.tin.rotation.y = m.P.group.rotation.y; });
    return { scene, cam, exposure };
  }

  // ---- the overlap check: people vs people, props, buildings, ground; camera vs buildings, props, people, ground ----
  function check(ts) {
    const bad = []; const OBST = ST.obst.concat(GR.obst);
    for (const t of ts) { update(t); scene.updateMatrixWorld(true);
      const vis = actors.filter((a) => a.P.group.visible);
      for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) { const a = vis[i].P.group.position, b = vis[j].P.group.position; if (Math.hypot(a.x - b.x, a.z - b.z) < 0.6 && Math.abs(a.y - b.y) < 1.5) bad.push({ t, kind: 'people-overlap' }); }
      for (const A of vis) { const P = A.P; const g = P.group.position;
        const feet = P.feet(); const lows = feet.map((p) => { const gy = A.road ? g.y - 0.025 : A.ground(p.x, p.z); return p.y - gy - P.restFoot; }); const lo = Math.min(...lows);
        if (lo < -0.03) bad.push({ t, kind: 'foot-below-ground', by: +lo.toFixed(3), who: A.road ? 'road' : 'other' }); if (lo > 0.14) bad.push({ t, kind: 'floating', by: +lo.toFixed(3) });
        if (A.road) { if (ST.foot.hits([g.x, g.z, 0.3, 0.3, 0], 0)) bad.push({ t, kind: 'walker-in-building' }); for (const o of OBST) if (Math.hypot(g.x - o.x, g.z - o.z) < o.r + 0.3) bad.push({ t, kind: 'walker-hits-prop' }); }
        if (P === dev) { const l = shr.group.worldToLocal(g.clone()); if (Math.abs(l.x) < 6.4 && l.z > -4.6 && l.z < 6.4 && !(cur.inside)) bad.push({ t, kind: 'devotee-in-shrine' }); } }
      const c = cam.position;
      if (!cur.inside && (ST.foot.hits([c.x, c.z, 0.25, 0.25, 0], 0) || houseSet.hits([c.x, c.z, 0.25, 0.25, 0], 0)) && c.y < H0(c.x, c.z) + 16 && legend.G.visible === false) bad.push({ t, kind: 'camera-in-building' });
      if (!legend.G.visible || cur.t0 >= B[2][7]) { if (c.y < H0(c.x, c.z) + 0.25) bad.push({ t, kind: 'camera-under-ground' }); for (const o of OBST) if (Math.hypot(c.x - o.x, c.z - o.z) < o.r + 0.3 && c.y < H0(c.x, c.z) + 9) bad.push({ t, kind: 'camera-hits-prop' }); }
      for (const A of vis) if (A.P.group.position.distanceTo(c) < 0.9) bad.push({ t, kind: 'camera-near-walker' });
      if (!legend.G.visible) for (const q of ROCKS) if (Math.hypot(c.x - q[0], c.z - q[1]) < q[2] * 0.6 + 0.3 && c.y < H0(q[0], q[1]) + q[2] + 0.5) bad.push({ t, kind: 'camera-in-rock' }); }
    const byKind = {}; bad.forEach((b) => (byKind[b.kind] = (byKind[b.kind] || 0) + 1));
    const firsts = {}; bad.forEach((b) => { if (!firsts[b.kind]) firsts[b.kind] = []; if (firsts[b.kind].length < 6) firsts[b.kind].push(b.t + (b.by !== undefined ? ':' + b.by : '')); });
    return { actors: actors.length, checked: ts.length, byKind, firsts, count: bad.length };
  }
  window.__dbg = { PR, pathAt, summit, P0, sP, H0 };
  return { END, update, times: () => SHOTS.map((s) => +(s.t0 + Math.min(0.6, (s.t1 - s.t0) / 2)).toFixed(2)), check, thumbT: 141.0 };
}
