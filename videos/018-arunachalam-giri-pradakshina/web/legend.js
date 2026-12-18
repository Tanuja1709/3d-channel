// The legend set for 018 (shots 9-16), built above the real summit so it can settle into the hill in one camera move:
//  - a night-violet sky dome with stars, a cloud floor at LY, and an earth block cut open below the floor
//  - the column of fire (Shiva as Agni stambham): an animated flowing-fire shader, no top or bottom in frame
//  - a white swan (Brahma as hamsa) and a boar (Vishnu as varaha), both built from simple shapes, no faces of gods anywhere
import * as THREE from 'three';

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
const NOISE = `
float hn(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.7); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hn(i), hn(i+vec2(1,0)), f.x), mix(hn(i+vec2(0,1)), hn(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }`;

export function buildLegend(summit) {
  const LY = summit.y + 650; // cloud floor height
  const G = new THREE.Group(); G.visible = false;
  const U = { uT: { value: 0 }, uCool: { value: 0 }, uFade: { value: 1 }, uBurst: { value: 1 } };

  // sky dome: deep indigo to violet, stars; fades out in the settle shot
  const sc = document.createElement('canvas'); sc.width = 64; sc.height = 1024; { const g = sc.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 1024);
    gr.addColorStop(0, '#05030f'); gr.addColorStop(0.42, '#1a0f3a'); gr.addColorStop(0.5, '#3a1d4a'); gr.addColorStop(0.58, '#1a0f2a'); gr.addColorStop(1, '#040208'); g.fillStyle = gr; g.fillRect(0, 0, 64, 1024); }
  const skyT = new THREE.CanvasTexture(sc); skyT.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(40000, 32, 24), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, depthWrite: false, transparent: true }));
  sky.renderOrder = -10; G.add(sky);
  const starP = []; const r = rng(4); for (let i = 0; i < 1800; i++) { const u = r() * 2 - 1, a = r() * 6.283; const k = Math.sqrt(1 - u * u); if (u < 0.05) continue; starP.push(k * Math.cos(a) * 30000, u * 30000, k * Math.sin(a) * 30000); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(starP, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfd6ff, size: 2, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false })); G.add(stars);

  // cloud floor: noise clouds, lit violet from above and warm near the column
  const cloudMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform float uT, uFade, uBurst; ${NOISE}
      void main(){ vec2 p = vW.xz; float n = fbm(p / 900.0 + vec2(uT * 0.01, 0.0)) * 0.65 + fbm(p / 180.0 - vec2(0.0, uT * 0.02)) * 0.35;
        float d = length(p); float edge = 1.0 - smoothstep(9000.0, 16000.0, d);
        vec3 c = mix(vec3(0.10, 0.07, 0.20), vec3(0.42, 0.33, 0.55), smoothstep(0.35, 0.8, n));
        c += vec3(1.0, 0.45, 0.12) * exp(-d / 420.0) * 0.6 * uBurst;
        gl_FragColor = vec4(c, mix(0.88, 1.0, smoothstep(0.25, 0.55, n)) * edge * uFade); }` });
  const cloud = new THREE.Mesh(new THREE.PlaneGeometry(36000, 36000, 1, 1), cloudMat); cloud.rotation.x = -Math.PI / 2; cloud.position.set(summit.x, LY, summit.z); G.add(cloud);
  const cloud2 = cloud.clone(); cloud2.position.y = LY - 25; cloud2.material = cloudMat.clone(); cloud2.material.uniforms = U; G.add(cloud2);

  // earth block below the floor, cut open on its +z face to show rock strata (for the boar)
  const ec = document.createElement('canvas'); ec.width = 512; ec.height = 1024; { const g = ec.getContext('2d'); const rr = rng(9);
    const bands = ['#5a3f2c', '#6e5038', '#4a3a30', '#7a5b3c', '#3f342f', '#61493a', '#2f2a28', '#54453b'];
    let y = 0; let k = 0; while (y < 1024) { const h = 40 + rr() * 110; g.fillStyle = bands[k++ % bands.length]; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + k) * 8); g.lineTo(512, y + h); g.lineTo(0, y + h); g.fill(); y += h; }
    for (let i = 0; i < 2500; i++) { const v = 40 + rr() * 90; g.fillStyle = `rgba(${v},${v * 0.85},${v * 0.7},0.5)`; g.fillRect(rr() * 512, rr() * 1024, 2 + rr() * 6, 2 + rr() * 4); } }
  const earthT = new THREE.CanvasTexture(ec); earthT.colorSpace = THREE.SRGBColorSpace;
  const earthMat = new THREE.MeshStandardMaterial({ map: earthT, roughness: 1, color: 0xb0a090 });
  const EH = 1400; const earth = new THREE.Mesh(new THREE.BoxGeometry(1400, EH, 700), [earthMat, earthMat, new THREE.MeshStandardMaterial({ color: 0x2a2018 }), earthMat, earthMat, earthMat]);
  earth.position.set(summit.x, LY - 40 - EH / 2, summit.z - 350); G.add(earth); // its front (cut) face is at z = summit.z
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(46, 1, 4), new THREE.MeshBasicMaterial({ color: 0x0c0806 })); shaft.position.set(summit.x + 70, LY - 40, summit.z + 1.5); G.add(shaft);
  const earthLight = new THREE.PointLight(0xff8a3a, 0, 900, 1.6); earthLight.position.set(summit.x + 40, LY - 400, summit.z + 120); G.add(earthLight);

  // the column of fire
  const colMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: 'varying vec3 vW; varying vec3 vN; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; varying vec3 vN; varying vec2 vUv; uniform float uT, uCool, uBurst; ${NOISE}
      void main(){ vec3 V = normalize(cameraPosition - vW); float fr = 1.0 - abs(dot(V, normalize(vN)));
        float a = atan(vN.z, vN.x);
        float n = fbm(vec2(a * 3.0, vW.y / 60.0 - uT * 1.6)) * 0.7 + fbm(vec2(a * 9.0, vW.y / 18.0 - uT * 3.2)) * 0.3;
        float core = 1.0 - fr;
        vec3 fire = mix(vec3(1.0, 0.26, 0.03), vec3(1.0, 0.70, 0.28), smoothstep(0.35, 0.85, n * core + core * 0.35));
        fire *= 0.6 + 0.5 * core;
        vec3 rock = vec3(0.10, 0.09, 0.08) * (0.7 + 0.6 * n);
        vec3 c = mix(fire, rock, uCool);
        float al = mix(0.55 + 0.45 * core, 1.0, uCool) * uBurst;
        gl_FragColor = vec4(c * al, al); }` });
  const COLH = 9000;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, COLH, 48, 64, true), colMat); column.position.set(summit.x, LY, summit.z); G.add(column);
  const colRockMat = new THREE.MeshStandardMaterial({ color: 0x3a342e, roughness: 1, transparent: true, opacity: 0 });
  const colRock = new THREE.Mesh(new THREE.CylinderGeometry(25, 25, COLH, 32, 1, true), colRockMat); colRock.position.copy(column.position); G.add(colRock);
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; { const g = gc.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,200,120,0.9)'); gr.addColorStop(0.3, 'rgba(255,120,40,0.35)'); gr.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const glowT = new THREE.CanvasTexture(gc);
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(45, 45, COLH, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  halo.position.copy(column.position); G.add(halo);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, opacity: 0 }));
  flash.position.set(summit.x, LY + 120, summit.z); flash.scale.set(1400, 1400, 1); G.add(flash);
  const fireLight = new THREE.PointLight(0xff9a50, 0, 3000, 1.2); fireLight.position.set(summit.x, LY + 160, summit.z); G.add(fireLight);
  const moonFill = new THREE.HemisphereLight(0x8a78d0, 0x201018, 0.0); G.add(moonFill);

  // swan
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.7, emissive: 0x6c665e }), orange = new THREE.MeshStandardMaterial({ color: 0xe07a1a, roughness: 0.6 }), black = new THREE.MeshStandardMaterial({ color: 0x111111 });
  const swan = new THREE.Group();
  { const body = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), white); body.scale.set(0.9, 0.7, 1.7); swan.add(body);
    const neckC = new THREE.CatmullRomCurve3([V3(0, 0.2, 1.2), V3(0, 0.9, 1.9), V3(0, 1.7, 2.1), V3(0, 2.3, 2.4), V3(0, 2.4, 2.9)]);
    swan.add(new THREE.Mesh(new THREE.TubeGeometry(neckC, 24, 0.22, 10), white));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), white); head.position.set(0, 2.4, 2.95); swan.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 8), orange); beak.rotation.x = Math.PI / 2; beak.position.set(0, 2.36, 3.45); swan.add(beak);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), black); e.position.set(s * 0.22, 2.48, 3.05); swan.add(e); }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.0, 10), white); tail.rotation.x = -Math.PI / 2 - 0.3; tail.position.set(0, 0.25, -1.9); swan.add(tail); }
  const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.bezierCurveTo(1.6, 0.7, 3.4, 0.6, 4.6, -0.2); wingShape.lineTo(4.2, -0.6); wingShape.bezierCurveTo(3.0, -0.9, 1.6, -1.3, 0, -1.4); wingShape.lineTo(0, 0);
  const wingG = new THREE.ShapeGeometry(wingShape, 16); wingG.rotateX(-Math.PI / 2);
  const wings = [-1, 1].map((s) => { const piv = new THREE.Group(); const m = new THREE.Mesh(wingG, new THREE.MeshStandardMaterial({ color: 0xf6f4ef, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x6c665e })); m.scale.set(s, 1, 1); m.position.z = 0.7; piv.add(m); piv.position.set(s * 0.6, 0.35, 0); swan.add(piv); return { piv, s }; });
  swan.scale.setScalar(4.5); G.add(swan);
  function flap(t) { wings.forEach(({ piv, s }) => { piv.rotation.z = s * (0.15 + 0.75 * Math.sin(t * 7.5)); }); }

  // boar
  const hide = new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.95, emissive: 0x24180f }), tusk = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.5 });
  const boar = new THREE.Group(); const legs = [];
  { const body = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), hide); body.scale.set(0.85, 0.85, 1.6); body.position.y = 1.2; boar.add(body);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 2.2), hide); ridge.position.set(0, 2.0, 0.2); boar.add(ridge);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.6, 14), hide); head.rotation.x = Math.PI / 2; head.position.set(0, 1.1, 2.0); boar.add(head);
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.25, 12), new THREE.MeshStandardMaterial({ color: 0x4a3a34 })); snout.rotation.x = Math.PI / 2; snout.position.set(0, 1.0, 2.85); boar.add(snout);
    for (const s of [-1, 1]) { const tk = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6, 6), tusk); tk.position.set(s * 0.28, 0.95, 2.6); tk.rotation.set(-0.5, 0, s * 0.5); boar.add(tk);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 6), hide); ear.position.set(s * 0.4, 1.8, 1.5); ear.rotation.z = s * 0.4; boar.add(ear); }
    for (const [x, z] of [[-0.45, 0.9], [0.45, 0.9], [-0.45, -0.9], [0.45, -0.9]]) { const piv = new THREE.Group(); piv.position.set(x, 0.9, z); const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.95, 8), hide); lg.position.y = -0.47; piv.add(lg); boar.add(piv); legs.push(piv); } }
  boar.scale.setScalar(6); G.add(boar);
  const debris = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x6a4c34, roughness: 1 }), 60); G.add(debris);
  function trot(t) { legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 9 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.6; }); }

  function frame(t) { U.uT.value = t; }
  return { G, LY, U, sky, stars, cloud, cloud2, earth, shaft, earthLight, column, colRock, colRockMat, halo, flash, fireLight, moonFill, swan, boar, debris, flap, trot, frame, glowT };
}
function V3(x, y, z) { return new THREE.Vector3(x, y, z); }
