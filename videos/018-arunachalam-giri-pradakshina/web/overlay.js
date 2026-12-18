// Map and story overlays for 018: Telugu labels (constant screen size), the girivalam ring that draws itself,
// night lamp ring, far-away crowd dots, a ridge tracer (gold line on the hill's real silhouette, from the DEM),
// a gold lingam outline, in-world road boards and a full moon.
import * as THREE from 'three';

export const FONT = '"Nirmala UI","Gautami","Noto Sans Telugu",sans-serif';
const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

// screen-size label (sizeAttenuation off): h = fraction of screen height
export function label(text, { size = 88, color = '#ffffff', stroke = 'rgba(20,10,0,0.85)', h = 0.05, gold = false } = {}) {
  const c = document.createElement('canvas'); const g = c.getContext('2d'); g.font = `bold ${size}px ${FONT}`;
  const w = Math.ceil(g.measureText(text).width + size * 0.9), hh = Math.ceil(size * 1.6); c.width = w; c.height = hh;
  g.font = `bold ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = size * 0.16; g.strokeStyle = stroke; g.strokeText(text, w / 2, hh / 2 + size * 0.05);
  g.fillStyle = gold ? '#FFD23F' : color; g.fillText(text, w / 2, hh / 2 + size * 0.05);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false }));
  s.scale.set(h * w / hh, h, 1); s.renderOrder = 20; s.visible = false; s.userData.base = s.scale.clone(); return s;
}
export function dot(color = 0xffd23f, h = 0.022) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.35, 'rgba(255,210,63,1)'); gr.addColorStop(0.6, 'rgba(255,170,40,0.45)'); gr.addColorStop(1, 'rgba(255,150,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color, sizeAttenuation: false, depthTest: false, transparent: true, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  s.scale.set(h, h, 1); s.renderOrder = 19; s.visible = false; s.userData.base = s.scale.clone(); return s;
}

// the girivalam ring as a glowing tube along the route; draw(f) reveals 0..1 of it from the start (Indra lingam), clockwise
export function ringTube(R, { radius = 7, lift = 4, color = 0xffc84a } = {}) {
  const pts = []; for (let i = 0; i < R.pts.length; i += 3) pts.push(R.pts[i].clone().add(new THREE.Vector3(0, lift, 0))); pts.push(pts[0].clone());
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); const seg = pts.length * 2, rad = 6;
  const geo = new THREE.TubeGeometry(curve, seg, radius, rad, false);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = 5; m.visible = false; m.frustumCulled = false;
  const per = rad * 6; m.userData.draw = (f) => { geo.setDrawRange(0, Math.max(0, Math.round(seg * Math.min(1, f))) * per); };
  m.userData.draw(1); return m;
}
// night lamps + oil lamps of walkers along the whole road: tiny warm points
export function ringLights(R, { every = 2.2, seed = 3 } = {}) {
  const r = rng(seed); const P = [], C = [];
  for (let s = 0; s < R.length; s += every) for (const lat of [-4.6, -2.8, -1.2, 4.6]) { if (r() < 0.35) continue; const a = R.at(s + r() * every, lat + (r() - 0.5) * 0.8); P.push(a.p.x, a.p.y + 1.2 + r() * 1.5, a.p.z);
    const k = 0.7 + r() * 0.3; C.push(1.0 * k, (0.72 + r() * 0.12) * k, 0.38 * k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  m.visible = false; m.frustumCulled = false; return m;
}
// far crowd: instanced little people-shaped capsules in the four left lanes, one speed per lane (never overlap, never seen up close)
export function crowdDots(R, { lanes = [-1.4, -2.35, -3.3, -4.25], gap = 2.6, seed = 5 } = {}) {
  const r = rng(seed); const list = [];
  lanes.forEach((lat, li) => { for (let s = r() * gap; s < R.length - 1; s += gap * (0.8 + r() * 0.9)) list.push({ s, lat: lat + (r() - 0.5) * 0.25, li }); });
  const geo = new THREE.CapsuleGeometry(0.24, 1.2, 3, 8); geo.translate(0, 0.84, 0);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), list.length); const c = new THREE.Color();
  const COL = [0xf2efe6, 0xf2efe6, 0xe8892c, 0xf0ede4, 0xc9672a, 0xd9c48f, 0x8c2a2a, 0xf5f4ef];
  list.forEach((p, i) => { c.setHex(COL[i % COL.length]); im.setColorAt(i, c); }); im.instanceColor.needsUpdate = true; im.visible = false; im.frustumCulled = false;
  const o = new THREE.Object3D();
  im.userData.place = (t, spd = 1.15) => { list.forEach((p, i) => { const f = 0.9 + 0.04 * p.li; const a = R.at(p.s + spd * f * t, p.lat); o.position.set(a.p.x, a.p.y + 0.06, a.p.z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.instanceMatrix.needsUpdate = true; };
  return im;
}

// ridge tracer: from the camera, find the terrain silhouette (max elevation angle per azimuth) and build a gold strip on it
export function ridge(heightAt, cam, { n = 150, far = 14000, peaks = 0, minSep = 0.07 } = {}) {
  cam.updateMatrixWorld(true); const p = cam.position.clone(); const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x); const hf = Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * cam.aspect) * 0.98;
  const S = [];
  for (let i = 0; i < n; i++) { const a = -hf + 2 * hf * i / (n - 1); const dir = fwd.clone().multiplyScalar(Math.cos(a)).addScaledVector(right, Math.sin(a));
    let best = -1e9, bd = 0; for (let d = 60; d < far; d *= 1.012) { const x = p.x + dir.x * d, z = p.z + dir.z * d; const e = (heightAt(x, z) - p.y) / d; if (e > best) { best = e; bd = d; } }
    S.push({ a, e: best, d: bd, q: new THREE.Vector3(p.x + dir.x * bd, heightAt(p.x + dir.x * bd, p.z + dir.z * bd), p.z + dir.z * bd) }); }
  // smooth the elevation a little, keep only the hill (drop the flat horizon on both sides)
  const top = Math.max(...S.map((s) => s.e)); const keep = S.filter((s) => s.e > top - (top - Math.min(...S.map((q) => q.e))) * 0.75);
  const pos = [], idx = []; keep.forEach((s, i) => { const w = s.d * 0.0034; const q = s.q.clone().lerp(p, 0.004);
    pos.push(q.x, q.y + w, q.z, q.x, q.y - w, q.z); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  m.renderOrder = 18; m.frustumCulled = false; const segs = keep.length - 1; m.userData.draw = (f) => g.setDrawRange(0, Math.round(segs * Math.min(1, Math.max(0, f))) * 6);
  // peaks: local maxima of elevation angle, most prominent first, kept apart
  let pk = [];
  if (peaks) { for (let i = 2; i < keep.length - 2; i++) { const e = keep[i].e; if (e >= keep[i - 1].e && e >= keep[i + 1].e && e >= keep[i - 2].e && e >= keep[i + 2].e) {
        let l = e, rr = e; for (let j = i - 1; j >= 0; j--) { l = Math.min(l, keep[j].e); if (keep[j].e > e) break; } for (let j = i + 1; j < keep.length; j++) { rr = Math.min(rr, keep[j].e); if (keep[j].e > e) break; }
        pk.push({ i, prom: e - Math.max(l, rr), q: keep[i].q, a: keep[i].a }); } }
    pk.sort((a, b) => b.prom - a.prom); const sel = []; for (const c of pk) { if (sel.every((s) => Math.abs(s.a - c.a) > minSep * 2 * hf)) sel.push(c); if (sel.length >= peaks) break; }
    pk = sel.sort((a, b) => a.a - b.a); }
  return { mesh: m, peaks: pk };
}

// the gold lingam outline (bana on its pitha), a camera-facing card placed in front of the hill
export function lingamOutline() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  g.strokeStyle = '#FFD23F'; g.lineWidth = 9; g.lineJoin = 'round'; g.shadowColor = 'rgba(255,190,60,0.9)'; g.shadowBlur = 22;
  g.beginPath(); g.moveTo(170, 360); g.lineTo(170, 190); g.bezierCurveTo(170, 60, 342, 60, 342, 190); g.lineTo(342, 360); g.stroke(); // bana
  g.beginPath(); g.moveTo(60, 360); g.lineTo(452, 360); g.lineTo(430, 410); g.lineTo(82, 410); g.closePath(); g.stroke(); // pitha
  g.beginPath(); g.moveTo(452, 372); g.lineTo(500, 380); g.lineTo(500, 396); g.lineTo(446, 398); g.stroke(); // spout
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, opacity: 0 }));
  s.renderOrder = 18; s.visible = false; return s;
}

// in-world road board on two posts (text is part of the world: real boards name the lingams and Nandi darsanam)
export function board(lines, { w = 2.4, h = 1.2, bg = '#1d5ca8', fg = '#ffffff', edge = '#ffffff', post = 2.1 } = {}) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = edge; g.lineWidth = 10; g.strokeRect(12, 12, c.width - 24, c.height - 24);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((ln, i) => { let sz = ln.size || 64; g.font = `bold ${sz}px ${FONT}`; const tw = g.measureText(ln.t).width; if (tw > c.width - 70) { sz = Math.floor(sz * (c.width - 70) / tw); g.font = `bold ${sz}px ${FONT}`; } g.fillText(ln.t, c.width / 2, c.height * (i + 1) / (lines.length + 1)); });
  // light dust
  const gr = g.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(70,50,30,0.25)'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const grp = new THREE.Group(); const face = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), [0, 0, 0, 0, 0, 0].map((_, i) => i === 4 ? new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: 0x8a8a88 })));
  face.position.y = post + h / 2; grp.add(face);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, post + h, 8), new THREE.MeshStandardMaterial({ color: 0x77777a, metalness: 0.5, roughness: 0.5 })); p.position.set(x, (post + h) / 2, -0.06); grp.add(p); }
  grp.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return grp;
}

export function moon() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const r = rng(8);
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,252,238,1)'); gr.addColorStop(0.36, 'rgba(250,246,230,1)'); gr.addColorStop(0.4, 'rgba(240,236,220,0.35)'); gr.addColorStop(1, 'rgba(200,210,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = r() * 32; g.fillStyle = `rgba(150,150,145,${0.15 + r() * 0.2})`; g.beginPath(); g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 6 + r() * 14, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.scale.set(0.16, 0.16, 1); s.renderOrder = -5; s.visible = false; return s;
}
