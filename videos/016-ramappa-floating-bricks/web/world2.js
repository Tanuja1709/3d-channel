// 016 Ramappa: the other scenes (bucket test, Kakatiya workshop, X-ray brick, old lab, foundation section,
// Warangal at night, modern factory, modern flats, map). Each build*() returns { scene, ... }.
import { scatterCards, placeModels, groundMat, useSky } from '/lib3d/nature.js';
import { PROPS, hasProp, prop } from '/lib3d/props.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THREE, std, mesh, box, dayLights, noise, rng, clamp, lerp, softTexture, glow, newScene } from './lib.js';
import { buildTemple, PH } from './temple.js';
import { TEX, rippleNormal } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const canvasTex = (w, h, draw, repeat = [1, 1]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; return t; };

// ---------- props from downloads ----------
// one loose brick out of the "Red Brick Set" (pick the mesh with the median volume), 0.23 m long
let BRICK = null;
export function brickGeo() {
  if (BRICK) return BRICK; const src = PROPS.bricks; if (!src) { BRICK = { geo: new THREE.BoxGeometry(0.23, 0.075, 0.11), mat: std(0xa4482c) }; return BRICK; }
  src.updateMatrixWorld(true); const list = [];
  src.traverse((o) => { if (o.isMesh) { const b = new THREE.Box3().setFromObject(o); const s = b.getSize(V(0, 0, 0)); const dims = [s.x, s.y, s.z].sort((a, c) => c - a); if (dims[0] / dims[2] > 2 && dims[0] / dims[2] < 5) list.push([s.x * s.y * s.z, o]); } });
  list.sort((a, b) => a[0] - b[0]); const o = list[Math.floor(list.length / 2)][1];
  const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); geo.computeBoundingBox(); const bb = geo.boundingBox; const c = bb.getCenter(V(0, 0, 0)); geo.translate(-c.x, -c.y, -c.z);
  const s = bb.getSize(V(0, 0, 0)); // orient longest side to X, shortest to Y
  const ax = [['x', s.x], ['y', s.y], ['z', s.z]].sort((a, b) => b[1] - a[1]);
  if (ax[0][0] === 'z') geo.rotateY(Math.PI / 2); if (ax[0][0] === 'y') geo.rotateZ(Math.PI / 2);
  geo.computeBoundingBox(); const s2 = geo.boundingBox.getSize(V(0, 0, 0)); if (s2.z < s2.y) geo.rotateX(Math.PI / 2);
  geo.computeBoundingBox(); const k = 0.23 / geo.boundingBox.getSize(V(0, 0, 0)).x; geo.scale(k, k, k); geo.computeVertexNormals();
  BRICK = { geo, mat: o.material }; return BRICK;
}
// porous "floating brick": paler, with pores (canvas texture), same shape
let FMAT = null;
export function floatMat() {
  if (FMAT) return FMAT;
  const t = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#c9a487'; g.fillRect(0, 0, w, h); const r = rng(3);
    for (let i = 0; i < 5200; i++) { const x = r() * w, y = r() * h, s = 0.6 + r() * 2.0; g.fillStyle = `rgba(70,40,25,${0.35 + r() * 0.4})`; g.beginPath(); g.ellipse(x, y, s, s * (0.6 + r() * 0.5), r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,240,220,${r() * 0.25})`; g.fillRect(r() * w, r() * h, 2, 2); } });
  FMAT = new THREE.MeshStandardMaterial({ map: t, roughness: 1, color: 0xffffff }); return FMAT;
}
export function brick(float = false) { const B = brickGeo(); const m = mesh(B.geo, float ? floatMat() : B.mat); return m; }
// the middle bucket of the three in the download
export function bucket() {
  const g = new THREE.Group(); if (!hasProp('bucket')) { g.add(mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.3, 32, 1, true), std(0x9aa0a4, { metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide })).translateY(0.15)); return g; }
  const src = PROPS.bucket.clone(true); src.updateMatrixWorld(true); const items = [];
  src.traverse((o) => { if (o.isMesh) items.push([new THREE.Box3().setFromObject(o).getCenter(V(0, 0, 0)).x, o]); });
  const xs = items.map((i) => i[0]).sort((a, b) => a - b); const mid = xs[Math.floor(xs.length / 2)];
  for (const [x, o] of items) if (Math.abs(x - mid) > 0.25) o.visible = false;
  const bb = new THREE.Box3(); for (const [x, o] of items) if (o.visible) bb.expandByObject(o);
  const s = bb.getSize(V(0, 0, 0)), c = bb.getCenter(V(0, 0, 0)); const k = 0.34 / s.y; const inner = new THREE.Group(); inner.add(src); inner.scale.setScalar(k); inner.position.set(-c.x * k, -bb.min.y * k, -c.z * k); g.add(inner);
  g.userData.r = Math.max(s.x, s.z) * k / 2; g.userData.h = 0.34; g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
// stone material for untextured scans (pillar, Kakatiya gateway)
export function stoneTint(obj, map, color = 0xffffff, rough = 0.85) {
  const m = new THREE.MeshStandardMaterial({ map, color, roughness: rough });
  obj.traverse((o) => { if (o.isMesh) { const uv = o.geometry.attributes.uv; if (!uv) { // add box-projected UVs
      const p = o.geometry.attributes.position; const a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { a[i * 2] = (p.getX(i) + p.getZ(i)) * 0.5; a[i * 2 + 1] = p.getY(i) * 0.5; } o.geometry.setAttribute('uv', new THREE.BufferAttribute(a, 2)); }
    o.material = m; } });
  return obj;
}
export function fireSprites(scene, n, center, spread, seed = 1) {
  const T = softTexture('255,170,60'); const r = rng(seed); const arr = [];
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 })); s.userData = { ph: r() * 10, x: (r() - 0.5) * spread, z: (r() - 0.5) * spread, sp: 0.6 + r() }; scene.add(s); arr.push(s); }
  return (t, k = 1) => arr.forEach((s) => { const u = (t * s.userData.sp + s.userData.ph) % 1; s.position.set(center.x + s.userData.x * (1 - u), center.y + u * spread * 1.4, center.z + s.userData.z * (1 - u)); const sc = spread * 0.6 * (1 - u * 0.6); s.scale.set(sc, sc * 1.4, 1); s.material.opacity = 0.75 * (1 - u) * k; s.material.color.setHSL(0.08 - u * 0.06, 1, 0.55); });
}
export function dust(scene, n, color = '200,170,140', seed = 2) {
  const T = softTexture(color); const r = rng(seed); const arr = [];
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T, transparent: true, depthWrite: false, opacity: 0 })); s.userData = { r: [r(), r(), r(), r()] }; scene.add(s); arr.push(s); }
  // emit from a box region, rising/falling over time u in 0..1
  return (u, c, size = [4, 2, 4], k = 1, fall = false) => arr.forEach((s) => { const q = s.userData.r; s.position.set(c.x + (q[0] - 0.5) * size[0] * (0.6 + u), c.y + (fall ? -u * size[1] * q[1] * 2 : u * size[1] * q[1]), c.z + (q[2] - 0.5) * size[2] * (0.6 + u)); const sc = (0.3 + q[3]) * size[0] * 0.25 * (0.5 + u); s.scale.set(sc, sc, 1); s.material.opacity = k * 0.45 * Math.sin(Math.PI * clamp(u)); });
}

// ---------------- BUCKET: courtyard close-up, normal brick sinks, Ramappa brick floats ----------------
export function buildBucket() {
  const scene = newScene({ env: 0.5 }); useSky(scene, 'kloofendal_overcast_puresky', { env: 0.7, bg: 1, blur: 0.25 });
  const L = dayLights(scene, { sun: [3, 6, 2], intensity: 2.6, hemi: 0.6, size: 3, far: 20, mapSize: 2048 });
  const floor = mesh(new THREE.PlaneGeometry(30, 30), groundMat('dry_ground_01', 10, { tint: 0xd8b49a }), { cast: false }); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // stone wall behind (real photoscan wall section)
  if (hasProp('wall')) { const w = prop('wall', { len: 5.5, yaw: Math.PI / 2 }); w.position.set(0, 0, -2.6); scene.add(w); }
  const b = bucket(); scene.add(b); const R = (b.userData.r || 0.17) * 0.86, Hh = b.userData.h || 0.34;
  const nrm = rippleNormal(2);
  const water = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshStandardMaterial({ color: 0x2a4a52, roughness: 0.12, metalness: 0.0, envMapIntensity: 0.35, transparent: true, opacity: 0.38, normalMap: nrm, normalScale: new THREE.Vector2(0.25, 0.25), depthWrite: false }));
  water.rotation.x = -Math.PI / 2; water.position.y = Hh * 0.82; water.renderOrder = 2; scene.add(water);
  const inside = mesh(new THREE.CylinderGeometry(R, R * 0.8, Hh * 0.8, 32, 1, true), std(0x4b5a5e, { roughness: 0.4, metalness: 0.6, side: THREE.BackSide }), { cast: false }); inside.position.y = Hh * 0.42; scene.add(inside);
  const nb = brick(false), fb = brick(true); nb.scale.setScalar(0.62); fb.scale.setScalar(0.62); scene.add(nb, fb);
  const rings = []; for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = water.position.y + 0.003; scene.add(m); rings.push(m); }
  const bub = []; const BT = softTexture('235,245,255'); for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: BT, transparent: true, opacity: 0, depthWrite: false })); scene.add(s); bub.push(s); }
  const wy = water.position.y;
  // u in seconds since drop; which: 'n' normal sinks, 'f' floats
  const drop = (obj, u, sinks, x) => { obj.visible = u > -0.6; const fallT = 0.45;
    if (u < 0) { obj.position.set(x, wy + 0.5 + -u * 0.4, 0); obj.rotation.set(0.2, 0.4, 0.15); return; }
    if (u < fallT * 0.3) { obj.position.set(x, wy + 0.5 * (1 - u / (fallT * 0.3)), 0); return; }
    const k = u - fallT * 0.3;
    if (sinks) { const y = Math.max(0.04, wy - k * 0.35); obj.position.set(x, y, 0); obj.rotation.set(0.2 + k * 0.3, 0.4, Math.min(0.15 + k, 0.0)); }
    else { obj.position.set(x, wy - 0.012 + Math.sin(k * 5) * 0.012 * Math.exp(-k * 0.8) - 0.01 * Math.exp(-k * 3), 0); obj.rotation.set(Math.sin(k * 3) * 0.06 * Math.exp(-k), 0.4 + k * 0.05, Math.sin(k * 2.3) * 0.05); } };
  const update = (t, { nU = -9, fU = -9, both = false } = {}) => { nrm.offset.set(t * 0.03, t * 0.02);
    drop(nb, nU, true, both ? -0.04 : 0); drop(fb, fU, false, both ? 0.05 : 0);
    const last = Math.max(nU, fU); rings.forEach((m, i) => { const k = last - 0.15 - i * 0.18; const on = k > 0 && k < 1.6; m.material.opacity = on ? 0.35 * (1 - k / 1.6) : 0; m.scale.setScalar(0.01 + clamp(k / 1.6) * R); m.position.x = nU > fU ? nb.position.x : fb.position.x; });
    bub.forEach((s, i) => { const k = nU - 0.2 - (i % 8) * 0.12; const on = k > 0 && k < 2.4; s.material.opacity = on ? 0.6 : 0; s.position.set(nb.position.x + Math.sin(i * 7) * 0.04, Math.min(wy - 0.005, 0.05 + k * 0.18 + (i % 3) * 0.02), Math.cos(i * 5) * 0.04); const sc = 0.008 + (i % 4) * 0.004; s.scale.set(sc, sc, 1); }); };
  return { scene, update, wy, R };
}

// ---------------- WORKSHOP: Kakatiya brick yard (clay pit, moulds, drying rows, kiln), dusk ----------------
export function buildWorkshop() {
  const scene = newScene({ env: 0.45, fog: [0xd8b898, 30, 260] }); useSky(scene, 'mpumalanga_veld_puresky', { env: 0.45, bg: 0.9, rotY: 2.4 });
  const L = dayLights(scene, { sun: [-30, 22, 30], intensity: 2.6, hemi: 0.7, size: 22, color: 0xffcf9a, ground: 0x7a4a2a, far: 120, mapSize: 4096 });
  const gm = groundMat('red_laterite_soil_stones', 30, { tint: 0xe0b090 }); const ground = mesh(new THREE.PlaneGeometry(400, 400), gm, { cast: false }); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  scene.add(scatterCards('island_tree_02', 40, (r) => { const a = r() * 6.28, d = 40 + r() * 80; return [Math.cos(a) * d, 0, Math.sin(a) * d, 9 + r() * 7]; }, { seed: 4 }));
  if (hasProp('palm')) for (let i = 0; i < 6; i++) { const p = prop('palm', { height: 10 + i, yaw: i }); p.position.set(-30 + i * 9, 0, -36 - (i % 2) * 8); scene.add(p); }
  // clay pit (wet dark clay), mixing area at origin
  const clayM = new THREE.MeshStandardMaterial({ color: 0x6b3c26, roughness: 0.45, normalMap: rippleNormal(3), normalScale: new THREE.Vector2(0.8, 0.8) });
  const pit = mesh(new THREE.CylinderGeometry(1.6, 1.5, 0.3, 40), clayM, { cast: false }); pit.position.y = 0.02; scene.add(pit);
  const rim = mesh(new THREE.TorusGeometry(1.65, 0.16, 8, 40), std(0x8a5434, { roughness: 1 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.12; scene.add(rim);
  // sawdust: basket + falling particles
  const basket = mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.26, 20, 1, false), std(0xb08a4a, { roughness: 1 })); basket.position.set(0.18, 1.18, 0.42); basket.rotation.z = 1.0; basket.visible = false; scene.add(basket);
  const sawIn = mesh(new THREE.CircleGeometry(0.28, 20), std(0xe8c88a, { roughness: 1 })); sawIn.position.set(0, 0.131, 0); sawIn.rotation.x = -Math.PI / 2; basket.add(sawIn);
  const sdM = new THREE.PointsMaterial({ color: 0xf0d090, size: 0.05, map: softTexture('255,235,190'), transparent: true, depthWrite: false, alphaTest: 0.05 }); const sdG = new THREE.BufferGeometry(); const SDN = 1600; sdG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SDN * 3), 3)); const saw = new THREE.Points(sdG, sdM); saw.frustumCulled = false; scene.add(saw);
  const sawPile = mesh(new THREE.SphereGeometry(0.5, 16, 8, 0, 6.28, 0, 1.2), std(0xc9a066, { roughness: 1 })); sawPile.scale.y = 0.35; sawPile.position.set(0.05, 0.12, 0.3); scene.add(sawPile);
  // moulds + rows of drying bricks
  const B = brickGeo(); const rows = new THREE.InstancedMesh(B.geo, floatMat(), 220); let k = 0; const o = new THREE.Object3D();
  for (let r = 0; r < 5; r++) for (let i = 0; i < 44; i++) { o.position.set(3.2 + r * 0.55, 0.04, -4 + i * 0.19); o.rotation.set(0, Math.PI / 2, 0); o.updateMatrix(); rows.setMatrixAt(k++, o.matrix); }
  rows.castShadow = rows.receiveShadow = true; scene.add(rows);
  const mould = new THREE.Group(); const wood = std(0x6a4a2c, { roughness: 0.9 }); for (const [w, d, x, z] of [[0.3, 0.03, 0, 0.065], [0.3, 0.03, 0, -0.065], [0.03, 0.16, 0.135, 0], [0.03, 0.16, -0.135, 0]]) { const p = box(w, 0.09, d, wood); p.position.set(x, 0.045, z); mould.add(p); }
  for (let i = 0; i < 3; i++) { const m = mould.clone(); m.position.set(2.2, 0.0, -0.6 + i * 0.4); scene.add(m); }
  // kiln: brick dome with arched mouth, fire inside
  const kiln = new THREE.Group(); kiln.position.set(-5.5, 0, -3); scene.add(kiln);
  const kM = std(0x8a4630, { roughness: 1 }); const dome = mesh(new THREE.SphereGeometry(2.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), kM); dome.scale.y = 0.95; kiln.add(dome);
  const mouth = mesh(new THREE.CircleGeometry(0.55, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xc8501a })); mouth.position.set(0, 0.02, 2.15); kiln.add(mouth);
  const fl = new THREE.PointLight(0xff8a3a, 30, 10, 1.6); fl.position.set(0, 0.6, 2.8); kiln.add(fl);
  const fire = fireSprites(scene, 26, V(-5.5, 0.15, -0.75), 0.55, 7); const smoke = dust(scene, 20, '120,110,100', 9);
  // site plan drawn on the ground (lines)
  const planC = canvasTex(1024, 1024, (g) => { g.strokeStyle = 'rgba(245,220,175,0.95)'; g.lineWidth = 16; g.strokeRect(200, 300, 420, 420); g.strokeRect(620, 420, 200, 180); g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; const rr = i % 2 ? 330 : 380; g.lineTo(410 + Math.cos(a) * rr, 510 + Math.sin(a) * rr); } g.closePath(); g.stroke(); });
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: planC, transparent: true, depthWrite: false })); plan.rotation.x = -Math.PI / 2; plan.position.set(1.5, 0.02, 4.5); scene.add(plan);
  // foundation pit (for the sand/lime/jaggery/karakkaya fill) further back, with ingredient piles
  const fp = new THREE.Group(); fp.position.set(8, 0, 8); scene.add(fp);
  const hole = mesh(new THREE.BoxGeometry(8, 0.02, 6), std(0x3a2418, { roughness: 1 }), { cast: false }); hole.position.y = 0.012; fp.add(hole);
  const fill = mesh(new THREE.BoxGeometry(7.8, 0.3, 5.8), std(0xd8c08a, { roughness: 1 })); fp.add(fill);
  const pile = (c, x, z, s = 0.7) => { const p = mesh(new THREE.SphereGeometry(s, 16, 8, 0, 6.28, 0, 1.3), std(c, { roughness: 1 })); p.scale.y = 0.5; p.position.set(x, 0, z); fp.add(p); return p; };
  const piles = { sand: pile(0xdcc08c, -5.2, -2.2), lime: pile(0xf2efe6, -5.2, 0), jag: pile(0x7a3d14, -5.2, 2.2, 0.5), kara: new THREE.Group() };
  const kr = rng(4); for (let i = 0; i < 40; i++) { const m = mesh(new THREE.SphereGeometry(0.06, 8, 6), std(0x4a3a18, { roughness: 0.8 })); m.scale.set(1, 1.4, 1); m.position.set(-5.2 + (kr() - 0.5) * 0.7, 0.05 + kr() * 0.15, 4.2 + (kr() - 0.5) * 0.7); piles.kara.add(m); } fp.add(piles.kara);
  const update = (t, { saw = 0, sawOn = false, fireK = 1, fillU = -1 } = {}) => {
    fire(t, fireK); smoke((t * 0.15) % 1, V(-5.5, 2.2, -3), [1.5, 5, 1.5], 0.6 * fireK);
    const p = sdG.attributes.position; for (let i = 0; i < SDN; i++) { const q = (i * 0.618) % 1; const u = (saw * 0.8 + q) % 1; const on = sawOn && saw * 0.8 > q * 0.5;
      p.setXYZ(i, on ? 0.05 + Math.sin(i * 13) * 0.08 * (0.3 + u * 1.5) : 0, on ? 1.05 - u * 0.95 : -5, on ? 0.3 - u * 0.2 + Math.cos(i * 7) * 0.08 * (0.3 + u) : 0); } p.needsUpdate = true;
    sawPile.scale.set(0.2 + clamp(saw / 3) * 0.8, 0.35 * (0.2 + clamp(saw / 3) * 0.8), 0.2 + clamp(saw / 3) * 0.8); sawPile.visible = saw > 0;
    fill.position.y = fillU < 0 ? -0.2 : -0.3 + clamp(fillU) * 0.42; fill.visible = fillU >= 0; };
  return { scene, update, kiln, plan, fp, piles, pit, L };
}

// ---------------- XRAY: brick cut in half, sawdust specks burn away into pores; sponge beside ----------------
export function buildXray() {
  const scene = newScene({ env: 0.35, bg: 0x0d0a09 });
  scene.add(new THREE.HemisphereLight(0xfff0e0, 0x221510, 0.9)); const key = new THREE.DirectionalLight(0xffe6cc, 2.8); key.position.set(2, 3, 4); scene.add(key); const rim = new THREE.DirectionalLight(0x8fb0ff, 1.4); rim.position.set(-3, 2, -2); scene.add(rim);
  const floor = mesh(new THREE.CircleGeometry(6, 48), std(0x1a1412, { roughness: 0.6 }), { cast: false }); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // cut face canvas: clay with specks; u 0 = sawdust specks (yellow), 1 = burnt out (dark holes)
  const C = document.createElement('canvas'); C.width = 1024; C.height = 512; const cx = C.getContext('2d'); const CT = new THREE.CanvasTexture(C); CT.colorSpace = THREE.SRGBColorSpace;
  const r = rng(8); const SP = []; for (let i = 0; i < 520; i++) SP.push([r() * 1024, r() * 512, 3 + r() * 10, r() * 3, r()]);
  const drawFace = (u, glowK) => { cx.fillStyle = '#9a5236'; cx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 4000; i++) { cx.fillStyle = `rgba(${60 + (i % 5) * 20},30,15,0.12)`; cx.fillRect((i * 97.3) % 1024, (i * 61.7) % 512, 3, 3); }
    for (const [x, y, s, a, q] of SP) { const burnt = clamp(u * 1.6 - q * 0.6);
      cx.fillStyle = `rgba(${lerp(222, 30, burnt) | 0},${lerp(178, 16, burnt) | 0},${lerp(100, 10, burnt) | 0},1)`; cx.beginPath(); cx.ellipse(x, y, s, s * 0.55, a, 0, 7); cx.fill();
      if (burnt > 0.05 && burnt < 0.9 && glowK > 0) { cx.fillStyle = `rgba(255,140,40,${(1 - Math.abs(burnt - 0.45) * 2.2) * glowK})`; cx.beginPath(); cx.ellipse(x, y, s * 1.5, s, a, 0, 7); cx.fill(); } }
    CT.needsUpdate = true; };
  const half = new THREE.Group(); scene.add(half);
  const Bm = std(0x9a5236, { roughness: 0.95 }); const body = box(2.3, 0.75, 1.1, Bm); body.position.set(0, 0.375, 0); half.add(body);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.75), new THREE.MeshStandardMaterial({ map: CT, roughness: 0.95 })); face.position.set(0, 0.375, 0.551); half.add(face);
  // sponge
  const sp = new THREE.Group(); sp.position.set(0, 0, 0); scene.add(sp); sp.visible = false;
  const spT = canvasTex(512, 256, (g) => { g.fillStyle = '#e8c24a'; g.fillRect(0, 0, 512, 256); const q = rng(5); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(150,105,20,${0.4 + q() * 0.5})`; g.beginPath(); g.ellipse(q() * 512, q() * 256, 2 + q() * 7, 2 + q() * 5, q() * 3, 0, 7); g.fill(); } });
  const sponge = box(1.8, 0.9, 1.0, new THREE.MeshStandardMaterial({ map: spT, roughness: 1 })); sponge.position.y = 0.45; sp.add(sponge);
  const heat = new THREE.PointLight(0xff7a2a, 0, 6, 1.5); heat.position.set(0, 0.6, 1.6); scene.add(heat);
  const embers = fireSprites(scene, 18, V(0, 0.75, 0.6), 1.6, 3);
  const update = (t, { u = 0, glowK = 0, sponge = 0 } = {}) => { drawFace(u, glowK); heat.intensity = 14 * glowK; embers(t, glowK * 0.7);
    sp.visible = sponge > 0.01; half.position.y = 1.15 * sponge; sp.position.set(0, 0, 0); sp.position.x = (1 - sponge) * 4; };
  drawFace(0, 0);
  return { scene, update };
}

