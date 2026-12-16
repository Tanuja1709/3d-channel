import { W, H, FONT, clamp, backOut, sstep } from './lib.js';

export const GOLD = '#FFD23F';
export function win(t, a, b, f = 0.22) { return Math.min(sstep(a, a + f, t), 1 - sstep(b - f, b, t)); }
export function pop(t, t0, d = 0.35) { return backOut(clamp((t - t0) / d)); }

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// pill label: text may contain one {gold} segment wrapped in [ ]
export function pill(ctx, text, x, y, a = 1, { size = 54, s = 1, bg = 'rgba(18,10,4,0.72)', fg = '#fff', edge = GOLD } = {}) {
  if (a <= 0.001) return;
  ctx.save(); ctx.globalAlpha *= clamp(a); ctx.font = `bold ${size}px ${FONT}`;
  { const w0 = ctx.measureText(text.replace(/[\[\]]/g, '')).width + size * 1.1; const hw = w0 * s / 2 + 24; x = Math.min(Math.max(x, hw), W - hw); }
  ctx.translate(x, y); ctx.scale(s, s);
  const parts = text.split(/(\[[^\]]+\])/).filter(Boolean).map(p => p.startsWith('[') ? { t: p.slice(1, -1), g: true } : { t: p, g: false });
  const tw = parts.reduce((s2, p) => s2 + ctx.measureText(p.t).width, 0);
  const padX = size * 0.55, h = size * 1.6, w = tw + padX * 2;
  rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = edge; ctx.stroke();
  ctx.textBaseline = 'middle'; let cx = -tw / 2;
  for (const p of parts) { ctx.fillStyle = p.g ? GOLD : fg; ctx.fillText(p.t, cx, size * 0.06); cx += ctx.measureText(p.t).width; }
  ctx.restore();
}

export function bigStat(ctx, num, label, x, y, a = 1, s = 1) {
  if (a <= 0.001) return;
  ctx.save(); ctx.globalAlpha *= clamp(a); ctx.translate(x, y); ctx.scale(s, s); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `bold 150px ${FONT}`; ctx.lineJoin = 'round';
  ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(num, 0, 0);
  ctx.fillStyle = GOLD; ctx.fillText(num, 0, 0);
  if (label) { ctx.font = `bold 58px ${FONT}`; ctx.lineWidth = 10; ctx.strokeText(label, 0, 78); ctx.fillStyle = '#fff'; ctx.fillText(label, 0, 78); }
  ctx.restore();
}

export function iconX(ctx, x, y, size = 150, a = 1) {
  if (a <= 0.001) return;
  ctx.save(); ctx.globalAlpha *= clamp(a); ctx.translate(x, y); const s = size / 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = size * 0.26;
  ctx.beginPath(); ctx.moveTo(-s, -s); ctx.lineTo(s, s); ctx.moveTo(s, -s); ctx.lineTo(-s, s); ctx.stroke();
  ctx.strokeStyle = '#E0262B'; ctx.lineWidth = size * 0.16;
  ctx.beginPath(); ctx.moveTo(-s, -s); ctx.lineTo(s, s); ctx.moveTo(s, -s); ctx.lineTo(-s, s); ctx.stroke();
  ctx.restore();
}
export function iconQ(ctx, x, y, size = 160, a = 1) {
  if (a <= 0.001) return;
  ctx.save(); ctx.globalAlpha *= clamp(a); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, Math.PI * 2); ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.fillStyle = '#3a1d00'; ctx.font = `bold ${size * 0.72}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
}
export function iconCheck(ctx, x, y, size = 140, a = 1) {
  if (a <= 0.001) return;
  ctx.save(); ctx.globalAlpha *= clamp(a); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, Math.PI * 2); ctx.fillStyle = '#2eaa4f'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = size * 0.13; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-size * 0.22, 0); ctx.lineTo(-size * 0.05, size * 0.17); ctx.lineTo(size * 0.24, -size * 0.16); ctx.stroke();
  ctx.restore();
}
export function arrow(ctx, x1, y1, x2, y2, a = 1, color = '#FFD23F', wdt = 26) {
  if (a <= 0.001) return;
  ctx.save(); ctx.globalAlpha *= clamp(a);
  const ang = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1);
  ctx.translate(x1, y1); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(0, -wdt / 2); ctx.lineTo(L - wdt * 1.6, -wdt / 2); ctx.lineTo(L - wdt * 1.6, -wdt * 1.3); ctx.lineTo(L, 0); ctx.lineTo(L - wdt * 1.6, wdt * 1.3); ctx.lineTo(L - wdt * 1.6, wdt / 2); ctx.lineTo(0, wdt / 2); ctx.closePath();
  ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.stroke();
  ctx.restore();
}

export function caption(ctx, caps, t) {
  let c = null; for (const k of caps) { if (t >= k.s && t < k.e) { c = k; break; } }
  if (!c) return;
  const p = clamp((t - c.s) / 0.12); const sc = 0.88 + 0.12 * backOut(p);
  ctx.save(); ctx.translate(W / 2, H * 0.715); ctx.scale(sc, sc);
  let size = 78; ctx.font = `bold ${size}px ${FONT}`;
  const sp = ctx.measureText(' ').width;
  let widths = c.w.map(w => ctx.measureText(w).width); let total = widths.reduce((a, b) => a + b, 0) + sp * (c.w.length - 1);
  if (total > W * 0.86) { size = Math.floor(size * W * 0.86 / total); ctx.font = `bold ${size}px ${FONT}`; widths = c.w.map(w => ctx.measureText(w).width); total = widths.reduce((a, b) => a + b, 0) + ctx.measureText(' ').width * (c.w.length - 1); }
  const sp2 = ctx.measureText(' ').width;
  let x = -total / 2; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  c.w.forEach((w, i) => {
    ctx.lineWidth = 13; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.strokeText(w, x, 0);
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
    ctx.fillStyle = i === c.h ? GOLD : '#ffffff'; ctx.fillText(w, x, 0);
    ctx.shadowColor = 'transparent';
    x += widths[i] + sp2;
  });
  ctx.restore();
}

export function watermark(ctx) {
  ctx.save(); ctx.globalAlpha = 0.42; ctx.font = `bold 34px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6; ctx.fillText('నెక్స్ట్ ఏం జరుగుతుంది?', 40, 48); ctx.restore();
}

export function followCard(ctx, a) {
  if (a <= 0.001) return;
  ctx.save(); ctx.globalAlpha *= clamp(a);
  const y = H * 0.84; const s = 0.9 + 0.1 * clamp(a);
  ctx.translate(W / 2, y); ctx.scale(s, s);
  ctx.font = `bold 64px ${FONT}`; const t1 = 'నెక్స్ట్ ఏం జరుగుతుంది?'; const tw = ctx.measureText(t1).width;
  const w = tw + 330, h = 132; rr(ctx, -w / 2, -h / 2, w, h, 66); ctx.fillStyle = 'rgba(20,10,2,0.82)'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = GOLD; ctx.stroke();
  ctx.fillStyle = GOLD; ctx.textBaseline = 'middle'; ctx.fillText(t1, -w / 2 + 50, 4);
  const bx = w / 2 - 150; rr(ctx, bx - 110, -42, 220, 84, 42); ctx.fillStyle = '#E0262B'; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `bold 44px Arial`; ctx.textAlign = 'center'; ctx.fillText('Follow', bx, 3);
  ctx.restore();
}
