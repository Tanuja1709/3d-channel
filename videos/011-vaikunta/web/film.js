// Timeline for 011 Vaikunta Ekadasi. Main world = Tirumala; studio = hundi / laddu / annaprasadam / bag / phone / home.
import { THREE, W, H, FONT, clamp, lerp, ease, newScene, newCam, project, makeSky, rng, box, std, gold, flicker } from './lib.js';
import { win, pill } from './hud.js';
import { buildWorld, buildStudio, crowd, QC, PK, setRealCrowd, lodCrowds } from './world.js';
import { actor, nudge, reach, boneWorld, bakePose } from '/lib3d/people.js';
// crowd look-alikes: every adult/child avatar except the hero (red henley) and the guard
const CROWD_M = ['Male_Adult_02', 'Male_Adult_03', 'Male_Adult_04', 'Male_Adult_09', 'Male_Adult_15', 'Gardener_Male_01', 'Male_Child_01'];
const CROWD_F = ['Female_Adult_05', 'Female_Adult_06', 'Female_Adult_07', 'Female_Adult_08', 'Female_Adult_11', 'Female_Adult_13', 'Female_Child_01'];
function bakeCrowds() {
  const all = [...CROWD_M.map((d) => [d, 'm']), ...CROWD_F.map((d) => [d, 'f'])]; let tris = 0;
  const K = (fn) => all.map(([d, g], j) => { const b = fn(d, g, j); tris += b.tris; return b; });
  const kinds = {
    stand: K((d, g, j) => bakePose(d, [[g === 'f' ? 'f_idle_neutral_01' : (j % 2 ? 'm_idle_look_around_01' : 'm_idle_neutral_01'), 0.6 + j * 0.37]])),
    walk: K((d, g, j) => bakePose(d, [[g === 'f' ? 'f_walk_neutral_01' : 'm_walk_neutral_01', 0.15 + j * 0.13]])),
    sit: K((d, g, j) => bakePose(d, [[g === 'f' ? 'f_sit_chair_idle_neutral_01' : 'm_sit_chair_idle_neutral_01', 0.5 + j * 0.3]], { floorSit: true })),
  };
  console.log('crowd bake tris/avatar avg', Math.round(tris / (all.length * 3)));
  setRealCrowd(kinds);
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ramp = (t, a, b) => ease(clamp((t - a) / (b - a)));

export function buildFilm(beats, words) {
  const s = beats.s; const END = beats.end + 0.25;
  const PB = s.map((p) => p[0]).concat([END]);
  const scene = newScene({ env: 0.35, fog: [0xdfe8f0, 260, 1000] }); const cam = newCam(44);
  bakeCrowds(); const Wd = buildWorld(scene); const St = buildStudio();
  const daySky = Wd.sky; const clouds = []; scene.traverse((o) => { if (o.isSprite) clouds.push(o); });
  const dawnSky = makeSky(scene, { top: 0x2c3f7a, mid: 0xf2a774, bottom: 0xffd9b0, clouds: 0, seed: 5 }); dawnSky.visible = false;
  const nightSky = makeSky(scene, { top: 0x060b22, mid: 0x1a2550, bottom: 0x3a3060, clouds: 0, seed: 6 }); nightSky.visible = false;

  // ---------- crowds ----------
  const R = rng(31);
  const street = crowd(2600, { seed: 2 }); scene.add(street.group);
  { let i = 0;
    const line = (x0, z0, x1, z1, n, wdt = 3) => { for (let k = 0; k < n && i < street.n; k++) { const u = k / n; const x = lerp(x0, x1, u) + (R() - 0.5) * wdt, z = lerp(z0, z1, u) + (R() - 0.5) * wdt; street.set(i++, x, 0.14, z, Math.atan2(x1 - x0, z1 - z0) + (R() - 0.5) * 1.2); } };
    line(-58, 60, 58, 60, 380, 9); line(-58, 72, 58, 72, 260, 5); line(-46, -60, -46, 60, 330, 9); line(46, -60, 46, 60, 330, 9); line(-58, -66, 58, -66, 300, 9);
    line(58, -66, 104, -112, 200, 4); line(104, -112, 104, -232, 260, 4); line(0, 75, 0, 200, 260, 6);
    line(-20, 40, 20, 40, 120, 10);
    for (; i < street.n; i++) street.hide(i); street.done(); }
  const path = crowd(110, { seed: 4, walk: true }); scene.add(path.group);
  const corr = crowd(140, { seed: 5, walk: true }); scene.add(corr.group);
  const qcC = crowd(12 * 64, { seed: 7, seated: true }); scene.add(qcC.group);
  const qcSeats = []; for (let row = 0; row < 2; row++) for (let col = 0; col < QC.cols; col++) { const c = Wd.qc.cell(col, row); const pts = [];
    for (let k = 0; k < 64; k++) pts.push([c.x + 1.0 + (k % 16) * 0.88 + (R() - 0.5) * 0.2, c.z + 0.9 + Math.floor(k / 16) * 2.5 + (R() - 0.5) * 0.3 + (row === 0 ? 0.9 : 0.2), R() * 0.6 - 0.3 + (row === 0 ? 0 : Math.PI)]);
    qcSeats.push({ col, row, pts }); }
  const rope = crowd(170, { seed: 9, walk: true }); scene.add(rope.group);
  const pkC = crowd(420, { seed: 12, seated: true }); scene.add(pkC.group);
  { let i = 0; for (const side of [0, 1, 2, 3]) for (let k = 0; k < 105; k++) { const along = -20 + k * 0.38, step = (k * 7) % 3; const off = PK.hs + 0.6 - step; const y = PK.depth - (PK.hs + 0.6 - off - 0.5) * 0.46 - 0.05;
    const [x, z, ry] = side === 0 ? [along, -off, 0] : side === 1 ? [along, off, Math.PI] : side === 2 ? [-off, along, Math.PI / 2] : [off, along, -Math.PI / 2];
    pkC.set(i++, PK.x + x, Math.max(0.8, y), PK.z + z, ry); } pkC.done(); }
  const loc = crowd(60, { seed: 14, walk: true }); scene.add(loc.group);
  const ropes = new THREE.Group(); scene.add(ropes);
  for (const dz of [-1.3, 1.3]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 44, 6), std(0xd6c28a)); r.rotation.z = Math.PI / 2; r.position.set(22, 1.0, dz); ropes.add(r); }

  // ---------- people ----------
  const P = (dir, x, y, z, ry, sc) => { const a = actor(dir); a.group.position.set(x, y, z); a.group.rotation.y = ry; if (sc) a.group.scale.setScalar(sc); scene.add(a.group); a.group.visible = false; return a; };
  const hero = P('Male_Adult_06', 12.5, 0.14, 78.5, Math.PI);
  const C0 = Wd.qc.cell(0, 1); // compartment for close shots: x 130..146, z -136..-124
  const BY = 0.3; // compartment floor
  const mom = P('Female_Adult_05', 141.7, BY, -131.6, Math.PI + 0.25);
  const baby = P('Male_Child_01', 0, 0, 0, 0, 0.55);
  const gpa = P('Male_Adult_03', 143.0, BY, -131.9, Math.PI - 0.35);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.05, 8), std(0x5a3a1e)); scene.add(stick); stick.visible = false;
  const seat = [['Male_Adult_15', 135.3, -130.2], ['Female_Adult_08', 136.6, -130.2], ['Female_Adult_13', 137.9, -130.2], ['Male_Adult_09', 139.3, -130.2], ['Female_Adult_08', 135.2, -127.9], ['Male_Adult_04', 137.3, -127.9], ['Male_Adult_02', 139.2, -127.9], ['Female_Adult_13', 141.0, -127.9]]
    .map(([d, x, z]) => P(d, x, BY + 0.06, z + 0.1, Math.PI));
  const staff = P('Male_Adult_02', 135.6, BY, -132.4, 0.25);
  const cupM = std(0xf2f2f2, { roughness: 0.4 }); const cups = []; for (let i = 0; i < 2; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.11, 12), cupM); scene.add(c); c.visible = false; cups.push(c); }
  const guard = P('Security_Male_01', 128.6, BY, -138.0, -Math.PI / 2);
  const pilgrim = P('Male_Adult_06', 125.4, 0.14, -137.6, Math.PI / 2);
  const walkers = [P('Male_Adult_06', 0, 0.14, 0, -Math.PI / 2), P('Female_Adult_05', 0, 0.14, 0, -Math.PI / 2), P('Male_Child_01', 0, 0.14, 0, -Math.PI / 2, 0.78), P('Male_Adult_03', 0, 0.14, 0, -Math.PI / 2)];
  const gpa2 = P('Male_Adult_03', 0, 0.14, -30, 0);
  const locP = [P('Male_Adult_06', 186.5, 0.1, 131, Math.PI), P('Female_Adult_13', 184.6, 0.1, 131.6, Math.PI)];
  // studio people
  const SP = (dir, x, y, z, ry) => { const a = actor(dir); a.group.position.set(x, y, z); a.group.rotation.y = ry; St.scene.add(a.group); a.group.visible = false; return a; };
  const hHero = SP('Male_Adult_06', 1.25, 0, 0.85, -2.1);
  const server = SP('Male_Adult_02', 70 - 6, 0.1, -12.2, -Math.PI / 2);
  const homeHero = SP('Male_Adult_06', 174.4, 0.47, -2.7, 0);
  const people = [hero, mom, baby, gpa, ...seat, staff, guard, pilgrim, ...walkers, gpa2, ...locP];
  const sPeople = [hHero, server, homeHero];
  // child bind height fix (adult clips carry adult hip height)

  // ---------- studio props ----------
  const ticketC = document.createElement('canvas'); ticketC.width = 800; ticketC.height = 400;
  { const g = ticketC.getContext('2d'); g.fillStyle = '#fff3d6'; g.fillRect(0, 0, 800, 400); g.fillStyle = '#c0392b'; g.fillRect(0, 0, 800, 90); g.fillStyle = '#fff'; g.font = `bold 54px ${FONT}`; g.textAlign = 'center'; g.fillText('ప్రత్యేక ప్రవేశ దర్శనం', 400, 64);
    g.fillStyle = '#3a1d00'; g.font = `bold 150px ${FONT}`; g.fillText('₹300', 400, 260); g.font = `bold 48px ${FONT}`; g.fillText('DEC 20 · 21', 400, 350);
    g.setLineDash([14, 12]); g.strokeStyle = '#c0392b'; g.lineWidth = 6; g.strokeRect(14, 104, 772, 282); }
  const tt = new THREE.CanvasTexture(ticketC); tt.colorSpace = THREE.SRGBColorSpace;
  const ticket = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.7 })); ticket.position.set(146, 3, 0); St.scene.add(ticket);
  const xM = std(0xe0262b, { roughness: 0.5 }); const xg = new THREE.Group(); for (const r of [0.7, -0.7]) { const b = box(3.0, 0.32, 0.12, xM); b.rotation.z = r; xg.add(b); } xg.position.set(146, 3, 0.2); St.scene.add(xg);
  function screen(mode) {
    const g = St.phone.scv.getContext('2d'); g.fillStyle = '#fbf7ef'; g.fillRect(0, 0, 540, 1080);
    g.fillStyle = '#b5481f'; g.fillRect(0, 0, 540, 170); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `bold 46px ${FONT}`;
    if (mode === 'edip') {
      g.fillText('లక్కీ డిప్ ఫలితం', 270, 110);
      g.fillStyle = '#3a1d00'; g.font = `bold 40px ${FONT}`; g.fillText('వైకుంఠ ద్వార దర్శనం', 270, 280);
      g.fillStyle = '#2eaa4f'; g.beginPath(); g.arc(270, 470, 120, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(215, 470); g.lineTo(255, 515); g.lineTo(330, 425); g.stroke();
      g.fillStyle = '#2eaa4f'; g.font = `bold 58px ${FONT}`; g.fillText('టోకెన్ వచ్చింది', 270, 700);
      g.fillStyle = '#3a1d00'; g.font = `bold 52px "Segoe UI",Arial`; g.fillText('DEC 20', 270, 800);
    } else {
      g.fillText('TTD', 270, 110);
      g.fillStyle = '#3a1d00'; g.font = `bold 44px ${FONT}`; g.fillText('లేటెస్ట్ అప్డేట్స్', 270, 270);
      const rows = ['వైకుంఠ ద్వార దర్శనం', 'దర్శనం టైమింగ్స్', 'క్యూ లైన్ స్టేటస్']; rows.forEach((r, i) => { g.fillStyle = '#efe4cf'; g.fillRect(40, 340 + i * 190, 460, 150); g.fillStyle = '#b5481f'; g.fillRect(40, 340 + i * 190, 14, 150); g.fillStyle = '#3a1d00'; g.font = `bold 38px ${FONT}`; g.textAlign = 'left'; g.fillText(r, 80, 428 + i * 190); g.textAlign = 'center'; });
    }
    St.phone.sct.needsUpdate = true;
  }
  let scrMode = '';

  // ---------- shots ----------
  const S = [];
  const shot = (t0, a, b, o = {}) => S.push({ t0, a, b: b || a, st: false, ...o });
  const sts = (t0, a, b, o = {}) => shot(t0, a, b, { st: true, ...o });
  const p = s;
  // P0
  shot(0, [[0, 2.2, -32.5], [0, 3.6, -22], 50], [[0, 2.1, -29.0], [0, 3.4, -22], 50], { sky: 'night' });
  shot(p[0][1], [[125, 95, 200], [0, 4, 10], 42], [[100, 78, 165], [0, 4, 0], 42]);
  shot(p[0][2], [[13.5, 1.75, 81.4], [10.6, 3.2, 56], 46], [[13.4, 1.72, 81.0], [10.2, 3.6, 56], 46]);
  // P1
  shot(p[1][0], [[0, 42, 150], [0, 15, 50], 44], [[0, 24, 100], [0, 14, 50], 44]);
  shot(p[1][1], [[0.01, 76, 8], [0, 0, 0], 40], [[0.01, 62, 6], [0, 0, 0], 40]);
  shot(p[1][2], [[-11.6, 1.9, -12.5], [-8.4, 1.3, -2], 48], [[-11.4, 1.9, -11.0], [-8.4, 1.3, 0], 48]);
  shot(p[1][3], [[-62, 34, -84], [0, 8, 0], 44], [[-52, 30, -72], [0, 10, 0], 44]);
  shot(p[1][4], [[0, 26, 112], [0, 42, 0], 52], [[0, 22, 96], [0, 32, 0], 52], { sky: 'dawn' });
  shot(p[1][5], [[92, 70, 122], [0, 4, 0], 44], [[80, 62, 108], [0, 4, 0], 44]);
  // P2
  sts(p[2][0], [[140, 3.9, 9.4], [140, 3.9, 0], 38], [[140, 3.8, 8.6], [140, 3.8, 0], 38]);
  sts(p[2][1], [[146, 3.6, 8.2], [146, 3.5, 0], 40], [[146, 3.5, 7.4], [146, 3.4, 0], 40]);
  shot(p[2][2], [[123.2, 1.7, -134.9], [127.6, 1.45, -138.0], 46], [[123.5, 1.7, -135.3], [127.6, 1.45, -138.0], 46]);
  // P3
  shot(p[3][0], [[-18, 6.5, 92], [-36, 4.5, 66], 46], [[-12, 6.5, 90], [-26, 4.5, 66], 46]);
  shot(p[3][1], [[PK.x + 22, 15, PK.z + 33], [PK.x, 1.5, PK.z + 7], 44], [[PK.x + 19, 13, PK.z + 29], [PK.x, 1.2, PK.z + 7], 44], { sky: 'dawn' });
  // P4
  shot(p[4][0], [[110, 22, -100], [130, 1, -138], 46], [[112, 18, -108], [130, 1, -138], 46]);
  shot(p[4][1], [[129.0, 1.8, -138.6], [150, 1.4, -138], 50], [[131.0, 1.8, -138.6], [152, 1.4, -138], 50]);
  shot(p[4][2], [[178, 62, -96], [178, 0, -138], 44], [[178, 56, -102], [178, 0, -138], 44]);
  shot(p[4][3], [[178.01, 92, -138], [178, 0, -138], 40], [[178.01, 84, -138], [178, 0, -138], 40]);
  // P5
  shot(p[5][0], [[139.8, 1.6, -135.2], [137.6, 1.45, -131.5], 48], [[139.6, 1.6, -134.9], [137.6, 1.45, -131.5], 48], { closeC: true });
  shot(p[5][1], [[124, 50, -100], [174, 0, -140], 44], [[128, 46, -104], [174, 0, -140], 44]);
  shot(p[5][2], [[141.5, 1.6, -139.4], [138, 1.5, -136], 46], [[141.0, 1.6, -139.2], [138, 1.5, -136], 46], { closeC: true });
  shot(p[5][3], [[146.01, 44, -132], [146, 0, -132], 40], [[146.01, 40, -132], [146, 0, -132], 40]);
  shot(p[5][4], [[134.4, 1.5, -135.2], [135.9, 1.1, -130.4], 44], [[134.6, 1.5, -135.0], [135.9, 1.1, -130.4], 44], { closeC: true });
  // P6
  shot(p[6][0], [[141.9, 1.5, -136.0], [142.35, 1.3, -131.7], 44], [[141.9, 1.5, -135.6], [142.35, 1.3, -131.7], 44], { closeC: true });
  shot(p[6][1], [[137.3, 1.15, -133.7], [137.3, 0.95, -129.9], 46], [[137.3, 1.15, -133.4], [137.3, 0.95, -129.9], 46], { closeC: true });
  shot(p[6][2], [[143.8, 2.2, -135.4], [136.6, 1.3, -129.2], 54], [[143.3, 2.1, -135.0], [136.6, 1.3, -129.2], 54], { closeC: true });
  // P7
  shot(p[7][0], [[150, 115, 175], [0, 0, 0], 42], [[128, 98, 152], [0, 0, 0], 42]);
  shot(p[7][1], [[62, 9, 92], [0, 3, 64], 46], [[56, 8, 88], [0, 3, 64], 46]);
  sts(p[7][2], [[3.4, 2.1, 4.6], [0.2, 1.45, 0], 46], [[3.1, 2.0, 4.2], [0.2, 1.45, 0], 46]);
  sts(p[7][3], [[39, 6, 12.5], [30, 3, 0], 46], [[38, 5.6, 11.4], [30, 3, 0], 46]);
  sts(p[7][4], [[88, 9, 17], [70, 0, 0], 46], [[86, 8.5, 15.5], [70, 0, 0], 46]);
  // P8
  shot(p[8][0], [[1.4, 1.8, -38.5], [0, 2.4, -22], 46], [[1.2, 1.8, -36.5], [0, 2.4, -22], 46], { sky: 'night' });
  shot(p[8][1], [[0.25, 1.62, -25.3], [0, 1.55, -27.6], 40], [[0.2, 1.62, -25.6], [0, 1.58, -27.6], 40], { sky: 'night' });
  // P9
  shot(p[9][0], [[-62, 58, 140], [0, 5, 0], 44], [[-54, 52, 128], [0, 5, 0], 44]);
  sts(p[9][1], [[112.6, 4.4, 5.2], [110, 1.5, 0], 42], [[112.3, 4.2, 4.8], [110, 1.5, 0], 42]);
  shot(p[9][2], [[9.5, 1.7, 67.2], [24, 1.2, 66], 44], [[10.5, 1.7, 67.2], [24, 1.2, 66], 44]);
  sts(p[9][3], [[140, 3.2, 8.2], [140, 3.1, 0], 38], [[140, 3.1, 7.4], [140, 3.0, 0], 38]);
  // P10
  sts(p[10][0], [[176.4, 1.55, 1.2], [174.4, 1.25, -2.6], 44], [[176.1, 1.5, 0.8], [174.4, 1.25, -2.6], 44]);
  shot(p[10][1], [[193, 3.2, 140], [185, 2.6, 124], 46], [[191, 3.0, 137], [185, 2.6, 124], 46]);
  // P11
  shot(p[11][0], [[92, 62, 112], [0, 10, 0], 44], [[80, 54, 100], [0, 10, 0], 44]);

  const P_ = (i) => (tt) => tt >= PB[i] && tt < PB[i + 1];

  // ---------- state ----------
  const openT = 2.6;
  function state(t, sh) {
    for (const a of people) a.group.visible = false; for (const a of sPeople) a.group.visible = false;
    stick.visible = false; cups.forEach((c) => (c.visible = false));
    const mode = (sh && sh.sky) || 'day', dawn = mode === 'dawn', night = mode === 'night';
    daySky.visible = mode === 'day'; dawnSky.visible = dawn; nightSky.visible = night; clouds.forEach((c) => (c.visible = mode === 'day'));
    Wd.sun.color.setHex(night ? 0x8090c0 : dawn ? 0xffb27a : 0xfff0d8); Wd.sun.intensity = night ? 0.35 : dawn ? 2.2 : 3.0; Wd.hemi.intensity = night ? 0.22 : dawn ? 0.7 : 0.95;
    scene.fog.color.setHex(night ? 0x141a33 : dawn ? 0xf0c8a8 : 0xdfe8f0);
    Wd.lamps.forEach((l, i) => { l.pl.intensity = night ? 7 : 0; l.f.visible = true; flicker(l.f, t, 1 + i * 0.13); });
    // door
    const op = t < PB[1] ? ramp(t, openT, openT + 2.2) : 1;
    for (const l of Wd.door.userData.leaves) l.piv.rotation.y = l.sx * op * 1.75;
    Wd.door.userData.light.intensity = (night ? 90 : 40) * op; Wd.door.userData.glowM.color.setScalar(0.3 + 0.7 * op);
    // vaikunta path glow
    Wd.pathM.opacity = 0.75 * win(t, p[1][1] + 0.4, p[1][3], 0.5);
    { const n = path.n; const on = t >= p[1][1] && t < p[1][3]; for (let i = 0; i < n; i++) { if (!on) { path.hide(i); continue; }
      const u = ((i / n) + t * 0.012) % 1; const L = 4 * 17.2; let d = u * L; let x, z, ry;
      if (d < 17.2) { x = -8.6 + d; z = -8.6; ry = Math.PI / 2; } else if ((d -= 17.2) < 17.2) { x = 8.6; z = -8.6 + d; ry = 0; } else if ((d -= 17.2) < 17.2) { x = 8.6 - d; z = 8.6; ry = -Math.PI / 2; } else { d -= 17.2; x = -8.6; z = 8.6 - d; ry = Math.PI; }
      const off = ((i * 37) % 7 - 3) * 0.22; path.set(i, x + (ry === 0 || ry === Math.PI ? off : 0), 0.12, z + (ry === 0 || ry === Math.PI ? 0 : off), ry); } path.done(); }
    // mukkoti lights
    { const a = win(t, p[1][4], p[1][5] + 0.4, 0.6); Wd.lights.material.opacity = a; Wd.lights.material.size = 3.2; const pos = Wd.lights.geometry.attributes.position;
      for (let i = 0; i < Wd.lseed.length; i++) { const [sx, sz, sp] = Wd.lseed[i]; const f = ((t - p[1][4]) * (0.05 + 0.05 * sp) + sp) % 1; const rad = 12 + 70 * (1 - f) * Math.abs(sx); const ang = sz * Math.PI + f * 2;
        pos.setXYZ(i, Math.cos(ang) * rad, 18 + 150 * (1 - f), Math.sin(ang) * rad); } pos.needsUpdate = true; }
    // chariot
    { const u = ramp(t, p[3][0] - 0.5, p[3][1]); const x = lerp(-42, -24, u); Wd.ratham.position.x = x; for (const w of Wd.ratham.userData.wheels) w.rotation.x = -x / 1.35;
      ropes.position.set(x, 0, 66); ropes.visible = t >= p[3][0] - 1 && t < p[3][1];
      for (let i = 0; i < rope.n; i++) { if (!ropes.visible) { rope.hide(i); continue; } const side = i % 2 ? 1.3 : -1.3, k = (i / 2) | 0; rope.set(i, x + 4.5 + k * 0.5 + Math.sin(i) * 0.1, 0.14, 66 + side + (i % 4 < 2 ? 0.45 : -0.45) * Math.sign(side), Math.PI / 2 + 0.2 * Math.sign(-side)); } rope.done(); }
    // chakra snanam
    { const t0 = p[3][1] + 0.8; const u = clamp((t - t0) / 1.6); const ch = Wd.pk.chakra; ch.position.y = lerp(3.0, -0.6, ease(u)); ch.rotation.z = t * 0.3; ch.visible = t < p[3][1] + 3.2 || t > PB[4];
      Wd.pk.rips.forEach((r, i) => { const k = clamp((t - t0 - 1.0 - i * 0.35) / 2.2); r.scale.setScalar(1 + k * 7); r.material.opacity = k > 0 && k < 1 ? (1 - k) * 0.8 : 0; }); }
    // queue complex fill
    { const fillU = t < p[4][3] ? ramp(t, p[4][0], p[4][3]) * 0.6 : ramp(t, p[4][3], p[4][3] + 1.6) * 0.4 + 0.6;
      const moveU = ramp(t, p[5][3] + 0.3, p[5][4] - 0.2); const moving = t >= p[5][3] && t < p[5][4];
      let i = 0; const order = [5, 4, 3, 2, 1, 0];
      for (const cs of qcSeats) { const rank = order.indexOf(cs.col) + cs.row * 0.5; const full = clamp(fillU * 7 - rank);
        for (let k = 0; k < cs.pts.length; k++) { const [x, z, ry] = cs.pts[k]; let show = t >= p[4][0] && (k / cs.pts.length) < full;
          if (t >= PB[5]) show = true;
          let xx = x; if (moving && cs.row === 1) { if (cs.col === 0) { xx = x - moveU * 18; show = moveU < 0.98 - k * 0.004; } else if (cs.col === 1) xx = x - moveU * QC.cw; }
          if (cs.row === 1 && cs.col === 0 && sh && sh.closeC && z < -127.3) show = false; // close-up compartment: real actors in front rows
          if (show) qcC.set(i, xx, BY, z, ry); else qcC.hide(i); i++; } }
      qcC.done();
      Wd.qc.roof.visible = !(t >= p[4][2] && t < p[5][0]) && !(t >= p[5][1] && t < p[5][2]) && !(t >= p[5][3] && t < p[5][4]);
      for (const gt of Wd.qc.gates) { let sl = 0; if (gt.row === 1 && gt.col === 0) sl = t < p[5][2] ? 1 : t < p[5][3] ? 1 - ramp(t, p[5][2] + 0.5, p[5][2] + 1.8) : t < p[5][4] ? ramp(t, p[5][3] + 0.1, p[5][3] + 0.6) : 0; gt.gate.position.x = gt.cx + sl * 4.2; } }
    { const on = t >= p[4][1] && t < p[4][2]; for (let i = 0; i < corr.n; i++) { if (!on) { corr.hide(i); continue; } const lane = (i % 3 - 1) * 0.9; const x = 134 + ((i * 0.75 + (t - p[4][1]) * 1.1) % 90); corr.set(i, x, BY, -138 + lane + ((i * 13) % 5 - 2) * 0.06, Math.PI / 2); } corr.done(); }
    // people
    if (t >= p[1][2] && t < p[1][3]) { const lt = t - p[1][2]; walkers.forEach((a, j) => { a.group.position.set(-8.6 + (j % 2 ? 0.45 : -0.4), 0.14, 3.5 - j * 1.4 - lt * 1.0); a.group.rotation.y = Math.PI; a.group.visible = true; a.pose([[j === 1 ? 'f_walk_neutral_01' : 'm_walk_neutral_01', lt * (j === 3 ? 0.85 : 1) + j * 0.4]]); }); }
    const show = (a, clip, lt, up = 0) => { a.group.visible = true; a.pose([[clip, lt]]); if (up) nudge(a, 'Bip01_Head', V(1, 0, 0), up); };
    if (t >= p[0][2] && t < PB[1]) show(hero, 'm_gestic_thoughtful_01', t - p[0][2] + 0.5, -0.05);
    if (t >= p[2][2] && t < PB[3]) { show(guard, 'm_gestic_listen_deny_01', t - p[2][2]); show(pilgrim, 'm_idle_nervous_01', t - p[2][2]); }
    const inC = t >= p[5][0] && t < PB[7];
    if (inC) {
      const tr = t - PB[5];
      if (t < p[5][1]) { mom.group.visible = false; show(hero, 'm_idle_look_around_01', tr + 0.5); hero.group.position.set(137.4, BY, -132.2); hero.group.rotation.y = Math.PI - 0.3; }
      else { hero.group.position.set(12.5, 0.14, 78.5); hero.group.rotation.y = Math.PI; }
      const sitC = (a, i) => show(a, a.obj && a.group && seat.indexOf(a) % 2 ? 'f_sit_chair_idle_neutral_01' : 'm_sit_chair_idle_neutral_01', tr + i * 1.7);
      seat.forEach((a, i) => { const fem = /Female/.test(['Male_Adult_15', 'Female_Adult_08', 'Female_Adult_13', 'Male_Adult_09', 'Female_Adult_08', 'Male_Adult_04', 'Male_Adult_02', 'Female_Adult_13'][i]); show(a, fem ? 'f_sit_chair_idle_neutral_01' : 'm_sit_chair_idle_neutral_01', tr + i * 1.7); });
      show(mom, 'f_idle_neutral_01', tr); show(gpa, 'm_idle_neutral_01', tr + 2);
      nudge(gpa, 'Bip01_Spine1', V(1, 0, 0).applyAxisAngle(V(0, 1, 0), gpa.group.rotation.y), 0.22);
      // baby on mom's hip
      baby.group.visible = true; baby.pose([['m_sit_chair_idle_neutral_01', 1.0]]);
      const ch = boneWorld(mom, 'Bip01_Spine2'); const fw = V(0, 0, 1).applyAxisAngle(V(0, 1, 0), mom.group.rotation.y);
      baby.group.position.copy(ch).addScaledVector(fw, 0.2).add(V(0, -0.62, 0)); baby.group.rotation.y = mom.group.rotation.y + 0.6;
      const bb = boneWorld(baby, 'Bip01_Spine1'); reach(mom, 'R', bb.clone().addScaledVector(fw, -0.05), 1); reach(mom, 'L', bb.clone().add(V(0, -0.15, 0)).addScaledVector(fw, 0.08), 0.9);
      // stick
      const sb = V(gpa.group.position.x - 0.35 * Math.cos(gpa.group.rotation.y), BY, gpa.group.position.z + 0.35 * Math.sin(gpa.group.rotation.y)).addScaledVector(V(0, 0, 1).applyAxisAngle(V(0, 1, 0), gpa.group.rotation.y), 0.3);
      stick.visible = true; stick.position.copy(sb).add(V(0, 0.52, 0)); reach(gpa, 'R', sb.clone().add(V(0, 1.02, 0)), 1);
      // govinda: hands up
      if (t >= p[6][2]) { const u = ramp(t, p[6][2] + 0.1, p[6][2] + 0.7); const up = (a, h = 0.55) => { a.group.updateMatrixWorld(true); const hd = boneWorld(a, 'Bip01_Head'); reach(a, 'L', hd.clone().add(V(0, h, 0)).add(V(-0.15, 0, 0)), u); reach(a, 'R', hd.clone().add(V(0, h, 0)).add(V(0.15, 0, 0)), u); };
        seat.forEach((a) => up(a, 0.45)); up(hero, 0.5); }
      // staff with milk
      if (t >= p[5][4] && t < PB[6]) { show(staff, 'm_idle_neutral_01', tr); const hd = boneWorld(staff, 'Bip01_Spine2'); const f2 = V(0, 0, 1).applyAxisAngle(V(0, 1, 0), staff.group.rotation.y);
        const cupP = hd.clone().addScaledVector(f2, 0.45).add(V(0, -0.15, 0)); cups[0].visible = true; cups[0].position.copy(cupP); reach(staff, 'R', cupP.clone().add(V(0, -0.04, 0)), ramp(t, p[5][4], p[5][4] + 0.6));
        cups[1].visible = true; const s0 = seat[1]; const hh = boneWorld(s0, 'Bip01_L_Hand'); cups[1].position.copy(hh).add(V(0, 0.05, 0)); }
      if (t >= p[6][1] && t < p[6][2]) for (const a of seat) nudge(a, 'Bip01_Head', V(1, 0, 0).applyAxisAngle(V(0, 1, 0), a.group.rotation.y), 0.25);
    }
    // family walking (P9 c)
    if (t >= p[9][2] && t < p[9][3]) { const lt = t - p[9][2]; const x0 = 18.5 - lt * 1.05;
      [[0, 0.0], [1, 0.9], [2, 0.45], [3, -0.9]].forEach(([k, dz], j) => { const a = walkers[k]; a.group.position.set(x0 + j * 0.55 + (k === 3 ? 1.0 : 0), 0.14, 66 + dz); show(a, k === 1 ? 'f_walk_neutral_01' : 'm_walk_neutral_01', lt * (k === 3 ? 0.85 : 1) + k * 0.3); });
      const gh = boneWorld(walkers[2], 'Bip01_R_Hand'); reach(walkers[0], 'L', gh, 0.8); }
    // grandpa reaches the door (P8)
    if (t >= PB[8] && t < PB[9]) { const lt = t - PB[8]; const z = t < p[8][1] ? lerp(-34, -28.2, clamp(lt / (p[8][1] - PB[8]))) : -27.6; gpa2.group.position.set(0, 0.14, z); gpa2.group.rotation.y = 0;
      if (t < p[8][1]) show(gpa2, 'm_walk_neutral_01', lt * 0.8); else { show(gpa2, 'm_idle_neutral_01', t - p[8][1], -0.12); const u = ramp(t, p[8][1] + 0.4, p[8][1] + 1.4); const c = boneWorld(gpa2, 'Bip01_Spine2').add(V(0, 0.04, 0.3)); reach(gpa2, 'L', c.clone().add(V(0.035, 0, 0)), u); reach(gpa2, 'R', c.clone().add(V(-0.035, 0, 0)), u); } }
    // local temple
    { const on = t >= p[10][1] && t < PB[11]; for (let i = 0; i < loc.n; i++) { if (!on) { loc.hide(i); continue; } const u = ((i / loc.n) + (t - p[10][1]) * 0.03) % 1; const lane = (i % 3 - 1) * 0.7; loc.set(i, 185 + lane, 0.1, 122 + 3 + (1 - u) * 26, Math.PI); } loc.done();
      if (on) { locP.forEach((a, j) => show(a, j ? 'f_walk_neutral_01' : 'm_walk_neutral_01', t * 0.9 + j)); const lt = t - p[10][1]; locP[0].group.position.z = 131 - lt * 0.9; locP[1].group.position.z = 131.6 - lt * 0.9; } }
    // studio
    const stOn = sh && sh.st;
    if (stOn) {
      // hundi notes
      const { notes, noteSeed, nM } = St.hundi; const th = t - p[7][2];
      for (let i = 0; i < nM; i++) { const [a, b, c, d] = noteSeed[i]; const f = ((th * 0.5 + a) % 1); const y = 2.2 + (1 - f) * 4; const on = th > -0.5 && th < 3.5;
        if (!on) { St.hundi.notes.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); continue; }
        const m = new THREE.Matrix4().compose(V((b - 0.5) * 1.6 * (1 - f), y, (c - 0.5) * 1.6 * (1 - f)), new THREE.Quaternion().setFromEuler(new THREE.Euler(d * 6 + th * 2, a * 6, b * 6 + th)), V(0.5, 0.5, 0.5)); notes.setMatrixAt(i, m); }
      notes.instanceMatrix.needsUpdate = true;
      if (t >= p[7][2] && t < p[7][3]) { show(hHero, 'm_idle_neutral_01', th); reach(hHero, 'R', V(0.2, 2.2, 0.15), ramp(t, p[7][2], p[7][2] + 0.8)); }
      if (t >= p[7][4] && t < PB[8]) { show(server, 'm_walk_neutral_01', t * 1.0); server.group.position.x = 70 - 8 + (t - p[7][4]) * 1.1; }
      // bag packing
      const tb = t - p[9][1]; const drop = (o, k, x, z, ry) => { const u = clamp((tb - k * 0.9) / 0.7); o.position.set(x, lerp(6, 2.0, ease(u)) - (u >= 1 ? 0.9 : 0), z); o.rotation.set(0, ry, (1 - u) * 1.2); o.visible = tb > k * 0.9 - 0.4 && u < 1; };
      drop(St.bag.bottle, 0, 0.5, 0, 0); drop(St.bag.meds, 1, -0.4, 0.1, 0.3); drop(St.bag.sweater, 2, 0, 0, 0.1);
      // phone + ticket
      const want = t < PB[3] ? 'edip' : 'ttd'; if (want !== scrMode) { screen(want); scrMode = want; }
      St.phone.ph.rotation.y = Math.sin(t * 0.6) * 0.06;
      xg.visible = t >= w('లేవు', p[2][1] + 2) - 0.1; xg.scale.setScalar(xg.visible ? 1 + 1.5 * (1 - ramp(t, w('లేవు', p[2][1] + 2) - 0.1, w('లేవు', p[2][1] + 2) + 0.15)) : 1);
      if (t >= PB[10] && t < p[10][1]) { show(homeHero, 'm_sit_chair_idle_neutral_01', t - PB[10], 0.25); }
    }
  }
  function w(word, fallback) { const a = words[word]; if (!a) return fallback; const f = a.find((x) => x >= fallback - 6); return f === undefined ? fallback : f; }

  // ---------- HUD ----------
  function label(ctx, text, pnt, a, dx = 0, dy = -70, size = 46) {
    if (a <= 0.01) return; const [x, yy, z] = project(pnt, cam); if (z > 1) return;
    ctx.save(); ctx.globalAlpha = clamp(a); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + dx, yy + dy); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, yy, 7, 0, 7); ctx.fill();
    ctx.font = `800 ${size}px ${FONT}`; ctx.textAlign = dx < -5 ? 'right' : dx > 5 ? 'left' : 'center'; ctx.textBaseline = 'bottom';
    ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 12; ctx.fillText(text, x + dx + (dx > 5 ? 8 : dx < -5 ? -8 : 0), yy + dy - 6);
    ctx.restore();
  }
  function readout(ctx, title, value, a, color = '#ffffff', yy = H * 0.15, size = 112) {
    if (a <= 0.01) return; ctx.save(); ctx.globalAlpha = clamp(a); ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 16;
    ctx.font = `800 44px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fillText(title, W / 2, yy);
    ctx.font = `800 ${size}px ${FONT}`; ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(value, W / 2, yy + size + 8); ctx.fillStyle = color; ctx.fillText(value, W / 2, yy + size + 8); ctx.restore();
  }
  // calendar strip: 10 days, colour per day
  function calendar(ctx, a, colorOf, note) {
    if (a <= 0.01) return; ctx.save(); ctx.globalAlpha = clamp(a);
    const tw = 168, th = 150, gap = 16, x0 = (W - (tw * 5 + gap * 4)) / 2, y0 = H * 0.1;
    ctx.font = `800 40px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 12; ctx.fillText('డిసెంబర్ 2026', W / 2, y0 - 22); ctx.shadowBlur = 0;
    for (let i = 0; i < 10; i++) { const d = 20 + i, x = x0 + (i % 5) * (tw + gap), y = y0 + Math.floor(i / 5) * (th + gap); const [bg, fg, sub] = colorOf(d);
      ctx.beginPath(); ctx.roundRect(x, y, tw, th, 22); ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
      ctx.fillStyle = fg; ctx.font = `800 78px "Segoe UI",Arial`; ctx.fillText(String(d), x + tw / 2, y + 88); if (sub) { ctx.font = `800 26px ${FONT}`; ctx.fillText(sub, x + tw / 2, y + 128); } }
    if (note) { ctx.font = `800 46px ${FONT}`; ctx.fillStyle = '#FFD23F'; ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 14; ctx.fillText(note, W / 2, y0 + 2 * th + gap + 70); }
    ctx.restore();
  }
  const dim = ['rgba(30,20,10,0.55)', '#fff', ''];
  const tok = ['#E8A317', '#3a1d00', 'టోకెన్'];
  const free = ['#2eaa4f', '#fff', 'సర్వ దర్శనం'];
  function hud(ctx, t) {
    if (t >= p[0][1] && t < p[0][2]) readout(ctx, 'పది రోజుల్లో', Math.round(800000 * ramp(t, p[0][1] + 0.2, p[0][2] - 0.6)).toLocaleString('en-IN'), win(t, p[0][1], p[0][2], 0.2), '#FFD23F');
    label(ctx, 'గర్భగుడి', V(0, 6, 0), win(t, p[1][1] + 0.3, p[1][2]), 120, -230);
    label(ctx, 'వైకుంఠ ద్వారం', V(-8.6, 0.3, 4), win(t, p[1][1] + 1.0, p[1][2]), 90, 300);
    label(ctx, 'వైకుంఠ ద్వారం', V(0, 4.6, -22.8), win(t, openT + 1.6, p[0][1]), 0, -260);
    if (t >= p[1][3] && t < p[1][4]) pill(ctx, '[వైకుంఠ] ఏకాదశి', W / 2, H * 0.17, win(t, p[1][3] + 0.3, p[1][4]), { size: 64 });
    if (t >= p[1][4] && t < p[1][5]) pill(ctx, '[ముక్కోటి] ఏకాదశి', W / 2, H * 0.17, win(t, w('ముక్కోటి', p[1][4]) + 0.2, p[1][5]), { size: 64 });
    if (t >= p[1][5] && t < PB[2]) { const k = ramp(t, p[1][5] + 0.2, p[1][5] + 3.0) * 10; calendar(ctx, win(t, p[1][5], PB[2] + 0.4), (d) => (d - 20 < k ? ['#E8A317', '#3a1d00', ''] : dim)); }
    if (t >= PB[2] && t < p[2][2]) calendar(ctx, win(t, PB[2] - 0.4, p[2][2], 0.2), (d) => (d < 22 ? tok : dim), 'లక్కీ డిప్ టోకెన్ మాత్రమే');
    label(ctx, 'టోకెన్ ఉందా?', V(128.6, 2.0, -138.0), win(t, p[2][2] + 0.4, PB[3]), -60, -220);
    label(ctx, 'బంగారు రథం', V(Wd.ratham.position.x, 9, 66), win(t, p[3][0] + 0.5, p[3][1]), 60, -200);
    label(ctx, 'చక్రస్నానం', V(PK.x, 2.5, PK.z + 7), win(t, p[3][1] + 0.6, PB[4]), -40, -220);
    if (t >= PB[4] && t < p[4][2]) calendar(ctx, win(t, PB[4], p[4][2], 0.2), (d) => (d < 22 ? tok : d - 22 < ramp(t, PB[4] + 0.2, PB[4] + 1.6) * 8 ? free : dim), 'టోకెన్ అక్కర్లేదు');
    if (t >= p[4][2] && t < p[4][3]) readout(ctx, 'పోయిన సారి వెయిటింగ్', `${Math.round(lerp(0, 20, ramp(t, p[4][2] + 0.2, p[4][2] + 2)))}–24 గంటలు`, win(t, p[4][2], p[4][3], 0.2), '#ff7a5c', H * 0.15, 104);
    if (t >= p[4][3] && t < PB[5]) readout(ctx, '', 'కంపార్ట్‌మెంట్లు ఫుల్', win(t, p[4][3] + 0.8, PB[5], 0.2), '#ff7a5c', H * 0.12, 92);
    label(ctx, 'వైకుంఠం క్యూ కాంప్లెక్స్', V(150, 3.6, -150), win(t, p[5][1] + 0.3, p[5][2]), 0, -260, 44);
    label(ctx, 'గేట్ మూస్తారు', V(138, 2.6, -136), win(t, p[5][2] + 0.4, p[5][3]), -40, -260);
    label(ctx, 'పాలు', V(cups[0].position.x, cups[0].position.y, cups[0].position.z), win(t, p[5][4] + 0.4, PB[6]) * (cups[0].visible ? 1 : 0), -60, -200);
    if (t >= PB[7] && t < p[7][1]) readout(ctx, '10 రోజుల్లో దర్శనం', Math.round(783000 * ramp(t, PB[7] + 0.2, p[7][1] - 0.6)).toLocaleString('en-IN'), win(t, PB[7], p[7][1], 0.2), '#FFD23F');
    if (t >= p[7][1] && t < p[7][2]) readout(ctx, 'ఒక్క రోజే', Math.round(89000 * ramp(t, p[7][1] + 0.2, p[7][2] - 0.6)).toLocaleString('en-IN'), win(t, p[7][1], p[7][2], 0.2), '#FFD23F');
    if (t >= p[7][2] && t < p[7][3]) readout(ctx, 'హుండీ', `₹${Math.round(41 * ramp(t, p[7][2] + 0.2, p[7][3] - 0.5))} కోట్లు`, win(t, p[7][2], p[7][3], 0.2), '#FFD23F');
    if (t >= p[7][3] && t < p[7][4]) readout(ctx, 'లడ్డూలు', `${Math.round(44 * ramp(t, p[7][3] + 0.2, p[7][4] - 0.5))} లక్షలు`, win(t, p[7][3], p[7][4], 0.2), '#FFD23F');
    if (t >= p[7][4] && t < PB[8]) readout(ctx, 'అన్నప్రసాదం', `${Math.round(33 * ramp(t, p[7][4] + 0.2, PB[8] - 0.5))} లక్షలు`, win(t, p[7][4], PB[8], 0.2), '#FFD23F');
    if (t >= PB[9] && t < p[9][1]) calendar(ctx, win(t, PB[9], p[9][1], 0.2), (d) => (d < 22 ? dim : free), 'టోకెన్ లేకపోతే 22 తర్వాత');
    label(ctx, 'నీళ్ళు', V(110.5, 3.2, 0), win(t, p[9][1] + 0.2, p[9][1] + 1.1), 60, -160);
    label(ctx, 'మందులు', V(109.6, 3.2, 0.1), win(t, p[9][1] + 1.1, p[9][1] + 2.0), -60, -160);
    label(ctx, 'స్వెటర్', V(110, 3.2, 0), win(t, p[9][1] + 2.0, p[9][2]), 60, -160);
    label(ctx, 'ఉత్తర ద్వార దర్శనం', V(185, 3.0, 124.8), win(t, p[10][1] + 0.6, PB[11]), 0, -300);
  }

  return {
    END,
    update(t) {
      let k = 0; while (k < S.length - 1 && t >= S[k + 1].t0) k++;
      const sh = S[k]; const lt = t - sh.t0; const dur = (k < S.length - 1 ? S[k + 1].t0 : END) - sh.t0;
      state(t, sh);
      const a = sh.a, b = sh.b; let u = clamp(lt / dur); u = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
      cam.position.set(...a[0].map((v, i) => lerp(v, b[0][i], u)));
      cam.lookAt(V(...a[1].map((v, i) => lerp(v, b[1][i], u))));
      const f = lerp(a[2], b[2], u); if (Math.abs(cam.fov - f) > 1e-3) { cam.fov = f; cam.updateProjectionMatrix(); }
      const tg = V(...b[1]);
      lodCrowds(cam);
      if (sh.st) { St.sun.target.position.copy(tg); St.sun.position.set(tg.x + 30, 60, tg.z + 40); return { scene: St.scene, cam }; }
      const far = cam.position.distanceTo(tg) > 120; Wd.sun.shadow.camera.left = Wd.sun.shadow.camera.bottom = far ? -160 : -60; Wd.sun.shadow.camera.right = Wd.sun.shadow.camera.top = far ? 160 : 60; Wd.sun.shadow.camera.updateProjectionMatrix();
      Wd.sun.target.position.copy(tg); Wd.sun.position.set(tg.x - 70, 110, tg.z + 60);
      return { scene, cam };
    },
    hud,
    thumb() {
      state(p[0][0] + 6, S[0]);
      hero.group.position.set(0.45, 0.14, -27.4); hero.group.rotation.y = 0.5; hero.group.visible = true; hero.pose([['m_idle_look_around_01', 1.2]]); nudge(hero, 'Bip01_Head', V(1, 0, 0), -0.12);
      cam.position.set(-0.4, 1.7, -32.4); cam.lookAt(0.3, 3.0, -22); cam.fov = 54; cam.updateProjectionMatrix(); lodCrowds(cam);
      return { scene, cam };
    },
  };
}