// ---------------- LAB: old government lab, beam balance with two same-size bricks ----------------
export function buildLab() {
  const scene = newScene({ env: 0.5, bg: 0x2a241e });
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x4a3a2a, 1.0));
  const sun = new THREE.DirectionalLight(0xfff0d0, 3.2); sun.position.set(-4, 5, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); scene.add(sun);
  const wallM = std(0xb9b09a, { roughness: 0.95 }); const back = box(12, 5, 0.2, wallM); back.position.set(0, 2.5, -2); scene.add(back);
  const side = box(0.2, 5, 8, wallM); side.position.set(-4.5, 2.5, 1); scene.add(side);
  const winM = new THREE.MeshBasicMaterial({ color: 0xfff3d8, toneMapped: false }); const win = box(0.05, 1.8, 1.6, winM); win.position.set(-4.38, 2.6, 0.5); scene.add(win);
  const floor = box(12, 0.1, 10, std(0x6a5a48, { roughness: 0.8 })); floor.position.y = -0.05; scene.add(floor);
  const tableM = std(0x5a3a22, { roughness: 0.6 }); const top = box(3.2, 0.08, 1.4, tableM); top.position.y = 0.95; scene.add(top);
  for (const [x, z] of [[1.5, 0.6], [-1.5, 0.6], [1.5, -0.6], [-1.5, -0.6]]) { const l = box(0.08, 0.95, 0.08, tableM); l.position.set(x, 0.475, z); scene.add(l); }
  // shelf with bottles (1960s lab feel)
  const shelf = box(3, 0.05, 0.35, tableM); shelf.position.set(1.0, 2.2, -1.75); scene.add(shelf);
  for (let i = 0; i < 9; i++) { const b = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.28, 12), new THREE.MeshStandardMaterial({ color: [0x6a8a5a, 0x8a5a3a, 0x5a6a8a][i % 3], roughness: 0.15, transparent: true, opacity: 0.85 })); b.position.set(-0.2 + i * 0.3, 2.37, -1.75); scene.add(b); }
  // beam balance
  const brass = new THREE.MeshStandardMaterial({ color: 0xc0903a, metalness: 0.9, roughness: 0.3 });
  const bal = new THREE.Group(); bal.position.set(0, 0.99, 0); scene.add(bal);
  const baseP = box(0.9, 0.06, 0.35, std(0x2a1a10, { roughness: 0.5 })); baseP.position.y = 0.03; bal.add(baseP);
  const post = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.85, 12), brass); post.position.y = 0.48; bal.add(post);
  const beam = new THREE.Group(); beam.position.y = 0.92; bal.add(beam); beam.add(box(1.5, 0.035, 0.035, brass)); const pointer = box(0.015, 0.35, 0.015, brass); pointer.position.y = -0.17; beam.add(pointer);
  const pans = [-0.72, 0.72].map((x) => { const pan = new THREE.Group(); bal.add(pan);
    const dish = mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.03, 24), brass); pan.add(dish);
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.28; const ch = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.55, 4), brass); ch.position.set(Math.cos(a) * 0.1, 0.28, Math.sin(a) * 0.1); ch.lookAt(0, 0.56, 0); ch.rotateX(Math.PI / 2); pan.add(ch); }
    pan.userData.x = x; return pan; });
  const bN = brick(false), bF = brick(true); bN.scale.setScalar(1.3); bF.scale.setScalar(1.3); scene.add(bN, bF);
  const update = (t, { tilt = 0 } = {}) => { const a = -0.26 * tilt; beam.rotation.z = a;
    pans.forEach((p, i) => { const x = p.userData.x; p.position.set(x * Math.cos(a), 0.92 + x * Math.sin(a) - 0.58, 0); });
    bN.position.copy(pans[0].position).add(V(0, bal.position.y + 0.065, 0)); bF.position.copy(pans[1].position).add(V(0, bal.position.y + 0.065, 0)); bN.rotation.y = 0.2; bF.rotation.y = -0.2; };
  update(0);
  return { scene, update, bal };
}

