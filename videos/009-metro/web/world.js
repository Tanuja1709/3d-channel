// Hyderabad arterial road + metro viaduct construction world. Road runs along z. Units: metres.
import { THREE, clamp, lerp, rng, noise, std, mesh, box, softTexture, makeSky } from './lib.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const SPAN = 30, NSEG = 10, SEGL = SPAN / NSEG;
export const PIER_H = 10.2, CAP_H = 2.2, CAP_TOP = 0.25 + PIER_H + CAP_H, DECK_D = 2.0, DECK_TOP = CAP_TOP + DECK_D;
export const PIERS = []; for (let i = -10; i <= 10; i++) PIERS.push(i * SPAN);
export const I0 = PIERS.indexOf(0);

function canvasTex(w, h, paint, rep = [1, 1], srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
}
export const GHOST = new THREE.MeshBasicMaterial({ color: 0x7cc8ff, transparent: true, opacity: 0.35, depthWrite: false });
export const GHOST_EDGE = new THREE.LineBasicMaterial({ color: 0x1677e6, transparent: true, opacity: 1 });
export function ghostOf(geo) { const m = new THREE.Mesh(geo, GHOST.clone()); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), GHOST_EDGE.clone())); m.renderOrder = 5; return m; }
export function ghostFade(g, a) { g.visible = a > 0.01; g.material.opacity = 0.35 * a; g.children[0].material.opacity = a; }

// ---------- textures ----------
const roadTex = () => canvasTex(512, 1024, (g, w, h) => {
  g.fillStyle = '#4a4b4e'; g.fillRect(0, 0, w, h); const r = rng(2);
  for (let i = 0; i < 9000; i++) { const v = 60 + r() * 50; g.fillStyle = `rgba(${v},${v},${v + 3},0.5)`; g.fillRect(r() * w, r() * h, 2, 2); }
  g.fillStyle = 'rgba(235,235,225,0.9)'; for (const x of [w / 3, 2 * w / 3]) for (let y = 0; y < h; y += 256) g.fillRect(x - 4, y, 8, 140);
  g.fillStyle = 'rgba(240,240,230,0.9)'; g.fillRect(6, 0, 8, h); g.fillRect(w - 14, 0, 8, h);
}, [1, 30]);
const kerbTex = () => canvasTex(256, 64, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#1b1b1b' : '#f2c21b'; g.fillRect(i * 64, 0, 64, h); } }, [60, 1]);
const paveTex = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8f887d'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } }, [2, 100]);
const concreteTex = (base = '#c9c5bd', seed = 4) => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(seed);
  for (let i = 0; i < 4000; i++) { const v = r(); g.fillStyle = `rgba(${v < 0.5 ? '90,88,84' : '235,232,225'},${0.08 * r()})`; const s = 2 + r() * 10; g.fillRect(r() * w, r() * h, s, s); }
});
function facadeTex(seed, col) {
  const r = rng(seed);
  return canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    const fl = 10 + Math.floor(r() * 4), fh = (h - 120) / fl, nw = 3 + Math.floor(r() * 3), ww = w / nw;
    for (let f = 0; f < fl; f++) for (let k = 0; k < nw; k++) {
      const x = k * ww + ww * 0.18, y = f * fh + fh * 0.22;
      g.fillStyle = r() < 0.3 ? '#3a4a5a' : '#25313d'; g.fillRect(x, y, ww * 0.64, fh * 0.55);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, y, ww * 0.64, fh * 0.12);
      if (r() < 0.5) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - 6, y + fh * 0.6, ww * 0.64 + 12, 8); g.fillStyle = '#d9d4c8'; g.fillRect(x - 6, y + fh * 0.55, ww * 0.64 + 12, 6); }
      if (r() < 0.25) { g.fillStyle = ['#c0392b', '#2e86c1', '#f39c12', '#27ae60', '#8e44ad'][Math.floor(r() * 5)]; g.fillRect(x + 4, y + fh * 0.5, ww * 0.25, fh * 0.08); }
    }
    // ground floor shops with signboards
    const sy = h - 120; g.fillStyle = '#2a2622'; g.fillRect(0, sy + 40, w, 80);
    for (let k = 0; k < 3; k++) {
      const c = ['#d32f2f', '#1565c0', '#2e7d32', '#f9a825', '#6a1b9a', '#ef6c00', '#00838f'][Math.floor(r() * 7)];
      g.fillStyle = c; g.fillRect(k * w / 3 + 6, sy, w / 3 - 12, 40);
      g.fillStyle = 'rgba(255,255,255,0.92)'; for (let j = 0; j < 5; j++) g.fillRect(k * w / 3 + 20 + j * 26, sy + 12, 18, 16);
      g.fillStyle = 'rgba(255,230,180,0.5)'; g.fillRect(k * w / 3 + 12, sy + 50, w / 3 - 24, 60);
    }
  });
}
const adTex = (seed) => canvasTex(256, 512, (g, w, h) => {
  const r = rng(seed); const c1 = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00acc1'][Math.floor(r() * 6)];
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c1); gr.addColorStop(1, '#202020'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; g.fillRect(30, 60, w - 60, 40); g.fillRect(30, 120, w - 120, 22);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(w / 2, 300, 80, 0, 7); g.fill();
});

