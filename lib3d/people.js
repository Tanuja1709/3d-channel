// Rocketbox (MIT) rigged humans for three.js: load once, clone per actor, drive with clips by local time (deterministic).
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const BASE = '/assets/rocketbox/web/';
const AV = {}, CLIPS = {};

function loader(dir) {
  const m = new THREE.LoadingManager();
  m.setURLModifier((url) => {
    if (/\.tga$/i.test(url)) { const b = url.split(/[\\/]/).pop().replace(/\.tga$/i, ''); return BASE + dir + '/' + b + (b.includes('opacity') ? '.png' : '.jpg'); }
    return url;
  });
  return new FBXLoader(m);
}
const texCache = {};
function tex(url, srgb) {
  if (texCache[url]) return texCache[url];
  const t = new THREE.TextureLoader().load(url); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = true;
  return (texCache[url] = t);
}
function fixMaterials(root, dir, code) {
  const P = BASE + dir + '/' + code;
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const nm = mats.map((m) => {
      const n = (m.name || '').toLowerCase();
      const isHead = n.includes('head'), isOp = n.includes('opacity');
      const kind = isOp ? 'opacity' : n.includes('helmet') ? 'helmet' : n.includes('tool') ? 'tools' : isHead ? 'head' : 'body';
      if (kind === 'opacity') {
        const t = tex(P + '_opacity_color.png', true);
        return new THREE.MeshStandardMaterial({ map: t, transparent: false, transparent: true, depthWrite: false, alphaTest: 0.06, side: THREE.DoubleSide, roughness: 0.75 });
      }
      return new THREE.MeshStandardMaterial({ map: tex(P + `_${kind}_color.jpg`, true), normalMap: tex(P + `_${kind}_normal.jpg`, false), roughness: kind === 'head' ? 0.6 : 0.85, metalness: 0 });
    });
    o.material = Array.isArray(o.material) ? nm : nm[0];
  });
}

export async function loadPeople(list, clips) {
  await Promise.all(list.map(async ([dir, code]) => {
    const obj = await loader(dir).loadAsync(BASE + dir + '/' + dir + '.fbx');
    fixMaterials(obj, dir, code); AV[dir] = obj;
  }));
  await Promise.all(clips.map(async (name) => {
    const obj = await new FBXLoader().loadAsync(BASE + 'anim/' + name + '.fbx');
    const c = obj.animations[0]; c.name = name;
    // strip horizontal root motion (we move actors ourselves)
    for (const tr of c.tracks) if (/Bip01\.position$/.test(tr.name)) { const v = tr.values; for (let i = 3; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; } }
    CLIPS[name] = c;
  }));
}

// actor: { obj, play(name, t, {speed}), setPose(fn) }
export function actor(dir, { scale = 0.01, h = null } = {}) {
  const obj = SkeletonUtils.clone(AV[dir]);
  const g = new THREE.Group(); g.add(obj); obj.scale.setScalar(scale);
  const mixer = new THREE.AnimationMixer(obj);
  const acts = {};
  const bones = {}; obj.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  // children use a Bip02 skeleton: alias bone names and retarget clips (rename tracks, scale hip height)
  const kid = !bones['Bip01'] && !!bones['Bip02'];
  if (kid) for (const k of Object.keys(bones)) if (k.startsWith('Bip02')) bones['Bip01' + k.slice(5)] = bones[k];
  const kidClip = (n) => { const c = CLIPS[n].clone(); const by = bones['Bip02'].position.y;
    for (const tr of c.tracks) { tr.name = tr.name.replace(/Bip01/g, 'Bip02'); if (/Bip02\.position$/.test(tr.name)) { const k = by / tr.values[1]; for (let i = 0; i < tr.values.length; i++) tr.values[i] *= k; } }
    return c; };
  const A = (n) => (acts[n] ||= mixer.clipAction(kid ? kidClip(n) : CLIPS[n]));
  return {
    group: g, obj, bones,
    // layers: [[clipName, time, weight], ...]
    pose(layers) {
      mixer.stopAllAction();
      for (const [n, t, w = 1] of layers) { const a = A(n); a.reset(); a.play(); a.setEffectiveWeight(w); a.time = t % CLIPS[n].duration; }
      mixer.update(0);
    },
    bone: (n) => bones[n],
  };
}
export const clipDur = (n) => CLIPS[n].duration;

