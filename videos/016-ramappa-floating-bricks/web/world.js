// 016 Ramappa: scenes. Each build*() returns { scene, ... } with its own lights.
import { scatterCards, placeModels, groundMat, useSky } from '/lib3d/nature.js';
import { hasProp, prop } from '/lib3d/props.js';
import { THREE, std, mesh, box, makeSky, dayLights, makeTerrain, noise, rng, clamp, lerp, softTexture, glow, newScene } from './lib.js';
import { buildTemple, stoneTextures, PH } from './temple.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TEX = {};

export function rippleNormal(rep = 40) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const f = (u, v) => noise.noise(u * 0.05, v * 0.05) * 0.6 + noise.noise(u * 0.13 + 7, v * 0.13) * 0.4;
    const dx = f(x + 1, y) - f(x - 1, y), dy = f(x, y + 1) - f(x, y - 1); const i = (y * 256 + x) * 4;
    img.data[i] = 128 + dx * 160; img.data[i + 1] = 128 + dy * 160; img.data[i + 2] = 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t;
}
function trees(n, sampler, seed = 1, tint = 0xffffff) {
  const g = new THREE.Group();
  g.add(scatterCards('island_tree_02', Math.ceil(n * 0.55), (r) => { const p = sampler(r); return p && [p[0], p[1], p[2], 9 + r() * 7]; }, { seed, tint }));
  g.add(scatterCards('searsia_lucida', Math.ceil(n * 0.45), (r) => { const p = sampler(r); return p && [p[0], p[1], p[2], 4 + r() * 3.5]; }, { seed: seed + 50, tint }));
  return g;
}

// ---------------- SITE: Ramappa temple at Palampet, lake to the west ----------------
export function buildSite() {
  const scene = newScene({ env: 0.5, fog: [0xd9cbb8, 140, 900] });
  useSky(scene, 'mpumalanga_veld_puresky', { env: 0.55, bg: 1, rotY: 1.2 });
  const L = dayLights(scene, { sun: [70, 60, 45], intensity: 3.2, hemi: 0.75, size: 45, color: 0xffe2bc, ground: 0x8a5a3a, far: 300, mapSize: 4096 });
  TEX.stone ||= stoneTextures();
  const T = buildTemple({ T: TEX.stone }); scene.add(T.group);
  // ground: red laterite around the temple, dry grass further out; lake to the west
  const hgt = (x, z) => { const d = Math.hypot(x, z); const lake = x < -70 ? -2.2 * smooth(-70, -95, x) : 0; return noise.noise(x * 0.01, z * 0.01) * 1.4 * smooth(45, 120, d) + lake; };
  const gm = groundMat('dry_ground_01', 70, { tint: 0xe0b89a });
  const gg = new THREE.PlaneGeometry(900, 900, 200, 200); gg.rotateX(-Math.PI / 2); const gp = gg.attributes.position; for (let i = 0; i < gp.count; i++) gp.setY(i, hgt(gp.getX(i), gp.getZ(i))); gg.computeVertexNormals();
  const ground = mesh(gg, gm, { cast: false }); ground.position.y = -0.02; scene.add(ground);
  const nrm = rippleNormal(30);
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(700, 900), new THREE.MeshStandardMaterial({ color: 0x3d6a78, roughness: 0.08, metalness: 0.3, normalMap: nrm, normalScale: new THREE.Vector2(0.4, 0.4) }));
  lake.rotation.x = -Math.PI / 2; lake.position.set(-440, -0.9, 0); scene.add(lake);
  // trees ring (keep a clear lawn around the temple), palms near the entrance road
  scene.add(trees(260, (r) => { const a = r() * Math.PI * 2, d = 62 + r() * 120; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (x < -72 || (x < -20 && Math.abs(z) < 38)) return null; return [x, hgt(x, z) - 0.3, z]; }, 3));
  scene.add(scatterCards('grass_medium_02', 2600, (r) => { const a = r() * Math.PI * 2, d = 26 + r() * 60; const x = Math.cos(a) * d, z = Math.sin(a) * d; return [x, hgt(x, z), z, 0.35 + r() * 0.35]; }, { seed: 5, tint: 0xc8b27a }));
  if (hasProp('palm')) { const r = rng(9); for (let i = 0; i < 10; i++) { const p = prop('palm', { height: 9 + r() * 4, yaw: r() * 6 }); p.position.set(42 + r() * 30, 0, (i % 2 ? 1 : -1) * (16 + r() * 22)); scene.add(p); } }
  // modern-day additions (visitors' path + signboard), toggled per shot
  const modern = new THREE.Group(); scene.add(modern);
  const path = box(30, 0.06, 4, std(0xb9a894, { roughness: 0.95 }), { cast: false }); path.position.set(40, 0.03, 0); modern.add(path);
  // plaque (generic, no logo)
  const pc = document.createElement('canvas'); pc.width = 512; pc.height = 340; const px = pc.getContext('2d');
  px.fillStyle = '#2d2a26'; px.fillRect(0, 0, 512, 340); px.strokeStyle = '#c9a75a'; px.lineWidth = 10; px.strokeRect(10, 10, 492, 320);
  px.fillStyle = '#e9d9a8'; px.font = 'bold 40px "Nirmala UI",sans-serif'; px.textAlign = 'center'; px.fillText('WORLD HERITAGE', 256, 105); px.font = 'bold 34px "Nirmala UI",sans-serif'; px.fillText('ప్రపంచ వారసత్వ ప్రదేశం', 256, 170); px.font = '30px "Nirmala UI",sans-serif'; px.fillText('2021', 256, 245);
  const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
  const plaque = new THREE.Group(); const pb = box(2.2, 1.46, 0.12, new THREE.MeshStandardMaterial({ map: pt, roughness: 0.5 })); pb.position.y = 1.5; plaque.add(pb);
  for (const s of [-1, 1]) { const leg = box(0.12, 1.0, 0.12, std(0x3a3a3a)); leg.position.set(s * 0.9, 0.5, 0); plaque.add(leg); }
  plaque.position.set(36, 0, 6); plaque.rotation.y = Math.PI / 2 + 0.5; modern.add(plaque); modern.visible = false;
  // vines / overgrowth (abandoned period): shrubs on the platform and roof, scaled by u
  const over = new THREE.Group(); scene.add(over);
  const vr = rng(13); const shrubs = [];
  for (let i = 0; i < 70; i++) { const a = vr() * Math.PI * 2, d = 6 + vr() * 15; const x = Math.cos(a) * d + 2, z = Math.sin(a) * d; const top = vr() < 0.3; shrubs.push([x, top ? PH + 4.9 : PH, z, 1.2 + vr() * 2.2, vr() * 6]); }
  const sh = placeModels('shrub_03', shrubs.slice(0, 35)), sh2 = placeModels('shrub_04', shrubs.slice(35)); over.add(sh, sh2);
  const treeOver = trees(30, (r) => { const a = r() * Math.PI * 2, d = 20 + r() * 12; return [Math.cos(a) * d, 0, Math.sin(a) * d]; }, 21, 0xb0c090); over.add(treeOver);
  over.visible = false;
  for (const grp of [sh, sh2]) grp.children.forEach((c) => (c.userData.s0 = c.scale.x));
  const setOvergrown = (u) => { over.visible = u > 0.01; for (const grp of [sh, sh2]) grp.children.forEach((c) => c.scale.setScalar(Math.max(0.001, u) * c.userData.s0)); treeOver.visible = u > 0.6; };
  const update = (t) => { nrm.offset.set(t * 0.01, t * 0.014); };
  return { scene, T, L, lake, ground, modern, over, setOvergrown, update, hgt };
}