// ---------- vehicles ----------
const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 16); wheelGeo.rotateZ(Math.PI / 2);
const tyre = std(0x111111, { roughness: 0.8 });
const glassM = new THREE.MeshStandardMaterial({ color: 0x1d2630, roughness: 0.1, metalness: 0.5 });
const headM = new THREE.MeshBasicMaterial({ color: 0xfff6d8 }), tailM = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
function car(color) {
  const g = new THREE.Group();
  const b = mesh(new RoundedBoxGeometry(1.8, 0.7, 4.2, 3, 0.18), new THREE.MeshPhysicalMaterial({ color, metalness: 0.6, roughness: 0.35, clearcoat: 1 })); b.position.y = 0.62; g.add(b);
  const c = mesh(new RoundedBoxGeometry(1.6, 0.6, 2.2, 3, 0.2), glassM); c.position.set(0, 1.18, -0.2); g.add(c);
  for (const [x, z] of [[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]]) { const w = mesh(wheelGeo, tyre); w.position.set(x, 0.33, z); g.add(w); }
  for (const x of [-0.6, 0.6]) { const h = mesh(new THREE.BoxGeometry(0.35, 0.12, 0.05), headM); h.position.set(x, 0.7, 2.1); g.add(h); const tl = mesh(new THREE.BoxGeometry(0.35, 0.12, 0.05), tailM); tl.position.set(x, 0.72, -2.1); g.add(tl); }
  return g;
}
function auto() {
  const g = new THREE.Group(); const y = std(0xf2c400, { roughness: 0.5 }), gr = std(0x1f7a3a, { roughness: 0.5 });
  const body = mesh(new RoundedBoxGeometry(1.3, 0.8, 2.6, 3, 0.2), gr); body.position.y = 0.7; g.add(body);
  const roof = mesh(new RoundedBoxGeometry(1.35, 0.12, 2.2, 2, 0.05), y); roof.position.set(0, 1.75, -0.1); g.add(roof);
  const can = mesh(new THREE.BoxGeometry(1.32, 0.75, 1.6), y); can.position.set(0, 1.35, -0.4); g.add(can);
  const ws = mesh(new THREE.BoxGeometry(1.1, 0.6, 0.05), glassM); ws.position.set(0, 1.35, 0.95); ws.rotation.x = -0.25; g.add(ws);
  for (const [x, z] of [[0, 1.05], [-0.6, -0.8], [0.6, -0.8]]) { const w = mesh(wheelGeo, tyre); w.scale.setScalar(0.75); w.position.set(x, 0.25, z); g.add(w); }
  const h = mesh(new THREE.BoxGeometry(0.25, 0.15, 0.05), headM); h.position.set(0, 0.9, 1.31); g.add(h);
  return g;
}
function bus() {
  const g = new THREE.Group();
  const b = mesh(new RoundedBoxGeometry(2.5, 2.9, 11, 3, 0.25), new THREE.MeshStandardMaterial({ map: canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#f1e9d6'; c.fillRect(0, 0, w, h); c.fillStyle = '#b71c1c'; c.fillRect(0, h * 0.62, w, h * 0.38); c.fillStyle = '#26313a'; for (let i = 0; i < 9; i++) c.fillRect(10 + i * 56, h * 0.18, 46, h * 0.36); }), roughness: 0.5 }));
  b.position.y = 1.75; g.add(b);
  for (const [x, z] of [[-1.15, 3.6], [1.15, 3.6], [-1.15, -3.4], [1.15, -3.4]]) { const w = mesh(wheelGeo, tyre); w.scale.setScalar(1.5); w.position.set(x, 0.5, z); g.add(w); }
  return g;
}
export function truckWithSegment(segGeo, segMat) {
  const g = new THREE.Group();
  const cab = mesh(new RoundedBoxGeometry(2.5, 2.6, 2.6, 3, 0.2), std(0xe6a019, { roughness: 0.5 })); cab.position.set(0, 1.9, 7.2); g.add(cab);
  const ws = mesh(new THREE.BoxGeometry(2.2, 1.0, 0.05), glassM); ws.position.set(0, 2.5, 8.52); g.add(ws);
  const bed = mesh(new THREE.BoxGeometry(2.6, 0.35, 12), std(0x2d3238, { metalness: 0.6, roughness: 0.5 })); bed.position.set(0, 1.25, 0); g.add(bed);
  for (const z of [7.0, -2.5, -3.7, -4.9]) for (const x of [-1.1, 1.1]) { const w = mesh(wheelGeo, tyre); w.scale.setScalar(1.6); w.position.set(x, 0.53, z); g.add(w); }
  for (const x of [-0.8, 0.8]) { const h = mesh(new THREE.BoxGeometry(0.4, 0.2, 0.05), headM); h.position.set(x, 1.3, 8.52); g.add(h); }
  const seg = mesh(segGeo, segMat); seg.rotation.y = Math.PI / 2; seg.position.set(0, 1.42, 0); g.add(seg);
  const beams = []; for (const s of [-1, 1]) { const L = new THREE.SpotLight(0xfff1d0, 0, 60, 0.45, 0.6, 1.2); L.position.set(s * 0.8, 1.4, 8.6); L.target.position.set(s * 0.8, 0, 30); g.add(L, L.target); beams.push(L); }
  g.userData = { seg, beams };
  return g;
}

// ---------- metro pieces ----------
function capGeo() {
  const s = new THREE.Shape(); s.moveTo(-1.3, 0); s.lineTo(1.3, 0); s.lineTo(4.6, CAP_H - 0.6); s.lineTo(4.6, CAP_H); s.lineTo(-4.6, CAP_H); s.lineTo(-4.6, CAP_H - 0.6); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.6, bevelEnabled: false }); g.translate(0, 0, -1.3); return g;
}
export function segGeo(len = SEGL - 0.06) {
  const s = new THREE.Shape(); s.moveTo(-4.3, 0); s.lineTo(4.3, 0); s.lineTo(4.3, -0.28); s.lineTo(2.5, -0.5); s.lineTo(1.75, -DECK_D); s.lineTo(-1.75, -DECK_D); s.lineTo(-2.5, -0.5); s.lineTo(-4.3, -0.28); s.closePath();
  const hole = new THREE.Path(); hole.moveTo(-1.9, -0.35); hole.lineTo(1.9, -0.35); hole.lineTo(1.4, -DECK_D + 0.25); hole.lineTo(-1.4, -DECK_D + 0.25); hole.closePath(); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, DECK_D, -len / 2); g.computeVertexNormals(); return g;
}
function parapetGeo(len) { const a = new THREE.BoxGeometry(0.22, 1.05, len); a.translate(4.15, DECK_D + 0.52, 0); const b = a.clone(); b.translate(-8.3, 0, 0); return mergeGeometries([a, b]); }
function trackGeo(len) {
  const parts = [];
  for (const tx of [-1.9, 1.9]) { const bed = new THREE.BoxGeometry(2.4, 0.25, len); bed.translate(tx, DECK_D + 0.12, 0); parts.push(bed); }
  return mergeGeometries(parts);
}
function railGeo(len) { const parts = []; for (const tx of [-1.9, 1.9]) for (const r of [-0.72, 0.72]) { const g = new THREE.BoxGeometry(0.08, 0.16, len); g.translate(tx + r, DECK_D + 0.33, 0); parts.push(g); } return mergeGeometries(parts); }

