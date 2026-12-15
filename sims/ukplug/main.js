import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {at, box, cyl} from '../loteria/world.js';
import TL from './timeline.json';

// "Every British plug has a fuse inside." Series #13 (batch 2, #3: UK-identity topic).
// Plug with a visible fuse / a plug without one / the ring circuit loop / 32 A vs a thin appliance cable /
// 3 A and 13 A fuses / a fault: the little fuse blows first and the cable stays safe. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'ukplug', subtitle: ''}, director: {enabled: false}, watermark: ''};
const sm = (t, a, d) => smooth((t - a) / d);
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const ZA = 0, ZB = 15, ZC = 30, ZE = -30, ZF = 60;

const SHOTS = [
  {id: 'A', a: 0, b: B.many, cam: (t) => { const k = smooth(t / B.many); return [ZA + lerp(0.6, 0.2, k), 1.0, lerp(7.4, 6.4, k), ZA, 0.75, 0, 50]; }},
  {id: 'B', a: B.many, b: B.ring, cam: () => [ZB, 0.9, 7.8, ZB, 0.6, 0, 52]},
  {id: 'C', a: B.ring, b: B.amps, cam: (t) => { const k = smooth((t - B.ring) / (B.amps - B.ring)); return [ZC, lerp(12.8, 11.4, k), 0.01, ZC, 0, 0, 52]; }},
  {id: 'D', a: B.amps, b: B.fuse, cam: (t) => { const k = smooth((t - B.amps) / (B.fuse - B.amps)); return [ZF, lerp(2.2, 2.0, k), lerp(7.6, 7.0, k), ZF, 1.7, 0, 52]; }},
  {id: 'E', a: B.fuse, b: B.wrong, cam: (t) => { const k = smooth((t - B.fuse) / (B.wrong - B.fuse)); return [ZE, 0.9, lerp(6.4, 5.6, k), ZE, 0.9, 0, 50]; }},
  {id: 'F', a: B.wrong, b: B.back, cam: (t) => { const k = smooth((t - B.wrong) / (B.back - B.wrong)); return [ZF, lerp(2.0, 2.1, k), lerp(7.0, 6.6, k), ZF, 1.7, 0, 52]; }},
  {id: 'A2', a: B.back, b: TL.duration + 1, cam: (t) => { const k = smooth((t - B.back) / 2); return [ZA + lerp(0.2, -0.3, k), 1.0, lerp(6.4, 6.9, k), ZA, 0.75, 0, 50]; }},
];

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#dfe3e8');
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8a8a', 1.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.1);
  sun.position.set(2, 6, 5);
  scene.add(sun);

  const trans = (w, h, d, color, op, order = 3) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({color, transparent: true, opacity: op, depthWrite: false, toneMapped: false}));
    m.renderOrder = order;
    return m;
  };
  const edges = (mesh, color = '#1d1b2e') => {
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({color}));
    mesh.add(l);
    return mesh;
  };
  const INK = '#1d1b2e', BRASS = '#d8b04a', STEEL = '#c9ced6';

  // a BS 1363-style plug: pins up, translucent body so the fuse shows; 'fuse' = cartridge with a filament
  const makePlug = (rating, capColor) => {
    const g = new THREE.Group();
    g.add(edges(at(trans(1.3, 1.4, 0.9, '#f4f4f4', 0.42), 0, 0, 0)));
    g.add(at(box(1.3, 0.12, 0.9, '#e4e4e4', 0.012), 0, 0.7, 0));
    for (const x of [-0.38, 0.38]) g.add(at(box(0.11, 0.5, 0.1, STEEL, 0.008), x, 1.0, 0.2));
    g.add(at(box(0.13, 0.62, 0.13, STEEL, 0.008), 0, 1.06, -0.22));
    g.add(at(box(0.5, 0.28, 0.5, INK, 0.01), 0, -0.84, 0));
    const fuse = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.6, 14), new THREE.MeshBasicMaterial({color: '#cfe9f5', transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false}));
    glass.rotation.z = Math.PI / 2;
    glass.renderOrder = 4;
    fuse.add(glass);
    for (const s of [-1, 1]) {
      const cap = cyl(0.16, 0.16, 0.08, capColor, 12, 0.005);
      cap.rotation.z = Math.PI / 2;
      fuse.add(at(cap, s * 0.34, 0, 0));
    }
    const fil = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.035, 0.035), new THREE.MeshBasicMaterial({color: '#3a3a3a', toneMapped: false}));
    fil.renderOrder = 5;
    fuse.add(fil);
    const stubL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.035), fil.material);
    stubL.position.x = -0.18;
    const stubR = stubL.clone();
    stubR.position.x = 0.18;
    stubL.visible = stubR.visible = false;
    fuse.add(stubL, stubR);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), new THREE.MeshBasicMaterial({color: '#fff4a0', transparent: true, opacity: 0, depthWrite: false, toneMapped: false}));
    flash.renderOrder = 6;
    fuse.add(flash);
    fuse.position.set(0, -0.1, 0);
    g.add(fuse);
    g.userData = {fil, stubL, stubR, flash, glass, fuse};
    scene.add(g);
    return g;
  };
  const plugA = makePlug('13', '#8a5a34');
  plugA.position.set(ZA, 0, 0);
  plugA.scale.setScalar(1.7);
  const plugB = makePlug('13', '#8a5a34');
  plugB.position.set(ZB, -1.6, 0);
  plugB.scale.setScalar(1.15);
  const plugF = makePlug('13', '#8a5a34');
  plugF.position.set(ZF, 2.15, 0);

  // B: a typical 2-pin plug without a fuse
  const gen = new THREE.Group();
  gen.add(at(box(1.15, 1.2, 0.8, '#9aa3ad', 0.02), 0, 0, 0));
  for (const x of [-0.25, 0.25]) gen.add(at(cyl(0.065, 0.065, 0.5, STEEL, 10, 0.005), x, 0.85, 0));
  gen.add(at(box(0.45, 0.26, 0.45, INK, 0.01), 0, -0.72, 0));
  gen.position.set(ZB, 2.0, 0);
  gen.scale.setScalar(1.15);
  scene.add(gen);

  // C: house plan with a ring circuit
  const CU = [-2.4, -3.4];
  scene.add(at(box(6.2, 0.1, 8.4, '#efe6d4', 0), ZC, -0.05, 0));
  const wall = (w, d, x, z, h = 0.35) => scene.add(at(box(w, h, d, '#c9bba0', 0.01), ZC + x, h / 2, z));
  wall(6.2, 0.14, 0, -4.2); wall(6.2, 0.14, 0, 4.2); wall(0.14, 8.4, -3.1, 0); wall(0.14, 8.4, 3.1, 0);
  wall(3.2, 0.1, -1.5, 0.4, 0.3); wall(0.1, 2.6, 0.1, -1.0, 0.3); wall(2.6, 0.1, 1.8, 2.4, 0.3);
  const copper = '#d98a3a';
  const seg = (x0, z0, x1, z1) => scene.add(at(box(Math.abs(x1 - x0) + 0.08, 0.07, Math.abs(z1 - z0) + 0.08, copper, 0.005), ZC + (x0 + x1) / 2, 0.14, (z0 + z1) / 2));
  seg(-2.4, -3.4, 2.4, -3.4); seg(2.4, -3.4, 2.4, 3.4); seg(2.4, 3.4, -2.4, 3.4); seg(-2.4, 3.4, -2.4, -3.4);
  const SOCK = [[2.4, -2.0], [2.4, 0.2], [2.4, 2.4], [0.4, 3.4], [-2.4, 2.2], [-2.4, 0.2], [-1.0, -3.4], [1.2, -3.4]];
  for (const [x, z] of SOCK) scene.add(at(box(0.4, 0.2, 0.4, '#ffffff', 0.015), ZC + x, 0.2, z));
  scene.add(at(box(0.9, 0.3, 0.7, '#3a3f4a', 0.02), ZC + CU[0], 0.2, CU[1] + 0.1));
  const NR = 36;
  const ringDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({color: '#ffe36a', toneMapped: false}), NR);
  ringDots.frustumCulled = false;
  scene.add(ringDots);
  const ringPt = (u) => {
    const P = [[-2.4, -3.4], [2.4, -3.4], [2.4, 3.4], [-2.4, 3.4], [-2.4, -3.4]];
    const L = [4.8, 6.8, 4.8, 6.8], tot = 23.2;
    let d = (u % 1) * tot;
    for (let i = 0; i < 4; i++) {
      if (d <= L[i]) return [lerp(P[i][0], P[i + 1][0], d / L[i]), lerp(P[i][1], P[i + 1][1], d / L[i])];
      d -= L[i];
    }
    return P[0];
  };

  // D / F: the socket, the thick ring cable, the thin flex, the kettle
  scene.add(at(box(2.4, 1.3, 0.2, '#f4f4f4', 0.02), ZF, 3.7, -0.35));
  for (const x of [-0.38, 0.38]) scene.add(at(box(0.12, 0.34, 0.05, INK, 0), ZF + x, 3.7, -0.24));
  scene.add(at(box(0.14, 0.34, 0.05, INK, 0), ZF, 3.62, -0.24));
  const ringCable = cyl(0.12, 0.12, 8, copper, 12, 0.01);
  ringCable.rotation.z = Math.PI / 2;
  scene.add(at(ringCable, ZF, 4.55, -0.4));
  const flexMat = new THREE.MeshBasicMaterial({color: '#2a2d34', toneMapped: false});
  const flex = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 10), flexMat);
  flex.position.set(ZF, 0.25, 0);
  scene.add(flex);
  scene.add(at(cyl(0.75, 0.62, 1.1, '#b8bcc4', 20, 0.02), ZF, -1.5, 0));
  scene.add(at(box(1.7, 0.18, 1.2, INK, 0.01), ZF, -2.1, 0));
  scene.add(at(box(0.55, 0.14, 0.14, '#b8bcc4', 0.01), ZF + 0.9, -1.2, 0));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 8, 20, Math.PI), new THREE.MeshToonMaterial({color: INK}));
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(ZF - 0.95, -1.5, 0);
  scene.add(handle);
  const NF = 16;
  const flexDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({color: '#ffe36a', toneMapped: false}), NF);
  flexDots.frustumCulled = false;
  scene.add(flexDots);
  const sparkMat = new THREE.MeshBasicMaterial({color: '#ffe36a', toneMapped: false});
  const sparks = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.06), sparkMat);
    scene.add(m);
    return m;
  });

  // E: two fuses, 3 A and 13 A
  const bigFuse = (x, rating, capColor, filW) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.7, 18), new THREE.MeshBasicMaterial({color: '#cfe9f5', transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false}));
    body.renderOrder = 4;
    g.add(body);
    for (const s of [-1, 1]) g.add(at(cyl(0.36, 0.36, 0.2, capColor, 16, 0.01), 0, s * 0.9, 0));
    g.add(at(box(filW, 1.6, filW, '#3a3a3a', 0.003), 0, 0, 0));
    g.position.set(ZE + x, 0.9, 0);
    scene.add(g);
    return g;
  };
  bigFuse(-0.85, 3, '#d64545', 0.03);
  bigFuse(0.85, 13, '#8a5a34', 0.09);

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<svg class="lines"></svg><div class="hook" id="h1"></div>`;
  app.appendChild(ov);
  const svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: 0.7, b: B.many - 0.1, html: 'FUSE', anchor: () => [ZA, -0.17, 0.2], box: [620, 1360]},
    {a: B.many + 0.4, b: B.ring - 0.1, html: 'TYPICAL PLUG<small>no fuse</small>', anchor: () => [ZB + 0.5, 1.4, 0.4], box: [80, 560]},
    {a: B.many + 1.4, b: B.ring - 0.1, html: 'BRITISH PLUG<small>fuse inside</small>', anchor: () => [ZB, -1.72, 0.2], box: [80, 1380]},
    {a: B.loop, b: B.amps - 0.1, html: 'RING CIRCUIT<small>one loop, every socket</small>', anchor: () => [ZC + 2.4, 0.15, -1.0], box: [60, 1500]},
    {a: B.amps + 0.4, b: B.thin - 0.1, html: 'RING: 30–32 A', anchor: () => [ZF - 2.2, 4.55, -0.4], box: [540, 1000]},
    {a: B.thin, b: B.fuse - 0.1, html: 'THIN APPLIANCE CABLE', anchor: () => [ZF, 0.5, 0], box: [60, 1250]},
    {a: B.fuse + 0.6, b: B.wrong - 0.1, html: '3 A', anchor: () => [ZE - 0.85, 1.7, 0], box: [80, 650]},
    {a: B.fuse + 0.9, b: B.wrong - 0.1, html: '13 A', anchor: () => [ZE + 0.85, 1.7, 0], box: [700, 650]},
    {a: B.wrong + 0.3, b: B.blows - 0.2, html: 'FAULT', anchor: () => [ZF + 0.3, -1.3, 0.2], box: [660, 1450]},
    {a: B.blows + 0.2, b: B.protects, html: 'FUSE BLOWS', anchor: () => [ZF, 2.05, 0.3], box: [640, 780]},
    {a: B.protects + 0.2, b: B.back - 0.1, html: 'CABLE SAFE', anchor: () => [ZF, 0.5, 0], box: [60, 1250]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.many, html: 'EVERY BRITISH PLUG<br>HAS A <span class="hot">FUSE.</span>', f: 0},
    {a: B.many, b: B.ring, html: 'MANY COUNTRIES<br>DON’T. <span class="hot">WHY?</span>', f: 0.12},
    {a: B.ring, b: B.amps, html: '1940s: THE<br><span class="hot">RING CIRCUIT.</span>', f: 0.12},
    {a: B.amps, b: B.fuse, html: 'THE LOOP: <span class="hot">32 A.</span><br>THE CABLE: THIN.', f: 0.12},
    {a: B.fuse, b: B.wrong, html: 'SO EACH PLUG HAS<br>ITS OWN <span class="hot">FUSE.</span>', f: 0.12},
    {a: B.wrong, b: B.blows, html: 'SOMETHING<br>GOES <span class="hot">WRONG…</span>', f: 0.12},
    {a: B.blows, b: B.back, html: 'THE FUSE<br><span class="hot">BLOWS FIRST.</span>', f: 0.12},
    {a: B.back, b: TL.duration + 1, html: 'THAT’S WHY IT’S<br>IN THE <span class="hot">PLUG.</span>', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);

  const render = (t) => {
    const sh = SHOTS.find((s) => t >= s.a && t < s.b) || SHOTS[SHOTS.length - 1];
    const c = sh.cam(t);
    camera.up.set(sh.id === 'C' ? 0 : 0, sh.id === 'C' ? 0 : 1, sh.id === 'C' ? -1 : 0);
    camera.position.set(c[0], c[1], c[2]);
    camera.lookAt(c[3], c[4], c[5]);
    camera.fov = c[6];
    camera.updateProjectionMatrix();

    // plug A / B slowly turn so the pins and the fuse read as 3D
    plugA.rotation.y = 0.5 * Math.sin(t * 0.9);
    plugB.rotation.y = 0.35 * Math.sin(t * 0.9 + 1);
    gen.rotation.y = 0.35 * Math.sin(t * 0.9 + 2);
    plugA.userData.flash.material.opacity = 0.25 * Math.max(0, Math.sin(t * 5)) * (sh.id === 'A' ? 1 : 0);

    // the fault in F
    const heat = sm(t, B.wrong, 1.2) * (1 - sm(t, B.blows + 0.1, 0.5));
    const blown = t >= B.blows ? 1 : 0;
    const U = plugF.userData;
    U.fil.visible = !blown;
    U.stubL.visible = U.stubR.visible = !!blown;
    U.flash.material.opacity = blown ? Math.max(0, 1 - (t - B.blows) / 0.35) * 0.9 : 0;
    flexMat.color.set('#2a2d34').lerp(new THREE.Color('#ff3a1a'), heat);
    let n = 0;
    // current in the flex: normal, faster and hotter during the fault, none after the fuse blows
    if (t >= B.amps && t < B.blows) {
      const speed = t >= B.wrong ? 1.6 : 0.6;
      for (let i = 0; i < NF; i++) {
        const u = (t * speed + i / NF) % 1;
        P.set(ZF, lerp(1.45, -0.95, u), 0.08);
        M4.compose(P, Q, S1);
        flexDots.setMatrixAt(n++, M4);
      }
    }
    flexDots.count = n;
    flexDots.instanceMatrix.needsUpdate = true;
    const sp = t >= B.wrong && t < B.blows;
    sparks.forEach((m, i) => {
      m.visible = sp && (Math.floor(t * 18 + i) % 2 === 0);
      m.position.set(ZF + 0.55 + 0.35 * hash(i * 3.1 + Math.floor(t * 18)), -1.05 + 0.5 * hash(i * 7.7 + Math.floor(t * 18)), 0.2);
      m.rotation.z = (hash(i * 5.3 + Math.floor(t * 18)) - 0.5) * 2.4;
    });
    // ring current
    n = 0;
    if (sh.id === 'C') {
      for (let i = 0; i < NR; i++) {
        const [x, z] = ringPt(t * 0.12 + i / NR);
        P.set(ZC + x, 0.26, z);
        M4.compose(P, Q, S1);
        ringDots.setMatrixAt(n++, M4);
      }
    }
    ringDots.count = n;
    ringDots.instanceMatrix.needsUpdate = true;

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
