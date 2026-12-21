import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "Rubber tires don't save you from lightning." Series #21 (batch 3, #5: same formula as the sinking car).
// Myth (sepia): the tires glow like a shield. Real: the bolt hits the roof and the current runs over the metal shell,
// around the driver, into the ground; only a hard metal roof with windows up; a convertible doesn't protect; lightning
// can strike miles from the rain; go indoors or into a hard-topped car, hands off the metal, wait 30 minutes.
// render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'lightcar', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const ZB = 20, ZC = 50;
// strikes: [time, x0, y0, x1, y1, seed]
const STRIKES = [[0, -0.6, 11, 0.0, 1.6, 1], [2.5, 0.8, 11, 0.1, 1.6, 2], [B.runs, 0.4, 11, 0.0, 1.6, 3], [B.miles + 0.5, ZC - 4.5, 7.5, ZC + 3.4, 0, 4]];
const STRIKE_LEN = 0.35;
// the opening strike is already hitting the roof on frame 0 (the cover) and lasts longer
const slen = (t0) => (t0 === 0 ? 0.75 : STRIKE_LEN);

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#4a5466');
  const camera = new THREE.PerspectiveCamera(52, 9 / 16, 0.05, 400);
  const hemi = new THREE.HemisphereLight('#ffffff', '#6a6a6a', 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 0.9);
  sun.position.set(2, 6, 6);
  scene.add(sun);
  const trans = (w, h, d, color, op, order = 3) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({color, transparent: true, opacity: op, depthWrite: false, toneMapped: false}));
    m.renderOrder = order;
    return m;
  };

  // ground, road, a house, trees, storm clouds
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 60), new THREE.MeshToonMaterial({color: '#4e7a45'}));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  scene.add(at(box(200, 0.04, 2.6, '#4a4e58', 0), 30, 0.02, 0.2));
  const house = new THREE.Group();
  house.add(at(box(3.0, 2.4, 2.4, '#e9d5b0', 0.02), 0, 1.2, 0));
  house.add(at(box(3.4, 0.3, 2.8, '#6b3a2e', 0.02), 0, 2.55, 0));
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshBasicMaterial({color: '#ffe7a0', toneMapped: false}));
  house.add(at(win, 0.6, 1.5, 1.21));
  house.add(at(box(0.7, 1.4, 0.05, '#8a4b2a', 0.01), -0.7, 0.7, 1.22));
  house.position.set(-5, 0, -2.6);
  scene.add(house);
  const inside = createChar(THREE, 'mom20');
  inside.mesh.scale.setScalar(0.55);
  inside.mesh.position.set(-4.4, 1.0, -1.35);
  inside.mesh.renderOrder = 6;
  scene.add(inside.mesh);
  inside.draw({expr: 'grin', armL: [20, 10], armR: [60, 40], lookX: 0.3});
  for (const [x, z, h] of [[-9, -5, 3], [4.5, -4, 2.8], [8, -6, 3.4], [ZC + 3.4, -1.5, 2.6], [ZC - 7, -5, 3]]) scene.add(at(tree(h), x, 0, z));
  const cloud = (x, y, z, s) => {
    const g = new THREE.Group();
    for (let i = 0; i < 7; i++) g.add(at(new THREE.Mesh(new THREE.SphereGeometry(1.2 + hash(i * 3.1) * 0.8, 14, 10), new THREE.MeshToonMaterial({color: '#3a4050'})), (i - 3) * 1.3, hash(i * 7.3) * 0.8, hash(i) * 0.6));
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    scene.add(g);
  };
  cloud(0, 11.5, -4, 1.4); cloud(ZB, 11.5, -4, 1.4); cloud(ZC - 5, 8.5, -5, 1.2);
  const NRAIN = 260;
  const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.015, 0.45, 0.015), new THREE.MeshBasicMaterial({color: '#cfd8e6', transparent: true, opacity: 0.6, toneMapped: false}), NRAIN);
  rain.frustumCulled = false;
  scene.add(rain);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);

  // cars: a hard-top and a convertible
  const makeCar = (roof, color) => {
    const g = new THREE.Group();
    g.add(at(box(3.6, 0.6, 1.4, color, 0.02), 0, 0.6, 0));
    g.add(at(box(0.9, 0.08, 1.4, color, 0.02), 1.35, 0.94, 0));
    if (roof) {
      g.add(at(box(2.0, 0.08, 1.4, color, 0.02), 0, 1.55, 0));
      for (const [x, z] of [[-0.95, -0.66], [0.95, -0.66], [-0.95, 0.66], [0.95, 0.66]]) g.add(at(box(0.08, 0.6, 0.06, color, 0.01), x, 1.25, z));
      g.add(at(trans(1.8, 0.52, 0.03, '#a9d6ee', 0.3, 2), 0, 1.24, 0.68));
    } else g.add(at(box(0.08, 0.35, 1.3, '#a9d6ee', 0.01), 0.95, 1.08, 0));
    for (const x of [-1.15, 1.15]) {
      const w = cyl(0.33, 0.33, 0.22, '#1d1b2e', 16, 0.01);
      w.rotation.x = Math.PI / 2;
      g.add(at(w, x, 0.33, 0.66));
    }
    scene.add(g);
    return g;
  };
  const car = makeCar(true, '#3557a6');
  const conv = makeCar(false, '#d64545');
  conv.position.set(ZB, 0, 0);
  const tireGlow = [-1.15, 1.15].map((x) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 24), new THREE.MeshBasicMaterial({color: '#ffe36a', transparent: true, opacity: 0, toneMapped: false}));
    m.position.set(x, 0.33, 0.8);
    m.renderOrder = 8;
    scene.add(m);
    return m;
  });
  const roofGlow = trans(2.2, 0.75, 1.55, '#ffe36a', 0, 4);
  roofGlow.position.set(0, 1.25, 0);
  scene.add(roofGlow);
  const person = (look, sc, x, y) => {
    const c = createChar(THREE, look);
    c.mesh.scale.setScalar(sc);
    c.mesh.position.set(x, y, 0.1);
    c.mesh.renderOrder = 7;
    scene.add(c.mesh);
    const o = {c, last: ''};
    o.set = (s) => { const k = JSON.stringify(s); if (k !== o.last) { o.last = k; c.draw(s); } };
    return o;
  };
  const driver = person('hoodie', 0.55, 0.15, 0.55);
  const convDriver = person('tee', 0.55, ZB + 0.15, 0.55);

  // lightning bolts and current on the shell
  const NSEG = 12;
  const boltMat = new THREE.MeshBasicMaterial({color: '#fffbe0', toneMapped: false});
  const segs = [];
  for (let i = 0; i < NSEG; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1, 0.09), boltMat); m.renderOrder = 9; scene.add(m); segs.push(m); }
  const SHELL = [[[0, 1.6], [0.95, 1.6], [1.2, 0.95], [1.78, 0.75], [1.82, 0.3], [2.0, 0.0]], [[0, 1.6], [-0.95, 1.6], [-1.2, 0.95], [-1.78, 0.75], [-1.82, 0.3], [-2.0, 0.0]]];
  const NC = 40;
  const cur = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({color: '#ffe36a', toneMapped: false}), NC);
  cur.frustumCulled = false;
  cur.renderOrder = 9;
  scene.add(cur);
  const along = (pts, u) => {
    let tot = 0;
    const L = [];
    for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); L.push(l); tot += l; }
    let d = u * tot;
    for (let i = 0; i < L.length; i++) { if (d <= L[i]) return [lerp(pts[i][0], pts[i + 1][0], d / L[i]), lerp(pts[i][1], pts[i + 1][1], d / L[i])]; d -= L[i]; }
    return pts[pts.length - 1];
  };

  const CAM = (t) => {
    if (t < B.convertible) {
      const k = sm(t, B.only, 0.8);
      return [lerp(0.4, 0.2, k), lerp(2.2, 1.6, k), lerp(8.4, 6.4, k), 0.1, lerp(2.2, 1.2, k), 0, 52];
    }
    if (t < B.miles) return [ZB + 0.2, 1.7, 6.6, ZB + 0.1, 1.2, 0, 52];
    if (t < B.steps) { const k = sm(t, B.miles, 3); return [ZC + lerp(0, 0.5, k), 3.2, lerp(15, 14, k), ZC, 3.4, 0, 52]; }
    if (t < B.hardtop) return [-4.6, 1.8, 6.6, -4.6, 1.5, -2.0, 52];
    if (t < B.touch) return [0.2, 1.8, 7.0, 0.1, 1.3, 0, 52];
    const k = sm(t, B.touch, 0.8);
    return [lerp(0.2, 0.2, k), lerp(1.8, 1.1, k), lerp(7.0, 3.6, k), 0.15, lerp(1.3, 1.0, k), 0, 50];
  };

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div><div class="timer"><span>30 MIN AFTER THE LAST THUNDER</span><div class="tb"><i></i></div></div><div class="flash"></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1'), flashEl = ov.querySelector('.flash');
  const timer = ov.querySelector('.timer'), timerBar = ov.querySelector('.timer i');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: 0.9, b: B.real - 0.1, html: 'RUBBER TIRES?', anchor: () => [1.15, 0.33, 0.8], box: [560, 1350]},
    {a: B.runs + 0.3, b: B.only - 0.1, html: 'METAL SHELL<small>current goes around you</small>', anchor: () => [1.2, 0.95, 0.7], box: [60, 1350]},
    {a: B.only + 0.2, b: B.convertible - 0.1, html: 'HARD ROOF<small>windows up</small>', anchor: () => [0, 1.6, 0.7], box: [540, 620]},
    {a: B.convertible + 0.2, b: B.miles - 0.1, html: 'NO METAL ROOF<small>no protection</small>', anchor: () => [ZB, 1.1, 0.7], box: [60, 1350]},
    {a: B.miles + 0.6, b: B.steps - 0.1, html: 'MILES FROM THE RAIN', anchor: () => [ZC + 3.4, 0.3, 0], box: [480, 1350]},
    {a: B.indoors, b: B.hardtop - 0.1, html: 'INDOORS', anchor: () => [-4.4, 1.5, -1.3], box: [600, 1300]},
    {a: B.touch + 0.4, b: B.wait - 0.1, html: 'HANDS OFF THE METAL', anchor: () => [0.3, 1.0, 0.2], box: [60, 1400]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.most, html: 'RUBBER TIRES<br><span class="hot">DON\u2019T SAVE YOU</span><br>FROM LIGHTNING.', f: 0},
    {a: B.most, b: B.real, html: 'MOST PEOPLE<br><span class="hot">THINK THEY DO.</span>', f: 0.12},
    {a: B.real, b: B.only, html: 'IN REAL LIFE,<br>IT\u2019S THE <span class="hot">METAL.</span>', f: 0.12},
    {a: B.only, b: B.convertible, html: 'ONLY WITH A<br><span class="hot">HARD METAL ROOF.</span>', f: 0.12},
    {a: B.convertible, b: B.miles, html: 'A CONVERTIBLE<br><span class="hot">WON\u2019T PROTECT YOU.</span>', f: 0.12},
    {a: B.miles, b: B.steps, html: 'IT CAN STRIKE<br><span class="hot">MILES</span> FROM THE STORM.', f: 0.12},
    {a: B.steps, b: B.hardtop, html: 'WHEN THUNDER ROARS,<br><span class="hot">GO INDOORS.</span>', f: 0.12},
    {a: B.hardtop, b: B.touch, html: 'OR A <span class="hot">HARD-TOPPED</span><br>CAR.', f: 0.12},
    {a: B.touch, b: B.wait, html: 'DON\u2019T TOUCH<br>THE <span class="hot">METAL.</span>', f: 0.12},
    {a: B.wait, b: TL.duration + 1, html: 'WAIT <span class="hot">30 MINUTES</span><br>AFTER THE LAST<br>THUNDER.', f: 0.12},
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
    const myth = t < B.real;

    // which strike is lit
    const st = STRIKES.find(([t0]) => t >= t0 && t < t0 + slen(t0));
    let flash = 0;
    STRIKES.forEach(([t0]) => { if (t >= t0) flash = Math.max(flash, (t0 === 0 ? 0.45 : 1) * Math.exp(-(t - t0) / (t0 === 0 ? 0.4 : 0.12))); });
    segs.forEach((m, i) => {
      m.visible = !!st && Math.floor((t - (st ? st[0] : 0)) * 20) % 3 !== 1;
      if (!st) return;
      const [, x0, y0, x1, y1, seed] = st;
      const p = (k) => [lerp(x0, x1, k) + (k > 0 && k < 1 ? (hash(seed * 13 + Math.round(k * NSEG)) - 0.5) * 1.0 : 0), lerp(y0, y1, k)];
      const a = p(i / NSEG), b = p((i + 1) / NSEG);
      m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.3);
      m.scale.y = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.05;
      m.rotation.z = -Math.atan2(b[0] - a[0], b[1] - a[1]);
    });
    hemi.intensity = 1.15 + 1.2 * flash;

    // current over the shell after the real strike
    let n = 0;
    if (t >= B.runs && t < B.only) {
      SHELL.forEach((pts, k) => {
        for (let i = 0; i < NC / 2; i++) {
          const u = ((t - B.runs) * 0.9 + i / (NC / 2)) % 1;
          const [x, y] = along(pts, u);
          P.set(x, y, 0.72);
          M4.compose(P, Q, S1);
          cur.setMatrixAt(n++, M4);
        }
      });
    }
    cur.count = n;
    cur.instanceMatrix.needsUpdate = true;
    tireGlow.forEach((m) => { m.material.opacity = myth ? 0.4 + 0.4 * Math.sin(t * 6) ** 2 : 0; });
    roofGlow.material.opacity = inOut(t, B.only, B.convertible, 0.2) * (0.18 + 0.1 * Math.sin(t * 6));

    // rain
    n = 0;
    for (let i = 0; i < NRAIN; i++) {
      const life = 0.55, a = ((t + hash(i) * life) % life) / life;
      const base = [0, ZB, ZC - 5][i % 3];
      P.set(base - 6 + hash(i * 2.3) * 12, 9 - a * 9.2, -4 + hash(i * 3.7) * 6);
      M4.compose(P, Q, S1);
      rain.setMatrixAt(n++, M4);
    }
    rain.count = n;
    rain.instanceMatrix.needsUpdate = true;

    driver.set({expr: t < 0.9 || (t >= B.runs && t < B.runs + 1.2) ? 'shock' : myth ? 'smug' : t >= B.touch ? 'neutral' : 'grin', armL: t >= B.touch ? [30, 60] : [100, 115], armR: t >= B.touch ? [30, 60] : [100, 115], lookX: 0.4});
    convDriver.set({expr: 'worried', armL: [100, 115], armR: [100, 115], lookX: 0.4, sweat: true});

    renderer.render(scene, camera);
    canvas.style.filter = myth ? 'sepia(0.32) saturate(1.25) contrast(1.06)' : 'none';
    if (cfg.clean) return {};
    bars.style.opacity = myth ? 1 : 0;
    flashEl.style.opacity = flash * 0.55;
    const hk = HOOKS.find((h) => t >= h.a && t < h.b);
    if (hk) {
      if (h1.innerHTML !== hk.html) h1.innerHTML = hk.html;
      const p = hk.f ? pop(t, hk.a, 0.3) : 1;
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${0.8 + 0.2 * p})`;
    } else h1.style.opacity = 0;
    timer.style.opacity = inOut(t, B.wait, TL.duration + 1, 0.2);
    timer.style.top = '560px';
    timerBar.style.transform = `scaleX(${Math.max(0.05, 1 - 0.8 * sm(t, B.wait, TL.duration - B.wait))})`;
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
