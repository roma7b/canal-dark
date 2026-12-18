import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl} from '../loteria/world.js';
import TL from './timeline.json';

// "Hollywood lied to you about the ocean." Series #18 (batch 3, #2: same formula as the sinking car).
// Movie version (sepia): a giant wave. Real: a beach seen from above, waves breaking everywhere except a calm-looking
// gap, the rip current carrying a swimmer out; he fights it and tires (energy bar), then swims parallel, floats and
// waves, and comes back at an angle. 1 unit = 1 m, the sea surface is y = 0. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'ripcurrent', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const MX = 40, GAP = 1.1;

// swimmer position on the water (x along the beach, z negative = out to sea)
const swim = (t) => {
  let x = 0.2, z = -2.0;
  z -= 4.2 * sm(t, B.rip, B.fight - B.rip);
  z -= 0.8 * sm(t, B.fight, B.steps - B.fight);
  x += 2.9 * sm(t, B.parallel, 1.2);
  const k = sm(t, B.angle, 1.5);
  x += 1.4 * k;
  z = lerp(z, -0.9, k);
  return [x, z];
};

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#bfe6f7');
  const camera = new THREE.PerspectiveCamera(52, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a9aa8', 1.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.1);
  sun.position.set(3, 8, 6);
  scene.add(sun);

  // sea, rip channel, sand
  const flat = (w, d, color, y, x = 0, z = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({color, toneMapped: false}));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  };
  flat(220, 60, '#2f86c8', 0, 20, -30);
  flat(220, 20, '#e8d29a', 0.02, 20, 10);
  flat(220, 1.2, '#cdb47a', 0.025, 20, 0.6);
  const channel = flat(GAP * 1.8, 9, '#1f5f9a', 0.006, 0, -4.5);
  // breaking waves: white bars rolling in, with a gap over the channel
  const NWV = 6;
  const waves = [];
  for (let i = 0; i < NWV; i++) {
    const pair = [-1, 1].map((s) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(14, 0.06, 0.3), new THREE.MeshBasicMaterial({color: '#f4fbff', transparent: true, toneMapped: false}));
      m.userData.s = s;
      scene.add(m);
      return m;
    });
    waves.push(pair);
  }
  // rip flow: dashes moving out to sea inside the channel, fanning out at the head
  const NR = 34;
  const flow = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.03, 0.45), new THREE.MeshBasicMaterial({color: '#bfe2ff', toneMapped: false}), NR);
  flow.frustumCulled = false;
  scene.add(flow);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);
  // flat arrows on the water
  const arrow = (color) => {
    const g = new THREE.Group();
    g.add(at(box(0.16, 0.04, 1.6, color, 0.006), 0, 0.05, 0.8));
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 3), new THREE.MeshBasicMaterial({color, toneMapped: false}));
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.05, 1.85);
    g.add(head);
    scene.add(g);
    return g;
  };
  const toShore = arrow('#e0462f');
  const xMark = new THREE.Group();
  for (const r of [0.8, -0.8]) { const m = box(1.2, 0.05, 0.18, '#e0462f', 0.006); m.rotation.y = r; xMark.add(m); }
  scene.add(xMark);
  const along = arrow('#3aa76d');
  const angled = arrow('#3aa76d');
  // lifeguard tower on the sand
  scene.add(at(box(1.0, 0.12, 1.0, '#d64545', 0.01), 5.2, 1.6, 2.6));
  for (const [x, z] of [[4.8, 2.2], [5.6, 2.2], [4.8, 3.0], [5.6, 3.0]]) scene.add(at(box(0.08, 1.6, 0.08, '#f4f4f4', 0.005), x, 0.8, z));

  // the movie: a wall of water rising behind the swimmer
  const wave = new THREE.Group();
  wave.position.set(MX, 0, -9);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(12, 1, 1.0), new THREE.MeshToonMaterial({color: '#2f86c8'}));
  wall.geometry.translate(0, 0.5, 0);
  wave.add(wall);
  const band = new THREE.Mesh(new THREE.BoxGeometry(12, 0.7, 1.02), new THREE.MeshToonMaterial({color: '#6fbfee'}));
  wave.add(band);
  const foam = [];
  for (let i = 0; i < 18; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.35 + 0.2 * hash(i), 10, 8), new THREE.MeshToonMaterial({color: '#f4fbff'})); f.position.x = -6 + i * 0.7; wave.add(f); foam.push(f); }
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.42, 10, 24, Math.PI), new THREE.MeshToonMaterial({color: '#5fb0e6'}));
  lip.scale.set(1, 1, 1);
  const crest = cyl(0.5, 0.5, 12, '#f4fbff', 16, 0);
  crest.rotation.z = Math.PI / 2;
  wave.add(crest);
  scene.add(wave);

  const person = (look, sc) => {
    const ch = createChar(THREE, look);
    ch.mesh.scale.setScalar(sc);
    scene.add(ch.mesh);
    const o = {ch, last: ''};
    o.set = (s) => { const k = JSON.stringify(s); if (k !== o.last) { o.last = k; ch.draw(s); } };
    return o;
  };
  const swimmer = person('tourist', 0.8);
  const hero = person('tourist', 0.9);

  const CAM = (t) => {
    if (t < B.real) { const k = smooth(t / B.real); return [MX, lerp(0.6, 0.7, k), lerp(-0.3, -1.0, k), MX, lerp(1.6, 2.0, k), -8, 50]; }
    const [x, z] = swim(t);
    const k = sm(t, B.real, 1.2);
    const cx = 0.3 + 0.6 * (x - 0.2);
    return [cx, lerp(7.5, 5.2, k), z + lerp(9.5, 6.4, k), cx, 0, z - 1.6, 52];
  };

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div><div class="timer"><span>ENERGY</span><div class="tb"><i></i></div></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  const timer = ov.querySelector('.timer'), timerBar = ov.querySelector('.timer i');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.gap, b: B.under - 0.1, html: 'CALM-LOOKING GAP', anchor: () => [0, 0, -6.2], box: [520, 620]},
    {a: B.out + 0.3, b: B.fight - 0.1, html: 'UP TO ~8 FT/S', anchor: () => { const [x, z] = swim(B.out + 1.5); return [x, 0.5, z]; }, box: [60, 1450]},
    {a: B.wave, b: B.angle - 0.1, html: 'WAVE FOR HELP', anchor: () => { const [x, z] = swim(B.wave); return [x + 0.2, 0.9, z]; }, box: [560, 1450]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.movies, html: 'HOLLYWOOD LIED<br>TO YOU ABOUT<br><span class="hot">THE OCEAN.</span>', f: 0},
    {a: B.movies, b: B.real, html: 'IN MOVIES:<br>THE <span class="hot">GIANT WAVE.</span>', f: 0.12},
    {a: B.real, b: B.rip, html: 'IN REAL LIFE:<br>THE <span class="hot">CALM GAP.</span>', f: 0.12},
    {a: B.rip, b: B.under, html: 'THAT\u2019S A<br><span class="hot">RIP CURRENT.</span>', f: 0.12},
    {a: B.under, b: B.out, html: 'IT WON\u2019T PULL<br>YOU <span class="hot">UNDER.</span>', f: 0.12},
    {a: B.out, b: B.fight, html: 'IT PULLS YOU <span class="hot">OUT,</span><br>SOMETIMES FASTER<br>THAN AN OLYMPIAN.', f: 0.12},
    {a: B.fight, b: B.steps, html: 'FIGHT IT, AND<br>YOU <span class="hot">WEAR OUT.</span>', f: 0.12},
    {a: B.steps, b: B.parallel, html: '1. DON\u2019T SWIM<br><span class="hot">AGAINST IT.</span>', f: 0.12},
    {a: B.parallel, b: B.float, html: '2. SWIM<br><span class="hot">PARALLEL.</span>', f: 0.12},
    {a: B.float, b: B.angle, html: '3. OR <span class="hot">FLOAT</span><br>AND WAVE.', f: 0.12},
    {a: B.angle, b: TL.duration + 1, html: 'THEN BACK<br>AT AN <span class="hot">ANGLE.</span>', f: 0.12},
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

    // movie wave
    const rise = 0.8 + 2.4 * smooth(t / 4.5);
    wall.scale.y = rise;
    crest.position.set(0, rise + 0.1, 0.3);
    band.position.set(0, rise - 0.35, 0);
    foam.forEach((f, i) => f.position.set(-6 + i * 0.7, rise + 0.2 + 0.15 * Math.sin(t * 6 + i), 0.45));
    wave.position.z = -9 + 2.5 * smooth(t / 4.8);
    wave.visible = myth;
    hero.ch.mesh.visible = myth;
    hero.ch.mesh.position.set(MX + 0.3, -0.75, -4.4);
    hero.set({expr: t > 2.6 ? 'shock' : 'worried', armL: [150, 170], armR: [150 - 20 * Math.sin(t * 8), 170], lookX: 0.2});

    // breaking waves (gap over the channel) and the rip flow
    waves.forEach((pair, i) => {
      const u = ((t * 0.28 + i / NWV) % 1);
      const z = lerp(-9, 0.2, u);
      pair.forEach((m) => {
        m.position.set(m.userData.s * (7 + GAP), 0.03, z);
        m.material.opacity = Math.min(1, u * 4) * (1 - smooth((u - 0.85) / 0.15));
        m.visible = !myth;
      });
    });
    channel.visible = !myth;
    let n = 0;
    if (!myth) {
      for (let i = 0; i < NR; i++) {
        const u = ((t * 0.35 + hash(i) ) % 1);
        const z = lerp(-0.3, -10, u);
        const fan = 1 + Math.max(0, -z - 6.5) * 0.55;
        P.set((hash(i * 3.7) - 0.5) * 1.5 * fan, 0.04, z);
        M4.compose(P, Q, S1);
        flow.setMatrixAt(n++, M4);
      }
    }
    flow.count = n;
    flow.instanceMatrix.needsUpdate = true;

    // swimmer
    const [sx, sz] = swim(t);
    swimmer.ch.mesh.visible = !myth;
    const bob = 0.05 * Math.sin(t * 3);
    const standing = sm(t, B.angle + 1.2, 0.4);
    swimmer.ch.mesh.position.set(sx, lerp(-0.82, -0.35, standing) + bob, sz);
    swimmer.ch.mesh.rotation.y = Math.atan2(camera.position.x - sx, camera.position.z - sz);
    let s;
    if (t < B.rip) s = {expr: 'grin', armL: [60, 40], armR: [60, 40], lookX: 0.3};
    else if (t < B.fight) s = {expr: 'shock', armL: [120, 150], armR: [120, 150], lookX: 0.4};
    else if (t < B.parallel) s = {expr: 'worried', sweat: true, armL: [150 + 25 * Math.sin(t * 14), 170], armR: [150 - 25 * Math.sin(t * 14), 170], lookX: 0};
    else if (t < B.float) s = {expr: 'neutral', armL: [100 + 40 * Math.sin(t * 9), 120], armR: [100 - 40 * Math.sin(t * 9), 120], lookX: 0.8};
    else if (t < B.angle) s = {expr: 'neutral', armL: [60, 40], armR: t > B.wave ? [165 + 15 * Math.sin(t * 10), 170] : [60, 40], lookX: 0.4};
    else s = {expr: standing > 0.5 ? 'grin' : 'neutral', armL: [100, 120], armR: [100, 120], lookX: 0.5};
    swimmer.set(s);

    // arrows: against (crossed out), parallel, back at an angle
    const showA = !myth && t >= B.against && t < B.parallel;
    toShore.visible = xMark.visible = showA;
    toShore.position.set(sx, 0, sz + 0.4);
    toShore.rotation.y = 0;
    xMark.position.set(sx, 0.08, sz + 1.6);
    along.visible = !myth && t >= B.parallel && t < B.float + 0.4;
    along.position.set(Math.min(sx, 2.0) + 0.3, 0, sz);
    along.rotation.y = Math.PI / 2;
    angled.visible = !myth && t >= B.angle - 0.2;
    const [ax, az] = swim(B.angle - 0.1);
    angled.position.set(ax + 0.3, 0, az + 0.2);
    angled.rotation.y = Math.atan2(1.4, -0.9 - az) ;

    renderer.render(scene, camera);
    canvas.style.filter = myth ? 'sepia(0.32) saturate(1.25) contrast(1.06)' : 'none';
    if (cfg.clean) return {};
    bars.style.opacity = myth ? 1 : 0;
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (hk) {
      if (h1.innerHTML !== hk.html) h1.innerHTML = hk.html;
      const p = hk.f ? pop(t, hk.a, 0.3) : 1;
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${0.8 + 0.2 * p})`;
    } else h1.style.opacity = 0;
    timer.style.opacity = inOut(t, B.fight - 0.2, B.float, 0.2);
    timerBar.style.transform = `scaleX(${Math.max(0.1, 1 - 0.85 * smooth((t - B.fight) / (B.steps - B.fight)))})`;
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
