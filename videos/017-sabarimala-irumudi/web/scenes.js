// Small sets: studio (explainer table), forest trail with a cooking camp, the Guru Swami's room for the bundle tying.
import { THREE, std, mesh, box, makeSky, dayLights, makeTerrain, makeForest, noise, rng, clamp, newScene, glow } from './lib.js';
import { crowdMesh } from './site.js';
import { makePot } from './props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// warm cyclorama studio with a low wooden table; props are placed by film.js
export function buildStudio() {
  const scene = newScene({ env: 0.6, bg: 0xefe2c8 });
  const L = dayLights(scene, { sun: [2.5, 5, 4], intensity: 2.4, hemi: 0.8, size: 3, far: 20, color: 0xfff2dc, sky: 0xfff4e0, ground: 0xb08a5a });
  const floorG = new THREE.PlaneGeometry(30, 30); floorG.rotateX(-Math.PI / 2);
  scene.add(mesh(floorG, std(0xe9d9b8, { roughness: 0.95 }), { cast: false }));
  const back = mesh(new THREE.CylinderGeometry(8, 8, 10, 48, 1, true, Math.PI * 0.75, Math.PI * 0.5), std(0xefe2c8, { roughness: 1, side: THREE.BackSide }), { cast: false }); back.position.set(0, 5, 2); scene.add(back);
  const top = box(1.4, 0.05, 0.9, std(0x7a4a26, { roughness: 0.7 })); top.position.y = 0.72; scene.add(top);
  for (const [x, z] of [[-0.62, -0.38], [0.62, -0.38], [-0.62, 0.38], [0.62, 0.38]]) { const l = box(0.06, 0.7, 0.06, std(0x6a3e20)); l.position.set(x, 0.35, z); scene.add(l); }
  const cloth = box(0.9, 0.006, 0.6, std(0xa8241e, { roughness: 0.9 })); cloth.position.y = 0.748; scene.add(cloth);
  const key = new THREE.SpotLight(0xffe8c8, 30, 8, 0.6, 0.6); key.position.set(-1.2, 2.6, 1.8); key.target.position.set(0, 0.8, 0); scene.add(key, key.target);
  return { scene, L, TABLE_Y: 0.75 };
}

