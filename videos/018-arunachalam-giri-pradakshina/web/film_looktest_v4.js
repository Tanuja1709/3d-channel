// 018 Arunachalam giri pradakshina: LOOK TEST v2, the "real photo" version.
// The world is matched to reference photos (ref/sheet.jpg): rocky grey-green hill, a dense pastel concrete town,
// white gopurams at the real OSM positions, a few neem and coconut trees (no forest). Realistic walkers on the real girivalam road.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildTerrain, resampleRoute, ribbon } from '/lib3d/terrain.js';
import { loadNature, useSky, NAT, scatterCards, bakeCard } from '/lib3d/nature.js';
import { loadClip, loadPerson, person } from '/lib3d/realpeople.js';
import { houses, gopuram, wallAlong, tank } from '/lib3d/town.js';
import { street, RectSet } from '/lib3d/street.js';
import { roadside, instModel } from '/lib3d/ground.js';

const W = 1080, H = 1920;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GEO = '/assets/geo/arunachala/';
const CLIP = 'm_walk_neutral_01';
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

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
function detailTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); const r = rng(3);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60000; i++) { const v = 90 + r() * 80; g.fillStyle = `rgba(${v},${v},${v},${0.18 + r() * 0.3})`; const s = 1 + r() * 4; g.fillRect(r() * 512, r() * 512, s, s); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t;
}

