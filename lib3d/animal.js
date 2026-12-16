// Rigged animals from glTF (e.g. Sketchfab CC-BY downloads), with a procedural stand-in when the file is missing.
// animal(key) -> { group, pose(match, t), real, clips }. pose() picks the first clip whose name contains `match`.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { toyTiger, toyCow, poseToy } from './toyanimals.js';

const SRC = {};
export async function loadAnimal(key, url) {
  try { const g = await new GLTFLoader().loadAsync(url); SRC[key] = g; console.log('animal ok', key, g.animations.map((a) => a.name).join(' | ')); }
  catch (e) { SRC[key] = null; console.log('animal missing', key); }
}
export const animalClips = (key) => (SRC[key] ? SRC[key].animations.map((a) => a.name) : []);

function stripeTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#c9671d'); gr.addColorStop(0.55, '#e08a2e'); gr.addColorStop(0.8, '#f3e2c8'); gr.addColorStop(1, '#fbf3e6');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256); g.fillStyle = '#1a120c';
  for (let i = 0; i < 26; i++) { const x = 10 + i * 19.5 + Math.sin(i * 2.1) * 4, w = 5 + (i % 3) * 2.5; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 10, 60, x + 2, 150); g.lineTo(x + w, 150); g.quadraticCurveTo(x + 10 + w, 60, x + w, 0); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// stand-in tiger: ellipsoid body, head, legs that swing with a walk cycle, tail. ~2.6 m long, 1 m tall, faces +Z.
function standIn(kind) {
  const g = new THREE.Group(); const tex = stripeTex();
  const fur = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const cream = new THREE.MeshStandardMaterial({ color: kind === 'cow' ? 0xe9e4da : 0xf3e5cc, roughness: 0.9 });
  const mat = kind === 'cow' ? cream : fur;
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), mat); body.scale.set(0.42, 0.42, 0.95); body.position.y = 0.82; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 14), mat); head.scale.set(1, 0.92, 1.1); head.position.set(0, 0.98, 1.02); g.add(head);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 10), cream); muzzle.position.set(0, 0.9, 1.25); g.add(muzzle);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat); e.position.set(s * 0.17, 1.2, 0.98); g.add(e); }
  const legs = [];
  for (const [x, z] of [[-0.2, 0.6], [0.2, 0.6], [-0.2, -0.6], [0.2, -0.6]]) {
    const pv = new THREE.Group(); pv.position.set(x, 0.8, z); g.add(pv);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.8, 10), mat); l.position.y = -0.4; pv.add(l);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), cream); paw.position.set(0, -0.8, 0.04); pv.add(paw); legs.push(pv);
  }
  const tailPts = [[0, 0.85, -0.9], [0, 0.7, -1.3], [0, 0.55, -1.6], [0, 0.6, -1.85]].map((p) => new THREE.Vector3(...p));
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tailPts), 16, 0.05, 8), mat); g.add(tail);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const neck = new THREE.Object3D(); neck.position.set(0, 0.98, 0.78); g.add(neck);
  return { g, legs, body, head, neck };
}

export function animal(key, { height = 1.05, yaw = 0, kind = 'tiger', pick = null } = {}) {
  const group = new THREE.Group(); const src = SRC[key];
  if (src) {
    const obj = SkeletonUtils.clone(src.scene); const holder = new THREE.Group(); const roller = new THREE.Group(); holder.add(roller); roller.add(obj); holder.rotation.y = yaw; group.add(holder);
    // files holding several variants side by side (e.g. three cows): keep only the rig whose name contains `pick`
    if (pick) { const root = obj.getObjectByName('GLTF_SceneRootNode') || obj; for (const c of [...root.children]) { if (!c.name.includes(pick)) root.remove(c); else c.position.x = 0; } }
    obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj); const sz = box.getSize(new THREE.Vector3());
    const k = height / sz.y; obj.scale.multiplyScalar(k); obj.position.y -= box.min.y * k; obj.position.x -= (box.min.x + box.max.x) / 2 * k; obj.position.z -= (box.min.z + box.max.z) / 2 * k;
    const width = Math.min(sz.x, sz.z) * k; const rollAxis = sz.x > sz.z ? 'x' : 'z';
    const mixer = new THREE.AnimationMixer(obj); const acts = {};
    const byName = (m) => src.animations.find((a) => a.name.toLowerCase() === m.toLowerCase()) || src.animations.find((a) => a.name.toLowerCase().includes(m.toLowerCase()));
    const bones = {}; obj.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    const play = (c, time) => { mixer.stopAllAction(); const a = (acts[c.name] ||= mixer.clipAction(c)); a.reset(); a.play(); a.time = ((time % c.duration) + c.duration) % c.duration; mixer.update(0); };
    return { group, real: true, clips: src.animations.map((a) => a.name), bones, width, roller,
      upWorld() { const q = new THREE.Quaternion(); roller.getWorldQuaternion(q); return new THREE.Vector3(0, 1, 0).applyQuaternion(q); },
      // idle / lie have no clip in most packs: hold a calm frame of the walk; lie = rolled onto its side (sedated)
      pose(m, t, speed = 1) {
        const lie = m.includes('lie'); roller.rotation.set(0, 0, 0); roller.position.y = 0;
        let c = byName(m), time = t * speed;
        if (!c && (m.includes('idle') || lie)) { c = byName('walk') || src.animations[0]; time = 0.02; }
        if (!c && m.includes('swim')) { c = byName('walk'); time = t * speed * 0.7; }
        if (!c) c = src.animations[0]; if (c) play(c, time);
        if (lie) { const ax = rollAxis === 'x' ? 'x' : 'z'; roller.rotation[ax] = Math.PI / 2 * 0.96; roller.position.y = width * 0.42; } // roll about the body's long axis
      },
      neck: null };
  }
  // no model file: stylised toy animal (smooth shapes, painted stripes), scaled to the requested height
  const s = kind === 'cow' ? toyCow() : toyTiger(); s.g.scale.setScalar(height / (kind === 'cow' ? 1.5 : 1.05)); group.add(s.g);
  return { group, real: false, clips: ['walk', 'idle', 'lie', 'swim', 'run'], neck: s.neck, pose(m, t, speed = 1) { poseToy(s, m, t, speed); } };
}
