import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {at, box, cyl} from '../loteria/world.js';
import TL from './timeline.json';

// "That gray can on the utility pole is a transformer." Series #14 (batch 2, #4: US-identity hidden thing).
// Street with the pole / inside the can: two coils in oil, many turns vs few turns / the three wires to the
// house (two hot, one neutral from the middle of the coil) / hot-neutral 120 V outlet, hot-hot 240 V dryer.
// render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'polecan', subtitle: ''}, director: {enabled: false}, watermark: ''};
const sm = (t, a, d) => smooth((t - a) / d);
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const ZC = 30, ZH = 60;
const RED = '#d64545', BLK = '#1d1b2e', WHT = '#f4f4f4', COP = '#d98a3a', TEAL = '#2fb5a8';
const CAN = [0, 5.6, 0.75], METER = [3.9, 1.9, 0.9];

const SHOTS = [
  {id: 'street', a: 0, b: B.lines, cam: (t) => { const k = smooth(t / B.lines); return [lerp(2.6, 1.4, k), lerp(4.2, 5.0, k), lerp(13.5, 9.6, k), 0, lerp(4.5, 5.2, k), 0, 50]; }},
  {id: 'street', a: B.lines, b: B.inside, cam: (t) => { const k = smooth((t - B.lines) / (B.inside - B.lines)); return [lerp(2.4, 1.6, k), lerp(7.0, 6.6, k), lerp(9.5, 8.2, k), 0, 6.6, 0, 50]; }},
  {id: 'coil', a: B.inside, b: B.steps, cam: (t) => { const k = smooth((t - B.inside) / (B.steps - B.inside)); return [ZC, lerp(0.1, 0, k), lerp(8.2, 7.4, k), ZC, 0, 0, 50]; }},
  {id: 'coil', a: B.steps, b: B.wires, cam: (t) => { const k = smooth((t - B.steps) / (B.wires - B.steps)); return [ZC, 0, lerp(7.4, 7.0, k), ZC, 0, 0, 50]; }},
  {id: 'street', a: B.wires, b: B.hot, cam: (t) => { const k = smooth((t - B.wires) / (B.hot - B.wires)); return [lerp(3.4, 3.0, k), 3.9, lerp(10.5, 9.5, k), 2.2, 3.7, 0, 50]; }},
  {id: 'coil', a: B.hot, b: B.hotn, cam: (t) => { const k = smooth((t - B.hot) / 0.8); return [ZC + lerp(0, 0.7, k), 0, lerp(7.0, 5.6, k), ZC + lerp(0, 0.7, k), 0, 0, 50]; }},
  {id: 'home', a: B.hotn, b: B.last, cam: (t) => { const k = smooth((t - B.hotn) / (B.last - B.hotn)); return [ZH + 0.2, lerp(1.9, 1.7, k), lerp(8.2, 7.6, k), ZH + 0.2, 1.8, 0, 50]; }},
  {id: 'street', a: B.last, b: TL.duration + 1, cam: (t) => { const k = smooth((t - B.last) / 3); return [lerp(3.4, 4.6, k), lerp(4.2, 4.6, k), lerp(11.0, 14.5, k), 2.4, 3.6, 0, 50]; }},
];

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#bfe0f6');
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a9a7a', 1.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.2);
  sun.position.set(3, 8, 6);
  scene.add(sun);

  const trans = (w, h, d, color, op, order = 3) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({color, transparent: true, opacity: op, depthWrite: false, toneMapped: false}));
    m.renderOrder = order;
    return m;
  };
  const tube = (p0, p1, r, color) => {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1), d = b.clone().sub(a), len = d.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), new THREE.MeshBasicMaterial({color, toneMapped: false}));
    m.position.copy(a.clone().add(b).multiplyScalar(0.5));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.scale.y = len;
    scene.add(m);
    return m;
  };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);

  // ---- street
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshToonMaterial({color: '#9bcf7a'}));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const road = at(box(200, 0.05, 3.2, '#6a6e78', 0), 0, 0.03, 4.6);
  scene.add(road);
  scene.add(at(cyl(0.2, 0.24, 8.2, '#8a5a34', 10, 0.01), 0, 4.1, 0));
  scene.add(at(box(3.6, 0.16, 0.18, '#7a4e2c', 0.01), 0, 7.45, 0));
  const PRIM_X = [-1.3, 0, 1.3];
  PRIM_X.forEach((x) => {
    scene.add(at(cyl(0.07, 0.09, 0.26, '#7e8aa0', 8, 0.005), x, 7.65, 0));
    const w = cyl(0.035, 0.035, 90, '#2a2d34', 6, 0);
    w.rotation.x = Math.PI / 2;
    scene.add(at(w, x, 7.84, -25));
  });
  const can = new THREE.Group();
  can.add(at(cyl(0.52, 0.52, 1.1, '#9aa3ad', 20, 0.02), 0, 0, 0));
  can.add(at(cyl(0.54, 0.54, 0.12, '#6c747e', 20, 0.01), 0, 0.6, 0));
  can.add(at(cyl(0.07, 0.07, 0.25, '#7e8aa0', 8, 0.005), 0, 0.78, 0));
  can.add(at(cyl(0.05, 0.05, 0.2, '#2a2d34', 8, 0.005), -0.25, 0.7, 0.12));
  can.position.set(...CAN);
  scene.add(can);
  tube([0, 7.7, 0.1], [0, 6.4, 0.7], 0.03, '#2a2d34');
  scene.add(at(box(0.5, 0.12, 0.5, '#7a4e2c', 0.01), 0, CAN[1], 0.35));
  const glow = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 8, 28), new THREE.MeshBasicMaterial({color: '#ffb23f', transparent: true, toneMapped: false}));
  glow.position.set(CAN[0], CAN[1], CAN[2] + 0.1);
  scene.add(glow);
  // house on the right
  scene.add(at(box(3.0, 2.4, 2.6, '#f4e3c1', 0.02), 5.4, 1.2, 0));
  scene.add(at(box(3.4, 0.22, 3.0, '#8a4b3a', 0.02), 5.4, 2.5, 0));
  scene.add(at(box(0.7, 1.3, 0.08, '#8a5a34', 0.01), 5.8, 0.65, 1.32));
  scene.add(at(box(0.5, 0.7, 0.25, '#9aa3ad', 0.01), METER[0] + 0.25, 1.4, METER[2] - 0.2));
  // the service drop: two hot and a neutral
  const dropCols = [RED, BLK, WHT];
  const DROP = dropCols.map((col, i) => {
    const pts = [];
    for (let s = 0; s <= 10; s++) {
      const u = s / 10;
      pts.push([lerp(0.5, METER[0], u), lerp(CAN[1] - 0.25 - 0.1 * i, METER[1] - 0.1 * i, u) - 0.45 * Math.sin(u * Math.PI), lerp(CAN[2] + 0.15, METER[2], u) + 0.08 * (i - 1)]);
    }
    const meshes = [];
    for (let s = 0; s < 10; s++) meshes.push(tube(pts[s], pts[s + 1], 0.05, col));
    return {pts, meshes};
  });
  // dots: primary lines, drop wires
  const NP = 36;
  const primDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({color: '#ffe36a', toneMapped: false}), NP);
  primDots.frustumCulled = false;
  scene.add(primDots);
  const ND = 24;
  const dropDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({color: '#ffe36a', toneMapped: false}), ND);
  dropDots.frustumCulled = false;
  scene.add(dropDots);

  // ---- inside the can (translucent oil tank, iron core, two coils)
  const Cg = new THREE.Group();
  Cg.position.set(ZC, 0, 0);
  scene.add(Cg);
  Cg.add(at(trans(3.7, 3.7, 1.5, '#f2c35c', 0.3, 2), 0, 0, 0));
  const tankEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.7, 3.7, 1.5)), new THREE.LineBasicMaterial({color: '#6c747e'}));
  Cg.add(tankEdges);
  const IRON = '#7d8590';
  Cg.add(at(box(0.34, 3.0, 0.5, IRON, 0.015), -0.9, 0, 0));
  Cg.add(at(box(0.34, 3.0, 0.5, IRON, 0.015), 0.9, 0, 0));
  Cg.add(at(box(2.14, 0.34, 0.5, IRON, 0.015), 0, 1.33, 0));
  Cg.add(at(box(2.14, 0.34, 0.5, IRON, 0.015), 0, -1.33, 0));
  const priBands = [], secBands = [];
  for (let i = 0; i < 15; i++) { const m = at(box(0.7, 0.07, 0.68, COP, 0.004), -0.9, -0.98 + i * 0.14, 0); Cg.add(m); priBands.push(m); }
  for (let i = 0; i < 5; i++) { const m = at(box(0.7, 0.17, 0.68, TEAL, 0.008), 0.9, -0.9 + i * 0.45, 0); Cg.add(m); secBands.push(m); }
  const tap = (y, col) => { const m = at(box(1.4, 0.07, 0.07, col, 0.004), 1.7, y, 0.4); Cg.add(m); return m; };
  const tapTop = tap(0.9, RED), tapMid = tap(0, WHT), tapBot = tap(-0.9, BLK);
  for (const [y, col] of [[0.9, RED], [0, WHT], [-0.9, BLK]]) Cg.add(at(cyl(0.09, 0.09, 0.22, col, 8, 0.004), 2.4, y, 0.4));
  const NFL = 22;
  const flux = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}), NFL);
  flux.frustumCulled = false;
  Cg.add(flux);
  const secGlow = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.9), new THREE.MeshBasicMaterial({color: '#ffd84a', transparent: true, opacity: 0, depthWrite: false, toneMapped: false}));
  secGlow.position.set(0.9, 0, 0);
  secGlow.renderOrder = 5;
  Cg.add(secGlow);
  const priGlow = secGlow.clone();
  priGlow.material = secGlow.material.clone();
  priGlow.position.x = -0.9;
  Cg.add(priGlow);

  // ---- inside the house
  const Hg = new THREE.Group();
  Hg.position.set(ZH, 0, 0);
  scene.add(Hg);
  Hg.add(at(box(8, 5.4, 0.2, '#efe6d4', 0), 0, 2.7, -0.2));
  Hg.add(at(box(8, 0.2, 3, '#b59a78', 0), 0, -0.1, 1.2));
  Hg.add(at(box(0.9, 1.4, 0.2, '#6c747e', 0.015), -1.5, 3.0, 0.05));
  Hg.add(at(box(0.55, 0.55, 0.14, '#ffffff', 0.015), 1.7, 2.0, 0.02));
  for (const dy of [-0.08, 0.08]) Hg.add(at(box(0.08, 0.2, 0.04, BLK, 0), 1.7 + dy * 1.5, 2.04, 0.1));
  Hg.add(at(box(1.3, 1.4, 1.0, '#d8dce2', 0.02), 1.5, 0.7, 0.35));
  const drum = cyl(0.42, 0.42, 0.06, '#7fb2d6', 24, 0.01);
  drum.rotation.x = Math.PI / 2;
  Hg.add(at(drum, 1.5, 0.75, 0.88));
  const wireMeshes = {red: [], blk: [], wht: []};
  const hseg = (key, col, x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.07, 0.07), new THREE.MeshBasicMaterial({color: col, toneMapped: false}));
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.12);
    m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    Hg.add(m);
    wireMeshes[key].push(m);
  };
  const poly = (key, col, pts) => { for (let i = 0; i < pts.length - 1; i++) hseg(key, col, ...pts[i], ...pts[i + 1]); };
  poly('red', RED, [[-1.05, 3.2], [0.2, 3.2], [0.2, 1.4], [1.0, 1.4], [1.0, 2.0], [1.45, 2.0]]);
  poly('red', RED, [[0.2, 1.4], [0.2, 0.95], [1.0, 0.95]]);
  poly('blk', BLK, [[-1.05, 3.0], [0.5, 3.0], [0.5, 0.55], [1.0, 0.55]]);
  poly('wht', WHT, [[-1.05, 2.8], [0.8, 2.8], [0.8, 2.15], [1.4, 2.15]]);

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<svg class="lines"></svg><div class="hook" id="h1"></div>`;
  app.appendChild(ov);
  const svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: 1.5, b: B.lines - 0.1, html: 'TRANSFORMER', anchor: () => CAN, box: [620, 1200]},
    {a: B.thousands, b: B.inside - 0.2, html: 'THOUSANDS OF VOLTS', anchor: () => [-1.3, 7.84, 1.5], box: [60, 1100]},
    {a: B.inside + 0.4, b: B.many - 0.1, html: 'COILS IN OIL', anchor: () => [ZC + 1.6, 1.4, 0.7], box: [60, 1450]},
    {a: B.many, b: B.few - 0.1, html: 'MANY TURNS', anchor: () => [ZC - 0.9, -0.3, 0.4], box: [60, 1400]},
    {a: B.few, b: B.steps - 0.2, html: 'FEW TURNS', anchor: () => [ZC + 0.9, 0.9, 0.4], box: [640, 1400]},
    {a: B.steps + 0.3, b: B.to240 + 1.6, html: 'THOUSANDS OF VOLTS', anchor: () => [ZC - 0.9, 0.6, 0.4], box: [60, 1450]},
    {a: B.to240, b: B.wires - 0.2, html: '240 V', anchor: () => [ZC + 0.9, 0, 0.4], box: [700, 1450]},
    {a: B.wires + 0.4, b: B.hot - 0.1, html: 'SERVICE DROP<small>3 wires to the house</small>', anchor: () => [2.2, 3.6, 0.9], box: [60, 1450]},
    {a: B.hot + 0.2, b: B.neutral - 0.1, html: 'HOT', anchor: () => [ZC + 1.9, 0.9, 0.4], box: [700, 900]},
    {a: B.hot + 0.7, b: B.neutral - 0.1, html: 'HOT', anchor: () => [ZC + 1.9, -0.9, 0.4], box: [700, 1500]},
    {a: B.neutral, b: B.hotn - 0.1, html: 'NEUTRAL<small>from the middle of the coil</small>', anchor: () => [ZC + 1.9, 0, 0.4], box: [60, 1450]},
    {a: B.hotn + 0.5, b: B.hoth - 0.1, html: '120 V<small>outlets</small>', anchor: () => [ZH + 1.7, 2.0, 0.1], box: [80, 1150]},
    {a: B.hoth + 0.5, b: B.last - 0.1, html: '240 V<small>dryer</small>', anchor: () => [ZH + 1.5, 0.7, 0.9], box: [80, 1450]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.lines, html: 'THAT GRAY CAN ON<br>THE POLE IS A<br><span class="hot">TRANSFORMER.</span>', f: 0},
    {a: B.lines, b: B.inside, html: 'THOUSANDS OF<br><span class="hot">VOLTS.</span> TOO MUCH<br>FOR A HOME.', f: 0.12},
    {a: B.inside, b: B.many, html: 'TWO COILS<br>SITTING IN <span class="hot">OIL.</span>', f: 0.12},
    {a: B.many, b: B.steps, html: 'MANY TURNS<br>VS <span class="hot">FEW TURNS.</span>', f: 0.12},
    {a: B.steps, b: B.wires, html: 'VOLTAGE STEPS<br>DOWN TO <span class="hot">240 V.</span>', f: 0.12},
    {a: B.wires, b: B.hot, html: 'THREE WIRES<br>TO YOUR <span class="hot">HOUSE.</span>', f: 0.12},
    {a: B.hot, b: B.hotn, html: 'TWO <span class="hot">HOT.</span><br>ONE <span class="hot">NEUTRAL.</span>', f: 0.12},
    {a: B.hotn, b: B.hoth, html: 'HOT + NEUTRAL<br>= <span class="hot">120 V.</span>', f: 0.12},
    {a: B.hoth, b: B.last, html: 'HOT + HOT<br>= <span class="hot">240 V.</span>', f: 0.12},
    {a: B.last, b: TL.duration + 1, html: 'THE LAST STOP<br>BEFORE YOUR <span class="hot">HOUSE.</span>', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };

  const render = (t) => {
    const sh = SHOTS.find((s) => t >= s.a && t < s.b) || SHOTS[SHOTS.length - 1];
    const c = sh.cam(t);
    camera.position.set(c[0], c[1], c[2]);
    camera.lookAt(c[3], c[4], c[5]);
    camera.fov = c[6];
    camera.updateProjectionMatrix();
    ground.visible = road.visible = sh.id === 'street';
    scene.background.set(sh.id === 'coil' ? '#202431' : sh.id === 'home' ? '#d9d2c2' : '#bfe0f6');

    // primary current: down the three lines toward the pole and away
    let n = 0;
    if (sh.id === 'street') {
      for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) {
        const u = (t * 0.22 + i / 12) % 1;
        P.set(PRIM_X[k], 7.84, lerp(10, -30, u));
        M4.compose(P, Q, S1);
        primDots.setMatrixAt(n++, M4);
      }
    }
    primDots.count = n;
    primDots.instanceMatrix.needsUpdate = true;
    // drop current
    n = 0;
    if (sh.id === 'street' && t >= B.wires - 0.3) {
      DROP.forEach((d, k) => {
        for (let i = 0; i < 8; i++) {
          const u = (t * 0.35 + i / 8 + k * 0.1) % 1, f = u * 10, s = Math.min(9, Math.floor(f)), r = f - s;
          P.set(lerp(d.pts[s][0], d.pts[s + 1][0], r), lerp(d.pts[s][1], d.pts[s + 1][1], r) + 0.08, lerp(d.pts[s][2], d.pts[s + 1][2], r) + 0.06);
          M4.compose(P, Q, S1);
          dropDots.setMatrixAt(n++, M4);
        }
      });
    }
    dropDots.count = n;
    dropDots.instanceMatrix.needsUpdate = true;
    glow.material.opacity = (t >= B.last ? 0.5 + 0.5 * Math.sin(t * 5) ** 2 : t < B.lines ? inOut(t, 1.5, B.lines - 0.1, 0.2) * (0.5 + 0.5 * Math.sin(t * 6) ** 2) : 0);

    // flux round the core
    n = 0;
    if (sh.id === 'coil') {
      for (let i = 0; i < NFL; i++) {
        const u = (t * 0.3 + i / NFL) % 1, per = 2 * (1.8 + 2.66), d = u * per;
        let x, y;
        if (d < 2.66) { x = -0.9 + (d / 2.66) * 1.8; y = 1.33; }
        else if (d < 2.66 + 2.66) { x = 0.9; y = 1.33 - ((d - 2.66) / 2.66) * 2.66; }
        else if (d < 2.66 * 2 + 1.8) { x = 0.9 - ((d - 5.32) / 1.8) * 1.8; y = -1.33; }
        else { x = -0.9; y = -1.33 + ((d - 7.12) / 2.66) * 2.66; }
        P.set(x, y, 0.3);
        M4.compose(P, Q, S1);
        flux.setMatrixAt(n++, M4);
      }
    }
    flux.count = n;
    flux.instanceMatrix.needsUpdate = true;
    priGlow.material.opacity = Math.max(inOut(t, B.many, B.few - 0.1, 0.2) * 0.35, inOut(t, B.steps + 0.3, B.to240, 0.2) * 0.3) * (0.7 + 0.3 * Math.sin(t * 6));
    secGlow.material.opacity = Math.max(inOut(t, B.few, B.steps - 0.2, 0.2) * 0.35, inOut(t, B.to240, B.wires - 0.2, 0.2) * 0.3) * (0.7 + 0.3 * Math.sin(t * 6));
    // the taps pulse when named
    const pulse = (a, b) => 1 + 0.9 * inOut(t, a, b, 0.15);
    tapTop.scale.set(1, pulse(B.hot + 0.2, B.neutral), pulse(B.hot + 0.2, B.neutral));
    tapBot.scale.set(1, pulse(B.hot + 0.7, B.neutral), pulse(B.hot + 0.7, B.neutral));
    tapMid.scale.set(1, pulse(B.neutral, B.hotn - 0.1), pulse(B.neutral, B.hotn - 0.1));

    // house wires: which pair is live
    const on120 = inOut(t, B.hotn, B.hoth, 0.15), on240 = inOut(t, B.hoth, B.last, 0.15);
    const lit = (arr, k) => arr.forEach((m) => { m.scale.set(1, 1 + 1.6 * k, 1 + 1.6 * k); });
    lit(wireMeshes.red, Math.max(on120, on240));
    lit(wireMeshes.wht, on120);
    lit(wireMeshes.blk, on240);

    renderer.render(scene, camera);
    if (cfg.clean) return {};
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (hk) {
      if (h1.innerHTML !== hk.html) h1.innerHTML = hk.html;
      const p = hk.f ? pop(t, hk.a, 0.3) : 1;
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${0.8 + 0.2 * p})`;
    } else h1.style.opacity = 0;
    let lines = '';
    LBL.forEach((l, i) => {
      const el = lblEls[i];
      const kk = inOut(t, l.a, l.b, 0.15);
      el.style.opacity = kk;
      if (kk <= 0.001) return;
      const p = pop(t, l.a, 0.3);
      el.style.transform = `translate(${l.box[0]}px, ${l.box[1]}px) scale(${0.7 + 0.3 * p})`;
      const a = proj(l.anchor());
      const r = el.getBoundingClientRect();
      const bx = a.x < l.box[0] ? l.box[0] : l.box[0] + r.width;
      lines += `<line x1="${bx}" y1="${l.box[1] + r.height / 2}" x2="${a.x}" y2="${a.y}" opacity="${kk}"/><circle cx="${a.x}" cy="${a.y}" r="${12 * p}" opacity="${kk}"/>`;
    });
    svg.innerHTML = lines;
    return {};
  };
  const resize = () => {
    renderer.setPixelRatio(1);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  return {render, resize};
});
