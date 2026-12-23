import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, keyed, lerp, smooth} from '../kit/util.js';
import {createFigure, createGabriel, UNIT} from '../../personagem/gabriel/textura.js';
import Dad from '../../personagem/familia/pai.mjs'; // kept out of git while the repository is public (see .gitignore)
import {basic, casts, ex, lambert, makeCar, plane, talker} from '../gabriel/kit.js';
import {at, box, cyl, sky, sign, solid, tree} from '../loteria/world.js';
import TL from './timeline.json';
import MOUTH from './boca.json';

// "My car shocks me every single day." Gabriel, episode 3: static. Winter driveway, the seat seen from the front of the car,
// a gas station and his dad's front door. The zap on his dad flashes into frame 0 (loop).
// World: 1 unit = 1 m. Four sets side by side: yard x = 0, seat x = 60, pump x = 120, home x = 180. The camera is on +z and the
// canvas is mirrored (he drives on the left): text in the scene has scale.x = -1, proj() is mirrored. render(t) is pure.

const B = TL.beats, DUR = TL.duration, SX = 60, PX = 120, HX = 180;
const DEFAULTS = {duration: DUR, fps: 30, hud: {enabled: false, title: 'shock', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const linear = (k) => clamp01(k);
const V = new THREE.Vector3();
const talk = talker(MOUTH, DUR);
const shotOf = (t) => (t < B.notcar ? 'zap' : t < B.slide ? 'who' : t < B.pump ? 'seat' : t < B.home ? 'pump' : 'home');
const two0 = (t) => t >= B.hold;
const ZAPS = [0, B.knuckles + 0.22, B.elbow + 0.18, B.hip + 0.16]; // moments of the four zaps on the car

// hair standing on end, drawn behind the head
const spikes = (t, k, color, edge) => {
  if (k <= 0.01) return '';
  let d = '';
  const N = 13, j = Math.floor(t * 15);
  for (let i = 0; i < N; i++) {
    const a = ((-196 + (212 * i) / (N - 1)) * Math.PI) / 180, w = 0.2, r0 = 84, r1 = 104 + k * (56 + 40 * hash(i * 3.1 + 1) + 9 * hash(i * 7 + j)), b = a + 0.16 * (hash(i * 9.1) - 0.5) + 0.05 * (hash(i * 5 + j) - 0.5);
    const p = (an, r) => `${(Math.cos(an) * r * 1.06).toFixed(1)} ${(-42 + Math.sin(an) * r).toFixed(1)}`;
    d += `M${p(a - w, r0)} L${p(b, r1)} L${p(a + w, r0)} Z `;
  }
  return `<g stroke-linecap="round" stroke-linejoin="round"><path d="${d}" fill="${color}" stroke="${edge}" stroke-width="7"/></g>`;
};

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvas.style.transform = 'scaleX(-1)';
  const scene = new THREE.Scene();
  scene.background = sky('#6ea8e0', '#ffe6d2');
  const camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#b3c6e6', 1.55));
  const sun = new THREE.DirectionalLight('#fff0dc', 1.7);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30});
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const [yard, seatSet, pumpSet, home] = [0, SX, PX, HX].map((x) => { const g = new THREE.Group(); g.position.x = x; scene.add(g); return g; });
  const words = (text, w, h, px, font, color = '#ffffff') => { const s = sign(w, h, px, Math.round((px * h) / w), (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font; c.fillText(text, W / 2, H / 2); }).mesh; s.scale.x = -1; s.material.transparent = true; return s; };
  const flat = (g, w, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), lambert(color)); m.receiveShadow = true; g.add(at(m, x, y, z)); return m; };
  const mound = (g, x, y, z, r, h) => { const m = solid(new THREE.SphereGeometry(1, 20, 12), '#ffffff', 0.02); m.scale.set(r, h, r * 0.7); g.add(at(m, x, y, z)); };

  // ---- a snowy house front, used by the yard and by dad's home
  const house = (g, wallC, trim) => {
    flat(g, 60, 26, '#eef4fb', 0, -0.13, -2); flat(g, 9, 13, '#c9d1dc', 0, -0.115, 1.6);
    const wall = box(18, 4.4, 0.4, wallC, 0.03); g.add(at(wall, 0, 2.0, -4.6));
    for (let i = 0; i < 9; i++) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(18, 0.03, 0.02), basic(trim)), 0, 0.2 + i * 0.47, -4.38));
    const eave = box(19, 0.3, 1.2, '#7a5548', 0.03); g.add(at(eave, 0, 4.25, -4.3));
    const snow = solid(new THREE.BoxGeometry(19.2, 0.34, 4.4), '#ffffff', 0.03); snow.rotation.x = 0.6; g.add(at(snow, 0, 5.5, -5.8));
    for (let i = 0; i < 14; i++) g.add(at(cyl(0.045, 0.004, 0.28 + hash(i) * 0.4, '#dff1ff', 7, 0.012), -6.5 + i * 0.98 + hash(i * 3) * 0.3, 3.95 - hash(i) * 0.12, -3.72));
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) mound(g, s * (5.2 + hash(i) * 0.5), 0, -3.8 + i * 1.0, 0.8 + hash(i * 3) * 0.3, 0.5 + hash(i * 5) * 0.3);
    return [wall, eave, snow];
  };
  const quiet = [];
  quiet.push(...house(yard, '#dfe6d2', '#c6cfb6'));
  yard.add(at(box(5.2, 2.9, 0.12, '#ffffff', 0.03), 0.2, 1.3, -4.34));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) yard.add(at(box(1.05, 0.5, 0.05, i === 3 ? '#a9d6ee' : '#eef1f6', 0.014), -1.6 + j * 1.2, 0.33 + i * 0.67, -4.25));
  const car = makeCar(); yard.add(car.g);
  mound(car.g, -0.6, 2.13, 0, 1.15, 0.14); mound(car.g, 1.9, 0.98, 0, 0.62, 0.08);
  casts(yard);

  // ---- the driver's seat seen from the front of the car, door opening on the right
  flat(seatSet, 40, 20, '#eef4fb', 0, -0.13, -2);
  const inside = box(3.4, 2.3, 0.1, '#2b3146', 0); seatSet.add(at(inside, -1.35, 1.05, -0.95));
  seatSet.add(at(box(3.4, 0.14, 1.25, '#e2412e', 0.022), -1.32, -0.05, -0.45), at(box(3.4, 0.16, 1.7, '#e2412e', 0.022), -1.32, 2.32, -0.2), at(box(0.16, 2.3, 0.2, '#e2412e', 0.022), 0.3, 1.1, -0.35));
  seatSet.add(at(box(1.5, 0.86, 0.04, '#1d2233', 0), -0.75, 1.62, -0.89), at(box(1.38, 0.74, 0.04, '#d4efff', 0), -0.75, 1.62, -0.87), at(box(1.38, 0.24, 0.04, '#eef4fb', 0), -0.75, 1.37, -0.86), at(box(3.4, 0.7, 0.06, '#39415c', 0), -1.35, 0.75, -0.88));
  mound(seatSet, -1.3, 2.42, 0, 1.5, 0.13);
  const cushion = box(1.15, 0.3, 0.95, '#c99a6b', 0.022), backrest = box(0.26, 1.35, 0.95, '#c99a6b', 0.022), headrest = box(0.2, 0.32, 0.55, '#d6ab7e', 0.02);
  backrest.rotation.z = 0.1; seatSet.add(at(cushion, -0.55, 0.19, -0.1), at(backrest, -1.08, 0.92, -0.1), at(headrest, -1.16, 1.78, -0.1));
  for (let i = 0; i < 4; i++) seatSet.add(at(box(0.02, 0.012, 0.9, '#a3764b', 0), -0.85 + i * 0.22, 0.357, -0.1));
  for (const [x, z, h] of [[2.6, -8, 3.4], [4.2, -10, 4.2], [1.4, -12, 3.8]]) seatSet.add(at(tree(h), x, 0, z));
  for (let i = 0; i < 6; i++) mound(seatSet, 1.1 + i * 0.6, -0.05, -2.4 - hash(i) * 1.5, 0.6, 0.3 + hash(i * 3) * 0.2);
  casts(seatSet);

  // ---- gas station
  flat(pumpSet, 60, 30, '#eef4fb', 0, -0.14, -3); flat(pumpSet, 12, 9, '#aab2c2', 0, -0.12, 0.6);
  for (let i = 0; i < 6; i++) mound(pumpSet, -5.5 + i * 2.2, 0, -5.5, 1.3, 0.55 + hash(i) * 0.3);
  for (const [x, h] of [[-3.4, 4], [2.6, 4.6], [4.6, 3.8]]) pumpSet.add(at(tree(h), x, 0, -8));
  pumpSet.add(at(box(9, 0.62, 4.2, '#ffffff', 0.03), 0, 4.1, -0.6), at(box(9.05, 0.22, 4.25, '#e2412e', 0.02), 0, 3.98, -0.6), at(cyl(0.12, 0.12, 4, '#dfe4ec', 14, 0.025), -2.5, 1.9, -1.8), at(cyl(0.12, 0.12, 4, '#dfe4ec', 14, 0.025), 2.6, 1.9, -1.8));
  const gas = new THREE.Group();
  gas.add(at(box(1.0, 0.2, 1.0, '#8d96a8', 0.022), 0, 0, 0), at(box(0.8, 1.95, 0.55, '#ffffff', 0.024), 0, 1.05, 0), at(box(0.82, 0.42, 0.57, '#e2412e', 0.02), 0, 1.95, 0), at(box(0.56, 0.36, 0.04, '#1d2233', 0.014), 0, 1.45, 0.29), at(words('GAS', 0.6, 0.28, 400, '900 150px Inter'), 0, 1.95, 0.3), at(words('$ 3.19', 0.5, 0.2, 400, '900 108px Inter', '#7be08a'), 0, 1.45, 0.316));
  pumpSet.add(at(gas, -1.34, 0, 0.1));
  const car2 = makeCar(); pumpSet.add(at(car2.g, 2.15, 0, 0)); mound(car2.g, -0.6, 2.13, 0, 1.15, 0.13);
  const NOZ = [0.12, 0.92, 0.8];
  pumpSet.add(at(box(0.3, 0.3, 0.02, '#8e2117', 0.008), NOZ[0], NOZ[1], 0.735));
  const nozzle = new THREE.Group(); nozzle.add(box(0.26, 0.1, 0.09, '#2f9e6b', 0.014), at(box(0.09, 0.22, 0.08, '#2b3146', 0.012), -0.12, -0.09, 0)); pumpSet.add(at(nozzle, NOZ[0] - 0.12, NOZ[1], NOZ[2] + 0.02));
  const hose = new THREE.CatmullRomCurve3([[-1.0, 1.55, 0.38], [-0.85, 0.7, 0.55], [-0.55, 0.3, 0.7], [-0.2, 0.45, 0.8], [-0.12, 0.72, 0.82]].map((p) => new THREE.Vector3(...p)));
  pumpSet.add(solid(new THREE.TubeGeometry(hose, 40, 0.035, 8), '#1d2233', 0.008));
  casts(pumpSet);

  // ---- dad's front door
  quiet.push(...house(home, '#cfdcec', '#b4c4d9'));
  home.add(at(box(2.3, 3.0, 0.16, '#ffffff', 0.03), 0.75, 1.35, -4.3), at(box(1.75, 2.7, 0.1, '#ffcf7a', 0.014), 0.75, 1.25, -4.18), at(box(6, 0.24, 3.6, '#a7694a', 0.025), 0.2, -0.02, -2.6), at(box(1.6, 0.03, 0.9, '#4f8f5f', 0.012), 0.6, 0.12, -2.2));
  const leaf = box(1.55, 2.6, 0.1, '#2f8f6b', 0.022); leaf.rotation.y = -1.25; home.add(at(leaf, 1.95, 1.25, -3.5));
  home.add(at(box(1.2, 1.3, 0.1, '#ffe6a8', 0.03), -2.0, 1.7, -4.3), at(box(0.05, 1.3, 0.12, '#ffffff', 0), -2.0, 1.7, -4.27), at(box(1.2, 0.05, 0.12, '#ffffff', 0), -2.0, 1.7, -4.27));
  const rug = flat(home, 3.0, 1.5, '#b04a5a', 0, -0.085, 1.35); rug.receiveShadow = true;
  for (let i = 0; i < 5; i++) home.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.052, 1.5), basic(i % 2 ? '#ffcf7a' : '#7f2f40')), -1.2 + i * 0.6, -0.083, 1.35));
  casts(home); quiet.forEach((m) => { m.traverse((c) => { c.castShadow = false; }); m.receiveShadow = false; });

  // ---- people
  const gab = createGabriel(THREE, 2.4), dad = createFigure(THREE, Dad, 2.4);
  scene.add(gab.mesh, dad.mesh);
  const shades = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), basic('#1d2b4a', 0.28)); m.rotation.x = -Math.PI / 2; m.scale.y = 0.45; scene.add(m); return m; });
  const place = (f, x, z, s = 1.05, y = -0.09) => { f.mesh.position.set(x, y, z); f.mesh.scale.setScalar(s); };
  const pt = (f, ux, uy, flip = 1) => f.mesh.localToWorld(V.set(ux * UNIT * flip, (466 - uy) * UNIT, 0.01)).toArray();
  // drawing units of a world point, for hands that hold on to something
  const units = (f, wx, wy) => [(wx - f.mesh.position.x) / (UNIT * f.mesh.scale.x), 466 - (wy - f.mesh.position.y) / (UNIT * f.mesh.scale.x)];

  // charges: little minus signs
  const minus = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#1d1b2e'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(64, 64, 50, 0, 7); c.fill(); c.fillStyle = '#1d1b2e'; c.fillRect(34, 54, 60, 20); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx; })();
  const NQ = 22, charges = [...Array(NQ)].map(() => { const m = plane(0.13, 0.13, new THREE.MeshBasicMaterial({map: minus, transparent: true, depthTest: false, toneMapped: false})); m.renderOrder = 15; scene.add(m); return m; });
  // where each one sticks to him, in drawing units (standing)
  const STICK = [...Array(NQ)].map((_, i) => [lerp(-86, 86, hash(i * 3.3)), lerp(115, 400, hash(i * 5.9))]);
  const NF = 130, flakes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.022, 0), basic('#ffffff'), NF); flakes.frustumCulled = false; scene.add(flakes);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();

  // ---- overlay
  const app = document.getElementById('app'), ov = document.createElement('div');
  ov.className = 'ov'; ov.innerHTML = '<div class="flash"></div><svg class="lines"></svg><div class="ring"></div><div class="hook"></div><div class="white"></div>'; app.appendChild(ov);
  const [svg, h1, flash, ring, white] = ['svg', '.hook', '.flash', '.ring', '.white'].map((q) => ov.querySelector(q));
  if (cfg.clean) ov.style.display = 'none';
  const HOOKS = [
    {a: 0, b: B.knuckles, html: 'MY CAR SHOCKS ME<br><span class="hot">EVERY SINGLE DAY.</span>', f: 0},
    {a: B.knuckles, b: B.elbow, html: '<span class="hot">KNUCKLES.</span>', f: 1},
    {a: B.elbow, b: B.hip, html: '<span class="hot">ELBOW.</span>', f: 1},
    {a: B.hip, b: B.nothing, html: '<span class="hot">HIP.</span>', f: 1},
    {a: B.nothing, b: B.notcar, html: 'NOTHING<br><span class="bad">WORKS.</span>', f: 1},
    {a: B.notcar, b: B.me, html: "IT'S NOT<br><span class=\"hot\">THE CAR.</span>", f: 1},
    {a: B.me, b: B.slide, html: "IT'S <span class=\"bad\">ME.</span>", f: 1},
    {a: B.slide, b: B.leave, html: 'MY CLOTHES<br><span class="hot">RUB THE SEAT.</span>', f: 1},
    {a: B.leave, b: B.hold, html: 'AND I LEAVE<br><span class="bad">CHARGED.</span>', f: 1},
    {a: B.hold, b: B.before, html: 'SO <span class="good">HOLD</span><br>THE METAL FRAME', f: 1},
    {a: B.before, b: B.letgo, html: 'BEFORE<br><span class="good">YOU SLIDE OUT.</span>', f: 1},
    {a: B.letgo, b: B.pump, html: "DON'T LET GO UNTIL<br><span class=\"good\">YOU'RE STANDING.</span>", f: 1},
    {a: B.pump, b: B.spark - 0.45, html: 'BECAUSE AT<br><span class="hot">THE GAS PUMP...</span>', f: 1},
    {a: B.spark - 0.45, b: B.back, html: 'THAT SPARK CAN<br><span class="bad">START A FIRE.</span>', f: 1},
    {a: B.back, b: B.touch, html: 'GOT BACK<br><span class="hot">IN THE CAR?</span>', f: 1},
    {a: B.touch, b: B.home, html: '<span class="good">TOUCH METAL</span><br>BEFORE THE NOZZLE.', f: 1},
    {a: B.home, b: B.dad, html: 'NO MORE<br><span class="good">SHOCKS.</span>', f: 1},
    {a: B.dad, b: B.zap, html: '<span class="hot">HEY, DAD!</span>', f: 1},
    {a: B.zap + 0.42, b: 99, html: 'SORRY, <span class="hot">DAD.</span>', f: 1},
  ];
  const LBL = [
    {a: B.notcar + 0.55, b: B.slide - 0.1, cls: 'good', html: 'INNOCENT', anchor: () => [0.45, 0.6, 0.76], box: [90, 1480]},
    {a: B.me + 0.1, b: B.slide - 0.1, cls: 'bad', html: 'CHARGED', anchor: () => pt(gab, -40, 330), box: [660, 1560]},
    {a: B.grab, b: B.letgo + 0.6, cls: 'good', html: 'METAL FRAME', anchor: () => [SX + 0.3, 1.35, -0.3], box: [70, 620]},
    {a: B.touch - 0.05, b: B.nozzle, cls: 'good', html: '1. METAL<small>away from the nozzle</small>', anchor: () => [PX + 1.62, 0.86, 0.8], box: [560, 1500]},
    {a: B.nozzle, b: B.home - 0.1, cls: 'good', html: '2. NOZZLE', anchor: () => [PX + NOZ[0] - 0.1, NOZ[1], NOZ[2]], box: [540, 1500]},
  ].map((l) => { const el = document.createElement('div'); el.className = `lbl ${l.cls || ''}`; el.innerHTML = l.html; ov.appendChild(el); return {...l, el}; });
  const proj = (p) => { const v = new THREE.Vector3(...p).project(camera); return {x: (-v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight}; };
  const look = (px, py, pz, tx, ty, tz, fov = 38) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); };
  // lightning between two world points, redrawn 15 times a second
  const bolt = (p, q, t, size = 1, seed = 0) => {
    const a = proj(p), b = proj(q), j = Math.floor(t * 15) + seed * 17, n = 6, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    let d = `M${a.x} ${a.y}`;
    for (let i = 1; i < n; i++) { const k = i / n, o = (hash(i * 3.7 + j * 1.9) - 0.5) * (50 + 0.34 * L) * size * (i % 2 ? 1 : -1); d += ` L${(a.x + dx * k - (dy / L) * o).toFixed(1)} ${(a.y + dy * k + (dx / L) * o).toFixed(1)}`; }
    d += ` L${b.x} ${b.y}`;
    let st = ''; for (let i = 0; i < 16; i++) { const an = (i / 16) * 6.283 + j, r = (i % 2 ? 34 : 86 + 30 * hash(i + j)) * size; st += `${i ? 'L' : 'M'}${(b.x + Math.cos(an) * r).toFixed(1)} ${(b.y + Math.sin(an) * r).toFixed(1)} `; }
    const s = (w, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w * size}" stroke-linejoin="round" stroke-linecap="round"/>`;
    return `<path d="${st}Z" fill="#fff6c4" stroke="#1d1b2e" stroke-width="${9 * size}" stroke-linejoin="round"/>${s(40, '#1d1b2e')}${s(24, '#ffd23f')}${s(9, '#ffffff')}`;
  };
  // cartoon fire: three nested tongues that flicker 15 times a second
  const flame = (p, t, k) => {
    const c = proj(p), j = Math.floor(t * 15);
    const tongue = (w, h, seed, fill, sw) => {
      const N = 5, X = (i) => c.x - w + (2 * w * i) / N; let d = `M${c.x - w} ${c.y} `;
      for (let i = 0; i < N; i++) { const mid = 1 - Math.abs((i + 0.5) / N - 0.5) * 1.35, H = h * mid * (0.8 + 0.4 * hash(i * 3 + seed + j)), tip = X(i + 0.5) + 26 * (hash(i + seed + j * 2) - 0.5); d += `Q${X(i) - 6} ${c.y - H * 0.55} ${tip} ${c.y - H} Q${X(i + 1) + 4} ${c.y - H * 0.6} ${X(i + 1)} ${i === N - 1 ? c.y : c.y - H * 0.34} `; }
      return `<path d="${d}Q${c.x} ${c.y + w * 0.62} ${c.x - w} ${c.y}Z" fill="${fill}" stroke="#1d1b2e" stroke-width="${sw}" stroke-linejoin="round"/>`;
    };
    return tongue(250 * k, 760 * k, 1, '#ff5a2a', 11) + tongue(175 * k, 520 * k, 7, '#ffa12f', 0) + tongue(100 * k, 300 * k, 13, '#fff0a0', 0);
  };
  const smoke = (p, t, a) => { const q = proj(p); let o = ''; for (let i = 0; i < 4; i++) { const u = (t * 0.8 + i / 4) % 1; o += `<circle cx="${q.x + 26 * Math.sin(u * 7 + i * 2) + (i - 1.5) * 34}" cy="${q.y - 170 * u}" r="${14 + 24 * u}" style="fill:#f4f6fb;stroke:#1d1b2e;stroke-width:7" opacity="${a * Math.sin(u * Math.PI)}"/>`; } return o; };
  const HAIR = ['#39232a', '#241a2c'], HAIRD = ['#6d5d63', '#241a2c'];

  const render = (t) => {
    const shot = shotOf(t);
    yard.visible = shot === 'zap' || shot === 'who'; seatSet.visible = shot === 'seat'; pumpSet.visible = shot === 'pump'; home.visible = shot === 'home';
    dad.mesh.visible = shades[1].visible = shot === 'home';
    let lines = '', fl = 0, ringAt = null, q = () => null; // q(i): world position of charge i
    const base = {time: t, blink: 0};

    if (shot === 'zap') {
      const n = ZAPS.reduce((k, z, i) => (t >= z - (i ? 0.25 : 0) ? i : k), 0), z = ZAPS[n], u = t - z, on = u >= 0 && u < (n ? 0.3 : 0.55), up = u >= 0 ? 1 : 0.55;
      const kick = u >= 0 ? Math.exp(-u * 7) : 0, sh = 0.03 * kick * Math.sin(t * 90), HND = [-0.5, 0.86, 0.8];
      const cam = [[-0.86, 5.0], [-0.8, 4.3], [-0.2, 4.6], [-0.82, 4.7]][n], out = sm(t, B.nothing, 0.5);
      look(lerp(cam[0], -0.95, out) + sh, 1.42 + sh, lerp(cam[1], 5.2, out), lerp(cam[0], -0.95, out) + sh, 1.5 + sh, 0.7);
      let from;
      if (t >= B.nothing) {
        place(gab, -1.05, 1.3); const g = sm(t, B.nothing + 0.55, 0.25);
        gab.draw({...base, view: lerp(45, 10, g), ...talk(t, ex('panic', 'mad', sm(t, B.nothing, 0.3))), gx: lerp(0.6, 0, g), left: [8, 0, 'fist'], blink: inOut(t, 4.3, 4.38, 0.06)}, '', spikes(t, 1, ...HAIR));
      } else if (n < 2) {
        place(gab, -1.0, 1.3); const [hx, hy] = units(gab, HND[0], HND[1]), r = u < 0 ? lerp(60, 14, sm(u, -0.25, 0.22)) : n ? 14 + 62 * sm(u, 0.02, 0.12) : 92;
        const talkIt = n === 0 ? sm(t, 0.5, 0.2) : 0;
        gab.draw({...base, view: 45, headView: lerp(45, 14, talkIt), ...talk(t, ex('panic', 'sad', talkIt * 0.45)), target: [hx - r, hy - 10 * kick], gx: lerp(0.5, 0, talkIt), gy: 0, tilt: -7 * kick, blink: inOut(t, 1.5, 1.58, 0.06)}, '', spikes(t, up, ...HAIR));
        from = pt(gab, hx - r + 26, hy - 8);
      } else if (n === 2) {
        const far = u < 0 ? 0.24 * (1 - sm(u, -0.22, 0.2)) : 0.16 * sm(u, 0.02, 0.12); place(gab, -0.1 + far, 1.3);
        gab.draw({...base, view: 45, headView: -20, ...talk(t, u < 0 ? ex('prep') : ex('panic')), target: [-20, 215], gx: 0.4, tilt: 5 * kick}, '', spikes(t, up, ...HAIR));
        from = pt(gab, -122, 196);
      } else {
        const far = u < 0 ? 0.26 * (1 - sm(u, -0.22, 0.2)) : 0.17 * sm(u, 0.02, 0.12); place(gab, -0.93 - far, 1.3); gab.mesh.rotation.z = 0;
        gab.draw({...base, view: 0, ...talk(t, u < 0 ? ex('doubt') : ex('panic')), left: [48, 60, 'open'], right: [10, 0, 'fist'], tilt: 9 * kick}, '', spikes(t, up, ...HAIR));
        from = pt(gab, 92, 262);
      }
      if (on && from) { const to = n === 3 ? [-0.56, 0.6, 0.8] : HND; lines += bolt(from, to, t, n ? 0.8 : 1.25, n); }
      fl = u >= 0 ? (n ? 0.36 : 0.0) * Math.exp(-u * 16) : 0;
      if ((n === 0 && u > 0.5) || t >= B.nothing) lines += smoke(pt(gab, 0, -190), t, n === 0 ? sm(u, 0.5, 0.2) * (1 - sm(t, B.knuckles - 0.2, 0.15)) : 1);
    } else if (shot === 'who') {
      const k = easeInOutCubic((t - B.notcar) / 0.7), g = sm(t, B.me, 0.2);
      look(lerp(-0.95, -0.35, k), 1.45, lerp(5.2, 7.5, k), lerp(-0.95, -0.35, k), 1.42, 0.7);
      place(gab, -1.05, 1.3);
      gab.draw({...base, view: lerp(45, 0, g), ...talk(t, ex('mad', g > 0.5 ? 'panic' : 'doubt', g)), ...(g > 0.5 ? {left: [37, 86, 'open'], right: [35, 84, 'open']} : {}), gx: 0.5 * (1 - g), gy: 0.4 * inOut(t, B.me + 0.35, 6.9, 0.15), bob: -6 * g, blink: inOut(t, 6.95, 7.03, 0.05)}, '', spikes(t, 0.8, ...HAIR));
      q = (i) => { const p = pop(t, B.me + 0.1 + i * 0.03, 0.25); if (p <= 0) return null; return [...pt(gab, STICK[i][0] * 1.25 + 8 * Math.sin(t * 5 + i), STICK[i][1] + 8 * Math.cos(t * 6 + i * 2)), p]; };
    } else if (shot === 'seat') {
      const two = t >= B.hold, X0 = two0(t) ? -0.3 : -0.4, X1 = -0.13, wig = inOut(t, B.rub - 0.35, B.leave - 0.15, 0.15) * Math.sin(t * 17);
      const out = two ? easeInOutCubic((t - B.before) / 0.85) : easeInOutCubic((t - B.slide - 0.15) / 1.3), rise = two ? easeInOutCubic((t - B.letgo - 0.1) / 1.2) : easeInOutCubic((t - B.leave) / 0.6);
      look(SX - 0.12, 1.4, lerp(5.6, 5.15, sm(t, two ? B.hold : B.slide, 4)), SX - 0.12, 1.36, 0);
      place(gab, SX + lerp(X0, X1, out) + 0.045 * wig, 0.62, 1.0, -0.09); gab.mesh.position.x += 0.12 * rise;
      const s = {...base, view: 90, sit: 1 - rise, ...talk(t, two ? ex('cool', 'smile', sm(t, B.standing, 0.3)) : ex('blank', 'panic', sm(t, B.leave + 0.1, 0.25))), gx: 0.2, gy: two ? 0 : 0.5 * (1 - rise), blink: inOut(t, 7.7, 7.78, 0.06) + inOut(t, 12.7, 12.78, 0.06)};
      if (two) {
        const grab = sm(t, B.hold + 0.1, 0.4), rel = sm(t, 14.85, 0.3), [gx, gy] = units(gab, SX + 0.27, 0.74), rest = [lerp(-60, 30, rise), lerp(300, 262, rise)];
        const hand = [lerp(rest[0], gx, grab * (1 - rel)), lerp(rest[1], gy, grab * (1 - rel))];
        s.target = hand; s.farTarget = [lerp(-55, 20, rise), lerp(300, 268, rise)];
        if (t > 14.9) { s.view = lerp(90, 40, sm(t, 14.9, 0.2)); s.farTarget = null; s.target = [lerp(rest[0], -62, sm(t, 14.9, 0.2)), 268]; }
        ringAt = {p: [SX + 0.28, 0.76, 0.5], on: inOut(t, B.hold + 0.25, B.letgo + 0.9, 0.12), s: 1.05, c: '#7be08a'};
      } else { s.target = [lerp(-60, 34, rise), lerp(300, 262, rise)]; s.farTarget = [lerp(-52, 24, rise), lerp(300, 266, rise)]; }
      gab.draw(s, '', rise > 0.3 && !two ? spikes(t, sm(t, B.leave + 0.35, 0.3), ...HAIR) : '');
      // charges climb from the seat on to him; the second time they run up his arm and into the frame
      q = (i) => {
        const [sx, sy] = STICK[i], sit = 1 - rise, body = pt(gab, sx * 0.62 - 92 * sit, sy + 81 * sit * (sy < 330 ? 1 : 0.2));
        if (!two) { const a = B.rub - 0.3 + i * 0.045, p = pop(t, a, 0.2), k = easeInOutCubic((t - a - 0.05) / 0.45); if (p <= 0) return null; const seat = [SX - 0.9 + (i / NQ) * 0.8, 0.36, 0.7]; return [...seat.map((v, j) => lerp(v, body[j], k)), p]; }
        const k = clamp01((t - B.grab - 0.15 - i * 0.115) / 0.75), post = [SX + 0.29, 0.75, 0.62];
        if (k <= 0) return [...body, 1];
        if (k < 0.55) return [...body.map((v, j) => lerp(v, post[j], easeInOutCubic(k / 0.55))), 1];
        const d = (k - 0.55) / 0.45; return d > 0.97 ? null : [post[0], lerp(0.75, 0.0, d * d), 0.62, 1 - 0.3 * d];
      };
    } else if (shot === 'pump') {
      const f = t - B.fire, burn = t < B.back && f > 0 ? 1 : 0;
      if (t < B.back) {
        const k = sm(t, B.pump, 2.4), sh = burn * 0.03 * Math.exp(-f * 3) * Math.sin(t * 80), P1 = 0.5 * sm(t, B.spark - 0.7, 0.6);
        look(PX - 0.5 + 0.12 * P1 + sh, 1.5, lerp(6.6, 6.1, k) - P1, PX - 0.5 + 0.12 * P1 + sh, 1.5 + sh, 0.7);
        const back = burn * 0.35 * sm(f, 0.03, 0.25); place(gab, PX - 0.62 - back, 1.35);
        const [hx, hy] = units(gab, PX + NOZ[0] - 0.24, NOZ[1]), reach = sm(t, B.pump + 0.9, 0.7), near = lerp(120, 34, reach);
        if (burn) gab.draw({...base, view: 20, ...talk(t, ex('panic')), left: [79, 59, 'open'], right: [75, 61, 'open'], bob: 14 * Math.exp(-f * 5), gx: 0.6, gy: 0.1}, '', spikes(t, 1, ...HAIR));
        else gab.draw({...base, view: 45, ...talk(t, ex('cool', 'blank', sm(t, B.spark - 0.5, 0.3))), target: [hx - near, lerp(230, hy, reach)], gx: 0.5, gy: 0.3, blink: inOut(t, 16.6, 16.68, 0.06)});
        if (t > B.spark && !burn) lines += bolt(pt(gab, hx - near + 24, hy - 4), [PX + NOZ[0] - 0.2, NOZ[1], NOZ[2]], t, 0.6, 3);
        fl = burn ? 0.8 * Math.exp(-f * 9) : 0;
        if (!burn) q = (i) => (i < 9 ? [...pt(gab, STICK[i][0] * 0.8 + 5 * Math.sin(t * 5 + i), STICK[i][1]), 0.8] : null);
      } else {
        const two = sm(t, B.nozzle - 0.12, 0.4), cx = lerp(1.05, -0.3, two);
        look(PX + cx, 1.5, 5.9, PX + cx, 1.48, 0.7);
        place(gab, PX + lerp(0.98, -0.42, two), 1.35);
        const goal = two < 0.5 ? [1.6, 0.9] : [NOZ[0] - 0.2, NOZ[1]], [hx, hy] = units(gab, PX + goal[0], goal[1]), r = two < 0.5 ? sm(t, B.touch - 0.35, 0.35) : sm(t, B.nozzle + 0.25, 0.3);
        gab.draw({...base, view: 45, headView: t > B.nozzle + 0.75 ? 10 : 45, walk: Math.sin(two * Math.PI), phase: t * 1.6, ...talk(t, ex('blank', 'smile', sm(t, B.nozzle + 0.4, 0.3))), target: [lerp(20, hx - 6, r), lerp(250, hy, r)], gx: t > B.nozzle + 0.75 ? 0 : 0.5, gy: 0.1, blink: inOut(t, 22.6, 22.68, 0.06)});
        q = (i) => { const k = clamp01((t - B.touch - 0.02 - i * 0.045) / 0.4), b = pt(gab, STICK[i][0] * 0.8, STICK[i][1]); if (i > 11 || k >= 1) return null; const e = [PX + 1.62, 0.9, 1.4]; return [...b.map((v, j) => lerp(v, e[j], easeInOutCubic(k))), 0.85 * (1 - 0.6 * k)]; };
        ringAt = two < 0.5 ? {p: [PX + 1.65, 0.86, 0.8], on: inOut(t, B.touch - 0.1, B.nozzle - 0.15, 0.1), s: 1.0, c: '#7be08a'} : null;
      }
      if (burn) lines += flame([PX + NOZ[0] + 0.02, NOZ[1] - 0.12, NOZ[2]], t, easeOutBack(clamp01(f / 0.28)));
    } else {
      const u = t - B.zap, on = u >= 0, kick = on ? Math.exp(-u * 6) : 0, walk = 1 - sm(t, B.dad - 0.15, 0.2), sh = 0.04 * kick * Math.sin(t * 90);
      const k = sm(t, B.home, 1.9); look(HX + sh, 1.5 + sh, lerp(7.0, 6.3, k) - 0.25 * sm(t, B.zap + 0.1, 0.4), HX + sh, 1.42 + sh, 0.9);
      const gx = lerp(-1.3, -0.5, easeInOutCubic((t - B.home) / 1.25)) + 0.14 * sm(t, B.dad + 0.2, 0.5) - 0.12 * sm(u, 0.02, 0.15);
      place(gab, HX + gx, 1.4); place(dad, HX + 0.45 + 0.07 * sm(u, 0.02, 0.15), 1.38);
      const open = sm(t, B.dad - 0.1, 0.3), tk = units(gab, HX + 0.24, 0.95), r = lerp(70, 26, sm(t, B.zap - 0.3, 0.28)) + 26 * sm(u, 0.02, 0.12);
      const turn = sm(t, B.zap + 0.5, 0.18), pose = on ? ex('panic', 'sad', turn * 0.35) : ex('smile');
      const arms = open > 0 ? {target: [lerp(30, tk[0] - r, open), lerp(250, tk[1], open)], farTarget: [lerp(20, tk[0] - r - 8, open), lerp(250, 60, open)]} : {};
      gab.draw({...base, view: 45, headView: lerp(45, 5, turn), walk, phase: t * 1.5, ...talk(t, pose), ...arms, gx: 0.4 * (1 - turn), tilt: -6 * kick}, '', on ? spikes(t, 1, ...HAIR) : '');
      const look2 = sm(t, B.zap + 0.32, 0.12);
      dad.draw({...base, id: 'dad', view: -30, ...(on ? ex('panic', 'mad', look2) : ex('smile')), left: on ? [8, 0, 'fist'] : [30 * open, 50 * open, 'open'], right: on ? [8, 0, 'fist'] : [30 * open, 50 * open, 'open'], gx: 0.5, tilt: on ? 4 * kick : 3, blink: inOut(t, 23.9, 23.98, 0.06)}, '', on ? spikes(t + 3, 0.8, ...HAIRD) : '');
      if (on && u < 0.55) lines += bolt(pt(gab, tk[0] - r + 22, tk[1] - 6), [HX + 0.36, 0.98, 1.45], t, 1.3, 5);
      if (u > 0.5) lines += smoke(pt(gab, 0, -190), t, 1) + smoke(pt(dad, 0, -180), t + 0.4, 1);
      fl = on ? 0.75 * Math.exp(-u * 14) : 0;
      q = (i) => { const a = B.home + 0.35 + i * 0.05, p = pop(t, a, 0.2); return p <= 0 || on || i > 13 ? null : [...pt(gab, STICK[i][0] * 0.8 + 5 * Math.sin(t * 5 + i), lerp(455, STICK[i][1], easeInOutCubic((t - a) / 0.5))), 0.85 * p]; };
      shades[1].position.set(dad.mesh.position.x, -0.055, 1.4);
    }
    shades[0].visible = shot !== 'seat'; shades[0].position.set(gab.mesh.position.x, shot === 'home' ? -0.055 : -0.088, gab.mesh.position.z + 0.02);
    charges.forEach((m, i) => { const c = q(i); m.visible = !!c; if (c) { m.position.set(c[0], c[1], c[2] + 0.05); m.scale.setScalar(Math.max(0.001, c[3])); } });
    const ox = camera.position.x;
    for (let i = 0; i < NF; i++) { const fall = (((hash(i) * 6 - t * (0.5 + hash(i * 2) * 0.4)) % 6) + 6) % 6; P.set(ox + (hash(i * 3) - 0.5) * 7 + 0.2 * Math.sin(t + i), fall - 0.4, 1.0 - hash(i * 5) * 4.6); flakes.setMatrixAt(i, M.compose(P, Q, S1)); }
    flakes.visible = shot !== 'seat'; flakes.instanceMatrix.needsUpdate = true;
    const cx = {zap: 0, who: 0, seat: SX, pump: PX, home: HX}[shot];
    sun.target.position.set(cx, 0.8, 0); sun.position.set(cx - 3, 8, 7);
    renderer.render(scene, camera);
    if (cfg.clean) return {};

    // ---- overlay
    flash.style.opacity = fl;
    white.style.opacity = smooth((t - DUR + 0.2) / 0.19);
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (hk) {
      if (h1.dataset.k !== hk.html) { h1.innerHTML = hk.html; h1.dataset.k = hk.html; }
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${hk.f ? 0.8 + 0.2 * pop(t, hk.a) : 1})`;
    } else h1.style.opacity = 0;
    ring.style.opacity = ringAt ? ringAt.on : 0;
    if (ringAt && ringAt.on > 0) { const r = proj(ringAt.p), s = ringAt.s * (1 + 0.05 * Math.sin(t * 8)); ring.style.transform = `translate(${r.x}px, ${r.y}px) scale(${s})`; ring.style.borderColor = ringAt.c; }
    LBL.forEach((l) => {
      const kk = inOut(t, l.a, l.b, 0.12);
      l.el.style.opacity = kk;
      if (kk <= 0.001) return;
      const p = pop(t, l.a, 0.3), w = l.el.offsetWidth, h = l.el.offsetHeight, a = proj(l.anchor()), [x, y] = l.box;
      l.el.style.transform = `translate(${x}px, ${y}px) scale(${0.7 + 0.3 * p})`;
      const lx = Math.max(x + 20, Math.min(x + w - 20, a.x)), ly = a.y < y ? y : y + h;
      lines += `<line x1="${lx}" y1="${ly}" x2="${a.x}" y2="${a.y}" opacity="${kk}"/><circle cx="${a.x}" cy="${a.y}" r="${12 * p}" opacity="${kk}"/>`;
    });
    svg.innerHTML = lines;
    return {};
  };
  const resize = () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize();
  return {render, resize};
});
