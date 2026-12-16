// 012 Explorer tiger: shots, actors and HUD, timed from beats.json (sentence starts per paragraph).
import { THREE, W, H, FONT, clamp, lerp, ease, project, rng, box, std, glow } from './lib.js';
import { win, pill, bigStat, iconQ, GOLD } from './hud.js';
import { buildMap, buildSpace, buildRiver, buildDay, buildNight, ll, PLACES, ROUTE_B, ROUTE_B_KEYS } from './world.js';
import { actor, nudge, reach, boneWorld } from '/lib3d/people.js';
import { animal } from '/lib3d/animal.js';
import { hasProp, prop } from '/lib3d/props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const sm = (u) => u * u * (3 - 2 * u);

export function buildFilm(beats, geo) {
  const p = beats.s; const END = beats.end + 0.25; const PB = p.map((r) => r[0]).concat([END]);
  const cam = new THREE.PerspectiveCamera(44, W / H, 0.05, 5000);
  const M = buildMap(geo), SP = buildSpace(), RV = buildRiver(), DY = buildDay(), NT = buildNight();
  const SC = { map: M.scene, space: SP.scene, river: RV.scene, day: DY.scene, night: NT.scene };

  // ---------- animals ----------
  const T = (scene, opts) => { const a = animal('tiger', { yaw: Math.PI / 2, ...opts }); /* the Sketchfab tiger faces -X; turn it to +Z */ scene.add(a.group); a.group.visible = false; return a; };
  const tMap = T(M.scene, { height: 1.3 });
  const tR = T(RV.scene), tD = T(DY.scene), tMom = T(DY.scene, { height: 0.95 }), tN = T(NT.scene), tDawn = T(DY.scene);
  const cows = [0, 1, 2].map((i) => { const c = animal('cow', { height: 1.55, kind: 'cow', pick: ['metarig_44', 'metarig002', 'metarig001'][i] }); c.group.position.set(-2.4 + i * 2.4, 0, 120 + (i % 2 ? 0.8 : -0.6)); c.group.rotation.y = i === 1 ? Math.PI * 0.9 : -Math.PI * 0.1; NT.scene.add(c.group); return c; });
  // GPS collar: torus on the neck bone (real model) or the stand-in's neck point
  const collarM = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.55, metalness: 0.2 });
  const addCollar = (a) => {
    const c = new THREE.Group(); const band = new THREE.Mesh(new THREE.TorusGeometry(a.real ? 0.25 : 0.27, 0.04, 12, 48), collarM); c.add(band);
    const unit = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.08), new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.4 })); unit.position.y = a.real ? -0.21 : -0.28; c.add(unit);
    const led = glow(0x7dff9a, 0.08, 0.9); led.position.set(0, a.real ? -0.21 : -0.28, 0.05); c.add(led);
    let host = a.neck; if (a.real) { const nk = Object.keys(a.bones).find((n) => /neck/i.test(n)), hd = Object.keys(a.bones).find((n) => /head/i.test(n) && !/nub/i.test(n)); a.neckBone = a.bones[nk]; a.headBone = a.bones[hd]; host = a.group; }
    if (!host) { host = new THREE.Object3D(); host.position.set(0, 0.95, 0.75); a.group.add(host); }
    host.add(c); c.userData.host = host; c.rotation.x = a.real ? Math.PI / 2 * 0.9 : 0; a.collar = c; return c;
  };
  for (const a of [tR, tD, tN, tDawn]) addCollar(a);
  const fixCollar = (a) => { if (!a.collar) return; a.group.updateMatrixWorld(true);
    if (a.real && a.neckBone && a.headBone) { // place the collar between neck and head, axis along the neck, GPS box under the throat
      const n = a.neckBone.getWorldPosition(new THREE.Vector3()), h = a.headBone.getWorldPosition(new THREE.Vector3()); const mid = n.clone().lerp(h, 0.2);
      const zA = h.clone().sub(n).normalize(); const up = a.upWorld(); const yA = up.sub(zA.clone().multiplyScalar(up.dot(zA))).normalize(); const xA = new THREE.Vector3().crossVectors(yA, zA);
      const qW = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, yA, zA)); const qG = a.group.getWorldQuaternion(new THREE.Quaternion()).invert();
      a.collar.position.copy(a.group.worldToLocal(mid)); a.collar.quaternion.copy(qG.multiply(qW)); a.collar.scale.setScalar(1); return; }
    const s = new THREE.Vector3(); a.collar.parent.getWorldScale(s); a.collar.scale.setScalar(1 / Math.max(1e-4, s.x)); };

  // ---------- people ----------
  const P = (scene, dir, x, y, z, ry) => { const a = actor(dir); a.group.position.set(x, y, z); a.group.rotation.y = ry; scene.add(a.group); a.group.visible = false; return a; };
  const offA = P(DY.scene, 'Forest_Officer_01', 3, 0, 8, Math.PI), offB = P(DY.scene, 'Forest_Officer_03', 5, 0, 9, Math.PI);
  const offC = P(DY.scene, 'Forest_Officer_01', 0, 0, 0, 0);
  const vil = [['Farmer_01', -3, 14], ['Female_Adult_07', -1.5, 15], ['Male_Adult_02', 0.5, 14.5], ['Female_Adult_11', 2.2, 15.4]].map(([d, x, z]) => P(DY.scene, d, x, 0, z, Math.PI));
  const offN = P(NT.scene, 'Forest_Officer_03', 58.6, 0, 126.5, Math.PI * 0.85);
  const farmer = P(NT.scene, 'Farmer_01', -6, 0, 126, 0);
  const show = (a, clip, lt, w = 1) => { a.group.visible = true; a.pose([[clip, lt, w]]); };
  // phone in the officer's hand (night jeep)
  const phC = document.createElement('canvas'); phC.width = 540; phC.height = 1000; const phX = phC.getContext('2d'); const phT = new THREE.CanvasTexture(phC); phT.colorSpace = THREE.SRGBColorSpace;
  const phone = new THREE.Group();
  if (hasProp('phone')) { const rp = prop('phone', { height: 0.16, yaw: Math.PI, shadows: false }); rp.position.y = -0.08; phone.add(rp); } // real body, screen turned to +Z
  else phone.add(box(0.075, 0.15, 0.008, std(0x111111, { roughness: 0.3 })));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.15), new THREE.MeshBasicMaterial({ map: phT, toneMapped: false })); scr.position.z = hasProp('phone') ? 0.0056 : 0.0045; phone.add(scr); NT.scene.add(phone);
  const phoneGlow = new THREE.PointLight(0x9fc8ff, 0, 1.5, 2); phone.add(phoneGlow);
  const nightImg = new Image(); nightImg.src = '/assets/geo/bm_day.jpg';
  function drawPhone(u, title = 'EXPLORER · GPS') {
    const g = phX; g.fillStyle = '#05080f'; g.fillRect(0, 0, 540, 1000);
    // crop around the route (lon 78.6–82.2, lat 15.9–18.0)
    const cx0 = 78.6, cx1 = 82.2, cy0 = 15.9, cy1 = 18.0; const sx = (lon) => (lon - cx0) / (cx1 - cx0) * 540, sy = (lat) => 140 + (cy1 - lat) / (cy1 - cy0) * 760;
    if (nightImg.complete && nightImg.naturalWidth) { const iw = nightImg.naturalWidth, ih = nightImg.naturalHeight; const X0 = (cx0 - 75.5) / 10 * iw, X1 = (cx1 - 75.5) / 10 * iw, Y0 = (22.5 - cy1) / 9 * ih, Y1 = (22.5 - cy0) / 9 * ih; g.drawImage(nightImg, X0, Y0, X1 - X0, Y1 - Y0, 0, 140, 540, 760); }
    g.strokeStyle = 'rgba(232,38,28,0.95)'; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); const n = ROUTE_B.length; const upto = u * (n - 1);
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i++) { const [a, b] = ROUTE_B[i]; i ? g.lineTo(sx(a), sy(b)) : g.moveTo(sx(a), sy(b)); }
    const i0 = Math.min(n - 2, Math.floor(upto)), f = upto - i0; const dx = lerp(ROUTE_B[i0][0], ROUTE_B[i0 + 1][0], f), dy = lerp(ROUTE_B[i0][1], ROUTE_B[i0 + 1][1], f); g.lineTo(sx(dx), sy(dy)); g.stroke();
    const pr = 18 + 10 * Math.sin(u * 40); g.fillStyle = 'rgba(255,80,60,0.35)'; g.beginPath(); g.arc(sx(dx), sy(dy), pr + 14, 0, 7); g.fill(); g.fillStyle = '#ff4a3a'; g.beginPath(); g.arc(sx(dx), sy(dy), 16, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#0f3b22'; g.fillRect(0, 0, 540, 140); g.fillStyle = '#7dff9a'; g.font = `bold 40px ${FONT}`; g.textAlign = 'center'; g.fillText(title, 270, 62); g.fillStyle = '#d8ffe4'; g.font = `bold 32px ${FONT}`; g.fillText('అటవీ శాఖ · లైవ్ లొకేషన్', 270, 112);
    g.fillStyle = '#0f3b22'; g.fillRect(0, 900, 540, 100); g.fillStyle = '#fff'; g.font = `bold 34px ${FONT}`; g.fillText(`${dy.toFixed(3)}° N, ${dx.toFixed(3)}° E`, 270, 962);
    phT.needsUpdate = true;
  }

  // ---------- shots ----------
  const S = [];
  // shot(t0, scene, [pos, look, fov] | fn(lt,u,t) -> [pos,look,fov], [end] , opts)
  const shot = (t0, sc, a, b, o = {}) => S.push({ t0, sc, a, b: b || a, ...o });
  const RB = (k) => p[k[0]][k[1]];
  // P0 hook
  shot(0, 'river', [[3.2, 0.9, 4.6], [0, 0.55, 0], 40], [[2.8, 0.85, 4.0], [0, 0.55, 0], 38], { track: true });
  shot(p[0][1], 'river', [[6, 1.7, 9], [-1.5, 0.2, 0], 38], [[4.5, 1.5, 8], [-1.5, 0.2, 0], 36], { track: true });
  shot(p[0][2], 'map', [[81.6, 0, 16.4], 'follow'], null, { mapFollow: [0.0, 0.55] });
  shot(p[0][3], 'night', [[1.9, 0.75, -0.15], 'ots'], [[1.6, 0.62, -0.15], 'ots'], { look: 'mid', fov: 34 });
  // P1 who
  shot(p[1][0], 'space', [[0, 30, 520], [0, 0, 60], 40], [[0, 8, 150], [0, 0, 60], 40]);
  shot(p[1][1], 'day', [[-400.2, 1.05, 7.2], [-400.2, 0.75, 0], 38], [[-400.3, 1.0, 6.4], [-400.3, 0.72, 0], 38]);
  shot(p[1][3], 'map', [[79.2, 34, 21.6], [79.4, 0, 19.9], 42], [[79.3, 26, 21.0], [79.4, 0, 20.0], 42], { mapLL: true });
  shot(p[1][4], 'day', [[-408, 1.6, 10], [-401, 0.6, -1], 40], [[-407, 1.5, 9], [-401, 0.6, -1], 40]);
  shot(p[1][5], 'day', [[-400, 1.0, 12], [-400, 0.9, -10], 40], [[-400, 1.6, 14], [-400, 0.9, -14], 40]);
  // P2 capture
  shot(p[2][0], 'day', [[-4, 1.6, 19], [0, 0.8, 6], 40], [[-3.5, 1.5, 17.5], [0.5, 0.8, 5], 38]);
  shot(p[2][1], 'day', [[7.5, 1.7, 8.5], [1.2, 0.4, 2.2], 42], [[7, 1.6, 8], [1.2, 0.4, 2.2], 40]);
  shot(p[2][2], 'day', [[0.6, 1.0, 1.8], 'collar'], [[0.5, 0.85, 1.5], 'collar']);
  shot(p[2][2] + (PB[3] - p[2][2]) * 0.5, 'day', [[416.8, 1.6, 56.2], [409.6, 0.7, 58.4], 42], [[416.2, 1.5, 56.0], [409.6, 0.7, 57.8], 42]);
  // P3 collar → satellite → map dot → alert
  shot(p[3][0], 'space', [[24, 20, 128], [6, 18, 60], 46], [[30, 24, 122], [6, 18, 60], 46]);
  shot(p[3][1], 'night', [[0.16, 0.0, 0.0], 'ots'], [[0.18, 0.0, -0.02], 'ots'], { look: 'phone', fov: 40 });
  shot(p[3][2], 'day', [[4, 1.6, 22], [0, 1.3, 14.5], 44], [[3.4, 1.6, 21], [0, 1.3, 14.5], 42]);
  // P4 journey
  shot(p[4][0], 'night', [[-3, 1.0, 15], [0, 0.7, 8], 40], [[-2.6, 0.95, 14], [0, 0.7, 9], 38]);
  shot(p[4][1], 'map', [[80.6, 0, 16.0], 'follow'], null, { mapFollow: [0.0, ROUTE_B_KEYS.suryapet / (ROUTE_B.length - 1)], fh: 30 });
  shot(p[4][2], 'map', [[79.9, 0, 16.0], 'follow'], null, { mapFollow: [ROUTE_B_KEYS.suryapet / (ROUTE_B.length - 1), ROUTE_B_KEYS.palnadu / (ROUTE_B.length - 1)], fh: 22, krishna: true });
  shot(p[4][3], 'night', [[19, 1.8, -19], [24, 0.8, 3], 44], [[19.5, 1.7, -17.5], [24, 0.8, 3], 42]);
  // P5 swim back
  shot(p[5][0], 'river', [[-0.5, 9, 2.4], [-0.6, 0, 0.3], 40], [[-0.8, 8, 2.2], [-0.8, 0, 0.3], 40], { track: true });
  shot(p[5][1], 'river', [[8, 2.8, 12], [-0.8, 0.3, 0], 40], [[6.5, 2.4, 10], [-1, 0.3, 0], 40], { track: true });
  shot(p[5][1] + (p[5][2] - p[5][1]) * 0.62, 'river', [[-16, 1.2, -6], [-27, 0.6, -14], 40], [[-17, 1.1, -5], [-28, 0.7, -14], 40]);
  shot(p[5][2], 'map', [[79.1, 0, 15.6], 'follow'], null, { mapFollow: [ROUTE_B_KEYS.nallamala / (ROUTE_B.length - 1), 1], fh: 22, amrabad: true });
  // P6 safety
  shot(p[6][0], 'night', [[8.5, 1.3, 99.5], [1, 0.9, 118], 40], [[8.2, 1.25, 100.2], [1, 0.9, 118], 38]);
  shot(p[6][1], 'night', [[-6, 1.6, 136], [-6, 1.2, 126], 44], [[-6.5, 1.6, 135], [-6, 1.2, 124], 44]);
  shot(p[6][2], 'night', [[-1.5, 1.8, 111.5], [-2.2, 0.9, 119], 42], [[-1.6, 1.75, 112.1], [-2.2, 0.9, 119], 42]);
  shot(p[6][3], 'night', [[-4.6, 1.75, 124], [-10.4, 0.9, 104.9], 50], [[-4.7, 1.7, 123.6], [-10.4, 0.9, 104.9], 48]);
  // P7 + CTA
  shot(p[7][0], 'day', [[786, 0, -6], 'dawn'], null, { sky: 'dawn' });
  shot(p[7][1], 'map', [[79.0, 26, 18.6], [78.85, 0, 16.4], 44], [[79.0, 20, 18.0], [78.85, 0, 16.4], 44], { mapLL: true, where: true });
  shot(p[8][0], 'day', [[792, 0, -8], 'dawn'], null, { sky: 'dawn', cta: true });

  // ---------- per-frame state ----------
  const hide = (...a) => a.forEach((x) => (x.group.visible = false));
  const allPeople = [offA, offB, offC, ...vil, offN, farmer];
  function state(t, sh) {
    hide(tMap, tR, tD, tMom, tN, tDawn, ...allPeople); phone.visible = false; DY.crate.position.set(0, -60, 0); DY.jeep.position.set(0, -60, 0); NT.torch.intensity = 0; NT.torchM.visible = false; DY.crate.userData.door.rotation.y = 0; NT.eyes.forEach((e) => (e.material.opacity = 0));
    DY.daySky.visible = false; DY.dawnSky.visible = sh.sky === 'dawn';
    if (sh.sky === 'dawn') { DY.L.d.color.set(0xffb070); DY.L.d.intensity = 2.2; DY.L.h.intensity = 0.55; DY.L.d.position.set(800 + 140, 40, -20 - 160); DY.L.d.target.position.set(800, 20, -20); }
    else { DY.L.d.color.set(0xfff0d8); DY.L.d.intensity = 2.4; DY.L.h.intensity = 0.5; }
    // ---- river: tiger walking the bank (P0 s0), swimming (P0 s1, P5), climbing out (P5 s1 late)
    let tigerPos = null, dir = V(-1, 0, 0);
    if (t < p[0][1]) { const lt = t; tR.group.visible = true; tR.group.position.set(-34, 0.2, -6 + lt * 1.1); tR.group.rotation.y = 0; tR.pose('walk', lt); }
    else if (t < p[0][2]) { const lt = t - p[0][1]; tR.group.visible = true; tigerPos = V(6 - lt * 1.0, -0.6, -20); tR.group.position.copy(tigerPos); tR.group.rotation.y = -Math.PI / 2; tR.pose('walk', lt, 0.7); }
    if (t >= p[5][0] && t < p[5][2]) {
      const lt = t - p[5][0]; const climb = p[5][1] + (p[5][2] - p[5][1]) * 0.62; tR.group.visible = true;
      if (t < climb) { const X0 = -23 + (climb - p[5][0]) * 1.4; tigerPos = V(X0 - lt * 1.4, -0.6, -20 + Math.min(lt, 6) * 0.6); dir = V(-1, 0, 0.35).normalize(); tR.group.position.copy(tigerPos); tR.group.rotation.y = Math.atan2(dir.x, dir.z); tR.pose('walk', lt, 0.7); }
      else { const u = ramp(t, climb, climb + 2.2); tR.group.position.set(lerp(-24, -29, u), lerp(-0.6, 0.2, sm(u)), -14); tR.group.rotation.y = -Math.PI / 2 - 0.3; tR.pose('walk', t - climb); }
    }
    RV.__tiger = tigerPos; RV.__dir = dir;
    // ---- Tadoba (day, x -400): Explorer standing, mother lying, walking away
    if (t >= p[1][1] && t < p[2][0]) {
      tD.group.visible = true;
      if (t < p[1][3]) { tD.group.position.set(-400, 0, 0); tD.group.rotation.y = -Math.PI / 2; tD.pose('idle', t); }
      else if (t < p[1][5]) { const lt = t - p[1][4]; tMom.group.visible = true; tMom.group.position.set(-402.2, 0, -1.8); tMom.group.rotation.y = 0.9; tMom.pose('Eat', t, 0.6); tD.group.position.set(-400 + Math.max(0, lt - 1.5) * 0.9, 0, 0.2 - Math.max(0, lt - 1.5) * 0.5); tD.group.rotation.y = lt > 1.5 ? 2.1 : 0.4; tD.pose(lt > 1.5 ? 'walk' : 'idle', lt); }
      else { const lt = t - p[1][5]; tD.group.position.set(-400, 0, -1 - lt * 1.2); tD.group.rotation.y = Math.PI; tD.pose('walk', lt); }
    }
    // ---- village (Feb): tiger at the field edge, villagers watching; capture; collar; Papikonda release
    if (t >= p[2][0] && t < p[2][1]) { const lt = t - p[2][0]; tD.group.visible = true; tD.group.position.set(1.5 - lt * 0.4, 0, 3); tD.group.rotation.y = -Math.PI / 2 + 0.3; tD.pose('walk', lt);
      vil.forEach((a, i) => { show(a, i % 2 ? 'f_gestic_listen_nervous_01' : 'm_idle_nervous_01', lt + i); a.group.rotation.y = Math.PI + 0.3; }); }
    if (t >= p[2][1] && t < PB[3]) {
      const lt = t - p[2][1]; const asleep = t > p[2][1] + 1.6; tD.group.visible = true; tD.group.position.set(1, 0, 2); tD.group.rotation.y = -0.6; tD.pose(asleep ? 'lie' : 'idle', lt);
      show(offA, asleep ? 'm_crouch_idle' : 'm_take_picture', lt); offA.group.position.set(asleep ? 2.2 : 5, 0, asleep ? 3.0 : 9); offA.group.rotation.y = asleep ? Math.PI + 0.9 : Math.PI + 0.35;
      show(offB, 'm_idle_look_around_01', lt + 1); offB.group.position.set(4.5, 0, 7.6); offB.group.rotation.y = Math.PI + 0.7;
      if (t >= p[2][2]) { offA.group.position.set(1.7, 0, 3.1); offA.group.rotation.y = Math.PI + 0.7; reach(offA, 'R', boneWorld(offA, 'Bip01_Head').add(V(-0.25, -0.55, -0.45)), 0.8); }
      DY.crate.position.set(-6, 0, 6); DY.jeep.position.set(-10, 0, 10); DY.jeep.rotation.y = 0.4;
      const rel = p[2][2] + (PB[3] - p[2][2]) * 0.5;
      if (t >= rel) { const u = t - rel; DY.crate.position.set(410, DY.hgt(410, 60) + 0.02, 60); DY.crate.rotation.y = Math.PI / 2; DY.crate.userData.door.rotation.y = Math.min(1.6, u * 1.6);
        tD.group.position.set(410, DY.hgt(410, 58) + 0.02, 60 - 1.4 - Math.max(0, u - 0.8) * 0.9); tD.group.rotation.y = Math.PI; tD.pose('walk', u); offA.group.visible = false; offB.group.visible = false; }
    }
    // ---- village alert (P3 s2): officer talking to villagers
    if (t >= p[3][2] && t < PB[4]) { const lt = t - p[3][2]; show(offC, 'm_gestic_talk_excited_01', lt); offC.group.position.set(0.2, 0, 11.5); offC.group.rotation.y = 0.15;
      vil.forEach((a, i) => { show(a, i % 2 ? 'f_gestic_listen_nervous_01' : 'm_gestic_thoughtful_01', lt + i * 0.7); a.group.position.set(-2.6 + i * 1.5, 0, 14.6 + (i % 2) * 0.5); a.group.rotation.y = Math.PI + (i - 1.5) * 0.15; }); }
    // ---- night: officer with phone in the jeep (P0 s3, P3 s1)
    if ((t >= p[0][3] && t < PB[1]) || (t >= p[3][1] && t < p[3][2])) {
      const lt = t - (t < PB[1] ? p[0][3] : p[3][1]); show(offN, 'm_idle_neutral_01', lt); offN.group.position.set(58.6, 0, 126.5); offN.group.rotation.y = Math.PI * 0.82;
      const hp = boneWorld(offN, 'Bip01_Head'); const fw = V(Math.sin(offN.group.rotation.y), 0, Math.cos(offN.group.rotation.y));
      const pp = hp.clone().addScaledVector(fw, 0.32).add(V(0, -0.3, 0)); reach(offN, 'R', pp.clone().add(V(0.03, -0.06, 0)), 1); reach(offN, 'L', pp.clone().add(V(-0.03, -0.07, 0)), 0.8);
      nudge(offN, 'Bip01_Head', V(1, 0, 0).applyAxisAngle(V(0, 1, 0), offN.group.rotation.y), 0.35);
      phone.visible = true; phone.position.copy(pp); phone.lookAt(hp); phoneGlow.intensity = 1.2; drawPhone(t < PB[1] ? 0.85 + lt * 0.01 : clamp(0.2 + lt * 0.12));
    }
    // ---- night: tiger walking (P4 s0), highway crossing (P4 s3)
    if (t >= p[4][0] && t < p[4][1]) { const lt = t - p[4][0]; tN.group.visible = true; tN.group.position.set(0, 0, 6 + lt * 0.9); tN.group.rotation.y = 0.15; tN.pose('walk', lt); }
    if (t >= p[4][3] && t < PB[5]) { const lt = t - p[4][3]; tN.group.visible = true; tN.group.position.set(23, 0, -9 + lt * 1.5); tN.group.rotation.y = 0; tN.pose('walk', lt); }
    // ---- night: cattle shed, tiger in the field, farmer
    if (t >= p[6][0] && t < PB[7]) { cows.forEach((c, i) => { c.group.visible = true; c.pose('idle', t + i); }); }
    if (t >= p[6][0] && t < p[6][1]) { const lt = t - p[6][0]; tN.group.visible = true; tN.group.position.set(5.5 - lt * 0.2, 0, 105 + lt * 0.4); tN.group.rotation.y = -0.35; tN.pose(lt < 1 ? 'idle' : 'walk', lt, 0.5);
      const hd = tN.group.position.clone().add(V(Math.sin(tN.group.rotation.y) * 1.2, 0.95, Math.cos(tN.group.rotation.y) * 1.2)); NT.eyes.forEach((e, i) => { e.position.copy(hd).add(V((i ? 0.08 : -0.08), 0, 0)); e.material.opacity = 0.9; }); }
    if (t >= p[6][1] && t < p[6][2]) { const lt = t - p[6][1]; const stop = 2.2; const walking = lt < stop; const back = lt > stop + 1.2;
      farmer.group.visible = true; farmer.group.position.set(-6, 0, 126 - Math.min(lt, stop) * 1.0 + (back ? (lt - stop - 1.2) * 1.0 : 0)); farmer.group.rotation.y = back ? 0 : Math.PI; show(farmer, walking || back ? 'm_walk_neutral_01' : 'm_idle_look_around_01', lt);
      const hp = boneWorld(farmer, 'Bip01_R_Hand'); NT.torch.position.copy(hp); NT.torchT.position.copy(hp).add(V(0, -1.2, back ? 6 : -6)); NT.torch.intensity = 60; NT.torchM.visible = true; NT.torchM.position.copy(hp); NT.torchM.lookAt(NT.torchT.position); }
    if (t >= p[6][2] && t < p[6][3]) { const lt = t - p[6][2]; show(farmer, 'm_work_mid', lt); farmer.group.position.set(-2.6, 0, 118.2); farmer.group.rotation.y = 0.2; }
    if (t >= p[6][3] && t < PB[7]) { const lt = t - p[6][3]; farmer.group.visible = true; farmer.group.position.set(-6 + Math.min(lt, 1.2) * 0.4 * 0, 0, 120 + Math.min(lt, 1.2) * 0.7); farmer.group.rotation.y = Math.PI + 0.3; show(farmer, 'm_idle_nervous_01', lt);
      { const ry = farmer.group.rotation.y, fw = V(Math.sin(ry), 0, Math.cos(ry)), rt = V(-Math.cos(ry), 0, Math.sin(ry)); // phone to the right ear, elbow down and out
        reach(farmer, 'R', boneWorld(farmer, 'Bip01_Head').addScaledVector(rt, 0.11).addScaledVector(fw, 0.04).add(V(0, -0.03, 0)), ramp(t, p[6][3] + 1.2, p[6][3] + 1.8), 10, V(0, -1, 0).addScaledVector(rt, 0.7).addScaledVector(fw, 0.2)); }
      tN.group.visible = true; tN.group.position.set(-10, 0, 96); tN.group.rotation.y = 0.2; tN.pose('idle', lt);
      const hd = tN.group.position.clone().add(V(Math.sin(0.2) * 1.2, 0.95, Math.cos(0.2) * 1.2)); NT.eyes.forEach((e, i) => { e.position.copy(hd).add(V((i ? 0.08 : -0.08), 0, 0)); e.material.opacity = 0.9; });
      if (t > p[6][3] + 1.2) { phone.visible = true; phone.position.copy(boneWorld(farmer, 'Bip01_R_Hand')); phone.lookAt(boneWorld(farmer, 'Bip01_Head')); phoneGlow.intensity = 0.6; } }
    // ---- dawn hill
    if (t >= p[7][0] && t < p[7][1] || t >= p[8][0]) { tDawn.group.visible = true; const rt = DY.rockTop; tDawn.group.position.copy(rt); tDawn.group.rotation.y = -2.4; tDawn.pose('idle', t); }
    for (const a of [tR, tD, tN, tDawn]) { fixCollar(a); if (a.collar) a.collar.visible = t >= p[2][2]; }
    // ---- map: fills, route, krishna, amrabad
    const nB = ROUTE_B.length - 1;
    M.fills['Maharashtra'].opacity = 0.2 * win(t, p[1][3], p[1][4] + 0.4);
    M.fills['Telangana'].opacity = 0.28 * win(t, p[5][2] + 0.4, PB[6] + 0.5);
    M.fills['Andhra Pradesh'].opacity = 0.18 * win(t, p[4][1], p[4][3]);
    M.krM.opacity = 0.9 * win(t, p[4][2] + 0.3, p[4][3]) + 0.9 * win(t, p[5][2], p[5][2] + 1.5);
    M.ring.material.opacity = win(t, p[5][2] + 1.0, PB[6] + 0.3) + win(t, p[7][1], END); M.ringFill.material.opacity = 0.18 * (win(t, p[5][2] + 1.0, PB[6] + 0.3) + win(t, p[7][1], END));
    M.rA.material.opacity = 0.55 - 0.37 * ramp(t, PB[3], PB[4]);
    M.setRoute(M.rA, t < p[1][5] ? 0 : t < p[2][0] ? ramp(t, p[1][5], p[2][0]) : 1);
    let uB = 0; if (sh.mapFollow) uB = lerp(sh.mapFollow[0], sh.mapFollow[1], sm(ramp(t, sh.t0 + 0.2, sh.t0 + (sh.dur || 3) * 0.85))); else if (t > p[5][2]) uB = 1; else if (t > p[4][2]) uB = ROUTE_B_KEYS.palnadu / nB;
    if (t < p[0][2]) uB = 0; if (t >= p[0][2] && t < PB[1]) uB = lerp(0, 0.55, sm(ramp(t, p[0][2] + 0.2, p[0][3])));
    M.setRoute(M.rB, uB); M.__uB = uB; const hp = M.headAt(M.rB, Math.max(0.001, uB), uB > 0.002 ? 1 : 0);
    M.pulse.position.copy(hp).y = 0.2; const pk = (t * 0.9) % 1; M.pulse.scale.setScalar(1 + pk * 3.5); M.pulse.material.opacity = (sh.where ? 1 : uB > 0.002 ? 0.6 : 0) * (1 - pk);
    if (sh.where) { const a = ll(...PLACES.amrabad, 0.3); M.pulse.position.copy(a); M.head.position.copy(a); }
    if (sh.sc === 'map' && uB > 0.002) { const cv = M.rB.userData.curve; const uu = sh.where ? 1 : clamp(uB); const tp = cv.getPointAt(Math.min(uu, 0.999)), tg = cv.getTangentAt(Math.min(uu, 0.999));
      tMap.group.visible = true; tMap.group.position.set(tp.x, 0.05, tp.z); tMap.group.rotation.y = Math.atan2(tg.x, tg.z); tMap.pose(sh.where ? 'idle' : 'walk', t, 1.4); }
    return { tigerPos, dir };
  }

  // ---------- HUD ----------
  function label(ctx, text, pnt, a, dx = 0, dy = -70, size = 46) {
    if (a <= 0.01) return; const [x, y, z] = project(pnt, cam); if (z > 1) return;
    ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y + dy + 30); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); ctx.restore();
    pill(ctx, text, x + dx, y + dy, a, { size });
  }
  const mapLabel = (ctx, txt, key, a, dx = 0, dy = -70, size = 42) => label(ctx, txt, ll(...PLACES[key], 0.4), a, dx, dy, size);
  function hud(ctx, t) {
    const nB = ROUTE_B.length - 1;
    // P0
    { const a = win(t, 0.4, p[0][1]); if (a > 0) { const n = Math.round(700 * sm(ramp(t, 0.4, 2.6))); bigStat(ctx, `${n}+`, 'కిలోమీటర్లు', W / 2, H * 0.2, a); } }
    pill(ctx, 'కృష్ణా నది · రాత్రి', W / 2, H * 0.16, win(t, p[0][1] + 0.3, p[0][2]));
    pill(ctx, '[ప్రతి అడుగు] · GPS', W / 2, H * 0.16, win(t, p[0][2] + 0.3, p[0][3]));
    iconQ(ctx, W * 0.74, H * 0.3, 170, win(t, p[0][3] + 0.1, PB[1]));
    // P1
    pill(ctx, '[ఎక్స్‌ప్లోరర్]', W / 2, H * 0.17, win(t, p[1][1] + 0.1, p[1][3]), { size: 70 });
    pill(ctx, 'యువ మగ పులి', W / 2, H * 0.25, win(t, p[1][2], p[1][3]));
    mapLabel(ctx, 'మహారాష్ట్ర', 'tadoba', win(t, p[1][3] + 0.2, p[1][4]), -150, -260);
    mapLabel(ctx, 'తడోబా [(అంచనా)]', 'tadoba', win(t, p[1][3] + 0.8, p[1][4]), 80, -110);
    pill(ctx, 'అమ్మ దగ్గర ఉండవు', W / 2, H * 0.17, win(t, p[1][4] + 0.8, p[1][5]));
    pill(ctx, '[సొంత అడవి] · జంట', W / 2, H * 0.17, win(t, p[1][5] + 0.3, PB[2]));
    // P2
    pill(ctx, '[ఫిబ్రవరి] · రాజమండ్రి దగ్గర', W / 2, H * 0.17, win(t, p[2][0] + 0.2, p[2][1]));
    { const a = win(t, p[2][1] + 0.2, p[2][2]); if (a > 0) { const d = 1 + Math.floor(5 * sm(ramp(t, p[2][1] + 0.3, p[2][2] - 0.6))); bigStat(ctx, `${d}`, 'రోజుల ఆపరేషన్', W / 2, H * 0.2, a); } }
    pill(ctx, '[1.5 కిలోల] GPS కాలర్', W / 2, H * 0.17, win(t, p[2][2] + 0.2, p[2][2] + (PB[3] - p[2][2]) * 0.5));
    pill(ctx, 'పాపికొండల అడవి', W / 2, H * 0.17, win(t, p[2][2] + (PB[3] - p[2][2]) * 0.5 + 0.2, PB[3]));
    // P3: beam collar -> satellite -> back
    { const a = win(t, p[3][0] + 0.2, p[3][1]); if (a > 0) { const g = V(0, 0, SP.R + 0.3), s2 = SP.sat.position; const A = project(g, cam), B = project(s2, cam); const u = (t - p[3][0]) % 1.6 / 1.6;
      const ang = Math.atan2(B[1] - A[1], B[0] - A[0]), D = Math.hypot(B[0] - A[0], B[1] - A[1]); ctx.save(); ctx.lineCap = 'round';
      for (let k = 0; k < 4; k++) { const q = ((t - p[3][0]) * 0.8 + k / 4) % 1; ctx.globalAlpha = a * (1 - q) ; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9 - q * 4; ctx.beginPath(); ctx.arc(A[0], A[1], 30 + q * D, ang - 0.3, ang + 0.3); ctx.stroke(); }
      ctx.globalAlpha = a; ctx.fillStyle = '#e8261c'; ctx.beginPath(); ctx.arc(A[0], A[1], 13, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
      pill(ctx, 'కాలర్ → [శాటిలైట్]', W / 2, H * 0.17, a); } }
    pill(ctx, 'మ్యాప్ మీద [ఒక చుక్క]', W / 2, H * 0.15, win(t, p[3][1] + 0.2, p[3][2]));
    pill(ctx, 'ఊరి వాళ్ళకి [అలర్ట్]', W / 2, H * 0.17, win(t, p[3][2] + 0.2, PB[4]));
    // P4
    pill(ctx, 'ఆగలేదు', W / 2, H * 0.17, win(t, p[4][0] + 0.2, p[4][1]));
    { const u = M.__uB * nB; mapLabel(ctx, 'పాపికొండలు', 'papi', win(t, p[4][1], p[4][1] + 1.6), 0, -90);
      mapLabel(ctx, 'ఏలూరు', 'eluru', win(t, p[4][1] + 0.6, p[4][2]) * (u > 2 ? 1 : 0), 60, -110);
      mapLabel(ctx, 'ఎన్టీఆర్ జిల్లా', 'mylavaram', win(t, p[4][1] + 1.2, p[4][2]) * (u > 4 ? 1 : 0), 40, 130);
      mapLabel(ctx, 'సూర్యాపేట', 'suryapet', win(t, p[4][1] + 1.6, p[4][3]) * (u > 6.5 ? 1 : 0), -40, -120);
      mapLabel(ctx, 'కృష్ణా నది', 'palnadu', win(t, p[4][2] + 0.3, p[4][3]), 160, 60);
      mapLabel(ctx, 'పల్నాడు', 'macherla', win(t, p[4][2] + 1.2, p[4][3]) * (u > 8.5 ? 1 : 0), -60, 140); }
    pill(ctx, '[డిసెంబర్ 3]', W / 2, H * 0.14, win(t, p[4][2] + 0.2, p[4][3]));
    pill(ctx, '[2] హైవేలు దాటి · నల్లమల', W / 2, H * 0.17, win(t, p[4][3] + 0.2, PB[5]));
    // P5
    pill(ctx, 'పులులు [మంచి ఈతగాళ్ళు]', W / 2, H * 0.17, win(t, p[5][0] + 0.2, p[5][1]));
    pill(ctx, '[డిసెంబర్ 14] · తెల్లవారుజామున 2–3', W / 2, H * 0.16, win(t, p[5][1] + 0.2, p[5][2]), { size: 48 });
    mapLabel(ctx, 'తెలంగాణ', 'yeleswaram', win(t, p[5][2] + 0.5, PB[6]), -120, -200);
    mapLabel(ctx, '[అమ్రాబాద్] టైగర్ రిజర్వ్', 'amrabad', win(t, p[5][2] + 1.2, PB[6]), 0, 170, 40);
    // P6
    pill(ctx, 'పశువుల్ని వేటాడింది', W / 2, H * 0.17, win(t, p[6][0] + 0.2, p[6][1]));
    pill(ctx, 'రాత్రి [ఒంటరిగా] వెళ్ళకండి', W / 2, H * 0.17, win(t, p[6][1] + 0.2, p[6][2]));
    pill(ctx, 'పశువుల్ని [పాకలో] కట్టేయండి', W / 2, H * 0.17, win(t, p[6][2] + 0.2, p[6][3]));
    pill(ctx, 'వెంటనే [అటవీ శాఖకి] చెప్పండి', W / 2, H * 0.17, win(t, p[6][3] + 0.6, PB[7]));
    // P7
    pill(ctx, 'తనకంటూ [ఒక అడవి]', W / 2, H * 0.17, win(t, p[7][0] + 0.4, p[7][1]));
    { const a = win(t, p[7][1] + 0.3, PB[8]); if (a > 0) { const c = project(ll(...PLACES.amrabad, 0.3), cam); ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(255,210,63,0.9)'; ctx.lineWidth = 7; ctx.setLineDash([20, 16]); ctx.lineDashOffset = -t * 80;
      for (const [dx, dy] of [[-260, -260], [240, -320], [60, 330]]) { ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.quadraticCurveTo(c[0] + dx * 0.2, c[1] + dy * 0.7, c[0] + dx, c[1] + dy); ctx.stroke(); }
      ctx.restore(); for (const [dx, dy] of [[-260, -260], [240, -320], [60, 330]]) iconQ(ctx, c[0] + dx, c[1] + dy, 110, a); } }
  }

  return {
    END,
    update(t) {
      let k = 0; while (k < S.length - 1 && t >= S[k + 1].t0) k++;
      const sh = S[k]; const lt = t - sh.t0; const dur = (k < S.length - 1 ? S[k + 1].t0 : END) - sh.t0; sh.dur = dur;
      const st = state(t, sh);
      let u = clamp(lt / dur); u = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
      if (sh.a[1] === 'follow') { // map: camera follows the route head from above at an angle
        const hp = M.rB.userData.curve.getPointAt(clamp(Math.max(0.001, M.__uB))); const fh = sh.fh || 26;
        cam.position.set(hp.x + 2, fh, hp.z + fh * 0.62); cam.lookAt(hp.x, 0, hp.z - 2); cam.fov = 44; cam.updateProjectionMatrix();
      } else if (sh.a[1] === 'ots') { // over the officer's right shoulder onto the phone screen: [back, right, up]
        // offsets relative to the officer's head: [forward, his right, up]
        const [fd, rt, up] = sh.a[0].map((v, i) => lerp(v, sh.b[0][i], u)); const ry = offN.group.rotation.y; const hp = boneWorld(offN, 'Bip01_Head');
        const fw = V(Math.sin(ry), 0, Math.cos(ry)), rv = V(Math.cos(ry), 0, -Math.sin(ry));
        cam.position.copy(hp).addScaledVector(fw, fd).addScaledVector(rv, -rt).add(V(0, up, 0));
        cam.lookAt(sh.look === 'phone' ? phone.position : hp.clone().lerp(phone.position, 0.5)); cam.fov = sh.fov || 38; cam.updateProjectionMatrix();
      } else if (sh.a[1] === 'collar') { // close on the collar of the Explorer
        const c = new THREE.Vector3(); tD.collar.getWorldPosition(c); const o = V(...sh.a[0]).lerp(V(...sh.b[0]), u);
        const ry = tD.group.rotation.y, fw = V(Math.sin(ry), 0, Math.cos(ry)), rv = V(Math.cos(ry), 0, -Math.sin(ry)); // o = [right, up, forward] in the tiger's frame
        cam.position.copy(c).addScaledVector(rv, o.x).add(V(0, o.y, 0)).addScaledVector(fw, o.z); cam.lookAt(c); cam.fov = 36; cam.updateProjectionMatrix();
      } else if (sh.a[1] === 'dawn') {
        const rt = DY.rockTop; const ang = -0.9 + u * 0.35; const pos = V(rt.x + Math.sin(ang) * 9.5, rt.y + 1.5, rt.z + Math.cos(ang) * 9.5);
        cam.position.copy(pos); cam.lookAt(rt.x, rt.y + 0.9, rt.z); cam.fov = sh.cta ? 46 : 40; cam.updateProjectionMatrix();
      } else {
        const a = sh.a, b = sh.b; const conv = (v) => (sh.mapLL ? ll(v[0], v[2], v[1]) : V(...v));
        const pa = conv(a[0]), pb = conv(b[0]), la = conv(a[1]), lb = conv(b[1]);
        const tp = st.tigerPos || (tR.group.visible ? tR.group.position : null);
        if (sh.track && tp) { const o = V(tp.x, tp === st.tigerPos ? 0 : tp.y, tp.z); pa.add(o); pb.add(o); la.add(o); lb.add(o); }
        cam.position.lerpVectors(pa, pb, u); cam.lookAt(la.lerp(lb, u)); const f = lerp(a[2], b[2], u); if (Math.abs(cam.fov - f) > 1e-3) { cam.fov = f; cam.updateProjectionMatrix(); }
      }
      if (sh.sc === 'river') RV.update(t, cam, st.tigerPos, st.dir);
      if (false) { tR.group.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(tR.group); console.warn('DBG', t.toFixed(2), tR.group.visible, JSON.stringify(bb.min), JSON.stringify(bb.max), JSON.stringify(project(st.tigerPos, cam))); }
      if (sh.sc === 'day') { const tg = cam.position.clone(); DY.L.d.target.position.set(tg.x, 0, tg.z - 5); if (sh.sky !== 'dawn') DY.L.d.position.set(tg.x - 60, 70, tg.z + 50); }
      if (sh.sc === 'night') { NT.moonL.target.position.set(cam.position.x, 0, cam.position.z - 10); NT.moonL.position.set(cam.position.x - 60, 80, cam.position.z - 40); }
      if (sh.sc === 'space') { SP.sat.rotation.y = t * 0.2; }
      return { scene: SC[sh.sc], cam };
    },
    hud,
    thumb() { const t = p[5][1] + 1.2; state(t, S.find((x) => x.t0 === p[5][1])); cam.position.set(-3, 0.5, -12); cam.lookAt(-6, 0.2, -19); cam.fov = 40; cam.updateProjectionMatrix(); RV.update(t, cam, V(4 - 1.2 * 1.4 - (p[5][1] - p[5][0]) * 1.4, -0.6, -16), V(-1, 0, 0.35).normalize()); return { scene: RV.scene, cam }; },
  };
}
