import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, hash, lerp, smooth} from '../kit/util.js';
import {createFigure, createGabriel, UNIT} from '../../personagem/gabriel/textura.js';
import Dad from '../../personagem/familia/pai.mjs'; // kept out of git while the repository is public (see .gitignore)
import {basic, casts, ex, lambert, plane, talker} from '../gabriel/kit.js';
import {sedan} from '../gabriel/road.js';
import {at, ball, box, cyl, sky, sign, solid, tree} from '../loteria/world.js';
import TL from './timeline.json';
import MOUTH from './boca.json';

// "Your dad told you five things about cars. Only one is still true." The 60-second test: five short claims in dad's own voice,
// each with its own proof, a scoreboard that never leaves the screen and a fifth card that stays face down until the end.
// World: 1 unit = 1 m, winter. The car stands at the origin with its nose at +z; road and home are swapped around it, the
// braking test is at x = 60, the dinner table at x = -60. Front shots look towards -z. render(t) is pure.

const B = TL.beats, DUR = TL.duration, TX = 60, DX = -60;
const DEFAULTS = {duration: DUR, fps: 30, hud: {enabled: false, title: 'dadfive', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const V = new THREE.Vector3(), talk = talker(MOUTH, DUR);
const SHOTS = [['drive', 0], ['night', B.light - 0.22], ['glare', B.couldnt - 0.12], ['warm', B.warm - 0.32], ['slip', B.slip - 0.3], ['test', B.abs - 0.15], ['oil', B.oil - 0.28], ['four', B.four - 0.25], ['storm', B.stuck - 0.35], ['pipe', B.clear - 0.12], ['dinner', B.one - 0.3], ['drive', B.back]];
const shotOf = (t) => SHOTS.reduce((k, s) => (t >= s[1] ? s : k), SHOTS[0]);
const SAYS = [[B.light, B.not1 - 0.6], [B.warm, B.old - 0.9], [B.slip, B.dont - 0.5], [B.oil, B.most - 0.5], [B.tank, B.stuck - 0.5]]; // when dad himself speaks

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), DAY = sky('#7fb2e8', '#f3f7ff'), NIGHT = sky('#0b1436', '#2b3a6e'), STORM = sky('#3c4a72', '#8d9bbd'), ROOM = sky('#e9c79a', '#f4dcb8');
  const camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.05, 600);
  const hemi = new THREE.HemisphereLight('#ffffff', '#c3d2ee', 1.55), sun = new THREE.DirectionalLight('#fff0dc', 1.6);
  scene.add(hemi, sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 70});
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;

  const flat = (w, h, color, o = 1) => { const m = plane(w, h, basic(color, o)); m.rotation.x = -Math.PI / 2; return m; };
  const slab = (w, h, color, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lambert(color)); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return at(m, x, y, z); };
  const pine = (h) => { const g = tree(h); for (const [y, r, k] of [[0.72, 0.17, 0.16], [0.97, 0.12, 0.14]]) g.add(at(solid(new THREE.ConeGeometry(h * r, h * k, 7), '#ffffff', 0.02), 0, h * y, 0)); return casts(g); };
  // ---- outdoors: snow, a road that slides, dad's driveway
  const out = new THREE.Group(), road = new THREE.Group(), home = new THREE.Group(); scene.add(out); out.add(road, home);
  out.add(slab(500, 500, '#eef4fd', 0, -0.06, 0));
  road.add(slab(7.4, 500, '#7d8598', 0, -0.01, 0)); for (const s of [-1, 1]) road.add(at(flat(0.12, 500, '#f4f1e4'), s * 3.4, 0.004, 0), at(box(0.9, 0.34, 400, '#ffffff', 0.02), s * 4.3, 0.05, 0));
  const dashes = new THREE.Group(); road.add(dashes); for (let i = -30; i < 30; i++) dashes.add(at(flat(0.13, 1.8, '#ffd23f'), 1.75, 0.004, i * 5));
  const woods = [...Array(48)].map((_, i) => { const g = pine(3 + hash(i) * 2.4); road.add(g); return g; });
  for (const s of [-1, 1]) for (const [x, r, h] of [[-46, 34, 10], [44, 38, 12], [4, 50, 14]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), lambert('#dbe6f6')); m.scale.set(r, h, r * 0.4); road.add(at(m, x, -1, s * 170)); }
  { home.add(slab(5, 16, '#c9d2e2', 0, 0, 1)); const g = new THREE.Group(); g.add(at(box(13, 3.6, 1, '#d9b98a', 0.03), 0, 1.8, 0), at(box(13.8, 0.42, 1.9, '#ffffff', 0.03), 0, 3.74, 0.2), at(box(4.2, 2.6, 0.12, '#ffffff', 0.03), 0, 1.3, 0.5));
    for (let i = 1; i < 5; i++) g.add(at(box(4.1, 0.05, 0.05, '#c4cad6', 0), 0, i * 0.52, 0.58));
    for (const x of [-4.4, 4.4]) g.add(at(box(1.7, 1.5, 0.12, '#ffffff', 0.025), x, 1.9, 0.5), at(box(1.45, 1.25, 0.05, '#ffe39a', 0), x, 1.9, 0.58), at(box(0.07, 1.25, 0.06, '#ffffff', 0), x, 1.9, 0.6), at(box(2.0, 0.5, 0.6, '#ffffff', 0.03), x, 0.25, 0.9));
    home.add(casts(at(g, 0, 0, -6.5))); for (const [x, z] of [[-9, -10], [-6, -12], [8, -11], [10.5, -9]]) home.add(at(pine(6), x, 0, z)); for (const s of [-1, 1]) home.add(casts(at(box(0.7, 0.42, 15, '#ffffff', 0.025), s * 2.75, 0.1, 1.2))); }
  const snowman = () => { const g = new THREE.Group(); g.add(at(ball(0.5, '#ffffff', 3, 0.022), 0, 0.45, 0), at(ball(0.36, '#ffffff', 3, 0.022), 0, 1.12, 0), at(ball(0.27, '#ffffff', 3, 0.022), 0, 1.62, 0)); g.add(at(cyl(0.3, 0.3, 0.04, '#1d2233', 20, 0.014), 0, 1.84, 0), at(cyl(0.19, 0.19, 0.3, '#1d2233', 20, 0.014), 0, 2.0, 0)); for (const s of [-1, 1]) { g.add(at(ball(0.035, '#1d1b2e', 1, 0), s * 0.1, 1.68, 0.24)); const a = cyl(0.022, 0.022, 0.6, '#7a5230', 6, 0.01); a.rotation.z = s * -1.0; g.add(at(a, s * 0.52, 1.28, 0)); } const n = solid(new THREE.ConeGeometry(0.045, 0.24, 8), '#ff8a2b', 0.01); n.rotation.x = Math.PI / 2; g.add(at(n, 0, 1.6, 0.36), at(cyl(0.29, 0.29, 0.12, '#e2412e', 20, 0.014), 0, 1.38, 0)); return casts(g); };
  const frosty = snowman(); scene.add(frosty);
  const NF = 170, flakes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.022, 0), basic('#ffffff'), NF); flakes.frustumCulled = false; scene.add(flakes);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3();

  // ---- the car and the two of them
  const car = sedan('teal'); scene.add(car.g);
  const lamp = box(0.3, 0.06, 0.2, '#fff3b0', 0.012); car.body.add(at(lamp, 0, 1.93, 0.18));
  const snowRoof = box(1.5, 0.14, 1.54, '#ffffff', 0.022); car.body.add(at(snowRoof, 0, 2.13, -0.26)); const snowHood = box(1.56, 0.1, 1.1, '#ffffff', 0.02); car.body.add(at(snowHood, 0, 1.0, 1.28));
  const pipe = cyl(0.075, 0.075, 0.34, '#aeb8cc', 18, 0.014); pipe.rotation.x = Math.PI / 2; car.g.add(at(pipe, 0.5, 0.24, -2.08));
  const stick = sign(0.36, 0.3, 360, 300, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.strokeStyle = '#1d1b2e'; c.lineWidth = 14; c.strokeRect(7, 7, W - 14, H - 14); c.textAlign = 'center'; c.fillStyle = '#e2412e'; c.font = '900 62px Inter'; c.fillText('NEXT OIL', W / 2, 92); c.fillStyle = '#1d1b2e'; c.font = '900 96px Inter'; c.fillText('3,000', W / 2, 200); c.font = '900 52px Inter'; c.fillText('MILES', W / 2, 264); }).mesh; stick.renderOrder = 12; scene.add(stick);
  const gab = createGabriel(THREE, 2.6), dad = createFigure(THREE, Dad, 2.6); scene.add(gab.mesh, dad.mesh); gab.mesh.renderOrder = 6; dad.mesh.renderOrder = 6;
  const drifts = [[-1.5, 0.5, 1.9, 1.5, 0.8, 1.0], [1.6, 0.4, 1.7, 1.4, 0.75, 1.1], [0, 0.2, 2.6, 1.9, 0.62, 0.8], [-1.7, 0.3, 0, 0.9, 0.7, 1.8], [1.75, 0.3, -0.2, 0.9, 0.75, 1.9]].map(([x, y, z, a, b, c]) => { const m = solid(new THREE.SphereGeometry(1, 26, 16), '#ffffff', 0.022); m.scale.set(a, b, c); scene.add(casts(at(m, x, y - 0.3, z))); return m; });
  const plug = solid(new THREE.SphereGeometry(1, 24, 16), '#ffffff', 0.02); scene.add(plug);

  // ---- the braking test, seen from behind and above
  const test = new THREE.Group(); scene.add(at(test, TX, 0, 0));
  test.add(slab(400, 400, '#eef4fd', 0, -0.06, 0), slab(8, 200, '#8d95a8', 0, -0.01, 0)); for (const s of [-1, 1]) test.add(at(flat(0.13, 200, '#f4f1e4'), s * 3.7, 0.004, 0), at(box(0.9, 0.34, 160, '#ffffff', 0.02), s * 4.6, 0.05, 0)); for (let i = -18; i < 18; i++) test.add(at(flat(0.13, 1.6, '#f4f1e4'), 0, 0.004, i * 4));
  test.add(at(flat(7.4, 0.35, '#ff5a3c'), 0, 0.006, 0)); for (let i = 0; i < 18; i++) test.add(at(pine(3.4 + hash(i) * 1.6), (i % 2 ? 1 : -1) * (6.4 + 2.5 * hash(i * 3)), 0, -14 + i * 2.6));
  const cars = [sedan('amber'), sedan('teal')]; cars.forEach((c) => test.add(c.g));
  const glow = cars.map((c) => [-0.62, 0.62].map((x) => { const m = plane(0.62, 0.42, basic('#ff2a1a', 0.75)); m.rotation.y = Math.PI; m.renderOrder = 4; c.body.add(at(m, x, 0.7, -2.0)); return m; }));

  // ---- dinner
  const room = new THREE.Group(); scene.add(at(room, DX, 0, 0));
  room.add(slab(30, 30, '#b98a5c', 0, 0, 0), at(box(20, 9, 0.2, '#e3a96f', 0), 0, 4.5, -3), at(box(20, 0.24, 0.3, '#ffffff', 0.02), 0, 0.12, -2.86));
  for (let i = -8; i <= 8; i++) room.add(at(box(0.05, 9, 0.02, '#d99a5c', 0), i * 0.9, 4.5, -2.88));
  { const w = new THREE.Group(); w.add(at(box(1.7, 1.5, 0.1, '#ffffff', 0.025), 0, 0, 0), at(box(1.46, 1.26, 0.05, '#22305e', 0), 0, 0, 0.05), at(box(0.07, 1.26, 0.06, '#ffffff', 0), 0, 0, 0.08), at(box(1.46, 0.07, 0.06, '#ffffff', 0), 0, 0, 0.08)); room.add(at(w, 0, 2.55, -2.86)); }
  { const tb = new THREE.Group(); tb.add(at(box(3.4, 0.12, 1.3, '#ffffff', 0.024), 0, 0.98, 0.75), at(box(3.4, 0.5, 0.05, '#e2412e', 0.02), 0, 0.72, 1.4)); for (const x of [-0.8, 0.8]) tb.add(at(cyl(0.3, 0.24, 0.04, '#dfe9f8', 28, 0.014), x, 1.06, 0.95)); const bird = solid(new THREE.SphereGeometry(0.34, 24, 16), '#c9772e', 0.02); bird.scale.set(0.8, 0.5, 0.62); tb.add(at(cyl(0.52, 0.44, 0.05, '#eef2f8', 30, 0.016), 0, 1.07, 0.72), at(bird, 0, 1.2, 0.72)); for (const s of [-1, 1]) { const l = solid(new THREE.CapsuleGeometry(0.06, 0.15, 6, 12), '#b5651f', 0.012); l.rotation.z = s * 0.9; tb.add(at(l, s * 0.25, 1.18, 0.84)); } room.add(casts(tb)); }

  // ---- overlay
  const app = document.getElementById('app'), ov = document.createElement('div');
  ov.className = 'ov'; ov.innerHTML = '<div class="haze"></div><div class="glow"></div><div class="flash"></div><svg class="lines"></svg><div class="hook"></div>'; app.appendChild(ov);
  const [haze, glowEl, flash, svg, h1] = ['.haze', '.glow', '.flash', '.lines', '.hook'].map((q) => ov.querySelector(q));
  if (cfg.clean) ov.style.display = 'none';
  const T0 = '5 THINGS YOUR DAD<br>SAID ABOUT CARS.<br><span class="good">ONLY 1</span>&nbsp; IS TRUE.';
  const HOOKS = [
    {a: 0, html: T0, f: 0},
    {a: B.light - 0.22, html: '<span class="q">“TURN THAT<br>LIGHT OFF!</span>'},
    {a: B.illegal - 0.25, html: '<span class="q">“IT\'S ILLEGAL<br>TO DRIVE LIKE THIS!”</span>'},
    {a: B.not1 - 0.2, html: 'NO STATE HAS<br>A <span class="bad">LAW</span> AGAINST IT.'},
    {a: B.couldnt - 0.1, html: 'HE JUST<br><span class="hot">COULDN\'T SEE.</span>'},
    {a: B.lightend + 0.02, html: '<span class="good">LIGHT OFF.</span>'},
    {a: B.warm - 0.32, html: '<span class="q">“LET THE ENGINE<br>WARM UP.</span>'},
    {a: B.ten - 0.1, html: '<span class="q">TEN MINUTES,<br>AT LEAST!”</span>'},
    {a: B.old - 0.55, html: 'THAT WAS FOR OLD<br><span class="hot">CARBURETORS.</span>'},
    {a: B.today, html: 'TODAY?<br><span class="good">30 SECONDS.</span>'},
    {a: B.road - 1.25, html: 'IT WARMS UP FASTER<br><span class="good">ON THE ROAD.</span>'},
    {a: B.slip - 0.3, html: '<span class="q">“IT\'S SLIPPERY!</span>'},
    {a: B.pump - 0.05, html: '<span class="q">PUMP THE<br>BRAKES!”</span>'},
    {a: B.dont - 0.05, html: '<span class="bad">PLEASE DON\'T.</span>'},
    {a: B.abs - 0.15, html: '<span class="hot">ABS</span> PUMPS<br>THEM FOR YOU.'},
    {a: B.push - 0.05, html: 'PUSH HARD.<br><span class="good">AND HOLD.</span>'},
    {a: B.oil - 0.28, html: '<span class="q">“CHANGE THE OIL<br>EVERY 3,000 MILES!”</span>'},
    {a: B.most - 0.05, html: 'MOST CARS NOW:<br><span class="good">5,000 TO 10,000.</span>'},
    {a: B.manual - 0.25, html: 'TRUST THE <span class="good">MANUAL,</span><br>NOT THE STICKER.'},
    {a: B.four - 0.25, html: 'THAT\'S <span class="bad">4 WRONG.</span>'},
    {a: B.right - 0.5, html: 'SO HE WAS <span class="good">RIGHT</span><br>ABOUT #5.'},
    {a: B.tank - 0.05, html: '<span class="q">“NEVER LET IT<br>DROP BELOW HALF</span>'},
    {a: B.half + 0.25, html: '<span class="q">IN WINTER.”</span>'},
    {a: B.stuck - 0.35, html: 'STUCK IN<br><span class="hot">THE SNOW?</span>'},
    {a: B.heater - 0.95, html: 'THAT GAS IS<br><span class="good">YOUR HEATER.</span>'},
    {a: B.clear - 0.12, html: 'CLEAR THE<br><span class="hot">EXHAUST FIRST.</span>'},
    {a: B.one - 0.3, html: '<span class="hot">1 OUT OF 5.</span>'},
    {a: B.dinner - 0.4, html: 'AND AT DINNER...<br>ALL OF THEM, <span class="bad">AGAIN.</span>'},
    {a: B.back, html: T0},
  ];
  const proj = (p) => { const v = new THREE.Vector3(...p).project(camera); return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight}; };
  const look = (px, py, pz, tx, ty, tz, fov = 38) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
  const word = (x, y, text, k, size, rot, fill = '#ffffff') => (k <= 0.01 ? '' : `<text transform="translate(${x} ${y}) rotate(${rot}) scale(${k})" text-anchor="middle" style="font:900 ${size}px Inter;fill:${fill};stroke:#1d1b2e;stroke-width:${size * 0.24};paint-order:stroke;stroke-linejoin:round">${text}</text>`);
  const K = 'stroke="#1d1b2e" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"';
  const ICON = [
    `<path d="M-19 22 C-19 6 -36 0 -36 -20 A36 36 0 0 1 36 -20 C36 0 19 6 19 22Z" fill="#ffd23f" ${K}/><path d="M-17 34 H17 M-12 46 H12" fill="none" ${K}/>`,
    `<circle cy="2" r="42" fill="#ffffff" ${K}/><path d="M0 -24 V2 L18 14 M-10 -52 H10" fill="none" ${K}/>`,
    `<path d="M-30 -46 H30 L36 34 Q0 48 -36 34Z" fill="#8f9bb5" ${K}/><path d="M-20 -26 H20 M-22 -6 H22 M-24 14 H24" fill="none" ${K}/>`,
    `<path d="M0 -52 C26 -14 36 2 36 18 A36 34 0 0 1 -36 18 C-36 2 -26 -14 0 -52Z" fill="#c9772e" ${K}/><path d="M-16 22 Q-14 36 0 38" fill="none" stroke="#ffe0b8" stroke-width="8" stroke-linecap="round"/>`,
    `<path d="M-38 46 V-34 Q-38 -46 -26 -46 H8 Q20 -46 20 -34 V46Z" fill="#e2412e" ${K}/><rect x="-26" y="-34" width="34" height="24" rx="4" fill="#ffffff" ${K}/><path d="M20 0 H30 Q38 0 38 10 V26 Q38 36 44 36 Q50 36 50 26 V-16 L38 -30" fill="none" ${K}/>`,
  ];
  const cardAt = (i) => 120 + i * 210;
  // state of card i: verdict 0 none, -1 false, 1 true
  const VER = [B.not1, B.old - 0.5, B.dont + 0.05, B.most + 0.1, B.heater], ACT = [B.light - 0.1, B.warm - 0.2, B.slip - 0.2, B.oil - 0.2, B.tank - 0.2, B.one - 0.2];
  const board = (t) => {
    let o = '';
    for (let i = 0; i < 5; i++) {
      const loop = t >= B.back, on = !loop && t >= ACT[i] && t < ACT[i + 1] ? 1 : 0, k = loop || t < ACT[0] ? 1 : 1 + 0.16 * (sm(t, ACT[i], 0.2) - sm(t, ACT[i + 1], 0.2)), hop = t < 2.2 ? 26 * Math.sin(Math.PI * clamp01((t - 0.8 - i * 0.16) / 0.26)) : 0;
      const v = loop ? 0 : t >= VER[i] ? (i === 4 ? 1 : -1) : 0, vk = v ? pop(t, VER[i], 0.25) : 0, face = i < 4 || (!loop && t >= B.tank - 0.1), flip = i === 4 && !loop ? 1 - 2 * Math.abs(0.5 - clamp01((t - B.tank + 0.25) / 0.3)) : 0, q = i === 4 && !face;
      const shake = i === 4 && !loop && t >= B.right - 0.4 && t < B.tank - 0.3 ? 5 * Math.sin(t * 34) : 0;
      o += `<g transform="translate(${cardAt(i)} ${1488 - hop}) rotate(${shake}) scale(${k * (1 - flip)} ${k})"><rect x="-88" y="-88" width="176" height="176" rx="26" fill="${q ? '#3b4664' : v < 0 ? '#ffd9cf' : v > 0 ? '#d9f7dc' : on ? '#fff3c4' : '#fbf3df'}" stroke="${on ? '#ffb23f' : '#1d1b2e'}" stroke-width="${on ? 14 : 10}"/>${q ? '<text y="44" text-anchor="middle" style="font:900 128px Inter;fill:#ffd23f">?</text>' : `<g transform="scale(1.16)" opacity="${v < 0 ? 0.8 : 1}">${ICON[i]}</g>`}${v ? `<g transform="translate(${v < 0 ? 0 : 56} ${v < 0 ? 0 : -58}) scale(${vk}) rotate(-6)">${v < 0 ? '<path d="M-56 -56 L56 56 M56 -56 L-56 56" style="fill:none;stroke:#1d1b2e;stroke-width:33;stroke-linecap:round"/><path d="M-56 -56 L56 56 M56 -56 L-56 56" style="fill:none;stroke:#ff4a2e;stroke-width:18;stroke-linecap:round"/>' : '<circle r="46" style="fill:#3fcf6b;stroke:#1d1b2e;stroke-width:10"/><path d="M-21 2 L-6 18 L23 -16" style="fill:none;stroke:#fff;stroke-width:14;stroke-linecap:round;stroke-linejoin:round"/>'}</g>` : ''}</g>`;
    }
    return o;
  };
  const seat = (f, x, y, z, s, roll = 0) => { f.mesh.visible = true; f.mesh.position.set(x, y, z); f.mesh.scale.setScalar(s); f.mesh.rotation.set(0, Math.atan2(camera.position.x - x, camera.position.z - z) * 0.8, roll); };
  const HANDS = {target: [-60, 176], farTarget: [62, 176]};

  const render = (t) => {
    const [shot, t0] = shotOf(t), u = t - t0, w = t >= B.back ? t - DUR : t;
    let lampAt = null, lines = '', hz = 0, fl = 0, bg = DAY, light = [1.55, 1.6], snow = 0.5, dir = -1, speed = 0, haveCar = true, atHome = false;
    const base = {time: t, blink: 0, jaw: 0}, says = SAYS.some(([a, b]) => t >= a - 0.1 && t < b), mouth = (e) => (says ? talk(t, e) : {...e, jaw: 0});
    gab.mesh.visible = dad.mesh.visible = false; frosty.visible = false; stick.visible = false; lamp.visible = false; drifts.forEach((m) => { m.visible = false; }); plug.visible = false; pipe.visible = true; car.front.visible = true; car.rear.visible = true; car.g.rotation.set(0, 0, 0); car.g.position.set(0, 0, 0); car.body.position.set(0, 0, 0); car.body.rotation.set(0, 0, 0); snowRoof.visible = true; snowHood.visible = false;
    for (const f of [gab, dad]) { f.mesh.material.opacity = 1; f.mesh.material.alphaTest = 0.4; }

    const wag = (k = 1) => ({target: [-128 + 10 * Math.sin(t * 9) * k, 10 + 34 * Math.sin(t * 9) * k], farTarget: [70, 190]});
    if (shot === 'drive') {
      speed = 9; look(0.12 * Math.sin(w * 0.5), 2.05, 6.9 - 0.12 * w, 0, 1.36, 0); car.body.position.y = 0.012 * Math.sin(w * 19);
      seat(dad, -0.4, 0.05, 0, 1.04); seat(gab, 0.38, 0.05, 0, 1.0);
      dad.draw({...base, crop: 'bust', id: 'dad', view: 0, headView: 14, ...ex('smile', 'cool', 0.4), jaw: 5 + 5 * Math.abs(Math.sin(w * 8)), gx: 0.5, tilt: 3 * Math.sin(w * 5), ...wag(), blink: inOut(w, 1.6, 1.68, 0.05)});
      gab.draw({...base, crop: 'bust', view: 0, ...ex('sleepy', 'doubt', 0.5), gx: w > B.only - 0.1 && w < 3.4 ? -0.8 : 0, ...HANDS, blink: inOut(w, 0.6, 0.72, 0.06)});
    } else if (shot === 'night') {
      speed = 9; bg = NIGHT; light = [0.5, 0.12]; snow = 0.4; lamp.visible = true; const no = t >= B.not1 - 0.25;
      look(0, 1.95, 5.7 - 0.2 * sm(t, t0, 3), 0, 1.42, 0); car.body.position.y = 0.012 * Math.sin(t * 19);
      seat(dad, -0.4, 0.05, 0, 1.04); seat(gab, 0.38, 0.05, 0, 1.0);
      const c = proj([0, 1.86, 0.2]); lampAt = [c.x, c.y + 14, 0.94 + 0.05 * Math.sin(t * 13)];
      dad.draw({...base, crop: 'bust', id: 'dad', view: 0, headView: no ? 0 : 16, ...mouth(ex('mad', 'panic', no ? 0.75 : 0)), gx: 0.5, gy: -0.3, farTarget: no ? [70, 190] : [112, -70 + 9 * Math.sin(t * 16)], target: no ? [-66, 186] : [-120 + 8 * Math.sin(t * 14), 30 + 26 * Math.sin(t * 14)], blink: inOut(t, B.not1 + 0.4, B.not1 + 0.48, 0.05)});
      gab.draw({...base, crop: 'bust', view: 0, headView: no ? 0 : -14, ...ex('panic', 'cool', no ? 1 : 0), gx: no ? 0 : -0.7, gy: no ? 0 : -0.3, ...HANDS});
      if (no) lines += word(540, 1300, 'NOT ILLEGAL', pop(t, B.not1 - 0.02, 0.22), 118, -5, '#ff5a3c');
    } else if (shot === 'glare') {
      // through the windshield: the lamp paints them on the glass, and hides what is on the road
      const off = t >= B.lightend + 0.02, u2 = t - B.lightend; bg = NIGHT; light = off ? [0.8, 0.25] : [0.42, 0.1]; dir = 1; speed = off ? 9 * Math.max(0, 1 - u2 / 0.45) : 9; snow = 0.5;
      look(0, 1.5, -0.5, 0, 1.24, 6, 58); car.rear.visible = false; car.front.visible = false; snowRoof.visible = false;
      frosty.visible = true; frosty.rotation.y = Math.PI; frosty.position.set(0.15, 0, off ? 5.6 + 1.5 * Math.pow(Math.max(0, 1 - u2 / 0.45), 2) : 10.6 - 2.4 * clamp01(u / 2.5));
      hz = off ? 0 : 0.92 + 0.05 * Math.sin(t * 17);
      if (!off) { for (const [f, x] of [[dad, 0.46], [gab, -0.46]]) { f.mesh.visible = true; f.mesh.material.opacity = 0.5; f.mesh.material.alphaTest = 0.08; f.mesh.position.set(x, -0.02, 1.35); f.mesh.scale.setScalar(1.12); f.mesh.rotation.set(0, Math.PI, 0); }
        dad.draw({...base, crop: 'bust', id: 'dad', view: 0, ...ex('doubt', 'mad', 0.6), gy: 0, target: [-60, 176], farTarget: [62, 176], tilt: 3 * Math.sin(t * 6)}); gab.draw({...base, crop: 'bust', view: 0, ...ex('doubt', 'panic', 0.3), ...HANDS, tilt: -3 * Math.sin(t * 5)}); }
      else { fl = 0.35 * Math.exp(-u2 * 14); lines += word(560, 1290, 'OH.', pop(t, B.lightend + 0.3, 0.2), 130, -5, '#ffffff'); }
      const e = ['M150 1920 L470 1010 L610 1010 L930 1920Z']; lines = `<path d="${e[0]}" fill="#fff3b0" opacity="${off ? 0.2 : 0.07}"/>` + lines;
    } else if (shot === 'warm') {
      // the driveway. Dad has coffee, his son has icicles; then thirty seconds, and he is gone
      atHome = true; const go = Math.max(0, t - B.road + 0.75), z = 0.9 * go * go * 4, idle = Math.sin(t * 27);
      look(-0.18, 2.05, 8.9, -0.2, 1.36, 0); car.g.position.set(0.5 + 0.5 * smooth(go / 0.9), 0, z); car.g.rotation.y = 0.2 * smooth(go / 0.6); car.body.position.y = 0.012 * idle; snowHood.visible = t < B.today + 0.2;
      const cold = t < B.today + 0.35, dx = -1.28;
      seat(gab, car.g.position.x + 0.36, 0.05, z, 1.0); gab.draw({...base, crop: 'bust', view: 0, ...ex(cold ? 'prep' : 'cool', 'cool', cold ? 0 : 1), hair: cold ? 5 * Math.sin(t * 50) : 0, tilt: cold ? 1.6 * Math.sin(t * 44) : 0, gx: cold ? -0.7 : 0, glasses: !cold && t > B.thirty + 0.5 ? 'sun' : '', ...HANDS}); if (go > 1.35) gab.mesh.visible = false; if (z > 6.2) haveCar = false;
      seat(dad, dx, 0, 1.25, 0.98); dad.mesh.renderOrder = 8; const left = go > 0.35;
      dad.draw({...base, id: 'dad', view: left ? 0 : 24, ...mouth(left ? ex('panic') : t < B.old - 0.6 ? ex('smile', 'cool', 0.4) : ex('doubt')), hold: 'mug', target: [-22, 172], propAngle: 0, right: [8, 0, 'fist'], gx: left ? 0 : 0.7, hair: left ? 9 * Math.sin(t * 22) * Math.exp(-(go - 0.35) * 2) : 0, blink: inOut(t, B.old, B.old + 0.08, 0.05)});
      // the clock: ten minutes, then thirty seconds
      const k = easeInOutCubic((t - B.today) / (B.thirty + 0.35 - B.today)), sec = t < B.today ? 600 - Math.floor((t - B.ten) * 1) * (t > B.ten ? 1 : 0) : Math.round(lerp(598, 30, k)), txt = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, ck = pop(t, B.ten - 0.05, 0.25) * (1 - sm(t, B.road - 0.35, 0.15)), hit = pop(t, B.thirty + 0.3, 0.2);
      if (ck > 0.01) lines += `<g transform="translate(700 1262) scale(${ck * (1 + 0.12 * (k >= 1 ? Math.sin(Math.min(1, hit) * Math.PI) : 0))})"><rect x="-205" y="-92" width="410" height="170" rx="30" fill="#1d1b2e" stroke="${k >= 1 ? '#7be08a' : '#ff5a3c'}" stroke-width="13"/><text y="46" text-anchor="middle" style="font:900 138px Inter;fill:${k >= 1 ? '#7be08a' : '#ff8a6b'};font-variant-numeric:tabular-nums">${txt}</text></g>`;
      if (haveCar) for (let i = 0; i < 5; i++) { const q = (t * 0.7 + i / 5) % 1, p = proj([car.g.position.x + 0.95 + 0.7 * q, 0.35 + 0.9 * q, z - 1.9]); lines = `<circle cx="${p.x}" cy="${p.y}" r="${22 + 46 * q}" style="fill:#ffffff;stroke:none" opacity="${0.6 * (1 - q)}"/>` + lines; }
      if (go > 0.2 && go < 1.6) for (let i = 0; i < 12; i++) { const q = clamp01((go - 0.2) / 0.9 - hash(i) * 0.3), p = proj([0.7 + (hash(i * 3) - 0.5) * 2.2, 0.15 + 1.1 * q * hash(i * 5), 1.6]); lines += `<circle cx="${p.x}" cy="${p.y}" r="${20 + 60 * q * hash(i * 7)}" style="fill:#ffffff;stroke:#c9d6ea;stroke-width:5" opacity="${0.9 * Math.sin(q * Math.PI)}"/>`; }
    } else if (shot === 'slip') {
      // pumping: the car nods, and nothing good happens
      const no = t >= B.dont - 0.06, f = no ? 0 : 1; speed = no ? 0 : 8; snow = 0.9; const nod = f * Math.max(0, Math.sin((t - B.pump) * 11)) * (t > B.pump ? 1 : 0), slide = f * Math.sin(t * 3.4);
      look(0.35 * slide * 0.4, 2.0, 6.5, 0, 1.36, 0); car.g.rotation.y = 0.2 * slide; car.g.position.x = 0.25 * slide; car.body.rotation.x = 0.05 * nod; car.body.position.y = -0.03 * nod;
      const cx = car.g.position.x; seat(dad, cx - 0.4, 0.05 - 0.05 * nod, 0.05, 1.04, 0.05 * slide); seat(gab, cx + 0.38, 0.05 - 0.05 * nod, 0.05, 1.0, 0.05 * slide);
      dad.draw({...base, crop: 'bust', id: 'dad', view: 0, ...mouth(no ? ex('panic', 'doubt', 0.6) : ex('panic')), target: no ? [-66, 186] : [-122, -60 + 20 * Math.sin(t * 19)], farTarget: no ? [70, 190] : [122, -60 - 20 * Math.sin(t * 19)], hair: 8 * nod, tilt: 4 * slide});
      gab.draw({...base, crop: 'bust', view: 0, headView: no ? -20 : 0, ...ex('panic', 'doubt', no ? 1 : 0), jaw: no ? 0 : 6, hair: 8 * nod, gx: no ? -0.7 : 0, ...HANDS, tilt: 4 * slide});
      if (!no && t > B.pump) for (let i = 0; i < 4; i++) { const a = B.pump + i * 0.571; lines += word(300 + (i % 2) * 480, 1270 - (i % 2) * 60, 'PUMP!', t >= a ? pop(t, a, 0.14) * (1 - sm(t, a + 0.36, 0.14)) : 0, 92, i % 2 ? 7 : -7, '#ffffff'); }
    } else if (shot === 'test') {
      // two cars, one red line: pump against push and hold
      haveCar = false; dir = 1; snow = 0; const z0 = -11.5, a = t - t0 - 0.25, stop = (vel, dec) => { const T = vel / dec, q = Math.max(Math.min(a, T), Math.min(a, 0)); return vel * q - 0.5 * dec * q * q; };
      const VEL = 9.94, DP = 2.76, DH = 4.55, zP = z0 + stop(VEL, DP), zH = z0 + stop(VEL, DH), pumping = a > 0 && Math.sin(a * 15) > 0;
      look(TX, 15.5, -21.5, TX, 0, 0.6); [[cars[0], 1.85, zP], [cars[1], -1.85, zH]].forEach(([c, x, z], i) => { const moving = a > 0 && a < VEL / (i ? DH : DP); c.g.position.set(x + (i ? 0 : 0.14 * Math.sin(a * 5) * (moving ? 1 : 0)), 0, z); c.g.rotation.y = i ? 0 : 0.12 * Math.sin(a * 5) * (moving ? 1 : 0); c.body.rotation.x = moving ? (i ? 0.03 : pumping ? 0.05 : 0) : 0; glow[i].forEach((m) => { m.visible = a > 0 && (i ? true : pumping || !moving); }); });
      frosty.visible = true; const bump = Math.max(0, zP + 1.95 - 7.2), fk = clamp01(bump / 1.2); frosty.position.set(TX + 1.85, 0.5 * Math.sin(fk * Math.PI), 7.7 + bump * 1.1); frosty.rotation.set(1.2 * fk, Math.PI, 0);
      const p = proj([TX + 1.85, 0, zP - 2.4]), q = proj([TX - 1.85, 0, zH - 2.4]); lines += word(Math.max(190, p.x), Math.min(1330, p.y + 70), 'PUMP', pop(t, t0 + 0.1, 0.2), 84, 0, '#ffb23f') + word(q.x, Math.min(1330, q.y + 70), 'HOLD', pop(t, t0 + 0.2, 0.2), 84, 0, '#7be08a');
      if (fk > 0.05) { const h = proj([TX + 1.85, 1.6, 8.2]); lines += word(h.x + 215, h.y + 95, 'POOF!', pop(t, t0 + 0.25 + 2.75, 0.2), 88, -6, '#ffffff'); }
    } else if (shot === 'oil') {
      // three thousand on the sticker, ten thousand in the manual
      atHome = true; look(0, 2.05, 9.2, 0, 1.36, 0); snowHood.visible = false; const wrong = t >= B.most + 0.05, book = pop(t, B.manual - 0.15, 0.3), fly = Math.max(0, t - B.sticker);
      car.g.position.set(0, 0, -1.2); seat(dad, -1.05, 0, 1.2, 1.0); seat(gab, 1.02, 0, 1.2, 0.98);
      const jug = `<g transform="translate(-34 206) rotate(${-8 + 3 * Math.sin(t * 9)}) scale(1.15)"><path d="M-34 -30 H20 L34 -12 V54 Q34 64 24 64 H-34 Q-44 64 -44 54 V-20 Q-44 -30 -34 -30Z" fill="#ffb23f" stroke="#241a2c" stroke-width="6" stroke-linejoin="round"/><path d="M-20 -30 V-46 H4 V-30" fill="#e2412e" stroke="#241a2c" stroke-width="6" stroke-linejoin="round"/><path d="M0 -4 C11 12 14 18 14 26 A14 13 0 0 1 -14 26 C-14 18 -11 12 0 -4Z" fill="#5a3a22" stroke="#241a2c" stroke-width="4"/></g>`;
      dad.draw({...base, id: 'dad', view: 14, ...mouth(wrong ? ex('mad', 'panic', book) : ex('smile', 'cool', 0.3)), target: [-40, 158], right: wrong ? [60, 30, 'open'] : [8, 0, 'fist'], gx: 0.5, blink: inOut(t, B.most + 0.9, B.most + 0.98, 0.05)}, jug);
      const bookSvg = book > 0.02 ? `<g transform="translate(-52 150) rotate(-7) scale(${(1.25 * book).toFixed(3)})"><path d="M-62 -78 H62 V72 H-62Z" fill="#2b5cb0" stroke="#241a2c" stroke-width="7"/><path d="M-46 -60 H46 V-22 H-46Z" fill="#ffffff" stroke="#241a2c" stroke-width="4"/><path d="M-32 -48 H32 M-32 -35 H14" fill="none" stroke="#241a2c" stroke-width="6"/><path d="M-36 34 L-30 16 Q-27 8 -18 8 H18 Q27 8 30 16 L36 34 V46 H-36Z" fill="#ffd23f" stroke="#241a2c" stroke-width="5"/><path d="M-22 32 H22" fill="none" stroke="#241a2c" stroke-width="5"/></g>` : '';
      gab.draw({...base, view: 0, headView: -14, ...ex('doubt', 'smile', wrong ? 1 : 0), gx: -0.5, target: book > 0.02 ? [-84, 212] : undefined, left: [8, 0, 'fist'], right: [8, 0, 'fist']}, bookSvg);
      stick.visible = fly < 1.4; stick.position.set(-0.36 + 0.5 * fly, 1.5 + 1.5 * fly - 0.8 * fly * fly, -1.2 + 0.72 + 2.2 * fly); stick.scale.setScalar(1.35 + 1.0 * fly); stick.rotation.set(-0.38 * (1 - Math.min(1, fly * 4)), 0, -5 * fly);
      // the odometer rolls on
      const m = t < B.most + 0.3 ? 3000 : lerp(3000, t < B.five + 0.45 ? 5000 : 10000, easeInOutCubic(t < B.five + 0.45 ? (t - B.most - 0.3) / Math.max(0.2, B.five + 0.1 - B.most - 0.3) : 0.4 + (t - B.five - 0.45) / 0.9)), s = String(Math.round((t >= B.five + 0.45 ? Math.max(5000, m) : m) / 10) * 10).padStart(5, '0'), ok = pop(t, B.three - 0.2, 0.25) * (1 - sm(t, B.oilend + 0.1, 0.15));
      if (ok > 0.01) lines += `<g transform="translate(540 1290) scale(${ok})">${[...s].map((ch, i) => `<rect x="${-262 + i * 106}" y="-78" width="98" height="136" rx="14" fill="#1d1b2e" stroke="${wrong ? '#7be08a' : '#ff5a3c'}" stroke-width="9"/><text x="${-213 + i * 106}" y="32" text-anchor="middle" style="font:900 104px Inter;fill:#ffffff">${ch}</text>`).join('')}</g>`;
    } else if (shot === 'four') {
      speed = 9; const five = t >= B.tank - 0.1, k = sm(t, B.tank - 0.3, 0.4); look(-0.22 * k, 2.0, lerp(6.7, 5.3, k), -0.24 * k, 1.38, 0); car.body.position.y = 0.012 * Math.sin(t * 19);
      seat(dad, -0.4, 0.05, 0, 1.04); seat(gab, 0.38, 0.05, 0, 1.0); const sulk = t < B.right - 0.3;
      dad.draw({...base, crop: 'bust', id: 'dad', view: 0, headView: five ? 8 : sulk ? -22 : 12, ...mouth(five ? ex('cool', 'mad', 0.25) : sulk ? ex('mad') : ex('mad', 'smile', 1)), gx: five ? 0.4 : sulk ? -0.7 : 0.6, ...(five ? wag(0.7) : {target: [-60, 180], farTarget: [62, 180]}), blink: inOut(t, B.right + 0.5, B.right + 0.58, 0.05)});
      gab.draw({...base, crop: 'bust', view: 0, headView: -12, ...(five ? ex('doubt') : sulk ? ex('smile', 'laugh', 0.25) : ex('smile', 'doubt', 1)), gx: -0.6, ...HANDS});
      if (five) { const gk = pop(t, B.tank + 0.35, 0.25), an = lerp(60, 0, easeInOutCubic((t - B.half + 0.45) / 0.55)); lines += gauge(540, 1300, gk, an, '#7be08a'); }
    } else if (shot === 'storm') {
      bg = STORM; light = [1.5, 0.5]; snow = 2.2; snowHood.visible = true; drifts.forEach((m) => { m.visible = true; }); look(0, 2.05, 6.6 - 0.15 * u, 0, 1.3, 0); car.g.rotation.z = 0.03; const warm = sm(t, B.heater - 0.7, 0.4);
      seat(dad, -0.4, 0.06, 0, 1.04); seat(gab, 0.38, 0.04, 0, 1.0);
      dad.draw({...base, crop: 'bust', id: 'dad', view: 0, headView: 10, ...ex('doubt', 'smile', warm), gx: 0.5, tilt: 3 * Math.sin(t * 4) * warm, target: [-60, 180], farTarget: [62, 180]});
      gab.draw({...base, crop: 'bust', view: 0, headView: -8, ...ex('prep', 'cool', warm), hair: (1 - warm) * 5 * Math.sin(t * 50), tilt: (1 - warm) * 1.5 * Math.sin(t * 44), gx: -0.3, ...HANDS});
      const c = proj([0, 0.98, 0.6]); for (let i = 0; i < 4; i++) { const q = (t * 0.8 + i * 0.37) % 1, y = c.y - 20 - 230 * q, x = c.x + [-345, -20, 330, 40][i], d = `M${x} ${y + 60} q36 -26 0 -52 q-36 -26 0 -52`; lines += [[30, '#1d1b2e'], [15, '#ff8a4a']].map(([sw, col]) => `<path d="${d}" opacity="${warm * Math.sin(q * Math.PI)}" style="fill:none;stroke:${col};stroke-width:${sw};stroke-linecap:round"/>`).join(''); }
      lines += gauge(540, 1300, 1, -0, '#7be08a');
    } else if (shot === 'pipe') {
      // round the back: free the exhaust before the engine runs
      bg = STORM; light = [1.6, 0.5]; snow = 2.0; dir = 1; look(0.22, 1.25, -7.3, 0.2, 0.62, -2); const k = easeOutCubic((t - B.pipe + 0.2) / 0.5); seat(gab, -0.42, 0, -3.0, 0.96); gab.mesh.rotation.y = Math.PI; gab.mesh.renderOrder = 8;
      const dig = Math.sin(t * 15) * (k < 0.95 ? 1 : 0), bx = -322 + 26 * dig, by = 340 - 20 * Math.max(0, dig), shovel = `<g><path d="M-22 156 L${bx + 34} ${by - 22}" fill="none" stroke="#241a2c" stroke-width="21"/><path d="M-22 156 L${bx + 34} ${by - 22}" fill="none" stroke="#c98d4a" stroke-width="11"/><path d="M${bx + 52} ${by - 46} L${bx + 14} ${by + 26} L${bx - 58} ${by + 34} L${bx - 44} ${by - 34}Z" fill="#9fb0cc" stroke="#241a2c" stroke-width="7"/></g>`;
      gab.draw({...base, view: -45, ...ex('prep', 'smile', k), gx: 0.6, gy: 0.4, target: [58 - 4 * dig, 178], farTarget: [118 - 6 * dig, 212], hair: 4 * dig}, shovel);
      plug.visible = k < 0.98; plug.position.set(0.5, 0.24 - 0.1 * k, -2.32); plug.scale.set(0.42 * (1 - k) + 0.001, 0.36 * (1 - k) + 0.001, 0.3 * (1 - k) + 0.001);
      const p = proj([0.5, 0.24, -2.28]); if (k > 0.05 && k < 1) for (let i = 0; i < 9; i++) { const an = hash(i) * 6.28, r = 170 * k; lines += `<circle cx="${p.x + Math.cos(an) * r}" cy="${p.y - Math.abs(Math.sin(an)) * r}" r="${18 * (1 - k) + 6}" style="fill:#ffffff;stroke:#c9d6ea;stroke-width:5"/>`; }
      if (k > 0.5) for (let i = 0; i < 4; i++) { const q = (t * 0.9 + i / 4) % 1; lines += `<circle cx="${p.x - 20 - 90 * q}" cy="${p.y + 10 - 120 * q}" r="${18 + 40 * q}" style="fill:#e9eef8;stroke:none" opacity="${0.75 * (1 - q) * (k - 0.5) * 2}"/>`; }
      lines += `<circle cx="${p.x}" cy="${p.y}" r="${118 + 8 * Math.sin(t * 9)}" style="fill:none;stroke:${k > 0.9 ? '#7be08a' : '#ffb23f'};stroke-width:16" opacity="${sm(t, t0 + 0.1, 0.2)}"/>`;
    } else {
      // dinner, all five again
      haveCar = false; bg = ROOM; light = [1.5, 1.2]; snow = 0; look(DX, 2.1, 7.5 - 0.1 * u, DX, 1.4, 0); const again = t >= B.dinner - 0.3;
      seat(dad, DX - 0.72, 0.02, 0, 1.06); seat(gab, DX + 0.74, 0.02 - 0.05 * sm(t, B.dinner, 0.5), 0, 1.02, -0.05 * sm(t, B.dinner, 0.5));
      dad.draw({...base, crop: 'bust', id: 'dad', view: 0, headView: 18, ...ex('smile', 'cool', again ? 0.2 : 0.8), jaw: again ? 6 + 9 * Math.abs(Math.sin(t * 9)) : 0, gx: 0.6, ...(again ? wag(1.1) : {target: [-60, 190], farTarget: [62, 190]}), tilt: again ? 3 * Math.sin(t * 6) : 0});
      gab.draw({...base, crop: 'bust', view: 0, ...ex('cool', 'sleepy', sm(t, B.dinner, 0.4)), gx: -0.2, gy: 0.3, target: [-60, 190], farTarget: [62, 190], blink: again ? inOut(t, B.dinner + 0.5, B.dinner + 1.1, 0.15) : 0});
      if (again) { const kb = pop(t, B.dinner - 0.25, 0.25), n = Math.min(4, Math.floor((t - B.dinner + 0.25) / 0.27)); lines += `<g transform="translate(560 640) scale(${kb})"><path d="M-390 -118 Q-390 -150 -358 -150 H358 Q390 -150 390 -118 V38 Q390 70 358 70 H-150 L-214 142 L-218 70 H-358 Q-390 70 -390 38Z" style="fill:#ffffff;stroke:#1d1b2e;stroke-width:12;stroke-linejoin:round"/>${ICON.map((s, i) => (i <= n ? `<g transform="translate(${-296 + i * 148} -40) scale(${1.02 * pop(t, B.dinner - 0.25 + i * 0.27, 0.2)})">${s}</g>` : '')).join('')}</g>`; }
    }

    // ---- world state
    const cmp = shot === 'test', din = shot === 'dinner'; out.visible = !cmp && !din; test.visible = cmp; room.visible = din; road.visible = !atHome; home.visible = atHome; car.g.visible = haveCar;
    scene.background = bg; hemi.intensity = light[0]; sun.intensity = light[1];
    const S = shot === 'glare' ? 9 * Math.min(t, B.lightend) + 2 * (1 - Math.exp(-Math.max(0, t - B.lightend) * 6)) : speed ? speed * w : 0, back = shot === 'glare' ? 1 : 1, i0 = Math.floor(S / 6); void back;
    dashes.position.z = -(((S % 5) + 5) % 5);
    woods.forEach((g, i) => { const s = i % 2 ? 1 : -1, q = i0 + Math.floor(i / 2) - (dir > 0 ? 3 : 20), h = q * 2 + (s > 0 ? 1 : 0); g.position.set(s * (6.2 + hash(h * 1.7) * 4.5), 0, q * 6 + hash(h) * 2 - S); g.scale.setScalar(0.8 + 0.5 * hash(h * 3.1)); });
    const cx = camera.position.x, cz = camera.position.z; flakes.visible = snow > 0;
    if (snow > 0) { const wind = snow > 1.5 ? 2.6 : 0.3; for (let i = 0; i < NF; i++) { const on = i < NF * Math.min(1, snow) ? 1 : 0, fall = 0.7 + hash(i * 2) * 0.7 + (snow > 1 ? 1.2 : 0), y = (((hash(i) * 5 - t * fall) % 5) + 5) % 5, x = (((hash(i * 3) * 8 + t * wind * (0.7 + hash(i * 9))) % 8) + 8) % 8 - 4; M.compose(V.set(cx + x, y, cz + dir * (2.2 + hash(i * 5) * 7)), Q, S1.setScalar(on * (0.7 + 0.8 * hash(i * 7)))); flakes.setMatrixAt(i, M); } flakes.instanceMatrix.needsUpdate = true; }
    const sx = cmp ? TX : din ? DX : 0; sun.target.position.set(sx, 0, 0); sun.position.set(sx + 7, 20, dir > 0 ? -9 : 12);
    renderer.render(scene, camera);
    if (cfg.clean) return {};

    // ---- overlay
    haze.style.opacity = hz; flash.style.opacity = fl; glowEl.style.opacity = lampAt ? lampAt[2] : 0; if (lampAt) glowEl.style.transform = `translate(${lampAt[0]}px, ${lampAt[1]}px)`;
    let hi = 0; HOOKS.forEach((x, i) => { if (t >= x.a) hi = i; }); const hk = HOOKS[hi], still = hk.f === 0;
    if (h1.dataset.k !== String(hi)) { h1.innerHTML = hk.html; h1.dataset.k = hi; h1.style.background = `rgba(0,0,0,${hi % 2 ? 0.004 : 0.008})`; } // a new background repaints the whole box
    h1.style.opacity = still ? 1 : clamp01((t - hk.a) / 0.08);
    h1.style.transform = `scale(${still ? 1 : 0.8 + 0.2 * pop(t, hk.a)})`;
    svg.innerHTML = lines + board(t);
    return {};
  };
  function gauge(x, y, k, an, col) { // needle: 0 = half, positive = towards E
    if (k <= 0.01) return '';
    const r = 150, a = ((-90 - an) * Math.PI) / 180;
    return `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-190 44 A190 190 0 0 1 190 44 Q190 62 172 62 H-172 Q-190 62 -190 44Z" fill="#1d1b2e" stroke="#ffffff" stroke-width="9"/><path d="M-142 34 A142 142 0 0 1 -71 -89" style="fill:none;stroke:#ff5a3c;stroke-width:22;stroke-linecap:round"/><path d="M8 -108 A142 142 0 0 1 142 34" style="fill:none;stroke:${col};stroke-width:22;stroke-linecap:round"/><text x="-104" y="42" text-anchor="middle" style="font:900 52px Inter;fill:#ffffff">E</text><text x="104" y="42" text-anchor="middle" style="font:900 52px Inter;fill:#ffffff">F</text><path d="M0 34 L${Math.cos(a) * r * 0.86} ${34 + Math.sin(a) * r * 0.86}" style="stroke:#ffd23f;stroke-width:14;stroke-linecap:round"/><circle cy="34" r="17" style="fill:#ffd23f;stroke:#1d1b2e;stroke-width:6"/></g>`;
  }
  const resize = () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize();
  return {render, resize};
});
