// Code-built low-poly people (no downloaded models): jointed so they can walk, carry the irumudi, kneel, sit and throw.
// Joint convention: limbs hang along -Y from their pivot. Forward swing is a negative X rotation; the left arm (at +X) goes out with +Z.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THREE, std, mesh } from './lib.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DOWN = new THREE.Vector3(0, -1, 0);
const M = {};
const mat = (c, o = {}) => { const k = c + JSON.stringify(o); return M[k] || (M[k] = std(c, { roughness: 0.78, ...o })); };
const cyl = (r0, r1, h, m, seg = 10) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.translate(0, -h / 2, 0); return mesh(g, m); };
const sph = (r, m, ws = 14, hs = 10) => mesh(new THREE.SphereGeometry(r, ws, hs), m);

export const SKINS = [0x8d5a3b, 0x7a4b30, 0x9c6a47, 0x6e4229];

export function makePerson({ shirt = 0x1a1a1e, lower = 'dhoti', lowerColor = 0x1a1a1e, skin = 0x8d5a3b, hair = 0x16100b, beard = true, female = false,
  bare = false, sash = null, mala = true, chain = false, height = 1.0, sleeves = 'half' } = {}) {
  const g = new THREE.Group(); const sk = mat(skin, { roughness: 0.62 }), sh = mat(shirt), lo = mat(lowerColor);
  const J = {};
  const hips = new THREE.Group(); hips.position.y = 0.94; g.add(hips); J.hips = hips;
  // legs (coloured like the lower garment; feet bare)
  for (const s of [1, -1]) {
    const hip = new THREE.Group(); hip.position.set(0.095 * s, 0, 0); hips.add(hip);
    hip.add(cyl(0.085, 0.07, 0.44, lo));
    const knee = new THREE.Group(); knee.position.y = -0.44; hip.add(knee);
    knee.add(cyl(0.066, 0.052, 0.42, lower === 'pants' ? lo : sk));
    const foot = mesh(new THREE.BoxGeometry(0.09, 0.06, 0.22), sk); foot.position.set(0, -0.44, 0.05); knee.add(foot);
    J[s > 0 ? 'lHip' : 'rHip'] = hip; J[s > 0 ? 'lKnee' : 'rKnee'] = knee;
  }
  // dhoti / saree tube: hangs from the waist, hides the legs while standing or walking
  const tube = mesh(new THREE.CylinderGeometry(female ? 0.2 : 0.18, female ? 0.27 : 0.23, 0.84, 14, 1, true), lo); tube.material.side = THREE.DoubleSide; tube.position.y = -0.34; hips.add(tube); J.tube = tube;
  tube.visible = lower !== 'pants';
  if (lower === 'dhoti') { const fold = mesh(new THREE.BoxGeometry(0.05, 0.6, 0.03), mat(lowerColor === 0x1a1a1e ? 0x2a2a30 : lowerColor)); fold.position.set(0.03, -0.3, 0.205); fold.rotation.x = -0.06; hips.add(fold); }
  // torso
  const spine = new THREE.Group(); spine.position.y = 0.04; hips.add(spine); J.spine = spine;
  const torsoG = new THREE.CapsuleGeometry(0.16, 0.34, 6, 14); torsoG.scale(1.25, 1, 0.78); torsoG.translate(0, 0.28, 0);
  spine.add(mesh(torsoG, bare ? sk : sh));
  if (female) { const p = mesh(new THREE.BoxGeometry(0.1, 0.62, 0.36), lo); p.position.set(0.02, 0.28, 0.02); p.rotation.z = 0.55; spine.add(p); }
  if (sash) { const s2 = mesh(new THREE.BoxGeometry(0.09, 0.66, 0.34), mat(sash)); s2.position.set(-0.01, 0.3, 0.01); s2.rotation.z = -0.6; spine.add(s2); }
  if (mala) { const m = mesh(new THREE.TorusGeometry(0.115, 0.013, 6, 28), mat(0x5a2e18, { roughness: 0.5 })); m.position.set(0, 0.47, 0.06); m.rotation.x = Math.PI / 2 - 0.55; m.scale.set(1, 1.35, 1); spine.add(m);
    const pend = sph(0.025, mat(0xd8a040, { metalness: 0.8, roughness: 0.35 }), 8, 6); pend.position.set(0, 0.35, 0.13); spine.add(pend); }
  if (chain) { const c = mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 28), mat(0xffc04a, { metalness: 1, roughness: 0.25 })); c.position.set(0, 0.5, 0.07); c.rotation.x = Math.PI / 2 - 0.5; c.scale.set(1, 1.3, 1); spine.add(c); }
  // head
  const neck = new THREE.Group(); neck.position.y = 0.6; spine.add(neck); J.head = neck;
  { const nk = cyl(0.045, 0.05, 0.08, sk); nk.position.y = 0.08; neck.add(nk); }
  const head = sph(0.11, sk, 18, 14); head.scale.set(0.92, 1.1, 1); head.position.y = 0.17; neck.add(head);
  const hm = mat(hair, { roughness: 0.55 });
  const cap = mesh(new THREE.SphereGeometry(0.116, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), hm); cap.scale.set(0.95, 1.1, 1.02); cap.position.set(0, 0.18, -0.012); cap.rotation.x = -0.3; neck.add(cap);
  if (female) { const bun = sph(0.06, hm); bun.position.set(0, 0.16, -0.12); neck.add(bun); }
  // short trimmed beard along the jaw + moustache, eyes with whites and brows (reads as a face, not a mask)
  if (beard && !female) { const bm = mat(0x2a1a10, { roughness: 0.75 });
    const b = mesh(new THREE.SphereGeometry(0.104, 16, 8, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.64, Math.PI * 0.2), bm); b.scale.set(0.93, 1.1, 1.02); b.position.set(0, 0.168, 0.0); neck.add(b);
    const mo = mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), bm); mo.position.set(0, 0.137, 0.103); neck.add(mo); }
  const eyeM = mat(0x120c08, { roughness: 0.3 }), whiteM = mat(0xf4efe6, { roughness: 0.4 }), browM = mat(hair, { roughness: 0.7 });
  for (const s of [1, -1]) { const w = sph(0.017, whiteM, 10, 8); w.scale.set(1.2, 0.8, 0.5); w.position.set(0.037 * s, 0.195, 0.096); neck.add(w);
    const e = sph(0.009, eyeM, 8, 6); e.position.set(0.037 * s, 0.195, 0.104); neck.add(e);
    const br = mesh(new THREE.BoxGeometry(0.032, 0.007, 0.01), browM); br.position.set(0.038 * s, 0.218, 0.1); br.rotation.z = -0.12 * s; neck.add(br); }
  if (!beard || female) { const lip = mesh(new THREE.BoxGeometry(0.03, 0.006, 0.008), mat(0x5a2a22)); lip.position.set(0, 0.132, 0.104); neck.add(lip); }
  const nose = mesh(new THREE.ConeGeometry(0.016, 0.04, 6), sk); nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.17, 0.11); neck.add(nose);
  // arms
  for (const s of [1, -1]) {
    const shd = new THREE.Group(); shd.position.set(0.215 * s, 0.5, 0); spine.add(shd);
    shd.add(cyl(0.06, 0.05, 0.29, sleeves === 'none' || bare ? sk : sh));
    if (sleeves === 'half' && !bare) { const sl = cyl(0.064, 0.062, 0.15, sh); shd.add(sl); }
    const el = new THREE.Group(); el.position.y = -0.29; shd.add(el);
    el.add(cyl(0.047, 0.038, 0.26, sleeves === 'full' && !bare ? sh : sk));
    const hand = sph(0.045, sk, 10, 8); hand.scale.set(0.8, 1.15, 0.6); hand.position.y = -0.3; el.add(hand);
    J[s > 0 ? 'lSh' : 'rSh'] = shd; J[s > 0 ? 'lEl' : 'rEl'] = el; J[s > 0 ? 'lHand' : 'rHand'] = hand;
  }
  g.scale.setScalar(height);
  const P = { group: g, J,
    // pose: {joint: [rx, ry, rz]} ; joints missing from the pose are reset to rest
    // pose: euler {joint: [rx, ry, rz]} for hips/spine/head, and aim directions (in the parent's space, +Z forward, +X his left)
    // for the limbs: lArm/lFore, rArm/rFore, lThigh/lCalf, rThigh/rCalf. Anything missing goes back to rest.
    pose(p = {}) { for (const k of ['hips', 'spine', 'head', 'lSh', 'lEl', 'rSh', 'rEl', 'lHip', 'lKnee', 'rHip', 'rKnee']) { const r = p[k] || [0, 0, 0]; J[k].rotation.set(r[0], r[1], r[2]); }
      for (const [up, lo, a, b] of [['lSh', 'lEl', 'lArm', 'lFore'], ['rSh', 'rEl', 'rArm', 'rFore'], ['lHip', 'lKnee', 'lThigh', 'lCalf'], ['rHip', 'rKnee', 'rThigh', 'rCalf']]) {
        if (!p[a]) continue; const qa = new THREE.Quaternion().setFromUnitVectors(DOWN, V(...p[a]).normalize()); J[up].quaternion.copy(qa);
        if (p[b]) { const d = V(...p[b]).normalize().applyQuaternion(qa.clone().invert()); J[lo].quaternion.setFromUnitVectors(DOWN, d); } }
      J.hips.position.y = 0.94 - (p.drop || 0); J.tube.visible = lower !== 'pants' && !p.sit; return P; },
    // walk cycle on top of a pose (legs and free arms swing)
    walk(ph, amt = 1, p = {}) { P.pose(p); const a = Math.sin(ph) * 0.42 * amt, b = Math.max(0, -Math.sin(ph)) * 0.5 * amt, c = Math.max(0, Math.sin(ph)) * 0.5 * amt;
      J.lHip.rotation.x = -a; J.rHip.rotation.x = a; J.lKnee.rotation.x = c; J.rKnee.rotation.x = b; J.hips.position.y = 0.94 - Math.abs(Math.cos(ph)) * 0.025 * amt;
      if (!p.lArm || p.lArm[1] < -0.8) J.lSh.rotation.x += a * 0.7; if (!p.rArm || p.rArm[1] < -0.8) J.rSh.rotation.x += -a * 0.7; return P; },
    hand(side = 'r') { return J[side + 'Hand'].getWorldPosition(V(0, 0, 0)); },
    headTop() { g.updateMatrixWorld(true); return J.head.localToWorld(V(0, 0.3, 0)); },
  };
  return P.pose();
}

