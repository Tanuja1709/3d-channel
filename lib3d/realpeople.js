// Realistic rigged people (Sketchfab glTF: Mixamo/RPM-style or Character Creator rigs), driven by Rocketbox (MIT) mocap clips.
// Retargeting is direction-based: every target bone is aimed so that its bone-to-child direction matches the source's in world space.
// The hips and chest are aligned by a 2-axis basis (up + side). This is robust to different rest poses (T or A) and bone axes.
// It is deterministic: pose(t) depends only on t. Feet do not slide when the actor moves at speed(), the clip's own root speed.
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const RB = '/assets/rocketbox/web/anim/';
const SIDES = ['l', 'r'];
// canonical keys -> regex per rig family
const RIGS = {
  rb: { hips: /^Bip01_Pelvis$/, spine: /^Bip01_Spine$/, spine1: /^Bip01_Spine1$/, chest: /^Bip01_Spine2$/, neck: /^Bip01_Neck$/, head: /^Bip01_Head$/, headTop: /^Bip01_HeadNub$/,
    lClav: /^Bip01_L_Clavicle$/, lArm: /^Bip01_L_UpperArm$/, lFore: /^Bip01_L_Forearm$/, lHand: /^Bip01_L_Hand$/, lFing: /^Bip01_L_Finger2$/,
    lThigh: /^Bip01_L_Thigh$/, lCalf: /^Bip01_L_Calf$/, lFoot: /^Bip01_L_Foot$/, lToe: /^Bip01_L_Toe0$/, lToeEnd: /^Bip01_L_Toe0Nub$/ },
  mixamo: { hips: /^(mixamorig:?)?Hips(_\d+)?$/, spine: /^(mixamorig:?)?Spine(_\d+)?$/, spine1: /^(mixamorig:?)?Spine1(_\d+)?$/, chest: /^(mixamorig:?)?Spine2(_\d+)?$/, neck: /^(mixamorig:?)?Neck(_\d+)?$/, head: /^(mixamorig:?)?Head(_\d+)?$/, headTop: /^(mixamorig:?)?HeadTop_End(_\d+)?$/,
    lClav: /^(mixamorig:?)?LeftShoulder(_\d+)?$/, lArm: /^(mixamorig:?)?LeftArm(_\d+)?$/, lFore: /^(mixamorig:?)?LeftForeArm(_\d+)?$/, lHand: /^(mixamorig:?)?LeftHand(_\d+)?$/, lFing: /^(mixamorig:?)?LeftHandMiddle1(_\d+)?$/,
    lThigh: /^(mixamorig:?)?LeftUpLeg(_\d+)?$/, lCalf: /^(mixamorig:?)?LeftLeg(_\d+)?$/, lFoot: /^(mixamorig:?)?LeftFoot(_\d+)?$/, lToe: /^(mixamorig:?)?LeftToeBase(_\d+)?$/, lToeEnd: /^(mixamorig:?)?LeftToe_End(_\d+)?$/ },
  cc: { hips: /CC_Base_Pelvis_/, spine: /CC_Base_Waist_/, spine1: /CC_Base_Spine01_/, chest: /CC_Base_Spine02_/, neck: /CC_Base_NeckTwist01_/, head: /CC_Base_Head_/, headTop: null,
    lClav: /CC_Base_L_Clavicle_/, lArm: /CC_Base_L_Upperarm_/, lFore: /CC_Base_L_Forearm_/, lHand: /CC_Base_L_Hand_/, lFing: /CC_Base_L_Mid1_/,
    lThigh: /CC_Base_L_Thigh_/, lCalf: /CC_Base_L_Calf_/, lFoot: /CC_Base_L_Foot_/, lToe: /CC_Base_L_ToeBase_/, lToeEnd: null },
};
function mirror(re) { if (!re) return null; const s = re.source.replace(/Left/g, 'Right').replace(/_L_/g, '_R_'); return new RegExp(s); }
for (const r of Object.values(RIGS)) for (const k of Object.keys(r)) if (k[0] === 'l' && /^l[A-Z]/.test(k)) r['r' + k.slice(1)] = mirror(r[k]);