// ---------------- SECTION: ground cut away under the temple, sand cushion, quake waves ----------------
export function buildSection() {
  const scene = newScene({ env: 0.5, bg: 0x1a2430 }); useSky(scene, 'kloofendal_overcast_puresky', { env: 0.6, bg: 0.6, blur: 0.3 });
  const L = dayLights(scene, { sun: [40, 60, 50], intensity: 3, hemi: 0.8, size: 40, far: 250 });
  const T = buildTemple({ T: TEX.stone }); scene.add(T.group);
  // cut-away earth block in front: soil above, rock below, sand box under the temple footprint
  const soilT = canvasTex(1024, 512, (g, w, h) => { const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#8a5a3a'); grd.addColorStop(0.5, '#6e4630'); grd.addColorStop(1, '#4a3a34'); g.fillStyle = grd; g.fillRect(0, 0, w, h); const r = rng(2); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() * 60 + 40},${r() * 40 + 30},${r() * 30 + 20},0.5)`; g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 12, 2 + r() * 8, r() * 3, 0, 7); g.fill(); } });
  const earth = box(70, 16, 50, new THREE.MeshStandardMaterial({ map: soilT, roughness: 1 })); earth.position.set(0, -8.02, -25 + 0.0); scene.add(earth);
  const trench = box(200, 0.2, 120, std(0x2a2018, { roughness: 1 })); trench.position.set(0, -16.1, 60); scene.add(trench);
  const far = box(200, 16, 2, new THREE.MeshStandardMaterial({ map: soilT, roughness: 1 })); far.position.set(0, -8, 110); scene.add(far);
  const top = mesh(new THREE.PlaneGeometry(400, 400), groundMat('dry_ground_01', 60, { tint: 0xe0b89a }), { cast: false }); top.rotation.x = -Math.PI / 2; top.position.y = -0.01;
  // sand box: a yellow block under the temple, visible in the cut face (z = 0 plane)
  const sandT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#e2c88e'; g.fillRect(0, 0, w, h); const r = rng(6); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${150 + r() * 80},${120 + r() * 60},${60 + r() * 40},0.6)`; g.fillRect(r() * w, r() * h, 2, 2); } });
  const sand = box(44, 4.5, 0.5, new THREE.MeshStandardMaterial({ map: sandT, roughness: 1 })); sand.position.set(0, -2.25, 0.0); scene.add(sand);
  const rockBand = box(70, 11.5, 0.5, new THREE.MeshStandardMaterial({ map: soilT, roughness: 1, color: 0x9a8a80 })); rockBand.position.set(0, -10.25, 0); scene.add(rockBand);
  const soilBand = [-1, 1].map((s) => { const b = box(13, 4.5, 0.5, new THREE.MeshStandardMaterial({ map: soilT, roughness: 1 })); b.position.set(s * 28.5, -2.25, 0); scene.add(b); return b; });
  // quake waves: expanding rings in the cut plane, strong in the rock, fading in the sand
  const waves = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64, 1, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); m.position.set(6, -15, 0.3); scene.add(m); waves.push(m); }
  const update = (t, { wave = -1 } = {}) => { let shake = 0;
    waves.forEach((m, i) => { const k = wave - i * 0.35; const on = wave >= 0 && k > 0 && k < 2.2; const rad = 1 + clamp(k / 2.2) * 26; m.scale.setScalar(rad);
      const inSand = clamp((rad - 10) / 6); m.material.opacity = on ? 0.85 * (1 - inSand * 0.85) * (1 - k / 2.2 * 0.3) : 0; m.material.color.setHSL(0.03 + inSand * 0.12, 1, 0.55); if (on && rad > 13) shake = Math.max(shake, 0.06 * (1 - inSand)); });
    T.group.position.x = Math.sin(t * 40) * shake; return shake; };
  return { scene, update, T, sand };
}

