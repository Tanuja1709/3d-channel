// 016 Ramappa floating bricks: shots, actors and HUD, timed from beats.json (sentence starts per paragraph).
import { THREE, W, H, clamp, lerp, ease, project, rng, box, std, mesh } from './lib.js';
import { win, pill, bigStat, iconQ, arrow, GOLD } from './hud.js';
import { buildSite } from './world.js';
import { buildBucket, buildWorkshop, buildXray, buildLab, buildSection, buildWar, buildRuin, buildFactory, buildCity, buildThrone, buildMap, brick, floatMat, dust } from './world2.js';
import { PH } from './temple.js';
import { ccMan, STAND } from './cc.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const LV = (a, b, u) => a.clone().lerp(b, u);

// poses for the realistic man (directions in his own space: +Z forward, +X his left, +Y up)
const P = {
  stand: STAND,
  bend: { spine: [0, 0.55, 0.85], head: [0, 0.45, 0.9], lArm: [0.1, -0.75, 0.65], lFore: [0, -0.85, 0.5], rArm: [-0.1, -0.75, 0.65], rFore: [0, -0.85, 0.5] },
  crouch: { lThigh: [0.18, -0.15, 1], lCalf: [0.1, -1, -0.25], rThigh: [-0.18, -0.15, 1], rCalf: [-0.1, -1, -0.25], drop: 0.42, spine: [0, 0.8, 0.6], head: [0, 0.6, 0.8], lArm: [0.12, -0.6, 0.8], lFore: [0, -0.6, 0.8], rArm: [-0.12, -0.6, 0.8], rFore: [0, -0.6, 0.8] },
  point: { ...STAND, rArm: [-0.35, -0.2, 0.9], rFore: [-0.15, -0.35, 0.95], head: [0, 0.9, 0.4] },
  scroll: { ...STAND, rArm: [-0.2, -0.55, 0.8], rFore: [0.15, 0.05, 1], lArm: [0.2, -0.55, 0.8], lFore: [-0.15, 0.05, 1], head: [0, 0.92, 0.38] },
  hold: { lArm: [0.25, -0.75, 0.6], lFore: [-0.35, 0.05, 0.95], rArm: [-0.25, -0.75, 0.6], rFore: [0.35, 0.05, 0.95], head: [0, 0.85, 0.5] },
  look: { ...STAND, head: [0, 0.85, 0.5], spine: [0, 0.97, 0.25] },
  chisel: { lThigh: [0.2, -0.1, 1], lCalf: [0.1, -1, -0.2], rThigh: [-0.2, -0.1, 1], rCalf: [-0.1, -1, -0.2], drop: 0.42, spine: [0, 0.9, 0.4], head: [0, 0.7, 0.7],
    lArm: [0.2, -0.6, 0.78], lFore: [-0.25, 0.15, 0.95], rArm: [-0.3, -0.45, 0.85], rFore: [0.05, 0.75, 0.65] },
};

