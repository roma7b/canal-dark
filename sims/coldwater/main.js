import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "Hollywood lied to you about cold water." Series #19 (batch 3, #3: same formula as the sinking car, same expert).
// A frozen lake cut open. Movie (sepia): he falls through and turns into an ice cube in seconds. Real: hypothermia
// takes about an hour; the first minute (cold shock, gasping) is the danger; 1-10-1: float and breathe, ten minutes
// to get out (kick, pull onto the ice, roll away), about an hour before the cold knocks you out. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'coldwater', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const HOLE = 0.85, ICE_T = 0.25;

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#c9d8e6');
  const camera = new THREE.PerspectiveCamera(52, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a9aa8', 1.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.1);
  sun.position.set(3, 8, 6);
  scene.add(sun);
  const trans = (w, h, d, color, op, order = 3) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({color, transparent: true, opacity: op, depthWrite: false, toneMapped: false}));
    m.renderOrder = order;
    return m;
  };

  // shore, trees, lake bed, back wall of water, the ice with a hole, the water volume
  scene.add(at(box(60, 2, 8, '#f4f6f8', 0), 0, 0, -9));
  for (const [x, h] of [[-6, 3], [-3.5, 2.4], [-1, 3.3], [2.5, 2.8], [5, 3.4], [7.5, 2.6]]) scene.add(at(tree(h), x, 1, -8.5));
  scene.add(at(box(30, 0.3, 4, '#7a8a96', 0), 0, -3.4, -0.5));
  scene.add(at(box(30, 3.4, 0.1, '#3f7fb0', 0), 0, -1.7, -2.5));
  for (const s of [-1, 1]) {
    const ice = at(box(14, ICE_T, 4, '#e6f2fb', 0.012), s * (HOLE + 7), ICE_T / 2, -0.5);
    scene.add(ice);
    scene.add(at(box(14, 0.02, 4, '#ffffff', 0), s * (HOLE + 7), ICE_T + 0.01, -0.5));
  }
  scene.add(at(box(2 * HOLE, ICE_T, 1.6, '#e6f2fb', 0.012), 0, ICE_T / 2, -1.7));
  const water = trans(30, 3.25, 4, '#3fa3d8', 0.34, 5);
  water.position.set(0, -1.62, -0.5);
  scene.add(water);
  const surf = trans(2 * HOLE, 0.04, 2.4, '#bfe6ff', 0.7, 6);
  surf.position.set(0, -0.02, 0.1);
  scene.add(surf);

  // movie: an ice block that snaps shut around him
  const cube = trans(1.3, 1.9, 1.0, '#bfe6ff', 0.6, 8);
  cube.position.set(0, -0.6, 0.1);
  scene.add(cube);
  // breath puffs
  const NP = 10;
  const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.85, toneMapped: false}), NP);
  puffs.frustumCulled = false;
  puffs.renderOrder = 9;
  scene.add(puffs);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);

  const ch = createChar(THREE, 'tee');
  ch.mesh.scale.setScalar(0.8);
  ch.mesh.renderOrder = 7;
  scene.add(ch.mesh);
  let last = '';
  const set = (s) => { const k = JSON.stringify(s); if (k !== last) { last = k; ch.draw(s); } };

  const CAM = (t) => {
    if (t < B.real) { const k = smooth(t / B.real); return [0, lerp(0.75, 0.9, k), lerp(5.4, 6.6, k), 0, lerp(0.05, 0.2, k), -0.5, 52]; }
    if (t < B.gasp) return [0.2, 0.6, 7.2, 0.2, 0.0, -0.5, 52];
    if (t < B.rule) { const k = sm(t, B.gasp, 0.8); return [lerp(0.2, 0.3, k), lerp(0.6, 0.45, k), lerp(7.2, 4.6, k), 0.2, lerp(0, 0.05, k), -0.5, 52]; }
    if (t < B.ten) return [0.3, 0.7, 5.6, 0.2, 0.0, -0.5, 52];
    const k = sm(t, B.ten, 2.0);
    return [lerp(0.3, 2.0, k), lerp(0.7, 1.0, k), lerp(5.6, 6.6, k), lerp(0.2, 2.0, k), lerp(0, 0.4, k), -0.5, 52];
  };

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div><div class="segs"><div>1 MIN</div><div>10 MIN</div><div>~1 HOUR</div></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  const segs = ov.querySelector('.segs'), segEls = [...segs.children];
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.gasp + 0.2, b: B.rule - 0.1, html: 'COLD SHOCK<small>gasping, fast breathing</small>', anchor: () => [0.15, 0.2, 0.2], box: [60, 1350]},
    {a: B.float, b: B.ten - 0.1, html: 'FLOAT ON YOUR BACK', anchor: () => [0, 0.05, 0.2], box: [60, 1300]},
    {a: B.ten + 0.6, b: B.hour - 0.1, html: 'KICK, PULL, ROLL', anchor: () => [1.6, 0.4, 0.2], box: [520, 1300]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.movies, html: 'HOLLYWOOD LIED<br>TO YOU ABOUT<br><span class="hot">COLD WATER.</span>', f: 0},
    {a: B.movies, b: B.real, html: 'IN MOVIES: FROZEN<br><span class="hot">IN SECONDS.</span>', f: 0.12},
    {a: B.real, b: B.first, html: 'HYPOTHERMIA:<br>ABOUT <span class="hot">AN HOUR.</span>', f: 0.12},
    {a: B.first, b: B.gasp, html: 'THE DANGER:<br>THE <span class="hot">FIRST MINUTE.</span>', f: 0.12},
    {a: B.gasp, b: B.drown, html: 'YOU <span class="hot">GASP.</span><br>YOU BREATHE FAST.', f: 0.12},
    {a: B.drown, b: B.rule, html: 'SWALLOW WATER<br>AND YOU CAN <span class="hot">DROWN.</span>', f: 0.12},
    {a: B.rule, b: B.one, html: 'REMEMBER<br><span class="hot">1 \u00b7 10 \u00b7 1</span>', f: 0.12},
    {a: B.one, b: B.ten, html: '1 MINUTE:<br><span class="hot">BREATHE. FLOAT.</span>', f: 0.12},
    {a: B.ten, b: B.hour, html: '10 MINUTES:<br><span class="hot">GET YOURSELF OUT.</span>', f: 0.12},
    {a: B.hour, b: TL.duration + 1, html: '~1 HOUR BEFORE<br>THE COLD <span class="hot">KNOCKS<br>YOU OUT.</span>', f: 0.12},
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
    const myth = t < B.real;

    // the man
    let x = 0, y = -1.2, rz = 0, s;
    let puffOn = false;
    if (myth) {
      // already through the ice on frame 0 (the cover): flailing, gasping
      y = -1.2 + 0.06 * Math.sin(t * 7);
      s = {expr: 'shock', armL: [150 + 20 * Math.sin(t * 13), 170], armR: [150 - 20 * Math.sin(t * 13), 170]};
      puffOn = t < B.movies + 1.2;
      if (t > B.movies + 1.3) s = {expr: 'closed', armL: [150, 170], armR: [150, 170]};
    } else if (t < B.one) {
      y = -1.18 + 0.05 * Math.sin(t * 4) - (t > B.drown && t < B.drown + 0.9 ? 0.18 * Math.sin((t - B.drown) / 0.9 * Math.PI) : 0);
      const shock = t >= B.gasp;
      s = {expr: shock ? 'shock' : 'worried', sweat: false, armL: shock ? [150 + 20 * Math.sin(t * 13), 170] : [110, 130], armR: shock ? [150 - 20 * Math.sin(t * 13), 170] : [110, 130]};
      puffOn = shock && t < B.rule;
    } else if (t < B.ten) {
      const k = sm(t, B.one, 0.7);
      rz = lerp(0, -Math.PI / 2, k);
      x = lerp(0, -0.75, k);
      y = lerp(-1.18, -0.02 + 0.03 * Math.sin(t * 2), k);
      s = {expr: 'closed', armL: [90, 90], armR: [90, 90]};
      puffOn = k > 0.9 && t < B.ten;
    } else {
      // kick, pull onto the ice, roll away, then stand up
      const pull = sm(t, B.ten + 0.2, 1.4), roll = sm(t, B.ten + 1.6, 1.0), stand = sm(t, B.hour + 0.6, 0.6);
      rz = -Math.PI / 2 * (1 - stand);
      x = lerp(-0.75, 0.45, pull) + 2.0 * roll + 0.9 * stand;
      y = lerp(-0.02, ICE_T + 0.3, pull) - 0.3 * stand;
      s = {expr: stand > 0.5 ? 'grin' : 'worried', armL: pull < 1 ? [165 + 15 * Math.sin(t * 12), 175] : [20, 10], armR: pull < 1 ? [165 - 15 * Math.sin(t * 12), 175] : [20, 10]};
    }
    ch.mesh.position.set(x, y, 0.1);
    ch.mesh.rotation.set(0, 0, rz);
    set(s);
    cube.visible = myth && t >= B.movies + 1.2;
    cube.scale.setScalar(Math.max(0.001, pop(t, B.movies + 1.2, 0.35)));
    // breath puffs
    let n = 0;
    if (puffOn) {
      // two separate little clouds per breath cycle, so it reads as gasping and not as a solid cone
      const lying = rz < -0.5, hx = lying ? x + 1.25 : x + 0.3, hy = lying ? y + 0.12 : y + 1.08;
      const rate = t < B.one ? 1.5 : 0.45;
      for (let i = 0; i < NP; i++) {
        const u = (t * rate + (i % 2) / 2) % 1, j = i >> 1, a = j * 2.4;
        const r = 0.13 * (0.4 + u) * (j ? 1 : 0), k = smooth(u / 0.15) * (1 - smooth((u - 0.55) / 0.45));
        P.set(hx + u * 0.6 + r * Math.cos(a), hy + u * 0.28 + r * 0.7 * Math.sin(a), 0.3);
        M4.compose(P, Q, S1.setScalar(Math.max(0.001, k * (0.5 + 0.8 * u) * (j ? 0.8 : 1.15))));
        puffs.setMatrixAt(n++, M4);
      }
    }
    puffs.count = n;
    puffs.instanceMatrix.needsUpdate = true;

    renderer.render(scene, camera);
    canvas.style.filter = myth ? 'sepia(0.32) saturate(1.25) contrast(1.06)' : 'none';
    if (cfg.clean) return {};
    bars.style.opacity = myth ? 1 : 0;
    const hk = HOOKS.find((h) => t >= h.a && t < h.b);
    if (hk) {
      if (h1.innerHTML !== hk.html) h1.innerHTML = hk.html;
      const p = hk.f ? pop(t, hk.a, 0.3) : 1;
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${0.8 + 0.2 * p})`;
    } else h1.style.opacity = 0;
    // 1 · 10 · 1 strip: shows the hour first, then the first minute, then each step in turn
    segs.style.opacity = inOut(t, B.real, TL.duration + 1, 0.2) * (t >= B.gasp && t < B.rule ? 0.35 : 1);
    const on = t < B.first ? 2 : t < B.rule ? 0 : t < B.ten ? 0 : t < B.hour ? 1 : 2;
    segEls.forEach((el, i) => el.classList.toggle('on', i === on && !(t >= B.rule && t < B.one)));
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