// ---------------- WAR: Warangal at night, Kakatiya gateway, torches, army with banners ----------------
export function buildWar() {
  const scene = newScene({ env: 0.15, bg: 0x070a14, fog: [0x0a0f1c, 40, 260] }); useSky(scene, 'moonlit_golf', { env: 0.25, bg: 0.35 });
  scene.add(new THREE.HemisphereLight(0x6a7aaa, 0x2a2018, 1.3));
  const moon = new THREE.DirectionalLight(0xb8c8ff, 3.4); moon.position.set(-40, 60, 30); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 200 }); scene.add(moon);
  const gm = groundMat('dry_ground_01', 50, { tint: 0x8a7060 }); const ground = mesh(new THREE.PlaneGeometry(500, 500), gm, { cast: false }); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const stoneM = new THREE.MeshStandardMaterial({ map: TEX.stone.blocks, roughness: 0.95, color: 0x9a8a80 });
  // fort walls with battlements, gap for the gateway
  const fort = new THREE.Group(); scene.add(fort);
  for (const s of [-1, 1]) { const w = box(60, 9, 4, stoneM); w.position.set(s * 36, 4.5, 0); fort.add(w); for (let i = 0; i < 20; i++) { const m = box(1.4, 1.4, 4.2, stoneM); m.position.set(s * (8 + i * 3), 9.7, 0); fort.add(m); } }
  // Kakatiya gateway (Thoranam) as the city gate
  let gate = new THREE.Group(); if (hasProp('thoranam')) { gate = stoneTint(prop('thoranam', { height: 11 }), TEX.stone.blocks, 0xb8a898, 0.9); } scene.add(gate); gate.position.set(0, 0, 2.5);
  const gateL = new THREE.PointLight(0xffa860, 90, 34, 1.4); gateL.position.set(0, 7, 12); scene.add(gateL);
  // torches on the wall
  const torches = []; for (const x of [-14, -8, 8, 14]) { const l = new THREE.PointLight(0xff8a3a, 60, 26, 1.5); l.position.set(x, 10.8, 3.4); scene.add(l); const f = glow(0xffa040, 1.4, 0.9); f.position.copy(l.position); scene.add(f); torches.push([l, f]); }
  // army: instanced dark figures with spears + banners, approaching from +Z
  const N = 260; const parts = []; const add = (g, x, y, z) => { g.translate(x, y, z); parts.push(g.toNonIndexed ? g.toNonIndexed() : g); };
  add(new THREE.BoxGeometry(0.16, 0.85, 0.2), -0.12, 0.43, 0); add(new THREE.BoxGeometry(0.16, 0.85, 0.2), 0.12, 0.43, 0); // legs
  add(new THREE.CylinderGeometry(0.2, 0.26, 0.75, 8), 0, 1.2, 0); add(new THREE.SphereGeometry(0.13, 10, 8), 0, 1.72, 0); add(new THREE.ConeGeometry(0.15, 0.2, 8), 0, 1.86, 0); // torso, head, helmet
  add(new THREE.BoxGeometry(0.1, 0.62, 0.12), -0.3, 1.18, 0.05); add(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 12).rotateX(Math.PI / 2), 0.33, 1.15, 0.12); // arm + shield
  const figG = mergeGeometries(parts.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal'].includes(k)) n.deleteAttribute(k); return n; }));
  const army = new THREE.InstancedMesh(figG, std(0x3a2c24, { roughness: 1 }), N); const spears = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 2.6, 4).translate(0, 1.3, 0), std(0x3a3028), N);
  const flags = new THREE.Group(); scene.add(army, spears, flags);
  const ar = rng(5); const pos = []; for (let i = 0; i < N; i++) pos.push([(ar() - 0.5) * 46, 36 + ar() * 44, ar()]);
  for (let i = 0; i < 9; i++) { const f = new THREE.Group(); const pole = mesh(new THREE.CylinderGeometry(0.04, 0.04, 5, 6), std(0x3a2a1a)); pole.position.y = 2.5; f.add(pole);
    const cloth = mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x2a5a2a : 0x6a1a14, side: THREE.DoubleSide, roughness: 1 })); cloth.position.set(0.8, 4.4, 0); f.add(cloth); f.userData.i = i; flags.add(f); }
  const tA = softTexture('255,160,70'); const armyTorches = []; for (let i = 0; i < 30; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tA, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 })); s.scale.setScalar(0.9); scene.add(s); armyTorches.push(s); }
  const o = new THREE.Object3D();
  const update = (t, { adv = 0, army: on = 1 } = {}) => {
    torches.forEach(([l, f], i) => { const k = 0.8 + 0.2 * Math.sin(t * 13 + i * 2) * Math.sin(t * 7.3 + i); l.intensity = 60 * k; f.material.opacity = 0.8 * k; });
    for (let i = 0; i < N; i++) { const [x, z0, q] = pos[i]; const z = z0 - adv * 14; o.position.set(x, 0, z); o.rotation.set(0, Math.PI, Math.sin(t * 4 + i) * 0.03); o.scale.setScalar(on ? 0.9 + q * 0.25 : 0.0001); o.updateMatrix(); army.setMatrixAt(i, o.matrix); o.position.x += 0.3; o.updateMatrix(); spears.setMatrixAt(i, o.matrix); }
    army.instanceMatrix.needsUpdate = true; spears.instanceMatrix.needsUpdate = true;
    flags.children.forEach((f) => { const i = f.userData.i; f.position.set(-20 + i * 5, 0, 34 + (i % 3) * 6 - adv * 14); f.children[1].rotation.y = Math.sin(t * 3 + i) * 0.25; f.visible = !!on; });
    armyTorches.forEach((s, i) => { const [x, z0] = pos[i * 7 % N]; s.position.set(x + 0.3, 2.7, z0 - adv * 14); s.material.opacity = on ? 0.6 + 0.3 * Math.sin(t * 11 + i) : 0; });
  };
  return { scene, update, gate, fort };
}

