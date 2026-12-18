// usage: node render.mjs <videoDir> <out.mp4> [fps] [t0] [t1]   |   node render.mjs <videoDir> --stills t1,t2,...
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
const ROOT = 'd:/3d channel';
const [videoDir, outArg, ...rest] = process.argv.slice(2);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gltf': 'application/json', '.hdr': 'application/octet-stream' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(p, (err, data) => { if (err) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' }); res.end(data); });
}).listen(0);
const port = server.address().port;
const rel = path.relative(ROOT, videoDir).split(path.sep).join('/');
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-sandbox', '--window-size=1080,1920'] });
const page = await browser.newPage();
await page.setViewport({ width: 1080, height: 1920 });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.type(), m.text()); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`http://localhost:${port}/${rel}/web/index.html`);
await page.waitForFunction('window.ready === true', { timeout: 120000 });
console.log('GPU:', await page.evaluate('window.glInfo()'));
const toBuf = (d) => Buffer.from(d.slice(d.indexOf(',') + 1), 'base64');
if (outArg === '--thumb') {
  const d = await page.evaluate(() => window.thumbAt()); fs.writeFileSync(rest[0], toBuf(d)); console.log('thumb done');
} else if (outArg === '--stills') {
  const ts = rest[0] === 'auto' ? await page.evaluate('window.shotTimes()') : rest[0].split(',').map(Number); console.log('times', ts.join(',')); fs.mkdirSync(path.join(videoDir, 'stills'), { recursive: true });
  for (const t of ts) { const d = await page.evaluate(t => window.frameAt(t), t); fs.writeFileSync(path.join(videoDir, 'stills', `t${t.toFixed(2).padStart(6, '0')}.jpg`), toBuf(d)); }
  console.log('stills done');
} else {
  const fps = Number(rest[0] || 30); const end = await page.evaluate('window.END'); const t0 = Number(rest[1] || 0), t1 = Number(rest[2] || end);
  const n = Math.round((t1 - t0) * fps);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(fps), outArg], { stdio: ['pipe', 'inherit', 'inherit'] });
  const st = Date.now();
  for (let i = 0; i < n; i++) {
    const d = await page.evaluate(t => window.frameAt(t), t0 + i / fps);
    if (!ff.stdin.write(toBuf(d))) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 150 === 0) console.log(`frame ${i}/${n}  ${((Date.now() - st) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  console.log('video done', outArg, ((Date.now() - st) / 1000).toFixed(0) + 's');
}
await browser.close(); server.close();
