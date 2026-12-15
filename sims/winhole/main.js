import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl} from '../loteria/world.js';
import TL from './timeline.json';

// "There's a tiny hole in almost every airplane window." Series #12 (batch 2, #2): the bleed hole.
// Front view of a cabin window, then a cross-section: three panes, cabin air through the hole in the
// middle pane loads the OUTER pane, the middle pane is the backup, moisture escapes. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'winhole', subtitle: ''}, director: {enabled: false}, watermark: ''};
const sm = (t, a, d) => smooth((t - a) / d);
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const X0 = 40, HOLE_Y = 0.35, H = 2.4;
const XO = -0.5, XM = 0, XI = 0.5; // outer, middle, inner pane

const camPath = (keys) => (t) => {
  if (t <= keys[0][0]) return keys[0].slice(1);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t <= b[0]) {
      const k = easeInOutCubic((t - a[0]) / (b[0] - a[0]));
      return a.slice(1).map((v, j) => lerp(v, b[j + 1], k));
    }
  }
  return keys[keys.length - 1].slice(1);
};
const CAM = camPath([
  [0, 0, 1.9, 5.6, 0, 1.75, 0, 50],
  [B.name - 0.1, 0, 1.4, 3.3, 0, 1.0, 0, 50],
  [B.name + 0.4, 0, 1.2, 3.1, 0, 0.9, 0, 50],
  [B.layers - 0.05, 0, 1.2, 3.1, 0, 0.9, 0, 50],
  [B.layers + 0.4, X0 + 0.1, 1.25, 5.6, X0, 1.2, 0, 50],
  [B.hole - 0.1, X0 + 0.1, 1.25, 5.6, X0, 1.2, 0, 50],
  [B.hole + 0.7, X0 - 0.05, 0.55, 2.2, X0 - 0.05, 0.4, 0, 50],
  [B.load - 0.1, X0 - 0.05, 0.65, 2.3, X0 - 0.05, 0.5, 0, 50],
  [B.load + 0.7, X0, 1.3, 5.2, X0, 1.2, 0, 50],
  [B.moisture - 0.1, X0, 1.3, 5.2, X0, 1.2, 0, 50],
  [B.moisture + 0.7, X0 - 0.05, 0.6, 2.4, X0 - 0.05, 0.4, 0, 50],
  [B.job - 0.1, X0 - 0.05, 0.6, 2.4, X0 - 0.05, 0.4, 0, 50],
  [B.job + 0.1, 0, 1.2, 3.1, 0, 0.9, 0, 50],
  [TL.duration, 0, 1.15, 2.4, 0, 0.88, 0, 50],
]);

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d9d2c2');
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8a8a', 1.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.0);
  sun.position.set(2, 6, 5);
  scene.add(sun);

  // ---- front view: cabin wall, window with sky, the hole, a passenger
  const skyCv = document.createElement('canvas');
  skyCv.width = 256;
  skyCv.height = 360;
  {
    const c = skyCv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, 360);
    g.addColorStop(0, '#3f86d8');
    g.addColorStop(1, '#bfe0f6');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 360);
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [x, y, r] of [[60, 250, 46], [110, 265, 56], [170, 255, 48], [215, 275, 40], [80, 130, 26], [120, 140, 32], [190, 90, 22]]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  }
  const skyTex = new THREE.CanvasTexture(skyCv);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.add(at(box(5, 3.6, 0.2, '#efe6d4', 0), 0, 1.8, -0.1));
  scene.add(at(box(5, 0.3, 0.3, '#cfc6b2', 0), 0, 0.15, 0));
  const frameC = '#ddd3bd';
  scene.add(at(box(1.9, 0.2, 0.18, frameC, 0.01), 0, 0.72, 0.05));
  scene.add(at(box(1.9, 0.2, 0.18, frameC, 0.01), 0, 2.78, 0.05));
  scene.add(at(box(0.2, 2.1, 0.18, frameC, 0.01), -0.85, 1.75, 0.05));
  scene.add(at(box(0.2, 2.1, 0.18, frameC, 0.01), 0.85, 1.75, 0.05));
  scene.add(at(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.1), new THREE.MeshBasicMaterial({map: skyTex, toneMapped: false})), 0, 1.75, 0.03));
  const holeDot = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), new THREE.MeshBasicMaterial({color: '#1d1b2e', toneMapped: false}));
  scene.add(at(holeDot, 0, 0.98, 0.04));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.125, 28), new THREE.MeshBasicMaterial({color: '#ffb23f', transparent: true, toneMapped: false}));
  scene.add(at(ring, 0, 0.98, 0.05));
  scene.add(at(box(1.1, 1.8, 0.5, '#4a5a72', 0.02), 1.7, 0.9, 0.3));
  scene.add(at(box(0.9, 0.5, 0.5, '#4a5a72', 0.02), 1.7, 1.95, 0.3));
  const pax = createChar(THREE, 'tourist');
  pax.mesh.scale.setScalar(0.62);
  pax.mesh.position.set(1.75, 0.95, 0.6);
  scene.add(pax.mesh);
  pax.draw({expr: 'smug', armL: [20, 10], armR: [60, 40], lookX: -0.8});

  // ---- cross-section (to the right of the cabin)
  const xs = new THREE.Group();
  xs.position.set(X0, 0, 0);
  scene.add(xs);
  xs.add(at(box(6, 6, 0.1, '#1f3a68', 0), -3.56, 1.2, -0.5));
  xs.add(at(box(6, 6, 0.1, '#efe6d4', 0), 3.56, 1.2, -0.5));
  xs.add(at(box(1.12, 6, 0.1, '#dfe9f0', 0), 0, 1.2, -0.5));
  xs.add(at(box(1.8, 0.7, 0.7, '#9aa3ad', 0.012), 0, -0.35, 0));
  xs.add(at(box(1.8, 0.7, 0.7, '#9aa3ad', 0.012), 0, H + 0.35, 0));
  const pane = (x, col, y0, y1, th = 0.12) => xs.add(at(box(th, y1 - y0, 0.7, col, 0.01), x, (y0 + y1) / 2, 0));
  const OUTER = '#7fc4ee', MID = '#9fd8b0', INNER = '#d8d0e8';
  const outerM = at(box(0.14, H, 0.7, OUTER, 0.01), XO, H / 2, 0);
  xs.add(outerM);
  pane(XM, MID, 0, HOLE_Y - 0.06);
  pane(XM, MID, HOLE_Y + 0.06, H);
  pane(XI, INNER, 0, H);
  const outerGlow = new THREE.Mesh(new THREE.BoxGeometry(0.26, H + 0.1, 0.78), new THREE.MeshBasicMaterial({color: '#ffd84a', transparent: true, opacity: 0, depthWrite: false, toneMapped: false}));
  outerGlow.position.set(XO, H / 2, 0);
  outerGlow.renderOrder = 4;
  xs.add(outerGlow);
  const midGlow = outerGlow.clone();
  midGlow.material = outerGlow.material.clone();
  midGlow.position.x = XM;
  xs.add(midGlow);
  const holeRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 28), new THREE.MeshBasicMaterial({color: '#ffb23f', transparent: true, toneMapped: false}));
  holeRing.rotation.y = Math.PI / 2;
  holeRing.position.set(XM, HOLE_Y, 0.36);
  xs.add(holeRing);
  const crackMat = new THREE.MeshBasicMaterial({color: '#1d1b2e', toneMapped: false});
  const cracks = [[0.9, 0.6, 0.5], [1.15, -0.5, 0.45], [1.5, 0.3, 0.4], [1.0, 1.2, 0.35]].map(([y, rz, len]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, len, 0.02), crackMat);
    m.position.set(XO - 0.01, y, 0.37);
    m.rotation.z = rz;
    xs.add(m);
    return m;
  });
  const arrows = [];
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 10), new THREE.MeshBasicMaterial({color: '#e0462f', toneMapped: false}));
    a.rotation.z = Math.PI / 2;
    a.userData = {y: 0.7 + i * 0.5};
    xs.add(a);
    arrows.push(a);
  }

  // molecules (instanced; each carries a colour)
  const NM = 150;
  const mol = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}), NM);
  mol.frustumCulled = false;
  xs.add(mol);
  const OUT_C = new THREE.Color('#ffffff'), CAB_C = new THREE.Color('#f28c28'), WET_C = new THREE.Color('#38c8ff');
  for (let i = 0; i < NM; i++) mol.setColorAt(i, CAB_C);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<svg class="lines"></svg><div class="hook" id="h1"></div>`;
  app.appendChild(ov);
  const svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.name, b: B.layers - 0.1, html: 'BLEED HOLE', anchor: [0, 0.98, 0.05], box: [560, 1180]},
    {a: B.layers + 0.3, b: B.outer + 0.9, html: 'LAYERS', anchor: [X0 + XM, 2.0, 0.37], box: [380, 1450]},
    {a: B.outer, b: B.hole - 0.1, html: 'OUTER PANE', anchor: [X0 + XO, 1.9, 0.37], box: [60, 1450]},
    {a: B.hole + 0.5, b: B.air + 1.4, html: 'MIDDLE PANE<small>hole in it</small>', anchor: [X0 + XM, HOLE_Y, 0.37], box: [540, 1300]},
    {a: B.load, b: B.load + 2.0, html: 'OUTER PANE<small>carries the load</small>', anchor: [X0 + XO, 1.2, 0.37], box: [60, 1450]},
    {a: B.backup + 0.2, b: B.moisture - 0.1, html: 'MIDDLE PANE<small>the backup</small>', anchor: [X0 + XM, 1.5, 0.37], box: [540, 1450]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.name, html: 'THIS TINY HOLE IS ON<br>PLANE WINDOWS.<br><span class="hot">WHY?</span>', f: 0},
    {a: B.name, b: B.layers, html: 'IT’S THERE<br><span class="hot">ON PURPOSE.</span>', f: 0.12},
    {a: B.layers, b: B.hole, html: 'THREE LAYERS.<br>THE <span class="hot">OUTER</span> ONE<br>HOLDS THE PRESSURE.', f: 0.12},
    {a: B.hole, b: B.backup, html: 'CABIN AIR LOADS<br>THE <span class="hot">OUTER</span> PANE.', f: 0.12},
    {a: B.backup, b: B.moisture, html: 'THE MIDDLE ONE<br>IS THE <span class="hot">BACKUP.</span>', f: 0.12},
    {a: B.moisture, b: B.job, html: 'IT ALSO LETS<br><span class="hot">MOISTURE</span> OUT.', f: 0.12},
    {a: B.job, b: TL.duration + 1, html: 'TINY HOLE.<br><span class="hot">BIG JOB.</span>', f: 0.12},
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
    const front = t < B.layers || t >= B.job + 0.1;
    scene.background.set(front ? '#d9d2c2' : '#202431');

    // front view bits
    ring.material.opacity = front ? 0.5 + 0.5 * Math.sin(t * 6) ** 2 : 0;
    ring.scale.setScalar(1 + 0.12 * Math.sin(t * 6));

    // cross-section state
    const air = sm(t, B.air, 0.6);                                     // cabin air reaches the gap
    const load = sm(t, B.load - 0.3, 0.5) * (1 - sm(t, B.fails, 0.2));   // outer pane carries the load
    const fail = sm(t, B.fails, 0.25);
    const mid = fail * (1 - sm(t, B.moisture, 0.5));                    // middle pane takes the load
    outerGlow.material.opacity = Math.max(inOut(t, B.outer, B.hole - 0.2, 0.2) * 0.4, load * 0.35 * (0.6 + 0.4 * Math.sin(t * 5)));
    midGlow.material.opacity = Math.max(inOut(t, B.hole, B.air + 1.0, 0.2) * 0.3, mid * 0.35 * (0.6 + 0.4 * Math.sin(t * 5)));
    holeRing.material.opacity = t >= B.hole - 0.3 && t < B.backup ? 0.5 + 0.5 * Math.sin(t * 6) ** 2 : t >= B.moisture && t < B.job ? 0.8 : 0;
    cracks.forEach((m) => { m.visible = fail > 0.05; m.material.opacity = 1; });
    outerM.position.x = XO - 0.03 * load * (1 - fail) - 0.06 * fail;
    arrows.forEach((a, i) => {
      const onOuter = load > 0.02, onMid = mid > 0.02;
      a.visible = onOuter || onMid;
      const x = onOuter ? XO - 0.2 - 0.1 * Math.sin(t * 8 + i) : XM - 0.15 - 0.1 * Math.sin(t * 8 + i);
      a.position.set(x, a.userData.y, 0.36);
    });

    let n = 0;
    const put = (x, y, z, col, s = 1) => {
      P.set(x, y, z);
      M4.compose(P, Q, S1.set(s, s, s));
      mol.setMatrixAt(n, M4);
      mol.setColorAt(n, col);
      n++;
    };
    const jit = (i, amp, f) => [amp * Math.sin(t * f + i * 2.1), amp * Math.cos(t * f * 0.8 + i * 3.7)];
    if (!front) {
      // outside: few, thin
      for (let i = 0; i < 6; i++) { const [jx, jy] = jit(i, 0.18, 1.6); put(-0.95 - hash(i * 3.3) * 0.9 + jx, 0.2 + hash(i * 5.1) * 2.1 + jy, (hash(i * 7.9) - 0.5) * 0.3, OUT_C); }
      // cabin: many
      for (let i = 0; i < 46; i++) { const [jx, jy] = jit(i + 20, 0.12, 2.4); put(0.75 + hash(i * 2.7) * 1.4 + jx, 0.1 + hash(i * 6.3) * 2.2 + jy, (hash(i * 8.7) - 0.5) * 0.3, CAB_C); }
      // gap between middle and inner: cabin-pressure air
      for (let i = 0; i < 12; i++) { const [jx, jy] = jit(i + 60, 0.07, 2.2); put(0.15 + hash(i * 4.1) * 0.22 + jx, 0.1 + hash(i * 9.3) * 2.2 + jy, (hash(i * 5.9) - 0.5) * 0.3, CAB_C); }
      // gap between outer and middle: starts thin, fills with cabin air through the hole
      const nL = Math.round(lerp(3, 12, air));
      for (let i = 0; i < nL; i++) { const [jx, jy] = jit(i + 90, 0.07, 2.2); put(-0.37 + hash(i * 3.9) * 0.24 + jx, 0.1 + hash(i * 7.7) * 2.2 + jy, (hash(i * 6.1) - 0.5) * 0.3, i < 3 ? OUT_C : CAB_C); }
      // air streaming through the hole
      if (t >= B.hole && t < B.moisture - 0.2) {
        for (let i = 0; i < 6; i++) { const u = (t * 0.7 + i / 6) % 1; put(lerp(0.35, -0.35, u), HOLE_Y + 0.02 * Math.sin(u * 12 + i), 0.02, CAB_C, 1.3); }
      }
      // moisture drifting out through the hole, toward the cabin
      if (t >= B.moisture) {
        for (let i = 0; i < 8; i++) { const u = (t * 0.6 + i / 8) % 1; put(lerp(-0.35, 1.1, u), HOLE_Y + 0.04 * Math.sin(u * 10 + i) + 0.35 * (1 - Math.min(1, u * 3)) * (hash(i) - 0.3), 0.02, WET_C, 1.4); }
      }
    }
    mol.count = n;
    mol.instanceMatrix.needsUpdate = true;
    if (mol.instanceColor) mol.instanceColor.needsUpdate = true;

    renderer.render(scene, camera);
    if (cfg.clean) return {};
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