// ---------------- RUIN: abandoned Kakatiya gateway at dusk, falling banner; sculpture close-up with chips ----------------
export function buildRuin() {
  const scene = newScene({ env: 0.4, fog: [0xc89a78, 30, 220] }); useSky(scene, 'kloofendal_overcast_puresky', { env: 0.45, bg: 0.7 });
  const L = dayLights(scene, { sun: [-50, 18, 30], intensity: 2.4, hemi: 0.6, color: 0xffb070, size: 30, far: 150 });
  const gm = groundMat('dry_ground_01', 50, { tint: 0xd0a080 }); const ground = mesh(new THREE.PlaneGeometry(400, 400), gm, { cast: false }); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  let gate = new THREE.Group(); if (hasProp('thoranam')) gate = stoneTint(prop('thoranam', { height: 11 }), TEX.stone.blocks, 0xc0a890, 0.9); scene.add(gate);
  scene.add(scatterCards('grass_medium_02', 1500, (r) => { const x = (r() - 0.5) * 60, z = (r() - 0.5) * 60; return [x, 0, z, 0.4 + r() * 0.5]; }, { seed: 3, tint: 0xb8a070 }));
  const banner = new THREE.Group(); const pole = mesh(new THREE.CylinderGeometry(0.05, 0.05, 6, 6), std(0x3a2a1a)); pole.position.y = 3; banner.add(pole);
  const cloth = mesh(new THREE.PlaneGeometry(2, 1.3), new THREE.MeshStandardMaterial({ color: 0x8a1a14, side: THREE.DoubleSide, roughness: 1 })); cloth.position.set(1, 5.2, 0); banner.add(cloth); banner.position.set(5, 0, 3); scene.add(banner);
  const ash = dust(scene, 40, '210,180,150', 3);
  // carved sculpture (real 12th-century stone scan) for the "sculptures damaged" close-up
  let carving = new THREE.Group(); if (hasProp('shikara')) carving = prop('shikara', { height: 6 }); carving.position.set(-30, 0, -10); scene.add(carving);
  const chips = []; for (let i = 0; i < 26; i++) { const m = mesh(new THREE.DodecahedronGeometry(0.05 + (i % 4) * 0.03, 0), std(0x6a6058)); scene.add(m); chips.push(m); }
  const chipDust = dust(scene, 26, '170,160,150', 7);
  const update = (t, { fall = 0, ashU = -1, chipU = -1, chipAt = V(-30, 3.6, -7.2) } = {}) => {
    banner.rotation.z = -clamp(fall) * 1.5; cloth.rotation.y = Math.sin(t * 2) * 0.2; ash(ashU < 0 ? 0 : ashU % 1, V(0, 0.5, 0), [20, 6, 20], ashU < 0 ? 0 : 0.8);
    chips.forEach((m, i) => { const k = chipU - (i % 6) * 0.05; m.visible = chipU >= 0 && k > 0; if (!m.visible) return; const a = i * 2.4; m.position.set(chipAt.x + Math.cos(a) * 0.5 * k, chipAt.y + 0.8 * k - 4.9 * k * k, chipAt.z + 0.3 + Math.sin(a) * 0.4 * k + k * 0.6); m.rotation.set(k * 9, k * 7, i); if (m.position.y < 0.03) m.position.y = 0.03; });
    chipDust(clamp(chipU), chipAt, [1.6, 1.4, 1.2], chipU >= 0 ? 1 : 0, true); };
  return { scene, update, gate, banner, carving };
}

