// 018 Arunachalam: renderer + timeline entry (render.mjs drives window.frameAt). The hud draws the channel watermark,
// the follow card at the end and the fade in/out from black (no crossfades between shots).
import * as THREE from 'three';
const W = 1080, H = 1920;
const FONT = '"Nirmala UI","Gautami","Noto Sans Telugu",sans-serif';
const GOLD = '#FFD23F';
const clamp = (x) => Math.min(1, Math.max(0, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const win = (t, a, b, f = 0.3) => Math.min(sstep(a, a + f, t), 1 - sstep(b - f, b, t));
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function watermark(ctx) {
  ctx.save(); ctx.globalAlpha = 0.42; ctx.font = `bold 34px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6; ctx.fillText('నెక్స్ట్ ఏం జరుగుతుంది?', 40, 48); ctx.restore();
}
function followCard(ctx, a) {
  if (a <= 0.001) return;
  ctx.save(); ctx.globalAlpha *= clamp(a);
  const y = H * 0.84; const s = 0.9 + 0.1 * clamp(a);
  ctx.translate(W / 2, y); ctx.scale(s, s);
  ctx.font = `bold 64px ${FONT}`; const t1 = 'నెక్స్ట్ ఏం జరుగుతుంది?'; const tw = ctx.measureText(t1).width;
  const w = tw + 330, h = 132; rr(ctx, -w / 2, -h / 2, w, h, 66); ctx.fillStyle = 'rgba(20,10,2,0.82)'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = GOLD; ctx.stroke();
  ctx.fillStyle = GOLD; ctx.textBaseline = 'middle'; ctx.fillText(t1, -w / 2 + 50, 4);
  const bx = w / 2 - 150; rr(ctx, bx - 110, -42, 220, 84, 42); ctx.fillStyle = '#E0262B'; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 44px Arial'; ctx.textAlign = 'center'; ctx.fillText('Follow', bx, 3);
  ctx.restore();
}

const gl = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const { buildFilm } = await import('./film.js');
const beats = await fetch('./beats.json').then((r) => r.json());
const film = await buildFilm(renderer, beats);
const out = document.getElementById('out'); const ctx = out.getContext('2d');
const END = film.END; const CTA = beats.s[11][0];
await document.fonts.ready;
window.renderAt = (t) => {
  const { scene, cam, exposure = 1 } = film.update(t); renderer.toneMappingExposure = exposure; renderer.render(scene, cam);
  ctx.globalAlpha = 1; ctx.drawImage(gl, 0, 0);
  watermark(ctx); followCard(ctx, win(t, CTA + 0.2, END + 1, 0.35));
  const fadeIn = 1 - sstep(0, 0.3, t), fadeOut = sstep(END - 0.5, END, t);
  if (fadeIn + fadeOut > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.max(fadeIn, fadeOut)})`; ctx.fillRect(0, 0, W, H); }
};
window.frameAt = (t) => { window.renderAt(t); return out.toDataURL('image/jpeg', 0.93); };
window.__film = film; window.END = END; window.shotTimes = () => film.times();
window.check = (ts) => film.check(ts);
window.glInfo = () => { const g = renderer.getContext(); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; };
// thumbnail: the lit summit at night with a headline
window.thumbAt = () => {
  const { scene, cam, exposure = 1 } = film.update(film.thumbT); renderer.toneMappingExposure = exposure; renderer.render(scene, cam); ctx.drawImage(gl, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.42); g.addColorStop(0, 'rgba(0,0,0,0.8)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.42);
  const big = (txt, y, size, fill) => { ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.14; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.strokeText(txt, W / 2, y); ctx.fillStyle = fill; ctx.fillText(txt, W / 2, y); };
  big('లక్షల మంది', 250, 118, '#ffffff'); big('ఈ కొండ ఎక్కరు!', 400, 118, GOLD); big('ఎందుకు?', 540, 96, '#ffffff');
  return out.toDataURL('image/jpeg', 0.95);
};
window.ready = true;
