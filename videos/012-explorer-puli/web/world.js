// 012 Explorer tiger: scenes. Each build*() returns { scene, ... } with its own lights.
// MAP: NASA night lights + Natural Earth borders/rivers, gold route. SPACE: night globe + satellite.
// RIVER: Krishna at night. DAY: village near Rajahmundry, capture site, Papikonda release, Tadoba, dawn hill.
// NIGHT: highway crossing, cattle shed, forest jeep.
import { scatterCards, placeModels, groundMat, useSky, strawCard } from '/lib3d/nature.js';
import { PROPS, hasProp, prop } from '/lib3d/props.js';
import { THREE, std, mesh, box, makeSky, dayLights, makeTerrain, makeForest, makeRocks, noise, rng, clamp, lerp, softTexture, glow, newScene } from './lib.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tex = (url, srgb = true) => { const t = new THREE.TextureLoader().load(url); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// real trees as baked cards: tall island trees + smaller searsia, base on the ground
function trees(n, sampler, seed = 1, tint = 0xffffff) {
  const g = new THREE.Group();
  g.add(scatterCards('island_tree_02', Math.ceil(n * 0.55), (r) => { const p = sampler(r); return p && [p[0], p[1], p[2], 9 + r() * 7]; }, { seed, tint }));
  g.add(scatterCards('searsia_lucida', Math.ceil(n * 0.45), (r) => { const p = sampler(r); return p && [p[0], p[1], p[2], 4 + r() * 3.5]; }, { seed: seed + 50, tint }));
  return g;
}

// ---------------- MAP ----------------
export const BB = [75.5, 13.5, 85.5, 22.5];
export const ll = (lon, lat, y = 0) => V((lon - 80.5) * 9.5, y, -(lat - 18) * 10);
export const PLACES = {
  tadoba: [79.38, 20.25], kurma: [81.92, 16.93], papi: [81.55, 17.47], eluru: [81.1, 16.85], nuzvid: [80.85, 16.79], mylavaram: [80.64, 16.76],
  jaggaiahpet: [80.1, 16.9], suryapet: [79.62, 17.14], palnadu: [79.75, 16.5], macherla: [79.43, 16.48], nallamala: [79.25, 16.45], yeleswaram: [79.27, 16.63],
  amrabad: [78.85, 16.35], hyderabad: [78.48, 17.39], rajahmundry: [81.78, 17.0],
};
// route before the collar (estimated, faint) and after (GPS, bright)
export const ROUTE_A = [[79.38, 20.25], [79.9, 19.6], [80.35, 18.9], [80.85, 18.2], [81.25, 17.65], [81.55, 17.2], [81.92, 16.93]];
export const ROUTE_B = [[81.55, 17.47], [81.35, 17.2], [81.1, 16.9], [80.85, 16.79], [80.64, 16.76], [80.35, 16.95], [80.1, 16.9], [79.85, 16.95], [79.75, 16.72], [79.62, 16.55], [79.43, 16.48], [79.25, 16.45], [79.27, 16.63], [79.05, 16.5], [78.85, 16.35]];
export const ROUTE_B_KEYS = { suryapet: 7, krishna1: 8, palnadu: 9, nallamala: 11, krishna2: 12, amrabad: 14 };

