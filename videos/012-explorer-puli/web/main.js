import { THREE, W, H, setEnv, sstep } from './lib.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { watermark, followCard, win } from './hud.js';
import { loadPeople } from '/lib3d/people.js';
import { loadAnimal } from '/lib3d/animal.js';
import { loadNature } from '/lib3d/nature.js';
import { loadProps } from '/lib3d/props.js';

const gl = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const pmrem = new THREE.PMREMGenerator(renderer);
setEnv(pmrem.fromScene(new RoomEnvironment(), 0.04).texture);

await Promise.all([
  loadPeople([['Forest_Officer_01', 'm017'], ['Forest_Officer_03', 'm171'], ['Farmer_01', 'm006'], ['Female_Adult_07', 'f007'], ['Male_Adult_02', 'm003'], ['Female_Adult_11', 'f011']],
    ['m_idle_neutral_01', 'm_idle_look_around_01', 'm_gestic_thoughtful_01', 'm_gestic_talk_excited_01', 'm_idle_nervous_01', 'f_gestic_listen_nervous_01', 'm_walk_neutral_01',
     'm_crouch_idle', 'm_take_picture', 'm_work_mid']),
  loadNature(renderer, { models: ['grass_medium_02', 'grass_bermuda_01', 'shrub_03', 'shrub_04', 'fern_02', 'namaqualand_boulder_02', 'namaqualand_boulder_05', 'boulder_01', 'dead_tree_trunk', 'island_tree_02', 'searsia_lucida'],
    hdris: ['kloofendal_overcast_puresky', 'moonlit_golf'] }),
  loadProps({ jeep: '/assets/maruti_suzuki_gypsy/scene.gltf', cage: '/assets/metal_animal_cage_18mb/scene.gltf', truck: '/assets/tata_truck/scene.gltf',
    hut: '/assets/village_house_for_game/scene.gltf', shed: '/assets/thatched_hut/scene.gltf', phone: '/assets/apple_iphone_13_pro_max/scene.gltf', torch: '/assets/flashlight/scene.gltf', palm: '/assets/coconut_palm/scene.gltf' }),
  loadAnimal('tiger', '/assets/tiger/tiger_rebuilt/scene.gltf'), loadAnimal('cow', '/assets/cow/brahman_cow/scene.gltf'),
]);
const { buildFilm } = await import('./film.js');
const [beats, geo] = await Promise.all([fetch('./beats.json').then(r => r.json()), fetch('./geo.json').then(r => r.json())]);
const film = buildFilm(beats, geo);
const out = document.getElementById('out'); const ctx = out.getContext('2d');
const END = film.END;
// let textures finish loading before the first frame
await new Promise(r => setTimeout(r, 1500));

window.renderAt = (t) => {
  const { scene, cam } = film.update(t);
  renderer.render(scene, cam);
  ctx.globalAlpha = 1; ctx.drawImage(gl, 0, 0);
  film.hud(ctx, t);
  watermark(ctx);
  followCard(ctx, win(t, END - 3.6, END + 1, 0.3));
  const fadeIn = 1 - sstep(0, 0.3, t), fadeOut = sstep(END - 0.5, END, t);
  if (fadeIn + fadeOut > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.max(fadeIn, fadeOut)})`; ctx.fillRect(0, 0, W, H); }
};
window.frameAt = (t) => { window.renderAt(t); return out.toDataURL('image/jpeg', 0.93); };
window.END = END;
window.glInfo = () => { const g = renderer.getContext(); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; };
// thumbnail (1080x1920): tiger swimming the Krishna at night + question headline and pills
window.thumbAt = () => {
  // Papikonda release: collared tiger stepping out of the cage
  const { scene, cam } = film.update(45.0); renderer.render(scene, cam); ctx.drawImage(gl, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.45); g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.45);
  const F = '"Nirmala UI","Gautami","Noto Sans Telugu",sans-serif';
  const big = (txt, y, size, fill) => { ctx.font = `900 ${size}px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.16; ctx.strokeStyle = '#120a04'; ctx.strokeText(txt, W / 2, y); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 20; ctx.fillStyle = fill; ctx.fillText(txt, W / 2, y); ctx.shadowBlur = 0; };
  ctx.font = `800 44px ${F}`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillText('నెక్స్ట్ ఏం జరుగుతుంది?', W / 2, 110);
  big('700 కి.మీ', 300, 150, '#FFD23F');
  big('నడిచిన పులి!', 460, 124, '#ffffff');
  const pill = (txt, cx, cy, size, bg, fg) => { ctx.font = `800 ${size}px ${F}`; const w = ctx.measureText(txt).width + size * 1.2, h = size * 1.7;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.04); ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, size * 0.08); ctx.restore(); };
  pill('ప్రతి అడుగు ఎలా తెలుస్తుంది?', W / 2, 610, 54, '#1d4fa3', '#fff');
  pill('GPS శాటిలైట్ కాలర్', W / 2, H - 260, 66, '#E0262B', '#fff');
  return out.toDataURL('image/jpeg', 0.95);
};
window.ready = true;
