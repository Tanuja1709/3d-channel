// Real terrain for three.js from tools/geo outputs:
//   dem.png  AWS Terrain Tiles (terrarium) heightmap
//   sat.jpg  EOX Sentinel-2 cloudless 2016 (CC BY 4.0)
//   terrain.json  the local extents (metres; x east, z south) of both, from tools/geo/route.py
// buildTerrain(...) returns { mesh, heightAt(x,z), flattenAlong(polyline, ...), mat }.
// heightAt matches the rendered triangles exactly, so props and people can stand on the surface.
import * as THREE from 'three';

async function loadImageData(url) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  return g.getImageData(0, 0, img.width, img.height);
}

// options:
//   stride: DEM pixels per grid step (1 = full res)
//   crop: {x0,z0,x1,z1} local metres to build (defaults to the whole DEM)
//   vscale: vertical exaggeration
//   flatten: [{poly:[[x,y,z],...], half, blend, drop}] lowers/levels the ground under roads, so the road ribbon sits on it
export async function buildTerrain(geoUrl, T, { stride = 1, crop = null, vscale = 1, flatten = [], detail = null, grade = {}, hill = null } = {}) {
  const dem = await loadImageData(geoUrl + 'dem.png');
  const D = T.dem; const Wd = dem.width, Hd = dem.height, px = dem.data;
  const raw = new Float32Array(Wd * Hd);
  for (let i = 0; i < Wd * Hd; i++) raw[i] = (px[i * 4] * 256 + px[i * 4 + 1] + px[i * 4 + 2] / 256 - 32768) * vscale;
  // DEM pixel centres -> local metres
  const sx = (D.x1 - D.x0) / Wd, sz = (D.z1 - D.z0) / Hd;
  const c = crop || { x0: D.x0 + sx, z0: D.z0 + sz, x1: D.x1 - sx, z1: D.z1 - sz };
  const i0 = Math.max(0, Math.floor((c.x0 - D.x0) / sx)), i1 = Math.min(Wd - 1, Math.ceil((c.x1 - D.x0) / sx));
  const j0 = Math.max(0, Math.floor((c.z0 - D.z0) / sz)), j1 = Math.min(Hd - 1, Math.ceil((c.z1 - D.z0) / sz));
  const nx = Math.floor((i1 - i0) / stride) + 1, nz = Math.floor((j1 - j0) / stride) + 1;
  const gx0 = D.x0 + (i0 + 0.5) * sx, gz0 = D.z0 + (j0 + 0.5) * sz, dx = sx * stride, dz = sz * stride;
  const hgt = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) hgt[j * nx + i] = raw[(j0 + j * stride) * Wd + (i0 + i * stride)];

  // ---- flatten under roads: level the ground to the (smoothed) road height minus `drop`, blending out to `blend` metres ----
  const bestD = new Float32Array(nx * nz).fill(1e9), bestY = new Float32Array(nx * nz), kMax = new Float32Array(nx * nz);
  for (const f of flatten) {
    const { poly, half = 6, blend = 20, drop = 0.25 } = f; const R = half + blend;
    for (let s = 0; s < poly.length - 1; s++) {
      const a = poly[s], b = poly[s + 1]; const ex = b[0] - a[0], ez = b[2] - a[2], L2 = ex * ex + ez * ez || 1;
      const xi0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R - gx0) / dx)), xi1 = Math.min(nx - 1, Math.ceil((Math.max(a[0], b[0]) + R - gx0) / dx));
      const zi0 = Math.max(0, Math.floor((Math.min(a[2], b[2]) - R - gz0) / dz)), zi1 = Math.min(nz - 1, Math.ceil((Math.max(a[2], b[2]) + R - gz0) / dz));
      for (let j = zi0; j <= zi1; j++) for (let i = xi0; i <= xi1; i++) {
        const x = gx0 + i * dx, z = gz0 + j * dz; let u = ((x - a[0]) * ex + (z - a[2]) * ez) / L2; u = Math.max(0, Math.min(1, u));
        const qx = a[0] + ex * u, qz = a[2] + ez * u, d = Math.hypot(x - qx, z - qz); if (d > R) continue;
        const ry = (a[1] + (b[1] - a[1]) * u) * vscale - drop;
        // the nearest road segment decides the level (a far segment of a curve or slope would give the wrong height)
        const idx = j * nx + i; if (d < bestD[idx]) { bestD[idx] = d; bestY[idx] = ry; }
      }
    }
    for (let idx = 0; idx < nx * nz; idx++) { const d = bestD[idx]; if (d > R) continue;
      const w = d <= half ? 1 : 1 - (d - half) / blend; const k = w * w * (3 - 2 * w);
      const cur = hgt[idx]; const tgt = cur + (bestY[idx] - cur) * k;
      if (k >= kMax[idx]) { hgt[idx] = tgt; kMax[idx] = k; } }
    bestD.fill(1e9);
  }

  // ---- geometry ----
  const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2); const S = T.sat;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = gx0 + i * dx, z = gz0 + j * dz;
    pos[k * 3] = x; pos[k * 3 + 1] = hgt[k]; pos[k * 3 + 2] = z;
    uv[k * 2] = (x - S.x0) / (S.x1 - S.x0); uv[k * 2 + 1] = 1 - (z - S.z0) / (S.z1 - S.z0);
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let n = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, d = a + nx, e = d + 1;
    idx[n++] = a; idx[n++] = d; idx[n++] = b; idx[n++] = b; idx[n++] = d; idx[n++] = e;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals(); geo.computeBoundingSphere();

  // exact height on the triangles (a,d,b) and (b,d,e)
  function heightAt(x, z) {
    let fi = (x - gx0) / dx, fj = (z - gz0) / dz; fi = Math.max(0, Math.min(nx - 1.0001, fi)); fj = Math.max(0, Math.min(nz - 1.0001, fj));
    const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    const ha = hgt[j * nx + i], hb = hgt[j * nx + i + 1], hd = hgt[(j + 1) * nx + i], he = hgt[(j + 1) * nx + i + 1];
    return u + v <= 1 ? ha + (hb - ha) * u + (hd - ha) * v : he + (hd - he) * (1 - u) + (hb - he) * (1 - v);
  }
  function normalAt(x, z, e = 4) { return new THREE.Vector3(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize(); }

  // ---- material: satellite colour, our own grade, plus tiled ground detail near the camera ----
  const sat = await new THREE.TextureLoader().loadAsync(geoUrl + 'sat.jpg');
  sat.colorSpace = THREE.SRGBColorSpace; sat.anisotropy = 16; sat.generateMipmaps = true; sat.minFilter = THREE.LinearMipmapLinearFilter;
  const mat = new THREE.MeshStandardMaterial({ map: sat, roughness: 0.97, metalness: 0 });
  const G = { contrast: 1.18, sat: 1.12, warm: 0.04, lift: 0.0, gain: 1.05, ...grade };
  const U = { uDetail: { value: detail?.map || null }, uDetailN: { value: detail?.normal || null }, uDetailRep: { value: detail?.repeat || 6 }, uDetailFar: { value: detail?.far || 350 },
    uContrast: { value: G.contrast }, uSat: { value: G.sat }, uWarm: { value: G.warm }, uGain: { value: G.gain },
    uHillY: { value: hill?.y0 ?? 1e9 }, uRock: { value: hill?.rock || null }, uRockRep: { value: hill?.rockRep || 9 } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; uniform sampler2D uDetail; uniform float uDetailRep, uDetailFar, uContrast, uSat, uWarm, uGain, uHillY, uRockRep; ${hill?.rock ? 'uniform sampler2D uRock;' : ''}
float hn(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.7); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hn(i), hn(i+vec2(1,0)), f.x), mix(hn(i+vec2(0,1)), hn(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec3 c = diffuseColor.rgb;
  float l = dot(c, vec3(0.299,0.587,0.114));
  c = mix(vec3(l), c, uSat);
  c = (c - 0.18) * uContrast + 0.18;
  c *= vec3(1.0 + uWarm, 1.0, 1.0 - uWarm) * uGain;
  ${hill ? `{ // the hill as in the photos: grey-green scrub with pale granite outcrops, not dark forest
    vec3 nW = normalize(cross(dFdx(vWP), dFdy(vWP)));
    float slope = 1.0 - abs(nW.y);
    float hk = smoothstep(uHillY, uHillY + 40.0, vWP.y);
    float lum = dot(c, vec3(0.333));
    vec3 scrub = mix(vec3(lum)*vec3(1.0,1.06,0.92), c, 0.55) * 1.12 + vec3(0.03,0.03,0.015);
    float rockN = fbm(vWP.xz / 38.0) * 0.65 + fbm(vWP.xz / 9.0) * 0.35;
    float rockK = smoothstep(0.66, 0.8, rockN + slope * 0.35 + smoothstep(uHillY + 300.0, uHillY + 600.0, vWP.y) * 0.04) * 0.8 * (1.0 - smoothstep(4000.0, 8000.0, cameraPosition.y));
    vec3 rockC = vec3(0.105, 0.097, 0.085) * (0.8 + 0.35 * fbm(vWP.xz / 4.0)); // linear albedo (about sRGB 0.36 grey-brown)
    ${hill.rock ? 'float dR = length(vWP - cameraPosition); vec3 rt = texture2D(uRock, vWP.xz / uRockRep).rgb; rockC = mix(rockC, rockC * rt * 1.6, 1.0 - smoothstep(150.0, 600.0, dR));' : ''}
    vec3 hc = mix(scrub, rockC, rockK);
    // bare granite in the satellite image reads as snow once graded: pull bright pixels to weathered grey-brown granite
    float hl = dot(hc, vec3(0.333));
    vec3 granite = vec3(0.11, 0.10, 0.088) * (0.82 + 0.3 * fbm(vWP.xz / 7.0));
    hc = mix(hc, granite, smoothstep(0.09, 0.17, hl));
    { float l2 = dot(hc, vec3(0.333)); float tg = l2 < 0.085 ? l2 : 0.085 + (l2 - 0.085) * 0.25; hc *= tg / max(l2, 1e-3); } // knee: rock stays a little lighter than scrub, never white
    c = mix(c, hc, hk);
  }` : ''}
  ${detail ? `float dist = length(vWP - cameraPosition);
  float dk = 1.0 - smoothstep(uDetailFar * 0.35, uDetailFar, dist);
  vec3 dt = texture2D(uDetail, vWP.xz / uDetailRep).rgb;
  vec3 dt2 = texture2D(uDetail, vWP.xz / (uDetailRep * 7.3)).rgb;
  vec3 det = dt * dt2 / max(vec3(0.05), vec3(dot(dt*dt2, vec3(0.333))));
  det = mix(vec3(dot(det, vec3(0.333))), det, 0.35); // texture grain, mostly keep the satellite colour
  c = mix(c, c * det, dk * 0.85);` : ''}
  diffuseColor.rgb = max(c, vec3(0.0));
}`);
  };
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.castShadow = true;
  return { mesh, mat, heightAt, normalAt, grid: { nx, nz, gx0, gz0, dx, dz } };
}

// ---------- route helpers ----------
// resample a polyline (x,y,z) every `step` metres along XZ with Catmull-Rom smoothing and a smoothed height profile.
export function resampleRoute(poly, { step = 2, closed = true, smoothY = 60 } = {}) {
  const pts = poly.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
  const L = curve.getLength(); const n = Math.max(2, Math.round(L / step));
  const out = []; for (let i = 0; i <= n; i++) out.push(curve.getPointAt(Math.min(1, i / n)));
  // moving-average height
  const ys = out.map((p) => p.y), w = Math.max(1, Math.round(smoothY / step / 2)), sm = [];
  for (let i = 0; i < out.length; i++) { let s = 0, c = 0; for (let k = -w; k <= w; k++) { let q = i + k; if (closed) q = (q + out.length) % out.length; else q = Math.max(0, Math.min(out.length - 1, q)); s += ys[q]; c++; } sm.push(s / c); }
  out.forEach((p, i) => (p.y = sm[i]));
  const cum = [0]; for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z));
  return { pts: out, cum, length: cum[cum.length - 1],
    // position + tangent at distance s (metres), with lateral offset (left of travel = negative)
    at(s, lat = 0) {
      const Ls = cum[cum.length - 1]; s = ((s % Ls) + Ls) % Ls; let lo = 0, hi = cum.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
      const u = (s - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]);
      const p = out[lo].clone().lerp(out[hi], u); const t = out[hi].clone().sub(out[lo]).setY(0).normalize();
      const right = new THREE.Vector3(-t.z, 0, t.x); // right of travel (x east, z south)
      p.addScaledVector(right, lat); return { p, t, right };
    } };
}

// ribbon mesh along resampled points, at y = pts.y + lift; width w (metres); uv.x across, uv.y along (metres / tile)
export function ribbon(R, w, mat, { lift = 0.05, tile = 8, heightAt = null } = {}) {
  const P = R.pts, n = P.length; const pos = new Float32Array(n * 2 * 3), uv = new Float32Array(n * 2 * 2), idx = [];
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; const t = b.clone().sub(a).setY(0).normalize(); const r = new THREE.Vector3(-t.z, 0, t.x);
    for (let s = 0; s < 2; s++) { const q = P[i].clone().addScaledVector(r, (s ? 0.5 : -0.5) * w); const y = (heightAt ? Math.max(heightAt(q.x, q.z), P[i].y) : P[i].y) + lift;
      pos.set([q.x, y, q.z], (i * 2 + s) * 3); uv.set([s, R.cum[i] / tile], (i * 2 + s) * 2); }
    if (i < n - 1) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  // winding depends on the route direction: make the faces point up (else the road is back-face culled from above)
  { const ax = pos[0], az = pos[2], bx = pos[3], bz = pos[5], cx = pos[6], cz = pos[8]; const ny = (cz - az) * (bx - ax) - (cx - ax) * (bz - az);
    if (ny < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