// ---------- procedural helpers ----------
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3(), _t = new THREE.Vector3();
const _q = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _qp = new THREE.Quaternion();
// CCD two-bone reach: move side ('L'|'R') hand toward world target with weight w
// pole (optional, world direction): solve the arm as a two-bone chain with the elbow bent toward the pole,
// so it can never flip backwards. Without a pole, the older CCD solve is used.
const _S = new THREE.Vector3(), _E = new THREE.Vector3(), _H = new THREE.Vector3(), _d = new THREE.Vector3(), _pp = new THREE.Vector3();
function aimBone(b, from, to) { // rotate bone b (in world space) so the vector `from` turns into `to`
  _q.setFromUnitVectors(from.normalize(), to.normalize()); b.getWorldQuaternion(_qw); b.parent.getWorldQuaternion(_qp);
  _qw.premultiply(_q); b.quaternion.copy(_qp.invert().multiply(_qw)); b.updateMatrixWorld(true);
}
export function reach(act, side, target, w = 1, iters = 10, pole = null) {
  if (w <= 0.001) return;
  const fa = act.bones[`Bip01_${side}_Forearm`], ua = act.bones[`Bip01_${side}_UpperArm`], hand = act.bones[`Bip01_${side}_Hand`];
  act.group.updateMatrixWorld(true);
  hand.getWorldPosition(_p); _t.copy(_p).lerp(target, Math.min(1, w));
  if (pole) {
    ua.getWorldPosition(_S); fa.getWorldPosition(_E); hand.getWorldPosition(_H);
    const l1 = _S.distanceTo(_E), l2 = _E.distanceTo(_H);
    _d.copy(_t).sub(_S); const L = Math.min(Math.max(_d.length(), 0.02), (l1 + l2) * 0.999); _d.normalize();
    const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    _pp.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
    const elbow = _S.clone().addScaledVector(_d, a).addScaledVector(_pp, h), wrist = _S.clone().addScaledVector(_d, L);
    aimBone(ua, _E.clone().sub(_S), elbow.clone().sub(_S));
    fa.getWorldPosition(_E); hand.getWorldPosition(_H); aimBone(fa, _H.clone().sub(_E), wrist.sub(_E));
    return;
  }
  for (let it = 0; it < iters; it++) for (const b of [fa, ua]) {
    b.getWorldPosition(_a); hand.getWorldPosition(_p);
    const v1 = _p.sub(_a).normalize(), v2 = _b.copy(_t).sub(_a).normalize();
    if (v1.angleTo(v2) < 1e-4) continue;
    _q.setFromUnitVectors(v1, v2);
    b.getWorldQuaternion(_qw); b.parent.getWorldQuaternion(_qp);
    _qw.premultiply(_q); b.quaternion.copy(_qp.invert().multiply(_qw)); b.updateMatrixWorld(true);
  }
}
export function boneWorld(act, name, out = new THREE.Vector3()) { act.group.updateMatrixWorld(true); return act.bones[name].getWorldPosition(out); }
// add a small rotation (radians, about world axis) to a bone, e.g. head nod / shake
export function nudge(act, name, axis, ang) {
  const b = act.bones[name]; b.getWorldQuaternion(_qw); b.parent.getWorldQuaternion(_qp);
  _q.setFromAxisAngle(axis, ang); _qw.premultiply(_q); b.quaternion.copy(_qp.invert().multiply(_qw));
}

// saree: pleated skirt to the ankles + pallu over the left shoulder, rebuilt each frame from bones
function sareeTex(color, border) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  const col = new THREE.Color(color), bc = new THREE.Color(border);
  for (let x = 0; x < 512; x += 8) { const k = 0.82 + 0.18 * Math.sin(x * 0.35); g.fillStyle = `rgb(${col.r * 255 * k | 0},${col.g * 255 * k | 0},${col.b * 255 * k | 0})`; g.fillRect(x, 0, 8, 512); }
  g.fillStyle = `#${bc.getHexString()}`; g.fillRect(0, 452, 512, 44); g.fillRect(0, 0, 512, 10);
  g.fillStyle = 'rgba(255,230,150,0.55)'; for (let i = 0; i < 160; i++) g.fillRect((i * 97) % 512, (i * 53) % 440 + 14, 3, 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}