// aim chain: [bone, child] in parent-to-child order (the bone is rotated so bone->child matches the source)
const SEG = [['spine', 'spine1'], ['spine1', 'chest'], ['neck', 'head'], ['head', 'headTop']];
for (const s of SIDES) SEG.push([s + 'Clav', s + 'Arm'], [s + 'Arm', s + 'Fore'], [s + 'Fore', s + 'Hand'], [s + 'Hand', s + 'Fing'], [s + 'Thigh', s + 'Calf'], [s + 'Calf', s + 'Foot'], [s + 'Foot', s + 'Toe']);
const ORDER = ['hips', 'spine', 'spine1', 'chest', 'neck', 'head', 'lClav', 'lArm', 'lFore', 'lHand', 'rClav', 'rArm', 'rFore', 'rHand', 'lThigh', 'lCalf', 'lFoot', 'rThigh', 'rCalf', 'rFoot'];

function findBones(root, rig) {
  const all = []; root.traverse((o) => { if (o.isBone) all.push(o); });
  const B = {};
  for (const [k, re] of Object.entries(rig)) { if (!re) continue; const b = all.find((o) => re.test(o.name)); if (b) B[k] = b; }
  return B;
}
function detectRig(root) {
  let n = []; root.traverse((o) => { if (o.isBone) n.push(o.name); }); n = n.join(' ');
  return /Bip01_Pelvis/.test(n) ? 'rb' : /CC_Base_/.test(n) ? 'cc' : 'mixamo';
}

// ---------- source clips ----------
const CLIPS = {};
export async function loadClip(name) {
  if (CLIPS[name]) return CLIPS[name];
  const obj = await new FBXLoader().loadAsync(RB + name + '.fbx');
  const clip = obj.animations[0];
  const rootTr = clip.tracks.find((t) => /Bip01\.position$/.test(t.name));
  const v = rootTr.values, n = v.length / 3; const dz = v[v.length - 1] - v[2], dur = clip.duration;
  for (let i = 0; i < n; i++) v[i * 3 + 2] = v[2]; // remove forward root motion only; keep the sway and the bob
  const mixer = new THREE.AnimationMixer(obj); const act = mixer.clipAction(clip); act.play();
  const B = findBones(obj, RIGS.rb);
  mixer.setTime(0); obj.updateMatrixWorld(true);
  const hip0 = B.hips.getWorldPosition(new THREE.Vector3());
  // the source faces +Z; units are cm
  return (CLIPS[name] = { obj, mixer, act, B, dur, speed: dz / dur / 100, hip0, unit: 0.01 });
}

