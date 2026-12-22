import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, keyed, lerp, smooth} from '../kit/util.js';
import {createGabriel} from '../../personagem/gabriel/textura.js';
import {createChar} from '../franklin/stick.js';
import {basic, casts, ex, lambert, makeCar, pathOf, plane, talker} from '../gabriel/kit.js';
import {at, box, cyl, sky, sign, solid} from '../loteria/world.js';
import TL from './timeline.json';
import MOUTH from './boca.json';

// "I'm rolling backward. At a red light." Gabriel, episode 2: vection. The opening plays the trick on the viewer: the bus
// fills the background and slides forward, so his car seems to roll back. At the end the whole street slides (he really is
// rolling) until the same bus fills the frame again: last frame = frame 0.
// World: 1 unit = 1 m, the car stays at the origin with its nose at +x, the camera on +z, the bus lane and the kerb on -z.
// The street moves instead (street.position.x). The canvas is mirrored so he sits on the left, as in a US car: text in the
// scene has scale.x = -1, proj() is mirrored. render(t) is pure.

const B = TL.beats, DUR = TL.duration;
const DEFAULTS = {duration: DUR, fps: 30, hud: {enabled: false, title: 'rolling', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const talk = talker(MOUTH, DUR);
const shotOf = (t) => (t < B.slam ? 'window' : t < B.still ? 'pedal' : t < B.never ? 'window' : t < B.eyes ? 'wide' : t < B.fix ? 'head' : 'look');
const earShot = (t) => t >= B.ear && t < B.won; // close-up of the ear
const BL = 11.5, F0 = 1.9, V = 1.2, PX = -60; // bus length, its front at t = 0, its speed; where the footwell set is
// how far his car has really rolled at the end: speed ramps 0 -> 2, back to V so the loop keeps its pace
const ROLL = [[B.roll, 0], [B.wait + 0.1, 0.8], [B.wait + 1.0, 2.1], [DUR - 0.4, 2.1], [DUR, V]];
const rolled = (t) => { let s = 0; for (let i = 1; i < ROLL.length; i++) { const [a, va] = ROLL[i - 1], [b, vb] = ROLL[i]; if (t <= a) break; const u = Math.min(t, b), v = va + ((vb - va) * (u - a)) / (b - a); s += ((va + v) / 2) * (u - a); } return s; };
const TOTAL = rolled(DUR);
// front of the bus on screen (street offset included)
const busX = (t) => {
  if (t < B.eyes) return F0 + V * t + 0.45 * Math.max(0, t - B.never) ** 2;
  if (t < B.fix) return 1.5 + 0.8 * (t - B.eyes);
  if (t < B.roll) return 10.0 + 2.4 * (t - 19.3);
  return F0 - TOTAL + rolled(t);
};

const P0 = new THREE.Vector3();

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
  Object.assign(sun.shadow.camera, {left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40});
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const mirrored = (s) => { s.mesh.scale.x = -1; s.mesh.material.transparent = true; return s.mesh; };
  const words = (text, w, h, px, font, color = '#ffffff') => mirrored(sign(w, h, px, Math.round((px * h) / w), (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font; c.fillText(text, W / 2, H / 2); }));

  // ---- street: road, kerb, shops, trees, lights. It slides as one piece when he really rolls.
  const street = new THREE.Group(); scene.add(street);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(160, 40), lambert('#6b7183')); road.rotation.x = -Math.PI / 2; road.receiveShadow = true; scene.add(at(road, 0, -0.12, 8));
  for (let i = -9; i < 2; i++) { const d = plane(1.5, 0.12, basic('#f4f1e4')); d.rotation.x = -Math.PI / 2; street.add(at(d, i * 2.9 - 1.2, -0.11, -1.2)); }
  for (let i = 0; i < 7; i++) { const d = plane(1.7, 0.5, basic('#f4f1e4')); d.rotation.x = -Math.PI / 2; street.add(at(d, 4.6, -0.11, 2.8 - i * 1.0)); }
  const stop = plane(0.32, 6.4, basic('#f4f1e4')); stop.rotation.x = -Math.PI / 2; street.add(at(stop, 3.25, -0.11, -0.4));
  const walk = new THREE.Mesh(new THREE.BoxGeometry(160, 0.16, 5), lambert('#d5d0c6')); walk.receiveShadow = true; scene.add(at(walk, 0, -0.06, -6.7));
  scene.add(at(new THREE.Mesh(new THREE.BoxGeometry(160, 0.2, 0.18), lambert('#a7a398')), 0, -0.03, -4.2));
  const SHOPS = [['#f0b04a', '#d64545', 'COFFEE'], ['#8fc7b8', '#2f6f8f', 'BOOKS'], ['#e98a6f', '#3f8f6a', 'TACOS'], ['#b9a4dc', '#7a4fa0', 'RECORDS'], ['#f2d27a', '#c96a2e', 'BAKERY'], ['#9cc3e6', '#2f5f9a', 'BIKES']];
  for (let i = -3; i < 4; i++) {
    const [wall, awn, name] = SHOPS[(i + 6) % 6], x = i * 4.6 + 0.6, h = 6.2 + hash(i + 20) * 2.4;
    const g = new THREE.Group();
    g.add(at(box(4.5, h, 1, wall, 0.03), 0, h / 2, 0), at(box(3.7, 1.9, 0.1, '#bfe3f2', 0.03), 0, 1.35, 0.5));
    const a = solid(new THREE.BoxGeometry(4.1, 0.12, 1.1), awn, 0.025); a.rotation.x = 0.42; g.add(at(a, 0, 2.62, 0.95));
    g.add(at(box(3.4, 0.72, 0.1, awn, 0.025), 0, 3.45, 0.54), at(words(name, 3.2, 0.66, 640, '900 104px Inter'), 0, 3.45, 0.62));
    for (const k of [-1.2, 0, 1.2]) for (let j = 0; j < 2; j++) if (4.9 + j * 1.6 < h - 0.4) g.add(at(box(0.75, 1.05, 0.08, '#dcefff', 0.025), k, 4.9 + j * 1.6, 0.52));
    street.add(at(g, x, 0, -9.4));
  }
  const oak = (s = 1) => {
    const g = new THREE.Group();
    g.add(at(cyl(0.12, 0.17, 2.5, '#7a5230', 10, 0.03), 0, 1.25, 0));
    for (const [x, y, z, r] of [[0, 3.35, 0, 0.92], [-0.62, 2.95, 0.1, 0.62], [0.64, 2.98, 0.12, 0.64], [0.1, 3.95, 0, 0.6]]) g.add(at(solid(new THREE.IcosahedronGeometry(r, 2), y > 3.6 ? '#5cc06c' : '#49ad5c', 0.03), x, y, z));
    g.add(at(box(1.0, 0.22, 1.0, '#8a5a44', 0.025), 0, 0.06, 0)); g.scale.setScalar(s); return g;
  };
  const TREE = [0.2, -5.4];
  const hero = oak(1); street.add(at(hero, TREE[0], 0, TREE[1]));
  for (const x of [-12.4, -8.3, 8.6]) street.add(at(oak(0.95), x, 0, -5.4));
  // signals: a red left arrow for his lane, green for the bus lane
  const mast = new THREE.Group();
  mast.add(at(cyl(0.09, 0.12, 6.4, '#4a5164', 12, 0.025), 0, 3.2, -4.9));
  const arm = cyl(0.06, 0.08, 6.4, '#4a5164', 10, 0.022); arm.rotation.x = Math.PI / 2; mast.add(at(arm, 0, 6.2, -1.8));
  const signal = (on) => {
    const g = new THREE.Group(); g.add(box(0.62, 1.7, 0.4, '#f2b134', 0.03));
    [['#ff3b2e', '#5e1f1a'], ['#ffd23f', '#5d4c1a'], ['#3fe07a', '#1c4a30']].forEach(([lit, off], i) => {
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), basic(i === on ? lit : off)); g.add(at(l, 0, 0.52 - i * 0.52, 0.215));
      if (i === on) { const h = new THREE.Mesh(new THREE.CircleGeometry(0.38, 24), basic(lit, 0.3)); h.renderOrder = 3; g.add(at(h, 0, 0.52 - i * 0.52, 0.22)); }
    });
    g.rotation.y = -0.25; return g;
  };
  mast.add(at(signal(0), -0.62, 5.15, 0.4), at(signal(2), 0.35, 5.25, -2.7));
  street.add(at(mast, 2.95, 0, 0));
  casts(street);

  // ---- the bus: side wall with holes, passengers behind them. Origin at its front bumper, on the road.
  const bus = new THREE.Group(); scene.add(bus);
  const BLUE = '#2f78d0', WX = [...Array(6)].map((_, i) => -2.95 - i * 1.42), SILL = 2.2, HEAD = 3.18;
  const wall = pathOf(new THREE.Shape(), [[0, 0.35], [0.02, 1.7], [-0.2, 4.3], [-0.45, 4.45], [-BL, 4.45], [-BL, 0.35]]);
  const hole = (x0, x1) => pathOf(new THREE.Path(), [[x0, SILL], [x1, SILL], [x1, HEAD], [x0, HEAD]]);
  const drv = pathOf(new THREE.Path(), [[-1.25, 1.75], [-0.12, 1.75], [-0.27, HEAD], [-1.25, HEAD]]);
  wall.holes.push(drv, ...WX.map((x) => hole(x - 0.6, x + 0.6)));
  bus.add(at(solid(new THREE.ExtrudeGeometry(wall, {depth: 0.08, bevelEnabled: false}), BLUE, 0.03), 0, 0, -1.72));
  bus.add(at(box(BL - 0.5, 4.0, 0.1, '#33405e', 0), -BL / 2 - 0.2, 2.4, -3.2), at(box(BL - 0.3, 0.12, 2.2, BLUE, 0.03), -BL / 2 - 0.2, 4.5, -2.75), at(box(BL - 0.1, 0.1, 1.6, '#2b3146', 0), -BL / 2, 0.42, -2.6), at(box(0.1, 3.0, 2.0, '#2b5fa8', 0.02), -0.12, 1.9, -2.75), at(box(0.1, 4.0, 2.0, '#2b5fa8', 0.02), -BL + 0.05, 2.4, -2.75));
  bus.add(at(plane(BL - 0.1, 0.16, basic('#f4ead2')), -BL / 2, 4.12, -1.63), at(plane(BL - 0.1, 0.1, basic('#ffb23f')), -BL / 2, 0.72, -1.63), at(plane(BL - 0.1, 0.05, basic('#1f55a0')), -BL / 2, 2.05, -1.63));
  // the advert on its side: a wink at the sinking-car episode
  for (const x of [-3.0, -8.2]) {
    bus.add(at(plane(3.5, 0.98, basic('#1d3b6b')), x, 1.42, -1.632), at(plane(3.38, 0.86, basic('#ffe9b8')), x, 1.42, -1.63));
    bus.add(at(words('LAKE TOURS', 2.3, 0.5, 760, '900 124px Inter', '#1d3b6b'), x + 0.42, 1.42, -1.625));
    const f = new THREE.Group(), body = new THREE.Mesh(new THREE.CircleGeometry(0.24, 28), basic('#ff8a2b')); body.scale.y = 0.66; f.add(body);
    f.add(at(new THREE.Mesh(new THREE.CircleGeometry(0.16, 3), basic('#ff8a2b')), -0.3, 0, 0), at(new THREE.Mesh(new THREE.CircleGeometry(0.055, 14), basic('#ffffff')), 0.11, 0.04, 0.003), at(new THREE.Mesh(new THREE.CircleGeometry(0.028, 12), basic('#1d1b2e')), 0.12, 0.04, 0.006)); bus.add(at(f, x - 1.25, 1.42, -1.62));
  }
  const wheels = [-1.9, -8.9].map((x) => { const g = new THREE.Group(); const w = cyl(0.52, 0.52, 0.3, '#1d2233', 28, 0.025); w.rotation.x = Math.PI / 2; g.add(w); const r = cyl(0.27, 0.27, 0.03, '#e9edf5', 18, 0.01); r.rotation.x = Math.PI / 2; g.add(at(r, 0, 0, 0.17)); for (let i = 0; i < 3; i++) { const s = plane(0.48, 0.07, basic('#5b6478')); s.rotation.z = (i * Math.PI) / 3; g.add(at(s, 0, 0, 0.19)); } bus.add(at(g, x, 0.4, -1.55)); return g; });
  for (const x of [-1.9, -8.9]) { const a = new THREE.Mesh(new THREE.CircleGeometry(0.66, 28, 0, Math.PI), basic('#1d2233')); bus.add(at(a, x, 0.36, -1.625)); }
  casts(bus);
  const winGlass = [...WX.map((x) => [x - 0.6, x + 0.6, SILL])].map(([a, b, s]) => { const m = plane(b - a, HEAD - s, basic('#cfeaff', 0.16)); m.renderOrder = 3; return at(m, (a + b) / 2, (s + HEAD) / 2, -1.66); });
  bus.add(...winGlass);
  // passengers, all looking down at him; the driver too
  const RIDERS = [['gran', 'bored', 1.42], ['hoodie', 'neutral', 1.42], ['kid3', 'grin', 1.28], ['suit', 'smug', 1.46], ['cowboy', 'bored', 1.42], ['lady', 'shock', 1.4]];
  const riders = RIDERS.map(([look, expr, s], i) => { const c = createChar(THREE, look); c.mesh.scale.setScalar(s); c.mesh.renderOrder = 2; bus.add(at(c.mesh, WX[i], 3.0 - s * 1.62, -1.95)); return {c, expr, last: ''}; });
  const busman = createChar(THREE, 'guard'); busman.mesh.scale.setScalar(1.42); busman.mesh.renderOrder = 2; bus.add(at(busman.mesh, -0.72, 0.52, -1.95)); busman.draw({expr: 'bored', armL: [70, 60], armR: [70, 60], lookX: -0.2, lookY: 1});

  // ---- his car and Gabriel
  const car = makeCar(); scene.add(car.g);
  const gab = createGabriel(THREE, 2.6);
  gab.mesh.renderOrder = 7; gab.mesh.scale.setScalar(0.94); car.g.add(at(gab.mesh, -0.06, 0.275, 0.3));

  // ---- footwell, far away: his sneaker on the brake
  const foot = new THREE.Group(); scene.add(at(foot, PX, 0, 0));
  foot.add(at(box(14, 0.2, 12, '#566080', 0), 0, -0.1, 0), at(box(14, 9, 0.2, '#465070', 0), 0, 3.3, -1.6), at(box(0.2, 9, 14, '#3c4562', 0), -3.2, 3.3, 0), at(box(14, 1.1, 1.2, '#56608a', 0.03), 0, 5.2, -0.95));
  for (let i = 0; i < 6; i++) foot.add(at(box(14, 0.05, 0.12, '#667196', 0), 0, 0.02, -0.9 + i * 0.6));
  const pedal = (x, w, h, y) => { const g = new THREE.Group(); g.add(at(box(0.16, 2.8, 0.14, '#8a93aa', 0.03), 0, -1.4, -0.12), at(box(w, h, 0.2, '#1d2233', 0.045), 0, -2.75, 0.05)); for (let i = -1; i <= 1; i++) g.add(at(box(w * 0.78, 0.08, 0.06, '#aeb8cf', 0), 0, -2.75 + i * h * 0.26, 0.17)); foot.add(at(g, x, y, -0.9)); return g; };
  const brakeP = pedal(0.62, 1.25, 0.85, 4.05); pedal(-0.98, 0.62, 1.15, 4.05);
  const shoe = new THREE.Group();
  const soleS = new THREE.Shape(); soleS.absellipse(0, 0, 0.36, 0.82, 0, Math.PI * 2);
  const slab = (d, c, sx, y) => { const e = new THREE.ExtrudeGeometry(soleS, {depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2}); e.rotateX(-Math.PI / 2); const m = solid(e, c, 0.035); m.scale.set(sx, 1, 1); return at(m, 0, y, 0); };
  shoe.add(slab(0.12, '#ffcf54', 1, 0), slab(0.3, '#fff9e9', 0.95, 0.15));
  const toe = solid(new THREE.SphereGeometry(0.34, 20, 14), '#fff9e9', 0.035); toe.scale.set(0.98, 0.72, 1.15); shoe.add(at(toe, 0, 0.42, -0.36));
  shoe.add(at(cyl(0.3, 0.33, 0.5, '#fff9e9', 18, 0.035), 0, 0.58, 0.34), at(box(0.62, 0.3, 0.34, '#9955aa', 0.03), 0, 0.36, 0.62));
  for (let i = 0; i < 3; i++) shoe.add(at(box(0.34, 0.05, 0.06, '#241a2c', 0), 0, 0.7 + i * 0.035, -0.22 + i * 0.16));
  const leg = new THREE.Group(); leg.add(at(cyl(0.42, 0.42, 0.3, '#7081a3', 18, 0.035), 0, 0.3, 0), at(cyl(0.44, 0.37, 5.5, '#39496c', 18, 0.035), 0, 3.1, 0)); shoe.add(at(leg, 0, 0.68, 0.36)); shoe.scale.setScalar(0.92);
  foot.add(shoe); casts(foot);

  // ---- overlay
  const app = document.getElementById('app'), ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="flash"></div><svg class="lines"></svg><div class="ring"></div>
