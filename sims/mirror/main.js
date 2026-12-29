import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, keyed, lerp, smooth} from '../kit/util.js';
import {createFigure, createGabriel, UNIT} from '../../personagem/gabriel/textura.js';
import Dad from '../../personagem/familia/pai.mjs'; // kept out of git while the repository is public (see .gitignore)
import {createChar} from '../franklin/stick.js';
import {basic, casts, ex, lambert, plane} from '../gabriel/kit.js';
import {pickup, sedan} from '../gabriel/road.js';
import {at, box, cyl, sky, solid, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "If you can see your own car in this mirror, it's set wrong." Gabriel drives his dad's car with a truck in his blind spot.
// The mirrors are real: what the driver sees is rendered from the eye reflected in the glass, so turning the mirror out makes
// the car leave the picture and the truck enter it by geometry alone. The last line introduces the first one (loop).
// World: 1 unit = 1 m, the car stays at the origin with its nose at +z and the road slides. +x is the driver's left.

const B = TL.beats, DUR = TL.duration, LANE = 2.9, SPEED = 13;
const DEFAULTS = {duration: DUR, fps: 30, hud: {enabled: false, title: 'mirror', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const shotOf = (t) => (t < B.isnt ? 'drive' : t < B.truck ? 'glass' : t < B.lean ? 'truck' : t < B.now ? 'set' : t < B.hide ? 'top' : t < B.dad ? 'found' : t < B.end ? 'dad' : 'drive');
const V = new THREE.Vector3(), DEG = Math.PI / 180;
// yaw of the view in each side mirror, degrees away from straight back (positive = outwards)
const WRONG = -8, RIGHT = 17;
const EYE = [0.34, 1.5, 0];

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;
  const scene = new THREE.Scene();
  scene.background = sky('#5f9ede', '#ffe2cc');
  const camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.05, 600);
  scene.add(new THREE.HemisphereLight('#ffffff', '#a9bfe0', 1.55));
  const sun = new THREE.DirectionalLight('#fff0dc', 1.7);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70});
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target); sun.target.position.set(1, 0, -4);

  // ---- road, trees, hills
  const flat = (w, h, color, o = 1) => { const m = plane(w, h, basic(color, o)); m.rotation.x = -Math.PI / 2; return m; };
  const road = new THREE.Group(), home = new THREE.Group(); scene.add(road, home);
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), lambert('#8fd07a')); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(at(g, 0, -0.06, 0)); }
  { const r = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 500), lambert('#666c7d')); r.rotation.x = -Math.PI / 2; r.receiveShadow = true; road.add(at(r, 0, -0.01, 0)); }
  road.add(at(flat(0.13, 500, '#f4f1e4'), -4.45, 0.004, 0), at(flat(0.13, 500, '#ffd23f'), 4.45, 0.004, 0));
  const dashes = new THREE.Group(); road.add(dashes); for (let i = -36; i < 36; i++) for (const x of [-LANE / 2, LANE / 2]) dashes.add(at(flat(0.13, 1.8, '#f4f1e4'), x, 0.004, i * 5));
  const woods = [...Array(66)].map((_, i) => { const g = casts(tree(3 + hash(i) * 2.4)); road.add(g); return g; });
  for (const s of [-1, 1]) for (const [x, r, h] of [[-46, 34, 10], [44, 38, 12], [4, 50, 14]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), lambert('#7cc46c')); m.scale.set(r, h, r * 0.4); road.add(at(m, x, -1, s * 170)); }
  // his dad's driveway
  { const dr = flat(5, 14, '#c9ccd4'); home.add(at(dr, 0.2, 0.0, 0));
    const g = new THREE.Group(); g.add(at(box(13, 3.6, 1, '#f3e3c3', 0.03), 0, 1.8, 0), at(box(13.6, 0.3, 1.8, '#a5553f', 0.03), 0, 3.7, 0.2), at(box(4.2, 2.6, 0.12, '#ffffff', 0.03), 0.4, 1.3, 0.5));
    for (let i = 1; i < 5; i++) g.add(at(box(4.1, 0.05, 0.05, '#c4cad6', 0), 0.4, i * 0.52, 0.58));
    for (const x of [-4.2, 4.6]) g.add(at(box(1.7, 1.5, 0.12, '#ffffff', 0.025), x, 1.9, 0.5), at(box(1.45, 1.25, 0.05, '#9fd3f2', 0), x, 1.9, 0.58), at(box(0.07, 1.25, 0.06, '#ffffff', 0), x, 1.9, 0.6), at(box(1.9, 0.5, 0.5, '#49ad5c', 0.03), x, 0.3, 0.9));
    home.add(casts(at(g, 0, 0, -6.5))); for (const [x, z] of [[-9, -10], [-6, -12], [8, -11], [10.5, -9]]) home.add(casts(at(tree(6), x, 0, z))); }

  // ---- the car, the truck, the people
  const car = sedan('teal'); scene.add(car.g);
  const truck = pickup('amber'); scene.add(truck.g);
  const cow = createChar(THREE, 'cowboy', 1.4); cow.mesh.scale.setScalar(1.16); truck.body.add(at(cow.mesh, 0.4, 0.24, 0.12)); cow.mesh.renderOrder = 2;
  const gab = createGabriel(THREE, 2.6), dad = createFigure(THREE, Dad, 2.6); car.body.add(gab.mesh, dad.mesh); gab.mesh.renderOrder = 6; dad.mesh.renderOrder = 6;
  let lastCow = '';
  const cowboy = (s) => { const k = JSON.stringify(s); if (k !== lastCow) { lastCow = k; cow.draw(s); } };

  // ---- mirrors
  const rounded = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const glassGeo = (w, h, r, scale = 1) => { const g = new THREE.ShapeGeometry(rounded(w * scale, h * scale, r * scale), 8), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - p.getX(i) / (w * scale), p.getY(i) / (h * scale) + 0.5); return g; }; // the picture is drawn from behind the glass, so u runs backwards
  const rt = new THREE.WebGLRenderTarget(1080, 704, {type: THREE.HalfFloatType, samples: 4}), rcam = new THREE.PerspectiveCamera();
  const seen = new THREE.MeshBasicMaterial({map: rt.texture, toneMapped: false}), dull = basic('#a9d4ee');
  const sideMirror = (s) => {
    const g = new THREE.Group(), w = 0.46, h = 0.3, gl = new THREE.Mesh(glassGeo(w, h, 0.07), dull); gl.position.z = 0.012;
    const shell = solid(new THREE.ExtrudeGeometry(rounded(w + 0.07, h + 0.07, 0.1), {depth: 0.13, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2}), '#2fa79b', 0.018); shell.position.z = -0.145; g.add(shell, gl);
    car.body.add(at(box(0.1, 0.06, 0.07, '#207a72', 0.012), s * 0.9, 0.985, 0.82)); car.body.add(at(g, s * 1.1, 1.14, 0.74)); casts(g);
    return {g, gl, w, h, s, c: new THREE.Vector3(s * 1.1, 1.14, 0.74)};
  };
  const left = sideMirror(1), rightM = sideMirror(-1);
  const inside = (() => { const g = new THREE.Group(), w = 0.52, h = 0.17, gl = new THREE.Mesh(glassGeo(w, h, 0.05), dull); gl.position.z = 0.03; g.add(box(w + 0.05, h + 0.05, 0.05, '#1d2233', 0.012), gl); car.body.add(at(g, 0, 1.8, 0.42)); return {g, gl, w, h, s: 0, c: new THREE.Vector3(0, 1.8, 0.42)}; })();
  const n = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4();
  /** Turns a mirror so that somebody at `ref` sees the direction `deg` (outwards from straight back) in the middle of it. */
  const aim = (m, ref, deg, pitch = -2) => { const a = deg * DEG * (m.s || 1), p = pitch * DEG; n.set(Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p)).add(V.set(...ref).sub(m.c).normalize()).normalize(); r.crossVectors(UP, n).normalize(); u.crossVectors(n, r); m.g.quaternion.setFromRotationMatrix(M.makeBasis(r, u, n)); m.n = n.clone(); m.r = r.clone(); m.u = u.clone(); };
  /** Renders what an eye at `eye` sees in mirror m: an off-axis picture from the reflected eye through the glass. */
  const reflect = (m, eye) => {
    const c = m.c, e = V.set(...eye), d = e.clone().sub(c).dot(m.n), ghost = e.clone().addScaledVector(m.n, -2 * d), vr = m.r.clone().negate(), vu = m.u, vn = m.n.clone().negate(), near = Math.abs(d) * 1.002;
    const rel = c.clone().sub(ghost), cx = rel.dot(vr), cy = rel.dot(vu), k = near / Math.abs(d);
    rcam.position.copy(ghost); rcam.quaternion.setFromRotationMatrix(M.makeBasis(vr, vu, vn)); rcam.near = near; rcam.far = 600; rcam.updateMatrixWorld();
    rcam.projectionMatrix.makePerspective((cx - m.w / 2) * k, (cx + m.w / 2) * k, (cy + m.h / 2) * k, (cy - m.h / 2) * k, near, 600); rcam.projectionMatrixInverse.copy(rcam.projectionMatrix).invert();
    const hide = [gab.mesh, dad.mesh, car.rear, m.g, ...cones, car.front, inside.g], was = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; });
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, rcam); renderer.setRenderTarget(null); hide.forEach((o, i) => { o.visible = was[i]; });
  };
  // what each mirror covers, drawn on the road for the view from above
  const wedge = (x, z, a, b, len, color) => { const s = [[x, z], [x + Math.sin(a * DEG) * len, z - Math.cos(a * DEG) * len], [x + Math.sin(b * DEG) * len, z - Math.cos(b * DEG) * len]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.flatMap(([px, pz]) => [px, 0.03, pz]), 3)); const m = new THREE.Mesh(g, basic(color, 0.42, {side: THREE.DoubleSide})); m.renderOrder = 1; scene.add(m); return m; };
  const cones = [wedge(0, 0.42, -9, 21, 22, '#ffd23f'), wedge(1.1, 0.74, 6, 28, 13, '#ffd23f'), wedge(0.86, 0.2, 40, 118, 5.2, '#ffd23f')];
  // the mirror held up to the viewer
  const hud = new THREE.Scene(), ortho = new THREE.OrthographicCamera(0, 1080, 1920, 0, -10, 10), holder = new THREE.Group(); hud.add(holder);
  const big = (w, h, rad, k) => { const g = new THREE.Group(), f = (o, c, z) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(rounded(w * k + o, h * k + o, rad * k + o / 2), 8), basic(c)); m.position.z = z; return m; }; const gl = new THREE.Mesh(glassGeo(w, h, rad, k), seen); gl.position.z = 3; g.add(f(74, '#1d1b2e', 0), f(54, '#2fa79b', 1), f(16, '#1d1b2e', 2), gl); holder.add(g); return g; };
  const bigSide = big(0.46, 0.3, 0.07, 1130), bigIn = big(0.52, 0.17, 0.05, 1040);

  // ---- overlay
  const app = document.getElementById('app'), ov = document.createElement('div');
  ov.className = 'ov'; ov.innerHTML = '<svg class="lines"></svg><div class="hook"></div>'; app.appendChild(ov);
  const [svg, h1] = ['.lines', '.hook'].map((q) => ov.querySelector(q));
  if (cfg.clean) ov.style.display = 'none';
  const T0 = 'SEE YOUR OWN CAR<br>IN THIS MIRROR?<br><span class="bad">IT\'S SET WRONG.</span>';
  const HOOKS = [
    {a: 0, b: B.isnt, html: T0, f: 0},
    {a: B.isnt, b: B.truck, html: 'YOUR CAR<br>ISN\'T <span class="hot">HIDING.</span>', f: 1},
    {a: B.truck, b: B.lean, html: '<span class="bad">THIS TRUCK IS!</span>', f: 1},
    {a: B.lean, b: B.turn, html: 'HEAD ON<br><span class="hot">THE WINDOW.</span>', f: 1},
    {a: B.turn, b: B.until, html: 'TURN THE<br>MIRROR <span class="good">OUT...</span>', f: 1},
    {a: B.until, b: B.back, html: '...UNTIL YOUR CAR<br><span class="good">ALMOST</span> DISAPPEARS.', f: 1},
    {a: B.back, b: B.middle, html: '<span class="good">THERE IT IS.</span>', f: 1},
    {a: B.middle, b: B.other, html: 'LEAN TO<br><span class="hot">THE MIDDLE.</span>', f: 1},
    {a: B.other, b: B.now, html: 'DO THE<br><span class="good">OTHER SIDE.</span>', f: 1},
    {a: B.now, b: B.one, html: 'NOW THE TRUCK<br>GOES FROM...', f: 1},
    {a: B.one, b: B.two, html: '<span class="hot">THIS MIRROR...</span>', f: 1},
    {a: B.two, b: B.three, html: '<span class="hot">TO THAT ONE...</span>', f: 1},
    {a: B.three, b: B.hide, html: '<span class="good">TO YOUR WINDOW.</span>', f: 1},
    {a: B.hide, b: B.still, html: '<span class="good">ALMOST</span> NOWHERE<br>LEFT TO HIDE.', f: 1},
    {a: B.still, b: B.dad, html: 'STILL, CHECK OVER<br><span class="hot">YOUR SHOULDER.</span>', f: 1},
    {a: B.dad, b: B.answer, html: 'AND IF<br><span class="bad">YOUR DAD</span> ASKS...', f: 1},
    {a: B.answer, b: B.end, html: 'HERE\'S YOUR<br><span class="good">ANSWER:</span>', f: 1},
    {a: B.end, b: 99, html: T0, f: 1},
  ];
  const proj = (p) => { const v = new THREE.Vector3(...p).project(camera); return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight}; };
  const look = (px, py, pz, tx, ty, tz, fov = 38, up = [0, 1, 0]) => { camera.up.set(...up); camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
  const word = (x, y, text, k, size, rot, fill = '#ffffff') => (k <= 0.01 ? '' : `<text transform="translate(${x} ${y}) rotate(${rot}) scale(${k})" text-anchor="middle" style="font:900 ${size}px Inter;fill:${fill};stroke:#1d1b2e;stroke-width:${size * 0.24};paint-order:stroke;stroke-linejoin:round">${text}</text>`);
  const mark = (x, y, s, ok) => (s <= 0.01 ? '' : `<g transform="translate(${x} ${y}) scale(${s})"><circle r="92" style="fill:${ok ? '#3fcf6b' : '#ff5a3c'};stroke:#1d1b2e;stroke-width:14"/><path d="${ok ? 'M-42 4 L-12 36 L46 -32' : 'M-34 -34 L34 34 M34 -34 L-34 34'}" style="fill:none;stroke:#ffffff;stroke-width:26;stroke-linecap:round;stroke-linejoin:round"/></g>`);
  const num = (p, t, on) => `<g transform="translate(${p.x} ${p.y}) scale(${on ? 1.15 : 0.9})"><circle r="46" style="fill:${on ? '#3fcf6b' : '#fbf3df'};stroke:#1d1b2e;stroke-width:10"/><text y="21" text-anchor="middle" style="font:900 60px Inter;fill:#1d1b2e">${t}</text></g>`;
  const link = (p, q) => `<path d="M${p.x} ${p.y} L${q.x} ${q.y}" style="fill:none;stroke:#1d1b2e;stroke-width:9;stroke-linecap:round"/><circle cx="${q.x}" cy="${q.y}" r="13"/>`;
  const bubble = (x, y, lines2, k, tail) => (k <= 0.01 ? '' : `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-250 -92 Q-250 -132 -210 -132 L210 -132 Q250 -132 250 -92 L250 52 Q250 92 210 92 L${tail + 40} 92 L${tail + 6} 150 L${tail - 30} 92 L-210 92 Q-250 92 -250 52Z" style="fill:#ffffff;stroke:#1d1b2e;stroke-width:11;stroke-linejoin:round"/>${lines2.map((l, i) => `<text y="${-38 + i * 76}" text-anchor="middle" style="font:900 62px Inter;fill:#1d1b2e;letter-spacing:-0.02em">${l}</text>`).join('')}</g>`);

  const seat = (f, x, y, z, s, roll = 0) => { f.mesh.position.set(x, y, z); f.mesh.scale.setScalar(s); f.mesh.rotation.set(0, Math.atan2(camera.position.x - x, camera.position.z - z) * 0.8, roll); };
  const HANDS = {target: [-60, 176], farTarget: [62, 176]};

  const render = (t) => {
    const shot = shotOf(t), w = t >= B.end ? t - DUR : t, atHome = shot === 'dad';
    let lines = '', lens = null, eye = EYE, m = left;
    const base = {crop: 'bust', time: t, blink: 0, jaw: 0};
    road.visible = !atHome; home.visible = atHome; truck.g.visible = !atHome; dad.mesh.visible = atHome; gab.mesh.visible = true; car.roof.visible = true;
    cones.forEach((c) => { c.visible = shot === 'top'; });
    truck.g.position.set(LANE, 0, -4.1 + 0.12 * Math.sin(w * 1.7)); truck.body.position.y = 0.02 * Math.sin(w * 21); car.body.position.y = 0;
    let cs = {expr: 'smug', lookX: -0.9, lookY: 0.4, armL: [30, 40], armR: [30, 40]};
    // how the two side mirrors stand at this moment
    const outL = shot === 'drive' || shot === 'glass' || shot === 'truck' ? 0 : shot === 'set' ? easeInOutCubic((t - B.turn - 0.1) / 1.9) : atHome ? 1 - easeInOutCubic((t - B.mirrors + 0.1) / 0.7) : 1;
    const outR = shot === 'set' ? easeInOutCubic((t - B.other - 0.05) / 0.95) : ['top', 'found'].includes(shot) ? 1 : 0;
    aim(left, EYE, lerp(WRONG, RIGHT, outL)); aim(rightM, EYE, lerp(WRONG, RIGHT - 3, outR)); aim(inside, EYE, 6, -4);

    if (shot === 'drive') {
      // he looks at his mirror, sees his own car and is happy; the truck sits right next to him
      look(1.62 + 0.04 * w, 3.1, 11.3 - 0.18 * w, 1.22, 1.12, 0);
      seat(gab, 0.32, 0.06, 0, 1.04);
      gab.draw({...base, view: 0, headView: 22, ...ex('cool', 'smile', 0.5), gx: 0.7, gy: 0.05, tilt: 2 * Math.sin(w * 2.2), ...HANDS, blink: inOut(w, 1.1, 1.18, 0.05)});
      lens = {x: 330, y: 1390, k: 1};
      lines += mark(560, 1250, pop(w, B.wrong, 0.25) * (w >= 0 ? 1 : 0), false);
    } else if (shot === 'glass') {
      // from the driver's seat: the mirror is full of his own car
      const k = sm(t, B.isnt, 1.4), c = left.c; look(EYE[0], EYE[1], EYE[2], c.x - 0.015, c.y + 0.045, c.z, lerp(47, 43, k));
      gab.mesh.visible = false;
      lines += word(700, 1235, 'STILL HERE', pop(t, B.isnt + 0.3, 0.25), 92, -5, '#ffd23f');
    } else if (shot === 'truck') {
      const u2 = t - B.truck, k = sm(t, B.truck, 0.35), sh = 0.05 * Math.exp(-Math.max(0, u2 - 0.4) * 4) * Math.sin(t * 70) * (u2 > 0.4 ? 1 : 0);
      truck.g.position.z = -4.1 + 1.0 * easeInOutCubic((u2 - 0.2) / 0.6); cs = {expr: 'laugh', lookX: -0.6, lookY: 0, talk: 0.6, armL: [30, 40], armR: [30, 40]};
      look(lerp(1.9, 2.15, k) + sh, lerp(2.6, 2.2, k) + sh, lerp(9.5, 7.4, k), lerp(1.4, 1.72, k) + sh, 1.42, -0.5);
      seat(gab, 0.32, 0.03 + 0.09 * inOut(u2, 0.42, 0.62, 0.1), 0, 1.04);
      gab.draw({...base, view: lerp(0, 22, sm(t, B.truck + 0.42, 0.12)), ...ex('smile', 'panic', sm(t, B.truck + 0.4, 0.12)), jaw: u2 > 0.45 ? 16 : 0, gx: 0.8, hair: u2 > 0.4 ? 8 * Math.sin(t * 30) * Math.exp(-(u2 - 0.4) * 3) : 0, ...HANDS});
      lines += word(640, 500, 'HOOONK!', pop(t, B.truck + 0.38, 0.2), 135, -6 + 2 * Math.sin(t * 40), '#ffd23f');
    } else if (shot === 'set') {
      // the two steps. The eye really moves with his head, so the picture in the glass is the one he would see.
      const L = inOut(t, B.lean + 0.1, B.back - 0.05, 0.5), R = inOut(t, B.middle + 0.05, B.now - 0.15, 0.45), other = sm(t, B.middle - 0.1, 0.5), x = 0.34 + 0.34 * L - 0.36 * R;
      look(lerp(1.35, -0.8, other), 2.0, lerp(6.1, 6.4, other), lerp(0.78, -0.42, other), 1.32, 0);
      seat(gab, 0.32 + 0.17 * L - 0.32 * R, 0.06 - 0.03 * Math.max(L, R), 0.02, 1.04, -0.15 * L + 0.13 * R);
      gab.draw({...base, view: 0, headView: lerp(0, 24, L) - 24 * R, ...ex('cool', 'prep', 0.4 * L), gx: 0.8 * L - 0.8 * R, gy: 0.2 * L, squash: 0, ...HANDS, blink: inOut(t, 8.0, 8.07, 0.05) + inOut(t, 10.45, 10.53, 0.05)});
      eye = [x, 1.5 - 0.04 * L, 0.04 * L]; m = t < B.middle + 0.12 ? left : rightM;
      const swap = Math.min(1, Math.abs(t - B.middle - 0.12) / 0.16);
      lens = {x: m === left ? 330 : 750, y: 1390, k: smooth(swap)};
      const c = proj([m.c.x, m.c.y, m.c.z]), tw = m === left ? inOut(t, B.turn, B.until + 1.0, 0.15) : inOut(t, B.other, B.now - 0.25, 0.15), sg = m === left ? 1 : -1;
      if (tw > 0.01) { const a = 0.5 + 0.5 * Math.sin(t * 9), y = c.y - 105, d = `M${c.x - sg * 60} ${y + 18} Q${c.x + sg * 10} ${y - 40} ${c.x + sg * (74 + 14 * a)} ${y + 14} M${c.x + sg * (30 + 14 * a)} ${y + 22} L${c.x + sg * (78 + 14 * a)} ${y + 18} L${c.x + sg * (72 + 14 * a)} ${y - 28}`; lines += [[34, '#1d1b2e'], [17, '#7be08a']].map(([sw, col]) => `<path d="${d}" opacity="${tw}" style="fill:none;stroke:${col};stroke-width:${sw};stroke-linecap:round;stroke-linejoin:round"/>`).join(''); }
      lines += mark(560, 1250, pop(t, B.back + 0.22, 0.25) * (1 - sm(t, B.middle - 0.05, 0.12)), true) + mark(980, 1250, pop(t, B.other + 0.95, 0.25), true);
      cs = {expr: t > B.back + 0.2 ? 'shock' : 'smug', lookX: -0.9, lookY: 0.3, armL: [30, 40], armR: [30, 40]};
    } else if (shot === 'top') {
      // from above: behind, beside, next to him, and always inside one of the three
      const z = keyed([[B.now, -15.5], [B.one, -11], [B.two, -5.6], [B.three + 0.3, -0.4], [B.hide, 1.6]], t, clamp01);
      truck.g.position.z = z - 2.6; car.roof.visible = true;
      look(0.55, 33, -3.1, 0.55, 0, -3.1, 38, [0, 0, 1]);
      const on = t < B.two - 0.1 ? 0 : t < B.three + 0.05 ? 1 : 2, live = t > B.one - 0.35;
      cones.forEach((c, i) => { c.material.color.set(live && i === on ? '#4fe07d' : '#ffe9a0'); c.material.opacity = live && i === on ? 0.72 : 0.36; });
      m = on ? left : inside; if (on < 2) lens = {x: 770, y: 1420, k: live ? pop(t, on ? B.two - 0.1 : B.one - 0.35, 0.25) : 0};
      gab.mesh.visible = false;
      lines += num(proj([0.55, 0, -5.0]), 1, live && on === 0) + num(proj([4.6, 0, -6.4]), 2, live && on === 1) + num(proj([4.0, 0, 1.2]), 3, live && on === 2);
      cs = {expr: 'shock', lookX: 0, lookY: 0, armL: [30, 40], armR: [30, 40]};
    } else if (shot === 'found') {
      const k = sm(t, B.still, 0.5);
      truck.g.position.z = lerp(-1.4, -2.0, sm(t, B.hide, 2)); cs = {expr: t < B.still ? 'worried' : 'bored', lookX: -0.9, lookY: 0.2, armL: [30, 40], armR: [30, 40]};
      look(lerp(1.85, 1.2, k), lerp(2.7, 2.1, k), lerp(9.4, 6.6, k), lerp(1.4, 0.82, k), lerp(1.3, 1.36, k), 0);
      seat(gab, 0.32, 0.06, 0, 1.04);
      const turn = inOut(t, B.over - 0.25, B.dad - 0.1, 0.2);
      gab.draw({...base, view: 0, headView: lerp(26 * (1 - k), 90, turn), ...ex('cool', 'smile', 0.7), gx: 0.8 * (1 - turn), ...HANDS, ...(t < B.still ? {farTarget: [96, -10 + 14 * Math.sin(t * 12)], right: undefined} : {}), blink: inOut(t, 18.6, 18.68, 0.05)});
    } else {
      // home: his dad finds the mirrors, and puts them back wrong
      const k = sm(t, B.dad, 3.2), back2 = sm(t, B.mirrors + 0.55, 0.25);
      look(0.62, 2.0, 7.2 - 0.3 * k, 0.24, 1.32, 0);
      seat(dad, 0.36, 0.04, 0.02, 1.04); seat(gab, -0.4, 0.04, 0, 0.98);
      dad.draw({...base, id: 'dad', view: 0, headView: 26, ...ex('mad', 'smile', back2), jaw: t > B.who && t < B.mirrors + 0.4 ? 9 + 8 * Math.abs(Math.sin(t * 10)) : 0, gx: 0.8, tilt: 3 * Math.sin(t * 8) * inOut(t, B.who, B.mirrors + 0.4, 0.1), ...HANDS});
      gab.draw({...base, view: 0, headView: lerp(20, 0, sm(t, B.answer, 0.2)), ...(t < B.mirrors + 0.6 ? ex('panic') : ex('panic', 'doubt', sm(t, B.mirrors + 0.6, 0.25))), gx: t < B.answer ? 0.7 : 0, left: [8, 0, 'fist'], right: [8, 0, 'fist'], blink: inOut(t, B.answer + 0.4, B.answer + 0.48, 0.05)});
      eye = [0.36, 1.5, 0]; lens = {x: 330, y: 1390, k: pop(t, B.dad + 0.12, 0.25)};
      lines += bubble(700, 640, ['WHO TOUCHED', 'MY MIRRORS?!'], pop(t, B.who - 0.05, 0.22) * (1 - sm(t, B.mirrors + 0.62, 0.12)), -60);
      lines += mark(560, 1250, pop(t, B.mirrors + 0.7, 0.25), false);
    }
    cowboy(cs);

    // the road slides under them
    const S = SPEED * w, i0 = Math.floor(S / 6);
    dashes.position.z = -(((S % 5) + 5) % 5);
    woods.forEach((g, i) => { const s = i % 2 ? 1 : -1, q = i0 + Math.floor(i / 2) - 20, h = q * 2 + (s > 0 ? 1 : 0); g.position.set(s * (6.6 + hash(h * 1.7) * 4.5), 0, q * 6 + hash(h) * 2 - S); g.scale.setScalar(0.8 + 0.5 * hash(h * 3.1)); });
    sun.position.set(12, 30, shot === 'glass' ? -14 : 12);

    // the reflection first, then the picture, then the mirror held up to the viewer
    [left, rightM, inside].forEach((q) => { q.gl.material = dull; });
    if (lens || shot === 'glass') { reflect(m, eye); if (shot === 'glass') m.gl.material = seen; }
    renderer.clear(); renderer.render(scene, camera);
    if (cfg.clean) return {};
    holder.visible = !!lens && lens.k > 0.02;
    if (holder.visible) {
      const inn = m === inside; bigSide.visible = !inn; bigIn.visible = inn;
      holder.position.set(lens.x, 1920 - lens.y, 0); holder.scale.setScalar(Math.max(0.001, lens.k) * (shot === 'top' ? 0.94 : 1));
      ortho.left = 0; ortho.right = 1080; ortho.top = 1920; ortho.bottom = 0; ortho.updateProjectionMatrix();
      renderer.clearDepth(); renderer.render(hud, ortho);
      if (shot !== 'top') { const c = proj([m.c.x, m.c.y - 0.12, m.c.z]), side = m === left ? 1 : -1; lines = `<g opacity="${lens.k}">${link({x: lens.x + side * 120, y: lens.y - 205}, c)}</g>` + lines; }
    }

    // ---- overlay
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (h1.dataset.k !== hk.html) { h1.innerHTML = hk.html; h1.dataset.k = hk.html; h1.style.background = `rgba(0,0,0,${HOOKS.indexOf(hk) % 2 ? 0.004 : 0.008})`; } // a new background repaints the whole box: tips of the old outline used to stay on screen
    h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
    h1.style.transform = `scale(${hk.f ? 0.8 + 0.2 * pop(t, hk.a) : 1})`;
    svg.innerHTML = lines;
    return {};
  };
  const resize = () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize();
  return {render, resize};
});