export function buildFilm(beats, geo) {
  const p = beats.s; const END = beats.end + 0.4;
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.05, 5000);
  const S = buildSite(), BK = buildBucket(), WS = buildWorkshop(), XR = buildXray(), LB = buildLab(), SE = buildSection(), WR = buildWar(), RU = buildRuin(), FC = buildFactory(), CT = buildCity(), TH = buildThrone(), MP = buildMap(geo);
  const T = S.T; const tm = T.mats.towerM;

  // ---------- people ----------
  const man = (scene, o, x, z, ry) => { const m = ccMan(o); m.group.position.set(x, 0, z); m.group.rotation.y = ry; scene.add(m.group); return m; };
  const general = man(WS.scene, { top: 0x7a1a14, bottom: 0xefe6d0, turban: 0xd8a030 }, 6.2, 5.6, -2.3);
  const diggers = [[0xd8c8a8, 9.5, 9.8, 2.6], [0xb07a4a, 11.2, 7.4, -1.9], [0xe8e0cc, 7.4, 10.6, 3.6]].map(([c, x, z, r]) => man(WS.scene, { top: c, bottom: 0xf1ece0, turban: 0xf0ead8 }, x, z, r));
  const planners = [[0xe9dfc8, 0.6, 6.2, 2.6], [0xc98a3a, 2.6, 6.0, -2.7]].map(([c, x, z, r]) => man(WS.scene, { top: c, bottom: 0xf1ece0, turban: 0xf0ead8 }, x, z, r));
  const kneader = man(WS.scene, { top: 0xd0b890, bottom: 0xf1ece0, turban: 0xf0ead8 }, 0, -1.25, 0);
  const holder = man(WS.scene, { top: 0xd8c8a8, bottom: 0xf1ece0, turban: 0xf0ead8 }, -2, 2.4, 0.3);
  const sci = man(LB.scene, { top: 0xf4f2ea, bottom: 0x3a3a40 }, -0.6, -0.9, 0.25);
  const worker = man(FC.scene, { top: 0x2a4a7a, bottom: 0x2a2a30, turban: 0xf2c400 }, -3, -1.6, Math.PI - 0.5);
  const visitors = [[0xd85a8a, 33, 3, -1.4], [0x3a6aa8, 34.5, 5.2, -1.7], [0xe8d070, 36, 2.2, -1.2], [0xf0f0f0, 38, 6.4, -2]].map(([c, x, z, r]) => man(S.scene, { top: c, bottom: 0x2e3440 }, x, z, r));
  const sculptor = man(S.scene, { top: 0xe0d4b8, bottom: 0xf1ece0, turban: 0xf0ead8 }, T.MX + 3.2, 1.6, -Math.PI / 2);
  sculptor.group.position.y = PH + 0.35;
  const all = [general, ...diggers, ...planners, kneader, holder, sci, worker, ...visitors, sculptor];
  const scroll = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 12), std(0xe8d8a8, { roughness: 0.9 })); scroll.rotation.z = Math.PI / 2; WS.scene.add(scroll);
  const handBrick = brick(true); WS.scene.add(handBrick); const chisel = box(0.018, 0.018, 0.2, std(0x8a8a8a, { metalness: 0.8, roughness: 0.3 })); S.scene.add(chisel);
  const mallet = new THREE.Group(); { const h = box(0.025, 0.25, 0.025, std(0x6a4a2c)); h.position.y = 0.06; const hd = box(0.12, 0.07, 0.07, std(0x5a3a22)); hd.position.y = 0.2; mallet.add(h, hd); } S.scene.add(mallet);
  // stone stool and the half-carved panel the sculptor works on
  const stoneM = std(0x9a8672, { roughness: 0.95 }); const stool = box(0.5, 0.4, 0.5, stoneM); const panel = new THREE.Group(); { const sl = box(0.22, 0.86, 0.7, stoneM); sl.position.y = 0.43; const fig = mesh(new THREE.SphereGeometry(0.11, 12, 10), stoneM); fig.scale.set(0.5, 1, 1); fig.position.set(0.12, 0.62, 0); const body = mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.34, 10), stoneM); body.scale.set(0.5, 1, 1); body.position.set(0.12, 0.36, 0); panel.add(sl, fig, body); } S.scene.add(stool, panel); stool.visible = panel.visible = false;
  const hands = (m) => { m.group.updateMatrixWorld(true); const l = m.bones.L_Hand.getWorldPosition(V(0, 0, 0)), r = m.bones.R_Hand.getWorldPosition(V(0, 0, 0)); return [l, r]; };

  // ---------- extra site props ----------
  const lamp = new THREE.PointLight(0xffa040, 0, 9, 1.6); S.scene.add(lamp); const lampGlow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false })); S.scene.add(lampGlow);
  const boat = (() => { const g = new THREE.Group(); const m = std(0xf4f1e8, { roughness: 0.9, side: THREE.DoubleSide });
    const hull = new THREE.Shape(); hull.moveTo(-0.22, 0.06); hull.lineTo(0.22, 0.06); hull.lineTo(0.14, 0); hull.lineTo(-0.14, 0); hull.closePath();
    const hg = new THREE.ExtrudeGeometry(hull, { depth: 0.1, bevelEnabled: false }); hg.translate(0, 0, -0.05); g.add(mesh(hg, m));
    const sail = new THREE.Shape(); sail.moveTo(-0.1, 0.06); sail.lineTo(0.1, 0.06); sail.lineTo(0, 0.2); sail.closePath(); g.add(mesh(new THREE.ShapeGeometry(sail), m)); return g; })();
  S.scene.add(boat); const lakeBrick = brick(true); lakeBrick.scale.setScalar(1.0); S.scene.add(lakeBrick);
  const siteDust = dust(S.scene, 50, '200,170,140', 11);
  // tier highlight boxes
  const tierGlow = T.tiers.map((tier) => { tier.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(tier); const s = b.getSize(V(0, 0, 0)), c = b.getCenter(V(0, 0, 0));
    const m = new THREE.Mesh(new THREE.BoxGeometry(s.x * 1.02, s.y * 0.9, s.z * 1.02), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.copy(c); S.scene.add(m); return m; });

  // ---------- site lighting moods ----------
  const L = S.L; const sky0 = S.scene.backgroundIntensity;
  const mood = (k) => { const M = { day: [V(70, 60, 45), 0xffe2bc, 3.2, 0.75, 1, 0.55], gold: [V(80, 22, 30), 0xffb070, 3.0, 0.55, 0.8, 0.4], sunset: [V(90, 9, -10), 0xff8a50, 2.6, 0.45, 0.55, 0.3],
      dusk: [V(90, 4, -20), 0x9a6a8a, 0.6, 0.3, 0.25, 0.18], night: [V(-40, 60, 20), 0x8aa0ff, 0.35, 0.15, 0.08, 0.06] }[k];
    L.d.position.copy(M[0]); L.d.color.set(M[1]); L.d.intensity = M[2]; L.h.intensity = M[3]; S.scene.backgroundIntensity = M[4]; S.scene.environmentIntensity = M[5]; };

  // ---------- camera ----------
  const look = (pos, tgt, fov = 42) => { cam.position.copy(pos); cam.lookAt(tgt); cam.fov = fov; cam.updateProjectionMatrix(); };
  const orbit = (c, r, h, a, tgtY = 0, fov = 42) => look(V(c.x + Math.cos(a) * r, h, c.z + Math.sin(a) * r), V(c.x, tgtY, c.z), fov);
  const TW = () => T.TOWER.getWorldPosition(V(0, 0, 0));

  // ---------- shots ----------
  // each shot: [start, end, fn(t, u, lt) -> scene]; hud entries are drawn separately
  const n = (i, k) => (p[i][k + 1] !== undefined ? p[i][k + 1] : p[i + 1] ? p[i + 1][0] : END);
  const SH = [];
  const shot = (a, b, f) => SH.push([a, b, f]);
  const s = (i, k) => p[i][k];

  // P0 hook
  shot(s(0, 0), n(0, 0), (t, u, lt) => { BK.update(t, { nU: lt - 0.8 }); look(V(0.55, 0.75, 0.75), V(0, 0.2, 0), 34); return BK.scene; });
  shot(s(0, 1), n(0, 1), (t, u, lt) => { BK.update(t, { nU: 9, fU: lt - 0.7, both: true }); look(V(0.48, 0.7, 0.62), V(0, 0.22, 0), 32); return BK.scene; });
  shot(s(0, 2), n(0, 2), (t, u, lt) => { BK.update(t, { nU: 9, fU: 9, both: true }); look(LV(V(0.4, 0.62, 0.5), V(0.18, 0.55, 0.22), ease(u)), V(0.02, 0.26, 0), 32); return BK.scene; });
  // P1 pivot + temple intro + 1213
  shot(s(1, 0), n(1, 0), (t, u) => { mood('day'); S.update(t); look(LV(V(-60, 160, 120), V(70, 30, 50), ease(u)), V(0, 8, 0), 42); return S.scene; });
  shot(s(1, 1), s(1, 1) + 2.4, (t, u) => { MP.update(t); const c = MP.pin.position; look(LV(V(c.x - 4, 72, c.z + 22), V(c.x, 22, c.z + 8), ease(u)), LV(V(-2, 0, 0), c, ease(u)), 40); return MP.scene; });
  shot(s(1, 1) + 2.4, n(1, 1), (t, u) => { mood('day'); S.update(t); orbit(V(0, 0, 0), 62, 22, 0.35 + u * 0.6, 7, 42); return S.scene; });
  shot(s(1, 2), n(1, 2), (t, u, lt) => { WS.update(t, { fireK: 0, fillU: -1 });
    general.pose(P.scroll); diggers.forEach((d, i) => d.pose(i === 1 ? P.crouch : P.bend));
    const [l, r] = hands(general); scroll.visible = true; scroll.position.copy(l).lerp(r, 0.5); scroll.rotation.set(0, general.group.rotation.y, Math.PI / 2);
    look(LV(V(3.2, 1.7, 2.4), V(3.6, 1.6, 3.2), ease(u)), V(8, 1.0, 8), 40); return WS.scene; });
  // P2 heavy tower
  shot(s(2, 0), n(2, 0), (t, u) => { mood('day'); S.update(t); tm.emissive.set(0xff5a10); tm.emissiveIntensity = 0.35 * ease(ramp(u, 0.2, 0.8)); const c = TW(); look(V(34, 3, 16), LV(V(0, 6, 0), V(c.x, c.y + 6, 0), ease(u)), 38); return S.scene; });
  shot(s(2, 1), n(2, 1), (t, u) => { mood('day'); S.update(t); tm.emissive.set(0xff5a10); tm.emissiveIntensity = 0.3; look(V(-6, 9, 46), V(-6, 6.5, 0), 40); return S.scene; });
  shot(s(2, 2), n(2, 2), (t, u) => { mood('day'); S.update(t); look(V(-6.6, 4.6, 15), V(-6.6, 5.0, 4.6), 40); return S.scene; });
  // P3 the trick
  shot(s(3, 0), n(3, 0), (t, u) => { WS.update(t, { fireK: 0.6 }); planners.forEach((m) => m.pose(P.look)); look(LV(V(1.6, 4.4, -0.6), V(1.6, 4.0, 0.4), ease(u)), V(1.6, 0.4, 5.0), 40); return WS.scene; });
  shot(s(3, 1), n(3, 1), (t, u) => { WS.update(t, { fireK: 0.6 }); kneader.pose(P.crouch); look(LV(V(0.9, 1.3, 2.9), V(0.7, 1.2, 2.3), ease(u)), V(0, 0.75, -1.0), 44); return WS.scene; });
  shot(s(3, 2), n(3, 2), (t, u, lt) => { WS.update(t, { saw: lt, sawOn: true, fireK: 0.6 }); kneader.pose(P.crouch); look(LV(V(1.2, 1.3, 1.9), V(1.0, 1.2, 1.6), ease(u)), V(0.05, 0.7, 0.3), 40); return WS.scene; });
  shot(s(3, 3), s(3, 3) + 2.0, (t, u) => { WS.update(t, { fireK: 1 }); look(LV(V(-3.0, 1.8, 6.4), V(-3.6, 1.6, 5.2), ease(u)), V(-5.5, 1.0, -2.5), 38); return WS.scene; });
  shot(s(3, 3) + 2.0, n(3, 3), (t, u) => { XR.update(t, { u: ease(u), glowK: Math.sin(Math.PI * clamp(u * 1.15)) }); look(LV(V(0.9, 1.6, 5.2), V(0.5, 1.0, 3.6), ease(u)), V(0, 0.38, 0), 36); return XR.scene; });
  shot(s(3, 4), n(3, 4), (t, u) => { XR.update(t, { u: 1, glowK: 0, sponge: ease(ramp(u, 0, 0.35)) }); look(V(0.6, 1.5, 7.6), V(0, 0.95, 0), 40); return XR.scene; });
  // P4 lab test, floats
  shot(s(4, 0), n(4, 0), (t, u) => { LB.update(t, { tilt: ease(ramp(u, 0.35, 0.6)) }); sci.pose(P.point); look(LV(V(0.5, 1.8, 4.6), V(0.3, 1.7, 3.8), ease(u)), V(0, 1.45, 0), 40); return LB.scene; });
  shot(s(4, 1), n(4, 1), (t, u, lt) => { BK.update(t, { nU: -9, fU: lt + 3 }); look(V(0.22, 0.55, 0.28), V(0, 0.27, 0), 30); return BK.scene; });
  shot(s(4, 2), n(4, 2), (t, u) => { mood('day'); S.update(t); const y = -0.9; lakeBrick.position.set(-102.6, y + 0.03 + Math.sin(t * 2) * 0.012, 7.7); lakeBrick.scale.setScalar(1.5); lakeBrick.rotation.set(Math.sin(t * 1.3) * 0.05, 0.6, 0); boat.position.set(-103.4 + u * 0.25, y + 0.005, 8.7); boat.scale.setScalar(1.6); boat.rotation.y = 0.4;
    look(LV(V(-107.5, -0.25, 9), V(-107, -0.32, 8.7), ease(u)), V(-95, 0.6, 7.3), 40); return S.scene; });
  // P5 foundation
  shot(s(5, 0), n(5, 0), (t, u) => { SE.update(t, { wave: -1 }); look(LV(V(30, 22, 62), V(8, 2, 40), ease(u)), LV(V(0, 6, 0), V(0, -5, 0), ease(u)), 44); return SE.scene; });
  shot(s(5, 1), n(5, 1), (t, u) => { WS.update(t, { fireK: 0, fillU: ease(u) }); diggers.forEach((d) => d.pose(P.bend)); look(V(-1.6, 2.8, 9.2), V(5, 0.2, 9), 44); return WS.scene; });
  shot(s(5, 2), n(5, 2), (t, u) => { SE.update(t, { wave: -1 }); look(V(6, 1, 40), V(0, -5, 0), 46); return SE.scene; });
  shot(s(5, 3), n(5, 3), (t, u, lt) => { const sh = SE.update(t, { wave: (lt * 0.9) % 2.6 }); look(V(6 + Math.sin(t * 50) * sh, 0 + Math.cos(t * 47) * sh, 46), V(3, -7, 0), 48); return SE.scene; });
  // P6 three quakes
  shot(s(6, 0), n(6, 0), (t, u) => { mood('day'); S.update(t); const k = Math.floor(u * 3), q = (u * 3) % 1; const sh = Math.exp(-q * 4) * 0.35 * (q < 0.7 ? 1 : 0);
    siteDust(q, V(-4, 8, 0), [24, 6, 20], 0.8); look(V(52 + Math.sin(t * 60) * sh, 12 + Math.cos(t * 53) * sh, 44), V(-2, 7, 0), 42); return S.scene; });
  // P7 wars
  shot(s(7, 0), n(7, 0), (t, u) => { WR.update(t, { adv: ease(u) * 0.5, army: 1 }); look(LV(V(26, 16, 92), V(20, 13, 80), ease(u)), V(0, 5, 0), 40); return WR.scene; });
  shot(s(7, 1), n(7, 1), (t, u) => { WR.update(t, { adv: 0.5 + ease(u) * 1.4, army: 1 }); look(LV(V(-9, 13.5, 0.5), V(-8, 13.2, 1.5), ease(u)), V(0, 2, 34), 44); return WR.scene; });
  shot(s(7, 2), n(7, 2), (t, u, lt) => { RU.update(t, { chipU: (lt % 1.6) / 1.6 }); const c = RU.carving.position; look(LV(V(c.x + 2.6, 3.6, c.z + 6.5), V(c.x + 1.8, 3.4, c.z + 5.2), ease(u)), V(c.x, 3.0, c.z), 40); return RU.scene; });
  shot(s(7, 3), n(7, 3), (t, u) => { RU.update(t, { fall: ease(ramp(u, 0.3, 0.8)), ashU: u }); look(LV(V(9, 3, 22), V(6, 2.5, 18), ease(u)), V(0, 5, 0), 42); return RU.scene; });
  shot(s(7, 4), n(7, 4), (t, u) => { mood('gold'); S.update(t); S.setOvergrown(ease(u)); orbit(V(0, 0, 0), 46, 10, 1.1 + u * 0.3, 6, 42); return S.scene; });
  // P8 still standing (hero)
  shot(s(8, 0), n(8, 0), (t, u) => { mood('gold'); S.update(t); look(LV(V(44, 1.4, 26), V(40, 2.4, 22), ease(u)), V(-4, 9, 0), 40); return S.scene; });
  // P9 UNESCO
  shot(s(9, 0), n(9, 0), (t, u) => { mood('day'); S.update(t); S.modern.visible = true; visitors.forEach((v, i) => v.pose(i % 2 ? P.look : STAND)); look(LV(V(40, 1.7, 13), V(39, 1.7, 11), ease(u)), V(30, 3, 0), 44); return S.scene; });
  shot(s(9, 1), n(9, 1), (t, u) => { MP.update(t); const c = MP.pin.position; look(LV(V(0, 46, 22), V(0, 52, 8), ease(u)), V(0, 0, 0), 42); return MP.scene; });
  shot(s(9, 2), n(9, 2), (t, u) => { mood('day'); S.update(t); tierGlow.forEach((g, i) => (g.material.opacity = 0.35 * clamp(Math.sin(Math.PI * clamp(u * 1.3 * 9 / 9 - i / 12)) * 1.5))); const c = TW(); look(V(c.x + 18, c.y + 4, 12), V(c.x, c.y + 6, 0), 40); return S.scene; });
  // P10 sculptor
  shot(s(10, 0), n(10, 0), (t, u) => { mood('gold'); S.update(t); const pl = T.PILLARS[2].getWorldPosition(V(0, 0, 0)); look(LV(V(T.MX + 4.2, PH + 1.6, -1.2), V(T.MX + 3.2, PH + 1.8, -0.6), ease(u)), V(pl.x, PH + 2.4, pl.z), 40); return S.scene; });
  const sculpt = (t, u, push) => { mood('night'); S.update(t); sculptor.pose(P.chisel); const [l, r] = hands(sculptor); const fw = V(-1, 0, 0); chisel.visible = true; chisel.position.copy(l).addScaledVector(fw, 0.12); chisel.lookAt(chisel.position.clone().add(fw));
    { const c0 = sculptor.group.position; stool.visible = true; stool.position.set(c0.x + 0.15, c0.y + 0.2, c0.z); panel.position.set(l.x - 0.36, c0.y, (l.z + r.z) / 2); }
    const hit = Math.abs(Math.sin(t * 4.5)); mallet.visible = true; mallet.position.copy(r); mallet.rotation.set(0, 0, 0.6 + hit * 0.5);
    const lp = V(T.MX + 2.6, PH + 0.75, 2.5); lamp.position.copy(lp); lamp.intensity = 30 * (0.85 + 0.15 * Math.sin(t * 11)); lampGlow.position.copy(lp); lampGlow.visible = true;
    const c = sculptor.group.position; // camera stays in the gap between the pillars at world z 1.5 and 4.5
    look(LV(V(c.x - 3.4, c.y + 1.15, c.z + 1.7), V(c.x - 2.6 + push * 0.3, c.y + 1.05, c.z + 1.3 - push * 0.3), ease(u)), V(c.x - 0.5, c.y + 0.7, c.z), 44); return S.scene; };
  shot(s(10, 1), n(10, 1), (t, u) => sculpt(t, u, 0));
  shot(s(10, 2), n(10, 2), (t, u) => sculpt(t, 1, u));
  // P11 modern vs Kakatiya
  shot(s(11, 0), n(11, 0), (t, u) => { FC.update(t); worker.pose(P.look); look(LV(V(3.2, 2.2, -6.8), V(2.2, 2.0, -6.0), ease(u)), V(-2.6, 1.3, -1.6), 42); return FC.scene; });
  shot(s(11, 1), n(11, 1), (t, u) => { WS.update(t, { fireK: 0.8 }); holder.pose(P.hold); const [l, r] = hands(holder); handBrick.visible = true; handBrick.position.copy(l).lerp(r, 0.5).add(V(0, 0.05, 0)); handBrick.rotation.set(0, holder.group.rotation.y + Math.PI / 2, 0);
    const c = handBrick.position; look(LV(V(c.x + 0.25, c.y + 0.35, c.z + 1.4), V(c.x + 0.15, c.y + 0.22, c.z + 0.85), ease(u)), c, 38); return WS.scene; });
  shot(s(11, 2), n(11, 2), (t, u) => { WS.update(t, { fireK: 1.2 }); look(LV(V(-2.6, 1.4, 5.0), V(-3.4, 1.2, 3.8), ease(u)), V(-5.5, 0.8, -2.2), 36); return WS.scene; });
  // P12 kings gone, kingdoms gone, bricks still carry
  shot(s(12, 0), n(12, 0), (t, u) => { TH.update(t, { gone: ease(ramp(u, 0.45, 0.95)) }); look(V(0, 2.2, 7), V(0, 1.6, 0), 42); return TH.scene; });
  shot(s(12, 1), n(12, 1), (t, u) => { RU.update(t, { fall: 1, ashU: u }); RU.gate.position.y = -ease(ramp(u, 0.45, 1)) * 11; look(V(10, 3, 24), V(0, 4, 0), 42); return RU.scene; });
  shot(s(12, 2), n(12, 2), (t, u) => { mood('sunset'); S.update(t); const c = TW(); look(V(c.x + 22, 2.6, 18), LV(V(c.x, PH + 4, 0), V(c.x, c.y + 10, 0), ease(u)), 40); return S.scene; });
  // P13 our houses?
  shot(s(13, 0), n(13, 0), (t, u) => { CT.update(t, { age: ease(ramp(u, 0.15, 0.85)) }); look(LV(V(30, 6, 50), V(26, 10, 44), ease(u)), V(0, 15, 0), 44); return CT.scene; });
  // P14 CTA
  shot(s(14, 0), END + 1, (t, u) => { mood('dusk'); S.update(t); look(V(64, 4, 30), V(-4, 9, 0), 40); return S.scene; });

  // ---------- HUD ----------
  const PILLS = [];
  const pl = (a, b, text, y = 330, o = {}) => PILLS.push([a, b, text, y, o]);
  pl(s(0, 0) + 0.3, n(0, 0), 'మామూలు ఇటుక', 330);
  pl(s(0, 1) + 1.8, n(0, 1), '[800 ఏళ్ళ] నాటి ఇటుక', 330);
  pl(s(1, 1) + 0.2, s(1, 1) + 2.4, 'పాలంపేట · ములుగు', 330);
  pl(s(1, 1) + 2.5, n(1, 1), 'రామప్ప గుడి', 330);
  pl(s(1, 2) + 0.2, n(1, 2), '[1213] · రేచర్ల రుద్రుడు', 330);
  pl(s(2, 0) + 0.4, n(2, 0), 'శిఖరం = [చాలా బరువు]', 330);
  pl(s(2, 2) + 0.3, n(2, 2), 'పగుళ్ళు?', 330);
  pl(s(3, 1) + 0.3, n(3, 1), '[తేలికైన] ఇటుకలు', 330);
  pl(s(3, 2) + 0.3, n(3, 2), 'రంపపు పొట్టు [(అంచనా)]', 330);
  pl(s(3, 3) + 2.2, n(3, 3), 'లోపల [గాలి గదులు]', 330);
  pl(s(3, 4) + 0.3, n(3, 4), 'అచ్చం [స్పాంజ్] లాగా', 330);
  pl(s(4, 0) + 0.8, n(4, 0), '[1/3 – 1/4] బరువు', 330);
  pl(s(4, 1) + 0.2, n(4, 1), 'నీళ్ళ కంటే [తేలిక]', 330);
  pl(s(5, 2) + 0.3, n(5, 2), '[శాండ్ బాక్స్] టెక్నిక్', 330);
  pl(s(7, 1) + 0.3, n(7, 1), '[1310] · వరంగల్', 330);
  pl(s(7, 2) + 0.3, n(7, 2), 'కొన్ని శిల్పాలు దెబ్బతిన్నాయి', 330);
  pl(s(9, 0) + 0.4, n(9, 0), '[జూలై 2021] · ప్రపంచ వారసత్వం', 330);
  pl(s(9, 1) + 0.3, n(9, 1), 'తెలంగాణలో [మొదటిది]', 330);
  pl(s(10, 1) + 0.5, n(10, 1), 'శిల్పి పేరు [అని చెబుతారు]', 330);
  pl(s(11, 0) + 0.4, n(11, 0), '"కొత్త టెక్నాలజీ"', 330);
  pl(s(11, 1) + 0.3, n(11, 1), '[800 ఏళ్ళ] క్రితమే · మట్టితో, చేతులతో', 330);
  pl(s(11, 2) + 0.3, n(11, 2), 'మెషిన్ లేదు · కంప్యూటర్ లేదు', 330);
  const ING = ['ఇసుక', 'సున్నం', 'బెల్లం', 'కరక్కాయ'];
  const hud = (ctx, t) => {
    for (const [a, b, text, y, o] of PILLS) { const al = win(t, a, b); if (al > 0) pill(ctx, text, W / 2, y, al, o); }
    // foundation ingredients, one by one
    if (t >= s(5, 1) && t < n(5, 1)) { const d = (n(5, 1) - s(5, 1)) / 4.4; ING.forEach((w, i) => { const a0 = s(5, 1) + 0.3 + i * d; pill(ctx, w, 230 + (i % 2) * 620, 520 + i * 150, win(t, a0, n(5, 1)), { size: 50 }); }); }
    if (t >= s(0, 2) && t < n(0, 2)) iconQ(ctx, W / 2, 360, 170, win(t, s(0, 2) + 0.15, n(0, 2)));
    if (t >= s(13, 0) && t < n(13, 0)) iconQ(ctx, W / 2, 380, 170, win(t, s(13, 0) + 1.5, n(13, 0)));
    if (t >= s(6, 0) && t < n(6, 0)) { const u = (t - s(6, 0)) / (n(6, 0) - s(6, 0)); bigStat(ctx, String(Math.min(3, 1 + Math.floor(u * 3))), 'భూకంపాలు', W / 2, 420, win(t, s(6, 0), n(6, 0))); }
    if (t >= s(10, 2) && t < n(10, 2)) bigStat(ctx, 'రామప్ప', '', W / 2, 420, win(t, s(10, 2) + 0.2, n(10, 2)));
    // weight arrows from tower down into walls and foundation
    if (t >= s(2, 1) && t < n(2, 1)) { const u = (t - s(2, 1)) / (n(2, 1) - s(2, 1)); const c = TW();
      for (const dz of [-4.2, 4.2]) { const a = project(V(c.x, c.y + 6, dz * 0.3), cam), b = project(V(c.x, PH + 1.5, dz), cam), d = project(V(c.x, 0.2, dz * 1.3), cam);
        const k1 = clamp(u * 2.2), k2 = clamp(u * 2.2 - 1);
        arrow(ctx, a[0], a[1], lerp(a[0], b[0], k1), lerp(a[1], b[1], k1), 1, '#ff7a2a', 24); if (k2 > 0) arrow(ctx, b[0], b[1], lerp(b[0], d[0], k2), lerp(b[1], d[1], k2), 1, '#ff3a2a', 24); }
      pill(ctx, 'గోడలు · పునాది', W / 2, 330, win(t, s(2, 1) + 0.3, n(2, 1))); }
    // crack zipping up the sanctum wall
    if (t >= s(2, 2) && t < n(2, 2)) { const u = clamp((t - s(2, 2) - 0.4) / 1.6); const pts = []; const r = rng(3); let x = 0, y = 0;
      for (let i = 0; i <= 14; i++) { pts.push([x, y]); x += (r() - 0.5) * 0.5; y += 0.38; }
      const base = V(T.SX + 1.5, PH + 0.6, 4.62); ctx.save(); ctx.strokeStyle = 'rgba(20,10,5,0.95)'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.beginPath();
      pts.slice(0, Math.max(1, Math.floor(u * pts.length))).forEach(([dx, dy], i) => { const q = project(V(base.x + dx, base.y + dy, base.z + 0.03), cam); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke(); ctx.restore(); }
  };

  const reset = () => { tm.emissiveIntensity = 0; S.modern.visible = false; S.setOvergrown(0); tierGlow.forEach((g) => (g.material.opacity = 0)); lamp.intensity = 0; lampGlow.visible = false;
    scroll.visible = false; handBrick.visible = false; chisel.visible = false; mallet.visible = false; stool.visible = panel.visible = false; RU.gate.position.y = 0; boat.position.y = -50; lakeBrick.position.y = -50; siteDust(0, V(0, -50, 0)); };
  let last = SH[0];
  return {
    END, SH, thumbT: s(8, 0) + 2.2,
    update(t) { reset(); let sh = SH.find(([a, b]) => t >= a && t < b) || (t < SH[0][0] ? SH[0] : SH[SH.length - 1]); last = sh;
      const [a, b, f] = sh; const scene = f(t, clamp((t - a) / (b - a)), t - a); return { scene, cam, exposure: scene === WR.scene ? 1.9 : scene === S.scene && S.L.d.intensity < 0.5 ? 1.5 : 1.0 }; },
    hud,
    times: () => SH.map(([a, b]) => +(a + Math.min(b - a, 6) * 0.7).toFixed(2)),
  };
}