// ---------- target people ----------
const SRC = {};
export async function loadPerson(key, url, { fix } = {}) {
  const g = await new GLTFLoader().loadAsync(url);
  g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  if (fix) fix(g.scene);
  SRC[key] = g.scene; return g.scene;
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _qp = new THREE.Quaternion();
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
function wpos(b, out) { return b.getWorldPosition(out); }
function rotWorld(b, q) { b.getWorldQuaternion(_qw); b.parent.getWorldQuaternion(_qp); _qw.premultiply(q); b.quaternion.copy(_qp.invert().multiply(_qw)); b.updateMatrixWorld(true); }
function basis(up, side, out) { // orthonormal frame from up and side directions -> quaternion
  const y = up.clone().normalize(), x = side.clone().addScaledVector(y, -side.dot(y)).normalize(), z = new THREE.Vector3().crossVectors(x, y);
  return out.setFromRotationMatrix(_m.makeBasis(x, y, z));
}

// person(key, {height}): returns { group, bones, pose(clipName, t), speed(clipName) }
export function person(key, { height = 1.7, rot = 0 } = {}) {
  const obj = SkeletonUtils.clone(SRC[key]);
  const inner = new THREE.Group(); inner.add(obj); inner.rotation.y = rot; // rot: turn the model to face +Z
  const group = new THREE.Group(); group.add(inner);
  const rig = detectRig(obj); const B = findBones(obj, RIGS[rig]);
  // normalise scale: measure the rest height head-top (or head) to foot
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj, true); const h0 = box.max.y - box.min.y;
  const k = height / h0; inner.scale.setScalar(k); inner.position.y = -box.min.y * k;
  group.updateMatrixWorld(true);
  const rest = {}; for (const [n, b] of Object.entries(B)) rest[n] = b.quaternion.clone();
  const hipRest = wpos(B.hips, new THREE.Vector3()).sub(group.getWorldPosition(new THREE.Vector3()));
  const hipH = hipRest.y;
  const footY = () => { group.updateMatrixWorld(true); const g0 = group.getWorldPosition(new THREE.Vector3()).y; return Math.min(...['lFoot', 'rFoot', 'lToe', 'rToe'].filter((n) => B[n]).map((n) => wpos(B[n], new THREE.Vector3()).y)) - g0; };
  const restFoot = footY(); const LIFT = {}; let lifting = false;
  const sv = {}; const srcW = (S, key2) => (sv[key2] ||= new THREE.Vector3()) && wpos(S.B[key2], sv[key2]);
  function pose(clipName, t) {
    const S = CLIPS[clipName];
    if (LIFT[clipName] === undefined && !lifting) { // one-time: sample the cycle so the lowest foot point matches the rest pose (no sinking)
      lifting = true; LIFT[clipName] = 0; let lo = 1e9; for (let k = 0; k < 48; k++) { pose(clipName, (k / 48) * S.dur); lo = Math.min(lo, footY()); } LIFT[clipName] = restFoot - lo; lifting = false; }
    S.mixer.setTime(((t % S.dur) + S.dur) % S.dur); S.obj.updateMatrixWorld(true);
    for (const [n, q] of Object.entries(rest)) B[n].quaternion.copy(q);
    group.updateMatrixWorld(true);
    // the group's yaw maps source +Z (forward) to the actor's forward
    const yawQ = group.getWorldQuaternion(new THREE.Quaternion());
    const P = {}; for (const n of Object.keys(S.B)) P[n] = srcW(S, n).clone();
    const dir = (a, b) => _v.copy(P[b]).sub(P[a]).normalize().applyQuaternion(yawQ).clone();
    // hips: height (scaled) + basis (up = hips->spine, side = right thigh->left thigh)
    const kH = hipH / ((S.hip0.y) * S.unit);
    const off = P.hips.clone().sub(S.hip0).multiplyScalar(S.unit * kH);
    const hipTarget = hipRest.clone().add(off.applyQuaternion(yawQ)).add(group.getWorldPosition(new THREE.Vector3())); hipTarget.y += LIFT[clipName] || 0;
    const cur = wpos(B.hips, new THREE.Vector3());
    const parentInv = _m2.copy(B.hips.parent.matrixWorld).invert();
    B.hips.position.add(hipTarget.clone().applyMatrix4(parentInv).sub(cur.clone().applyMatrix4(parentInv)));
    B.hips.updateMatrixWorld(true);
    const alignBasis = (bn, upA, upB, sdA, sdB) => {
      if (!B[bn] || !B[upB] || !B[sdA] || !B[sdB]) return;
      const tu = wpos(B[upB], new THREE.Vector3()).sub(wpos(B[upA], new THREE.Vector3())), ts = wpos(B[sdA], new THREE.Vector3()).sub(wpos(B[sdB], new THREE.Vector3()));
      const du = dir(upA, upB), ds = dir(sdB, sdA).negate(); // side = A - B
      const qt = basis(tu, ts, new THREE.Quaternion()), qd = basis(du, ds.negate(), new THREE.Quaternion());
      rotWorld(B[bn], qd.multiply(qt.invert()));
    };
    alignBasis('hips', 'hips', 'spine1', 'lThigh', 'rThigh');
    for (const n of ORDER) {
      if (n === 'hips') continue;
      if (n === 'chest') { alignBasis('chest', 'chest', 'neck', 'lArm', 'rArm'); continue; }
      const seg = SEG.find((s) => s[0] === n); if (!seg) continue;
      const [a, c] = seg; if (!B[a] || !B[c] || !S.B[a] || !S.B[c]) continue;
      const tdir = wpos(B[c], new THREE.Vector3()).sub(wpos(B[a], new THREE.Vector3())).normalize();
      _q.setFromUnitVectors(tdir, dir(a, c)); rotWorld(B[a], _q);
    }
  }
  return { group, inner, obj, bones: B, rig, pose, restFoot, speed: (clipName) => CLIPS[clipName].speed * (hipH / (CLIPS[clipName].hip0.y * CLIPS[clipName].unit)), height,
    // world-space foot points (for ground checks)
    feet() { group.updateMatrixWorld(true); return ['lFoot', 'rFoot', 'lToe', 'rToe'].filter((n) => B[n]).map((n) => wpos(B[n], new THREE.Vector3())); } };
}