function launchingGirder() {
  const g = new THREE.Group(); const red = std(0xd8452b, { metalness: 0.5, roughness: 0.45 }), steel = std(0x3b4046, { metalness: 0.7, roughness: 0.4 });
  const L = 2.3 * SPAN;
  for (const x of [-2.6, 2.6]) {
    const top = mesh(new THREE.BoxGeometry(0.5, 0.35, L), red); top.position.set(x, 3.2, 0); g.add(top);
    const bot = mesh(new THREE.BoxGeometry(0.5, 0.35, L), red); bot.position.set(x, 0.6, 0); g.add(bot);
    const nb = 46; const dg = new THREE.BoxGeometry(0.16, 3.6, 0.16);
    const im = new THREE.InstancedMesh(dg, red, nb * 2); const o = new THREE.Object3D();
    for (let i = 0; i < nb; i++) { const z = -L / 2 + (i + 0.5) * L / nb; o.position.set(x, 1.9, z); o.rotation.set((i % 2 ? 1 : -1) * 0.68, 0, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); o.rotation.set(0, 0, 0); o.scale.set(1, 0.72, 1); o.position.set(x, 1.9, z - L / nb / 2); o.updateMatrix(); im.setMatrixAt(nb + i, o.matrix); o.scale.set(1, 1, 1); }
    im.castShadow = true; g.add(im);
  }
  for (let i = 0; i < 12; i++) { const t = mesh(new THREE.BoxGeometry(5.7, 0.2, 0.2), red); t.position.set(0, 3.2, -L / 2 + (i + 0.5) * L / 12); g.add(t); }
  const legs = [];
  for (const z of [-SPAN / 2, SPAN / 2, L / 2 - 1.5]) { const leg = new THREE.Group(); for (const x of [-2.6, 2.6]) { const p = mesh(new THREE.BoxGeometry(0.45, 4.6, 0.45), steel); p.position.set(x, -1.7, 0); leg.add(p); } const sh = mesh(new THREE.BoxGeometry(6.2, 0.4, 1.0), steel); sh.position.y = -3.8; leg.add(sh); leg.position.z = z; g.add(leg); legs.push(leg); }
  const trolley = new THREE.Group(); g.add(trolley);
  const tb = mesh(new THREE.BoxGeometry(6.4, 0.6, 2.2), std(0xf2c21b, { metalness: 0.4, roughness: 0.5 })); tb.position.y = 3.7; trolley.add(tb);
  const winch = mesh(new THREE.CylinderGeometry(0.4, 0.4, 2.4, 16), steel); winch.rotation.z = Math.PI / 2; winch.position.y = 4.3; trolley.add(winch);
  const cableM = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8, roughness: 0.3 });
  const cables = []; for (const x of [-1.2, 1.2]) for (const z of [-0.6, 0.6]) { const c = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), cableM, { cast: false }); c.position.set(x, 0, z); trolley.add(c); cables.push(c); }
  const lifter = mesh(new THREE.BoxGeometry(4.0, 0.3, 1.6), steel); trolley.add(lifter);
  const lights = []; for (const z of [-L / 2 + 4, 0, L / 2 - 4]) { const s = new THREE.SpotLight(0xfff3d6, 0, 70, 0.9, 0.5, 1.1); s.position.set(0, 3.6, z); s.target.position.set(0, -20, z); g.add(s, s.target); lights.push(s); const lamp = mesh(new THREE.BoxGeometry(0.6, 0.3, 0.6), new THREE.MeshBasicMaterial({ color: 0xfff6dd })); lamp.position.set(0, 3.0, z); g.add(lamp); }
  g.userData = { L, trolley, cables, lifter, lights };
  // hanger bars for suspended segments (set per frame)
  return g;
}

export function metroTrain() {
  const g = new THREE.Group();
  const bodyT = canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = '#f4f6f7'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d4fa3'; c.fillRect(0, h * 0.72, w, h * 0.1); c.fillStyle = '#e8483b'; c.fillRect(0, h * 0.82, w, h * 0.05);
    c.fillStyle = '#1e2a35'; for (let i = 0; i < 8; i++) c.fillRect(40 + i * 122, h * 0.2, 96, h * 0.4); c.fillStyle = '#9aa3ab'; for (const x of [210, 520, 830]) c.fillRect(x, h * 0.15, 6, h * 0.75);
  });
  const mat = new THREE.MeshPhysicalMaterial({ map: bodyT, roughness: 0.3, metalness: 0.2, clearcoat: 0.6 });
  for (let k = 0; k < 3; k++) {
    const c = mesh(new RoundedBoxGeometry(2.9, 3.6, 21.5, 4, 0.45), mat); c.position.set(0, 2.2, k * 22.2); g.add(c);
    for (const z of [-7, 7]) for (const x of [-0.72, 0.72]) { const w = mesh(wheelGeo, tyre); w.scale.setScalar(1.2); w.position.set(x, 0.4, k * 22.2 + z); g.add(w); }
  }
  const nose = mesh(new THREE.SphereGeometry(1.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat); nose.rotation.x = Math.PI / 2; nose.scale.set(0.97, 0.45, 1.2); nose.position.set(0, 2.2, 2 * 22.2 + 10.75); g.add(nose);
  const hl = mesh(new THREE.BoxGeometry(2.2, 0.15, 0.05), headM); hl.position.set(0, 1.2, 2 * 22.2 + 10.8); g.add(hl);
  return g;
}

