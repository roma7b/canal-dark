import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, keyed, lerp, smooth} from '../kit/util.js';
import {createGabriel, UNIT} from '../../personagem/gabriel/textura.js';
import {basic, casts, ex, lambert, plane} from '../gabriel/kit.js';
import {at, ball, box, cyl, sky, solid, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "Hollywood lied to you about falling through ice." Same formula as crash: the movie scene in frame 0 (Gabriel punches the
// ice from below, next to an open hole), then real life step by step. He stands up too soon, falls in, and that is frame 0.
// World: 1 unit = 1 m, ice top y = 0, the lake is cut open at z = 0 with the camera on +z. For the shots from above an apron
// of ice covers the cut. render(t) is pure.

const B = TL.beats, DUR = TL.duration, HX = 0.85, S = 0.95, K = UNIT * S;
const DEFAULTS = {duration: DUR, fps: 30, hud: {enabled: false, title: 'icefall', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const shotOf = (t) => (t < B.real ? 'under' : t < B.turn ? 'float' : t < B.kick ? 'turn' : t < B.roll ? 'climb' : t < B.stand ? 'roll' : 'stand');
const V = new THREE.Vector3();

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = sky('#6ea8e0', '#ffe6d2');
  const camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#b3c6e6', 1.55));
  const sun = new THREE.DirectionalLight('#fff0dc', 1.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30});
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  sun.position.set(-4, 9, 7); scene.add(sun, sun.target);

  // ---- the frozen lake: a slab with a notch at the cut, the apron with the other half of the hole, snow on top
  const NOTCH = [[-0.46, 0], [-0.4, 0.22], [-0.17, 0.4], [0.14, 0.44], [0.38, 0.24], [0.46, 0]];
  const slab = (hole, sign, y, h, color, grow, th) => {
    const s = new THREE.Shape(), D = sign > 0 ? 34 : 9; s.moveTo(-26, 0);
    if (hole) NOTCH.forEach(([x, z]) => s.lineTo(HX + x * grow, sign * z * grow)); s.lineTo(26, 0); s.lineTo(26, sign * D); s.lineTo(-26, sign * D); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {depth: h, bevelEnabled: false}); g.rotateX(-Math.PI / 2);
    const m = solid(g, color, th); m.position.y = y; m.receiveShadow = true; m.castShadow = false; scene.add(m); return m;
  };
  const back = [false, true].map((h) => [slab(h, 1, -0.17, 0.17, '#a9dcf2', 1, 0.014), slab(h, 1, 0, 0.045, '#eef5ff', 1.12, 0.008)]);
  const apron = [slab(true, -1, -0.17, 0.17, '#a9dcf2', 1, 0), slab(true, -1, 0, 0.045, '#eef5ff', 1.12, 0)];
  const pool = plane(4, 4, basic('#1b4c78')); pool.rotation.x = -Math.PI / 2; scene.add(at(pool, HX, -0.12, 0));
  // the view behind: shore, pines, a cabin, an ice-fishing hut
  for (const [x, z, r, h] of [[-13, -40, 17, 5], [11, -44, 20, 6.5], [0, -58, 32, 9]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), lambert('#dbe8f6')); m.scale.set(r, h, r * 0.5); scene.add(at(m, x, -0.5, z)); }
  for (let i = 0; i < 15; i++) scene.add(casts(at(tree(2.6 + hash(i) * 2), -13 + i * 1.9 + hash(i * 3), 0, -21 - hash(i * 7) * 6)));
  const hut = new THREE.Group(); hut.add(at(box(1.5, 1.6, 1.3, '#d64545', 0.03), 0, 0.85, 0), at(box(0.55, 1.05, 0.06, '#8e2117', 0.02), 0.25, 0.6, 0.67), at(box(0.36, 0.36, 0.06, '#ffe6a8', 0.02), -0.4, 1.05, 0.67), at(box(1.8, 0.16, 1.6, '#ffffff', 0.025), 0, 1.75, 0), at(cyl(0.07, 0.07, 0.6, '#4a5164', 10, 0.02), 0.5, 2.1, 0)); scene.add(casts(at(hut, -2.6, 0, -9)));
  // under the ice
  const deep = plane(60, 16, new THREE.ShaderMaterial({vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; void main(){ gl_FragColor = vec4(mix(vec3(.02,.10,.25), vec3(.20,.58,.78), pow(v.y, 5.)), 1.); }'})); scene.add(at(deep, 0, -8.16, -3));
  const side = {side: THREE.DoubleSide};
  const film = plane(60, 14, basic('#2f8fc8', 0.2, side)); film.renderOrder = 20; scene.add(at(film, 0, -7.09, 0.02));
  const lip = new THREE.Group(); { const w1 = plane(0.9, 0.115, basic('#1f7fb5')), w2 = plane(0.9, 0.016, basic('#e6f7ff', 0.9, side)); w1.renderOrder = 3; w2.renderOrder = 21; w1.name = 'w1'; lip.add(at(w1, 0, -0.03, -0.02), at(w2, 0, 0.03, 0.02)); } scene.add(at(lip, HX, -0.085, 0.01));
  const beam = new THREE.Mesh(new THREE.BufferGeometry(), basic('#dff5ff', 0.2, side)); beam.geometry.setAttribute('position', new THREE.Float32BufferAttribute([HX - 0.42, -0.1, -1.2, HX + 0.42, -0.1, -1.2, HX - 0.2, -4, -1.2, HX + 0.42, -0.1, -1.2, HX + 1.5, -4, -1.2, HX - 0.2, -4, -1.2], 3)); beam.renderOrder = 1; scene.add(beam);
  // footprints that lead to the hole: left foot, right foot
  const prints = [...Array(9)].map((_, i) => { const g = new THREE.Group(), z = i % 2 ? 0.12 : -0.12; const a = new THREE.Mesh(new THREE.CircleGeometry(0.075, 18), basic('#8fb4d6')), b = new THREE.Mesh(new THREE.CircleGeometry(0.055, 18), basic('#8fb4d6')); a.scale.set(1.55, 0.9, 1); g.add(a, at(b, -0.16, 0, 0)); g.rotation.x = -Math.PI / 2; g.scale.setScalar(1.25); scene.add(at(g, HX - 0.78 - i * 0.37, 0.052, 0.1 + z * 1.4)); return g; });
  // a fish that has seen this before
  const fish = new THREE.Group(); { const b = solid(new THREE.SphereGeometry(0.17, 20, 14), '#ffa23a', 0.014); b.scale.set(1.25, 0.8, 0.45); const tl = solid(new THREE.ConeGeometry(0.11, 0.16, 4), '#ff7d2a', 0.012); tl.rotation.z = -Math.PI / 2; tl.scale.z = 0.35; fish.add(b, at(tl, -0.26, 0, 0), at(ball(0.045, '#ffffff', 2, 0.008), 0.11, 0.035, 0.065), at(ball(0.022, '#1d1b2e', 2, 0), 0.125, 0.035, 0.105)); } scene.add(fish);

  const gab = createGabriel(THREE, 2.6); gab.mesh.scale.setScalar(S); scene.add(gab.mesh);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), basic('#33557f', 0.3)); blob.rotation.x = -Math.PI / 2; scene.add(blob);
  const NB = 44, bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), basic('#d8f3ff', 0.8), NB); bub.frustumCulled = false; bub.renderOrder = 22; scene.add(bub);
  const ND = 70, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), basic('#e9f8ff', 0.97), ND); drops.frustumCulled = false; drops.renderOrder = 23; scene.add(drops);
  const shards = [...Array(9)].map((_, i) => { const m = solid(new THREE.CylinderGeometry(0.1 + hash(i) * 0.1, 0.1 + hash(i) * 0.1, 0.12, 3 + (i % 3)), '#c9ecfb', 0.012); scene.add(m); return m; });
  const NF = 110, flakes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.02, 0), basic('#ffffff'), NF); flakes.frustumCulled = false; scene.add(flakes);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3();
  const pt = (ux, uy) => { gab.mesh.updateMatrixWorld(); return gab.mesh.localToWorld(V.set(ux * UNIT, (466 - uy) * UNIT, 0.01)).toArray(); };
  const place = (x, y, z, rz = 0) => { gab.mesh.position.set(x, y, z); gab.mesh.rotation.z = rz; };

  // ---- overlay
  const app = document.getElementById('app'), ov = document.createElement('div');
  ov.className = 'ov'; ov.innerHTML = '<div class="flash"></div><svg class="lines"></svg><div class="bars"></div><div class="hook"></div>'; app.appendChild(ov);
  const [svg, h1, flash, bars] = ['.lines', '.hook', '.flash', '.bars'].map((q) => ov.querySelector(q));
  if (cfg.clean) ov.style.display = 'none';
  const T0 = 'HOLLYWOOD LIED<br>TO YOU ABOUT<br><span class="hot">THIN ICE.</span>';
  const HOOKS = [
    {a: 0, b: B.movies, html: T0, f: 0},
    {a: B.movies, b: B.real, html: "IN MOVIES, YOU'RE<br><span class=\"hot\">TRAPPED UNDER IT.</span>", f: 1},
    {a: B.real, b: B.coat, html: 'IN REAL LIFE...', f: 1},
    {a: B.coat, b: B.float, html: 'YOUR COAT<br><span class="good">TRAPS AIR.</span>', f: 1},
    {a: B.float, b: B.turn, html: 'IT HELPS YOU<br><span class="good">FLOAT.</span>', f: 1},
    {a: B.turn, b: B.behind, html: 'SO TURN<br><span class="hot">AROUND.</span>', f: 1},
    {a: B.behind, b: B.kick, html: 'THAT ICE ALREADY<br><span class="good">HELD YOUR WEIGHT.</span>', f: 1},
    {a: B.kick, b: B.slide, html: 'KICK YOUR LEGS<br><span class="hot">UP FLAT.</span>', f: 1},
    {a: B.slide, b: B.roll, html: 'SLIDE OUT<br><span class="hot">CHEST FIRST.</span>', f: 1},
    {a: B.roll, b: B.stay, html: '<span class="hot">ROLL AWAY.</span>', f: 1},
    {a: B.stay, b: B.said, html: 'AND <span class="good">STAY DOWN.</span>', f: 1},
    {a: B.said, b: B.fall + 0.2, html: 'I SAID<br><span class="bad">STAY DOWN!</span>', f: 1},
    {a: B.fall + 0.2, b: B.fall + 0.62, html: '', f: 0},
    {a: B.fall + 0.62, b: 99, html: T0, f: 1},
  ];
  const LBL = [
    {a: -1, b: B.real - 0.1, html: 'THE HOLE', anchor: () => [HX, -0.06, 0.05], box: [700, 610]},
    {a: B.fall + 0.62, b: 99, html: 'THE HOLE', anchor: () => [HX, -0.06, 0.05], box: [700, 610]},
    {a: B.air, b: B.turn - 0.1, cls: 'good', html: 'TRAPPED AIR<small>keep the coat on</small>', anchor: () => pt(70, 200), box: [600, 1330]},
    {a: B.behind + 0.1, b: B.kick - 0.1, cls: 'good', html: 'YOU CAME<small>from here</small>', anchor: () => [HX - 1.15, 0.05, 0.1], box: [80, 1330]},
    {a: B.turn + 0.15, b: B.kick - 0.1, cls: 'bad', html: 'UNKNOWN', anchor: () => [HX + 0.52, 0.05, -0.05], box: [730, 1330]},
  ].map((l) => { const el = document.createElement('div'); el.className = `lbl ${l.cls || ''}`; el.innerHTML = l.html; ov.appendChild(el); return {...l, el}; });
  const proj = (p) => { const v = new THREE.Vector3(...p).project(camera); return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight}; };
  const look = (px, py, pz, tx, ty, tz, fov = 38) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
  const W = [0.26, 0.14, 5.95, 0.26, -0.08, 0], ST = [HX - 0.22, 0.85, 7.0, HX - 0.22, 0.62, 0];
  // the puffed-up jacket behind him
  const puff = (k) => (k <= 0.01 ? '' : `<g stroke-linecap="round" stroke-linejoin="round"><path d="M${-70 - 52 * k} 176 C${-74 - 62 * k} 118 ${-50 - 20 * k} 92 0 92 C${50 + 20 * k} 92 ${74 + 62 * k} 118 ${70 + 52 * k} 176 C${76 + 58 * k} 236 ${62 + 30 * k} 282 0 282 C${-62 - 30 * k} 282 ${-76 - 58 * k} 236 ${-70 - 52 * k} 176Z" fill="#ff892d" stroke="#241a2c" stroke-width="6"/><path d="M${-60 - 48 * k} 150 Q${-90 - 40 * k} 186 ${-60 - 46 * k} 224 M${60 + 48 * k} 150 Q${90 + 40 * k} 186 ${60 + 46 * k} 224" fill="none" stroke="#ffbc51" stroke-width="8"/></g>`);

  const render = (t) => {
    const near = t >= B.movies && t < B.punch - 0.03, shot = shotOf(t), fell = t - B.fall, w = t >= B.fall ? t - DUR : t, movie = shot === 'under' || fell > 0.3;
    const top = shot === 'turn' || shot === 'roll', holed = shot !== 'stand' || fell >= 0;
    back.forEach(([a, b], i) => { a.visible = b.visible = holed === !!i; }); apron.forEach((m) => { m.visible = top; });
    pool.visible = top; film.visible = deep.visible = !top; lip.visible = beam.visible = holed && !top; lip.children[0].visible = shot === 'under' || fell > 0.45 || (shot === 'float' && t < B.real + 0.8);
    prints.forEach((g, i) => { g.visible = shot === 'turn' || shot === 'roll'; const lit = shot === 'turn' ? sm(t, B.behind + 0.1 + (prints.length - i) * 0.1, 0.15) : 0; g.children.forEach((m) => m.material.color.set('#8fb4d6').lerp(new THREE.Color('#35c268'), lit)); g.scale.setScalar(1.25 + 0.35 * lit * (1 - 0.5 * sm(t, B.behind + 0.4 + (prints.length - i) * 0.1, 0.3))); });
    let lines = '', fl = 0; blob.visible = false; gab.mesh.renderOrder = 5;
    const base = {time: t, blink: 0};

    // pounding the ice from below, also the pose he drifts into after the fall
    const pound = (u, k = 1) => {
      const p = Math.sin(u * 11), a = Math.max(0, p), b = Math.max(0, -p);
      const low = 0.06; place(-0.2 + 0.03 * Math.sin(u * 2.1), -1.93 - low + 0.02 * Math.sin(u * 22), -0.35);
      gab.draw({...base, view: 0, ...ex('panic'), jaw: 0, width: 15, smile: -0.4, target: [-104, lerp(-84, -158 - low / S / UNIT, a * k)], farTarget: [104, lerp(-84, -158 - low / S / UNIT, b * k)], gx: 0, gy: -0.55, tilt: 3 * p, hair: 5 * Math.sin(u * 2.4), bounce: 0.1 + 0.05 * Math.sin(u * 3), whisk: 5 * Math.sin(u * 3), walk: 0.55, phase: u * 1.1});
      const star = (x, y, s) => { const q = proj(pt(x, y)); let d = ''; for (let i = 0; i < 14; i++) { const an = (i / 14) * 6.283 + 0.2, r = (i % 2 ? 26 : 62) * s; d += `${i ? 'L' : 'M'}${q.x + Math.cos(an) * r} ${q.y + Math.sin(an) * r * 0.75} `; } return `<path d="${d}Z" fill="#fff6c4" stroke="#1d1b2e" stroke-width="8" stroke-linejoin="round"/>`; };
      if (a > 0.86) lines += star(-104, -196 - low / S / UNIT, 1); if (b > 0.86) lines += star(104, -196 - low / S / UNIT, 1);
    };

    if (shot === 'under') {
      const k = sm(t, 0.2, B.real), c = sm(t, B.movies, 2.4); if (near) look(-0.15, -0.38, 3.35 - 0.3 * c, -0.15, -0.5 - 0.03 * c, 0); else look(W[0], W[1], W[2] - 0.35 * k, W[3], W[4] - 0.04 * k, 0); pound(w);
    } else if (shot === 'float') {
      const go = easeInOutCubic((t - B.real - 0.35) / 0.75), up = clamp01((t - B.real - 0.95) / 0.85), rise = 1 - Math.pow(1 - up, 3), bob = up >= 1 ? 0.03 * Math.sin((t - B.real) * 3.2) : 0, cam = easeInOutCubic((t - B.real - 0.3) / 1.3);
      look(lerp(W[0], HX, cam), lerp(W[1], 0.55, cam), lerp(5.6, 5.2, cam), lerp(W[3], HX, cam), lerp(W[4] - 0.04, 0.16, cam), 0);
      const air = pop(t, B.air - 0.1, 0.45), over = 0.16 * Math.sin(clamp01((t - B.real - 1.45) / 0.6) * Math.PI);
      place(lerp(-0.2, HX, go), lerp(-1.99, -0.9, rise) + over + bob, lerp(-0.35, -0.17, go));
      gab.draw({...base, view: lerp(0, 25, inOut(t, B.real + 0.25, B.real + 0.95, 0.2)), ...(t < B.real + 0.25 ? ex('panic') : t < B.air ? ex('doubt', 'panic', sm(t, B.real + 1.3, 0.2)) : ex('panic', 'cool', sm(t, B.air + 0.25, 0.3))), jaw: 0, left: [52 * air + 8, 20 * air, 'fist'], right: [52 * air + 8, 20 * air, 'fist'], gx: t < B.real + 1.1 ? 0.7 : 0, gy: 0, hair: up < 1 ? 5 * Math.sin(t * 2.4) : 0, bounce: up < 1 ? 0.08 : 0, tilt: 3 * Math.sin(t * 3.2), blink: inOut(t, 10.0, 10.08, 0.06) + inOut(t, 11.7, 11.78, 0.06)}, '', puff(air));
    } else if (shot === 'turn') {
      const k = sm(t, B.turn, 3.5), r = easeInOutCubic((t - B.turn - 0.4) / 0.4);
      look(0.36 - 0.1 * k, 1.6, 5.1 - 0.2 * k, 0.36 - 0.1 * k, 0.12, -0.1); place(HX, -0.9 + 0.02 * Math.sin(t * 3.2), -0.05);
      gab.draw({...base, view: lerp(48, -48, r), ...ex('doubt', 'smile', sm(t, B.held, 0.3)), jaw: 0, gx: 0.6, gy: 0.2, target: [60, 118], blink: inOut(t, B.turn + 0.55, B.turn + 0.66, 0.06)}, '', puff(0.8));
      // the arrow back
      const a = proj([HX - 0.62, 0.05, 0.62]), u = easeInOutCubic((t - B.behind) / 0.8), b = proj([HX - 0.62 - 0.6 * u, 0.05, 0.62]);
      if (u > 0.02) lines += `<path d="M${a.x} ${a.y} L${b.x} ${b.y}" style="stroke:#1d1b2e;stroke-width:46;stroke-linecap:round;fill:none"/><path d="M${b.x - 74} ${b.y} L${b.x + 8} ${b.y - 56} L${b.x + 8} ${b.y + 56}Z" fill="#7be08a" stroke="#1d1b2e" stroke-width="12" stroke-linejoin="round"/><path d="M${a.x} ${a.y} L${b.x} ${b.y}" style="stroke:#7be08a;stroke-width:26;stroke-linecap:round;fill:none"/>`;
      // cracks on the far side
      const c = proj([HX + 0.5, 0.05, -0.05]); for (let i = 0; i < 5; i++) { const an = -0.9 + i * 0.42; let d = `M${c.x} ${c.y}`; for (let j = 1; j < 5; j++) d += ` L${c.x + Math.cos(an) * 62 * j + 16 * (hash(i * 7 + j) - 0.5)} ${c.y + Math.sin(an) * 30 * j + 22 * (hash(i * 3 + j) - 0.5)}`; lines += `<path d="${d}" style="stroke:#5f93bd;stroke-width:6;fill:none;stroke-linejoin:round"/>`; }
    } else if (shot === 'climb') {
      const th = easeInOutCubic((t - B.kick - 0.05) / 0.85), sl = easeInOutCubic((t - B.slide - 0.05) / 1.65), kick = inOut(t, B.kick + 0.15, B.chest + 0.55, 0.2);
      look(0.2 - 0.32 * sl, 0.62, 5.7 - 0.2 * sm(t, B.kick, 3), 0.2 - 0.32 * sl, 0.12, 0);
      place(lerp(lerp(HX - 0.1, HX + 0.4, th), HX - 0.62, sl), lerp(lerp(-0.9, 0.0, th), 0.13, clamp01(sl * 1.6)) + 0.015 * Math.sin(t * 16) * kick, -0.14, lerp(0, 1.3, th));
      gab.draw({...base, view: -90, ...ex('mad', 'prep', sl > 0.05 ? 0.35 : 0), jaw: 4, walk: 0.75 * kick, phase: t * 2.1, target: [lerp(70, 92, th), lerp(110, 8, th)], farTarget: [lerp(80, 74, th), lerp(120, -20, th)], tilt: lerp(0, -58, th), gx: 0.4});
    } else if (shot === 'roll') {
      const u = clamp01((t - B.roll) / 1.75), z = lerp(0.45, 2.25, easeInOutCubic(u)), spin = -90 - 720 * easeInOutCubic(u), v = ((((spin + 180) % 360) + 360) % 360) - 180;
      look(0.14, 2.3, 6.9, 0.14, 0.3, 0.4); place(0.98, 0.43 + 0.05 * Math.abs(Math.sin(u * Math.PI * 4)), z, Math.PI / 2);
      gab.draw({...base, view: v, ...ex('panic', 'laugh', sm(t, B.roll + 0.3, 0.2)), left: [6, 0, 'fist'], right: [6, 0, 'fist']});
      blob.visible = true; blob.position.set(0.16, 0.05, z + 0.05); blob.scale.set(2.0, 0.55, 1);
    } else {
      const up = easeInOutCubic((t - B.stand - 0.1) / 0.75), cheer = inOut(t, B.stand + 0.85, B.said + 0.15, 0.15), scold = sm(t, B.said + 0.1, 0.15), oh = sm(t, B.crack + 0.35, 0.12);
      const sh = 0.02 * inOut(t, B.crack, B.fall + 0.25, 0.05) * Math.sin(t * 90); { const c = easeInOutCubic((fell + 0.02) / 0.5), m = ST.map((v, i) => lerp(v, W[i], c)); look(m[0] + sh, m[1], m[2], m[3] + sh, m[4], 0); }
      if (fell < 0) {
        place(lerp(HX + 0.62, HX, up), 0.045 + lerp(0.28, 0, up), -0.16, lerp(Math.PI / 2, 0, up)); blob.visible = true; blob.position.set(lerp(HX, HX, up), 0.05, -0.12); blob.scale.set(1, 0.4, 1);
        gab.draw({...base, view: lerp(-90, 0, up), ...(oh > 0.5 ? ex('panic') : scold > 0.5 ? ex('doubt') : ex('smile', 'laugh', cheer)), left: oh > 0.5 ? [60, 60, 'open'] : [8 + 96 * cheer, 60 * cheer, cheer > 0.5 ? 'open' : 'fist'], right: oh > 0.5 ? [60, 60, 'open'] : [8 + 96 * cheer, 60 * cheer, cheer > 0.5 ? 'open' : 'fist'], bob: 12 * cheer * Math.abs(Math.sin(t * 9)), gx: 0, gy: oh * 0.9});
      } else if (fell < 0.62) {
        const d = clamp01(fell / 0.34), g = easeInOutCubic((fell - 0.22) / 0.4);
        place(lerp(HX, -0.2, g), lerp(0.045, -2.12, d * d) + 0.19 * g, lerp(-0.16, -0.35, g));
        gab.draw({...base, view: 0, ...ex('panic'), jaw: fell < 0.25 ? 26 : 0, left: [150, 14, 'open'], right: [150, 14, 'open'], hair: 0, bounce: 0.35 * (1 - g), gy: -0.4});
      } else pound(w, sm(fell, 0.62, 0.15));
      // the ice gives way
      const ck = sm(t, B.crack, 0.5) * (fell < 0 ? 1 : 0);
      if (ck > 0) { const c = proj([HX, 0.03, 0]); for (let i = 0; i < 8; i++) { const an = (i / 8) * 6.283 + 0.3, L = (70 + 150 * hash(i * 3)) * ck; let d = `M${c.x} ${c.y}`; for (let j = 1; j < 5; j++) d += ` L${c.x + (Math.cos(an) * L * j) / 4 + 14 * (hash(i * 7 + j) - 0.5)} ${c.y + (Math.sin(an) * (Math.sin(an) > 0 ? 0.42 : 0.12) * L * j) / 4 + 9 * (hash(i * 5 + j) - 0.5)}`; lines += `<path d="${d}" style="stroke:#1d4f7a;stroke-width:8;fill:none;stroke-linejoin:round;stroke-linecap:round"/>`; } }
      fl = fell >= 0 ? 0.35 * Math.exp(-fell * 14) : 0;
    }

    // splash, broken ice, bubbles, fish, snow
    const sp = shot === 'stand' ? fell - 0.05 : shot === 'float' ? t - B.real - 1.3 : shot === 'climb' ? ((t - B.kick) % 0.42) : -1, size = shot === 'stand' ? 1 : shot === 'float' ? 0.6 : 0.32;
    drops.visible = sp >= 0 && sp < 1.1 && !(shot === 'climb' && t > B.chest + 0.4);
    if (drops.visible) { for (let i = 0; i < ND; i++) { const a = hash(i * 2 + (shot === 'climb' ? Math.floor((t - B.kick) / 0.42) : 0)) * 6.283, v = (0.3 + hash(i * 3) * 1.1) * size, y = -0.05 + (1.6 + hash(i * 5) * 3.6) * size * sp - 4.9 * sp * sp; M.compose(V.set(HX + (shot === 'climb' ? 0.3 : 0) + Math.cos(a) * v * sp * 1.5, y, 0.1 + Math.sin(a) * v * sp * 0.6), Q, S1.setScalar(y < -0.1 ? 0 : 0.018 + hash(i * 7) * 0.03)); drops.setMatrixAt(i, M); } drops.instanceMatrix.needsUpdate = true; }
    shards.forEach((m, i) => { const f = shot === 'stand' ? fell : -1; m.visible = f >= 0 && f < 0.62; if (!m.visible) return; const y = 0.05 + (1.4 + hash(i) * 2.4) * f - 4.9 * f * f; m.position.set(HX + (hash(i * 3) - 0.5) * (0.9 + 1.6 * f), Math.max(y, -0.09), 0.12); m.rotation.set(f * 6 * hash(i * 5), f * 4, f * 5 * (hash(i * 7) - 0.5));  });
    bub.visible = !top;
    if (!top) { for (let i = 0; i < NB; i++) { const u = (((hash(i * 3.7) + w * (0.2 + hash(i) * 0.22)) % 1) + 1) % 1, mine = i < 16, x = mine ? -0.2 + (i % 2 ? 1 : -1) * (0.36 + 0.2 * hash(i * 5)) : lerp(-1.3, 1.9, hash(i * 5.3)); const show = mine ? (shot === 'under' || fell > 0.6 ? 1 : 0) : 1; M.compose(V.set(x + 0.03 * Math.sin(w * 4 + i), lerp(mine ? -0.75 : -2.7, -0.22, u), 0.03), Q, S1.setScalar(show * (0.012 + hash(i * 9) * 0.026) * Math.min(1, u * 6) * (u > 0.94 ? 0.4 : 1))); bub.setMatrixAt(i, M); } bub.instanceMatrix.needsUpdate = true; }
    fish.visible = shot === 'under' || (shot === 'float' && t < B.real + 1.6) || fell > 0.35;
    { const drift = shot === 'float' ? 0.5 * sm(t, B.real, 1.6) : 0; fish.position.set(-0.86 - drift + 0.05 * Math.sin(w * 1.3), -1.0 + 0.04 * Math.sin(w * 2.6), 0.0); fish.rotation.y = 0.16 * Math.sin(w * 13); fish.scale.setScalar(0.78); if (shot === 'under' && t < B.real) fish.position.x += near ? 0.25 * easeInOutCubic((t - B.movies) / 1.1) : 0.25 * (t >= B.punch - 0.03 ? 1 - easeInOutCubic((t - B.punch) / 1.4) : 0); }
    for (let i = 0; i < NF; i++) { const f = (((hash(i) * 5 - t * (0.45 + hash(i * 2) * 0.4)) % 5) + 5) % 5; M.compose(V.set(camera.position.x + (hash(i * 3) - 0.5) * 7 + 0.2 * Math.sin(t + i), f + 0.05, 0.6 - hash(i * 5) * 7), Q, S1.setScalar(1)); flakes.setMatrixAt(i, M); }
    flakes.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
    canvas.style.filter = movie ? 'sepia(0.16) saturate(1.4) contrast(1.1)' : 'none';
    if (cfg.clean) return {};

    // ---- overlay
    bars.style.opacity = movie ? 1 : 0; flash.style.opacity = fl;
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (h1.dataset.k !== hk.html) { h1.innerHTML = hk.html; h1.dataset.k = hk.html; }
    h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
    h1.style.transform = `scale(${hk.f ? 0.8 + 0.2 * pop(t, hk.a) : 1})`;
    LBL.forEach((l) => {
      const kk = near ? 0 : inOut(t, l.a, l.b, 0.12);
      l.el.style.opacity = kk;
      if (kk <= 0.001) return;
      const p = pop(t, l.a, 0.3), bw = l.el.offsetWidth, bh = l.el.offsetHeight, [x, y] = l.box, a = proj(l.anchor()), lx = Math.max(x + 20, Math.min(x + bw - 20, a.x)), ly = a.y < y ? y : y + bh;
      l.el.style.transform = `translate(${x}px, ${y}px) scale(${0.7 + 0.3 * p})`;
      lines += `<line x1="${lx}" y1="${ly}" x2="${a.x}" y2="${a.y}" opacity="${kk}"/><circle cx="${a.x}" cy="${a.y}" r="${12 * p}" opacity="${kk}"/>`;
    });
    svg.innerHTML = lines;
    return {};
  };
  const resize = () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize();
  return {render, resize};
});
