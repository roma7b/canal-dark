import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "Hollywood lied to you about poison gas." Series #22 (batch 3, #6: same formula as the sinking car).
// Movie (sepia): a green, hissing cloud you can see. Real: a house at night, nothing visible; then "CO vision" shows
// carbon monoxide leaking from a furnace, a heater and a car in the garage; flu-like on the sofa; asleep in bed it
// gives no warning; a CO alarm near the bedroom goes off; everyone outside, calling for help. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'comonox', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const H = 2.6, XL = -3.2, XR = 3.6, ZX = 30;
const SRC = [[1.0, 0.8, -1.2], [0.0, 0.35, -1.25], [2.25, 0.35, -0.6]]; // furnace, heater, car exhaust
const SRC_T = () => [B.furnace, B.heater, B.car];

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1d2340');
  const camera = new THREE.PerspectiveCamera(52, 9 / 16, 0.05, 400);
  const hemi = new THREE.HemisphereLight('#ffffff', '#6a6a6a', 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 0.9);
  sun.position.set(2, 6, 6);
  scene.add(sun);

  // night lawn and stars
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(120, 30), new THREE.MeshToonMaterial({color: '#2f5a32'}));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(20, -0.11, 0);
  scene.add(lawn);
  for (let i = 0; i < 50; i++) { const s = new THREE.Mesh(new THREE.CircleGeometry(0.03 + 0.03 * hash(i), 6), new THREE.MeshBasicMaterial({color: '#fff6d0', toneMapped: false})); s.position.set(-10 + hash(i * 3.1) * 60, 3.5 + hash(i * 5.7) * 6, -9); scene.add(s); }

  // the house, cut open: bedroom | living room | garage
  scene.add(at(box(XR - XL, 0.12, 2.2, '#8a6a4a', 0), (XL + XR) / 2, -0.06, -0.45));
  scene.add(at(box(XR - XL, H, 0.12, '#d9cdb4', 0.01), (XL + XR) / 2, H / 2, -1.5));
  scene.add(at(box(XR - XL + 0.2, 0.14, 2.2, '#6c5a48', 0.01), (XL + XR) / 2, H + 0.07, -0.45));
  for (const x of [XL, XR]) scene.add(at(box(0.12, H, 2.2, '#cfc2a8', 0.01), x, H / 2, -0.45));
  scene.add(at(box(0.1, H, 1.2, '#cfc2a8', 0.01), -0.9, H / 2, -0.95));
  scene.add(at(box(0.1, H, 1.2, '#b9ad96', 0.01), 1.55, H / 2, -0.95));
  // bedroom: bed + small bed; living: sofa, heater, furnace closet; garage: car
  scene.add(at(box(1.5, 0.35, 0.9, '#f4f4f4', 0.015), -2.2, 0.3, -1.0));
  scene.add(at(box(1.5, 0.18, 0.9, '#7fb2d6', 0.015), -2.0, 0.5, -1.0));
  scene.add(at(box(0.35, 0.5, 0.9, '#8a5a34', 0.01), -2.95, 0.45, -1.0));
  scene.add(at(box(1.2, 0.4, 0.6, '#4a6a9a', 0.015), 0.15, 0.25, -0.9));
  scene.add(at(box(1.2, 0.5, 0.18, '#4a6a9a', 0.015), 0.15, 0.6, -1.25));
  scene.add(at(box(0.5, 0.5, 0.25, '#9aa3ad', 0.012), -0.45, 0.3, -1.3));
  scene.add(at(box(0.55, 1.5, 0.45, '#7d8590', 0.015), 1.05, 0.75, -1.2));
  scene.add(at(box(0.3, 0.12, 0.05, '#ff8a3a', 0), 1.05, 0.55, -0.96));
  const car = new THREE.Group();
  car.add(at(box(1.6, 0.5, 0.9, '#3557a6', 0.02), 0, 0.45, 0));
  car.add(at(box(0.9, 0.38, 0.86, '#3557a6', 0.02), -0.1, 0.88, 0));
  for (const x of [-0.5, 0.5]) { const w = cyl(0.2, 0.2, 0.15, '#1d1b2e', 12, 0.01); w.rotation.x = Math.PI / 2; car.add(at(w, x, 0.2, 0.46)); }
  car.add(at(cyl(0.04, 0.04, 0.2, '#5a606a', 8, 0), 0.82, 0.3, 0.2).rotateZ(Math.PI / 2));
  car.position.set(2.6, 0, -0.75);
  scene.add(car);
  const alarm = new THREE.Group();
  alarm.add(at(cyl(0.16, 0.16, 0.06, '#f4f4f4', 16, 0.01), 0, 0, 0).rotateX(Math.PI / 2));
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), new THREE.MeshBasicMaterial({color: '#5a1a1a', toneMapped: false}));
  alarm.add(at(led, 0, 0, 0.04));
  alarm.position.set(-1.25, 2.15, -1.42);
  scene.add(alarm);

  // movie: a green cloud
  const green = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.35 + 0.25 * hash(i), 12, 10), new THREE.MeshBasicMaterial({color: '#6fdc5a', transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false}));
    m.userData = {x: -1.5 + hash(i * 2.3) * 3.6, y: 0.4 + hash(i * 4.1) * 1.6, z: -1.0 + hash(i * 6.7) * 0.8};
    m.renderOrder = 5;
    green.add(m);
  }
  scene.add(green);
  // CO molecules (only in "CO vision")
  const NM = 160;
  const mol = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({color: '#ff4a6a', transparent: true, opacity: 0.85, toneMapped: false}), NM);
  mol.frustumCulled = false;
  mol.renderOrder = 6;
  scene.add(mol);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);

  // exterior facade for the ending
  const fac = new THREE.Group();
  fac.add(at(box(6.5, 2.6, 0.3, '#e9d5b0', 0.02), 0, 1.3, 0));
  fac.add(at(box(7.0, 0.3, 0.6, '#6b3a2e', 0.02), 0, 2.75, 0));
  fac.add(at(box(0.8, 1.6, 0.06, '#3a2a20', 0.01), -0.6, 0.8, 0.18));
  for (const x of [-2.2, 1.2, 2.4]) fac.add(at(box(0.8, 0.7, 0.05, '#ffe7a0', 0), x, 1.5, 0.17));
  fac.position.set(ZX, 0, -2);
  scene.add(fac);
  for (const [x, h] of [[ZX - 4.6, 3], [ZX + 4.4, 2.6]]) scene.add(at(tree(h), x, 0, -2.6));

  const person = (look, sc) => {
    const c = createChar(THREE, look);
    c.mesh.scale.setScalar(sc);
    c.mesh.renderOrder = 7;
    scene.add(c.mesh);
    const o = {c, last: ''};
    o.set = (s) => { const k = JSON.stringify(s); if (k !== o.last) { o.last = k; c.draw(s); } };
    return o;
  };
  const dad = person('dad20', 0.82), kid = person('kid2', 0.5), mom = person('mom20', 0.8);

  const CAM = (t) => {
    if (t < B.real) { const k = smooth(t / B.real); return [0.2, 1.5, lerp(7.8, 7.0, k), 0.2, 1.25, -0.6, 52]; }
    if (t < B.sources) return [0.4, 1.4, 7.6, 0.4, 1.2, -0.6, 52];
    if (t < B.flu) { const k = sm(t, B.sources, 4.5); return [lerp(0.4, 1.3, k), 1.4, lerp(7.6, 7.2, k), lerp(0.4, 1.3, k), 1.15, -0.6, 52]; }
    if (t < B.asleep) return [0.15, 1.1, 4.6, 0.15, 0.85, -0.8, 52];
    if (t < B.out) { const k = sm(t, B.asleep, 0.9); return [lerp(0.15, -1.8, k), lerp(1.1, 1.4, k), lerp(4.6, 5.2, k), lerp(0.15, -1.8, k), lerp(0.85, 1.1, k), -0.8, 52]; }
    return [ZX + 0.6, 1.5, 8.0, ZX + 0.6, 1.3, -1.5, 52];
  };

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div><div class="timer"><span>CO LEVEL</span><div class="tb"><i></i></div></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  const timer = ov.querySelector('.timer'), timerBar = ov.querySelector('.timer i');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.real + 0.6, b: B.sources - 0.1, html: 'NOTHING TO SEE', anchor: () => [0.2, 1.4, -0.8], box: [380, 1350]},
    {a: B.furnace, b: B.flu - 0.1, html: 'FURNACE', anchor: () => [1.05, 1.5, -1.0], box: [660, 1250]},
    {a: B.heater, b: B.flu - 0.1, html: 'HEATER', anchor: () => [-0.45, 0.55, -1.15], box: [60, 1250]},
    {a: B.car, b: B.flu - 0.1, html: 'CAR IN THE GARAGE', anchor: () => [2.9, 0.3, -0.55], box: [480, 1430]},
    {a: B.asleep + 0.6, b: B.steps - 0.1, html: 'ASLEEP<small>no warning</small>', anchor: () => [-2.0, 0.75, -0.8], box: [60, 1350]},
    {a: B.alarm + 0.1, b: B.out - 0.1, html: 'CO ALARM<small>near every bedroom</small>', anchor: () => [-1.25, 2.15, -1.38], box: [520, 1200]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.movies, html: 'HOLLYWOOD LIED<br>TO YOU ABOUT<br><span class="hot">POISON GAS.</span>', f: 0},
    {a: B.movies, b: B.real, html: 'IN MOVIES, YOU<br><span class="hot">SEE IT.</span>', f: 0.12},
    {a: B.real, b: B.sources, html: 'CARBON MONOXIDE:<br><span class="hot">NO COLOR. NO SMELL.</span>', f: 0.12},
    {a: B.sources, b: B.flu, html: 'FROM THINGS THAT<br><span class="hot">BURN FUEL.</span>', f: 0.12},
    {a: B.flu, b: B.asleep, html: 'IT FEELS LIKE<br>THE <span class="hot">FLU.</span>', f: 0.12},
    {a: B.asleep, b: B.steps, html: 'ASLEEP, YOU MAY<br><span class="hot">NEVER FEEL IT.</span>', f: 0.12},
    {a: B.steps, b: B.goes, html: 'A <span class="hot">CO ALARM</span><br>BY EVERY BEDROOM.', f: 0.12},
    {a: B.goes, b: B.help, html: 'IF IT GOES OFF:<br><span class="hot">EVERYONE OUT.</span>', f: 0.12},
    {a: B.help, b: TL.duration + 1, html: 'THEN CALL<br><span class="hot">FOR HELP.</span>', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };

  const render = (t) => {
    const c = CAM(t).slice();
    if (t < B.out) { c[1] += 0.55; c[4] += 0.7; }
    camera.position.set(c[0], c[1], c[2]);
    camera.lookAt(c[3], c[4], c[5]);
    camera.fov = c[6];
    camera.updateProjectionMatrix();
    const myth = t < B.real;
    const outside = t >= B.out;

    green.visible = myth;
    green.children.forEach((m, i) => {
      const u = m.userData, g = lerp(0.8, 1, sm(t, 0, 1.8)); // already filling the room on frame 0 (the cover)
      m.position.set(u.x + 0.2 * Math.sin(t + i), u.y * g + 0.1 * Math.sin(t * 1.3 + i), u.z);
      m.scale.setScalar(Math.max(0.001, g));
    });

    // CO vision
    const level = clamp01(sm(t, B.furnace, 6) * 0.75 + sm(t, B.asleep, 3) * 0.25) * (1 - sm(t, B.out, 0.3));
    let n = 0;
    if (!myth && !outside && t >= B.furnace) {
      const ts = SRC_T();
      for (let i = 0; i < NM; i++) {
        const s = i % 3;
        if (t < ts[s]) continue;
        const life = 4.5, age = ((t - ts[s]) + hash(i) * life) % life, u = age / life;
        if (Math.floor(i / 3) / (NM / 3) > level + 0.15) continue;
        const [sx, sy, sz] = SRC[s];
        const dx = (hash(i * 3.3) - 0.5) * 7 * u, dy = (hash(i * 5.1)) * 2.0 * u + 0.1 * Math.sin(t * 2 + i);
        P.set(Math.max(XL + 0.2, Math.min(XR - 0.2, sx + dx)), Math.min(H - 0.15, sy + dy), sz + (hash(i * 7.9) - 0.5) * 1.2 * u);
        M4.compose(P, Q, S1);
        mol.setMatrixAt(n++, M4);
      }
    }
    mol.count = n;
    mol.instanceMatrix.needsUpdate = true;

    // the alarm
    const beeping = t >= B.goes && !outside;
    led.material.color.set(beeping && Math.floor(t * 4) % 2 === 0 ? '#ff2a2a' : '#5a1a1a');
    alarm.scale.setScalar(t >= B.alarm ? 1 + 0.25 * pop(t, B.alarm, 0.3) * (1 - sm(t, B.alarm + 0.4, 0.3)) : 1);

    // people
    if (!outside) {
      const sleeping = t >= B.asleep;
      if (!sleeping) {
        dad.c.mesh.position.set(0.2, 0.15, -0.7);
        dad.c.mesh.rotation.set(0, 0, 0);
        const sick = t >= B.flu;
        dad.set(myth ? {expr: 'shock', armL: [150, 170], armR: [100, 120], lookX: 0.6} : {expr: sick ? 'worried' : 'neutral', sweat: sick, armL: sick ? [150, 165] : [20, 10], armR: sick ? [150, 165] : [20, 10], lookX: 0.3});
      } else {
        const awake = t >= B.goes;
        dad.c.mesh.position.set(-1.35, 0.68, -0.85);
        dad.c.mesh.rotation.set(0, 0, Math.PI / 2 * (awake ? 1 - sm(t, B.goes + 0.2, 0.5) : 1));
        dad.set({expr: awake ? 'shock' : 'closed', armL: [20, 10], armR: [20, 10], lookX: 0});
      }
      kid.c.mesh.visible = sleeping;
      kid.c.mesh.position.set(-2.95 + 0.0, 0.72, -0.7);
      kid.c.mesh.rotation.set(0, 0, -Math.PI / 2);
      kid.set({expr: 'closed', armL: [20, 10], armR: [20, 10]});
      mom.c.mesh.visible = false;
    } else {
      dad.c.mesh.rotation.set(0, 0, 0);
      kid.c.mesh.rotation.set(0, 0, 0);
      kid.c.mesh.visible = mom.c.mesh.visible = true;
      const walk = sm(t, B.out, 0.6);
      dad.c.mesh.position.set(ZX - 0.6 + 2.0 * walk, 0, -1.2 + 1.2 * walk);
      mom.c.mesh.position.set(ZX - 0.9 + 1.4 * walk, 0, -1.4 + 1.0 * walk);
      kid.c.mesh.position.set(ZX - 0.2 + 1.5 * walk, 0, -1.0 + 1.3 * walk);
      const calling = t >= B.help;
      dad.set({expr: 'worried', armL: [20, 10], armR: calling ? [140, 175] : [20, 10], lookX: 0.3});
      mom.set({expr: 'worried', armL: [60, 40], armR: [20, 10], lookX: -0.3});
      kid.set({expr: 'sad', armL: [20, 10], armR: [20, 10], lookX: -0.3});
    }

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
    timer.style.opacity = inOut(t, B.furnace, B.out, 0.2);
    timerBar.style.transform = `scaleX(${Math.max(0.03, level)})`;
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
