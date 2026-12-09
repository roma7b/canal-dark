import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, hash, lerp, prog, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, ball, blobShadow, box, cyl, solid, toon, tree} from '../loteria/world.js';
import TL from './timeline.json';

// "In movies, this explodes. In real life, it doesn't." A dry-barrel fire hydrant in cutaway:
// the top breaks off at the flange on purpose, the main valve sits several feet down below the
// frost line and water pressure holds it shut; NFPA 291 cap colours; warm-climate wet barrels
// can spray. No narration: everything reads from the picture and short labels. render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'hydrant', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));

const SHOTS = [
  {id: 'myth', start: 0, end: B.real},
  {id: 'real', start: B.real, end: B.cut},
  {id: 'cut', start: B.cut, end: B.rewind},
  {id: 'open', start: B.rewind, end: B.colors},
  {id: 'colors', start: B.colors, end: B.warm},
  {id: 'warm', start: B.warm, end: TL.duration},
];

/** keys: [t, px, py, pz, tx, ty, tz, fov] */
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

const YELLOW = '#f2c230', INKC = '#1d1b2e', WATER = '#5fb6ef';
const CAPS = [
  {col: '#8fd3ff', name: 'LIGHT BLUE', flow: '1,500+ GPM'},
  {col: '#3fae5a', name: 'GREEN', flow: '1,000–1,499'},
  {col: '#f28a2e', name: 'ORANGE', flow: '500–999'},
  {col: '#d93b30', name: 'RED', flow: 'UNDER 500'},
];
const HX = 0, HZ = 0.25; // the hero hydrant on the sidewalk, next to the curb
const SOIL_TOP = -0.06, SOIL_BOT = -2.6, CUT = 0.9, FROST = -1.15, VALVE_Y = -1.64;

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const SKY = new THREE.Color('#a9dcf5'), SKY_WARM = new THREE.Color('#ffd49a');
  scene.background = SKY.clone();
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7a6a', 1.25));
  const sun = new THREE.DirectionalLight('#ffffff', 1.7);
  sun.position.set(4, 7, 6);
  scene.add(sun);

  // ------------------------------------------------------------ hydrant parts
  const makeHydrant = (capCol = YELLOW, {underground = false, wet = false} = {}) => {
    const g = new THREE.Group();
    const top = new THREE.Group(); // everything above the breakaway flange
    top.add(at(cyl(0.17, 0.18, 0.5, YELLOW, 18, 0.012), 0, 0.25, 0));
    const bonnet = solid(new THREE.SphereGeometry(0.19, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), capCol, 0.012);
    top.add(at(bonnet, 0, 0.5, 0));
    top.add(at(cyl(0.2, 0.2, 0.04, capCol, 18, 0.01), 0, 0.5, 0));
    top.add(at(cyl(0.05, 0.05, 0.07, '#7a6a3a', 5, 0.01), 0, 0.71, 0)); // pentagon operating nut
    const caps = [bonnet];
    const sideL = cyl(0.07, 0.07, 0.14, capCol, 14, 0.01);
    sideL.rotation.z = Math.PI / 2;
    top.add(at(sideL, -0.22, 0.36, 0));
    const sideR = cyl(0.07, 0.07, 0.14, capCol, 14, 0.01);
    sideR.rotation.z = Math.PI / 2;
    top.add(at(sideR, 0.22, 0.36, 0));
    const pump = cyl(0.1, 0.1, 0.12, capCol, 16, 0.01);
    pump.rotation.x = Math.PI / 2;
    top.add(at(pump, 0, 0.3, 0.2));
    caps.push(sideL, sideR, pump);
    if (wet) {
      const extra = cyl(0.07, 0.07, 0.14, capCol, 14, 0.01);
      extra.rotation.x = Math.PI / 2;
      top.add(at(extra, 0, 0.42, -0.19));
      caps.push(extra);
    }
    top.position.y = 0.06;
    g.add(top);
    const flange = solid(new THREE.TorusGeometry(0.185, 0.03, 8, 24), '#6b6458', 0.01);
    flange.rotation.x = Math.PI / 2;
    g.add(at(flange, 0, 0.055, 0));
    const parts = {g, top, caps, sideR, flange};
    if (underground) {
      const glass = new THREE.MeshToonMaterial({color: '#e8d58a', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide});
      const lowH = 0.06 - VALVE_Y;
      g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, lowH, 20, 1, true), glass), 0, (0.06 + VALVE_Y) / 2, 0));
      const ringA = solid(new THREE.TorusGeometry(0.15, 0.012, 6, 24), '#8a7a3a', 0);
      ringA.rotation.x = Math.PI / 2;
      g.add(at(ringA, 0, VALVE_Y + 0.03, 0));
      parts.stem = at(cyl(0.022, 0.022, 0.05 - VALVE_Y, '#3a3a44', 8, 0.008), 0, (0.05 + VALVE_Y) / 2, 0);
      g.add(parts.stem);
      parts.stemTop = at(cyl(0.022, 0.022, 0.62, '#3a3a44', 8, 0.008), 0, 0.33, 0);
      top.add(parts.stemTop);
      parts.valve = at(cyl(0.13, 0.13, 0.05, '#7a2a2a', 20, 0.01), 0, VALVE_Y - 0.03, 0);
      g.add(parts.valve);
      // shoe (elbow) and riser down to the main
      g.add(at(box(0.36, 0.2, 0.36, '#5d5a55', 0.012), 0, VALVE_Y - 0.17, 0));
      g.add(at(cyl(0.12, 0.12, 0.18, '#5d5a55', 14, 0.01), 0, VALVE_Y - 0.33, 0));
      // water held below the valve, and the column that rises when it opens
      const wmat = new THREE.MeshBasicMaterial({color: WATER, transparent: true, opacity: 0.85, toneMapped: false});
      parts.water = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1, 18), wmat);
      parts.water.geometry.translate(0, 0.5, 0);
      g.add(parts.water);
      // pressure arrows under the valve
      parts.arrows = [];
      for (const dx of [-0.07, 0.07]) {
        const a = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 10), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}));
        a.position.set(dx, VALVE_Y - 0.15, 0.2);
        g.add(a);
        parts.arrows.push(a);
      }
    }
    return parts;
  };

  // ------------------------------------------------------------- street set
  const street = new THREE.Group();
  scene.add(street);
  street.add(at(box(14, 0.06, 6.55, '#d9d4c8', 0), 0, -0.03, -2.725)); // sidewalk z -6..0.55
  street.add(at(box(14, 0.14, 0.12, '#c8c2b4', 0.01), 0, -0.05, 0.61)); // curb
  street.add(at(box(14, 0.06, 0.25, '#4a4d57', 0), 0, -0.09, 0.795)); // road strip up to the cut
  const roadFront = at(box(14, 0.06, 5.1, '#4a4d57', 0), 0, -0.09, 3.45);
  street.add(roadFront);
  const stripe = at(box(14, 0.005, 0.08, '#f2e6b0', 0), 0, -0.058, 2.6);
  street.add(stripe);
  // a lawn and a few houses behind the sidewalk
  street.add(at(box(14, 0.05, 3.2, '#8cc56a', 0), 0, 0.01, -4.3));
  const houseCols = ['#f4e3c1', '#c9dbe8', '#efc9b6', '#dfe8c9'];
  for (let i = 0; i < 4; i++) {
    const hx = -4.8 + i * 3.2;
    street.add(at(box(2.4, 1.7, 1.6, houseCols[i], 0.03), hx, 0.85, -5.3));
    const roof = solid(new THREE.CylinderGeometry(1.35, 1.35, 1.8, 3, 1), '#8a4b3a', 0.03);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.scale.set(1, 1, 0.55);
    street.add(at(roof, hx, 2.05, -5.3));
    street.add(at(box(0.45, 0.8, 0.05, '#7a4a2a', 0.02), hx, 0.4, -4.48));
  }
  for (const tx of [-2.6, 3.4]) street.add(at(tree(1.8), tx, 0, -3.6));
  // soil block with a notch around the hydrant, front faces at z = CUT
  const soilTex = canvasTex(64, 512, (c, w, h) => {
    const yv = (y) => h * (1 - (y - SOIL_BOT) / (SOIL_TOP - SOIL_BOT));
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#6b4a2e');
    gr.addColorStop(0.12, '#7d5a38');
    gr.addColorStop(1, '#a07a52');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(40,25,10,0.25)';
    for (let i = 0; i < 90; i++) c.fillRect(hash(i) * w, hash(i + 99) * h, 3, 2);
    c.fillStyle = '#5a3c22';
    c.fillRect(0, 0, w, yv(-0.35));
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (let x = 0; x < w; x += 16) c.fillRect(x, yv(FROST) - 2, 9, 4);
  });
  const soilMat = new THREE.MeshToonMaterial({map: soilTex, color: '#ffffff'});
  const soilBox = (x0, x1, z0, z1) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, SOIL_TOP - SOIL_BOT, z1 - z0), soilMat);
    m.position.set((x0 + x1) / 2, (SOIL_TOP + SOIL_BOT) / 2, (z0 + z1) / 2);
    street.add(m);
  };
  soilBox(-7, -0.7, -6, CUT);
  soilBox(0.7, 7, -6, CUT);
  soilBox(-0.7, 0.7, -6, -0.45);
  // the water main, opened where it crosses the notch
  const main = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 1.4, 20, 1, true), new THREE.MeshToonMaterial({color: '#8a8f99', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false}));
  main.rotation.z = Math.PI / 2;
  street.add(at(main, HX, VALVE_Y - 0.6, HZ));
  const mainWater = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.4, 20), new THREE.MeshBasicMaterial({color: WATER, toneMapped: false}));
  mainWater.rotation.z = Math.PI / 2;
  street.add(at(mainWater, HX, VALVE_Y - 0.6, HZ));
  // glowing frost line overlay on the faces
  const frostMat = new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0, toneMapped: false});
  for (const [x0, x1, z] of [[-7, -0.7, CUT + 0.003], [0.7, 7, CUT + 0.003], [-0.7, 0.7, -0.447]]) {
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 0.035), frostMat);
    ln.position.set((x0 + x1) / 2, FROST, z);
    street.add(ln);
  }
  const hero = makeHydrant(YELLOW, {underground: true});
  hero.g.position.set(HX, 0, HZ);
  street.add(hero.g);
  const heroShadow = blobShadow(0.3);
  street.add(at(heroShadow, HX, 0.005, HZ));
  const flangeGlow = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 8, 28), new THREE.MeshBasicMaterial({color: '#ffb23f', transparent: true, opacity: 0, toneMapped: false}));
  flangeGlow.rotation.x = Math.PI / 2;
  street.add(at(flangeGlow, HX, 0.06, HZ));
  const valveGlow = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 8, 28), new THREE.MeshBasicMaterial({color: '#ffb23f', transparent: true, opacity: 0, toneMapped: false}));
  valveGlow.rotation.x = Math.PI / 2;
  street.add(at(valveGlow, HX, VALVE_Y - 0.03, HZ));
  // wrench on the operating nut, and the firefighter
  const wrench = new THREE.Group();
  wrench.add(at(box(0.5, 0.035, 0.05, '#c0392b', 0.008), -0.25, 0, 0));
  wrench.add(at(box(0.08, 0.06, 0.08, '#3a3a44', 0.008), 0, 0, 0));
  street.add(wrench);
  const fire = createChar(THREE, 'fire');
  const fireShadow = blobShadow(0.32);
  street.add(fire.mesh, fireShadow);
  fire.mesh.scale.setScalar(0.48);
  fire.mesh.position.set(HX - 0.72, 0, HZ + 0.05);
  fireShadow.position.set(HX - 0.72, 0.006, HZ + 0.05);
  let fireLast = '';
  const drawFire = (s) => {
    const k = JSON.stringify(s);
    if (k !== fireLast) {
      fireLast = k;
      fire.draw(s);
    }
  };

  // the car
  const car = new THREE.Group();
  car.add(at(box(3.0, 0.55, 1.3, '#d64545', 0.03), 0, 0.5, 0));
  car.add(at(box(1.6, 0.5, 1.16, '#d64545', 0.03), -0.15, 1.02, 0));
  car.add(at(box(1.62, 0.36, 1.18, '#bfe3f5', 0.02), -0.15, 1.04, 0));
  for (const [wx, wz] of [[-1.0, 0.62], [1.0, 0.62], [-1.0, -0.62], [1.0, -0.62]]) {
    const w = cyl(0.27, 0.27, 0.2, '#26242e', 16, 0.02);
    w.rotation.x = Math.PI / 2;
    car.add(at(w, wx, 0.27, wz));
  }
  for (const lz of [-0.42, 0.42]) car.add(at(box(0.04, 0.12, 0.22, '#fff6c8', 0.01), 1.51, 0.6, lz));
  car.scale.setScalar(0.8);
  scene.add(car);

  // ------------------------------------------------------------- colour lineup
  const COLX = 40;
  const lineup = new THREE.Group();
  scene.add(lineup);
  lineup.add(at(box(12, 9, 0.2, '#e9e1cf', 0), COLX, 1.5, -1.0));
  for (let i = 0; i < 13; i++) lineup.add(at(box(0.04, 9, 0.21, '#ddd3bf', 0), COLX - 6 + i, 1.5, -1.0));
  const ROWY = (i) => 2.5 - i * 0.86;
  const four = CAPS.map((c, i) => {
    const h = makeHydrant('#9a9a9a');
    h.g.position.set(COLX - 0.6, ROWY(i), 0);
    lineup.add(h.g, at(box(0.8, 0.08, 0.6, '#d9d4c8', 0.015), COLX - 0.6, ROWY(i) - 0.04, 0), at(blobShadow(0.3), COLX - 0.6, ROWY(i) + 0.005, 0));
    h.mats = h.caps.map((m) => m.material);
    return h;
  });
  const GREY = new THREE.Color('#9a9a9a');

  // ------------------------------------------------------------- warm climate
  const WX = 80;
  const warm = new THREE.Group();
  scene.add(warm);
  warm.add(at(box(14, 0.06, 6.55, '#e8dcc4', 0), WX, -0.03, -2.725));
  warm.add(at(box(14, 0.14, 0.12, '#d8ccb4', 0.01), WX, -0.05, 0.61));
  warm.add(at(box(14, 0.06, 6, '#555862', 0), WX, -0.09, 3.6));
  warm.add(at(box(14, 2.2, 0.3, '#f2b8a0', 0.03), WX, 1.1, -3.2));
  for (const px of [-2.2, 2.6]) {
    for (let k = 0; k < 7; k++) warm.add(at(cyl(0.12 - k * 0.008, 0.13 - k * 0.008, 0.5, '#9a7a52', 10, 0.015), WX + px + k * 0.04, 0.25 + k * 0.48, -2.4));
    for (let k = 0; k < 6; k++) {
      const leaf = box(1.2, 0.05, 0.28, '#3f9a4a', 0.015);
      leaf.rotation.y = (k / 6) * Math.PI * 2;
      leaf.rotation.z = -0.35;
      const a = (k / 6) * Math.PI * 2;
      warm.add(at(leaf, WX + px + 0.28 + Math.cos(a) * 0.5, 3.45, -2.4 - Math.sin(a) * 0.5));
    }
  }
  const wetH = makeHydrant(YELLOW, {wet: true});
  wetH.g.position.set(WX, 0, HZ);
  warm.add(wetH.g, at(blobShadow(0.3), WX, 0.005, HZ));

  // ------------------------------------------------------------- water particles
  const NP = 1400;
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshToonMaterial({color: '#bfe2ff', toneMapped: false}), NP);
  drops.frustumCulled = false;
  scene.add(drops);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  let nd = 0;
  const drop = (x, y, z, r) => {
    if (nd >= NP || y < 0.01) return;
    P.set(x, y, z);
    S.setScalar(r);
    M4.compose(P, Q, S);
    drops.setMatrixAt(nd++, M4);
  };
  /** Pure-time fountain: n particles cycling with lifetime `life`, born between t0 and t1. */
  const emit = (t, t0, t1, o, {n, life, v, spread, r = 0.05, seed = 0, g = -9.8}) => {
    for (let i = 0; i < n; i++) {
      const off = (i / n) * life;
      let a = t - t0 - off;
      if (a < 0) continue;
      a %= life;
      if (t - a > t1) continue;
      const h1 = hash(i * 3.1 + seed), h2 = hash(i * 7.7 + seed + 1), h3 = hash(i * 1.3 + seed + 2);
      const vx = v[0] + (h1 - 0.5) * spread, vy = v[1] * (0.85 + 0.3 * h2), vz = v[2] + (h3 - 0.5) * spread;
      drop(o[0] + vx * a, o[1] + vy * a + 0.5 * g * a * a, o[2] + vz * a, r * (0.7 + 0.6 * h2));
    }
  };
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 1, 14, 1, true), new THREE.MeshBasicMaterial({color: '#cfeaff', transparent: true, opacity: 0.6, toneMapped: false, side: THREE.DoubleSide}));
  column.geometry.translate(0, 0.5, 0);
  scene.add(column);

  // ------------------------------------------------------------- the falling top
  const TOP0 = {x: 0, y: 0.06, z: 0, rz: 0, rx: 0};
  const TOP1 = {x: 0.55, y: 0.17, z: -0.25, rz: -Math.PI / 2, rx: 0.3};
  const topPose = (t) => {
    // broken off on the hit, tumbles, lies on the sidewalk; flies back on the rewind
    let k;
    if (t < B.hit) k = 0;
    else if (t < B.rewind) k = clamp01((t - B.hit) / 0.5);
    else k = 1 - easeInOutCubic(clamp01((t - B.rewind) / 0.75));
    const hop = Math.sin(Math.PI * Math.min(1, k * 1.15)) * 0.35 * (t < B.rewind ? 1 : 0.6);
    return {x: lerp(TOP0.x, TOP1.x, k), y: lerp(TOP0.y, TOP1.y, k) + hop, z: lerp(TOP0.z, TOP1.z, k), rz: lerp(TOP0.rz, TOP1.rz, easeOutCubic(k)), rx: lerp(TOP0.rx, TOP1.rx, k)};
  };
  const carPose = (t) => {
    if (t < B.hit) {
      const k = easeOutCubic(prog(t, B.real - 0.2, B.hit, (x) => clamp01(x)));
      return {x: lerp(-5.0, -1.06, k), z: lerp(1.6, 0.95, k), yaw: 0.21};
    }
    const b = Math.sin(clamp01((t - B.hit) / 0.35) * Math.PI) * 0.12;
    return {x: -1.06 - b, z: 0.95 + b * 0.2, yaw: 0.21};
  };

  // ------------------------------------------------------------- cameras
  const CAMS = {
    myth: camPath([[0, 1.25, 0.55, 4.0, 0.0, 1.55, HZ, 52], [B.real, 1.15, 0.5, 3.7, 0.0, 1.6, HZ, 52]]),
    real: camPath([[B.real, 2.7, 1.2, 4.7, -0.5, 0.5, HZ + 0.2, 50], [B.hit, 2.3, 1.05, 4.0, -0.2, 0.42, HZ + 0.1, 50], [B.cut, 1.9, 1.0, 3.7, 0.0, 0.35, HZ, 50]]),
    cut: camPath([
      [B.cut, 1.9, 1.0, 3.7, 0.0, 0.35, HZ, 50],
      [B.flange + 0.2, 1.3, 0.55, 2.9, 0.0, 0.0, HZ, 50],
      [B.valve - 0.3, 1.2, -0.6, 3.6, 0.0, -0.95, HZ, 52],
      [B.pressure, 1.1, -0.85, 3.9, 0.0, -1.1, HZ, 54],
      [B.rewind, 1.2, -0.75, 4.2, 0.0, -0.95, HZ, 56],
    ]),
    open: camPath([[B.rewind, 1.2, -0.75, 4.2, 0.0, -0.95, HZ, 56], [B.open, 1.45, -0.45, 4.6, 0.05, -0.62, HZ, 58], [B.colors, 1.55, -0.35, 4.75, 0.15, -0.55, HZ, 58]]),
    colors: camPath([[B.colors, COLX + 0.35, 1.9, 6.3, COLX + 0.35, 1.88, 0, 46], [B.warm, COLX + 0.35, 1.9, 6.0, COLX + 0.35, 1.88, 0, 46]]),
    warm: camPath([[B.warm, WX + 2.4, 1.3, 5.2, WX - 0.6, 0.9, HZ + 0.2, 52], [B.spray, WX + 1.6, 0.7, 4.3, WX, 1.5, HZ, 52], [TL.duration, WX + 1.3, 0.6, 4.0, WX, 1.6, HZ, 52]]),
  };

  // ------------------------------------------------------------- overlay
  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="bars"></div><svg class="lines"></svg><div class="hook" id="h1"></div><div class="big" id="bg"></div><div class="tag" id="tg">◀◀ REWIND</div><div class="note" id="nt">NFPA 291 recommendation · rules vary by city</div>`;
  app.appendChild(ov);
  const bars = ov.querySelector('.bars'), svg = ov.querySelector('svg'), h1 = ov.querySelector('#h1'), bg = ov.querySelector('#bg'), tg = ov.querySelector('#tg'), nt = ov.querySelector('#nt');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    {a: B.flange, b: B.rewind, html: 'BREAKS HERE<small>on purpose</small>', anchor: [HX + 0.19, 0.06, HZ], box: [610, 470]},
    {a: B.empty, b: B.rewind, html: 'EMPTY<small>no water up here</small>', anchor: [HX - 0.12, -0.5, HZ + 0.1], box: [60, 640]},
    {a: B.valve, b: B.rewind, html: 'MAIN VALVE<small>several feet down</small>', anchor: [HX - 0.14, VALVE_Y - 0.02, HZ + 0.1], box: [60, 1040]},
    {a: B.frost, b: B.rewind, html: 'FROST LINE<small>it can’t freeze here</small>', anchor: [HX + 0.75, FROST, CUT], box: [600, 840]},
    {a: B.pressure, b: B.rewind, html: 'WATER PRESSURE<small>holds it shut</small>', anchor: [HX + 0.06, VALVE_Y - 0.15, HZ + 0.2], box: [560, 1230]},
  ];
  const lblEls = LBL.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = l.html;
    ov.appendChild(el);
    return el;
  });
  const colEls = CAPS.map((c) => {
    const el = document.createElement('div');
    el.className = 'col';
    el.innerHTML = `<b style="color:${c.col}">${c.name}</b><span>${c.flow}</span>`;
    ov.appendChild(el);
    return el;
  });
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };
  const HOOKS = [
    {a: 0, b: B.real - 0.05, html: 'IN MOVIES,<br>THIS <span class="hot">EXPLODES.</span>', f: 0},
    {a: B.real + 0.05, b: B.cut + 0.2, html: 'IN REAL LIFE,<br>IT <span class="hot">DOESN’T.</span>', f: 0.12},
    {a: B.warm + 0.1, b: B.spray - 0.05, html: 'WARM-CLIMATE<br>CITIES?', f: 0.12},
    {a: B.spray, b: TL.duration + 1, html: 'THOSE CAN<br><span class="hot">SPRAY.</span>', f: 0.12},
  ];
  const BIGS = [
    {a: B.open + 0.1, b: B.colors - 0.1, html: 'WATER ONLY COMES UP<br>WHEN THEY <span class="hot">OPEN IT</span>'},
    {a: B.colors + 0.1, b: B.warm - 0.1, html: 'THE CAP COLOR<br>= HOW MUCH WATER'},
  ];

  const shotAt = (t) => SHOTS.find((s) => t >= s.start && t < s.end) || SHOTS[SHOTS.length - 1];

  const render = (t) => {
    const sh = shotAt(t).id;
    const c = CAMS[sh](t);
    const hx = Math.sin(t * 0.9) * 0.012, hy = Math.sin(t * 1.3 + 1) * 0.01;
    camera.position.set(c[1] + hx, c[2] + hy, c[3]);
    camera.lookAt(c[4], c[5], c[6]);
    camera.fov = c[7];
    camera.updateProjectionMatrix();
    street.visible = ['myth', 'real', 'cut', 'open'].includes(sh);
    lineup.visible = sh === 'colors';
    warm.visible = sh === 'warm';
    scene.background.copy(sh === 'warm' ? SKY_WARM : SKY);
    const under = sh === 'cut' || sh === 'open';
    roadFront.visible = stripe.visible = !under;

    // hero hydrant: top off in the myth, knocked off in the real shot, back on after the rewind
    const tp = sh === 'myth' ? {x: 0.42, y: 2.05 + 0.12 * t, z: 0, rz: -0.9 - 2.4 * t, rx: 0.3} : topPose(t);
    hero.top.visible = !!tp;
    if (tp) {
      hero.top.position.set(tp.x, tp.y, tp.z);
      hero.top.rotation.set(tp.rx, 0, tp.rz);
    }
    hero.sideR.visible = !(t > B.capoff && sh === 'open');
    const opening = prog(t, B.open, B.open + 0.8, (x) => clamp01(x));
    const drop = 0.1 * opening;
    hero.stem.position.y = (0.05 + VALVE_Y) / 2 - drop;
    hero.stemTop.position.y = 0.33 - drop;
    hero.valve.position.y = VALVE_Y - 0.03 - drop;
    const rise = sh === 'open' ? prog(t, B.open + 0.4, B.water, (x) => clamp01(x)) : 0;
    const wTop = lerp(VALVE_Y - 0.05, 0.56, rise);
    hero.water.position.y = VALVE_Y - 0.45;
    hero.water.scale.set(1, Math.max(0.01, wTop - (VALVE_Y - 0.45)), 1);
    // below the closed valve only the shoe holds water; once open it fills the barrel
    if (rise <= 0) hero.water.scale.y = 0.42;
    hero.arrows.forEach((a, i) => {
      const k = sh === 'cut' ? pop(t, B.pressure + i * 0.08) : 0;
      a.scale.setScalar(Math.max(0.001, k));
      a.position.y = VALVE_Y - 0.17 + Math.sin(t * 6 + i) * 0.015;
    });
    flangeGlow.material.opacity = sh === 'cut' ? inOut(t, B.flange, B.rewind, 0.2) * (0.6 + 0.4 * Math.sin(t * 8)) : 0;
    valveGlow.material.opacity = sh === 'cut' ? inOut(t, B.valve, B.rewind, 0.2) * (0.6 + 0.4 * Math.sin(t * 8)) : 0;
    valveGlow.position.y = VALVE_Y - 0.03 - drop;
    frostMat.opacity = sh === 'cut' ? inOut(t, B.frost, B.rewind, 0.2) * (0.55 + 0.45 * Math.sin(t * 7)) : 0;

    // firefighter and wrench (open shot)
    const ffOn = sh === 'open' && t > B.rewind + 0.55;
    fire.mesh.visible = fireShadow.visible = ffOn;
    wrench.visible = ffOn && t > B.capoff + 0.1;
    if (ffOn) {
      const turning = t > B.open - 0.1 && t < B.open + 0.9;
      drawFire({expr: t > B.water ? 'grin' : 'serious', armL: [turning ? 70 + 30 * Math.sin(t * 9) : 60, 120], armR: [turning ? 80 + 30 * Math.sin(t * 9 + 1) : 70, 130], lookX: 0.6});
      fire.mesh.rotation.y = Math.atan2(camera.position.x - fire.mesh.position.x, camera.position.z - fire.mesh.position.z);
      wrench.position.set(HX, 0.77, HZ);
      wrench.rotation.y = turning ? Math.sin((t - B.open) * 7) * 0.5 : 0;
    }

    // car
    car.visible = sh === 'real' || sh === 'warm';
    if (sh === 'real') {
      const cp = carPose(t);
      car.position.set(cp.x, -0.06, cp.z);
      car.rotation.y = cp.yaw;
    } else if (sh === 'warm') {
      const k = easeOutCubic(prog(t, B.warm, B.hit2, (x) => clamp01(x)));
      const b = t > B.hit2 ? Math.sin(clamp01((t - B.hit2) / 0.35) * Math.PI) * 0.12 : 0;
      car.position.set(lerp(WX - 5.0, WX - 1.06, k) - b, -0.06, lerp(1.6, 0.95, k));
      car.rotation.y = 0.21;
    }
    // the warm hydrant loses its top too
    const wk = t > B.hit2 ? clamp01((t - B.hit2) / 0.5) : 0;
    wetH.top.position.set(lerp(0, 0.6, wk), 0.06 + Math.sin(Math.PI * Math.min(1, wk * 1.15)) * 0.35 + lerp(0, 0.11, wk), lerp(0, -0.3, wk));
    wetH.top.rotation.set(0.3 * wk, 0, -Math.PI / 2 * easeOutCubic(wk));

    // colour lineup
    four.forEach((h, i) => {
      const k = smooth((t - [B.c1, B.c2, B.c3, B.c4][i]) / 0.25);
      const col = GREY.clone().lerp(new THREE.Color(CAPS[i].col), k);
      h.mats.forEach((m) => m.color.copy(col));
      const s = 1 + 0.12 * Math.sin(Math.PI * clamp01((t - [B.c1, B.c2, B.c3, B.c4][i]) / 0.35));
      h.g.scale.setScalar(s);
    });

    // water
    nd = 0;
    column.visible = false;
    if (sh === 'myth' || (sh === 'warm' && t > B.spray)) {
      const ox = sh === 'myth' ? HX : WX;
      const t0 = sh === 'myth' ? -2 : B.spray;
      const grow = sh === 'myth' ? 1 : easeOutCubic(clamp01((t - B.spray) / 0.35));
      column.visible = true;
      column.position.set(ox, 0.08, HZ);
      column.scale.set(1 + 0.08 * Math.sin(t * 23), (3.3 + 0.2 * Math.sin(t * 17)) * grow, 1 + 0.08 * Math.sin(t * 19));
      emit(t, t0, 99, [ox, 0.1, HZ], {n: 520, life: 1.25, v: [0, 8.2 * (0.6 + 0.4 * grow), 0], spread: 1.0, r: 0.042, seed: 1});
      emit(t, t0, 99, [ox, 0.1, HZ], {n: 200, life: 0.9, v: [0, 3.0, 0], spread: 2.6, r: 0.036, seed: 2});
    }
    if (sh === 'real' && t > B.hit) emit(t, B.hit, B.hit + 0.25, [HX, 0.1, HZ], {n: 10, life: 0.5, v: [0, 1.8, 0], spread: 1.4, r: 0.03, seed: 3});
    if (sh === 'open' && t > B.water) {
      emit(t, B.water, 99, [HX + 0.3, 0.42, HZ], {n: 420, life: 0.75, v: [3.6, 1.6, 0], spread: 0.45, r: 0.05, seed: 4});
    }
    drops.count = nd;
    drops.instanceMatrix.needsUpdate = true;

    renderer.render(scene, camera);
    if (cfg.clean) return {};

    // ---------------------------------------------------------- overlay
    canvas.style.filter = sh === 'myth' ? 'sepia(0.32) saturate(1.25) contrast(1.06)' : 'none';
    bars.style.opacity = sh === 'myth' ? 1 : 0;
    const hk = HOOKS.find((x) => t >= x.a && t < x.b);
    if (hk) {
      if (h1.innerHTML !== hk.html) h1.innerHTML = hk.html;
      const p = hk.f ? pop(t, hk.a, 0.3) : 1;
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${0.8 + 0.2 * p})`;
    } else h1.style.opacity = 0;
    const bgx = BIGS.find((x) => t >= x.a - 0.1 && t < x.b + 0.1);
    if (bgx) {
      if (bg.innerHTML !== bgx.html) bg.innerHTML = bgx.html;
      bg.style.opacity = inOut(t, bgx.a, bgx.b, 0.15);
      bg.style.transform = `scale(${0.85 + 0.15 * pop(t, bgx.a, 0.3)})`;
    } else bg.style.opacity = 0;
    tg.style.opacity = sh === 'open' ? inOut(t, B.rewind + 0.05, B.rewind + 0.85, 0.08) : 0;
    nt.style.opacity = sh === 'colors' ? inOut(t, B.colors + 0.4, B.warm - 0.1, 0.2) : 0;

    let lines = '';
    LBL.forEach((l, i) => {
      const el = lblEls[i];
      const k = sh === 'cut' ? inOut(t, l.a, l.b, 0.15) : 0;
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
    colEls.forEach((el, i) => {
      const t0 = [B.c1, B.c2, B.c3, B.c4][i];
      const k = sh === 'colors' ? clamp01((t - t0) / 0.15) : 0;
      el.style.opacity = k;
      if (k <= 0) return;
      const a = proj([COLX - 0.15, ROWY(i) + 0.38, 0]);
      el.style.transform = `translate(${a.x}px, ${a.y - 50}px) scale(${0.7 + 0.3 * pop(t, t0, 0.3)})`;
    });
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
