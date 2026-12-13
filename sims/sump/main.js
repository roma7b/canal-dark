import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl, solid, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "Millions of American basements have a hole in the floor." Series #6 (hidden thing in the house):
// a house in cutaway in the rain, groundwater rising, drain tile into the sump pit, float switch,
// pump pushing water outside, the storm cutting the power, the battery backup. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'sump', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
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
const HW = 3.25, FLOOR = -3.0, CUTZ = -1.2;
const PIT = {x: 2.0, z: -1.2, r: 0.45, top: FLOOR, bot: FLOOR - 0.95};

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const SKY = new THREE.Color('#7f93a6'), FLASH = new THREE.Color('#e8eef6');
  scene.background = SKY.clone();
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  const hemi = new THREE.HemisphereLight('#ffffff', '#6a6a6a', 1.1);
  const sun = new THREE.DirectionalLight('#ffffff', 1.2);
  sun.position.set(3, 8, 6);
  scene.add(hemi, sun);

  // ground and soil, cut at z = CUTZ through the sump pit
  const SOIL = '#7a5a3a', CONC = '#a9a59c';
  const soil = (x0, x1, y0, y1, z0, z1, col = SOIL) => scene.add(at(box(x1 - x0, y1 - y0, z1 - z0, col, 0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  soil(-9, -HW, -14, 0, -8, CUTZ);
  soil(HW, 9, -14, 0, -8, CUTZ);
  // under the slab, leaving a hole for the back half of the pit
  soil(-HW, HW, -14, PIT.bot, -8, CUTZ);
  soil(-HW, PIT.x - PIT.r, PIT.bot, FLOOR - 0.15, -8, CUTZ);
  soil(PIT.x + PIT.r, HW, PIT.bot, FLOOR - 0.15, -8, CUTZ);
  soil(PIT.x - PIT.r, PIT.x + PIT.r, PIT.bot, FLOOR - 0.15, -8, PIT.z - PIT.r);
  soil(-HW, HW, FLOOR - 0.15, 0, -8, -2.9);
  for (const [x0, x1] of [[-9, -HW], [HW, 9]]) scene.add(at(box(x1 - x0, 0.12, 8 + CUTZ + 0.5, '#5f9a48', 0), (x0 + x1) / 2, 0.06, (-8 + CUTZ + 0.5) / 2));
  // basement: walls, floor; the house above
  const slab = (x0, x1, z0, z1) => scene.add(at(box(x1 - x0, 0.15, z1 - z0, CONC, 0.01), (x0 + x1) / 2, FLOOR - 0.075, (z0 + z1) / 2));
  slab(-HW, PIT.x - PIT.r, -2.9, CUTZ);
  slab(PIT.x + PIT.r, HW, -2.9, CUTZ);
  slab(PIT.x - PIT.r, PIT.x + PIT.r, -2.9, PIT.z - PIT.r);
  scene.add(at(box(0.15, -FLOOR, 1.7, CONC, 0.01), -HW + 0.075, FLOOR / 2, -2.05));
  scene.add(at(box(0.15, -FLOOR, 1.7, CONC, 0.01), HW - 0.075, FLOOR / 2, -2.05));
  scene.add(at(box(2 * HW, -FLOOR, 0.15, CONC, 0.01), 0, FLOOR / 2, -2.9));
  scene.add(at(box(2 * HW, 0.18, 1.8, '#8a5a34', 0.012), 0, 0.09, -2.0));
  scene.add(at(box(2 * HW, 2.6, 0.12, '#f4e3c1', 0.015), 0, 1.3, -2.9));
  for (const s of [-1, 1]) scene.add(at(box(0.12, 2.6, 1.8, '#f4e3c1', 0.015), s * (HW - 0.06), 1.3, -2.0));
  const roof = solid(new THREE.CylinderGeometry(HW + 0.4, HW + 0.4, 1.9, 3, 1), '#8a4b3a', 0.03);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.scale.set(1, 1, 0.42);
  scene.add(at(roof, 0, 3.55, -2.0));
  scene.add(at(box(1.6, 0.45, 0.6, '#3557a6', 0.015), -1.2, 0.45, -2.4));
  const lampGlow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshBasicMaterial({color: '#ffe7a0', toneMapped: false}));
  scene.add(at(cyl(0.03, 0.03, 1.2, '#3a3a44', 8, 0.008), 0.6, 0.7, -2.5), at(lampGlow, 0.6, 1.35, -2.5));
  const winGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.8), new THREE.MeshBasicMaterial({color: '#ffe7a0', toneMapped: false}));
  scene.add(at(winGlow, 1.8, 1.5, -2.83));
  const houseLight = new THREE.PointLight('#ffd27a', 1.2, 6, 1.4);
  houseLight.position.set(0.5, 1.6, -1.6);
  scene.add(houseLight);
  for (const [tx, tz] of [[-6, -5], [6.5, -5]]) scene.add(at(tree(3.4), tx, 0, tz));

  // sump pit, pump, float, discharge pipe, drain tile, battery backup
  const liner = new THREE.Mesh(new THREE.CylinderGeometry(PIT.r, PIT.r, PIT.top - PIT.bot - 0.15, 24, 1, true, Math.PI / 2, Math.PI), new THREE.MeshToonMaterial({color: '#4a4f5c', side: THREE.DoubleSide}));
  scene.add(at(liner, PIT.x, (PIT.top - 0.15 + PIT.bot) / 2, PIT.z));
  scene.add(at(box(2 * PIT.r, 0.04, PIT.r, '#4a4f5c', 0.004), PIT.x, PIT.bot + 0.02, PIT.z - PIT.r / 2));
  const pitWater = new THREE.Mesh(new THREE.BoxGeometry(2 * PIT.r - 0.04, 1, PIT.r - 0.02), new THREE.MeshBasicMaterial({color: '#3fa3d8', transparent: true, opacity: 0.75, toneMapped: false}));
  pitWater.geometry.translate(0, 0.5, 0);
  scene.add(pitWater);
  const pump = at(box(0.32, 0.36, 0.32, '#2f6b4f', 0.012), PIT.x - 0.05, PIT.bot + 0.18, PIT.z);
  scene.add(pump);
  const float = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshToonMaterial({color: '#f2b134'}));
  scene.add(float);
  const PIPE = '#e9e4dc';
  const pipe = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const m = cyl(0.06, 0.06, len, PIPE, 10, 0.008);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, PIT.z);
    m.rotation.z = Math.atan2(x1 - x0, y1 - y0) * -1;
    scene.add(m);
  };
  const PATH = [[PIT.x + 0.12, PIT.bot + 0.36], [PIT.x + 0.12, -1.2], [HW + 0.6, -1.2], [HW + 0.6, 0.25], [HW + 1.4, 0.25]];
  for (let i = 0; i < PATH.length - 1; i++) pipe(PATH[i][0], PATH[i][1], PATH[i + 1][0], PATH[i + 1][1]);
  // drain tile along both footings (seen end-on) and the inlet under the slab
  const tiles = [-1, 1].map((s) => {
    const m = cyl(0.13, 0.13, 1.7, '#3a3f48', 14, 0.01);
    m.rotation.x = Math.PI / 2;
    scene.add(at(m, s * (HW + 0.25), FLOOR - 0.05, -2.05));
    return m;
  });
  pipe(HW + 0.25, FLOOR - 0.1, PIT.x + PIT.r, FLOOR - 0.45);
  const battery = new THREE.Group();
  const batInner = new THREE.Group();
  battery.add(batInner);
  batInner.add(at(box(0.36, 0.26, 0.24, '#26242e', 0.01), 0, 0.13, 0));
  const batLed = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({color: '#3a3a3a', toneMapped: false}));
  batInner.add(at(batLed, 0.1, 0.27, 0.1));
  battery.position.set(PIT.x - 0.85, FLOOR, PIT.z - 0.3);
  scene.add(battery);
  const owner = createChar(THREE, 'dad20');
  scene.add(owner.mesh);
  let lastO = '';

  // groundwater (translucent), rain, water particles in pipes
  const gwMat = new THREE.MeshBasicMaterial({color: '#2f86e0', transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false});
  // the water table rises everywhere; under the house it stops at the slab, and the pit keeps its own water
  const gw = [[-9, -HW, 9], [HW, 9, 9], [-HW, PIT.x - PIT.r, FLOOR - 0.15], [PIT.x + PIT.r, HW, FLOOR - 0.15], [PIT.x - PIT.r, PIT.x + PIT.r, PIT.bot]].map(([x0, x1, cap]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1, 0.04), gwMat);
    m.geometry.translate(0, 0.5, 0);
    m.position.set((x0 + x1) / 2, -14, CUTZ + 0.03);
    m.renderOrder = 4;
    m.userData.cap = cap;
    scene.add(m);
    return m;
  });
  const NR = 220;
  const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.015, 0.4, 0.015), new THREE.MeshBasicMaterial({color: '#dfe8f0', transparent: true, opacity: 0.6, toneMapped: false}), NR);
  const NW = 90;
  const flow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({color: '#6fc3f0', toneMapped: false}), NW);
  rain.frustumCulled = flow.frustumCulled = false;
  scene.add(rain, flow);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  const along = (pts, u) => {
    const seg = [];
    let tot = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      seg.push(l);
      tot += l;
    }
    let d = u * tot;
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i]) return [lerp(pts[i][0], pts[i + 1][0], d / seg[i]), lerp(pts[i][1], pts[i + 1][1], d / seg[i])];
      d -= seg[i];
    }
    return pts[pts.length - 1];
  };

  // levels over time
  const gwLevel = (t) => lerp(-5.6, FLOOR + 0.2, smooth((t - B.rain) / 3.5));
  const pumpOn = (t) => (t > B.float && t < B.power) || t > B.battery + 0.4;
  const pitLevel = (t) => {
    const fill = smooth((t - B.pipes) / 3.0) * 0.75;
    const drain1 = smooth((t - B.float - 0.2) / 1.6) * 0.6;
    const refill = smooth((t - B.power) / 1.4) * 0.6;
    const drain2 = smooth((t - B.battery - 0.4) / 1.4) * 0.6;
    return PIT.bot + 0.1 + Math.max(0.05, fill - drain1 + refill - drain2);
  };

  const CAM = camPath([
    [0, 2.3, -2.0, 4.9, 1.6, -3.3, CUTZ, 52],
    [B.pit - 0.2, 2.3, -2.1, 4.6, 1.7, -3.35, CUTZ, 52],
    [B.pit + 0.6, 2.7, -2.3, 3.8, PIT.x, -3.3, CUTZ, 50],
    [B.rain - 0.1, 2.6, -2.4, 3.6, PIT.x, -3.3, CUTZ, 50],
    [B.rain + 0.7, 0.8, 0.0, 11.5, 0.4, -1.8, CUTZ, 54],
    [B.pipes - 0.1, 0.8, -0.2, 11.0, 0.4, -2.0, CUTZ, 54],
    [B.pipes + 0.7, 3.6, -2.2, 4.8, 2.9, -3.2, CUTZ, 50],
    [B.pump - 0.1, 3.5, -2.3, 4.6, 2.8, -3.3, CUTZ, 50],
    [B.pump + 0.6, 2.7, -2.6, 3.6, PIT.x, -3.3, CUTZ, 50],
    [B.push - 0.3, 2.7, -2.6, 3.5, PIT.x, -3.35, CUTZ, 50],
    [B.push + 0.6, 3.6, -0.8, 6.4, 3.1, -1.4, CUTZ, 52],
    [B.storm - 0.1, 3.5, -0.8, 6.2, 3.1, -1.4, CUTZ, 52],
    [B.storm + 0.7, 1.0, 0.4, 10.8, 0.4, -0.6, CUTZ, 52],
    [B.battery - 0.1, 1.0, 0.3, 10.4, 0.4, -0.7, CUTZ, 52],
    [B.battery + 0.6, 2.1, -2.4, 3.8, PIT.x - 0.4, -3.2, CUTZ, 50],
    [B.ask - 0.1, 2.1, -2.4, 3.7, PIT.x - 0.4, -3.2, CUTZ, 50],
    [B.ask + 0.6, 0.6, -1.4, 6.0, 0.8, -2.2, CUTZ, 52],
    [TL.duration, 0.5, -1.5, 5.6, 0.8, -2.2, CUTZ, 52],
  ]);

  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<svg class="lines"></svg><div class="hook" id="h1"></div>`;
  app.appendChild(ov);
  const svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.pit + 0.7, b: B.rain - 0.1, html: 'SUMP PIT', anchor: [PIT.x - 0.3, PIT.top - 0.3, PIT.z + 0.45], box: [80, 760]},
    {a: B.rain + 1.4, b: B.pipes - 0.1, html: 'GROUNDWATER<small>rising after the rain</small>', anchor: [-2.2, -5.0, CUTZ], box: [470, 1420]},
    {a: B.pipes + 0.8, b: B.pump - 0.1, html: 'DRAIN PIPES<small>around the foundation</small>', anchor: [HW + 0.25, FLOOR - 0.05, CUTZ], box: [80, 680]},
    {a: B.float, b: B.push - 0.35, html: 'FLOAT SWITCH', anchor: [PIT.x - 0.25, PIT.bot + 0.6, PIT.z + 0.1], box: [80, 760]},
    {a: B.push + 0.7, b: B.storm - 0.1, html: 'PUSHED OUTSIDE', anchor: [HW + 1.35, 0.3, PIT.z], box: [80, 560]},
    {a: B.battery + 0.7, b: B.ask - 0.1, html: 'BATTERY BACKUP', anchor: [PIT.x - 0.85, FLOOR + 0.3, PIT.z - 0.3], box: [80, 700]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const HOOKS = [
    {a: 0, b: B.pit - 0.05, html: 'THIS HOLE IS IN<br>MILLIONS OF <span class="hot">BASEMENTS.</span>', f: 0},
    {a: B.pit + 0.05, b: B.rain - 0.05, html: 'IT’S THERE<br><span class="hot">ON PURPOSE.</span>', f: 0.12},
    {a: B.storm + 0.05, b: B.battery - 0.05, html: 'THE CATCH:<br>THE STORM CUTS<br>THE <span class="hot">POWER.</span>', f: 0.12},
    {a: B.ask, b: TL.duration + 1, html: 'DOES YOUR HOUSE<br>HAVE <span class="hot">ONE?</span>', f: 0.12},
  ];
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };

  const render = (t) => {
    const c = CAM(t);
    camera.position.set(c[1], c[2], c[3]);
    camera.lookAt(c[4], c[5], c[6]);
    camera.fov = c[7];
    camera.updateProjectionMatrix();
    // storm light: lightning flashes after "storm"; house power off from "power"
    const flash = t > B.storm ? Math.max(0, Math.sin(t * 3.1) ** 40, Math.sin(t * 2.3 + 1) ** 60) : 0;
    scene.background.copy(SKY).lerp(FLASH, flash);
    hemi.intensity = 1.1 + flash * 0.8;
    const powerOff = t > B.power;
    lampGlow.material.color.set(powerOff ? '#5a5a62' : '#ffe7a0');
    winGlow.material.color.set(powerOff ? '#3a4150' : '#ffe7a0');
    houseLight.intensity = powerOff ? 0 : 1.2;
    const onBattery = t > B.battery + 0.4;
    batInner.scale.setScalar(Math.max(0.001, pop(t, B.battery, 0.35)));
    batLed.material.color.set(onBattery ? '#5dff7a' : '#3a3a3a');
    // water
    const gl = gwLevel(t);
    gw.forEach((m) => m.scale.set(1, Math.max(0.01, Math.min(gl, m.userData.cap) + 14), 1));
    const pl = pitLevel(t);
    pitWater.position.set(PIT.x, PIT.bot + 0.02, PIT.z - PIT.r / 2);
    pitWater.scale.set(1, Math.max(0.01, pl - PIT.bot - 0.02), 1);
    float.position.set(PIT.x - 0.25, Math.max(PIT.bot + 0.45, pl), PIT.z + 0.1);
    const on = pumpOn(t) && pl > PIT.bot + 0.2;
    pump.position.x = PIT.x - 0.05 + (on ? Math.sin(t * 60) * 0.008 : 0);
    let n = 0;
    if (on) {
      for (let i = 0; i < 60; i++) {
        const u = ((t * 0.6 + i / 60) % 1);
        const [x, y] = along(PATH, u);
        P.set(x, y, PIT.z + 0.08);
        M4.compose(P, Q, S);
        flow.setMatrixAt(n++, M4);
      }
    }
    if (t > B.pipes && gl > FLOOR - 0.6) {
      for (let i = 0; i < 25; i++) {
        const u = ((t * 0.5 + i / 25) % 1);
        P.set(lerp(HW + 0.25, PIT.x + PIT.r, u), lerp(FLOOR - 0.1, FLOOR - 0.45, u), PIT.z + 0.08);
        M4.compose(P, Q, S);
        flow.setMatrixAt(n++, M4);
      }
    }
    flow.count = n;
    flow.instanceMatrix.needsUpdate = true;
    n = 0;
    for (let i = 0; i < NR; i++) {
      const life = 0.6, a = ((t + hash(i) * life) % life) / life;
      const x = -8 + hash(i * 2.3) * 16, inHouse = Math.abs(x) < HW + 0.7;
      P.set(x, inHouse ? 9 - a * 4.4 : 7 - a * 7.2, -6 + hash(i * 3.7) * 6.5);
      M4.compose(P, Q, S);
      rain.setMatrixAt(n++, M4);
    }
    rain.count = n;
    rain.instanceMatrix.needsUpdate = true;
    // the homeowner in the basement, worried during the outage, relieved at the end
    owner.mesh.scale.setScalar(0.85);
    owner.mesh.position.set(0.4, FLOOR, -1.7);
    owner.mesh.rotation.y = Math.atan2(camera.position.x - 0.4, camera.position.z + 1.7);
    const s = {expr: t > B.power && t < B.battery + 0.5 ? 'worried' : t > B.battery + 0.5 ? 'grin' : 'neutral', armL: [20, 10], armR: t > B.power && t < B.battery ? [100, 120] : [20, 10], lookX: 0.6};
    const k = JSON.stringify(s);
    if (k !== lastO) {
      lastO = k;
      owner.draw(s);
    }

    renderer.render(scene, camera);
    if (cfg.clean) return {};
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