// common poses
export const POSE = {
  stand: { lArm: [0.12, -1, 0.02], rArm: [-0.12, -1, 0.02] },
  // right hand up, resting on the bundle on the head
  carry: { rArm: [-0.5, 0.86, 0.12], rFore: [0.81, 0.58, 0.05], lArm: [0.12, -1, 0.05] },
  carry2: { rArm: [-0.5, 0.86, 0.12], rFore: [0.81, 0.58, 0.05], lArm: [0.5, 0.86, 0.12], lFore: [-0.81, 0.58, 0.05] },
  namaste: { lArm: [0.05, -0.85, 0.5], lFore: [-0.76, 0.47, 0.45], rArm: [-0.05, -0.85, 0.5], rFore: [0.76, 0.47, 0.45], head: [0.12, 0, 0] },
  offer: { lArm: [0.1, -0.45, 0.9], lFore: [-0.15, 0.05, 1], rArm: [-0.1, -0.45, 0.9], rFore: [0.15, 0.05, 1], spine: [0.1, 0, 0], head: [0.15, 0, 0] },
  hold: { lArm: [0.15, -0.9, 0.3], lFore: [-0.35, 0.25, 0.9], rArm: [-0.15, -0.9, 0.3], rFore: [0.35, 0.25, 0.9], head: [0.3, 0, 0] },
  stop: { rArm: [-0.1, -0.05, 1], rFore: [-0.05, 0.3, 1], lArm: [0.12, -1, 0.05] },
  showCash: { rArm: [-0.15, -0.6, 0.8], rFore: [0, 0.25, 1], lArm: [0.2, -0.55, 0.8], lFore: [-0.1, 0.35, 1] },
  throwBack: { rArm: [-0.35, 0.55, -0.75], rFore: [0, 0.9, -0.4], lArm: [0.3, -0.5, 0.8], spine: [-0.1, 0.3, 0] },
  throwFwd: { rArm: [-0.1, 0.25, 1], rFore: [0, 0.1, 1], lArm: [0.2, -0.9, -0.2], spine: [0.12, -0.25, 0] },
  sitCross: { sit: true, drop: 0.78, lThigh: [0.9, 0, 0.45], lCalf: [-0.85, 0, 0.5], rThigh: [-0.9, 0, 0.45], rCalf: [0.85, 0, 0.5],
    lArm: [0.15, -0.8, 0.55], lFore: [-0.2, -0.1, 1], rArm: [-0.15, -0.8, 0.55], rFore: [0.2, -0.1, 1] },
  kneel: { sit: true, drop: 0.45, lThigh: [0.08, -1, 0.08], lCalf: [0, -0.1, -1], rThigh: [-0.08, -1, 0.08], rCalf: [0, -0.1, -1],
    lArm: [0.05, -0.85, 0.5], lFore: [-0.76, 0.47, 0.45], rArm: [-0.05, -0.85, 0.5], rFore: [0.76, 0.47, 0.45], head: [0.25, 0, 0] },
  cook: { sit: true, drop: 0.55, lThigh: [0.25, 0.25, 1], lCalf: [0, -1, -0.3], rThigh: [-0.25, 0.25, 1], rCalf: [0, -1, -0.3], spine: [0.3, 0, 0],
    lArm: [0.15, -0.6, 0.8], lFore: [-0.1, -0.3, 1], rArm: [-0.15, -0.6, 0.8], rFore: [0.1, -0.3, 1] },
};

// bake a posed person into one vertex-coloured geometry (for instanced crowds)
export function bakePerson(P) {
  P.group.updateMatrixWorld(true); const parts = [];
  P.group.traverse((o) => { if (!o.isMesh || !o.visible) return; let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) vis = false; if (!vis) return;
    const g = o.geometry.clone().toNonIndexed(); g.applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const c = o.material.userData.base ? new THREE.Color(o.material.userData.base) : o.material.color; const n = g.attributes.position.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); });
  return mergeGeometries(parts);
}
