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

await loadPeople([['Female_Adult_06', 'f202'], ['Male_Adult_02', 'm003']],
  ['f_idle_neutral_02', 'f_gestic_talk_relaxed_01', 'f_gestic_laugh_low', 'f_idle_look_around_01', 'm_idle_neutral_01', 'm_gestic_thoughtful_01',
   'm_idle_waiting_01', 'm_gestic_listen_excited_01', 'm_gestic_laugh_low', 'm_idle_look_around_01']);
const { buildFilm } = await import('./film.js');
const film = buildFilm();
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
