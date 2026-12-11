import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl, solid} from '../loteria/world.js';
import TL from './timeline.json';

// "In movies, someone opens this door in mid-flight." Series #3 (hydrant, elevator): the myth,
// the real plug door seen from above (bigger than its hole, must move inward, ~8 psi pushing it
// out: about 20,000 lb, like 4 pickup trucks), and the 2024 door-plug blowout (4 bolts missing,
// no one seriously hurt). Narrated. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'planedoor', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));

const SHOTS = [
  {id: 'myth', start: 0, end: B.real},
  {id: 'real', start: B.real, end: B.section},
  {id: 'section', start: B.section, end: B.trucks},
  {id: 'trucks', start: B.trucks, end: B.y2024},
  {id: 'y2024', start: B.y2024, end: TL.duration},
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
const skyPaint = (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#3f86d6');
  g.addColorStop(0.55, '#9fd2f4');
  g.addColorStop(0.62, '#ffffff');
  g.addColorStop(1, '#e6f1f8');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.beginPath();
    c.ellipse(hash(i) * w, h * (0.6 + hash(i + 9) * 0.38), 30 + hash(i + 3) * 60, 10 + hash(i + 5) * 14, 0, 0, Math.PI * 2);
    c.fill();
  }
};

const WALL_Z = -1.6, DOOR_W = 1.0, HOLE_W = 0.86, DOOR_H = 1.95;
const SX = 60, PX = 100, R = 2.0, DA = Math.PI;

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const BG_CABIN = new THREE.Color('#9fd2f4'), BG_DIAG = new THREE.Color('#203a63'), BG_SKY = new THREE.Color('#6fb0e8');
  scene.background = BG_CABIN.clone();
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8a9a', 1.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.4);
  sun.position.set(3, 8, 6);
  scene.add(sun);

  const mkChar = (look, parent, h = 1.7) => {
    const ch = createChar(THREE, look);
    parent.add(ch.mesh);
    let last = '';
    ch.put = (x, y, z, s) => {
      ch.mesh.scale.setScalar(h / 2);
      ch.mesh.position.set(x, y, z);
      const k = JSON.stringify(s);
      if (k !== last) {
        last = k;
        ch.draw(s);
      }
    };
    return ch;
  };

  // ------------------------------------------------------------ cabin
  const cabin = new THREE.Group();
  scene.add(cabin);
  const skyTex = canvasTex(512, 512, skyPaint);
  const skyWall = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), new THREE.MeshBasicMaterial({map: skyTex, toneMapped: false}));
  cabin.add(at(skyWall, 0, 0.5, -9));
  const CREAM = '#efe8da';
  cabin.add(at(box(9, 0.1, 3.6, '#5a6378', 0.01), 0, -0.05, 0));
  cabin.add(at(box(9, 0.1, 3.6, '#f6f2ea', 0.01), 0, 2.45, 0));
  cabin.add(at(box(9 / 2 - HOLE_W / 2, 2.4, 0.12, CREAM, 0.015), -(9 / 2 + HOLE_W / 2) / 2, 1.2, WALL_Z));
  cabin.add(at(box(9 / 2 - HOLE_W / 2, 2.4, 0.12, CREAM, 0.015), (9 / 2 + HOLE_W / 2) / 2, 1.2, WALL_Z));
  cabin.add(at(box(HOLE_W, 2.4 - DOOR_H - 0.08, 0.12, CREAM, 0.015), 0, DOOR_H + 0.08 + (2.4 - DOOR_H - 0.08) / 2, WALL_Z));
  cabin.add(at(box(HOLE_W, 0.08, 0.12, CREAM, 0.015), 0, 0.04, WALL_Z));
  const winMat = new THREE.MeshBasicMaterial({map: skyTex, toneMapped: false});
  for (const wx of [-3.4, -2.6, -1.8, 1.8, 2.6, 3.4]) {
    cabin.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.46), winMat), wx, 1.35, WALL_Z + 0.065));
    const ring = at(solid(new THREE.TorusGeometry(0.2, 0.025, 6, 20), '#d9d2c4', 0.005), wx, 1.35, WALL_Z + 0.07);
    ring.scale.set(0.9, 1.25, 1);
    cabin.add(ring);
  }
  for (const sx of [-1, 1]) cabin.add(at(box(3.5, 0.4, 0.6, '#e2dccf', 0.015), sx * 2.75, 2.05, WALL_Z + 0.35));
  const seat = (x, z, col) => {
    cabin.add(at(box(0.5, 0.12, 0.5, col, 0.012), x, 0.45, z));
    cabin.add(at(box(0.5, 0.7, 0.12, col, 0.012), x, 0.8, z + 0.25));
    cabin.add(at(box(0.08, 0.45, 0.4, '#3a3f48', 0.008), x, 0.22, z));
  };
  for (const x of [-3.4, -2.6, -1.8, 1.8, 2.6, 3.4]) for (const z of [-0.95, -0.4]) seat(x, z, '#3557a6');
  // the door (bigger than its hole, sits on the inside of the wall)
  const door = new THREE.Group();
  door.add(at(box(DOOR_W, DOOR_H, 0.12, '#d9dde3', 0.015), 0, DOOR_H / 2, 0));
  door.add(at(box(0.5, 0.06, 0.08, '#c0392b', 0.01), 0, 1.05, 0.1));
  door.add(at(box(0.08, 0.2, 0.06, '#3a3f48', 0.006), -0.22, 1.05, 0.08));
  door.add(at(new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), winMat), 0, 1.5, 0.065));
  door.add(at(box(0.8, 0.3, 0.14, '#8a8f99', 0.012), 0, 0.3, 0.05));
  door.position.set(0, 0.0, WALL_Z + 0.12);
  cabin.add(door);
  const pax = mkChar('hoodie', cabin, 1.7);
  const flyer = mkChar('tee', cabin, 1.75);
  // wind streaks and papers for the movie version
  const NW = 34;
  const wind = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 0.7), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.6, toneMapped: false}), NW);
  const papers = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.2), new THREE.MeshBasicMaterial({color: '#fbf6ec', side: THREE.DoubleSide, toneMapped: false}), 8);
  wind.frustumCulled = papers.frustumCulled = false;
  cabin.add(wind, papers);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);

  // ------------------------------------------------------------ section (top-down)
  const sec = new THREE.Group();
  scene.add(sec);
  sec.add(at(cyl(R - 0.08, R - 0.08, 0.04, '#e9e1cf', 48, 0), SX, -0.02, 0));
  const GAP = 0.23; // half-angle of the hole (radians)
  const DOOR_A = 0.3; // half-angle of the door: bigger than the hole
  const N = 64;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const d = Math.atan2(Math.sin(a - DA), Math.cos(a - DA));
    if (Math.abs(d) < GAP) continue;
    const seg = box(R * 2 * Math.PI / N * 1.05, 0.3, 0.2, '#c8ced6', 0.012);
    seg.position.set(SX + Math.cos(a) * R, 0.15, Math.sin(a) * R);
    seg.rotation.y = -a + Math.PI / 2;
    sec.add(seg);
  }
  const furn = new THREE.Group();
  sec.add(furn);
  furn.add(at(box(2 * R - 0.25, 0.08, 0.08, '#5a6378', 0.01), SX, 0.06, 0.62));
  furn.add(at(box(2 * R * 0.78, 0.03, 1.0, '#c9b998', 0), SX, 0.03, 1.15));
  for (const [cx, cz] of [[-0.6, 1.05], [0.1, 1.15], [0.75, 1.0]]) furn.add(at(box(0.5, 0.1, 0.34, ['#8a5a34', '#3557a6', '#6b4a32'][(cx * 10 + 6) % 3 | 0], 0.008), SX + cx, 0.08, cz));
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = SX + sx * (0.4 + i * 0.34);
      furn.add(at(box(0.28, 0.08, 0.08, '#3557a6', 0.006), x, 0.08, 0.42));
      furn.add(at(box(0.28, 0.08, 0.36, '#3557a6', 0.006), x, 0.08, 0.2));
    }
    furn.add(at(box(0.7, 0.08, 0.26, '#e2dccf', 0.008), SX + sx * 0.95, 0.08, -1.2));
  }
  const plug = new THREE.Group();
  const DN = 9;
  for (let i = 0; i < DN; i++) {
    const a = DA - DOOR_A + (i / (DN - 1)) * DOOR_A * 2;
    const seg = box(R * 2 * DOOR_A / (DN - 1) * 1.08, 0.26, 0.14, '#ffb23f', 0.012);
    seg.position.set(Math.cos(a) * (R - 0.17), 0.15, Math.sin(a) * (R - 0.17));
    seg.rotation.y = -a + Math.PI / 2;
    plug.add(seg);
  }
  plug.position.set(SX, 0, 0);
  sec.add(plug);
  // stop pads where the door bears on the frame
  for (const s of [-1, 1]) {
    const a = DA + s * (GAP + 0.04);
    sec.add(at(box(0.12, 0.32, 0.12, '#d93b30', 0.01), SX + Math.cos(a) * (R - 0.08), 0.16, Math.sin(a) * (R - 0.08)));
  }
  const arrows = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.08), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}));
    shaft.position.x = -0.25;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 10), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}));
    head.rotation.z = Math.PI / 2;
    head.position.x = -0.55;
    g.add(shaft, head);
    sec.add(g);
    arrows.push(g);
  }
  // four pickup trucks pressing the door shut (inside the cabin, comic)
  const truck = (col) => {
    const g = new THREE.Group();
    g.add(at(box(0.62, 0.16, 0.3, col, 0.012), 0, 0.12, 0));
    g.add(at(box(0.22, 0.14, 0.28, col, 0.012), -0.08, 0.27, 0));
    g.add(at(box(0.2, 0.1, 0.29, '#bfe3f5', 0.008), -0.1, 0.27, 0));
    for (const [wx, wz] of [[-0.2, 0.15], [0.2, 0.15], [-0.2, -0.15], [0.2, -0.15]]) {
      const w = cyl(0.07, 0.07, 0.05, '#26242e', 12, 0.006);
      w.rotation.x = Math.PI / 2;
      g.add(at(w, wx, 0.07, wz));
    }
    sec.add(g);
    return g;
  };
  const trucks = ['#d64545', '#3557a6', '#3aa76d', '#f2b134'].map(truck);

  // ------------------------------------------------------------ the 2024 jet
  const jet = new THREE.Group();
  scene.add(jet);
  const cloudTex = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#eef6fb';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = 'rgba(200,220,235,0.7)';
      c.beginPath();
      c.ellipse(hash(i) * w, hash(i + 4) * h, 40 + hash(i + 2) * 70, 12 + hash(i + 6) * 18, 0, 0, Math.PI * 2);
      c.fill();
    }
  });
  cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
  cloudTex.repeat.set(3, 2);
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshBasicMaterial({map: cloudTex, toneMapped: false}));
  clouds.rotation.x = -Math.PI / 2;
  jet.add(at(clouds, PX, -4, -6));
  const body = new THREE.Group();
  const fus = cyl(0.62, 0.62, 6.4, '#f4f4f6', 28, 0.02);
  fus.rotation.z = Math.PI / 2;
  body.add(fus);
  const nose = solid(new THREE.SphereGeometry(0.62, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), '#f4f4f6', 0.02);
  nose.rotation.z = -Math.PI / 2;
  nose.scale.set(1.5, 1, 1);
  body.add(at(nose, 3.2, 0, 0));
  const tailc = cyl(0.62, 0.12, 1.6, '#f4f4f6', 24, 0.02);
  tailc.rotation.z = Math.PI / 2;
  body.add(at(tailc, -4.0, 0.12, 0));
  const fin = box(1.3, 1.5, 0.08, '#3557a6', 0.015);
  fin.rotation.z = -0.5;
  body.add(at(fin, -4.0, 1.0, 0));
  const wing = box(1.4, 0.06, 4.6, '#dfe3e8', 0.015);
  wing.rotation.y = 0.45;
  body.add(at(wing, 0.2, -0.3, 0));
  for (const ez of [-1.2, 1.2]) {
    const eng = cyl(0.24, 0.22, 0.9, '#c8ced6', 18, 0.015);
    eng.rotation.z = Math.PI / 2;
    body.add(at(eng, 0.9 + Math.abs(ez) * 0.2, -0.58, ez));
  }
  body.add(at(box(6.0, 0.03, 0.02, '#3557a6', 0), 0, -0.1, 0.62));
  for (let i = 0; i < 24; i++) {
    const wx = -2.7 + i * 0.24;
    if (Math.abs(wx - 0.9) < 0.18) continue;
    body.add(at(box(0.09, 0.13, 0.02, '#2a3348', 0), wx, 0.16, 0.615));
  }
  const PLUG = {x: 0.9, y: 0.05};
  body.add(at(box(0.34, 0.6, 0.02, '#0d0f16', 0), PLUG.x, PLUG.y, 0.612));
  const panel = box(0.34, 0.6, 0.05, '#f4f4f6', 0.008);
  body.add(panel);
  body.position.set(PX, 0, 0);
  jet.add(body);

  // ------------------------------------------------------------ cameras
  const CAMS = {
    myth: camPath([[0, 0.9, 1.25, 2.9, -0.05, 1.05, WALL_Z, 58], [B.real, 0.8, 1.2, 2.7, -0.05, 1.05, WALL_Z, 58]]),
    real: camPath([[B.real, 1.1, 1.3, 3.1, 0.0, 1.05, WALL_Z, 56], [B.section, 0.9, 1.25, 2.8, 0.0, 1.05, WALL_Z, 56]]),
    section: camPath([[B.section, SX, 10.4, 0.001, SX, 0, 0, 46], [B.trucks, SX, 9.6, 0.001, SX, 0, 0, 46]]),
    trucks: camPath([[B.trucks, SX + 1.3, 3.0, 2.7, SX - 1.35, 0.3, 0, 46], [B.y2024, SX + 1.1, 2.8, 2.4, SX - 1.35, 0.3, 0, 46]]),
    y2024: camPath([[B.y2024, PX + 2.2, -0.6, 7.6, PX + 0.2, 0.2, 0, 50], [B.blow, PX + 1.8, -0.4, 6.4, PX + 0.6, 0.15, 0, 48], [TL.duration, PX + 1.4, -0.3, 5.9, PX + 0.6, 0.15, 0, 48]]),
  };

  // ------------------------------------------------------------ overlay
  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div><div class="note" id="nt" style="top:1530px;color:#fff"></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1'), nt = ov.querySelector('#nt');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.plugs, b: B.trucks - 0.1, html: 'PLUG DOOR<small>bigger than its hole</small>', anchor: [SX - (R - 0.12), 0.3, -0.35], box: [50, 250]},
    {a: B.inward, b: B.trucks - 0.1, html: 'TO OPEN, IT MUST<br>MOVE IN FIRST', anchor: [SX - (R - 0.6), 0.3, 0.25], box: [50, 1480]},
    {a: B.pressure, b: B.trucks - 0.1, html: 'CABIN AIR<small>about 8 psi more<br>than outside</small>', anchor: [SX + 0.2, 0.3, -0.55], box: [560, 1480]},
    {a: B.lb, b: B.trucks - 0.1, html: '≈ 20,000 LB<small>pushing it shut</small>', anchor: [SX - (R - 0.95), 0.3, -0.2], box: [600, 250]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.real - 0.05, html: 'IN MOVIES, SOMEONE<br>OPENS THIS <span class="hot">DOOR.</span>', f: 0},
    {a: B.real + 0.05, b: B.section - 0.1, html: 'IN REAL LIFE,<br>IT WON’T <span class="hot">BUDGE.</span>', f: 0.12},
    {a: B.trucks + 0.05, b: B.y2024 - 0.05, html: 'LIKE 4 PICKUP TRUCKS<br>PUSHING IT <span class="hot">SHUT.</span>', f: 0.12},
    {a: B.y2024 + 0.05, b: B.bolts - 0.05, html: '2024: A DOOR PLUG<br><span class="hot">DID</span> BLOW OUT.', f: 0.12},
    {a: B.bolts, b: B.hurt - 0.05, html: '4 BOLTS WERE<br><span class="hot">MISSING.</span>', f: 0.12},
    {a: B.hurt, b: TL.duration + 1, html: 'NO ONE WAS<br><span class="hot">SERIOUSLY HURT.</span>', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };
  const shotAt = (t) => SHOTS.find((s) => t >= s.start && t < s.end) || SHOTS[SHOTS.length - 1];

  const render = (t) => {
    const sh = shotAt(t).id;
    const c = CAMS[sh](t);
    const shake = sh === 'myth' ? 0.035 : 0;
    const sx = Math.sin(t * 37) * shake, sy = Math.sin(t * 29) * shake;
    camera.up.set(0, sh === 'section' ? 0 : 1, sh === 'section' ? -1 : 0);
    camera.position.set(c[1] + sx, c[2] + sy, c[3]);
    camera.lookAt(c[4] + sx, c[5] + sy, c[6]);
    camera.fov = c[7];
    camera.updateProjectionMatrix();
    cabin.visible = sh === 'myth' || sh === 'real';
    sec.visible = sh === 'section' || sh === 'trucks';
    jet.visible = sh === 'y2024';
    scene.background.copy(sh === 'section' || sh === 'trucks' ? BG_DIAG : sh === 'y2024' ? BG_SKY : BG_CABIN);

    // cabin: open in the movie, stuck in real life
    if (cabin.visible) {
      const myth = sh === 'myth';
      door.visible = !myth;
      const tug = sh === 'real' && t > B.pull ? Math.sin(t * 22) * 0.004 : 0;
      door.position.set(tug, 0, WALL_Z + 0.12);
      pax.mesh.visible = !myth;
      flyer.mesh.visible = myth;
      if (!myth) {
        const pulling = t > B.pull;
        pax.put(-0.45, 0, WALL_Z + 0.6, {expr: pulling ? 'worried' : 'neutral', armL: pulling ? [85, 95] : [20, 10], armR: pulling ? [90, 100] : [20, 10], lean: pulling ? -8 + Math.sin(t * 22) * 1.5 : 0, sweat: pulling && t > B.pull + 0.8, lookX: -0.2});
      } else {
        flyer.put(-0.7, 0, WALL_Z + 0.95, {expr: 'shock', armL: [150, 170], armR: [100, 110], lean: -14 + Math.sin(t * 9) * 3, lookX: -0.4});
      }
      for (const ch of [pax, flyer]) ch.mesh.rotation.y = Math.atan2(camera.position.x - ch.mesh.position.x, camera.position.z - ch.mesh.position.z);
      let n = 0;
      if (myth) {
        for (let i = 0; i < NW; i++) {
          const life = 0.5;
          const a = ((t + hash(i) * life) % life) / life;
          const x0 = (hash(i * 3.3) - 0.5) * 5, y0 = 0.3 + hash(i * 5.1) * 1.9, z0 = 1.6;
          P.set(lerp(x0, (hash(i * 7.7) - 0.5) * 0.5, a), lerp(y0, 1.0 + (hash(i * 2.2) - 0.5) * 1.2, a), lerp(z0, WALL_Z - 0.6, a));
          Q.setFromEuler(E.set(0, Math.atan2(-P.x, 1), 0));
          M4.compose(P, Q, S);
          wind.setMatrixAt(n++, M4);
        }
      }
      wind.count = n;
      wind.instanceMatrix.needsUpdate = true;
      n = 0;
      if (myth) {
        for (let i = 0; i < 8; i++) {
          const life = 0.9;
          const a = ((t + hash(i * 1.9) * life) % life) / life;
          P.set(lerp((hash(i * 4.1) - 0.5) * 3, 0, a * a), lerp(0.6 + hash(i) * 1.4, 1.1, a) + Math.sin(a * 9 + i) * 0.1, lerp(1.2, WALL_Z - 1.2, a * a));
          Q.setFromEuler(E.set(t * 6 + i, t * 4 + i, 0));
          M4.compose(P, Q, S);
          papers.setMatrixAt(n++, M4);
        }
      }
      papers.count = n;
      papers.instanceMatrix.needsUpdate = true;
    }

    // section: the plug moves in, gets pushed back out; arrows push outward
    if (sec.visible) {
      const inK = smooth((t - B.inward) / 0.6) * (1 - smooth((t - B.pressure + 0.2) / 0.5));
      plug.position.set(SX + inK * 0.45, 0, 0);
      const pk = smooth((t - B.pressure) / 0.3);
      arrows.forEach((g, i) => {
        const a = DA + (i - 3) * 0.1;
        const r = R - 0.75 - 0.12 * Math.sin(t * 6 + i);
        g.position.set(SX + Math.cos(a) * r, 0.32, Math.sin(a) * r);
        g.rotation.y = Math.PI - a;
        g.scale.setScalar(Math.max(0.001, pk * (sh === 'section' ? 1 : 0.6)));
      });
      furn.visible = sh === 'section';
      trucks.forEach((tr, i) => {
        const k = sh === 'trucks' ? pop(t, [B.t1, B.t2, B.t3, B.t4][i], 0.3) : 0;
        tr.visible = k > 0.01;
        const row = i % 2, lvl = Math.floor(i / 2);
        tr.position.set(SX - (R - 0.62), 0.02 + lvl * 0.33, (row - 0.5) * 0.4);
        tr.rotation.y = 0;
        tr.scale.setScalar(Math.max(0.001, k));
      });
    }

    // the 2024 jet: the plug panel leaves on "blow"
    if (jet.visible) {
      cloudTex.offset.set(t * 0.35, 0);
      body.position.y = Math.sin(t * 0.8) * 0.05;
      const k = clamp01((t - B.blow) / 1.6);
      panel.position.set(PLUG.x - k * 3.5, PLUG.y + k * 0.4 - k * k * 1.6, 0.64 + k * 2.2);
      panel.rotation.set(k * 6, k * 4, k * 3);
    }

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
    const note = sh === 'trucks' ? 'a pickup weighs about 5,000 lb' : '';
    nt.style.color = '#1d1b2e';
    if (nt.textContent !== note) nt.textContent = note;
    nt.style.opacity = note ? clamp01((t - B.t4) / 0.3) : 0;
    let lines = '';
    LBL.forEach((l, i) => {
      const el = lblEls[i];
      const k = sh === 'section' ? inOut(t, l.a, l.b, 0.15) : 0;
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
