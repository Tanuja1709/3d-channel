// Ground-level foreground along a route: dry grass tufts (cards), real shrubs and granite boulders (instanced Poly Haven meshes).
// Nothing is placed on the road, inside a `solid` rectangle (buildings, shrines, trees), or on top of another shrub/boulder.
import * as THREE from 'three';
import { NAT, strawCard, scatterCards } from '/lib3d/nature.js';
import { RectSet } from '/lib3d/street.js';

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

// Instance every mesh of a loaded model. list: [x, y, z, size, rotY, sink] -> size = largest extent in metres; sink = fraction buried.
export function instModel(id, list, { tint = null } = {}) {
  const g = new THREE.Group(); const src = NAT.models[id]; if (!src || !list.length) return g;
  src.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(src); const sz = bb.getSize(new THREE.Vector3()); const base = Math.max(sz.x, sz.y, sz.z);
  const o = new THREE.Object3D(); const M = new THREE.Matrix4();
  src.traverse((m) => { if (!m.isMesh) return;
    let mat = m.material; if (tint) { mat = mat.clone(); mat.color = new THREE.Color(tint); }
    const im = new THREE.InstancedMesh(m.geometry, mat, list.length); im.castShadow = true; im.receiveShadow = true;
    list.forEach(([x, y, z, size, ry, sink = 0], i) => { const k = size / base;
      o.position.set(x, y - bb.min.y * k - sink * sz.y * k, z); o.rotation.set(0, ry, 0); o.scale.setScalar(k); o.updateMatrix();
      M.multiplyMatrices(o.matrix, m.matrixWorld); im.setMatrixAt(i, M); });
    im.instanceMatrix.needsUpdate = true; g.add(im); });
  return g;
}

// R: resampled route, solid: RectSet of things to keep clear, dist(x,z): distance to the road centre line
export function roadside(R, heightAt, { solid, dist, roadHalf = 5, seed = 11, step = 2.0, near = 6.6, far = 42, boulders = [], shrubs = [] } = {}) {
  const r = rng(seed); const G = new THREE.Group(); const placed = new RectSet(8); const obst = [];
  const grass = [], bl = boulders.map(() => []), sl = shrubs.map(() => []);
  for (let s = 0; s < R.length; s += step) for (const side of [-1, 1]) for (let k = 0; k < 6; k++) {
    const u = r(); const lat = side * (near + (far - near) * u * u); const a = R.at(s + r() * step, lat); const x = a.p.x, z = a.p.z;
    if (dist(x, z) < roadHalf + 1.4) continue;
    const y = heightAt(x, z); const q = r();
    if (q < 0.02 && bl.length) { // granite boulder, half buried
      const size = 0.7 + r() * r() * 2.6; const rect = [x, z, size * 0.55, size * 0.55, 0];
      if (solid.hits(rect, 0.2) || placed.hits(rect, 0.3) || dist(x, z) < roadHalf + 1.4 + size * 0.6) continue;
      placed.add(rect); bl[(r() * bl.length) | 0].push([x, y, z, size, r() * 6.28, 0.18]); obst.push({ x, z, r: size * 0.55 }); continue; }
    if (q < 0.08 && sl.length) { // shrub
      const size = 1.6 + r() * 1.8; const rect = [x, z, size * 0.4, size * 0.4, 0];
      if (solid.hits(rect, 0.2) || placed.hits(rect, 0.2) || dist(x, z) < roadHalf + 1.4 + size * 0.4) continue;
      placed.add(rect); sl[(r() * sl.length) | 0].push([x, y, z, size, r() * 6.28, 0.02]); obst.push({ x, z, r: size * 0.4 }); continue; }
    if (q < 0.6) { const h = 0.45 + r() * 0.7; const rect = [x, z, h * 0.3, h * 0.3, 0];
      if (solid.hits(rect, 0) || placed.hits(rect, 0)) continue; grass.push([x, y - 0.04, z, h]); }
  }
  bl.forEach((list, i) => G.add(instModel(boulders[i].id, list, { tint: boulders[i].tint })));
  sl.forEach((list, i) => G.add(instModel(shrubs[i].id, list, { tint: shrubs[i].tint })));
  const cards = [strawCard({ seed: 4, hue: 50, green: 0.55, blades: 520 }), strawCard({ seed: 7, hue: 44, green: 0.3, blades: 520 })];
  cards.forEach((c, ci) => { const L = grass.filter((_, i) => i % 2 === ci); let j = 0; G.add(scatterCards(c, L.length, () => L[j++] || null, { planes: 3, jitter: 0.14, seed: 20 + ci, shadows: false, tint: 0xb8b8a8 })); });
  return { group: G, obst, stats: { grass: grass.length, boulders: bl.reduce((a, l) => a + l.length, 0), shrubs: sl.reduce((a, l) => a + l.length, 0) } };
}
