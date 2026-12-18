// 017 Sabarimala Irumudi: shots and HUD, timed from beats.json (sentence starts per paragraph). Everything is built in code.
import { THREE, W, H, clamp, lerp, ease, project, box, std, mesh, brass, glow } from './lib.js';
import { win, pill, bigStat, iconQ, iconX, GOLD } from './hud.js';
import { buildSite, stepPos, STEP_Z0, RUN, RISE, NSTEP, TOPY } from './site.js';
import { buildStudio, buildForest, buildRoom } from './scenes.js';
import { makePerson, POSE, SKINS } from './person.js';
import { makeIrumudi, makeCoconut, makeHalves, makeCash, makePass, makeLamp, makeHeap } from './props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const LV = (a, b, u) => a.clone().lerp(b, u);

export function buildFilm(beats) {
  const p = beats.s; const END = beats.end + 0.4;
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.05, 5000);
  const S = buildSite(), ST = buildStudio(), FO = buildForest(), RM = buildRoom();

  // ---------- people ----------
  const bundleOn = (P, cloth = 'saffron') => { const ir = makeIrumudi({ cloth }); ir.group.position.set(0, 0.33, 0); ir.group.scale.setScalar(0.85);
    const pad = mesh(new THREE.TorusGeometry(0.075, 0.028, 8, 18), std(0xf0ead8)); pad.rotation.x = Math.PI / 2; pad.position.y = 0.295; P.J.head.add(pad, ir.group); P.ir = ir; return P; };
  const dev = bundleOn(makePerson({ shirt: 0x18181c, lowerColor: 0x18181c, skin: SKINS[0] }));
  const dev2 = bundleOn(makePerson({ shirt: 0x1b2440, lowerColor: 0x1b2440, skin: SKINS[2] }), 'black');
  const rich = makePerson({ shirt: 0xf4f1e8, lower: 'pants', lowerColor: 0x3a3a44, skin: SKINS[2], beard: false, mala: false, chain: true, sleeves: 'full' });
  const guard = makePerson({ shirt: 0xb8a06a, lower: 'pants', lowerColor: 0xb8a06a, skin: SKINS[1], beard: false, mala: false, sleeves: 'half' });
  const pres = bundleOn(makePerson({ female: true, shirt: 0xe9dcc2, lowerColor: 0xf1e6cf, skin: SKINS[2], hair: 0x8a8a8a, beard: false, mala: false, sleeves: 'half' }), 'black');
  const sec = [0, 1].map(() => makePerson({ shirt: 0x2a2e38, lower: 'pants', lowerColor: 0x2a2e38, skin: SKINS[1], beard: false, mala: false, sleeves: 'full' }));
  const guru = makePerson({ shirt: 0xd9661c, lowerColor: 0xd9661c, skin: SKINS[1], hair: 0xd8d8d0, sash: 0xd9661c, bare: true });
  const disc = makePerson({ shirt: 0x18181c, lowerColor: 0x18181c, skin: SKINS[0] });
  const priest = makePerson({ shirt: 0xf4efe0, lowerColor: 0xf4efe0, skin: SKINS[0], bare: true, sash: 0xf4efe0, beard: false });
  const put = (P, scene, x, y, z, ry) => { scene.add(P.group); P.group.position.set(x, y, z); P.group.rotation.y = ry; return P; };
  const hideAll = () => [dev, dev2, rich, guard, pres, ...sec, guru, disc, priest].forEach((P) => P.group.removeFromParent());

  // ---------- props ----------
  const cash = makeCash(1), pass = makePass(1);
  const stIr = makeIrumudi({ cloth: 'saffron', s: 1.0 }); ST.scene.add(stIr.group);
  const coco = makeCoconut({ s: 2.6 }); ST.scene.add(coco.group);
  const halves = makeHalves({ s: 2.6 }); ST.scene.add(halves.group);
  const bowl = mesh(new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.2, 0.06], [0.24, 0.12]].map(([r, y]) => new THREE.Vector2(r, y)), 24), new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.95, roughness: 0.35, side: THREE.DoubleSide })); ST.scene.add(bowl);
  const stream = mesh(new THREE.CylinderGeometry(0.008, 0.012, 1, 10), new THREE.MeshStandardMaterial({ color: 0xf2b42a, emissive: 0x7a4a00, emissiveIntensity: 0.4, roughness: 0.2 }), { cast: false }); ST.scene.add(stream);
  const kettle = mesh(new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.11, 0.08], [0.08, 0.16], [0.03, 0.2], [0, 0.21]].map(([r, y]) => new THREE.Vector2(r, y)), 20), brass()); ST.scene.add(kettle);
  const heaps = [0xf6f2e6, 0xe8b040, 0x8a5a2a].map((c) => { const h = makeHeap(c, 1.4); ST.scene.add(h); return h; });
  const lamp = makeLamp(1.3); RM.scene.add(lamp); lamp.position.set(-0.95, 0, -0.6);
  const rmIr = makeIrumudi({ cloth: 'saffron', s: 1.0 }); RM.scene.add(rmIr.group);
  const rmCoco = makeCoconut({ s: 1.0 }); RM.scene.add(rmCoco.group);
  const shellFly = makeHalves({ s: 1.0 }); S.scene.add(shellFly.group);
  const gheePour = mesh(new THREE.CylinderGeometry(0.02, 0.03, 1, 10), new THREE.MeshStandardMaterial({ color: 0xf2b42a, emissive: 0xa06000, emissiveIntensity: 0.6, roughness: 0.2 }), { cast: false }); S.scene.add(gheePour);
  const potS = mesh(new THREE.LatheGeometry([[0, 0], [0.1, 0], [0.14, 0.1], [0.09, 0.18], [0.1, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 20), brass()); S.scene.add(potS);
  const cup = mesh(new THREE.LatheGeometry([[0, 0], [0.04, 0], [0.06, 0.04], [0.065, 0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 16), brass()); S.scene.add(cup);
  const soulGlow = glow(0xffc040, 1.2, 0); ST.scene.add(soulGlow);

  // ---------- camera ----------
  const look = (pos, tgt, fov = 42) => { cam.position.copy(pos); cam.lookAt(tgt); cam.fov = fov; cam.updateProjectionMatrix(); };
  const TY = ST.TABLE_Y;
  // climb: u in [0,1] over the 18 steps; returns position on the stairs
  const onSteps = (u, x = 0) => { const k = clamp(u) * NSTEP; return V(x, RISE * Math.min(NSTEP, k), STEP_Z0 + 0.3 - RUN * k); };

  // ---------- shots ----------
  const n = (i, k) => (p[i][k + 1] !== undefined ? p[i][k + 1] : p[i + 1] ? p[i + 1][0] : END);
  const s = (i, k) => p[i][k];
  const SH = []; const shot = (a, b, f) => SH.push([a, b, f]);
  const site = (t, o) => { S.update(t, o); return S.scene; };

  // P0 hook: money and VIP pass are stopped; the irumudi goes through; even the President carried it
  const hookMid = s(0, 0) + (n(0, 0) - s(0, 0)) * 0.55;
  shot(s(0, 0), hookMid, (t, u) => { put(rich, S.scene, 0.3, 0, STEP_Z0 + 1.4, Math.PI).pose(POSE.showCash); put(guard, S.scene, -0.4, 0, STEP_Z0 + 0.4, 0.15).pose(POSE.stop);
    S.scene.add(cash, pass); cash.position.copy(rich.hand('r')).add(V(0, 0.05, 0)); pass.position.copy(rich.hand('l')).add(V(0, 0.1, 0)); pass.rotation.y = Math.PI;
    look(LV(V(3.6, 1.6, STEP_Z0 + 1.6), V(3.0, 1.55, STEP_Z0 + 1.3), ease(u)), V(0, 1.35, STEP_Z0 + 0.9), 40); return site(t); });
  shot(hookMid, n(0, 0), (t, u, lt) => { put(guard, S.scene, -1.3, 0, STEP_Z0 + 0.6, 0.6).pose(POSE.stand); put(rich, S.scene, 1.6, 0, STEP_Z0 + 2.4, Math.PI - 0.3).pose(POSE.stand);
    const q = onSteps(ramp(u, 0.15, 1) * 0.5); put(dev, S.scene, q.x, q.y, q.z, Math.PI).walk(lt * 6, 1, POSE.carry);
    look(V(3.2, 1.8, STEP_Z0 + 5.5), V(0, 1.8 + u * 1.2, STEP_Z0 - 1), 42); return site(t); });
  shot(s(0, 1), n(0, 1), (t, u, lt) => { const q = onSteps(0.25 + u * 0.45); put(pres, S.scene, q.x, q.y, q.z, Math.PI).walk(lt * 5, 0.8, POSE.carry);
    sec.forEach((m, i) => { const r = onSteps(0.25 + u * 0.45 - 0.07, i ? 1.3 : -1.3); put(m, S.scene, r.x, r.y, r.z, Math.PI).walk(lt * 5 + i, 0.8); });
    look(V(5.5, 4.2, STEP_Z0 + 2.5), V(0, onSteps(0.25 + u * 0.45).y + 1.2, onSteps(0.25 + u * 0.45).z), 40); return site(t); });
  shot(s(0, 2), n(0, 2), (t, u, lt) => { put(dev, S.scene, 0, 0, STEP_Z0 + 2.2, Math.PI).pose(POSE.carry); const hp = dev.headTop();
    look(LV(V(0.9, 2.1, STEP_Z0 + 0.5), V(0.6, 2.05, STEP_Z0 + 0.9), ease(u)), hp, 38); return site(t); });
  // P1 pivot, what it is
  shot(s(1, 0), n(1, 0), (t, u) => { look(LV(V(-60, 70, 120), V(-30, 32, 60), ease(u)), V(0, 4, -4), 42); return site(t); });
  const studioIr = (o = {}) => { stIr.group.visible = true; stIr.group.position.set(0, TY + 0.02, 0); stIr.group.rotation.set(0, o.ry ?? -0.5, 0); stIr.tie(o.tie ?? 1); stIr.mf.emissiveIntensity = o.f || 0; stIr.mb.emissiveIntensity = o.b || 0; };
  shot(s(1, 1), n(1, 1), (t, u) => { studioIr({ ry: -0.5 + u * 0.6 }); look(V(1.2, 1.55, 2.3), V(0, TY + 0.08, 0), 30); return ST.scene; });
  shot(s(1, 2), n(1, 2), (t, u) => { studioIr({ ry: 0.1 }); look(V(1.0, 1.4, 2.1), V(0, TY + 0.08, 0), 30); return ST.scene; });
  shot(s(1, 3), n(1, 3), (t, u) => { studioIr({ ry: -0.3, tie: ease(ramp(u, 0.15, 0.85)) }); look(V(0.4, 2.0, 1.9), V(0, TY, 0), 30); return ST.scene; });
  // P2 why two parts
  shot(s(2, 0), n(2, 0), (t, u) => { studioIr({ ry: -Math.PI / 2 }); look(V(0, 1.35, 2.6), V(0, TY + 0.08, 0), 30); return ST.scene; });
  shot(s(2, 1), n(2, 2), (t, u) => { studioIr({ ry: -Math.PI / 2, f: 0.6 * ease(ramp(u, 0, 0.3)) }); look(V(0, 1.35, 2.6), V(0, TY + 0.08, 0), 30); return ST.scene; });
  shot(s(2, 3), n(2, 4), (t, u) => { studioIr({ ry: -Math.PI / 2, b: 0.6 * ease(ramp(u, 0, 0.3)) }); look(V(0, 1.35, 2.6), V(0, TY + 0.08, 0), 30); return ST.scene; });
  shot(s(2, 5), n(2, 5), (t, u, lt) => { const z = 4 - u * 3; const x = FO.path(z); put(dev, FO.scene, x, FO.h(x, z), z, Math.PI).walk(lt * 5.5, 1, POSE.carry);
    look(V(FO.path(z + 5) + 2.2, FO.h(x, z) + 2.4, z + 5.5), V(x, FO.h(x, z) + 1.4, z - 2), 44); FO.update(t); return FO.scene; });
  shot(s(2, 6), n(2, 6), (t, u) => { const c = FO.camp; put(dev, FO.scene, c.x - 0.1, c.y, c.z + 0.65, Math.PI).pose(POSE.cook);
    look(LV(V(c.x + 1.4, c.y + 1.3, c.z - 2.4), V(c.x + 1.0, c.y + 1.1, c.z - 1.9), ease(u)), V(c.x, c.y + 0.45, c.z + 0.3), 40); FO.update(t); return FO.scene; });
  // P3 the ghee coconut
  const studioCoco = (o = {}) => { coco.group.visible = true; coco.group.position.set(0, TY + 0.2, 0); coco.group.rotation.set(o.rx || 0, o.ry || 0, 0); coco.set(o); };
  shot(s(3, 0), n(3, 0), (t, u) => { studioIr({ ry: -Math.PI / 2, f: 0.4 }); stIr.group.position.x = -0.32; coco.group.visible = true; const k = ease(ramp(u, 0.1, 0.8));
    coco.group.position.set(lerp(-0.12, 0.12, k), TY + 0.07 + k * 0.17, 0); coco.group.rotation.set(0, 0, 0); coco.set();
    look(V(0.1, 1.3, 2.4), V(0, TY + 0.15, 0), 30); return ST.scene; });
  shot(s(3, 1), n(3, 1), (t, u) => { studioCoco({ ry: u * 2.5 }); look(V(0, TY + 0.35, 2.0), V(0, TY + 0.2, 0), 30); return ST.scene; });
  shot(s(3, 2), n(3, 2), (t, u) => { // flipped, water pours out of the eye into a bowl
    coco.group.visible = true; coco.group.position.set(0, TY + 0.52, 0); coco.group.rotation.set(Math.PI - 0.15, 0, 0); coco.set();
    bowl.visible = true; bowl.position.set(0, TY + 0.0, 0.02); stream.visible = u > 0.1 && u < 0.92; stream.material.color.set(0xdcecf2); stream.material.emissiveIntensity = 0; stream.scale.set(1, 0.3, 1); stream.position.set(0, TY + 0.17, 0.02);
    look(V(0.2, 1.35, 2.2), V(0, TY + 0.3, 0), 30); return ST.scene; });
  shot(s(3, 3), n(3, 3), (t, u) => { studioCoco({ cut: true, w: 0, k: ease(ramp(u, 0.12, 0.9)) });
    kettle.visible = true; kettle.position.set(-0.12, TY + 0.62, 0.0); kettle.rotation.set(0, 0, -1.0); stream.visible = u > 0.08 && u < 0.92; stream.material.color.set(0xf2b42a); stream.material.emissiveIntensity = 0.4;
    stream.scale.set(1, 0.2, 1); stream.position.set(0, TY + 0.53, 0);
    look(V(0, 1.2, 1.9), V(0, TY + 0.28, 0), 30); return ST.scene; });
  shot(s(3, 4), n(3, 4), (t, u) => { studioCoco({ cut: true, w: 0, k: 1, glowK: 0.5 }); look(LV(V(0.4, 1.15, 1.9), V(0.2, 1.1, 1.6), ease(u)), V(0, TY + 0.2, 0), 30); return ST.scene; });
  shot(s(3, 5), n(3, 5), (t, u) => { put(guru, RM.scene, 0, 0, -0.9, 0).pose(POSE.sitCross); put(disc, RM.scene, 0.05, 0, 0.75, Math.PI).pose(POSE.kneel);
    rmIr.group.position.set(0, 0.03, -0.1); rmIr.group.rotation.y = Math.PI / 2; rmIr.tie(ease(ramp(u, 0.2, 0.9))); rmCoco.group.position.set(0.32, 0.08, -0.05); rmCoco.group.visible = u < 0.3;
    look(LV(V(2.8, 1.7, 3.2), V(2.4, 1.55, 2.8), ease(u)), V(-0.1, 0.5, -0.1), 38); return RM.scene; });
  // P4 why ghee
  shot(s(4, 0), n(4, 0), (t, u) => { studioCoco({ cut: true, w: 0, k: 1, glowK: 0.4 + 0.2 * Math.sin(t * 3) }); look(V(0, 1.15, 2.0), V(0, TY + 0.2, 0), 30); return ST.scene; });
  const climbEnd = s(4, 1) + (n(4, 1) - s(4, 1)) * 0.55;
  shot(s(4, 1), climbEnd, (t, u, lt) => { const q = onSteps(0.1 + u * 0.9); put(dev, S.scene, q.x, q.y, q.z, Math.PI).walk(lt * 6, 1, POSE.carry);
    look(V(-4.2, q.y + 2.6, q.z + 5.5), V(0, q.y + 1.2, q.z - 1), 42); return site(t, { glowN: u * NSTEP }); });
  shot(climbEnd, n(4, 1), (t, u) => { coco.group.visible = false; halves.group.visible = true; halves.group.position.set(0, TY + 0.25, 0); const k = ease(ramp(u, 0.15, 0.6));
    halves.top.position.set(-k * 0.05, k * 0.03, 0); halves.top.rotation.z = k * 0.9; halves.bot.position.set(k * 0.04, -k * 0.02, 0); halves.bot.rotation.z = -k * 0.5;
    bowl.visible = true; bowl.position.set(0.05, TY, 0.02); stream.visible = k > 0.5; stream.scale.set(1.4, 0.16, 1.4); stream.position.set(0.06, TY + 0.1, 0.02); stream.material.color.set(0xf2b42a); stream.material.emissiveIntensity = 0.4;
    look(V(0, 1.25, 2.7), V(0, TY + 0.2, 0), 30); return ST.scene; });
  const door = V(0, TOPY + 1.95, S.gz - 12 + 3.09);
  shot(s(4, 2), n(4, 3), (t, u) => { put(priest, S.scene, 0, TOPY, door.z + 1.0, Math.PI).pose(POSE.offer); potS.visible = true; potS.position.copy(priest.hand('r').lerp(priest.hand('l'), 0.5)).add(V(0, 0.05, -0.05));
    gheePour.visible = true; const a = potS.position.clone().add(V(0, 0.15, -0.12)), b = V(0, TOPY + 1.0, door.z - 0.3); gheePour.position.copy(a).lerp(b, 0.5); gheePour.scale.set(1, a.distanceTo(b), 1); gheePour.lookAt(b); gheePour.rotateX(Math.PI / 2);
    look(LV(V(1.6, TOPY + 2.2, door.z + 4.2), V(1.1, TOPY + 2.0, door.z + 3.4), ease(u)), V(0, TOPY + 1.5, door.z), 40); return site(t, { mood: 'dusk' }); });
  shot(s(4, 4), n(4, 4), (t, u) => { put(dev2, S.scene, 0.4, TOPY, door.z + 2.4, Math.PI - 0.3).pose(POSE.hold); cup.visible = true; cup.position.copy(dev2.hand('r').lerp(dev2.hand('l'), 0.5)).add(V(0, 0.03, 0));
    look(V(-0.4, TOPY + 1.5, door.z + 0.7), cup.position, 38); return site(t, { mood: 'dusk' }); });
  // P5 the empty shell and the Aazhi
  const AZ = S.AZ;
  shot(s(5, 0), n(5, 0), (t, u) => { halves.group.visible = true; halves.group.position.set(0, TY + 0.1, 0); halves.top.position.set(-0.05, 0.03, 0); halves.top.rotation.z = Math.PI; halves.bot.position.set(0.05, 0.03, 0); halves.bot.rotation.z = 0;
    look(V(0, 1.25, 2.6), V(0, TY + 0.15, 0), 30); return ST.scene; });
  shot(s(5, 1), n(5, 1), (t, u) => { look(LV(V(AZ.x - 7, 6.5, AZ.z + 11), V(AZ.x - 5.5, 5.5, AZ.z + 9.5), ease(u)), V(AZ.x + 3.5, 1.5, AZ.z - 3), 42); return site(t, { mood: 'dusk' }); });
  shot(s(5, 2), n(5, 2), (t, u, lt) => { const pz = V(AZ.x + 3.6, 0, AZ.z + 1.2); put(dev2, S.scene, pz.x, 0, pz.z, -Math.PI / 2 - 0.3).pose(u < 0.35 ? POSE.throwBack : POSE.throwFwd);
    const k = ramp(u, 0.35, 0.85); shellFly.group.visible = k > 0 && k < 1; const a = dev2.hand('r'), b = V(AZ.x + 0.4, 0.5, AZ.z);
    shellFly.group.position.copy(a).lerp(b, k); shellFly.group.position.y += Math.sin(k * Math.PI) * 1.6; shellFly.group.rotation.set(k * 9, k * 4, 0); shellFly.top.visible = true; shellFly.bot.visible = false;
    look(V(pz.x + 3.0, 2.0, pz.z + 4.0), V(AZ.x + 1.2, 1.0, AZ.z), 40); return site(t, { mood: 'dusk' }); });
  shot(s(5, 3), n(5, 3), (t, u) => { look(LV(V(AZ.x + 5, 2.0, AZ.z + 6), V(AZ.x + 4, 3.0, AZ.z + 5), ease(u)), V(AZ.x, 1.8, AZ.z), 44); return site(t, { mood: 'night', fireK: 1.2 }); });
  // P6 belief: ghee = soul, coconut = body
  shot(s(6, 0), n(6, 0), (t, u) => { studioCoco({ cut: true, w: 0, k: 1, glowK: 0.4 }); look(V(0, 1.15, 2.0), V(0, TY + 0.2, 0), 30); return ST.scene; });
  shot(s(6, 1), n(6, 1), (t, u) => { studioCoco({ cut: true, w: 0, k: 1, glowK: 0.5 }); look(V(0, 1.15, 2.1), V(0, TY + 0.2, 0), 30); return ST.scene; });
  const p62 = s(6, 2) + (n(6, 2) - s(6, 2)) * 0.5;
  shot(s(6, 2), p62, (t, u) => { studioCoco({ cut: true, w: 0, k: 1 - ease(u) * 0.9, glowK: 0.3 }); soulGlow.visible = true; soulGlow.position.set(0, TY + 0.25 + ease(u) * 0.6, 0); soulGlow.material.opacity = 0.9; soulGlow.scale.setScalar(0.2 + u * 0.2);
    look(V(0, 1.4, 2.3), V(0, TY + 0.5, 0), 30); return ST.scene; });
  shot(p62, n(6, 2), (t, u) => { shellFly.group.visible = true; shellFly.top.visible = true; shellFly.bot.visible = true; const k = ease(u); shellFly.group.position.set(AZ.x + 0.6, 3.2 - k * 2.6, AZ.z + 0.4); shellFly.group.rotation.set(k * 4, 0, k * 2);
    look(V(AZ.x + 3.5, 2.4, AZ.z + 4.5), V(AZ.x, 1.4, AZ.z), 40); return site(t, { mood: 'night', fireK: 1.2 }); });
  // P7 why the bundle matters: 41 days, then the steps
  shot(s(7, 0), n(7, 0), (t, u) => { put(dev, S.scene, 0, 0, STEP_Z0 + 1.6, Math.PI).pose(POSE.carry); look(LV(V(0.9, 1.6, STEP_Z0 + 3.4), V(0.6, 1.9, STEP_Z0 + 2.8), ease(u)), dev.headTop(), 38); return site(t); });
  shot(s(7, 1), n(7, 1), (t, u, lt) => { const k = ramp(u, 0.45, 1); const q = onSteps(k); put(dev, S.scene, q.x, q.y, q.z, Math.PI)[k > 0 && k < 1 ? 'walk' : 'pose'](lt * 6, 1, POSE.carry);
    if (k <= 0 || k >= 1) dev.pose(POSE.carry);
    look(V(0, 3.0 + k * 3, STEP_Z0 + 9 - k * 4), V(0, 2.2 + k * 3.5, STEP_Z0 - 3), 40); return site(t, { glowN: k * NSTEP }); });
  // P8 Tat Tvam Asi
  const gate = V(0, TOPY, S.gz);
  shot(s(8, 0), n(8, 0), (t, u) => { put(dev, S.scene, 0.2, TOPY, gate.z + 1.4, Math.PI).pose({ ...POSE.carry, head: [-0.4, 0, 0] });
    look(V(0.5, TOPY + 1.2, gate.z + 4.6), LV(V(0, TOPY + 1.4, gate.z), V(0, TOPY + 3.8, gate.z), ease(ramp(u, 0.1, 0.8))), 44); return site(t, { boardK: ramp(u, 0.6, 1) }); });
  shot(s(8, 1), n(8, 1), (t, u) => { look(LV(V(0, TOPY + 2.6, gate.z + 13), V(0, TOPY + 3.0, gate.z + 11), ease(u)), V(0, TOPY + 3.4, gate.z), 40); return site(t, { boardK: 1 }); });
  shot(s(8, 2), n(8, 2), (t, u) => { put(dev, S.scene, 0.2, TOPY, gate.z + 1.4, Math.PI).pose({ ...POSE.carry, head: [-0.4, 0, 0] }); look(V(0.9, TOPY + 0.9, gate.z + 3.8), V(0, TOPY + 3.4, gate.z), 44); return site(t, { boardK: 1 }); });
  shot(s(8, 3), n(8, 3), (t, u) => { put(dev, S.scene, 3.5, TOPY, gate.z - 3, Math.PI / 2).pose(POSE.namaste); put(dev2, S.scene, 4.6, TOPY, gate.z - 3, -Math.PI / 2).pose(POSE.namaste);
    look(LV(V(5.4, TOPY + 1.5, gate.z + 2.4), V(5.2, TOPY + 1.45, gate.z + 1.6), ease(u)), V(4.05, TOPY + 1.25, gate.z - 3), 34); return site(t, { mood: 'dusk' }); });
  // P9 the whole journey in one small bundle
  shot(s(9, 0), n(9, 0), (t, u, lt) => { const z = 6 - u * 3; const x = FO.path(z); put(dev, FO.scene, x, FO.h(x, z), z, Math.PI).walk(lt * 5.5, 1, POSE.carry);
    look(V(x + 1.8, FO.h(x, z) + 1.9, z - 3.6), dev.headTop().add(V(0, -0.4, 0)), 40); FO.update(t); return FO.scene; });
  shot(s(9, 1), n(9, 1), (t, u) => { const k = ease(u); look(LV(V(2, 3, 9), V(14, 30, 30), k), V(FO.path(-10), FO.h(0, -10), -10), 44); FO.update(t); return FO.scene; });
  // P10 chant: devotees with folded hands before the glowing sanctum
  shot(s(10, 0), n(10, 0), (t, u) => { put(dev, S.scene, -0.5, TOPY, door.z + 3.2, Math.PI).pose({ ...POSE.namaste, head: [-0.1, 0, 0] }); put(dev2, S.scene, 0.6, TOPY, door.z + 3.4, Math.PI).pose({ ...POSE.namaste, head: [-0.1, 0, 0] });
    look(LV(V(2.0, TOPY + 2.0, S.gz - 1.4), V(1.8, TOPY + 1.9, S.gz - 2.2), ease(u)), V(0, TOPY + 1.5, door.z + 1.5), 38); return site(t, { mood: 'dusk' }); });
  // P11 CTA
  shot(s(11, 0), END + 1, (t, u) => { look(V(26, 14, 44), V(0, 4, -2), 40); return site(t, { mood: 'dusk' }); });

  // ---------- HUD ----------
  const PILLS = []; const pl = (a, b, text, y = 330, o = {}) => PILLS.push([a, b, text, y, o]);
  pl(s(0, 0) + 0.3, hookMid, 'ఎంత [డబ్బు] ఉన్నా', 300); pl(s(0, 0) + 2.2, hookMid, '[వీఐపీ పాస్] ఉన్నా', 420);
  pl(hookMid + 0.2, n(0, 0), 'ఇరుముడి [ఉంటేనే]', 330);
  pl(s(0, 1) + 0.3, n(0, 1), '[2025] · రాష్ట్రపతి కూడా', 330);
  pl(s(1, 0) + 0.3, n(1, 0), 'శబరిమల · కేరళ', 330);
  pl(s(1, 2) + 0.2, n(1, 2), 'ఇరు = [రెండు]', 330);
  pl(s(1, 3) + 0.2, n(1, 3), 'ఒక సంచి · [ఒక ముడి] · రెండు భాగాలు', 330, { size: 46 });
  pl(s(2, 5) + 0.3, n(2, 5), 'అడవిలో · [రోజుల తరబడి]', 330);
  pl(s(3, 0) + 0.3, n(3, 0), 'మున్ముడిలో · [కొబ్బరికాయ]', 330);
  pl(s(3, 2) + 0.3, n(3, 2), 'నీళ్ళు [బయటకు]', 330);
  pl(s(3, 3) + 0.3, n(3, 3), 'వేడి [నెయ్యి] లోపలికి', 330);
  pl(s(3, 5) + 0.3, n(3, 5), '[గురుస్వామి] దగ్గర', 330);
  pl(s(4, 1) + 0.3, climbEnd, '[18] మెట్లు దాటాక', 330);
  pl(s(4, 2) + 0.3, s(4, 3), 'అయ్యప్పకి [అభిషేకం]', 330);
  pl(s(4, 4) + 0.3, n(4, 4), 'ప్రసాదంగా · [మళ్ళీ మీకే]', 330);
  pl(s(5, 1) + 0.3, n(5, 1), '[ఆళి] · అగ్నిగుండం', 330);
  pl(s(5, 3) + 0.3, n(5, 3), 'సీజన్ అంతా · [ఆరకుండా]', 330);
  pl(s(6, 1) + 1.6, n(6, 1), '[అని నమ్మకం]', 1560);
  pl(s(6, 2) + 0.2, p62, 'ఆత్మ · [దేవుడికి]', 330); pl(p62 + 0.1, n(6, 2), 'చిప్ప · [అగ్నికి]', 330);
  pl(s(7, 1) + (n(7, 1) - s(7, 1)) * 0.5, n(7, 1), '[సంప్రదాయం]', 330);
  pl(s(8, 2) + 0.2, n(8, 2), 'నువ్వు వెతుక్కుంటూ వచ్చింది · [నువ్వే]', 330, { size: 44 });
  pl(s(8, 3) + 0.4, n(8, 3), '"[స్వామీ]!"', 330);
  pl(s(10, 0) + 0.2, n(10, 0), 'ఓం [స్వామియే శరణం] అయ్యప్ప', 330, { size: 50 });
  const BIG = [[s(1, 1) + 0.2, n(1, 1), 'ఇరుముడి'], [s(3, 4) + 0.2, n(3, 4), 'నెయ్యి కొబ్బరికాయ'], [s(4, 3) + 0.1, n(4, 3), 'నెయ్యాభిషేకం'], [s(8, 1) + 0.2, n(8, 1), 'తత్ త్వమసి']];
  // 3D callouts: [a, b, text, worldPointFn, x, y]
  const CALL = [
    [s(2, 1) + 0.3, n(2, 2), 'మున్ముడి · [దేవుడి కోసం]', () => stIr.front.getWorldPosition(V(0, 0, 0)), W * 0.3, 640],
    [s(2, 3) + 0.3, n(2, 4), 'పిన్ముడి · [ప్రయాణం కోసం]', () => stIr.back.getWorldPosition(V(0, 0, 0)), W * 0.7, 640],
    [s(6, 1) + 0.2, n(6, 1), 'నెయ్యి = [ఆత్మ]', () => coco.group.localToWorld(V(0, -0.02, -0.02)), W * 0.5, 520],
    [s(6, 1) + 0.9, n(6, 1), 'కొబ్బరికాయ = [శరీరం]', () => coco.group.localToWorld(V(0.07, 0.03, -0.03)), W * 0.5, 1380],
  ];
  const ITEMS = ['బియ్యం', 'పప్పు', 'బెల్లం'];
  const hud = (ctx, t) => {
    for (const [a, b, text, y, o] of PILLS) { const al = win(t, a, b); if (al > 0) pill(ctx, text, W / 2, y, al, o); }
    for (const [a, b, text] of BIG) { const al = win(t, a, b); if (al > 0) bigStat(ctx, text, '', W / 2, 420, al, text.length > 8 ? 0.72 : 1); }
    for (const [a, b, text, fn, x, y] of CALL) { const al = win(t, a, b); if (al <= 0) continue; const q = project(fn(), cam);
      ctx.save(); ctx.globalAlpha = al; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y + (y < q[1] ? 40 : -40)); ctx.lineTo(q[0], q[1]); ctx.stroke();
      ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(q[0], q[1], 12, 0, 7); ctx.fill(); ctx.restore(); pill(ctx, text, x, y, al, { size: 46 }); }
    if (t >= s(0, 0) && t < hookMid) { iconX(ctx, W * 0.5, 1200, 190, win(t, s(0, 0) + 3.2, hookMid)); }
    for (const [i, k] of [[0, 2], [2, 0], [4, 0], [5, 0], [6, 0]]) if (t >= s(i, k) && t < n(i, k)) iconQ(ctx, W / 2, 400, 170, win(t, s(i, k) + 0.15, n(i, k)));
    if (t >= s(2, 6) && t < n(2, 6)) ITEMS.forEach((w, i) => pill(ctx, w, 250 + i * 290, 380, win(t, s(2, 6) + 0.8 + i * 0.6, n(2, 6)), { size: 52 }));
    if (t >= s(7, 1) && t < n(7, 1)) { const u = (t - s(7, 1)) / (n(7, 1) - s(7, 1)); bigStat(ctx, String(Math.max(1, Math.min(41, Math.round(ramp(u, 0.02, 0.4) * 41)))), 'రోజుల దీక్ష', W / 2, 430, win(t, s(7, 1), s(7, 1) + (n(7, 1) - s(7, 1)) * 0.48)); }
  };

  const reset = () => { hideAll(); [cash, pass, stIr.group, coco.group, halves.group, bowl, stream, kettle, ...heaps, shellFly.group, gheePour, potS, cup, soulGlow].forEach((o) => (o.visible = true));
    cash.removeFromParent(); pass.removeFromParent();
    stIr.group.visible = coco.group.visible = halves.group.visible = bowl.visible = stream.visible = kettle.visible = shellFly.group.visible = gheePour.visible = potS.visible = cup.visible = soulGlow.visible = false; heaps.forEach((h) => (h.visible = false));
    rmCoco.group.visible = true; halves.top.position.set(0, 0, 0); halves.top.rotation.set(0, 0, 0); halves.bot.position.set(0, 0, 0); halves.bot.rotation.set(0, 0, 0); };
  return {
    END, SH, thumbT: s(7, 0) + 1.5,
    update(t) { reset(); const sh = SH.find(([a, b]) => t >= a && t < b) || (t < SH[0][0] ? SH[0] : SH[SH.length - 1]);
      const [a, b, f] = sh; const scene = f(t, clamp((t - a) / (b - a)), t - a); return { scene, cam, exposure: scene === S.scene && S.L.d.intensity < 0.5 ? 1.6 : scene === RM.scene ? 1.3 : 1.0 }; },
    hud,
    times: () => SH.map(([a, b]) => +(a + Math.min(b - a, 6) * 0.7).toFixed(2)),
  };
}
