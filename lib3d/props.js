// Downloaded prop models (Sketchfab, CC-BY; credits in each folder's license.txt).
// loadProps({ key: url }) loads glTF files once. prop(key, { len, height, yaw }) returns a fresh clone,
// scaled so its longest horizontal side is `len` metres (or its height is `height`), centred on x/z,
// base on y = 0, wrapped in a group so callers can position and rotate it freely.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const PROPS = {};
export async function loadProps(map) {
  const gl = new GLTFLoader();
  await Promise.all(Object.entries(map).map(async ([k, url]) => {
    try { const g = await gl.loadAsync(url); PROPS[k] = g.scene; }
    catch (e) { console.warn('prop missing', k, e.message); }
  }));
}
export const hasProp = (k) => !!PROPS[k];
export function prop(k, { len = null, height = null, yaw = 0, shadows = true, tint = null } = {}) {
  const src = PROPS[k]; const g = new THREE.Group(); if (!src) return g;
  const o = src.clone(true); o.rotation.y = yaw; const inner = new THREE.Group(); inner.add(o); inner.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(inner); const sz = b.getSize(new THREE.Vector3());
  const s = height ? height / sz.y : len ? len / Math.max(sz.x, sz.z) : 1;
  const c = b.getCenter(new THREE.Vector3());
  inner.scale.setScalar(s); inner.position.set(-c.x * s, -b.min.y * s, -c.z * s);
  o.traverse((m) => { if (m.isMesh) { m.castShadow = shadows; m.receiveShadow = true;
    if (tint && m.material) { m.material = m.material.clone(); m.material.color?.multiply(new THREE.Color(tint)); } } });
  g.add(inner); return g;
}
