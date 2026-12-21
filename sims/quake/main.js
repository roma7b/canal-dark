import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl} from '../loteria/world.js';
import TL from './timeline.json';

// "Hollywood lied to you about earthquakes." Series #20 (batch 3, #4: same formula as the sinking car).
// A room cut open. Movie (sepia): he poses in the doorway. Real: the room shakes, books and a frame fall, he tries to
// walk and stumbles, the door in the doorway swings; then drop, cover under the table, hold on while the lamp falls on
// the table; the shaking stops. 1 unit = 1 m. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'quake', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const H = 2.7, TX = 0.55, TOP = 0.78, DOORX = 1.85;
// shaking hard from frame 0 (the cover), in the movie part too
const amp = (t) => 0.085 * (1 - sm(t, B.stops, 0.7));
const shakeX = (t) => amp(t) * (Math.sin(t * 37) + 0.6 * Math.sin(t * 23 + 1));
const shakeY = (t) => amp(t) * 0.6 * Math.sin(t * 29 + 2);
const fall = (t, t0, y0, y1) => (t < t0 ? y0 : Math.max(y1, y0 - 4.9 * (t - t0) ** 2));

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2a2833');
  const camera = new THREE.PerspectiveCamera(52, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#7a7a7a', 1.25));
  const sun = new THREE.DirectionalLight('#ffffff', 1.0);
  sun.position.set(2, 6, 6);
  scene.add(sun);

  // the room (everything that shakes hangs from one group)
  const room = new THREE.Group();
  scene.add(room);
  room.add(at(box(5.4, 0.12, 2.4, '#8a6a4a', 0), 0, -0.06, -0.4));
  room.add(at(box(5.4, H, 0.12, '#e9dcc4', 0.01), -0.9, H / 2, -1.6).translateX(0));
  room.add(at(box(0.12, H, 2.4, '#ddd0b6', 0.01), -2.7, H / 2, -0.4));
  room.add(at(box(0.12, H, 2.4, '#ddd0b6', 0.01), 2.7, H / 2, -0.4));
  room.add(at(box(5.5, 0.12, 2.4, '#c9bba0', 0.01), 0, H + 0.06, -0.4));
  // back wall with a doorway (a gap) and the door hinged on its left edge
  const wallC = '#e9dcc4';
  room.children[1].visible = false;
  room.add(at(box(DOORX - 0.45 + 2.7, H, 0.12, wallC, 0.01), (-2.7 + DOORX - 0.45) / 2, H / 2, -1.6));
  room.add(at(box(2.7 - (DOORX + 0.45), H, 0.12, wallC, 0.01), (DOORX + 0.45 + 2.7) / 2, H / 2, -1.6));
  room.add(at(box(0.9, H - 2.1, 0.12, wallC, 0.01), DOORX, 2.1 + (H - 2.1) / 2, -1.6));
  room.add(at(box(0.9, 2.1, 0.05, '#4a4f5c', 0), DOORX, 1.05, -1.75));
  for (const dx of [-0.48, 0.48]) room.add(at(box(0.08, 2.15, 0.16, '#8a5a34', 0.01), DOORX + dx, 1.07, -1.58));
  room.add(at(box(1.04, 0.08, 0.16, '#8a5a34', 0.01), DOORX, 2.14, -1.58));
  const door = new THREE.Group();
  door.position.set(DOORX - 0.44, 0, -1.56);
  door.add(at(box(0.86, 2.05, 0.05, '#b07a4a', 0.012), 0.43, 1.03, 0));
  room.add(door);
  // bookshelf with books, a picture frame, the sturdy table, the pendant lamp
  room.add(at(box(1.1, 2.0, 0.4, '#6b4a32', 0.015), -1.3, 1.0, -1.35));
  for (const y of [0.6, 1.15, 1.7]) room.add(at(box(1.02, 0.05, 0.36, '#8a6a4a', 0), -1.3, y, -1.3));
  const books = [];
  for (let i = 0; i < 9; i++) {
    const shelf = [0.6, 1.15, 1.7][i % 3], bx = -1.68 + Math.floor(i / 3) * 0.3 + 0.1 * hash(i);
    const m = box(0.1, 0.36, 0.26, ['#c0392b', '#3557a6', '#2f6b4f', '#e8b53a'][i % 4], 0.006);
    m.userData = {x0: bx, y0: shelf + 0.21, t0: B.falling + 0.12 * i, xf: bx + 0.3 + 0.4 * hash(i * 3), spin: (hash(i * 7) - 0.5) * 6};
    room.add(m);
    books.push(m);
  }
  const frame = new THREE.Group();
  frame.add(at(box(0.7, 0.5, 0.05, '#8a5a34', 0.01), 0, 0, 0));
  frame.add(at(box(0.58, 0.38, 0.06, '#7fb2d6', 0), 0, 0, 0.005));
  room.add(frame);
  room.add(at(box(1.5, 0.08, 0.85, '#8a5a34', 0.015), TX, TOP, -0.45));
  for (const [x, z] of [[-0.68, -0.8], [0.68, -0.8], [-0.68, -0.1], [0.68, -0.1]]) room.add(at(box(0.08, TOP, 0.08, '#6b4426', 0.006), TX + x, TOP / 2, z));
  const lamp = new THREE.Group();
  const cord = at(box(0.02, 1.0, 0.02, '#1d1b2e', 0), 0, -0.5, 0);
  lamp.add(cord);
  const shade = cyl(0.12, 0.32, 0.28, '#f2c230', 16, 0.01);
  lamp.add(at(shade, 0, -1.1, 0));
  lamp.position.set(TX, H, -0.45);
  room.add(lamp);

  const ch = createChar(THREE, 'dad20');
  ch.mesh.scale.setScalar(0.85);
  ch.mesh.renderOrder = 2;
  room.add(ch.mesh);
  let last = '';
  const set = (s) => { const k = JSON.stringify(s); if (k !== last) { last = k; ch.draw(s); } };

  const CAM = (t) => {
    if (t < B.real) { const k = smooth(t / B.real); return [lerp(0.6, 1.2, k), 1.5, lerp(7.2, 6.0, k), lerp(0.6, 1.3, k), 1.2, -0.6, 52]; }
    if (t < B.steps) { const k = smooth((t - B.real) / (B.steps - B.real)); return [lerp(0.2, 0.8, k), 1.5, lerp(7.0, 6.4, k), lerp(0.2, 0.8, k), 1.2, -0.6, 52]; }
    const k = sm(t, B.steps, 1.0);
    return [lerp(0.8, 0.5, k), lerp(1.5, 1.1, k), lerp(6.4, 4.6, k), lerp(0.8, 0.5, k), lerp(1.2, 0.75, k), -0.5, 52];
  };

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div><div class="timer"><span>SHAKING</span><div class="tb"><i></i></div></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  const timer = ov.querySelector('.timer'), timerBar = ov.querySelector('.timer i');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.falling + 0.3, b: B.move - 0.1, html: 'FALLING OBJECTS', anchor: () => [-1.0, 0.4, -1.0], box: [60, 1350]},
    {a: B.move + 0.3, b: B.doorway - 0.1, html: 'MOVING = FALLING', anchor: () => [0.2, 1.4, -0.3], box: [520, 1350]},
    {a: B.doorway + 0.6, b: B.steps - 0.1, html: 'NO STRONGER<small>than any other wall</small>', anchor: () => [DOORX, 2.14, -1.5], box: [60, 1350]},
    {a: B.hold + 0.5, b: B.final - 0.1, html: 'HOLD ON<small>to the table leg</small>', anchor: () => [TX - 0.68, 0.45, -0.1], box: [60, 1450]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.movies, html: 'HOLLYWOOD LIED<br>TO YOU ABOUT<br><span class="hot">EARTHQUAKES.</span>', f: 0},
    {a: B.movies, b: B.real, html: 'IN MOVIES: RUN<br>OR HIDE IN A<br><span class="hot">DOORWAY.</span>', f: 0.12},
    {a: B.real, b: B.move, html: 'IN REAL LIFE: THINGS<br><span class="hot">FALL AND FLY.</span>', f: 0.12},
    {a: B.move, b: B.doorway, html: 'MOVING WHILE IT<br><span class="hot">SHAKES</span> HURTS YOU.', f: 0.12},
    {a: B.doorway, b: B.steps, html: 'A MODERN DOORWAY<br>IS <span class="hot">NOT STRONGER.</span>', f: 0.12},
    {a: B.steps, b: B.cover, html: '1. <span class="hot">DROP</span><br>TO YOUR KNEES.', f: 0.12},
    {a: B.cover, b: B.hold, html: '2. <span class="hot">COVER</span><br>UNDER A TABLE.', f: 0.12},
    {a: B.hold, b: B.final, html: '3. <span class="hot">HOLD ON</span><br>UNTIL IT STOPS.', f: 0.12},
    {a: B.final, b: TL.duration + 1, html: 'DROP. COVER.<br><span class="hot">HOLD ON.</span>', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };

  const render = (t) => {
    const c = CAM(t);
    camera.position.set(c[0] + shakeX(t) * 0.6, c[1] + shakeY(t) * 0.6, c[2]);
    camera.lookAt(c[3], c[4], c[5]);
    camera.fov = c[6];
    camera.updateProjectionMatrix();
    const myth = t < B.real;
    room.position.set(shakeX(t), shakeY(t) * 0.5, 0);

    // things fall (only for real)
    books.forEach((m) => {
      const u = m.userData, ft = myth ? -0.25 + 0.09 * books.indexOf(m) : u.t0;
      const y = fall(t, ft, u.y0, 0.06), k = clamp01((t - ft) / 0.5);
      m.position.set(lerp(u.x0, u.xf, k), y, -1.25 + 0.6 * k);
      m.rotation.set(0, 0, y > 0.07 ? u.spin * k : Math.PI / 2 * Math.sign(u.spin));
    });
    const fy = fall(t, myth ? 1e9 : B.falling + 0.35, 1.9, 0.27);
    frame.position.set(0.0, fy, -1.5 + (fy < 1.9 ? 0.4 : 0));
    frame.rotation.set(fy < 1.9 ? -1.2 * clamp01((1.9 - fy) / 1.6) : 0, 0, 0.12 * Math.sin(t * 9 + 1.1) * (fy >= 1.9 ? amp(t) * 10 : 0));
    // lamp swings, then drops onto the table during "hold on"
    const swing = (amp(t) / 0.085) * 0.45 * Math.sin(t * 3.4 + 1.3);
    const drop = !myth && t >= B.hold + 0.3;
    if (!drop) { lamp.position.set(TX, H, -0.45); lamp.rotation.set(0, 0, swing); cord.visible = true; }
    else {
      const ly = fall(t, B.hold + 0.3, H - 1.1, TOP + 0.18);
      lamp.position.set(TX + 0.15, ly + 1.1, -0.45);
      lamp.rotation.set(0, 0, ly <= TOP + 0.19 ? 0.4 : 0);
      cord.visible = false;
    }
    // door swings in the doorway
    door.rotation.y = (0.6 + 0.55 * Math.sin(t * 4.3)) * (amp(t) / 0.085);

    // him
    let x, y = 0, z = -0.2, rz = 0, s;
    if (myth) {
      x = DOORX; z = -1.45;
      s = t < B.movies ? {expr: 'shock', armL: [150, 165], armR: [150, 165], lookX: -0.3, sweat: true} : {expr: 'smug', armL: [150, 165], armR: [150, 165], lookX: 0.3};
    } else if (t < B.drop) {
      const walk = sm(t, B.move, 2.0);
      x = lerp(-0.4, 1.0, walk);
      s = {expr: t > B.falling ? 'shock' : 'worried', armL: [90 + 30 * Math.sin(t * 9), 110], armR: [90 - 30 * Math.sin(t * 9 + 1), 110], lean: 14 * Math.sin(t * 6), lookX: -0.4, sweat: true};
    } else {
      const dk = sm(t, B.drop, 0.5), ck = sm(t, B.cover, 1.0);
      rz = -1.38 * dk;
      x = lerp(1.0, TX - 0.8, ck);
      y = 0.05 * dk;
      z = lerp(-0.2, -0.45, ck);
      const holding = t >= B.hold;
      s = {expr: t > B.stops + 0.6 ? 'grin' : 'worried', armL: holding ? [150, 170] : [120, 150], armR: [160, 175], lookX: 0};
    }
    ch.mesh.scale.setScalar(myth || t < B.drop ? 0.85 : lerp(0.85, 0.72, sm(t, B.drop, 0.5)));
    ch.mesh.position.set(x, y, z);
    ch.mesh.rotation.set(0, 0, rz);
    set(s);

    renderer.render(scene, camera);
    canvas.style.filter = myth ? 'sepia(0.32) saturate(1.25) contrast(1.06)' : 'none';
    if (cfg.clean) return {};
    bars.style.opacity = myth ? 1 : 0;
    const hk = HOOKS.find((h) => t >= h.a && t < h.b);
    if (hk) {
      if (h1.innerHTML !== hk.html) h1.innerHTML = hk.html;
      const p = hk.f ? pop(t, hk.a, 0.3) : 1;
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${0.8 + 0.2 * p})`;
    } else h1.style.opacity = 0;
    timer.style.opacity = inOut(t, B.real, B.final, 0.2);
    timerBar.style.transform = `scaleX(${Math.max(0.03, (amp(t) / 0.085) * (0.85 + 0.15 * Math.sin(t * 31)))})`;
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
