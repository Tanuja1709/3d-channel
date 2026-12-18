import { THREE, W, H, setEnv, sstep } from './lib.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { watermark, followCard, win } from './hud.js';
import { loadNature } from '/lib3d/nature.js';
import { loadProps } from '/lib3d/props.js';
import { loadCC } from './cc.js';

const gl = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
const pmrem = new THREE.PMREMGenerator(renderer);
setEnv(pmrem.fromScene(new RoomEnvironment(), 0.04).texture);

const A = '/assets/';
await Promise.all([
  loadNature(renderer, { models: ['grass_medium_02', 'shrub_03', 'shrub_04', 'island_tree_02', 'searsia_lucida', 'boulder_01'],
    hdris: ['mpumalanga_veld_puresky', 'kloofendal_overcast_puresky', 'moonlit_golf'] }),
  loadProps({ palm: A + 'coconut_palm/scene.gltf', bucket: A + 'old_bucket_-_2mb/scene.gltf', bricks: A + 'red_brick_set_01/scene.gltf',
    pillar: A + 'hindu_temple_pillar/scene.gltf', thoranam: A + 'kakatiya_thornam/scene.gltf', gate: A + 'fort_warangal_india_-_test_bake/scene.gltf',
    wall: A + 'indian_temple_walls_section_photoscan/scene.gltf', shikara: A + 'free_-_3d_scan_-_12th_century_bhumija_shikara/scene.gltf' }),
  loadCC(A + 'indian_man/scene.gltf'),
]);
const { buildFilm } = await import('./film.js');
const [beats, geo] = await Promise.all([fetch('./beats.json').then(r => r.json()), fetch('./geo.json').then(r => r.json())]);
const film = buildFilm(beats, geo);
const out = document.getElementById('out'); const ctx = out.getContext('2d');
const END = film.END;
await new Promise(r => setTimeout(r, 2500));

window.renderAt = (t) => {
  const { scene, cam, exposure = 1 } = film.update(t);
  renderer.toneMappingExposure = exposure; renderer.render(scene, cam);
  ctx.globalAlpha = 1; ctx.drawImage(gl, 0, 0);
  film.hud(ctx, t);
  watermark(ctx);
  followCard(ctx, win(t, END - 3.6, END + 1, 0.3));
  const fadeIn = 1 - sstep(0, 0.3, t), fadeOut = sstep(END - 0.5, END, t);
  if (fadeIn + fadeOut > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.max(fadeIn, fadeOut)})`; ctx.fillRect(0, 0, W, H); }
};
window.frameAt = (t) => { window.renderAt(t); return out.toDataURL('image/jpeg', 0.93); };
window.END = END; window.shotTimes = () => film.times();
window.glInfo = () => { const g = renderer.getContext(); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; };
// thumbnail (1080x1920): the temple at golden hour + headline and pills
window.thumbAt = () => {
  const { scene, cam, exposure = 1 } = film.update(film.thumbT); renderer.toneMappingExposure = exposure; renderer.render(scene, cam); ctx.drawImage(gl, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.45); g.addColorStop(0, 'rgba(0,0,0,0.78)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.45);
  const F = '"Nirmala UI","Gautami","Noto Sans Telugu",sans-serif';
  const big = (txt, y, size, fill) => { ctx.font = `900 ${size}px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.16; ctx.strokeStyle = '#120a04'; ctx.strokeText(txt, W / 2, y); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 20; ctx.fillStyle = fill; ctx.fillText(txt, W / 2, y); ctx.shadowBlur = 0; };
  ctx.font = `800 44px ${F}`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillText('నెక్స్ట్ ఏం జరుగుతుంది?', W / 2, 110);
  big('నీళ్ళలో తేలే', 300, 140, '#ffffff');
  big('ఇటుకలు!', 460, 150, '#FFD23F');
  const pill = (txt, cx, cy, size, bg, fg) => { ctx.font = `800 ${size}px ${F}`; const w = ctx.measureText(txt).width + size * 1.2, h = size * 1.7;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.04); ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, size * 0.08); ctx.restore(); };
  pill('800 ఏళ్ళ నాటి రహస్యం', W / 2, 610, 56, '#1d4fa3', '#fff');
  pill('రామప్ప గుడి', W / 2, H - 260, 70, '#E0262B', '#fff');
  return out.toDataURL('image/jpeg', 0.95);
};
window.ready = true;