function gantryCrane() {
  const g = new THREE.Group(); const y = std(0xf2c21b, { metalness: 0.5, roughness: 0.45 });
  for (const x of [-8, 8]) for (const z of [-2, 2]) { const l = mesh(new THREE.BoxGeometry(0.5, 9, 0.5), y); l.position.set(x, 4.5, z); g.add(l); }
  for (const z of [-2, 2]) { const b = mesh(new THREE.BoxGeometry(17, 0.9, 0.6), y); b.position.set(0, 9.2, z); g.add(b); }
  const hook = mesh(new THREE.BoxGeometry(2, 0.6, 4.6), std(0x333333)); hook.position.set(0, 8.4, 0); g.add(hook);
  return g;
}

// ---------- build ----------
export function buildWorld(scene) {
  const W = {};
  const sky = makeSky(scene, { seed: 5, clouds: 18, radius: 1500 }); W.sky = sky;
  const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x6f6048, 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.0); sun.position.set(-60, 90, 40); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(sun); scene.add(sun.target);
  W.hemi = hemi; W.sun = sun;
  // ground and road
  const ground = mesh(new THREE.PlaneGeometry(1400, 1400), std(0x9c937f, { roughness: 1 }), { cast: false }); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; scene.add(ground);
  const road = mesh(new THREE.PlaneGeometry(24, 480), new THREE.MeshStandardMaterial({ map: roadTex(), roughness: 0.85 }), { cast: false });
  road.material.map.repeat.set(1, 18); road.rotation.x = -Math.PI / 2; road.position.y = 0.01; scene.add(road);
  const kerbM = new THREE.MeshStandardMaterial({ map: kerbTex(), roughness: 0.6 }); kerbM.map.repeat.set(120, 1);
  const med = mesh(new THREE.BoxGeometry(2.2, 0.28, 480), [kerbM, kerbM, std(0x6f6a5e), std(0x6f6a5e), kerbM, kerbM]); med.position.y = 0.14; scene.add(med);
  W.median = med;
  const pave = new THREE.MeshStandardMaterial({ map: paveTex(), roughness: 0.8 });
  for (const s of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(4, 0.22, 480), pave); p.position.set(s * 14, 0.11, 0); scene.add(p); const k = mesh(new THREE.BoxGeometry(0.25, 0.3, 480), kerbM); k.position.set(s * 12.1, 0.15, 0); scene.add(k); }
  // buildings
  const r = rng(11); const cols = ['#efe3c8', '#f3efe6', '#e8d3b0', '#cfdde6', '#f0c9a8', '#e6e0d2', '#d9e4cf', '#f5e7b8'];
  for (const s of [-1, 1]) {
    let z = -240;
    while (z < 240) {
      const w = 9 + r() * 10, d = 12 + r() * 6, h = 9 + r() * 28; const tx = facadeTex(Math.floor(r() * 1e6), cols[Math.floor(r() * cols.length)]);
      tx.repeat.set(1, 1);
      const side = std(new THREE.Color(cols[Math.floor(r() * cols.length)]).getHex(), { roughness: 0.9 });
      const face = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.85 });
      const mats = s > 0 ? [side, side, side, side, side, side] : [side, side, side, side, side, side];
      if (s > 0) mats[1] = face; else mats[0] = face; // face toward road (-x for right side buildings)
      const b = mesh(new THREE.BoxGeometry(d, h, w - 0.6), mats); b.position.set(s * (16.2 + d / 2), h / 2, z + w / 2); scene.add(b);
      if (r() < 0.35) { const hd = mesh(new THREE.BoxGeometry(0.3, 4, 9), new THREE.MeshStandardMaterial({ map: adTex(Math.floor(r() * 99)), roughness: 0.6 })); hd.material.map.rotation = 0; hd.position.set(s * (16.5), h + 2.6, z + w / 2); scene.add(hd); }
      z += w;
    }
  }
  // distant skyline
  const sk = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std(0xc9cdd2, { roughness: 1 }), 260); const o = new THREE.Object3D();
  for (let i = 0; i < 260; i++) { const a = r() * Math.PI * 2, d = 120 + r() * 260; const h = 8 + r() * 45; o.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d); if (Math.abs(o.position.x) < 45) o.position.x += Math.sign(o.position.x || 1) * 50; if (Math.hypot(o.position.x - 320, o.position.z) < 120) o.position.y = -500; o.scale.set(10 + r() * 18, h, 10 + r() * 18); o.updateMatrix(); sk.setMatrixAt(i, o.matrix); sk.setColorAt(i, new THREE.Color().setHSL(0.08 + r() * 0.05, 0.15, 0.7 + r() * 0.15)); }
  scene.add(sk);
  // trees on footpath
  const tg = new THREE.IcosahedronGeometry(1, 1); const trees = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), 40);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.2, 3, 8), std(0x5a4030), 40);
  for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1; let z = -230 + (i >> 1) * 23 + r() * 6; if (z > -10 && z < 26) z += 40; o.scale.set(2.2, 2.0, 2.2); o.position.set(s * 14.6, 4.4, z); o.updateMatrix(); trees.setMatrixAt(i, o.matrix); trees.setColorAt(i, new THREE.Color().setHSL(0.27 + r() * 0.06, 0.45, 0.25 + r() * 0.08)); o.scale.set(1, 1, 1); o.position.set(s * 14.6, 1.5, z); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix); }
  trees.castShadow = trunks.castShadow = true; scene.add(trees, trunks);
  // street lights (sodium) along footpath edge
  const poleM = std(0x7d8187, { metalness: 0.7, roughness: 0.4 }); const lampM = new THREE.MeshBasicMaterial({ color: 0x664422 }); W.lampM = lampM;
  W.streetLights = [];
  for (let i = -8; i <= 8; i++) for (const s of [-1, 1]) {
    const z = i * 28 + 8 * s; const p = mesh(new THREE.CylinderGeometry(0.1, 0.14, 9, 8), poleM); p.position.set(s * 12.6, 4.5, z); scene.add(p);
    const arm = mesh(new THREE.BoxGeometry(2.4, 0.1, 0.1), poleM); arm.position.set(s * 11.5, 8.95, z); scene.add(arm);
    const l = mesh(new THREE.BoxGeometry(0.7, 0.18, 0.35), lampM); l.position.set(s * 10.4, 8.85, z); scene.add(l);
    if (Math.abs(i) <= 2) { const pl = new THREE.PointLight(0xffa64d, 0, 26, 1.6); pl.position.set(s * 10.4, 8.6, z); scene.add(pl); W.streetLights.push(pl); }
  }
  // barricades around median work zone (blue sheets with white band)
  const barT = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#1c4e9a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f5f5f5'; g.fillRect(0, h * 0.4, w, h * 0.2); g.fillStyle = '#e53935'; g.fillRect(0, h * 0.9, w, h * 0.1); }, [40, 1]);
  const barM = new THREE.MeshStandardMaterial({ map: barT, roughness: 0.6, side: THREE.DoubleSide });
  const bars = new THREE.Group(); for (const s of [-1, 1]) { const b = mesh(new THREE.PlaneGeometry(240, 2.2), barM); b.rotation.y = s * Math.PI / 2; b.position.set(s * 3.2, 1.1, 0); bars.add(b); } scene.add(bars); W.barricades = bars;

  // piers + caps
  const concrete = new THREE.MeshStandardMaterial({ map: concreteTex(), roughness: 0.9 }); W.concrete = concrete;
  const deckM = new THREE.MeshStandardMaterial({ map: concreteTex('#cdc9c0', 8), roughness: 0.85 }); W.deckM = deckM;
  const pierGeo = new THREE.CylinderGeometry(0.95, 0.95, PIER_H, 32); pierGeo.translate(0, 0.25 + PIER_H / 2, 0);
  const cg = capGeo(); cg.translate(0, 0.25 + PIER_H, 0);
  W.piers = PIERS.map((z, i) => {
    const g = new THREE.Group(); g.position.z = z; scene.add(g);
    const p = mesh(pierGeo, concrete); g.add(p); const c = mesh(cg, concrete); g.add(c);
    // pillar ad wrap on some pillars
    if (i % 2 === 0) { const ad = mesh(new THREE.CylinderGeometry(0.965, 0.965, 4.2, 32, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ map: adTex(i * 7 + 3), roughness: 0.6 })); ad.position.y = 4.0; g.add(ad); }
    const gp = ghostOf(pierGeo), gc = ghostOf(cg); g.add(gp, gc); gp.visible = gc.visible = false;
    return { g, p, c, gp, gc, z };
  });
  // segments per span (span k between PIERS[k] and PIERS[k+1])
  const sg = segGeo(); W.segGeo = sg;
  const segEdge = new THREE.EdgesGeometry(sg, 30);
  W.spans = [];
  for (let k = 0; k < PIERS.length - 1; k++) {
    const grp = new THREE.Group(); grp.position.set(0, CAP_TOP, PIERS[k]); scene.add(grp);
    const segs = [];
    for (let j = 0; j < NSEG; j++) { const m = mesh(sg, deckM); m.position.z = (j + 0.5) * SEGL; grp.add(m); segs.push(m); }
    const par = mesh(parapetGeo(SPAN), concrete); par.position.z = SPAN / 2; grp.add(par);
    const trk = mesh(trackGeo(SPAN), std(0x6b6760, { roughness: 1 })); trk.position.z = SPAN / 2; grp.add(trk);
    const rails = mesh(railGeo(SPAN), std(0x8d9196, { metalness: 0.9, roughness: 0.3 })); rails.position.z = SPAN / 2; grp.add(rails);
    W.spans.push({ grp, segs, par, trk, rails });
  }
  // falsework ghost (the naive idea) under span 7..8
  const fw = new THREE.Group(); const fwM = new THREE.MeshBasicMaterial({ color: 0xff5040, transparent: true, opacity: 0.35, depthWrite: false });
  for (let i = 0; i < 9; i++) for (const x of [-10, -6, -2, 2, 6, 10]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, CAP_TOP, 0.25), fwM); p.position.set(x, CAP_TOP / 2, 2 + i * 3.25); fw.add(p); }
  const fdeck = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, SPAN), fwM); fdeck.position.set(0, CAP_TOP - 0.2, SPAN / 2); fw.add(fdeck);
  scene.add(fw); fw.visible = false; W.falsework = fw;
  // launching girder
  const lg = launchingGirder(); scene.add(lg); W.lg = lg;
  // hanging segments helpers: hanger bars
  const hm = std(0x333333, { metalness: 0.7 }); W.hangers = [];
  for (let j = 0; j < NSEG; j++) { const h = new THREE.Group(); for (const x of [-1.6, 1.6]) { const b = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), hm, { cast: false }); b.position.x = x; h.add(b); } scene.add(h); h.visible = false; W.hangers.push(h); }
  // free segment being lifted
  const lifted = mesh(sg, deckM); scene.add(lifted); lifted.visible = false; W.lifted = lifted;
  // post-tension cables (x-ray) along a span
  const ptM = new THREE.MeshBasicMaterial({ color: 0xff8a1c, toneMapped: false });
  const pt = new THREE.Group(); for (const x of [-1.2, -0.6, 0.6, 1.2]) { const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push(V(x, DECK_D - 0.35 - 1.1 * Math.sin(Math.PI * u), u * SPAN)); } const c = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.07, 8), ptM, { cast: false }); pt.add(c); }
  scene.add(pt); pt.visible = false; W.ptCables = pt;
  // truck
  const truck = truckWithSegment(sg, deckM); scene.add(truck); truck.visible = false; W.truck = truck;
  // traffic: 3 lanes each way, left-hand driving (+z traffic on +x side), fixed spacing per lane so nobody overlaps
  const R = rng(5); W.traffic = [];
  const carCols = [0xffffff, 0xd0d3d6, 0x9aa0a6, 0x2b2f36, 0xb3261e, 0x1f4e8c, 0xeeeeee, 0x7a1f1f, 0xc9c2b0];
  const LOOP = 420;
  for (const dir of [1, -1]) for (let lane = 0; lane < 3; lane++) {
    let c = R() * 10, cj = 0; const sp = [9, 11.5, 13.5][lane] + R();
    while (c < LOOP - 12) {
      const kind = lane === 0 && R() < 0.22 ? 'bus' : R() < 0.3 ? 'auto' : 'car';
      const len = kind === 'bus' ? 11 : kind === 'auto' ? 2.6 : 4.2;
      const v = kind === 'bus' ? bus() : kind === 'auto' ? auto() : car(carCols[Math.floor(R() * carCols.length)]);
      v.rotation.y = dir > 0 ? 0 : Math.PI; scene.add(v);
      W.traffic.push({ v, dir, lane, x: dir * (4.6 + lane * 2.9), c: c + len / 2, cj: cj + len / 2, sp, kind });
      c += len + 5 + R() * 16; cj += len + 1.4 + R() * 1.2;
    }
  }
  W.LOOP = LOOP;
  // metro train on right track (x=+1.9)
  const train = metroTrain(); scene.add(train); W.train = train;
  // casting yard at x=320
  const yard = new THREE.Group(); yard.position.set(320, 0, 0); scene.add(yard);
  const yg = mesh(new THREE.PlaneGeometry(120, 160), std(0x8c7a5e, { roughness: 1 }), { cast: false }); yg.rotation.x = -Math.PI / 2; yg.position.y = 0.02; yard.add(yg);
  W.yardSegs = [];
  for (let row = 0; row < 4; row++) for (let j = 0; j < 9; j++) { const m = mesh(sg, deckM); m.position.set(-24 + row * 14, 0.0, -30 + j * (SEGL + 0.4)); yard.add(m); W.yardSegs.push(m); }
  const castBed = mesh(sg, new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.35 })); castBed.position.set(20, 0, 0); yard.add(castBed); W.castNew = castBed;
  const mold = new THREE.Group(); for (const x of [-4.7, 4.7]) { const w = mesh(new THREE.BoxGeometry(0.4, 2.6, SEGL + 0.4), std(0x3a4450, { metalness: 0.7, roughness: 0.4 })); w.position.set(x, 1.0, 0); w.scale.y = 0.77; mold.add(w); } mold.position.set(20, 0, 0); yard.add(mold);
  const old = mesh(sg, deckM); old.position.set(20, 0, -SEGL - 0.03); yard.add(old);
  for (const [x, z, w, d] of [[-30, 60, 30, 18], [30, 62, 24, 16]]) { const shed = mesh(new THREE.BoxGeometry(w, 7, d), std(0xd8d8d0)); shed.position.set(x, 3.5, z); yard.add(shed); const roof = mesh(new THREE.BoxGeometry(w + 1, 0.4, d + 1), std(0x2a6db5, { metalness: 0.4 })); roof.position.set(x, 7.2, z); yard.add(roof); }
  const fence = mesh(new THREE.BoxGeometry(0.1, 2.4, 160), std(0x5b8a4a)); fence.position.set(-58, 1.2, 0); yard.add(fence);
  const crane = gantryCrane(); crane.position.set(20, 0, 2); crane.scale.setScalar(1.2); yard.add(crane);
  W.yard = yard;
  return W;
}

