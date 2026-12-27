import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createFigure, createGabriel, UNIT} from '../../personagem/gabriel/textura.js';
import Dad from '../../personagem/familia/pai.mjs'; // kept out of git while the repository is public (see .gitignore)
import {createChar} from '../franklin/stick.js';
import {basic, casts, ex, lambert, plane} from '../gabriel/kit.js';
import {at, box, cyl, sky, sign, solid, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "This driver is not cutting the line." A true claim that sounds wrong: the zipper merge. Gabriel is the driver everyone in
// the line hates; his dad closes the gap. The last shot is frame 0 again (loop).
// World: 1 unit = 1 m, everybody drives towards +z on a one-way road, the lane at x = +LX (the driver's left) ends at z = 0.
// Shots from the front look towards -z, shots from behind look towards +z. render(t) is pure.

const B = TL.beats, DUR = TL.duration, LX = 1.08, GAP = 4.5, CX = 100;
const DEFAULTS = {duration: DUR, fps: 30, hud: {enabled: false, title: 'zipper', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const shotOf = (t) => (t < B.polite ? 'pass' : t < B.closes ? 'polite' : t < B.turns ? 'both' : t < B.dot ? 'zip' : t < B.fast ? 'compare' : t < B.here ? 'fast' : t < B.nobody ? 'right' : t < B.end ? 'blocked' : 'pass');
const V = new THREE.Vector3();
const COL = {red: ['#e2412e', '#b83224'], blue: ['#3c7be0', '#2b5cb0'], amber: ['#f6b73c', '#c98d1c'], teal: ['#2fa79b', '#207a72'], white: ['#eef1f6', '#c4cad6'], plum: ['#8a62c8', '#66469a']};

// where the car (or the tooth) number u stands: u = 0 is at the merge point, one car after another beyond it (GAP apart),
// two lanes at half the pace before it
const zip = (u) => { if (u >= -1.2) return u * GAP; const a = Math.min(1.8, -1.2 - u); return -1.2 * GAP - (GAP * a - (GAP / 2) * (a * a) / 3.6) - (GAP / 2) * Math.max(0, -3 - u); };
const xl = (u) => lerp(LX, -LX, smooth((u + 1.05) / 1.1)); // the left lane slides into the right one

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = sky('#5f9ede', '#ffe2cc');
  const camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.05, 600);
  scene.add(new THREE.HemisphereLight('#ffffff', '#a9bfe0', 1.55));
  const sun = new THREE.DirectionalLight('#fff0dc', 1.7);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90});
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target);

  // ---- road. It follows the camera in steps, so it never ends.
  const flat = (w, h, color, y, o = 1) => { const m = plane(w, h, basic(color, o)); m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };
  const land = new THREE.Group(); scene.add(land);
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), lambert('#8fd07a')); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; land.add(at(g, 0, -0.06, 0)); }
  { const r = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 420), lambert('#666c7d')); r.rotation.x = -Math.PI / 2; r.receiveShadow = true; land.add(at(r, 0, -0.01, 0)); }
  land.add(at(flat(0.12, 420, '#f4f1e4', 0.004), -2.32, 0.004, 0), at(flat(0.12, 420, '#ffd23f', 0.004), 2.32, 0.004, 0));
  const dashes = new THREE.Group(); scene.add(dashes); for (let i = -40; i < 40; i++) dashes.add(at(flat(0.12, 1.5, '#f4f1e4', 0.004), 0, 0.004, i * 4));
  const woods = [...Array(64)].map((_, i) => { const g = casts(tree(2.8 + hash(i) * 2.4)); scene.add(g); return g; });
  const hills = [[-34, 26, 9], [30, 30, 11], [2, 44, 13]].map(([x, r, h]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), lambert('#7cc46c')); m.scale.set(r, h, r * 0.4); scene.add(m); return {m, x}; });

  // ---- the closed lane: cones on the taper, a barrier, the sign before it
  const cone = () => { const g = new THREE.Group(); g.add(at(box(0.5, 0.06, 0.5, '#e8631f', 0.02), 0, 0.03, 0), at(cyl(0.05, 0.19, 0.72, '#ff7a2b', 14, 0.02), 0, 0.42, 0), at(cyl(0.105, 0.135, 0.15, '#ffffff', 14, 0), 0, 0.47, 0)); return casts(g); };
  const works = (x0, n = 9) => {
    const g = new THREE.Group(), cones = [];
    for (let i = 0; i < n; i++) { const k = i / (n - 1), c = cone(); cones.push(c); g.add(at(c, lerp(2.15, 0.12, Math.min(1, k * 1.5)), 0, -1.4 + 6.6 * k)); }
    for (let i = 0; i < 9; i++) g.add(at(cone(), 0.12, 0, 6.4 + i * 2.4));
    const b = new THREE.Group(); for (const y of [0.55, 0.95]) { b.add(at(box(1.9, 0.26, 0.08, '#ffffff', 0.02), 0, y, 0)); for (let i = 0; i < 4; i++) { const s = plane(0.2, 0.26, basic('#ff7a2b')); s.rotation.y = Math.PI; b.add(at(s, -0.72 + i * 0.48, y, -0.046)); } }
    for (const x of [-0.8, 0.8]) b.add(at(box(0.08, 1.15, 0.08, '#4a5164', 0.015), x, 0.56, 0.06)); g.add(casts(at(b, 1.25, 0, 4.6)));
    g.position.x = x0; scene.add(g); return {g, cones};
  };
  const site = works(0);
  const board = (text, w, h) => { const g = new THREE.Group(), s = sign(w, h, 640, Math.round((640 * h) / w), (c, W, H) => { c.fillStyle = '#ff9a2b'; c.fillRect(0, 0, W, H); c.strokeStyle = '#1d1b2e'; c.lineWidth = 18; c.strokeRect(20, 20, W - 40, H - 40); c.fillStyle = '#1d1b2e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 102px Inter'; text.forEach((l, i) => c.fillText(l, W / 2, (H * (i + 0.5 + 0.12 * (1 - i) - 0.03)) / text.length)); }); s.mesh.rotation.y = Math.PI; g.add(at(box(w + 0.12, h + 0.12, 0.08, '#1d1b2e', 0.02), 0, 0, 0.05), s.mesh); for (const x of [-w * 0.32, w * 0.32]) g.add(at(box(0.09, 2.4, 0.09, '#4a5164', 0.015), x, -1.6, 0.12)); scene.add(casts(g)); return g; };
  const warn = board(['LEFT LANE', 'CLOSED'], 2.3, 1.15), warn2 = board(['LEFT LANE', 'CLOSED', 'AHEAD'], 2.6, 1.7);

  // ---- cars. Nose at +z. open: no roof.
  const rod = (p, q, r, color) => { const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), m = cyl(r, r, a.distanceTo(b), color, 8, 0.016); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return m; };
  const makeCar = (name, open = false) => {
    const [c, d] = COL[name], g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    body.add(at(box(1.72, 0.56, 3.86, c, 0.026), 0, 0.56, 0), at(box(1.6, 0.14, 1.16, c, 0.022), 0, 0.88, 1.28), at(box(1.6, 0.14, open ? 1.0 : 0.72, c, 0.022), 0, 0.88, open ? -1.38 : -1.52));
    for (const s of [-1, 1]) body.add(at(box(0.12, 0.16, open ? 1.7 : 2.0, c, 0.022), s * 0.8, 0.88, open ? -0.05 : -0.2), at(box(0.34, 0.2, 0.08, '#fff4c4', 0.018), s * 0.6, 0.68, 1.94), at(box(0.32, 0.18, 0.08, '#ff4a36', 0.018), s * 0.62, 0.7, -1.94));
    body.add(at(box(1.76, 0.2, 0.14, '#e3e7ef', 0.02), 0, 0.36, 1.95), at(box(1.76, 0.2, 0.14, '#e3e7ef', 0.02), 0, 0.36, -1.95), at(box(0.66, 0.16, 0.05, '#1d2233', 0), 0, 0.66, 1.95), at(box(0.46, 0.2, 0.04, '#ffffff', 0.012), 0, 0.4, 2.03), at(box(0.46, 0.2, 0.04, '#ffffff', 0.012), 0, 0.4, -2.03));
    body.add(at(box(1.46, 0.1, 1.9, '#2b3146', 0), 0, 0.86, -0.2), at(box(1.46, 0.16, 0.2, '#2b3146', 0.012), 0, 0.98, 0.62));
    for (const x of [-0.36, 0.36]) body.add(at(box(0.5, open ? 0.5 : 0.66, 0.14, '#39415c', 0.016), x, open ? 1.1 : 1.2, -0.42));
    const sw = solid(new THREE.TorusGeometry(0.19, 0.026, 8, 28), '#1d2233', 0.008); sw.rotation.x = -0.35; body.add(at(sw, 0.36, open ? 1.0 : 0.96, 0.5));
    if (open) {
      body.add(rod([-0.74, 0.94, 0.82], [-0.67, 1.24, 0.64], 0.035, c), rod([0.74, 0.94, 0.82], [0.67, 1.24, 0.64], 0.035, c), rod([-0.67, 1.24, 0.64], [0.67, 1.24, 0.64], 0.035, c));
      body.add(at(box(1.4, 0.2, 0.42, d, 0.02), 0, 1.0, -0.96));
    } else {
      for (const s of [-1, 1]) body.add(rod([s * 0.76, 0.94, 0.84], [s * 0.64, 1.98, 0.42], 0.045, c), rod([s * 0.76, 0.94, -1.24], [s * 0.64, 1.98, -0.94], 0.05, c), rod([s * 0.78, 0.94, -0.42], [s * 0.66, 1.98, -0.36], 0.04, c));
      body.add(at(box(1.46, 0.1, 1.52, c, 0.024), 0, 2.02, -0.26));
      const back = plane(1.36, 1.02, basic('#2b3146', 1, {side: THREE.DoubleSide})); back.rotation.x = 0.27; body.add(at(back, 0, 1.45, -1.06));
      const glass = plane(1.3, 1.02, basic('#bfe6fb', 0.2, {side: THREE.DoubleSide})); glass.rotation.x = -0.38; glass.renderOrder = 10; body.add(at(glass, 0, 1.45, 0.66));
      const rear = plane(1.12, 0.62, basic('#a9d4ee', 1)); rear.rotation.set(0.27, Math.PI, 0, 'XYZ'); body.add(at(rear, 0, 1.5, -1.12));
    }
    const blink = [at(box(0.16, 0.14, 0.1, '#ffb02e', 0.014), -0.82, 0.68, 1.92), at(box(0.16, 0.14, 0.1, '#ffb02e', 0.014), -0.82, 0.7, -1.92)]; body.add(...blink);
    for (const x of [-0.8, 0.8]) for (const z of [1.2, -1.2]) { const w = cyl(0.36, 0.36, 0.24, '#1d2233', 22, 0.018); w.rotation.z = Math.PI / 2; g.add(at(w, x, 0.34, z)); const r = cyl(0.19, 0.19, 0.03, '#e9edf5', 14, 0.008); r.rotation.z = Math.PI / 2; g.add(at(r, x + Math.sign(x) * 0.13, 0.34, z)); }
    casts(g); scene.add(g);
    const halo = solid(new THREE.TorusGeometry(0.4, 0.055, 10, 36), new THREE.MeshBasicMaterial({color: '#ffe15a', toneMapped: false}), 0.02); halo.rotation.x = Math.PI / 2 - 0.18; halo.visible = false; g.add(at(halo, 0.1, 2.55, 0));
    const glow = [-0.62, 0.62].map((x) => { const m = plane(0.5, 0.34, basic('#ff3b2e', 0.45)); m.rotation.y = Math.PI; m.renderOrder = 4; body.add(at(m, x, 0.7, -2.0)); return m; });
    return {g, body, blink, halo, glow, name};
  };
  // his convertible and a line of N cars with somebody at the wheel
  const red = makeCar('red', true), gab = createGabriel(THREE, 2.6); red.body.add(gab.mesh); gab.mesh.renderOrder = 6;
  const NC = 18, LOOK = ['gran', 'cowboy', 'suit', 'mom20', 'woz', 'nb1', 'lady', 'tourist', 'wayneOld'];
  const line = [...Array(NC)].map((_, i) => { const c = makeCar(i % 2 ? 'blue' : 'amber'), p = createChar(THREE, LOOK[i % LOOK.length]); p.mesh.scale.setScalar(1.04); p.mesh.renderOrder = 2; c.body.add(at(p.mesh, 0.34, -0.04, -0.08)); return {...c, p, last: ''}; });
  const face = (c, s) => { const k = JSON.stringify(s); if (k !== c.last) { c.last = k; c.p.draw(s); } };
  const dadCar = makeCar('teal'), dad = createFigure(THREE, Dad, 2.6); dadCar.body.add(dad.mesh); dad.mesh.renderOrder = 2;
  const seat = (f, x, y, z, s) => { f.mesh.position.set(x, y, z); f.mesh.scale.setScalar(s); };
  const face2cam = (f, car) => { f.mesh.rotation.y = Math.atan2(camera.position.x - car.g.position.x - f.mesh.position.x, camera.position.z - car.g.position.z) * 0.8; };
  // the comparison: two roads, six cars each
  const pair = [1, -1].map((s) => { const x = CX + s * 4.5; const r = flat(5.4, 160, '#666c7d', 0); scene.add(at(r, x, 0, -10)); for (let i = 0; i < 14; i++) scene.add(at(flat(0.12, 1.5, '#f4f1e4', 0.01), x, 0.012, 2 - i * 3.4)); const w = works(x, 7); return {x, w, cars: [...Array(6)].map((_, i) => makeCar(i % 2 ? 'blue' : 'amber'))}; });
  const lawn = flat(60, 160, '#8fd07a', -0.02); scene.add(at(lawn, CX, -0.02, -10));
  // zipper teeth that ride with the cars
  const NT = 64, teeth = [...Array(NT)].map((_, i) => { const m = box(1.15, 0.12, 0.42, i % 2 ? '#ffe09a' : '#a9c9ff', 0.03); scene.add(m); return m; });
  const pt = (f, ux, uy) => { f.mesh.updateWorldMatrix(true, false); return f.mesh.localToWorld(V.set(ux * UNIT, (466 - uy) * UNIT, 0.01)).toArray(); };

  // ---- overlay
  const app = document.getElementById('app'), ov = document.createElement('div');
  ov.className = 'ov'; ov.innerHTML = '<div class="flash"></div><svg class="lines"></svg><div class="hook"></div><div class="src">SOURCE: MINNESOTA DOT</div>'; app.appendChild(ov);
  const [svg, h1, flash, src] = ['.lines', '.hook', '.flash', '.src'].map((q) => ov.querySelector(q));
  if (cfg.clean) ov.style.display = 'none';
  const T0 = 'THIS DRIVER IS<br><span class="good">NOT</span> CUTTING<br>THE LINE.';
  const HOOKS = [
    {a: 0, b: B.polite, html: T0, f: 0},
    {a: B.polite, b: B.longer, html: 'THE <span class="hot">POLITE</span> ONES', f: 1},
    {a: B.longer, b: B.closes, html: 'ARE MAKING IT<br><span class="bad">LONGER.</span>', f: 1},
    {a: B.closes, b: B.both, html: 'LANE CLOSED?<br><span class="hot">CRAWLING?</span>', f: 1},
    {a: B.both, b: B.turns, html: 'USE <span class="good">BOTH LANES</span><br>UP TO THE CONES.', f: 1},
    {a: B.turns, b: B.zipper, html: 'THEN <span class="good">TAKE TURNS.</span>', f: 1},
    {a: B.zipper, b: B.dot, html: 'LIKE A <span class="hot">ZIPPER.</span>', f: 1},
    {a: B.dot, b: B.shorten, html: 'SAME CARS.<br><span class="hot">SAME ROAD.</span>', f: 1},
    {a: B.shorten, b: B.fast, html: 'UP TO <span class="good">40%</span><br><span class="good">SHORTER.</span>', f: 1},
    {a: B.fast, b: B.early, html: '<span class="hot">MOVING FAST?</span>', f: 1},
    {a: B.early, b: B.here, html: 'MERGE <span class="good">EARLY.</span>', f: 1},
    {a: B.here, b: B.right, html: 'BUT HERE...', f: 1},
    {a: B.right, b: B.nobody, html: "<span class=\"good\">HE'S RIGHT.</span>", f: 1},
    {a: B.nobody, b: B.ever, html: 'AND <span class="bad">NOBODY</span><br>IN THIS LINE...', f: 1},
    {a: B.ever, b: B.end, html: '...WILL LET<br><span class="bad">HIM MERGE.</span>', f: 1},
    {a: B.end, b: 99, html: T0, f: 1},
  ];
  const LBL = [
    {a: B.closes + 0.1, b: B.closes + 1.0, cls: 'bad', html: 'EMPTY LANE', anchor: () => [LX, 0.1, -13], box: [60, 1500]},
    {a: B.dot + 0.1, b: B.fast - 0.05, cls: 'bad', html: 'MERGE EARLY', anchor: () => [CX + 4.5, 0.1, 1.2], box: [80, 440]},
    {a: B.dot + 0.1, b: B.fast - 0.05, cls: 'good', html: 'ZIPPER', anchor: () => [CX - 4.5, 0.1, 1.2], box: [690, 440]},
  ].map((l) => { const el = document.createElement('div'); el.className = `lbl ${l.cls || ''}`; el.innerHTML = l.html; ov.appendChild(el); return {...l, el}; });
  const proj = (p) => { const v = new THREE.Vector3(...p).project(camera); return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight}; };
  const look = (px, py, pz, tx, ty, tz, fov = 38) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
  const word = (p, text, k, size, rot, fill = '#ffffff') => (k <= 0.01 ? '' : `<text transform="translate(${p.x} ${p.y}) rotate(${rot}) scale(${k})" text-anchor="middle" style="font:900 ${size}px Inter;fill:${fill};stroke:#1d1b2e;stroke-width:${size * 0.24};paint-order:stroke;stroke-linejoin:round">${text}</text>`);
  const check = (x, y, s, ok) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="92" style="fill:${ok ? '#3fcf6b' : '#ff5a3c'};stroke:#1d1b2e;stroke-width:14"/><path d="${ok ? 'M-42 4 L-12 36 L46 -32' : 'M-34 -34 L34 34 M34 -34 L-34 34'}" style="fill:none;stroke:#ffffff;stroke-width:26;stroke-linecap:round;stroke-linejoin:round"/></g>`;

  // zipper drawn on a card: closed at the top, open at the bottom, like the road
  const zipper = (x, y, k, t) => {
    if (k <= 0.01) return '';
    const H = 330, sl = 20, d = (v) => (v < sl ? 0 : 62 * smooth((v - sl) / 280)), P = 46, off = (t * 125) % P;
    const tape = (s) => { let a = '', b = ''; for (let v = -H; v <= H; v += 30) { a += `${v === -H ? 'M' : 'L'}${s * (d(v) + 8)} ${v} `; b = `L${s * (d(v) + 74)} ${v} ` + b; } return `<path d="${a}${b}Z" fill="#3b4664" stroke="#1d1b2e" stroke-width="8" stroke-linejoin="round"/>`; };
    let teeth2 = ''; for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const v = -H + 24 + i * P - off + (s > 0 ? P / 2 : 0); if (v < -H + 14 || v > H - 14) continue; teeth2 += `<rect x="${s * d(v) + (s > 0 ? -12 : -42)}" y="${v - 10}" width="54" height="20" rx="7" fill="${s > 0 ? '#5f9bff' : '#f6b73c'}" stroke="#1d1b2e" stroke-width="6"/>`; }
    return `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-158" y="${-H - 26}" width="316" height="${2 * H + 52}" rx="26" fill="#fbf3df" stroke="#1d1b2e" stroke-width="10"/>${tape(-1)}${tape(1)}${teeth2}<path d="M-46 ${sl - 62} L46 ${sl - 62} L62 ${sl + 46} Q0 ${sl + 78} -62 ${sl + 46}Z" fill="#e9eef6" stroke="#1d1b2e" stroke-width="9" stroke-linejoin="round"/><rect x="-15" y="${sl - 20}" width="30" height="130" rx="14" fill="#c9d2e2" stroke="#1d1b2e" stroke-width="8"/></g>`;
  };

  const render = (t) => {
    const shot = shotOf(t), w = t >= B.end ? t - DUR : t, front = ['pass', 'polite', 'right', 'blocked'].includes(shot), cmp = shot === 'compare';
    let lines = '', fl = 0;
    const base = {crop: 'bust', time: t, blink: 0};
    line.forEach((c) => { c.g.visible = !cmp; c.g.rotation.y = 0; c.halo.visible = false; c.body.position.y = 0; c.p.mesh.visible = front; });
    red.g.visible = !cmp; red.g.rotation.y = 0; red.body.position.y = 0.012 * Math.sin(t * 23); gab.mesh.visible = true; dadCar.g.visible = false; dadCar.g.rotation.y = 0;
    site.g.visible = warn.visible = false; warn2.visible = false; teeth.forEach((m) => { m.visible = false; });
    pair.forEach((p) => { p.w.g.visible = cmp; p.cars.forEach((c) => { c.g.visible = cmp; }); }); lawn.visible = cmp;
    let brake = true;
    const blinkOn = Math.floor(t * 3.2) % 2 === 0;

    if (shot === 'pass') {
      // he rolls past the line; the camera backs away in front of him
      const G = -198.4 + 2.5 * w, bob = 0.02 * Math.sin(w * 5);
      red.g.position.set(LX, 0, G);
      look(0.6, 2.75, G + 8.5, 0.5, 1.5, G + 0.2);
      line.forEach((c, i) => { const top = Math.floor((G + 5.6) / GAP), n = top - ((((top - i) % NC) + NC) % NC), z = n * GAP; c.g.position.set(-LX, 0, z); const rel = z - G, near = clamp01(1 - Math.abs(rel + 1) / 14), s = Math.sin(t * 13 + n * 2); c.body.position.y = 0.02 * near * Math.max(0, s);
        face(c, {expr: 'angry', lookX: rel < 1 ? 0.9 : 0.4, lookY: 0, talk: Math.round((0.5 + 0.5 * Math.sin(w * 9 + n * 2.4)) * 4) / 4, armL: [10, 6], armR: n % 2 ? [150 + 14 * Math.round(Math.sin(w * 12 + n)), 168] : [40, 30]}); });
      seat(gab, 0.3, 0.27 + bob, -0.02, 1.12); face2cam(gab, red);
      gab.draw({...base, view: 0, ...ex('cool', 'smile', 0.35), jaw: 0, glasses: 'sun', tilt: 4 * Math.sin(w * 2.6), gx: 0, hair: 4 * Math.sin(w * 6), target: [-60, 176], farTarget: [62, 176]});
      const at0 = [[-LX - 0.2, 1.0, G + 1.6], [-LX - 0.2, 2.2, G - 5]];
      [[0.0, 0, -9], [0.62, 1, 8], [1.24, 0, -7]].forEach(([a, i, r], j) => { const k = w >= a ? pop(w, a - (j ? 0 : 0.4), 0.18) * (1 - sm(w, a + 0.48, 0.12)) : 0, p = proj(at0[i]); lines += word({x: Math.max(180, p.x), y: p.y}, 'HONK!', k, i ? 64 : 92, r, '#ffd23f'); });
    } else if (shot === 'polite') {
      // the polite ones, halo and all; the camera climbs and there is no end to them
      const Z = -400, k = easeInOutCubic((t - B.longer + 0.45) / 1.35);
      red.g.position.set(LX, 0, Z - 60);
      look(lerp(-0.62, 0.9, k), lerp(1.95, 11.5, k), Z + lerp(6.0, 13, k), lerp(-0.72, -0.1, k), lerp(1.62, 0, k), Z + lerp(0, -13, k));
      line.forEach((c, i) => { c.g.position.set(-LX, 0, Z - i * GAP); c.halo.visible = true; const h = pop(t, B.polite + 0.12 + i * 0.07, 0.25); c.halo.scale.setScalar(Math.max(0.001, h)); c.halo.position.y = 2.5 + 0.05 * Math.sin(t * 4 + i);
        face(c, {expr: i ? 'smug' : 'neutral', lookX: 0, lookY: 0, blink: i === 0 && t > 2.75 && t < 2.83, armL: [20, 10], armR: i ? [20, 10] : [140 + 16 * Math.round(Math.sin(t * 11)), 165]}); });
      const g = sm(t, B.longer - 0.1, 0.95);
      if (g > 0.02) { const z0 = Z + 1.5, z1 = lerp(z0 - 2, Z - 30, g), L = (x, z) => { const p = proj([x, 0.03, z]); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; };
        lines += `<path d="M${L(0.72, z0)} L${L(1.52, z0)} L${L(1.52, z1 + 5)} L${L(2.15, z1 + 5)} L${L(1.12, z1)} L${L(0.1, z1 + 5)} L${L(0.72, z1 + 5)}Z" fill="#ff5a3c" stroke="#1d1b2e" stroke-width="10" stroke-linejoin="round"/>`; }
    } else if (shot === 'both' || shot === 'zip') {
      // from behind and above: the line folds into two lanes, then the cars take turns
      site.g.visible = warn.visible = true; warn.position.set(3.7, 2.75, -7.5); brake = shot === 'both';
      const flow = shot === 'zip' ? 1.25 * (t - B.turns - 0.25 * smooth((t - B.turns) / 0.5)) : 0, open = easeInOutCubic((t - B.both - 0.05) / 1.5), kz = easeInOutCubic((t - B.both - 0.45) / 1.5);
      const place = (c, j) => {
        const u = -j - 0.55 + flow, odd = j % 2 !== 0, own = c === red, kx = own ? 1 : clamp01(open * 1.6 - (j % 5) * 0.1), z = own ? lerp(-21, zip(u), smooth((t - B.closes) / 2.3)) : lerp(own ? lerp(-21, -1.55 * GAP, smooth((t - B.closes) / 2.3)) : (u + (j > 1 ? 1 : 0)) * GAP, zip(u), own ? 1 : kz), zq = shot === 'zip' ? zip(u) : z;
        c.g.position.set(odd ? lerp(-LX, xl(u), shot === 'zip' || own ? 1 : kx) : -LX, 0, zq);
        const d = 0.01, dx = odd ? (xl(u + d) - xl(u - d)) * (shot === 'zip' ? 1 : 0) : 0, dz = zip(u + d) - zip(u - d); c.g.rotation.y = Math.atan2(dx, dz) * 0.5 + (shot === 'both' && odd && !own ? 0.35 * Math.sin(kx * Math.PI) : 0);
      };
      place(red, 1); line.forEach((c, i) => { if (i === 0) c.g.visible = false; else place(c, i === NC - 1 ? 0 : i + 1); });
      if (shot === 'both') { const k = easeInOutCubic((t - B.cones + 0.15) / 1.0); look(0.35, lerp(18, 15, k), lerp(-27, -19, k), lerp(0.35, 0.2, k), 0, lerp(-5.5, 0.6, k)); }
      else { const k = sm(t, B.turns, 2.9); look(lerp(0.2, 0.95, k), lerp(20, 24, k), lerp(-15, -13.5, k), lerp(0.2, 0.95, k), 0, lerp(1.2, 0.6, k)); }
      site.cones.forEach((c, i) => { const b = t - B.cones - i * 0.05; c.position.y = b > 0 && b < 0.35 ? 0.5 * Math.sin((b / 0.35) * Math.PI) : 0; });
      seat(gab, 0.32, 0.5, -1.2, 1.12); gab.draw({...base, view: 180, ...ex('cool'), jaw: 0, hair: 3 * Math.sin(t * 5)}); gab.mesh.rotation.set(0.72, Math.PI, 0);
      const zk = sm(t, B.zipper - 0.12, 0.3);
      if (shot === 'zip') lines += zipper(160, 1200, 0.86 * pop(t, B.zipper - 0.1, 0.3), t);
      if (shot === 'zip' && zk > 0) {
        teeth.forEach((m, i) => { const u = 3.4 - i * 0.17 + ((flow * 1) % 0.34), odd = i % 2 !== 0; const s = pop(t, B.zipper - 0.12 + i * 0.008, 0.25); m.visible = s > 0.01; m.position.set((odd ? xl(u) : -LX) + (odd ? 0.32 : -0.32) * (u > -1.1 ? 1 : 1), 0.06, zip(u)); m.scale.setScalar(Math.max(0.001, s)); });
      }
    } else if (cmp) {
      brake = false;
      const k = easeInOutCubic((t - B.shorten) / 1.25);
      pair.forEach((p, i) => p.cars.forEach((c, j) => { const odd = j % 2 !== 0, z0 = -2.6 - j * GAP, z1 = -2.6 - Math.floor(j / 2) * 5.0 - (odd ? 1.3 : 0), kk = i ? k : 0, kx = i ? easeInOutCubic((t - B.shorten - 0.04 * j) / 0.6) : 0; c.g.position.set(p.x - LX + (odd ? 2 * LX * kx : 0), 0, lerp(z0, z1, kk)); c.g.rotation.y = odd ? 0.3 * Math.sin(clamp01(kx) * Math.PI) : 0; }));
      look(CX, 74, -15.4, CX, 0, -9.6, 38);
      const g = pop(t, B.forty - 0.1, 0.35); src.style.opacity = sm(t, B.dot + 0.3, 0.2) * (1 - sm(t, B.fast - 0.1, 0.1));
      if (t > B.shorten + 0.6) {
        const a = proj([CX - 4.5, 0, -2.6 - 5 * GAP - 2]), b = proj([CX - 4.5, 0, lerp(-23, -17.4, sm(t, B.shorten + 0.6, 0.45))]), x = a.x, d = `M${x - 60} ${a.y} L${x + 60} ${a.y} M${x} ${a.y} L${x} ${b.y + 6} M${x - 40} ${b.y + 44} L${x} ${b.y} L${x + 40} ${b.y + 44}`;
        lines += [[36, '#1d1b2e'], [17, '#7be08a']].map(([sw, c]) => `<path d="${d}" style="fill:none;stroke:${c};stroke-width:${sw};stroke-linecap:round;stroke-linejoin:round"/>`).join('') + word({x: x + 10, y: (a.y + b.y) / 2 + 80}, '−40%', g, 150, -4, '#7be08a');
      }
    } else if (shot === 'fast') {
      // no backup, everybody at speed: he moves over long before the cones
      brake = false; warn2.visible = true;
      const G = 1000 + 19 * (t - B.fast), kx = easeInOutCubic((t - B.early + 0.25) / 1.0); warn2.position.set(3.9, 2.95, 1019);
      red.g.position.set(lerp(LX, -LX, kx), 0, G); red.g.rotation.y = -0.2 * Math.sin(kx * Math.PI); red.body.rotation.z = 0;
      { const cx = 0.38 * red.g.position.x; look(cx + 0.1, 3.9, G - 11.2, cx, 1.0, G + 1.4); }
      line.forEach((c, i) => { c.g.position.set(-LX, 0, i < 5 ? G + [19, 36, -40, 58, 84][i] + 0.6 * (t - B.fast) : -9999); });
      seat(gab, 0.32, 0.3, -0.3, 1.12); gab.draw({...base, view: 180, ...ex('cool'), jaw: 0, hair: 9 * Math.sin(t * 17), tilt: 2 * Math.sin(t * 5)}); gab.mesh.rotation.set(0, Math.PI + 0.03, 0);
      for (let i = 0; i < 16; i++) { const u = (t * 2.4 + hash(i * 7)) % 1, an = lerp(-0.12, 1.12, hash(i * 3)) * Math.PI, r0 = lerp(430, 1150, u * u), r1 = r0 + 60 + 190 * u, c = Math.cos(an), q = Math.sin(an); if (Math.abs(c) < 0.42) continue; lines += `<line x1="${540 + c * r0}" y1="${560 + q * r0}" x2="${540 + c * r1}" y2="${560 + q * r1}" style="stroke:#ffffff;stroke-width:${6 + 8 * u}" opacity="${0.6 * Math.sin(u * Math.PI)}"/>`; }
    } else {
      // at the cones: he is right, and nobody lets him in
      site.g.visible = true;
      const own = -5.0, u = t - B.nobody, bl = shot === 'blocked', close = bl ? easeInOutCubic((u - 0.35) / 0.55) : 0, creep = bl ? 0.1 * Math.max(0, Math.sin(u * 9)) * (u > 0.95 ? 1 : 0) : 0;
      red.g.position.set(LX - (bl ? 0.12 * inOut(u, 0.1, 0.5, 0.15) : 0), 0, own); red.g.rotation.y = -0.1 * (bl ? inOut(u, 0.05, 0.5, 0.15) : sm(t, B.here + 0.2, 0.4));
      line.forEach((c, i) => { c.g.position.set(-LX, 0, i < 3 ? 1.2 + i * GAP + 0.9 : own - (bl ? 9.6 : 5.0) - (i - 3) * GAP + close * 4.2); c.g.visible = !(bl && i < 3); face(c, {expr: bl ? 'bored' : 'angry', lookX: bl ? -0.6 : 0.8, lookY: bl ? -1 : 0, armL: [20, 10], armR: [20, 10]}); });
      dadCar.g.visible = bl; dadCar.g.position.set(-LX, 0, lerp(own - 5.2, own + 0.55, close) + creep);
      if (!bl) { const k = sm(t, B.here, 1.8); look(1.02, 1.95, own + 5.1 - 0.35 * k, 1.12, 1.5, own); }
      else { const k = sm(t, B.nobody, 0.5), z = sm(t, B.ever + 0.1, 1.2); look(lerp(0.45, 0.12, k), 2.25, own + lerp(8.8, 9.6, k) - 0.3 * z, lerp(0.4, 0.12, k), 1.5, own); }
      seat(gab, 0.3, 0.27, -0.02, 1.12); face2cam(gab, red);
      if (!bl) gab.draw({...base, view: 0, ...ex('cool', 'smile', sm(t, B.right, 0.25)), jaw: 0, glasses: t < B.right - 0.05 ? 'sun' : '', tilt: 5 * inOut(t, B.right, B.right + 0.5, 0.15), gx: 0, target: [-60, 176], farTarget: [62, 176], blink: inOut(t, B.right + 0.55, B.right + 0.62, 0.05)});
      else gab.draw({...base, view: lerp(0, -28, sm(u, 0.75, 0.2)), ...ex('smile', 'panic', sm(u, 0.75, 0.2)), ...(t > B.ever + 0.35 ? {jaw: 12 + 8 * Math.abs(Math.sin(t * 9))} : {jaw: 0}), gx: -0.6 * sm(u, 0.7, 0.2), target: [-60, 176], farTarget: [62, 176]});
      seat(dad, 0.32, 0.15, -0.02, 1.14); face2cam(dad, dadCar);
      dad.draw({...base, id: 'dad', view: 0, ...ex('mad'), headView: 16 * Math.sin((t - B.merge + 0.2) * 13) * inOut(t, B.merge - 0.2, B.end - 0.1, 0.12), jaw: 0, gx: 0.8 * inOut(t, B.ever, B.merge - 0.15, 0.12), target: [-60, 176], farTarget: [62, 176], blink: inOut(u, 1.45, 1.53, 0.05), whisk: 3 * creep});
      if (!bl && t >= B.right - 0.02) lines += check(250, 760, pop(t, B.right - 0.02, 0.3), true);
      if (bl && u > 0.75) { const p = proj([LX + 0.34, 2.35, own]); lines += word({x: Math.min(840, p.x + 40), y: p.y - 30}, 'DAD?!', pop(t, B.ever + 0.3, 0.2), 110, 6, '#ffd23f'); }
    }
    if (t >= B.end) fl = 0;

    // world that follows the camera
    const cz = camera.position.z, cx = cmp ? 0 : 0; land.visible = dashes.visible = !cmp; land.position.z = cz; dashes.position.z = Math.round(cz / 4) * 4;
    const dir = front ? -1 : 1, i0 = Math.floor(cz / 5);
    woods.forEach((g, i) => { g.visible = !cmp; const s = i % 2 ? 1 : -1, n = i0 + dir * (Math.floor(i / 2) - 5), h = n * 2 + (s > 0 ? 1 : 0); g.position.set(cx + s * (5.4 + hash(h * 1.7) * 4.5), 0, n * 5 + hash(h) * 2); g.scale.setScalar(0.8 + 0.5 * hash(h * 3.1)); });
    hills.forEach(({m, x}) => { m.visible = !cmp; m.position.set(x, -1, cz + dir * 150); });
    const fz = cmp ? -15 : camera.position.z + dir * 14; sun.target.position.set(cmp ? CX : 0, 0, fz); sun.position.set((cmp ? CX : 0) + 12, 34, fz + (front ? 16 : -14));
    [red, dadCar, ...line].forEach((c) => c.glow.forEach((m) => { m.visible = brake && !front; }));
    red.blink.forEach((m) => { m.visible = ['right', 'blocked', 'both', 'zip'].includes(shot) || (shot === 'fast' && t > B.early - 0.5 && t < B.early + 0.8) ? blinkOn : false; });
    [dadCar, ...line, ...pair.flatMap((p) => p.cars)].forEach((c) => c.blink.forEach((m) => { m.visible = false; }));
    if (!cmp) src.style.opacity = 0;
    renderer.render(scene, camera);
    if (cfg.clean) return {};

    // ---- overlay
    flash.style.opacity = fl;
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (h1.dataset.k !== hk.html) { h1.innerHTML = hk.html; h1.dataset.k = hk.html; }
    h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
    h1.style.transform = `scale(${hk.f ? 0.8 + 0.2 * pop(t, hk.a) : 1})`;
    LBL.forEach((l) => {
      const kk = inOut(t, l.a, l.b, 0.12);
      l.el.style.opacity = kk;
      if (kk <= 0.001) return;
      const p = pop(t, l.a, 0.3), bw = l.el.offsetWidth, bh = l.el.offsetHeight, [x, y] = l.box, a = proj(l.anchor()), lx = Math.max(x + 20, Math.min(x + bw - 20, a.x)), ly = a.y < y ? y : y + bh;
      l.el.style.transform = `translate(${x}px, ${y}px) scale(${0.7 + 0.3 * p})`;
      lines += `<line x1="${lx}" y1="${ly}" x2="${a.x}" y2="${a.y}" opacity="${kk}"/><circle cx="${a.x}" cy="${a.y}" r="${12 * p}" opacity="${kk}"/>`;
    });
    svg.innerHTML = lines;
    return {};
  };
  const resize = () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize();
  return {render, resize};
});