// ---------------- FACTORY: modern lightweight (aerated) block plant ----------------
export function buildFactory() {
  const scene = newScene({ env: 0.6, bg: 0x2a2e34, fog: [0x3a3e44, 20, 90] });
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3a3a, 1.2)); const l = new THREE.DirectionalLight(0xffffff, 2.4); l.position.set(5, 14, 6); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, far: 60 }); scene.add(l);
  const floor = box(80, 0.2, 40, std(0x6a6a6a, { roughness: 0.7 })); floor.position.y = -0.1; scene.add(floor);
  for (let i = 0; i < 8; i++) { const c = box(0.4, 10, 0.4, std(0x3a4a5a, { metalness: 0.6, roughness: 0.4 })); c.position.set(-28 + i * 8, 5, -8); scene.add(c); const tr = box(0.3, 0.6, 18, std(0x3a4a5a, { metalness: 0.6 })); tr.position.set(-28 + i * 8, 10, 1); scene.add(tr); }
  const wall = box(80, 10, 0.3, std(0x8a9098)); wall.position.set(0, 5, -9); scene.add(wall);
  for (let i = 0; i < 6; i++) { const lamp = new THREE.PointLight(0xfff2d8, 18, 22, 1.5); lamp.position.set(-20 + i * 8, 9, 2); scene.add(lamp); }
  // conveyor
  const belt = box(40, 0.9, 1.6, std(0x2a2a2a, { roughness: 0.5 })); belt.position.set(0, 0.45, 0); scene.add(belt);
  const rail = box(40, 0.12, 0.1, std(0xd8b020, { metalness: 0.4 })); rail.position.set(0, 0.96, 0.82); scene.add(rail); const rail2 = rail.clone(); rail2.position.z = -0.82; scene.add(rail2);
  const aacT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d8d8d2'; g.fillRect(0, 0, w, h); const r = rng(2); for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(110,110,105,${0.3 + r() * 0.5})`; g.beginPath(); g.arc(r() * w, r() * h, 0.6 + r() * 2.2, 0, 7); g.fill(); } });
  const blk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.2, 1.2), new THREE.MeshStandardMaterial({ map: aacT, roughness: 1 }), 120); blk.castShadow = blk.receiveShadow = true; scene.add(blk);
  // stacks on pallets at the side
  const stk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.2, 1.2), new THREE.MeshStandardMaterial({ map: aacT, roughness: 1 }), 300); let k = 0; const o = new THREE.Object3D();
  for (let s = 0; s < 4; s++) for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) if (k < 300) { o.position.set(-6 + s * 4 + (x % 3) * 0.62, 0.1 + y * 0.21, 3.5 + Math.floor(x / 3) * 1.22); o.updateMatrix(); stk.setMatrixAt(k++, o.matrix); }
  stk.count = k; scene.add(stk);
  const machines = new THREE.Group(); scene.add(machines); const press = box(3, 4, 3, std(0x2a6a9a, { metalness: 0.4, roughness: 0.5 })); press.position.set(-12, 2, 0); machines.add(press);
  const screen = box(1.4, 0.9, 0.08, new THREE.MeshBasicMaterial({ color: 0x48c8ff, toneMapped: false })); screen.position.set(-9.8, 2.2, 1.6); machines.add(screen);
  const update = (t, { k: fade = 1 } = {}) => { for (let i = 0; i < 120; i++) { o.position.set(-20 + ((i * 0.66 + t * 1.2) % 40), 1.0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); blk.setMatrixAt(i, o.matrix); } blk.instanceMatrix.needsUpdate = true; machines.visible = fade > 0.5; };
  return { scene, update, aacT };
}