function routeMesh(pts, radius, color, opacity) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([a, b]) => ll(a, b, 0.25)), false, 'centripetal');
  const geo = new THREE.TubeGeometry(curve, pts.length * 24, radius, 8, false);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, toneMapped: false, depthWrite: false }));
  m.userData.total = geo.index.count; geo.setDrawRange(0, 0); m.userData.curve = curve; m.renderOrder = 3; return m;
}
export function buildMap(geo) {
  const scene = newScene({ env: 0.3, bg: 0x8fb4d4 }); const g = new THREE.Group(); scene.add(g);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a60, 1.2)); const sunL = new THREE.DirectionalLight(0xfff2dc, 2.4); sunL.position.set(-40, 80, 40); scene.add(sunL);
  const Wd = (BB[2] - BB[0]) * 9.5, Dd = (BB[3] - BB[1]) * 10;
  const base = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Dd), new THREE.MeshBasicMaterial({ map: tex('/assets/geo/bm_day.jpg'), color: 0xffffff, toneMapped: false })); base.rotation.x = -Math.PI / 2; g.add(base);
  // overlay canvas: borders + rivers
  const C = document.createElement('canvas'); C.width = 4096; C.height = Math.round(4096 * Dd / Wd); const x = C.getContext('2d');
  const px = (lon, lat) => [(lon - BB[0]) / (BB[2] - BB[0]) * C.width, (BB[3] - lat) / (BB[3] - BB[1]) * C.height];
  const path = (pts) => { x.beginPath(); pts.forEach(([a, b], i) => { const [u, v] = px(a, b); i ? x.lineTo(u, v) : x.moveTo(u, v); }); };
  x.lineJoin = 'round';
  for (const [nm, rings] of Object.entries(geo.states)) for (const r of rings) {
    const key = nm === 'Telangana' || nm === 'Andhra Pradesh';
    path(r); x.closePath(); x.strokeStyle = key ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.55)'; x.lineWidth = key ? 6 : 3.5; x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 5; x.stroke();
  }
  x.shadowBlur = 0;
  for (const [nm, lines] of Object.entries(geo.rivers)) for (const l of lines) { path(l); x.strokeStyle = nm === 'Krishna' || nm === 'Godavari' ? 'rgba(40,140,255,0.95)' : 'rgba(60,150,240,0.6)'; x.lineWidth = nm === 'Krishna' || nm === 'Godavari' ? 6 : 3; x.stroke(); }
  const ot = new THREE.CanvasTexture(C); ot.colorSpace = THREE.SRGBColorSpace; ot.anisotropy = 8;
  const over = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Dd), new THREE.MeshBasicMaterial({ map: ot, transparent: true, depthWrite: false, toneMapped: false })); over.rotation.x = -Math.PI / 2; over.position.y = 0.03; over.renderOrder = 1; g.add(over);
  // state highlight fills
  const fills = {};
  for (const nm of ['Maharashtra', 'Telangana', 'Andhra Pradesh', 'Chhattisgarh']) {
    const grp = new THREE.Group(); const mat = new THREE.MeshBasicMaterial({ color: nm === 'Telangana' ? 0x3fd28a : nm === 'Andhra Pradesh' ? 0x39a0ff : 0xffb347, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    for (const r of geo.states[nm] || []) { if (r.length < 60) continue; const sh = new THREE.Shape(r.map(([a, b]) => { const p = ll(a, b); return new THREE.Vector2(p.x, -p.z); })); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat); m.rotation.x = -Math.PI / 2; m.position.y = 0.06; m.renderOrder = 2; grp.add(m); }
    g.add(grp); fills[nm] = mat;
  }
  // Krishna highlight tube
  const kr = new THREE.Group(); const krM = new THREE.MeshBasicMaterial({ color: 0x2ea8ff, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  for (const l of geo.rivers.Krishna || []) { if (l.length < 4) continue; const c = new THREE.CatmullRomCurve3(l.filter((_, i) => i % 2 === 0).map(([a, b]) => ll(a, b, 0.12))); kr.add(new THREE.Mesh(new THREE.TubeGeometry(c, l.length, 0.16, 6), krM)); }
  g.add(kr);
  // Amrabad reserve ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.9, 64), new THREE.MeshBasicMaterial({ color: 0x5cff9c, transparent: true, opacity: 0, toneMapped: false, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.copy(ll(...PLACES.amrabad, 0.2)); g.add(ring);
  const ringFill = new THREE.Mesh(new THREE.CircleGeometry(3.4, 64), new THREE.MeshBasicMaterial({ color: 0x2bd47a, transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); ringFill.rotation.x = -Math.PI / 2; ringFill.position.copy(ll(...PLACES.amrabad, 0.15)); g.add(ringFill);
  // routes + head glow
  const rA = routeMesh(ROUTE_A, 0.16, 0xffffff, 0.55), rB = routeMesh(ROUTE_B, 0.24, 0xe8261c, 1.0); g.add(rA, rB);
  const head = glow(0xff6a50, 1.6, 0.0); head.renderOrder = 5; g.add(head); const head2 = glow(0xffffff, 0.4, 0.0); head2.renderOrder = 6; g.add(head2);
  // pins
  const pinG = new THREE.ConeGeometry(0.35, 1.2, 16); pinG.rotateX(Math.PI); pinG.translate(0, 0.6, 0);
  const pins = {}; for (const k of Object.keys(PLACES)) { const p = new THREE.Mesh(pinG, new THREE.MeshBasicMaterial({ color: 0xffd23f, toneMapped: false, transparent: true, opacity: 0 })); p.position.copy(ll(...PLACES[k])); p.scale.setScalar(0.001); g.add(p); pins[k] = p; }
  // pulse rings (for the "where next?" ending and the tiger dot)
  const pulse = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 48), new THREE.MeshBasicMaterial({ color: 0xe8261c, transparent: true, opacity: 0, toneMapped: false, side: THREE.DoubleSide, depthWrite: false })); pulse.rotation.x = -Math.PI / 2; g.add(pulse);
  const setRoute = (m, u) => m.geometry.setDrawRange(0, Math.floor(m.userData.total * clamp(u) / 6) * 6);
  const headAt = (m, u, on = 1) => { const p = m.userData.curve.getPointAt(clamp(u)); head.position.copy(p).y += 0.3; head2.position.copy(head.position); head.material.opacity = on * 0.5; head2.material.opacity = 0; return p; };
  return { scene, fills, krM, ring, ringFill, rA, rB, setRoute, headAt, pins, pulse, head };
}

// ---------------- SPACE ----------------
export function buildSpace() {
  const scene = newScene({ env: 0.0, bg: 0x000006 });
  const R = 60; const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 64), new THREE.MeshStandardMaterial({ map: tex('/assets/geo/world_day.jpg'), roughness: 0.9, metalness: 0 })); scene.add(earth);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(R * 1.025, 96, 48), new THREE.MeshBasicMaterial({ color: 0x3c7dff, transparent: true, opacity: 0.16, side: THREE.BackSide, toneMapped: false })); scene.add(atm);
  // rotate so India (lon 80.5, lat 18) faces +Z
  const lon = 80.5 * Math.PI / 180, lat = 18 * Math.PI / 180;
  earth.rotation.set(lat, -Math.PI / 2 - lon, 0, 'XYZ');
  // stars
  const sp = []; const r = rng(4); for (let i = 0; i < 2500; i++) { const v = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(900); sp.push(v.x, v.y, v.z); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false })));
  // satellite
  const sat = new THREE.Group(); const gm = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.8, roughness: 0.3 }); sat.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.8), gm));
  const pm = new THREE.MeshStandardMaterial({ color: 0x1f3f8f, metalness: 0.4, roughness: 0.35, emissive: 0x0a1840 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.06, 1.4), pm); p.position.x = s * 2.8; sat.add(p); }
  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.5, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xeeeeee, side: THREE.DoubleSide })); dish.position.y = -0.85; dish.rotation.x = Math.PI; sat.add(dish);
  sat.position.set(10, 30, R + 22); scene.add(sat);
  scene.add(new THREE.AmbientLight(0xb8c4dd, 1.1)); const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(50, 80, 120); scene.add(sun);
  const india = V(0, 0, R); // surface point facing camera
  return { scene, earth, sat, india, R };
}

