// Code-built props: irumudi bundle, coconut (whole, cut-away with water/ghee, broken halves), cash, VIP pass, brass lamp, cooking pot.
import { THREE, std, mesh, box, gold, brass, glow } from './lib.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function clothTex(base = '#d9661c', stripe = '#8a1414', edge = '#f2c14e') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) { g.fillStyle = `rgba(0,0,0,${0.04 + (y % 8 ? 0 : 0.03)})`; g.fillRect(0, y, 256, 2); }
  g.fillStyle = stripe; g.fillRect(0, 20, 256, 22); g.fillRect(0, 214, 256, 22); g.fillStyle = edge; g.fillRect(0, 30, 256, 4); g.fillRect(0, 222, 256, 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const CLOTH = { saffron: () => clothTex('#d9661c', '#8a1414', '#f2c14e'), black: () => clothTex('#1d1d24', '#c0392b', '#e8b44a') };

// irumudi: one cloth bag tied in the middle into a front (munmudi) and back (pinmudi) part. Long axis along Z (front = +Z).
// tie(u): 0 = flat open bag, 1 = tied bundle.  parts: {front, back} meshes to glow/label.
export function makeIrumudi({ cloth = 'saffron', s = 1 } = {}) {
  const g = new THREE.Group(); const tex = CLOTH[cloth](); const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 }); m.userData.base = cloth === 'saffron' ? 0xd9661c : 0x24242c;
  const mf = m.clone(), mb = m.clone(); mf.emissive = new THREE.Color(0xffc040); mb.emissive = new THREE.Color(0x60c0ff); mf.emissiveIntensity = mb.emissiveIntensity = 0;
  const lobe = (mt) => { const geo = new THREE.SphereGeometry(0.13, 20, 14); geo.scale(1.0, 0.72, 1.25); return mesh(geo, mt); };
  const front = lobe(mf), back = lobe(mb); g.add(front, back);
  const kg = new THREE.CylinderGeometry(0.07, 0.07, 0.07, 16); kg.rotateX(Math.PI / 2); const knot = mesh(kg, m); g.add(knot);
  const tails = []; for (const s2 of [1, -1]) { const tl = box(0.05, 0.012, 0.16, m); tl.position.set(0.05 * s2, 0.06, 0.02 * s2); tl.rotation.set(0.3, 0.4 * s2, 0.5 * s2); g.add(tl); tails.push(tl); }
  const flat = box(0.42, 0.03, 0.72, m); g.add(flat);
  const I = { group: g, front, back, knot, mf, mb,
    tie(u) { const a = Math.min(1, Math.max(0, u)); flat.visible = a < 0.35; flat.scale.set(1 - a * 0.6, 1, 1 - a * 0.25);
      const on = a >= 0.2; front.visible = back.visible = knot.visible = on; tails.forEach((t) => (t.visible = a > 0.7));
      const k = Math.min(1, (a - 0.2) / 0.8); front.position.set(0, 0.07 * k, 0.2 * k + 0.06); back.position.set(0, 0.07 * k, -0.2 * k - 0.06); front.scale.setScalar(0.35 + 0.65 * k); back.scale.setScalar(0.35 + 0.65 * k);
      knot.position.y = 0.07 * k; knot.scale.setScalar(0.4 + 0.6 * k); },
  };
  I.tie(1); g.scale.setScalar(s);
  // head pad (rolled towel) for carrying
  return I;
}

