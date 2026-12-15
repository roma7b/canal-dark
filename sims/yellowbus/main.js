import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "There's a reason every American school bus is yellow." Series #16 (batch 2, #6: US nostalgia).
// The bus at dawn / 1939 at Columbia: 48 states, Frank Cyr hangs 50 paint shades, three yellows, one picked
// (National School Bus Chrome) / black lettering in dim light / the bus still yellow. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'yellowbus', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const ZH = 30, ZP = 60;
const YEL = '#f5b800', INK = '#1d1b2e';
const NSW = 50, CHOSEN = 11, KEEP = [8, 11, 15];

// the 50 shades: lemon yellow -> school-bus yellow -> orange -> orange-red
const STOPS = [[0, '#fff27a'], [CHOSEN, YEL], [30, '#ff8c00'], [49, '#e8431c']];
const shade = (i) => {
  for (let k = 0; k < STOPS.length - 1; k++) if (i <= STOPS[k + 1][0]) return new THREE.Color(STOPS[k][1]).lerp(new THREE.Color(STOPS[k + 1][1]), (i - STOPS[k][0]) / (STOPS[k + 1][0] - STOPS[k][0]));
  return new THREE.Color(STOPS[STOPS.length - 1][1]);
};
const SW = (i) => ({x: ZH - 1.8 + (i % 25) * 0.15, y: i < 25 ? 3.2 : 1.6});