export function saree(act, { color = 0xb0185a, border = 0xe2b33c } = {}) {
  const tex = sareeTex(color, border);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide });
  const prof = [[0.27, 0.0], [0.26, 0.08], [0.23, 0.35], [0.195, 0.7], [0.175, 1.0]].map(([r, y]) => new THREE.Vector2(r, y));
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), mat); skirt.castShadow = true;
  const N = 24, ribbon = new THREE.BufferGeometry(); const pos = new Float32Array(N * 2 * 3), uv = new Float32Array(N * 2 * 2), idx = [];
  for (let i = 0; i < N; i++) { uv.set([i / (N - 1) * 3, 0, i / (N - 1) * 3, 1], i * 4); if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  ribbon.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ribbon.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); ribbon.setIndex(idx);
  const pallu = new THREE.Mesh(ribbon, mat); pallu.castShadow = true; pallu.frustumCulled = false;
  const root = new THREE.Group(); root.add(skirt); root.add(pallu);
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const P = v(), S2 = v(), LC = v(), fwd = v(), left = v(), up = v(0, 1, 0), tmp = v(), side = v(), out = v();
  return {
    root,
    update() {
      act.group.updateMatrixWorld(true);
      boneWorld(act, 'Bip01_Pelvis', P); boneWorld(act, 'Bip01_Spine2', S2); boneWorld(act, 'Bip01_L_Clavicle', LC);
      const yaw = act.group.rotation.y; fwd.set(Math.sin(yaw), 0, Math.cos(yaw)); left.set(fwd.z, 0, -fwd.x);
      const top = P.y + 0.1; skirt.position.set(P.x, 0.02, P.z); skirt.scale.set(1, top - 0.02, 1); skirt.rotation.y = yaw;
      const pts = [
        tmp.copy(P).addScaledVector(left, -0.17).addScaledVector(fwd, 0.1).setY(P.y + 0.02).clone(),
        tmp.copy(P).lerp(S2, 0.5).addScaledVector(left, -0.02).addScaledVector(fwd, 0.17).clone(),
        tmp.copy(S2).addScaledVector(left, 0.07).addScaledVector(fwd, 0.16).clone(),
        tmp.copy(LC).addScaledVector(fwd, 0.05).add(v(0, 0.09, 0)).clone(),
        tmp.copy(LC).addScaledVector(fwd, -0.12).add(v(0, 0.02, 0)).clone(),
        tmp.copy(S2).addScaledVector(left, 0.12).addScaledVector(fwd, -0.18).add(v(0, -0.15, 0)).clone(),
        tmp.copy(P).addScaledVector(left, 0.14).addScaledVector(fwd, -0.22).add(v(0, -0.45, 0)).clone(),
      ];
      const cur = new THREE.CatmullRomCurve3(pts);
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1); const p = cur.getPointAt(u), tg = cur.getTangentAt(u);
        out.copy(p).sub(tmp.set(P.x, p.y, P.z)).setY(0).normalize();
        side.crossVectors(tg, out).normalize(); const w = 0.11 + 0.05 * Math.sin(Math.PI * u);
        pos.set([p.x + side.x * w, p.y + side.y * w, p.z + side.z * w, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w], i * 6);
      }
      ribbon.attributes.position.needsUpdate = true; ribbon.computeVertexNormals(); ribbon.computeBoundingSphere();
    },
  };
}

// bakePose: freeze an avatar in a pose into one static geometry (material groups kept) for instanced crowds.
// opts.floorSit: from a chair-sit clip, straighten the knees so the legs lie forward (sitting on the floor).
import { mergeGeometries as _mergeG } from 'three/addons/utils/BufferGeometryUtils.js';
export function bakePose(dir, layers, { floorSit = false } = {}) {
  const a = actor(dir); a.pose(layers);
  if (floorSit) {
    a.group.updateMatrixWorld(true);
    for (const s of ['L', 'R']) {
      const calf = a.bones[`Bip01_${s}_Calf`], foot = a.bones[`Bip01_${s}_Foot`]; if (!calf || !foot) continue;
      const save = calf.quaternion.clone(); let best = null;
      for (const ang of [1.35, -1.35]) { calf.quaternion.copy(save); nudge(a, `Bip01_${s}_Calf`, new THREE.Vector3(1, 0, 0), ang); a.group.updateMatrixWorld(true);
        const y = foot.getWorldPosition(new THREE.Vector3()).y; if (!best || y > best.y) best = { ang, y }; }
      calf.quaternion.copy(save); nudge(a, `Bip01_${s}_Calf`, new THREE.Vector3(1, 0, 0), best.ang);
    }
  }
  a.group.updateMatrixWorld(true);
  const geos = [], mats = []; const v = new THREE.Vector3(), w = new THREE.Vector3(), nn = new THREE.Vector3();
  a.obj.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    o.skeleton.update();
    const src = o.geometry, pos = src.attributes.position, nor = src.attributes.normal, n = pos.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i); w.copy(v).addScaledVector(nn.fromBufferAttribute(nor, i), 0.5);
      o.applyBoneTransform(i, v); o.applyBoneTransform(i, w); v.applyMatrix4(o.matrixWorld); w.applyMatrix4(o.matrixWorld);
      P.set([v.x, v.y, v.z], i * 3); w.sub(v).normalize(); N.set([w.x, w.y, w.z], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('uv', src.attributes.uv); if (src.index) g.setIndex(src.index);
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    if (src.groups.length) for (const gr of src.groups) g.addGroup(gr.start, gr.count, mats.length + (gr.materialIndex || 0)); else g.addGroup(0, src.index ? src.index.count : n, mats.length);
    mats.push(...ms); geos.push(g);
  });
  const parts = geos.map((g) => { const gg = g.clone(); const grs = g.groups; gg.clearGroups(); return { gg, grs }; });
  const merged = _mergeG(parts.map((p) => p.gg), false); merged.clearGroups();
  let off = 0; parts.forEach(({ gg, grs }) => { for (const gr of grs) merged.addGroup(off + gr.start, gr.count, gr.materialIndex); off += gg.index ? gg.index.count : gg.attributes.position.count; });
  merged.computeBoundingBox(); const minY = merged.boundingBox.min.y; if (floorSit) merged.translate(0, -minY, 0);
  return { geo: merged, mats, tris: (merged.index ? merged.index.count : merged.attributes.position.count) / 3 };
}
