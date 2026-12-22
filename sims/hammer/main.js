import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, keyed, lerp, smooth} from '../kit/util.js';
import Gabriel from '../../personagem/gabriel/gabriel-mp.mjs';
import {createGabriel} from '../../personagem/gabriel/textura.js';
import {at, ball, box, cyl, sky, solid, sign, tree} from '../loteria/world.js';
import TL from './timeline.json';
import MOUTH from './boca.json';

// "I'm in a sinking car. Again." Part 2 of sinkcar and Gabriel's first episode: emergency hammer vs laminated glass.
// Two sets: the lake (x = 0), camera at the driver's window, and a dry driveway (x = 60) with "your car".
// The last shot is the same framing at the bottom of the lake; the car pops back up into frame 0 (loop).
// World: 1 unit = 1 m, water surface y = 0, the car's nose is +x, the near door faces +z. render(t) is pure.
// The canvas is mirrored (scaleX(-1)) so he sits on the left, as in a US car: text inside the scene has scale.x = -1 and proj()
// and the label boxes are mirrored too.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'hammer', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const linear = (k) => clamp01(k);
const RED = '#e2412e', BLUE = '#3d86d8', DARK = '#1d2233';
const DX = 60, BED = -4.5, DOWN = BED + 0.12;
const wave = (x, t, z = 0) => 0.028 * Math.sin(x * 3.1 + t * 2.2 + z) + 0.018 * Math.sin(x * 6.7 - t * 3.1 + z * 2);
const shotOf = (t) => (t < B.lam ? 'window' : t < B.back ? 'glass' : t < B.how ? 'smash' : t < B.drive ? 'label' : t < B.lake ? 'yard' : 'deep');
// height of the car's floor; the last half second brings it back to where frame 0 starts
const carY = (t) => {
  const bob = 0.02 * Math.sin(t * 2.1);
  if (t < B.lake) return lerp(-1.12, -1.24, clamp01(t / B.back)) + bob;
  return lerp(DOWN, -1.12, easeInOutCubic((t - B.rise) / (TL.duration - B.rise)));
};
// expression between two named poses
const ex = (a, b = a, k = 0) => Gabriel.expression(a, b, k);
// he tells the story himself: the jaw follows the voice while a word is being said
const track = (list, t) => { const f = clamp01(t / TL.duration) * TL.duration * MOUTH.fps, i = Math.floor(f); return lerp(list[i] || 0, list[i + 1] || 0, f - i); };
const talk = (t, e) => { const on = track(MOUTH.speaking, t) * smooth(t / 0.12), m = track(MOUTH.open, t); return {...e, jaw: lerp(e.jaw, 2 + 23 * m, on), width: lerp(e.width, lerp(18, 25, m), on * 0.8), whisk: 2.5 * m * on}; };

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvas.style.transform = 'scaleX(-1)';
  const scene = new THREE.Scene();
  scene.background = sky('#5f9ede', '#ffe2cc');
  const camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#a9bfe0', 1.55));
  const sun = new THREE.DirectionalLight('#fff0dc', 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 24});
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const lake = new THREE.Group(), yard = new THREE.Group();
  yard.position.x = DX;
  scene.add(lake, yard);
  const side = {side: THREE.DoubleSide};
  const basic = (color, op = 1, o = {}) => new THREE.MeshBasicMaterial({color, transparent: op < 1, opacity: op, depthWrite: op >= 1, toneMapped: false, ...o});
  const casts = (g) => { g.traverse((m) => { if (m.isMesh && m.material.isMeshToonMaterial) { m.castShadow = true; m.receiveShadow = true; } }); return g; };
  const plane = (w, h, mat) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  const lambert = (color) => new THREE.MeshLambertMaterial({color});

  // ---- lake: far shore, surface behind the car, the cut face of the water in front of it, the bed
  for (const [x, z, r, h, c] of [[-9, -30, 13, 5, '#7fb56a'], [8, -34, 16, 6.5, '#6aa65e'], [0, -46, 26, 9, '#93c3a0'], [-30, -38, 18, 7, '#7fb56a'], [30, -40, 20, 7, '#7fb56a']]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), lambert(c));
    m.scale.set(r, h, r * 0.5); lake.add(at(m, x, -0.5, z));
  }
  for (let i = 0; i < 22; i++) lake.add(at(tree(2.4 + hash(i) * 1.8), -25 + i * 2 + hash(i * 3) * 0.8, 0.1, -20 - hash(i * 7) * 4));
  const surf = plane(120, 40, lambert('#4fa9d6'));
  surf.rotation.x = -Math.PI / 2; lake.add(at(surf, 0, -0.03, -20.9));
  for (let i = 0; i < 40; i++) { const g = plane(0.5 + hash(i) * 1.6, 0.05, basic('#c9ecfb', 0.8)); g.rotation.x = -Math.PI / 2; lake.add(at(g, (hash(i * 3) - 0.5) * 26, 0, -2 - hash(i * 5) * 14)); }
  const deepBg = plane(40, 8, new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 v; void main(){ gl_FragColor = vec4(mix(vec3(.02,.12,.27), vec3(.16,.52,.72), pow(v.y, 1.6)), 1.); }'}));
  lake.add(at(deepBg, 0, -4.03, -2.2));
  const bed = new THREE.Mesh(new THREE.BoxGeometry(40, 0.6, 5), lambert('#c2ab78')); bed.receiveShadow = true;
  lake.add(at(bed, 0, BED - 0.3, -0.2));
  for (let i = 0; i < 9; i++) { const r = 0.1 + hash(i * 4) * 0.2, m = solid(new THREE.IcosahedronGeometry(r, 1), i % 2 ? '#7d8597' : '#98a0b0', 0.014); m.scale.y = 0.6; lake.add(at(m, -1.9 + i * 0.47 + hash(i) * 0.2, BED + 0.03, 1.0 + hash(i * 3) * 0.35)); }
  const weeds = [];
  for (let i = 0; i < 16; i++) { const g = new THREE.Group(), h = (i < 8 ? 0.7 : 0.22) + hash(i * 3) * (i < 8 ? 0.9 : 0.2), m = solid(new THREE.ConeGeometry(0.05, h, 6), i % 3 ? '#2f9e6b' : '#59b36a', 0.012); m.position.y = h / 2; g.add(m); lake.add(at(g, -1.7 + (i % 8) * 0.48 + hash(i) * 0.2, BED, i < 8 ? -1.5 : 1.15)); weeds.push(g); }
  const NW = 130, XW = 9;
  const cut = (z, depth, mat, order) => {
    const g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NW * 6), 3));
    for (let i = 1; i < NW; i++) { const n = i * 2; idx.push(n - 2, n - 1, n, n - 1, n + 1, n); }
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; lake.add(m);
    return (t, y = 0, x0 = -XW, x1 = XW) => {
      const a = g.attributes.position;
      for (let i = 0; i < NW; i++) { const x = lerp(x0, x1, i / (NW - 1)), w = y + wave(x, t, z); a.setXYZ(i * 2, x, w, z); a.setXYZ(i * 2 + 1, x, w - depth, z); }
      a.needsUpdate = true;
    };
  };
  const waterMats = {front: basic('#1f86c6', 0.34, side), inner: basic('#2b8fc9', 0.5, side), foam: basic('#f2fbff', 0.9, side)};
  const front = cut(1.45, 6, waterMats.front, 20), foam = cut(1.47, 0.035, basic('#f2fbff', 0.95, side), 21), foam2 = cut(1.46, 0.1, basic('#bfe9fa', 0.5, side), 21);
  const inner = cut(0.52, 0.9, waterMats.inner, 8), innerFoam = cut(0.53, 0.022, waterMats.foam, 9);

  // ---- the car: same model for the red one in the lake and "your car"
  const pathOf = (P, pts) => { pts.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y))); P.closePath(); return P; };
  const WIN = [[-0.68, 0.98], [0.94, 0.98], [0.58, 1.92], [-0.68, 1.92]], WIN2 = [[-1.9, 0.98], [-0.86, 0.98], [-0.86, 1.92], [-1.7, 1.92]];
  const rim = (pts, k) => { const c = [0, 0]; pts.forEach((p) => { c[0] += p[0] / 4; c[1] += p[1] / 4; }); const s = pathOf(new THREE.Shape(), pts); s.holes.push(pathOf(new THREE.Path(), pts.map(([x, y]) => [x + Math.sign(c[0] - x) * k, y + Math.sign(c[1] - y) * k]))); return new THREE.ShapeGeometry(s); };
  const pane = (pts, color, op, order = 10) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(pathOf(new THREE.Shape(), pts)), basic(color, op, side)); m.renderOrder = order; return m; };
  const etched = (word) => {
    const s = sign(0.27, 0.105, 540, 210, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = '900 84px Inter'; c.fillText(word, w / 2, 86); c.font = '700 42px Inter'; c.fillText('SAFETY GLASS', w / 2, 142); c.fillRect(110, 168, 320, 8); }).mesh;
    s.material.transparent = true; s.renderOrder = 14; s.scale.x = -1; return s;
  };
  const makeCar = (color, shade, seamC, front1, rear1) => {
    const g = new THREE.Group();
    const sideShape = () => { const s = pathOf(new THREE.Shape(), [[-2.6, 0.2], [2.7, 0.2], [2.75, 0.7], [2.5, 0.95], [1.14, 1.0], [0.74, 2.06], [-1.86, 2.06], [-2.3, 1.05], [-2.6, 0.95]]); s.holes.push(pathOf(new THREE.Path(), WIN), pathOf(new THREE.Path(), WIN2)); return s; };
    for (const z of [0.62, -0.7]) { const e = new THREE.ExtrudeGeometry(sideShape(), {depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2}); g.add(at(solid(e, z > 0 ? color : shade, 0.022), 0, 0, z)); }
    g.add(at(box(2.66, 0.1, 1.5, color, 0.022), -0.57, 2.1, 0), at(box(1.6, 0.12, 1.3, color, 0.02), 1.9, 0.93, 0), at(box(5, 0.08, 1.3, '#2b3146', 0), 0, 0.26, 0), at(box(0.1, 0.75, 1.3, shade, 0.015), 2.68, 0.55, 0));
    for (const w of [WIN, WIN2]) g.add(at(new THREE.Mesh(rim(w, 0.045), basic(DARK)), 0, 0, 0.725));
    const seam = (x, y, w, h) => g.add(at(plane(w, h, basic(seamC)), x, y, 0.724));
    seam(-0.77, 1.14, 0.018, 1.72); seam(1.08, 0.66, 0.02, 0.75); seam(0.17, 0.3, 1.82, 0.02);
    const handles = [-0.5, -1.7].map((x) => at(box(0.27, 0.07, 0.06, '#e9edf5', 0.014), x, 0.84, 0.76)); g.add(...handles);
    for (const x of [1.72, -1.72]) { const w = cyl(0.4, 0.4, 0.2, DARK, 28, 0.02); w.rotation.x = Math.PI / 2; g.add(at(w, x, 0.28, 0.7)); const r = cyl(0.22, 0.22, 0.03, '#e9edf5', 18, 0.01); r.rotation.x = Math.PI / 2; g.add(at(r, x, 0.28, 0.81)); }
    g.add(at(box(0.24, 0.85, 0.7, '#39415c', 0.018), -0.5, 1.0, -0.12), at(box(0.17, 0.26, 0.4, '#48506a', 0.016), -0.5, 1.6, -0.12), at(box(0.9, 0.3, 1.1, '#39415c', 0.018), -1.45, 0.75, -0.05), at(box(0.2, 0.75, 1.1, '#39415c', 0.018), -1.95, 1.05, -0.05));
    const sw = solid(new THREE.TorusGeometry(0.2, 0.026, 10, 36), DARK, 0.008); sw.rotation.set(0, 1.15, 0); g.add(at(sw, 0.77, 1.1, 0.05));
    const glare = (x0) => [[x0, 0.1], [x0 + 0.15, 0.04]].map(([x, w]) => at(pane([[x, 1.03], [x + w, 1.03], [x + w - 0.2, 1.87], [x - 0.2, 1.87]], '#ffffff', 0.22), 0, 0, 0.705));
    const f = new THREE.Group(), r = new THREE.Group();
    f.add(at(pane(WIN, '#bfe6fb', 0.17), 0, 0, 0.7), ...glare(0.3)); r.add(at(pane(WIN2, '#bfe6fb', 0.34), 0, 0, 0.7), ...glare(-1.2));
    f.add(at(etched(front1), -0.485, 1.09, 0.712)); r.add(at(etched(rear1), -1.05, 1.09, 0.712));
    g.add(f, r); casts(g);
    return {g, front: f, rear: r, handles};
  };
  const car = makeCar(RED, '#b83224', '#7d1d13', 'LAMINATED', 'LAMINATED'), yours = makeCar(BLUE, '#2f6bb0', '#1f4a80', 'LAMINATED', 'TEMPERED');
  lake.add(car.g); yard.add(yours.g);

  // spider crack
  const crackTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
    const c = cv.getContext('2d'); c.translate(512, 512); c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineJoin = 'round';
    const N = 17, ray = [...Array(N)].map((_, i) => { const a = (i / N) * Math.PI * 2 + (hash(i) - 0.5) * 0.24, L = 250 + hash(i * 3) * 240; return [...Array(8)].map((_, j) => [a + (hash(i * 11 + j) - 0.5) * 0.13, (L * (j + 1)) / 8]); });
    const P = ([a, r]) => [Math.cos(a) * r, Math.sin(a) * r];
    ray.forEach((q, i) => { c.lineWidth = 5 + hash(i * 2) * 4; c.beginPath(); c.moveTo(0, 0); q.forEach((p) => c.lineTo(...P(p))); c.stroke(); });
    for (let j = 0; j < 6; j++) for (let i = 0; i < N; i++) { if (hash(i * 5 + j * 17) < 0.12 + j * 0.13) continue; const a = ray[i][j], b = ray[(i + 1) % N][j]; c.lineWidth = 4; c.beginPath(); c.moveTo(...P(a)); c.lineTo(...P(b)); c.stroke(); }
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 150); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 150, 0, 7); c.fill();
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx;
  })();
  const crackMesh = (s, x, y, z) => { const m = plane(s, s, basic('#ffffff', 0.98, {map: crackTex, side: THREE.DoubleSide})); m.renderOrder = 13; return at(m, x, y, z); };
  const crack = crackMesh(0.82, 0.5, 1.41, 0.715);
  car.g.add(crack);

  // the window pulled apart: glass, plastic, glass
  const LAYERS = [['#9fd8f5', 0.42], ['#ffc93c', 0.5], ['#9fd8f5', 0.42]].map(([c, op], i) => {
    const g = new THREE.Group(); g.add(pane(WIN, c, op, 11 + i));
    const e = new THREE.Mesh(rim(WIN, 0.022), basic(i === 1 ? '#b97a00' : '#ffffff', 1, side)); e.renderOrder = 11 + i; e.position.z = 0.002; g.add(e);
    if (i !== 1) g.add(crackMesh(0.7, 0.5, 1.41, 0.004));
    car.g.add(g); return g;
  });

  // six escape tools, three hammers and three spring-loaded punches, nose towards -z
  const HAM = ['#e2412e', '#ff9b2f', '#43b26b'], PUN = ['#ffd23f', '#3d86d8', '#a45bc4'];
  const tools = [...Array(6)].map((_, i) => {
    const g = new THREE.Group(), k = i >> 1;
    if (i % 2) {
      const h = cyl(0.052, 0.052, 0.17, HAM[k], 14, 0.012); h.rotation.x = Math.PI / 2; g.add(h);
      const s = solid(new THREE.ConeGeometry(0.03, 0.085, 12), '#dfe6ee', 0.01); s.rotation.x = -Math.PI / 2; g.add(at(s, 0, 0, -0.125));
      g.add(at(cyl(0.026, 0.032, 0.32, DARK, 12, 0.012), 0, -0.2, 0.01), at(cyl(0.034, 0.034, 0.12, HAM[k], 12, 0.012), 0, -0.32, 0.01));
    } else {
      const b = cyl(0.05, 0.05, 0.22, PUN[k], 14, 0.012); b.rotation.x = Math.PI / 2; g.add(b);
      const c = cyl(0.056, 0.056, 0.06, DARK, 14, 0.01); c.rotation.x = Math.PI / 2; g.add(at(c, 0, 0, -0.1));
      const s = cyl(0.012, 0.02, 0.05, '#dfe6ee', 10, 0.008); s.rotation.x = Math.PI / 2; g.add(at(s, 0, 0, -0.15));
      g.add(at(solid(new THREE.TorusGeometry(0.045, 0.01, 8, 20), '#dfe6ee', 0.006), 0, 0, 0.155));
    }
    const home = [-0.6 + i * 0.27, i % 2 ? 1.3 : 1.36];
    const c = crackMesh(0.32, home[0], home[1], 0.716);
    c.rotation.z = i * 1.3; car.g.add(casts(g), c);
    return {g, c, home};
  });

  // ---- driveway: house, garage door, lawn, hedge
  const lawn = plane(120, 60, lambert('#7cc46a')); lawn.rotation.x = -Math.PI / 2; lawn.receiveShadow = true; yard.add(at(lawn, 0, -0.13, -5));
  const drive = new THREE.Mesh(new THREE.BoxGeometry(9, 0.04, 14), lambert('#cfd3da')); drive.receiveShadow = true; yard.add(at(drive, 0, -0.12, 1));
  for (const z of [-2.4, 2.2]) yard.add(at(new THREE.Mesh(new THREE.BoxGeometry(9, 0.01, 0.05), basic('#a9afba')), 0, -0.095, z));
  const wall = box(16, 4.4, 0.4, '#f3e3c3', 0.03), eave = box(17, 0.3, 1.2, '#8a5a44', 0.03);
  yard.add(at(wall, 0, 2.0, -4.6));
  for (let i = 0; i < 9; i++) yard.add(at(new THREE.Mesh(new THREE.BoxGeometry(16, 0.03, 0.02), basic('#dcc79f')), 0, 0.2 + i * 0.47, -4.38));
  yard.add(at(box(5.2, 2.9, 0.12, '#ffffff', 0.03), -0.4, 1.3, -4.34));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) yard.add(at(box(1.05, 0.5, 0.05, i === 3 ? '#a9d6ee' : '#eef1f6', 0.014), -2.2 + j * 1.2, 0.33 + i * 0.67, -4.25));
  yard.add(at(eave, 0, 4.25, -4.3));
  const roofM = solid(new THREE.BoxGeometry(17, 0.2, 4.2), '#b0604a', 0.03); roofM.rotation.x = 0.6; yard.add(at(roofM, 0, 5.4, -5.9));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const m = solid(new THREE.IcosahedronGeometry(0.62, 2), i % 2 ? '#4fa55c' : '#5db56a', 0.025); yard.add(at(m, s * (5.2 + hash(i) * 0.4), 0.35, -3.8 + i * 0.85)); }
  for (const [x, z] of [[-6.4, -2.4], [6.8, -3]]) yard.add(at(tree(4.4), x, 0, z));
  casts(yard); roofM.castShadow = false; eave.castShadow = false; wall.receiveShadow = false;
  // cardboard over the window he broke
  const patch = new THREE.Group();
  patch.add(new THREE.Mesh(new THREE.ShapeGeometry(pathOf(new THREE.Shape(), [[-1.93, 0.95], [-0.83, 0.97], [-0.85, 1.94], [-1.74, 1.96]])), basic('#c99a62', 1, side)));
  for (const [x, y, r] of [[-1.82, 1.02, 0.8], [-0.9, 1.04, -0.8], [-0.92, 1.86, 0.8], [-1.68, 1.88, -0.7]]) { const m = plane(0.34, 0.09, basic('#dfe6ee', 1, side)); m.rotation.z = r; patch.add(at(m, x, y, 0.004)); }
  const sorry = sign(0.62, 0.3, 640, 310, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#1d1b2e'; c.textAlign = 'center'; c.font = '900 190px Inter'; c.save(); c.translate(w / 2, 215); c.rotate(-0.05); c.fillText('SORRY', 0, 0); c.restore(); }).mesh;
  sorry.material.transparent = true; sorry.scale.x = -1; patch.add(at(sorry, -1.34, 1.45, 0.006)); patch.position.z = 0.74; yours.g.add(patch);
  // the tempered window: small cubes
  const NC = 340, shards = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.6), basic('#d3f0fb', 0.92), NC), shardInk = new THREE.InstancedMesh(new THREE.BoxGeometry(1.35, 1.35, 0.5), basic('#5f9fc4'), NC);
  for (const m of [shards, shardInk]) { m.frustumCulled = false; yard.add(m); }

  // ---- Gabriel: at the wheel (child of the car) and in the driveway
  const gab = createGabriel(THREE, 2.2), gab2 = createGabriel(THREE, 2.4);
  gab.mesh.renderOrder = 7; gab.mesh.scale.setScalar(0.94); car.g.add(gab.mesh);
  yard.add(gab2.mesh);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), basic('#1d2b4a', 0.28)); sh.rotation.x = -Math.PI / 2; sh.scale.y = 0.45; yard.add(sh);
  // spring-loaded punch in his hand, drawn in the engine's units
  const punch = (x, y, k) => `<g transform="translate(${x} ${y})"><path d="M-34 -13 H30 V13 H-34Z" fill="#ffd23f" stroke="#241a2c" stroke-width="5"/><path d="M30 -16 H${50 - 9 * k} V16 H30Z" fill="#324154" stroke="#241a2c" stroke-width="5"/><path d="M${50 - 9 * k} -6 H${64 - 9 * k} V6 H${50 - 9 * k}Z" fill="#dfe6ee" stroke="#241a2c" stroke-width="4"/><path d="M-14 -20 Q-2 -24 10 -18 L10 18 Q-4 24 -16 17Z" fill="#ffbb89" stroke="#241a2c" stroke-width="4"/><path d="M-6 -19 V19 M3 -19 V18" fill="none" stroke="#241a2c" stroke-width="2.6"/></g>`;
  const star = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -52 L13 -18 L46 -30 L26 0 L48 28 L13 20 L0 54 L-13 20 L-46 30 L-26 0 L-48 -28 L-13 -18Z" fill="#ffcf54" stroke="#241a2c" stroke-width="6"/></g>`;

  // a fish that has seen this before
  const fish = new THREE.Group();
  const fb = solid(new THREE.SphereGeometry(0.17, 20, 14), '#ffa23a', 0.014); fb.scale.set(1.25, 0.8, 0.45); fish.add(fb);
  const tail = solid(new THREE.ConeGeometry(0.11, 0.16, 4), '#ff7d2a', 0.012); tail.rotation.z = -Math.PI / 2; tail.scale.z = 0.35; fish.add(at(tail, -0.26, 0, 0));
  fish.add(at(ball(0.045, '#ffffff', 2, 0.008), 0.11, 0.035, 0.065), at(ball(0.022, '#1d1b2e', 2, 0), 0.125, 0.035, 0.105));
  lake.add(fish);

  // bubbles, splash drops
  const NB = 70, bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), basic('#d8f3ff', 0.75), NB); bub.frustumCulled = false; bub.renderOrder = 22; lake.add(bub);
  const ND = 60, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), basic('#e4f7ff', 0.95), ND); drops.frustumCulled = false; drops.renderOrder = 23; lake.add(drops);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();

  // ---- overlay
  const app = document.getElementById('app'), ov = document.createElement('div');
  ov.className = 'ov'; ov.innerHTML = '<div class="tint"></div><div class="flash"></div><svg class="lines"></svg><div class="ring"></div><div class="hook"></div>'; app.appendChild(ov);
  const [svg, h1, flash, ring, tint] = ['svg', '.hook', '.flash', '.ring', '.tint'].map((q) => ov.querySelector(q));
  if (cfg.clean) ov.style.display = 'none';
  const HOOKS = [
    {a: 0, b: B.brought, html: "I'M IN A<br>SINKING CAR.<br><span class=\"hot\">AGAIN.</span>", f: 0},
    {a: B.brought, b: B.hit, html: 'THIS TIME, I BROUGHT<br><span class="hot">THE HAMMER.</span>', f: 1},
    {a: B.bounce, b: B.lam, html: 'IT JUST<br><span class="hot">BOUNCED.</span>', f: 1},
    {a: B.lam, b: B.aaa, html: 'MY WINDOW IS<br><span class="hot">LAMINATED.</span>', f: 1},
    {a: B.aaa, b: B.all, html: 'AAA TESTED<br><span class="hot">6 ESCAPE TOOLS.</span>', f: 1},
    {a: B.all, b: B.back, html: 'ALL 6 <span class="bad">FAILED</span><br>ON THIS GLASS.', f: 1},
    {a: B.back, b: B.shatter - 0.7, html: 'BACK WINDOWS<br>MAY BE <span class="good">TEMPERED.</span>', f: 1},
    {a: B.shatter - 0.7, b: B.how, html: 'THAT GLASS<br><span class="good">CAN SHATTER.</span>', f: 1},
    {a: B.how, b: B.printed, html: 'HOW DO<br><span class="hot">YOU KNOW?</span>', f: 1},
    {a: B.printed, b: B.drive, html: "IT'S PRINTED IN<br><span class=\"hot\">THE CORNER.</span>", f: 1},
    {a: B.drive, b: B.lake, html: 'CHECK YOURS<br><span class="good">IN THE DRIVEWAY.</span>', f: 1},
    {a: B.lake, b: B.rise + 0.12, html: 'NOT AT THE BOTTOM<br><span class="bad">OF A LAKE.</span>', f: 1},
    {a: B.rise + 0.12, b: 99, html: "I'M IN A<br>SINKING CAR.<br><span class=\"hot\">AGAIN.</span>", f: 0},
  ];
  const inCar = (g, x, y, z) => () => g.localToWorld(new THREE.Vector3(x, y, z)).toArray();
  const LBL = [
    {a: B.sheets, b: B.aaa - 0.15, html: 'GLASS', anchor: () => LAYERS[2].localToWorld(new THREE.Vector3(-0.55, 1.1, 0)).toArray(), box: [60, 1270]},
    {a: B.plastic, b: B.aaa - 0.15, cls: 'hotl', html: 'PLASTIC<small>holds it together</small>', anchor: () => LAYERS[1].localToWorld(new THREE.Vector3(0.1, 1.06, 0)).toArray(), box: [350, 1420]},
    {a: B.sheets + 0.25, b: B.aaa - 0.15, html: 'GLASS', anchor: () => LAYERS[0].localToWorld(new THREE.Vector3(0.82, 1.06, 0)).toArray(), box: [800, 1270]},
    {a: B.back + 0.25, b: B.shatter + 0.75, html: 'YOUR CAR', anchor: inCar(yours.g, -1.1, 0.62, 0.75), box: [560, 1500]},
    {a: B.printed + 0.35, b: B.drive - 0.1, cls: 'bad xl', html: 'LAMINATED<small>tools can\u2019t get through</small>', anchor: null, box: [36, 1330]},
    {a: B.corner + 0.45, b: B.drive - 0.1, cls: 'good xl', html: 'TEMPERED<small>your best way out</small>', anchor: null, box: [600, 1330]},
  ].map((l) => { const el = document.createElement('div'); el.className = `lbl ${l.cls || ''}`; el.innerHTML = l.html; ov.appendChild(el); return {...l, el}; });
  const proj = (p) => { const v = new THREE.Vector3(...p).project(camera); return {x: (-v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight}; };
  const look = (px, py, pz, tx, ty, tz, fov = 38) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); };

  const render = (t) => {
    const shot = shotOf(t), wet = shot === 'window' || shot === 'glass' || shot === 'deep', cy = carY(t);
    lake.visible = wet; yard.visible = !wet;
    const hitT = t - B.hit, failT = t - B.failed, brk = t - B.shatter;
    const thump = (u, k = 9) => (u > 0 ? Math.exp(-u * k) * Math.sin(u * 70) : 0);

    if (wet) {
      car.g.position.y = cy;
      car.g.rotation.z = shot === 'deep' ? lerp(-0.02, -0.075, easeInOutCubic((t - B.rise) / (TL.duration - B.rise))) : -0.075 + 0.012 * Math.sin(t * 1.7) * smooth(t / 1);
      const wt = shot === 'deep' ? t - TL.duration : t; front(wt); foam(wt); foam2(wt);
      const lvl = shot === 'deep' ? lerp(cy + 1.95, cy + 1.07, sm(t, B.rise, 0.45)) : cy + 1.07 + 0.05 * sm(t, B.lam, 5);
      inner(wt * 1.3, lvl, -0.95, 0.98); innerFoam(wt * 1.3, lvl, -0.95, 0.98);
      weeds.forEach((w, i) => { w.visible = shot === 'deep'; w.rotation.z = 0.16 * Math.sin(t * 1.6 + i); }); bed.visible = shot === 'deep';
      waterMats.front.opacity = shot === 'deep' ? lerp(0.2, 0.34, sm(t, B.rise + 0.1, 0.3)) : 0.34; waterMats.inner.opacity = shot === 'deep' ? lerp(0.14, 0.5, sm(t, B.rise, 0.4)) : 0.5; waterMats.foam.opacity = shot === 'deep' ? 0.9 * sm(t, B.rise + 0.1, 0.15) : 0.9;
    }

    if (shot === 'window' || shot === 'deep') {
      const dy = shot === 'deep' ? cy + 1.12 : 0, s = 0.03 * thump(hitT), push = shot === 'window' ? sm(t, B.bounce, 1.6) * 0.35 : 0;
      look(0.45 + s, 0.5 + s + dy, 5.25 - push, 0.06, 0.3 + dy + s, 0);
    } else if (shot === 'glass') {
      const k = easeInOutCubic((t - B.lam) / 1.1), j = easeInOutCubic((t - B.aaa + 0.2) / 0.9), s = 0.04 * thump(failT);
      look(lerp(1.4, 3.1, k) + 0.1 * j + s, lerp(0.7, 1.15, k) + s, lerp(4.9, 4.6, k) + 0.25 * j, lerp(0.1, 0.18, k) - 0.12 * j, 0.33 + s, lerp(0.3, 1.0, k) + 0.12 * j, 38);
    } else if (shot === 'smash') {
      const k = sm(t, B.back, 2.6), s = 0.03 * thump(brk);
      look(DX - 1.66 + s, 1.5 + s, lerp(6.1, 5.55, k), DX - 1.69, 1.42 + s, 0.7);
    } else if (shot === 'label') {
      const k = easeInOutCubic((t - B.how - 0.1) / 0.8);
      look(DX - 0.25, 1.4, lerp(4.3, 2.75, k), DX + lerp(-0.1, -0.3, k), lerp(1.4, 1.19, k), 0.7);
    } else look(DX - 0.5, 1.5, 7.6 - 0.25 * sm(t, B.drive, 1.5), DX - 0.5, 1.42, 0);

    // ---- Gabriel in the car
    if (wet) {
      gab.mesh.position.set(-0.13, 0.275, 0.3); gab.mesh.rotation.y = 0;
      
      const base = {crop: 'bust', time: t, blink: 0};
      const hold = (sw, extra = {}) => ({...base, view: 45, hold: 'hammer', target: [122 + 30 * sw, 74 + 12 * sw], propAngle: 14 + (sw < 0 ? 46 : 14) * sw, ...extra});
      if (shot === 'window') {
        if (t < B.brought) gab.draw(hold(0.06 * Math.sin(t * 13), {...talk(t, ex('panic')), gx: -0.55, gy: 0.05, tilt: 2 * Math.sin(t * 5)}));
        else if (t < B.hit + 0.05) {
          const sw = keyed([[B.brought, 0], [B.brought + 0.25, 0.1], [B.hit - 0.4, 0.05], [B.hit - 0.12, -1.15], [B.hit, 1]], t, t < B.hit - 0.12 ? undefined : linear);
          gab.draw(hold(sw, {...talk(t, ex('panic', 'mad', sm(t, B.brought, 0.25))), gx: 0.6, tilt: -6 * sw}));
        } else {
          // the hammer comes back and gets him on the forehead
          const r = clamp01((t - B.hit - 0.05) / 0.16), bonk = t - B.hit - 0.21, rest = sm(t, B.bounce + 0.1, 0.4);
          const k = r * (1 - rest);
          const pose = bonk < 0 ? ex('mad', 'panic', r) : ex('sneeze', 'doubt', rest);
          gab.draw({...base, view: 45, headView: lerp(45, 12, rest), hold: 'hammer', target: [lerp(152, 100, r) + 22 * rest, lerp(86, 52, r) + 82 * rest], propAngle: lerp(28, -52, r) + 88 * rest, ...talk(t, pose), gx: 0, gy: 0, tilt: 12 * k + (bonk > 0 ? 6 * Math.exp(-bonk * 5) * Math.sin(bonk * 30) : 0), blink: rest >= 1 ? inOut(t, B.bounce + 1.0, B.bounce + 1.1, 0.07) : 0},
            bonk > 0 && bonk < 0.3 ? star(22, -46, 0.75 + 0.6 * clamp01(bonk / 0.1)) : '');
        }
      } else if (shot === 'glass') {
        gab.mesh.rotation.y = 0.38;
        const k = sm(t, B.all + 0.1, 0.2), after = sm(t, B.failed + 0.35, 0.35);
        const p = t < B.aaa ? ex('doubt') : t < B.failed + 0.35 ? ex('doubt', 'panic', sm(t, B.aaa + 0.3, 0.3)) : ex('panic', 'sad', after);
        gab.draw({...base, view: -30, ...talk(t, p), gx: t < B.failed ? 0.6 : lerp(0.6, 0, after), gy: 0.1, tilt: (p.tilt || 0) - 5 * k * (1 - after), blink: inOut(t, 8.9, 8.98, 0.06) + inOut(t, 13.6, 13.68, 0.06)});
      } else {
        const up = t > B.rise + 0.12;
        if (up) gab.draw(hold(0.06 * Math.sin((t - TL.duration) * 13), {...ex('panic'), gx: -0.55, gy: 0.05, tilt: 2 * Math.sin((t - TL.duration) * 5)}));
        else { const f = 1.5 * Math.sin(t * 2.4); gab.draw({...base, view: -38, ...ex('blank', 'panic', 0.45), smile: -0.4, jaw: 0, width: 15, gx: 0.8, gy: 0.85, tilt: -9 + f, bounce: 0.1 + 0.05 * Math.sin(t * 3), hair: 4 * Math.sin(t * 2.2), whisk: 5 * Math.sin(t * 2.8), blink: inOut(t, B.lake + 0.8, B.lake + 0.88, 0.06)}); }
      }
    }

    // ---- glass pulled apart, then the six tools
    const open = shot === 'glass' ? easeInOutCubic((t - B.sheets + 0.45) / 0.8) * (1 - easeInOutCubic((t - B.aaa + 0.35) / 0.4)) : 0;
    LAYERS.forEach((g, i) => { g.visible = open > 0.01; g.position.z = 0.72 + 0.004 * i + open * 0.36 * i; });
    car.front.visible = open <= 0.01;
    crack.visible = hitT >= 0 && shot !== 'deep' && open <= 0.01; crack.scale.setScalar(0.5 + 0.5 * clamp01(hitT / 0.1));
    tools.forEach(({g, c, home}, i) => {
      g.visible = shot === 'glass' && t > B.aaa + 0.35 + i * 0.13;
      c.visible = shot === 'glass' && failT > 0;
      if (!g.visible) return;
      const p = pop(t, B.aaa + 0.35 + i * 0.13, 0.35), z = keyed([[B.all, 1.2], [B.failed - 0.12, 1.42], [B.failed, 0.9], [B.failed + 0.12, 1.2]], t, t < B.failed - 0.12 ? undefined : linear);
      const u = Math.max(0, failT - 0.05), fall = 4.2 * u * u - (0.9 + hash(i) * 0.6) * u;
      g.position.set(home[0] + 0.25 * (hash(i * 3) - 0.5) * u, home[1] + 0.02 * Math.sin(t * 4 + i) - fall, z + 0.5 * u);
      g.rotation.set(u * (5 + hash(i) * 4), 0, u * 3 * (hash(i * 7) - 0.5)); g.scale.setScalar(1.05 * p);
      if (g.position.y + cy < -1.6) g.visible = false;
    });

    // ---- driveway
    if (!wet) {
      const inside = shot === 'label';
      gab2.mesh.renderOrder = inside ? 7 : 0; sh.visible = !inside;
      yours.handles.forEach((h) => { h.visible = !inside; }); yours.rear.visible = shot === 'smash' && brk < 0; patch.visible = shot === 'yard';
      if (shot === 'smash') {
        gab2.mesh.scale.setScalar(1.08); gab2.mesh.position.set(-2.12, -0.1, 1.35);
        const reach = sm(t, B.tempered, 0.35), click = brk > -0.06 ? 1 : 0, oops = sm(t, B.shatter + 0.12, 0.18);
        const tx = lerp(70, 118, reach) - 20 * oops, ty = lerp(190, 42, reach) + 40 * oops;
        const p = brk < 0 ? ex('cool', 'mad', reach * 0.6) : ex('panic', 'panic');
        gab2.draw({view: 45, headView: brk > 0.35 ? lerp(45, 0, sm(t, B.shatter + 0.35, 0.2)) : 45, ...p, time: t, ...talk(t, p), target: [tx, ty], gx: brk < 0 ? 0.5 : lerp(0.5, 0, sm(t, B.shatter + 0.35, 0.15)), right: [lerp(8, 60, oops), lerp(0, 70, oops), oops > 0.5 ? 'open' : 'fist'], bob: 14 * oops * Math.exp(-Math.max(0, brk - 0.12) * 4)}, punch(tx + 8, ty, click));
      } else if (inside) {
        gab2.mesh.scale.setScalar(0.94); gab2.mesh.position.set(-0.02, 0.275, 0.3);
        gab2.draw({crop: 'bust', view: -30, ...talk(t, ex('blank', 'smile', sm(t, B.corner, 0.3) * 0.5)), time: t, gx: 0.8, gy: 0.85, tilt: -8, blink: inOut(t, 18.3, 18.38, 0.06)});
      } else {
        gab2.mesh.scale.setScalar(1.08); gab2.mesh.position.set(0.02, -0.1, 1.35);
        gab2.draw({view: 0, ...talk(t, ex('smile')), time: t, right: [32, 117, 'peace'], tilt: 4 * Math.sin((t - B.drive) * 3), blink: inOut(t, 21.9, 21.98, 0.06)});
      }
      sh.position.set(gab2.mesh.position.x, -0.09, 1.38);
      shards.visible = shardInk.visible = shot === 'smash' && brk >= 0;
      if (shards.visible) {
        for (let i = 0; i < NC; i++) {
          const fx = hash(i * 1.7), fy = hash(i * 2.9), y0 = 1.0 + fy * 0.9, x0 = lerp(-1.9 + 0.2 * fy, -0.86, fx), r = Math.hypot(x0 + 1.75, y0 - 1.25), u = Math.max(0, brk - r * 0.09);
          const vx = (x0 + 1.4) * 0.7, vz = 0.25 + hash(i * 5) * 1.1, floor = -0.07;
          let y = y0 + (0.4 * hash(i * 6)) * u - 4.9 * u * u;
          const land = y < floor; if (land) y = floor;
          const ul = land ? Math.min(u, 0.62) : u;
          P.set(x0 + vx * ul, y, 0.72 + vz * ul); E.set(ul * 6 * hash(i), ul * 5, ul * 9 * (hash(i * 8) - 0.5));
          const z = 0.026 + hash(i * 9) * 0.03;
          M.compose(P, Q.setFromEuler(E), S.setScalar(z)); shards.setMatrixAt(i, M);
          P.z -= 0.012; M.compose(P, Q, S); shardInk.setMatrixAt(i, M);
        }
        shards.instanceMatrix.needsUpdate = shardInk.instanceMatrix.needsUpdate = true;
      }
    }

    // ---- bubbles, drops, fish
    if (wet) {
      const low = shot === 'deep' && t < B.rise + 0.25, y0 = low ? BED + 0.1 : -1.7, y1 = low ? -0.9 : -0.05, tt = shot === 'deep' ? t - TL.duration : t;
      for (let i = 0; i < NB; i++) {
        const u = (((hash(i * 3.7) + tt * (0.16 + hash(i) * 0.2)) % 1) + 1) % 1, r = (0.012 + hash(i * 9) * 0.026) * Math.min(1, u * 6);
        M.compose(P.set(lerp(-1.6, 1.9, hash(i * 5.3)) + 0.03 * Math.sin(tt * 4 + i), lerp(y0, y1, u), 1.5), Q.identity(), S.setScalar(r)); bub.setMatrixAt(i, M);
      }
      bub.instanceMatrix.needsUpdate = true;
      const u0 = failT - 0.42; // the tools reach the water
      drops.visible = shot === 'glass' && u0 > 0 && u0 < 1;
      if (drops.visible) { for (let i = 0; i < ND; i++) { const a = hash(i * 2) * 6.28, v = 0.3 + hash(i * 3) * 0.8; P.set(-0.45 + (i % 3) * 0.45 + Math.cos(a) * v * u0 * 0.6, (1.4 + hash(i * 5) * 1.5) * u0 - 4.9 * u0 * u0, 1.55 + Math.sin(a) * v * u0 * 0.4); M.compose(P, Q.identity(), S.setScalar(P.y < 0 ? 0 : 0.014 + hash(i * 7) * 0.022)); drops.setMatrixAt(i, M); } drops.instanceMatrix.needsUpdate = true; }
      fish.visible = shot === 'deep';
      const fk = clamp01((t - B.lake) / 0.95); fish.position.set(lerp(1.2, 0.5, easeInOutCubic(fk)), DOWN + 1.52 + 0.03 * Math.sin(t * 5), 1.15); fish.rotation.y = 0.14 * Math.sin(t * 16); fish.scale.set(-0.72, 0.72, 0.72);
    }

    sun.target.position.set(wet ? 0 : DX, wet ? cy + 1.1 : 0.8, 0); sun.position.copy(sun.target.position).add(P.set(-3, 7, 6));
    renderer.render(scene, camera);
    if (cfg.clean) return {};

    // ---- overlay
    tint.style.opacity = shot === 'deep' ? 1 - sm(t, B.rise + 0.1, 0.3) : 0;
    flash.style.opacity = Math.max(hitT >= 0 ? 0.45 * Math.exp(-hitT * 16) : 0, failT >= 0 && shot === 'glass' ? 0.4 * Math.exp(-failT * 14) : 0, brk >= 0 && shot === 'smash' ? 0.5 * Math.exp(-brk * 14) : 0);
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (hk) {
      if (h1.dataset.k !== hk.html) { h1.innerHTML = hk.html; h1.dataset.k = hk.html; }
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${hk.f ? 0.8 + 0.2 * pop(t, hk.a) : 1})`;
    } else h1.style.opacity = 0;
    const ringOn = shot === 'label' ? inOut(t, B.printed + 0.1, B.drive - 0.1, 0.12) : shot === 'deep' ? inOut(t, B.lake + 0.35, B.rise - 0.05, 0.12) : 0;
    ring.style.opacity = ringOn;
    if (ringOn > 0) {
      const g = shot === 'deep' ? car.g : yours.g, q = proj(inCar(g, -0.485, 1.09, 0.72)()), s = shot === 'deep' ? 1.35 : 2.75;
      ring.style.transform = `translate(${q.x}px, ${q.y}px) scale(${s * (1 + 0.05 * Math.sin(t * 8))}, ${s * 0.62 * (1 + 0.05 * Math.sin(t * 8))})`;
    }
    let lines = '';
    LBL.forEach((l) => {
      const kk = inOut(t, l.a, l.b, 0.12);
      l.el.style.opacity = kk;
      if (kk <= 0.001) return;
      const p = pop(t, l.a, 0.3), w = l.el.offsetWidth, h = l.el.offsetHeight, bx0 = innerWidth - l.box[0] - w;
      l.el.style.transform = `translate(${bx0}px, ${l.box[1]}px) scale(${0.7 + 0.3 * p})`;
      if (!l.anchor) return;
      const a = proj(l.anchor()), bx = Math.max(bx0 + 20, Math.min(bx0 + w - 20, a.x)), by = a.y < l.box[1] ? l.box[1] : l.box[1] + h;
      lines += `<line x1="${bx}" y1="${by}" x2="${a.x}" y2="${a.y}" opacity="${kk}"/><circle cx="${a.x}" cy="${a.y}" r="${12 * p}" opacity="${kk}"/>`;
    });
    svg.innerHTML = lines;
    return {};
  };
  const resize = () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize();
  return {render, resize};
});
