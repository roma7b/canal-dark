import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {at, box, cyl} from '../loteria/world.js';
import TL from './timeline.json';

// "Four cars reach an American four-way stop. Who goes first?" Series #15 (batch 2, #5: dilemma).
// Top-down: intro with all four, rule 1 (first to stop), rule 2 (tie: left yields to right), rule 3 (left turn
// waits), then the puzzle: red, blue, yellow + green tie (yellow is on green's right). render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'fourway', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const COL = {red: '#d64545', blue: '#3f6fd8', yellow: '#f2c230', green: '#3aa76d'};

// lane geometry (right-hand traffic); the camera looks down with north (-z) at the top of the screen
const LANES = {
  S: {start: [1, 9], stop: [1, 3.4], end: [1, -9]},
  N: {start: [-1, -9], stop: [-1, -3.4], end: [-1, 9]},
  E: {start: [6.5, -1], stop: [3.4, -1], end: [-6.5, -1]},
  W: {start: [-6.5, 1], stop: [-3.4, 1], end: [6.5, 1]},
};
const bez = (p0, p1, p2, n) => { const out = []; for (let i = 1; i <= n; i++) { const u = i / n; out.push([(1 - u) ** 2 * p0[0] + 2 * u * (1 - u) * p1[0] + u * u * p2[0], (1 - u) ** 2 * p0[1] + 2 * u * (1 - u) * p1[1] + u * u * p2[1]]); } return out; };
const makePath = (dir, turnLeft) => {
  const L = LANES[dir];
  const pts = [L.start, L.stop];
  if (turnLeft) { pts.push([1, 2.2], ...bez([1, 2.2], [1, -1], [-2.2, -1], 12), [-6.5, -1]); } else pts.push(L.end);
  const seg = [];
  let tot = 0;
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(l); tot += l; }
  return {pts, seg, tot, stopS: seg[0]};
};
const pointAt = (path, s) => {
  let d = Math.max(0, Math.min(path.tot, s));
  for (let i = 0; i < path.seg.length; i++) {
    if (d <= path.seg[i] || i === path.seg.length - 1) {
      const k = path.seg[i] ? Math.min(1, d / path.seg[i]) : 0;
      const a = path.pts[i], b = path.pts[i + 1];
      return {x: lerp(a[0], b[0], k), z: lerp(a[1], b[1], k), fx: (b[0] - a[0]) / (path.seg[i] || 1), fz: (b[1] - a[1]) / (path.seg[i] || 1)};
    }
    d -= path.seg[i];
  }
};