// coconut: brown dehusked shell with three eyes. cut = true gives a front-cut cut-away with water and ghee levels.
export function makeCoconut({ s = 1 } = {}) {
  const g = new THREE.Group();
  const shellM = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.95, side: THREE.DoubleSide });
  const fibreTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#6b4226'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(${150 + Math.random() * 60},${100 + Math.random() * 40},60,0.35)`; x.beginPath(); const px = Math.random() * 128; x.moveTo(px, 0); x.lineTo(px + (Math.random() - 0.5) * 14, 128); x.stroke(); }
    const t = new THREE.CanvasTexture(x.canvas); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  shellM.map = fibreTex;
  const R = 0.075;
  // half shells: back half always, front half hidden in cut-away view
  const half = (phi0) => { const geo = new THREE.SphereGeometry(R, 32, 24, phi0, Math.PI); geo.scale(1, 1.12, 1); return mesh(geo, shellM); };
  const backH = half(Math.PI), frontH = half(0); g.add(backH, frontH);
  const kernelM = new THREE.MeshStandardMaterial({ color: 0xfaf6ea, roughness: 0.7, side: THREE.DoubleSide });
  const kg = new THREE.SphereGeometry(R * 0.9, 32, 24, Math.PI, Math.PI); kg.scale(1, 1.12, 1); const kernel = mesh(kg, kernelM); g.add(kernel);
  // cut face ring (shell + white flesh) on the x-y plane
  const ring = mesh(new THREE.RingGeometry(R * 0.78, R, 48), new THREE.MeshStandardMaterial({ color: 0xf3ecd8, roughness: 0.8, side: THREE.DoubleSide })); ring.scale.y = 1.12; g.add(ring);
  const ringOut = mesh(new THREE.RingGeometry(R * 0.93, R * 1.005, 48), new THREE.MeshStandardMaterial({ color: 0x4a2a16, roughness: 0.9, side: THREE.DoubleSide })); ringOut.scale.y = 1.12; ringOut.position.z = 0.0005; g.add(ringOut);
  // eyes at the top
  const eyeM = std(0x2a160c, { roughness: 0.9 });
  const eyes = [0, 2.1, 4.2].map((a, i) => { const e = mesh(new THREE.SphereGeometry(0.009, 8, 6), eyeM); e.position.set(Math.cos(a) * 0.018, R * 1.1, Math.sin(a) * 0.018); g.add(e); return e; });
  // liquids: half-cylinders-in-a-sphere using clipping planes; level in [0,1]
  const lvl = (k) => -R * 1.0 + k * R * 2.0;
  const clipW = new THREE.Plane(V(0, -1, 0), 0), clipG = new THREE.Plane(V(0, -1, 0), 0);
  const waterM = new THREE.MeshStandardMaterial({ color: 0xd8ecf2, roughness: 0.15, transparent: true, opacity: 0.85, side: THREE.DoubleSide, clippingPlanes: [clipW] });
  const gheeM = new THREE.MeshStandardMaterial({ color: 0xf2b42a, roughness: 0.25, emissive: 0x7a4a00, emissiveIntensity: 0.35, side: THREE.DoubleSide, clippingPlanes: [clipG] });
  const lg = new THREE.SphereGeometry(R * 0.77, 32, 24, Math.PI, Math.PI); lg.scale(1, 1.1, 1);
  const water = mesh(lg, waterM), ghee = mesh(lg.clone(), gheeM); g.add(water, ghee);
  const capW = mesh(new THREE.CircleGeometry(R * 0.77, 32, 0, Math.PI), waterM.clone()); capW.material.clippingPlanes = []; capW.rotation.x = -Math.PI / 2;
  const capG = mesh(new THREE.CircleGeometry(R * 0.77, 32, 0, Math.PI), gheeM.clone()); capG.material.clippingPlanes = []; capG.rotation.x = -Math.PI / 2; g.add(capW, capG);
  const glowS = glow(0xffc040, 0.25, 0); g.add(glowS);
  const C = { group: g, eyes, R, ghee, water,
    // cut: show the inside; w = water level, k = ghee level (0..1)
    set({ cut = false, w = 1, k = 0, glowK = 0 } = {}) {
      frontH.visible = !cut; ring.visible = ringOut.visible = cut; kernel.visible = cut; water.visible = ghee.visible = cut;
      g.updateMatrixWorld(true); const wy = lvl(w), ky = lvl(k);
      const toW = (y) => g.localToWorld(V(0, y, 0)).y;
      clipW.constant = toW(Math.max(wy, ky)); clipG.constant = toW(ky); // planes point down: keep below the level
      water.visible = cut && w > 0.01; ghee.visible = cut && k > 0.01;
      const capR = (y) => Math.sqrt(Math.max(0, (R * 0.77) ** 2 - (y / 1.1) ** 2)) / (R * 0.77);
      capW.visible = cut && w > 0.02 && w > k + 0.02; capW.position.y = Math.max(wy, ky); capW.scale.setScalar(Math.max(0.01, capR(Math.max(wy, ky))));
      capG.visible = cut && k > 0.02; capG.position.y = ky; capG.scale.setScalar(Math.max(0.01, capR(ky)));
      glowS.material.opacity = glowK; glowS.position.y = ky * 0.5;
    },
  };
  C.set(); g.scale.setScalar(s);
  return C;
}

