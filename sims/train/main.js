import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {at, box, cyl, solid, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "A freight train at 55 mph needs a mile or more to stop." Series #8 (test: short video, ~13 s).
// 1 unit = 10 m. The brakes go on at z = 0; 18 football fields (100 yd each) run down the track to the stop point.
// A crossing sits 120 m in: the train goes through it at almost full speed. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'train', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const V0 = 2.46, DEC = (V0 * V0) / (2 * 164.6), FIELD = 9.144, NF = 18, ZC = -12;
const front = (t) => {
  if (t < B.brakes) return V0 * (B.brakes - t);
  const u = t - B.brakes;
  return -(V0 * u - 0.5 * DEC * u * u);
};
const LOCO = 2.3, CAR = 1.8, GAP = 0.12, NC = 34;
const carZ = (i) => LOCO + GAP + i * (CAR + GAP); // offset of car i's front behind the train's nose

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#9fd0ee');
  scene.fog = new THREE.Fog('#9fd0ee', 60, 260);
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 600);
  scene.add(new THREE.HemisphereLight('#ffffff', '#7a8a5a', 1.15));
  const sun = new THREE.DirectionalLight('#ffffff', 1.1);
  sun.position.set(-4, 8, 3);
  scene.add(sun);

  // land, track, sleepers, poles, trees, the crossing
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshToonMaterial({color: '#a9c46e'}));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  scene.add(at(box(1.6, 0.12, 300, '#9a8f80', 0), 0, 0.06, -100));
  for (const x of [-0.36, 0.36]) scene.add(at(box(0.06, 0.08, 300, '#5a5a62', 0), x, 0.19, -100));
  const NSL = 600;
  const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.05, 0.12), new THREE.MeshToonMaterial({color: '#6b4a32'}), NSL);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < NSL; i++) {
    M4.compose(P.set(0, 0.14, 50 - i * 0.5), Q, S1);
    sl.setMatrixAt(i, M4);
  }
  scene.add(sl);
  for (let z = 48; z > -250; z -= 6) {
    scene.add(at(cyl(0.05, 0.05, 1.8, '#6b4a32', 6, 0), -1.6, 0.9, z));
    scene.add(at(box(0.6, 0.05, 0.05, '#6b4a32', 0), -1.6, 1.7, z));
  }
  for (let i = 0; i < 90; i++) {
    const side = hash(i * 3.1) > 0.5 ? 1 : -1;
    const x = side * (8 + hash(i * 7.7) * 30), z = 45 - hash(i * 5.3) * 290;
    const tr = tree(1.6 + hash(i) * 1.4);
    scene.add(at(tr, x, 0, z));
  }
  scene.add(at(box(60, 0.1, 1.4, '#6a6a72', 0), 0, 0.07, ZC));
  const lights = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.add(at(cyl(0.05, 0.05, 1.9, '#e8e8e8', 8, 0.006), 0, 0.95, 0));
    const xb = (r) => { const m = at(box(0.9, 0.12, 0.03, '#f4f4f4', 0.008), 0, 1.75, 0.02); m.rotation.z = r; g.add(m); };
    xb(0.6); xb(-0.6);
    g.add(at(box(0.7, 0.06, 0.06, '#1d1b2e', 0), 0, 1.35, 0.02));
    const ls = [-0.25, 0.25].map((dx) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), new THREE.MeshBasicMaterial({color: '#4a1a1a', toneMapped: false}));
      g.add(at(m, dx, 1.35, 0.06));
      lights.push(m);
      return m;
    });
    const arm = at(box(2.6, 0.08, 0.06, '#f4f4f4', 0.008), -s * 1.3, 0.95, 0);
    g.add(arm);
    for (let k = 0; k < 4; k++) g.add(at(box(0.3, 0.085, 0.065, '#d64545', 0), -s * (0.4 + k * 0.6), 0.95, 0));
    g.position.set(s * 1.3, 0, ZC + s * 1.0);
    g.rotation.y = s > 0 ? 0 : Math.PI;
    scene.add(g);
  }
  const auto = new THREE.Group();
  auto.add(at(box(0.9, 0.32, 1.8, '#3557a6', 0.02), 0, 0.3, 0));
  auto.add(at(box(0.8, 0.28, 0.95, '#cfe3f0', 0.02), 0, 0.6, 0.1));
  for (const [x, z] of [[-0.45, 0.55], [0.45, 0.55], [-0.45, -0.55], [0.45, -0.55]]) {
    const w = cyl(0.16, 0.16, 0.12, '#1d1b2e', 12, 0);
    w.rotation.z = Math.PI / 2;
    auto.add(at(w, x, 0.16, z));
  }
  auto.rotation.y = Math.PI / 2;
  auto.position.set(-4.2, 0, ZC - 0.35);
  scene.add(auto);

  // football fields along the track
  const fcv = document.createElement('canvas');
  fcv.width = 256;
  fcv.height = 480;
  {
    const c = fcv.getContext('2d');
    for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#3f9a4a' : '#47a852'; c.fillRect(0, i * 48, 256, 48); }
    c.strokeStyle = '#fff';
    c.lineWidth = 6;
    c.strokeRect(3, 3, 250, 474);
    for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(0, i * 48); c.lineTo(256, i * 48); c.stroke(); }
  }
  const ftex = new THREE.CanvasTexture(fcv);
  ftex.colorSpace = THREE.SRGBColorSpace;
  const fields = [];
  for (let i = 0; i < NF; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.88, FIELD - 0.25), new THREE.MeshBasicMaterial({map: ftex, toneMapped: false, transparent: true}));
    m.rotation.x = -Math.PI / 2;
    m.position.set(3.9, 0.08, -FIELD * (i + 0.5));
    scene.add(m);
    fields.push(m);
  }
  const stopFlag = new THREE.Group();
  stopFlag.add(at(cyl(0.12, 0.12, 6, '#1d1b2e', 8, 0), 0, 3, 0));
  stopFlag.add(at(box(2.6, 1.4, 0.1, '#d64545', 0.02), 1.3, 5.2, 0));
  stopFlag.position.set(1.8, 0, -FIELD * NF);
  scene.add(stopFlag);

  // the train
  const train = [];
  const loco = new THREE.Group();
  loco.add(at(box(0.62, 0.62, LOCO - 0.5, '#2b4a7a', 0.02), 0, 0.78, 0.25 + (LOCO - 0.5) / 2));
  loco.add(at(box(0.66, 0.5, 0.55, '#2b4a7a', 0.02), 0, 1.0, 0.3));
  loco.add(at(box(0.6, 0.22, 0.04, '#cfe3f0', 0.006), 0, 1.12, 0.02));
  loco.add(at(box(0.64, 0.08, LOCO, '#f2c230', 0), 0, 0.6, LOCO / 2));
  loco.add(at(box(0.68, 0.06, LOCO, '#1d1b2e', 0), 0, 0.45, LOCO / 2));
  const hl = new THREE.Mesh(new THREE.CircleGeometry(0.07, 14), new THREE.MeshBasicMaterial({color: '#fff6c0', toneMapped: false}));
  hl.rotation.y = Math.PI;
  loco.add(at(hl, 0, 1.33, -0.01));
  train.push({g: loco, off: 0, len: LOCO});
  const COLS = ['#8a3a2a', '#6b4a32', '#7a8288', '#2f6b4f', '#a8502a', '#3d4250'];
  for (let i = 0; i < NC; i++) {
    const g = new THREE.Group();
    const col = COLS[Math.floor(hash(i * 4.4) * COLS.length)];
    if (hash(i * 9.1) > 0.7) {
      const tk = cyl(0.3, 0.3, CAR - 0.1, '#d8d8d8', 14, 0.015);
      tk.rotation.x = Math.PI / 2;
      g.add(at(tk, 0, 0.75, CAR / 2));
    } else g.add(at(box(0.62, 0.66, CAR, col, 0.02), 0, 0.8, CAR / 2));
    g.add(at(box(0.6, 0.06, CAR, '#1d1b2e', 0), 0, 0.45, CAR / 2));
    train.push({g, off: carZ(i), len: CAR});
  }
  for (const c of train) {
    for (const bz of [0.3, c.len - 0.3]) for (const x of [-0.36, 0.36]) {
      const w = cyl(0.17, 0.17, 0.06, '#2a2d34', 12, 0);
      w.rotation.z = Math.PI / 2;
      c.g.add(at(w, x, 0.32, bz));
    }
    scene.add(c.g);
  }
  const NSP = 260;
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.35), new THREE.MeshBasicMaterial({color: '#ffe07a', toneMapped: false}), NSP);
  sparks.frustumCulled = false;
  scene.add(sparks);

  const SHOTS = [
    {a: 0, b: B.fields, cam: (t) => { const f = front(t); return [2.4 - 0.4 * smooth(t / B.fields), 1.35, f - 3.6 + 0.6 * smooth(t / B.fields), 0, 0.95, f + 1.6, 52]; }},
    {a: B.fields, b: B.brakes, cam: (t) => { const k = smooth((t - B.fields) / (B.brakes - B.fields)); return [lerp(3.2, 3.6, k), lerp(11, 14, k), lerp(30, 33, k), 2.0, 0, lerp(-50, -60, k), 50]; }},
    {a: B.brakes, b: B.slide, cam: (t) => { const f = front(t); return [2.0, 0.6, f + 2.6, 0.1, 0.45, f + 1.0, 50]; }},
    {a: B.slide, b: B.tracks, cam: (t) => { const k = smooth((t - B.slide) / (B.tracks - B.slide)); return [lerp(6.0, 5.4, k), 1.5, -9, 0, 0.7, lerp(-2, -3.5, k), 52]; }},
    {a: B.tracks, b: TL.duration + 1, cam: (t) => { const k = smooth((t - B.tracks) / 3); return [lerp(-3.6, -3.3, k), 1.7, ZC - 3.8, 0.2, 0.9, lerp(ZC + 10, ZC + 7, k), 52]; }},
  ];

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<svg class="lines"></svg><div class="hook" id="h1"></div>`;
  app.appendChild(ov);
  const svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.eighteen + 1.2, b: B.brakes - 0.05, html: 'STOPS HERE', anchor: [2.0, 5.6, -FIELD * NF], box: [560, 520]},
    {a: B.fields + 0.3, b: B.brakes - 0.05, html: 'BRAKES ON', anchor: [0, 1.1, 3.0], box: [80, 1300]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const nField = (t) => Math.max(0, Math.min(NF, Math.floor((t - B.eighteen) / 0.065) + 1));
  const HOOKS = [
    {a: 0, b: B.fields, html: 'A FREIGHT TRAIN<br>NEEDS A <span class="hot">MILE</span><br>TO STOP.', f: 0},
    {a: B.fields, b: B.brakes, html: (t) => `<span class="hot">${Math.max(1, nField(t))}</span> FOOTBALL<br>FIELD${nField(t) > 1 ? 'S' : ''}.`, f: 0.12},
    {a: B.brakes, b: B.slide, html: 'EMERGENCY<br><span class="hot">BRAKES</span> ON…', f: 0.12},
    {a: B.slide, b: B.tracks, html: '…STILL<br><span class="hot">SLIDING.</span>', f: 0.12},
    {a: B.cant, b: TL.duration + 1, html: 'IT CAN’T STOP<br>FOR <span class="hot">YOU.</span>', f: 0.12},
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
    const f = front(t);
    for (const car of train) car.g.position.set(0, 0, f + car.off);
    const aerial = sh === SHOTS[1];
    fields.forEach((m, i) => {
      const k = aerial ? clamp01((t - B.eighteen - i * 0.065) / 0.15) : 0;
      m.visible = k > 0;
      m.material.opacity = k;
      m.scale.setScalar(0.6 + 0.4 * easeOutBack(k));
    });
    stopFlag.visible = aerial && t > B.eighteen + 1.0;
    stopFlag.scale.setScalar(Math.max(0.001, pop(t, B.eighteen + 1.0, 0.35)));
    const on = Math.floor(t * 2.2) % 2;
    lights.forEach((m, i) => m.material.color.set(t > B.fields && (i % 2) === on ? '#ff3a2a' : '#4a1a1a'));
    let n = 0;
    if (t > B.brakes) {
      for (let ci = 0; ci < train.length && n < NSP - 4; ci++) {
        const car = train[ci];
        for (let k = 0; k < 8 && n < NSP; k++) {
          const life = 0.25, ph = (t + hash(ci * 13 + k) * life) / life, cyc = Math.floor(ph), a = ph - cyc;
          const side = hash(k * 3 + cyc) > 0.5 ? 1 : -1, bz = hash(k * 7 + ci + cyc) > 0.5 ? 0.3 : car.len - 0.3;
          P.set(side * (0.42 + a * 0.5), 0.2 + a * 0.25 - a * a * 0.4, f + car.off + bz + a * 0.9);
          Q.setFromAxisAngle(new THREE.Vector3(side * 0.3, 1, 0).normalize(), side * 0.5);
          M4.compose(P, Q, S1.set(1, 1, 1 - a * 0.6));
          sparks.setMatrixAt(n++, M4);
        }
      }
      Q.identity();
    }
    sparks.count = n;
    sparks.instanceMatrix.needsUpdate = true;

    renderer.render(scene, camera);
    if (cfg.clean) return {};
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (hk) {
      const html = typeof hk.html === 'function' ? hk.html(t) : hk.html;
      if (h1.innerHTML !== html) h1.innerHTML = html;
      const p = hk.f ? pop(t, hk.a, 0.3) : 1;
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${0.8 + 0.2 * p})`;
    } else h1.style.opacity = 0;
    let lines = '';
    LBL.forEach((l, i) => {
      const el = lblEls[i];
      const kk = inOut(t, l.a, l.b, 0.12);
      el.style.opacity = kk;
      if (kk <= 0.001) return;
      const p = pop(t, l.a, 0.3);
      el.style.transform = `translate(${l.box[0]}px, ${l.box[1]}px) scale(${0.7 + 0.3 * p})`;
      const a = proj(l.anchor);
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
