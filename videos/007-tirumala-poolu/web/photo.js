// Real-photo shots: Ken Burns camera moves over licensed Wikimedia Commons photos (see ../photos_hi/credits.json).
import { THREE, W, H, clamp, lerp, ease, rng, newScene, newCam, glow } from './lib.js';

export const IMG = {}, DEP = {};
const DIR = '/videos/007-tirumala-poolu/photo3d/';
export const PHOTOS = {
  god: 'Pappula_Venkatesh_Tirupati_sri_venkateswara_swamy_varu.jpg',
  hills: 'Morning_view_of_Tirumala_hills_from_SV_Zoo_Park_Road.jpg',
  sesha: 'Malayappa_in_Chinnasesha_Vahanam.jpg',
  gaja: 'Lord_Venkateswara_on_Gaja_Vahanam.jpg',
  temple: 'Tirumala_090615.jpg',
  deco: 'A_decoration_at_Tirumala_Tirupati_temple.jpg',
  sapthagiri: 'Sapthagiri_hills_Tirumala_Tirupati.jpg',
  courtyard: 'Tirumala_temple_231.jpg',
  city: 'Aerial_view_of_Tirupati_city.jpg',
  vimana: 'Tirumala_Anand_nilayam_430.jpg',
  dwaram: 'Maha_Dwaram_of_Venkateswara_temples_Tirupati.jpg',
};
export async function loadPhotos() {
  await Promise.all(Object.entries(PHOTOS).map(([k, f]) => new Promise((res, rej) => {
    const stem = f.replace(/\.jpg$/, ''); let n = 0; const done = () => { if (++n === 2) res(); };
    const im = new Image(); im.onload = () => { IMG[k] = im; done(); }; im.onerror = () => rej(new Error('photo ' + f)); im.src = DIR + stem + '_tex.jpg';
    const dm = new Image(); dm.onload = () => { DEP[k] = dm; done(); }; dm.onerror = () => rej(new Error('depth ' + f)); dm.src = DIR + stem + '_depth.png';
  })));
}

// draw image cover-fit; view = [cx, cy, zoom] (cx, cy = 0..1 centre in image, zoom >= 1)
export function drawView(ctx, im, [cx, cy, z], filter = 'none') {
  const sc = Math.max(W / im.width, H / im.height) * z;
  const vw = W / sc, vh = H / sc;
  const sx = clamp(cx * im.width - vw / 2, 0, im.width - vw), sy = clamp(cy * im.height - vh / 2, 0, im.height - vh);
  ctx.save(); ctx.filter = filter; ctx.drawImage(im, sx, sy, vw, vh, 0, 0, W, H); ctx.restore();
}
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
let VIG = null;
function vignette(ctx, a = 1) {
  if (!VIG) {
    VIG = document.createElement('canvas'); VIG.width = W; VIG.height = H; const g = VIG.getContext('2d');
    const gr = g.createRadialGradient(W / 2, H * 0.45, H * 0.28, W / 2, H * 0.5, H * 0.72); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const top = g.createLinearGradient(0, 0, 0, H * 0.25); top.addColorStop(0, 'rgba(0,0,0,0.35)'); top.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = top; g.fillRect(0, 0, W, H * 0.25);
    const bot = g.createLinearGradient(0, H * 0.62, 0, H); bot.addColorStop(0, 'rgba(0,0,0,0)'); bot.addColorStop(1, 'rgba(0,0,0,0.5)'); g.fillStyle = bot; g.fillRect(0, H * 0.62, W, H * 0.38);
  }
  ctx.save(); ctx.globalAlpha *= a; ctx.drawImage(VIG, 0, 0); ctx.restore();
}

