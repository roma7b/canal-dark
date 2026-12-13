import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl, solid} from '../loteria/world.js';
import TL from './timeline.json';

// "In movies, the hero always escapes through the air ducts." Series #9 (test: comedy tone).
// Movie duct (sepia, roomy, silent) / a home duct 6-10 in wide (head stuck) / an office trunk duct of thin
// sheet metal on straps that sags, bangs and drops the hero on the guard's desk. 1 unit = 1 m. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'ducts', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const MV = -30, O = 30;
const DY = 2.9, DW = 0.75, DD = 0.9, SEG = 1.2, NSEG = 7, DX0 = O - 4.2;
const BANGS = [0, 0.5, 1.0, 1.45].map((d) => B.bang + d);
const heroX = (t) => O - 3.6 + 0.4 * (t - B.air) - 0.12 * smooth((t - B.sounds) / 3); // crawls in from the left
const FALLX = heroX(B.crash);

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2a2833');
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#7a7a7a', 1.15));
  const sun = new THREE.DirectionalLight('#ffffff', 1.0);
  sun.position.set(2, 6, 5);
  scene.add(sun);
  const person = (look, sc) => {
    const ch = createChar(THREE, look);
    ch.mesh.scale.setScalar(sc);
    scene.add(ch.mesh);
    const o = {ch, last: ''};
    o.set = (s) => { const k = JSON.stringify(s); if (k !== o.last) { o.last = k; ch.draw(s); } };
    return o;
  };

  // movie duct: roomy, clean, softly lit
  scene.add(at(box(14, 0.06, 1.6, '#cfd4da', 0.01), MV, 0, -0.5));
  scene.add(at(box(14, 1.6, 0.06, '#b9c0c8', 0.01), MV, 0.8, -1.3));
  scene.add(at(box(14, 0.06, 1.6, '#cfd4da', 0.01), MV, 1.6, -0.5));
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshBasicMaterial({color: '#fff2c4', toneMapped: false}));
    g.rotation.x = Math.PI / 2;
    scene.add(at(g, MV - 6 + i * 2.4, 1.56, -0.5));
  }
  const movieHero = person('spy', 0.9);

  // home: room, ceiling, attic, a 8-inch flex duct, a ladder
  scene.add(at(box(8, 0.1, 4, '#c9b89a', 0), 0, -0.05, -0.5));
  scene.add(at(box(8, 2.5, 0.1, '#e9dcc4', 0.01), 0, 1.25, -1.5));
  scene.add(at(box(8, 0.12, 2.1, '#f4efe4', 0.01), 0, 2.56, -0.45));
  scene.add(at(box(8, 0.22, 2.1, '#e9a3a8', 0), 0, 2.73, -0.45));
  scene.add(at(box(8, 1.6, 0.1, '#b08a5a', 0.01), 0, 3.6, -1.5));
  const flex = cyl(0.1, 0.1, 3.2, '#cfcfd4', 16, 0.01);
  flex.rotation.z = Math.PI / 2;
  scene.add(at(flex, -1.35, 2.98, -0.3));
  const boot = cyl(0.12, 0.12, 0.4, '#cfcfd4', 16, 0.01);
  scene.add(at(boot, 0.25, 2.8, -0.3));
  for (const x of [-0.05, 0.55]) scene.add(at(box(0.05, 1.75, 0.05, '#b8bcc4', 0.006), x, 0.87, 0.25));
  for (let i = 0; i < 7; i++) scene.add(at(box(0.6, 0.04, 0.12, '#b8bcc4', 0.006), 0.25, 0.22 + i * 0.25, 0.25));
  const homeHero = person('spy', 0.9);

  // office: floor, wall, desk, guard, drop ceiling, plenum, the duct on straps
  scene.add(at(box(10, 0.1, 5, '#8a929c', 0), O, -0.05, -0.5));
  scene.add(at(box(10, 4.4, 0.1, '#dcdfe4', 0.01), O, 2.2, -1.6));
  scene.add(at(box(10, 0.15, 2.2, '#6a6a72', 0.01), O, 3.72, -0.5));
  const tiles = [];
  for (let i = 0; i < 10; i++) {
    const m = at(box(0.98, 0.04, 1.2, '#f2f2ee', 0.008), O - 4.5 + i, 2.42, -0.4);
    scene.add(m);
    tiles.push(m);
  }
  const desk = new THREE.Group();
  desk.add(at(box(1.5, 0.08, 0.75, '#8a5a34', 0.012), 0, 0.74, 0));
  desk.add(at(box(1.4, 0.7, 0.05, '#6b4426', 0.01), 0, 0.37, 0.3));
  desk.add(at(box(0.4, 0.28, 0.06, '#2e3440', 0.01), 0.4, 0.94, -0.2));
  desk.position.set(FALLX, 0, -0.35);
  scene.add(desk);
  const cup = at(cyl(0.05, 0.04, 0.12, '#f4f4f4', 12, 0.005), 0, 0, 0);
  scene.add(cup);
  const guard = person('guard', 0.88);
  const segs = [];
  for (let i = 0; i < NSEG; i++) {
    const g = new THREE.Group();
    g.add(at(box(SEG - 0.02, 0.025, DD, '#b9c0c8', 0.006), 0, -DW / 2, 0));
    g.add(at(box(SEG - 0.02, 0.025, DD, '#c8ced6', 0.006), 0, DW / 2, 0));
    g.add(at(box(SEG - 0.02, DW, 0.025, '#a9b0b8', 0.006), 0, 0, -DD / 2));
    g.add(at(box(0.04, DW + 0.06, DD + 0.06, '#8a929c', 0.004), SEG / 2, 0, 0));
    g.position.set(DX0 + (i + 0.5) * SEG, DY, -0.4);
    scene.add(g);
    segs.push(g);
  }
  const straps = [];
  for (let i = 0; i <= NSEG; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1, 0.02), new THREE.MeshToonMaterial({color: '#5a606a'}));
    m.geometry.translate(0, -0.5, 0);
    scene.add(m);
    straps.push(m);
  }
  const hero = person('spy', 0.55);

  const SHOTS = [
    {a: 0, b: B.real, k: 'movie', cam: (t) => { const x = MV - 4 + 1.6 * t; return [x + 0.3, 0.8, 5.6, x + 0.3, 0.8, -0.5, 50]; }},
    {a: B.real, b: B.office, k: 'home', cam: (t) => { const k = smooth((t - B.real) / (B.office - B.real)); return [0.1, lerp(2.55, 2.7, k), lerp(5.0, 4.2, k), 0.1, lerp(2.0, 2.25, k), 0, 52]; }},
    {a: B.office, b: B.air, k: 'office', cam: (t) => { const k = smooth((t - B.office) / (B.air - B.office)); return [O + lerp(1.2, 0.4, k), 2.6, lerp(4.6, 4.0, k), O + lerp(0.6, 0, k), 2.75, -0.4, 50]; }},
    {a: B.air, b: B.sounds, k: 'crawl', cam: (t) => { const x = heroX(t); return [x + 0.3, DY, 3.4, x + 0.1, DY, -0.4, 50]; }},
    {a: B.sounds, b: TL.duration + 1, k: 'wide', cam: (t) => { const k = smooth((t - B.crash) / 1.6); return [FALLX + 0.1, lerp(1.7, 1.5, k), lerp(6.4, 4.6, k), FALLX, lerp(1.5, 1.25, k), -0.4, 56]; }},
  ];

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  if (cfg.clean) ov.style.display = 'none';
  const booms = BANGS.map((bt, i) => {
    const el = document.createElement('div');
    el.className = 'boom';
    el.textContent = i === 3 ? 'CLANG!' : 'BONG!';
    ov.appendChild(el);
    return el;
  });
  const LBL = [
    {a: B.six - 0.3, b: B.office - 0.1, html: 'HOME DUCT<small>6–10 inches wide</small>', anchor: [-0.9, 2.98, -0.2], box: [60, 330]},
    {a: B.thin, b: B.air - 0.1, html: 'THIN SHEET METAL', anchor: [O - 0.4, DY + DW / 2, -0.1], box: [60, 520]},
    {a: B.straps, b: B.air - 0.1, html: 'STRAPS', anchor: [O + 0.6, DY + DW / 2 + 0.3, -0.4], box: [640, 700]},
    {a: B.land + 0.5, b: TL.duration + 1, html: '…hi.', anchor: [FALLX + 0.2, 1.3, 0.1], box: [90, 1350]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.real, html: 'IN MOVIES, HEROES<br>ESCAPE THROUGH<br><span class="hot">AIR DUCTS.</span>', f: 0},
    {a: B.real, b: B.six - 0.3, html: 'IN <span class="hot">REAL LIFE…</span>', f: 0.12},
    {a: B.air, b: B.sounds, html: 'BUILT FOR AIR.<br>NOT A <span class="hot">GROWN MAN.</span>', f: 0.12},
    {a: B.sounds, b: B.bang - 0.05, html: 'THE “SILENT”<br><span class="hot">ESCAPE:</span>', f: 0.12},
    {a: B.land, b: TL.duration + 1, html: 'BUILT FOR AIR.<br>NOT FOR <span class="hot">HEROES.</span>', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };
  const faceCam = (m) => { m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z); };

  const render = (t) => {
    const sh = SHOTS.find((s) => t >= s.a && t < s.b) || SHOTS[SHOTS.length - 1];
    const c = sh.cam(t);
    camera.position.set(c[0], c[1], c[2]);
    camera.lookAt(c[3], c[4], c[5]);
    camera.fov = c[6];
    camera.updateProjectionMatrix();
    const myth = sh.k === 'movie';
    scene.background.set(myth ? '#2a2833' : sh.k === 'home' ? '#3a3040' : '#3a3d46');
    const sw = Math.sin(t * 9);

    // movie hero: glides, smug
    movieHero.ch.mesh.rotation.set(0, 0, -Math.PI / 2);
    movieHero.ch.mesh.position.set(MV - 4 + 1.6 * t - 0.9, 0.62, -0.3);
    movieHero.set({expr: 'smug', armL: [165 + 10 * sw, 175], armR: [165 - 10 * sw, 175]});
    // home hero: head through the ceiling, legs kicking
    homeHero.ch.mesh.position.set(0.25, 1.72, 0.05);
    homeHero.ch.mesh.rotation.set(0, 0, 0.06 * Math.sin(t * 7));
    homeHero.set({expr: 'shock', armL: [170, 175], armR: [170, 175], lean: 8 * Math.sin(t * 7)});

    // office: the duct sags under the hero, bangs, then one section drops
    const inDuct = t >= B.air;
    const hx = t < B.crash ? heroX(t) : FALLX;
    const fall = clamp01((t - B.crash) / (B.land - B.crash));
    const fallK = fall * fall;
    let bangK = 0;
    for (const bt of BANGS) if (t >= bt) bangK = Math.max(bangK, Math.exp(-(t - bt) / 0.12));
    segs.forEach((g, i) => {
      const cx = DX0 + (i + 0.5) * SEG;
      const near = inDuct ? Math.exp(-(((cx - hx) / 0.9) ** 2)) : 0;
      let y = DY - 0.09 * near - 0.03 * bangK * near, rz = 0.05 * near * Math.sign(cx - hx) - 0.02 * bangK * near;
      const broken = Math.abs(cx - FALLX) < SEG / 2;
      if (broken && t >= B.crash) { y = lerp(DY, 1.0, fallK); rz = -0.6 * fall; }
      g.position.y = y;
      g.rotation.z = rz;
      g.visible = !(broken && t > B.land + 0.05);
    });
    straps.forEach((m, i) => {
      const x = DX0 + i * SEG;
      const near = inDuct ? Math.exp(-(((x - hx) / 0.9) ** 2)) : 0;
      const bottom = DY + DW / 2 - 0.09 * near;
      m.position.set(x, 3.65, -0.4);
      m.scale.y = Math.max(0.01, 3.65 - bottom);
      m.visible = !(t >= B.crash && Math.abs(x - FALLX) < SEG / 2 + 0.05 && x < FALLX);
    });
    tiles.forEach((m, i) => {
      const x = O - 4.5 + i;
      const hit = Math.abs(x - FALLX) < 0.6 && t >= B.crash;
      m.position.y = hit ? lerp(2.42, 0.2, clamp01((t - B.crash - 0.05) / 0.5) ** 2) : 2.42;
      m.rotation.z = hit ? 0.8 * clamp01((t - B.crash) / 0.5) : 0;
    });
    hero.ch.mesh.visible = inDuct;
    if (t < B.crash) {
      hero.ch.mesh.rotation.set(0, 0, -Math.PI / 2);
      hero.ch.mesh.position.set(hx - 0.6, DY - DW / 2 + 0.2 - 0.09, -0.1);
      hero.set({expr: t > B.bang ? 'shock' : 'smug', armL: [165 + 10 * sw, 175], armR: [165 - 10 * sw, 175]});
    } else {
      const k = smooth(fall);
      hero.ch.mesh.rotation.set(0, 0, lerp(-Math.PI / 2, -Math.PI / 2 - 0.15, k));
      hero.ch.mesh.position.set(FALLX - 0.6, lerp(DY - DW / 2 + 0.11, 0.98, fallK), 0.05);
      hero.set({expr: t > B.land + 0.4 ? 'grin' : 'shock', armL: t > B.land ? [60, 40] : [160, 170], armR: t > B.land ? [100, 130] : [160, 170]});
    }
    guard.ch.mesh.position.set(FALLX + 0.45, 0, -0.85);
    faceCam(guard.ch.mesh);
    guard.set({expr: t > B.land ? 'bored' : t > BANGS[0] ? 'shock' : 'neutral', armL: [20, 10], armR: t > B.land ? [20, 10] : [40, 30], lookX: t > B.land ? -0.6 : 0, lookY: t > BANGS[0] && t < B.land ? -0.6 : 0});
    const spill = clamp01((t - B.land) / 0.3);
    cup.position.set(FALLX + 0.3 + 0.2 * spill, 0.84 - 0.04 * spill, -0.1);
    cup.rotation.z = -1.4 * spill;

    renderer.render(scene, camera);
    canvas.style.filter = myth ? 'sepia(0.4) saturate(1.2) contrast(1.06)' : 'none';
    if (cfg.clean) return {};
    bars.style.opacity = myth ? 1 : 0;
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (hk) {
      if (h1.innerHTML !== hk.html) h1.innerHTML = hk.html;
      const p = hk.f ? pop(t, hk.a, 0.3) : 1;
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${0.8 + 0.2 * p})`;
    } else h1.style.opacity = 0;
    booms.forEach((el, i) => {
      const a = BANGS[i];
      const k = t >= a && t < B.ends ? 1 : 0;
      el.style.opacity = k;
      if (!k) return;
      const p = pop(t, a, 0.2);
      const pt = [{x: 260, y: 640}, {x: 760, y: 560}, {x: 330, y: 820}, {x: 740, y: 800}][i];
      el.style.transform = `translate(${pt.x - 160}px, ${pt.y - 60}px) rotate(${i % 2 ? 8 : -8}deg) scale(${0.5 + 0.5 * p})`;
    });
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
