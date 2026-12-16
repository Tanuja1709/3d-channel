import {
  THREE, W, H, clamp, lerp, sstep, ease, backOut, rng, noise, std, gold, brass, mesh, box, newScene, newCam, makeSky, dayLights,
  makeTerrain, grassColor, makeForest, makeRocks, GEO, FLOWER_COLORS, LEAF_COLORS, inst, setInst, hideInst, doneInst, Garland, ringGarland,
  makeVimana, makeGopuram, makePerson, makeBin, textTexture, glow, flame, diya, flicker, lathed, namamColor, lotusColor, patternCanvas, rig, project, FONT,
} from './lib.js';
import { pill, bigStat, iconX, iconQ, iconCheck, arrow, win, pop, GOLD } from './hud.js';
import { IMG, photoBG, photoShot, petals2D, late, reliefShot } from './photo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const HOOK = { person: null };
const mkPerson = (o) => HOOK.person ? HOOK.person(o) : makePerson(o);
const arc = (out, a, b, s, h) => { out.lerpVectors(a, b, s); out.y += Math.sin(Math.PI * s) * h; return out; };
const fmtIN = (n) => { n = Math.round(n); const s = String(n); if (s.length <= 3) return s; const last = s.slice(-3); let rest = s.slice(0, -3); const parts = []; while (rest.length > 2) { parts.unshift(rest.slice(-2)); rest = rest.slice(0, -2); } if (rest) parts.unshift(rest); return parts.join(',') + ',' + last; };

function namamPlaqueTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 640; const g = c.getContext('2d');
  const gr = g.createRadialGradient(256, 300, 40, 256, 320, 380); gr.addColorStop(0, '#8e1a24'); gr.addColorStop(1, '#4a0910');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 640);
  g.strokeStyle = '#e9b949'; g.lineWidth = 22; g.strokeRect(14, 14, 484, 612);
  g.lineCap = 'round'; g.strokeStyle = '#fffaf0'; g.lineWidth = 58;
  g.beginPath(); g.moveTo(150, 150); g.lineTo(150, 360); g.arc(256, 360, 106, Math.PI, 0, true); g.lineTo(362, 150); g.stroke();
  g.strokeStyle = '#ff3b12'; g.lineWidth = 34; g.beginPath(); g.moveTo(256, 160); g.lineTo(256, 470); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------- altar set ----------------
function altarSet(scene) {
  const G = gold(), B = brass();
  const wall = box(40, 18, 0.5, std(0x2a0b08, { roughness: 0.95 }), { cast: false }); wall.position.set(0, 6, -3.2); scene.add(wall);
  const vg = new THREE.PlaneGeometry(8, 7, 160, 1); const p = vg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.12 * Math.sin(p.getX(i) * 8.5)); vg.computeVertexNormals();
  const vel = mesh(vg, std(0x8c1016, { roughness: 0.62 }), { cast: false }); vel.position.set(0, 2.6, -1.5); scene.add(vel);
  const valance = box(8.4, 0.35, 0.3, G); valance.position.set(0, 6.1, -1.35); scene.add(valance);
  const stoneD = std(0x3d2b22, { roughness: 0.55 });
  const p1 = box(7, 0.5, 3.4, stoneD); p1.position.set(0, -0.75, 0.3); scene.add(p1);
  const p2 = box(5.6, 0.5, 2.6, stoneD); p2.position.set(0, -0.25, 0); scene.add(p2);
  for (const [w, y, z, d] of [[7.05, -0.52, 0.3, 3.45], [5.65, -0.02, 0, 2.65]]) { const tr = box(w, 0.06, d, G); tr.position.set(0, y, z); scene.add(tr); }
  const floor = box(60, 0.2, 40, std(0x4c3c31, { roughness: 0.42, metalness: 0.05 }), { cast: false }); floor.position.y = -1.1; scene.add(floor);
  for (const sx of [-1, 1]) { const pl = mesh(new THREE.CylinderGeometry(0.1, 0.13, 2.5, 20), G); pl.position.set(sx * 2.1, 1.2, -0.25); scene.add(pl); }
  const archR = 2.1; const archG = new THREE.TorusGeometry(archR, 0.11, 16, 90, Math.PI); const ar = mesh(archG, G); ar.position.set(0, 2.45, -0.25); scene.add(ar);
  const cone = new THREE.ConeGeometry(0.1, 0.36, 12); const fl = new THREE.InstancedMesh(cone, G, 17);
  for (let i = 0; i < 17; i++) { const a = (i + 0.5) / 17 * Math.PI; const o = new THREE.Object3D(); o.position.set(Math.cos(a) * (archR + 0.26), 2.45 + Math.sin(a) * (archR + 0.26), -0.25); o.rotation.z = a - Math.PI / 2; o.updateMatrix(); fl.setMatrixAt(i, o.matrix); }
  scene.add(fl);
  const kal = (() => { const g = new THREE.Group(); const k = lathed([[0, 0], [0.18, 0], [0.22, 0.1], [0.15, 0.25], [0.06, 0.45], [0, 0.6]], G); g.add(k); return g; })(); kal.position.set(0, 2.45 + archR + 0.2, -0.25); scene.add(kal);
  const plq = mesh(new THREE.PlaneGeometry(1.5, 1.88), new THREE.MeshStandardMaterial({ map: godTex(0.6), roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0.1, emissiveMap: godTex(0.6) }), { cast: false }); plq.position.set(0, 1.6, -0.6); scene.add(plq);
  const gl = glow(0xffc76a, 6.5, 0.55); gl.position.set(0, 1.7, -0.9); scene.add(gl);
  const diyas = [];
  for (const sx of [-1, 1]) {
    const st = lathed([[0, 0], [0.35, 0], [0.3, 0.08], [0.08, 0.15], [0.06, 1.3], [0.1, 1.35], [0.28, 1.42], [0.26, 1.48], [0, 1.48]], B); st.position.set(sx * 3.15, -0.5, 0.9); scene.add(st);
    const f = flame(); f.position.set(sx * 3.15, 1.12, 0.9); f.scale.setScalar(1.6); scene.add(f);
    const pl = new THREE.PointLight(0xffa14a, 9, 9, 1.6); pl.position.set(sx * 3.15, 1.3, 1.0); scene.add(pl);
    diyas.push({ f, pl });
  }
  const hemi = new THREE.HemisphereLight(0x8a5a3a, 0x1a0c06, 0.55); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffe0b0, 2.3); key.position.set(3, 7, 9); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key);
  return { diyas, key, hemi };
}
function petalFall(n, seed) {
  const im = inst(GEO.petal, n); const r = rng(seed); const P = [];
  for (let i = 0; i < n; i++) { const u = r(); P.push({ u, t0: r(), sw: r() * 6, rot: r() * 6, c: new THREE.Color().setHSL(0.07 + r() * 0.03, 0.7, 0.25 + r() * 0.12) }); im.setColorAt(i, P[i].c); }
  return { im, P };
}

// ---------------- S1: hook ----------------
function S1(start) {
  const scene = newScene({ env: 0.35 }); const cam = newCam(38);
  const A = altarSet(scene);
  const gar = new Garland({ points: [[-2.1, 2.36, -0.12], [-1.95, 1.25, 0.12], [-1.3, 0.45, 0.34], [0, 0.12, 0.42], [1.3, 0.45, 0.34], [1.95, 1.25, 0.12], [2.1, 2.36, -0.12]], beads: 120, scale: 0.105 });
  scene.add(gar.group);
  const bin = makeBin(0.95); bin.position.set(2.5, -1.0, 3.4); scene.add(bin);
  const pf = petalFall(50, 4); scene.add(pf.im);
  const pv = new THREE.Vector3();
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [0, 1.3, 11.6], [0, 1.1, 0], 40], [4.3, [0.1, 1.15, 9.8], [0, 1.0, 0.2]], [8.3, [0.3, 1.0, 8.8], [0.1, 0.9, 0.3]], [10.4, [1.1, 0.8, 11.0], [1.5, 0.0, 2.6], 40]], lt);
      const tl = clamp((lt - 4.6) / 3.6);
      const wilt = ease(tl);
      gar.update({ wilt, t: lt, sway: 0.012 });
      const night = tl > 0 && tl < 1 ? Math.abs(Math.sin(tl * Math.PI * 2)) : 0;
      A.key.intensity = 2.3 * (1 - 0.8 * night); A.key.color.setHSL(lerp(0.09, 0.6, night), 0.5, 0.75);
      for (const d of A.diyas) { const n = flicker(d.f, lt, d.f.position.x > 0 ? 1.1 : 0.9); d.pl.intensity = 9 * n; }
      for (let i = 0; i < pf.P.length; i++) {
        const q = pf.P[i]; const t0 = 5.2 + q.t0 * 3.4; const dt = lt - t0;
        if (dt < 0) { hideInst(pf.im, i); continue; }
        gar.curve.getPointAt(0.15 + q.u * 0.7, pv);
        const y = Math.max(-0.0 + (q.u > 0.3 && q.u < 0.7 ? 0 : -0.98), pv.y - dt * 0.9);
        const fallen = y <= -0.97 || (y === 0);
        setInst(pf.im, i, pv.x + Math.sin(dt * 3 + q.sw) * 0.12, y + 0.02, pv.z + 0.1 + dt * 0.08, 0.06, fallen ? 0 : dt * 2 + q.rot, q.rot, 0);
      }
      doneInst(pf.im);
    },
    hud(ctx, lt) {
      const [qx, qy] = project(V(0, 1.6, 0.4), cam);
      iconQ(ctx, qx, qy - 80, 170 * pop(lt, 6.4), win(lt, 6.4, 8.6));
      const [bx, by] = project(V(2.5, -0.2, 3.4), cam);
      iconX(ctx, bx, by, 190 * pop(lt, 8.9), win(lt, 8.9, 12));
    },
  };
}

// ---------------- S2: seven hills ----------------
function hillsField(seed = 1) {
  const r = rng(seed); const peaks = [];
  for (let k = 0; k < 7; k++) peaks.push([-39 + k * 13 + (r() - 0.5) * 3, -78 + Math.abs(k - 3) * 7 + (r() - 0.5) * 5, k === 3 ? 34 : 19 + r() * 9, 8.5 + r() * 2.5]);
  const h = (x, z) => {
    let y = 0; for (const [px, pz, ph, pw] of peaks) y += ph * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / (pw * pw));
    y += 6 * Math.exp(-((z + 78) ** 2) / 900) * (0.6 + 0.4 * noise.noise(x * 0.03, 1)) + 2.4 * noise.noise(x * 0.03, z * 0.03) + 1.0 * noise.noise(x * 0.09, z * 0.09) + 0.35 * noise.noise(x * 0.3, z * 0.3);
    return Math.max(y, -0.3);
  };
  return { h, peaks };
}
function S2(start) {
  const scene = newScene({ env: 0.5, fog: [0xd6e7f7, 160, 700] }); const cam = newCam(40); scene.add(cam);
  makeSky(scene, { seed: 2 });
  dayLights(scene, { sun: [-90, 120, 60], size: 170, far: 600, intensity: 3.0, hemi: 1.1, target: [0, 0, -30] });
  const { h, peaks } = hillsField(1);
  scene.add(makeTerrain({ size: 520, seg: 230, h, colorFn: grassColor, cz: -40 }));
  const samp = (r) => { for (;;) { const x = (r() - 0.5) * 200, z = -150 + r() * 120; const y = h(x, z); if (y > 1.2) return [x, y - 0.3, z]; } };
  scene.add(makeForest(5200, samp, { seed: 3, smin: 0.7, smax: 1.4 }));
  scene.add(makeRocks(260, samp, { seed: 9, smin: 0.5, smax: 1.4 }));
  const top = peaks[3]; const ty = h(top[0], top[1]);
  const vim = makeVimana({ s: 0.36 }); vim.position.set(top[0], ty - 1.0, top[1]); scene.add(vim);
  const gl = glow(0xffd27a, 26, 0.55); gl.position.set(top[0], ty + 5, top[1]); scene.add(gl);
  // bloom flowers on slopes
  const N = 2200; const fl = inst(GEO.blob, N); const r = rng(21); const F = [];
  for (let i = 0; i < N; i++) { const [x, y, z] = samp(r); F.push({ x, y: y + 0.4, z, s: 0.55 + r() * 0.6, t: 0.4 + (x + 100) / 200 * 2.6 + r() * 0.8 }); fl.setColorAt(i, new THREE.Color(FLOWER_COLORS[(r() * FLOWER_COLORS.length) | 0])); }
  scene.add(fl);
  // jasmine strand (hair flowers) in camera space
  const hair = new THREE.Group();
  const veni = new Garland({ points: [[-0.62, 0.05, 0], [-0.3, -0.06, 0.05], [0, 0.02, 0.08], [0.3, -0.06, 0.05], [0.62, 0.05, 0]], beads: 40, scale: 0.034, pattern: 'jjjjjjjjjjjm' });
  hair.add(veni.group); cam.add(hair);
  const hl = new THREE.PointLight(0xffffff, 2.5, 4); hl.position.set(0.4, 0.5, 0.3); cam.add(hl);
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [0, 62, 120], [0, 16, -70], 40], [4, [-5, 52, 96], [0, 17, -72]], [8.4, [-9, 44, 76], [0, 19, -74]]], lt);
      for (let i = 0; i < N; i++) { const f = F[i]; const a = clamp((lt - f.t) / 0.5); if (a <= 0) { hideInst(fl, i); continue; } setInst(fl, i, f.x, f.y, f.z, f.s * backOut(a)); }
      doneInst(fl);
      const a = ease(clamp((lt - 3.85) / 0.7));
      hair.position.set(0, lerp(-1.6, -0.02, a), -2.0); hair.scale.setScalar(1.35); hair.rotation.set(0.25, 0, Math.sin(lt * 1.2) * 0.05); hair.visible = lt > 3.7;
      veni.update({ t: lt });
    },
    hud(ctx, lt) {
      iconX(ctx, W * 0.5, H * 0.5, 230 * pop(lt, 4.9), win(lt, 4.9, 9));
    },
  };
}

