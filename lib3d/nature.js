// Realistic nature kit built from Poly Haven (CC0) photo-scanned assets in /assets/ph/.
// - loadNature(renderer, {models, hdris}) loads glTF models and HDRI skies once.
// - Heavy foliage (grass patches, shrubs, trees) is baked into alpha "cards" (an orthographic render of the
//   real model) and scattered as crossed quads, so thousands of clumps stay cheap to render.
// - Boulders and logs are placed as real meshes. Ground uses tiled PBR textures.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const PH = '/assets/ph/';
export const NAT = { models: {}, hdri: {}, cards: {}, renderer: null, pmrem: null };

export async function loadNature(renderer, { models = [], hdris = [] } = {}) {
  NAT.renderer = renderer; NAT.pmrem = NAT.pmrem || new THREE.PMREMGenerator(renderer);
  const gl = new GLTFLoader(); const hl = new RGBELoader();
  await Promise.all([
    ...models.map(async (id) => {
      try { const g = await gl.loadAsync(`${PH}${id}/${id}_1k.gltf`); NAT.models[id] = g.scene; }
      catch (e) { console.warn('nature model missing', id, e.message); }
    }),
    ...hdris.map(async (id) => {
      try {
        const t = await hl.loadAsync(`${PH}${id}/${id}.hdr`); t.mapping = THREE.EquirectangularReflectionMapping;
        NAT.hdri[id] = { bg: t, env: NAT.pmrem.fromEquirectangular(t).texture };
      } catch (e) { console.warn('hdri missing', id, e.message); }
    }),
  ]);
}

// Sky + image-based light from an HDRI.
export function useSky(scene, id, { env = 1, bg = 1, blur = 0, rotY = 0 } = {}) {
  const h = NAT.hdri[id]; if (!h) return;
  scene.background = h.bg; scene.backgroundIntensity = bg; scene.backgroundBlurriness = blur; scene.backgroundRotation = new THREE.Euler(0, rotY, 0);
  scene.environment = h.env; scene.environmentIntensity = env; scene.environmentRotation = new THREE.Euler(0, rotY, 0);
}

// Bake a model into an RGBA card texture seen from the front (view 0) or side (view 1).
export function bakeCard(id, { view = 0, size = 1024, light = 1.0 } = {}) {
  const key = `${id}:${view}`; if (NAT.cards[key]) return NAT.cards[key];
  const src = NAT.models[id]; if (!src) return null;
  const obj = src.clone(true); const holder = new THREE.Group(); holder.add(obj); holder.rotation.y = view * Math.PI / 2;
  holder.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(holder); const sz = bb.getSize(new THREE.Vector3()); const c = bb.getCenter(new THREE.Vector3());
  const aspect = sz.x / sz.y; const w = aspect >= 1 ? size : Math.round(size * aspect), h = aspect >= 1 ? Math.round(size / aspect) : size;
  const cam = new THREE.OrthographicCamera(-sz.x / 2, sz.x / 2, sz.y / 2, -sz.y / 2, 0.01, sz.z * 4 + 10);
  cam.position.set(c.x, c.y, bb.max.z + sz.z + 2); cam.lookAt(c.x, c.y, c.z);
  const sc = new THREE.Scene(); sc.add(holder);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.6 * light));
  const d = new THREE.DirectionalLight(0xffffff, 1.6 * light); d.position.set(1, 3, 4); sc.add(d);
  obj.traverse((o) => { if (o.isMesh) { const m = o.material; if (m) { m.side = THREE.DoubleSide; if (m.map || m.alphaMap) { m.alphaTest = Math.max(m.alphaTest || 0, 0.4); } } } });
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, generateMipmaps: false });
  const r = NAT.renderer; const prev = r.getRenderTarget(); const pc = new THREE.Color(); r.getClearColor(pc); const pa = r.getClearAlpha();
  const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
  r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(sc, cam);
  // copy into a mipmapped texture via a canvas (render targets with MSAA cannot mipmap directly)
  const px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px);
  r.setRenderTarget(prev); r.setClearColor(pc, pa); r.toneMapping = tm; rt.dispose();
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); const img = g.createImageData(w, h);
  // flip rows and un-premultiply edge colours (fill transparent pixels with nearby colour to avoid dark fringes)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((h - 1 - y) * w + x) * 4, t = (y * w + x) * 4; const a = px[s + 3];
    if (a > 0) { img.data[t] = Math.min(255, px[s] * 255 / a); img.data[t + 1] = Math.min(255, px[s + 1] * 255 / a); img.data[t + 2] = Math.min(255, px[s + 2] * 255 / a); } img.data[t + 3] = a; }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.LinearSRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const out = { tex, aspect, height: sz.y, width: sz.x }; NAT.cards[key] = out; return out;
}