// ---------------- HANDS: close-up of clay-covered hands holding a brick (match cut) ----------------
// (uses the realistic man from cc.js, posed in film.js)

// ---------------- CITY: modern flats, time-lapse ageing ----------------
export function buildCity() {
  const scene = newScene({ env: 0.5 }); useSky(scene, 'kloofendal_overcast_puresky', { env: 0.6, bg: 1 });
  const L = dayLights(scene, { sun: [40, 50, 30], intensity: 3, hemi: 0.8, size: 40, far: 200 });
  const ground = box(400, 0.2, 400, std(0x8a8478, { roughness: 1 })); ground.position.y = -0.1; scene.add(ground);
  const wT = canvasTex(512, 1024, (g, w, h) => { g.fillStyle = '#e8e2d6'; g.fillRect(0, 0, w, h); for (let y = 0; y < 10; y++) { g.fillStyle = '#c8c0b0'; g.fillRect(0, y * 102 + 96, w, 6); for (let x = 0; x < 4; x++) { g.fillStyle = '#4a5a6a'; g.fillRect(30 + x * 122, y * 102 + 26, 70, 56); g.fillStyle = '#8a7a6a'; g.fillRect(24 + x * 122, y * 102 + 82, 82, 6); } } });
  const stainT = canvasTex(512, 1024, (g, w, h) => { const r = rng(4); for (let i = 0; i < 60; i++) { const x = r() * w; const grd = g.createLinearGradient(x, 0, x, h); grd.addColorStop(0, 'rgba(40,35,28,0.5)'); grd.addColorStop(1, 'rgba(40,35,28,0)'); g.fillStyle = grd; g.fillRect(x, r() * 600, 6 + r() * 20, 200 + r() * 500); } for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(30,25,20,0.7)'; g.lineWidth = 2; g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 40; y += r() * 40; g.lineTo(x, y); } g.stroke(); } });
  const wm = new THREE.MeshStandardMaterial({ map: wT, roughness: 0.9 }); const sm = new THREE.MeshStandardMaterial({ map: stainT, transparent: true, opacity: 0, depthWrite: false });
  const blds = []; for (const [x, z, h] of [[0, 0, 30], [-24, -10, 22], [22, -14, 26], [-12, -40, 34], [30, 20, 18]]) { const b = box(16, h, 14, wm); b.position.set(x, h / 2, z); scene.add(b); const s = box(16.05, h, 14.05, sm); s.position.copy(b.position); scene.add(s); blds.push(b); }
  const update = (t, { age = 0 } = {}) => { sm.opacity = clamp(age); wm.color.setScalar(1 - 0.35 * clamp(age)); };
  return { scene, update, L, blds };
}

// ---------------- THRONE: royal throne + banners in a dark hall, dissolving to dust ----------------
export function buildThrone() {
  const scene = newScene({ env: 0.2, bg: 0x0a0706 });
  scene.add(new THREE.HemisphereLight(0xffd8a8, 0x1a0f08, 0.5)); const spot = new THREE.SpotLight(0xffd08a, 80, 30, 0.45, 0.6, 1.2); spot.position.set(0, 9, 5); spot.target.position.set(0, 1, 0); scene.add(spot, spot.target);
  const goldM = new THREE.MeshStandardMaterial({ color: 0xc8962a, metalness: 0.9, roughness: 0.3 }); const red = std(0x7a1410, { roughness: 0.8 });
  const th = new THREE.Group(); scene.add(th);
  const seat = box(1.6, 0.5, 1.2, goldM); seat.position.y = 0.75; th.add(seat); const cush = box(1.4, 0.15, 1.0, red); cush.position.y = 1.07; th.add(cush);
  const back = box(1.6, 2.2, 0.2, goldM); back.position.set(0, 1.9, -0.55); th.add(back); const arch = mesh(new THREE.TorusGeometry(0.8, 0.09, 8, 24, Math.PI), goldM); arch.position.set(0, 3.0, -0.55); th.add(arch);
  for (const s of [-1, 1]) { const arm = box(0.2, 0.5, 1.1, goldM); arm.position.set(s * 0.85, 1.25, 0); th.add(arm); const lion = mesh(new THREE.SphereGeometry(0.18, 12, 8), goldM); lion.position.set(s * 0.85, 1.6, 0.5); th.add(lion); }
  const step = box(3, 0.5, 2.4, std(0x3a2a20)); step.position.y = 0.25; th.add(step);
  const floor = box(30, 0.1, 30, std(0x1a1410, { roughness: 0.6 })); floor.position.y = -0.05; scene.add(floor);
  const flags = [-3, 3].map((x) => { const f = mesh(new THREE.PlaneGeometry(1.2, 3.2), new THREE.MeshStandardMaterial({ color: 0x8a1a14, side: THREE.DoubleSide })); f.position.set(x, 3.5, -2); scene.add(f); return f; });
  const dustF = dust(scene, 60, '210,170,110', 5);
  const mats = []; th.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; mats.push(o.material); } }); flags.forEach((f) => { f.material.transparent = true; mats.push(f.material); });
  const update = (t, { gone = 0 } = {}) => { mats.forEach((m) => (m.opacity = 1 - clamp(gone))); dustF(clamp(gone), V(0, 1.5, 0), [4, 3, 3], gone > 0 ? 1 : 0); };
  return { scene, update };
}

