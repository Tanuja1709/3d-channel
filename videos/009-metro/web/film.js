// Timeline for 009 Hyderabad Metro: one road world + ship/depot/ramp sets. Times come from the voice alignment (beats.json, words.json).
import { THREE, W, H, clamp, lerp, ease, newScene, newCam, project, makeSky } from './lib.js';
import { win } from './hud.js';
import { buildWorld, buildExtras, updateTraffic, ghostOf, ghostFade, segGeo, rampY, RAMP, PIERS, I0, SPAN, NSEG, SEGL, CAP_TOP, DECK_TOP, DECK_D } from './world.js';
import { actor, nudge } from '/lib3d/people.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ramp = (t, a, b) => ease(clamp((t - a) / (b - a)));

export function buildFilm(beats, words) {
  const s = beats.s, w = words; const END = beats.end + 0.2;
  const PB = s.map((p) => p[0]).concat([END]); // paragraph starts
  const scene = newScene({ env: 0.35, fog: [0xcdd9e3, 160, 650] }); const cam = newCam(42);
  const Wd = buildWorld(scene); const E = buildExtras(scene, Wd);
  const daySky = Wd.sky; const clouds = []; scene.traverse((o) => { if (o.isSprite) clouds.push(o); });
  const nightSky = makeSky(scene, { top: 0x050a1c, mid: 0x1b2440, bottom: 0x2a2a35, clouds: 0, seed: 2 });
  const duskSky = makeSky(scene, { top: 0x3a4a8a, mid: 0xffa060, bottom: 0xffd2a0, clouds: 0, seed: 3 }); duskSky.visible = false;
  const YX = 320;

  const k0 = I0; const SP = Wd.spans[k0];
  const buildMat = Wd.deckM.clone(); buildMat.emissive = new THREE.Color(0xffc040); buildMat.emissiveIntensity = 0;
  const xrayMat = new THREE.MeshBasicMaterial({ color: 0x7cc8ff, transparent: true, opacity: 0.32, depthWrite: false });
  const failMat = new THREE.MeshStandardMaterial({ color: 0xff6a55, transparent: true, opacity: 0.75, roughness: 0.6 });
  const glueM = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, toneMapped: false });
  const joints = []; for (let j = 0; j < NSEG - 1; j++) { const m = new THREE.Mesh(segGeo(0.05), glueM); SP.grp.add(m); m.visible = false; joints.push(m); }
  const lineM = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const jl = new THREE.Group(); scene.add(jl);
  for (let k = k0 - 2; k <= k0 + 2; k++) for (let j = 0; j <= NSEG; j++) {
    const z = PIERS[k] + j * SEGL; const b = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.06, 0.14), lineM); b.position.set(0, CAP_TOP - 0.035, z); jl.add(b);
    for (const sd of [-1, 1]) { const ww = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.5, 0.14), lineM); ww.position.set(sd * 2.16, CAP_TOP + 0.75, z); ww.rotation.z = sd * 0.42; jl.add(ww); }
  }
  const gSpan = ghostOf(new THREE.BoxGeometry(8.6, DECK_D, SPAN - 2.6)); gSpan.position.set(0, CAP_TOP + DECK_D / 2, SPAN / 2); scene.add(gSpan);
  const medGlow = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.34, 480), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  medGlow.position.y = 0.15; scene.add(medGlow);

  // people
  const P = (dir, x, y, z, ry) => { const a = actor(dir); a.group.position.set(x, y, z); a.group.rotation.y = ry; scene.add(a.group); return a; };
  const commuter = P('Male_Adult_06', 13.1, 0.22, 15.05, -2.21);
  const lady = P('Male_Adult_06', 0.35, 0.28, 9.5, Math.PI);
  const yw1 = P('Construction_Male_01', YX + 23.5, 0, 3.0, -Math.PI / 2 - 0.6);
  const yw2 = P('Construction_Male_02', YX + 16.0, 0, 2.5, Math.PI / 2 + 0.4);
  const yw3 = P('Construction_Male_02', YX - 13, 0, -27, -2.3);
  const gw = P('Construction_Male_02', -2.6, DECK_TOP, -3.5, 0.2);
  const insp1 = P('Construction_Male_01', 1.9, DECK_TOP + 0.25, 0, 0);       // walking on track
  const insp2 = P('Construction_Male_02', -1.2, DECK_TOP + 0.25, 30, Math.PI); // crouched at rail
  const bman = P('Construction_Male_01', 0, 0, 0, 0); E.basket.add(bman.group); bman.group.position.set(0, 0.06, 0); bman.group.rotation.y = -Math.PI / 2;
  const people = [commuter, lady, yw1, yw2, yw3, gw, insp1, insp2, bman];

  // ---------- shots ----------
  const S = [];
  const shot = (t0, a, b, o = {}) => S.push({ t0, a, b: b || a, ...o });
  const y = (x, yy, z) => [YX + x, yy, z];
  const R = (z) => [0, rampY(z), z];
  // P0 hook: train up there? / bridge in the air?
  shot(0, [[42, 58, -70], [0, 8, 30], 48], [[34, 50, -54], [0, 9, 36], 48]);
  shot(1.55, [[12.5, 4, 12], [0, 15.5, -12], 50], [[12.4, 4.2, 14], [0, 15.5, -8], 50]);
  shot(s[0][1], [[14.9, 1.2, 16.4], [5, 6.0, 9], 50], [[14.8, 1.2, 16.2], [5, 7.0, 9], 50]);
  shot(5.3, [[2.2, 1.3, 3], [0, 14, 22], 58], [[2.0, 1.4, 7], [0, 14.2, 26], 58]);
  shot(6.7, [[-11, 7, -20], [3, 6, 20], 46], [[-11, 7.5, -12], [3, 6.5, 26], 46]);
  // P1 rewind / traffic / divider
  shot(s[1][0], [[8, 50, -40], [0, 6, 22], 46], [[6, 46, -32], [0, 5, 22], 46]);
  shot(s[1][1], [[13.2, 1.6, -20], [2, 4, 25], 46], [[13.0, 1.7, -14], [2, 4, 30], 46]);
  shot(s[1][2], [[0.5, 34, -14], [0, 0, 6], 42], [[0.4, 24, -9], [0, 0, 6], 42]);
  shot(16.0, [[2.2, 2.4, -7], [0, 0.3, 6], 44], [[2.0, 2.1, -4], [0, 0.3, 8], 44]);
  // P2 pillar + pier cap
  shot(s[2][0], [[2.5, 1.7, -13], [0, 5, 0], 46], [[2.5, 2.4, -11], [0, 6.5, 0], 46]);
  shot(s[2][1], [[0.01, 9, -24], [0, 11.2, 0], 40], [[0.01, 9.3, -21], [0, 11.4, 0], 40]);
  shot(s[2][2], [[6, 9.5, -14], [0, 11.3, 0], 40], [[11, 16, -30], [0, 8, 20], 44]);
  // P3 gap + falsework
  shot(s[3][0], [[-9, 9, -22], [0, 10, 15], 46], [[-8.5, 9.5, -19], [0, 10, 15], 46]);
  shot(s[3][1], [[9, 26, -24], [0, 3, 18], 46], [[8, 24, -20], [0, 3, 18], 46]);
  // P4 yard
  shot(s[4][0], [[8, 24, -20], [0, 3, 18], 46], [[9, 28, -24], [0, 3, 18], 46]);
  shot(s[4][1], [y(48, 34, -56), y(0, 0, 0), 46], [y(40, 28, -46), y(4, 0, 0), 46]);
  shot(s[4][2], [y(28, 2.6, 10), y(21, 1.4, 0), 48], [y(27.4, 2.5, 9.2), y(21, 1.4, 0), 48]);
  shot(s[4][3], [y(-36, 7, -46), y(-6, 1, -16), 46], [y(-32, 6.5, -42), y(-6, 1, -16), 46]);
  // P5 truck day jam / night
  const nT = s[5][1];
  shot(s[5][0], [[9, 7, -22], [4.6, 2, 2], 44], [[8.5, 6.5, -18], [4.6, 2, 2], 44]);
  shot(nT, null, null, { follow: (lt) => { const z = -40 + 9 * lt; return [[11.5, 4.5, z - 22], [4.6, 2, z + 2], 44]; } });
  shot(w['ట్రక్కుల'] - 0.4, null, null, { follow: (lt) => { const z = -40 + 9 * (lt + w['ట్రక్కుల'] - 0.4 - nT); return [[-11, 20, z - 4], [4.6, 1, z + 6], 46]; } });
  // P6 launching girder
  const liftA = w['ఒక్కో ముక్కని కింది'], liftB = w['వరుసగా'];
  shot(s[6][0], [[2.4, 1.7, -3], [0, 12, 15], 54], [[2.3, 1.7, -1], [0, 12.5, 15], 54]);
  shot(s[6][1], [[-10, 30, -16], [0, 14, 20], 46], [[-9, 28, -10], [0, 14, 20], 46]);
  shot(s[6][2], [[11, 22, -4], [0, 16, 22], 44], [[10, 21, 4], [0, 16, 22], 44]);
  shot(s[6][3], [[11, 6, 1], [0, 9, 13.5], 48], [[11, 9, 2], [0, 12, 13.5], 48]);
  shot(liftB, [[-11, 15, 2], [0, 14, 16], 46], [[-11, 15.5, 10], [0, 14, 16], 46]);
  // P7 fail / glue / cables / one beam
  const gT = w['గ్లూ'], cT = w['స్టీల్ కేబుల్స్'], pullT = w['గట్టిగా'], oneT = s[7][2];
  shot(s[7][0], [[-11, 12, -2], [0, 12, 15], 48], [[-11, 11.5, 2], [0, 11.5, 15], 48]);
  shot(s[7][1], [[9, 15.5, 9], [0, 13.4, 15], 36], [[8.5, 15.2, 10], [0, 13.4, 15], 36]);
  shot(cT - 0.2, [[-6, 17, 6], [0, 13, 15], 46], [[-5.5, 16.5, 9], [0, 13, 15.5], 46]);
  shot(oneT, [[-11.5, 10, 4], [0, 13.4, 15], 46], [[-11.5, 10, 26], [0, 13.4, 15], 46]);
  // P8 girder walks
  shot(s[8][0], [[-11, 24, 4], [0, 15, 32], 46], [[-11, 24, 30], [0, 15, 46], 46]);
  // P9 bridge ready -> train journey -> ramp -> 2,599
  const p9 = s[9]; const trT = w['ట్రైలర్ల'];
  shot(p9[0], [[10, 46, -30], [0, 10, 30], 46], [[9, 42, -22], [0, 10, 34], 46]);
  shot(p9[1], [[2.0, 1.4, -6], [0, 15, 18], 58], [[2.0, 1.4, -3], [0, 15.5, 20], 58]);
  shot(p9[2], [[-700, 26, -95], [-760, 6, 10], 44], [[-690, 20, -60], [-760, 7, 20], 44]);
  shot(trT, null, null, { follow: (lt) => { const x = 95 - 9 * lt; return [[x + 14, 4.5, -459], [x - 2, 2, -470], 46]; } });
  shot(p9[3], [[42, 26, -445], [-15, 4, -500], 48], [[38, 24, -440], [-15, 4, -500], 48]);
  shot(p9[4], [[14, 4, -455], R(-330), 50], [[12, 9, -380], [0, DECK_TOP, -290], 50]);
  shot(p9[5], [[14, 4, -298], [0, 4, -400], 50], [[13, 5, -302], [0, 5, -395], 50]);
  shot(p9[6], [[8, 46, -40], [0, 6, 50], 50], [[60, 150, -160], [0, 0, 80], 50]);
  // P10 night inspection -> dawn
  const p10 = s[10], bT = w['బూమ్'], dawnT = w['పొద్దున్నే'];
  shot(p10[0], [[3.2, DECK_TOP + 1.2, 18], [1.6, DECK_TOP + 1.0, 2], 46], [[3.0, DECK_TOP + 1.3, 14], [1.6, DECK_TOP + 1.0, 0], 46]);
  shot(p10[0] + 4.2, [[0.4, DECK_TOP + 0.9, 27.6], [-1.2, DECK_TOP + 0.4, 30.4], 42], [[0.2, DECK_TOP + 0.8, 27.9], [-1.2, DECK_TOP + 0.4, 30.4], 42]);
  shot(p10[1], [[11, 2.0, 4], [-1, 11, 16], 50], [[10.5, 2.5, 7], [-1, 11.5, 17], 50]);
  shot(w['అడుగు భాగాన్ని'] - 0.3, [[3.5, 10.4, 11.0], [-0.1, 11.6, 13.8], 46], [[3.3, 10.5, 11.4], [-0.1, 11.8, 13.8], 46]);
  shot(dawnT, [[10, 46, -30], [0, 12, 30], 46], [[9, 42, -22], [0, 12, 34], 46]);
  // P11 payoff
  const p11 = s[11];
  shot(p11[0], [[1.6, 1.35, 6.4], [0.35, 1.6, 9.5], 34], [[1.5, 1.3, 6.8], [0.35, 1.7, 9.5], 34]);
  shot(w['ఒక్కసారి పైకి'] + 0.1, [[0.4, 1.6, 9.8], [0, 14, 15], 62], [[0.4, 1.6, 9.8], [0, 14, 21], 62]);
  shot(p11[1], [[-11, 7, 4], [0, 12, 15], 46], [[-11, 8, 24], [0, 12, 15], 46]);
  // P12 CTA
  shot(s[12][0], [[10, 48, -30], [0, 12, 34], 46], [[8, 42, -20], [0, 12, 34], 46]);
  S.sort((a, b) => a.t0 - b.t0);

  // ---------- helpers ----------
  const pierSet = (i, h, cS = 1, cG = 0) => { const p = Wd.piers[i]; p.g.visible = h > 0.001; p.g.scale.set(1, Math.max(0.001, h), 1); p.c.visible = cS > 0.5; ghostFade(p.gc, cG); ghostFade(p.gp, 0); };
  const spanSet = (k, on, deck = on) => { const sp = Wd.spans[k]; sp.grp.visible = on; sp.par.visible = sp.trk.visible = sp.rails.visible = deck; };
  const segRest = () => SP.segs.forEach((m, j) => { m.position.set(0, 0, (j + 0.5) * SEGL); m.rotation.set(0, 0, 0); m.material = Wd.deckM; m.visible = true; });
  function sky(mode) { // day | night | dawn
    const nk = mode === 'night' ? 1 : 0;
    daySky.visible = mode === 'day'; nightSky.visible = mode === 'night'; duskSky.visible = mode === 'dawn'; clouds.forEach((c) => (c.visible = mode === 'day'));
    Wd.sun.intensity = mode === 'day' ? 3.0 : mode === 'dawn' ? 2.6 : 0.35; Wd.sun.color.setHex(mode === 'day' ? 0xfff0d8 : mode === 'dawn' ? 0xffb070 : 0x8fa8ff);
    Wd.hemi.intensity = mode === 'night' ? 0.22 : 1.0; Wd.hemi.color.setHex(mode === 'night' ? 0x4a5a8a : mode === 'dawn' ? 0xffd0b0 : 0xcfe4ff);
    scene.environmentIntensity = mode === 'night' ? 0.06 : 0.35;
    scene.fog.color.setHex(mode === 'night' ? 0x141a2a : mode === 'dawn' ? 0xf2b890 : 0xcdd9e3);
    Wd.streetLights.forEach((l) => (l.intensity = 260 * nk)); Wd.lampM.color.setHex(nk ? 0xffb35a : 0x664422);
    Wd.truck.userData.beams.forEach((l) => (l.intensity = 900 * nk));
    E.boomLights.forEach((l) => (l.intensity = 0)); E.torches.forEach((g) => { g.visible = false; g.userData.s.intensity = 0; });
  }
  function setTrolley(dy) { const ud = Wd.lg.userData; const top = 4.3; ud.lifter.position.y = dy; ud.cables.forEach((c) => { c.scale.y = Math.max(0.05, top - dy); c.position.y = (top + dy) / 2; }); }
  function trainAt(zFront) { // train climbing ramp onto the viaduct; zFront = nose z
    const tr = Wd.train; const zc = zFront - 33; const yc = rampY(zc);
    const slope = (rampY(zc + 10) - rampY(zc - 10)) / 20;
    tr.position.set(1.9, yc + 0.42 - 0, zc - 22.2); tr.rotation.x = -Math.atan(slope);
    tr.position.y = yc + 0.42 - Math.sin(Math.atan(slope)) * 22.2; tr.visible = true;
  }

  // ---------- state ----------
  function state(t) {
    const P_ = (p) => t >= PB[p] && t < PB[p + 1];
    const night = (t >= nT && t < PB[6]) || (t >= p10[0] && t < dawnT);
    sky(night ? 'night' : (t >= dawnT && t < PB[11]) ? 'dawn' : 'day');
    for (let i = 0; i < PIERS.length; i++) pierSet(i, 1);
    for (let k = 0; k < Wd.spans.length; k++) spanSet(k, true);
    segRest(); joints.forEach((m) => (m.visible = false)); Wd.ptCables.visible = false;
    Wd.hangers.forEach((h) => (h.visible = false)); Wd.lifted.visible = false;
    Wd.barricades.visible = false; Wd.falsework.visible = false; Wd.lg.visible = false; Wd.truck.visible = false; Wd.train.visible = false; Wd.train.rotation.x = 0;
    E.trailer.visible = false; E.boom.visible = false; E.rampGlow.material.opacity = 0; E.ship.position.x = -760;
    ghostFade(gSpan, 0); medGlow.material.opacity = 0; lineM.opacity = 0; buildMat.emissiveIntensity = 0;
    people.forEach((a) => (a.group.visible = false));
    let traffic = { jam: 0, stop: 40 };
    const complete = t < PB[1] || t >= PB[9];

    if (complete) {
      if (t < PB[1]) { Wd.train.visible = true; Wd.train.position.set(1.9, DECK_TOP + 0.42, -78 + 17 * t); }
      if (t >= PB[1]) { // rewind at P1 start
        const u = ramp(t, s[1][0] + 0.3, s[1][0] + 2.0);
        for (let k = 0; k < Wd.spans.length; k++) { const d = Math.abs(PIERS[k] + SPAN / 2 - 15) / 320; spanSet(k, d < 1 - u); }
        const v = ramp(t, s[1][0] + 1.6, s[1][1] - 0.1); for (let i = 0; i < PIERS.length; i++) pierSet(i, 1 - v, v < 0.6 ? 1 : 0);
      }
      if (t >= PB[9]) {
        for (let k = 0; k < Wd.spans.length; k++) spanSet(k, true); for (let i = 0; i < PIERS.length; i++) pierSet(i, 1);
        // P9 train journey
        if (t >= trT && t < p9[3]) { E.trailer.visible = true; E.trailer.rotation.y = -Math.PI / 2; E.trailer.position.set(95 - 9 * (t - trT), 0.04, -470); }
        if (t >= p9[2] && t < trT) E.ship.position.x = -760 + 5 * (t - p9[2]);
        if (t >= p9[4] && t < p9[5]) E.rampGlow.material.opacity = 0.35 * Math.sin(Math.PI * clamp((t - p9[4] - 0.3) / (p9[5] - p9[4] - 0.4)));
        if (t >= p9[5] && t < p9[6]) trainAt(lerp(-420, -300, ramp(t, p9[5], p9[6] + 0.6)));
        // P10 night inspection
        if (P_(10) && t < dawnT) {
          traffic = { jam: 0, stop: 40, laneMin: 3 };
          if (t < p10[1]) {
            const wz = 4 + 1.1 * (t - p10[0]); insp1.group.position.set(1.9, DECK_TOP + 0.25, wz); insp1.group.rotation.y = 0;
            const tc = E.torches[0]; tc.visible = true; tc.position.set(2.15, DECK_TOP + 1.3, wz + 0.4); tc.userData.s.intensity = 160;
            const tc2 = E.torches[1]; tc2.visible = true; tc2.position.set(-1.0, DECK_TOP + 0.9, 29.7); tc2.rotation.y = Math.PI; tc2.userData.s.target.position.set(0, -1.0, 1.0); tc2.userData.s.intensity = 160;
          } else {
            E.boom.visible = true; E.boom.position.set(6.2, 0.01, 14);
            const rise = ramp(t, p10[1], bT + 0.6); E.basket.position.y = lerp(4.0, 10.6, rise);
            const p0 = V(0, 2.4, -1.5), p1 = V(-6.3 + 0.9, E.basket.position.y - 0.2, -0.2), d = p1.clone().sub(p0);
            E.arm1.position.copy(p0).addScaledVector(d, 0.5); E.arm1.scale.set(1, 1, d.length() / 9); E.arm1.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize());
            E.boomLights.forEach((l) => (l.intensity = t > w['ఫ్లడ్‌లైట్ల'] ? 140 : 0));
          }
        }
        if (t >= dawnT && t < PB[11]) { Wd.train.visible = true; Wd.train.position.set(1.9, DECK_TOP + 0.42, -60 + 16 * (t - dawnT)); }
        if (P_(12)) { Wd.train.visible = true; Wd.train.position.set(1.9, DECK_TOP + 0.42, -30 + 15 * (t - PB[12])); }
      }
    } else if (t < PB[2]) {
      for (let i = 0; i < PIERS.length; i++) pierSet(i, 0); for (let k = 0; k < Wd.spans.length; k++) spanSet(k, false);
      if (t >= s[1][2]) medGlow.material.opacity = 0.55 * ramp(t, s[1][2] + 0.2, s[1][2] + 0.9) * (0.75 + 0.25 * Math.sin(t * 6));
    } else if (t < PB[5]) {
      for (let k = 0; k < Wd.spans.length; k++) spanSet(k, false);
      Wd.barricades.visible = true;
      for (let i = 0; i < PIERS.length; i++) {
        const d = i - I0; let h = 0, cs = 0, cg = 0;
        if (P_(2)) {
          if (d === 0) { h = ramp(t, s[2][0] + 0.3, s[2][1] - 0.4); cg = ramp(t, s[2][1] + 0.2, s[2][1] + 0.8) * (1 - ramp(t, s[2][2] - 0.4, s[2][2] + 0.2)); cs = t > s[2][2] - 0.1 ? 1 : 0; }
          else if (Math.abs(d) <= 4) { const s0 = s[2][2] + 0.9 + 0.25 * Math.abs(d); h = ramp(t, s0, s0 + 0.8); cs = h > 0.98 ? 1 : 0; }
        } else if (Math.abs(d) <= 4) { h = 1; cs = 1; }
        pierSet(i, h, cs, cg);
      }
      const arms = P_(2) ? lerp(0.25, 1, ramp(t, w['చేతులు'], w['వెడల్పాటి'] + 0.6)) : 1; Wd.piers[I0].gc.scale.set(arms, 1, 1);
      if (P_(3)) {
        ghostFade(gSpan, t < s[3][1] ? (0.6 + 0.4 * Math.sin(t * 7)) * ramp(t, s[3][0] + 0.3, s[3][0] + 0.8) : 0);
        Wd.falsework.visible = t >= s[3][1]; Wd.falsework.scale.set(1, ramp(t, s[3][1], s[3][1] + 1.2), 1);
        if (t >= s[3][1]) traffic = { jam: ramp(t, s[3][1] + 0.4, w['నెలల']), stop: -2 };
      }
      if (P_(4) && t < s[4][1]) { Wd.falsework.visible = true; Wd.falsework.scale.set(1, 1 - ramp(t, s[4][0] + 0.2, s[4][0] + 1.4), 1); traffic = { jam: 1 - ramp(t, s[4][0] + 0.5, s[4][1] - 0.2), stop: -2 }; }
    } else {
      Wd.barricades.visible = true;
      for (let i = 0; i < PIERS.length; i++) { const d = i - I0; pierSet(i, d <= 3 ? 1 : 0); }
      for (let k = 0; k < Wd.spans.length; k++) spanSet(k, k < k0, k < k0);
      spanSet(k0, t >= PB[6], false);
      const zc0 = SPAN / 2; let zc = zc0, lgDrop = 0;
      Wd.lg.visible = t >= s[6][1];
      if (P_(6)) lgDrop = 12 * (1 - ramp(t, s[6][1] + 0.1, s[6][1] + 2.2));
      if (P_(8)) zc = lerp(zc0, zc0 + SPAN, ramp(t, s[8][0] + 0.6, PB[9] - 0.5));
      Wd.lg.position.set(0, DECK_TOP + 2.0 + lgDrop, zc);
      const lgY = Wd.lg.position.y; const ud = Wd.lg.userData;
      if (P_(5)) {
        Wd.truck.visible = true; Wd.truck.userData.seg.visible = true;
        if (t < nT) { Wd.truck.position.set(4.6, 0.01, 2); traffic = { jam: 1, stop: 16 }; }
        else { Wd.truck.position.set(4.6, 0.01, -40 + 9 * (t - nT)); traffic = { jam: 0, stop: 40, laneMin: 3 }; }
      }
      const order = [4, 5, 3, 6, 2, 7, 1, 8, 0, 9];
      let gap = 0.32, hung = 0;
      if (P_(6)) {
        Wd.truck.visible = true; Wd.truck.position.set(0, 0.01, 13.5 - 1.3); Wd.truck.userData.seg.visible = t < liftA;
        const u = ramp(t, liftA, liftB - 0.2);
        if (t >= liftA) { Wd.lifted.visible = t < liftB; Wd.lifted.position.set(0, lerp(1.42, CAP_TOP, u), 13.5); Wd.lifted.rotation.y = lerp(Math.PI / 2, 0, ramp(u, 0.45, 1)); }
        ud.trolley.position.z = 13.5 - zc; const hookY = (t >= liftA && t < liftB) ? Wd.lifted.position.y + DECK_D + 0.15 : CAP_TOP + DECK_D + 4;
        setTrolley(hookY - lgY);
        hung = t < liftB ? 0 : 1 + Math.floor(9 * ramp(t, liftB, PB[7] - 0.2));
      } else { setTrolley(CAP_TOP + DECK_D + 3.6 - lgY); ud.trolley.position.z = 0; }
      if (t >= PB[7]) hung = 10;
      SP.segs.forEach((m) => (m.visible = false));
      for (let n = 0; n < hung; n++) SP.segs[order[n]].visible = true;
      const failing = P_(7) && t < s[7][1];
      if (P_(7)) {
        if (failing) {
          const u = ramp(t, s[7][0] + 0.4, s[7][1] - 0.3);
          SP.segs.forEach((m, j) => { m.material = failMat; if (j >= 2 && j <= 7) { m.position.y = -9 * u * u * (0.6 + 0.4 * ((j * 7) % 3) / 2); m.rotation.x = 0.4 * u * (j % 2 ? 1 : -1); m.rotation.z = 0.25 * u * (j - 4.5) / 4.5; } });
        } else {
          joints.forEach((m) => (m.visible = t >= gT && t < cT));
          Wd.ptCables.visible = t >= cT - 0.2 && t < oneT + 0.4; Wd.ptCables.position.set(0, CAP_TOP, PIERS[k0]);
          if (t >= cT - 0.2 && t < oneT + 0.4) SP.segs.forEach((m) => (m.material = xrayMat));
          gap = 0.32 * (1 - ramp(t, pullT, pullT + 1.2));
          if (t >= oneT + 0.4) { SP.segs.forEach((m) => (m.material = buildMat)); buildMat.emissiveIntensity = 0.55 * Math.sin(Math.PI * clamp((t - oneT - 0.4) / (PB[8] - oneT - 0.4))); }
        }
      }
      if (t >= PB[8]) gap = 0;
      if (!failing) SP.segs.forEach((m, j) => (m.position.z = (j + 0.5) * SEGL + (j - 4.5) * gap));
      joints.forEach((m, j) => (m.position.z = (SP.segs[j].position.z + SP.segs[j + 1].position.z) / 2));
      const hangOn = t < PB[7] || (t < w['ఒకే బీమ్'] + 0.5);
      if (hangOn && !failing) SP.segs.forEach((m, j) => {
        if (!m.visible) return; const h = Wd.hangers[j]; h.visible = true; const y0 = CAP_TOP + DECK_D, y1 = lgY + 3.2;
        h.position.set(0, (y0 + y1) / 2, PIERS[k0] + m.position.z); h.children.forEach((c) => (c.scale.y = y1 - y0));
      });
      if (t >= PB[8]) spanSet(k0, true, t >= s[8][0] + 3.5);
    }
    if (P_(11)) lineM.opacity = 0.95 * ramp(t, w['ఒక్కసారి పైకి'] + 0.6, w['ఒక్కసారి పైకి'] + 1.4);

    updateTraffic(Wd, t, traffic);
    if (Wd.truck.visible) { const tz = Wd.truck.position.z, tx = Wd.truck.position.x; for (const c of Wd.traffic) if (Math.abs(c.x - tx) < 2 && Math.abs(c.v.position.z - tz) < 10) c.v.visible = false; }
    if (E.boom.visible) for (const c of Wd.traffic) if (Math.abs(c.x - 6.2) < 2.5 && Math.abs(c.v.position.z - 14) < 8) c.v.visible = false;

    // people
    const show = (a, clip, lt, up = 0) => { a.group.visible = true; a.pose([[clip, lt]]); if (up) nudge(a, 'Bip01_Head', V(1, 0, 0), up); };
    if (t >= s[0][1] && t < 5.3) show(commuter, 'm_idle_look_around_01', t - s[0][1] + 1.2, 0.35);
    if (P_(4)) { show(yw1, 'm_work_mid', t); show(yw2, 'm_crouch_idle', t); show(yw3, 'm_idle_look_around_01', t + 2); }
    if (P_(6) || P_(7) || P_(8)) show(gw, P_(6) && t > s[6][3] ? 'm_gestic_talk_excited_01' : 'm_idle_look_around_01', t);
    if (P_(10) && t < p10[1]) { show(insp1, 'm_walk_neutral_01', t * 1.0); show(insp2, 'm_crouch_idle', t); }
    if (P_(10) && t >= p10[1] && t < dawnT) show(bman, 'm_idle_look_around_01', t, 0.5);
    if (P_(11)) show(lady, 'm_idle_neutral_01', t - PB[11] + 1, 0.12 + 0.45 * ramp(t, PB[11] + 0.6, w['ఒక్కసారి పైకి']));
  }

  // ---------- HUD ----------
  function label(ctx, text, p, a, dx = 0, dy = -70) {
    if (a <= 0.01) return; const [x, yy, z] = project(p, cam); if (z > 1) return;
    ctx.save(); ctx.globalAlpha = clamp(a); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + dx, yy + dy); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, yy, 7, 0, 7); ctx.fill();
    ctx.font = `800 42px "Segoe UI",Arial`; ctx.textAlign = dx < -5 ? 'right' : dx > 5 ? 'left' : 'center'; ctx.textBaseline = 'bottom';
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 10; ctx.fillText(text, x + dx + (dx > 5 ? 8 : dx < -5 ? -8 : 0), yy + dy - 6);
    ctx.restore();
  }
  function readout(ctx, title, value, a, color = '#ffffff', yy = H * 0.17, size = 104) {
    if (a <= 0.01) return; ctx.save(); ctx.globalAlpha = clamp(a); ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 14;
    ctx.font = `800 36px "Segoe UI",Arial`; ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillText(title, W / 2, yy);
    ctx.font = `800 ${size}px "Segoe UI",Arial`; ctx.fillStyle = color; ctx.fillText(value, W / 2, yy + size + 4); ctx.restore();
  }
  function hud(ctx, t) {
    label(ctx, 'DIVIDER', V(0, 0.3, 2), win(t, s[1][2] + 0.8, 16.0), 90, -120);
    label(ctx, 'PIER CAP', V(4.0, CAP_TOP - 0.4, 0), win(t, s[2][2] + 0.1, PB[3]), 60, -150);
    readout(ctx, 'ROAD CLOSED', 'MONTHS', win(t, w['నెలల'], PB[4] + 0.6, 0.2), '#ff6a55');
    label(ctx, 'SEGMENTS', V(YX - 10, DECK_D + 0.2, -16), win(t, s[4][3] + 0.1, PB[5]), -40, -160);
    readout(ctx, '', '11:30 PM', win(t, nT + 0.1, nT + 2.6, 0.2), '#ffd23f');
    label(ctx, 'LAUNCHING GIRDER', V(0, DECK_TOP + 5.3, 20), win(t, s[6][2] + 0.1, s[6][3]), -40, -170);
    label(ctx, 'GLUE', V(0, CAP_TOP + DECK_D + 0.02, 15), win(t, gT + 0.2, cT - 0.2), 60, -150);
    label(ctx, 'STEEL CABLES', V(-0.6, CAP_TOP + 0.9, 14), win(t, cT + 0.2, oneT), -60, 180);
    label(ctx, 'ONE BEAM', V(0, CAP_TOP + DECK_D, 15), win(t, w['ఒకే బీమ్'], PB[8]), 0, -200);
    readout(ctx, '', 'KOREA → CHENNAI', win(t, p9[2] + 0.2, trT, 0.2), '#ffd23f', H * 0.17, 76);
    label(ctx, 'UPPAL DEPOT', V(-15, 13.2, -494.7), win(t, p9[3] + 0.2, p9[4]), 40, -140);
    label(ctx, 'RAMP', V(0, rampY(-360) + 1, -360), win(t, p9[4] + 0.6, p9[5]), 50, -150);
    if (t >= p9[6] && t < PB[10]) { const n = Math.round(2599 * ramp(t, p9[6] + 0.2, PB[10] - 0.6)); readout(ctx, 'PILLARS', n.toLocaleString('en-IN'), win(t, p9[6] + 0.1, PB[10], 0.2), '#ffd23f'); }
    readout(ctx, '', '12:30 AM', win(t, p10[0] + 0.1, p10[0] + 2.4, 0.2), '#ffd23f');
    readout(ctx, '', '5:30 AM', win(t, dawnT + 0.1, PB[11], 0.2), '#ffd23f');
  }

  return {
    END,
    update(t) {
      state(t);
      let k = 0; while (k < S.length - 1 && t >= S[k + 1].t0) k++;
      const sh = S[k]; const lt = t - sh.t0; const dur = (k < S.length - 1 ? S[k + 1].t0 : END) - sh.t0;
      let a, b, u;
      if (sh.follow) { a = sh.follow(lt); b = a; u = 0; } else { a = sh.a; b = sh.b; u = clamp(lt / dur); u = u * u * (3 - 2 * u) * 0.35 + u * 0.65; }
      cam.position.set(...a[0].map((v, i) => lerp(v, b[0][i], u)));
      cam.lookAt(V(...a[1].map((v, i) => lerp(v, b[1][i], u))));
      const f = lerp(a[2], b[2], u); if (Math.abs(cam.fov - f) > 1e-3) { cam.fov = f; cam.updateProjectionMatrix(); }
      const tg = V(...b[1]); Wd.sun.target.position.copy(tg); Wd.sun.position.set(tg.x - 60, 90, tg.z + 40);
      E.oceanN.offset.set(t * 0.01, t * 0.004);
      return { scene, cam };
    },
    hud,
    thumb() {
      state(s[6][3] + 1.2);
      daySky.visible = nightSky.visible = false; duskSky.visible = true; clouds.forEach((c) => (c.visible = false));
      scene.fog.color.setHex(0xf0a878);
      Wd.sun.color.setHex(0xffa860); Wd.sun.intensity = 3.4; Wd.hemi.color.setHex(0xffc8a0); Wd.hemi.intensity = 0.9;
      Wd.sun.target.position.set(0, 8, 0); Wd.sun.position.set(70, 28, -40);
      Wd.train.visible = true; Wd.train.position.set(1.9, DECK_TOP + 0.42, -72);
      cam.position.set(10, 15, 42); cam.lookAt(0, 8.5, 2); cam.fov = 50; cam.updateProjectionMatrix();
      return { scene, cam };
    },
  };
}