// segs: [{ img, t0, t1, a:[cx,cy,z], b:[cx,cy,z], filter, grade:{t0,t1,filter} }] local times; hard-ish 0.25 s crossfade between segs
export function photoBG(segs, { xf = 0.25, vig = 1 } = {}) {
  return (ctx, lt) => {
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const lo = i === 0 ? -1e9 : s.t0 - xf, hi = i === segs.length - 1 ? 1e9 : s.t1 + xf;
      if (lt < lo || lt > hi) continue;
      let a = 1; if (i > 0 && lt < s.t0 + xf) a = clamp((lt - (s.t0 - xf)) / (2 * xf));
      const k = ease(clamp((lt - s.t0) / Math.max(0.01, s.t1 - s.t0)));
      const v = mix(s.a, s.b || s.a, k);
      ctx.save(); ctx.globalAlpha *= a;
      drawView(ctx, IMG[s.img], v, s.filter || 'saturate(1.08) contrast(1.04)');
      if (s.grade) { const g = clamp((lt - s.grade.t0) / (s.grade.t1 - s.grade.t0)); if (g > 0) { ctx.globalAlpha *= ease(g); drawView(ctx, IMG[s.img], v, s.grade.filter); } }
      ctx.restore();
    }
    vignette(ctx, vig);
  };
}

export function photoShot(start, segs, hud, opts) {
  return { start, bg: photoBG(segs, opts), update() {}, hud };
}

// 2D falling petals (wilted), emitted from a horizontal band
export function petals2D(n, seed, { x0 = 0.25, x1 = 0.75, y0 = 0.45, y1 = 0.7, tStart = 0, spread = 3, hue = [18, 32] } = {}) {
  const r = rng(seed); const P = [];
  for (let i = 0; i < n; i++) P.push({ x: lerp(x0, x1, r()) * W, y: lerp(y0, y1, r()) * H, t: tStart + r() * spread, sw: r() * 6, rot: r() * 6, s: 18 + r() * 16, h: lerp(hue[0], hue[1], r()), l: 22 + r() * 18, v: 330 + r() * 260 });
  return (ctx, lt) => {
    for (const p of P) {
      const dt = lt - p.t; if (dt < 0) continue;
      const y = p.y + dt * p.v + 0.5 * 120 * dt * dt; if (y > H + 60) continue;
      const x = p.x + Math.sin(dt * 2.6 + p.sw) * 40;
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot + dt * 2.2); ctx.scale(1, 0.45 + 0.4 * Math.abs(Math.sin(dt * 3 + p.sw)));
      ctx.fillStyle = `hsl(${p.h},62%,${p.l}%)`; ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  };
}

// shift a shot's local clock: starts at `start` but shows its own time from `offset`
export function late(shot, start, offset) {
  const u = shot.update.bind(shot), h = shot.hud && shot.hud.bind(shot), b = shot.bg;
  return { ...shot, start, update: (lt, t) => u(lt + offset, t), hud: h && ((ctx, lt, t) => h(ctx, lt + offset, t)), bg: b && ((ctx, lt) => b(ctx, lt + offset)) };
}

