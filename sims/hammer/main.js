import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeOutBack, hash, keyed, lerp, smooth} from '../kit/util.js';
import {createGabriel} from '../../personagem/gabriel/textura.js';
import {at, box, cyl, sky, solid, sign, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "I'm in a sinking car. Again." Part 2 of sinkcar and Gabriel's first episode: emergency hammer vs laminated glass.
// OPENING SHOT ONLY for now (approval frame). Camera on the lake, at the driver's window, half under water.
// World: 1 unit = 1 m, water surface y = 0, the car's nose is +x, the near door faces +z. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'hammer', subtitle: ''}, director: {enabled: false}, watermark: ''};
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const RED = '#e2412e', DARK = '#1d2233';
const wave = (x, t, z = 0) => 0.028 * Math.sin(x * 3.1 + t * 2.2 + z) + 0.018 * Math.sin(x * 6.7 - t * 3.1 + z * 2);
const sink = (t) => lerp(-1.12, -1.22, clamp01(t / 6)) + 0.02 * Math.sin(t * 2.1); // car floor below the surface

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = sky('#5f9ede', '#ffe2cc');
  const camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#a9bfe0', 1.55));
  const sun = new THREE.DirectionalLight('#fff0dc', 1.7);
  sun.position.set(-3, 7, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20});
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const basic = (color, op = 1, o = {}) => new THREE.MeshBasicMaterial({color, transparent: op < 1, opacity: op, depthWrite: op >= 1, toneMapped: false, ...o});

  // ---- lake: far shore, surface behind the car, the cut face of the water in front of it
  for (const [x, z, r, h, c] of [[-9, -30, 13, 5, '#7fb56a'], [8, -34, 16, 6.5, '#6aa65e'], [0, -46, 26, 9, '#93c3a0']]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), new THREE.MeshLambertMaterial({color: c}));
    m.scale.set(r, h, r * 0.5); scene.add(at(m, x, -0.5, z));
  }
  for (let i = 0; i < 12; i++) scene.add(at(tree(2.4 + hash(i) * 1.8), -11 + i * 2 + hash(i * 3) * 0.8, 0.1, -20 - hash(i * 7) * 4));
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshLambertMaterial({color: '#4fa9d6'}));
  surf.rotation.x = -Math.PI / 2; scene.add(at(surf, 0, -0.03, -20.9));
  for (let i = 0; i < 26; i++) { const g = new THREE.Mesh(new THREE.PlaneGeometry(0.5 + hash(i) * 1.6, 0.05), basic('#c9ecfb', 0.8)); g.rotation.x = -Math.PI / 2; scene.add(at(g, (hash(i * 3) - 0.5) * 14, 0, -2 - hash(i * 5) * 14)); }
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(30, 8), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 v; void main(){ gl_FragColor = vec4(mix(vec3(.035,.17,.33), vec3(.16,.52,.72), pow(v.y, 1.6)), 1.); }'}));
  scene.add(at(deep, 0, -4.03, -0.95));
  const NW = 90, X0 = -3, X1 = 3;
  const cut = (z, depth, mat, order) => {
    const g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NW * 6), 3));
    for (let i = 1; i < NW; i++) { const n = i * 2; idx.push(n - 2, n - 1, n, n - 1, n + 1, n); }
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m);
    return (t, y = 0, x0 = X0, x1 = X1) => {
      const a = g.attributes.position;
      for (let i = 0; i < NW; i++) { const x = lerp(x0, x1, i / (NW - 1)), w = y + wave(x, t, z); a.setXYZ(i * 2, x, w, z); a.setXYZ(i * 2 + 1, x, w - depth, z); }
      a.needsUpdate = true;
    };
  };
  const side = {side: THREE.DoubleSide};
  const front = cut(1.25, 6, basic('#1f86c6', 0.34, side), 20), foam = cut(1.27, 0.035, basic('#f2fbff', 0.95, side), 21), foam2 = cut(1.26, 0.1, basic('#bfe9fa', 0.5, side), 21);
  const inner = cut(0.52, 0.9, basic('#2b8fc9', 0.5, side), 8), innerFoam = cut(0.53, 0.022, basic('#f2fbff', 0.9, side), 9);

  // ---- the car, seen from the driver's window
  const car = new THREE.Group(); scene.add(car);
  const pathOf = (P, pts) => { pts.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y))); P.closePath(); return P; };
  const WIN = [[-0.68, 0.98], [0.94, 0.98], [0.58, 1.92], [-0.68, 1.92]], WIN2 = [[-1.9, 0.98], [-0.86, 0.98], [-0.86, 1.92], [-1.7, 1.92]];
  const sideShape = () => { const s = pathOf(new THREE.Shape(), [[-2.6, 0.2], [2.7, 0.2], [2.75, 0.7], [2.5, 0.95], [1.14, 1.0], [0.74, 2.06], [-1.86, 2.06], [-2.3, 1.05], [-2.6, 0.95]]); s.holes.push(pathOf(new THREE.Path(), WIN), pathOf(new THREE.Path(), WIN2)); return s; };
  for (const z of [0.62, -0.7]) { const g = new THREE.ExtrudeGeometry(sideShape(), {depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2}); car.add(at(solid(g, z > 0 ? RED : '#b83224', 0.022), 0, 0, z)); }
  car.add(at(box(2.66, 0.1, 1.5, RED, 0.022), -0.57, 2.1, 0), at(box(1.5, 0.12, 1.3, RED, 0.02), 1.9, 0.93, 0), at(box(5, 0.08, 1.3, '#2b3146', 0), 0, 0.26, 0));
  // rubber around the window, door seams, handle, mirror, wheel
  const rim = (pts, k) => { const c = [0, 0]; pts.forEach((p) => { c[0] += p[0] / 4; c[1] += p[1] / 4; }); const s = pathOf(new THREE.Shape(), pts); s.holes.push(pathOf(new THREE.Path(), pts.map(([x, y]) => [x + Math.sign(c[0] - x) * k, y + Math.sign(c[1] - y) * k]))); return s; };
  for (const w of [WIN, WIN2]) car.add(at(new THREE.Mesh(new THREE.ShapeGeometry(rim(w, 0.045)), basic(DARK)), 0, 0, 0.725));
  const seam = (x, y, w, h, r = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic('#7d1d13')); m.rotation.z = r; car.add(at(m, x, y, 0.724)); };
  seam(-0.77, 1.14, 0.018, 1.72); seam(1.08, 0.66, 0.02, 0.75); seam(0.17, 0.3, 1.82, 0.02);
  car.add(at(box(0.27, 0.07, 0.06, '#e9edf5', 0.014), -0.5, 0.86, 0.76), at(box(0.2, 0.19, 0.2, RED, 0.018), 1.02, 1.16, 0.88));
  for (const x of [1.72, -1.72]) { const w = cyl(0.4, 0.4, 0.2, DARK, 28, 0.02); w.rotation.x = Math.PI / 2; car.add(at(w, x, 0.28, 0.7)); const r = cyl(0.22, 0.22, 0.03, '#e9edf5', 18, 0.01); r.rotation.x = Math.PI / 2; car.add(at(r, x, 0.28, 0.81)); }
  // inside: seat, headrest, steering wheel, belt
  car.add(at(box(0.24, 0.85, 0.7, '#39415c', 0.018), -0.5, 1.0, -0.12), at(box(0.17, 0.26, 0.4, '#48506a', 0.016), -0.5, 1.6, -0.12));
  const sw = solid(new THREE.TorusGeometry(0.2, 0.026, 10, 36), DARK, 0.008); sw.rotation.set(0, 1.15, 0); car.add(at(sw, 0.77, 1.1, 0.05));
  // glass: tint, glare, the etched label that will matter later, the crack
  const pane = (pts, op) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(pathOf(new THREE.Shape(), pts)), basic('#bfe6fb', op, side)); m.renderOrder = 10; return m; };
  car.add(at(pane(WIN, 0.17), 0, 0, 0.7), at(pane(WIN2, 0.34), 0, 0, 0.7));
  for (const [x, w] of [[0.3, 0.1], [0.45, 0.04]]) { const m = pane([[x, 1.07], [x + w, 1.07], [x + w - 0.2, 1.87], [x - 0.2, 1.87]], 0.22); m.material.color.set('#ffffff'); car.add(at(m, 0, 0, 0.705)); }
  const label = sign(0.2, 0.068, 500, 170, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = '900 78px Inter'; c.fillText('LAMINATED', w / 2, 80); c.font = '700 44px Inter'; c.fillText('SAFETY GLASS', w / 2, 140); });
  label.mesh.material.transparent = true; label.mesh.renderOrder = 12; car.add(at(label.mesh, -0.53, 1.075, 0.712));
  const HIT = [0.52, 1.5];
  const crackTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
    const c = cv.getContext('2d'); c.translate(512, 512); c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineJoin = 'round';
    const N = 17, ray = [...Array(N)].map((_, i) => { const a = (i / N) * Math.PI * 2 + (hash(i) - 0.5) * 0.24, L = 250 + hash(i * 3) * 240; return [...Array(8)].map((_, j) => [a + (hash(i * 11 + j) - 0.5) * 0.13, (L * (j + 1)) / 8]); });
    const P = ([a, r]) => [Math.cos(a) * r, Math.sin(a) * r];
    ray.forEach((q, i) => { c.lineWidth = 5 + hash(i * 2) * 4; c.beginPath(); c.moveTo(0, 0); q.forEach((p) => c.lineTo(...P(p))); c.stroke(); });
    for (let j = 0; j < 6; j++) for (let i = 0; i < N; i++) { if (hash(i * 5 + j * 17) < 0.12 + j * 0.13) continue; const a = ray[i][j], b = ray[(i + 1) % N][j]; c.lineWidth = 4; c.beginPath(); c.moveTo(...P(a)); c.lineTo(...P(b)); c.stroke(); }
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 150); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 150, 0, 7); c.fill();
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx;
  })();
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.82), basic('#ffffff', 0.98, {map: crackTex})); crack.renderOrder = 13;
  car.add(at(crack, HIT[0], HIT[1], 0.715));

  // ---- Gabriel at the wheel
  const gab = createGabriel(THREE, 2.2);
  gab.mesh.scale.setScalar(0.94); gab.mesh.renderOrder = 7;
  car.add(at(gab.mesh, -0.13, 0.275, 0.3));

  // bubbles under water, drops when the hammer hits
  const NB = 46, bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), basic('#d8f3ff', 0.75), NB); bub.frustumCulled = false; bub.renderOrder = 22; scene.add(bub);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();

  const app = document.getElementById('app'), ov = document.createElement('div');
  ov.className = 'ov'; ov.innerHTML = '<div class="hook"></div>'; app.appendChild(ov);
  const h1 = ov.querySelector('.hook');
  if (cfg.clean) ov.style.display = 'none';
  const HOOKS = [
    {a: 0, b: B.brought, html: "I'M IN A<br>SINKING CAR.<br><span class=\"hot\">AGAIN.</span>", f: 0},
    {a: B.brought, b: B.bounce, html: 'THIS TIME, I BROUGHT<br><span class="hot">THE HAMMER.</span>', f: 1},
    {a: B.bounce, b: 99, html: 'IT <span class="hot">BOUNCED OFF.</span>', f: 1},
  ];

  const render = (t) => {
    const cy = sink(t), hitT = t - B.bounce, shake = hitT > 0 ? Math.exp(-hitT * 9) * Math.sin(hitT * 70) : 0;
    camera.position.set(0.45 + 0.02 * shake, 0.5 + 0.02 * shake, 5.25);
    camera.lookAt(0.06, 0.3, 0); camera.updateProjectionMatrix();
    car.position.set(0, cy, 0); car.rotation.z = -0.075 + 0.012 * Math.sin(t * 1.7);
    front(t); foam(t); foam2(t);
    const lvl = cy + 1.07; inner(t * 1.3, lvl, -0.95, 0.98); innerFoam(t * 1.3, lvl, -0.95, 0.98);
    const swing = keyed([[0, 0], [B.bounce - 0.35, 0], [B.bounce - 0.1, -1], [B.bounce, 1], [B.bounce + 0.12, 0.1], [B.bounce + 0.5, 0.25]], t);
    const s = {crop: 'bust', view: 45, hold: 'hammer', time: t, pose: t < B.brought ? 'panic' : t < B.bounce ? 'mad' : 'panic', target: [122 + 30 * swing, 74 + 12 * swing], propAngle: 14 + 34 * swing, gx: t < B.brought ? 0 : 0.5};
    if (t < B.brought) Object.assign(s, {gx: -0.55, gy: 0.05});
    gab.draw(s);
    crack.visible = t >= B.bounce; crack.scale.setScalar(0.55 + 0.45 * clamp01(hitT / 0.1));
    for (let i = 0; i < NB; i++) {
      const u = (hash(i * 3.7) + t * (0.16 + hash(i) * 0.2)) % 1, r = (0.012 + hash(i * 9) * 0.026) * Math.min(1, u * 6);
      const x = lerp(-1.1, 1.3, hash(i * 5.3)) + 0.03 * Math.sin(t * 4 + i);
      M.compose(P.set(x, lerp(-1.7, -0.05, u), 1.3), Q, S.setScalar(r)); bub.setMatrixAt(i, M);
    }
    bub.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
    if (cfg.clean) return {};
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (h1.innerHTML !== hk.html) h1.innerHTML = hk.html;
    h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
    h1.style.transform = `scale(${hk.f ? 0.8 + 0.2 * pop(t, hk.a) : 1})`;
    return {};
  };
  const resize = () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize();
  return {render, resize};
});