// ---------------- S3: gardens + 500 kg ----------------
export function S3(start) {
  const scene = newScene({ env: 0.5, fog: [0xd6e7f7, 120, 520] }); const cam = newCam(40);
  makeSky(scene, { seed: 3 });
  dayLights(scene, { sun: [-50, 90, 40], size: 60, intensity: 3.0, hemi: 1.05 });
  const h = (x, z) => { const r = Math.hypot(x, z); return Math.max(0, r - 46) * 0.45 + sstep(40, 120, r) * (14 * noise.noise(x * 0.02, z * 0.02) + 10) + 0.25 * noise.noise(x * 0.3, z * 0.3); };
  scene.add(makeTerrain({ size: 420, seg: 200, h, colorFn: grassColor }));
  const samp = (r) => { for (;;) { const a = r() * Math.PI * 2, d = 50 + r() * 150; const x = Math.cos(a) * d, z = Math.sin(a) * d; return [x, h(x, z) - 0.3, z]; } };
  scene.add(makeForest(2500, samp, { seed: 5, smin: 1.4, smax: 3.2 }));
  const beds = []; const soil = std(0x5a3a22, { roughness: 1 }); const leaf = std(0x2f6b2a, { roughness: 0.9 });
  const perBed = 28; const fl = inst(GEO.blob, 34 * perBed); scene.add(fl);
  let k = 0; const r = rng(31);
  for (let row = 0; row < 5; row++) for (let col = 0; col < 7; col++) {
    if (row === 2 && col === 3) continue;
    const x = (col - 3) * 7.2, z = (row - 2) * 6.0; const g = new THREE.Group();
    const sb = box(5.6, 0.45, 4.0, soil); sb.position.y = 0.22; g.add(sb); const lb = box(5.2, 0.35, 3.6, leaf); lb.position.y = 0.55; g.add(lb);
    g.position.set(x, 0, z); scene.add(g);
    const col0 = new THREE.Color(FLOWER_COLORS[k % FLOWER_COLORS.length]);
    const pts = []; for (let i = 0; i < perBed; i++) { pts.push([x + ((i % 7) - 3) * 0.72 + (r() - 0.5) * 0.2, 0.85, z + (Math.floor(i / 7) - 1.5) * 0.85 + (r() - 0.5) * 0.2, 0.32 + r() * 0.1]); fl.setColorAt(k * perBed + i, col0.clone().offsetHSL(0, 0, (r() - 0.5) * 0.1)); }
    beds.push({ g, x, z, t: 3.25 + k * (2.2 / 34), pts, c: col0 }); k++;
  }
  // heap at center
  const HN = 1400; const heap = inst(GEO.blob, HN); scene.add(heap); const HP = [];
  for (let i = 0; i < HN; i++) { const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 2.9; const y = 0.25 + Math.max(0, (1 - (rr / 2.9) ** 2)) * 2.2 * (0.6 + r() * 0.4); HP.push({ x: Math.cos(a) * rr, y, z: Math.sin(a) * rr, s: 0.26 + r() * 0.1 }); heap.setColorAt(i, new THREE.Color(FLOWER_COLORS[(r() * 12) | 0])); }
  HP.sort((a, b) => a.y - b.y);
  const FN = 420; const fly = inst(GEO.blob, FN); scene.add(fly); const FP = []; const tv = new THREE.Vector3();
  for (let i = 0; i < FN; i++) { const b = beds[(r() * beds.length) | 0]; FP.push({ a: V(b.x + (r() - 0.5) * 4, 1, b.z + (r() - 0.5) * 3), b: V((r() - 0.5) * 3, 1.5 + r(), (r() - 0.5) * 3), t: 5.7 + r() * 5.2, h: 3 + r() * 3 }); fly.setColorAt(i, b.c); }
  return {
    start, scene, cam,
    update(lt) {
      const a0 = 0.95 - lt * 0.045;
      rig(cam, [[0, [Math.sin(0.95) * 62, 46, Math.cos(0.95) * 62], [0, 0, 0], 40], [5.5, [Math.sin(0.7) * 44, 30, Math.cos(0.7) * 44], [0, 0, 0]], [11.8, [Math.sin(0.42) * 22, 13, Math.cos(0.42) * 22], [0, 1.4, 0]]], lt);
      let idx = 0;
      for (const b of beds) {
        const a = clamp((lt - b.t) / 0.35); b.g.visible = a > 0; b.g.scale.set(1, Math.max(0.001, backOut(a)), 1);
        for (const p of b.pts) { if (a <= 0) hideInst(fl, idx); else setInst(fl, idx, p[0], p[1] * backOut(a), p[2], p[3] * backOut(a)); idx++; }
      }
      doneInst(fl);
      const hp = clamp((lt - 6.2) / 5.4);
      for (let i = 0; i < HN; i++) { if (i / HN > hp) { hideInst(heap, i); continue; } const q = HP[i]; setInst(heap, i, q.x, q.y, q.z, q.s); }
      doneInst(heap);
      for (let i = 0; i < FN; i++) { const q = FP[i]; const s = (lt - q.t) / 1.1; if (s < 0 || s > 1) { hideInst(fly, i); continue; } arc(tv, q.a, q.b, s, q.h); setInst(fly, i, tv.x, tv.y, tv.z, 0.3); }
      doneInst(fly);
    },
    hud(ctx, lt, t) {
      pill(ctx, 'మీరే · [TTD గార్డెన్ డిపార్ట్‌మెంట్]', W / 2, H * 0.17, win(lt, 0.25, 3.2), { size: 52, s: 0.9 + 0.1 * pop(lt, 0.25) });
      const n = Math.round(clamp((lt - 3.25) / 2.2) * 34);
      bigStat(ctx, String(n), 'తోటలు', W / 2, H * 0.2, win(lt, 3.2, 5.8), 0.85 + 0.15 * pop(lt, 3.2));
      bigStat(ctx, '~500', 'కిలోల పూలు · రోజూ', W / 2, H * 0.2, win(lt, 6.0, 12.5), 0.85 + 0.15 * pop(lt, 6.0));
    },
  };
}

// ---------------- S4: making garland ----------------
export function S4(start) {
  const scene = newScene({ env: 0.55, bg: 0x3a2a1e }); const cam = newCam(40);
  dayLights(scene, { sun: [4, 12, 6], size: 10, intensity: 2.6, hemi: 0.9, sky: 0xfff1dd, ground: 0x4a3626, far: 50 });
  const table = box(10, 0.6, 16, std(0x8a5a33, { roughness: 0.6 })); table.position.y = -0.3; scene.add(table);
  const grain = box(10.05, 0.02, 16.05, std(0x7b4f2c, { roughness: 0.7 }), { cast: false }); grain.position.y = 0.005; scene.add(grain);
  const back = box(40, 20, 0.4, std(0x5b3a26, { roughness: 1 }), { cast: false }); back.position.set(0, 6, -7); scene.add(back);
  const r = rng(41); const piles = [];
  const pileN = 70; const pim = inst(GEO.marigold, 12 * pileN); scene.add(pim);
  for (let k = 0; k < 12; k++) {
    const px = (k < 6 ? -3.1 : 3.1), pz = -5.2 + (k % 6) * 1.75; piles.push(V(px, 0.4, pz));
    for (let i = 0; i < pileN; i++) { const aa = r() * 6.28, rr = Math.sqrt(r()) * 0.75; const y = 0.12 + (1 - (rr / 0.75) ** 2) * 0.5 * r(); setInst(pim, k * pileN + i, px + Math.cos(aa) * rr, y, pz + Math.sin(aa) * rr, 0.13 + r() * 0.04, r() * 6, r() * 6, 0); pim.setColorAt(k * pileN + i, new THREE.Color(FLOWER_COLORS[k]).offsetHSL(0, 0, (r() - 0.5) * 0.08)); }
  }
  doneInst(pim);
  const lim = inst(GEO.leaf, 6 * 50); scene.add(lim); const lp = [];
  for (let k = 0; k < 6; k++) { const px = (k - 2.5) * 1.2, pz = 6.3; lp.push(V(px, 0.3, pz)); for (let i = 0; i < 50; i++) { const aa = r() * 6.28, rr = Math.sqrt(r()) * 0.5; setInst(lim, k * 50 + i, px + Math.cos(aa) * rr, 0.06 + r() * 0.25, pz + Math.sin(aa) * rr, 0.2, r() * 0.5, r() * 6, r() * 0.5); lim.setColorAt(k * 50 + i, new THREE.Color(LEAF_COLORS[k])); } }
  doneInst(lim);
  // garland target curve
  const curve = new THREE.CatmullRomCurve3([V(0.4, 0.22, -5.2), V(-0.9, 0.22, -3.2), V(0.9, 0.22, -1.2), V(-0.9, 0.22, 0.8), V(0.9, 0.22, 2.8), V(-0.2, 0.22, 4.6)]);
  const GN = 150; const gf = inst(GEO.marigold, GN); const gl = inst(GEO.leaf, GN); scene.add(gf, gl); const GP = []; const tv = new THREE.Vector3(), tp = new THREE.Vector3();
  for (let i = 0; i < GN; i++) { const isLeaf = i % 6 === 5; const src = isLeaf ? lp[(i / 6 | 0) % 6] : piles[i % 12]; curve.getPointAt(i / (GN - 1), tp); GP.push({ leaf: isLeaf, src: src.clone(), dst: tp.clone(), t: 0.9 + i / GN * 4.0, rot: r() * 6 }); (isLeaf ? gl : gf).setColorAt(i, new THREE.Color(isLeaf ? LEAF_COLORS[i % 6] : FLOWER_COLORS[i % 12])); }
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [0, 17, 10], [0, 0, 0.6], 40], [3, [0.4, 15.5, 9], [0, 0, 0.4]], [6.4, [0.9, 12.5, 7.5], [0, 0, 0.2]]], lt);
      for (let i = 0; i < GN; i++) {
        const q = GP[i]; const s = clamp((lt - q.t) / 0.55); const im = q.leaf ? gl : gf; const om = q.leaf ? gf : gl; hideInst(om, i);
        if (lt < q.t) { hideInst(im, i); continue; }
        arc(tv, q.src, q.dst, ease(s), 1.4);
        setInst(im, i, tv.x, tv.y, tv.z, q.leaf ? 0.17 : 0.14, q.rot, q.rot, 0);
      }
      doneInst(gf); doneInst(gl);
    },
    hud(ctx, lt) {
      pill(ctx, '[12] రకాల పూలు', W / 2, H * 0.15, win(lt, 0.3, 7), { size: 56, s: 0.9 + 0.1 * pop(lt, 0.3) });
      pill(ctx, '+ [6] రకాల సువాసన ఆకులు', W / 2, H * 0.215, win(lt, 2.2, 7), { size: 50, s: 0.9 + 0.1 * pop(lt, 2.2) });
    },
  };
}

