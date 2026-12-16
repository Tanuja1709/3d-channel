import { THREE, W, H, setEnv, sstep } from './lib.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { watermark, followCard, win } from './hud.js';
import { loadPeople } from '/lib3d/people.js';

const gl = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const pmrem = new THREE.PMREMGenerator(renderer);
setEnv(pmrem.fromScene(new RoomEnvironment(), 0.04).texture);

await loadPeople([['Male_Adult_06', 'm011'], ['Construction_Male_01', 'm111'], ['Construction_Male_02', 'm101']],
  ['m_idle_neutral_01', 'm_idle_look_around_01', 'm_gestic_thoughtful_01', 'm_work_mid', 'm_crouch_idle', 'm_gestic_talk_excited_01', 'm_walk_neutral_01']);
const { buildFilm } = await import('./film.js');
const [beats, words] = await Promise.all([fetch('./beats.json').then(r => r.json()), fetch('./words.json').then(r => r.json())]);
const film = buildFilm(beats, words);
const out = document.getElementById('out'); const ctx = out.getContext('2d');
const END = film.END;

window.renderAt = (t) => {
  const { scene, cam } = film.update(t);
  renderer.render(scene, cam);
  ctx.globalAlpha = 1; ctx.drawImage(gl, 0, 0);
  film.hud(ctx, t);
  watermark(ctx);
  followCard(ctx, win(t, END - 4.6, END + 1, 0.3));
  const fadeIn = 1 - sstep(0, 0.3, t), fadeOut = sstep(END - 0.5, END, t);
  if (fadeIn + fadeOut > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.max(fadeIn, fadeOut)})`; ctx.fillRect(0, 0, W, H); }
};
window.frameAt = (t) => { window.renderAt(t); return out.toDataURL('image/jpeg', 0.93); };
window.END = END;
window.glInfo = () => { const g = renderer.getContext(); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; };
window.ready = true;
window.pick = (t, x = 0, y = 0) => { const { scene, cam } = film.update(t); const rc = new THREE.Raycaster(); rc.setFromCamera({ x, y }, cam); return rc.intersectObjects(scene.children, true).slice(0, 4).map(h => `${h.object.type} ${h.object.geometry?.type} d=${h.distance.toFixed(1)} vis=${h.object.visible} p=${h.object.parent?.type} pos=${h.object.getWorldPosition(new THREE.Vector3()).toArray().map(v=>v.toFixed(1))}`); };

// thumbnail (1080x1920): 3D frame + headline, same frame used as Shorts cover
window.thumbAt = () => {
  const { scene, cam } = film.thumb(); renderer.render(scene, cam); ctx.drawImage(gl, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.42); g.addColorStop(0, 'rgba(0,0,0,0.65)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.42);
  const F = '"Nirmala UI","Gautami","Noto Sans Telugu",sans-serif';
  const big = (txt, y, size, fill) => { ctx.font = `900 ${size}px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.16; ctx.strokeStyle = '#120a04'; ctx.strokeText(txt, W / 2, y); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 20; ctx.fillStyle = fill; ctx.fillText(txt, W / 2, y); ctx.shadowBlur = 0; };
  ctx.font = `800 44px ${F}`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillText('నెక్స్ట్ ఏం జరుగుతుంది?', W / 2, 110);
  big('అంత పైకి', 300, 150, '#ffffff');
  big('మెట్రో ట్రైన్', 480, 165, '#FFD23F');
  big('ఎలా పెట్టారు?', 660, 150, '#ffffff');
  // pills
  const pill = (txt, cx, cy, size, bg, fg) => { ctx.font = `800 ${size}px ${F}`; const w = ctx.measureText(txt).width + size * 1.2, h = size * 1.7;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.04); ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, size * 0.08); ctx.restore(); };
  pill('HYDERABAD METRO', W / 2, 790, 50, '#1d4fa3', '#fff');
  pill('బ్రిడ్జి మొత్తం ముక్కలే!', W / 2, H - 260, 64, '#E0262B', '#fff');
  return out.toDataURL('image/jpeg', 0.95);
};
