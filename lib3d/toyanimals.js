// Stylised "toy" animals built from smooth primitives with painted canvas textures (no downloads needed).
// toyTiger() / toyCow() return { g, root, legs, head, tail, neck, base } facing +Z, real-world size in metres.
// Pose with posetoy(s, clip, t, speed): 'walk' | 'run' | 'swim' | 'idle' | 'lie'.
import * as THREE from 'three';

const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const prng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0, ...o });
const sph = (r, mat, sx = 1, sy = 1, sz = 1, seg = 32) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.66)), mat); m.scale.set(sx, sy, sz); return m; };
// sphere with poles along Z (texture v runs nose-to-tail)
const zsph = (mat, sx, sy, sz, taper = 0) => { const g = new THREE.SphereGeometry(1, 64, 40); g.rotateX(Math.PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + taper * p.getZ(i); p.setX(i, p.getX(i) * sx * k); p.setY(i, p.getY(i) * sy * k); p.setZ(i, p.getZ(i) * sz); }
  g.computeVertexNormals(); return new THREE.Mesh(g, mat); };

// ---------- textures ----------
// Torso: canvas x = around the body (x=256 belly, x=768 spine), canvas y = nose (top) to tail (bottom).
function tigerBodyTex() {
  return canvasTex(1024, 512, (g, W, H) => {
    const base = g.createLinearGradient(0, 0, W, 0);
    base.addColorStop(0, '#e9892e'); base.addColorStop(0.12, '#f1d9b8'); base.addColorStop(0.25, '#fbf4ea'); base.addColorStop(0.38, '#f1d9b8'); base.addColorStop(0.5, '#e9892e');
    base.addColorStop(0.75, '#d76f1d'); base.addColorStop(1, '#e9892e'); g.fillStyle = base; g.fillRect(0, 0, W, H);
    const r = prng(5); g.fillStyle = '#1c130d'; g.lineCap = 'round';
    for (let k = 0; k < 17; k++) {
      const y0 = 40 + k * 26 + (r() - 0.5) * 8; const L = 230 + r() * 120;
      for (const dir of [-1, 1]) {
        const steps = 18; let x = 768, y = y0; const slant = 34 + r() * 24, wav = r() * 6;
        for (let i = 0; i < steps; i++) { const u = i / steps; const nx = 768 + dir * L * (u + 1 / steps), ny = y0 + slant * Math.pow(u + 1 / steps, 1.6) + Math.sin(u * 9 + k) * wav;
          g.lineWidth = 15 * (1 - u) + 2; g.strokeStyle = '#1c130d'; g.beginPath(); g.moveTo(((x % W) + W) % W, y); g.lineTo(((nx % W) + W) % W, ny); if (Math.abs(nx - x) < 200) g.stroke(); x = nx; y = ny; }
        if (r() < 0.4) { // short fork
          g.lineWidth = 6; g.beginPath(); const fx = 768 + dir * L * 0.45; g.moveTo(fx, y0 + slant * 0.25); g.lineTo(fx + dir * 70, y0 + slant * 0.25 + 22); g.stroke(); }
      }
    }
  });
}
// Head: canvas x = around (x=128 face front), y = top to chin.
function tigerHeadTex() {
  return canvasTex(512, 256, (g, W, H) => {
    g.fillStyle = '#e6832a'; g.fillRect(0, 0, W, H);
    const low = g.createLinearGradient(0, 120, 0, 200); low.addColorStop(0, 'rgba(250,244,234,0)'); low.addColorStop(1, 'rgba(250,244,234,1)'); g.fillStyle = low; g.fillRect(40, 120, 176, 136);
    g.fillStyle = 'rgba(250,244,234,0.95)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 30, 92, 26, 14, s * 0.3, 0, 7); g.fill(); }
    g.strokeStyle = '#1c130d'; g.lineCap = 'round';
    // forehead marks
    for (const [dx, y1, y2, w] of [[0, 18, 66, 7], [-14, 26, 58, 5], [14, 26, 58, 5], [-28, 34, 60, 4], [28, 34, 60, 4]]) { g.lineWidth = w; g.beginPath(); g.moveTo(128 + dx, y1); g.quadraticCurveTo(128 + dx * 1.4, (y1 + y2) / 2, 128 + dx * 0.8, y2); g.stroke(); }
    // cheek and side stripes
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { g.lineWidth = 7 - i; g.beginPath(); g.moveTo(128 + s * (62 + i * 14), 70 + i * 22); g.quadraticCurveTo(128 + s * (90 + i * 16), 96 + i * 20, 128 + s * (112 + i * 14), 88 + i * 22); g.stroke(); }
    for (let i = 0; i < 6; i++) { g.lineWidth = 8; g.beginPath(); g.moveTo(300 + i * 26, 20); g.lineTo(310 + i * 26, 110); g.stroke(); }
  });
}
// Legs and tail: rings along the length.
function ringTex(n, tip, base = '#e6832a') {
  return canvasTex(512, 64, (g, W, H) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H); g.fillStyle = '#1c130d';
    for (let i = 0; i < n; i++) { const x = (i + 0.5) / (n + 1) * W * (1 - tip); g.fillRect(x, 0, 12 + (i % 2) * 6, H); }
    if (tip > 0) g.fillRect(W * (1 - tip), 0, W * tip, H);
  });
}
function legTex() {
  return canvasTex(64, 512, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#e6832a'); gr.addColorStop(0.75, '#ec9a4e'); gr.addColorStop(1, '#f6e8d6'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1c130d'; for (let i = 0; i < 5; i++) g.fillRect(0, 40 + i * 52, W * 0.55, 10 - i);
  });
}