// forest trail: a path winding through tall trees; devotees in single file; a small camp with a cooking pot on three stones
export function buildForest() {
  const scene = newScene({ env: 0.45 }); scene.fog = new THREE.Fog(0xb8c8b0, 20, 140);
  makeSky(scene, { top: 0x5a8ac8, mid: 0xc8dccc, bottom: 0xdfe8dc, clouds: 6, seed: 7 });
  const L = dayLights(scene, { sun: [30, 40, 20], intensity: 2.2, hemi: 0.8, size: 30, target: [0, 0, 0], far: 160 });
  const path = (z) => Math.sin(z * 0.06) * 5;
  const h = (x, z) => noise.noise(x * 0.03, z * 0.03) * 2.5 + z * 0.12 + Math.max(0, Math.abs(x - path(z)) - 2) * 0.12;
  scene.add(makeTerrain({ size: 260, seg: 160, h, colorFn: (c, x, y, z) => { const n = noise.noise(x * 0.2, z * 0.2); if (Math.abs(x - path(z)) < 1.4) c.setRGB(0.55 + 0.04 * n, 0.43, 0.32); else c.setRGB(0.22 + 0.05 * n, 0.38 + 0.05 * n, 0.16); c.convertSRGBToLinear(); } }));
  // tall trunks + crowns
  const r = rng(4); const trunkG = new THREE.CylinderGeometry(0.25, 0.4, 1, 7); trunkG.translate(0, 0.5, 0);
  const trunks = new THREE.InstancedMesh(trunkG, std(0x4a3426, { roughness: 1 }), 420); const o = new THREE.Object3D(); const crowns = [];
  let k = 0; while (k < 420) { const x = (r() - 0.5) * 200, z = (r() - 0.5) * 200; if (Math.abs(x - path(z)) < 3.2) continue; const th = 8 + r() * 10; o.position.set(x, h(x, z), z); o.scale.set(1, th, 1); o.rotation.set(0, r() * 6, 0); o.updateMatrix(); trunks.setMatrixAt(k++, o.matrix); crowns.push([x, h(x, z) + th, z]); }
  trunks.castShadow = true; scene.add(trunks);
  let ci = 0; scene.add(makeForest(420, () => crowns[ci++ % crowns.length], { seed: 5, smin: 2.6, smax: 4.8, hue: [0.25, 0.34] }));
  scene.add(makeForest(500, (rr) => { for (;;) { const x = (rr() - 0.5) * 160, z = (rr() - 0.5) * 160; if (Math.abs(x - path(z)) > 2.2) return [x, h(x, z) - 0.6, z]; } }, { seed: 8, smin: 0.5, smax: 1.3, hue: [0.22, 0.3] }));
  // single file of devotees walking up the path (toward -Z)
  const Q = crowdMesh(40, (rr, i) => { const z = 6 - i * 2.2; const x = path(z) + (rr() - 0.5) * 0.4; return [x, h(x, z), z, Math.PI + Math.atan(0.06 * 5 * Math.cos(z * 0.06))]; }, { seed: 11 });
  scene.add(Q);
  // camp: three stones, fire, pot
  const C = V(path(14) + 3.0, 0, 14); C.y = h(C.x, C.z);
  const camp = new THREE.Group(); camp.position.copy(C); scene.add(camp);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const s = mesh(new THREE.DodecahedronGeometry(0.13, 0), std(0x6a6460, { flatShading: true })); s.position.set(Math.cos(a) * 0.17, 0.08, Math.sin(a) * 0.17); camp.add(s); }
  const pot = makePot(1.0); pot.position.y = 0.17; camp.add(pot);
  const fireS = glow(0xff9a30, 0.7, 0.9); fireS.position.y = 0.12; camp.add(fireS);
  const fl = new THREE.PointLight(0xff8a30, 4, 5, 1.6); fl.position.y = 0.4; camp.add(fl);
  const update = (t) => { fireS.material.opacity = 0.75 + 0.2 * Math.sin(t * 19) * Math.sin(t * 7); fl.intensity = 3.5 + Math.sin(t * 13); };
  return { scene, L, path, h, camp: C, update };
}

// Guru Swami's room: red-oxide floor, lime wall, tall brass lamp, a framed glow on the wall (no deity image)
export function buildRoom() {
  const scene = newScene({ env: 0.35, bg: 0x2a1c14 });
  const L = dayLights(scene, { sun: [3, 6, 5], intensity: 0.9, hemi: 0.45, size: 5, far: 20, color: 0xffd8a8, sky: 0xffe0b8, ground: 0x6a3020 });
  const fl = box(10, 0.1, 10, std(0x8a2a1c, { roughness: 0.35 })); fl.position.y = -0.05; scene.add(fl);
  const wall = box(10, 4, 0.2, std(0xe8dcc0, { roughness: 0.95 })); wall.position.set(0, 2, -2.2); scene.add(wall);
  const dado = box(10, 0.9, 0.22, std(0xb0462c)); dado.position.set(0, 0.45, -2.18); scene.add(dado);
  const frame = box(0.9, 1.2, 0.06, std(0xd8a040, { metalness: 0.8, roughness: 0.3 })); frame.position.set(0, 2.0, -2.08); scene.add(frame);
  const inner = box(0.72, 1.0, 0.02, new THREE.MeshBasicMaterial({ color: 0xffd890, toneMapped: false })); inner.position.set(0, 2.0, -2.04); scene.add(inner);
  const g1 = glow(0xffc060, 2.4, 0.4); g1.position.set(0, 2.0, -1.95); scene.add(g1);
  const mat = box(1.8, 0.02, 1.0, std(0xd8b46a, { roughness: 1 })); mat.position.set(0, 0.01, 0); scene.add(mat);
  return { scene, L };
}
