import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl, solid} from '../loteria/world.js';
import TL from './timeline.json';

// "Hollywood lied to you about defibrillators." Series #7 (test: the HOLLYWOOD LIED hook on frame 0).
// Movie scene (sepia): shock a flat line, the heart comes back. Real life: a flat line is not shockable;
// the shock is for a quivering heart (VF), it resets it so the SA node can take over; flat line = CPR + drugs;
// an AED analyzes first and won't shock a flat line. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'defib', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const HX = 40, MX = -40;
const SHOTS = [
  {a: 0, b: B.cant, k: 'movie', from: [0, 1.45, 4.3, 0, 1.15, -0.5, 50], to: [0.25, 1.5, 3.5, 0.25, 1.25, -0.6, 48]},
  {a: B.cant, b: B.fib, k: 'cant', from: [0.75, 1.95, 0.95, 0.75, 1.95, -1.3, 45], to: [0.75, 1.95, 0.75, 0.75, 1.95, -1.3, 45]},
  {a: B.fib, b: B.reset - 0.15, k: 'fib', from: [HX + 0.3, 0.1, 5.8, HX, 0, 0, 50], to: [HX + 0.1, 0.05, 5.0, HX, 0, 0, 50]},
  {a: B.reset - 0.15, b: B.cpr, k: 'reset', from: [HX - 0.5, 0.2, 5.4, HX, 0, 0, 50], to: [HX - 0.2, 0.1, 4.9, HX, 0.05, 0, 50]},
  {a: B.cpr, b: B.aed, k: 'cpr', from: [-0.1, 1.5, 4.0, -0.1, 1.1, -0.5, 50], to: [-0.2, 1.45, 3.5, -0.2, 1.1, -0.5, 50]},
  {a: B.aed, b: TL.duration + 1, k: 'aed', keys: [[B.aed, MX - 0.22, 1.7, 4.8, MX - 0.22, 0.55, 0, 50], [B.check - 0.1, MX - 0.1, 1.6, 4.4, MX - 0.1, 0.5, 0, 50], [B.check + 0.6, MX + 0.75, 0.75, 1.55, MX + 0.75, 0.35, 0.35, 44], [TL.duration, MX + 0.75, 0.72, 1.4, MX + 0.75, 0.33, 0.35, 44]]},
];
const shotAt = (t) => SHOTS.find((s) => t >= s.a && t < s.b) || SHOTS[SHOTS.length - 1];
const camAt = (t) => {
  const s = shotAt(t);
  if (s.keys) {
    const K = s.keys;
    if (t <= K[0][0]) return K[0].slice(1);
    for (let i = 0; i < K.length - 1; i++) if (t <= K[i + 1][0]) {
      const k = easeInOutCubic((t - K[i][0]) / (K[i + 1][0] - K[i][0]));
      return K[i].slice(1).map((v, j) => lerp(v, K[i + 1][j + 1], k));
    }
    return K[K.length - 1].slice(1);
  }
  const k = smooth((t - s.a) / (s.b - s.a));
  return s.from.map((v, j) => lerp(v, s.to[j], k));
};