<svg class="art brain" width="300" height="250" viewBox="-150 -130 300 250"><path d="M-6 88 C-70 104 -128 74 -124 26 C-148 -8 -122 -54 -84 -58 C-66 -100 -10 -104 4 -78 C24 -106 84 -96 92 -56 C130 -46 146 2 122 30 C122 74 66 104 6 88 Z" fill="#ff9fb2"/><path d="M0 -76 C-10 -40 10 -10 -2 20 M-84 -56 C-60 -56 -50 -40 -58 -22 M92 -56 C68 -56 54 -42 62 -22 M-122 26 C-98 14 -84 26 -86 42 M122 30 C100 16 84 26 88 42" fill="none"/><ellipse cx="-36" cy="26" rx="25" ry="29" fill="#fff"/><ellipse cx="38" cy="26" rx="25" ry="29" fill="#fff"/><circle cx="-34" cy="28" r="6" fill="#1d1b2e"/><circle cx="36" cy="28" r="6" fill="#1d1b2e"/><path d="M-14 70 Q1 58 16 70" fill="none"/></svg>
<svg class="art ear" width="300" height="300" viewBox="-150 -150 300 300"><circle r="138" fill="#fff4de"/><path d="M-20 18 C-86 10 -92 -78 -34 -84 C16 -86 18 -20 -6 10" fill="none" style="stroke-width:34"/><path d="M-20 18 C-86 10 -92 -78 -34 -84 C16 -86 18 -20 -6 10" fill="none" style="stroke:#b48be0;stroke-width:18"/><path d="M0 14 C6 -66 74 -84 88 -34 C94 6 44 26 10 22" fill="none" style="stroke-width:34"/><path d="M0 14 C6 -66 74 -84 88 -34 C94 6 44 26 10 22" fill="none" style="stroke:#b48be0;stroke-width:18"/><path d="M-26 20 C10 0 46 18 40 50 C36 86 -18 88 -26 56 C-32 34 2 28 10 48" fill="none" style="stroke-width:36"/><path d="M-26 20 C10 0 46 18 40 50 C36 86 -18 88 -26 56 C-32 34 2 28 10 48" fill="none" style="stroke:#d9b8f5;stroke-width:20"/><g transform="translate(-52 -132) rotate(-20)"><path d="M-66 8 C-46 -84 30 -112 92 -58 C60 -64 52 -40 66 8 Z" fill="#3d86d8"/><path d="M-74 6 Q0 -16 74 6 L72 32 Q0 10 -72 32 Z" fill="#fff"/><circle cx="98" cy="-52" r="19" fill="#fff"/></g></svg>
<div class="zz">z</div><div class="zz">z</div><div class="zz">z</div><div class="hook"></div>`;
  app.appendChild(ov);
  const [svg, h1, flash, ring, brain, ear] = ['.lines', '.hook', '.flash', '.ring', '.brain', '.ear'].map((q) => ov.querySelector(q)), zz = [...ov.querySelectorAll('.zz')];
  if (cfg.clean) ov.style.display = 'none';
  const T0 = "I'M ROLLING<br><span class=\"hot\">BACKWARD!</span>";
  const HOOKS = [
    {a: 0, b: B.slam, html: T0, f: 0},
    {a: B.slam, b: B.still, html: 'I SLAM<br><span class="hot">THE BRAKE.</span>', f: 1},
    {a: B.still, b: B.never, html: 'STILL<br><span class="bad">ROLLING!</span>', f: 1},
    {a: B.never, b: B.bus, html: 'EXCEPT I<br><span class="hot">NEVER MOVED.</span>', f: 1},
    {a: B.bus, b: B.eyes, html: '<span class="hot">THE BUS</span> DID.', f: 1},
    {a: B.eyes, b: B.brain, html: 'MY EYES<br>SAW <span class="hot">MOTION.</span>', f: 1},
    {a: B.brain, b: B.ear, html: 'BRAIN THOUGHT<br><span class="hot">IT WAS ME.</span>', f: 1},
    {a: B.ear, b: B.changes, html: 'MY INNER EAR<br>SAID <span class="hot">NOTHING.</span>', f: 1},
    {a: B.changes, b: B.won, html: 'IT ONLY FEELS<br><span class="hot">CHANGES IN SPEED.</span>', f: 1},
    {a: B.won, b: B.vection, html: 'SO THE EYES<br><span class="hot">WON.</span>', f: 1},
    {a: B.vection, b: B.fix, html: "IT'S CALLED<br><span class=\"hot\">VECTION.</span>", f: 1},
    {a: B.fix, b: B.thing, html: 'THE FIX: LOOK<br><span class="good">PAST THE BUS.</span>', f: 1},
    {a: B.thing, b: B.tree, html: "AT SOMETHING<br><span class=\"good\">THAT CAN'T MOVE.</span>", f: 1},
    {a: B.tree, b: B.wait, html: 'LIKE A <span class="good">TREE.</span>', f: 1},
    {a: B.wait, b: B.why, html: '<span class="hot">WAIT.</span>', f: 1},
    {a: B.why, b: DUR - 0.5, html: 'WHY IS THE<br><span class="bad">TREE MOVING?</span>', f: 1},
    {a: DUR - 0.5, b: 99, html: T0, f: 1},
  ];
  const eyeP = () => gab.mesh.localToWorld(new THREE.Vector3(0.05, 1.3, 0.01)).toArray(), earP = () => gab.mesh.localToWorld(new THREE.Vector3(-0.215, 1.25, 0.01)).toArray();
  const LBL = [
    {a: B.stomp, b: B.still - 0.1, cls: 'bad', html: 'BRAKE', anchor: () => [PX + 1.15, 1.35, -0.95], box: [70, 1400]},
    {a: B.bus + 0.05, b: B.bus + 1.0, id: 'bus', cls: 'bad', html: 'MOVING', anchor: () => [bus.position.x - BL + 0.6, 3.7, -1.6], box: null},
    {a: B.never + 0.75, b: B.eyes - 0.1, cls: 'good', html: 'NOT MOVING', anchor: () => [0.1, 0.6, 0.76], box: [470, 1560]},
    {a: B.eyes + 0.35, b: B.fix - 0.1, id: 'eyes', cls: 'bad xl', html: 'EYES<small>\u201Cwe\u2019re moving!\u201D</small>', anchor: () => { const [x, y, z] = eyeP(); return [x + 0.17, y - 0.07, z]; }, box: [70, 1340]},
    {a: B.nothing - 0.1, b: B.changes + 0.45, id: 'ear', cls: 'xl', html: 'INNER EAR<small>\u201Czzz\u2026\u201D</small>', anchor: null, box: [560, 1340]},
    {a: B.changes + 0.5, b: B.fix - 0.1, id: 'ear', cls: 'xl', html: 'INNER EAR<small>no change, no report</small>', anchor: null, box: [560, 1340]},
    {a: B.tree, b: DUR - 0.75, id: 'tree', cls: 'good', html: 'TREE<small>not moving</small>', anchor: () => [TREE[0] + street.position.x, 2.6, TREE[1]], box: null},
  ].map((l) => { const el = document.createElement('div'); el.className = `lbl ${l.cls || ''}`; el.innerHTML = l.html; ov.appendChild(el); return {...l, el}; });
  const proj = (p) => { const v = new THREE.Vector3(...p).project(camera); return {x: (-v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight}; };
  const look = (px, py, pz, tx, ty, tz, fov = 38) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); };

  const render = (t) => {
    const shot = shotOf(t), X = t >= B.roll ? rolled(t) : 0;
    street.position.x = X;
    const bx = busX(t); bus.position.x = bx;
    wheels.forEach((w) => { w.rotation.z = -(bx - X) / 0.52; });
    street.visible = car.g.visible = bus.visible = shot !== 'pedal'; foot.visible = shot === 'pedal';
    car.handles.forEach((h) => { h.visible = shot !== 'head'; });

    // cameras: the opening framing hides everything that could give the trick away
    const W = [0.2, 1.7, 5.35, 0.08, 1.82, 0];
    const mixCam = (a, b, k) => look(...a.map((v, i) => lerp(v, b[i], k)));
    if (shot === 'window') { const k = t < B.slam ? 0 : 0.35 * sm(t, B.still, 1.2), j = t > B.still ? 0.012 * Math.sin(t * 41) : 0; look(W[0] + j, W[1], W[2] - k, W[3] + j, W[4], W[5]); }
    else if (shot === 'wide') mixCam(W, [0.12, 2.7, 16.4, 0.12, 2.6, 0], easeInOutCubic((t - B.never) / 1.1));
    else if (shot === 'head' && earShot(t)) { const k = sm(t, B.ear, 4.2); look(-0.36 + 0.03 * k, 1.56, lerp(2.95, 2.75, k), -0.34 + 0.03 * k, 1.47, 0.7); }
    else if (shot === 'head') { const k = t < B.ear ? sm(t, B.eyes, 4) : sm(t, B.won, 2.6); look(-0.02, 1.62, lerp(3.55, 3.3, k), -0.02, 1.5, 0.7); }
    else if (shot === 'look') mixCam([0.2, 1.75, 6.9, 0.12, 2.0, 0], W, easeInOutCubic((t - B.why) / (DUR - B.why - 0.1)));
    else { const sh = 0.09 * Math.exp(-Math.max(0, t - B.stomp) * 8) * (t > B.stomp ? Math.sin(t * 80) : 0); look(PX + 5.6 + sh, 2.7, 4.4, PX + 0.35, 1.95 + sh, -0.45, 40); }

    // brake: up, stomp, and again
    if (shot === 'pedal') {
      const p = keyed([[B.slam, 0], [B.stomp - 0.1, -0.12], [B.stomp, 1], [B.stomp + 0.15, 0.72], [B.stomp + 0.24, 1.05]], t), k = Math.max(0, p);
      brakeP.rotation.x = 0.16 * k;
      shoe.position.set(0.62, lerp(1.5, 0.94, k) - 0.4 * Math.min(0, p), lerp(0.35, -0.8, k)); shoe.rotation.x = lerp(0.5, 0.95, k); leg.rotation.x = 0.35 - shoe.rotation.x;
    }

    // riders: the kid waves
    [...riders.map((q) => q.c), busman].forEach((c) => { c.mesh.visible = shot !== 'head'; });
    riders.forEach((r, i) => { const s = {expr: r.expr, armL: i === 2 ? [150 + 18 * Math.round(Math.sin(t * 9)), 165] : [20, 10], armR: [20, 10], lookX: clamp01((bx + WX[i] + 1.6) / 3.2) * -1.4 + 0.7, lookY: 1}; s.lookX = Math.round(s.lookX * 8) / 8; const k = JSON.stringify(s); if (k !== r.last) { r.last = k; r.c.draw(s); } });

    // ---- Gabriel
    if (shot !== 'pedal') {
      const base = {crop: 'bust', time: t, blink: 0, view: 45};
      const hands = (j = 0) => ({target: [122 + 4 * j, 122 + 5 * j], farTarget: [148 + 4 * j, 116 + 5 * j]});
      const tl = t > DUR - 1 ? t - DUR : t; // frame 0 pose reached from both sides
      let s;
      if (shot === 'window') {
        const press = sm(t, B.still, 0.15);
        s = {...base, ...talk(t, ex('panic')), ...hands(press * Math.sin(t * 38)), gx: lerp(-0.1, 0.35, sm(t, 0.9, 0.2)) , gy: 0, tilt: 2 * Math.sin(t * 5) - 7 * press};
        if (t > 0.95 && t < B.slam) s.gx = -0.6 + 1.1 * sm(t, 1.75, 0.2);
      } else if (shot === 'wide') {
        const k = sm(t, B.bus + 0.2, 0.3);
        s = {...base, ...talk(t, ex('panic', 'doubt', k)), ...hands(), gx: lerp(0.4, -0.2, k), blink: inOut(t, 7.75, 7.83, 0.06)};
      } else if (shot === 'head') {
        const p = t < B.brain ? ex('blank') : t < B.ear ? ex('blank', 'panic', sm(t, B.brain, 0.25)) : t < B.won ? ex('panic', 'doubt', sm(t, B.ear, 0.3)) : ex('doubt', 'cool', sm(t, B.vection, 0.3));
        s = {...base, view: 34, ...talk(t, p), left: [8, 0, 'fist'], gx: t < B.brain ? 0.55 : 0.1, gy: 0, tilt: p.tilt * 0.5, blink: inOut(t, 11.5, 11.58, 0.06) + inOut(t, 15.6, 15.68, 0.06)};
      } else {
        // calm, coffee in hand; then the tree starts to go
        const w = sm(t, B.wait, 0.18), e = sm(t, DUR - 0.75, 0.45), sip = inOut(t, B.tree - 0.75, B.tree - 0.2, 0.25);
        const p = t < B.wait ? ex('cool', 'smile', sm(t, B.tree, 0.3) * 0.6) : ex('smile', 'panic', w);
        const mug = [lerp(62, 30, sip), lerp(150, 78, sip) - 12 * w];
        s = {...base, ...talk(t < B.fix + 0.1 ? 0 : t, p), gx: lerp(0.35, 0.75, w) * (1 - e) + 0 * e, gy: lerp(-0.1, -0.25, w) * (1 - e), tilt: lerp(p.tilt, 2 * Math.sin(tl * 5), Math.max(w, e)), blink: inOut(t, 20.7, 20.78, 0.06)};
        if (e < 0.5) Object.assign(s, {hold: 'mug', target: [mug[0], lerp(mug[1], 330, e * 2)], propAngle: -12 * sip + 26 * Math.max(0, e * 2), farTarget: hands().farTarget});
        else { const q = (e - 0.5) * 2; Object.assign(s, {target: [122, lerp(330, 122, q)], farTarget: hands().farTarget}); }
        if (t > DUR - 0.3) s.gx = lerp(s.gx, -0.1, sm(t, DUR - 0.3, 0.25));
      }
      gab.draw(s);
    }

    const c = shot === 'pedal' ? PX : 0; sun.target.position.set(c, 1, -1); sun.position.set(c - 5, 13, 10);
    renderer.render(scene, camera);
    if (cfg.clean) return {};

    // ---- overlay
    flash.style.opacity = t >= B.stomp && shot === 'pedal' ? 0.4 * Math.exp(-(t - B.stomp) * 14) : 0;
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (h1.dataset.k !== hk.html) { h1.innerHTML = hk.html; h1.dataset.k = hk.html; }
    h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
    h1.style.transform = `scale(${hk.f ? 0.8 + 0.2 * pop(t, hk.a) : 1})`;
    // ring: the eyes, then the tree
    const eyesOn = inOut(t, B.eyes + 0.1, B.brain - 0.05, 0.12), treeOn = inOut(t, B.thing + 0.05, DUR - 0.75, 0.15), rk = Math.max(eyesOn, treeOn);
    ring.style.opacity = rk;
    if (rk > 0) { const e = eyesOn > 0, q = proj(e ? eyeP() : [TREE[0] + X, 3.25, TREE[1]]), s = 1 + 0.05 * Math.sin(t * 8); ring.style.transform = `translate(${q.x}px, ${q.y}px) scale(${(e ? 2.3 : 2.0) * s}, ${(e ? 1.05 : 2.0) * s})`; ring.style.borderColor = e ? '#ffb23f' : t < B.wait ? '#7be08a' : '#ff6a4d'; }
    // brain on top of his head, inner ear in a lens
    const bk = inOut(t, B.brain, B.ear - 0.05, 0.1), close = earShot(t), ek = close ? inOut(t, B.ear + 0.08, B.won + 9, 0.12) : t >= B.won ? 1 - smooth((t - B.fix + 0.1) / 0.12) : 0;
    const hp = proj(gab.mesh.localToWorld(P0.set(0.02, 1.62, 0)).toArray());
    brain.style.opacity = bk; brain.style.transform = `translate(${hp.x - 150}px, ${hp.y - 235}px) scale(${(0.7 + 0.6 * pop(t, B.brain)) * (1 + 0.05 * Math.sin(t * 14))}) rotate(${4 * Math.sin(t * 11)}deg)`;
    const LX = close ? 800 : 905, LY = close ? 800 : 905, LS = close ? 1.5 * (0.6 + 0.4 * pop(t, B.ear + 0.08)) * (1 + 0.025 * Math.sin(t * 2.6)) : 0.88; ear.style.opacity = ek; ear.style.transform = `translate(${LX - 150}px, ${LY - 150}px) scale(${LS})`;
    zz.forEach((z, i) => { const u = (t * 0.7 + i / 3) % 1; z.style.opacity = ek * smooth((t - B.nothing + 0.2) / 0.15) * Math.sin(u * Math.PI); z.style.transform = `translate(${LX + (close ? 90 : 40) + 34 * u + 14 * Math.sin(u * 6)}px, ${LY - (close ? 210 : 130) - (close ? 190 : 170) * u}px) scale(${(0.5 + 0.7 * u) * (close ? 1.4 : 1)})`; });
    let lines = '';
    if (ek > 0) { const a = proj(earP()); lines += `<line x1="${LX - 134 * LS}" y1="${LY + 10}" x2="${a.x}" y2="${a.y}" opacity="${ek}"/><circle cx="${a.x}" cy="${a.y}" r="12" opacity="${ek}"/>`; }
    const win = sm(t, B.won, 0.2);
    LBL.forEach((l) => {
      const kk = inOut(t, l.a, l.b, 0.12) * (l.id === 'ear' ? 1 - 0.55 * win : 1);
      const off = l.id === 'eyes' && close;
      l.el.style.opacity = off ? 0 : kk;
      if (kk <= 0.001 || off) return;
      const p = pop(t, l.a, 0.3), w = l.el.offsetWidth, h = l.el.offsetHeight, a = l.anchor && proj(l.anchor());
      let [x, y] = l.box || (l.id === 'bus' ? [Math.max(30, a.x - w / 2), a.y - 40] : [Math.max(30, a.x + 150), a.y - 230]), s = 0.7 + 0.3 * p;
      if (l.id === 'eyes') { s *= 1 + 0.12 * pop(t, B.won, 0.3) * (t >= B.won ? 1 : 0); l.el.classList.toggle('win', t >= B.won); }
      if (l.id === 'tree') l.el.classList.toggle('bad', t >= B.wait);
      l.el.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
      if (!a || !l.box) return;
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