// ---------- tiger ----------
export function toyTiger() {
  const g = new THREE.Group(); const root = new THREE.Group(); g.add(root);
  const bodyM = M({ map: tigerBodyTex() }), headM = M({ map: tigerHeadTex() }), white = M({ color: 0xfaf3e8 }), orange = M({ color: 0xe6832a }), dark = M({ color: 0x1c130d, roughness: 0.5 });
  const torso = zsph(bodyM, 0.3, 0.31, 0.86, 0.12); torso.position.set(0, 0.66, -0.06); root.add(torso);
  const chest = sph(1, white, 0.2, 0.24, 0.2); chest.position.set(0, 0.6, 0.62); root.add(chest);
  const neckM = sph(1, bodyM, 0.23, 0.25, 0.28); neckM.position.set(0, 0.82, 0.66); root.add(neckM);
  // head
  const head = new THREE.Group(); head.position.set(0, 0.92, 0.9); head.scale.setScalar(1.15); root.add(head);
  const skull = sph(0.21, headM, 1.0, 0.9, 1.0, 48); skull.rotation.y = -Math.PI / 2 + Math.PI / 2; head.add(skull);
  for (const s of [-1, 1]) { const ch = sph(0.1, white, 1, 0.8, 0.9); ch.position.set(s * 0.13, -0.07, 0.06); head.add(ch); }
  for (const s of [-1, 1]) { const mz = sph(0.075, white, 1, 0.8, 1); mz.position.set(s * 0.042, -0.07, 0.17); head.add(mz); }
  const chin = sph(0.06, white, 1, 0.7, 1); chin.position.set(0, -0.13, 0.13); head.add(chin);
  const nose = sph(0.04, M({ color: 0xc46a68, roughness: 0.4 }), 1.2, 0.7, 0.8); nose.position.set(0, -0.02, 0.235); head.add(nose);
  const bridge = sph(0.07, orange, 0.8, 0.6, 1.2); bridge.position.set(0, 0.02, 0.17); head.add(bridge);
  for (const s of [-1, 1]) {
    const eye = sph(0.032, M({ color: 0xe0a630, roughness: 0.25 }), 1, 0.85, 0.7); eye.position.set(s * 0.085, 0.045, 0.172); head.add(eye);
    const pup = sph(0.016, M({ color: 0x0b0806, roughness: 0.2 }), 1, 1, 0.6); pup.position.set(s * 0.087, 0.045, 0.197); head.add(pup);
    const glint = sph(0.006, M({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6 })); glint.position.set(s * 0.08, 0.055, 0.205); head.add(glint);
    const brow = sph(0.04, white, 1, 0.35, 0.5); brow.position.set(s * 0.085, 0.085, 0.16); head.add(brow);
    const ear = new THREE.Group(); ear.position.set(s * 0.135, 0.15, -0.03); ear.rotation.z = -s * 0.35; head.add(ear);
    const eb = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.03, 24), dark); eb.rotation.x = Math.PI / 2; ear.add(eb);
    const ei = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.012, 24), white); ei.rotation.x = Math.PI / 2; ei.position.z = 0.017; ear.add(ei);
    const ew = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), white); ew.position.z = -0.017; ew.rotation.y = Math.PI; ear.add(ew);
  }
  // legs (pivot at shoulder / hip)
  const lm = M({ map: legTex() }); const legs = [];
  for (const [x, z, front] of [[-0.16, 0.48, 1], [0.16, 0.48, 1], [-0.16, -0.56, 0], [0.16, -0.56, 0]]) {
    const pv = new THREE.Group(); pv.position.set(x, 0.62, z); root.add(pv);
    const top = sph(1, bodyM, front ? 0.14 : 0.16, front ? 0.24 : 0.27, front ? 0.19 : 0.22); top.position.y = -0.05; pv.add(top);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.36, 8, 20), lm); leg.position.y = -0.31; pv.add(leg);
    const paw = sph(1, white, 0.1, 0.055, 0.125); paw.position.set(0, -0.565, 0.04); pv.add(paw);
    legs.push(pv);
  }
  // tail (pivot at base)
  const tail = new THREE.Group(); tail.position.set(0, 0.8, -0.86); root.add(tail);
  const tc = new THREE.CatmullRomCurve3([[0, 0, 0], [0, -0.12, -0.25], [0, -0.32, -0.5], [0, -0.42, -0.72], [0, -0.36, -0.9], [0, -0.26, -0.98]].map((p) => new THREE.Vector3(...p)));
  tail.add(new THREE.Mesh(new THREE.TubeGeometry(tc, 48, 0.045, 12), M({ map: ringTex(8, 0.12) })));
  const tip = sph(0.047, dark); tip.position.copy(tc.getPoint(1)); tail.add(tip);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const neck = new THREE.Object3D(); neck.position.set(0, 0.84, 0.68); neck.rotation.x = -0.55; root.add(neck);
  return { g, root, legs, head, tail, neck, kind: 'tiger', lieDrop: 0.4 };
}