// ---------------- MAP: Telangana outline with Ramappa pin ----------------
export const BB = [77.0, 15.6, 81.6, 19.95];
export const ll = (lon, lat, y = 0) => V((lon - 79.3) * 10, y, -(lat - 17.8) * 10);
export const RAMAPPA = [79.943, 18.259];
export function buildMap(geo) {
  const scene = newScene({ env: 0.3, bg: 0x0e1a28 });
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 1.0));
  const Wd = 46, Dd = 44;
  const C = document.createElement('canvas'); C.width = 2048; C.height = Math.round(2048 * Dd / Wd); const x = C.getContext('2d');
  const px = (lon, lat) => { const p = ll(lon, lat); return [(p.x + Wd / 2) / Wd * C.width, (p.z + Dd / 2) / Dd * C.height]; };
  const img = new Image(); img.src = '/assets/geo/bm_day.jpg';
  const ot = new THREE.CanvasTexture(C); ot.colorSpace = THREE.SRGBColorSpace;
  const draw = () => { x.fillStyle = '#1b2a36'; x.fillRect(0, 0, C.width, C.height);
    if (img.complete && img.naturalWidth) { // bm_day covers the 012 map box [75.5, 13.5, 85.5, 22.5]
      const [x0, y0] = px(75.5, 22.5), [x1, y1] = px(85.5, 13.5); x.globalAlpha = 0.85; x.drawImage(img, x0, y0, x1 - x0, y1 - y0); x.globalAlpha = 1; }
    for (const [nm, rings] of Object.entries(geo.states)) for (const r of rings) { x.beginPath(); r.forEach(([a, b], i) => { const [u, v] = px(a, b); i ? x.lineTo(u, v) : x.moveTo(u, v); }); x.closePath();
      if (nm === 'Telangana') { x.fillStyle = 'rgba(255,200,60,0.28)'; x.fill(); x.strokeStyle = '#ffd23f'; x.lineWidth = 7; } else { x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = 3; } x.stroke(); }
    ot.needsUpdate = true; };
  img.onload = draw; draw();
  const base = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Dd), new THREE.MeshBasicMaterial({ map: ot, toneMapped: false })); base.rotation.x = -Math.PI / 2; scene.add(base);
  const pinG = new THREE.ConeGeometry(0.35, 1.2, 16); pinG.rotateX(Math.PI); pinG.translate(0, 0.6, 0);
  const pin = new THREE.Mesh(pinG, new THREE.MeshBasicMaterial({ color: 0xe8261c, toneMapped: false })); pin.position.copy(ll(...RAMAPPA)); scene.add(pin);
  const pulse = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 48), new THREE.MeshBasicMaterial({ color: 0xe8261c, transparent: true, opacity: 0, toneMapped: false, side: THREE.DoubleSide, depthWrite: false })); pulse.rotation.x = -Math.PI / 2; pulse.position.copy(ll(...RAMAPPA, 0.05)); scene.add(pulse);
  const update = (t) => { const k = (t * 0.8) % 1; pulse.scale.setScalar(0.5 + k * 3); pulse.material.opacity = 0.8 * (1 - k); };
  return { scene, update, pin };
}