// two broken halves (for the breaking and the shell throw)
export function makeHalves({ s = 1 } = {}) {
  const R = 0.075; const shellM = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.95 }); const fleshM = new THREE.MeshStandardMaterial({ color: 0xfaf6ea, roughness: 0.7, side: THREE.DoubleSide });
  const mk = (up) => { const h = new THREE.Group(); const o = new THREE.SphereGeometry(R, 28, 14, 0, Math.PI * 2, up ? 0 : Math.PI / 2, Math.PI / 2); o.scale(1, 1.1, 1);
    const i = new THREE.SphereGeometry(R * 0.92, 28, 14, 0, Math.PI * 2, up ? 0 : Math.PI / 2, Math.PI / 2); i.scale(1, 1.1, 1);
    h.add(mesh(o, shellM), mesh(i, fleshM)); const rim = mesh(new THREE.RingGeometry(R * 0.92, R, 32), fleshM); rim.rotation.x = -Math.PI / 2; h.add(rim); return h; };
  const g = new THREE.Group(); const top = mk(true), bot = mk(false); g.add(top, bot); g.scale.setScalar(s); return { group: g, top, bot };
}

export function makeCash(s = 1) {
  const g = new THREE.Group(); const m = std(0xd9a6c4, { roughness: 0.85 }), band = std(0xf4efe0);
  for (let i = 0; i < 3; i++) { const b = box(0.16, 0.035, 0.07, m); b.position.y = i * 0.036; g.add(b); const bd = box(0.03, 0.037, 0.072, band); bd.position.y = i * 0.036; g.add(bd); }
  g.scale.setScalar(s); return g;
}
export function makePass(s = 1) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 360; const x = c.getContext('2d');
  x.fillStyle = '#f7f3e8'; x.fillRect(0, 0, 256, 360); x.fillStyle = '#c8102e'; x.fillRect(0, 0, 256, 110);
  x.fillStyle = '#fff'; x.font = 'bold 84px Arial'; x.textAlign = 'center'; x.fillText('VIP', 128, 85);
  x.fillStyle = '#1a1a1a'; x.font = 'bold 40px Arial'; x.fillText('PASS', 128, 175); x.fillStyle = '#d8b040'; x.fillRect(40, 220, 176, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const card = mesh(new THREE.BoxGeometry(0.1, 0.14, 0.004), [std(0xf7f3e8), std(0xf7f3e8), std(0xf7f3e8), std(0xf7f3e8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }), std(0xf7f3e8)]);
  const lan = mesh(new THREE.TorusGeometry(0.09, 0.006, 6, 24, Math.PI), std(0x1d4fa3)); lan.position.y = 0.07; lan.rotation.z = 0; const g = new THREE.Group(); g.add(card); g.scale.setScalar(s); return g;
}

// tall brass nilavilakku with five flames
export function makeLamp(s = 1) {
  const g = new THREE.Group(); const B = brass();
  const prof = [[0, 0], [0.16, 0], [0.18, 0.03], [0.08, 0.08], [0.035, 0.12], [0.03, 0.55], [0.05, 0.58], [0.03, 0.62], [0.03, 0.8], [0.13, 0.84], [0.15, 0.88], [0.04, 0.88], [0.02, 0.95], [0.04, 1.02], [0, 1.08]];
  g.add(mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 24), B));
  const fl = [];
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const f = mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb030, toneMapped: false })); f.scale.y = 2.2; f.position.set(Math.cos(a) * 0.13, 0.92, Math.sin(a) * 0.13); g.add(f); fl.push(f); }
  const gl = glow(0xffa040, 1.2, 0.7); gl.position.y = 0.95; g.add(gl);
  const light = new THREE.PointLight(0xffa850, 6, 6, 1.6); light.position.y = 1.0; g.add(light);
  g.scale.setScalar(s); g.userData = { fl, gl, light }; return g;
}

export function makePot(s = 1) {
  const g = new THREE.Group(); const m = std(0xa0522d, { roughness: 0.85 });
  g.add(mesh(new THREE.LatheGeometry([[0, 0], [0.1, 0.0], [0.17, 0.08], [0.18, 0.16], [0.13, 0.24], [0.12, 0.27], [0.14, 0.29]].map(([r, y]) => new THREE.Vector2(r, y)), 24), m));
  const rice = mesh(new THREE.CircleGeometry(0.12, 20), std(0xf6f2e6)); rice.rotation.x = -Math.PI / 2; rice.position.y = 0.25; g.add(rice);
  g.scale.setScalar(s); return g;
}

// small pile shapes for the pinmudi items
export function makeHeap(color, s = 1) { const geo = new THREE.SphereGeometry(0.08, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(1, 0.55, 1); const g = mesh(geo, std(color, { roughness: 0.95 })); g.scale.setScalar(s); return g; }
export { gold };
