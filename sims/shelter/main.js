import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, keyed, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, blobShadow, box, cyl, solid} from '../loteria/world.js';
import TL from './timeline.json';

// "Would you ride out a tornado under your garage floor?" A garage in cutaway with an
// in-ground safe room under the floor (FEMA case study size: 6 ft x 5 ft, steel in concrete).
// The family goes down, the storm passes above, they come back up. No narration. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'shelter', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const lin = (x) => clamp01(x);

/** keys: [t, px, py, pz, tx, ty, tz, fov] */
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
  return t;
};

// geometry (1 unit ~ 3.2 ft)
const GX0 = -2.2, GX1 = 2.2, GZ0 = -2.4, WALL_H = 2.3;
const HATCH = {x0: 0.2, x1: 1.0, z0: -1.4, z1: -0.5};
const SH = {x0: -0.9, x1: 1.0, z0: -1.9, z1: -0.3, y0: -1.62, y1: -0.1};
const SEAT_Y = SH.y0;
const STORM = [B.storm, B.calm];

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const SKY_STORM = new THREE.Color('#4a5a4c'), SKY_DARK = new THREE.Color('#2c3530'), SKY_CALM = new THREE.Color('#bfe4f2');
  scene.background = SKY_STORM.clone();
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  const hemi = new THREE.HemisphereLight('#ffffff', '#6a6a6a', 1.0);
  const sun = new THREE.DirectionalLight('#ffffff', 1.2);
  sun.position.set(3, 7, 6);
  scene.add(hemi, sun);

  // ---------------------------------------------------------------- garage
  const G = new THREE.Group();
  scene.add(G);
  const slab = (x0, x1, z0, z1, col = '#c9c5bd') => G.add(at(box(x1 - x0, 0.1, z1 - z0, col, 0.012), (x0 + x1) / 2, -0.05, (z0 + z1) / 2));
  slab(GX0, HATCH.x0, GZ0, 0);
  slab(HATCH.x1, GX1, GZ0, 0);
  slab(HATCH.x0, HATCH.x1, GZ0, HATCH.z0);
  slab(HATCH.x0, HATCH.x1, HATCH.z1, 0);
  G.add(at(box(0.12, WALL_H, 2.4, '#e9dfc9', 0.02), GX0 - 0.06, WALL_H / 2, GZ0 / 2));
  G.add(at(box(4.52, WALL_H, 0.12, '#e9dfc9', 0.02), 0, WALL_H / 2, GZ0 - 0.06));
  // right wall with the side door opening (z -1.8 .. -0.6)
  G.add(at(box(0.12, WALL_H, 0.6, '#e9dfc9', 0.02), GX1 + 0.06, WALL_H / 2, -2.1));
  G.add(at(box(0.12, WALL_H, 0.6, '#e9dfc9', 0.02), GX1 + 0.06, WALL_H / 2, -0.3));
  G.add(at(box(0.12, 0.5, 1.2, '#e9dfc9', 0.02), GX1 + 0.06, WALL_H - 0.25, -1.2));
  // roll-up door on the back wall: bows in during the storm
  const door = new THREE.Group();
  for (let i = 0; i < 5; i++) door.add(at(box(2.4, 0.33, 0.06, '#f4f1ea', 0.012), 0, 0.2 + i * 0.35, 0));
  door.position.set(-0.4, 0, GZ0 + 0.02);
  G.add(door);
  // shelves, paint cans, bike, workbench, mower
  for (let i = 0; i < 3; i++) G.add(at(box(0.32, 0.04, 1.2, '#8a5a34', 0.01), GX0 + 0.18, 0.55 + i * 0.5, -1.5));
  const r = (i) => hash(i * 9.1);
  for (let i = 0; i < 9; i++) {
    const sh = Math.floor(i / 3);
    const z = -2.0 + (i % 3) * 0.38 + r(i) * 0.1;
    if (i % 2) G.add(at(cyl(0.08, 0.08, 0.16, ['#d64545', '#3557a6', '#f2b134'][i % 3], 12, 0.008), GX0 + 0.2, 0.65 + sh * 0.5, z));
    else G.add(at(box(0.24, 0.22, 0.26, '#c49a6a', 0.01), GX0 + 0.2, 0.68 + sh * 0.5, z));
  }
  const bike = new THREE.Group();
  for (const bx of [-0.36, 0.36]) {
    const w = solid(new THREE.TorusGeometry(0.24, 0.025, 6, 20), '#26242e', 0.006);
    bike.add(at(w, bx, 0.26, 0));
  }
  bike.add(at(box(0.72, 0.04, 0.04, '#2f8a5a', 0.006), 0, 0.42, 0));
  bike.add(at(box(0.04, 0.3, 0.04, '#2f8a5a', 0.006), 0.05, 0.3, 0));
  bike.position.set(-1.6, 0, GZ0 + 0.18);
  G.add(bike);
  G.add(at(box(1.2, 0.08, 0.5, '#9a6a3a', 0.012), 1.5, 0.8, GZ0 + 0.3));
  for (const lx of [1.0, 2.0]) G.add(at(box(0.06, 0.8, 0.06, '#7a4a2a', 0.008), lx, 0.4, GZ0 + 0.3));
  G.add(at(box(1.3, 0.8, 0.04, '#c9a46a', 0.01), 1.5, 1.5, GZ0 + 0.04));
  for (let i = 0; i < 6; i++) G.add(at(box(0.05, 0.22 + r(i + 30) * 0.15, 0.05, '#4a4f5c', 0.006), 1.0 + i * 0.2, 1.5, GZ0 + 0.1));
  G.add(at(box(0.5, 0.3, 0.35, '#3aa76d', 0.012), 1.65, 0.2, -0.35));
  // a beam and a hanging bulb
  G.add(at(box(4.4, 0.12, 0.12, '#8a5a34', 0.012), 0, WALL_H - 0.06, -1.2));
  const bulb = new THREE.Group();
  bulb.add(at(box(0.012, 0.6, 0.012, '#26242e', 0), 0, -0.3, 0));
  const bulbBall = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({color: '#fff1b8', toneMapped: false}));
  bulb.add(at(bulbBall, 0, -0.62, 0));
  bulb.position.set(0.1, WALL_H - 0.12, -1.2);
  G.add(bulb);

  // ---------------------------------------------------------------- the safe room
  const STEEL = '#b9c0c8', CONC = '#8f8d86';
  const t_ = 0.12;
  G.add(at(box(SH.x1 - SH.x0 + 2 * t_, t_, SH.z1 - SH.z0 + t_, CONC, 0.01), (SH.x0 + SH.x1) / 2, SH.y0 - t_ / 2, (SH.z0 + SH.z1) / 2 - t_ / 2));
  G.add(at(box(SH.x1 - SH.x0 + 2 * t_, SH.y1 - SH.y0, t_, CONC, 0.01), (SH.x0 + SH.x1) / 2, (SH.y0 + SH.y1) / 2, SH.z0 - t_ / 2));
  G.add(at(box(t_, SH.y1 - SH.y0, SH.z1 - SH.z0, CONC, 0.01), SH.x0 - t_ / 2, (SH.y0 + SH.y1) / 2, (SH.z0 + SH.z1) / 2));
  G.add(at(box(t_, SH.y1 - SH.y0, SH.z1 - SH.z0, CONC, 0.01), SH.x1 + t_ / 2, (SH.y0 + SH.y1) / 2, (SH.z0 + SH.z1) / 2));
  // steel lining
  const lin1 = new THREE.MeshToonMaterial({color: STEEL});
  const plane = (w, h, x, y, z, ry = 0, rx = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lin1);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    G.add(m);
  };
  plane(SH.x1 - SH.x0, SH.y1 - SH.y0, (SH.x0 + SH.x1) / 2, (SH.y0 + SH.y1) / 2, SH.z0 + 0.002);
  plane(SH.z1 - SH.z0, SH.y1 - SH.y0, SH.x0 + 0.002, (SH.y0 + SH.y1) / 2, (SH.z0 + SH.z1) / 2, Math.PI / 2);
  plane(SH.z1 - SH.z0, SH.y1 - SH.y0, SH.x1 - 0.002, (SH.y0 + SH.y1) / 2, (SH.z0 + SH.z1) / 2, -Math.PI / 2);
  plane(SH.x1 - SH.x0, SH.z1 - SH.z0, (SH.x0 + SH.x1) / 2, SH.y0 + 0.002, (SH.z0 + SH.z1) / 2, 0, -Math.PI / 2);
  for (let i = 0; i < 6; i++) G.add(at(box(0.02, SH.y1 - SH.y0, 0.02, '#8f969e', 0), SH.x0 + 0.3 + i * 0.3, (SH.y0 + SH.y1) / 2, SH.z0 + 0.012));
  // bench (its front board hides the legs of whoever sits)
  G.add(at(box(1.15, 0.06, 0.34, '#8a5a34', 0.01), -0.33, SEAT_Y + 0.42, SH.z0 + 0.19));
  G.add(at(box(1.15, 0.42, 0.04, '#7a4a2a', 0.01), -0.33, SEAT_Y + 0.21, SH.z0 + 0.38));
  // steps from the hatch
  for (let i = 0; i < 6; i++) G.add(at(box(0.6, 0.05, 0.16, '#8f969e', 0.008), 0.6, -0.33 - i * 0.22, -0.62 - i * 0.15));
  G.add(at(box(0.03, 1.5, 0.03, '#d64545', 0.006), 0.92, -0.85, -1.0));
  // lantern
  const lantern = new THREE.Group();
  lantern.add(at(box(0.1, 0.16, 0.1, '#26242e', 0.006), 0, 0.08, 0));
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({color: '#ffd27a', toneMapped: false}));
  lantern.add(at(flame, 0, 0.09, 0.03));
  lantern.position.set(0.32, SEAT_Y, SH.z0 + 0.15);
  G.add(lantern);
  const warm = new THREE.PointLight('#ffb35c', 0, 3, 1.5);
  warm.position.set(0.2, SEAT_Y + 0.6, -1.0);
  G.add(warm);
  // the lid
  const lid = new THREE.Group();
  lid.add(at(box(HATCH.x1 - HATCH.x0 + 0.04, 0.05, HATCH.z1 - HATCH.z0 + 0.04, '#9aa1aa', 0.01), 0, 0, 0));
  lid.add(at(box(0.18, 0.03, 0.05, '#4a4f5c', 0.006), 0.2, 0.04, 0));
  G.add(lid);

  // ---------------------------------------------------------------- soil with the cut
  const soilTex = canvasTex(64, 512, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#6b4a2e');
    gr.addColorStop(1, '#a07a52');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(40,25,10,0.25)';
    for (let i = 0; i < 90; i++) c.fillRect(hash(i) * w, hash(i + 99) * h, 3, 2);
  });
  const soilMat = new THREE.MeshToonMaterial({map: soilTex});
  const soil = (x0, x1, y0, y1, z0, z1) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), soilMat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    G.add(m);
  };
  const NX0 = SH.x0 - t_, NX1 = SH.x1 + t_, NY0 = SH.y0 - t_;
  soil(-9, NX0, -9, -0.1, -9, 0);
  soil(NX1, 9, -9, -0.1, -9, 0);
  soil(NX0, NX1, -9, NY0, -9, 0);
  soil(NX0, NX1, NY0, -0.1, -9, SH.z0 - t_);
  for (const [x0, x1] of [[-9, GX0 - 0.12], [GX1 + 0.12, 9]]) G.add(at(box(x1 - x0, 0.06, 9, '#7fb35e', 0), (x0 + x1) / 2, -0.07, -4.5));
  const drive = at(box(18, 0.1, 6, '#b9b4aa', 0), 0, -0.07, 3.0);
  G.add(drive);
  // lawn outside and a fence
  G.add(at(box(14, 0.06, 8, '#7fb35e', 0), 0, -0.07, -6.6));
  for (let i = 0; i < 12; i++) G.add(at(box(0.12, 1.0, 0.06, '#c9a46a', 0.01), -5.5 + i * 1.0, 0.45, -7.5));
  G.add(at(box(12, 0.08, 0.06, '#b8935a', 0.01), 0, 0.8, -7.48));

  // ---------------------------------------------------------------- storm: funnel, rain, debris
  const funnelTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#5a5f5c';
    c.fillRect(0, 0, w, h);
    for (let i = -8; i < 16; i++) {
      c.fillStyle = i % 2 ? 'rgba(30,32,30,0.45)' : 'rgba(150,155,150,0.25)';
      c.beginPath();
      c.moveTo(i * 24, 0);
      c.lineTo(i * 24 + 40, 0);
      c.lineTo(i * 24 + 100, h);
      c.lineTo(i * 24 + 60, h);
      c.fill();
    }
  });
  funnelTex.wrapS = funnelTex.wrapT = THREE.RepeatWrapping;
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 0.35, 14, 28, 1, true), new THREE.MeshBasicMaterial({map: funnelTex, transparent: true, opacity: 0.92, side: THREE.DoubleSide, toneMapped: false}));
  scene.add(funnel);
  const NR = 380, ND = 70;
  const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.35, 0.012), new THREE.MeshBasicMaterial({color: '#cfe0ea', transparent: true, opacity: 0.6, toneMapped: false}), NR);
  const debris = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.03, 0.09), new THREE.MeshToonMaterial({color: '#6b4a32'}), ND);
  rain.frustumCulled = debris.frustumCulled = false;
  scene.add(rain, debris);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);

  // ---------------------------------------------------------------- family
  const fam = [
    {look: 'hoodie', h: 1.7, seat: -0.42, d: 0.0},
    {look: 'kid3', h: 1.15, seat: -0.06, d: 0.5},
    {look: 'tee', h: 1.8, seat: -0.78, d: 1.0},
  ].map((f) => {
    const ch = createChar(THREE, f.look);
    const sh = blobShadow(0.3);
    G.add(ch.mesh, sh);
    let last = '';
    const draw = (s) => {
      const k = JSON.stringify(s);
      if (k !== last) {
        last = k;
        ch.draw(s);
      }
    };
    // path keys [t, x, y, z]: run in, wait, down the steps, to the bench; back up in the morning
    const d = f.d, dUp = 2 - f.d;
    const keys = [
      [B.enter + d * 0.25, 2.7, 0, -1.2],
      [B.enter + 1.0 + d * 0.25, 1.3 + d * 0.15, 0, -0.95 + d * 0.12],
      [B.descend + d, 1.3 + d * 0.15, 0, -0.95 + d * 0.12],
      [B.descend + d + 0.35, 0.6, 0, -0.62],
      [B.descend + d + 1.45, 0.6, SH.y0, -1.45],
      [B.descend + d + 2.05, f.seat, SH.y0, -1.62],
      [B.climb + dUp * 0.45, f.seat, SH.y0, -1.62],
      [B.climb + dUp * 0.45 + 0.5, 0.6, SH.y0, -1.45],
      [B.climb + dUp * 0.45 + 1.5, 0.6, 0, -0.62],
      [B.climb + dUp * 0.45 + 2.1, 1.25 + f.d * 0.35, 0, -0.75 + f.d * 0.3],
    ];
    return {...f, ch, sh, draw, keys};
  });
  const famPos = (f, t) => keyed(f.keys.map(([tt, x, y, z]) => [tt, [x, y, z]]), t, lin);
  const seated = (f, t) => t > f.keys[5][0] && t < f.keys[6][0];
  const moving = (f, t) => {
    for (let i = 0; i < f.keys.length - 1; i++) {
      const [a, ...pa] = f.keys[i], [b, ...pb] = f.keys[i + 1];
      if (t > a && t < b && (pa[0] !== pb[0] || pa[1] !== pb[1] || pa[2] !== pb[2])) return true;
    }
    return false;
  };

  // ---------------------------------------------------------------- camera
  const CAM = camPath([
    [0, 3.0, 3.0, 5.7, 0.1, -0.35, -1.1, 50],
    [B.enter, 2.9, 2.85, 5.5, 0.15, -0.35, -1.1, 50],
    [B.camDown, 3.0, 2.9, 6.6, 0.2, -0.4, -1.1, 48],
    [B.descend + 2.6, 1.9, 0.9, 5.2, 0.15, -0.75, -1.1, 50],
    [B.label + 0.8, 1.7, 0.7, 5.0, 0.1, -0.8, -1.1, 50],
    [B.storm, 3.3, 1.9, 9.8, 0.1, 0.75, -1.5, 52],
    [B.calm, 3.1, 1.8, 9.4, 0.1, 0.65, -1.5, 52],
    [B.climb + 1.8, 2.5, 2.0, 6.6, 0.3, -0.2, -1.1, 52],
    [B.final, 2.3, 1.8, 6.2, 0.4, -0.2, -1.1, 52],
  ]);
  const CAM_END = camPath([[B.final, 1.4, 5.6, 2.6, 0.5, 0.0, -1.2, 50], [TL.duration, 1.3, 5.9, 2.4, 0.5, 0.0, -1.2, 50]]);

  // ---------------------------------------------------------------- overlay
  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<svg class="lines"></svg><div class="hook" id="h1"></div><div class="lbl" id="lb">IN-GROUND SAFE ROOM<small>6 ft × 5 ft · steel in concrete</small></div><div class="zzz" id="zz">z z z</div>`;
  app.appendChild(ov);
  const svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1'), lb = ov.querySelector('#lb'), zz = ov.querySelector('#zz');
  if (cfg.clean) ov.style.display = 'none';
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };
  const HOOKS = [
    {a: 0, b: B.enter + 0.6, html: 'WOULD YOU RIDE OUT<br>A <span class="hot">TORNADO</span> UNDER<br>YOUR GARAGE FLOOR?', f: 0},
    {a: B.final, b: TL.duration + 1, html: 'YOU’D NEVER KNOW<br>IT’S <span class="hot">THERE.</span>', f: 0.12},
  ];

  const render = (t) => {
    const c = t >= B.final ? CAM_END(t) : CAM(t);
    drive.visible = t >= B.final;
    const stormK = inOut(t, STORM[0], STORM[1], 0.7);
    const shake = stormK * 0.05;
    const sx = (Math.sin(t * 37) + Math.sin(t * 23.3)) * shake, sy = Math.sin(t * 29.7) * shake;
    camera.position.set(c[1] + sx, c[2] + sy, c[3]);
    camera.lookAt(c[4] + sx * 0.5, c[5] + sy * 0.5, c[6]);
    camera.fov = c[7];
    camera.updateProjectionMatrix();

    // light and sky: storm green, darker in the storm, clear blue in the morning
    const calmK = smooth((t - B.calm) / 1.0);
    scene.background.copy(SKY_STORM).lerp(SKY_DARK, stormK).lerp(SKY_CALM, calmK);
    hemi.intensity = lerp(lerp(0.95, 0.7, stormK), 1.3, calmK);
    sun.intensity = lerp(lerp(0.8, 0.4, stormK), 1.7, calmK);
    bulbBall.material.color.set(calmK > 0.5 ? '#fbf3d6' : '#fff1b8');
    bulb.rotation.z = (Math.sin(t * 2.1) * 0.06 + Math.sin(t * 7.3) * 0.25 * stormK) * (1 - calmK);
    door.scale.z = 1;
    door.position.z = GZ0 + 0.02 + stormK * (0.06 + 0.05 * Math.sin(t * 9.1)) * (Math.sin(t * 3.3) > 0 ? 1 : 0.4);

    // lid: open for the descent and for the climb out
    const open1 = smooth((t - B.lidOpen) / 0.6) * (1 - smooth((t - B.lidClose) / 0.6));
    const open2 = smooth((t - B.lidOpen2) / 0.6) * (1 - smooth((t - B.lidClose2) / 0.6));
    const op = Math.max(open1, open2);
    lid.position.set((HATCH.x0 + HATCH.x1) / 2 + op * 0.85, 0.03 + Math.sin(op * Math.PI) * 0.03, (HATCH.z0 + HATCH.z1) / 2);
    const below = t > B.descend + 1.2 && t < B.climb + 2.2;
    warm.intensity = below ? 1.2 * (0.9 + 0.1 * Math.sin(t * 13)) : 0;
    flame.visible = below;

    // family
    fam.forEach((f, i) => {
      const vis = t > f.keys[0][0];
      f.ch.mesh.visible = f.sh.visible = vis;
      if (!vis) return;
      const [x, y, z] = famPos(f, t);
      const sit = seated(f, t);
      const s = f.h / 2;
      f.ch.mesh.scale.setScalar(s);
      f.ch.mesh.position.set(x, y - (sit ? 0.36 * (f.h / 1.7) : 0), z);
      f.sh.position.set(x, y + 0.006, z);
      f.sh.scale.setScalar(f.h / 1.7);
      f.sh.visible = !sit;
      f.ch.mesh.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
      const mv = moving(f, t);
      const scared = t < B.descend + f.d + 1.5;
      const asleep = f.look === 'kid3' && t > B.zzz && t < B.calm + 0.3;
      f.draw({
        expr: asleep ? 'closed' : scared ? 'worried' : t > B.calm ? 'grin' : 'neutral',
        armL: mv ? [30 + 25 * Math.sin(t * 12 + i), 20] : [20, 10],
        armR: mv ? [30 - 25 * Math.sin(t * 12 + i), 20] : [20, 10],
        walk: mv ? t * 14 + i : null,
        sweat: scared && t > B.enter,
        lookX: -0.2,
      });
    });

    // funnel, rain, debris
    funnel.visible = stormK > 0.01;
    const fx = lerp(-22, 22, clamp01((t - STORM[0] + 0.5) / (STORM[1] - STORM[0] + 1)));
    funnel.position.set(fx, 6.6, -26);
    funnel.material.opacity = 0.92 * stormK;
    funnelTex.offset.set(t * 0.9, 0);
    const rk = Math.max(0.35 * (1 - calmK), stormK);
    let n = 0;
    for (let i = 0; i < NR && rk > 0.02; i++) {
      if (hash(i * 3.3) > rk) continue;
      const life = 0.55;
      const a = ((t + hash(i) * life) % life) / life;
      const x0 = -5 + hash(i * 1.7) * 10, z0 = -6 + hash(i * 2.9) * 9;
      P.set(x0 + a * 1.2 * (0.4 + stormK), 5.5 - a * 6.5, z0);
      Q.setFromEuler(E.set(0, 0, -0.25 - 0.3 * stormK));
      M4.compose(P, Q, S);
      rain.setMatrixAt(n++, M4);
    }
    rain.count = n;
    rain.instanceMatrix.needsUpdate = true;
    n = 0;
    for (let i = 0; i < ND && stormK > 0.05; i++) {
      const life = 1.4 + hash(i * 5.1);
      const a = ((t + hash(i * 7.3) * life) % life) / life;
      P.set(-7 + a * 14, 2.6 + hash(i * 1.9) * 3.5 + Math.sin(a * 9 + i) * 0.4, -5 + hash(i * 4.4) * 3.5);
      Q.setFromEuler(E.set(t * 7 + i, t * 5 + i * 2, t * 3));
      M4.compose(P, Q, S);
      if (hash(i * 8.8) < stormK) debris.setMatrixAt(n++, M4);
    }
    debris.count = n;
    debris.instanceMatrix.needsUpdate = true;

    renderer.render(scene, camera);
    if (cfg.clean) return {};

    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (hk) {
      if (h1.innerHTML !== hk.html) h1.innerHTML = hk.html;
      const p = hk.f ? pop(t, hk.a, 0.3) : 1;
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.1) : 1 - smooth((t - hk.b + 0.3) / 0.3);
      h1.style.transform = `scale(${0.8 + 0.2 * p})`;
    } else h1.style.opacity = 0;
    const lk = inOut(t, B.label, B.storm - 0.2, 0.15);
    lb.style.opacity = lk;
    let lines = '';
    if (lk > 0.001) {
      const p = pop(t, B.label, 0.3);
      lb.style.transform = `translate(70px, 1180px) scale(${0.7 + 0.3 * p})`;
      const a = proj([-0.55, SH.y0 + 0.9, SH.z0 + 0.05]);
      const rr = lb.getBoundingClientRect();
      lines = `<line x1="${70 + rr.width * 0.4}" y1="1180" x2="${a.x}" y2="${a.y}" opacity="${lk}"/><circle cx="${a.x}" cy="${a.y}" r="${12 * p}" opacity="${lk}"/>`;
    }
    svg.innerHTML = lines;
    const zk = inOut(t, B.zzz, B.calm, 0.3);
    zz.style.opacity = zk;
    if (zk > 0) {
      const kid = fam[1];
      const [x, y, z] = famPos(kid, t);
      const a = proj([x + 0.1, y + 0.55, z]);
      zz.style.transform = `translate(${a.x + 10}px, ${a.y - 70 - 12 * Math.sin(t * 2)}px)`;
    }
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
