// Kitchen set + hero pressure cooker (x-ray capable) + open pot, flames, steam. All state is set from film.js each frame.
import { THREE, clamp, lerp, sstep, rng, noise, std, mesh, box, softTexture } from './lib.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = new THREE.Vector3(0, 1, 0);
const lathe = (pts, seg = 64) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function canvasTex(w, h, paint, { srgb = true, rep = [1, 1] } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
}

// ---------------- textures ----------------
const tileTex = (n, grout, base, vary, seed) => canvasTex(512, 512, (g, w, h) => {
  const r = rng(seed); const s = w / n; g.fillStyle = grout; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const k = 1 - vary * r(); const c = new THREE.Color(base); g.fillStyle = `rgb(${c.r * 255 * k | 0},${c.g * 255 * k | 0},${c.b * 255 * k | 0})`;
    g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
    const gr = g.createLinearGradient(i * s, j * s, i * s + s, j * s + s); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.04)');
    g.fillStyle = gr; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
  }
});
const graniteTex = () => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#17171a'; g.fillRect(0, 0, w, h); const r = rng(5);
  for (let i = 0; i < 26000; i++) { const v = r(); g.fillStyle = v < 0.6 ? `rgba(70,70,78,${0.5 * r()})` : v < 0.92 ? `rgba(120,112,105,${0.5 * r()})` : `rgba(210,200,190,${0.6 * r()})`; const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s); }
});
const woodTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#8a5530'; g.fillRect(0, 0, w, h); const r = rng(8);
  for (let y = 0; y < h; y += 2) { const k = 0.85 + 0.15 * Math.sin(y * 0.09 + Math.sin(y * 0.013) * 4) + 0.05 * r(); g.fillStyle = `rgba(${150 * k | 0},${92 * k | 0},${52 * k | 0},0.55)`; g.fillRect(0, y, w, 2); }
});
const skyTex = () => canvasTex(512, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7fb6ea'); gr.addColorStop(0.65, '#d6ebfb'); gr.addColorStop(1, '#f4f2e6'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = rng(3); g.fillStyle = '#c9c2b4';
  for (let i = 0; i < 9; i++) { const x = i * 60 + r() * 20, bh = 90 + r() * 140; g.fillRect(x, h - bh, 50 + r() * 30, bh); }
  g.fillStyle = '#5f8f4a'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(r() * w, h - 40 - r() * 60, 30 + r() * 30, 0, 7); g.fill(); }
});
const clockTex = () => canvasTex(256, 256, (g) => {
  g.fillStyle = '#fbfaf5'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = '#7a1d1d'; g.stroke();
  g.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.save(); g.translate(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100); g.rotate(a); g.fillRect(-3, -10, 6, i % 3 ? 14 : 22); g.restore(); }
}, { rep: [1, 1] });
const calTex = () => canvasTex(256, 360, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, w, 200); gr.addColorStop(0, '#f2a33a'); gr.addColorStop(1, '#c8442a'); g.fillStyle = gr; g.fillRect(10, 10, w - 20, 190);
  g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(w / 2, 105, 55, 0, 7); g.fill();
  g.fillStyle = '#333'; for (let i = 0; i < 35; i++) g.fillRect(22 + (i % 7) * 31, 220 + Math.floor(i / 7) * 26, 18, 12);
});

// ---------------- generic bits ----------------
export const SOFT = softTexture();
export function steamEmitter(n, seed, color = 0xffffff) {
  const r = rng(seed); const sprites = [], P = [];
  const grp = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: SOFT, color, transparent: true, depthWrite: false, opacity: 0 });
    const s = new THREE.Sprite(m); s.visible = false; grp.add(s); sprites.push(s);
    P.push({ ph: r(), a: r() * 6.28, b: r() * 2 - 1, c: r(), rot: r() * 6 });
  }
  const o = V(0, 0, 0), d = V(0, 1, 0), tmp = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 1, 0);
  return {
    group: grp,
    // opt: origin, dir, speed, spread, life, active(birthT)->0..1, s0, s1, op, buoy
    update(t, opt) {
      const { origin, dir, speed = 0.4, spread = 0.15, life = 1.2, active, s0 = 0.03, s1 = 0.25, op = 0.6, buoy = 0.15 } = opt;
      o.copy(origin); d.copy(dir).normalize();
      side.crossVectors(d, Math.abs(d.y) > 0.9 ? V(1, 0, 0) : up).normalize(); const side2 = V(0, 0, 0).crossVectors(d, side).normalize();
      for (let i = 0; i < n; i++) {
        const p = P[i], s = sprites[i];
        const age = ((t / life + p.ph) % 1) * life; const birth = t - age;
        const k = active ? active(birth) : 1;
        if (k <= 0.01) { s.visible = false; continue; }
        const u = age / life;
        tmp.copy(o).addScaledVector(d, speed * age * (1 - 0.35 * u))
          .addScaledVector(side, Math.cos(p.a) * spread * age * (0.4 + p.c)).addScaledVector(side2, Math.sin(p.a) * spread * age * (0.4 + p.c));
        tmp.y += buoy * age * age;
        s.position.copy(tmp); const sz = lerp(s0, s1, Math.sqrt(u)) * (0.7 + 0.6 * p.c); s.scale.set(sz, sz, 1);
        s.material.opacity = op * k * Math.min(1, u * 8) * (1 - u) ** 1.4; s.material.rotation = p.rot + age; s.visible = true;
      }
    },
  };
}

