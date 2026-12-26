import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, keyed, lerp, smooth} from '../kit/util.js';
import {createFigure, createGabriel, UNIT} from '../../personagem/gabriel/textura.js';
import {basic, casts, ex, lambert, makeCar, plane} from '../gabriel/kit.js';
import {at, box, cyl, sky, solid, tree} from '../loteria/world.js';
import Dummy from './dummy.js';
import TL from './timeline.json';

// "Hollywood lied to you about car crashes." The formula that travelled furthest, told to "you", with Gabriel as the guinea
// pig: an action hero walking away from an explosion that almost never happens, then the mistake (dragging the driver out)
// and the three things to do. His mouth stays shut: the narrator talks to the viewer. The last boom is frame 0 (loop).
// World: 1 unit = 1 m, camera on +z, the wrecked car's nose at +x against a pole. The canvas is mirrored (he and the driver
// sit on the left, as in a US car), proj() is mirrored. render(t) is pure.

const B = TL.beats, DUR = TL.duration, CX = -0.3, CZ = -5.5;
const DEFAULTS = {duration: DUR, fps: 30, hud: {enabled: false, title: 'crash', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const shotOf = (t) => (t < B.real || t >= B.walk ? 'movie' : t < B.people ? 'real' : t < B.unless ? 'drag' : 'window');
const V = new THREE.Vector3();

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
  const hemi = new THREE.HemisphereLight('#ffffff', '#a9bfe0', 1.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0dc', 1.7);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40});
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // ---- a two-lane country road, hills, a bent utility pole
  const slab = (w, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), lambert(color)); m.receiveShadow = true; scene.add(at(m, x, y, z)); };
  slab(160, 60, '#86b765', 0, -0.19, -28); slab(160, 12, '#6b7183', 0, -0.15, 1.2);
  for (let i = -14; i < 14; i++) for (const z of [-0.6, -0.3]) { const d = plane(1.5, 0.1, basic('#ffcf54')); d.rotation.x = -Math.PI / 2; scene.add(at(d, i * 1.52, -0.095, z)); }
  { const e = plane(160, 0.12, basic('#f4f1e4')); e.rotation.x = -Math.PI / 2; scene.add(at(e, 0, -0.094, -4.4)); }
  for (const [x, z, r, h, c] of [[-14, -46, 20, 7, '#7fb56a'], [13, -52, 24, 9, '#6aa65e'], [0, -66, 36, 12, '#93c3a0']]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), lambert(c)); m.scale.set(r, h, r * 0.5); scene.add(at(m, x, -0.6, z)); }
  for (let i = 0; i < 11; i++) scene.add(casts(at(tree(3 + hash(i) * 2.2), -14 + i * 2.9 + hash(i * 3), 0, -15 - hash(i * 7) * 9)));
  const pole = new THREE.Group();
  pole.add(at(cyl(0.13, 0.17, 7.4, '#7a5a3c', 12, 0.03), 0, 3.7, 0), at(box(2.0, 0.14, 0.14, '#6a4c32', 0.025), 0, 6.6, 0));
  for (const x of [-0.85, 0, 0.85]) pole.add(at(cyl(0.05, 0.07, 0.2, '#dfe6ee', 10, 0.014), x, 6.78, 0));
  pole.rotation.z = -0.13; scene.add(casts(at(pole, CX + 2.36, -0.1, CZ)));
  const car = makeCar({crash: true}); car.g.position.set(CX, -0.08, CZ); scene.add(car.g);
  for (let i = 0; i < 16; i++) { const m = solid(new THREE.BoxGeometry(0.06 + hash(i) * 0.12, 0.05, 0.08), i % 3 ? '#e2412e' : '#bfe6fb', 0.01); m.rotation.y = hash(i * 5) * 3; scene.add(at(m, CX + 1.2 + hash(i * 2) * 2.2, -0.08, CZ + 0.5 + hash(i * 3) * 1.4)); }
  // the hubcap that rolls away
  const cap = new THREE.Group(); { const r = cyl(0.27, 0.27, 0.05, '#e9edf5', 24, 0.014); r.rotation.x = Math.PI / 2; cap.add(r); for (let i = 0; i < 3; i++) { const s = plane(0.44, 0.06, basic('#8d96a8')); s.rotation.z = (i * Math.PI) / 3; cap.add(at(s, 0, 0, 0.03)); } } scene.add(casts(cap));

  // ---- fireball: puffs of fire and smoke, parts thrown out
  const PAL = ['#fff0a0', '#ffd23f', '#ff9b2f', '#ff6a2a', '#e8401f', '#4a4150', '#38323f'];
  const NP = 46, puffs = [...Array(NP)].map((_, i) => {
    const layer = i / NP, c = layer < 0.12 ? 0 : layer < 0.28 ? 1 : layer < 0.5 ? 2 : layer < 0.7 ? 3 : layer < 0.82 ? 4 : i % 2 ? 5 : 6;
    const m = solid(new THREE.IcosahedronGeometry(1, 2), c < 5 ? basic(PAL[c]) : PAL[c], 0.045); scene.add(m);
    const a = hash(i * 3.1) * 6.283, up = hash(i * 5.3), r = 0.35 + 1.55 * layer;
    return {m, c, d: [Math.cos(a) * r * 1.15, 0.2 + up * r * 1.25, -0.9 * layer + 0.5 * (hash(i * 9) - 0.5)], s: (0.95 - 0.35 * layer) * (0.75 + 0.5 * hash(i * 7)), i};
  });
  const wheel = () => { const g = new THREE.Group(); const w = cyl(0.4, 0.4, 0.22, '#1d2233', 24, 0.02); w.rotation.x = Math.PI / 2; const r = cyl(0.21, 0.21, 0.24, '#e9edf5', 16, 0); r.rotation.x = Math.PI / 2; g.add(w, r); return g; };
  const door = () => { const g = new THREE.Group(); g.add(box(1.05, 0.5, 0.09, '#e2412e', 0.022), at(box(0.09, 0.5, 0.08, '#e2412e', 0.02), -0.47, 0.48, 0), at(box(0.09, 0.5, 0.08, '#e2412e', 0.02), 0.4, 0.48, 0), at(box(0.96, 0.09, 0.08, '#e2412e', 0.02), -0.03, 0.72, 0), at(box(0.8, 0.44, 0.03, '#bfe6fb', 0), -0.03, 0.46, 0), at(box(0.2, 0.06, 0.12, '#e9edf5', 0.01), 0.32, 0.12, 0)); return g; };
  const PARTS = [[wheel(), -2.4, 6.4, 1.6], [wheel(), 2.7, 7.2, 1.0], [door(), 1.2, 8.2, 0.6], [door(), -1.5, 7.6, 0.8], [box(0.5, 0.12, 0.3, '#e9edf5', 0.016), 3.3, 5.4, 1.8], [box(0.4, 0.3, 0.08, '#2b3146', 0.016), -3.1, 5.0, 1.5]].map(([m, vx, vy, vz], i) => { scene.add(m); return {m, vx, vy, vz, i}; });
  const NS = 60, sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), basic('#ffd23f'), NS); sparks.frustumCulled = false; scene.add(sparks);
  const steam = [...Array(9)].map(() => { const m = solid(new THREE.IcosahedronGeometry(0.2, 2), basic('#f4f6fb'), 0.02); scene.add(m); return m; });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();

  // ---- people
  const gab = createGabriel(THREE, 2.4), dum = createFigure(THREE, Dummy, 2.4);
  scene.add(gab.mesh, dum.mesh);
  const shades = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), basic('#1d2b3a', 0.28)); m.rotation.x = -Math.PI / 2; m.scale.y = 0.45; scene.add(m); return m; });
  const place = (f, x, z, s = 1, y = -0.1, rz = 0) => { f.mesh.position.set(x, y, z); f.mesh.scale.setScalar(s); f.mesh.rotation.z = rz; };
  const pt = (f, ux, uy) => { f.mesh.updateMatrixWorld(); return f.mesh.localToWorld(V.set(ux * UNIT, (466 - uy) * UNIT, 0.01)).toArray(); };
  const units = (f, wx, wy) => [(wx - f.mesh.position.x) / (UNIT * f.mesh.scale.x), 466 - (wy - f.mesh.position.y) / (UNIT * f.mesh.scale.x)];

  // ---- overlay
  const app = document.getElementById('app'), ov = document.createElement('div');
  ov.className = 'ov';
  const ICON = {
    fire: '<svg width="130" height="120" viewBox="-65 -70 130 120"><path d="M-42 42 C-62 8 -34 -14 -30 -40 C-14 -34 -10 -20 -10 -10 C-2 -30 2 -46 -2 -64 C32 -46 34 -18 30 -4 C36 -8 40 -16 40 -22 C58 6 48 32 40 42 Z" fill="#ff6a2a"/><path d="M-20 42 C-30 20 -8 10 0 -8 C12 10 30 20 20 42 Z" fill="#ffd23f"/></svg>',
    water: '<svg width="130" height="120" viewBox="-65 -70 130 120"><rect x="-40" y="-48" width="80" height="44" rx="12" fill="#e2412e"/><path d="M-60 -6 Q-45 -20 -30 -6 T0 -6 T30 -6 T60 -6 V46 H-60Z" fill="#3fa3d8"/><path d="M-52 20 Q-39 8 -26 20 T0 20 T26 20 T52 20" fill="none"/></svg>',
    traffic: '<svg width="130" height="120" viewBox="-65 -70 130 120"><rect x="-54" y="-54" width="108" height="78" rx="12" fill="#ffd23f"/><rect x="-42" y="-42" width="84" height="34" rx="6" fill="#bfe6fb"/><path d="M-54 6 H54" fill="none"/><circle cx="-30" cy="30" r="15" fill="#2b3146"/><circle cx="30" cy="30" r="15" fill="#2b3146"/></svg>',
  };
  ov.innerHTML = `<div class="sirens"></div><div class="red"></div><div class="flash"></div><svg class="lines"></svg>
<svg class="lens" width="460" height="460" viewBox="-230 -230 460 460"><circle r="214" fill="#fff4de" stroke="#1d1b2e" stroke-width="13"/><g class="spine"></g></svg>
<div class="card">${ICON.fire}FIRE</div><div class="card">${ICON.water}WATER</div><div class="card">${ICON.traffic}TRAFFIC</div><svg class="lines top"></svg><div class="bars"></div><div class="hook"></div>`;
  app.appendChild(ov);
  const [svg, svg2, h1, flash, red, sirens, lens, spine, bars] = ['.lines', '.top', '.hook', '.flash', '.red', '.sirens', '.lens', '.spine', '.bars'].map((q) => ov.querySelector(q)), cards = [...ov.querySelectorAll('.card')];
  if (cfg.clean) ov.style.display = 'none';
  const T0 = 'HOLLYWOOD LIED<br>TO YOU ABOUT<br><span class="hot">CAR CRASHES.</span>';
  const HOOKS = [
    {a: 0, b: B.movies, html: T0, f: 0},
    {a: B.movies, b: B.real, html: 'IN MOVIES,<br>THE CAR <span class="hot">EXPLODES.</span>', f: 1},
    {a: B.real, b: B.people, html: 'IN REAL LIFE,<br>THAT <span class="hot">ALMOST<br>NEVER HAPPENS.</span>', f: 1},
    {a: B.people, b: B.neck, html: 'PEOPLE STILL <span class="hot">DRAG</span><br>THE DRIVER OUT.', f: 1},
    {a: B.neck, b: B.para, html: 'IF THE <span class="bad">NECK</span><br>IS HURT...', f: 1},
    {a: B.para, b: B.unless, html: 'IT CAN LEAVE THEM<br><span class="bad">PARALYZED.</span>', f: 1},
    {a: B.unless, b: B.leave, html: "UNLESS THERE'S<br><span class=\"hot\">REAL DANGER...</span>", f: 1},
    {a: B.leave, b: B.call, html: '<span class="good">LEAVE THEM</span><br>IN THE CAR.', f: 1},
    {a: B.call, b: B.hold, html: '1. CALL <span class="good">911.</span>', f: 1},
    {a: B.hold, b: B.stay, html: '2. HOLD THEIR<br><span class="good">HEAD STILL.</span>', f: 1},
    {a: B.stay, b: B.walk, html: '3. AND <span class="good">STAY.</span>', f: 1},
    {a: B.walk, b: B.boom + 0.12, html: 'SAVE THE<br>SLOW WALK FOR<br><span class="hot">HOLLYWOOD.</span>', f: 1},
    {a: B.boom + 0.12, b: 99, html: T0, f: 0},
  ];
  const LBL = [
    {a: B.real + 0.35, b: B.people - 0.1, html: 'NO BOOM<small>just steam</small>', cls: 'good', anchor: () => [CX + 1.75, 1.3, CZ + 0.4], box: [50, 1000]},
    {a: B.hold + 0.3, b: B.walk - 0.1, html: 'HEAD AND NECK<small>don\u2019t move them</small>', cls: 'good', anchor: () => pt(dum, 40, 30), box: [70, 1460]},
    {a: B.stay + 0.25, b: B.walk - 0.1, html: 'UNTIL HELP ARRIVES', cls: '', anchor: null, box: [300, 1640]},
  ].map((l) => { const el = document.createElement('div'); el.className = `lbl ${l.cls || ''}`; el.innerHTML = l.html; ov.appendChild(el); return {...l, el}; });
  const proj = (p) => { const v = new THREE.Vector3(...p).project(camera); return {x: (-v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight}; };
  const look = (px, py, pz, tx, ty, tz, fov = 38) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); };

  // the spine inside the lens; k = how far the broken vertebra has slipped
  const spineSvg = (k, t) => {
    let o = `<path d="M${-34 * k * 0.5} -200 C-10 -120 10 -60 ${26 * k} 0 C10 70 -6 130 0 205" fill="none" stroke="#1d1b2e" stroke-width="42" stroke-linecap="round"/><path d="M${-34 * k * 0.5} -200 C-10 -120 10 -60 ${26 * k} 0 C10 70 -6 130 0 205" fill="none" stroke="${k > 0.4 ? '#ff4a2e' : '#ffd23f'}" stroke-width="24" stroke-linecap="round"/>`;
    for (let i = -2; i <= 2; i++) { const y = i * 74, dx = i === 0 ? 58 * k : i < 0 ? -10 * k : 0, rz = i === 0 ? 17 * k : 0, bad = i === 0 && k > 0.4; o += `<g transform="translate(${-58 + dx} ${y}) rotate(${rz})"><rect x="-52" y="-27" width="104" height="54" rx="15" fill="${bad ? '#ff9a86' : '#fffdf5'}" stroke="#1d1b2e" stroke-width="9"/><path d="M52 -8 L92 -22 L96 4 L52 14Z" fill="${bad ? '#ff9a86' : '#fffdf5'}" stroke="#1d1b2e" stroke-width="9" stroke-linejoin="round"/></g>`; }
    if (k > 0.4) for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3, r = 120 + 8 * Math.sin(t * 30 + i); o += `<path d="M${60 + Math.cos(a) * 62} ${Math.sin(a) * 62} L${60 + Math.cos(a) * r} ${Math.sin(a) * r}" stroke="#ff4a2e" stroke-width="13" stroke-linecap="round"/>`; }
    return o;
  };

  // age of the fire: seconds since the last boom, -1 when there is none. Frame 0 sits 0.55 s after the boom that ends the reel.
  const ageAt = (t) => (t >= B.boom ? t - B.boom : t >= B.walk ? -1 : t >= B.explodes ? t - B.explodes + 0.02 : t < B.real ? t + DUR - B.boom : -1);

  const render = (t) => {
    const shot = shotOf(t), age = shot === 'movie' ? ageAt(t) : -1, big = t >= B.explodes && t < B.real ? 1.28 : 1;
    let lines = '', over = '', shake = age >= 0 ? 0.07 * Math.exp(-age * 3.2) : 0;
    const jit = (k) => shake * Math.sin(t * 83 + k * 2.1), base = {time: t, blink: 0};
    dum.mesh.visible = shades[1].visible = false; shades[0].visible = true; gab.mesh.renderOrder = 0; dum.mesh.renderOrder = 0;
    car.handles.forEach((h) => { h.visible = true; });

    // ---- fire
    const grow = age < 0 ? 0 : easeOutBack(clamp01(age / 0.42), 1.2), fade = age < 0 ? 0 : 1 - 0.45 * smooth((age - 0.9) / 1.6);
    puffs.forEach((p) => {
      p.m.visible = age >= 0; if (age < 0) return;
      const rise = age * (p.c > 4 ? 0.85 : 0.28), f = 1 + 0.07 * Math.sin(t * (9 + hash(p.i) * 8) + p.i), k = grow * big, sc = Math.max(0.001, p.s * k * f * (p.c > 4 ? 0.7 + 0.35 * clamp01(age) : fade * (p.c === 0 ? 0.72 : p.c === 1 ? 0.85 : 1)));
      p.m.position.set(CX + 0.7 + p.d[0] * k + (p.c > 4 ? 0.25 * age : 0), 1.0 + p.d[1] * k + rise, CZ + p.d[2] - (p.c > 4 ? 0.9 : 0.1)); p.m.scale.setScalar(sc);
    });
    PARTS.forEach((p) => { p.m.visible = age >= 0 && age < 2.4; const a = Math.max(0, age); p.m.position.set(CX + 0.6 + p.vx * a * big, Math.max(0.1, 1.2 + p.vy * a - 4.9 * a * a), CZ + p.vz * a * 1.6); p.m.rotation.set(a * (4 + p.i), a * 3, a * (6 - p.i * 2)); });
    sparks.visible = age >= 0 && age < 1.6;
    if (sparks.visible) { for (let i = 0; i < NS; i++) { const an = hash(i * 2) * 6.283, v = 2 + hash(i * 3) * 5; V.set(CX + 0.6 + Math.cos(an) * v * age, 1.2 + (2 + hash(i * 5) * 6) * age - 4.9 * age * age, CZ + 0.6 + Math.sin(an) * v * age * 0.5); M.compose(V, Q.setFromEuler(E.set(age * 7, i, age * 5)), S.setScalar(V.y < -0.1 ? 0 : 1 - age / 1.7)); sparks.setMatrixAt(i, M); } sparks.instanceMatrix.needsUpdate = true; }
    steam.forEach((m, i) => { m.visible = age < 0; const u = (t * 0.45 + i / 9) % 1; m.position.set(CX + 1.75 + 0.35 * Math.sin(i * 2.2 + u * 4) + 0.3 * u, 1.15 + 1.5 * u, CZ + 0.25 + 0.3 * Math.sin(i)); m.scale.setScalar(Math.max(0.01, (0.4 + 1.1 * u) * Math.sin(Math.min(1, (1 - u) * 1.6) * 1.57))); });
    sun.color.set('#fff0dc').lerp(new THREE.Color('#ff9a4a'), age >= 0 ? 0.55 * fade : 0);

    // ---- shots
    const W0 = [0.1, 1.15, 6.6, 0.1, 1.95, 0];
    cap.visible = false;
    if (shot === 'movie') {
      const w = t >= B.walk ? t - DUR : t; // the walk runs through the loop point
      look(W0[0] + jit(1), W0[1] + jit(2), W0[2] - 0.05 * w, W0[3] + jit(3), W0[4] + jit(4), 0);
      place(gab, -0.4 + 0.03 * w, 2.0 + 0.08 * w, 1.0);
      const put = t >= B.walk ? 1 - sm(t, B.walk + 0.55, 0.3) : 0; // sunglasses go on
      gab.draw({...base, view: 38, headView: 24, walk: 1, phase: w * 0.52, ...ex('cool'), jaw: 0, glasses: put > 0.5 ? '' : 'sun', tilt: -4 + 1.5 * Math.sin(w * 3.2), gx: 0.2});
      shades[0].position.set(gab.mesh.position.x, -0.09, gab.mesh.position.z);
    } else if (shot === 'real') {
      const k = sm(t, B.real, 2.4), back = inOut(t, B.real + 0.75, B.almost + 0.45, 0.22), off = t > B.almost + 0.55;
      look(W0[0] - 0.05 * k, W0[1], W0[2] - 0.75 * k, W0[3] - 0.05 * k, W0[4] - 0.12 * k, 0);
      const step = 1 - sm(t, B.real + 0.25, 0.3); place(gab, -0.3, 2.3, 1.0);
      gab.draw({...base, view: 38, headView: lerp(24, 97, back), walk: step, phase: B.real * 0.52 + 0.5 * smooth((t - B.real) / 0.5) * 0.3, ...(off ? ex('blank', 'doubt', sm(t, B.almost + 0.75, 0.25)) : ex('cool')), jaw: 0, glasses: off ? '' : 'sun', gx: 0, blink: inOut(t, B.almost + 0.95, B.almost + 1.03, 0.06), right: off ? [35, 84, 'open'] : [8, 0, 'fist']});
      shades[0].position.set(gab.mesh.position.x, -0.09, 2.3);
      // the hubcap: rolls in, wobbles, falls flat
      const u = t - B.real - 0.3, x = 1.5 - 1.0 * easeInOutCubic(u / 1.5), fall = sm(u, 1.45, 0.35); cap.visible = u > 0;
      cap.position.set(x, lerp(0.18, -0.06, fall), 0.1); cap.rotation.set(-1.45 * fall, 0.25, (1.5 - x) / 0.27);
    } else if (shot === 'drag') {
      const pull = t < B.neck ? easeInOutCubic((t - B.people) / (B.neck - B.people)) : 1, tug = t < B.neck ? 0.03 * Math.sin(t * 13) : 0, z = CZ + 1.7, k = sm(t, B.neck - 0.1, 0.5);
      const gx = CX - 0.55 - 0.5 * pull + tug; look(CX - 0.32, 1.5, lerp(CZ + 7.4, CZ + 6.9, k), CX - 0.32, 1.42, z);
      place(gab, gx, z, 0.98);
      // the dummy hangs from his hands, heels on the ground
      const heel = [CX + 0.9 - 0.5 * pull + tug, 0.02], hand = [gx + 0.4, 0.98], ang = Math.atan2(hand[1] - heel[1], heel[0] - hand[0]);
      dum.mesh.visible = true; place(dum, heel[0], z + 0.05, 0.9, heel[1], Math.PI / 2 - ang);
      const flop = 24 + 8 * Math.sin(t * 9) * (t < B.neck ? 1 : 0), hurt = t >= B.para;
      dum.draw({neck: t < B.neck ? flop : 30, armL: [150, 10], armR: [156, 8], legL: [2, 4], legR: [4, 2], mood: hurt ? 'out' : 'flat'});
      const grip = pt(dum, -62, 60), [ux, uy] = units(gab, grip[0], grip[1]);
      gab.draw({...base, view: 45, ...(t < B.neck ? ex('mad') : ex('mad', 'panic', sm(t, B.para, 0.15))), ...(t < B.neck ? {jaw: 6} : {}), target: [ux, uy], farTarget: [ux + 14, uy - 22], lean: -7 + 4 * Math.sin(t * 13) * (t < B.neck ? 1 : 0), gx: 0.5, gy: 0.4});
      shades[0].position.set(gx, -0.09, z); shades[1].visible = true; shades[1].position.set(heel[0] - 0.25, -0.088, z);
    } else {
      const cardsOn = t < B.call, hold = t >= B.hold, k = sm(t, cardsOn ? B.unless : hold ? B.hold : B.call, 3);
      if (hold) look(CX - 0.54, 1.6, CZ + lerp(5.15, 4.8, k), CX - 0.54, 1.42, CZ + 0.7); else look(CX - 0.6, 1.62, CZ + lerp(5.8, 5.45, k), CX - 0.6, 1.46, CZ + 0.7);
      dum.mesh.visible = true; place(dum, CX - 0.12, CZ + 0.3, 0.94, 0.2); dum.mesh.renderOrder = 11;
      const wave = t >= B.leave && t < B.call ? 1 : 0;
      dum.draw({crop: 'bust', neck: hold ? 0 : 9 * (1 - 0.6 * wave), mood: hold ? 'ok' : 'flat', armR: wave ? [140 + 9 * Math.sin(t * 14), 14] : [10, 6], look: hold ? 0 : -0.6, tilt: 0});
      if (hold) {
        place(gab, CX - 0.98, CZ + 0.28, 0.94, 0.2); gab.mesh.renderOrder = 11; shades[0].visible = false;
        const [hx, hy] = units(gab, CX - 0.36, 1.36), b = t >= B.stay;
        gab.draw({...base, crop: 'bust', view: 45, ...ex('blank', 'smile', b ? 0.35 * sm(t, B.stay, 0.3) : 0), jaw: 0, target: [hx, hy + 8], farTarget: [hx + 10, hy - 26], gx: 0.5, gy: 0.1, headView: b && t > B.stay + 0.45 ? 20 : 45, blink: inOut(t, B.hold + 0.75, B.hold + 0.83, 0.06) + inOut(t, B.stay + 1.0, B.stay + 1.08, 0.06)});
      } else {
        place(gab, CX - 1.1, CZ + 1.5, 0.92); shades[0].position.set(CX - 1.1, -0.088, CZ + 1.5);
        const on = t >= B.call, step = sm(t, B.leave, 0.25);
        if (on) { const up = sm(t, B.call, 0.25); gab.draw({...base, view: 30, headView: 34, ...ex('blank', 'sad', 0.3), jaw: 5 + 7 * Math.abs(Math.sin(t * 11)), hold: 'phone', target: [lerp(-20, -92, up), lerp(230, 44, up)], propAngle: -14, gx: 0.5}); }
        else gab.draw({...base, view: 40, ...ex('doubt', 'panic', step), jaw: step > 0.5 ? 14 : 0, ...(step > 0.4 ? {left: [70, 62, 'open'], right: [66, 64, 'open'], bob: 5} : {}), gx: lerp(0.3, 0.6, step), blink: inOut(t, B.unless + 0.9, B.unless + 0.98, 0.06)});
      }
    }
    sun.target.position.set(0, 0.8, shot === 'movie' || shot === 'real' ? -1.5 : CZ + 1); sun.position.copy(sun.target.position).add(V.set(-5, 12, 9));
    renderer.render(scene, camera);
    const movie = shot === 'movie';
    canvas.style.filter = movie ? 'sepia(0.3) saturate(1.45) contrast(1.08)' : 'none';
    if (cfg.clean) return {};

    // ---- overlay
    bars.style.opacity = movie ? 1 : 0;
    const boom = t >= B.boom ? t - B.boom : t >= B.explodes && t < B.real ? t - B.explodes : 9;
    flash.style.opacity = Math.max(boom < 1 ? 0.85 * Math.exp(-boom * 9) : 0, t >= B.para && t < B.unless ? 0.45 * Math.exp(-(t - B.para) * 12) : 0);
    red.style.opacity = shot === 'drag' ? sm(t, B.neck - 0.05, 0.25) : 0;
    const siren = inOut(t, B.stay + 0.15, B.walk - 0.05, 0.25), ph = Math.floor(t * 3.4) % 2;
    sirens.style.opacity = siren * 0.75; sirens.style.background = ph ? 'radial-gradient(circle at 0% 45%, rgba(255,40,40,0.75), rgba(255,40,40,0) 46%)' : 'radial-gradient(circle at 100% 45%, rgba(40,110,255,0.8), rgba(40,110,255,0) 46%)';
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (h1.dataset.k !== hk.html) { h1.innerHTML = hk.html; h1.dataset.k = hk.html; }
    h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
    h1.style.transform = `scale(${hk.f ? 0.8 + 0.2 * pop(t, hk.a) : 1})`;
    // spine lens, tied to the dummy's neck
    const lk = shot === 'drag' ? inOut(t, B.neck + 0.05, B.unless - 0.08, 0.1) : 0;
    lens.style.opacity = lk;
    if (lk > 0) {
      const slip = keyed([[B.para, 0], [B.para + 0.12, 1.15], [B.para + 0.25, 1]], t), n = proj(pt(dum, 0, 104)), LX = 300, LY = 1330, s = 0.6 + 0.4 * pop(t, B.neck + 0.05);
      lens.style.transform = `translate(${LX - 230}px, ${LY - 230}px) scale(${s})`; spine.innerHTML = spineSvg(slip, t);
      const a = Math.atan2(n.y - LY, n.x - LX); lines += `<line x1="${LX + Math.cos(a) * 220 * s}" y1="${LY + Math.sin(a) * 220 * s}" x2="${n.x}" y2="${n.y}" opacity="${lk}"/><circle cx="${n.x}" cy="${n.y}" r="14" opacity="${lk}"/>`;
    }
    [B.fire, B.water, B.traffic].forEach((a, i) => {
      const el = cards[i], kk = inOut(t, a - 0.02, B.call - 0.12, 0.1), off = sm(t, B.leave, 0.2);
      el.style.opacity = kk * (1 - 0.5 * off); el.style.transform = `translate(${60 + i * 335}px, ${1370 + 14 * off}px) scale(${(0.7 + 0.3 * pop(t, a - 0.02)) * (1 - 0.1 * off)})`; el.style.filter = `grayscale(${off})`;
      if (kk > 0 && off > 0.05) { const x = 60 + i * 335 + 145, y = 1370 + 125, r = 88 * pop(t, B.leave + 0.06 * i, 0.25); over += [[-1, -1], [1, -1]].map(([sx]) => `<path d="M${x - r * sx} ${y - r} L${x + r * sx} ${y + r}" style="stroke:#1d1b2e;stroke-width:40;stroke-linecap:round;fill:none" opacity="${kk}"/>`).join('') + [[-1], [1]].map(([sx]) => `<path d="M${x - r * sx} ${y - r} L${x + r * sx} ${y + r}" style="stroke:#ff4a2e;stroke-width:22;stroke-linecap:round;fill:none" opacity="${kk}"/>`).join(''); }
    });
    LBL.forEach((l) => {
      const kk = inOut(t, l.a, l.b, 0.12);
      l.el.style.opacity = kk;
      if (kk <= 0.001) return;
      const p = pop(t, l.a, 0.3), w = l.el.offsetWidth, h = l.el.offsetHeight, [x, y] = l.box;
      l.el.style.transform = `translate(${x}px, ${y}px) scale(${0.7 + 0.3 * p})`;
      if (!l.anchor) return;
      const a = proj(l.anchor()), lx = Math.max(x + 20, Math.min(x + w - 20, a.x)), ly = a.y < y ? y : y + h;
      lines += `<line x1="${lx}" y1="${ly}" x2="${a.x}" y2="${a.y}" opacity="${kk}"/><circle cx="${a.x}" cy="${a.y}" r="${12 * p}" opacity="${kk}"/>`;
    });
    svg.innerHTML = lines; svg2.innerHTML = over;
    return {};
  };
  const resize = () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize();
  return {render, resize};
});