const SHOTS = [
  {id: 'bus', a: 0, b: B.y1939, cam: (t) => { const k = smooth(t / B.y1939); return [lerp(0.3, 0.8, k), 2.6, lerp(18, 16.5, k), lerp(0.3, 0.8, k), 1.5, 0, 50]; }},
  {id: 'hall', a: B.y1939, b: B.prof, cam: (t) => { const k = smooth((t - B.y1939) / (B.prof - B.y1939)); return [ZH, 2.5, lerp(9.5, 8.6, k), ZH, 2.5, 0, 50]; }},
  {id: 'hall', a: B.prof, b: B.narrow, cam: (t) => { const k = smooth((t - B.prof) / (B.narrow - B.prof)); return [ZH + lerp(-0.2, 0, k), 2.6, lerp(9.0, 8.4, k), ZH, 2.5, 0, 50]; }},
  {id: 'hall', a: B.narrow, b: B.why, cam: (t) => { const k = smooth((t - B.narrow) / (B.why - B.narrow)); return [ZH, lerp(2.6, 2.3, k), lerp(8.4, 6.6, k), ZH, lerp(2.5, 2.2, k), 0, 50]; }},
  {id: 'panels', a: B.why, b: B.still, cam: (t) => { const k = smooth((t - B.why) / (B.still - B.why)); return [ZP, 2.4, lerp(8.4, 7.2, k), ZP, 2.4, 0, 50]; }},
  {id: 'bus', a: B.still, b: TL.duration + 1, cam: (t) => { const k = smooth((t - B.still) / 3); return [lerp(-1.0, 0.3, k), 2.6, 17, lerp(-1.0, 0.3, k), 1.5, 0, 50]; }},
];

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#f6c8a0');
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8a7a', 1.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.1);
  sun.position.set(3, 8, 6);
  scene.add(sun);
  const person = (look, sc) => {
    const ch = createChar(THREE, look);
    ch.mesh.scale.setScalar(sc);
    scene.add(ch.mesh);
    const o = {ch, last: ''};
    o.set = (s) => { const k = JSON.stringify(s); if (k !== o.last) { o.last = k; ch.draw(s); } };
    return o;
  };
  const textTex = (txt, w, h, color, font) => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d');
    c.fillStyle = color;
    c.font = font;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(txt, w / 2, h / 2 + 4);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const textPlane = (txt, pw, ph, color, font, cw = 1024, ch = 256) => new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({map: textTex(txt, cw, ch, color, font), transparent: true, toneMapped: false}));

  // ---- the bus on its street
  const road = at(box(60, 0.2, 5, '#5a5e68', 0), 0, -0.1, 0.5);
  scene.add(road);
  scene.add(at(box(60, 0.3, 2.2, '#c9c5bb', 0), 0, 0.05, -2.6));
  const grass = at(box(80, 0.1, 12, '#9bcf7a', 0), 0, -0.2, -9);
  scene.add(grass);
  for (const [x, h] of [[-7, 3], [-3.5, 2.4], [2, 3.2], [6.5, 2.6], [-11, 2.8], [10, 3]]) scene.add(at(tree(h), x, 0.1, -6));
  for (const [x, w, col] of [[-5, 2.8, '#e9d5b0'], [4.2, 3.2, '#d9c0a0']]) {
    scene.add(at(box(w, 2.2, 2, col, 0.02), x, 1.2, -9));
    scene.add(at(box(w + 0.5, 0.25, 2.3, '#8a4b3a', 0.02), x, 2.4, -9));
  }
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(1.1, 28), new THREE.MeshBasicMaterial({color: '#ffe9a8', toneMapped: false}));
  sunDisc.position.set(-4.5, 3.4, -13);
  scene.add(sunDisc);
  const bus = new THREE.Group();
  scene.add(bus);
  bus.add(at(box(6.0, 1.9, 1.7, YEL, 0.03), 0, 1.5, 0));
  bus.add(at(box(1.3, 1.0, 1.6, YEL, 0.03), 3.6, 1.05, 0));
  bus.add(at(box(6.04, 0.07, 1.74, INK, 0), 0, 1.62, 0));
  bus.add(at(box(6.04, 0.07, 1.74, INK, 0), 0, 0.7, 0));
  bus.add(at(box(0.9, 0.55, 0.05, '#2b3a4a', 0), 3.0, 2.0, 0.86));
  for (let i = 0; i < 6; i++) {
    bus.add(at(box(0.62, 0.55, 0.05, '#2b3a4a', 0), -2.4 + i * 0.8, 2.0, 0.86));
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.13, 14), new THREE.MeshBasicMaterial({color: ['#f1d7b8', '#c98a5a', '#8a5a34'][i % 3], toneMapped: false}));
    head.position.set(-2.4 + i * 0.8 + 0.05 * (i % 2), 2.02, 0.9);
    bus.add(head);
  }
  const lettering = textPlane('SCHOOL BUS', 2.6, 0.65, INK, '900 170px Inter, sans-serif');
  lettering.position.set(-0.3, 1.16, 0.88);
  bus.add(lettering);
  for (const x of [-2.3, 2.2]) {
    const w = cyl(0.5, 0.5, 0.3, INK, 18, 0.01);
    w.rotation.x = Math.PI / 2;
    bus.add(at(w, x, 0.5, 0.75));
    const hub = cyl(0.2, 0.2, 0.32, '#9aa3ad', 12, 0);
    hub.rotation.x = Math.PI / 2;
    bus.add(at(hub, x, 0.5, 0.76));
  }
  for (const x of [-2.9, 2.8]) bus.add(at(cyl(0.12, 0.12, 0.1, '#d64545', 10, 0.005), x, 2.5, 0.5));
  const arm = new THREE.Group();
  arm.add(at(cyl(0.34, 0.34, 0.05, '#d64545', 8, 0.01), 0, 0, 0));
  arm.add(at(cyl(0.26, 0.26, 0.055, '#f4f4f4', 8, 0), 0, 0, 0));
  arm.add(at(cyl(0.2, 0.2, 0.06, '#d64545', 8, 0), 0, 0, 0));
  arm.rotation.x = Math.PI / 2;
  const armWrap = new THREE.Group();
  armWrap.add(arm);
  armWrap.position.set(1.9, 1.6, 0.95);
  bus.add(armWrap);
  const kid = person('kid1', 0.5), kid2 = person('kid2', 0.5);

  // ---- the hall (1939): wall, banner, 48 state squares, paint-strip wall, the professor
  const hall = new THREE.Group();
  hall.position.set(ZH, 0, 0);
  scene.add(hall);
  hall.add(at(box(9, 5.4, 0.2, '#d9cdb4', 0), 0, 2.7, -0.3));
  hall.add(at(box(9, 0.2, 5, '#8a6a4a', 0), 0, -0.1, 2));
  const banner = textPlane('TEACHERS COLLEGE · COLUMBIA · 1939', 4.6, 0.46, '#fff6e0', '900 52px Inter, sans-serif', 1536, 144);
  banner.position.set(0, 4.5, -0.15);
  hall.add(at(box(4.9, 0.6, 0.06, '#2b3a6a', 0.01), 0, 4.5, -0.2));
  hall.add(banner);
  const FLAGS = [];
  for (let i = 0; i < 48; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.04), new THREE.MeshBasicMaterial({color: ['#c0392b', '#3f6fd8', '#f4f4f4', '#3aa76d', '#f2c230'][Math.floor(hash(i * 3.3) * 5)], toneMapped: false}));
    m.position.set(-1.75 + (i % 8) * 0.5, 3.4 - Math.floor(i / 8) * 0.4, -0.1);
    hall.add(m);
    FLAGS.push(m);
  }
  const strips = [];
  for (let i = 0; i < NSW; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.1, 0.04), new THREE.MeshBasicMaterial({color: shade(i), transparent: true, toneMapped: false}));
    const p = SW(i);
    m.position.set(p.x - ZH, p.y, -0.1);
    hall.add(m);
    strips.push(m);
  }
  const big = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.7), new THREE.MeshBasicMaterial({color: YEL, transparent: true, toneMapped: false}));
  big.position.set(0, 2.5, 0.05);
  hall.add(big);
  const prof = person('wayne', 0.75);

  // ---- three panels with black lettering, seen in dim light
  const pg = new THREE.Group();
  pg.position.set(ZP, 0, 0);
  scene.add(pg);
  pg.add(at(box(9, 6, 0.2, '#2b2d36', 0), 0, 2.5, -0.3));
  const PCOL = [['#2f6b4f', 4.0], ['#b03a2e', 2.4], [YEL, 0.8]];
  PCOL.forEach(([col, y]) => {
    pg.add(at(box(3.7, 1.3, 0.1, col, 0.01), 0, y, 0));
    const lt = textPlane('SCHOOL BUS', 3.0, 0.75, INK, '900 170px Inter, sans-serif');
    lt.position.set(0, y, 0.07);
    pg.add(lt);
  });
  const dimPlane = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), new THREE.MeshBasicMaterial({color: '#05060c', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false}));
  dimPlane.position.set(0, 2.5, 0.3);
  dimPlane.renderOrder = 6;
  pg.add(dimPlane);
  const panelGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 1.7), new THREE.MeshBasicMaterial({color: '#ffe36a', transparent: true, opacity: 0, depthWrite: false, toneMapped: false}));
  panelGlow.position.set(0, 0.8, 0.2);
  panelGlow.renderOrder = 7;
  pg.add(panelGlow);

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.columbia, b: B.prof - 0.1, html: 'COLUMBIA UNIVERSITY<small>Teachers College</small>', anchor: () => [ZH, 4.5, 0], box: [60, 480]},
    {a: B.prof + 0.4, b: B.fifty - 0.1, html: 'PROF. FRANK CYR', anchor: () => [ZH - 1.5, 1.0, 1.6], box: [60, 1350]},
    {a: B.lemon, b: B.lemon + 1.6, html: 'LEMON YELLOW', anchor: () => [SW(0).x, SW(0).y + 0.5, 0], box: [60, 1000]},
    {a: B.lemon + 0.5, b: B.narrow - 0.1, html: 'ORANGE-RED', anchor: () => [SW(49).x, SW(49).y - 0.5, 0], box: [600, 1100]},
    {a: B.called + 0.2, b: B.why - 0.1, html: 'NATIONAL SCHOOL BUS CHROME', anchor: () => [ZH, 1.7, 0.05], box: [40, 1280]},
    {a: B.black, b: B.dim - 0.1, html: 'BLACK ON YELLOW', anchor: () => [ZP, 0.8, 0.1], box: [60, 1450]},
    {a: B.dim, b: B.still - 0.1, html: 'EARLY MORNING<br>LATE AFTERNOON', anchor: () => [ZP + 1.6, 4.0, 0.1], box: [560, 1000]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.y1939, html: 'THERE’S A REASON<br>SCHOOL BUSES ARE<br><span class="hot">YELLOW.</span>', f: 0},
    {a: B.y1939, b: B.prof, html: '1939: ALL<br><span class="hot">48 STATES</span> MEET.', f: 0.12},
    {a: B.prof, b: B.narrow, html: '50 SHADES OF<br>PAINT, LEMON TO<br><span class="hot">ORANGE-RED.</span>', f: 0.12},
    {a: B.narrow, b: B.called, html: 'NARROWED TO 3.<br><span class="hot">PICKED ONE.</span>', f: 0.12},
    {a: B.called, b: B.why, html: 'NATIONAL<br>SCHOOL BUS<br><span class="hot">CHROME.</span>', f: 0.12},
    {a: B.why, b: B.dim, html: 'WHY YELLOW?<br><span class="hot">BLACK LETTERING.</span>', f: 0.12},
    {a: B.dim, b: B.still, html: 'EASIEST TO SEE IN<br><span class="hot">DIM LIGHT.</span>', f: 0.12},
    {a: B.still, b: TL.duration + 1, html: 'ALMOST 90 YEARS<br>LATER. STILL<br><span class="hot">YELLOW.</span>', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };

  const render = (t) => {
    const sh = SHOTS.find((s) => t >= s.a && t < s.b) || SHOTS[SHOTS.length - 1];
    const c = sh.cam(t);
    camera.position.set(c[0], c[1], c[2]);
    camera.lookAt(c[3], c[4], c[5]);
    camera.fov = c[6];
    camera.updateProjectionMatrix();
    const hist = sh.id === 'hall';
    scene.background.set(sh.id === 'bus' ? (t < B.y1939 ? '#f6c8a0' : '#bfe0f6') : sh.id === 'hall' ? '#4a3f33' : '#15161d');

    // bus: opens centered, at the end it drives in and stops with the stop arm out
    let bx = 0;
    if (t < B.y1939) bx = 0.28 * t;
    else if (t >= B.still) bx = lerp(-9, 0.3, 1 - (1 - clamp01((t - B.still) / 3.0)) ** 2);
    bus.position.set(bx, 0, 0);
    bus.visible = sh.id === 'bus';
    armWrap.rotation.y = 0;
    armWrap.scale.setScalar(Math.max(0.001, t >= B.still + 3.2 ? pop(t, B.still + 3.2, 0.3) : 0));
    sunDisc.visible = sh.id === 'bus';
    [road, grass].forEach((m) => { m.visible = sh.id === 'bus'; });
    kid.ch.mesh.visible = kid2.ch.mesh.visible = t >= B.still;
    kid.ch.mesh.position.set(4.1, 0.2, -2.2);
    kid2.ch.mesh.position.set(4.7, 0.2, -2.3);
    kid.set({expr: 'grin', armL: [150, 170], armR: [20, 10], lookX: -0.5});
    kid2.set({expr: 'grin', armL: [20, 10], armR: [20, 10], lookX: -0.5});

    // hall: states squares, strips, narrowing
    const phase1 = t < B.prof;
    FLAGS.forEach((m, i) => {
      const k = pop(t, B.states - 0.4 + i * 0.03, 0.25) * (1 - sm(t, B.prof - 0.1, 0.3));
      m.scale.setScalar(Math.max(0.001, k));
    });
    banner.parent.visible = true;
    strips.forEach((m, i) => {
      const appear = pop(t, B.fifty + (i / NSW) * 2.3, 0.2);
      const keep = KEEP.includes(i);
      const fade = t < B.narrow ? 1 : keep ? 1 - sm(t, B.picked, 0.5) : 1 - sm(t, B.narrow + i * 0.02, 0.4);
      m.material.opacity = Math.max(0, fade);
      m.scale.set(1, Math.max(0.001, appear), 1);
      m.visible = t >= B.prof && fade > 0.01;
    });
    big.visible = t >= B.picked;
    big.scale.setScalar(Math.max(0.001, pop(t, B.picked, 0.45)));
    big.material.opacity = 1;
    prof.ch.mesh.visible = hist && t >= B.states;
    prof.ch.mesh.position.set(ZH - 1.5, 0, 1.6);
    prof.set({expr: t >= B.prof && t < B.narrow ? 'smug' : 'neutral', armL: [20, 10], armR: t >= B.prof && t < B.narrow ? [150, 170] : [20, 10], lookX: 0.6});

    // panels: dim light
    dimPlane.material.opacity = 0.35 + 0.25 * sm(t, B.dim, 1.0);
    panelGlow.material.opacity = inOut(t, B.black, B.dim, 0.2) * (0.25 + 0.2 * Math.sin(t * 6));

    renderer.render(scene, camera);
    if (cfg.clean) return {};
    bars.style.opacity = t >= B.y1939 && t < B.why ? 1 : 0;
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
      const bx2 = a.x < l.box[0] ? l.box[0] : l.box[0] + r.width;
      lines += `<line x1="${bx2}" y1="${l.box[1] + r.height / 2}" x2="${a.x}" y2="${a.y}" opacity="${kk}"/><circle cx="${a.x}" cy="${a.y}" r="${12 * p}" opacity="${kk}"/>`;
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