// ---------------- RIVER (night) ----------------
function rippleNormal() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const f = (u, v) => noise.noise(u * 0.05, v * 0.05) * 0.6 + noise.noise(u * 0.13 + 7, v * 0.13) * 0.4;
    const dx = f(x + 1, y) - f(x - 1, y), dy = f(x, y + 1) - f(x, y - 1); const i = (y * 256 + x) * 4;
    img.data[i] = 128 + dx * 160; img.data[i + 1] = 128 + dy * 160; img.data[i + 2] = 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 40); return t;
}
export function buildRiver() {
  const scene = newScene({ env: 0.12, bg: 0x050b1c, fog: [0x0b1630, 90, 420] });
  makeSky(scene, { top: 0x02040d, mid: 0x0d1a3a, bottom: 0x23335a, clouds: 0, seed: 9 });
  const nrm = rippleNormal();
  const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: 0x0e2234, roughness: 0.1, metalness: 0.2, normalMap: nrm, normalScale: new THREE.Vector2(0.6, 0.6) }));
  water.rotation.x = -Math.PI / 2; water.receiveShadow = true; scene.add(water);
  // far bank hills + trees; near bank rocks (left)
  const hgt = (x, z) => { if (z > -70) return -3; const n = noise.noise(x * 0.012, z * 0.012); return 6 + n * 14 + smooth(-70, -110, z) * 10; };
  const ter = makeTerrain({ size: 900, seg: 160, h: hgt, colorFn: (c) => c.setRGB(0.045, 0.07, 0.055), cz: -200 }); scene.add(ter);
  scene.add(trees(700, (r) => { const x = (r() - 0.5) * 700, z = -78 - r() * 120; return [x, hgt(x, z) - 0.5, z]; }, 3, 0x9aa8c0));
  const bank = box(200, 1, 260, std(0x3b342c, { roughness: 1 }), { cast: false }); bank.position.set(-124, -0.3, 0); scene.add(bank);
  const rocks = makeRocks(40, (r) => { const x = -28 - r() * 40, z = -44 + r() * 30; return [x, -0.3, z]; }, { seed: 2, smin: 1.5, smax: 4 }); rocks.material.color.set(0x3a2f2a); scene.add(rocks);
  // moon + glitter path
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: 0xfff6dc, toneMapped: false, fog: false })); moon.position.set(40, 70, -380);
  const mg = glow(0xbfd4ff, 70, 0.55); mg.material.fog = false; mg.position.copy(moon.position);
  const glit = []; const r = rng(7); for (let i = 0; i < 260; i++) { const s = glow(0xfff2cc, 1.5 + r() * 2.5, 0.0); s.material.fog = false; s.userData = { u: r(), w: (r() - 0.5), ph: r() * 6 }; }
  const sky = []; for (let i = 0; i < 1200; i++) { const a = r() * Math.PI * 2, e = 0.12 + r() * 1.2; sky.push(Math.cos(a) * Math.cos(e) * 1300, Math.sin(e) * 1300, Math.sin(a) * Math.cos(e) * 1300); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sky, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, fog: false })));
  const hemi = new THREE.HemisphereLight(0x6a8ac8, 0x101828, 1.3); scene.add(hemi);
  const fill = new THREE.PointLight(0xa8c0ff, 16, 45, 1.3); scene.add(fill);
  const moonL = new THREE.DirectionalLight(0xbcd0ff, 2.3); moonL.position.set(40, 70, -380); moonL.castShadow = true; moonL.shadow.mapSize.set(2048, 2048); Object.assign(moonL.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 900 }); scene.add(moonL, moonL.target);
  // wake: foam sprites + rings
  const foamT = softTexture('230,240,255');
  const wake = []; for (let i = 0; i < 70; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: foamT, transparent: true, opacity: 0, depthWrite: false })); scene.add(s); wake.push(s); }
  const rings = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.97, 1.0, 64), new THREE.MeshBasicMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; scene.add(m); rings.push(m); }
  const update = (t, cam, tigerPos, dir) => {
    nrm.offset.set(t * 0.01, t * 0.016); fill.position.copy(cam.position).add(V(1.5, 2.5, 0));
    glit.forEach((s) => { const u = s.userData.u; const p = V(lerp(cam.position.x, moon.position.x, u * 0.6), 0.05, lerp(cam.position.z, moon.position.z, u * 0.6)); p.x += s.userData.w * (6 + u * 60); s.position.copy(p); s.material.opacity = 0.35 * Math.max(0, Math.sin(t * 3 + s.userData.ph)) * (1 - u); });
    if (tigerPos) {
      wake.forEach((s, i) => { const k = i / wake.length; const back = k * 9; const side = (i % 2 ? 1 : -1) * k * 2.4; const p = tigerPos.clone().addScaledVector(dir, -back - 0.6); p.x += -dir.z * side; p.z += dir.x * side; p.y = 0.08; s.position.copy(p); const sc = 0.5 + k * 1.6; s.scale.set(sc, sc * 0.35, 1); s.material.opacity = 0.55 * (1 - k) * (0.7 + 0.3 * Math.sin(t * 8 + i)); });
      rings.forEach((m, i) => { const k = ((t * 0.5 + i / rings.length) % 1); m.position.set(tigerPos.x, 0.03, tigerPos.z); m.scale.setScalar(0.6 + k * 4); m.material.opacity = 0.16 * (1 - k); });
    } else { wake.forEach((s) => (s.material.opacity = 0)); rings.forEach((m) => (m.material.opacity = 0)); }
  };
  return { scene, update, moonL };
}