function flameRing(radius = 0.045, n = 22) {
  const g = new THREE.Group();
  const cone = new THREE.ConeGeometry(0.0055, 0.03, 8); cone.translate(0, 0.015, 0);
  const mat = new THREE.MeshBasicMaterial({ color: 0x3f7dff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const tip = new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const im = new THREE.InstancedMesh(cone, mat, n), im2 = new THREE.InstancedMesh(cone, tip, n);
  im.frustumCulled = im2.frustumCulled = false;
  g.add(im, im2);
  const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: SOFT, color: 0x3a6cff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  gl.scale.set(0.16, 0.06, 1); gl.position.y = 0.012; g.add(gl);
  const light = new THREE.PointLight(0x6f9bff, 0, 0.6, 2); light.position.y = 0.03; g.add(light);
  const o = new THREE.Object3D();
  return {
    group: g,
    set(k, t) {
      g.visible = k > 0.01;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2; const fl = k * (0.85 + 0.25 * Math.sin(t * 31 + i * 2.1) + 0.1 * Math.sin(t * 53 + i));
        o.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius); o.rotation.set(0, -a, 0); o.rotateZ(-0.5 - 0.25 * k);
        o.scale.set(1, Math.max(0.01, fl), 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
        o.scale.set(0.55, Math.max(0.01, fl * 0.6), 0.55); o.updateMatrix(); im2.setMatrixAt(i, o.matrix);
      }
      im.instanceMatrix.needsUpdate = im2.instanceMatrix.needsUpdate = true;
      gl.material.opacity = 0.45 * k; light.intensity = 0.25 * k;
    },
  };
}

function arrowGeo() {
  const a = new THREE.CylinderGeometry(0.0032, 0.0032, 0.028, 10); a.translate(0, 0.014, 0);
  const b = new THREE.ConeGeometry(0.008, 0.016, 12); b.translate(0, 0.036, 0);
  return mergeGeometries([a, b]);
}

// ghost (planned part) material
export const GHOST = new THREE.MeshBasicMaterial({ color: 0x7cc8ff, transparent: true, opacity: 0.3, depthWrite: false });
export const EDGE = new THREE.LineBasicMaterial({ color: 0x1677e6, transparent: true, opacity: 0.8 });
function withGhost(m) {
  const g = new THREE.Mesh(m.geometry, GHOST.clone()); g.position.copy(m.position); g.rotation.copy(m.rotation); g.scale.copy(m.scale);
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 25), EDGE.clone()); g.add(e);
  g.visible = false; g.renderOrder = 5; m.parent && m.parent.add(g);
  m.userData.ghost = g; return g;
}
// part fade: ghost amount g (0..1), solid amount s (0..1)
export function partSet(m, g, s) {
  const gh = m.userData.ghost; if (gh) { gh.visible = g > 0.01; gh.material.opacity = 0.45 * g; gh.children[0].material.opacity = 1.0 * g; gh.position.copy(m.position); gh.scale.copy(m.scale); gh.rotation.copy(m.rotation); }
  m.visible = s > 0.01;
}