// ---------- Indian white cow (hump, dewlap, short horns) ----------
export function toyCow() {
  const g = new THREE.Group(); const root = new THREE.Group(); g.add(root);
  const hide = M({ color: 0xece8df, roughness: 0.75 }), grey = M({ color: 0xc9c4ba, roughness: 0.75 }), dark = M({ color: 0x2b2622, roughness: 0.6 }), horn = M({ color: 0xbdb3a2, roughness: 0.5 });
  const torso = zsph(hide, 0.33, 0.37, 0.82, 0.05); torso.position.set(0, 0.98, -0.05); root.add(torso);
  const hump = sph(1, hide, 0.17, 0.2, 0.22); hump.position.set(0, 1.3, 0.46); root.add(hump);
  const dew = sph(1, hide, 0.07, 0.26, 0.24); dew.position.set(0, 0.74, 0.66); root.add(dew);
  const neckM = sph(1, hide, 0.2, 0.24, 0.3); neckM.position.set(0, 1.12, 0.74); root.add(neckM);
  const head = new THREE.Group(); head.position.set(0, 1.2, 1.0); head.rotation.x = 0.55; root.add(head);
  head.add(sph(1, grey, 0.14, 0.15, 0.27));
  const mz = sph(1, dark, 0.11, 0.09, 0.08); mz.position.set(0, -0.02, 0.26); head.add(mz);
  for (const s of [-1, 1]) {
    const eye = sph(0.024, M({ color: 0x120e0b, roughness: 0.2 })); eye.position.set(s * 0.12, 0.05, 0.06); head.add(eye);
    const ear = sph(1, grey, 0.13, 0.035, 0.06); ear.position.set(s * 0.2, 0.04, -0.07); ear.rotation.z = -s * 0.5; head.add(ear);
    const hn = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.17, 12), horn); hn.position.set(s * 0.09, 0.16, -0.12); hn.rotation.set(-0.7, 0, -s * 0.35); head.add(hn);
  }
  const legs = []; const lm = hide;
  for (const [x, z] of [[-0.17, 0.5], [0.17, 0.5], [-0.17, -0.55], [0.17, -0.55]]) {
    const pv = new THREE.Group(); pv.position.set(x, 0.86, z); root.add(pv);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.66, 8, 16), lm); leg.position.y = -0.44; pv.add(leg);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.07, 14), dark); hoof.position.y = -0.83; pv.add(hoof); legs.push(pv);
  }
  const tail = new THREE.Group(); tail.position.set(0, 1.18, -0.86); root.add(tail);
  const tc = new THREE.CatmullRomCurve3([[0, 0, 0], [0, -0.2, -0.08], [0, -0.55, -0.1], [0, -0.8, -0.09]].map((p) => new THREE.Vector3(...p)));
  tail.add(new THREE.Mesh(new THREE.TubeGeometry(tc, 24, 0.022, 8), hide)); const tuft = sph(1, dark, 0.05, 0.1, 0.05); tuft.position.copy(tc.getPoint(1)); tail.add(tuft);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const neck = new THREE.Object3D(); neck.position.set(0, 1.12, 0.74); root.add(neck);
  return { g, root, legs, head, tail, neck, kind: 'cow', lieDrop: 0.5 };
}