// ---------------- DAY: village (Feb), capture, Papikonda, Tadoba, dawn hill ----------------
function palm(r) {
  if (hasProp('palm')) return prop('palm', { height: 8 + r() * 4, yaw: r() * Math.PI * 2 }); // downloaded coconut palm
  const g = new THREE.Group(); const h = 7 + r() * 4; const bend = (r() - 0.5) * 1.6;
  const pts = []; for (let i = 0; i <= 6; i++) { const u = i / 6; pts.push(V(bend * u * u, u * h, 0)); }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.16, 7), std(0x7a6450, { roughness: 0.95 })));
  const fm = std(0x3f7a2c, { roughness: 0.8, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const f = new THREE.PlaneGeometry(0.7, 3.6, 1, 4); f.translate(0, 1.8, 0); const p = f.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setZ(k, -0.08 * y * y); } f.computeVertexNormals();
    const m = mesh(f, fm); m.position.set(bend, h, 0); m.rotation.set(1.15, a, 0, 'YXZ'); g.add(m); }
  return g;
}
function hut(r, wall = 0xf0e8d8, roof = 0xa4472c, kind = 'hut') {
  if (hasProp(kind)) { // downloaded house model (door faces +Z like the procedural one)
    const tints = [0xffffff, 0xf2e6d8, 0xe8ddd0, 0xfff4e6]; return prop(kind, { len: kind === 'hut' ? 6 + r() * 2 : 7.5, tint: tints[Math.floor(r() * 4)] });
  }
  const g = new THREE.Group(); const w = 5 + r() * 3, d = 4 + r() * 2;
  g.add(box(w, 2.8, d, std(wall, { roughness: 0.9 }), {}).translateY(1.4));
  const rf = new THREE.Mesh(new THREE.CylinderGeometry(0.01, (Math.max(w, d) * 0.78), 2.2, 4, 1), std(roof, { roughness: 0.85 })); rf.rotation.y = Math.PI / 4; rf.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d)); rf.position.y = 3.9; rf.castShadow = true; g.add(rf);
  const dr = box(1, 1.9, 0.08, std(0x4a2f1c)); dr.position.set(0, 0.95, d / 2 + 0.03); g.add(dr); return g;
}
export function buildDay() {
  const scene = newScene({ env: 0.45, fog: [0xcfdbe6, 160, 700] });
  const daySky = makeSky(scene, { top: 0x2f78d8, mid: 0xa9d0f5, bottom: 0xe8f1fa, clouds: 10, seed: 3 });
  const dawnSky = makeSky(scene, { top: 0x29407a, mid: 0xf0a06a, bottom: 0xffd6a0, clouds: 4, seed: 8, cloudTint: 0xffc9a0 }); dawnSky.visible = false;
  useSky(scene, 'kloofendal_overcast_puresky', { env: 0.7, bg: 1.0 }); daySky.visible = false;
  const L = dayLights(scene, { sun: [-60, 70, 50], intensity: 2.4, hemi: 0.5, size: 70, far: 500 });
  const r = rng(12);
  // ground: village zone at x 0, Papikonda gorge at x 400, Tadoba at x -400, dawn hill at x 800
  const hgt = (x, z) => {
    if (x > 300 && x < 520) { const d = Math.abs(z - 0); const wall = d < 34 ? -2.5 : Math.min(45, (d - 34) * 0.9) + noise.noise(x * 0.02, z * 0.02) * 14 + 4;
      const k = smooth(372, 388, x) * (1 - smooth(432, 448, x)) * smooth(30, 40, z) * (1 - smooth(78, 92, z)); return lerp(wall, noise.noise(x * 0.1, z * 0.1) * 0.15, k); }
    if (x > 700) { const d = Math.hypot(x - 800, z + 20); return Math.max(0, 26 - d * 0.35) + noise.noise(x * 0.03, z * 0.03) * 3 - (d > 80 ? 8 : 0); }
    if (x < -300) return 0; // Tadoba habitat: flat, textured ground patch on top
    return noise.noise(x * 0.01, z * 0.01) * 1.2 * smooth(70, 130, Math.hypot(x, z)); // village core flat: people, houses, tiger stand on y = 0
  };
  const colorFn = (c, x, y, z) => {
    if (x > 300 && x < 520) { if (Math.abs(z) < 36) c.setRGB(0.2, 0.17, 0.12); else c.setHSL(0.27, 0.45, 0.26 + noise.noise(x * 0.05, z * 0.05) * 0.05); }
    else if (x < -300) c.setHSL(0.1, 0.45, 0.5 + noise.noise(x * 0.05, z * 0.05) * 0.06); // dry Tadoba grass
    else if (x > 700) c.setHSL(0.25, 0.35, 0.3);
    else { const paddy = (Math.floor((x + 400) / 16) + Math.floor((z + 400) / 12)) % 3; c.setHSL(0.24 + paddy * 0.01, 0.6, 0.36 + paddy * 0.04); }
    c.convertSRGBToLinear();
  };
  const ter = makeTerrain({ size: 2000, seg: 320, h: hgt, colorFn: (c, x, y, z) => { colorFn(c, x, y, z); c.multiplyScalar(2.3); c.r = Math.min(1, c.r); c.g = Math.min(1, c.g); c.b = Math.min(1, c.b); }, cx: 200 });
  { const gm = groundMat('forest_ground_04', 420); gm.vertexColors = true; ter.material = gm; } scene.add(ter);
  // village: palms, huts, mud path
  const path = box(4, 0.06, 140, std(0x9c7a55, { roughness: 1 }), { cast: false }); path.position.set(0, 0.05, 0); scene.add(path);
  for (let i = 0; i < 46; i++) { const p = palm(r); const x = (r() < 0.5 ? -1 : 1) * (5 + r() * 40), z = -60 + r() * 120; p.position.set(x, 0, z); scene.add(p); }
  for (let i = 0; i < 10; i++) { const h = hut(r); h.position.set((i % 2 ? 1 : -1) * (10 + r() * 6), 0, -40 + i * 7); h.rotation.y = (i % 2 ? -1 : 1) * Math.PI / 2; scene.add(h); }
  // capture crate (green cage) + forest jeep, reused in several places
  const crate = makeCrate(); scene.add(crate);
  const jeep = makeJeep(); scene.add(jeep);
  // Papikonda: Godavari water between hills
  const gw = new THREE.Mesh(new THREE.PlaneGeometry(240, 70), new THREE.MeshStandardMaterial({ color: 0x5f7f86, roughness: 0.15, metalness: 0.1 })); gw.rotation.x = -Math.PI / 2; gw.position.set(410, -0.6, 0); scene.add(gw);
  const rm = groundMat('brown_mud_leaves_01', 1, { tint: 0x8c7a66 }); for (const t of [rm.map, rm.normalMap, rm.roughnessMap]) t.repeat.set(1, 9);
  const papiRoad = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 44), rm); papiRoad.rotation.x = -Math.PI / 2; papiRoad.position.set(410, 0.05, 60); papiRoad.receiveShadow = true; scene.add(papiRoad);
  const inClear = (x, z) => x > 384 && x < 436 && z > 34 && z < 86;
  scene.add(trees(700, (rr) => { const x = 310 + rr() * 200, z = (rr() < 0.5 ? -1 : 1) * (40 + rr() * 110); if (inClear(x, z)) return null; return [x, hgt(x, z) - 0.3, z]; }, 6));
  scene.add(trees(60, (rr) => { const x = 384 + rr() * 52, z = 66 + rr() * 22; if (Math.abs(x - 410) < 5) return null; return [x, hgt(x, z) - 0.2, z]; }, 16));
  { const sc = strawCard({ seed: 4, hue: 44, green: 0.3 }); scene.add(scatterCards(sc, 900, (rr) => { const x = 384 + rr() * 52, z = 36 + rr() * 48; if (Math.abs(x - 410) < 4 || (Math.abs(x - 410) < 7 && z < 48)) return null; return [x, hgt(x, z), z, 0.5 + rr() * 0.9]; }, { seed: 17, planes: 3, tint: 0xc8c0b0 })); }
  // Tadoba habitat (GT-style realism): photo-scanned ground, waterhole, boulders, tall dry grass, real trees
  const TX = -400; const tad = new THREE.Group(); scene.add(tad);
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), groundMat('forest_ground_04', 55)); gp.rotation.x = -Math.PI / 2; gp.position.set(TX, 0.01, -40); gp.receiveShadow = true; tad.add(gp);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({ color: 0x2f6157, roughness: 0.3, metalness: 0.0, envMapIntensity: 0.15, normalMap: rippleNormal(), normalScale: new THREE.Vector2(0.25, 0.25) }));
  pool.rotation.x = -Math.PI / 2; pool.scale.set(6.5, 2.6, 1); pool.position.set(TX - 0.5, 0.04, -7.5); tad.add(pool);
  const bank = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.18, 64), groundMat('brown_mud_leaves_01', 3)); bank.rotation.x = -Math.PI / 2; bank.scale.set(6.5, 2.6, 1); bank.position.set(TX - 0.5, 0.035, -7.5); tad.add(bank);
  const bl = []; const rb = rng(31); for (let i = 0; i < 9; i++) bl.push([TX - 8 + i * 1.9 + (rb() - 0.5), -0.3, -10.4 - rb() * 1.4, 1.8 + rb() * 1.6, rb() * 6]);
  tad.add(placeModels('namaqualand_boulder_02', bl.filter((_, i) => i % 2 === 0)), placeModels('namaqualand_boulder_05', bl.filter((_, i) => i % 2 === 1)));
  tad.add(placeModels('boulder_01', [[TX + 7, 0, -3, 1.6, 0.4], [TX - 9, 0, 1, 1.3, 2]]));
  tad.add(placeModels('dead_tree_trunk', [[TX - 4.6, 0, -2.6, 3.2, 0.3]]));
  const clear = (x, z) => x > TX - 12 && x < TX + 12 && z > -9.5 && z < 16; // actors + cameras
  const st = [strawCard({ seed: 1 }), strawCard({ seed: 2, hue: 46 }), strawCard({ seed: 3, hue: 38, green: 0.15 })];
  st.forEach((cd, k) => {
    tad.add(scatterCards(cd, 1400, (rr) => { const x = TX + (rr() - 0.5) * 90, z = -9 - rr() * 55 - noise.noise(x * 0.3, 1) * 2; if (clear(x, z)) return null; return [x, 0, z, 0.9 + rr() * 1.5]; }, { seed: 3 + k, planes: 3, jitter: 0.1, tint: 0xc8c0b0 }));
    tad.add(scatterCards(cd, 500, (rr) => { const x = TX + (rr() - 0.5) * 70, z = -10 + rr() * 40; if (clear(x, z) || Math.abs(x - TX) < 13) return null; return [x, 0, z, 0.8 + rr() * 1.2]; }, { seed: 13 + k, planes: 3, tint: 0xc8c0b0 }));
    tad.add(scatterCards(cd, 70, (rr) => { const x = TX + (rr() - 0.5) * 26, z = -6 + rr() * 14; if (x > TX - 6 && x < TX + 6) return null; return [x, 0, z, 0.4 + rr() * 0.5]; }, { seed: 23 + k, planes: 3, tint: 0xc8c0b0 }));
  });
  tad.add(scatterCards('shrub_04', 60, (rr) => { const x = TX + (rr() - 0.5) * 60, z = -12 - rr() * 30; return [x, 0, z, 0.8 + rr() * 0.8]; }, { seed: 9 }));
  tad.add(scatterCards('island_tree_02', 70, (rr) => { const x = TX + (rr() - 0.5) * 160, z = -24 - rr() * 90; return [x, 0, z, 9 + rr() * 7]; }, { seed: 11 }));
  tad.add(scatterCards('searsia_lucida', 60, (rr) => { const x = TX + (rr() - 0.5) * 120, z = -16 - rr() * 50; return [x, 0, z, 4 + rr() * 3]; }, { seed: 13 }));
  // dawn hill: forest below, rock at top
  scene.add(trees(900, (rr) => { const a = rr() * Math.PI * 2, d = 30 + rr() * 200; const x = 800 + Math.cos(a) * d, z = -20 + Math.sin(a) * d; return [x, hgt(x, z) - 0.3, z]; }, 10));
  const rock = placeModels('namaqualand_boulder_02', [[800, hgt(800, -20) - 0.8, -20, 7.5, 0.6]]); scene.add(rock); rock.updateMatrixWorld(true);
  const rtop = (() => { const rc = new THREE.Raycaster(V(800, 200, -20), V(0, -1, 0)); const h = rc.intersectObject(rock, true)[0]; return h ? h.point : V(800, hgt(800, -20) + 2, -20); })();
  { const sc = strawCard({ seed: 6, hue: 40 }); scene.add(scatterCards(sc, 1500, (rr) => { const a = rr() * Math.PI * 2, d = 4.5 + rr() * 40; const x = 800 + Math.cos(a) * d, z = -20 + Math.sin(a) * d; return [x, hgt(x, z), z, 0.6 + rr() * 1.0]; }, { seed: 19, planes: 3, tint: 0xc8c0b0 })); }
  return { scene, L, daySky, dawnSky, tad, crate, jeep, hgt, rockTop: rtop.clone() };
}
// capture cage: downloaded metal animal cage stretched to 2.6 x 1.6 x 1.4 m; the +X end panel is split off
// into its own mesh and hung on a hinge at (1.3, 0, -0.7) so a positive userData.door.rotation.y swings it open outward.
function makeCrate() {
  const crate = new THREE.Group();
  if (!hasProp('cage')) {
    const cm = std(0x2f5a33, { roughness: 0.6, metalness: 0.3 }); crate.add(box(2.6, 1.6, 1.4, std(0x23452a)).translateY(0.95));
    for (let i = 0; i < 7; i++) { const b = box(0.05, 1.5, 0.05, cm); b.position.set(-1.1 + i * 0.36, 0.95, 0.72); crate.add(b); }
    const door = new THREE.Group(); door.position.set(1.3, 0, -0.7); const d = box(0.06, 1.5, 1.3, cm); d.position.set(0.02, 0.95, 0.7); door.add(d); crate.add(door); crate.userData.door = door; return crate;
  }
  const src = PROPS.cage; src.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(src); const sz = b.getSize(V(0, 0, 0)), c = b.getCenter(V(0, 0, 0));
  const S = new THREE.Matrix4().makeScale(2.6 / sz.x, 1.6 / sz.y, 1.4 / sz.z).multiply(new THREE.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z));
  const door = new THREE.Group(); door.position.set(1.3, 0, -0.7); crate.add(door);
  src.traverse((m) => {
    if (!m.isMesh) return;
    let g = m.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(S, m.matrixWorld)); if (g.index) g = g.toNonIndexed();
    const pos = g.attributes.position; const lists = [[], []];
    for (let t = 0; t < pos.count / 3; t++) { const cx = (pos.getX(3 * t) + pos.getX(3 * t + 1) + pos.getX(3 * t + 2)) / 3; lists[cx > 1.2 ? 1 : 0].push(t); }
    lists.forEach((list, k) => {
      if (!list.length) return; const ng = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(g.attributes)) {
        const n = a.itemSize, arr = new Float32Array(list.length * 3 * n);
        list.forEach((t, i) => { for (let v = 0; v < 3; v++) for (let j = 0; j < n; j++) arr[(i * 3 + v) * n + j] = a.getComponent(t * 3 + v, j); });
        ng.setAttribute(name, new THREE.BufferAttribute(arr, n));
      }
      if (k) ng.translate(-1.3, 0, 0.7);
      const mm = new THREE.Mesh(ng, m.material); mm.castShadow = mm.receiveShadow = true; (k ? door : crate).add(mm);
    });
  });
  crate.userData.door = door; return crate;
}
export function makeJeep() {
  if (hasProp('jeep')) return prop('jeep', { len: 4.0, yaw: Math.PI / 2, tint: 0x86a074 }); // Gypsy, front turned to +Z, forest green
  const g = new THREE.Group(); const body = std(0x3d5a3a, { roughness: 0.6, metalness: 0.2 });
  g.add(box(1.9, 0.9, 4.2, body).translateY(1.0)); const cab = box(1.85, 0.9, 2.0, std(0x30472e)); cab.position.set(0, 1.9, -0.4); g.add(cab);
  const gl = box(1.7, 0.6, 0.05, std(0x9fc3d6, { metalness: 0.6, roughness: 0.1 })); gl.position.set(0, 1.95, 0.62); g.add(gl);
  for (const [x, z] of [[-0.95, 1.3], [0.95, 1.3], [-0.95, -1.3], [0.95, -1.3]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 20), std(0x151515)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.42, z); w.castShadow = true; g.add(w); }
  const lt = box(1.9, 0.18, 0.06, std(0xeeeeee, { emissive: 0x334455 })); lt.position.set(0, 1.4, 2.13); g.add(lt);
  return g;
}

