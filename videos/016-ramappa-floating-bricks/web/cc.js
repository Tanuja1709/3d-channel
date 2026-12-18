// Realistic rigged man (Sketchfab "indian man" by iamandeep361, CC-BY, Character Creator skeleton).
// The model ships in a T-pose with no usable animation, so poses are set by aiming limb bones at
// directions given in the actor's own space (+Z = facing, +X = his left, +Y = up).
// Clothes are recoloured per actor; a turban can be added for period shots.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

let SRC = null;
// greyscale copy of a texture (so a colour tint gives the wanted cloth colour, keeping the weave detail)
const GREY = new Map();
function grey(t) {
  if (!t || !t.image) return t; if (GREY.has(t)) return GREY.get(t);
  const im = t.image; const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height); let sum = 0; for (let i = 0; i < d.data.length; i += 4) sum += Math.max(d.data[i], d.data[i + 1], d.data[i + 2]);
  const mean = sum / (d.data.length / 4) || 1; for (let i = 0; i < d.data.length; i += 4) { const v = Math.min(255, Math.max(d.data[i], d.data[i + 1], d.data[i + 2]) / mean * 235); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; }
  g.putImageData(d, 0, 0); const n = new THREE.CanvasTexture(c); n.colorSpace = THREE.SRGBColorSpace; n.flipY = t.flipY; n.wrapS = t.wrapS; n.wrapT = t.wrapT; GREY.set(t, n); return n;
}
export async function loadCC(url) { try { SRC = (await new GLTFLoader().loadAsync(url)).scene; } catch (e) { console.warn('cc man missing', e.message); } }
export const hasCC = () => !!SRC;

const _q = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
function aim(bone, child, dirWorld) {
  bone.updateMatrixWorld(true); bone.getWorldPosition(_a); child.getWorldPosition(_b);
  const from = _b.sub(_a).normalize(); _q.setFromUnitVectors(from, dirWorld.clone().normalize());
  bone.getWorldQuaternion(_qw); bone.parent.getWorldQuaternion(_qp); _qw.premultiply(_q); bone.quaternion.copy(_qp.invert().multiply(_qw)); bone.updateMatrixWorld(true);
}

export function ccMan({ top = 0xe9dfc8, bottom = 0xf3eee2, turban = null, skin = 0xffffff, height = 1.7 } = {}) {
  const g = new THREE.Group(); if (!SRC) return { group: g, pose() {}, bones: {} };
  const obj = SkeletonUtils.clone(SRC); g.add(obj);
  const bones = {}; obj.traverse((o) => { if (o.isBone) { const m = o.name.match(/CC_Base_(.+?)_Default/); if (m) bones[m[1]] = o; } });
  obj.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const n = o.material.name || ''; o.material = o.material.clone();
    if (/FABRIC_2/.test(n)) { o.material.map = grey(o.material.map); o.material.color.set(top); } else if (/FABRIC_1/.test(n)) { o.material.map = grey(o.material.map); o.material.color.set(bottom); }
    else if (/Skin/.test(n)) o.material.color.multiply(new THREE.Color(skin)); });
  // the model is 1.68 m with feet slightly above 0
  obj.scale.setScalar(height / 1.68); obj.position.y = -0.09 * height / 1.68;
  if (turban !== null && bones.Head) { const tb = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: turban, roughness: 0.9 });
    const t1 = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.035, 10, 24), m); t1.rotation.x = Math.PI / 2; const t2 = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), m);
    t2.position.y = 0.01; t2.scale.y = 0.8; tb.add(t1, t2); tb.scale.setScalar(height / 1.68); g.userData.turban = tb; g.add(tb);
    // the bone's local axes are unknown; the turban lives in the actor group and is placed from the neck-to-head direction each pose
  }
  const rest = new Map(); obj.traverse((o) => { if (o.isBone) rest.set(o, o.quaternion.clone()); });
  const W = (v) => v.clone().applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()));
  const D = (x, y, z) => new THREE.Vector3(x, y, z);
  const api = { group: g, bones, obj,
    // p: { lArm:[x,y,z], lFore:[...], rArm, rFore, lThigh, lCalf, rThigh, rCalf, spine:[...], head:[...], drop: metres }
    pose(p = {}) {
      for (const [b, q] of rest) b.quaternion.copy(q);
      obj.position.y = -0.09 * height / 1.68 - (p.drop || 0); g.updateMatrixWorld(true);
      const S = (k, a, b) => { if (p[k] && bones[a] && bones[b]) aim(bones[a], bones[b], W(D(...p[k]))); };
      S('spine', 'Spine02', 'NeckTwist01'); S('head', 'NeckTwist01', 'Head');
      S('lThigh', 'L_Thigh', 'L_Calf'); S('lCalf', 'L_Calf', 'L_Foot'); S('rThigh', 'R_Thigh', 'R_Calf'); S('rCalf', 'R_Calf', 'R_Foot');
      S('lArm', 'L_Upperarm', 'L_Forearm'); S('lFore', 'L_Forearm', 'L_Hand'); S('rArm', 'R_Upperarm', 'R_Forearm'); S('rFore', 'R_Forearm', 'R_Hand');
      const tb = g.userData.turban; if (tb) { // keep the turban upright on the head in world space
        bones.Head.updateMatrixWorld(true); const hw = bones.Head.getWorldPosition(new THREE.Vector3()), nw = bones.NeckTwist01.getWorldPosition(new THREE.Vector3());
        const up = hw.clone().sub(nw).normalize(); const pos = hw.addScaledVector(up, 0.145 * height / 1.68); g.worldToLocal(pos); tb.position.copy(pos);
        const upL = up.applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()).invert()); tb.quaternion.setFromUnitVectors(D(0, 1, 0), upL); }
    },
  };
  api.pose(STAND);
  return api;
}
export const STAND = { lArm: [0.12, -1, 0.02], lFore: [0.05, -1, 0.15], rArm: [-0.12, -1, 0.02], rFore: [-0.05, -1, 0.15] };