export async function buildFilm(renderer, beats) {
  const END = beats.end;
  const T = await fetch('./terrain.json').then((r) => r.json());
  const RT = await fetch('./route.json').then((r) => r.json());
  const F = await fetch('./features.json').then((r) => r.json());
  await loadNature(renderer, { models: ['island_tree_02', 'namaqualand_boulder_02', 'namaqualand_boulder_05', 'boulder_01', 'shrub_03', 'shrub_04'], hdris: ['mpumalanga_veld_puresky', 'moonlit_golf'] });
  try { NAT.models.coconut = (await new GLTFLoader().loadAsync('/assets/coconut_palm/scene.gltf')).scene; } catch (e) { console.warn('coconut missing'); }
  const rockTex = await new THREE.TextureLoader().loadAsync('/assets/ph/rocky_terrain_02/textures/rocky_terrain_02_diff_1k.jpg').catch(() => null);
  if (rockTex) { rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping; rockTex.colorSpace = THREE.SRGBColorSpace; rockTex.anisotropy = 16; }

  const dryTex = await new THREE.TextureLoader().loadAsync('/assets/ph/red_laterite_soil_stones/textures/red_laterite_soil_stones_diff_1k.jpg').catch(() => null);
  if (dryTex) { dryTex.wrapS = dryTex.wrapT = THREE.RepeatWrapping; dryTex.colorSpace = THREE.SRGBColorSpace; dryTex.anisotropy = 16; }
  const R = resampleRoute(RT.poly, { step: 2, closed: true, smoothY: 80 });
  const flatPoly = R.pts.map((p) => [p.x, p.y, p.z]);
  const TR = await buildTerrain(GEO, T, { stride: 1, flatten: [{ poly: flatPoly, half: 18, blend: 30, drop: 0.12 }], detail: { map: dryTex || detailTex(), repeat: 2.6, far: 220 },
    grade: { contrast: 1.15, sat: 0.95, warm: 0.05, gain: 1.08 }, hill: { y0: F.plain + 18, rock: rockTex, rockRep: 7 } });
  const scene = new THREE.Scene(); scene.add(TR.mesh);
  const road = ribbon(R, 10, new THREE.MeshStandardMaterial({ map: roadTex(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { lift: 0.06, tile: 10 });
  scene.add(road);
  window.__f = { TR, R, road };
  const roadY = (s, lat = 0) => R.at(s, lat).p.y + 0.06;
  const WP = RT.waypoints.map((w) => { let best = 0, bd = 1e18; R.pts.forEach((p, i) => { const d = (p.x - w.pos[0]) ** 2 + (p.z - w.pos[2]) ** 2; if (d < bd) { bd = d; best = i; } }); return { ...w, s: R.cum[best] }; });
  const sOf = (name) => WP.find((w) => w.name.startsWith(name)).s;

  // ---- street life (shops, poles + wires, mandapams, lingam shrines); keeps clear of gopurams and the temple wall ----
  const GH = { 'Raja Gopuram': [66, 11], 'Ammani Amman Gopuram': [52, 9], 'Thirumanjana Gopuram': [48, 9], 'Pey Gopuram': [44, 9] };
  const tow = [];
  const blockers = new RectSet();
  F.towers.forEach((t) => { const long = Math.max(t.len, t.wid), short = Math.min(t.len, t.wid); blockers.add([t.c[0], t.c[1], long / 2 + 1, short / 2 + 1, t.len >= t.wid ? t.ang : t.ang + Math.PI / 2]); });
  if (F.temple) for (let i = 0; i < F.temple.length; i++) { const a = F.temple[i], b = F.temple[(i + 1) % F.temple.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.5) blockers.add([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, 1.5, Math.atan2(b[1] - a[1], b[0] - a[0])]); }
  const ST = street(R, TR.heightAt, { houses: F.houses, blockers, lingams: WP.filter((w) => /Lingam/.test(w.name)).map((w) => ({ s: w.s, name: w.name })), seed: 3 });
  scene.add(ST.group); console.log('street', JSON.stringify(ST.stats));
  const keptHouses = F.houses.filter((h) => !ST.foot.hits([h[0], h[1], h[2] / 2, h[3] / 2, h[4]], 0.3));
  F.trees = F.trees.filter((t) => !ST.foot.hits([t[0], t[1], 1.5, 1.5, 0], 0));
  // ---- town ----
  const town = houses(keptHouses.concat(ST.shopHouses), TR.heightAt); scene.add(town);
  const nightU = town.children[0].material.userData.night;
  F.towers.forEach((t, i) => {
    const [Hh, tiers] = GH[t.name] || [24 + Math.min(14, t.len * t.wid / 40), 5 + (i % 3)];
    const long = Math.max(t.len, t.wid), short = Math.min(t.len, t.wid); const ang = t.len >= t.wid ? t.ang : t.ang + Math.PI / 2;
    const gp = gopuram({ len: long, wid: short, H: Hh, tiers, seed: i }); gp.position.set(t.c[0], TR.heightAt(t.c[0], t.c[1]) - 0.3, t.c[1]); gp.rotation.y = -ang; scene.add(gp); tow.push({ ...t, H: Hh, g: gp });
  });
  if (F.temple) scene.add(wallAlong(F.temple, TR.heightAt, { h: 8, t: 1.6, color: 0xd6cfbf }));
  F.water.forEach((w) => { if (w.length > 3 && w.length < 400) scene.add(tank(w, TR.heightAt)); });
  const raja = tow.find((t) => t.name === 'Raja Gopuram');

  // ---- trees: neem-like broadleaf cards + coconut palms, at the satellite's green spots (no forest) ----
  const broad = bakeCard('island_tree_02', { view: 0, size: 512 });
  const palm = NAT.models.coconut ? bakeCard('coconut', { view: 0, size: 512 }) : null;
  const tb = F.trees.filter((t) => !t[3]), tp = F.trees.filter((t) => t[3]);
  let ib = 0, ip = 0;
  scene.add(scatterCards(broad, tb.length, () => { const t = tb[ib++]; return t ? [t[0], TR.heightAt(t[0], t[1]) - 0.2, t[1], t[2] * 0.85] : null; }, { planes: 3, jitter: 0.16, seed: 5, tint: 0xd8dcc4 }));
  if (palm) scene.add(scatterCards(palm, tp.length, () => { const t = tp[ip++]; return t ? [t[0], TR.heightAt(t[0], t[1]) - 0.2, t[1], t[2] * 1.1] : null; }, { planes: 2, jitter: 0.12, seed: 6 }));

  // ---- ground-level foreground: dry grass, shrubs, granite boulders along the whole girivalam road ----
  const solid = new RectSet(20); ST.foot.list.forEach((e) => solid.add(e.r)); blockers.list.forEach((e) => solid.add(e.r));
  keptHouses.forEach((h) => { if (ST.dist(h[0], h[1]) < 70) solid.add([h[0], h[1], h[2] / 2, h[3] / 2, h[4]]); });
  F.trees.forEach((t) => { if (ST.dist(t[0], t[1]) < 60) solid.add([t[0], t[1], 1.0, 1.0, 0]); });
  const GR = roadside(R, TR.heightAt, { solid, dist: ST.dist, seed: 11,
    boulders: [{ id: 'namaqualand_boulder_02', tint: 0xb9b2a8 }, { id: 'namaqualand_boulder_05', tint: 0xb4aea6 }, { id: 'boulder_01' }],
    shrubs: [{ id: 'shrub_03' }, { id: 'shrub_04' }] });
  scene.add(GR.group); window.__ground = GR.stats;
  const OBST = ST.obst.concat(GR.obst);

  // ---- light ----
  const hemi = new THREE.HemisphereLight(0xe6eefc, 0x6b5a45, 0.35); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2bf, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; scene.add(sun, sun.target);
  function sunAt(center, size, dirV, intensity = 3.2) {
    sun.target.position.copy(center); sun.position.copy(center).addScaledVector(dirV.clone().normalize(), Math.max(size * 2, 3000));
    const sc = sun.shadow.camera; sc.left = -size; sc.right = size; sc.top = size; sc.bottom = -size; sc.near = 10; sc.far = Math.max(size * 2, 3000) + size * 3; sc.updateProjectionMatrix(); sun.intensity = intensity;
  }
  const MORNING = V(0.78, 0.5, 0.3);

  // ---- walkers ----
  await loadClip(CLIP);
  await loadPerson('man', '/assets/indian_man/scene.gltf');
  const KURTA = [0xf1ede2, 0xe9e1cc, 0xe08a2e, 0xf0efe9, 0x8c2a2a, 0xd9c48f, 0xf3f2ec, 0xc96a1e];
  const grayMap = new Map();
  function makeWalker(i) {
    const rr = rng(100 + i * 7); const P = person('man', { height: 1.62 + rr() * 0.16 });
    P.obj.traverse((o) => {
      if (!o.isMesh) return; const n = o.material.name || '';
      if (/Default_0[12]_Default/.test(n)) o.visible = false;
      if (/FABRIC_2/.test(n)) { const m = o.material.clone(); const src = m.map;
        if (!grayMap.has(src)) { const img = src.image; const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.filter = 'grayscale(1) brightness(1.45) contrast(0.85)'; g.drawImage(img, 0, 0);
          const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = src.flipY; grayMap.set(src, t); }
        m.map = grayMap.get(src); m.color = new THREE.Color(KURTA[i % KURTA.length]); o.material = m; }
      if (/Skin/.test(n)) { const m = o.material.clone(); const k = 0.78 + rr() * 0.22; m.color = new THREE.Color(k, k * 0.97, k * 0.95); o.material = m; }
    });
    return P;
  }
  const LANES = [-1.4, -2.35, -3.3, -4.25];
  const walkers = [];
  function crowd(s0, span, perLane, seed) { const rr = rng(seed); const list = [];
    LANES.forEach((lat, li) => { const f = 0.9 + 0.04 * li; let s = s0 + rr() * 2;
      for (let k = 0; k < perLane; k++) { s += 1.9 + rr() * (span / perLane); list.push({ lat: lat + (rr() - 0.5) * 0.3, s, f, ph: rr() * 1.2 }); } });
    return list; }
  const S0 = sOf('Agni') - 260; // a town stretch of the girivalam road, houses on both sides
  crowd(S0, 60, 5, 9).forEach((w, i) => { w.P = makeWalker(i); scene.add(w.P.group); walkers.push(w); });
  const SPD = walkers[0].P.speed(CLIP);
  function placeWalkers(t) { for (const w of walkers) { const s = w.s + SPD * w.f * t; const a = R.at(s, w.lat);
    w.P.group.position.set(a.p.x, roadY(s, w.lat) + 0.025, a.p.z); w.P.group.rotation.y = Math.atan2(a.t.x, a.t.z); w.P.pose(CLIP, t * w.f + w.ph); } }

  // ---- night set ----
  // street lamps come from the power poles (ST.lamps)
  const summit = V(0, TR.heightAt(0, 0), 0);
  // Maha Deepam: copper cauldron on the summit, a flickering flame (additive sprites), glow + halo that keep a readable size from far away
  const cauldron = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [1.0, 0.05], [1.45, 0.6], [1.55, 1.4], [1.4, 2.1], [1.5, 2.25], [1.2, 2.25]].map(([a, b]) => new THREE.Vector2(a, b)), 24),
    new THREE.MeshStandardMaterial({ color: 0x8a4a2a, metalness: 0.8, roughness: 0.45, side: THREE.DoubleSide }));
  cauldron.position.copy(summit).add(V(0, -0.2, 0)); cauldron.castShadow = true; scene.add(cauldron);
  { // the bare summit is strewn with granite boulders; keep 4 m clear around the cauldron, no boulder inside another
    const rr = rng(77); const lists = [[], [], []]; const put = [];
    for (let k = 0; k < 400 && put.length < 70; k++) { const ang = rr() * 6.283, d = 4.5 + rr() * rr() * 55, size = 0.8 + rr() * rr() * 3.8; const x = Math.cos(ang) * d, z = Math.sin(ang) * d;
      if (Math.hypot(x, z) < 4 + size * 0.6 || put.some((q) => Math.hypot(q[0] - x, q[1] - z) < (q[2] + size) * 0.55)) continue;
      put.push([x, z, size]); lists[k % 3].push([x, TR.heightAt(x, z), z, size, rr() * 6.28, 0.25]); }
    ['namaqualand_boulder_02', 'namaqualand_boulder_05', 'boulder_01'].forEach((id, i) => scene.add(instModel(id, lists[i], { tint: i < 2 ? 0xa9a39a : null })));
  }
  function flameTex(seed) { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); const r = rng(seed);
    for (let k = 0; k < 3; k++) { const w = [52, 36, 18][k]; const col = [['rgba(255,110,20,0.55)', 'rgba(255,70,10,0)'], ['rgba(255,190,70,0.85)', 'rgba(255,120,30,0)'], ['rgba(255,250,225,1)', 'rgba(255,220,140,0)']][k];
      g.beginPath(); g.moveTo(64 - w, 236); for (let y = 236; y > 20; y -= 12) { const f = (236 - y) / 216; g.lineTo(64 - w * (1 - f) * (0.9 + r() * 0.2) * Math.sin(Math.PI * (0.35 + 0.65 * (1 - f))) + (r() - 0.5) * 8 * f, y); }
      g.lineTo(64 + (r() - 0.5) * 10, 20 + k * 30); for (let y = 20; y <= 236; y += 12) { const f = (236 - y) / 216; g.lineTo(64 + w * (1 - f) * (0.9 + r() * 0.2) * Math.sin(Math.PI * (0.35 + 0.65 * (1 - f))) + (r() - 0.5) * 8 * f, y); }
      g.closePath(); const gr = g.createLinearGradient(0, 236, 0, 20); gr.addColorStop(0, col[0]); gr.addColorStop(0.55, col[0]); gr.addColorStop(1, col[1]); g.fillStyle = gr; g.filter = 'blur(3px)'; g.fill(); g.filter = 'none'; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  const flames = [0, 1, 2].map((k) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex(5 + k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }));
    m.center.set(0.5, 0.08); m.position.copy(summit).add(V((k - 1) * 0.5, 2.0, 0)); scene.add(m); return m; });
  const gc = document.createElement('canvas'); gc.width = gc.height = 256; { const g = gc.getContext('2d'); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,236,190,1)'); gr.addColorStop(0.12, 'rgba(255,180,80,0.8)'); gr.addColorStop(0.4, 'rgba(255,130,40,0.22)'); gr.addColorStop(1, 'rgba(255,110,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
  const glowTex = new THREE.CanvasTexture(gc);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff9a4a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  glow.position.copy(summit).add(V(0, 5, 0)); halo.position.copy(summit).add(V(0, 5, 0)); scene.add(glow, halo);
  const flame = { set visible(v) { cauldron.visible = true; flames.forEach((f) => (f.visible = v)); glow.visible = halo.visible = v; } };
  function flameFrame(t) { // after the camera is placed: real size near (about 7 m flame), exaggerated like a camera bloom from far away
    const D = cam.position.distanceTo(summit); const H = Math.max(7, D * 0.011);
    flames.forEach((f, k) => { const fl = 1 + 0.09 * Math.sin(t * (11 + k * 3.7) + k) + 0.06 * Math.sin(t * (23 + k * 5.1) + 2 * k);
      f.scale.set(H * 0.5 * (1.0 - k * 0.12) * (2 - fl) , H * fl * (1.0 - k * 0.1), 1); f.material.opacity = 0.9; });
    glow.scale.setScalar(Math.max(30, D * 0.075)); glow.material.opacity = 0.95; halo.scale.setScalar(Math.max(120, D * 0.32)); halo.material.opacity = 0.22;
    glow.position.y = summit.y + H * 0.45; halo.position.y = summit.y + H * 0.4; }
  const flameLight = new THREE.PointLight(0xffa040, 0, 500, 2); flameLight.position.copy(summit).add(V(0, 22, 0)); scene.add(flameLight);
  const streetL = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffc98a, 0, 45, 2); scene.add(l); return l; });

  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 60000);
  const fogDay = new THREE.FogExp2(0xcfd6da, 0.00005), fogNight = new THREE.FogExp2(0x0b111c, 0.00007);
  function day() { useSky(scene, 'mpumalanga_veld_puresky', { env: 0.9, bg: 1.0, rotY: 2.2 }); scene.fog = fogDay; hemi.intensity = 0.35; nightU.value = 0;
    ST.lampMat.emissiveIntensity = 0; ST.frontMats.forEach((m) => (m.emissiveIntensity = 0)); glow.material.opacity = 0; halo.material.opacity = 0; flameLight.intensity = 0; streetL.forEach((l) => (l.intensity = 0)); flame.visible = false; }
  function night(s) { useSky(scene, 'moonlit_golf', { env: 0.35, bg: 0.5, rotY: 1.0 }); scene.fog = fogNight; hemi.intensity = 0.05; nightU.value = 1;
    sunAt(V(0, 300, 0), 4200, V(-0.4, 0.8, 0.3), 0.18); sun.color.setHex(0xb8c8ff);
    ST.lampMat.emissiveIntensity = 3; ST.frontMats.forEach((m) => (m.emissiveIntensity = 0.55)); flame.visible = true; flameLight.intensity = 5e3;
    if (s !== undefined) { const c = R.at(s, 0).p; const near = ST.lamps.map((v) => [v.distanceToSquared(c), v]).sort((a, b) => a[0] - b[0]).slice(0, 4); streetL.forEach((l, k) => { l.position.copy(near[k][1]).add(V(0, -0.3, 0)); l.intensity = 120; }); } }
  const look = (p, at, fov = 40) => { cam.position.copy(p); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(at); };
  const camOnRoad = (s, lat, h) => { const a = R.at(s, lat); return V(a.p.x, roadY(s, lat) + h, a.p.z); };
  const rajaP = V(raja.c[0], TR.heightAt(raja.c[0], raja.c[1]), raja.c[1]);

  const SHOTS = [
    { t0: 0, t1: 4.4, f() { day(); sun.color.setHex(0xffe2bf); sunAt(V(600, 300, 500), 3500, MORNING, 3.4); look(rajaP.clone().add(V(2300, 650, 900)), V(-100, 330, 100), 36); return 1.0; } },
    { t0: 19.5, t1: 22.5, f() { day(); sun.color.setHex(0xffe2bf); sunAt(rajaP, 500, MORNING, 3.4); look(rajaP.clone().add(V(330, 45, 40)), rajaP.clone().add(V(-900, 120, -350)), 42); return 1.0; } },
    { t0: 10.6, t1: 15.6, f(t) { day(); sun.color.setHex(0xffe2bf); const s = S0 + 30 + SPD * 0.9 * TG; const c = camOnRoad(s - 9, -5.6, 1.6); const tgt = camOnRoad(s + 8, -2.0, 1.4);
      sunAt(tgt, 70, MORNING, 3.4); look(c, tgt, 40); return 1.0; } },
    { t0: 22.6, t1: 25.1, f() { day(); sun.color.setHex(0xffe2bf); sunAt(rajaP, 120, MORNING, 3.4); const sv = V(raja.c[0], 0, raja.c[1]); const dir = V(Math.cos(raja.ang + Math.PI / 2), 0, Math.sin(raja.ang + Math.PI / 2));
      const c = rajaP.clone().addScaledVector(dir, 120); c.y = TR.heightAt(c.x, c.z) + 8; look(c, rajaP.clone().add(V(0, 36, 0)), 44); return 1.0; } },
    { t0: 100.7, t1: 104.5, f() { day(); sun.color.setHex(0xffe2bf); const sh = (ST.shrinePos.find((q) => /Agni/.test(q.name)) || ST.shrinePos[0]).p; const s = sOf('Agni');
      sunAt(sh, 60, MORNING, 3.4); look(camOnRoad(s, -4.0, 1.9), sh.clone().add(V(0, 3.2, 0)), 42); return 1.0; } },
    { t0: 107.1, t1: 111.0, f() { day(); sun.color.setHex(0xffe2bf); const s = S0 + 140; sunAt(camOnRoad(s + 20, 0, 0), 90, MORNING, 3.4); look(camOnRoad(s, 0.5, 7), camOnRoad(s + 45, 0, 3), 44); return 1.0; } },
    { t0: 111.1, t1: 113.3, f() { day(); sun.color.setHex(0xffe2bf); const m = ST.mandPos[0]; let bs = 0, bd = 1e18; R.pts.forEach((p, i) => { const d = (p.x - m.x) ** 2 + (p.z - m.z) ** 2; if (d < bd) { bd = d; bs = R.cum[i]; } });
      sunAt(m, 60, MORNING, 3.4); look(camOnRoad(bs - 22, -3, 2.0), m.clone().add(V(0, 2.5, 0)), 42); return 1.0; } },
    { t0: 79.8, t1: 82.3, f() { day(); sun.color.setHex(0xffe2bf); sunAt(V(0, 300, 0), 4200, MORNING, 3.4); look(V(60, 9500, 900), V(60, 300, 0), 38); return 1.0; } },
    { t0: 113.4, t1: 116.5, f() { day(); sun.color.setHex(0xffe2bf); const s = sOf('Yama') + 350; sunAt(V(0, 300, 0), 4200, MORNING, 3.4); look(camOnRoad(s, 0, 12), summit.clone().add(V(0, -180, 0)), 46); return 1.0; } },
    { t0: 125.4, t1: 128.8, f() { day(); sun.color.setHex(0xffe2bf); const s = sOf('Kubera') + 350; sunAt(V(0, 300, 0), 4200, MORNING, 3.4); look(camOnRoad(s, 0, 12), summit.clone().add(V(0, -180, 0)), 46); return 1.0; } },
    { t0: 132.4, t1: 137.8, f(t) { const s = S0 + 30 + SPD * 0.9 * TG; night(s); const c = camOnRoad(s - 10, -3.6, 2.4); const tgt = camOnRoad(s + 8, -2.2, 1.3); look(c, tgt, 40); return 1.0; } },
    { t0: 116.6, t1: 121.6, f() { day(); sun.color.setHex(0xffe2bf); const s = sOf('Yama') + 520; const tgt = camOnRoad(s + 30, 9, 1.0); sunAt(tgt, 80, MORNING, 3.4); look(camOnRoad(s, -4.6, 1.5), tgt, 46); return 1.0; } },
    { t0: 137.9, t1: 141.0, f() { night(); const c = summit.clone().add(V(48, 14, 30)); look(c, summit.clone().add(V(0, 4, 0)), 40); return 1.0; } },
    { t0: 141, t1: 143.3, f() { night(); look(rajaP.clone().add(V(2000, 520, 800)), summit.clone().add(V(0, -200, 0)), 36); return 1.25; } },
  ];
  let TG = 0; function update(t) { const sh = SHOTS.find((s) => t >= s.t0 && t < s.t1) || SHOTS[0]; TG = t; placeWalkers(t); const exposure = sh.f(t - sh.t0); if (glow.visible) flameFrame(t); return { scene, cam, exposure }; }
  function check(ts) {
    const bad = [];
    for (const t of ts) { placeWalkers(t); scene.updateMatrixWorld(true);
      for (let i = 0; i < walkers.length; i++) for (let j = i + 1; j < walkers.length; j++) { const a = walkers[i].P.group.position, b = walkers[j].P.group.position; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 0.6) bad.push({ t, kind: 'people-overlap', i, j, d: +d.toFixed(2) }); }
      for (let i = 0; i < walkers.length; i++) { const w = walkers[i]; const ground = w.P.group.position.y - 0.025; /* road surface: walkers sit 2.5 cm up */ const ys = w.P.feet().map((p) => p.y - ground - w.P.restFoot); const lo = Math.min(...ys);
        if (lo < -0.02) bad.push({ t, kind: 'foot-below-ground', i, by: +lo.toFixed(3) }); if (lo > 0.12) bad.push({ t, kind: 'floating', i, by: +lo.toFixed(3) }); }
      for (let i = 0; i < walkers.length; i++) { const a = walkers[i].P.group.position;
        if (ST.foot.hits([a.x, a.z, 0.3, 0.3, 0], 0)) bad.push({ t, kind: 'walker-in-building', i });
        for (const o of OBST) if (Math.hypot(a.x - o.x, a.z - o.z) < o.r + 0.3) bad.push({ t, kind: 'walker-hits-prop', i }); }
      update(t); const c = cam.position; // camera must not sit inside a building or prop
      if (ST.foot.hits([c.x, c.z, 0.25, 0.25, 0], 0) && c.y < TR.heightAt(c.x, c.z) + 25) bad.push({ t, kind: 'camera-in-building' });
      for (const o of OBST) if (Math.hypot(c.x - o.x, c.z - o.z) < o.r + 0.3 && c.y < TR.heightAt(c.x, c.z) + 9) bad.push({ t, kind: 'camera-hits-prop' });
      for (const w of walkers) if (w.P.group.position.distanceTo(c) < 0.9) bad.push({ t, kind: 'camera-near-walker' }); }
    const byKind = {}; bad.forEach((b) => (byKind[b.kind] = (byKind[b.kind] || 0) + 1));
    return { walkers: walkers.length, checked: ts.length, byKind, worst: bad.sort((a, b) => Math.abs(b.by || 0) - Math.abs(a.by || 0)).slice(0, 5), count: bad.length };
  }
  return { END, update, times: () => SHOTS.map((s) => +(s.t0 + 0.5).toFixed(2)), check };
}
