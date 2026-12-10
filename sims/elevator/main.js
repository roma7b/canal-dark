import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, blobShadow, box, cyl, solid} from '../loteria/world.js';
import TL from './timeline.json';

// "In movies, this elevator falls. In real life, it grabs the rails." Same format as the hydrant:
// a movie myth, a cutaway of the real machine (cables 8-12x stronger than needed, speed governor,
// safety brakes on the rails, pit buffer), Otis cutting the rope in 1854, and the one real fall
// (1945, 75 floors, the operator survived). No narration. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'elevator', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));

const SHOTS = [
  {id: 'myth', start: 0, end: B.real},
  {id: 'real', start: B.real, end: B.how},
  {id: 'how', start: B.how, end: B.otis},
  {id: 'otis', start: B.otis, end: B.y1945},
  {id: 'y1945', start: B.y1945, end: TL.duration},
];
const camPath = (keys) => (t) => {
  if (t <= keys[0][0]) return keys[0];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t <= b[0]) {
      const k = easeInOutCubic((t - a[0]) / (b[0] - a[0]));
      return a.map((v, j) => lerp(v, b[j], k));
    }
  }
  return keys[keys.length - 1];
};
const canvasTex = (w, h, paint) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  paint(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

const CAR_W = 1.7, CAR_H = 2.3, CAR_D = 1.5, CAR_Z = -0.2, RAIL_X = 0.98;
const TOP = 12.5, SHEAVE_Y = 13.15, SHEAVE_R = 0.53, PIT = -1.2;
const GOV = {x: 0.83, y: 13.0, z: 0.35, r: 0.25};
const OX = 60, EX = 100;

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const SKY = new THREE.Color('#a9dcf5'), HALL = new THREE.Color('#d9e4ea'), NIGHT = new THREE.Color('#1c2440');
  scene.background = SKY.clone();
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7a6a', 1.25));
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(4, 9, 7);
  scene.add(sun);

  const chars = [];
  const mkChar = (look, parent, h = 1.75) => {
    const ch = createChar(THREE, look);
    ch.shadow = blobShadow(0.3 * (h / 1.75));
    parent.add(ch.mesh, ch.shadow);
    let last = '';
    ch.put = (x, y, z, s) => {
      ch.mesh.scale.setScalar(h / 2);
      ch.mesh.position.set(x, y, z);
      ch.shadow.position.set(x, y + 0.006, z);
      const k = JSON.stringify(s);
      if (k !== last) {
        last = k;
        ch.draw(s);
      }
    };
    chars.push(ch);
    return ch;
  };

  // ------------------------------------------------------------ the shaft
  const shaft = new THREE.Group();
  scene.add(shaft);
  const wallTex = canvasTex(256, 1024, (c, w, h) => {
    c.fillStyle = '#cfcac0';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,0.06)';
    for (let i = 0; i < 160; i++) c.fillRect(hash(i) * w, hash(i + 7) * h, 4, 3);
  });
  const wallMat = new THREE.MeshToonMaterial({map: wallTex});
  const wall = (w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, y, z);
    shaft.add(m);
  };
  wall(2.8, 16.5, 0.12, 0, 6.65, -1.66);
  wall(0.12, 16.5, 2.5, -1.34, 6.65, -0.45);
  wall(0.12, 16.5, 2.5, 1.34, 6.65, -0.45);
  // floor slabs of the building, cut at the front, with numbers on the left wall
  for (let f = 0; f < 5; f++) {
    const y = f * 3;
    for (const [x0, x1] of [[-6, -1.4], [1.4, 6]]) shaft.add(at(box(x1 - x0, 0.22, 3.2, '#8f8a80', 0.015), (x0 + x1) / 2, y - 0.11, -0.8));
    const num = solid(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({map: canvasTex(128, 128, (c) => {
      c.fillStyle = '#1d1b2e';
      c.beginPath();
      c.arc(64, 64, 60, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fbf3df';
      c.font = '900 80px Inter';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(f + 1), 64, 70);
    }), toneMapped: false}), 0);
    num.position.set(-1.27, y + 1.5, -0.2);
    num.rotation.y = Math.PI / 2;
    shaft.add(num);
  }
  // offices either side, a few windows and desks to make it read as a building
  for (let f = 0; f < 4; f++) {
    for (const sx of [-1, 1]) {
      shaft.add(at(box(4.4, 2.78, 0.1, '#e9dfc9', 0.015), sx * 3.7, f * 3 + 1.39, -2.35));
      shaft.add(at(box(1.0, 0.7, 0.05, '#bfe3f5', 0.012), sx * 3.0, f * 3 + 1.6, -2.29));
      shaft.add(at(box(0.9, 0.08, 0.5, '#9a6a3a', 0.01), sx * 3.9, f * 3 + 0.75, -1.6));
    }
  }
  wall(2.8, 0.2, 2.5, 0, PIT - 0.1, -0.45);
  // rails
  for (const sx of [-1, 1]) shaft.add(at(box(0.08, TOP - PIT, 0.14, '#5d6168', 0.01), sx * RAIL_X, (TOP + PIT) / 2, CAR_Z));
  // machine room
  for (const [x0, x1] of [[-1.4, -0.55], [0.55, 1.4]]) shaft.add(at(box(x1 - x0, 0.18, 2.5, '#8f8a80', 0.015), (x0 + x1) / 2, TOP, -0.45));
  const sheave = new THREE.Group();
  const sh0 = cyl(SHEAVE_R, SHEAVE_R, 0.5, '#4a4f5c', 28, 0.015);
  sh0.rotation.z = Math.PI / 2;
  sheave.add(sh0);
  for (let i = 0; i < 4; i++) {
    const sp = box(0.52, 0.06, SHEAVE_R * 1.9, '#2a2d35', 0);
    sp.rotation.x = (i / 4) * Math.PI;
    sheave.add(sp);
  }
  sheave.position.set(0, SHEAVE_Y, (CAR_Z - 1.25) / 2);
  shaft.add(sheave);
  shaft.add(at(box(0.7, 0.7, 0.8, '#3f6fa8', 0.02), -0.75, TOP + 0.45, (CAR_Z - 1.25) / 2));
  const gov = new THREE.Group();
  const gw = cyl(GOV.r, GOV.r, 0.1, '#c0392b', 20, 0.01);
  gw.rotation.x = Math.PI / 2;
  gov.add(gw);
  for (let i = 0; i < 3; i++) {
    const sp = box(GOV.r * 1.9, 0.04, 0.11, '#7a1f1a', 0);
    sp.rotation.z = (i / 3) * Math.PI;
    gov.add(sp);
  }
  gov.position.set(GOV.x, GOV.y, GOV.z);
  shaft.add(gov);
  const govRope = at(box(0.025, GOV.y - (PIT + 0.3), 0.025, '#2a2d35', 0), GOV.x + GOV.r, (GOV.y + PIT + 0.3) / 2, GOV.z);
  shaft.add(govRope);
  shaft.add(at(cyl(0.16, 0.16, 0.08, '#5d6168', 16, 0.01), GOV.x + GOV.r - 0.16, PIT + 0.3, GOV.z));
  // buffer in the pit
  const buffer = new THREE.Group();
  buffer.add(at(cyl(0.18, 0.2, 0.5, '#f2c230', 16, 0.012), 0, PIT + 0.25, 0));
  buffer.add(at(cyl(0.08, 0.08, 0.35, '#8f969e', 12, 0.01), 0, PIT + 0.67, 0));
  buffer.add(at(cyl(0.16, 0.16, 0.06, '#5d6168', 16, 0.01), 0, PIT + 0.86, 0));
  buffer.position.z = CAR_Z;
  shaft.add(buffer);

  // the car, open at the front
  const car = new THREE.Group();
  const STEEL = '#c8ced6', INSIDE = '#efe6d2';
  car.add(at(box(CAR_W, 0.12, CAR_D, '#8f969e', 0.015), 0, 0.06, 0));
  car.add(at(box(CAR_W, 0.1, CAR_D, STEEL, 0.015), 0, CAR_H - 0.05, 0));
  car.add(at(box(CAR_W, CAR_H, 0.08, INSIDE, 0.015), 0, CAR_H / 2, -CAR_D / 2 + 0.04));
  for (const sx of [-1, 1]) car.add(at(box(0.08, CAR_H, CAR_D, INSIDE, 0.015), sx * (CAR_W / 2 - 0.04), CAR_H / 2, 0));
  car.add(at(box(CAR_W + 0.1, 0.16, 0.2, '#2a2d35', 0.015), 0, CAR_H + 0.08, 0)); // crosshead
  car.add(at(box(0.5, 0.05, 0.08, '#3a3f48', 0), 0.45, 1.15, -CAR_D / 2 + 0.09)); // handrail
  for (let i = 0; i < 4; i++) car.add(at(cyl(0.035, 0.035, 0.02, i === 2 ? '#ffc94a' : '#fbf3df', 12, 0.004), CAR_W / 2 - 0.1, 1.0 + i * 0.12, -0.2).rotateZ(Math.PI / 2));
  const safeties = [-1, 1].map((sx) => {
    const s = box(0.12, 0.22, 0.2, '#d93b30', 0.012);
    car.add(s);
    return {s, sx};
  });
  car.add(at(box(0.14, 0.05, 0.05, '#2a2d35', 0), GOV.x + GOV.r - 0.07, 0.2, GOV.z - CAR_Z)); // link to the governor rope
  car.position.z = CAR_Z;
  shaft.add(car);
  const rider = mkChar('suit', car, 1.65);
  const cw = at(box(1.0, 1.4, 0.35, '#5d6168', 0.015), 0, 0, -1.25);
  shaft.add(cw);
  // hoist ropes: five per side, drawn as thin boxes stretched every frame
  const ROPES = 5;
  const ropeMat = new THREE.MeshToonMaterial({color: '#2a2d35'});
  const ropeGeo = new THREE.BoxGeometry(0.03, 1, 0.03);
  ropeGeo.translate(0, 0.5, 0);
  const ropesCar = [], ropesCw = [];
  for (let i = 0; i < ROPES; i++) {
    const a = new THREE.Mesh(ropeGeo, ropeMat), b = new THREE.Mesh(ropeGeo, ropeMat);
    shaft.add(a, b);
    ropesCar.push(a);
    ropesCw.push(b);
  }

  // speed streaks for the movie fall
  const NK = 40;
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 1.6, 0.02), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.55, toneMapped: false}), NK);
  streaks.frustumCulled = false;
  scene.add(streaks);
  // sparks
  const NS = 360;
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), new THREE.MeshBasicMaterial({color: '#ffb23f', toneMapped: false}), NS);
  sparks.frustumCulled = false;
  scene.add(sparks);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  let ns = 0;
  const spark = (x, y, z, r) => {
    if (ns >= NS) return;
    P.set(x, y, z);
    S.set(r, r * 3, r);
    M4.compose(P, Q, S);
    sparks.setMatrixAt(ns++, M4);
  };
  const emitSparks = (t, t0, t1, o, n, up, seed) => {
    for (let i = 0; i < n; i++) {
      const life = 0.45;
      const off = (i / n) * life;
      let a = t - t0 - off;
      if (a < 0) continue;
      a %= life;
      if (t - a > t1) continue;
      const h1 = hash(i * 3.1 + seed), h2 = hash(i * 7.7 + seed), h3 = hash(i * 5.3 + seed);
      spark(o[0] + (h1 - 0.5) * 2.4 * a + o[3] * 1.2 * a, o[1] + (up * (0.6 + h2) * a) - 4.9 * a * a, o[2] + (h3 - 0.3) * 1.6 * a, 1 - a / life);
    }
  };

  // ------------------------------------------------------------ Otis, 1854
  const otisG = new THREE.Group();
  scene.add(otisG);
  otisG.add(at(box(14, 0.1, 10, '#b89a72', 0), OX, -0.05, -1));
  const hallTex = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#e6eef2';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#9fb3c0';
    c.lineWidth = 10;
    for (let i = 0; i < 4; i++) {
      const x = 40 + i * 120;
      c.beginPath();
      c.moveTo(x, h);
      c.lineTo(x, 200);
      c.arc(x + 50, 200, 50, Math.PI, 0);
      c.lineTo(x + 100, h);
      c.stroke();
      c.fillStyle = 'rgba(169,220,245,0.6)';
      c.fillRect(x + 8, 210, 84, h - 210);
    }
  });
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshBasicMaterial({map: hallTex, toneMapped: false}));
  otisG.add(at(hall, OX, 5, -4));
  const TOWER_H = 6.2;
  for (const sx of [-1, 1]) {
    otisG.add(at(box(0.18, TOWER_H, 0.18, '#7a4a2a', 0.02), OX + sx * 0.95, TOWER_H / 2, 0));
    // ratchet teeth on the inner faces
    for (let i = 0; i < 26; i++) {
      const tooth = box(0.06, 0.12, 0.12, '#4a4f5c', 0.006);
      tooth.rotation.z = sx * 0.6;
      otisG.add(at(tooth, OX + sx * 0.84, 0.4 + i * 0.22, 0));
    }
  }
  otisG.add(at(box(2.3, 0.18, 0.2, '#7a4a2a', 0.02), OX, TOWER_H, 0));
  const pulley = cyl(0.18, 0.18, 0.08, '#4a4f5c', 16, 0.01);
  pulley.rotation.x = Math.PI / 2;
  otisG.add(at(pulley, OX, TOWER_H - 0.25, 0.12));
  const plat = new THREE.Group();
  plat.add(at(box(1.62, 0.12, 1.1, '#a8783a', 0.015), 0, 0, 0));
  for (const sx of [-1, 1]) plat.add(at(box(0.12, 0.08, 0.12, '#d93b30', 0.008), sx * 0.76, -0.03, 0));
  otisG.add(plat);
  const ropeO = at(new THREE.Mesh(ropeGeo, ropeMat), OX, 0, 0.12);
  const ropeDown = at(new THREE.Mesh(ropeGeo, ropeMat), OX + 0.18, 0.9, 0.12);
  otisG.add(ropeO, ropeDown);
  const otis = mkChar('otis', otisG, 1.75);
  const axe = mkChar('worker', otisG, 1.7);
  const crowd = ['refA', 'refB', 'nb1', 'nb2', 'lady'].map((l) => mkChar(l, otisG, 1.6 + hash(l.length) * 0.2));

  // ------------------------------------------------------------ 1945
  const esb = new THREE.Group();
  scene.add(esb);
  const winTex = canvasTex(64, 256, (c, w, h) => {
    c.fillStyle = '#3a4160';
    c.fillRect(0, 0, w, h);
    for (let y = 4; y < h; y += 8) for (let x = 4; x < w; x += 10) {
      c.fillStyle = hash(x * 13 + y) > 0.55 ? '#ffd98a' : '#2a3050';
      c.fillRect(x, y, 5, 4);
    }
  });
  const tier = (w, h, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.7), new THREE.MeshBasicMaterial({map: winTex, toneMapped: false}));
    m.position.set(EX, y + h / 2, -0.3);
    esb.add(m);
  };
  tier(3.2, 1.2, 0);
  tier(2.4, 8.6, 1.2);
  tier(1.8, 1.6, 9.8);
  tier(1.3, 1.2, 11.4);
  esb.add(at(cyl(0.12, 0.3, 2.2, '#c9cfd8', 10, 0.01), EX, 13.7, -0.3));
  for (let i = 0; i < 9; i++) {
    const w = 1 + hash(i * 3) * 1.4, h = 1.5 + hash(i * 5) * 4;
    const x = EX - 7 + i * 1.7;
    if (Math.abs(x - EX) < 2) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1), new THREE.MeshBasicMaterial({map: winTex, color: '#8a90a8', toneMapped: false}));
    m.position.set(x, h / 2, -2.5);
    esb.add(m);
  }
  const shaftLine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 10.6, 0.02), new THREE.MeshBasicMaterial({color: '#ffe9a8', transparent: true, opacity: 0.0, toneMapped: false}));
  esb.add(at(shaftLine, EX + 0.3, 0.3 + 5.3, 0.86));
  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.04), new THREE.MeshBasicMaterial({color: '#ff8a3d', toneMapped: false}));
  esb.add(dot);
  const FLOOR75 = 0.3 + 10.6 * (75 / 102);

  // ------------------------------------------------------------ motion
  const carY = (t, sh) => {
    if (sh === 'myth') return 9.2 - 4.4 * t;
    if (sh === 'real') {
      const k = clamp01((t - B.snap) / (B.catch - B.snap));
      const bounce = t > B.catch ? Math.sin(clamp01((t - B.catch) / 0.3) * Math.PI) * 0.03 : 0;
      return 6.0 - 0.38 * k * k + bounce;
    }
    return 6.0;
  };
  const CAMS = {
    myth: (t) => {
      const y = carY(t, 'myth');
      return [t, 2.9, y + 2.2, 6.4, 0.0, y + 0.9, CAR_Z, 52];
    },
    real: camPath([[B.real, 2.7, 7.6, 7.0, 0.1, 6.9, CAR_Z, 50], [B.how, 2.5, 7.4, 6.6, 0.1, 6.8, CAR_Z, 50]]),
    how: camPath([
      [B.how, 2.4, 13.9, 4.9, 0.25, 12.4, -0.5, 52],
      [B.governor + 0.9, 2.3, 13.8, 4.7, 0.3, 12.4, -0.4, 52],
      [B.safeties - 0.1, 2.6, 6.9, 5.6, 0.35, 6.4, CAR_Z, 50],
      [B.buffer - 0.2, 2.6, 6.7, 5.5, 0.35, 6.3, CAR_Z, 50],
      [B.buffer + 0.4, 2.2, 1.2, 4.6, 0.1, 0.2, CAR_Z, 52],
      [B.otis, 2.1, 1.1, 4.4, 0.1, 0.15, CAR_Z, 52],
    ]),
    otis: camPath([[B.otis, OX + 2.0, 3.6, 9.0, OX, 3.2, 0, 46], [B.y1945, OX + 1.6, 3.5, 8.4, OX, 3.2, 0, 46]]),
    y1945: camPath([[B.y1945, EX + 1.2, 7.4, 22.5, EX, 7.2, 0, 46], [TL.duration, EX + 0.9, 7.2, 21.0, EX, 7.1, 0, 46]]),
  };

  // ------------------------------------------------------------ overlay
  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div><div class="tag" id="tg"></div><div class="note" id="nt" style="color:#fff;top:1500px">Guinness: longest elevator fall survived</div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1'), tg = ov.querySelector('#tg'), nt = ov.querySelector('#nt');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.cables, b: B.safeties - 0.35, html: 'STEEL CABLES<small>8–12× stronger than needed</small>', anchor: [0.12, 11.2, CAR_Z], box: [60, 560]},
    {a: B.governor, b: B.safeties - 0.35, html: 'SPEED GOVERNOR<small>trips if the car goes too fast</small>', anchor: [GOV.x, GOV.y, GOV.z], box: [330, 1060]},
    {a: B.safeties, b: B.buffer - 0.25, html: 'SAFETY BRAKES<small>clamp onto the rails</small>', anchor: [RAIL_X - 0.08, 6.05, CAR_Z], box: [60, 1180]},
    {a: B.buffer + 0.35, b: B.otis - 0.1, html: 'BUFFER<small>a last cushion at the bottom</small>', anchor: [0, PIT + 0.6, CAR_Z], box: [520, 700]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.real - 0.05, html: 'IN MOVIES,<br>THIS ELEVATOR <span class="hot">FALLS.</span>', f: 0},
    {a: B.real + 0.05, b: B.how - 0.1, html: 'IN REAL LIFE,<br>IT <span class="hot">GRABS THE RAILS.</span>', f: 0.12},
    {a: B.otis + 0.05, b: B.cut - 0.1, html: '1854. HE STOOD<br>ON IT…', f: 0.12},
    {a: B.cut - 0.1, b: B.otis3, html: '…AND HAD THE<br>ROPE <span class="hot">CUT.</span>', f: 0.12},
    {a: B.otis3, b: B.y1945 - 0.05, html: 'IT DROPPED<br><span class="hot">A FEW INCHES.</span>', f: 0.12},
    {a: B.y1945 + 0.05, b: B.survived - 0.05, html: '1945: ONE <span class="hot">DID</span><br>FALL 75 FLOORS.', f: 0.12},
    {a: B.survived, b: TL.duration + 1, html: 'THE OPERATOR<br><span class="hot">SURVIVED.</span>', f: 0.12},
  ];
  const TAGS = [
    {a: B.otis + 0.3, b: B.y1945 - 0.2, txt: 'ELISHA OTIS · NEW YORK'},
    {a: B.y1945 + 0.3, b: TL.duration + 1, txt: 'EMPIRE STATE BUILDING'},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };
  const shotAt = (t) => SHOTS.find((s) => t >= s.start && t < s.end) || SHOTS[SHOTS.length - 1];

  const render = (t) => {
    const sh = shotAt(t).id;
    const c = CAMS[sh](t);
    const shake = sh === 'myth' ? 0.04 : sh === 'real' && t > B.snap && t < B.catch + 0.4 ? 0.03 : 0;
    const sx = Math.sin(t * 41) * shake, sy = Math.sin(t * 33) * shake;
    camera.position.set(c[1] + sx, c[2] + sy, c[3]);
    camera.lookAt(c[4] + sx, c[5] + sy, c[6]);
    camera.fov = c[7];
    camera.updateProjectionMatrix();
    shaft.visible = sh === 'myth' || sh === 'real' || sh === 'how';
    otisG.visible = sh === 'otis';
    esb.visible = sh === 'y1945';
    scene.background.copy(sh === 'otis' ? HALL : sh === 'y1945' ? NIGHT : SKY);

    // car, counterweight, ropes
    const y = carY(t, sh);
    car.position.y = y;
    cw.position.y = TOP - 1.2 - (y - PIT) * 0.55;
    const cut = sh === 'myth' || (sh === 'real' && t > B.snap);
    const topY = CAR_H + 0.16;
    for (let i = 0; i < ROPES; i++) {
      const rx = -0.24 + i * 0.12;
      const a = ropesCar[i], b = ropesCw[i];
      if (!cut) {
        a.position.set(rx, y + topY, CAR_Z);
        a.scale.set(1, SHEAVE_Y - (y + topY), 1);
        a.rotation.set(0, 0, 0);
      } else {
        // snapped: short whipping ends above the car
        const age = sh === 'myth' ? 0.6 + t : t - B.snap;
        const len = lerp(SHEAVE_Y - (y + topY), 1.4 + hash(i) * 0.8, clamp01(age / 0.35));
        a.position.set(rx, y + topY, CAR_Z);
        a.scale.set(1, len, 1);
        a.rotation.set(0, 0, Math.sin(t * (9 + i) + i) * 0.35 * Math.min(1, age * 2));
      }
      b.position.set(rx, cw.position.y + 0.7, -1.25);
      b.scale.set(1, Math.max(0.01, SHEAVE_Y - (cw.position.y + 0.7)), 1);
      b.visible = !cut;
    }
    // governor spin and trip, safeties clamp
    const tripped = sh === 'real' && t > B.catch - 0.12;
    const govAng = sh === 'myth' ? t * 30 : sh === 'real' ? (t < B.snap ? t * 0.8 : B.snap * 0.8 + Math.min(t, B.catch - 0.12) * 0 + clamp01((Math.min(t, B.catch - 0.12) - B.snap) / 0.3) * 6) : t * 0.6;
    gov.rotation.z = -govAng;
    const clamp = sh === 'real' ? smooth((t - (B.catch - 0.1)) / 0.1) : sh === 'how' ? inOut(t, B.safeties + 0.4, B.buffer - 0.4, 0.2) : 0;
    safeties.forEach(({s, sx: side}) => s.position.set(side * lerp(0.84, RAIL_X - 0.1, clamp), 0.02, 0));
    sheave.rotation.x = -y * 0.8;
    rider.put(-0.3, 0.12, -0.2, {
      expr: sh === 'real' && t > B.snap ? (t > B.catch + 0.4 ? 'grin' : 'shock') : sh === 'myth' ? 'shock' : 'neutral',
      armL: sh === 'myth' || (sh === 'real' && t > B.snap && t < B.catch + 0.5) ? [150, 170] : [20, 10],
      armR: sh === 'myth' || (sh === 'real' && t > B.snap && t < B.catch + 0.5) ? [150, 170] : [20, 10],
      lookX: 0.2,
      sweat: sh === 'real' && t > B.snap,
    });
    rider.shadow.visible = false;

    // Otis
    if (sh === 'otis') {
      const drop = t > B.cut ? 0.18 * smooth((t - B.cut) / 0.12) - (t > B.cut + 0.12 ? 0.02 * Math.sin(clamp01((t - B.cut - 0.12) / 0.25) * Math.PI) : 0) : 0;
      const py = 3.4 - drop;
      plat.position.set(OX, py, 0);
      const ropeTop = TOWER_H - 0.25;
      ropeO.visible = t < B.cut;
      ropeO.position.set(OX, py + 0.06, 0.12);
      ropeO.scale.set(1, ropeTop - py - 0.06, 1);
      ropeDown.scale.set(1, t < B.cut ? ropeTop - 0.9 : lerp(ropeTop - 0.9, 0.2, clamp01((t - B.cut) / 0.4)), 1);
      ropeDown.position.set(OX + 0.18, t < B.cut ? 0.9 : 0.9, 0.12);
      const happy = t > B.otis3;
      otis.put(OX - 0.2, py + 0.06, 0.1, {expr: t > B.cut && t < B.otis3 ? 'surprised' : happy ? 'grin' : 'serious', armL: happy ? [150, 170] : [20, 10], armR: happy ? [150, 170] : t > B.otis2 && t < B.cut ? [110, 130] : [20, 10], lookX: 0.4});
      otis.shadow.visible = false;
      const swing = t > B.cut - 0.35 && t < B.cut + 0.1;
      axe.put(OX + 0.75, 0, 0.9, {expr: 'serious', armL: swing ? [160, 170] : [60, 120], armR: swing ? [150, 170] : [60, 120], lookX: -0.6});
      crowd.forEach((ch, i) => {
        const cx = OX - 2.0 + i * 0.75 + (i > 2 ? 0.9 : 0);
        const shocked = t > B.cut && t < B.otis3;
        ch.put(cx, 0, 2.2 + (i % 2) * 0.4, {expr: shocked ? 'shock' : t > B.otis3 ? 'grin' : 'neutral', armL: shocked ? [140, 160] : t > B.otis3 + 0.3 && i % 2 ? [150, 170] : [20, 10], armR: t > B.otis3 + 0.3 ? [150, 170] : [20, 10], lookX: 0.3});
      });
    }
    for (const ch of chars) ch.mesh.rotation.y = Math.atan2(camera.position.x - ch.mesh.position.x, camera.position.z - ch.mesh.position.z);

    // 1945
    if (sh === 'y1945') {
      shaftLine.material.opacity = 0.55 * smooth((t - B.y1945 - 0.2) / 0.3);
      const k = clamp01((t - B.fall45) / 0.9);
      const dy = lerp(FLOOR75, 0.45, k * k);
      dot.position.set(EX + 0.3, dy, 0.88);
      dot.visible = true;
    }

    // sparks
    ns = 0;
    if (sh === 'myth') for (const side of [-1, 1]) emitSparks(t, -1, 99, [side * RAIL_X, y + 0.1, CAR_Z, side], 170, 3.2, side + 3);
    if (sh === 'real' && t > B.catch - 0.15) for (const side of [-1, 1]) emitSparks(t, B.catch - 0.15, B.catch + 0.25, [side * RAIL_X, y + 0.1, CAR_Z, side], 60, 2.0, side + 5);
    let nk = 0;
    if (sh === 'myth') {
      for (let i = 0; i < NK; i++) {
        const sx2 = (hash(i * 3.7) - 0.5) * 2.4, sz2 = -1.5 + hash(i * 5.9) * 2.6;
        const yy = y - 3 + ((hash(i * 1.3) * 12 + t * 26) % 12);
        P.set(sx2, yy, sz2);
        S.set(1, 0.6 + hash(i) * 0.8, 1);
        M4.compose(P, Q, S);
        streaks.setMatrixAt(nk++, M4);
      }
    }
    streaks.count = nk;
    streaks.instanceMatrix.needsUpdate = true;
    sparks.count = ns;
    sparks.instanceMatrix.needsUpdate = true;

    renderer.render(scene, camera);
    if (cfg.clean) return {};

    canvas.style.filter = sh === 'myth' ? 'sepia(0.32) saturate(1.25) contrast(1.06)' : 'none';
    bars.style.opacity = sh === 'myth' ? 1 : 0;
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (hk) {
      if (h1.innerHTML !== hk.html) h1.innerHTML = hk.html;
      const p = hk.f ? pop(t, hk.a, 0.3) : 1;
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${0.8 + 0.2 * p})`;
    } else h1.style.opacity = 0;
    const tgx = TAGS.find((x) => t >= x.a && t < x.b);
    if (tgx) {
      if (tg.textContent !== tgx.txt) tg.textContent = tgx.txt;
      tg.style.opacity = clamp01((t - tgx.a) / 0.2);
      tg.style.top = '440px';
    } else tg.style.opacity = 0;
    nt.style.opacity = sh === 'y1945' ? clamp01((t - B.survived - 0.4) / 0.3) : 0;

    let lines = '';
    LBL.forEach((l, i) => {
      const el = lblEls[i];
      const k = sh === 'how' ? inOut(t, l.a, l.b, 0.15) : 0;
      el.style.opacity = k;
      if (k <= 0.001) return;
      const p = pop(t, l.a, 0.3);
      el.style.transform = `translate(${l.box[0]}px, ${l.box[1]}px) scale(${0.7 + 0.3 * p})`;
      const a = proj(l.anchor);
      const r = el.getBoundingClientRect();
      const bx = a.x < l.box[0] ? l.box[0] : l.box[0] + r.width;
      const by = l.box[1] + r.height / 2;
      lines += `<line x1="${bx}" y1="${by}" x2="${a.x}" y2="${a.y}" opacity="${k}"/><circle cx="${a.x}" cy="${a.y}" r="${12 * p}" opacity="${k}"/>`;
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
