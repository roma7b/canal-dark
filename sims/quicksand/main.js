import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, blobShadow, box, cyl, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "In movies, quicksand swallows you whole." Series #4: you float waist-deep (quicksand is about
// twice as dense as a body), the trap is the feet (pulling one out fast ~ lifting a car), wiggle,
// lean back, float out; the real danger is the tide. Ends on a question. Narrated. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'quicksand', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));

const SHOTS = [
  {id: 'myth', start: 0, end: B.real},
  {id: 'real', start: B.real, end: B.dense},
  {id: 'dense', start: B.dense, end: B.feet},
  {id: 'feet', start: B.feet, end: B.escape},
  {id: 'escape', start: B.escape, end: B.tide},
  {id: 'tide', start: B.tide, end: B.ask},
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

const PW = 3.6, PD = 2.4, PDEEP = 2.4; // the quicksand pool
const TX = 60; // the tidal flat
const WAIST = -0.78;

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const JUNGLE = new THREE.Color('#bfe6d2'), GREY = new THREE.Color('#b9c4cc');
  scene.background = JUNGLE.clone();
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#6a7a5a', 1.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.4);
  sun.position.set(3, 8, 6);
  scene.add(sun);

  // ------------------------------------------------------------ jungle pool
  const J = new THREE.Group();
  scene.add(J);
  const GRASS = '#5f9a48';
  // ground ends at the section plane z = PD/2; a separate front slab hides the cut in normal shots
  for (const [x0, x1, z0, z1] of [[-9, -PW / 2, -9, PD / 2], [PW / 2, 9, -9, PD / 2], [-PW / 2, PW / 2, -9, -PD / 2]]) {
    J.add(at(box(x1 - x0, 0.3, z1 - z0, GRASS, 0), (x0 + x1) / 2, -0.15, (z0 + z1) / 2));
    J.add(at(box(x1 - x0, 6, z1 - z0, '#7a5a3a', 0), (x0 + x1) / 2, -3.3, (z0 + z1) / 2));
  }
  const front = new THREE.Group();
  front.add(at(box(18, 0.3, 6, GRASS, 0), 0, -0.15, PD / 2 + 3));
  front.add(at(box(18, 2.6, 6, '#7a5a3a', 0), 0, -1.6, PD / 2 + 3));
  J.add(front);
  const sandTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#c9a86a';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = hash(i) > 0.5 ? 'rgba(120,90,50,0.35)' : 'rgba(255,240,200,0.35)';
      c.fillRect(hash(i * 3.1) * w, hash(i * 7.3) * h, 2, 2);
    }
  });
  const sandMat = new THREE.MeshToonMaterial({map: sandTex});
  const sandCut = new THREE.MeshToonMaterial({map: sandTex, transparent: true, opacity: 0.42, depthWrite: false});
  J.add(at(box(PW, 4, PD, '#6a4a2e', 0), 0, -PDEEP - 2.02, 0));
  const sand = new THREE.Mesh(new THREE.BoxGeometry(PW, PDEEP, PD), sandMat);
  sand.position.set(0, -PDEEP / 2 - 0.02, 0);
  sand.renderOrder = 2;
  J.add(sand);
  const wetMat = new THREE.MeshToonMaterial({color: '#a9874f'});
  const wetCut = new THREE.MeshToonMaterial({color: '#a9874f', transparent: true, opacity: 0.35, depthWrite: false});
  const wetTop = new THREE.Mesh(new THREE.PlaneGeometry(PW, PD), wetMat);
  wetTop.rotation.x = -Math.PI / 2;
  wetTop.position.y = -0.015;
  wetTop.renderOrder = 3;
  J.add(wetTop);
  for (const [tx, tz, h] of [[-3.2, -3.5, 3.4], [2.8, -4.2, 3.8], [-4.8, -1.2, 2.6], [4.2, -1.0, 3.0], [0.6, -6, 4.2]]) J.add(at(tree(h), tx, 0, tz));
  for (let i = 0; i < 7; i++) J.add(at(box(0.04, 2.2 + hash(i) * 1.5, 0.04, '#3f7a3a', 0), -3 + i * 1.0, 3.6, -3.2));
  for (const [rx, rz] of [[-2.3, 0.8], [2.2, -0.4], [2.4, 1.0]]) J.add(at(box(0.5, 0.3, 0.4, '#8f8a80', 0.02), rx, 0.1, rz));
  const hero = createChar(THREE, 'tourist');
  const heroShadow = blobShadow(0.32);
  J.add(hero.mesh, heroShadow);
  let lastH = '';
  const drawHero = (s) => {
    const k = JSON.stringify(s);
    if (k !== lastH) {
      lastH = k;
      hero.draw(s);
    }
  };
  // a car for the comparison, and an arrow up from the foot
  const car = new THREE.Group();
  car.add(at(box(3.0, 0.55, 1.3, '#d64545', 0.03), 0, 0.5, 0));
  car.add(at(box(1.6, 0.5, 1.16, '#d64545', 0.03), -0.15, 1.02, 0));
  car.add(at(box(1.62, 0.36, 1.18, '#bfe3f5', 0.02), -0.15, 1.04, 0));
  for (const [wx, wz] of [[-1.0, 0.62], [1.0, 0.62], [-1.0, -0.62], [1.0, -0.62]]) {
    const w = cyl(0.27, 0.27, 0.2, '#26242e', 16, 0.02);
    w.rotation.x = Math.PI / 2;
    car.add(at(w, wx, 0.27, wz));
  }
  car.scale.setScalar(0.38);
  J.add(car);
  const arrow = new THREE.Group();
  arrow.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.08), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false})), 0, 0.45, 0));
  arrow.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 12), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false})), 0, 1.0, 0));
  J.add(arrow);
  // ripples while wiggling
  const ripples = [0, 1, 2].map(() => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 32), new THREE.MeshBasicMaterial({color: '#e6cf9a', transparent: true, opacity: 0, toneMapped: false}));
    r.rotation.x = -Math.PI / 2;
    r.renderOrder = 4;
    J.add(r);
    return r;
  });

  // ------------------------------------------------------------ tidal flat
  const F = new THREE.Group();
  scene.add(F);
  F.add(at(box(40, 0.1, 40, '#8a7f6a', 0), TX, -0.05, -10));
  const sea = new THREE.Mesh(new THREE.BoxGeometry(40, 0.6, 30), new THREE.MeshToonMaterial({color: '#6f8fa3', transparent: true, opacity: 0.85}));
  F.add(sea);
  for (let i = 0; i < 5; i++) F.add(at(box(6 + hash(i) * 4, 1 + hash(i + 3) * 1.5, 2, '#7f9a7a', 0.02), TX - 14 + i * 7, 0.6, -26));
  const walker = createChar(THREE, 'hoodie');
  F.add(walker.mesh);
  let lastW = '';
  const drawWalker = (s) => {
    const k = JSON.stringify(s);
    if (k !== lastW) {
      lastW = k;
      walker.draw(s);
    }
  };

  // ------------------------------------------------------------ cameras
  const CAMS = {
    myth: camPath([[0, 0.6, 1.2, 5.4, 0, 0.6, 0, 50], [B.real, 0.5, 1.0, 4.8, 0, 0.4, 0, 50]]),
    real: camPath([[B.real, 0.6, 1.3, 5.6, 0, 0.5, 0, 50], [B.dense, 0.5, 1.1, 5.0, 0, 0.3, 0, 50]]),
    dense: camPath([[B.dense, 0.9, 0.2, 6.6, 0, -0.6, 0, 52], [B.feet, 0.8, 0.0, 6.0, 0, -0.75, 0, 52]]),
    feet: camPath([[B.feet, 0.8, -0.6, 4.8, 0, -1.2, 0, 52], [B.car, 0.9, -0.1, 5.6, 0, -0.4, 0, 54], [B.escape, 0.9, 0.0, 5.8, 0, -0.3, 0, 54]]),
    escape: camPath([[B.escape, 0.4, 1.2, 6.0, -0.4, 0.0, 0, 52], [B.tide, 0.0, 1.3, 6.2, -0.9, 0.1, 0, 52]]),
    tide: camPath([[B.tide, TX + 1.0, 2.0, 7.5, TX, 0.4, -1, 50], [B.ask, TX + 0.6, 1.4, 5.6, TX, 0.5, -1, 50]]),
    ask: camPath([[B.ask, -0.6, 1.3, 5.2, -1.6, 0.8, 0, 50], [TL.duration, -0.8, 1.2, 4.8, -1.8, 0.8, 0, 50]]),
  };

  // ------------------------------------------------------------ overlay
  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.dense + 0.6, b: B.feet - 0.1, html: 'QUICKSAND<small>about 2× denser than you</small>', anchor: [1.1, -1.4, 0.9], box: [560, 1230], shot: 'dense'},
    {a: B.float, b: B.feet - 0.1, html: 'YOU FLOAT<small>about waist-deep</small>', anchor: [0.15, WAIST + 0.05, 0], box: [60, 560], shot: 'dense'},
    {a: B.pull, b: B.escape - 0.1, html: 'PULL A FOOT OUT FAST…<small>about the force to lift a car</small>', anchor: [0.2, -1.55, 0], box: [60, 1300], shot: 'feet'},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.real - 0.05, html: 'IN MOVIES,<br>QUICKSAND SWALLOWS<br>YOU <span class="hot">WHOLE.</span>', f: 0},
    {a: B.real + 0.05, b: B.dense - 0.05, html: 'IN REAL LIFE,<br>YOU STOP AT YOUR <span class="hot">WAIST.</span>', f: 0.12},
    {a: B.escape + 0.05, b: B.tide - 0.05, html: 'WIGGLE. LEAN BACK.<br><span class="hot">FLOAT OUT.</span>', f: 0.12},
    {a: B.tide + 0.05, b: B.ask - 0.05, html: 'THE REAL DANGER:<br>THE <span class="hot">TIDE.</span>', f: 0.12},
    {a: B.ask, b: TL.duration + 1, html: 'DID QUICKSAND<br>SCARE YOU AS A<br><span class="hot">KID</span> TOO?', f: 0.12},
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
    const flat = sh === 'tide';
    J.visible = !flat;
    F.visible = flat;
    scene.background.copy(flat ? GREY : JUNGLE);
    const cut = sh === 'dense' || sh === 'feet';
    sand.material = cut ? sandCut : sandMat;
    wetTop.material = cut ? wetCut : wetMat;
    front.visible = !cut;

    // the hero: sinks all the way (myth), stops at the waist (real), floats out (escape)
    if (!flat) {
      let x = 0, y = 0, lean = 0, expr = 'neutral', armL = [20, 10], armR = [20, 10], sweat = false;
      if (sh === 'myth') {
        y = lerp(-1.05, -1.8, smooth(t / (B.real - 0.2)));
        expr = 'shock';
        armL = [165, 175];
        armR = [140, 160];
      } else if (sh === 'real') {
        y = lerp(-0.2, WAIST, smooth((t - B.real) / 1.0));
        expr = t > B.real + 1.1 ? 'surprised' : 'worried';
        armL = armR = [70, 100];
      } else if (sh === 'dense' || sh === 'feet') {
        y = WAIST + Math.sin(t * 1.4) * 0.015;
        expr = sh === 'feet' && t > B.pull ? 'worried' : 'neutral';
        armL = armR = [60, 90];
        sweat = sh === 'feet';
      } else if (sh === 'escape') {
        const k = smooth((t - B.lean) / 0.8), o = smooth((t - B.out) / 1.3);
        lean = -28 * k * (1 - o * 0.6);
        y = lerp(WAIST, -0.35, k) + o * 0.35;
        x = lerp(0, -2.3, o);
        expr = o > 0.5 ? 'grin' : 'serious';
        armL = armR = [100 + 20 * Math.sin(t * 7), 150];
      } else {
        x = -2.4;
        expr = 'grin';
        armL = [150, 170];
        armR = [20, 10];
      }
      const wig = sh === 'escape' && t < B.lean ? Math.sin(t * 18) * 0.04 : 0;
      hero.mesh.scale.setScalar(0.88);
      hero.mesh.position.set(x + wig, y, 0);
      hero.mesh.rotation.y = Math.atan2(camera.position.x - x, camera.position.z);
      heroShadow.visible = y > -0.05;
      heroShadow.position.set(x, 0.01, 0);
      drawHero({expr, armL, armR, lean, sweat, lookX: 0.2, walk: sh === 'escape' && t > B.out + 0.4 ? t * 10 : null});
      ripples.forEach((r, i) => {
        const a = sh === 'escape' ? ((t * 0.9 + i / 3) % 1) : 0;
        r.position.set(x, 0.005, 0);
        r.scale.setScalar(0.8 + a * 2.2);
        r.material.opacity = sh === 'escape' && t < B.out + 0.3 ? 0.7 * (1 - a) : 0;
      });
      car.visible = sh === 'feet' && t > B.car - 0.1;
      const ck = pop(t, B.car - 0.1, 0.4);
      car.position.set(0.1, 0.55 + (1 - ck) * 2.5, 0);
      car.rotation.y = 0.5;
      arrow.visible = sh === 'feet' && t > B.pull;
      arrow.position.set(0.22, -1.75 + 0.1 * Math.sin(t * 8), 0.3);
    }
    // the tide creeps in around someone stuck on the flat
    if (flat) {
      const k = smooth((t - B.tidein + 0.6) / 1.8);
      sea.position.set(TX, lerp(-0.45, -0.12, k), lerp(-30, -14.5, k));
      walker.mesh.scale.setScalar(0.88);
      walker.mesh.position.set(TX, -0.45, -1);
      walker.mesh.rotation.y = Math.atan2(camera.position.x - TX, camera.position.z + 1);
      drawWalker({expr: k > 0.3 ? 'worried' : 'surprised', armL: [60, 90], armR: [60, 90], sweat: k > 0.3, lookX: -0.4});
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
    let lines = '';
    LBL.forEach((l, i) => {
      const el = lblEls[i];
      const k = sh === l.shot ? inOut(t, l.a, l.b, 0.15) : 0;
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
