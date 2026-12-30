import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, hash, lerp, smooth} from '../kit/util.js';
import {createFigure, createGabriel, UNIT} from '../../personagem/gabriel/textura.js';
import Gabriel from '../../personagem/gabriel/gabriel-mp.mjs';
import Dad from '../../personagem/familia/pai.mjs'; // kept out of git while the repository is public (see .gitignore)
import {basic, casts, ex, lambert, plane} from '../gabriel/kit.js';
import {rod, sedan} from '../gabriel/road.js';
import {at, box, cyl, sky, sign, solid, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "Hands at ten and two can make you punch yourself in the face." A crash-test lab: the same crash twice, hands high and then
// hands at nine and three. The last sled run hits the stop exactly on frame 0 (loop).
// World: 1 unit = 1 m. Three sets: the lab x = 0 (the sled runs towards the camera on +z), his own view of the wheel x = 60
// (camera on -z looking towards +z), the old car x = -60. render(t) is pure.

const B = TL.beats, DUR = TL.duration, PX = 60, OX = -60, S = 1.12, K = UNIT * S;
const DEFAULTS = {duration: DUR, fps: 30, hud: {enabled: false, title: 'tentwo', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const shotOf = (t) => (t < B.wheel ? 'punch' : t < B.same ? 'pov' : t < B.only ? 'again' : t < B.dad ? 'inches' : t < B.but ? 'old' : 'run');
const V = new THREE.Vector3(), HIT1 = 1.34, HIT2 = B.crash + 0.12;
// The engine always draws the far arm behind his head. To bring it forward: the near arm of the mirrored pose, cut out and flipped.
const farArm = (state, to) => {
  const a = Gabriel.draw({...state, target: [-to[0], to[1]]}), b = Gabriel.draw({...state, target: [-to[0] + 3, to[1] + 3]});
  let i = 0; while (a[i] === b[i]) i++;
  const from = a.lastIndexOf('<g data-part="arm"', i); let d = 0, end = from;
  for (const m of a.slice(from).matchAll(/<g[ >]|<\/g>/g)) { d += m[0] === '</g>' ? -1 : 1; if (!d) { end = from + m.index + 4; break; } }
  return `<g transform="scale(-1 1)">${a.slice(from, end)}</g>`;
};
const clock = (h, r) => [Math.sin((h / 6) * Math.PI) * r, Math.cos((h / 6) * Math.PI) * r]; // hour on the wheel -> x, y

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), skyTex = sky('#5f9ede', '#ffe2cc'), labTex = sky('#9fb4d6', '#dfe7f3');
  const camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#b8c4de', 1.6));
  const sun = new THREE.DirectionalLight('#fff4e4', 1.5);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40});
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  const DS = {side: THREE.DoubleSide};

  // ---- pieces shared by the sets
  const wheelOf = (r, tube, hub = true) => {
    const g = new THREE.Group(); g.add(solid(new THREE.TorusGeometry(r, tube, 12, 48), '#2b3146', 0.012));
    for (const a of [0, Math.PI, -Math.PI / 2]) { const s = box(r * 0.95, tube * 1.7, tube * 1.1, '#4a5270', 0.01); s.position.set(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 0); s.rotation.z = a; g.add(s); }
    if (hub) { const h = solid(new THREE.CylinderGeometry(r * 0.42, r * 0.42, tube * 2.4, 28), '#39415c', 0.012); h.rotation.x = Math.PI / 2; g.add(h); }
    return g;
  };
  const bagOf = () => {
    const g = new THREE.Group(), b = solid(new THREE.SphereGeometry(1, 36, 24), '#f7f8fc', 0.022); b.scale.z = 0.62; g.add(b);
    for (const k of [0.45, 0.8]) { const t = new THREE.Mesh(new THREE.TorusGeometry(k, 0.012, 6, 48), basic('#b9c2d6')), z = 0.62 * Math.sqrt(1 - k * k) + 0.004; g.add(at(t, 0, 0, z)); const u = t.clone(); u.position.z = -z; g.add(u); }
    return g;
  };
  const hazard = (w, h, n = 9) => sign(w, h, 1024, Math.round((1024 * h) / w), (c, W, H) => { c.fillStyle = '#ffd23f'; c.fillRect(0, 0, W, H); c.fillStyle = '#1d1b2e'; const s = W / n; for (let i = -1; i < n + 1; i++) { c.beginPath(); c.moveTo(i * s, H); c.lineTo(i * s + s * 0.5, H); c.lineTo(i * s + s * 0.5 + H * 0.8, 0); c.lineTo(i * s + H * 0.8, 0); c.closePath(); c.fill(); } }).mesh;
  const checker = (w, h, nx, ny) => sign(w, h, nx * 32, ny * 32, (c, W, H) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { c.fillStyle = (i + j) % 2 ? '#1d2233' : '#ffd23f'; c.fillRect((i * W) / nx, (j * H) / ny, W / nx, H / ny); } }).mesh;

  // ---- the lab
  const lab = new THREE.Group(); scene.add(lab);
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(30, 60), lambert('#c3cbdc')); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; lab.add(at(f, 0, 0, 0)); }
  lab.add(at(box(16, 7, 0.2, '#e6ecf6', 0), 0, 3.5, -8), at(checker(16, 0.8, 40, 2), 0, 0.5, -7.88), at(box(16, 0.16, 0.24, '#9aa7c2', 0.02), 0, 1.0, -7.88));
  for (let i = -3; i <= 3; i++) lab.add(at(box(0.06, 6, 0.06, '#cfd8e8', 0), i * 2.2, 4, -7.86));
  for (const x of [-0.42, 0.42]) lab.add(at(box(0.1, 0.08, 26, '#8f9bb5', 0.012), x, 0.04, -1));
  for (let i = -8; i < 6; i++) lab.add(at(box(1.3, 0.03, 0.16, '#aab4cb', 0), 0, 0.015, i * 1.1));
  for (const s of [-1, 1]) { const m = hazard(1.3, 0.3, 5); m.rotation.x = -Math.PI / 2; lab.add(at(m, s * 1.55, 0.012, 1.35)); }
  // the stop the sled runs into
  const stop = new THREE.Group(); { const h = hazard(1.7, 0.42, 6); stop.add(at(box(1.8, 0.5, 0.3, '#4a5270', 0.02), 0, 0.27, 0), at(h, 0, 0.27, 0.17)); h.renderOrder = 2; } lab.add(casts(at(stop, 0, 0, 1.42)));
  const board = sign(1.62, 0.2, 1296, 160, (c, W, H, a = 'TEST 1', b = '10 & 2', col = '#ff5a3c') => { c.fillStyle = '#1d2233'; c.fillRect(0, 0, W, H); c.textBaseline = 'middle'; c.font = '900 128px Inter'; const g = 60, wa = c.measureText(a).width, wb = c.measureText(b).width, x = (W - wa - wb - g) / 2; c.textAlign = 'left'; c.fillStyle = '#ffffff'; c.fillText(a, x, H * 0.54); c.fillStyle = col; c.fillText(b, x + wa + g, H * 0.54); });
  stop.add(at(box(1.72, 0.27, 0.06, '#1d2233', 0.018), 0, 0.42, 0.2), at(board.mesh, 0, 0.42, 0.236));

  // the sled: base, seat, column, wheel. Origin on the floor under the driver, he faces +z.
  const sled = new THREE.Group(); lab.add(sled);
  sled.add(at(box(1.25, 0.16, 2.0, '#e2412e', 0.024), 0, 0.2, 0.2), at(box(0.9, 0.12, 0.7, '#4a5270', 0.02), 0, 0.34, -0.05), at(box(1.29, 0.1, 0.1, '#ffd23f', 0.016), 0, 0.2, 1.21));
  const chair = new THREE.Group(); sled.add(chair); { const bk = box(0.86, 1.2, 0.16, '#3b4664', 0.022), hd = box(0.5, 0.3, 0.14, '#48536f', 0.02); bk.rotation.x = -0.12; chair.add(at(box(0.86, 0.18, 0.7, '#3b4664', 0.022), 0, 0.46, -0.05), at(bk, 0, 1.0, -0.42), at(hd, 0, 1.72, -0.5)); }
  const WY = 0.86, WZ = 0.52, wheel = wheelOf(0.31, 0.026); wheel.rotation.x = -0.22; sled.add(at(wheel, 0, WY, WZ), rod([0, 0.28, 0.98], [0, WY - 0.02, WZ + 0.03], 0.05, '#4a5270'));
  const bag = bagOf(); sled.add(bag);
  casts(sled);
  const gab = createGabriel(THREE, 2.6), dad = createFigure(THREE, Dad, 2.4); scene.add(gab.mesh, dad.mesh);

  // ---- his own view: wheel, dashboard, the wall ahead, two fists
  const pov = new THREE.Group(); scene.add(at(pov, PX, 0, 0));
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(30, 40), lambert('#c3cbdc')); f.rotation.x = -Math.PI / 2; pov.add(at(f, 0, 0, 16)); const w = box(16, 8, 0.2, '#e6ecf6', 0); pov.add(at(w, 0, 4, 12)); const h = hazard(9, 1.7, 9); h.rotation.y = Math.PI; pov.add(at(box(9.2, 1.9, 0.3, '#4a5270', 0.03), 0, 1.0, 11.6), at(h, 0, 1.0, 11.42)); for (const x of [-0.7, 0.7]) pov.add(at(box(0.12, 0.08, 14, '#8f9bb5', 0.015), x, 0.04, 6)); }
  pov.add(at(box(3.4, 0.34, 0.5, '#48536f', 0.025), 0, 0.72, 0.78), at(box(3.4, 2.4, 0.3, '#39415c', 0.025), 0, -0.55, 0.92));
  const hood = solid(new THREE.SphereGeometry(0.42, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), '#2b3146', 0.02); hood.scale.set(1, 0.55, 0.6); pov.add(at(hood, 0, 0.86, 0.72));
  const WR = 0.36, PC = [0, 0.86, 0.2], wheelP = wheelOf(WR, 0.032, false), cap = solid(new THREE.CylinderGeometry(0.165, 0.175, 0.09, 36), '#39415c', 0.012); cap.rotation.x = Math.PI / 2; wheelP.add(at(cap, 0, 0, -0.02)); pov.add(at(wheelP, ...PC));
  const flaps = [-1, 1].map((s) => { const m = solid(new THREE.CylinderGeometry(0.165, 0.165, 0.03, 24, 1, false, s > 0 ? 0 : Math.PI, Math.PI), '#4a5270', 0.01); m.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(m); pov.add(at(g, PC[0], PC[1], PC[2] - 0.08)); return g; });
  const bagP = bagOf(); pov.add(bagP);
  const SKIN = '#ffbb89', fists = [-1, 1].map((s) => {
    const g = new THREE.Group(), palm = solid(new THREE.SphereGeometry(0.088, 24, 18), SKIN, 0.011); palm.scale.set(1, 0.92, 0.86); g.add(palm);
    for (let i = 0; i < 4; i++) { const f = solid(new THREE.CapsuleGeometry(0.0235, 0.06, 6, 12), SKIN, 0.008); f.rotation.z = Math.PI / 2 - 0.1 * s; g.add(at(f, s * 0.012, 0.055 - i * 0.041, -0.068)); }
    const th = solid(new THREE.CapsuleGeometry(0.025, 0.07, 6, 12), SKIN, 0.008); th.rotation.z = s * 0.7; g.add(at(th, -s * 0.07, 0.045, -0.03));
    const slv = new THREE.Group(); slv.add(at(cyl(0.095, 0.108, 1, '#ff892d', 24, 0.012), 0, 0.5, 0)); const cuff = cyl(0.102, 0.102, 0.07, '#126267', 24, 0.01); slv.add(cuff); pov.add(g, slv); return {g, slv, cuff, s};
  });
  casts(pov);

  // ---- the old days: a big car, a huge thin wheel, no airbag
  const old = new THREE.Group(); scene.add(at(old, OX, 0, 0));
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), lambert('#8fd07a')); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; old.add(at(g, 0, -0.05, 0)); const r = new THREE.Mesh(new THREE.PlaneGeometry(7, 200), lambert('#7a7f8c')); r.rotation.x = -Math.PI / 2; r.receiveShadow = true; old.add(at(r, 0, -0.01, 0)); }
  for (const [x, r, h] of [[-26, 22, 7], [24, 26, 8]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), lambert('#7cc46c')); m.scale.set(r, h, r * 0.4); old.add(at(m, x, -1, -80)); }
  const oldTrees = [...Array(24)].map((_, i) => { const g = casts(tree(3 + hash(i) * 2)); old.add(g); return g; });
  const oldCar = sedan('red'); old.add(oldCar.g); oldCar.roof.visible = true;
  const wheelO = wheelOf(0.44, 0.017); wheelO.rotation.x = -0.3; oldCar.body.add(at(wheelO, 0.36, 0.85, 0.5));
  { const bumper = cyl(0.13, 0.13, 1.9, '#eef2f8', 18, 0.016); bumper.rotation.z = Math.PI / 2; oldCar.body.add(at(bumper, 0, 0.4, 2.02)); for (const s of [-1, 1]) { const l = cyl(0.15, 0.15, 0.12, '#ffe7a0', 24, 0.024); l.rotation.x = Math.PI / 2; oldCar.body.add(at(l, s * 0.6, 0.72, 1.98)); } casts(oldCar.g); }

  // ---- overlay
  const app = document.getElementById('app'), ov = document.createElement('div');
  ov.className = 'ov'; ov.innerHTML = '<div class="vig"></div><div class="lid u"></div><div class="lid d"></div><div class="flash"></div><svg class="lines"></svg><div class="hook"></div>'; app.appendChild(ov);
  const [vig, lidU, lidD, flash, svg, h1] = ['.vig', '.lid.u', '.lid.d', '.flash', '.lines', '.hook'].map((q) => ov.querySelector(q));
  if (cfg.clean) ov.style.display = 'none';
  const T0 = 'HANDS AT 10 & 2?<br>YOU CAN <span class="bad">PUNCH<br>YOURSELF.</span>';
  const HOOKS = [
    {a: 0, b: B.wheel, html: T0, f: 0},
    {a: B.wheel, b: B.opens - 0.15, html: 'THERE\'S AN <span class="hot">AIRBAG</span><br>IN THIS WHEEL.', f: 1},
    {a: B.opens - 0.15, b: B.arms, html: 'FASTER THAN<br><span class="hot">YOU CAN BLINK.</span>', f: 1},
    {a: B.arms, b: B.flying - 0.45, html: 'ARMS<br><span class="bad">IN THE WAY?</span>', f: 1},
    {a: B.flying - 0.45, b: B.so, html: 'THEY COME<br><span class="bad">RIGHT BACK.</span>', f: 1},
    {a: B.so, b: B.nine - 0.1, html: 'MOVE YOUR<br>HANDS <span class="good">DOWN...</span>', f: 1},
    {a: B.nine - 0.1, b: B.same, html: '...TO<br><span class="good">9 AND 3.</span>', f: 1},
    {a: B.same, b: B.now, html: '<span class="hot">SAME CRASH.</span>', f: 1},
    {a: B.now, b: B.bag - 0.3, html: 'ARMS OUT<br><span class="good">OF THE WAY.</span>', f: 1},
    {a: B.bag - 0.3, b: B.only, html: 'THE BAG<br><span class="good">DOES ITS JOB.</span>', f: 1},
    {a: B.only, b: B.ten, html: 'THE ONLY 10<br>YOU NEED...', f: 1},
    {a: B.ten, b: B.dad, html: '<span class="good">10 INCHES</span><br>FROM THE WHEEL.', f: 1},
    {a: B.dad, b: B.learned - 0.1, html: '<span class="hot">YOUR DAD</span><br>WASN\'T WRONG.', f: 1},
    {a: B.learned - 0.1, b: B.but, html: 'HE LEARNED IT<br><span class="hot">BEFORE AIRBAGS.</span>', f: 1},
    {a: B.but, b: 99, html: 'BUT <span class="bad">TODAY...</span>', f: 1},
  ];
  const proj = (p) => { const v = new THREE.Vector3(...p).project(camera); return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight}; };
  const look = (px, py, pz, tx, ty, tz, fov = 38) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
  const word = (x, y, text, k, size, rot, fill = '#ffffff') => (k <= 0.01 ? '' : `<text transform="translate(${x} ${y}) rotate(${rot}) scale(${k})" text-anchor="middle" style="font:900 ${size}px Inter;fill:${fill};stroke:#1d1b2e;stroke-width:${size * 0.24};paint-order:stroke;stroke-linejoin:round">${text}</text>`);
  const mark = (x, y, s, ok) => (s <= 0.01 ? '' : `<g transform="translate(${x} ${y}) scale(${s})"><circle r="92" style="fill:${ok ? '#3fcf6b' : '#ff5a3c'};stroke:#1d1b2e;stroke-width:14"/><path d="${ok ? 'M-42 4 L-12 36 L46 -32' : 'M-34 -34 L34 34 M34 -34 L-34 34'}" style="fill:none;stroke:#ffffff;stroke-width:26;stroke-linecap:round;stroke-linejoin:round"/></g>`);
  const burst = (x, y, r, k, fill = '#fff6c4') => { if (k <= 0.01) return ''; let d = ''; for (let i = 0; i < 22; i++) { const an = (i / 22) * 6.283 + 0.1, q = (i % 2 ? 0.52 + 0.1 * hash(i) : 1 + 0.18 * hash(i * 3)) * r * k; d += `${i ? 'L' : 'M'}${(x + Math.cos(an) * q).toFixed(1)} ${(y + Math.sin(an) * q).toFixed(1)} `; } return `<path d="${d}Z" fill="${fill}" stroke="#1d1b2e" stroke-width="12" stroke-linejoin="round"/>`; };
  const star = (x, y, r, rot) => { if (r < 14) return ''; let d = ''; for (let i = 0; i < 10; i++) { const an = (i / 10) * 6.283 - 1.571 + rot, q = i % 2 ? r * 0.45 : r; d += `${i ? 'L' : 'M'}${(x + Math.cos(an) * q).toFixed(1)} ${(y + Math.sin(an) * q).toFixed(1)} `; } return `<path d="${d}Z" fill="#ffd23f" stroke="#1d1b2e" stroke-width="8" stroke-linejoin="round"/>`; };
  const numeral = (p, text, on, bad) => `<g transform="translate(${p.x} ${p.y}) scale(${on ? 1.12 : 0.8})"><circle r="62" style="fill:${on ? (bad ? '#ff5a3c' : '#3fcf6b') : '#fbf3df'};stroke:#1d1b2e;stroke-width:11"/><text y="27" text-anchor="middle" style="font:900 78px Inter;fill:${on ? '#ffffff' : '#8b8577'}">${text}</text></g>`;
  // hands of a billboard placed on a point of the world, as the camera sees it
  const onto = (f, s, p) => { const o = f.mesh.position, c = camera.position, k = (o.z - c.z) / (p[2] - c.z), x = c.x + (p[0] - c.x) * k, y = c.y + (p[1] - c.y) * k; return [(x - o.x) / (UNIT * s), 466 - (y - o.y) / (UNIT * s)]; };
  const mix2 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

  /** The lab from the front. z: where the sled is; hour: where his hands are (2 or 3); b: bag 0..1; hit: fists in the face 0..1;
   *  out: arms thrown to the sides 0..1; hug: face into the bag 0..1. */
  const front = ({t, z, hour, b, hit = 0, out = 0, hug = 0, mood, kick = 0, extra = {}}) => {
    sled.position.z = z; chair.position.z = 0;
    const r = 0.31, wob = 1 + 0.035 * Math.sin(t * 26) * kick; bag.visible = b > 0.02; bag.position.set(0, WY + 0.05, WZ - 0.1 - 0.12 * b); bag.scale.setScalar(Math.max(0.001, 0.385 * b * wob));
    gab.mesh.visible = true; gab.mesh.rotation.set(0, 0, 0); gab.mesh.scale.setScalar(S * (1 + 0.05 * hug)); gab.mesh.position.set(0.015 * Math.sin(t * 60) * kick, -0.03 - 0.17 * hug + 0.02 * kick, z - 0.02); gab.mesh.renderOrder = 3;
    const s = gab.mesh.scale.x, wp = (h) => { const [x, y] = clock(h, r); return onto(gab, s, [x, WY + y * 0.976, z + WZ + y * 0.22]); };
    const L = wp(12 - hour), R = wp(hour);
    const far = mix2(mix2(R, [80, 8], hit), [172, 150], out), st = {crop: 'bust', time: t, blink: 0, view: 0, jaw: 0, ...mood, target: mix2(mix2(L, [-80, 8], hit), [-172, 150], out), farTarget: far, ...extra};
    gab.draw(st, hit > 0.25 ? farArm(st, far) : '');
  };

  const render = (t) => {
    const shot = shotOf(t), labOn = ['punch', 'again', 'inches', 'run'].includes(shot);
    lab.visible = labOn; pov.visible = shot === 'pov'; old.visible = shot === 'old'; scene.background = shot === 'old' ? skyTex : labTex;
    gab.mesh.visible = labOn; dad.mesh.visible = shot !== 'pov' && shot !== 'inches' && shot !== 'run';
    let lines = '', fl = 0, lid = 0, tint = 'none', test = ['TEST 1', '10 & 2', '#ff5a3c'];

    if (shot === 'punch' || shot === 'run') {
      // frame 0 is the hit; a quick rewind, and he hits himself again on the word "punch"
      const run = shot === 'run', w = run ? t - DUR : t;
      const back = run ? 0 : inOut(t, 0.72, 1.12, 0.16), fwd = clamp01((t - 1.1) / (HIT1 - 1.1));
      const z = run ? lerp(-6.4, 0, Math.pow(clamp01((t - B.but + 0.05) / (DUR - B.but + 0.05)), 1.7)) : t < HIT1 ? -1.15 * back * (1 - fwd * fwd) : 0;
      const since = run ? -1 : t >= HIT1 ? t - HIT1 : t < 0.72 ? t + 0.05 : -1, on = since >= 0 ? 1 : run ? 0 : t < 1.1 ? 1 - back : 0;
      const kick = since >= 0 ? Math.exp(-since * 5) : 0, sh = 0.05 * kick * Math.sin(t * 95);
      const b = since >= 0 ? Math.min(1, 0.72 + since * 6) * (1 - 0.3 * sm(t, 2.1, 1.1)) : on * 0.9, hit = since >= 0 ? 1 - 0.55 * sm(t, 2.5, 0.5) : on;
      look(0.1 + sh, 1.6 + sh * 0.6, 4.95 + (run ? 0 : -0.2 * sm(t, HIT1, 1.6)), 0, 1.25, 0);
      const dizzy = since >= 0 && t >= HIT1 ? sm(t, HIT1 + 0.4, 0.4) : 0;
      front({t, z, hour: 2, b, hit, kick, mood: run ? ex('smile', 'panic', sm(t, B.but + 0.45, 0.2)) : since >= 0 ? ex('panic', 'sneeze', 0.35 * (1 - dizzy)) : ex('panic'), extra: {tilt: 7 * Math.sin(t * 5.5) * dizzy + 3 * Math.sin(t * 70) * kick, squash: 0, width: since >= 0 ? 12 : 24, jaw: since >= 0 ? 6 + 5 * kick : 0, hair: 10 * Math.sin(t * 24) * kick, gx: dizzy ? 0.6 * Math.cos(t * 6) : 0, gy: dizzy ? 0.5 * Math.sin(t * 6) : 0, blink: inOut(t, 2.55, 2.63, 0.05)}});
      const head = proj([0, 1.46, z]);
      if (since >= 0) { const k = 1 - 0.0 * since; lines += star(head.x - 290, head.y + 70, 70 * Math.max(0, 1 - since * 0.9) * k, since * 3) + star(head.x + 285, head.y + 40, 82 * Math.max(0, 1 - since * 0.8), -since * 3); if (since < 0.55) lines += word(head.x + 250, head.y - 205, 'POW!', Math.min(1, 0.8 + since) * (1 - sm(since, 0.4, 0.12)), 120, 10, '#ffd23f'); }
      if (dizzy > 0) for (let i = 0; i < 5; i++) { const an = t * 4.2 + (i / 5) * 6.283; if (Math.sin(an) > -0.2) lines += star(head.x + Math.cos(an) * 190, head.y - 215 + Math.sin(an) * 34, 34 * dizzy, t * 3 + i); }
      dad.mesh.visible = !run; dad.mesh.position.set(1.08, 0, -2.5); dad.mesh.scale.setScalar(1.06);
      if (!run) dad.draw({id: 'dad', time: t, blink: 0, view: -30, ...ex('smile', 'panic', since >= 0 && t > 0.3 ? 1 : since >= 0 ? 0.8 : 0), jaw: 8, gx: -0.6, left: [8, 0, 'fist'], right: [8, 0, 'fist']});
      if (!run && t >= HIT1) fl = 0.6 * Math.exp(-(t - HIT1) * 22);
      if (!run && back > 0.05 && t < 1.15) lines += word(540, 1500, '◀◀', back, 150, 0, '#ffffff');
      if (run) for (let i = 0; i < 14; i++) { const an = hash(i * 5) * 6.283, u = (t * 2.4 + hash(i)) % 1, r0 = lerp(480, 1050, u), r1 = r0 + 120 + 160 * u; lines += `<line x1="${540 + Math.cos(an) * r0}" y1="${1050 + Math.sin(an) * r0}" x2="${540 + Math.cos(an) * r1}" y2="${1050 + Math.sin(an) * r1}" style="stroke:#ffffff;stroke-width:${7 + 7 * u}" opacity="${0.8 * Math.sin(u * Math.PI) * sm(t, B.but + 0.3, 0.3)}"/>`; }
      if (run) test = ['TEST 3', '10 & 2?', '#ffd23f'];
    } else if (shot === 'pov') {
      // behind the wheel. Blink, and the bag is already there.
      const blinkAt = B.blink + 0.02, fly = B.flying - 0.32, u1 = t - blinkAt - 0.13;
      lid = t < B.arms ? inOut(t, blinkAt, blinkAt + 0.22, 0.09) : 0;
      let b = 0; if (t < B.arms) b = u1 > 0 ? 1 : 0; else if (t >= fly && t < B.so) b = clamp01((t - fly) / 0.2);
      const down = easeInOutCubic((t - B.down + 0.05) / 0.75), hour = lerp(2, 3, t < B.so ? 0 : down), toss = t >= fly && t < B.so ? easeOutCubic((t - fly) / 0.42) : 0, push = t < B.arms && u1 > 0 ? 0.16 : 0;
      const sh = 0.02 * Math.exp(-Math.max(0, t - fly) * 5) * Math.sin(t * 90) * (t > fly && t < B.so ? 1 : 0);
      look(PX + sh, 1.42 + sh, -1.66 + 0.1 * sm(t, B.wheel, 3), PX, 0.98, 0.4, 52);
      wheelP.position.set(...PC); const alive = 0.004 * Math.sin(t * 9);
      bagP.visible = b > 0.02; bagP.position.set(0, PC[1] + 0.03 * b, PC[2] - 0.08 - 0.26 * b); bagP.scale.setScalar(Math.max(0.001, 0.5 * b * (1 + 0.02 * Math.sin(t * 30) * Math.exp(-Math.max(0, t - fly) * 4))));
      flaps.forEach((g, i) => { const s = i ? 1 : -1; g.rotation.y = s * (b > 0 ? 1.9 : 0); g.position.x = s * (b > 0 ? 0.12 : 0); });
      fists.forEach(({g, slv, cuff, s}) => {
        // screen right is -x here, so the hand at ten sits on +x
        const [x, y] = clock(hour, WR), hx = -s * x * -1, p = new THREE.Vector3(hx * (1 + 0.05 * push), PC[1] + y + alive, PC[2] - 0.05 - push);
        p.lerp(V.set(s * 0.16, 1.3, -1.08), toss); g.position.copy(p); g.scale.set(-1, 1, 1).multiplyScalar(1.12); g.rotation.set(0.25 * toss, 0, -s * -0.35 * (3 - hour) + 0.0);
        const el = new THREE.Vector3(s * 0.62, 0.42, -0.72), dir = el.clone().sub(p); if (toss > 0) el.lerp(V.set(s * 0.66, 0.55, -1.0), toss); dir.copy(el).sub(p); const len = dir.length(); slv.position.copy(p).addScaledVector(dir, 0.1 / len); slv.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()); slv.children[0].scale.y = len; slv.children[0].position.y = len / 2 + 0.03; cuff.position.y = 0.02;
      });
      const at2 = (h) => { const [x, y] = clock(h, WR); return proj([PX - x * 0.97, PC[1] + y + 0.165, PC[2]]); };
      const showN = t < fly ? 1 : t >= B.so ? 1 : 0;
      if (showN && !(t < B.arms && u1 > 0)) { const low = t >= B.nine - 0.05; if (t >= B.so && low) lines += numeral(at2(9), '9', true, false) + numeral(at2(3), '3', true, false); lines += numeral(at2(10), '10', !low, true) + numeral(at2(2), '2', !low, true); }
      if (t < B.opens - 0.1) { const c = proj([PX, PC[1], PC[2] - 0.08]); lines += word(c.x, c.y + 18, 'AIRBAG', 1 + 0.06 * Math.sin(t * 8), 58, 0, '#ffd23f'); }
      if (t < B.arms && u1 > 0.05) lines += word(540, 1130, '1/20', pop(t, blinkAt + 0.3, 0.2), 210, -4, '#ff5a3c') + word(540, 1260, 'OF A SECOND', pop(t, blinkAt + 0.38, 0.2), 92, -4, '#ffffff');
      if (t >= B.arms && t < fly) for (const s of [-1, 1]) { const c = proj([PX + s * 0.31, PC[1] + 0.18, PC[2] - 0.1]); lines += `<circle cx="${c.x}" cy="${c.y}" r="${150 + 12 * Math.sin(t * 12)}" style="fill:none;stroke:#ff5a3c;stroke-width:18;stroke-dasharray:44 26"/>`; }
      if (toss > 0) { fl = 0.9 * Math.exp(-Math.max(0, t - fly - 0.24) * 7) * (t > fly + 0.24 ? 1 : 0); if (t > fly + 0.22) lines = burst(540, 1010, 660, Math.min(1, 0.7 + (t - fly - 0.22) * 3), '#fff6c4') + lines + word(540, 1080, t < fly + 0.95 ? 'POW!' : 'OW.', t < fly + 0.95 ? pop(t, fly + 0.24, 0.18) : pop(t, fly + 0.95, 0.2), 260, -6, '#ff5a3c'); }
      if (t >= B.three + 0.1) lines += mark(860, 1500, pop(t, B.three + 0.12, 0.25), true);
    } else if (shot === 'again') {
      // the same crash, hands at nine and three
      const fwd = clamp01((t - B.same + 0.2) / (HIT2 - B.same + 0.2)), z = t < HIT2 ? lerp(-3.4, 0, fwd * fwd) : 0, since = t - HIT2, kick = since >= 0 ? Math.exp(-since * 5) : 0, sh = 0.05 * kick * Math.sin(t * 95);
      const out = since >= 0 ? easeOutCubic(since / 0.16) * (1 - 0.0 * since) : 0, relax = sm(t, B.bag - 0.2, 0.6), hug = since >= 0 ? easeOutCubic(since / 0.22) * (1 - 0.35 * relax) : 0, defl = 1 - 0.22 * sm(t, HIT2 + 1.4, 2);
      look(0.1 + sh, 1.6 + sh * 0.6, 4.95 - 0.2 * sm(t, HIT2, 2), 0, 1.25, 0);
      const thumb = sm(t, B.job - 0.2, 0.25);
      front({t, z, hour: 3, b: since >= 0 ? Math.min(1, 0.5 + since * 7) * defl : 0, out: out * (1 - 0.0 * relax), hug, kick, mood: since < 0 ? ex('panic') : ex('panic', 'smile', sm(t, B.now + 0.3, 0.4)), extra: {hair: 10 * Math.sin(t * 24) * kick, jaw: since < 0 ? 8 : 0, tilt: 3 * Math.sin(t * 70) * kick + 4 * Math.sin(t * 7) * thumb, left: undefined, blink: inOut(t, B.now + 0.75, B.now + 1.15, 0.08)}});
      dad.mesh.position.set(1.08, 0, -2.5); dad.mesh.scale.setScalar(1.06); dad.draw({id: 'dad', time: t, blink: 0, view: -30, ...ex('doubt', 'smile', sm(t, B.bag - 0.2, 0.3)), jaw: 0, gx: -0.6, left: [8, 0, 'fist'], right: [8, 0, 'fist']});
      if (since >= 0) { fl = 0.6 * Math.exp(-since * 16); const c = proj([0, 1.46, 0]); lines += word(c.x + 260, c.y - 200, 'POOF!', pop(t, HIT2 + 0.02, 0.2) * (1 - sm(t, HIT2 + 0.75, 0.15)), 120, 8, '#ffffff'); for (const q of [-1, 1]) lines += mark(540 + q * 330, c.y + 120, 0.62 * pop(t, B.now + 0.15 + (q > 0 ? 0.15 : 0), 0.25) * (1 - sm(t, B.bag - 0.4, 0.15)), true); }
      lines += mark(860, 1500, pop(t, B.job, 0.25), true); test = ['TEST 2', '9 & 3', '#7be08a'];
    } else if (shot === 'inches') {
      // from the side: the seat goes back until there are ten inches in between
      const k = easeInOutCubic((t - B.only - 0.35) / 0.9), sz = lerp(0.27, 0.12, k); sled.position.z = 0; chair.position.z = sz; bag.visible = false;
      look(4.3, 1.35, 0.32, 0, 1.12, 0.32);
      gab.mesh.rotation.set(0, Math.PI / 2, 0); gab.mesh.scale.setScalar(S); gab.mesh.position.set(0.02, -0.03, sz - 0.06); gab.mesh.renderOrder = 3;
      const wp = proj([0, WY, WZ]), gx = (wp.x - proj([0, WY, sz - 0.06]).x) / (proj([0, WY, 0]).x - proj([0, WY, 1]).x), far = (WZ - sz + 0.06) / K, hy = 466 - (WY + 0.03) / K;
      gab.draw({crop: 'bust', time: t, blink: inOut(t, 18.9, 18.98, 0.05), view: -90, ...ex(k < 0.5 ? 'panic' : 'panic', 'cool', k), jaw: 0, gx: -0.4, target: [far - 6, hy - 6], farTarget: [far - 2, hy - 26]});
      const y = 0.68, a = proj([0.02, y, WZ + 0.0]), c = proj([0.02, y, WZ - lerp(0.09, 0.25, k)]), on = sm(t, B.only + 0.15, 0.2), col = k > 0.9 ? '#7be08a' : '#ff5a3c', d = `M${a.x} ${a.y - 60} L${a.x} ${a.y + 60} M${c.x} ${c.y - 60} L${c.x} ${c.y + 60} M${a.x} ${a.y} L${c.x} ${c.y}`;
      lines += [[34, '#1d1b2e'], [16, col]].map(([sw, q]) => `<path d="${d}" opacity="${on}" style="fill:none;stroke:${q};stroke-width:${sw};stroke-linecap:round"/>`).join('') + word((a.x + c.x) / 2, a.y + 190, k > 0.9 ? '10 IN' : 'TOO CLOSE', on * (k > 0.9 ? pop(t, B.ten - 0.1, 0.25) : 1 - sm(k, 0.7, 0.2)), k > 0.9 ? 120 : 76, -3, col);
      lines += mark(860, 1500, pop(t, B.wheel2, 0.25), true); void gx;
    } else {
      // back then: a huge wheel, no power steering, no bag. Ten and two made sense.
      tint = 'sepia(0.6) saturate(1.1) contrast(1.03)'; gab.mesh.visible = false;
      const G = t * 9, turn = 0.42 * Math.sin((t - B.dad) * 2.6); look(OX + 0.8, 1.95, 5.6 - 0.3 * sm(t, B.dad, 3), OX + 0.16, 1.3, 0);
      wheelO.rotation.z = -turn; oldCar.body.position.y = 0.012 * Math.sin(t * 17); oldTrees.forEach((g, i) => { const s = i % 2 ? 1 : -1, n = Math.floor(G / 7) + Math.floor(i / 2) - 11, h = n * 2 + (s > 0 ? 1 : 0); g.position.set(s * (4.6 + 3.5 * hash(h * 1.3)), 0, n * 7 - G); });
      dad.mesh.visible = true; dad.mesh.rotation.set(0, 0, 0); dad.mesh.scale.setScalar(1.04); dad.mesh.position.set(OX + 0.35, 0.06, 0.02); dad.mesh.renderOrder = 6;
      const wp = (h) => { const [x, y] = clock(h, 0.44), c = Math.cos(turn), s = Math.sin(turn), X = x * c + y * s, Y = -x * s + y * c; return onto(dad, 1.04, [OX + 0.36 + X, 0.85 + Y * 0.955, 0.5 + Y * 0.3]); };
      dad.draw({crop: 'bust', id: 'dad', time: t, view: 0, ...ex('cool', 'smile', 0.7), jaw: 0, gx: 0, tilt: 4 * Math.sin((t - B.dad) * 2.6), target: wp(10), farTarget: wp(2), blink: inOut(t, 21.9, 21.98, 0.05)});
      const k1 = pop(t, B.dad + 0.45, 0.25), k2 = pop(t, B.learned + 0.25, 0.25), p = proj([OX + 0.36, 0.93, 0.5]);
      if (k1 > 0.01) lines += word(400, 1330, 'HUGE WHEEL', k1, 74, -4, '#ffffff'); if (k2 > 0.01) lines += word(600, 1470, 'NO AIRBAG', k2, 84, 3, '#ffd23f'); void p;
    }
    if (labOn && lab.userData.k !== test.join()) { lab.userData.k = test.join(); board.repaint(...test); }

    const c0 = shot === 'pov' ? PX : shot === 'old' ? OX : 0; sun.target.position.set(c0, 0, 0); sun.position.set(c0 + 4, 11, shot === 'pov' ? -7 : 8);
    canvas.style.filter = tint; vig.style.opacity = shot === 'old' ? 1 : 0;
    renderer.render(scene, camera);
    if (cfg.clean) return {};

    // ---- overlay
    flash.style.opacity = fl; lidU.style.transform = `translateY(${-110 * (1 - lid)}%)`; lidD.style.transform = `translateY(${110 * (1 - lid)}%)`; lidU.style.opacity = lidD.style.opacity = lid > 0.01 ? 1 : 0;
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (h1.dataset.k !== hk.html) { h1.innerHTML = hk.html; h1.dataset.k = hk.html; h1.style.background = `rgba(0,0,0,${HOOKS.indexOf(hk) % 2 ? 0.004 : 0.008})`; } // a new background repaints the whole box
    h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
    h1.style.transform = `scale(${hk.f ? 0.8 + 0.2 * pop(t, hk.a) : 1})`;
    svg.innerHTML = lines;
    return {};
  };
  const resize = () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize();
  return {render, resize};
});
