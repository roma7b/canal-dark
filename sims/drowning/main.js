import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, blobShadow, box, cyl, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "In movies, drowning is loud. In real life, it's almost silent." Series #5 (safety topic):
// the Instinctive Drowning Response (head back, mouth at the water line, arms pressing down,
// no waving or shouting, 20-60 s), people nearby not noticing, a friend who does. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'drowning', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const SHOTS = [
  {id: 'myth', start: 0, end: B.real}, {id: 'real', start: B.real, end: B.cant}, {id: 'cant', start: B.cant, end: B.body},
  {id: 'body', start: B.body, end: B.timer}, {id: 'timer', start: B.timer, end: B.nearby}, {id: 'nearby', start: B.nearby, end: B.ask},
  {id: 'ask', start: B.ask, end: TL.duration},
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
const PX = 3.2, PZ = 2.0, PDEEP = 1.9, SX = 0.3;

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#bfe6f7');
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a9aa8', 1.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.4);
  sun.position.set(3, 8, 6);
  scene.add(sun);

  // deck, pool shell (open at the front), water
  const DECK = '#efe6d4';
  for (const [x0, x1, z0, z1] of [[-9, -PX, -9, PZ], [PX, 9, -9, PZ], [-PX, PX, -9, -PZ]]) scene.add(at(box(x1 - x0, 0.2, z1 - z0, DECK, 0), (x0 + x1) / 2, -0.1, (z0 + z1) / 2));
  const frontDeck = at(box(18, 0.2, 6, DECK, 0), 0, -0.1, PZ + 3);
  scene.add(frontDeck);
  const TILE = '#9fd8ec';
  scene.add(at(box(2 * PX, PDEEP, 0.1, TILE, 0), 0, -PDEEP / 2, -PZ - 0.05));
  for (const s of [-1, 1]) scene.add(at(box(0.1, PDEEP, 2 * PZ, TILE, 0), s * (PX + 0.05), -PDEEP / 2, 0));
  scene.add(at(box(2 * PX, 0.1, 2 * PZ, '#7fc6e0', 0), 0, -PDEEP - 0.05, 0));
  for (let i = 0; i < 5; i++) scene.add(at(box(2 * PX, 0.02, 0.06, '#2f7fa8', 0), 0, -PDEEP + 0.01, -PZ + 0.4 + i * 0.8));
  const water = new THREE.Mesh(new THREE.BoxGeometry(2 * PX, PDEEP, 2 * PZ), new THREE.MeshBasicMaterial({color: '#3fa3d8', transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false}));
  water.position.y = -PDEEP / 2 - 0.02;
  water.renderOrder = 5;
  scene.add(water);
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(2 * PX, 2 * PZ), new THREE.MeshBasicMaterial({color: '#8fd3f4', transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false}));
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = -0.02;
  surface.renderOrder = 6;
  scene.add(surface);
  // loungers, umbrella, trees
  for (const [lx, lz] of [[-1.8, -3.4], [0.9, -3.5], [2.3, -3.3]]) {
    scene.add(at(box(0.7, 0.12, 1.8, '#f2b134', 0.015), lx, 0.35, lz));
    scene.add(at(box(0.7, 0.6, 0.1, '#f2b134', 0.015), lx, 0.65, lz - 0.85));
  }
  scene.add(at(cyl(0.04, 0.04, 2.4, '#7a4a2a', 8, 0.01), -0.4, 1.2, -4.4));
  scene.add(at(cyl(0.02, 1.2, 0.5, '#d64545', 12, 0.02), -0.4, 2.4, -4.4));
  for (const [tx, tz] of [[-6, -5], [6, -5], [0.5, -7]]) scene.add(at(tree(3.2), tx, 0, tz));

  const mk = (look, h) => {
    const ch = createChar(THREE, look);
    ch.mesh.renderOrder = 1;
    scene.add(ch.mesh);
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
  const swimmer = mk('tee', 1.7);
  const friend = mk('hoodie', 1.7);
  const loungers = [mk('suit', 1.7), mk('tourist', 1.7), mk('lady', 1.6)];

  // splash particles (movie version)
  const NP = 120;
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}), NP);
  drops.frustumCulled = false;
  scene.add(drops);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const rings = [0, 1, 2].map(() => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.34, 32), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0, toneMapped: false, depthWrite: false}));
    r.rotation.x = -Math.PI / 2;
    r.renderOrder = 7;
    scene.add(r);
    return r;
  });

  const CAMS = {
    myth: camPath([[0, 1.0, 1.2, 4.6, SX, 0.4, 0, 50], [B.real, 0.9, 1.1, 4.2, SX, 0.4, 0, 50]]),
    real: camPath([[B.real, 1.6, 1.8, 6.6, SX, 0.0, 0, 50], [B.cant, 1.3, 1.5, 5.8, SX, 0.0, 0, 50]]),
    cant: camPath([[B.cant, 0.9, 0.8, 3.8, SX, 0.0, 0, 48], [B.body, 0.8, 0.6, 3.5, SX, -0.1, 0, 48]]),
    body: camPath([[B.body, 0.5, -0.35, 4.6, SX, -0.55, 0, 50], [B.timer, 0.5, -0.4, 4.3, SX, -0.6, 0, 50]]),
    timer: camPath([[B.timer, 0.6, 0.5, 4.2, SX, -0.1, 0, 50], [B.nearby, 0.6, 0.4, 3.9, SX, -0.1, 0, 50]]),
    nearby: camPath([[B.nearby, 0.0, 3.6, 9.5, 0, 0.0, -0.5, 52], [B.ask, 0.0, 3.4, 9.0, 0, 0.0, -0.5, 52]]),
    ask: camPath([[B.ask, 1.4, 1.5, 5.6, SX + 0.3, 0.3, 0, 50], [TL.duration, 1.2, 1.4, 5.2, SX + 0.3, 0.3, 0, 50]]),
  };

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.head, b: B.timer - 0.1, html: 'HEAD TILTED BACK', anchor: [SX + 0.05, 0.35, 0], box: [60, 520]},
    {a: B.mouth, b: B.timer - 0.1, html: 'MOUTH AT THE WATER LINE', anchor: [SX + 0.05, 0.0, 0], box: [380, 760]},
    {a: B.arms, b: B.timer - 0.1, html: 'ARMS PRESS DOWN<small>not waving</small>', anchor: [SX + 0.5, -0.2, 0], box: [560, 1250]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.real - 0.05, html: 'IN MOVIES,<br>DROWNING IS <span class="hot">LOUD.</span>', f: 0},
    {a: B.real + 0.05, b: B.cant - 0.05, html: 'IN REAL LIFE,<br>IT’S <span class="hot">ALMOST SILENT.</span>', f: 0.12},
    {a: B.cant + 0.05, b: B.body - 0.05, html: 'NO WAVING.<br>NO <span class="hot">SHOUTING.</span>', f: 0.12},
    {a: B.timer + 0.05, b: B.nearby - 0.05, html: 'IT CAN LAST<br><span class="hot">20–60 SECONDS.</span>', f: 0.12},
    {a: B.nearby + 0.05, b: B.ask - 0.05, html: 'PEOPLE NEARBY<br>OFTEN <span class="hot">DON’T NOTICE.</span>', f: 0.12},
    {a: B.ask, b: TL.duration + 1, html: 'WOULD YOU HAVE<br><span class="hot">SPOTTED</span> IT?', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };
  const shotAt = (t) => SHOTS.find((s) => t >= s.start && t < s.end) || SHOTS[SHOTS.length - 1];

  const render = (t) => {
    const sh = shotAt(t).id;
    const c = CAMS[sh](t);
    camera.position.set(c[1], c[2], c[3]);
    camera.lookAt(c[4], c[5], c[6]);
    camera.fov = c[7];
    camera.updateProjectionMatrix();
    frontDeck.visible = sh !== 'body';
    const myth = sh === 'myth';
    // the swimmer
    let y, s;
    if (myth) {
      y = -0.7 + Math.sin(t * 9) * 0.12;
      const f = Math.sin(t * 14);
      s = {expr: 'shock', armL: [150 + 25 * f, 170], armR: [150 - 25 * f, 170], lookX: 0.3};
    } else if (sh === 'ask') {
      const k = smooth((t - B.ask - 0.4) / 1.2);
      y = lerp(-1.4, -0.85, k);
      s = {expr: k > 0.5 ? 'tired' : 'worried', armL: [150, 170], armR: [90, 90], lookX: 0.5};
    } else {
      y = -1.4 + Math.sin(t * 2.4) * 0.05;
      s = {expr: 'worried', armL: [92 + 6 * Math.sin(t * 3), 95], armR: [92 + 6 * Math.sin(t * 3 + 1), 95], lean: -10, lookX: 0};
    }
    swimmer.put(SX, y, 0, s);
    // the friend who notices, at the end
    friend.mesh.visible = sh === 'ask';
    friend.put(SX + 1.0, 0, PZ - 0.3, {expr: 'serious', armL: [20, 10], armR: [100, 110], lean: 14, lookX: -0.5});
    // people on the deck, relaxed and unaware
    const L = [[-1.8, 0, -2.6], [0.9, 0, -2.7], [2.3, 0, -2.5]];
    loungers.forEach((ch, i) => {
      ch.put(L[i][0], 0, L[i][2], {expr: i === 1 ? 'grin' : 'neutral', armL: [40, 120], armR: [20, 10], lookX: i % 2 ? -0.5 : 0.5});
    });
    for (const ch of [swimmer, friend, ...loungers]) ch.mesh.rotation.y = Math.atan2(camera.position.x - ch.mesh.position.x, camera.position.z - ch.mesh.position.z);
    // splashes in the movie, tiny rings in real life
    let n = 0;
    if (myth) {
      for (let i = 0; i < NP; i++) {
        const life = 0.55, a = ((t + hash(i) * life) % life);
        P.set(SX + (hash(i * 3.1) - 0.5) * 2.4 * a * 2, 0.05 + 4 * a - 9 * a * a, (hash(i * 5.7) - 0.5) * 2 * a);
        S.setScalar(0.05 * (1 - a / life) + 0.01);
        M4.compose(P, Q, S);
        drops.setMatrixAt(n++, M4);
      }
    }
    drops.count = n;
    drops.instanceMatrix.needsUpdate = true;
    rings.forEach((r, i) => {
      const a = (t * 0.5 + i / 3) % 1;
      r.position.set(SX, 0.0, 0);
      r.scale.setScalar(0.6 + a * 1.6);
      r.material.opacity = myth ? 0 : 0.5 * (1 - a);
    });

    renderer.render(scene, camera);
    if (cfg.clean) return {};
    canvas.style.filter = myth ? 'sepia(0.32) saturate(1.25) contrast(1.06)' : 'none';
    bars.style.opacity = myth ? 1 : 0;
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
      const k = sh === 'body' ? inOut(t, l.a, l.b, 0.15) : 0;
      el.style.opacity = k;
      if (k <= 0.001) return;
      const p = pop(t, l.a, 0.3);
      el.style.transform = `translate(${l.box[0]}px, ${l.box[1]}px) scale(${0.7 + 0.3 * p})`;
      const a = proj(l.anchor);
      const r = el.getBoundingClientRect();
      const bx = a.x < l.box[0] ? l.box[0] : l.box[0] + r.width;
      lines += `<line x1="${bx}" y1="${l.box[1] + r.height / 2}" x2="${a.x}" y2="${a.y}" opacity="${k}"/><circle cx="${a.x}" cy="${a.y}" r="${12 * p}" opacity="${k}"/>`;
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
