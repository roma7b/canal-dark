import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl, solid} from '../loteria/world.js';
import TL from './timeline.json';

// "Three heist movie lies." Series #10 (test: list format). #1 visible laser grid (real beams are infrared),
// #2 cracking a vault by ear (time locks), #3 zoom and enhance (just bigger pixels). Each starts as the movie
// version in sepia, then cuts to real life. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'heist', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const VX = 30, EX = 60;
const MYTH = [[0, B.real], [B.two, B.bank], [B.three, B.camera]];
const ALARM = B.cant + 0.65;

// the CCTV frame: a person in a hallway, as a pure color function of (u, v) in [0,1]
const SCENE = (u, v) => {
  const dx = u - 0.52, hy = v - 0.36;
  if (dx * dx + hy * hy * 1.1 < 0.012) {
    if (hy < -0.04) return '#1d1b2e';
    if (Math.abs(hy + 0.0) < 0.018 && (Math.abs(dx + 0.035) < 0.014 || Math.abs(dx - 0.035) < 0.014)) return '#1d1b2e';
    if (hy > 0.05 && hy < 0.065 && Math.abs(dx) < 0.03) return '#8a3a3a';
    return '#f1d7b8';
  }
  if (Math.abs(dx) < 0.1 && v > 0.47 && v < 0.85) return '#2a2a33';
  if (v > 0.8) return '#4a4f5c';
  return u < 0.15 || u > 0.85 ? '#6b7280' : '#7d8592';
};

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2a2833');
  const camera = new THREE.PerspectiveCamera(55, 9 / 16, 0.05, 400);
  const hemi = new THREE.HemisphereLight('#ffffff', '#7a7a7a', 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 1.0);
  sun.position.set(2, 6, 5);
  scene.add(sun);
  const person = (look, sc) => {
    const ch = createChar(THREE, look);
    ch.mesh.scale.setScalar(sc);
    scene.add(ch.mesh);
    const o = {ch, last: ''};
    o.set = (s) => { const k = JSON.stringify(s); if (k !== o.last) { o.last = k; ch.draw(s); } };
    return o;
  };
  const faceCam = (m) => { m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z); };

  // #1 museum corridor with a laser grid
  scene.add(at(box(3.4, 0.1, 9, '#8a6a4a', 0), 0, -0.05, -2.5));
  for (const s of [-1, 1]) scene.add(at(box(0.1, 3.2, 9, '#b9a88a', 0.01), s * 1.7, 1.6, -2.5));
  scene.add(at(box(3.4, 3.2, 0.1, '#a8987a', 0.01), 0, 1.6, -6.5));
  scene.add(at(box(0.6, 1.0, 0.6, '#f4efe4', 0.015), 0, 0.5, -5.0));
  const gem = solid(new THREE.OctahedronGeometry(0.2, 0), '#5fd7f0', 0.012);
  scene.add(at(gem, 0, 1.25, -5.0));
  const beams = [];
  const beamMat = new THREE.MeshBasicMaterial({color: '#ff2a2a', transparent: true, toneMapped: false});
  for (let i = 0; i < 9; i++) {
    const y0 = 0.3 + hash(i * 2.1) * 2.0, y1 = 0.3 + hash(i * 5.7) * 2.0, z = -1.4 - i * 0.38;
    const len = Math.hypot(3.4, y1 - y0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 6), beamMat);
    m.position.set(0, (y0 + y1) / 2, z);
    m.rotation.z = Math.PI / 2 - Math.atan2(y1 - y0, 3.4);
    scene.add(m);
    beams.push(m);
  }
  const alarmBulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), new THREE.MeshBasicMaterial({color: '#5a1a1a', toneMapped: false}));
  scene.add(at(alarmBulb, -1.55, 2.8, -2.0));
  const thief1 = person('spy', 0.9);

  // #2 the vault door
  scene.add(at(box(8, 0.1, 4, '#7a7a82', 0), VX, -0.05, 0));
  scene.add(at(box(8, 4, 0.2, '#9a9aa2', 0.01), VX, 2, -1.0));
  const door = cyl(1.25, 1.25, 0.45, '#b8bcc4', 48, 0.02);
  door.rotation.x = Math.PI / 2;
  scene.add(at(door, VX, 1.45, -0.7));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.27, 0.06, 10, 48), new THREE.MeshToonMaterial({color: '#7a7f88'}));
  scene.add(at(ring, VX, 1.45, -0.46));
  const wheel = new THREE.Group();
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 10, 32), new THREE.MeshToonMaterial({color: '#d8c070'})));
  for (let k = 0; k < 3; k++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.05), new THREE.MeshToonMaterial({color: '#d8c070'}));
    sp.rotation.z = (k * Math.PI) / 3;
    wheel.add(sp);
  }
  wheel.position.set(VX, 1.65, -0.38);
  scene.add(wheel);
  const dial = cyl(0.14, 0.14, 0.08, '#2a2d34', 24, 0.006);
  dial.rotation.x = Math.PI / 2;
  scene.add(at(dial, VX + 0.75, 1.75, -0.42));
  const ckCv = document.createElement('canvas');
  ckCv.width = 768;
  ckCv.height = 300;
  const ckTex = new THREE.CanvasTexture(ckCv);
  ckTex.colorSpace = THREE.SRGBColorSpace;
  const tlPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.55), new THREE.MeshBasicMaterial({map: ckTex, toneMapped: false, transparent: true}));
  scene.add(at(tlPanel, VX, 0.85, -0.44));
  const drawClocks = (t) => {
    const c = ckCv.getContext('2d');
    c.clearRect(0, 0, 768, 300);
    c.fillStyle = '#1d1b2e';
    c.beginPath();
    c.roundRect(4, 4, 760, 292, 24);
    c.fill();
    const mins = 7 * 60 + 52 + (t - B.bank) * 0.4;
    for (let k = 0; k < 3; k++) {
      const cx = 128 + k * 256, cy = 150;
      c.fillStyle = '#f4efe4';
      c.beginPath();
      c.arc(cx, cy, 105, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#1d1b2e';
      c.lineWidth = 6;
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2;
        c.beginPath();
        c.moveTo(cx + Math.sin(a) * 85, cy - Math.cos(a) * 85);
        c.lineTo(cx + Math.sin(a) * 97, cy - Math.cos(a) * 97);
        c.stroke();
      }
      const hand = (a, len, w) => { c.lineWidth = w; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len); c.stroke(); };
      hand(((mins / 60) % 12) / 12 * Math.PI * 2, 55, 12);
      hand((mins % 60) / 60 * Math.PI * 2, 82, 8);
      c.strokeStyle = '#d64545';
      hand(((8 % 12) / 12) * Math.PI * 2, 95, 4);
    }
    ckTex.needsUpdate = true;
  };
  const thief2 = person('spy', 0.9);

  // #3 the CCTV room
  scene.add(at(box(8, 0.1, 4, '#6a6a72', 0), EX, -0.05, 0));
  scene.add(at(box(8, 4, 0.2, '#3d4250', 0.01), EX, 2, -1.5));
  scene.add(at(box(2.0, 0.08, 0.8, '#5a4030', 0.01), EX, 0.78, -0.8));
  scene.add(at(box(1.9, 1.45, 0.12, '#1d1b2e', 0.02), EX, 1.95, -1.32));
  const tvCv = document.createElement('canvas');
  tvCv.width = 512;
  tvCv.height = 384;
  const tvTex = new THREE.CanvasTexture(tvCv);
  tvTex.colorSpace = THREE.SRGBColorSpace;
  const tv = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 1.32), new THREE.MeshBasicMaterial({map: tvTex, toneMapped: false}));
  scene.add(at(tv, EX, 1.95, -1.25));
  const CELLS = 24;
  const drawTV = (t) => {
    const c = tvCv.getContext('2d');
    const zk = smooth((t - B.enhance) / 0.8) * 0.75 + smooth((t - B.bigger) / 0.8) * 0.2;
    const zoom = 1 + 4.5 * zk;
    const cu = 0.52, cv = 0.4;
    const u0 = cu - 0.5 / zoom, v0 = cv - 0.5 / zoom;
    const movieSharp = t >= B.enhance + 0.35 && t < B.camera;
    if (movieSharp) {
      const step = 4;
      for (let y = 0; y < 384; y += step) for (let x = 0; x < 512; x += step) {
        c.fillStyle = SCENE(u0 + (x + 2) / 512 / zoom, v0 + (y + 2) / 384 / zoom);
        c.fillRect(x, y, step, step);
      }
    } else {
      const cw = 512 / CELLS, chh = 384 / (CELLS * 0.75);
      for (let j = 0; j < CELLS * 0.75; j++) for (let i = 0; i < CELLS; i++) {
        const u = (i + 0.5) / CELLS, v = (j + 0.5) / (CELLS * 0.75);
        const x = (u - 0.5 / CELLS - u0) * zoom * 512, y = (v - 0.5 / (CELLS * 0.75) - v0) * zoom * 384;
        if (x > 512 || y > 384 || x + cw * zoom < 0 || y + chh * zoom < 0) continue;
        c.fillStyle = SCENE(u, v);
        c.fillRect(Math.floor(x), Math.floor(y), Math.ceil(cw * zoom) + 1, Math.ceil(chh * zoom) + 1);
      }
    }
    c.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < 384; y += 4) c.fillRect(0, y, 512, 1);
    c.fillStyle = '#ff4a4a';
    c.font = '900 26px Inter, sans-serif';
    c.fillText('● REC  CAM 04', 16, 34);
    tvTex.needsUpdate = true;
  };
  const op = person('guard', 0.9);

  const SHOTS = [
    {a: 0, b: B.two, cam: (t) => { const k = smooth(t / B.two); return [0, lerp(1.5, 1.45, k), lerp(3.4, 2.6, k), 0, 1.1, -3, 55]; }},
    {a: B.two, b: B.three, cam: (t) => { const k = smooth((t - B.bank) / 0.9); return [VX + lerp(-0.4, -0.2, k), lerp(1.5, 1.35, k), lerp(6.0, 5.0, k), VX + lerp(-0.4, -0.2, k), lerp(1.35, 1.25, k), 0, 55]; }},
    {a: B.three, b: TL.duration + 1, cam: (t) => { const k = smooth((t - B.enhance) / 0.9); return [EX + lerp(0.3, 0, k), lerp(1.6, 1.95, k), lerp(4.0, 2.2, k), EX, lerp(1.6, 1.95, k), -1.3, 55]; }},
  ];

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="alarm"></div><div class="hook" id="h1"></div>`;
  app.appendChild(ov);
  const alarmEl = ov.querySelector('.alarm'), bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.timelock, b: B.wont - 0.1, html: 'TIME LOCKS', anchor: [VX - 0.45, 0.85, -0.42], box: [80, 1450]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.one, html: '3 HEIST MOVIE<br><span class="hot">LIES.</span>', f: 0},
    {a: B.one, b: B.real, html: '#1: THE<br><span class="hot">LASER GRID.</span>', f: 0.12},
    {a: B.real, b: B.cant, html: 'REAL BEAMS ARE<br><span class="hot">INFRARED.</span>', f: 0.12},
    {a: B.cant, b: B.two, html: 'YOU CAN’T<br><span class="hot">SEE</span> THEM.', f: 0.12},
    {a: B.two, b: B.bank, html: '#2: CRACKING THE<br>VAULT <span class="hot">BY EAR.</span>', f: 0.12},
    {a: B.bank, b: B.wont, html: 'BANK VAULTS HAVE<br><span class="hot">TIME LOCKS.</span>', f: 0.12},
    {a: B.wont, b: B.three, html: 'WON’T OPEN<br>BEFORE <span class="hot">8:00.</span>', f: 0.12},
    {a: B.three, b: B.enhance, html: '#3: ZOOM AND<br><span class="hot">ENHANCE.</span>', f: 0.12},
    {a: B.enhance, b: B.camera, html: '“ENHANCE!”', f: 0.12},
    {a: B.camera, b: B.bigger, html: 'NO DETAIL IT<br>NEVER <span class="hot">CAPTURED.</span>', f: 0.12},
    {a: B.bigger, b: TL.duration + 1, html: 'JUST BIGGER<br><span class="hot">PIXELS.</span>', f: 0.12},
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
    const myth = MYTH.some(([a, b]) => t >= a && t < b);

    // #1
    beamMat.opacity = t < B.real ? 0.95 : 1 - smooth((t - B.real) / 0.5);
    beams.forEach((m) => { m.visible = beamMat.opacity > 0.01; });
    const alarm = t > ALARM && Math.floor((t - ALARM) * 5) % 2 === 0;
    alarmBulb.material.color.set(alarm ? '#ff2a2a' : '#5a1a1a');
    hemi.color.set(alarm && t < B.two ? '#ffb0b0' : '#ffffff');
    gem.rotation.y = t * 0.8;
    const walk = clamp01((t - B.cant) / 0.65);
    thief1.ch.mesh.position.set(-0.1, 0, lerp(-0.9, -1.55, walk));
    faceCam(thief1.ch.mesh);
    thief1.set(t < B.real
      ? {expr: 'smug', armL: [150, 80], armR: [30, 150], lean: 14, lookX: 0.4}
      : t < ALARM ? {expr: 'smug', armL: [20, 10], armR: [20, 10], walk: walk > 0 && walk < 1 ? t * 3 : 0}
        : {expr: 'shock', armL: [160, 170], armR: [160, 170]});

    // #2
    tlPanel.visible = t >= B.bank;
    tlPanel.scale.setScalar(Math.max(0.001, pop(t, B.bank, 0.35)));
    if (t >= B.bank && t < B.three) drawClocks(t);
    const tug = t > B.even && t < B.wont + 0.6 ? Math.sin((t - B.even) * 14) * 0.18 * (1 - smooth((t - B.wont) / 0.6)) : 0;
    wheel.rotation.z = tug;
    thief2.ch.mesh.position.set(VX - 1.15, 0, -0.15);
    faceCam(thief2.ch.mesh);
    thief2.set(t < B.bank
      ? {expr: 'smug', armL: [20, 10], armR: [110, 140], lean: 18, lookX: 0.7}
      : t < B.even ? {expr: 'neutral', armL: [20, 10], armR: [20, 10], lookX: 0.6}
        : t < B.wont + 0.4 ? {expr: 'worried', armL: [20, 10], armR: [80, 60], lean: 10 + 6 * Math.sin(t * 14), lookX: 0.6}
          : {expr: 'sad', armL: [20, 10], armR: [20, 10], lookX: 0});
    // #3
    drawTV(t);
    op.ch.mesh.position.set(EX - 1.05, 0, -0.3);
    faceCam(op.ch.mesh);
    op.set(t < B.camera
      ? {expr: t > B.enhance + 0.4 ? 'grin' : 'smug', armL: [20, 10], armR: t > B.enhance && t < B.enhance + 0.6 ? [120, 150] : [20, 10], lookX: 0.6}
      : {expr: t > B.bigger ? 'sad' : 'neutral', armL: [20, 10], armR: [20, 10], lookX: 0.6});

    renderer.render(scene, camera);
    canvas.style.filter = myth ? 'sepia(0.4) saturate(1.2) contrast(1.06)' : 'none';
    if (cfg.clean) return {};
    bars.style.opacity = myth ? 1 : 0;
    alarmEl.style.opacity = alarm && t < B.two ? 0.28 : 0;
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
