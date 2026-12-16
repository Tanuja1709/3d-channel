// Channel logo for "Next Em Jarugutundi": a 3D gold question mark with a red "next" play arrow.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

const S = 1080;
const gl = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(S, S, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
const pm = new THREE.PMREMGenerator(renderer);
const scene = new THREE.Scene(); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

const font = await new Promise((r) => new FontLoader().load('/node_modules/three/examples/fonts/helvetiker_bold.typeface.json', r));
const qg = new TextGeometry('?', { font, size: 5.2, depth: 1.3, curveSegments: 24, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.16, bevelSegments: 8 });
qg.computeBoundingBox(); const bb = qg.boundingBox; qg.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -(bb.min.z + bb.max.z) / 2);
const goldM = new THREE.MeshPhysicalMaterial({ color: 0xffbf2e, metalness: 1, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.2 });
const q = new THREE.Mesh(qg, goldM); q.rotation.y = -0.28; scene.add(q);

// rounded play triangle = "next"
const tri = new THREE.Shape(); const R = 1.25, rr = 0.28;
const pts = [0, 1, 2].map((i) => new THREE.Vector2(Math.cos(i * 2.0944) * R, Math.sin(i * 2.0944) * R));
for (let i = 0; i < 3; i++) {
  const p = pts[i], a = pts[(i + 2) % 3], b = pts[(i + 1) % 3];
  const pa = p.clone().lerp(a, rr), pb = p.clone().lerp(b, rr);
  i === 0 ? tri.moveTo(pa.x, pa.y) : tri.lineTo(pa.x, pa.y); tri.quadraticCurveTo(p.x, p.y, pb.x, pb.y);
}
const tg = new THREE.ExtrudeGeometry(tri, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 6, curveSegments: 16 }); tg.center();
const play = new THREE.Mesh(tg, new THREE.MeshPhysicalMaterial({ color: 0xff3b2f, metalness: 0.1, roughness: 0.3, clearcoat: 1 }));
play.position.set(2.55, -1.95, 1.0); play.rotation.y = -0.35; scene.add(play);

// orbit ring
const ring = new THREE.Mesh(new THREE.TorusGeometry(4.7, 0.075, 16, 200), new THREE.MeshBasicMaterial({ color: 0x5fe3ff, toneMapped: false }));
ring.rotation.set(1.18, 0.0, -0.35); scene.add(ring);
const dot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 16), new THREE.MeshBasicMaterial({ color: 0xbff6ff, toneMapped: false }));
ring.add(dot); dot.position.set(4.7 * Math.cos(5.6), 4.7 * Math.sin(5.6), 0);

const key = new THREE.DirectionalLight(0xfff1d6, 3.2); key.position.set(4, 6, 9); scene.add(key);
const rim = new THREE.DirectionalLight(0x6fd8ff, 2.4); rim.position.set(-7, 2, -4); scene.add(rim);
scene.add(new THREE.HemisphereLight(0x8090ff, 0x201030, 0.6));

const out = document.getElementById('out'); const ctx = out.getContext('2d');
const FONT = '"Nirmala UI","Gautami","Noto Sans Telugu",sans-serif';
function bg() {
  const g = ctx.createRadialGradient(S / 2, S * 0.45, 40, S / 2, S / 2, S * 0.72);
  g.addColorStop(0, '#3b2a8f'); g.addColorStop(0.55, '#1a1450'); g.addColorStop(1, '#07061a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  ctx.globalAlpha = 0.5; const h = ctx.createRadialGradient(S / 2, S * 0.46, 10, S / 2, S * 0.46, S * 0.36);
  h.addColorStop(0, 'rgba(255,190,80,0.55)'); h.addColorStop(1, 'rgba(255,190,80,0)'); ctx.fillStyle = h; ctx.fillRect(0, 0, S, S); ctx.globalAlpha = 1;
}
// mode 0: icon (profile picture), mode 1: icon + Telugu channel name
window.frameAt = (mode) => {
  bg();
  if (mode === 1) { cam.position.set(0, 0.2, 21); cam.lookAt(0, -1.3, 0); } else { cam.position.set(0, 0.1, 17.5); cam.lookAt(0, 0, 0); }
  renderer.setClearColor(0, 0); renderer.render(scene, cam); ctx.drawImage(gl, 0, 0);
  if (mode === 1) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.font = `bold 92px ${FONT}`; ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText('నెక్స్ట్ ఏం జరుగుతుంది?', S / 2, S * 0.85); ctx.fillStyle = '#FFD23F'; ctx.fillText('నెక్స్ట్ ఏం జరుగుతుంది?', S / 2, S * 0.85);
    ctx.font = `600 40px ${FONT}`; ctx.fillStyle = '#bff6ff'; ctx.fillText('NEXT EM JARUGUTUNDI', S / 2, S * 0.935);
  }
  return out.toDataURL('image/png');
};
window.END = 1; window.glInfo = () => 'logo'; window.ready = true;