// ---------------- the cooker ----------------
function makeCooker() {
  const root = new THREE.Group();
  const alu = new THREE.MeshPhysicalMaterial({ color: 0xc8cbd0, metalness: 0.9, roughness: 0.3, transparent: true, side: THREE.DoubleSide, clearcoat: 0.2 });
  const aluLid = alu.clone();
  const bake = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.45 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, metalness: 1, roughness: 0.22 });
  const body = mesh(lathe([[0, 0.004], [0.098, 0.004], [0.106, 0.009], [0.11, 0.022], [0.11, 0.152], [0.1135, 0.158], [0.1135, 0.164], [0.108, 0.164], [0.106, 0.156], [0.106, 0.024], [0.102, 0.012], [0.094, 0.009], [0, 0.009]]), alu);
  root.add(body);
  const base = mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.006, 48), new THREE.MeshStandardMaterial({ color: 0x55585c, metalness: 0.8, roughness: 0.5, transparent: true })); base.position.y = 0.002; root.add(base);
  const hBody = mesh(new RoundedBoxGeometry(0.15, 0.024, 0.032, 3, 0.01), bake); hBody.position.set(-0.188, 0.148, 0); root.add(hBody);
  const hBrk = mesh(new THREE.BoxGeometry(0.03, 0.02, 0.026), steel); hBrk.position.set(-0.122, 0.148, 0); root.add(hBrk);
  // lid group (can lift for exploded view)
  const lid = new THREE.Group(); root.add(lid);
  const lidM = mesh(lathe([[0, 0.176], [0.06, 0.1735], [0.1, 0.1665], [0.1155, 0.1625], [0.1155, 0.157], [0.11, 0.157], [0.0, 0.17]]), aluLid); lid.add(lidM);
  const hLid = mesh(new RoundedBoxGeometry(0.15, 0.02, 0.03, 3, 0.009), bake); hLid.position.set(-0.19, 0.178, 0); lid.add(hLid);
  const hLb = mesh(new THREE.BoxGeometry(0.06, 0.012, 0.02), steel); hLb.position.set(-0.1, 0.172, 0); lid.add(hLb);
  const pipe = mesh(new THREE.CylinderGeometry(0.0055, 0.0065, 0.026, 20, 1, true), steel); pipe.position.set(0, 0.187, 0); lid.add(pipe);
  // whistle weight (separate group so it can lift)
  const weight = new THREE.Group(); lid.add(weight);
  const wMat = new THREE.MeshStandardMaterial({ color: 0x2b2d31, metalness: 0.6, roughness: 0.35, emissive: 0xff2200, emissiveIntensity: 0 });
  const wM = mesh(lathe([[0.0105, 0.18], [0.016, 0.183], [0.0165, 0.2], [0.014, 0.207], [0.006, 0.21], [0.0045, 0.218], [0.0065, 0.221], [0.004, 0.224], [0, 0.2245], [0, 0.205], [0.0068, 0.205], [0.0068, 0.18]], 40), wMat);
  weight.add(wM);
  // safety valve: hex nut + fusible plug
  const valve = new THREE.Group(); valve.position.set(0.055, 0.169, 0.03); lid.add(valve);
  const vNut = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.009, 6), steel); vNut.position.y = 0.0045; valve.add(vNut);
  const plugMat = new THREE.MeshStandardMaterial({ color: 0xdfe3ea, metalness: 1, roughness: 0.15, emissive: 0xff5a00, emissiveIntensity: 0 });
  const plug = mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 20), plugMat); plug.position.y = 0.0075; valve.add(plug);
  const drip = mesh(new THREE.SphereGeometry(0.0035, 12, 8), plugMat); drip.visible = false; valve.add(drip);
  // gasket ring
  const gasMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.7, emissive: 0xff7a00, emissiveIntensity: 0 });
  const gasket = mesh(new THREE.TorusGeometry(0.1085, 0.0045, 12, 96), gasMat); gasket.rotation.x = Math.PI / 2; gasket.position.y = 0.159; root.add(gasket);
  // GRS window: slot in lid rim at +z, and bulge of gasket
  const slot = mesh(new THREE.BoxGeometry(0.022, 0.0035, 0.004), new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.6 })); slot.position.set(0, 0.1598, 0.1148); lid.add(slot);
  const bulge = mesh(new THREE.SphereGeometry(0.012, 16, 10), gasMat); bulge.scale.set(1.2, 0.45, 0.01); bulge.position.set(0, 0.1595, 0.116); root.add(bulge);
  // interior (shown in x-ray)
  const inner = new THREE.Group(); root.add(inner);
  const dalMat = new THREE.MeshPhysicalMaterial({ color: 0xf2c341, roughness: 0.35, transparent: true, opacity: 0.85, transmission: 0, depthWrite: false });
  const dal = mesh(new THREE.CylinderGeometry(0.104, 0.104, 1, 48), dalMat, { cast: false }); inner.add(dal);
  const foamMat = new THREE.MeshStandardMaterial({ color: 0xfbe7a3, roughness: 0.9, transparent: true, opacity: 0.95 });
  const foamG = new THREE.CylinderGeometry(0.104, 0.104, 1, 48, 6); foamG.translate(0, 0.5, 0);
  const foam = mesh(foamG, foamMat, { cast: false }); foam.visible = false; inner.add(foam);
  const plugFoam = mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.026, 12), foamMat); plugFoam.position.set(0, 0.187, 0); plugFoam.visible = false; lid.add(plugFoam);
  // lentils
  const NL = 260; const lens = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0045, 8, 5), new THREE.MeshStandardMaterial({ color: 0xd98a12, roughness: 0.55 }), NL);
  lens.frustumCulled = false; inner.add(lens); const LR = rng(31); const L = []; for (let i = 0; i < NL; i++) { const a = LR() * 6.28, rr = Math.sqrt(LR()) * 0.095; L.push([Math.cos(a) * rr, Math.sin(a) * rr, LR(), LR() * 6]); }
  // trapped steam points
  const NS = 220; const sg = new THREE.BufferGeometry(); const sp = new Float32Array(NS * 3); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const steamIn = new THREE.Points(sg, new THREE.PointsMaterial({ map: SOFT, size: 0.018, color: 0xffffff, transparent: true, opacity: 0.0, depthWrite: false }));
  steamIn.frustumCulled = false; inner.add(steamIn); const SR = rng(77); const S = []; for (let i = 0; i < NS; i++) S.push([SR() * 6.28, Math.sqrt(SR()), SR(), SR() * 9]);
  // pressure arrows
  const ag = arrowGeo(); const arMat = new THREE.MeshBasicMaterial({ color: 0xff8a1c, toneMapped: false, transparent: true });
  const arrows = []; for (let i = 0; i < 10; i++) { const m = mesh(ag, arMat, { cast: false }); inner.add(m); arrows.push(m); }
  // ghosts for planned parts
  for (const m of [pipe, wM, vNut, plug, gasket, lidM, body, hLid]) withGhost(m);

  const steamA = steamEmitter(120, 4), steamB = steamEmitter(50, 9), steamC = steamEmitter(50, 13), blast = steamEmitter(110, 21, 0xf4f4f4);
  root.add(steamA.group, steamB.group, steamC.group, blast.group);
  const tmp = V(0, 0, 0);
  return {
    root, lid, weight, valve, plug, drip, gasket, bulge, pipe, wM, vNut, lidM, body, hLid, plugFoam, foam, dal, steamA, steamB, steamC, blast, gasMat, wMat, plugMat, arMat,
    // xr: x-ray 0..1 ; level: dal top y ; boil 0..1 ; press 0..1(+) arrows ; steamIn 0..1 ; cook 0..1 (mushy)
    setInner(t, { xr = 0, level = 0.07, boil = 0, press = 0, steam = 0, cook = 0, foamTop = 0 }) {
      const op = lerp(1, 0.16, xr);
      for (const m of [alu, aluLid]) { m.opacity = op; m.depthWrite = xr < 0.5; m.metalness = lerp(0.9, 0.3, xr); }
      base.material.opacity = op;
      inner.visible = xr > 0.02;
      dal.scale.y = level - 0.01; dal.position.y = 0.01 + (level - 0.01) / 2;
      dalMat.color.setRGB(lerp(0.95, 0.93, cook), lerp(0.76, 0.68, cook), lerp(0.25, 0.2, cook));
      for (let i = 0; i < NL; i++) {
        const [x, z, h, ph] = L[i]; const lift = boil * (0.5 + 0.5 * Math.sin(t * (3 + h * 4) + ph)) * (level - 0.03);
        tmp.set(x + boil * 0.004 * Math.sin(t * 5 + ph), 0.014 + h * 0.012 * (1 + cook) + lift, z);
        const s = 1 + cook * 0.6; const o = new THREE.Object3D(); o.position.copy(tmp); o.scale.set(s, s * (1 - cook * 0.5), s); o.rotation.set(ph, ph * 2, 0); o.updateMatrix(); lens.setMatrixAt(i, o.matrix);
      }
      lens.instanceMatrix.needsUpdate = true;
      // foam
      foam.visible = foamTop > level + 0.002; if (foam.visible) { foam.position.y = level; foam.scale.y = foamTop - level; }
      // trapped steam
      steamIn.material.opacity = 0.8 * steam; steamIn.material.size = 0.014 + 0.01 * steam;
      const top = foam.visible ? foamTop : level; const sp2 = sg.attributes.position.array;
      for (let i = 0; i < NS; i++) {
        const [a, rr, h, ph] = S[i]; const sp3 = 0.6 + steam * 2.5; const aa = a + t * sp3 * (0.4 + h), r2 = 0.098 * Math.min(1, rr + 0.1 * Math.sin(t * 3 * sp3 + ph));
        sp2[i * 3] = Math.cos(aa) * r2; sp2[i * 3 + 2] = Math.sin(aa) * r2; const fr = (((h + t * 0.3 * sp3 + 0.5 * Math.sin(ph + t * 2 * sp3)) % 1) + 1) % 1; sp2[i * 3 + 1] = top + 0.005 + (0.15 - top) * fr;
      }
      sg.attributes.position.needsUpdate = true;
      // arrows: 7 radial on wall, 3 up under lid
      const pk = clamp(press, 0, 3); const show = pk > 0.02;
      arMat.color.setRGB(1, lerp(0.55, 0.12, clamp((press - 1) / 1.2)), lerp(0.1, 0.05, clamp(press - 1)));
      arMat.opacity = clamp(pk * 3);
      for (let i = 0; i < 10; i++) {
        const m = arrows[i]; m.visible = show; if (!show) continue;
        const pul = 1 + 0.08 * Math.sin(t * 9 + i);
        const sc = (0.4 + 0.3 * Math.min(pk, 2)) * pul;
        if (i < 7) { const a = i / 7 * Math.PI * 2 + 0.3; const dir = V(Math.cos(a), 0, Math.sin(a)); m.position.set(dir.x * 0.05, 0.11, dir.z * 0.05); m.quaternion.setFromUnitVectors(UP, dir); m.scale.setScalar(sc); }
        else { const k = i - 7; m.position.set((k - 1) * 0.05, 0.115, 0.0); m.quaternion.identity(); m.scale.setScalar(sc); }
      }
    },
  };
}