// ECG: a pure function of absolute time; each shot shows only its own stretch
const CUTS = [0, B.cant, B.fib, B.cpr, B.aed];
const sinus = (p) => {
  const g = (c, w, h) => h * Math.exp(-(((p - c) / w) ** 2));
  return g(0.12, 0.035, 0.15) - g(0.235, 0.008, 0.15) + g(0.25, 0.012, 1.0) - g(0.27, 0.01, 0.3) + g(0.5, 0.06, 0.28);
};
const ecg = (u) => {
  const n = 0.015 * Math.sin(u * 47) + 0.01 * Math.sin(u * 91);
  if (u < B.shock + 0.25) return n;
  if (u < B.cant) return u < B.shock + 0.35 ? 0.9 : sinus(((u - B.shock - 0.35) / 0.75) % 1); // the movie lie
  if (u < B.fib) return n;
  if (u < B.reset) return 0.42 * Math.sin(u * 31 + 2 * Math.sin(u * 4.1)) * (0.65 + 0.35 * Math.sin(u * 2.3)) + 0.2 * Math.sin(u * 47.3 + 1);
  if (u < B.reset + 0.12) return 1.1 - 9 * (u - B.reset);
  if (u < B.pacemaker - 0.1) return n;
  if (u < B.cpr) return sinus(((u - B.pacemaker + 0.1) / 0.8) % 1);
  if (u < B.aed) return n + 0.3 * Math.max(0, Math.sin(u * 2 * Math.PI * 1.8)) ** 2;
  return n;
};
const rhythmName = (t) => (t < B.shock + 0.3 ? 'HR --' : t < B.cant ? 'HR 72' : t < B.fib ? 'HR --' : t < B.reset ? 'VF' : t < B.pacemaker ? 'HR --' : t < B.cpr ? 'HR 68' : 'HR --');
const drawECG = (c, w, h, t, big) => {
  c.fillStyle = '#071510';
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(93,255,122,0.10)';
  c.lineWidth = 2;
  for (let x = 0; x < w; x += w / 12) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  for (let y = 0; y < h; y += h / 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  const WIN = 3.0, cut = CUTS.filter((x) => x <= t).pop();
  const y0 = h * 0.6, amp = h * 0.38, sweep = w * 0.86;
  c.strokeStyle = '#5dff7a';
  c.lineWidth = big ? 6 : 5;
  c.lineJoin = 'round';
  c.beginPath();
  let pen = false, lastX = -1;
  for (let u = Math.max(cut, t - WIN + 0.12); u <= t; u += 0.004) {
    const x = ((u % WIN) / WIN) * sweep;
    const y = y0 - ecg(u) * amp;
    if (!pen || x < lastX) { c.moveTo(x, y); pen = true; } else c.lineTo(x, y);
    lastX = x;
  }
  c.stroke();
  c.fillStyle = '#5dff7a';
  c.font = `900 ${Math.round(h * 0.16)}px Inter, sans-serif`;
  c.textAlign = 'right';
  c.fillText(rhythmName(t), w - 12, h * 0.2);
};

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#cfe3dc');
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  const hemi = new THREE.HemisphereLight('#ffffff', '#8a8a8a', 1.15);
  const sun = new THREE.DirectionalLight('#ffffff', 1.1);
  sun.position.set(2, 6, 5);
  scene.add(hemi, sun);
  const chars = [];
  const person = (look, sc) => {
    const ch = createChar(THREE, look);
    ch.mesh.scale.setScalar(sc);
    scene.add(ch.mesh);
    const o = {ch, last: ''};
    o.set = (s) => {
      const k = JSON.stringify(s);
      if (k !== o.last) { o.last = k; ch.draw(s); }
    };
    chars.push(o);
    return o;
  };

  // hospital room
  scene.add(at(box(8, 0.1, 6, '#b9c4c8', 0), 0, -0.05, 0));
  scene.add(at(box(8, 4, 0.1, '#cfe3dc', 0), 0, 2, -2.0));
  scene.add(at(box(8, 0.9, 0.12, '#a9c9bf', 0), 0, 0.45, -1.94));
  scene.add(at(box(2.1, 0.12, 0.95, '#8a929c', 0.01), 0, 0.5, -0.35));
  for (const x of [-0.95, 0.95]) scene.add(at(box(0.08, 0.55, 0.9, '#8a929c', 0.01), x, 0.28, -0.35));
  scene.add(at(box(0.08, 1.0, 0.95, '#8a929c', 0.01), -1.05, 0.6, -0.35));
  scene.add(at(box(2.0, 0.2, 0.9, '#f4f6f8', 0.04), 0, 0.66, -0.35));
  scene.add(at(box(0.45, 0.14, 0.6, '#ffffff', 0.05), -0.75, 0.82, -0.4));
  const blanket = at(box(0.95, 0.16, 1.14, '#7fb2d6', 0.04), 0.5, 0.82, -0.35);
  scene.add(blanket);
  const patient = person('patient', 0.82);
  const doc = person('doc', 0.92);
  // monitor on a wall arm
  const ecgCv = document.createElement('canvas');
  ecgCv.width = 640;
  ecgCv.height = 420;
  const ecgTex = new THREE.CanvasTexture(ecgCv);
  ecgTex.colorSpace = THREE.SRGBColorSpace;
  scene.add(at(box(0.92, 0.66, 0.12, '#3a3f48', 0.02), 0.75, 1.95, -1.42));
  scene.add(at(box(0.08, 0.08, 0.5, '#5a606a', 0.01), 0.75, 1.95, -1.7));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.525), new THREE.MeshBasicMaterial({map: ecgTex, toneMapped: false}));
  scene.add(at(screen, 0.75, 1.95, -1.355));
  // paddles
  const paddles = [-0.42, -0.08].map((x) => {
    const g = new THREE.Group();
    g.add(at(box(0.2, 0.05, 0.14, '#2a2d34', 0.01), 0, 0, 0));
    g.add(at(box(0.05, 0.14, 0.05, '#e8b53a', 0.01), 0, 0.09, 0));
    g.userData.x = x;
    scene.add(g);
    return g;
  });
  const cart = at(box(0.4, 0.5, 0.35, '#c0392b', 0.02), 1.55, 0.6, -1.2);
  scene.add(cart, at(box(0.06, 0.6, 0.06, '#5a606a', 0.01), 1.55, 0.3, -1.2));

  // the heart, in a dark void
  const heart = new THREE.Group();
  heart.position.set(HX, 0, 0);
  heart.scale.setScalar(0.8);
  scene.add(heart);
  const blob = (r, sx, sy, sz, x, y, z, rz, col) => {
    const m = solid(new THREE.SphereGeometry(r, 28, 20), col, 0.03);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    m.rotation.z = rz;
    m.userData.base = [sx, sy, sz];
    heart.add(m);
    return m;
  };
  const parts = [
    blob(1, 0.9, 1.3, 0.85, 0.28, -0.35, 0, 0.35, '#c0392b'),
    blob(1, 0.78, 1.08, 0.8, -0.38, -0.15, 0.18, -0.25, '#d65050'),
    blob(0.5, 1, 0.9, 0.9, 0.5, 0.82, -0.15, 0, '#b5403a'),
    blob(0.55, 1, 0.95, 0.9, -0.55, 0.78, 0.05, 0, '#c84a42'),
  ];
  const aorta = solid(new THREE.TorusGeometry(0.38, 0.17, 12, 24, Math.PI * 1.1), '#d96a5a', 0.02);
  aorta.position.set(0.05, 1.25, -0.1);
  aorta.rotation.z = -0.1;
  heart.add(aorta);
  const pulm = cyl(0.15, 0.15, 0.7, '#5a7ac9', 14, 0.02);
  pulm.position.set(-0.15, 1.35, 0.25);
  pulm.rotation.z = 0.4;
  heart.add(pulm);
  const SA = [-0.72, 1.02, 0.42];
  const saNode = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), new THREE.MeshBasicMaterial({color: '#ffd84a', toneMapped: false}));
  saNode.position.set(...SA);
  heart.add(saNode);
  const NS = 40;
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({color: '#ffe86a', toneMapped: false}), NS);
  sparks.frustumCulled = false;
  heart.add(sparks);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);

  // the mall: storefronts, an AED cabinet, a person on the floor, the AED
  const mall = new THREE.Group();
  mall.position.set(MX, 0, 0);
  scene.add(mall);
  mall.add(at(box(8, 0.1, 6, '#e6dccb', 0), 0, -0.05, 0));
  mall.add(at(box(8, 4, 0.1, '#efe7da', 0), 0, 2, -1.8));
  for (const [x, col] of [[-1.9, '#3557a6'], [0.2, '#d06d7a'], [2.3, '#3aa76d']]) {
    mall.add(at(box(1.6, 0.35, 0.12, col, 0.01), x, 2.7, -1.72));
    const g = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.9), new THREE.MeshBasicMaterial({color: '#fff3d0', toneMapped: false}));
    mall.add(at(g, x, 1.35, -1.74));
  }
  const signCv = document.createElement('canvas');
  signCv.width = 256;
  signCv.height = 256;
  {
    const c = signCv.getContext('2d');
    c.fillStyle = '#1f8a4c';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#fff';
    c.font = '900 70px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText('AED', 128, 220);
    c.beginPath();
    c.moveTo(128, 160);
    c.bezierCurveTo(40, 100, 60, 30, 128, 70);
    c.bezierCurveTo(196, 30, 216, 100, 128, 160);
    c.fill();
  }
  const signTex = new THREE.CanvasTexture(signCv);
  signTex.colorSpace = THREE.SRGBColorSpace;
  mall.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.45), new THREE.MeshBasicMaterial({map: signTex, toneMapped: false})), -1.0, 1.7, -1.74));
  mall.add(at(box(0.5, 0.6, 0.14, '#f4f4f4', 0.02), -1.0, 1.1, -1.7));
  const victim = person('tourist', 0.82);
  const helper = person('hoodie', 0.9);
  const aedCv = document.createElement('canvas');
  aedCv.width = 512;
  aedCv.height = 300;
  const aedTex = new THREE.CanvasTexture(aedCv);
  aedTex.colorSpace = THREE.SRGBColorSpace;
  mall.add(at(box(0.62, 0.48, 0.2, '#f2b134', 0.03), 0.75, 0.24, 0.3));
  mall.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.27), new THREE.MeshBasicMaterial({map: aedTex, toneMapped: false})), 0.75, 0.32, 0.405));
  const shockBtn = at(cyl(0.05, 0.05, 0.03, '#d64545', 16, 0.005), 0.75, 0.1, 0.41);
  shockBtn.rotation.x = Math.PI / 2;
  mall.add(shockBtn);
  for (const dx of [-0.9, -0.55]) {
    const w = cyl(0.012, 0.012, 1.0, '#1d1b2e', 6, 0);
    w.position.set(0.25 + dx * 0.4, 0.15, 0.32);
    w.rotation.z = Math.PI / 2 + 0.2;
    mall.add(w);
  }
  const drawAED = (t) => {
    const c = aedCv.getContext('2d');
    c.fillStyle = '#10161c';
    c.fillRect(0, 0, 512, 300);
    c.textAlign = 'center';
    if (t < B.wont) {
      c.fillStyle = '#7fd0ff';
      c.font = '900 64px Inter, sans-serif';
      c.fillText('ANALYZING', 256, 120);
      c.fillText('RHYTHM' + '.'.repeat(1 + (Math.floor(t * 3) % 3)), 256, 200);
    } else {
      c.fillStyle = '#ffb23f';
      c.font = '900 62px Inter, sans-serif';
      c.fillText('NO SHOCK', 256, 105);
      c.fillText('ADVISED', 256, 175);
      c.fillStyle = '#ffffff';
      c.font = '800 44px Inter, sans-serif';
      c.fillText('START CPR', 256, 250);
    }
    aedTex.needsUpdate = true;
  };

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><div class="strip"><canvas width="960" height="250"></canvas></div><svg class="lines"></svg><div class="hook" id="h1"></div><div class="flash"></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1'), flashEl = ov.querySelector('.flash');
  const strip = ov.querySelector('.strip'), stripCv = strip.querySelector('canvas');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.called, b: B.reset - 0.2, html: 'FIBRILLATION<small>chaotic electrical signals</small>', anchor: [HX + 0.1, -0.5, 0.8], box: [380, 560]},
    {a: B.pacemaker, b: B.cpr - 0.1, html: 'SA NODE<small>the heart’s own pacemaker</small>', anchor: [HX + SA[0] * 0.8, SA[1] * 0.8, SA[2] * 0.8], box: [440, 560]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.movie, html: 'HOLLYWOOD LIED<br>TO YOU ABOUT<br><span class="hot">DEFIBRILLATORS.</span>', f: 0},
    {a: B.movie, b: B.clear, html: 'IN <span class="hot">MOVIES:</span>', f: 0.12},
    {a: B.clear, b: B.cant, html: '“CLEAR!”', f: 0.12},
    {a: B.cant, b: B.fib, html: 'YOU CAN’T SHOCK<br>A <span class="hot">FLAT LINE.</span>', f: 0.12},
    {a: B.fib, b: B.reset - 0.15, html: 'IT’S FOR A HEART<br>IN <span class="hot">CHAOS.</span>', f: 0.12},
    {a: B.reset - 0.15, b: B.pacemaker, html: 'THE SHOCK<br><span class="hot">RESETS</span> IT.', f: 0.12},
    {a: B.cpr, b: B.aed, html: 'FLAT LINE?<br><span class="hot">CPR + DRUGS.</span>', f: 0.12},
    {a: B.check, b: B.wont, html: 'THE AED<br><span class="hot">CHECKS</span> FIRST.', f: 0.12},
    {a: B.wont, b: TL.duration + 1, html: 'IT <span class="hot">WON’T</span> SHOCK<br>A FLAT LINE.', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };

  const render = (t) => {
    const sh = shotAt(t);
    const c = camAt(t);
    camera.position.set(c[0], c[1], c[2]);
    camera.lookAt(c[3], c[4], c[5]);
    camera.fov = c[6];
    camera.updateProjectionMatrix();
    const inHeart = sh.k === 'fib' || sh.k === 'reset';
    scene.background.set(inHeart ? '#1c1a2e' : sh.k === 'aed' ? '#efe7da' : '#cfe3dc');
    const myth = sh.k === 'movie';

    // hospital
    const jolt = myth ? Math.exp(-(((t - B.shock - 0.12) / 0.12) ** 2)) : 0;
    patient.ch.mesh.rotation.set(-0.55, 0, Math.PI / 2);
    patient.ch.mesh.position.set(0.85, 0.9 + 0.18 * jolt, 0.15);
    patient.set({expr: myth && t > B.shock + 0.3 ? 'shock' : 'closed', armL: [10, 5], armR: [10, 5]});
    const comp = sh.k === 'cpr' ? Math.max(0, Math.sin(t * 2 * Math.PI * 1.8)) : 0;
    doc.ch.mesh.position.set(-0.3, -0.05 * comp, -1.0);
    doc.ch.mesh.rotation.y = Math.atan2(camera.position.x + 0.3, camera.position.z + 1.0);
    const raised = myth && t > B.clear && t < B.shock;
    doc.set(sh.k === 'cpr'
      ? {expr: 'neutral', armL: [25, 15], armR: [25, 15], lean: 12, lookX: 0.3}
      : {expr: myth && t > B.shock + 0.3 ? 'grin' : 'neutral', armL: raised ? [150, 170] : [55, 35], armR: raised ? [150, 170] : [55, 35], lookX: 0.4});
    paddles.forEach((g) => {
      g.visible = myth || sh.k === 'cant';
      const up = raised ? smooth((t - B.clear) / 0.25) * 0.7 : 0;
      g.position.set(g.userData.x, 1.02 + up, 0.24);
    });
    drawECG(ecgCv.getContext('2d'), 640, 420, t, false);
    ecgTex.needsUpdate = true;

    // heart
    const vf = t >= B.fib && t < B.reset;
    const frozen = t >= B.reset && t < B.pacemaker - 0.1;
    const beatP = t >= B.pacemaker - 0.1 ? (((t - B.pacemaker + 0.1) / 0.8) % 1) : -1;
    const squeeze = beatP >= 0 ? Math.exp(-(((beatP - 0.3) / 0.09) ** 2)) : 0;
    parts.forEach((m, i) => {
      const [sx, sy, sz] = m.userData.base;
      let k = 1;
      if (vf) k = 1 + 0.035 * Math.sin(t * 41 + i * 1.7) * Math.sin(t * 17 + i * 2.3);
      if (beatP >= 0) k = 1 - (i < 2 ? 0.08 : 0.04) * (i < 2 ? squeeze : Math.exp(-(((beatP - 0.12) / 0.07) ** 2)));
      m.scale.set(sx * k, sy * (vf ? 2 - k : k), sz * k);
    });
    heart.rotation.y = 0.15 * Math.sin(t * 0.4);
    saNode.scale.setScalar(beatP >= 0 ? 1 + 0.9 * Math.exp(-(((beatP - 0.05) / 0.06) ** 2)) : frozen ? 0.6 : 0.8);
    let n = 0;
    if (vf) {
      for (let i = 0; i < NS; i++) {
        const life = 0.35, ph = (t + hash(i) * life) / life, cyc = Math.floor(ph), a = ph - cyc;
        const sx = -0.9 + hash(i * 7 + cyc * 13) * 1.8, sy = -1.5 + hash(i * 3 + cyc * 5) * 1.7;
        const ang = hash(i * 11 + cyc) * Math.PI * 2;
        P.set(sx + Math.cos(ang) * a * 0.35, sy + Math.sin(ang) * a * 0.35, 0.82);
        M4.compose(P, Q, S1.set(1 - a, 1 - a, 1 - a));
        sparks.setMatrixAt(n++, M4);
      }
    } else if (beatP >= 0) {
      // one organized wave per beat: SA node -> AV node -> down the septum -> out along both ventricles
      const path = [SA, [-0.1, 0.45, 0.55], [0.0, -0.6, 0.85], [0.1, -1.45, 0.75]];
      for (let i = 0; i < 12; i++) {
        const u = clamp01(beatP * 2.2 - i * 0.012);
        if (u <= 0 || u >= 1) continue;
        const f = u * 3, si = Math.min(2, Math.floor(f)), k = f - si;
        const A = path[si], Bp = path[si + 1];
        for (const side of si === 2 ? [-1, 1] : [0]) {
          P.set(lerp(A[0], Bp[0], k) + side * 0.45 * Math.sin(k * Math.PI), lerp(A[1], Bp[1], k), lerp(A[2], Bp[2], k));
          M4.compose(P, Q, S1.set(1 - i / 14, 1 - i / 14, 1 - i / 14));
          sparks.setMatrixAt(n++, M4);
        }
      }
    }
    sparks.count = n;
    sparks.instanceMatrix.needsUpdate = true;

    // mall
    victim.ch.mesh.rotation.set(-0.7, 0, Math.PI / 2);
    victim.ch.mesh.position.set(MX + 0.35, 0.3, 0.5);
    victim.set({expr: 'closed', armL: [10, 5], armR: [10, 5]});
    helper.ch.mesh.position.set(MX - 0.6, 0, -0.6);
    helper.ch.mesh.rotation.y = Math.atan2(camera.position.x - MX + 0.6, camera.position.z + 0.6);
    helper.set({expr: 'worried', armL: [40, 30], armR: [40, 30], lean: 14, lookX: 0.5});
    if (sh.k === 'aed') drawAED(t);

    renderer.render(scene, camera);
    canvas.style.filter = myth ? 'sepia(0.4) saturate(1.2) contrast(1.06)' : 'none';
    if (cfg.clean) return {};
    bars.style.opacity = myth ? 1 : 0;
    const fl = Math.max(t >= B.shock ? Math.exp(-(t - B.shock) / 0.12) : 0, t >= B.reset ? Math.exp(-(t - B.reset) / 0.12) : 0);
    flashEl.style.opacity = fl * 0.85;
    strip.style.opacity = inHeart ? 1 : 0;
    if (inHeart) drawECG(stripCv.getContext('2d'), 960, 250, t, true);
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
