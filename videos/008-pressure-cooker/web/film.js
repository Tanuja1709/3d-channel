// Timeline for 008 pressure cooker: one kitchen world, cuts every ~2-3 s, each line acted out.
import { THREE, W, H, clamp, lerp, sstep, ease, backOut, newScene, newCam, rig, project, FONT } from './lib.js';
import { win } from './hud.js';
import { buildWorld, partSet } from './world.js';
import { actor, reach, nudge } from '/lib3d/people.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pulse = (t, t0, d = 0.6) => (t >= t0 && t < t0 + d) ? Math.sin(Math.PI * (t - t0) / d) : 0;
const ramp = (t, a, b) => ease(clamp((t - a) / (b - a)));

export function buildFilm() {
  const scene = newScene({ env: 0.45, bg: 0xe9c99a }); const cam = newCam(36);
  const Wd = buildWorld(scene);
  const C = Wd.burners[0].clone(); // cooker base point
  const c = (dx, dy, dz) => [C.x + dx, C.y + dy, C.z + dz];
  const ck = Wd.cooker, pot = Wd.pot, blue = Wd.blue;

  // people
  const amma = actor('Female_Adult_06'); amma.group.position.set(-0.16, 0, 0.47); amma.group.rotation.y = Math.PI; scene.add(amma.group);
  const sar = { root: new THREE.Group(), update() {} };
  const son = actor('Male_Adult_02'); son.group.position.set(-0.12, 0, 0.5); son.group.rotation.y = Math.PI; scene.add(son.group);
  const knobL = new THREE.Vector3(); Wd.knobs[0].getWorldPosition(knobL);

  // ---------- timing (from voice alignment) ----------
  const END = 109.4;
  const hookWhistles = [2.35, 3.15, 3.95], endWhistles = [100.4, 101.5, 102.6], midWhistles = [63.0, 64.5];
  const SFX = { whistle: [...hookWhistles, 59.7, ...midWhistles, ...endWhistles], click: [1.15, 4.55, 14.5, 103.45], boom: [47.9], hiss: [[83.2, 2.0], [91.5, 3.4]], boil: [[16.1, 9.8]] };

  // ---------- shots ----------
  const S = [];
  const shot = (t0, keys, o = {}) => {
    const d = Math.hypot(...keys[0][1].map((v, i) => v - keys[0][2][i]));
    const z = o.z ?? (d < 0.8 ? 1.9 : 1);
    if (z !== 1) keys = keys.map(([lt, p, g, f]) => [lt, p.map((v, i) => g[i] + (v - g[i]) * z), g, f]);
    S.push({ t0, keys, close: o.close ?? d < 0.8, ...o });
  };
  shot(0.0, [[0, [1.25, 1.58, -0.08], [-0.2, 1.2, 0.22], 40], [2.0, [1.1, 1.54, -0.05], [-0.2, 1.18, 0.22]]]);
  shot(2.0, [[0, c(0.34, 0.16, 0.36), c(0, 0.17, 0), 34], [2.2, c(0.22, 0.13, 0.3), c(0, 0.18, 0)]]);
  shot(4.2, [[0, [-0.75, 1.14, 0.6], [-0.22, 0.98, 0.16], 34], [0.8, [-0.7, 1.12, 0.56], [-0.22, 0.98, 0.16]]], { z: 1, close: false });
  shot(5.0, [[0, c(-0.05, 0.3, 0.24), c(0, 0.2, 0), 34], [2.4, c(0.05, 0.28, 0.18), c(0, 0.2, 0)]]);
  shot(7.4, [[0, c(0.0, 0.16, 0.62), c(0, 0.1, 0), 36], [1.7, c(0.0, 0.12, 0.36), c(0, 0.11, 0)]]);
  shot(9.1, [[0, [0.95, 1.5, 1.35], [-0.1, 1.3, 0.2], 40], [3.9, [0.75, 1.45, 1.05], [-0.12, 1.3, 0.15]]]);
  shot(13.0, [[0, c(0.42, 0.07, 0.5), c(0, 0.07, 0), 36], [3.1, c(0.32, 0.09, 0.4), c(0, 0.07, 0)]]);
  shot(16.1, [[0, c(0.2, 0.14, 0.3), c(0, 0.05, 0), 36], [3.7, c(0.15, 0.12, 0.24), c(0, 0.05, 0)]]);
  shot(19.8, [[0, c(0.3, 0.02, 0.36), c(0, 0.03, 0), 36], [1.6, c(0.26, 0.03, 0.3), c(0, 0.04, 0)]]);
  shot(21.4, [[0, c(0.25, 0.18, 0.5), c(0, 0.15, 0), 38], [1.8, c(0.22, 0.3, 0.46), c(0, 0.45, 0)]]);
  shot(23.2, [[0, [0.55, 1.7, 1.15], [-0.4, 1.85, -0.2], 40], [2.7, [0.45, 1.72, 1.0], [-0.42, 1.88, -0.25]]]);
  shot(25.9, [[0, c(0.38, 0.24, 0.42), c(0, 0.13, 0), 36], [3.2, c(0.3, 0.2, 0.36), c(0, 0.13, 0)]]);
  shot(29.1, [[0, c(0.28, 0.2, 0.34), c(0, 0.18, 0), 36], [4.3, c(0.2, 0.17, 0.32), c(0, 0.17, 0)]]);
  shot(33.4, [[0, c(0.32, 0.1, 0.3), c(0, 0.09, 0), 36], [2.3, c(0.28, 0.08, 0.26), c(0, 0.09, 0)]]);
  shot(35.7, [[0, c(-0.3, 0.13, 0.3), c(0, 0.1, 0), 36], [2.0, c(-0.26, 0.11, 0.26), c(0, 0.1, 0)]]);
  shot(37.7, [[0, c(0.02, 0.12, 0.4), c(0, 0.09, 0), 36], [3.8, c(0.0, 0.1, 0.3), c(0, 0.08, 0)]]);
  shot(41.5, [[0, c(0.13, 0.07, 0.19), c(0, 0.025, 0), 36], [2.8, c(0.1, 0.06, 0.16), c(0, 0.025, 0)]]);
  shot(44.3, [[0, c(0.36, 0.16, 0.44), c(0, 0.1, 0), 36], [3.1, c(0.3, 0.14, 0.36), c(0, 0.1, 0)]]);
  shot(47.4, [[0, c(0.55, 0.28, 0.75), c(0, 0.2, 0), 40], [2.3, c(0.6, 0.35, 0.85), c(0, 0.3, 0)]], { shake: [47.9, 1.2] });
  shot(49.7, [[0, c(0.26, 0.24, 0.26), c(0, 0.18, 0), 34], [5.7, c(-0.18, 0.24, 0.3), c(0, 0.19, 0)]]);
  shot(55.4, [[0, c(0.09, 0.25, 0.12), c(0, 0.205, 0), 34], [1.5, c(0.07, 0.24, 0.1), c(0, 0.205, 0)]]);
  shot(56.9, [[0, c(0.1, 0.22, 0.13), c(0, 0.19, 0), 34], [3.0, c(0.11, 0.23, 0.15), c(0, 0.2, 0)], [5.8, c(0.16, 0.26, 0.22), c(0, 0.21, 0)]]);
  shot(62.7, [[0, [0.55, 1.42, -0.22], [-0.13, 1.42, 0.5], 46], [2.8, [0.5, 1.42, -0.18], [-0.13, 1.43, 0.5]]], { z: 1, close: false });
  shot(65.5, [[0, c(0.26, 0.1, 0.3), c(0, 0.1, 0), 36], [4.0, c(0.2, 0.13, 0.26), c(0, 0.13, 0)]]);
  shot(69.5, [[0, c(0.08, 0.25, 0.13), c(0, 0.2, 0), 34], [1.4, c(0.07, 0.245, 0.11), c(0, 0.2, 0)]]);
  shot(70.9, [[0, c(0.32, 0.12, 0.36), c(0, 0.1, 0), 36], [1.3, c(0.28, 0.12, 0.32), c(0, 0.1, 0)]]);
  shot(72.2, [[0, c(0.22, 0.2, 0.26), c(0.05, 0.17, 0.03), 34], [2.9, c(0.18, 0.18, 0.22), c(0.05, 0.17, 0.03)]]);
  shot(75.1, [[0, c(0.13, 0.24, 0.12), c(0.055, 0.178, 0.03), 32], [2.3, c(0.11, 0.23, 0.1), c(0.055, 0.178, 0.03)]]);
  shot(77.4, [[0, c(0.11, 0.2, 0.1), c(0.055, 0.176, 0.03), 30], [2.5, c(0.1, 0.195, 0.085), c(0.055, 0.176, 0.03)]]);
  shot(79.9, [[0, c(0.13, 0.22, 0.14), c(0.055, 0.185, 0.03), 32], [5.0, c(0.15, 0.25, 0.2), c(0.055, 0.21, 0.03)]]);
  shot(84.9, [[0, c(-0.08, 0.13, 0.22), c(0.04, 0.17, 0.02), 34], [1.7, c(-0.06, 0.12, 0.18), c(0.04, 0.17, 0.02)]]);
  shot(86.6, [[0, c(0.03, 0.18, 0.3), c(0, 0.16, 0.11), 32], [3.5, c(0.02, 0.17, 0.2), c(0, 0.16, 0.115)]]);
  shot(90.1, [[0, c(0.14, 0.17, 0.27), c(0, 0.16, 0.11), 34], [5.1, c(0.2, 0.18, 0.36), c(0, 0.16, 0.1)]]);
  shot(95.2, [[0, c(0.3, 0.24, 0.5), c(0, 0.12, 0), 36], [1.4, c(0.34, 0.26, 0.6), c(0, 0.12, 0)]]);
  shot(96.6, [[0, c(0.35, 0.22, 0.4), c(0, 0.2, 0), 38], [3.0, c(-0.2, 0.25, 0.45), c(0, 0.2, 0)]]);
  shot(99.6, [[0, [0.8, 1.48, 1.25], [-0.16, 1.15, 0.05], 38], [2.9, [0.68, 1.45, 1.08], [-0.16, 1.15, 0.05]]]);
  shot(102.5, [[0, [0.55, 1.5, -0.2], [-0.12, 1.38, 0.45], 46], [1.5, [0.5, 1.49, -0.16], [-0.12, 1.38, 0.45]]], { z: 1, close: false });
  shot(104.0, [[0, [1.55, 1.62, -0.05], [0.12, 1.22, 0.55], 46], [5.4, [1.85, 1.75, -0.1], [0.1, 1.2, 0.5], 46]], { z: 1, close: false });

  // ---------- state ----------
  const lidBase = 0, wBase = 0;
  function state(t) {
    const hook = t < 9.1, pay = t >= 99.6;
    // who is in frame
    amma.group.visible = hook || pay; sar.root.visible = amma.group.visible;
    son.group.visible = !hook && !pay;
    // vessel: cooker in hook / from 25.9 ; open pot 13..25.9
    const potOn = t >= 13.0 && t < 27.0;
    pot.group.visible = potOn;
    const ckOn = hook || t >= 25.9;
    ck.root.visible = ckOn;
    // flame
    let fk = 0;
    if (t >= 1.2 && t < 4.6) fk = ramp(t, 1.2, 1.45);
    if (t >= 5.0 && t < 9.1) fk = 1;
    if (t >= 14.5 && t < 99.6) fk = ramp(t, 14.5, 14.8) * (t > 19.9 && t < 25.9 ? lerp(1, 1.55, ramp(t, 19.9, 20.4)) : 1);
    if (t >= 47.4 && t < 49.7) fk = 1;
    if (t >= 95.2 && t < 99.6) fk = 1 - ramp(t, 95.2, 96.0);
    if (t >= 99.6 && t < 103.5) fk = 1;
    Wd.flames[0].set(fk, t); Wd.flames[1].set(0, t);
    Wd.knobs[0].rotation.z = fk > 0.01 ? -1.2 : 0; Wd.knobs[1].rotation.z = 0;
    // clock
    const spin = t >= 23.2 && t < 25.9 ? (t - 23.2) * 14 : 0;
    Wd.clock.mh.rotation.z = -1.0 - spin; Wd.clock.hh.rotation.z = -3.6 - spin / 12;

    // ---- pot (open vessel) ----
    const boil = t < 16.1 ? 0 : ramp(t, 16.4, 18.6);
    pot.set(t, { boil: Math.min(1, boil * (t > 19.9 ? 1.25 : 1)), xr: t >= 16.1 && t < 19.8 ? ramp(t, 16.1, 16.6) : 0 });
    pot.steam.update(t, { origin: V(0, 0.09, 0), dir: V(0, 1, 0), speed: 0.35, spread: 0.12, life: 1.6, s0: 0.05, s1: t >= 21.4 && t < 23.2 ? 0.34 : 0.22, op: 0.55, buoy: 0.05, active: (b) => clamp((b - 16.8) / 1.5) * (b < 26.0 ? 1 : 0) * (t > 21.4 && t < 23.2 ? 1.4 : 1) });

    // ---- cooker ----
    let xr = 0, level = 0.07, cboil = 0, press = 0, steamIn = 0, cook = 0, foamTop = 0;
    let lidY = 0, gasY = 0, wY = 0, shakeK = 0, bulgeK = 0, weightRed = 0, plugMelt = 0, plugGlow = 0, gasGlow = 0;
    let pipeG = 0, pipeS = 1, wG = 0, wS = 1, vG = 0, vS = 1, bodyG = 0, bodyS = 1, lidG = 0, lidS = 1;
    let blastK = 0, lidFly = 0, slotK = 0;
    if (hook) {
      if (t >= 5.0) { weightRed = 0.5 + 0.5 * Math.sin(t * 9); }
      if (t >= 7.4) { xr = 0.55; press = lerp(1.6, 2.6, ramp(t, 7.4, 9.0)); steamIn = 1; cboil = 1; shakeK = ramp(t, 7.4, 8.4); }
    } else if (t >= 25.9) {
      // assemble
      if (t < 29.1) {
        bodyG = 1 - ramp(t, 26.6, 27.4); bodyS = t > 26.9 ? 1 : 0;
        lidY = 0.14 * (1 - ramp(t, 27.3, 28.3)); lidG = 1 - ramp(t, 28.0, 28.6); lidS = t > 28.2 ? 1 : 0;
      }
      pipeS = t >= 51.0 ? 1 : 0; pipeG = t >= 50.0 && t < 51.6 ? ramp(t, 50.0, 50.4) * (1 - ramp(t, 51.0, 51.6)) : 0;
      wS = t >= 53.8 ? 1 : 0; wG = t >= 52.2 && t < 54.4 ? ramp(t, 52.2, 52.5) * (1 - ramp(t, 53.8, 54.4)) : 0;
      if (t >= 52.2 && t < 53.8) wY = 0.08 * (1 - ramp(t, 52.4, 53.6));
      vS = t >= 73.9 ? 1 : 0; vG = t >= 72.6 && t < 74.5 ? ramp(t, 72.6, 72.9) * (1 - ramp(t, 73.9, 74.5)) : 0;
      if (t >= 29.1 && t < 33.4) { const e = ramp(t, 29.3, 30.3) * (1 - ramp(t, 32.6, 33.3)); lidY = 0.09 * e; gasY = 0.05 * e; gasGlow = e; }
      if (t >= 33.4 && t < 47.4) { xr = 1; cboil = 1; steamIn = ramp(t, 33.4, 35.0); }
      if (t >= 35.7 && t < 47.4) press = ramp(t, 35.8, 37.4);
      if (t >= 41.5 && t < 47.4) cook = ramp(t, 41.8, 44.0);
      if (t >= 41.5 && t < 44.3) press = 0;
      if (t >= 44.3 && t < 47.4) { press = lerp(1, 2.7, ramp(t, 44.4, 47.2)); shakeK = ramp(t, 45, 47.3); }
      if (t >= 47.4 && t < 49.7) { xr = 0; lidFly = clamp((t - 47.9) / 0.9); blastK = t > 47.9 ? 1 : 0; cook = 1; }
      if (t >= 56.9 && t < 62.7) { xr = 1; cboil = 1; steamIn = 1; press = lerp(0.6, 1, ramp(t, 57, 59.5)); cook = 0.3; }
      if (t >= 65.5 && t < 75.1) { xr = t < 69.5 ? 1 : 0; cboil = 1; steamIn = 0.8; foamTop = lerp(0.075, 0.168, ramp(t, 65.8, 68.2)); press = 1; }
      if (t >= 69.5 && t < 72.2) { weightRed = 0.5 + 0.5 * Math.sin(t * 9); }
      if (t >= 70.9 && t < 72.2) { xr = 0.8; press = lerp(1.2, 1.9, ramp(t, 70.9, 72.1)); steamIn = 1; }
      if (t >= 77.4 && t < 79.9) { xr = 0.75; steamIn = 0.6; }
      if (t >= 79.9 && t < 84.9) { xr = 0.5; steamIn = 1; press = t < 83.2 ? 1.9 : lerp(1.9, 0.6, ramp(t, 83.2, 84.8)); plugGlow = ramp(t, 81.0, 82.6); plugMelt = ramp(t, 82.5, 83.3); }
      if (t >= 84.9 && t < 90.1) { press = 2.0; plugGlow = 0.6 + 0.4 * Math.sin(t * 8); xr = 0; }
      if (t >= 86.6 && t < 95.2) { slotK = win(t, 87.2, 90.4, 0.3); }
      if (t >= 90.1 && t < 95.2) { bulgeK = ramp(t, 90.6, 91.8); press = lerp(2.0, 0, ramp(t, 91.6, 94.8)); plugGlow = 0; }
      if (t >= 96.6 && t < 99.6) { const e = ramp(t, 96.8, 97.8); lidY = 0.08 * e; gasY = 0.04 * e; wY = 0.05 * e; }
    }
    if (pay) { /* plain cooker */ }
    // apply
    const sh = shakeK * 0.004; ck.root.position.set(C.x + sh * Math.sin(t * 61), C.y + sh * 0.5 * Math.sin(t * 47), C.z + sh * Math.cos(t * 53));
    ck.root.scale.set(1 + shakeK * 0.03 * (1 + Math.sin(t * 30) * 0.3), 1, 1 + shakeK * 0.03 * (1 + Math.sin(t * 30) * 0.3));
    ck.lid.position.y = lidY + (lidFly > 0 ? 0.9 * lidFly - 0.6 * lidFly * lidFly : 0);
    ck.lid.rotation.x = lidFly * 2.2; ck.lid.position.z = lidFly * 0.15;
    ck.gasket.position.y = 0.159 + gasY; ck.gasMat.emissiveIntensity = 1.4 * gasGlow;
    ck.bulge.position.y = 0.1595; ck.bulge.scale.set(1.2, 0.45, Math.max(0.01, bulgeK * 0.9)); ck.bulge.visible = bulgeK > 0.01;
    ck.wMat.emissiveIntensity = weightRed * 1.2;
    ck.plugMat.emissiveIntensity = plugGlow * 2.0;
    ck.plug.scale.set(1, Math.max(0.02, 1 - plugMelt), 1); ck.plug.position.y = 0.0075 - 0.003 * plugMelt;
    ck.drip.visible = plugMelt > 0.3 && plugMelt < 1; ck.drip.position.set(0, -0.004 - 0.03 * plugMelt, 0);
    // whistles
    let jet = 0;
    const wl = (list) => { for (const w of list) jet = Math.max(jet, pulse(t, w, 0.9)); };
    if (hook) wl(hookWhistles); if (pay) wl(endWhistles); if (t >= 62.7 && t < 65.5) wl(midWhistles);
    if (t >= 59.6 && t < 62.7) jet = Math.max(jet, ramp(t, 59.6, 59.9));
    ck.weight.position.y = wY + 0.006 * jet + (jet > 0 ? 0.0012 * Math.sin(t * 90) : 0);
    // parts visibility (ghost/solid)
    partSet(ck.pipe, pipeG, pipeS); partSet(ck.wM, wG, wS); partSet(ck.vNut, vG, vS); partSet(ck.plug, vG, vS && plugMelt < 0.98 ? 1 : 0);
    partSet(ck.body, bodyG, bodyS); partSet(ck.lidM, lidG, lidS); partSet(ck.hLid, lidG, lidS);
    ck.weight.visible = true; ck.valve.visible = true;
    ck.plugFoam.visible = t >= 68.3 && t < 75.1;
    ck.setInner(t, { xr, level, boil: cboil, press, steam: steamIn, cook, foamTop });
    // steam jets
    const top = V(0, 0.205 + ck.weight.position.y, 0);
    ck.steamA.update(t, { origin: top, dir: V(0.35, 1, 0.2), speed: 1.0, spread: 0.2, life: 0.9, s0: 0.02, s1: 0.17, op: 1.0, buoy: 0.1, active: (b) => {
      let k = 0; const L = [...hookWhistles, ...midWhistles, ...endWhistles];
      for (const w of L) if (b >= w && b < w + 0.9) k = Math.max(k, Math.sin(Math.PI * (b - w) / 0.9));
      if (b >= 59.6 && b < 62.7) k = 1; return t >= 25.9 && t < 56.9 ? 0 : (t >= 65.5 && t < 99.6 ? 0 : k);
    } });
    ck.steamB.update(t, { origin: V(0.055, 0.19, 0.03), dir: V(0, 1, 0.1), speed: 0.7, spread: 0.12, life: 1.0, s0: 0.012, s1: 0.1, op: 0.7, active: (b) => (b >= 83.2 && b < 84.9 && t < 84.9) ? 1 : 0 });
    ck.steamC.update(t, { origin: V(0, 0.16, 0.125), dir: V(0, 0.35, 1), speed: 0.6, spread: 0.14, life: 1.0, s0: 0.012, s1: 0.1, op: 0.7, buoy: 0.08, active: (b) => (b >= 91.5 && b < 95.0 && t < 95.2) ? 1 - 0.7 * ramp(b, 93.5, 95) : 0 });
    ck.blast.update(t, { origin: V(0, 0.17, 0), dir: V(0, 1, 0), speed: 1.2, spread: 0.6, life: 1.3, s0: 0.08, s1: 0.45, op: 1.0, buoy: -0.2, active: (b) => (b >= 47.9 && b < 48.6 && t < 49.7) ? 1 : 0 });
    ck.blast.group.visible = blastK > 0;
    // blueprint ghost (engineer intro)
    const bOn = t >= 9.1 && t < 13.0; blue.group.visible = bOn;
    if (bOn) {
      const lt = t - 9.1; blue.group.position.set(0.22, 1.25, 0.3); blue.group.scale.setScalar(2.0); blue.group.rotation.y = lt * 0.6;
      const ex = ramp(lt, 1.2, 2.6); blue.parts[1][0].position.y = blue.parts[1][1].position.y = 0.05 * ex;
      blue.parts[2][0].position.y = blue.parts[2][1].position.y = 0.185 * ex - 0.026 * (1 - ex);
      blue.parts[3][0].position.y = blue.parts[3][1].position.y = 0.27 * ex + 0.2 * (1 - ex);
      const a = ramp(lt, 0.2, 0.9); blue.mat.opacity = 0.38 * a; blue.edge.opacity = 1.0 * a;
    }

    // ---- people ----
    if (amma.group.visible) {
      let clip = 'f_idle_neutral_02', lt = t + 3;
      if (pay) { if (t < 102.4) { clip = 'f_gestic_talk_relaxed_01'; lt = t - 99.6 + 1; } else { clip = 'f_gestic_laugh_low'; lt = t - 102.4 + 0.3; } }
      amma.pose([[clip, lt]]);
      let w = 0;
      if (hook) w = Math.max(win(t, 0.5, 1.7, 0.45), win(t, 4.1, 5.2, 0.3));
      if (pay) w = win(t, 103.1, 104.6, 0.4);
      reach(amma, 'L', knobL, w);
      if (hook) nudge(amma, 'Bip01_Head', V(1, 0, 0), -0.25 * Math.max(w, 0.5));
    }
    son.group.position.set(pay ? 0.52 : -0.12, 0, pay ? 0.62 : 0.5); son.group.rotation.y = pay ? Math.PI - 0.5 : Math.PI;
    son.group.visible = (!hook && !pay) || (pay && t >= 104.0);
    if (son.group.visible) {
      const lt = t - 9.1;
      let clip = 'm_idle_neutral_01', ct = lt;
      if (t < 13.0) { clip = 'm_gestic_thoughtful_01'; ct = lt + 0.5; }
      else if (t >= 23.2 && t < 25.9) { clip = 'm_idle_waiting_01'; ct = t - 23.2 + 0.5; }
      else if (t >= 62.7 && t < 65.5) { clip = 'm_gestic_listen_excited_01'; ct = t - 62.7; }
      else if (pay) { clip = 'm_gestic_laugh_low'; ct = t - 104.0; }
      son.pose([[clip, ct]]);
      if (t >= 13.0 && t < 16.0) reach(son, 'L', knobL, win(t, 13.6, 15.2, 0.4));
    }
  }

  // ---------- HUD ----------
  const ccp = (dx, dy, dz) => V(C.x + dx, C.y + dy, C.z + dz);
  function label(ctx, text, p, a, dx = 0, dy = -70) {
    if (a <= 0.01) return; const [x, y, z] = project(p, cam); if (z > 1) return;
    ctx.save(); ctx.globalAlpha = clamp(a); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y + dy); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
    ctx.font = `800 40px "Segoe UI",Arial`; ctx.textAlign = dx < -5 ? 'right' : dx > 5 ? 'left' : 'center'; ctx.textBaseline = 'bottom';
    ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 10; ctx.fillText(text, x + dx + (dx > 5 ? 8 : dx < -5 ? -8 : 0), y + dy - 6);
    ctx.restore();
  }
  function readout(ctx, title, value, a, color = '#ffffff', y = H * 0.17, x = W / 2) {
    if (a <= 0.01) return; ctx.save(); ctx.globalAlpha = clamp(a); ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 14;
    ctx.font = `800 34px "Segoe UI",Arial`; ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillText(title, x, y);
    ctx.font = `800 104px "Segoe UI",Arial`; ctx.fillStyle = color; ctx.fillText(value, x, y + 108); ctx.restore();
  }
  const red = (k) => `rgb(255,${Math.round(lerp(255, 80, clamp(k)))},${Math.round(lerp(255, 60, clamp(k)))})`;
  function hud(ctx, t) {
    // whistle count
    for (const [list, base] of [[hookWhistles, 0], [endWhistles, 0]]) list.forEach((w, i) => {
      const a = win(t, w + 0.1, w + 0.85, 0.15); if (a > 0) readout(ctx, '', String(i + 1), a, '#FFD23F', H * 0.12, t > 99 ? W * 0.82 : W / 2);
    });
    // hook pressure warning
    if (t >= 5.0 && t < 9.1) { const p = t < 7.4 ? lerp(1.0, 1.6, ramp(t, 5.2, 7.3)) : lerp(1.6, 2.6, ramp(t, 7.4, 9.0)); readout(ctx, 'PRESSURE', p.toFixed(1) + ' kg/cm²', win(t, 5.1, 9.1, 0.2), red((p - 1) / 1.2)); }
    label(ctx, 'WEIGHT', ccp(0, 0.215, 0), win(t, 5.3, 7.3), 90, -110);
    // open pot temperature
    if (t >= 16.1 && t < 21.4) { const T = Math.round(lerp(28, 100, ramp(t, 16.3, 18.6))); readout(ctx, 'TEMP', T + '°C', win(t, 16.2, 21.4, 0.2), t > 19.8 ? '#FFD23F' : '#fff'); }
    label(ctx, 'STEAM', ccp(0, 0.4, 0), win(t, 21.7, 23.1), 80, -40);
    // gasket
    label(ctx, 'GASKET', ccp(0.1, 0.2, 0.05), win(t, 30.6, 33.0), 70, -120);
    // pressure / temp inside cooker
    if (t >= 35.7 && t < 37.7) readout(ctx, 'PRESSURE', (1.0 * ramp(t, 35.8, 37.4)).toFixed(1) + ' kg/cm²', win(t, 35.8, 37.7, 0.2));
    if (t >= 37.7 && t < 41.5) readout(ctx, 'TEMP', Math.round(lerp(100, 120, ramp(t, 38.0, 40.5))) + '°C', win(t, 37.8, 41.5, 0.2), '#FFD23F');
    if (t >= 41.5 && t < 44.3) readout(ctx, '', '3× FAST', win(t, 41.9, 44.3, 0.25), '#FFD23F');
    if (t >= 44.3 && t < 47.4) { const p = lerp(1, 2.7, ramp(t, 44.4, 47.2)); readout(ctx, 'PRESSURE', p.toFixed(1) + ' kg/cm²', win(t, 44.4, 47.4, 0.2), red((p - 1) / 1.2)); }
    // whistle parts
    label(ctx, 'VENT PIPE', ccp(0, 0.195, 0), win(t, 50.5, 52.4), -80, -90);
    label(ctx, 'WEIGHT', ccp(0, 0.225 + (t < 53.8 ? 0.08 * (1 - ramp(t, 52.4, 53.6)) : 0), 0), win(t, 52.6, 55.3), 80, -90);
    label(ctx, 'WHISTLE', ccp(0, 0.226, 0), win(t, 55.5, 56.9), 0, -150);
    if (t >= 56.9 && t < 59.6) readout(ctx, 'PRESSURE', (lerp(0.6, 1, ramp(t, 57, 59.5))).toFixed(1) + ' kg/cm²', win(t, 57.0, 59.9, 0.2));
    label(ctx, 'BLOCKED', ccp(0, 0.19, 0), win(t, 68.6, 70.9), -90, -120);
    if (t >= 70.9 && t < 72.2) readout(ctx, 'PRESSURE', lerp(1.2, 1.9, ramp(t, 70.9, 72.1)).toFixed(1) + ' kg/cm²', win(t, 70.9, 72.2, 0.15), red(0.6));
    label(ctx, 'SAFETY VALVE', ccp(0.055, 0.18, 0.03), win(t, 75.3, 77.4), 60, -150);
    label(ctx, 'SPECIAL METAL', ccp(0.055, 0.177, 0.03), win(t, 77.8, 79.9), -60, -160);
    if (t >= 79.9 && t < 83.4) readout(ctx, 'TEMP', Math.round(lerp(120, 145, ramp(t, 80, 83))) + '°C', win(t, 80.0, 83.4, 0.2), red(ramp(t, 80, 83)));
    if (t >= 84.9 && t < 86.6) readout(ctx, 'PRESSURE', '2.0 kg/cm²', win(t, 84.9, 86.6, 0.15), red(1));
    label(ctx, 'WINDOW', ccp(0, 0.16, 0.116), win(t, 87.4, 90.1), 0, -140);
    if (t >= 91.6 && t < 96.6) readout(ctx, 'PRESSURE', lerp(2.0, 0, ramp(t, 91.6, 94.8)).toFixed(1) + ' kg/cm²', win(t, 91.7, 96.5, 0.2), red(1 - ramp(t, 91.6, 94)));
    // final exploded labels
    const fa = win(t, 97.4, 99.5, 0.25);
    label(ctx, 'WHISTLE', ccp(0, 0.275, 0), fa, 90, -80);
    label(ctx, 'SAFETY VALVE', ccp(0.055, 0.265, 0.03), fa, 70, 120);
    label(ctx, 'GASKET', ccp(0.1, 0.2, 0.04), fa, 40, 120);
    label(ctx, 'WINDOW', ccp(0, 0.24, 0.116), fa, -90, -70);
  }

  return {
    END, SFX,
    update(t) {
      state(t);
      let k = 0; while (k < S.length - 1 && t >= S[k + 1].t0) k++;
      const s = S[k]; const lt = t - s.t0;
      rig(cam, s.keys, lt);
      if (s.close) { amma.group.visible = false; sar.root.visible = false; son.group.visible = false; }
      if (s.shake) { const [t0, d] = s.shake; const e = t >= t0 ? Math.max(0, 1 - (t - t0) / d) : 0; cam.position.x += 0.02 * e * Math.sin(t * 71); cam.position.y += 0.02 * e * Math.sin(t * 57); }
      return { scene, cam };
    },
    hud,
  };
}