function makePot() {
  const g = new THREE.Group();
  const steelM = new THREE.MeshPhysicalMaterial({ color: 0xd4d7dc, metalness: 1, roughness: 0.18, transparent: true, side: THREE.DoubleSide });
  const pot = mesh(lathe([[0, 0.003], [0.095, 0.003], [0.104, 0.01], [0.106, 0.12], [0.11, 0.126], [0.104, 0.126], [0.1, 0.12], [0.098, 0.012], [0, 0.009]]), steelM); g.add(pot);
  const waterM = new THREE.MeshPhysicalMaterial({ color: 0xf3c64a, roughness: 0.15, transparent: true, opacity: 0.9 });
  const water = mesh(new THREE.CylinderGeometry(0.099, 0.099, 0.075, 48), waterM, { cast: false }); water.position.y = 0.0475; g.add(water);
  const NB = 70; const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(0.005, 8, 6), new THREE.MeshStandardMaterial({ color: 0xfff3c8, roughness: 0.2, transparent: true, opacity: 0.8 }), NB);
  bub.frustumCulled = false; g.add(bub); const R = rng(41); const B = []; for (let i = 0; i < NB; i++) { const a = R() * 6.28, rr = Math.sqrt(R()) * 0.09; B.push([Math.cos(a) * rr, Math.sin(a) * rr, R(), 0.5 + R()]); }
  const steam = steamEmitter(80, 17); g.add(steam.group);
  const o = new THREE.Object3D();
  return {
    group: g, steelM, steam,
    set(t, { boil = 0, xr = 0 }) {
      steelM.opacity = lerp(1, 0.2, xr); steelM.depthWrite = xr < 0.5;
      for (let i = 0; i < NB; i++) {
        const [x, z, ph, sp] = B[i]; const u = ((t * sp * 1.6 + ph) % 1);
        const vis = boil > ph * 0.9; o.position.set(x, 0.012 + u * 0.075, z); const s = vis ? (0.4 + u) * boil : 0.0001; o.scale.setScalar(s); o.updateMatrix(); bub.setMatrixAt(i, o.matrix);
      }
      bub.instanceMatrix.needsUpdate = true;
      water.position.y = 0.0475 + 0.002 * boil * Math.sin(t * 20);
    },
  };
}

