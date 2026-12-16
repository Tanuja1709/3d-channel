import { THREE, W, H, setEnv, sstep } from './lib.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { caption, watermark, followCard, win } from './hud.js';

const gl = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const pmrem = new THREE.PMREMGenerator(renderer);
setEnv(pmrem.fromScene(new RoomEnvironment(), 0.04).texture);

const { loadPhotos } = await import('./photo.js');
await loadPhotos();
const { buildShots } = await import('./shots.js');
const caps = await (await fetch('./captions.json')).json();
const shots = buildShots();
const out = document.getElementById('out'); const ctx = out.getContext('2d');
const F = 0.35; // crossfade half-width
const END = 141.26;

function draw(s, t, alpha) {
  const lt = t - s.start;
  s.update(lt, t);
  ctx.globalAlpha = alpha;
  if (s.bg) { ctx.save(); s.bg(ctx, lt, t); ctx.restore(); }
  if (s.scene) {
    renderer.setClearColor(0x000000, s.bg ? 0 : 1);
    renderer.render(s.scene, s.cam);
    ctx.globalAlpha = alpha; ctx.drawImage(gl, 0, 0);
  }
  ctx.save(); ctx.globalAlpha = alpha; s.hud && s.hud(ctx, lt, t); ctx.restore();
}
window.renderAt = (t) => {
  ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  let k = 0; while (k < shots.length - 1 && t >= shots[k + 1].start) k++;
  const prev = k > 0 && t - shots[k].start < F ? k - 1 : -1;
  const next = k < shots.length - 1 && shots[k + 1].start - t < F ? k + 1 : -1;
  if (prev >= 0) { const b = shots[k].start; draw(shots[prev], t, 1); draw(shots[k], t, sstep(b - F, b + F, t)); }
  else if (next >= 0) { const b = shots[next].start; draw(shots[k], t, 1); draw(shots[next], t, sstep(b - F, b + F, t)); }
  else draw(shots[k], t, 1);
  ctx.globalAlpha = 1;
  // captions removed (user: no subtitles)
  watermark(ctx);
  followCard(ctx, win(t, 136.75, END + 1, 0.3));
  const fadeIn = 1 - sstep(0, 0.4, t), fadeOut = sstep(END - 0.6, END, t);
  if (fadeIn + fadeOut > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.max(fadeIn, fadeOut)})`; ctx.fillRect(0, 0, W, H); }
};
window.frameAt = (t) => { window.renderAt(t); return out.toDataURL('image/jpeg', 0.93); };
window.END = END;
window.glInfo = () => { const g = renderer.getContext(); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; };
window.ready = true;