// ---------------- S5: wilts, can't give, can't throw ----------------
export function S5(start) {
  const scene = newScene({ env: 0.35 }); const cam = newCam(42);
  const A = altarSet(scene);
  const gar = new Garland({ points: [[-2.1, 2.36, -0.12], [-1.95, 1.25, 0.12], [-1.3, 0.45, 0.34], [0, 0.12, 0.42], [1.3, 0.45, 0.34], [1.95, 1.25, 0.12], [2.1, 2.36, -0.12]], beads: 120, scale: 0.105, seed: 12 });
  scene.add(gar.group);
  const people = []; const cols = [[0xb5223a, 0xf2c14e], [0x1f6fb2, 0xffffff], [0x2e8b57, 0xffd27a], [0x7b2d8b, 0xffb3d9], [0xd35400, 0x2c3e50]];
  for (let i = 0; i < 5; i++) { const p = mkPerson({ body: cols[i][0], accent: cols[i][1], female: i % 2 === 0, s: 1.05 }); p.position.set(3.2 + i * 0.75, -1.0, 4.2 - i * 0.5); p.rotation.y = -0.9; scene.add(p); people.push(p); }
  const rail = std(0xb8bec4, { metalness: 0.9, roughness: 0.3 });
  for (const dz of [-0.6, 0.6]) { const rl = mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.6, 10), rail); rl.rotation.z = Math.PI / 2; rl.rotation.y = 0.58; rl.position.set(4.7, -0.1, 3.2 + dz); scene.add(rl); }
  const bin = makeBin(1.0); bin.position.set(-2.6, -1.0, 4.4); scene.add(bin);
  const P = { home: V(0, 0, 0), ppl: V(2.6, -0.4, 3.4), bin: V(-2.6, 0.2, 4.4), mid: V(0, 0.1, 3.6) };
  const gp = new THREE.Vector3();
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [0, 1.3, 11.4], [0, 1.1, 0], 40], [3.2, [0.2, 1.3, 11.0], [0.2, 1.0, 0.5]], [5.2, [2.8, 1.6, 12.0], [3.4, 0.2, 3.2], 42], [7.4, [1.2, 1.7, 12.6], [1.0, 0.3, 3.2]], [9.0, [-2.3, 1.5, 11.8], [-2.4, 0.3, 3.8]], [11.1, [0, 1.4, 11.0], [0, 0.6, 2.6]]], lt);
      const tl = clamp((lt - 0.2) / 3.0); const wilt = ease(tl);
      const night = tl > 0 && tl < 1 ? Math.abs(Math.sin(tl * Math.PI * 2)) : 0;
      A.key.intensity = 2.3 * (1 - 0.75 * night);
      for (const d of A.diyas) d.pl.intensity = 9 * flicker(d.f, lt);
      // garland path
      const s1 = ease(clamp((lt - 3.6) / 1.5)), s2 = ease(clamp((lt - 7.3) / 1.4)), s3 = ease(clamp((lt - 9.4) / 1.0));
      gp.copy(P.home).lerp(P.ppl, s1); if (s2 > 0) gp.lerpVectors(P.ppl, P.bin, s2); if (s3 > 0) gp.lerpVectors(P.bin, P.mid, s3);
      gar.group.position.copy(gp); gar.group.position.y += Math.sin(lt * 2.2) * 0.04 * (s1 > 0 ? 1 : 0);
      gar.group.scale.setScalar(lerp(1, 0.75, s1));
      gar.update({ wilt: Math.max(wilt, s1 > 0 ? 1 : 0), t: lt, sway: 0.02 });
      people.forEach((p, i) => { p.rotation.y = -1.2 + Math.sin(lt * 1.5 + i) * 0.08; });
    },
    hud(ctx, lt) {
      const [px, py] = project(V(2.6, 0.4, 3.4), cam); iconX(ctx, px, py - 60, 200 * pop(lt, 4.6), win(lt, 4.6, 7.4));
      const [bx, by] = project(V(-2.6, 0.6, 4.4), cam); iconX(ctx, bx, by - 40, 200 * pop(lt, 8.0), win(lt, 8.0, 9.6));
      iconQ(ctx, W / 2, H * 0.3, 190 * pop(lt, 9.5), win(lt, 9.5, 12));
    },
  };
}

// ---------------- S6: Poola Bavi ----------------
function wellRing(r0 = 1.2, h = 1.0, front = true) {
  const g = new THREE.Group(); const st = std(0x9c8f7c, { roughness: 0.95 });
  const half = (a0) => { const m = mesh(new THREE.CylinderGeometry(r0 + 0.35, r0 + 0.35, h, 40, 1, true, a0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x9c8f7c, roughness: 0.95, side: THREE.DoubleSide, transparent: true })); m.position.y = h / 2; return m; };
  const back = half(Math.PI / 2); const fr = half(-Math.PI / 2);
  const lipB = mesh(new THREE.TorusGeometry(r0 + 0.35, 0.16, 10, 40, Math.PI), st); lipB.rotation.x = -Math.PI / 2; lipB.rotation.z = Math.PI; lipB.position.y = h;
  const lipF = mesh(new THREE.TorusGeometry(r0 + 0.35, 0.16, 10, 40, Math.PI), new THREE.MeshStandardMaterial({ color: 0x9c8f7c, roughness: 0.95, transparent: true })); lipF.rotation.x = -Math.PI / 2; lipF.position.y = h;
  g.add(back, lipB); if (front) g.add(fr, lipF);
  g.userData.front = [fr, lipF];
  return g;
}
export function S6(start) {
  const scene = newScene({ env: 0.55, fog: [0xdfe9f2, 60, 260] }); const cam = newCam(40);
  makeSky(scene, { seed: 6 });
  dayLights(scene, { sun: [-30, 60, 40], size: 30, intensity: 3.0, hemi: 1.0 });
  const R = 1.25, D = 6.5;
  const sh = new THREE.Shape(); sh.moveTo(-26, -30); sh.lineTo(26, -30); sh.lineTo(26, 0); sh.lineTo(R, 0); sh.absarc(0, 0, R, 0, -Math.PI, true); sh.lineTo(-26, 0); sh.closePath();
  const eg = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 40 }); eg.rotateX(Math.PI / 2);
  const tc = document.createElement('canvas'); tc.width = tc.height = 256; const tg = tc.getContext('2d'); tg.fillStyle = '#cbbfa8'; tg.fillRect(0, 0, 256, 256); tg.strokeStyle = '#a8997f'; tg.lineWidth = 6; for (let i = 0; i <= 256; i += 128) { tg.beginPath(); tg.moveTo(i, 0); tg.lineTo(i, 256); tg.moveTo(0, i); tg.lineTo(256, i); tg.stroke(); }
  const tt = new THREE.CanvasTexture(tc); tt.colorSpace = THREE.SRGBColorSpace; tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(0.4, 0.4);
  const ground = mesh(eg, [new THREE.MeshStandardMaterial({ map: tt, roughness: 0.85 }), std(0x7a5636, { roughness: 1 })], { cast: false }); scene.add(ground);
  for (const [y0, c] of [[-1.4, 0x6b4a2e], [-2.9, 0x84603c], [-4.6, 0x5e412a]]) { const s = box(52, 0.35, 0.05, std(c, { roughness: 1 }), { cast: false }); s.position.set(0, y0, 0.03); scene.add(s); }
  const front = box(52, D, 14, new THREE.MeshStandardMaterial({ map: tt.clone(), roughness: 0.85, transparent: true })); front.material.map.repeat.set(5, 1.4); front.position.set(0, -D / 2, 7); scene.add(front);
  const rock = box(80, 10, 60, std(0x3e2c1f, { roughness: 1 }), { cast: false }); rock.position.set(0, -D - 5, -10); scene.add(rock);
  const wellBottom = mesh(new THREE.CircleGeometry(R, 32), std(0x2a1d14)); wellBottom.rotation.x = -Math.PI / 2; wellBottom.position.y = -D + 0.01; scene.add(wellBottom);
  const ring = wellRing(R, 0.95); scene.add(ring);
  const vim = makeVimana({ s: 0.95 }); vim.position.set(0, 0, -22); scene.add(vim);
  const pm = std(0xefe4cc, { roughness: 0.85 });
  for (let i = -6; i <= 6; i++) { if (Math.abs(i) < 2) continue; const c = box(0.7, 4.5, 0.7, pm); c.position.set(i * 2.4, 2.25, -9); scene.add(c); }
  const roof = box(34, 0.6, 3, pm); roof.position.set(0, 4.8, -9); scene.add(roof);
  for (const sx of [-1, 1]) { const ww = box(14, 4, 0.6, pm); ww.position.set(sx * 16, 2, -9.5); scene.add(ww); }
  // garlands falling + pile at bottom
  const gars = []; for (let i = 0; i < 6; i++) { const g = ringGarland(0.55, 30, 50 + i); scene.add(g.group); gars.push({ g, t: 5.4 + i * 0.6, x: (i % 3 - 1) * 0.25, rot: i }); }
  const PN = 500; const pile = inst(GEO.marigold, PN); scene.add(pile); const r = rng(61); const PP = [];
  for (let i = 0; i < PN; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * (R - 0.15); PP.push({ x: Math.cos(a) * rr, z: Math.sin(a) * rr, y: -D + 0.1 + r() * 0.9 * (1 - rr / R), s: 0.12 + r() * 0.05 }); pile.setColorAt(i, new THREE.Color([0xff7b00, 0xfff6e0, 0xc8102e, 0xffa31a][i % 4])); }
  PP.sort((a, b) => a.y - b.y);
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [9, 11, 26], [0, 3, -8], 40], [3.0, [3.5, 5.5, 13], [0, 0.4, 0]], [5.2, [1.0, 0.5, 15.5], [0, -2.6, -0.6]], [8.0, [0.3, -1.6, 14.8], [0, -3.6, -0.8]], [11.2, [0.9, -1.2, 15.5], [0, -3.4, -0.8]]], lt);
      const f = 1 - sstep(4.2, 5.2, lt); front.material.opacity = f; front.visible = f > 0.01; for (const m of ring.userData.front) { m.material.opacity = f; m.visible = f > 0.01; }
      for (const q of gars) {
        const s = (lt - q.t) / 1.4; q.g.group.visible = s > 0 && s < 1.05;
        q.g.group.position.set(q.x, lerp(3.5, -D + 0.7, clamp(s * s)), 0); q.g.group.rotation.set(0.3 * Math.sin(lt * 2 + q.rot), q.rot, 0.2); q.g.update({ t: lt });
      }
      const pp = clamp((lt - 6.4) / 4.0); for (let i = 0; i < PN; i++) { if (i / PN > pp) { hideInst(pile, i); continue; } const q = PP[i]; setInst(pile, i, q.x, q.y, q.z, q.s, i, i * 2, 0); }
      doneInst(pile);
    },
    hud(ctx, lt) {
      const [x, y] = project(V(0, 1.6, 0), cam);
      pill(ctx, '[పూల బావి]', Math.min(Math.max(x, 260), W - 260), Math.max(y - 120, H * 0.13), win(lt, 3.0, 5.0), { size: 64, s: 0.9 + 0.1 * pop(lt, 3.0) });
      pill(ctx, '[పూల బావి]', W / 2, H * 0.16, win(lt, 5.0, 11.5), { size: 64 });
      pill(ctx, 'ఇంకెవరూ వాడరు', W / 2, H * 0.235, win(lt, 9.1, 11.5), { size: 48, s: 0.9 + 0.1 * pop(lt, 9.1) });
    },
  };
}