// mode: flow | jam (static queue packed toward z=stop) ; hide(v) optional filter
export function updateTraffic(W, t, { jam = 0, stop = 40, hideZ = null, laneMin = 0 } = {}) {
  for (const c of W.traffic) {
    const flowZ = ((((c.c + c.sp * t) % W.LOOP) + W.LOOP) % W.LOOP) - W.LOOP / 2;
    const z = c.dir > 0 ? flowZ : -flowZ;
    const jz = c.dir > 0 ? stop - c.cj : -stop + c.cj;
    c.v.position.set(c.x, 0.01, lerp(z, jz, jam));
    c.v.visible = c.lane >= laneMin && !(hideZ && hideZ(c.v.position.z));
  }
}

// ---------- extra sets: ramp + depot, ocean + ship, trailer, boom lift, torches ----------
export const RAMP = { z0: -420, z1: PIERS[0] }; // ground at z0, viaduct deck at z1
export const rampY = (z) => z >= RAMP.z1 ? DECK_TOP : z <= RAMP.z0 ? 0 : DECK_TOP * (z - RAMP.z0) / (RAMP.z1 - RAMP.z0);
export function buildExtras(scene, W) {
  const E = {};
  const conc = W.concrete;
  // ramp from depot (ground) up to the first viaduct pier
  const L = RAMP.z1 - RAMP.z0, th = Math.atan2(DECK_TOP, L), len = Math.hypot(L, DECK_TOP);
  const ramp = new THREE.Group(); scene.add(ramp); E.ramp = ramp;
  const deck = mesh(new THREE.BoxGeometry(8.6, 1.2, len), W.deckM); deck.rotation.x = -th; deck.position.set(0, DECK_TOP / 2 - 0.6, (RAMP.z0 + RAMP.z1) / 2); ramp.add(deck);
  for (const x of [-4.15, 4.15]) { const p = mesh(new THREE.BoxGeometry(0.22, 1.0, len), conc); p.rotation.x = -th; p.position.set(x, DECK_TOP / 2 + 0.5, (RAMP.z0 + RAMP.z1) / 2); ramp.add(p); }
  for (const tx of [-1.9, 1.9]) for (const r of [-0.72, 0.72]) { const g = mesh(new THREE.BoxGeometry(0.08, 0.16, len), std(0x8d9196, { metalness: 0.9, roughness: 0.3 })); g.rotation.x = -th; g.position.set(tx + r, DECK_TOP / 2 + 0.08, (RAMP.z0 + RAMP.z1) / 2); ramp.add(g); }
  for (let z = RAMP.z0 + 30; z < RAMP.z1 - 5; z += 20) { const h = rampY(z) - 1.2; const p = mesh(new THREE.CylinderGeometry(0.75, 0.75, h, 24), conc); p.position.set(0, h / 2, z); ramp.add(p); }
  const rampGlow = new THREE.Mesh(new THREE.BoxGeometry(9.0, 1.3, len), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  rampGlow.rotation.x = -th; rampGlow.position.copy(deck.position); ramp.add(rampGlow); E.rampGlow = rampGlow;
  // depot at ground beyond the ramp
  const dep = new THREE.Group(); scene.add(dep); E.depot = dep;
  const dg = mesh(new THREE.PlaneGeometry(160, 200), std(0x9a917f, { roughness: 1 }), { cast: false }); dg.rotation.x = -Math.PI / 2; dg.position.set(10, 0.03, -520); dep.add(dg);
  const railM = std(0x8d9196, { metalness: 0.9, roughness: 0.3 }), sleeperM = std(0x6b6258);
  for (const tx of [0, -9, -15, -21, 9]) { for (const r of [-0.72, 0.72]) { const g = mesh(new THREE.BoxGeometry(0.08, 0.16, 170), railM); g.position.set(tx + r, 0.11, -505); dep.add(g); } const bed = mesh(new THREE.BoxGeometry(2.6, 0.06, 170), sleeperM, { cast: false }); bed.position.set(tx, 0.04, -505); dep.add(bed); }
  const shed = new THREE.Group(); dep.add(shed); shed.position.set(-15, 0, -540);
  const shM = std(0xe6e1d6), roofM = std(0x2a6db5, { metalness: 0.4, roughness: 0.5 });
  for (const x of [-11, 11]) { const wl = mesh(new THREE.BoxGeometry(0.5, 11, 90), shM); wl.position.set(x, 5.5, 0); shed.add(wl); }
  const back = mesh(new THREE.BoxGeometry(22.5, 11, 0.5), shM); back.position.set(0, 5.5, -45); shed.add(back);
  for (const s of [-1, 1]) { const rf = mesh(new THREE.BoxGeometry(12.5, 0.4, 92), roofM); rf.position.set(s * 5.8, 12.0, 0); rf.rotation.z = -s * 0.18; shed.add(rf); }
  const sign = mesh(new THREE.BoxGeometry(14, 2.2, 0.3), new THREE.MeshStandardMaterial({ map: canvasTex(512, 80, (g, w, h) => { g.fillStyle = '#1d4fa3'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 46px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('UPPAL DEPOT', w / 2, h / 2 + 2); }), roughness: 0.6 }));
  sign.position.set(0, 13.2, 45.3); shed.add(sign);
  E.parked = [];
  for (const tx of [-9, -21]) { const t = metroTrain(); t.position.set(tx, 0.42 - 0.0, -560); dep.add(t); E.parked.push(t); }
  const wall = mesh(new THREE.BoxGeometry(0.4, 2.6, 200), std(0xc9b89a)); wall.position.set(-50, 1.3, -520); dep.add(wall);
  const road2 = mesh(new THREE.PlaneGeometry(220, 9), new THREE.MeshStandardMaterial({ color: 0x4a4b4e, roughness: 0.85 }), { cast: false }); road2.rotation.x = -Math.PI / 2; road2.position.set(110, 0.04, -470); dep.add(road2);
  // trailer carrying one coach
  const tr = new THREE.Group(); scene.add(tr); E.trailer = tr;
  const cab = mesh(new RoundedBoxGeometry(2.6, 2.8, 3.0, 3, 0.2), std(0x2e7d32, { roughness: 0.5 })); cab.position.set(0, 2.0, 13.4); tr.add(cab);
  const ws = mesh(new THREE.BoxGeometry(2.3, 1.0, 0.05), glassM); ws.position.set(0, 2.7, 14.92); tr.add(ws);
  const bed = mesh(new THREE.BoxGeometry(3.0, 0.4, 24), std(0x2d3238, { metalness: 0.6, roughness: 0.5 })); bed.position.set(0, 1.0, 0); tr.add(bed);
  for (const z of [12.8, -4, -6, -8, -10, 4, 6]) for (const x of [-1.25, 1.25]) { const wh = mesh(wheelGeo, tyre); wh.scale.setScalar(1.2); wh.position.set(x, 0.4, z); tr.add(wh); }
  const coach = metroTrain().children[0].clone(); coach.position.set(0, 1.2 + 2.2 - 0.4, 0); tr.add(coach);
  // ocean + ship
  const sea = new THREE.Group(); scene.add(sea); E.sea = sea;
  const wn = canvasTex(256, 256, (g, w, h) => { const r = rng(9); g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h; g.fillStyle = `rgba(${100 + r() * 56},${100 + r() * 56},255,0.6)`; g.beginPath(); g.ellipse(x, y, 6 + r() * 14, 2 + r() * 4, 0, 0, 7); g.fill(); } }, [60, 60], false);
  const ocean = mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ color: 0x1a5a86, roughness: 0.18, metalness: 0.1, normalMap: wn, normalScale: new THREE.Vector2(0.6, 0.6) }), { cast: false });
  ocean.rotation.x = -Math.PI / 2; ocean.position.set(-1250, 0.3, 0); sea.add(ocean); E.oceanN = wn;
  const ship = new THREE.Group(); sea.add(ship); E.ship = ship;
  const hs = new THREE.Shape(); hs.moveTo(-11, 0); hs.lineTo(11, 0); hs.lineTo(11, -60); hs.lineTo(-11, -60); hs.closePath();
  const hull = mesh(new THREE.BoxGeometry(22, 9, 120), std(0x1f3a5f, { roughness: 0.6 })); hull.position.set(0, 2.5, 0); ship.add(hull);
  const boot = mesh(new THREE.BoxGeometry(22.2, 3, 120.2), std(0x9b2b23)); boot.position.set(0, -0.4, 0); ship.add(boot);
  const bow = mesh(new THREE.CylinderGeometry(11, 11, 9, 3, 1, false, -Math.PI / 6, Math.PI / 3 * 2), std(0x1f3a5f)); bow.scale.set(1, 1, 1.6); bow.rotation.y = 0; bow.position.set(0, 2.5, 60); ship.add(bow);
  const deckS = mesh(new THREE.BoxGeometry(21, 0.4, 118), std(0x6d7a5a)); deckS.position.set(0, 7.1, 0); ship.add(deckS);
  const sup = mesh(new THREE.BoxGeometry(18, 12, 12), std(0xf2f2ee)); sup.position.set(0, 13, -50); ship.add(sup);
  for (let i = 0; i < 4; i++) { const wv = mesh(new THREE.BoxGeometry(18.2, 0.8, 12.2), glassM); wv.position.set(0, 9.5 + i * 2.6, -50); ship.add(wv); }
  const fun = mesh(new THREE.CylinderGeometry(1.8, 2.2, 6, 16), std(0xd8452b)); fun.position.set(0, 21, -54); ship.add(fun);
  const cols = [0xc0392b, 0x2e86c1, 0xf39c12, 0x27ae60];
  for (let i = 0; i < 12; i++) { const c = mesh(new THREE.BoxGeometry(2.4, 2.6, 12), std(cols[i % 4], { roughness: 0.7 })); c.position.set(i % 2 ? 6.5 : -6.5, 8.6 + (i % 3 === 0 ? 2.6 : 0), -32 + Math.floor(i / 2) * 6); ship.add(c); }
  for (let k = 0; k < 3; k++) { const cc = metroTrain().children[0].clone(); cc.position.set((k - 1) * 3.6, 7.3 + 1.8, 26); cc.scale.set(1, 1, 0.95); ship.add(cc); }
  const wake = mesh(new THREE.PlaneGeometry(26, 90), new THREE.MeshBasicMaterial({ map: softTexture('255,255,255'), transparent: true, opacity: 0.5, depthWrite: false }), { cast: false }); wake.rotation.x = -Math.PI / 2; wake.position.set(0, 0.35, -100); ship.add(wake);
  ship.position.set(-760, 0, 0);
  // boom lift (under the deck, inspecting) with floodlights
  const bl = new THREE.Group(); scene.add(bl); E.boom = bl;
  const ylw = std(0xf2a900, { roughness: 0.5, metalness: 0.3 }), dk = std(0x2b2f36, { metalness: 0.5 });
  const base = mesh(new THREE.BoxGeometry(2.4, 1.2, 6.5), ylw); base.position.y = 1.0; bl.add(base);
  for (const z of [2.3, -2.3]) for (const x of [-1.1, 1.1]) { const wh = mesh(wheelGeo, tyre); wh.scale.setScalar(1.3); wh.position.set(x, 0.43, z); bl.add(wh); }
  const tur = mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.9, 16), dk); tur.position.set(0, 2.0, -1.5); bl.add(tur);
  const a1 = mesh(new THREE.BoxGeometry(0.6, 0.6, 9), ylw); a1.position.set(-1.4, 5.6, -0.2); a1.rotation.set(0, Math.PI / 2, 0); a1.rotateX(-0.95); bl.add(a1);
  const a2 = mesh(new THREE.BoxGeometry(0.45, 0.45, 5), ylw); a2.position.set(-4.2, 9.9, -0.2); a2.rotation.set(0, Math.PI / 2, 0); a2.rotateX(-0.25); bl.add(a2);
  E.arm1 = a1; E.arm2 = a2; a2.visible = false;
  const basket = new THREE.Group(); basket.position.set(-6.3, 10.6, -0.2); bl.add(basket);
  const fl = mesh(new THREE.BoxGeometry(2.0, 0.12, 1.4), dk); basket.add(fl);
  for (const [x, z, w, d] of [[0, 0.7, 2.0, 0.06], [0, -0.7, 2.0, 0.06], [1.0, 0, 0.06, 1.4], [-1.0, 0, 0.06, 1.4]]) { const r = mesh(new THREE.BoxGeometry(w, 0.06, d), ylw); r.position.set(x, 1.05, z); basket.add(r); }
  for (const [x, z] of [[1, 0.7], [-1, 0.7], [1, -0.7], [-1, -0.7]]) { const p = mesh(new THREE.BoxGeometry(0.06, 1.05, 0.06), ylw); p.position.set(x, 0.52, z); basket.add(p); }
  E.basket = basket; E.boomLights = [];
  for (const [x, z] of [[0.9, 0.6], [-0.9, -0.6]]) { const lamp = mesh(new THREE.BoxGeometry(0.4, 0.3, 0.4), new THREE.MeshBasicMaterial({ color: 0xffffff })); lamp.position.set(x, 1.25, z); basket.add(lamp); const s = new THREE.SpotLight(0xfff4e0, 0, 40, 0.8, 0.4, 1.0); s.position.set(x, 1.3, z); s.target.position.set(x * 0.5, 6, z); basket.add(s, s.target); E.boomLights.push(s); }
  const groundFlood = new THREE.SpotLight(0xfff4e0, 0, 50, 0.6, 0.5, 1.0); groundFlood.position.set(1.0, 3.0, 3.2); groundFlood.target.position.set(-3, 12.5, 2); bl.add(groundFlood, groundFlood.target); E.boomLights.push(groundFlood);
  // torches carried by deck inspectors
  E.torches = [0, 1].map(() => { const g = new THREE.Group(); const lamp = mesh(new THREE.BoxGeometry(0.1, 0.1, 0.18), new THREE.MeshBasicMaterial({ color: 0xffffff }), { cast: false }); g.add(lamp); const s = new THREE.SpotLight(0xfff6e5, 0, 18, 0.45, 0.5, 1.2); s.target.position.set(0, -1.2, 3); g.add(s, s.target); g.userData.s = s; scene.add(g); return g; });
  return E;
}