// Open cattle shed, 8.4 x 6 m: bark poles, timber frame, gable roof of layered thatch cards (thatch texture from
// the downloaded thatched_hut model) over a solid underlay, low mud back wall, stone trough, hay, soil floor, warm bulb.
function buildShed() {
  const g = new THREE.Group();
  const bark = groundMat('bark_willow', 1, { tint: 0xb09a86 }); for (const t of [bark.map, bark.normalMap, bark.roughnessMap]) t.repeat.set(1, 3);
  const beamMat = groundMat('bark_willow', 1, { tint: 0x9a8470 }); for (const t of [beamMat.map, beamMat.normalMap, beamMat.roughnessMap]) t.repeat.set(4, 1);
  const RID = 4.6, EAVE = 2.4, HW = 4.0, LEN = 9.6; // ridge height, eave height, half width (z), roof length (x)
  const post = (x, z, h, r = 0.11) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h, 10), bark); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); };
  for (const x of [-4, 0, 4]) { post(x, -3.2, EAVE + 0.35); post(x, 3.2, EAVE + 0.35); post(x, 0, RID, 0.13); }
  const beam = (a, b, r = 0.08) => { const d = b.clone().sub(a); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), beamMat);
    m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; g.add(m); };
  for (const z of [-3.2, 3.2]) beam(V(-4.8, EAVE + 0.3, z), V(4.8, EAVE + 0.3, z));
  beam(V(-4.8, RID - 0.1, 0), V(4.8, RID - 0.1, 0), 0.1);
  for (const x of [-4, -2, 0, 2, 4]) for (const s of [-1, 1]) beam(V(x, RID - 0.1, 0), V(x, EAVE + 0.1, s * HW));
  // roof
  const th = new THREE.TextureLoader().load('/assets/thatched_hut/textures/Material.001_baseColor.png'); th.colorSpace = THREE.SRGBColorSpace; th.wrapS = THREE.RepeatWrapping; th.anisotropy = 8;
  th.repeat.set(6, -1); th.offset.set(0, 1); // spikes hang down-slope
  const thM = new THREE.MeshStandardMaterial({ map: th, color: 0xd8b27a, roughness: 1, alphaTest: 0.45, side: THREE.DoubleSide });
  const under = new THREE.MeshStandardMaterial({ color: 0x4a3720, roughness: 1, side: THREE.DoubleSide });
  const run = HW, rise = RID - EAVE, a = Math.atan2(rise, run), SL = Math.hypot(run, rise) + 0.25;
  for (const s of [-1, 1]) {
    const X = V(s, 0, 0), Y = V(0, Math.sin(a), -s * Math.cos(a)), Z = X.clone().cross(Y); const basis = new THREE.Matrix4().makeBasis(X, Y, Z);
    const eave = V(0, EAVE - 0.12, s * (HW + 0.22)); // outer edge of the roof
    const add = (geo, mat, t, lift) => { const m = new THREE.Mesh(geo, mat); m.quaternion.setFromRotationMatrix(basis); m.position.copy(eave).addScaledVector(Y, t).addScaledVector(Z, lift); m.castShadow = true; m.receiveShadow = true; g.add(m); };
    add(new THREE.PlaneGeometry(LEN, SL), under, SL / 2, 0.0);
    const rows = 8; for (let k = 0; k < rows; k++) add(new THREE.PlaneGeometry(LEN + 0.3, 1.0), thM, 0.5 + k * (SL - 0.9) / (rows - 1), 0.04 + (rows - k) * 0.025);
  }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, LEN + 0.3, 10), new THREE.MeshStandardMaterial({ color: 0x6e5432, roughness: 1 })); cap.rotation.z = Math.PI / 2; cap.position.set(0, RID + 0.12, 0); cap.castShadow = true; g.add(cap);
  // floor, back wall, trough, hay
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(11, 9), groundMat('farm_soil', 3, { tint: 0xa89480 })); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.02; fl.receiveShadow = true; g.add(fl);
  const wm = groundMat('red_laterite_soil_stones', 1, { tint: 0xc0a58a }); for (const t of [wm.map, wm.normalMap, wm.roughnessMap]) t.repeat.set(4, 0.6);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.2, 0.28), wm); wall.position.set(0, 0.6, 3.35); wall.castShadow = wall.receiveShadow = true; g.add(wall);
  const sm = groundMat('stone_wall', 1, { tint: 0x9a948c }); const tr = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.45, 0.6), sm); tr.position.set(0, 0.23, 2.75); tr.castShadow = tr.receiveShadow = true; g.add(tr);
  const fodder = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.05, 0.45), new THREE.MeshStandardMaterial({ color: 0x8a7a3a, roughness: 1 })); fodder.position.set(0, 0.44, 2.75); g.add(fodder);
  const sc = strawCard({ seed: 9, hue: 42, green: 0.1 });
  g.add(scatterCards(sc, 160, (rr) => { const x = 3.0 + rr() * 1.6, z = -2.6 + rr() * 2.2; return [x, 0, z, 0.22 + rr() * 0.25]; }, { seed: 41, planes: 3, tint: 0xb8a890 }));
  g.add(scatterCards(sc, 90, (rr) => { const x = -4.4 + rr() * 8.8, z = 2.2 + rr() * 0.8; return [x, 0, z, 0.15 + rr() * 0.15]; }, { seed: 42, planes: 3, tint: 0xb8a890 }));
  const pile = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9c8248, roughness: 1 })); pile.scale.set(0.9, 0.7, 1.2); pile.position.set(3.8, 0, -1.5); pile.castShadow = true; g.add(pile);
  // bulb on a wire from the ridge
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.9, 4), new THREE.MeshBasicMaterial({ color: 0x111111 })); wire.position.set(0, RID - 0.55, 0); g.add(wire);
  const bulb = new THREE.PointLight(0xffb060, 42, 24, 1.6); bulb.position.set(0, RID - 1.05, 0); g.add(bulb);
  const bm = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false })); bm.position.copy(bulb.position); g.add(bm);
  const bg = glow(0xffc070, 1.2, 0.9); bg.position.copy(bulb.position); g.add(bg);
  return g;
}