// ---------- 3D relief shots: photo texture on a depth-displaced mesh, relit, with parallax camera ----------
function reliefMesh(key, depthScale, seg) {
  const im = IMG[key], dm = DEP[key]; const asp = im.width / im.height; const Hp = 10, Wp = 10 * asp;
  const sx = asp >= 1 ? seg : Math.round(seg * asp), sy = asp >= 1 ? Math.round(seg / asp) : seg;
  const geo = new THREE.PlaneGeometry(Wp, Hp, sx, sy);
  const c = document.createElement('canvas'); c.width = dm.width; c.height = dm.height; const g = c.getContext('2d'); g.drawImage(dm, 0, 0);
  const D = g.getImageData(0, 0, dm.width, dm.height).data; const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / Wp + 0.5, v = 0.5 - pos.getY(i) / Hp;
    const px = Math.min(dm.width - 1, Math.round(u * (dm.width - 1))), py = Math.min(dm.height - 1, Math.round(v * (dm.height - 1)));
    pos.setZ(i, (D[(py * dm.width + px) * 4] / 255) * depthScale);
  }
  geo.computeVertexNormals();
  const tex = new THREE.Texture(im); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.55, metalness: 0 });
  return { mesh: new THREE.Mesh(geo, mat), mat, Wp, Hp };
}
function motes(scene, n, seed, box) {
  const r = rng(seed); const P = [];
  for (let i = 0; i < n; i++) { const s = glow(0xffe2a8, 0.06 + r() * 0.08, 0.35 + r() * 0.4); scene.add(s); P.push({ s, x: (r() - 0.5) * box[0], y: (r() - 0.5) * box[1], z: r() * box[2], ph: r() * 6 }); }
  return (lt, c) => { for (const p of P) p.s.position.set(c.x + p.x + Math.sin(lt * 0.4 + p.ph) * 0.3, c.y + p.y + Math.sin(lt * 0.3 + p.ph * 2) * 0.25 + lt * 0.05, c.z + p.z); };
}
// view a/b = [cx, cy, zoom]; sway = lateral camera travel (fraction of view height) for parallax
export function reliefShot(start, key, { a, b, dur = 6, depth: depth0 = 2.2, seg = 360, sway = 0.08, lift = 0.03, light = [-1, 1], mote = 40, grade = null }, hud, extra) {
  const depth = depth0 * 0.7;
  const scene = newScene({ env: 0.25 }); const cam = newCam(38);
  const R = reliefMesh(key, depth, seg); scene.add(R.mesh);
  const hemi = new THREE.HemisphereLight(0xfff6ea, 0x3a3028, 0.45); scene.add(hemi);
  const key1 = new THREE.DirectionalLight(0xfff0dc, 1.7); scene.add(key1); scene.add(key1.target);
  const asp = W / H, tf = Math.tan(THREE.MathUtils.degToRad(19));
  const fit = Math.min(R.Hp, R.Wp / asp) / 1.06;
  const mv = motes(scene, mote, 77, [8, 12, 6]);
  const tgt = new THREE.Vector3(); const brown = new THREE.Color(0x9a7650), white = new THREE.Color(0xffffff);
  const sh = { start, scene, cam,
    update(lt, t) {
      const k = ease(clamp(lt / dur)); const v = mix(a, b || a, k);
      const vh = fit / v[2], vw = vh * asp;
      let X = (v[0] - 0.5) * R.Wp, Y = (0.5 - v[1]) * R.Hp;
      X = clamp(X, -R.Wp / 2 + vw / 2, R.Wp / 2 - vw / 2); Y = clamp(Y, -R.Hp / 2 + vh / 2, R.Hp / 2 - vh / 2);
      const Dz = vh / (2 * tf); const sw = lerp(-1, 1, k) * sway * vh;
      tgt.set(X, Y, 0);
      cam.position.set(X + sw, Y + lift * vh * Math.sin(k * Math.PI), Dz + depth * 0.35 * 0.0);
      cam.lookAt(tgt.x + sw * 0.15, tgt.y, tgt.z);
      const la = lerp(light[0], light[1], k);
      key1.position.set(X + la * 9, Y + 7, 5); key1.target.position.set(X, Y, 0);
      if (grade) { const gk = ease(clamp((lt - grade[0]) / (grade[1] - grade[0]))); R.mat.color.copy(white).lerp(brown, gk); R.mat.emissive.copy(white).lerp(brown, gk); R.mat.emissiveIntensity = lerp(0.2, 0.12, gk); key1.intensity = lerp(1.7, 1.0, gk); }
      mv(lt, V3.set(X, Y, depth * 0.6));
      extra && extra.update && extra.update(lt, t);
    },
    hud(ctx, lt, t) { vignette(ctx, 0.8); hud && hud(ctx, lt, t); },
  };
  if (extra && extra.overlay) { const h0 = sh.hud; sh.hud = (ctx, lt, t) => { extra.overlay(ctx, lt, t); h0(ctx, lt, t); }; }
  return sh;
}
const V3 = new THREE.Vector3();