// ---------------- kitchen ----------------
export function buildWorld(scene) {
  const W = {};
  // lights
  scene.add(new THREE.HemisphereLight(0xfff4e4, 0x6b5a48, 0.55));
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.6); sun.position.set(-2.6, 3.4, 2.2); sun.target.position.set(0, 0.9, 0); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -1.2, near: 0.5, far: 9 });
  sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.01; sun.shadow.radius = 4; scene.add(sun);
  const fill = new THREE.PointLight(0xfff6ea, 1.6, 4, 1.5); fill.position.set(0.4, 2.1, 0.8); scene.add(fill);
  W.sun = sun;
  // room
  const floor = mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: tileTex(4, '#b9ab95', 0xe6d8bf, 0.06, 2), roughness: 0.35 }), { cast: false });
  floor.material.map.repeat.set(5, 5); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wallPaint = std(0xe9c99a, { roughness: 0.9 });
  const tiles = new THREE.MeshStandardMaterial({ map: tileTex(5, '#e9eef0', 0x8fc3cf, 0.07, 6), roughness: 0.18, metalness: 0.0 }); tiles.map.repeat.set(4, 1);
  const back = mesh(new THREE.PlaneGeometry(5, 0.9), tiles, { cast: false }); back.position.set(0.2, 1.35, -0.36); scene.add(back);
  const backUp = mesh(new THREE.PlaneGeometry(5, 1.3), wallPaint, { cast: false }); backUp.position.set(0.2, 2.45, -0.36); scene.add(backUp);
  const backLo = mesh(new THREE.PlaneGeometry(5, 0.9), wallPaint, { cast: false }); backLo.position.set(0.2, 0.45, -0.361); scene.add(backLo);
  // left wall with window
  const lw = new THREE.Group(); lw.position.set(-1.75, 0, 0); lw.rotation.y = Math.PI / 2; scene.add(lw);
  const wl = (w, h, x, y) => { const m = mesh(new THREE.PlaneGeometry(w, h), wallPaint, { cast: false }); m.position.set(x, y, 0); lw.add(m); };
  wl(1.3, 3.1, -0.95, 1.55); wl(2.5, 3.1, 1.75, 1.55); wl(1.2, 1.1, 0.0, 0.55); wl(1.2, 1.0, 0.0, 2.6);
  const sky = mesh(new THREE.PlaneGeometry(1.4, 1.2), new THREE.MeshBasicMaterial({ map: skyTex(), toneMapped: false }), { cast: false }); sky.position.set(0, 1.6, -0.25); lw.add(sky);
  const frameM = std(0x3d6f5a, { roughness: 0.6 });
  for (const [w, h, x, y] of [[1.24, 0.05, 0, 1.1], [1.24, 0.05, 0, 2.1], [0.05, 1.0, -0.6, 1.6], [0.05, 1.0, 0.6, 1.6], [0.035, 1.0, 0, 1.6]]) { const f = box(w, h, 0.06, frameM); f.position.set(x, y, 0.01); lw.add(f); }
  for (let i = 0; i < 7; i++) { const b = mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.0, 8), std(0x2b2b2b, { metalness: 0.6, roughness: 0.4 })); b.position.set(-0.5 + i * 0.165, 1.6, 0.03); lw.add(b); }
  // opposite side of the room (for reverse angles): front wall with doorway, right wall, fridge
  const fw = (w, h, x, y) => { const m = mesh(new THREE.PlaneGeometry(w, h), wallPaint, { cast: false }); m.rotation.y = Math.PI; m.position.set(x, y, 2.6); scene.add(m); };
  fw(2.2, 3.1, -0.7, 1.55); fw(1.6, 3.1, 2.6, 1.55); fw(1.0, 0.9, 1.3, 2.65);
  const door = box(1.0, 2.2, 0.04, std(0x6b4128, { roughness: 0.5 })); door.position.set(1.3, 1.1, 2.62); scene.add(door);
  const rw = mesh(new THREE.PlaneGeometry(4, 3.1), wallPaint, { cast: false }); rw.rotation.y = -Math.PI / 2; rw.position.set(2.6, 1.55, 1.1); scene.add(rw);
  const fridge = mesh(new RoundedBoxGeometry(0.66, 1.65, 0.66, 3, 0.04), std(0x9aa4ad, { metalness: 0.5, roughness: 0.3 })); fridge.position.set(-1.25, 0.83, 1.6); scene.add(fridge);
  const fh = box(0.025, 0.4, 0.03, std(0x333333)); fh.position.set(-0.95, 1.1, 1.3); scene.add(fh);
  const ceil = mesh(new THREE.PlaneGeometry(8, 8), std(0xf7f2ea), { cast: false }); ceil.rotation.x = Math.PI / 2; ceil.position.y = 3.1; scene.add(ceil);
  // tube light
  const tube = mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.1, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), { cast: false }); tube.rotation.z = Math.PI / 2; tube.position.set(0.4, 2.35, -0.32); scene.add(tube);
  // counter
  const cab = new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.55 });
  const cabinet = box(3.4, 0.84, 0.58, cab); cabinet.position.set(0.2, 0.42, -0.07); scene.add(cabinet);
  for (let i = 0; i < 6; i++) {
    const door = box(0.54, 0.7, 0.012, std(0x9a6238, { roughness: 0.45 })); door.position.set(-1.25 + i * 0.57, 0.44, 0.225); scene.add(door);
    const h = box(0.012, 0.12, 0.02, std(0xc0c4c8, { metalness: 1, roughness: 0.25 })); h.position.set(-1.25 + i * 0.57 + (i % 2 ? -0.22 : 0.22), 0.6, 0.24); scene.add(h);
  }
  const gran = new THREE.MeshStandardMaterial({ map: graniteTex(), roughness: 0.12, metalness: 0.05 }); gran.map.repeat.set(3, 0.6);
  const top = box(3.44, 0.04, 0.64, gran); top.position.set(0.2, 0.88, -0.05); scene.add(top);
  // stove
  const stove = new THREE.Group(); stove.position.set(0, 0.9, -0.06); scene.add(stove);
  const ss = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 1, roughness: 0.28 });
  const sBody = box(0.72, 0.07, 0.4, ss); sBody.position.y = 0.035; stove.add(sBody);
  const glass = box(0.7, 0.008, 0.38, new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.05, metalness: 0.2, clearcoat: 1 })); glass.position.y = 0.074; stove.add(glass);
  for (const x of [-0.6, 0.6]) { const leg = box(0.03, 0.012, 0.03, std(0x111111)); leg.position.set(x * 0.55, 0.004, 0.15); stove.add(leg); }
  W.burners = []; W.flames = []; W.knobs = [];
  for (const x of [-0.17, 0.17]) {
    const bz = 0.0;
    const cup = mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.016, 32), std(0x8a6a2a, { metalness: 0.9, roughness: 0.4 })); cup.position.set(x, 0.086, bz); stove.add(cup);
    const cap = mesh(new THREE.CylinderGeometry(0.04, 0.042, 0.01, 32), std(0x1a1a1a, { roughness: 0.5 })); cap.position.set(x, 0.098, bz); stove.add(cap);
    const pan = new THREE.Group(); pan.position.set(x, 0.078, bz); stove.add(pan);
    const ring = mesh(new THREE.TorusGeometry(0.1, 0.006, 8, 40), std(0x111111, { roughness: 0.6 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.004; pan.add(ring);
    for (let k = 0; k < 4; k++) { const arm = box(0.05, 0.03, 0.01, std(0x111111, { roughness: 0.6 })); const a = k * Math.PI / 2 + Math.PI / 4; arm.position.set(Math.cos(a) * 0.08, 0.017, Math.sin(a) * 0.08); arm.rotation.y = -a; pan.add(arm); }
    const fr = flameRing(); fr.group.position.set(x, 0.1, bz); stove.add(fr.group); W.flames.push(fr);
    const knob = new THREE.Group(); knob.position.set(x * 1.35, 0.035, 0.205); stove.add(knob);
    const kb = mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.022, 24), std(0x1d1d1d, { roughness: 0.4 })); kb.rotation.x = Math.PI / 2; knob.add(kb);
    const kt = box(0.006, 0.03, 0.006, std(0xd0d0d0, { metalness: 1 })); kt.position.z = 0.012; knob.add(kt);
    W.knobs.push(knob); W.burners.push(new THREE.Vector3(x, 0.9 + 0.11, -0.06));
  }
  W.stove = stove;
  // props: utensil shelf, spice box, jars, clock, calendar, gas cylinder, plates
  const shelf = box(1.0, 0.025, 0.22, std(0xd9d2c6, { roughness: 0.5 })); shelf.position.set(0.9, 1.62, -0.25); scene.add(shelf);
  const stl = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 1, roughness: 0.2 });
  [[0.5, 0.09, 0.14], [0.66, 0.07, 0.1], [0.8, 0.1, 0.16], [0.96, 0.06, 0.09], [1.1, 0.085, 0.12], [1.28, 0.07, 0.15]].forEach(([x, r, h]) => { const c = mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.6, h, 32), stl); c.position.set(x, 1.633 + h / 2, -0.25); scene.add(c); });
  const jarM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.9, thickness: 0.01, transparent: true, opacity: 0.6 });
  const fills = [0xd9a03a, 0xb5341f, 0xf0e6c8, 0x6b3a1e, 0xe8c040];
  fills.forEach((c, i) => { const x = 0.55 + i * 0.11; const j = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.13, 24), jarM); j.position.set(x, 0.965, -0.27); scene.add(j); const f = mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.09, 24), std(c, { roughness: 0.9 })); f.position.set(x, 0.948, -0.27); scene.add(f); const l = mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.015, 24), std(0xc22a2a, { roughness: 0.4 })); l.position.set(x, 1.035, -0.27); scene.add(l); });
  const dabba = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 40), stl); dabba.position.set(-0.62, 0.935, -0.12); scene.add(dabba);
  const plateRack = new THREE.Group(); plateRack.position.set(-1.15, 0.9, -0.22); scene.add(plateRack);
  for (let i = 0; i < 6; i++) { const p = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.006, 40), stl); p.rotation.x = Math.PI / 2 - 0.15; p.position.set(0, 0.14, -0.04 + i * 0.03); plateRack.add(p); }
  const clock = new THREE.Group(); clock.position.set(-0.55, 2.05, -0.35); scene.add(clock);
  const cf = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.025, 48), new THREE.MeshStandardMaterial({ map: clockTex(), roughness: 0.4 })); cf.rotation.x = Math.PI / 2; cf.rotation.y = Math.PI / 2; clock.add(cf);
  cf.material = [std(0x7a1d1d), new THREE.MeshStandardMaterial({ map: clockTex(), roughness: 0.4 }), std(0x7a1d1d)];
  cf.rotation.set(Math.PI / 2, 0, 0);
  const hm = std(0x111111); const hh = box(0.01, 0.075, 0.004, hm); hh.geometry.translate(0, 0.03, 0); const mh = box(0.007, 0.11, 0.004, hm); mh.geometry.translate(0, 0.048, 0);
  hh.position.z = 0.016; mh.position.z = 0.019; clock.add(hh, mh); W.clock = { hh, mh, group: clock };
  const cal = mesh(new THREE.PlaneGeometry(0.28, 0.4), new THREE.MeshStandardMaterial({ map: calTex(), roughness: 0.8 }), { cast: false }); cal.position.set(1.55, 1.95, -0.355); scene.add(cal);
  const cyl = new THREE.Group(); cyl.position.set(2.15, 0, 0.0); scene.add(cyl);
  const cy = mesh(lathe([[0, 0], [0.15, 0], [0.155, 0.05], [0.155, 0.62], [0.11, 0.7], [0.05, 0.72], [0.03, 0.78], [0, 0.78]]), std(0xc41e1e, { roughness: 0.35, metalness: 0.2 })); cyl.add(cy);
  // hero objects
  const cooker = makeCooker(); scene.add(cooker.root); cooker.root.position.copy(W.burners[0]);
  const pot = makePot(); scene.add(pot.group); pot.group.position.copy(W.burners[0]);
  W.cooker = cooker; W.pot = pot; W.blue = makeBlueprint(); scene.add(W.blue.group);
  return W;
}

// floating ghost "blueprint" of a cooker in front of the engineer
function makeBlueprint() {
  const g = new THREE.Group();
  const m = GHOST.clone(); m.opacity = 0.35; const e = EDGE.clone();
  const add = (geo, y = 0) => { const a = new THREE.Mesh(geo, m); a.position.y = y; g.add(a); const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), e); l.position.y = y; g.add(l); return [a, l]; };
  const parts = [
    add(lathe([[0, 0.004], [0.1, 0.004], [0.11, 0.022], [0.11, 0.16], [0, 0.16]], 24)),
    add(lathe([[0, 0.176], [0.06, 0.1735], [0.1155, 0.1625], [0.1155, 0.157], [0, 0.157]], 24), 0.05),
    add(new THREE.TorusGeometry(0.1085, 0.0045, 6, 32).rotateX(Math.PI / 2), 0.185),
    add(new THREE.CylinderGeometry(0.016, 0.016, 0.03, 12), 0.27),
  ];
  return { group: g, mat: m, edge: e, parts };
}