// ---------------- NIGHT: highway, cattle shed ----------------
export function buildNight() {
  const scene = newScene({ env: 0.1, bg: 0x060b18, fog: [0x0a1226, 40, 260] });
  makeSky(scene, { top: 0x02040d, mid: 0x0b1630, bottom: 0x1a2748, clouds: 0, seed: 4 });
  const hemi = new THREE.HemisphereLight(0x4f70b0, 0x0a0e18, 0.9); scene.add(hemi);
  const moonL = new THREE.DirectionalLight(0xa9c0ff, 1.7); moonL.position.set(-60, 80, -40); moonL.castShadow = true; moonL.shadow.mapSize.set(2048, 2048); Object.assign(moonL.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 400 }); scene.add(moonL, moonL.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), std(0x1b2216, { roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // highway along X at z=0
  const road = box(400, 0.05, 9, std(0x1e1f22, { roughness: 0.85 }), { cast: false }); road.position.set(0, 0.03, 0); scene.add(road);
  for (let x = -200; x < 200; x += 8) { const d = box(3.5, 0.02, 0.2, new THREE.MeshBasicMaterial({ color: 0xbfbfa8 })); d.position.set(x, 0.07, 0); scene.add(d); }
  for (const s of [-1, 1]) { const e = box(400, 0.02, 0.15, new THREE.MeshBasicMaterial({ color: 0xd8d2a0 })); e.position.set(0, 0.07, s * 4.3); scene.add(e); }
  const r = rng(5);
  scene.add(trees(700, (rr) => { const x = (rr() - 0.5) * 400; const z0 = Math.abs(x) < 45 ? 28 : 10; const z = (rr() < 0.5 ? -1 : 1) * (z0 + rr() * (80 - z0)); return [x, 0, z]; }, 4, 0xb0bccc));
  // stopped trucks with headlights (both sides of the crossing)
  const trucks = []; const tm = [0xd2502a, 0x2a6fd2, 0xe0b030];
  for (const [x, z, dir] of [[-22, -2.2, 1], [26, 2.2, -1]]) {
    const t = new THREE.Group();
    if (hasProp('truck')) { const m = prop('truck', { len: 7.2, yaw: -Math.PI / 2, tint: trucks.length ? 0xffffff : 0xc8d8ff }); m.position.z = 1.4 - 3.6; t.add(m); } // TATA lorry, front at +Z
    else { t.add(box(2.4, 2.6, 2.4, std(tm[trucks.length % 3], { roughness: 0.5 })).translateY(1.8)); const bed = box(2.5, 3.0, 6.5, std(0x4b4b52)); bed.position.set(0, 2.1, -4.6); t.add(bed);
      for (const zz of [0.5, -3, -6]) for (const xx of [-1.1, 1.1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 16), std(0x111111)); w.rotation.z = Math.PI / 2; w.position.set(xx, 0.55, zz); t.add(w); } }
    for (const xx of [-0.8, 0.8]) { const h = glow(0xfff1c8, 2.6, 0.95); h.position.set(xx, 0.95, 1.45); t.add(h); }
    const sl = new THREE.SpotLight(0xfff0cc, 140, 70, 0.42, 0.5, 1.6); sl.position.set(0, 1.3, 1.3); const tg = new THREE.Object3D(); tg.position.set(0, 0, 30); t.add(sl, tg); sl.target = tg; sl.castShadow = true;
    t.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; t.position.set(x, 0, z); scene.add(t); trucks.push(t);
  }
  // cattle shed (thatched) at x 0, z 120; field around
  const shed = buildShed();
  shed.position.set(0, 0, 120); scene.add(shed);
  // farmer's house nearby
  const house = hut(r, 0xd8d0c2, 0x7a3a24, 'shed'); house.position.set(-16, 0, 128); house.rotation.y = Math.PI / 2; scene.add(house);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.8), new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false })); win.position.set(-13.4, 1.6, 129); win.rotation.y = Math.PI / 2; scene.add(win);
  // torch (spot) carried by the farmer — positioned per frame
  const torch = new THREE.SpotLight(0xfff2d0, 0, 40, 0.3, 0.5, 1.4); const torchT = new THREE.Object3D(); scene.add(torch, torchT); torch.target = torchT; torch.castShadow = true;
  const torchM = prop('torch', { len: 0.26 }); if (torchM.children[0]) torchM.children[0].position.y -= 0.033; torchM.visible = false; scene.add(torchM); // lens at +Z: lookAt aims it
  const jeep = makeJeep(); jeep.position.set(60, 0, 128); jeep.rotation.y = -Math.PI / 2; scene.add(jeep);
  const eyes = []; for (const s of [-1, 1]) { const e = glow(0xd8ff7a, 0.22, 0); scene.add(e); eyes.push(e); }
  return { scene, moonL, trucks, shed, torch, torchT, torchM, jeep, eyes, hemi };
}