// ---------- poses ----------
export function poseToy(s, m, t, speed = 1) {
  const run = m.includes('run'), swim = m.includes('swim'), lie = m.includes('lie');
  const moving = m.includes('walk') || run || swim; const ph = t * speed * (run ? 9 : swim ? 4 : 5.2);
  const amp = run ? 0.7 : swim ? 0.6 : 0.42;
  s.legs.forEach((l, i) => { const off = i === 0 || i === 3 ? 0 : Math.PI; l.rotation.x = moving ? amp * Math.sin(ph + off) : 0; l.rotation.z = 0; });
  s.root.position.y = moving ? 0.025 * Math.abs(Math.sin(ph)) : 0.006 * Math.sin(t * 2.2);
  s.root.rotation.x = 0;
  s.head.rotation.set(s.kind === 'cow' ? 0.55 : 0, 0, 0);
  if (moving) s.head.position.y = (s.kind === 'cow' ? 1.2 : 0.92) + 0.015 * Math.sin(ph * 2);
  if (m.includes('idle')) s.head.rotation.y = 0.35 * Math.sin(t * 0.6);
  if (swim) { s.head.rotation.x += -0.25; }
  s.tail.rotation.y = 0.25 * Math.sin(t * (moving ? 3 : 1.4)); s.tail.rotation.x = moving ? 0.15 : 0;
  if (lie) { s.root.position.y = -s.lieDrop; s.legs.forEach((l, i) => { l.rotation.x = i < 2 ? -1.2 : -1.0; l.rotation.z = 0; }); s.head.rotation.y = 0.3 * Math.sin(t * 0.3); }
}
