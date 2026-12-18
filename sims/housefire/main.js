import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "Hollywood lied to you about house fires." Series #17 (batch 3, #1: same formula as the sinking car).
// A house cut open. Movie version (sepia): the hero strolls through bright flames. Real: black smoke comes down from
// the ceiling, hot at eye level, cooler near the floor, maybe two minutes: get low, get out, close the door, stay out.
// 1 unit = 1 m. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'housefire', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const XL = -2.6, XR = 2.6, H = 2.6, DOOR_Z0 = -0.55, DOOR_Z1 = 0.55;
const CRAWL_A = B.low + 0.05, CRAWL_B = B.close - 0.1;

// bottom of the smoke layer (from the ceiling down)
const smokeB = (t) => {
  if (t < B.real) return H;
  return lerp(H, 1.05, sm(t, B.real + 0.6, 3.6)) - 0.35 * sm(t, B.kills, 6);
};

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1d2340');
  const camera = new THREE.PerspectiveCamera(52, 9 / 16, 0.05, 400);
  const hemi = new THREE.HemisphereLight('#ffffff', '#6a6a6a', 1.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 0.9);
  sun.position.set(2, 6, 6);
  scene.add(sun);
  const fireLight = new THREE.PointLight('#ff8a3a', 2.0, 8, 1.5);
  fireLight.position.set(-1.9, 1.0, 0.2);
  scene.add(fireLight);

  // outside: lawn, trees, stars
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshToonMaterial({color: '#3e6a3a'}));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.11;
  scene.add(lawn);
  for (const [x, z, h] of [[5.5, -3, 3.2], [7.2, -2, 2.6], [-5.5, -3, 3], [9, -4, 3.4]]) scene.add(at(tree(h), x, 0, z));
  for (let i = 0; i < 40; i++) {
    const s = new THREE.Mesh(new THREE.CircleGeometry(0.03 + 0.03 * hash(i), 6), new THREE.MeshBasicMaterial({color: '#fff6d0', toneMapped: false}));
    s.position.set(-10 + hash(i * 3.1) * 20, 3.5 + hash(i * 5.7) * 6, -9);
    scene.add(s);
  }

  // the house, cut open at the front
  scene.add(at(box(XR - XL, 0.12, 2.2, '#8a6a4a', 0), 0, -0.06, -0.45));
  scene.add(at(box(XR - XL, H, 0.12, '#d9cdb4', 0.01), 0, H / 2, -1.5));
  scene.add(at(box(XR - XL + 0.24, 0.14, 2.2, '#6c5a48', 0.01), 0, H + 0.07, -0.45));
  scene.add(at(box(0.12, H, 2.2, '#cfc2a8', 0.01), XL, H / 2, -0.45));
  scene.add(at(box(0.12, H, DOOR_Z0 + 1.55, '#cfc2a8', 0.01), XR, H / 2, (-1.55 + DOOR_Z0) / 2));
  scene.add(at(box(0.12, H - 2.1, DOOR_Z1 - DOOR_Z0, '#cfc2a8', 0.01), XR, 2.1 + (H - 2.1) / 2, 0));
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 2.5, 3, 1), new THREE.MeshToonMaterial({color: '#6b3a2e'}));
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.scale.set(1, 1, 0.38);
  scene.add(at(roof, 0, H + 1.25, -0.45));
  // furniture: sofa, lamp, the bedroom doorway on the left
  scene.add(at(box(1.4, 0.45, 0.7, '#4a6a9a', 0.015), 0.4, 0.23, -1.0));
  scene.add(at(box(1.4, 0.5, 0.2, '#4a6a9a', 0.015), 0.4, 0.6, -1.3));
  scene.add(at(box(0.08, 2.1, 0.9, '#6c5a48', 0.01), -1.2, 1.05, -1.3));
  scene.add(at(box(0.9, 0.06, 0.6, '#6c5a48', 0.01), -1.7, 0.75, -1.15));
  // the exit door (hinged on its back edge, swings outside)
  const door = new THREE.Group();
  door.position.set(XR, 0, DOOR_Z0);
  door.add(at(box(0.07, 2.1, DOOR_Z1 - DOOR_Z0, '#8a4b2a', 0.015), 0, 1.05, (DOOR_Z1 - DOOR_Z0) / 2));
  door.add(at(cyl(0.04, 0.04, 0.08, '#e8c75a', 8, 0), 0.06, 1.0, DOOR_Z1 - DOOR_Z0 - 0.15));
  scene.add(door);

  // fire: flickering cones in the left corner (all over the room in the movie version)
  const flames = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.16 + 0.08 * hash(i), 0.7 + 0.5 * hash(i * 2.2), 8), new THREE.MeshBasicMaterial({color: i % 3 ? '#ff8a1a' : '#ffd23a', toneMapped: false}));
    m.userData = {x: -2.3 + hash(i * 4.1) * 0.9, z: -1.2 + hash(i * 6.3) * 1.2, i};
    scene.add(m);
    flames.push(m);
  }
  const mythFlames = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9 + 0.5 * hash(i * 9.1), 8), new THREE.MeshBasicMaterial({color: i % 2 ? '#ff8a1a' : '#ffd23a', toneMapped: false}));
    m.userData = {x: -1.4 + (i % 7) * 0.5, z: i < 7 ? -0.9 : 0.25, i};
    scene.add(m);
    mythFlames.push(m);
  }
  // smoke layer + a dark veil over the whole room
  const smoke = new THREE.Mesh(new THREE.BoxGeometry(XR - XL - 0.14, 1, 2.0), new THREE.MeshBasicMaterial({color: '#232329', transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false}));
  smoke.geometry.translate(0, -0.5, 0);
  smoke.position.set(0, H, -0.45);
  smoke.renderOrder = 5;
  scene.add(smoke);
  // the heat gradient on the back wall
  const gcv = document.createElement('canvas');
  gcv.width = 32;
  gcv.height = 256;
  {
    const c = gcv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#ff2a1a');
    g.addColorStop(0.45, '#ff9a2a');
    g.addColorStop(1, '#3f9fff');
    c.fillStyle = g;
    c.fillRect(0, 0, 32, 256);
  }
  const gtex = new THREE.CanvasTexture(gcv);
  gtex.colorSpace = THREE.SRGBColorSpace;
  const heatBar = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 2.3), new THREE.MeshBasicMaterial({map: gtex, transparent: true, toneMapped: false}));
  heatBar.position.set(1.9, 1.2, -1.42);
  heatBar.renderOrder = 6;
  scene.add(heatBar);

  const person = (look, sc) => {
    const ch = createChar(THREE, look);
    ch.mesh.scale.setScalar(sc);
    ch.mesh.renderOrder = 1;
    scene.add(ch.mesh);
    const o = {ch, last: ''};
    o.set = (s) => { const k = JSON.stringify(s); if (k !== o.last) { o.last = k; ch.draw(s); } };
    return o;
  };
  const hero = person('dad20', 0.85);
  const mom = person('mom20', 0.82), kid = person('kid2', 0.5);

  const CAM = (t) => {
    if (t < B.real) { const k = smooth(t / B.real); return [0, 1.5, lerp(7.6, 6.8, k), 0, 1.2, -0.3, 52]; }
    if (t < B.eye) { const k = smooth((t - B.real) / (B.eye - B.real)); return [lerp(0.2, -0.2, k), 1.5, lerp(7.4, 6.4, k), lerp(0.2, -0.2, k), 1.25, -0.3, 52]; }
    if (t < B.steps) { const k = smooth((t - B.eye) / 0.8); return [lerp(-0.2, 0.9, k), 1.3, lerp(6.4, 5.6, k), lerp(-0.2, 0.9, k), 1.15, -0.3, 52]; }
    if (t < B.close) { const k = smooth((t - B.steps) / (B.close - B.steps)); return [lerp(0.6, 2.0, k), 1.2, 6.0, lerp(0.6, 2.0, k), 1.0, -0.3, 52]; }
    const k = smooth((t - B.close) / 1.4);
    return [lerp(2.0, 3.2, k), lerp(1.2, 1.6, k), lerp(6.0, 8.0, k), lerp(2.0, 3.2, k), lerp(1.0, 1.3, k), -0.3, 52];
  };

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div><div class="timer"><span>AS LITTLE AS 2 MINUTES</span><div class="tb"><i></i></div></div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  const timer = ov.querySelector('.timer'), timerBar = ov.querySelector('.timer i');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.smoke + 0.3, b: B.kills - 0.1, html: 'BLACK SMOKE', anchor: () => [-0.6, Math.max(1.6, smokeB(B.smoke + 1)) + 0.4, 0.55], box: [60, 1250]},
    {a: B.eye, b: B.two - 0.1, html: 'EYE LEVEL<small>hotter than an oven</small>', anchor: () => [1.9, 1.75, -1.4], box: [60, 900]},
    {a: B.floor, b: B.two - 0.1, html: 'NEAR THE FLOOR<small>far cooler</small>', anchor: () => [1.9, 0.35, -1.4], box: [60, 1450]},
    {a: B.stay + 0.3, b: TL.duration + 1, html: 'DON\u2019T GO BACK IN', anchor: () => [XR, 1.0, 0], box: [80, 1450]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.movies, html: 'HOLLYWOOD LIED<br>TO YOU ABOUT<br><span class="hot">HOUSE FIRES.</span>', f: 0},
    {a: B.movies, b: B.real, html: 'IN MOVIES, YOU<br><span class="hot">SEE EVERYTHING.</span>', f: 0.12},
    {a: B.real, b: B.kills, html: 'IN REAL LIFE,<br>FIRE IS <span class="hot">DARK.</span>', f: 0.12},
    {a: B.kills, b: B.eye, html: 'SMOKE KILLS<br>MORE THAN <span class="hot">FLAMES.</span>', f: 0.12},
    {a: B.eye, b: B.two, html: 'HOT UP HIGH.<br><span class="hot">COOLER LOW.</span>', f: 0.12},
    {a: B.two, b: B.steps, html: 'YOU MAY HAVE<br><span class="hot">2 MINUTES.</span>', f: 0.12},
    {a: B.steps, b: B.out - 0.05, html: '1. GET <span class="hot">LOW.</span>', f: 0.12},
    {a: B.out - 0.05, b: B.close - 0.05, html: '2. GET <span class="hot">OUT.</span>', f: 0.12},
    {a: B.close - 0.05, b: B.stay, html: '3. CLOSE THE<br><span class="hot">DOORS.</span>', f: 0.12},
    {a: B.stay, b: TL.duration + 1, html: 'ONCE YOU\u2019RE OUT,<br><span class="hot">STAY OUT.</span>', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };

  const render = (t) => {
    const c = CAM(t).slice();
    c[1] += 0.55;
    c[4] += 0.75;
    camera.position.set(c[0], c[1], c[2]);
    camera.lookAt(c[3], c[4], c[5]);
    camera.fov = c[6];
    camera.updateProjectionMatrix();
    const myth = t < B.real;

    // light: bright movie set vs a dark, smoky house
    const dark = myth ? 0 : sm(t, B.real + 0.4, 3);
    hemi.intensity = lerp(1.25, 0.55, dark);
    sun.intensity = lerp(0.9, 0.35, dark);
    fireLight.intensity = 1.6 + 0.6 * Math.sin(t * 13) * Math.sin(t * 7);
    flames.forEach((m) => {
      const {x, z, i} = m.userData;
      m.visible = !myth;
      const f = 0.75 + 0.35 * Math.sin(t * (9 + i) + i) * Math.sin(t * 5.3 + i * 2);
      m.scale.set(1, f, 1);
      m.position.set(x, 0.35 * f + 0.1, z);
    });
    mythFlames.forEach((m) => {
      const {x, z, i} = m.userData;
      m.visible = myth;
      const f = 0.8 + 0.3 * Math.sin(t * (8 + i) + i);
      m.scale.set(1, f, 1);
      m.position.set(x, 0.45 * f, z);
    });
    const sb = smokeB(t);
    smoke.visible = !myth;
    smoke.scale.y = Math.max(0.001, H - sb);
    heatBar.visible = t >= B.eye && t < B.two;
    heatBar.material.opacity = inOut(t, B.eye, B.two, 0.2);

    // door: opens as he reaches it, closes behind him
    const open = sm(t, B.out + 0.1, 0.25) * (1 - sm(t, B.close, 0.35));
    door.rotation.y = -1.6 * open;

    // the hero
    let hx = -1.9, hy = 0, rz = 0, s;
    if (myth) {
      const k = sm(t, B.walks, 2.4);
      hx = lerp(-1.9, 1.9, k);
      s = {expr: 'smug', armL: [20, 10], armR: [20, 10], walk: k > 0 && k < 1 ? t * 3 : 0, lookX: 0.4};
    } else if (t < B.low) {
      hx = 0.4;
      const coughing = t > B.smoke;
      s = {expr: coughing ? 'worried' : 'shock', armL: coughing ? [120, 160] : [60, 40], armR: [60, 40], sweat: coughing, lookX: -0.7, lean: coughing ? 8 * Math.sin(t * 7) : 0};
    } else if (t < CRAWL_B) {
      const k = clamp01((t - CRAWL_A) / (CRAWL_B - CRAWL_A));
      rz = -Math.PI / 2;
      hx = lerp(-0.6, 2.4, k);
      hy = 0.32;
      s = {expr: 'worried', armL: [165 + 12 * Math.sin(t * 14), 175], armR: [165 - 12 * Math.sin(t * 14), 175]};
    } else {
      hx = lerp(3.4, 3.9, sm(t, CRAWL_B, 0.6));
      s = {expr: t > B.stay ? 'neutral' : 'worried', armL: t > B.stay ? [60, 40] : [20, 10], armR: [20, 10], lookX: -0.8};
    }
    hero.ch.mesh.position.set(hx, hy, -0.1);
    hero.ch.mesh.rotation.set(0, 0, rz);
    hero.set(s);
    const outside = t >= B.close - 0.2;
    mom.ch.mesh.visible = kid.ch.mesh.visible = outside;
    mom.ch.mesh.position.set(4.7, 0, -0.4);
    kid.ch.mesh.position.set(4.35, 0, 0.1);
    mom.set({expr: 'worried', armL: [60, 40], armR: [20, 10], lookX: -0.8});
    kid.set({expr: 'sad', armL: [20, 10], armR: [20, 10], lookX: -0.8});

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
    timer.style.opacity = inOut(t, B.two, B.close, 0.2);
    timerBar.style.transform = `scaleX(${Math.max(0.03, 1 - smooth((t - B.two) / (B.close - B.two)))})`;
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