// ---------------- S7: many TTD temples -> heap -> rot ----------------
export function S7(start) {
  const scene = newScene({ env: 0.55, fog: [0xd9e6f2, 90, 420] }); const cam = newCam(42);
  makeSky(scene, { seed: 7 });
  dayLights(scene, { sun: [-40, 80, 50], size: 60, intensity: 3.0 });
  const h = (x, z) => 0.3 * noise.noise(x * 0.05, z * 0.05) + sstep(60, 160, Math.hypot(x, z + 40)) * 22 * (0.6 + 0.4 * noise.noise(x * 0.02, z * 0.02));
  scene.add(makeTerrain({ size: 460, seg: 160, h, colorFn: grassColor }));
  const samp = (r) => { const a = r() * 6.28, d = 45 + r() * 150; const x = Math.cos(a) * d, z = Math.sin(a) * d - 20; return [x, h(x, z) - 0.2, z]; };
  scene.add(makeForest(1600, samp, { seed: 8 }));
  const temples = []; const cols = [[0xeee2c8, 0xc9772f], [0xf3e9d2, 0x2e7d5b], [0xefe0c0, 0xb03a2e], [0xf1e5cf, 0x2c5aa0], [0xece0c4, 0xd49b2a], [0xf4ead6, 0x8e44ad]];
  for (let i = 0; i < 6; i++) { const a = Math.PI * (0.15 + 0.7 * i / 5); const x = -Math.cos(a) * 30, z = -Math.sin(a) * 22 - 6; const g = makeGopuram({ tiers: 4 + (i % 2), color: cols[i][0], accent: cols[i][1], s: 0.85 }); g.position.set(x, h(x, z) - 0.2, z); g.lookAt(0, g.position.y, 10); scene.add(g); temples.push(V(x, 6, z)); }
  const r = rng(71); const HN = 1600; const heap = inst(GEO.marigold, HN); scene.add(heap); const HP = [];
  const fresh = [0xff7b00, 0xfff6e0, 0xc8102e, 0xffb300, 0xff5c8a]; const rot = new THREE.Color(0x4b3520); const tc = new THREE.Color();
  for (let i = 0; i < HN; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * 4.2; HP.push({ x: Math.cos(a) * rr, y: 0.2 + (1 - (rr / 4.2) ** 2) * 3.2 * (0.55 + r() * 0.45), z: Math.sin(a) * rr + 8, s: 0.24 + r() * 0.08, c: new THREE.Color(fresh[i % 5]), k: r() }); }
  HP.sort((a, b) => a.y - b.y);
  const gars = []; for (let i = 0; i < 30; i++) { const g = ringGarland(0.7, 24, 80 + i); scene.add(g.group); gars.push({ g, a: temples[i % 6], b: V((r() - 0.5) * 4, 2.5, 8 + (r() - 0.5) * 3), t: 3.3 + (i / 30) * 5.2, rot: r() * 6 }); }
  const flies = inst(new THREE.SphereGeometry(0.06, 6, 4), 60, new THREE.MeshStandardMaterial({ color: 0x111111 })); scene.add(flies);
  const tv = new THREE.Vector3();
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [0, 14, 44], [0, 6, -14], 42], [4, [3, 15, 40], [0, 4, -2]], [8.8, [3, 12, 28], [0, 1.8, 6]], [12.2, [1, 8.5, 18], [0, 1.4, 8]]], lt);
      const hp = clamp((lt - 4.5) / 4.4), rotK = sstep(8.8, 11.0, lt);
      for (let i = 0; i < HN; i++) { const q = HP[i]; if (i / HN > hp) { hideInst(heap, i); continue; } setInst(heap, i, q.x, q.y - rotK * 0.25 * (q.y / 3), q.z, q.s * (1 - 0.25 * rotK), i, i * 3, 0); tc.copy(q.c).lerp(rot, clamp(rotK * (0.7 + q.k * 0.5))); heap.setColorAt(i, tc); }
      doneInst(heap);
      for (const q of gars) { const s = (lt - q.t) / 1.6; q.g.group.visible = s > 0 && s < 1; if (!q.g.group.visible) continue; arc(tv, q.a, q.b, ease(s), 5); q.g.group.position.copy(tv); q.g.group.rotation.set(Math.sin(lt * 3 + q.rot), q.rot + lt, 0); q.g.update({}); }
      for (let i = 0; i < 60; i++) { const k = sstep(9.2, 10.0, lt); if (k <= 0) { hideInst(flies, i); continue; } const a = lt * (1.5 + (i % 7) * 0.3) + i; setInst(flies, i, Math.cos(a) * (2 + (i % 5) * 0.5), 3 + Math.sin(a * 1.7) * 1.2 + (i % 3), 8 + Math.sin(a) * (2 + (i % 4) * 0.4), k); }
      doneInst(flies);
    },
    hud(ctx, lt) {
      pill(ctx, 'కుళ్లిపోయి [చెత్త]', W / 2, H * 0.17, win(lt, 9.0, 12.5), { size: 60, bg: 'rgba(120,10,10,0.82)', edge: '#ff6b6b', s: 0.9 + 0.1 * pop(lt, 9.0) });
    },
  };
}