// every car of every scene: color, lane, when it stops, when it goes; scenes show only their own cars
const GO_DUR = 1.8, APPR = 1.4;
const SCENES = [
  {a: 0, b: B.rule1, cars: [
    {col: 'red', dir: 'S', arrive: 1.0}, {col: 'blue', dir: 'W', arrive: 1.5}, {col: 'yellow', dir: 'N', arrive: 2.2}, {col: 'green', dir: 'E', arrive: 2.2},
  ]},
  {a: B.rule1, b: B.rule2, cars: [
    {col: 'red', dir: 'S', arrive: B.rule1 + 0.6, go: B.rule1 + 1.6, id: 'r1red'}, {col: 'blue', dir: 'W', arrive: B.rule1 + 1.3, go: B.rule1 + 2.25, id: 'r1blue'},
  ]},
  {a: B.rule2, b: B.rule3, cars: [
    {col: 'yellow', dir: 'N', arrive: B.rule2 + 1.1, go: 9.5, id: 'r2yellow'}, {col: 'green', dir: 'E', arrive: B.rule2 + 1.1, go: 10.4, id: 'r2green'},
  ]},
  {a: B.rule3, b: B.final, cars: [
    {col: 'red', dir: 'S', arrive: B.rule3 + 1.0, go: 13.6, turn: true, id: 'r3red'}, {col: 'yellow', dir: 'N', arrive: B.rule3 + 1.0, go: 12.75, id: 'r3yellow'},
  ]},
  {a: B.final, b: TL.duration + 1, cars: [
    {col: 'red', dir: 'S', arrive: 15.0, go: 20.8, id: 'fred'}, {col: 'blue', dir: 'W', arrive: 15.9, go: 21.35, id: 'fblue'},
    {col: 'yellow', dir: 'N', arrive: 17.4, go: 21.9, id: 'fyellow'}, {col: 'green', dir: 'E', arrive: 17.4, go: 22.5, id: 'fgreen'},
  ]},
];

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#9bcf7a');
  const camera = new THREE.PerspectiveCamera(52, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a9a7a', 1.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.0);
  sun.position.set(2, 10, 3);
  scene.add(sun);

  // roads, markings, stop signs
  scene.add(at(box(4, 0.05, 40, '#5a5e68', 0), 0, 0.02, 0));
  scene.add(at(box(40, 0.05, 4, '#5a5e68', 0), 0, 0.03, 0));
  for (let z = -9; z <= 9; z += 1.6) if (Math.abs(z) > 2.6) scene.add(at(box(0.08, 0.02, 0.8, '#f2c230', 0), 0, 0.07, z));
  for (let x = -9; x <= 9; x += 1.6) if (Math.abs(x) > 2.6) scene.add(at(box(0.8, 0.02, 0.08, '#f2c230', 0), x, 0.08, 0));
  const stopLine = (x, z, w, d) => scene.add(at(box(w, 0.02, d, '#f4f4f4', 0), x, 0.09, z));
  stopLine(1, 2.55, 2, 0.14); stopLine(-1, -2.55, 2, 0.14); stopLine(2.55, -1, 0.14, 2); stopLine(-2.55, 1, 0.14, 2);
  const sign = (x, z) => {
    const m = cyl(0.42, 0.42, 0.06, '#d64545', 8, 0.01);
    scene.add(at(m, x, 0.2, z));
    scene.add(at(cyl(0.3, 0.3, 0.07, '#f4f4f4', 8, 0), x, 0.24, z));
    scene.add(at(cyl(0.22, 0.22, 0.075, '#d64545', 8, 0), x, 0.26, z));
  };
  sign(2.7, 3.4); sign(-2.7, -3.4); sign(3.4, -2.7); sign(-3.4, 2.7);
  for (const [x, z] of [[3.2, 3.2], [-3.2, 3.2], [3.2, -3.2], [-3.2, -3.2]]) scene.add(at(box(2.6, 0.12, 2.6, '#c9c5bb', 0.01), x * 1.45, 0.06, z * 1.45));

  // cars
  const makeCar = (col, turn) => {
    const g = new THREE.Group();
    g.add(at(box(0.92, 0.3, 1.8, COL[col], 0.02), 0, 0.3, 0));
    g.add(at(box(0.8, 0.26, 0.9, COL[col], 0.02), 0, 0.55, -0.1));
    g.add(at(box(0.74, 0.04, 0.32, '#1d1b2e', 0), 0, 0.69, 0.22));
    g.add(at(box(0.74, 0.04, 0.2, '#1d1b2e', 0), 0, 0.69, -0.42));
    for (const x of [-0.3, 0.3]) g.add(at(box(0.16, 0.05, 0.05, '#fff6c0', 0), x, 0.36, 0.9));
    const blink = at(box(0.14, 0.08, 0.1, '#ffa31a', 0), 0.42, 0.42, 0.86);
    g.add(blink);
    g.userData.blink = blink;
    g.userData.turn = !!turn;
    scene.add(g);
    return g;
  };
  const CARS = [];
  SCENES.forEach((sc) => sc.cars.forEach((c) => {
    c.path = makePath(c.dir, c.turn);
    c.mesh = makeCar(c.col, c.turn);
    c.scene = sc;
    CARS.push(c);
  }));
  const byId = {};
  CARS.forEach((c) => { if (c.id) byId[c.id] = c; });

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<svg class="lines"></svg><div class="hook" id="h1"></div>`;
  app.appendChild(ov);
  const svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  if (cfg.clean) ov.style.display = 'none';
  const here = (id) => () => { const m = byId[id].mesh.position; return [m.x, 0.4, m.z]; };
  const LBL = [
    {a: 4.5, b: 6.4, html: '1ST TO STOP', anchor: here('r1red'), off: [60, 70]},
    {a: 5.2, b: 6.4, html: '2ND', anchor: here('r1blue'), off: [-120, -90]},
    {a: 7.3, b: 8.7, html: 'SAME TIME', anchor: () => [0, 0.2, 0], off: [-150, 150]},
    {a: 8.75, b: 11.0, html: 'YIELDS', anchor: here('r2green'), off: [-30, 80]},
    {a: 9.4, b: 11.0, html: 'GOES FIRST', anchor: here('r2yellow'), off: [70, 40]},
    {a: 12.1, b: 13.9, html: 'LEFT TURN: WAITS', anchor: here('r3red'), off: [-250, 70]},
    {a: 12.7, b: 14.2, html: 'STRAIGHT: GOES', anchor: here('r3yellow'), off: [-290, 0]},
    {a: B.red, b: B.order - 0.2, html: '1ST', anchor: here('fred'), off: [70, 70]},
    {a: B.blue, b: B.order - 0.2, html: '2ND', anchor: here('fblue'), off: [-60, -90]},
    {a: 17.5, b: B.order - 0.2, html: 'TIE: YELLOW IS<br>ON GREEN’S RIGHT', anchor: () => [0, 0.2, 0], off: [-300, 190]},
    {a: B.o_red, b: TL.duration + 1, html: '1', anchor: here('fred'), off: [60, 20]},
    {a: B.o_blue, b: TL.duration + 1, html: '2', anchor: here('fblue'), off: [-20, -70]},
    {a: B.o_yel, b: TL.duration + 1, html: '3', anchor: here('fyellow'), off: [60, 20]},
    {a: B.o_green, b: TL.duration + 1, html: '4', anchor: here('fgreen'), off: [-20, -70]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.rule1, html: '4 CARS.<br>1 INTERSECTION.<br><span class="hot">WHO GOES FIRST?</span>', f: 0},
    {a: B.rule1, b: B.rule2, html: 'RULE 1:<br><span class="hot">FIRST TO STOP</span><br>GOES FIRST.', f: 0.12},
    {a: B.rule2, b: B.rule3, html: 'RULE 2:<br>TIE? <span class="hot">LEFT YIELDS</span><br>TO THE RIGHT.', f: 0.12},
    {a: B.rule3, b: B.final, html: 'RULE 3:<br>LEFT TURN? <span class="hot">WAIT.</span>', f: 0.12},
    {a: B.final, b: B.order, html: 'RED, THEN BLUE.<br>YELLOW + GREEN:<br><span class="hot">A TIE.</span>', f: 0.12},
    {a: B.order, b: TL.duration + 1, html: 'RED. BLUE.<br><span class="hot">YELLOW. GREEN.</span>', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };

  const render = (t) => {
    camera.up.set(0, 0, -1);
    camera.position.set(0, 16, 0.01);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    CARS.forEach((c) => {
      const m = c.mesh, on = t >= c.scene.a && t < c.scene.b;
      m.visible = on;
      if (!on) return;
      const P = c.path, go = c.go === undefined ? Infinity : c.go;
      let s;
      if (t < c.arrive) { const u = clamp01((t - (c.arrive - APPR)) / APPR); s = P.stopS * (1 - (1 - u) * (1 - u)); }
      else if (t < go) s = P.stopS;
      else { const u = clamp01((t - go) / GO_DUR); s = P.stopS + (P.tot - P.stopS) * u * u; }
      const p = pointAt(P, s);
      m.position.set(p.x, 0, p.z);
      m.rotation.y = Math.atan2(p.fx, p.fz);
      m.userData.blink.visible = m.userData.turn && t < go + 0.6 && Math.floor(t * 3) % 2 === 0;
      const fadeIn = c.scene.a === 0 ? 1 : clamp01((t - c.scene.a) / 0.25);
      m.scale.setScalar(Math.max(0.001, fadeIn));
    });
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
      const a = proj(l.anchor());
      const r = el.getBoundingClientRect();
      const bxp = Math.max(20, Math.min(innerWidth - r.width - 20, a.x + l.off[0])), byp = Math.max(420, Math.min(innerHeight - r.height - 60, a.y + l.off[1]));
      el.style.transform = `translate(${bxp}px, ${byp}px) scale(${0.7 + 0.3 * p})`;
      const bx = a.x < bxp ? bxp : bxp + r.width;
      lines += `<line x1="${bx}" y1="${byp + r.height / 2}" x2="${a.x}" y2="${a.y}" opacity="${kk}"/><circle cx="${a.x}" cy="${a.y}" r="${12 * p}" opacity="${kk}"/>`;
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
