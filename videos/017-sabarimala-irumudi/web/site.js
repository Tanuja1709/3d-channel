// Sabarimala Sannidhanam built in code (simplified, not exact): forest hills, lower plaza with the Aazhi fire, the 18 golden steps,
// the "Tat Tvam Asi" board at the top, flagstaff and the gold-roofed sanctum. Steps rise from z = STEP_Z0 (bottom) toward -Z.
import { THREE, std, mesh, box, gold, brass, makeSky, dayLights, makeTerrain, makeForest, noise, rng, clamp, lerp, newScene, glow, FONT } from './lib.js';
import { bakePerson, makePerson, POSE, SKINS } from './person.js';
import { makeIrumudi } from './props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const RISE = 0.3, RUN = 0.5, NSTEP = 18, STEP_W = 4.2, STEP_Z0 = 9;
export const TOPY = RISE * NSTEP;
export const stepPos = (i) => V(0, RISE * (i + 1), STEP_Z0 - RUN * (i + 0.5)); // top surface centre of step i (0 = lowest)

function boardTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 300; const g = c.getContext('2d');
  g.fillStyle = '#6a1212'; g.fillRect(0, 0, 1024, 300); g.strokeStyle = '#e8b44a'; g.lineWidth = 16; g.strokeRect(14, 14, 996, 272);
  g.fillStyle = '#ffd56a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold 150px ${FONT}`; g.fillText('तत्त्वमसि', 512, 160);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function crowdMesh(n, place, { seed = 1, kinds = null } = {}) {
  // kinds: baked geometries (vertex colours); each member uses one kind
  const r = rng(seed); const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const ks = kinds || defaultKinds();
  const ims = ks.map((geo) => { const im = new THREE.InstancedMesh(geo, mat, n); im.count = 0; im.castShadow = true; im.receiveShadow = true; return im; });
  const o = new THREE.Object3D(); const g = new THREE.Group(); ims.forEach((im) => g.add(im));
  for (let i = 0; i < n; i++) { const p = place(r, i); if (!p) continue; const im = ims[(r() * ims.length) | 0];
    o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[3] || 0, 0); const s = 0.92 + r() * 0.14; o.scale.set(s, s, s); o.updateMatrix(); im.setMatrixAt(im.count++, o.matrix); }
  ims.forEach((im) => (im.instanceMatrix.needsUpdate = true));
  return g;
}
let KINDS = null;
export function defaultKinds() {
  if (KINDS) return KINDS;
  const mk = (o, pose, cloth) => { const p = makePerson(o); p.pose(pose); if (cloth) { const ir = makeIrumudi({ cloth }); ir.group.position.copy(p.headTop()).add(V(0, -0.02, 0)); ir.group.scale.setScalar(0.85); p.group.add(ir.group); } return bakePerson(p); };
  KINDS = [
    mk({ shirt: 0x18181c, lowerColor: 0x18181c, skin: SKINS[0] }, POSE.carry, 'saffron'),
    mk({ shirt: 0x1b2440, lowerColor: 0x1b2440, skin: SKINS[1] }, POSE.carry, 'black'),
    mk({ shirt: 0x18181c, lowerColor: 0x18181c, skin: SKINS[2], bare: true, sash: 0x18181c }, POSE.carry, 'saffron'),
    mk({ shirt: 0xc8551a, lowerColor: 0xc8551a, skin: SKINS[3] }, POSE.carry, 'black'),
    mk({ shirt: 0x18181c, lowerColor: 0x18181c, skin: SKINS[1] }, POSE.namaste, null),
  ];
  return KINDS;
}