// ---------------- S8: process line ----------------
function packTexture(name, hue) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, `hsl(${hue},70%,32%)`); gr.addColorStop(1, `hsl(${hue},75%,48%)`); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#f5c542'; g.lineWidth = 12; g.strokeRect(10, 10, 492, 236);
  g.fillStyle = '#fff'; g.font = `bold 78px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 256, 112);
  g.font = `bold 40px ${FONT}`; g.fillStyle = '#ffe9a8'; g.fillText('అగరబత్తి', 256, 196);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const BRANDS = [['అభయహస్త', 20], ['తందనాన', 280], ['దివ్యపాద', 40], ['ఆకృష్టి', 330], ['సృష్టి', 200], ['తుష్టి', 150], ['దృష్టి', 0]];
function packBox(i, s = 1) { const [n, hue] = BRANDS[i % 7]; const lab = new THREE.MeshStandardMaterial({ map: packTexture(n, hue), roughness: 0.5 }); const side = std(new THREE.Color().setHSL(hue / 360, 0.7, 0.3), { roughness: 0.5 }); const m = mesh(new THREE.BoxGeometry(2, 1, 0.5), [side, side, side, side, lab, side]); m.scale.setScalar(s); return m; }

function factoryRoom(scene, len = 60) {
  const floor = box(len + 20, 0.2, 30, std(0xcfc9bd, { roughness: 0.6 }), { cast: false }); floor.position.set(len / 2, -0.1, 0); scene.add(floor);
  const wall = box(len + 20, 14, 0.4, std(0xe9e3d6, { roughness: 0.95 }), { cast: false }); wall.position.set(len / 2, 7, -7); scene.add(wall);
  const winM = new THREE.MeshBasicMaterial({ color: 0xcfe8ff, toneMapped: false });
  for (let x = -6; x < len + 8; x += 7) { const w = mesh(new THREE.PlaneGeometry(4.2, 3), winM, { cast: false, recv: false }); w.position.set(x, 7.5, -6.78); scene.add(w); }
  const stripe = box(len + 20, 0.04, 0.4, std(0xf5c542), { cast: false }); stripe.position.set(len / 2, 0.02, 3.2); scene.add(stripe);
}
export function S8(start) {
  const scene = newScene({ env: 0.7, bg: 0xe9e3d6 }); const cam = newCam(44);
  dayLights(scene, { sun: [10, 26, 18], size: 40, intensity: 2.4, hemi: 1.1, target: [22, 0, 0], sky: 0xfffaf0, ground: 0x8a8070, far: 100 });
  factoryRoom(scene, 50);
  const r = rng(81); const mixC = [0xff7b00, 0xfff6e0, 0xc8102e, 0xffb300, 0xff5c8a, 0x9b3fb5];
  // heap
  const HN = 500; const heap = inst(GEO.marigold, HN); scene.add(heap);
  for (let i = 0; i < HN; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * 2.2; setInst(heap, i, Math.cos(a) * rr, 0.15 + (1 - (rr / 2.2) ** 2) * 1.6 * r(), Math.sin(a) * rr, 0.2, r() * 6, r() * 6, 0); heap.setColorAt(i, new THREE.Color(mixC[i % 6])); }
  doneInst(heap);
  const steel = std(0xaab4bd, { metalness: 0.7, roughness: 0.35 }), teal = std(0x2a7f8a, { roughness: 0.5, metalness: 0.2 }), yel = std(0xf5c542, { roughness: 0.5 });
  // station 1: sorting table x=9
  const t1 = box(6, 0.2, 3, steel); t1.position.set(9, 1.0, 0); scene.add(t1); for (const [dx, dz] of [[-2.8, -1.3], [2.8, -1.3], [-2.8, 1.3], [2.8, 1.3]]) { const l = box(0.12, 1, 0.12, steel); l.position.set(9 + dx, 0.5, dz); scene.add(l); }
  const SN = 160; const sf = inst(GEO.marigold, SN); scene.add(sf); const SP = [];
  for (let i = 0; i < SN; i++) { SP.push({ x: 9 + (r() - 0.5) * 5, z: (r() - 0.5) * 2.4, c: mixC[i % 6] }); sf.setColorAt(i, new THREE.Color(mixC[i % 6])); }
  const binT = box(1.4, 1.2, 1.2, std(0x666e75)); binT.position.set(12.5, 0.6, -2.4); scene.add(binT);
  const binP = box(1.4, 1.2, 1.2, std(0x2c6fb2)); binP.position.set(10.6, 0.6, -2.4); scene.add(binP);
  const threads = []; for (let i = 0; i < 7; i++) { const pts = []; const x0 = 7 + i * 0.7; for (let k = 0; k < 8; k++) pts.push(V(x0 + k * 0.25, 1.15 + Math.sin(k) * 0.03, -0.9 + k * 0.25 + Math.sin(k * 2 + i) * 0.1)); const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.025, 6); const tm = mesh(tg, std(0xf4f1ea)); scene.add(tm); threads.push({ m: tm, t: 3.8 + i * 0.3 }); }
  const plast = []; for (let i = 0; i < 8; i++) { const pm = mesh(new THREE.PlaneGeometry(0.45, 0.35), new THREE.MeshStandardMaterial({ color: 0x7fc8ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, roughness: 0.2 })); pm.position.set(7.5 + i * 0.6, 1.13, 0.8 - (i % 3) * 0.5); pm.rotation.x = -Math.PI / 2; scene.add(pm); plast.push({ m: pm, p0: pm.position.clone(), t: 4.6 + i * 0.22 }); }
  // station 2: drying rack x=18
  const rack = new THREE.Group(); for (const [dx, dz] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) { const p = box(0.1, 3.2, 0.1, steel); p.position.set(dx, 1.6, dz); rack.add(p); }
  const DN = 4 * 50; const df = inst(GEO.marigold, DN); scene.add(df); const DP = [];
  for (let k = 0; k < 4; k++) { const tr = box(4.2, 0.08, 2.1, std(0x9b8565)); tr.position.y = 0.55 + k * 0.75; rack.add(tr); for (let i = 0; i < 50; i++) DP.push({ x: 18 + (r() - 0.5) * 3.8, y: 0.68 + k * 0.75, z: (r() - 0.5) * 1.8, c: new THREE.Color(mixC[i % 6]) }); }
  rack.position.x = 18; scene.add(rack);
  const heat = new THREE.PointLight(0xff7a2a, 0, 9, 1.5); heat.position.set(18, 3.6, 1.2); scene.add(heat);
  // station 3: grinder x=26
  const gr = new THREE.Group(); const gb = box(2.6, 2.0, 2.0, teal); gb.position.y = 1; gr.add(gb);
  const hop = mesh(new THREE.CylinderGeometry(1.0, 0.4, 1.1, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xaab4bd, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide })); hop.position.y = 2.55; gr.add(hop);
  const drum = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 24), yel); drum.rotation.x = Math.PI / 2; drum.position.set(0, 1.2, 1.06); gr.add(drum);
  const spoke = box(0.9, 0.12, 0.12, std(0x333333)); spoke.position.set(0, 1.2, 1.24); gr.add(spoke);
  const tray = box(2.2, 0.15, 1.4, steel); tray.position.set(0, 0.1, 1.9); gr.add(tray);
  const powder = mesh(new THREE.ConeGeometry(0.85, 0.9, 32), std(0x7a5634, { roughness: 1 })); powder.position.set(0, 0.17, 1.9); gr.add(powder);
  gr.position.x = 26; scene.add(gr);
  // station 4: dough + sticks x=35
  const bowl = lathed([[0, 0], [0.8, 0], [1.2, 0.3], [1.35, 0.8], [1.3, 0.82], [1.12, 0.32], [0, 0.08]], std(0xc0c8cf, { metalness: 0.8, roughness: 0.3 }), 40); bowl.position.set(33.6, 1.0, 2.2); scene.add(bowl);
  const stand = box(2.8, 1.0, 2.8, steel); stand.position.set(33.6, 0.5, 2.2); scene.add(stand);
  const dough = mesh(new THREE.SphereGeometry(0.75, 32, 20), std(0x5e3b22, { roughness: 1 })); dough.position.set(33.6, 1.45, 2.2); dough.scale.y = 0.6; scene.add(dough);
  const sticks = []; const bam = std(0xd9b77a, { roughness: 0.8 }), coat = std(0x4a2c18, { roughness: 1 });
  const holder = box(3.6, 0.3, 0.6, std(0x6b4a2a)); holder.position.set(36.1, 0.15, 0); scene.add(holder);
  for (let i = 0; i < 14; i++) { const x = 34.6 + i * 0.22; const s = mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.6, 8), bam); s.position.set(x, 1.6, 0); scene.add(s); const c = mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.8, 10), coat); c.position.set(x, 0.3, 0); c.geometry.translate(0, 0.9, 0); c.position.y = 0.6; scene.add(c); sticks.push({ c, t: 11.6 + i * 0.2 }); }
  // station 5: drying + pack x=44
  const dtray = box(4, 0.1, 2.2, std(0x9b8565)); dtray.position.set(43, 1.0, -1.2); scene.add(dtray); const dstand = box(4, 1, 2.2, steel); dstand.position.set(43, 0.45, -1.2); scene.add(dstand);
  const lyN = 40; const ly = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 8), coat, lyN); for (let i = 0; i < lyN; i++) { const o = new THREE.Object3D(); o.position.set(41.2 + (i % 20) * 0.18, 1.1, -1.7 + Math.floor(i / 20) * 1.0); o.rotation.x = Math.PI / 2; o.updateMatrix(); ly.setMatrixAt(i, o.matrix); } ly.castShadow = true; scene.add(ly);
  const pk = packBox(0, 1.0); pk.position.set(45.5, 1.0, 1.2); scene.add(pk);
  const lid = box(2.0, 0.08, 0.52, std(0x8a1c1c)); const lidPivot = new THREE.Group(); lidPivot.position.set(45.5, 1.5, 0.95); lid.position.set(0, 0, 0.26); lidPivot.add(lid); scene.add(lidPivot);
  const stack = []; for (let i = 0; i < 6; i++) { const b = packBox(i + 1, 0.8); b.position.set(48 + (i % 3) * 1.7, 0.4 + Math.floor(i / 3) * 0.8, 0.3); scene.add(b); stack.push({ b, t: 16.4 + i * 0.15 }); }
  const dc = new THREE.Color(0xb08a55), tc = new THREE.Color();
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [2, 12, 22], [6, 1, 0], 44], [3.4, [9, 6.0, 11], [9, 1.1, 0]], [6.8, [10, 6.0, 11], [9.5, 1.1, 0]], [7.9, [18, 6.2, 11.5], [18, 1.6, 0]], [8.9, [18.6, 6.0, 11.2], [18.4, 1.6, 0]], [9.7, [26, 5.4, 10.5], [26, 1.2, 0.8]], [10.6, [26.4, 5.2, 10.2], [26.2, 1.0, 1.0]], [11.6, [35, 5.8, 10.5], [35, 1.3, 0]], [15.0, [36, 5.6, 10.0], [35.6, 1.3, 0]], [16.0, [44.5, 5.4, 10.4], [45, 1.1, 0]], [18.2, [45.5, 4.8, 9.0], [45.5, 1.0, 0.5]]], lt);
      const sort = clamp((lt - 5.6) / 1.6);
      for (let i = 0; i < SN; i++) { const q = SP[i]; const tx = lerp(q.x, 8 + (i % 6) * 0.9, sort), tz = lerp(q.z, 0.5 + (Math.floor(i / 6) % 3) * 0.3 - 0.4, sort); setInst(sf, i, tx, 1.22, tz, 0.17, i, i, 0); }
      doneInst(sf);
      for (const th of threads) { const s = ease(clamp((lt - th.t) / 0.9)); th.m.position.set(s * (12.5 - 9) * 0.6, s * 1.8 * Math.sin(Math.PI * s) - s * 0.5, -s * 1.5); th.m.visible = s < 0.98; }
      for (const p of plast) { const s = ease(clamp((lt - p.t) / 0.8)); const tx = 10.6 + (p.p0.x - 10) * 0.1; p.m.position.set(lerp(p.p0.x, tx, s), p.p0.y + Math.sin(Math.PI * s) * 1.6 - s * 0.4, lerp(p.p0.z, -2.4, s)); p.m.rotation.z = s * 4; p.m.visible = s < 0.98; }
      const dry = clamp((lt - 7.8) / 1.2); heat.intensity = 14 * win(lt, 7.6, 9.2);
      for (let i = 0; i < DN; i++) { const q = DP[i]; tc.copy(q.c).lerp(dc, dry); df.setColorAt(i, tc); setInst(df, i, q.x, q.y, q.z, 0.15 * (1 - 0.3 * dry), i, i, 0); }
      doneInst(df);
      drum.rotation.y = lt * 9; spoke.rotation.z = lt * 9;
      const pw = clamp((lt - 9.3) / 1.4); powder.scale.set(Math.max(0.01, pw), Math.max(0.01, pw), Math.max(0.01, pw)); powder.position.y = 0.17 + 0.45 * pw;
      dough.scale.set(1 + 0.05 * Math.sin(lt * 5), 0.6 + 0.04 * Math.sin(lt * 5 + 1), 1);
      for (const s of sticks) { const k = ease(clamp((lt - s.t) / 0.7)); s.c.scale.set(1, Math.max(0.001, k), 1); s.c.visible = k > 0; }
      const lc = ease(clamp((lt - 16.0) / 0.7)); lidPivot.rotation.x = lerp(-1.9, 0, lc);
      for (const q of stack) { const k = clamp((lt - q.t) / 0.35); q.b.visible = k > 0; q.b.scale.setScalar(0.8 * backOut(k) + 0.0001); }
    },
    hud(ctx, lt) {
      pill(ctx, 'పూలు → [అగరబత్తి]', W / 2, H * 0.15, win(lt, 0.2, 3.5), { size: 62, s: 0.9 + 0.1 * pop(lt, 0.2) });
      const steps = [[3.5, 7.8, '1 · దారాలు, ప్లాస్టిక్ [వేరు]'], [7.8, 9.3, '2 · [ఎండబెట్టడం]'], [9.3, 10.9, '3 · మెత్తని [పొడి]'], [10.9, 15.4, '4 · ముద్ద + [వెదురు పుల్లలు]'], [15.4, 18.5, '5 · ఆరబెట్టి [ప్యాక్]']];
      for (const [a, b, tx] of steps) pill(ctx, tx, W / 2, H * 0.15, win(lt, a, b, 0.18), { size: 54, s: 0.9 + 0.1 * pop(lt, a) });
    },
  };
}

// ---------------- S9a: SV Goshala exterior ----------------
function cow(s = 1) {
  const g = new THREE.Group(); const w = std(0xf2efe8, { roughness: 0.8 });
  const b = box(2.0, 0.95, 0.85, w); b.position.y = 1.25; g.add(b);
  const hump = mesh(new THREE.SphereGeometry(0.3, 12, 8), w); hump.position.set(0.6, 1.8, 0); g.add(hump);
  const hd = box(0.6, 0.55, 0.45, w); hd.position.set(1.25, 1.55, 0); hd.rotation.z = -0.4; g.add(hd);
  for (const z of [-0.12, 0.12]) { const hn = mesh(new THREE.ConeGeometry(0.05, 0.35, 8), std(0x6b5a45)); hn.position.set(1.3, 1.95, z); hn.rotation.z = -0.3; g.add(hn); }
  for (const [x, z] of [[-0.75, -0.3], [-0.75, 0.3], [0.75, -0.3], [0.75, 0.3]]) { const l = mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.85, 8), w); l.position.set(x, 0.42, z); g.add(l); }
  const tail = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), w); tail.position.set(-1.05, 1.0, 0); tail.rotation.z = 0.2; g.add(tail);
  g.scale.setScalar(s); return g;
}
function S9a(start) {
  const scene = newScene({ env: 0.55, fog: [0xdfe9f2, 80, 400] }); const cam = newCam(42);
  makeSky(scene, { seed: 9 });
  dayLights(scene, { sun: [-30, 60, 40], size: 40, intensity: 3.0 });
  const h = (x, z) => 0.2 * noise.noise(x * 0.06, z * 0.06) + sstep(50, 170, Math.hypot(x, z + 60)) * 40 * (0.5 + 0.5 * noise.noise(x * 0.015, z * 0.015));
  scene.add(makeTerrain({ size: 520, seg: 160, h, colorFn: grassColor }));
  const samp = (r) => { for (;;) { const x = (r() - 0.5) * 300, z = -20 - r() * 180; if (Math.abs(x) < 14 && z > -30) continue; return [x, h(x, z) - 0.2, z]; } };
  scene.add(makeForest(1800, samp, { seed: 10 }));
  const shed = new THREE.Group(); const wallM = std(0xf0e6d2, { roughness: 0.9 });
  const body = box(22, 5.5, 10, wallM); body.position.y = 2.75; shed.add(body);
  const rs = new THREE.Shape(); rs.moveTo(-5.8, 0); rs.lineTo(5.8, 0); rs.lineTo(0, 3); rs.closePath();
  const rg = new THREE.ExtrudeGeometry(rs, { depth: 23, bevelEnabled: false }); rg.translate(0, 0, -11.5); const roof = mesh(rg, std(0xa8442a, { roughness: 0.8 })); roof.rotation.y = Math.PI / 2; roof.position.y = 5.5; shed.add(roof);
  for (let i = -4; i <= 4; i++) { const w = box(1.4, 1.2, 0.1, std(0x2c3e50, { roughness: 0.3 })); w.position.set(i * 2.3, 3.6, 5.03); shed.add(w); }
  const door = box(3.2, 3.4, 0.1, std(0x5b3a1e)); door.position.set(-6.5, 1.7, 5.03); shed.add(door);
  const sign = mesh(new THREE.PlaneGeometry(9, 2.2), new THREE.MeshStandardMaterial({ map: textTexture(['ఎస్వీ గోశాల', 'అగరబత్తి యూనిట్ · తిరుపతి'], { w: 1024, h: 256, size: 96 }), roughness: 0.6 }), { cast: false }); sign.position.set(3, 7.0, 5.2); shed.add(sign);
  for (const x of [-1.3, 7.3]) { const p = box(0.25, 2.2, 0.25, std(0x5b3a1e)); p.position.set(x, 5.8, 5.2); shed.add(p); }
  scene.add(shed);
  const cows = []; for (let i = 0; i < 3; i++) { const c = cow(1.0); c.position.set(-14 + i * 3.2, 0, 10 + (i % 2) * 2.5); c.rotation.y = 0.6 - i * 0.5; scene.add(c); cows.push(c); }
  const hay = mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.6, 24), std(0xd8b35a, { roughness: 1 })); hay.rotation.x = Math.PI / 2; hay.position.set(-9, 1.2, 13); scene.add(hay);
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [-14, 8, 40], [-2, 4, 0], 42], [3.6, [-6, 6.5, 32], [0, 4.5, 0]]], lt);
      cows.forEach((c, i) => c.rotation.y = 0.6 - i * 0.5 + Math.sin(lt + i) * 0.06);
    },
    hud(ctx, lt) { pill(ctx, '[తిరుపతి] · ఎస్వీ గోశాల', W / 2, H * 0.15, win(lt, 0.3, 3.6), { size: 56, s: 0.9 + 0.1 * pop(lt, 0.3) }); },
  };
}

// ---------------- S9b: 10 machines + 3.5 lakh ----------------
export function S9b(start) {
  const scene = newScene({ env: 0.7, bg: 0xe9e3d6 }); const cam = newCam(44);
  dayLights(scene, { sun: [6, 24, 16], size: 34, intensity: 2.4, hemi: 1.1, target: [14, 0, 0], sky: 0xfffaf0, ground: 0x8a8070, far: 100 });
  factoryRoom(scene, 34);
  const teal = std(0x2a7f8a, { roughness: 0.45, metalness: 0.25 }), yel = std(0xf5c542, { roughness: 0.5 }), dark = std(0x30363b, { roughness: 0.6 });
  const wheels = []; const mx = [];
  for (let i = 0; i < 10; i++) {
    const x = i * 3.3; const g = new THREE.Group(); const b = box(2.3, 2.3, 1.8, teal); b.position.y = 1.15; g.add(b);
    const tp = box(2.4, 0.25, 1.9, yel); tp.position.y = 2.4; g.add(tp);
    const hp = mesh(new THREE.CylinderGeometry(0.6, 0.25, 0.8, 20), std(0xaab4bd, { metalness: 0.7, roughness: 0.35 })); hp.position.y = 2.9; g.add(hp);
    const wh = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 20), dark); wh.rotation.z = Math.PI / 2; wh.position.set(1.2, 1.4, 0); g.add(wh); wheels.push(wh);
    const chute = box(0.9, 0.12, 1.2, std(0xaab4bd, { metalness: 0.7, roughness: 0.35 })); chute.position.set(0, 0.95, 1.4); chute.rotation.x = 0.35; g.add(chute);
    g.position.set(x, 0, -1.2); scene.add(g); mx.push(g);
  }
  const belt = box(36, 0.25, 1.4, dark); belt.position.set(15, 0.65, 1.6); scene.add(belt);
  const SN = 260; const st = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), std(0x4a2c18), SN); st.castShadow = true; scene.add(st); const o = new THREE.Object3D();
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [-8, 9, 18], [12, 1.5, -1], 44], [3, [-2, 8, 17], [14, 1.4, -0.5]], [6.2, [3, 7, 15], [16, 1.2, 0]]], lt);
      wheels.forEach((w, i) => w.rotation.x = lt * 6 + i);
      mx.forEach((m, i) => { const k = clamp((lt - 0.1 - i * 0.12) / 0.3); m.scale.set(1, Math.max(0.001, backOut(k)), 1); m.visible = k > 0; });
      const on = sstep(1.3, 1.8, lt);
      for (let i = 0; i < SN; i++) { const ph = ((lt * 0.12 + i / SN) % 1); const x = ph * 34 - 1; o.position.set(x, 0.82, 1.6 + Math.sin(i) * 0.4); o.rotation.set(Math.PI / 2, 0, 0.2 * Math.sin(i)); o.scale.setScalar(on); o.updateMatrix(); st.setMatrixAt(i, o.matrix); }
      st.instanceMatrix.needsUpdate = true;
    },
    hud(ctx, lt) {
      for (let i = 0; i < 10; i++) { const [x, y] = project(V(i * 3.3, 3.8, -1.2), cam); const a = win(lt, 0.15 + i * 0.12, 1.6); if (a > 0) { ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x, y, 34 * pop(lt, 0.15 + i * 0.12), 0, Math.PI * 2); ctx.fillStyle = GOLD; ctx.fill(); ctx.fillStyle = '#2a1600'; ctx.font = 'bold 36px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y + 2); ctx.restore(); } }
      bigStat(ctx, '10', 'మెషీన్లు', W / 2, H * 0.19, win(lt, 0.2, 1.55), 0.85 + 0.15 * pop(lt, 0.2));
      const n = 350000 * ease(clamp((lt - 1.6) / 3.4));
      bigStat(ctx, fmtIN(n), 'అగరబత్తీలు · రోజుకి', W / 2, H * 0.19, win(lt, 1.5, 6.5), 0.85 + 0.15 * pop(lt, 1.5));
    },
  };
}

// ---------------- S9c: 7 hills -> 7 brands ----------------
export function S9c(start) {
  const scene = newScene({ env: 0.6 }); const cam = newCam(40);
  const hem = new THREE.HemisphereLight(0xffe2c0, 0x553322, 1.3); scene.add(hem);
  const d = new THREE.DirectionalLight(0xfff0d8, 2.0); d.position.set(4, 8, 12); scene.add(d);
  const layers = [[0x3f5d4f, -60, 24], [0x2f4a40, -45, 18], [0x22382f, -32, 13]];
  for (const [c, z, hh] of []) {
    const sh = new THREE.Shape(); sh.moveTo(-80, -5);
    for (let i = 0; i <= 140; i++) { const x = -80 + i * (160 / 140); let y = 0; for (let k = 0; k < 7; k++) { const px = -48 + k * 16; y = Math.max(y, hh * (k === 3 ? 1.25 : 0.85 + 0.12 * Math.sin(k * 3 + z)) * Math.exp(-((x - px) ** 2) / 70)); } sh.lineTo(x, y + 2 * Math.sin(x * 0.3 + z)); }
    sh.lineTo(80, -5); sh.closePath();
    const m = mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: c, roughness: 1 }), { cast: false, recv: false }); m.position.z = z; scene.add(m);
  }
  const packs = []; for (let i = 0; i < 7; i++) { const b = packBox(i, 1.15); scene.add(b); packs.push(b); }
  return {
    start, scene, cam,
    bg: photoBG([{ img: 'sapthagiri', t0: 0, t1: 3.1, a: [0.5, 0.45, 1.0], b: [0.56, 0.42, 1.12] }]),
    update(lt) {
      rig(cam, [[0, [0, 8, 34], [0, 9, 0], 40], [3.2, [0, 8.5, 30], [0, 9.5, 0]]], lt);
      packs.forEach((b, i) => { const k = ease(clamp((lt - 0.3 - i * 0.14) / 0.7)); const a = (i - 3) * 0.36; b.position.set(Math.sin(a) * 5.2 * k, lerp(-6, 4.5 + Math.cos(a) * 3.2, k) + (i % 2) * 1.2, lerp(8, 8 - Math.abs(i - 3) * 0.5, k)); b.rotation.set(0, -a * 0.5, -a * 0.55); });
    },
    hud(ctx, lt) { pill(ctx, '[7] కొండలు · [7] బ్రాండ్లు', W / 2, H * 0.15, win(lt, 0.3, 3.2), { size: 58, s: 0.9 + 0.1 * pop(lt, 0.3) }); },
  };
}

// ---------------- S10: main temple flowers never used ----------------
function S10(start) {
  const scene = newScene({ env: 0.55, fog: [0xdfe9f2, 70, 300] }); const cam = newCam(42);
  makeSky(scene, { seed: 11 });
  dayLights(scene, { sun: [-30, 60, 40], size: 30, intensity: 3.0 });
  const floor = box(120, 0.4, 80, std(0xcbbfa8, { roughness: 0.9 }), { cast: false }); floor.position.y = -0.2; scene.add(floor);
  const vim = makeVimana({ s: 0.62 }); vim.position.set(0, 0, -14); scene.add(vim);
  const ring = wellRing(1.2, 0.95, true); ring.position.set(-3.2, 0, 5); scene.add(ring);
  const hole = mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshBasicMaterial({ color: 0x1a120c })); hole.rotation.x = -Math.PI / 2; hole.position.set(-3.2, 0.02, 5); scene.add(hole);
  const fac = new THREE.Group(); const fb = box(5, 3.2, 4, std(0xf0e6d2)); fb.position.y = 1.6; fac.add(fb);
  const fr = box(5.4, 0.4, 4.4, std(0xa8442a)); fr.position.y = 3.4; fac.add(fr);
  const fs = mesh(new THREE.PlaneGeometry(4.4, 1.2), new THREE.MeshStandardMaterial({ map: textTexture('అగరబత్తి', { w: 768, h: 210, size: 120 }) }), { cast: false }); fs.position.set(0, 2.3, 2.03); fac.add(fs);
  fac.position.set(3.4, 0, 7.5); fac.scale.setScalar(0.75); scene.add(fac);
  const barrier = mesh(new THREE.PlaneGeometry(0.2, 1), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.0, toneMapped: false, side: THREE.DoubleSide }), { cast: false, recv: false });
  barrier.geometry = new THREE.BoxGeometry(4.6, 4, 0.25); barrier.position.set(2.6, 2.0, 3.6); scene.add(barrier);
  const bg = glow(0xffd23f, 5, 0); bg.position.copy(barrier.position); scene.add(bg);
  const g = ringGarland(0.6, 30, 101); scene.add(g.group);
  const A = V(0, 2.5, -8.5), B = V(2.4, 2.4, 3.0), C = V(-3.2, 2.6, 5), Dn = V(-3.2, -1.5, 5); const tv = new THREE.Vector3();
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [0.5, 13, 27], [0, 3, -3], 42], [4, [0.3, 11.5, 25], [0, 2.4, -1]], [7.6, [-0.8, 10.5, 23], [-0.6, 1.8, 0.5]]], lt);
      const s1 = ease(clamp((lt - 0.6) / 2.2)), s2 = ease(clamp((lt - 3.3) / 2.0)), s3 = clamp((lt - 5.4) / 0.8);
      if (s2 <= 0) arc(tv, A, B, s1, 2.5); else if (s3 <= 0) arc(tv, B, C, s2, 3); else tv.lerpVectors(C, Dn, s3 * s3);
      g.group.position.copy(tv); g.group.rotation.set(0.5 + Math.sin(lt * 2) * 0.2, lt, 0); g.group.visible = s3 < 1; g.update({});
      const ba = win(lt, 2.0, 5.6, 0.3); barrier.material.opacity = 0.28 * ba; bg.material.opacity = 0.45 * ba;
      if (lt > 2.75 && lt < 3.3) { const k = (lt - 2.75) / 0.55; bg.scale.setScalar(5 + 3 * Math.sin(Math.PI * k)); } else bg.scale.setScalar(5);
    },
    hud(ctx, lt) {
      pill(ctx, '[శ్రీవారి ప్రధాన ఆలయం] పూలు', W / 2, H * 0.15, win(lt, 1.6, 7.6), { size: 52, s: 0.9 + 0.1 * pop(lt, 1.6) });
      const [x, y] = project(V(2.6, 2.6, 3.6), cam); iconX(ctx, x, y - 30, 190 * pop(lt, 2.9), win(lt, 2.9, 5.4));
      const [wx, wy] = project(V(-3.2, 1.5, 5), cam); pill(ctx, '→ [పూల బావి]', wx, wy - 140, win(lt, 5.3, 7.6), { size: 52, s: 0.9 + 0.1 * pop(lt, 5.3) });
    },
  };
}

// ---------------- S11a: workshop ----------------
export function S11a(start) {
  const scene = newScene({ env: 0.7, bg: 0xf3e9da }); const cam = newCam(42);
  dayLights(scene, { sun: [6, 18, 14], size: 18, intensity: 2.4, hemi: 1.15, sky: 0xfffaf0, ground: 0x9a8a70, far: 80 });
  const floor = box(60, 0.2, 40, std(0xd9c7a8, { roughness: 0.7 }), { cast: false }); floor.position.y = -0.1; scene.add(floor);
  const wall = box(60, 12, 0.4, std(0xf6efe3, { roughness: 0.95 }), { cast: false }); wall.position.set(0, 6, -9); scene.add(wall);
  const banner = mesh(new THREE.PlaneGeometry(7.5, 1.45), new THREE.MeshStandardMaterial({ map: textTexture(['డ్రై ఫ్లవర్ టెక్నాలజీ', 'హార్టికల్చర్ యూనివర్సిటీ శిక్షణ'], { w: 1400, h: 270, size: 92, bg: '#1f5f3a' }) }), { cast: false }); banner.position.set(0, 4.6, -8.78); scene.add(banner);
  const tableM = std(0xb07a46, { roughness: 0.6 }); const sareeC = [[0xb5223a, 0xf2c14e], [0x1f6fb2, 0xffd27a], [0x2e8b57, 0xffb3d9], [0x7b2d8b, 0xf2c14e], [0xd35400, 0xfff1c1], [0xc2185b, 0x80deea]];
  const hands = []; const r = rng(111); const petals = inst(GEO.petal, 12 * 30); scene.add(petals);
  let pi = 0;
  for (let row = 0; row < 3; row++) {
    const z = -5 + row * 3.6; const t = box(10, 0.15, 1.6, tableM); t.position.set(0, 1.0, z); scene.add(t);
    for (const dx of [-4.6, 4.6]) { const l = box(0.15, 1, 1.4, tableM); l.position.set(dx, 0.5, z); scene.add(l); }
    for (let i = 0; i < 4; i++) {
      const x = -3.6 + i * 2.4; const c = sareeC[(row * 4 + i) % 6];
      const p = mkPerson({ body: c[0], accent: c[1], female: true, seated: true, s: 1.05 }); p.position.set(x, 0, z - 1.3); scene.add(p);
      const hm = std(0x8d5a3b, { roughness: 0.6 });
      const hl = mesh(new THREE.SphereGeometry(0.09, 10, 8), hm), hr = mesh(new THREE.SphereGeometry(0.09, 10, 8), hm); if (!HOOK.person) scene.add(hl, hr); hands.push({ hl, hr, x, z, ph: r() * 6 });
      const sheet = box(1.2, 0.02, 0.9, std(0xfdfaf3)); sheet.position.set(x, 1.09, z - 0.1); scene.add(sheet);
      for (let k = 0; k < 30; k++) { setInst(petals, pi, x + (r() - 0.5) * 1.0, 1.12, z - 0.1 + (r() - 0.5) * 0.7, 0.06, 0, r() * 6, 0); petals.setColorAt(pi, new THREE.Color(FLOWER_COLORS[(r() * 12) | 0])); pi++; }
    }
  }
  doneInst(petals);
  const basket = lathed([[0, 0], [0.9, 0], [1.25, 0.5], [1.35, 0.9], [1.25, 0.92], [0.9, 0.12], [0, 0.1]], std(0xa67c3d, { roughness: 0.9 }), 30); basket.position.set(0.5, 0, 6.2); scene.add(basket);
  const bf = inst(GEO.marigold, 160); scene.add(bf); for (let i = 0; i < 160; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * 1.15; setInst(bf, i, 0.5 + Math.cos(a) * rr, 0.75 + r() * 0.3 * (1 - rr / 1.2), 6.2 + Math.sin(a) * rr, 0.16, r() * 6, r() * 6, 0); bf.setColorAt(i, new THREE.Color([0xff7b00, 0xfff6e0, 0xc8102e, 0xffb300][i % 4])); } doneInst(bf);
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [1.5, 3.6, 11.5], [0.5, 1, 6], 42], [2.6, [2.5, 5.5, 14], [0, 1.4, 1]], [8.2, [-1.5, 7.5, 16], [0, 1.2, -2.5]]], lt);
      for (const h of hands) { const s = Math.sin(lt * 2.4 + h.ph); h.hl.position.set(h.x - 0.3 + 0.12 * s, 1.18 + 0.04 * Math.abs(s), h.z - 0.35); h.hr.position.set(h.x + 0.3 - 0.12 * Math.cos(lt * 2.1 + h.ph), 1.18, h.z - 0.3); }
    },
    hud(ctx, lt) {
      const [bx, by] = project(V(0.5, 1.6, 6.2), cam); iconQ(ctx, bx, by - 120, 170 * pop(lt, 0.25), win(lt, 0.25, 2.8));
      pill(ctx, '[వందల మంది] మహిళలకి శిక్షణ', W / 2, H * 0.15, win(lt, 3.0, 8.2), { size: 54, s: 0.9 + 0.1 * pop(lt, 3.0) });
    },
  };
}

// ---------------- S11b: petals -> portrait ----------------
function mosaic(fn, cols = 34, rows = 42, wdt = 2.4, hgt = 3.0, seed = 5) {
  const N = cols * rows; const im = inst(GEO.petal, N); const r = rng(seed); const P = []; const c = new THREE.Color();
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const u = (i + 0.5) / cols * 2 - 1, v = 1 - (j + 0.5) / rows * 2; fn(u, v, c);
    const k = P.length; im.setColorAt(k, c.clone().offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.08));
    P.push({ x: u * wdt / 2 + (r() - 0.5) * 0.02, z: -v * hgt / 2 + (r() - 0.5) * 0.02, ry: r() * 6, o: (1 - v) / 2 * 0.75 + r() * 0.25 });
  }
  return { im, P, N };
}
function frameAround(wdt, hgt, G) { const g = new THREE.Group(); const t = 0.14; for (const [w, d, x, z] of [[wdt + 2 * t, t, 0, -hgt / 2 - t / 2], [wdt + 2 * t, t, 0, hgt / 2 + t / 2], [t, hgt, -wdt / 2 - t / 2, 0], [t, hgt, wdt / 2 + t / 2, 0]]) { const b = box(w, 0.12, d, G); b.position.set(x, 0.06, z); g.add(b); } const back = box(wdt, 0.04, hgt, std(0x3a2414)); back.position.y = -0.0; g.add(back); return g; }
export function S11b(start) {
  const scene = newScene({ env: 0.65, bg: 0x2b1d14 }); const cam = newCam(40);
  dayLights(scene, { sun: [3, 10, 6], size: 8, intensity: 2.5, hemi: 0.9, sky: 0xfff3e0, ground: 0x4a3626, far: 40 });
  const table = box(16, 0.4, 10, std(0x8a5a33, { roughness: 0.6 })); table.position.y = -0.2; scene.add(table);
  const G = gold();
  // press at left
  const pb = box(1.8, 0.12, 1.4, std(0xc59a63)); pb.position.set(-3.6, 0.06, 0.2); scene.add(pb);
  const pt = box(1.8, 0.12, 1.4, std(0xb88a52)); scene.add(pt);
  const pf = inst(GEO.marigold, 40); scene.add(pf); const r = rng(5);
  for (let i = 0; i < 40; i++) pf.setColorAt(i, new THREE.Color([0xff7b00, 0xfff6e0, 0xc8102e, 0xffb300, 0xff5c8a][i % 5]));
  const PFp = Array.from({ length: 40 }, () => [-3.6 + (r() - 0.5) * 1.4, 0.2 + (r() - 0.5) * 1.0]);
  const sheet = box(2.0, 0.02, 1.6, std(0xfdfaf3)); sheet.position.set(-3.6, 0.01, 2.2); scene.add(sheet);
  const dp = inst(GEO.petal, 60); scene.add(dp); for (let i = 0; i < 60; i++) { setInst(dp, i, -3.6 + (r() - 0.5) * 1.7, 0.05, 2.2 + (r() - 0.5) * 1.3, 0.07, 0, r() * 6, 0); dp.setColorAt(i, new THREE.Color(FLOWER_COLORS[(r() * 12) | 0])); } doneInst(dp);
  const M1 = mosaic(namamColor, 34, 42, 2.4, 3.0, 5); scene.add(M1.im); const f1 = frameAround(2.4, 3.0, G); scene.add(f1);
  const M2 = mosaic(lotusColor, 34, 42, 2.4, 3.0, 6); const g2 = new THREE.Group(); g2.add(M2.im); const f2 = frameAround(2.4, 3.0, G); g2.add(f2); g2.position.set(3.2, 0, 0); scene.add(g2);
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [-3.6, 4.2, 4.6], [-3.6, 0, 0.8], 40], [1.5, [-3.6, 4.4, 5.2], [-3.6, 0, 1.4]], [2.5, [-3.2, 4.6, 6.0], [-3.4, 0, 2.2]], [3.4, [-1.0, 5.0, 4.0], [-0.6, 0, 0.6]], [5.0, [0, 5.4, 3.0], [0, 0, 0.1]], [6.6, [1.6, 6.2, 5.0], [1.6, 0, 0.2]], [9.7, [1.6, 6.8, 5.6], [1.6, 0, 0.1]]], lt);
      const pr = ease(clamp((lt - 0.2) / 0.8)) * (1 - ease(clamp((lt - 1.6) / 0.6)));
      pt.position.set(-3.6, lerp(1.6, 0.25, pr), 0.2);
      for (let i = 0; i < 40; i++) { const sq = lerp(1, 0.35, pr); setInst(pf, i, PFp[i][0], 0.18 * sq, PFp[i][1], 0.14, 0, i, 0, 0.14 * sq); }
      doneInst(pf);
      const pp = clamp((lt - 2.4) / 3.6);
      for (let k = 0; k < M1.N; k++) { const q = M1.P[k]; const a = clamp((pp - q.o * 0.92) / 0.08); if (a <= 0) { hideInst(M1.im, k); continue; } setInst(M1.im, k, q.x, 0.08 + (1 - a) * 0.6, q.z, 0.05 * (0.6 + 0.4 * a), 0, q.ry, 0); }
      doneInst(M1.im);
      f1.visible = lt > 5.4; f1.scale.setScalar(f1.visible ? backOut(clamp((lt - 5.4) / 0.4)) : 0.01);
      const a2 = clamp((lt - 6.4) / 0.6); g2.visible = a2 > 0; g2.position.set(lerp(7, 3.2, ease(a2)), 0, 0);
      for (let k = 0; k < M2.N; k++) { const q = M2.P[k]; setInst(M2.im, k, q.x, 0.08, q.z, 0.05, 0, q.ry, 0); } doneInst(M2.im);
    },
    hud(ctx, lt) {
      const st = [[0.15, 1.6, '[నొక్కి]'], [1.6, 2.6, 'రంగు పోకుండా [ఎండబెట్టి]'], [2.6, 4.9, 'ఒక్కో [రేకు] అతికిస్తూ…']];
      for (const [a, b, tx] of st) pill(ctx, tx, W / 2, H * 0.15, win(lt, a, b, 0.15), { size: 56, s: 0.9 + 0.1 * pop(lt, a) });
      pill(ctx, '[శ్రీ వేంకటేశ్వర స్వామి] · [పద్మావతి అమ్మవారు]', W / 2, H * 0.15, win(lt, 5.0, 9.7), { size: 44, s: 0.9 + 0.1 * pop(lt, 5.0) });
    },
  };
}

// ---------------- S11c: 22,000+ ----------------
export function S11c(start) {
  const scene = newScene({ env: 0.6, bg: 0x2b1d14 }); const cam = newCam(42);
  const hem = new THREE.HemisphereLight(0xfff3e0, 0x3a2a1e, 1.4); scene.add(hem); const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(3, 5, 10); scene.add(d);
  const tA = patternCanvas(namamColor), tB = patternCanvas(lotusColor);
  const mA = new THREE.MeshStandardMaterial({ map: tA, roughness: 0.7 }), mB = new THREE.MeshStandardMaterial({ map: tB, roughness: 0.7 }), G = gold();
  const frames = []; const cols = 9, rows = 13;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const g = new THREE.Group(); const fr = box(1.2, 1.5, 0.08, G); g.add(fr); const p = mesh(new THREE.PlaneGeometry(1.02, 1.3), (i + j) % 2 ? mB : mA, { cast: false }); p.position.z = 0.045; g.add(p);
    g.position.set((i - (cols - 1) / 2) * 1.45, (j - (rows - 1) / 2) * 1.75, 0); scene.add(g);
    frames.push({ g, o: Math.hypot(i - (cols - 1) / 2, (j - (rows - 1) / 2) * 0.8) });
  }
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [0, 0, 3.2], [0, 0, 0], 42], [2.3, [0, 0, 26], [0, 0, 0]]], lt);
      for (const f of frames) { const k = clamp((lt * 3.2 - f.o * 0.35)); f.g.visible = k > 0; f.g.scale.setScalar(Math.max(0.001, backOut(k))); }
    },
    hud(ctx, lt) { bigStat(ctx, '22,000+', 'చిత్రాలు', W / 2, H * 0.43, win(lt, 0.3, 2.4, 0.2), 0.85 + 0.15 * pop(lt, 0.3)); },
  };
}

// ---------------- S12: home pooja room ----------------
export function S12(start) {
  const scene = newScene({ env: 0.15, bg: 0x0b0a12 }); const cam = newCam(40);
  const wall = box(14, 8, 0.3, std(0xd9b98c, { roughness: 0.95 }), { cast: false }); wall.position.set(0, 3, -0.6); scene.add(wall);
  const niche = box(3.2, 3.0, 0.1, std(0xa0522d, { roughness: 0.9 }), { cast: false }); niche.position.set(0, 2.0, -0.42); scene.add(niche);
  const shelf = box(3.4, 0.14, 1.0, std(0x6b3f1f, { roughness: 0.6 })); shelf.position.set(0, 0.8, 0); scene.add(shelf);
  const floor = box(14, 0.2, 8, std(0x3a2a20, { roughness: 0.7 }), { cast: false }); floor.position.y = -0.1; scene.add(floor);
  const G = gold();
  const fr = box(1.0, 1.25, 0.06, G); fr.position.set(-0.55, 1.6, -0.3); fr.rotation.x = -0.08; scene.add(fr);
  const pic = mesh(new THREE.PlaneGeometry(0.84, 1.08), new THREE.MeshStandardMaterial({ map: godTex(), roughness: 0.7 }), { cast: false }); pic.position.set(-0.55, 1.6, -0.265); pic.rotation.x = -0.08; scene.add(pic);
  const fr2 = box(0.8, 1.0, 0.06, G); fr2.position.set(0.55, 1.5, -0.3); fr2.rotation.x = -0.08; scene.add(fr2);
  const pic2 = mesh(new THREE.PlaneGeometry(0.66, 0.86), new THREE.MeshStandardMaterial({ map: patternCanvas(lotusColor), roughness: 0.7 }), { cast: false }); pic2.position.set(0.55, 1.5, -0.265); pic2.rotation.x = -0.08; scene.add(pic2);
  const B = brass();
  const dy = diya(std(0x9c4a24, { roughness: 0.8 })); dy.position.set(-0.9, 0.87, 0.25); dy.scale.setScalar(1.3); scene.add(dy);
  const dl = new THREE.PointLight(0xffa14a, 3, 6, 1.6); dl.position.set(-0.75, 1.2, 0.45); dl.castShadow = true; scene.add(dl);
  const holder = lathed([[0, 0], [0.12, 0], [0.1, 0.05], [0.04, 0.08], [0.03, 0.12], [0, 0.12]], B); holder.position.set(0.25, 0.87, 0.3); scene.add(holder);
  const stick = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.7, 6), std(0x4a2c18)); stick.position.set(0.25, 1.3, 0.3); stick.rotation.z = 0.12; scene.add(stick);
  const tip = mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff5a1a, toneMapped: false })); tip.position.set(0.21, 1.64, 0.3); scene.add(tip); const tg = glow(0xff6a2a, 0.12, 0.9); tip.add(tg);
  const tl = new THREE.PointLight(0xff7a3a, 0.4, 1.2, 2); tl.position.copy(tip.position); scene.add(tl);
  const SN = 70; const smoke = []; const sm = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(230,230,240,0.55)'); gr.addColorStop(1, 'rgba(230,230,240,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
  for (let i = 0; i < SN; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sm, transparent: true, depthWrite: false, opacity: 0 })); scene.add(s); smoke.push({ s, ph: i / SN }); }
  const win2 = mesh(new THREE.PlaneGeometry(1.6, 2.2), new THREE.MeshBasicMaterial({ color: 0x1b2a55, toneMapped: false }), { cast: false }); win2.position.set(-3.6, 2.6, -0.43); scene.add(win2);
  const moon = new THREE.DirectionalLight(0x6f86c8, 0.35); moon.position.set(-6, 5, 4); scene.add(moon);
  const amb = new THREE.HemisphereLight(0x3a3050, 0x120c08, 0.35); scene.add(amb);
  return {
    start, scene, cam,
    update(lt) {
      rig(cam, [[0, [0, 1.5, 5.2], [0, 1.35, 0], 40], [3.7, [0.3, 1.5, 2.6], [0.15, 1.55, 0]], [6.5, [-0.4, 1.45, 3.0], [-0.3, 1.45, 0]], [12.2, [0, 1.65, 5.8], [0, 1.4, 0]]], lt);
      dl.intensity = 3 * flicker(dy.userData.flame, lt);
      for (const q of smoke) {
        const p = (lt * 0.16 + q.ph) % 1; const y = 1.66 + p * 1.6; const sway = Math.sin(y * 4 + lt * 0.9) * 0.08 * p + Math.sin(y * 9 - lt * 1.3) * 0.02;
        q.s.position.set(0.21 + sway + p * 0.05, y, 0.3); const sc = 0.05 + p * 0.45; q.s.scale.set(sc, sc * 1.3, 1);
        q.s.material.opacity = 0.5 * Math.sin(Math.PI * p) * (1 - p * 0.4) * sstep(-1, 0.5, lt);
      }
    },
    hud() {},
  };
}

// ---------------- real photos turned into 3D relief shots ----------------
function godTex(fw = 0.583) { const t = new THREE.Texture(IMG.god); t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(fw, 1); t.offset.set(0.48 - fw / 2, 0); t.needsUpdate = true; return t; }
const P = (lt, t0) => 0.9 + 0.1 * pop(lt, t0);
const RED = { bg: 'rgba(120,10,10,0.82)', edge: '#ff6b6b' };

function P1(start) { // Venkateswara with garlands -> wilts -> where do the flowers go?
  const fall = petals2D(80, 4, { x0: 0.22, x1: 0.78, y0: 0.4, y1: 0.72, tStart: 5.0, spread: 4.5 });
  return reliefShot(start, 'god', { a: [0.49, 0.5, 1.0], b: [0.48, 0.56, 1.22], dur: 10.6, depth: 2.4, sway: 0.07, light: [-1.2, 1.2], grade: [4.4, 7.4] }, (ctx, lt) => {
    pill(ctx, 'రోజూ [వందల కిలోల] పూలు', W / 2, H * 0.15, win(lt, 1.3, 4.3), { size: 58, s: P(lt, 1.3) });
    pill(ctx, '[మరుసటి రోజు]?', W / 2, H * 0.15, win(lt, 4.45, 8.4), { size: 62, s: P(lt, 4.45) });
    iconQ(ctx, W / 2, H * 0.34, 170 * pop(lt, 6.4), win(lt, 6.4, 8.4));
    pill(ctx, 'చెత్తబుట్టలోకి?', W / 2, H * 0.29, win(lt, 8.5, 10.6), { size: 58, s: P(lt, 8.5), ...RED });
    iconX(ctx, W / 2, H * 0.395, 170 * pop(lt, 8.9), win(lt, 8.9, 10.6));
  }, { overlay: (ctx, lt) => fall(ctx, lt) });
}
function P2a(start) {
  return reliefShot(start, 'hills', { a: [0.32, 0.42, 1.04], b: [0.62, 0.38, 1.14], dur: 4.3, depth: 3.0, sway: 0.1, light: [-1, 0.5] }, (ctx, lt) => {
    pill(ctx, 'ప్రతి పువ్వూ [స్వామిదే]', W / 2, H * 0.15, win(lt, 1.0, 4.3), { size: 60, s: P(lt, 1.0) });
  });
}
function P2b(start) {
  return reliefShot(start, 'courtyard', { a: [0.5, 0.52, 1.0], b: [0.5, 0.46, 1.16], dur: 4.6, depth: 2.6, sway: 0.08 }, (ctx, lt) => {
    pill(ctx, 'తలలో [పూలు] పెట్టుకోరు', W / 2, H * 0.15, win(lt, 0.4, 4.6), { size: 58, s: P(lt, 0.4) });
    iconX(ctx, W / 2, H * 0.32, 210 * pop(lt, 2.4), win(lt, 2.4, 4.6));
  });
}
export function P3b(start) {
  return reliefShot(start, 'deco', { a: [0.42, 0.5, 1.0], b: [0.56, 0.48, 1.2], dur: 6.4, depth: 2.4, sway: 0.08 }, (ctx, lt) => {
    pill(ctx, 'తిరుమల + తిరుపతి [ఆలయాలు]', W / 2, H * 0.15, win(lt, 0.15, 2.7), { size: 56, s: P(lt, 0.15) });
    bigStat(ctx, '~500', 'కిలోల పూలు · రోజూ', W / 2, H * 0.2, win(lt, 2.75, 6.4), 0.85 + 0.15 * pop(lt, 2.75));
  });
}
export function P6a(start) {
  return reliefShot(start, 'vimana', { a: [0.5, 0.5, 1.0], b: [0.5, 0.42, 1.14], dur: 3.4, depth: 2.6, sway: 0.1, light: [-1.4, 0.6] }, (ctx, lt) => {
    pill(ctx, '[శ్రీవారి ఆలయం] లోపల', W / 2, H * 0.15, win(lt, 0.2, 3.4), { size: 60, s: P(lt, 0.2) });
  });
}
const TAGS = (ctx, lt, base) => {
  pill(ctx, 'పూజలు', W * 0.25, H * 0.14, win(lt + base, 3.35, 6.6), { size: 50, s: P(lt + base, 3.35) });
  pill(ctx, 'ఉత్సవాలు', W * 0.5, H * 0.205, win(lt + base, 4.12, 6.6), { size: 50, s: P(lt + base, 4.12) });
  pill(ctx, 'అలంకరణలు', W * 0.75, H * 0.14, win(lt + base, 5.03, 6.6), { size: 50, s: P(lt + base, 5.03) });
};
export function P7a(start) {
  return reliefShot(start, 'dwaram', { a: [0.5, 0.55, 1.0], b: [0.5, 0.45, 1.12], dur: 3.7, depth: 2.4, sway: 0.08 }, (ctx, lt) => {
    pill(ctx, 'టీటీడీ · [ఎన్నో ఆలయాలు]', W / 2, H * 0.15, win(lt, 0.2, 3.35), { size: 58, s: P(lt, 0.2) });
  });
}
export function P7b(start) { return reliefShot(start, 'sesha', { a: [0.45, 0.5, 1.05], b: [0.45, 0.48, 1.14], dur: 1.2, depth: 2.2, sway: 0.06 }, (ctx, lt) => TAGS(ctx, lt, 3.35)); }
export function P7c(start) { return reliefShot(start, 'gaja', { a: [0.7, 0.62, 1.0], b: [0.72, 0.62, 1.07], dur: 1.3, depth: 2.2, sway: 0.06 }, (ctx, lt) => TAGS(ctx, lt, 4.12)); }
export function P7d(start) { return reliefShot(start, 'deco', { a: [0.7, 0.45, 1.25], b: [0.66, 0.45, 1.35], dur: 1.6, depth: 2.4, sway: 0.06 }, (ctx, lt) => TAGS(ctx, lt, 5.03)); }
export function P9a(start) {
  return reliefShot(start, 'city', { a: [0.45, 0.5, 1.0], b: [0.55, 0.52, 1.15], dur: 3.8, depth: 3.0, sway: 0.1 }, (ctx, lt) => {
    pill(ctx, '[తిరుపతి] · ఎస్వీ గోశాల', W / 2, H * 0.15, win(lt, 0.3, 3.8), { size: 56, s: P(lt, 0.3) });
  });
}
export function P10(start) {
  return reliefShot(start, 'temple', { a: [0.5, 0.5, 1.0], b: [0.5, 0.42, 1.28], dur: 7.9, depth: 2.6, sway: 0.08, light: [-1.2, 1.0] }, (ctx, lt) => {
    pill(ctx, 'కానీ [ఒక్క విషయం]', W / 2, H * 0.15, win(lt, 0.2, 1.75), { size: 60, s: P(lt, 0.2) });
    pill(ctx, '[శ్రీవారి ప్రధాన ఆలయం] పూలు', W / 2, H * 0.15, win(lt, 1.8, 7.9), { size: 54, s: P(lt, 1.8) });
    pill(ctx, 'అగరబత్తిలోకి', W / 2, H * 0.29, win(lt, 3.4, 5.25), { size: 58, s: P(lt, 3.4), ...RED });
    iconX(ctx, W / 2, H * 0.395, 170 * pop(lt, 3.7), win(lt, 3.7, 5.25));
    pill(ctx, '→ ఎప్పటికీ [పూల బావికే]', W / 2, H * 0.29, win(lt, 5.3, 7.9), { size: 58, s: P(lt, 5.3) });
  });
}

export function buildShots() {
  // start times (seconds, from the voice alignment)
  return [
    P1(0), P2a(10.30), P2b(14.21), S3(18.45), P3b(24.04), S4(30.05), S5(36.24),
    P6a(47.36), late(S6(0), 50.36, 3.0), P7a(58.36), P7b(61.71), P7c(62.48), P7d(63.39), late(S7(0), 64.6, 5.6), S8(70.51),
    P9a(88.40), S9b(91.81), S9c(97.60), P10(100.64), S11a(108.16), S11b(116.08), S11c(125.68), S12(127.68),
  ];
}