// Procedural dry savanna grass card (dense straw blades, golden tips, darker base), like tall dry grass in Indian forests.
export function strawCard({ seed = 1, blades = 420, hue = 42, size = 512, green = 0 } = {}) {
  const key = `straw:${seed}:${hue}:${green}`; if (NAT.cards[key]) return NAT.cards[key];
  const c = document.createElement('canvas'); c.width = size; c.height = size; const g = c.getContext('2d');
  let s = seed * 9973 + 7; const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  g.lineCap = 'round';
  for (let i = 0; i < blades; i++) {
    const x0 = size * (0.18 + r() * 0.64), h = size * (0.45 + r() * 0.53), lean = (r() - 0.5) * size * 0.5 * (h / size), w = 1.2 + r() * 2.6;
    const L = 34 + r() * 22, S = 34 + r() * 26, gH = hue - 6 + r() * 12 + (r() < green ? 40 : 0);
    const grd = g.createLinearGradient(0, size, 0, size - h); grd.addColorStop(0, `hsl(${gH - 8},${S}%,${L * 0.45}%)`); grd.addColorStop(0.5, `hsl(${gH},${S}%,${L}%)`); grd.addColorStop(1, `hsl(${gH + 4},${S - 6}%,${Math.min(72, L + 12)}%)`);
    g.strokeStyle = grd; g.lineWidth = w; g.beginPath(); g.moveTo(x0, size); g.quadraticCurveTo(x0 + lean * 0.3, size - h * 0.55, x0 + lean, size - h); g.stroke();
    if (r() < 0.25) { g.fillStyle = `hsl(${gH + 2},${S}%,${L + 6}%)`; g.beginPath(); g.ellipse(x0 + lean, size - h, w * 1.3, size * 0.035, Math.atan2(lean, h) , 0, 7); g.fill(); }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const out = { tex, aspect: 1, height: 1, width: 1 }; NAT.cards[key] = out; return out;
}

// Crossed-quad geometry for a card (n planes rotated around Y), base at y=0, unit height.
function cardGeo(aspect, planes = 2) {
  const gs = []; for (let i = 0; i < planes; i++) { const g = new THREE.PlaneGeometry(aspect, 1); g.translate(0, 0.5, 0); g.rotateY(i * Math.PI / planes); gs.push(g); }
  // normals pointing mostly up so cards light like a soft canopy instead of flat boards
  const merged = mergeSimple(gs); const n = merged.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.35, 0.9, n.getZ(i) * 0.35); n.needsUpdate = true; return merged;
}
function mergeSimple(gs) {
  const pos = [], nor = [], uv = [], idx = []; let off = 0;
  for (const g of gs) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u.getX(i), u.getY(i)); }
    const ix = g.index.array; for (let i = 0; i < ix.length; i++) idx.push(ix[i] + off); off += p.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); m.setIndex(idx); return m;
}

// Scatter n card clumps. sampler(r) -> [x, y, z, heightMetres] or null to skip.
export function scatterCards(id, n, sampler, { view = 0, planes = 2, tint = 0xffffff, jitter = 0.12, seed = 1, shadows = true } = {}) {
  const card = typeof id === 'object' ? id : bakeCard(id, { view }); if (!card) return new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: card.tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.95, metalness: 0, color: tint });
  const geo = cardGeo(card.aspect, planes); const im = new THREE.InstancedMesh(geo, mat, n); im.castShadow = shadows; im.receiveShadow = true;
  // shadows must respect the alpha cut-out
  im.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: card.tex, alphaTest: 0.45, side: THREE.DoubleSide });
  let s = seed; const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const o = new THREE.Object3D(); const c = new THREE.Color(); let k = 0;
  for (let i = 0; i < n; i++) { const p = sampler(r); if (!p) continue; const [x, y, z, hm] = p; const h = hm || card.height;
    o.position.set(x, y, z); o.rotation.set((r() - 0.5) * 0.08, r() * Math.PI * 2, (r() - 0.5) * 0.08); o.scale.set(h, h, h); o.updateMatrix(); im.setMatrixAt(k, o.matrix);
    c.setRGB(1 - jitter + r() * jitter * 2, 1 - jitter + r() * jitter * 2, 1 - jitter + r() * jitter * 1.6); im.setColorAt(k, c); k++; }
  im.count = k; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; return im;
}

// Real meshes (boulders, logs, shrubs up close). Each placement: [x, y, z, size(m), rotY].
export function placeModels(id, list, { tint = null } = {}) {
  const g = new THREE.Group(); const src = NAT.models[id]; if (!src) return g;
  const bb = new THREE.Box3().setFromObject(src); const sz = bb.getSize(new THREE.Vector3()); const base = Math.max(sz.x, sz.y, sz.z);
  for (const [x, y, z, size, ry] of list) { const o = src.clone(true); const k = size / base; o.scale.setScalar(k); o.position.set(x, y - bb.min.y * k, z); o.rotation.y = ry || 0;
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; if (tint) { m.material = m.material.clone(); m.material.color.multiply(new THREE.Color(tint)); } } }); g.add(o); }
  return g;
}

// Tiled PBR ground material from a Poly Haven texture folder (handles both folder layouts).
const TL = new THREE.TextureLoader();
export function groundMat(id, repeat = 40, { tint = 0xffffff, normal = 1 } = {}) {
  const load = (suffix, srgb) => { const t = TL.load(`${PH}${id}/textures/${id}_${suffix}_1k.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return new THREE.MeshStandardMaterial({ map: load('diff', true), normalMap: load('nor_gl', false), normalScale: new THREE.Vector2(normal, normal), roughnessMap: load('rough', false), roughness: 1, metalness: 0, color: tint });
}