export function buildSite() {
  const scene = newScene({ env: 0.55 }); scene.fog = new THREE.Fog(0xcfd8d0, 60, 420);
  const sky = makeSky(scene, { top: 0x3a78c8, mid: 0xc6dcec, bottom: 0xe6eee8, clouds: 12, seed: 4 });
  const L = dayLights(scene, { sun: [-50, 70, 40], intensity: 3.0, hemi: 0.9, size: 40, target: [0, 2, 2], far: 260 });
  // terrain: hilltop plateau around the shrine, forested ridges falling away
  const plateau = (x, z) => Math.max(Math.abs(x) / 34, Math.abs(z - 2) / 40);
  const h = (x, z) => { const p = plateau(x, z); const fall = p < 1 ? 0 : -(p - 1) * 26; const n = noise.noise(x * 0.012, z * 0.012) * 14 + noise.noise(x * 0.05, z * 0.05) * 2.5;
    const ridge = Math.max(0, Math.hypot(x + 40, z + 260) < 200 ? 0 : 0); return (p < 1 ? -0.05 : fall + n * clamp(p - 1) ) + ridge - 0.0; };
  const ter = makeTerrain({ size: 900, seg: 220, h, cz: -60, colorFn: (c, x, y, z, ny) => { const n1 = noise.noise(x * 0.05, z * 0.05);
    if (plateau(x, z) < 1) c.setRGB(0.58 + 0.03 * n1, 0.52, 0.44); else c.setRGB(0.2 + 0.04 * n1, 0.36 + 0.05 * n1, 0.15); c.convertSRGBToLinear(); } });
  scene.add(ter);
  // far ridges of the Western Ghats
  for (let i = 0; i < 9; i++) { const r = rng(40 + i); const geo = new THREE.ConeGeometry(70 + r() * 60, 40 + r() * 40, 7); const m = mesh(geo, std(0x355a3a, { roughness: 1, flatShading: true }), { cast: false });
    const a = -Math.PI / 2 + (i - 4) * 0.34; m.position.set(Math.cos(a) * 330, -18, Math.sin(a) * 330); scene.add(m); }
  const forest = makeForest(2600, (r) => { for (;;) { const x = (r() - 0.5) * 700, z = -60 + (r() - 0.5) * 700; if (plateau(x, z) > 1.04) return [x, h(x, z), z]; } }, { seed: 9, smin: 2.2, smax: 5.5, hue: [0.25, 0.36] });
  scene.add(forest);
  // a few trees on the plateau edges
  scene.add(makeForest(90, (r) => { for (;;) { const x = (r() - 0.5) * 66, z = 2 + (r() - 0.5) * 78; const p = plateau(x, z); if (p > 0.8 && p < 1) return [x, 0, z]; } }, { seed: 12, smin: 1.6, smax: 3.2 }));

  // ---------- lower plaza ----------
  const paveM = std(0xb9ad98, { roughness: 0.95 });
  const plaza = box(40, 0.3, 30, paveM); plaza.position.set(0, -0.15, 24); scene.add(plaza);
  // ---------- upper platform (sannidhanam) ----------
  const upM = std(0xc8bca4, { roughness: 0.92 });
  const up = box(34, TOPY, 30, std(0x8a7f6c, { roughness: 0.95 })); up.position.set(0, TOPY / 2, STEP_Z0 - RUN * NSTEP - 15); scene.add(up);
  const upTop = box(34, 0.06, 30, upM); upTop.position.set(0, TOPY + 0.03, up.position.z); scene.add(upTop);
  // ---------- the 18 steps ----------
  const G = gold(); G.roughness = 0.32; const stepM = G;
  const steps = [];
  for (let i = 0; i < NSTEP; i++) { const st = box(STEP_W, RISE, RUN + 0.02, stepM); const p = stepPos(i); st.position.set(0, p.y - RISE / 2, p.z); scene.add(st); steps.push(st);
    const fill = box(STEP_W, p.y - RISE, RUN, std(0x8a7f6c)); fill.position.set(0, (p.y - RISE) / 2, p.z); if (p.y - RISE > 0.01) scene.add(fill); }
  const glowM = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const stepGlow = steps.map((st) => { const gm = mesh(new THREE.BoxGeometry(STEP_W + 0.04, RISE + 0.02, RUN + 0.06), glowM.clone(), { cast: false, recv: false }); gm.position.copy(st.position); scene.add(gm); return gm; });
  // side parapets with small lamps
  const parM = std(0x7a2a1e, { roughness: 0.85 });
  for (const s of [1, -1]) { const len = Math.hypot(RUN * NSTEP, TOPY); const ang = Math.atan2(TOPY, RUN * NSTEP);
    const w = box(0.45, 0.9, len + 0.6, parM); w.position.set(s * (STEP_W / 2 + 0.22), TOPY / 2 + 0.45, STEP_Z0 - RUN * NSTEP / 2); w.rotation.x = ang; scene.add(w);
    const rail = box(0.12, 0.12, len + 0.6, G); rail.position.copy(w.position).add(V(0, 0.52, 0)); rail.rotation.x = ang; scene.add(rail);
    for (let i = 0; i <= NSTEP; i += 3) { const p = stepPos(Math.min(i, NSTEP - 1)); const d = mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc060, toneMapped: false })); d.position.set(s * (STEP_W / 2 + 0.22), p.y + 1.05, p.z); scene.add(d); } }
  // ---------- top gateway with the Tat Tvam Asi board ----------
  const gate = new THREE.Group(); const gz = STEP_Z0 - RUN * NSTEP - 0.6; gate.position.set(0, TOPY, gz); scene.add(gate);
  for (const s of [1, -1]) { const p = box(0.5, 4.6, 0.5, std(0x6a2418)); p.position.set(s * 2.8, 2.3, 0); gate.add(p); const cap = box(0.7, 0.25, 0.7, G); cap.position.set(s * 2.8, 4.7, 0); gate.add(cap); }
  const beam = box(6.4, 0.5, 0.6, std(0x6a2418)); beam.position.y = 4.9; gate.add(beam);
  const roofG = new THREE.ConeGeometry(4.3, 1.4, 4, 1); roofG.rotateY(Math.PI / 4); roofG.scale(1, 1, 0.35); const groof = mesh(roofG, G); groof.position.y = 5.85; gate.add(groof);
  const board = mesh(new THREE.PlaneGeometry(4.0, 1.18), new THREE.MeshStandardMaterial({ map: boardTex(), roughness: 0.5, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 })); board.position.set(0, 3.85, 0.33); gate.add(board);
  const boardGlow = glow(0xffd27a, 7, 0); boardGlow.position.set(0, 3.9, 0.5); gate.add(boardGlow);
  // ---------- flagstaff ----------
  const flag = new THREE.Group(); flag.position.set(0, TOPY, gz - 5); scene.add(flag);
  const fp = mesh(new THREE.CylinderGeometry(0.16, 0.26, 11, 16), G); fp.position.y = 5.5; flag.add(fp);
  for (let i = 0; i < 12; i++) { const rgn = mesh(new THREE.TorusGeometry(0.24 - i * 0.006, 0.04, 6, 16), G); rgn.rotation.x = Math.PI / 2; rgn.position.y = 1 + i * 0.8; flag.add(rgn); }
  const fb = box(1.4, 0.8, 1.4, std(0x8a7f6c)); fb.position.y = 0.4; flag.add(fb);
  const vahana = mesh(new THREE.SphereGeometry(0.35, 12, 10), G); vahana.position.y = 11.2; flag.add(vahana);
  // ---------- sanctum (sreekovil): square shrine, gold two-tier roof ----------
  const sk = new THREE.Group(); sk.position.set(0, TOPY, gz - 12); scene.add(sk);
  const plinth = box(7.4, 0.8, 7.4, std(0x8f8370)); plinth.position.y = 0.4; sk.add(plinth);
  const wall = box(6, 3.4, 6, std(0x5a2a1c, { roughness: 0.8 })); wall.position.y = 2.5; sk.add(wall);
  const door = box(1.5, 2.3, 0.1, new THREE.MeshBasicMaterial({ color: 0xffc860, toneMapped: false })); door.position.set(0, 1.95, 3.03); sk.add(door);
  const doorFrame = box(2.0, 2.7, 0.14, G); doorFrame.position.set(0, 2.05, 3.0); sk.add(doorFrame); door.position.z = 3.09;
  const doorGlow = glow(0xffb040, 2.4, 0.35); doorGlow.position.set(0, 2.0, 3.4); sk.add(doorGlow);
  const r1 = new THREE.ConeGeometry(5.6, 1.9, 4, 1); r1.rotateY(Math.PI / 4); const roof1 = mesh(r1, G); roof1.position.y = 5.1; sk.add(roof1);
  const drum = box(3.2, 0.9, 3.2, std(0x5a2a1c)); drum.position.y = 6.2; sk.add(drum);
  const r2 = new THREE.ConeGeometry(3.3, 2.0, 4, 1); r2.rotateY(Math.PI / 4); const roof2 = mesh(r2, G); roof2.position.y = 7.6; sk.add(roof2);
  const kal = mesh(new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.36, 0.2], [0.2, 0.45], [0.3, 0.7], [0.08, 0.95], [0, 1.1]].map(([r, y]) => new THREE.Vector2(r, y)), 16), G); kal.position.y = 8.6; sk.add(kal);
  // the inner glow seen through the door (no deity figure is shown)
  const sankLight = new THREE.PointLight(0xffb050, 0, 12, 1.5); sankLight.position.set(0, 2.2, 4.0); sk.add(sankLight);
  // corridors around the upper court
  const corM = std(0xe6dcc4, { roughness: 0.9 }), corR = std(0xa8462c, { roughness: 0.8 });
  for (const [x, z, w, d] of [[-13, -12, 4, 22], [13, -12, 4, 22], [0, -24, 30, 4]]) { const c = box(w, 3, d, corM); c.position.set(x, TOPY + 1.5, gz + z); scene.add(c); const rf = box(w + 0.8, 0.4, d + 0.8, corR); rf.position.set(x, TOPY + 3.2, gz + z); scene.add(rf); }

  // ---------- Aazhi (sacred fire pit) on the lower plaza, left of the steps ----------
  const AZ = V(-8.5, 0, 13);
  const az = new THREE.Group(); az.position.copy(AZ); scene.add(az);
  const pit = mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.7, 28, 1, true), std(0x5a5248, { roughness: 1, side: THREE.DoubleSide })); pit.position.y = 0.35; az.add(pit);
  const rim = mesh(new THREE.TorusGeometry(2.7, 0.22, 8, 32), std(0x6a6258, { roughness: 1 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.7; az.add(rim);
  const ash = mesh(new THREE.CircleGeometry(2.6, 28), std(0x2a2420, { roughness: 1 })); ash.rotation.x = -Math.PI / 2; ash.position.y = 0.2; az.add(ash);
  const shells = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), std(0x3a2414, { roughness: 1 }), 220);
  { const r = rng(5), o = new THREE.Object3D(); for (let i = 0; i < 220; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 2.3; o.position.set(Math.cos(a) * d, 0.2 + r() * 0.35, Math.sin(a) * d); o.rotation.set(r() * 3, r() * 3, 0); o.updateMatrix(); shells.setMatrixAt(i, o.matrix); } }
  az.add(shells);
  const fireT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 80, 4, 64, 70, 60);
    gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.3, 'rgba(255,190,60,0.9)'); gr.addColorStop(0.7, 'rgba(255,90,20,0.45)'); gr.addColorStop(1, 'rgba(255,40,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const flames = []; { const r = rng(8); for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    const a = r() * 6.28, d = Math.sqrt(r()) * 1.9; s.userData = { x: Math.cos(a) * d, z: Math.sin(a) * d, ph: r() * 6, sp: 0.6 + r() * 0.8, sz: 0.7 + r() * 1.0 }; az.add(s); flames.push(s); } }
  const fireLight = new THREE.PointLight(0xff8a30, 60, 30, 1.6); fireLight.position.set(0, 2.2, 0); az.add(fireLight);
  const smoke = []; { const sT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(200,200,200,0.5)'); gr.addColorStop(1, 'rgba(200,200,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
    for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sT, transparent: true, depthWrite: false, opacity: 0.4 })); s.userData.ph = i / 14; az.add(s); smoke.push(s); } }

  // ---------- crowds ----------
  const Q = crowdMesh(260, (r, i) => { // queue lines on the lower plaza toward the steps, and up the path
    if (i < 160) { const lane = i % 4, k = (i / 4) | 0; return [(lane - 1.5) * 1.0 + (r() - 0.5) * 0.2, 0, STEP_Z0 + 4 + k * 0.85 + (r() - 0.5) * 0.2, Math.PI + (r() - 0.5) * 0.3]; }
    const a = r() * 6.28, d = 6 + r() * 12; const x = Math.cos(a) * d, z = 24 + Math.sin(a) * 6; if (Math.hypot(x - AZ.x, z - AZ.z) < 3.6 || Math.abs(x) < 3) return null; return [x, 0, z, r() * 6.28]; }, { seed: 3 });
  scene.add(Q);
  const Qtop = crowdMesh(70, (r) => { const x = (r() - 0.5) * 20, z = gz - 2 - r() * 8; if (z > gz - 7) return null; return [x, TOPY, z, Math.PI + (r() - 0.5) * 1.2]; }, { seed: 6 });
  scene.add(Qtop);

  const moods = {
    day: () => { L.d.position.set(-50, 70, 40).add(L.d.target.position); L.d.intensity = 3.0; L.d.color.set(0xfff0d8); L.h.intensity = 0.9; scene.environmentIntensity = 0.55; sky.material.color.set(0xffffff); scene.fog.color.set(0xcfd8d0); fireLight.intensity = 30; sankLight.intensity = 6; },
    dusk: () => { L.d.position.set(-90, 12, -30).add(L.d.target.position); L.d.intensity = 1.4; L.d.color.set(0xff9a5a); L.h.intensity = 0.45; scene.environmentIntensity = 0.3; sky.material.color.set(0xc88a70); scene.fog.color.set(0x9a7a70); fireLight.intensity = 70; sankLight.intensity = 14; },
    night: () => { L.d.position.set(40, 60, 30).add(L.d.target.position); L.d.intensity = 0.25; L.d.color.set(0x8aa0ff); L.h.intensity = 0.18; scene.environmentIntensity = 0.12; sky.material.color.set(0x1a2238); scene.fog.color.set(0x1a2030); fireLight.intensity = 70; sankLight.intensity = 22; },
  };
  const update = (t, { mood = 'day', fireK = 1, glowN = 0, boardK = 0 } = {}) => {
    moods[mood]();
    flames.forEach((s) => { const d = s.userData; const k = ((t * d.sp + d.ph) % 1); s.position.set(d.x * (1 - k * 0.4), 0.4 + k * 2.4 * fireK, d.z * (1 - k * 0.4)); const sz = d.sz * (1 - k * 0.6) * fireK; s.scale.set(sz, sz * 1.4, 1); s.material.opacity = (1 - k) * 0.45; });
    fireLight.intensity *= (0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 5.3)) * fireK;
    smoke.forEach((s) => { const k = (t * 0.12 + s.userData.ph) % 1; s.position.set(Math.sin(k * 5 + s.userData.ph * 9) * 0.8, 3 + k * 9, -k * 2); const sz = 2 + k * 6; s.scale.set(sz, sz, 1); s.material.opacity = 0.35 * (1 - k); });
    stepGlow.forEach((g, i) => (g.material.opacity = clamp(glowN - i) * 0.55));
    board.material.emissiveIntensity = 0; boardGlow.material.opacity = boardK * 0.5; board.material.color.setScalar(1 + boardK * 0.6);
  };
  return { scene, L, update, steps, gate, board, AZ, sk, flag, gz, door };
}
