import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "Hollywood lied to you about sinking cars." Series #11 (batch 2, #1): a car in a lake, cut open.
// Movie version (sepia): wait for it to fill, the door pops open. Real version: it floats about a minute,
// water pressure holds the doors shut, the window is the exit: seat belt off, window down, out, kids first.
// 1 unit = 1 m, the water surface is y = 0. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'sinkcar', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const MYTH_END = B.real;

// car height of its origin above the water surface
const carY = (t) => {
  if (t < B.real) return lerp(-0.3, -2.4, smooth(t / 5.3));
  if (t < B.kids) return lerp(-0.3, -1.5, smooth((t - B.real) / (B.win + 0.1 - B.real)));
  return lerp(-1.5, -1.8, clamp01((t - B.kids) / (TL.duration - B.kids)));
};
// water level inside the car, relative to the car floor
const inside = (t) => {
  if (t < B.real) return lerp(0.05, 1.45, smooth((t - 3.0) / 2.3));
  if (t < B.win) return lerp(0.05, 0.3, smooth((t - B.real) / (B.win - B.real)));
  if (t < B.kids) return lerp(0.3, 1.2, smooth((t - B.win) / 1.2));
  return lerp(1.0, 1.35, clamp01((t - B.kids) / 3));
};

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#bfe6f7');
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a9aa8', 1.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.3);
  sun.position.set(3, 8, 6);
  scene.add(sun);

  const trans = (w, h, d, color, op, order = 3) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({color, transparent: true, opacity: op, depthWrite: false, toneMapped: false}));
    m.renderOrder = order;
    return m;
  };

  // lake: bed, back wall, translucent water volume (open at the front), hills and trees behind
  scene.add(at(box(40, 0.3, 6, '#c9b27a', 0), 0, -4.65, 0));
  scene.add(at(box(40, 5, 0.1, '#5aaed0', 0), 0, -2.5, -1.6));
  scene.add(at(box(40, 1.6, 3, '#7fb56a', 0), 0, 0.8, -6));
  for (const [x, z, h] of [[-3, -5, 2.2], [2.5, -5.4, 3], [5.5, -4.6, 2.4], [-6.5, -5.2, 3.2]]) scene.add(at(tree(h), x, 1.2, z));
  const water = trans(40, 4.5, 3, '#3fa3d8', 0.3, 5);
  water.position.set(0, -2.25, 0);
  scene.add(water);
  const foam = trans(40, 0.05, 3, '#e8f8ff', 0.8, 6);
  scene.add(foam);

  // the car, open on the near side so we can see inside
  const car = new THREE.Group();
  scene.add(car);
  const RED = '#c0392b';
  car.add(at(box(3.6, 0.15, 1.3, '#3a3f4a', 0.02), 0, 0.3, 0));
  car.add(at(box(3.6, 0.7, 0.06, RED, 0.02), 0, 0.65, -0.65));
  car.add(at(box(0.9, 0.45, 1.3, RED, 0.02), 1.35, 0.6, 0));
  car.add(at(box(0.7, 0.45, 1.3, RED, 0.02), -1.45, 0.6, 0));
  car.add(at(box(2.5, 0.08, 1.4, RED, 0.02), 0, 1.55, 0));
  for (const [x, z] of [[-0.95, -0.65], [0.95, -0.65], [-0.95, 0.65], [0.95, 0.65]]) car.add(at(box(0.08, 0.55, 0.08, RED, 0.01), x, 1.27, z));
  const farGlass = trans(1.85, 0.5, 0.03, '#a9d6ee', 0.28, 2);
  car.add(at(farGlass, 0, 1.25, -0.65));
  car.add(at(trans(0.03, 0.55, 1.3, '#a9d6ee', 0.28, 2), 1.2, 1.27, 0));
  car.add(at(trans(0.03, 0.55, 1.3, '#a9d6ee', 0.28, 2), -1.2, 1.27, 0));
  car.add(at(box(0.7, 0.5, 0.9, '#3a3f4a', 0.01), -0.55, 0.65, 0));
  car.add(at(box(0.16, 0.8, 0.9, '#3a3f4a', 0.01), -0.9, 1.0, 0));
  car.add(at(box(0.5, 0.45, 1.0, '#3a3f4a', 0.01), -1.3, 0.62, 0));
  car.add(at(box(0.4, 0.2, 1.0, '#2a2d34', 0.01), 0.85, 0.95, 0));
  const wheelAt = (x, z) => {
    const w = cyl(0.3, 0.3, 0.2, '#1d1b2e', 16, 0.01);
    w.rotation.x = Math.PI / 2;
    car.add(at(w, x, 0.3, z));
  };
  for (const x of [-1.05, 1.05]) for (const z of [-0.6, 0.7]) wheelAt(x, z);
  // near door: hinged at the front, swings out in the movie version
  const door = new THREE.Group();
  door.position.set(0.95, 0, 0.65);
  car.add(door);
  door.add(at(trans(1.9, 0.7, 0.06, RED, 0.3), -0.95, 0.65, 0));
  const pane = trans(1.7, 0.5, 0.03, '#a9d6ee', 0.4, 3);
  door.add(at(pane, -0.95, 1.25, 0));
  door.add(at(box(1.9, 0.06, 0.07, RED, 0.01), -0.95, 1.52, 0));
  door.add(at(box(1.9, 0.05, 0.07, '#8a2a20', 0.01), -0.95, 0.98, 0));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.62), new THREE.MeshBasicMaterial({color: '#ffd84a', transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false}));
  glow.renderOrder = 3;
  car.add(at(glow, 0, 1.25, 0.7));
  const belt = at(box(0.05, 0.62, 0.02, '#1d1b2e', 0), 0, 0, 0);
  scene.add(belt);
  const iw = trans(3.3, 1, 1.2, '#3fa3d8', 0.45, 4);
  iw.geometry.translate(0, 0.5, 0);
  scene.add(iw);

  // pressure arrows
  const arrows = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const a = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.55, 12), new THREE.MeshBasicMaterial({color: '#1d6fd1', toneMapped: false}));
    const d = new THREE.Vector3(c === 1 ? 0 : c ? -0.8 : 0.8, r ? 0.3 : -0.3, -1).normalize();
    a.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    a.userData = {x: -0.7 + c * 0.7, y: 0.5 + r * 0.55, i: r * 3 + c, d};
    scene.add(a);
    arrows.push(a);
  }

  const person = (look, sc) => {
    const ch = createChar(THREE, look);
    ch.mesh.scale.setScalar(sc);
    ch.mesh.renderOrder = 7;
    scene.add(ch.mesh);
    const o = {ch, last: ''};
    o.set = (s) => { const k = JSON.stringify(s); if (k !== o.last) { o.last = k; ch.draw(s); } };
    return o;
  };
  const driver = person('tourist', 0.62);
  const kid = person('kid3', 0.4);

  const CAM = (t) => {
    const cy = carY(t);
    if (t < B.real) { const k = smooth(t / B.real); return [0, 0.2, lerp(9.8, 8.8, k), 0, -1.2, 0, 52]; }
    if (t < B.float) return [0, -0.1, 9.2, 0, -0.9, 0, 52];
    if (t < B.pressure) { const k = smooth((t - B.float) / (B.pressure - B.float)); return [lerp(0, 0.4, k), lerp(-0.1, cy + 0.9, k), lerp(9.2, 5.2, k), 0, lerp(-0.9, cy + 0.75, k), 0, 52]; }
    if (t < B.exit) return [0.5, cy + 0.9, 5.2, 0.15, cy + 0.75, 0, 50];
    if (t < B.steps) { const k = smooth((t - B.exit) / 0.9); return [lerp(0.5, 0.2, k), lerp(cy + 0.9, cy + 1.2, k), lerp(5.2, 4.4, k), lerp(0.15, 0, k), lerp(cy + 0.75, cy + 1.1, k), 0, 50]; }
    if (t < B.kids) { const k = smooth((t - B.steps) / 0.9); return [lerp(0.2, 0.3, k), lerp(cy + 1.2, -0.45, k), lerp(4.4, 6.2, k), lerp(0, 0.1, k), lerp(cy + 1.1, -0.45, k), 0, 50]; }
    return [-0.2, -0.55, 6.4, -0.3, -0.55, 0, 50];
  };

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div><div class="timer"><span>ABOUT 1 MINUTE</span><div class="tb"><i></i></div></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  const timer = ov.querySelector('.timer'), timerBar = ov.querySelector('.timer i');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.pressure + 0.5, b: B.exit - 0.1, html: 'WATER PRESSURE<small>pushing the door shut</small>', anchor: (cy) => [0.6, cy + 0.75, 1.0], box: [60, 1250]},
    {a: B.electric, b: B.steps - 0.15, html: 'ELECTRIC WINDOW<small>usually works ~1 minute</small>', anchor: (cy) => [0.5, cy + 1.3, 0.7], box: [60, 1280]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.movies, html: 'HOLLYWOOD LIED<br>TO YOU ABOUT<br><span class="hot">SINKING CARS.</span>', f: 0},
    {a: B.movies, b: B.opens, html: 'IN MOVIES, YOU<br><span class="hot">WAIT.</span>', f: 0.12},
    {a: B.opens, b: B.real, html: 'THEN THE DOOR<br><span class="hot">OPENS.</span>', f: 0.12},
    {a: B.real, b: B.float, html: 'IN REAL LIFE,<br><span class="hot">WAITING IS<br>THE MISTAKE.</span>', f: 0.12},
    {a: B.float, b: B.pressure, html: 'A CAR FLOATS FOR<br>ABOUT <span class="hot">A MINUTE.</span>', f: 0.12},
    {a: B.pressure, b: B.exit, html: 'PRESSURE HOLDS<br>THE DOORS <span class="hot">SHUT.</span>', f: 0.12},
    {a: B.exit, b: B.steps, html: 'YOUR EXIT IS<br>THE <span class="hot">WINDOW.</span>', f: 0.12},
    {a: B.steps, b: B.win - 0.1, html: '1. SEAT BELT <span class="hot">OFF.</span>', f: 0.12},
    {a: B.win - 0.1, b: B.out - 0.05, html: '2. WINDOW <span class="hot">DOWN.</span>', f: 0.12},
    {a: B.out - 0.05, b: B.kids, html: '3. <span class="hot">OUT.</span>', f: 0.12},
    {a: B.kids, b: TL.duration + 1, html: 'KIDS <span class="hot">FIRST.</span>', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };

  const render = (t) => {
    const c = CAM(t);
    camera.position.set(c[0], c[1], c[2]);
    camera.lookAt(c[3], c[4], c[5]);
    camera.fov = c[6];
    camera.updateProjectionMatrix();
    const myth = t < MYTH_END;
    const cy = carY(t);
    car.position.y = cy;
    const doorOpen = t >= B.opens ? sm(t, B.opens, 0.35) * (t < MYTH_END ? 1 : 0) : 0;
    door.rotation.y = 1.05 * doorOpen;
    const lowered = t >= B.kids ? 1 : sm(t, B.win, 0.45);
    pane.scale.y = Math.max(0.02, 1 - lowered);
    pane.position.y = 1.5 - 0.25 * pane.scale.y;
    glow.visible = t >= B.exit && t < B.win + 0.45;
    glow.material.opacity = 0.1 + 0.07 * Math.sin(t * 7);
    const ih = Math.min(inside(t), Math.max(0.001, -cy - 0.38));
    iw.position.set(0, cy + 0.38, 0);
    iw.scale.y = ih;
    foam.position.y = 0;

    // driver
    let dx = -0.2, fy = cy + 0.2, s;
    if (t < B.opens) s = {expr: 'neutral', armL: [100, 115], armR: [100, 115], lookX: 0.2};
    else if (t < MYTH_END) {
      const k = smooth((t - B.opens - 0.2) / 0.9);
      dx = lerp(-0.2, 1.3, k);
      fy = lerp(cy + 0.2, -0.8, k);
      s = {expr: 'grin', armL: [150, 170], armR: [150, 170], lookX: 0};
    } else if (t < B.pressure) s = {expr: 'shock', armL: [100, 115], armR: [100, 115], lean: 6 * Math.sin(t * 9), lookX: 0.3};
    else if (t < B.exit) {
      dx = -0.2 + 0.03 * Math.sin(t * 22);
      s = {expr: 'worried', armL: [95, 100], armR: [95 + 8 * Math.sin(t * 22), 100], lean: 10 + 5 * Math.sin(t * 22), lookX: 0.8, sweat: true};
    } else if (t < B.belt) s = {expr: 'worried', armL: [60, 40], armR: [60, 40], lookX: 0.6, sweat: true};
    else if (t < B.win) s = {expr: 'neutral', armL: [70, 50], armR: [20, 10], lookX: 0.2};
    else if (t < B.out) s = {expr: 'neutral', armL: [20, 10], armR: [110, 110], lookX: 0.8};
    else if (t < B.kids) {
      const k = smooth((t - B.out) / 0.75);
      dx = lerp(-0.2, 0.2, k);
      fy = lerp(cy + 0.2, -0.85, k);
      s = {expr: 'neutral', armL: [150, 170], armR: [150, 170], lookX: 0};
    } else {
      const k = smooth((t - 22.55) / 0.8);
      dx = lerp(-0.2, 0.3, k);
      fy = lerp(cy + 0.2, -0.85, k);
      s = {expr: k > 0.5 ? 'grin' : 'worried', armL: t < 22.5 ? [100, 120] : [150, 170], armR: t < 22.5 ? [100, 120] : [150, 170], lookX: -0.6};
    }
    driver.ch.mesh.position.set(dx, fy, 0);
    driver.set(s);
    belt.visible = t >= B.real && t < B.belt + 0.45 && t < B.kids;
    belt.position.set(dx - 0.02, fy + 0.62 * 0.95, 0.12);
    belt.rotation.z = 0.5;

    // kid (only in the last scene)
    kid.ch.mesh.visible = t >= B.kids;
    if (t >= B.kids) {
      const kc = smooth((t - B.kidout) / 0.5), ku = smooth((t - 22.2) / 0.7);
      kid.ch.mesh.position.set(lerp(-1.3, -0.1, kc) + 0.1 * ku, lerp(cy + 0.2, -0.55, ku), 0.05);
      kid.set({expr: ku > 0.5 ? 'grin' : 'shock', armL: ku > 0 ? [150, 170] : [60, 40], armR: ku > 0 ? [150, 170] : [60, 40], lookX: 0.4});
    }

    // pressure arrows on the near door
    const showA = t >= B.pressure && t < B.exit;
    arrows.forEach((a) => {
      a.visible = showA;
      const u = 0.35 + 0.18 * Math.sin(t * 8 + a.userData.i), d = a.userData.d;
      a.position.set(a.userData.x - d.x * (u + 0.35), cy + a.userData.y - d.y * (u + 0.35), 0.72 - d.z * (u + 0.35));
    });

    renderer.render(scene, camera);
    canvas.style.filter = myth ? 'sepia(0.32) saturate(1.25) contrast(1.06)' : 'none';
    if (cfg.clean) return {};
    bars.style.opacity = myth ? 1 : 0;
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (hk) {
      if (h1.innerHTML !== hk.html) h1.innerHTML = hk.html;
      const p = hk.f ? pop(t, hk.a, 0.3) : 1;
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${0.8 + 0.2 * p})`;
    } else h1.style.opacity = 0;
    timer.style.opacity = inOut(t, B.float, B.out + 0.4, 0.2);
    timerBar.style.transform = `scaleX(${Math.max(0.03, 1 - smooth((t - B.float) / (B.out - B.float)))})`;
    let lines = '';
    LBL.forEach((l, i) => {
      const el = lblEls[i];
      const kk = inOut(t, l.a, l.b, 0.15);
      el.style.opacity = kk;
      if (kk <= 0.001) return;
      const p = pop(t, l.a, 0.3);
      el.style.transform = `translate(${l.box[0]}px, ${l.box[1]}px) scale(${0.7 + 0.3 * p})`;
      const a = proj(l.anchor(cy));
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
