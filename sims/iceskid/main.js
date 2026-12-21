import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, keyed, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, ball, box, cyl, sky, solid, sign} from '../loteria/world.js';
import TL from './timeline.json';

// "Your car is sliding on ice." Car-emergency line #1. One driver, one bend, one snowman, who never notices.
// Wrong: slam the brakes, wheels lock, the car goes straight on into the snowman. Rewind. Right: feet off, look at the
// road, steer there gently, straighten up. Then dry vs ice stopping distance. The last frame is frame 0 (loop).
// World: 1 unit = 1 m. The road runs along +z and bends towards -x around C0. Heading phi is measured from +z to -x.
// render(t) is pure.

const B = TL.beats;
const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'iceskid', subtitle: ''}, director: {enabled: false}, watermark: ''};
const inOut = (t, a, b, f = 0.2) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const D = Math.PI / 180;
const linear = (k) => clamp01(k);

const R = 9, Z0 = -4, HALF = 2.2; // bend radius, where it starts, half the road's width
const SNOWMAN = [0.62, 0, 3.75], SM = 0.82;
const arc = (deg, r = R) => [-R + r * Math.cos(deg * D), Z0 + r * Math.sin(deg * D)];

// the wrong run, on its own clock: x, z, heading (deg)
const W = (u) => keyed([[-1.5, [0, -17, 0]], [-0.25, [0, -5.6, 2]], [0.25, [0.02, -3.6, 28]], [0.6, [0.05, -2.9, 48]], [1.2, [0.12, -1.9, 58]], [1.7, [0.2, -0.9, 63]], [2.4, [0.42, 2.42, 80]]], u, linear);
const U0 = 0.6, UHIT = 2.4;
// the right run, in video time: x, z, heading, front-wheel angle (deg, + = left)
const RUN = (t) => {
  const th = keyed([[B.steer, 9], [B.three, 21], [B.straighten, 37], [B.ten + 0.2, 72]], t, linear);
  const r = R + keyed([[B.steer, 0.1], [B.straighten, 0.95], [B.ten, 0.2]], t);
  const [x, z] = arc(th, r);
  const slip = keyed([[B.steer, 49], [B.steer + 0.5, 48], [B.three, 34], [B.straighten + 0.1, 5], [B.whips, 0]], t);
  const st = keyed([[B.steer, -26], [B.steer + 0.75, 32], [B.three + 0.4, 32], [B.straighten, 20], [B.straighten + 0.5, -7]], t);
  return [x, z, th + slip, st];
};

const shotOf = (t) => (t < B.instinct ? 'wide' : t < B.lock ? 'pedal' : t < B.slide ? 'lock' : t < B.one ? 'wide' : t < B.two ? 'pedal' : t < B.steer ? 'pov' : t < B.ten ? 'chase' : t < B.slow ? 'ten' : 'wide');
// clock of the wrong run at video time t
const uAt = (t) => {
  if (t < B.instinct) return U0 + 0.34 * t;
  if (t < B.lock) return 1.2;
  if (t < B.slide) return lerp(0.45, 1.0, (t - B.lock) / (B.slide - B.lock));
  if (t < B.rewind) return lerp(1.55, UHIT, clamp01((t - B.slide) / (B.hit - B.slide)) ** 1.15);
  if (t < B.one) return keyed([[B.rewind, UHIT], [B.rewind + 0.3, UHIT], [B.one - 0.15, -0.9]], t, easeInOutCubic);
  if (t < B.steer) return 1.12;
  const k = clamp01((t - B.slow) / (TL.duration - B.slow));
  return lerp(-1.25, U0, k) + 0.28 * k * (1 - k);
};
// seconds since the crash (runs backwards during the rewind)
const crashAge = (t) => (t < B.hit || t >= B.one ? -1 : t < B.rewind ? t - B.hit : (B.rewind - B.hit) * (1 - (t - B.rewind) / 0.42));

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = sky('#5f9ede', '#ffe2cc');
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#a9bfe0', 1.55));
  const sun = new THREE.DirectionalLight('#fff0dc', 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50});
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const basic = (color, op = 1, o = {}) => new THREE.MeshBasicMaterial({color, transparent: op < 1, opacity: op, depthWrite: op >= 1, toneMapped: false, ...o});
  const casts = (g) => { g.traverse((m) => { if (m.isMesh && m.material.isMeshToonMaterial) m.castShadow = true; }); return g; };
  const add = (g) => { scene.add(casts(g)); return g; };

  // ---- ground, icy road, snow banks
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 260), new THREE.MeshLambertMaterial({color: '#eef5fc'}));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const iceTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 1024;
    const c = cv.getContext('2d');
    c.fillStyle = '#8fc4e8'; c.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 26; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.20)' : 'rgba(70,140,200,0.20)';
      c.beginPath(); c.ellipse(hash(i) * 512, hash(i * 3.3) * 1024, 40 + hash(i * 5) * 90, 14 + hash(i * 7) * 26, 0.5, 0, 7); c.fill();
    }
    c.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      const x = hash(i * 9.1) * 512, y = hash(i * 4.7) * 1024, l = 60 + hash(i * 2.2) * 120;
      c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 5 + hash(i) * 8;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y - l * 0.7); c.stroke();
    }
    const tx = new THREE.CanvasTexture(cv);
    tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8;
    return tx;
  })();
  // centre line of the road: straight, bend, straight
  const LINE = [];
  for (let z = -70; z < Z0; z += 1) LINE.push([0, z, 0]);
  for (let a = 0; a <= 90; a += 3) LINE.push([...arc(a), a]);
  for (let x = -R - 1; x > -60; x -= 1) LINE.push([x, Z0 + R, 90]);
  const ribbon = (pts, half, y, mat) => {
    const pos = [], uv = [], idx = [];
    let s = 0;
    pts.forEach(([x, z, h], i) => {
      if (i) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      const nx = Math.cos(h * D), nz = Math.sin(h * D); // towards the outside (left of travel)
      for (const k of [-1, 1]) { pos.push(x + nx * half * k, y, z + nz * half * k); uv.push(k < 0 ? 0 : 1, s / 9); }
      if (i) { const n = i * 2; idx.push(n - 2, n - 1, n, n - 1, n + 1, n); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    return m;
  };
  const iceMat = new THREE.MeshLambertMaterial({map: iceTex, side: THREE.DoubleSide});
  scene.add(ribbon(LINE, HALF, 0.02, iceMat));
  const bankGeo = new THREE.IcosahedronGeometry(1, 2);
  const banks = [];
  LINE.forEach(([x, z, h], i) => {
    if (z < -34 || x < -30) return;
    for (const k of [-1, 1]) for (let j = 0; j < 2; j++) {
      const q = i * 7 + j * 3 + k, off = (HALF + 0.42 + hash(q) * 0.3) * k;
      const bx = x + Math.cos(h * D) * off + (hash(q * 2) - 0.5) * 0.5, bz = z + Math.sin(h * D) * off + (hash(q * 3) - 0.5) * 0.6;
      if (Math.hypot(bx - SNOWMAN[0], bz - SNOWMAN[2]) < 1.25) continue;
      banks.push([bx, bz, 0.5 + hash(q * 5) * 0.3, 0.2 + hash(q * 6) * 0.17]);
    }
  });
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const bankM = new THREE.InstancedMesh(bankGeo, new THREE.MeshLambertMaterial({color: '#ffffff'}), banks.length);
  banks.forEach(([x, z, r, h], i) => { M4.compose(P.set(x, 0, z), Q.identity(), S.set(r, h, r)); bankM.setMatrixAt(i, M4); });
  bankM.receiveShadow = true; bankM.castShadow = true; bankM.frustumCulled = false;
  scene.add(bankM);
  // red-and-white marker posts on the outside of the bend
  for (const a of [-24, -8, 12, 52, 66, 80]) {
    const [x, z] = a < 0 ? [HALF + 0.75, Z0 + a / 2.4] : arc(a, R + HALF + 0.75);
    const g = new THREE.Group();
    g.add(at(cyl(0.07, 0.07, 1.0, '#ffffff', 8, 0.02), 0, 0.5, 0), at(cyl(0.075, 0.075, 0.24, '#e2412e', 8, 0.02), 0, 0.82, 0));
    add(at(g, x, 0, z));
  }
  // hills, pines, a cabin with its lights on
  for (const [x, z, r, h] of [[-26, -60, 26, 11], [20, -66, 30, 15], [-60, -30, 24, 10], [52, -20, 26, 11], [-34, 52, 30, 12], [16, 58, 32, 15], [52, 38, 26, 10], [-70, 34, 26, 12]]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), new THREE.MeshLambertMaterial({color: '#d3e4f6'}));
    m.scale.set(r, h, r * 0.7);
    scene.add(at(m, x, 0, z));
  }
  const pine = (h) => {
    const g = new THREE.Group();
    g.add(at(cyl(0.12, 0.17, h * 0.3, '#7a5230', 7, 0.03), 0, h * 0.13, 0));
    [[0.36, 0.42, 0.42], [0.28, 0.36, 0.66], [0.19, 0.3, 0.88]].forEach(([r, hh, y], i) => {
      g.add(at(solid(new THREE.ConeGeometry(h * r, h * hh, 9), i % 2 ? '#2f8f6b' : '#257a5b', 0.035), 0, h * y, 0));
      g.add(at(solid(new THREE.ConeGeometry(h * r * 0.62, h * hh * 0.56, 9), '#ffffff', 0), 0, h * (y + hh * 0.235), 0));
    });
    return g;
  };
  for (const [x, z, h] of [[-4.2, -9, 3.4], [-6.4, -14, 4.2], [-4.6, -20, 3.6], [4.6, -10, 3.8], [6.6, -15, 4.6], [4.9, -22, 3.8], [8.8, -8, 4.2], [-8.5, -24, 5], [8, -28, 5], [-6.6, -2.2, 2.7], [-8.6, -5.5, 3.6],
    [5.2, 1.2, 3.4], [5.4, 7.6, 4], [2.2, 10.5, 4.4], [-2.4, 10.2, 3.8], [-6.5, 10.8, 4.4], [8.4, 4, 4.4], [-11, 11, 4], [-15, 10.6, 4.6], [-12, 0.4, 3.2], [-15.5, -1, 4], [-20, 12, 4.4], [-21, 0, 4]]) add(at(pine(h), x, 0, z));
  const cabin = new THREE.Group();
  cabin.add(at(box(3.4, 1.9, 2.6, '#9a6238', 0.04), 0, 0.95, 0));
  const roofG = new THREE.CylinderGeometry(0.01, 2.6, 1.5, 4); roofG.rotateY(Math.PI / 4);
  cabin.add(at(solid(roofG, '#ffffff', 0.04), 0, 2.6, 0), at(box(0.45, 1.1, 0.45, '#7d6a62', 0.03), 0.9, 2.9, -0.3));
  for (const x of [-0.9, 0.9]) cabin.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.7), basic('#ffd873')), x, 1.1, 1.33));
  add(at(cabin, -9.5, 0, -17)).rotation.y = 0.35;

  // ---- the cars. Local +x is the nose, local -z is the driver's left.
  const profile = new THREE.Shape();
  [[-1.62, 0.36], [1.55, 0.36], [1.66, 0.5], [1.62, 0.78], [1.45, 0.88], [0.72, 1.0], [-1.52, 1.0], [-1.66, 0.8]].forEach(([x, y], i) => (i ? profile.lineTo(x, y) : profile.moveTo(x, y)));
  const makeCar = (color = '#e2412e') => {
    const g = new THREE.Group(), dark = '#1d2233';
    const shell = new THREE.ExtrudeGeometry(profile, {depth: 1.36, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.07, bevelSegments: 2});
    shell.translate(0, 0, -0.68);
    const shellM = solid(shell, color, 0.035);
    g.add(shellM);
    g.add(at(box(0.12, 0.2, 1.5, '#e9edf5', 0.02), 1.68, 0.46, 0), at(box(0.12, 0.2, 1.5, '#e9edf5', 0.02), -1.7, 0.46, 0));
    const lamps = [];
    for (const z of [-0.5, 0.5]) {
      g.add(at(cyl(0.13, 0.13, 0.1, '#fff4c4', 12, 0.025).rotateZ(Math.PI / 2), 1.68, 0.72, z));
      const l = at(box(0.08, 0.16, 0.3, basic('#8e1d14'), 0.02), -1.72, 0.76, z);
      g.add(l); lamps.push(l);
    }
    const roof = at(box(1.72, 0.1, 1.36, color, 0.035), -0.38, 1.82, 0);
    const snow = at(solid(new THREE.SphereGeometry(1, 16, 8).scale(0.8, 0.1, 0.62), '#ffffff', 0.02), -0.38, 1.88, 0);
    g.add(roof, snow);
    const post = (x0, x1, z) => { const p = box(0.09, 0.86, 0.09, color, 0.025); p.position.set((x0 + x1) / 2, 1.4, z); p.rotation.z = Math.atan2(x0 - x1, 0.8); return p; };
    const posts = new THREE.Group();
    for (const z of [-0.64, 0.64]) posts.add(post(0.74, 0.46, z), post(-1.4, -1.2, z));
    g.add(posts);
    const glass = [];
    for (const z of [-0.66, 0.66]) { const m = at(new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.74), basic('#cfeaff', 0.2, {side: THREE.DoubleSide})), -0.38, 1.4, z); m.renderOrder = 5; g.add(m); glass.push(m); }
    const ws = at(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.82), basic('#cfeaff', 0.2, {side: THREE.DoubleSide})), 0.6, 1.4, 0);
    ws.rotation.set(0, Math.PI / 2, 0); ws.renderOrder = 5; g.add(ws); glass.push(ws);
    const wheels = [];
    for (const [x, z] of [[1.05, -0.78], [1.05, 0.78], [-1.05, -0.78], [-1.05, 0.78]]) {
      const st = new THREE.Group(), spin = new THREE.Group();
      const tyre = cyl(0.36, 0.36, 0.26, dark, 20, 0.02); tyre.rotation.x = Math.PI / 2;
      spin.add(tyre);
      for (const sd of [-1, 1]) {
        const rim = cyl(0.2, 0.2, 0.03, '#e9edf5', 14, 0); rim.rotation.x = Math.PI / 2;
        spin.add(at(rim, 0, 0, sd * 0.14));
        for (let i = 0; i < 2; i++) { const s = box(0.36, 0.06, 0.02, '#5b6478', 0); s.rotation.z = i * Math.PI / 2; spin.add(at(s, 0, 0, sd * 0.16)); }
      }
      st.add(spin); st.position.set(x, 0.36, z); g.add(st);
      wheels.push({st, spin, front: x > 0});
    }
    scene.add(casts(g));
    const o = {g, shell: shellM, roof, snow, posts, glass, lamps, wheels};
    o.pose = (x, z, deg, steer = 0, roll = 0, spin = 0) => {
      g.position.set(x, 0.02, z);
      g.rotation.set(0, -(Math.PI / 2 + deg * D), 0);
      wheels.forEach((w) => { w.st.rotation.y = w.front ? steer * D : 0; w.spin.rotation.z = -spin; });
      g.rotation.z = roll;
    };
    o.brake = (on) => lamps.forEach((l) => l.material.color.set(on ? '#ff3a22' : '#8e1d14'));
    return o;
  };
  const car = makeCar(), dry = makeCar('#f2b134'), ghost = makeCar();
  ghost.g.traverse((m) => { if (m.isMesh && m.material.side !== THREE.BackSide) { m.material = m.material.isMeshToonMaterial ? m.material.clone() : m.material; if (m.material.isMeshToonMaterial) m.material.color.set('#ff9a86'); } });
  const person = (look, sc) => {
    const c = createChar(THREE, look);
    c.mesh.scale.setScalar(sc); c.mesh.renderOrder = 4;
    scene.add(c.mesh);
    const o = {c, last: ''};
    o.set = (s) => { const k = JSON.stringify(s); if (k !== o.last) { o.last = k; c.draw(s); } };
    return o;
  };
  const driver = person('tee', 1.04);

  // interior for the driver's-eye shot: dashboard, steering wheel with mittens, mirror with the driver's eyes
  const cockpit = new THREE.Group();
  cockpit.add(at(box(0.95, 0.08, 1.4, '#e2412e', 0.015), 1.22, 0.9, 0), at(box(0.42, 0.5, 1.6, '#2b3146', 0.012), 0.72, 0.84, 0), at(box(0.34, 0.09, 0.5, '#39415c', 0.01), 0.68, 1.12, 0));
  cockpit.add(at(box(2.4, 0.9, 0.05, '#39415c', 0.01), -0.3, 0.66, -0.72), at(box(2.4, 0.9, 0.05, '#39415c', 0.01), -0.3, 0.66, 0.72), at(box(2.6, 0.05, 1.5, '#1f2436', 0), 0, 0.3, 0));
  const sleeves = [-1, 1].map(() => { const m = solid(new THREE.CylinderGeometry(0.042, 0.062, 1, 12), '#3aa76d', 0.01); cockpit.add(m); return m; });
  const swheel = new THREE.Group();
  swheel.add(solid(new THREE.TorusGeometry(0.21, 0.024, 10, 36), '#1d2233', 0.008));
  for (let i = 0; i < 3; i++) { const s = box(0.18, 0.035, 0.02, '#48506a', 0.006); s.position.set(Math.cos(-Math.PI / 2 + i * 2.094) * 0.1, Math.sin(-Math.PI / 2 + i * 2.094) * 0.1, 0); s.rotation.z = -Math.PI / 2 + i * 2.094; swheel.add(s); }
  swheel.add(at(cyl(0.055, 0.055, 0.03, '#48506a', 16, 0.006).rotateX(Math.PI / 2), 0, 0, 0.005));
  for (const sd of [-1, 1]) swheel.add(at(ball(0.052, '#f2efe6', 2, 0.01), sd * 0.205, 0.045, 0.02));
  const swTilt = new THREE.Group();
  swTilt.position.set(0.4, 1.13, 0); swTilt.rotation.set(0, -Math.PI / 2, 0, 'YXZ');
  swTilt.add(swheel); cockpit.add(swTilt);
  const mirror = sign(0.25, 0.097, 640, 250, (c, w, h, look = 0) => {
    c.fillStyle = '#1d1b2e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fbf6ec'; c.beginPath(); c.roundRect(16, 16, w - 32, h - 32, 40); c.fill();
    c.fillStyle = '#2b2d42'; c.fillRect(16, 16, w - 32, 38);
    for (const s of [-1, 1]) {
      c.lineWidth = 12; c.strokeStyle = '#1d1b2e'; c.fillStyle = '#fff';
      c.beginPath(); c.ellipse(w / 2 + s * 120, 145, 72, 62, 0, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#1d1b2e'; c.beginPath(); c.arc(w / 2 + s * 120 + look * 40, 148, 24, 0, 7); c.fill();
    }
  });
  mirror.mesh.position.set(0.56, 1.69, -0.1); mirror.mesh.rotation.y = -Math.PI / 2;
  cockpit.add(mirror.mesh);
  car.g.add(cockpit);
  let lastLook = 9;

  // ---- the snowman (he faces the camera in every shot and never notices anything)
  const man = new THREE.Group();
  const snowBall = (r) => solid(new THREE.SphereGeometry(r, 22, 16), '#ffffff', 0.03);
  man.add(at(snowBall(0.52), 0, 0.44, 0), at(snowBall(0.38), 0, 1.08, 0), at(snowBall(0.29), 0, 1.6, 0));
  for (const s of [-1, 1]) man.add(at(ball(0.042, '#1d1b2e', 1, 0), s * 0.1, 1.68, 0.265));
  const carrot = solid(new THREE.ConeGeometry(0.055, 0.34, 9), '#ff8a2b', 0.018); carrot.rotation.x = Math.PI / 2;
  man.add(at(carrot, 0, 1.58, 0.42));
  for (let i = -2; i <= 2; i++) man.add(at(ball(0.024, '#1d1b2e', 1, 0), i * 0.055, 1.46 + Math.abs(i) * 0.022, 0.265));
  for (const y of [0.96, 1.14]) man.add(at(ball(0.04, '#1d1b2e', 1, 0), 0, y, 0.38));
  man.add(at(solid(new THREE.TorusGeometry(0.27, 0.07, 8, 24).rotateX(Math.PI / 2), '#2f9e6b', 0.025), 0, 1.36, 0), at(box(0.13, 0.42, 0.06, '#2f9e6b', 0.02), 0.14, 1.14, 0.35));
  for (const s of [-1, 1]) { const a = cyl(0.022, 0.032, 0.72, '#6b4a32', 6, 0.012); a.rotation.z = -s * 1.05; man.add(at(a, s * 0.62, 1.3, 0)); }
  const hat = new THREE.Group();
  hat.add(cyl(0.36, 0.36, 0.05, '#252a3d', 20, 0.02), at(cyl(0.23, 0.23, 0.36, '#252a3d', 20, 0.02), 0, 0.2, 0), at(cyl(0.236, 0.236, 0.08, '#e2412e', 20, 0), 0, 0.08, 0));
  man.scale.setScalar(SM); hat.scale.setScalar(SM);
  add(man); add(hat);

  // loose snow: burst of the crash, spray from the tyres, snowflakes
  const NB = 300, burst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({color: '#ffffff'}), NB);
  const NS = 90, spray = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), basic('#ffffff', 0.9), NS);
  const NF = 150, flakes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 0), basic('#ffffff'), NF);
  for (const m of [burst, spray, flakes]) { m.frustumCulled = false; scene.add(m); }
  burst.castShadow = true;

  // skid marks: four strips, rebuilt from the run's own path
  const NM = 60;
  const marks = [0, 1, 2, 3].map(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NM * 6), 3));
    const idx = [];
    for (let i = 1; i < NM; i++) { const n = i * 2; idx.push(n - 2, n - 1, n, n - 1, n + 1, n); }
    g.setIndex(idx);
    const m = new THREE.Mesh(g, basic('#3f7fb8', 0.75, {side: THREE.DoubleSide}));
    m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
    return m;
  });
  const drawMarks = (pose, a, b) => marks.forEach((m, w) => {
    m.visible = b > a + 1e-3;
    if (!m.visible) return;
    const lx = w < 2 ? 1.05 : -1.05, lz = w % 2 ? 0.78 : -0.78, arr = m.geometry.attributes.position;
    let px, pz;
    for (let i = 0; i < NM; i++) {
      const [x, z, h] = pose(lerp(a, b, i / (NM - 1))), nx = -Math.sin(h * D), nz = Math.cos(h * D);
      // local (lx, lz) in the world: nose (nx, nz), the car's right side is local +z
      const wx = x + nx * lx - nz * lz, wz = z + nz * lx + nx * lz;
      let dx = i ? wx - px : 0, dz = i ? wz - pz : 1;
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      arr.setXYZ(i * 2, wx - dz * 0.09, 0.035, wz + dx * 0.09); arr.setXYZ(i * 2 + 1, wx + dz * 0.09, 0.035, wz - dx * 0.09);
      px = wx; pz = wz;
    }
    arr.needsUpdate = true;
  });

  // flat arrows on the road: a strip along a path with a head
  const arrow = (color, over) => {   // over: drawn on top of the snow banks
    const g = new THREE.Group(), n = 30, geo = new THREE.BufferGeometry(), idx = [];
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 6), 3));
    for (let i = 1; i < n; i++) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    geo.setIndex(idx);
    const mat = basic(color, 0.95, {side: THREE.DoubleSide, depthTest: !over}), strip = new THREE.Mesh(geo, mat);
    const tri = new THREE.Shape(); tri.moveTo(-0.72, 0); tri.lineTo(0.72, 0); tri.lineTo(0, 1.15);
    const head = new THREE.Mesh(new THREE.ShapeGeometry(tri), mat);
    for (const m of [strip, head]) { m.frustumCulled = false; m.renderOrder = 2; g.add(m); }
    scene.add(g);
    return {g, set(path, a, b) {
      const arr = geo.attributes.position;
      for (let i = 0; i < n; i++) {
        const s = lerp(a, b, i / (n - 1)), [x, z] = path(s), [x2, z2] = path(s + 0.01), l = Math.hypot(x2 - x, z2 - z) || 1, dx = (x2 - x) / l, dz = (z2 - z) / l;
        arr.setXYZ(i * 2, x - dz * 0.3, 0.06, z + dx * 0.3); arr.setXYZ(i * 2 + 1, x + dz * 0.3, 0.06, z - dx * 0.3);
        if (i === n - 1) { head.position.set(x, 0.065, z); head.rotation.set(Math.PI / 2, 0, -Math.atan2(dx, dz), 'YXZ'); head.rotation.set(Math.PI / 2, Math.atan2(dx, dz), 0, 'YXZ'); }
      }
      arr.needsUpdate = true;
    }};
  };
  const redArrow = arrow('#ff4a2e', true), greenArrow = arrow('#43d06a', false);

  // ---- footwell (far away at x = -120): two pedals and two winter boots on stick legs
  const FX = -120, foot = new THREE.Group();
  foot.position.set(FX, 0, 0);
  foot.add(at(box(7, 0.2, 5, '#39415c', 0), 0, -0.1, 0), at(box(7, 5.6, 0.2, '#2b3146', 0), 0, 2.6, -1.35));
  for (let i = 0; i < 6; i++) foot.add(at(box(7, 0.05, 0.12, '#454e6d', 0), 0, 0.02, -0.6 + i * 0.42));
  foot.add(at(box(7, 1.1, 1.0, '#3a4261', 0.03), 0, 4.35, -0.75));
  const pedal = (x, w, h, y) => {
    const g = new THREE.Group();
    g.add(at(box(0.16, 2.5, 0.14, '#8a93aa', 0.03), 0, -1.25, -0.12));
    g.add(at(box(w, h, 0.2, '#1d2233', 0.045), 0, -2.5, 0.05));
    for (let i = -1; i <= 1; i++) g.add(at(box(w * 0.78, 0.08, 0.06, '#aeb8cf', 0), 0, -2.5 + i * h * 0.26, 0.17));
    g.position.set(x, y, -0.9); foot.add(g);
    return g;
  };
  const brakeP = pedal(-0.62, 1.15, 0.8, 3.75), gasP = pedal(0.95, 0.62, 1.15, 3.75);
  const boot = () => {
    const g = new THREE.Group();
    g.add(at(box(0.56, 0.4, 1.25, '#c98a3a', 0.045), 0, 0.26, 0.05), at(box(0.62, 0.12, 1.35, '#3a2a20', 0.03), 0, 0.02, 0.05));
    g.add(at(cyl(0.3, 0.32, 0.72, '#c98a3a', 14, 0.045), 0, 0.72, 0.38), at(solid(new THREE.TorusGeometry(0.31, 0.11, 8, 20).rotateX(Math.PI / 2), '#fff6e4', 0.03), 0, 1.1, 0.38));
    for (let i = 0; i < 3; i++) g.add(at(box(0.36, 0.05, 0.05, '#fff6e4', 0), 0, 0.5, -0.32 + i * 0.2));
    g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 5, 10), basic('#1d1b2e')), 0, 3.5, 0.38));
    foot.add(g);
    return g;
  };
  const bootL = boot(), bootR = boot();
  add(foot);

  // ---- dry road vs ice (at x = 120), ten equal stretches
  const TX = 120, SEG = 2.7, dryX = TX + 1.55, iceX = TX - 1.55;
  scene.add(at(new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.02, 120), new THREE.MeshLambertMaterial({color: '#5a6072'})), dryX, 0.02, 20));
  const iceLane = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 120), new THREE.MeshLambertMaterial({map: iceTex.clone()}));
  iceLane.material.map.repeat.set(1, 9); iceLane.material.map.needsUpdate = true; iceLane.rotation.x = -Math.PI / 2;
  scene.add(at(iceLane, iceX, 0.03, 20));
  for (let i = 0; i < 26; i++) { const p = pine(3 + hash(i) * 1.6); add(at(p, TX + (i % 2 ? 1 : -1) * (4.8 + hash(i * 3) * 3), 0, -4 + i * 1.9)); }
  const bars10 = [];
  for (let i = 0; i < 10; i++) {
    const m = at(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.03, SEG - 0.22), basic(i % 2 ? '#ff7a52' : '#ff4a2e')), iceX, 0.06, (i + 0.5) * SEG);
    const s = sign(1.5, 1.5, 256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = '900 190px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.lineWidth = 26; c.strokeStyle = '#1d1b2e'; c.lineJoin = 'round'; c.strokeText(String(i + 1), w / 2, h / 2 + 8); c.fillText(String(i + 1), w / 2, h / 2 + 8); });
    s.mesh.material.transparent = true; s.mesh.rotation.set(-Math.PI / 2, 0, Math.PI); s.mesh.renderOrder = 3;
    at(s.mesh, iceX, 0.1, (i + 0.5) * SEG);
    scene.add(m, s.mesh); bars10.push([m, s.mesh]);
  }
  scene.add(at(new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.03, 0.22), basic('#ffffff')), TX, 0.05, 0));

  // ---- overlay
  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = '<div class="flash"></div><svg class="lines"></svg><div class="ring"></div><div class="vhs"><i></i><b>\u25C0\u25C0 REWIND</b></div><div class="hook" id="h1"></div>';
  app.appendChild(ov);
  const [svg, h1, vhs, flash, ring] = ['svg', '#h1', '.vhs', '.flash', '.ring'].map((q) => ov.querySelector(q));
  const vline = vhs.querySelector('i');
  if (cfg.clean) ov.style.display = 'none';
  const HOOKS = [
    {a: 0, b: B.instinct, html: 'YOUR CAR IS<br><span class="hot">SLIDING ON ICE.</span>', f: 0},
    {a: B.instinct, b: B.lock, html: 'YOUR INSTINCT:<br><span class="bad">SLAM THE BRAKES.</span>', f: 0.12},
    {a: B.lock, b: B.slide, html: 'WHEELS LOCK.<br><span class="bad">YOU CAN\u2019T STEER.</span>', f: 0.12},
    {a: B.slide, b: B.rewind, html: 'YOU JUST<br><span class="bad">SLIDE.</span>', f: 0.12},
    {a: B.one, b: B.two, html: '1. FEET <span class="good">OFF</span><br>THE PEDALS.', f: 0.12},
    {a: B.two, b: B.hands, html: '2. <span class="good">LOOK</span> WHERE<br>YOU WANT TO GO.', f: 0.12},
    {a: B.hands, b: B.steer, html: 'YOUR HANDS<br><span class="good">FOLLOW YOUR EYES.</span>', f: 0.12},
    {a: B.steer, b: B.three, html: 'STEER THAT WAY.<br><span class="good">GENTLY.</span>', f: 0.12},
    {a: B.three, b: B.whips, html: '3. SWINGING BACK?<br><span class="good">STRAIGHTEN UP.</span>', f: 0.12},
    {a: B.whips, b: B.ten, html: 'OR IT WHIPS<br><span class="bad">THE OTHER WAY.</span>', f: 0.12},
    {a: B.ten, b: B.slow, html: 'STOPPING ON ICE:<br>UP TO <span class="hot">10X</span> FARTHER.', f: 0.12},
    {a: B.slow, b: B.orr, html: 'SLOW DOWN<br><span class="good">BEFORE</span> THE BEND.', f: 0.12},
    {a: B.orr, b: TL.duration + 1, html: '<span class="hot">OR...</span>', f: 0.1},
  ];
  const wheelPoint = () => car.wheels[1].st.getWorldPosition(new THREE.Vector3()).toArray();
  const LBL = [
    {a: B.slam - 0.15, b: B.lock - 0.12, cls: 'bad', html: 'BRAKE', anchor: () => [FX - 0.62, 1.0, -0.4], box: [90, 1480]},
    {a: B.lock + 0.35, b: B.slide - 0.1, cls: 'bad', html: 'WHEELS TURNED,<small>car still goes straight</small>', anchor: wheelPoint, box: [560, 1500]},
    {a: B.steer + 0.7, b: B.three - 0.05, cls: 'good', html: 'WHEELS POINT<small>down the road</small>', anchor: wheelPoint, box: [560, 1500]},
    {a: B.ten + 0.45, b: B.slow - 0.1, cls: 'good', html: 'DRY ROAD<small>stops here</small>', anchor: () => [dryX, 1.9, dry.g.position.z], box: [60, 900]},
    {a: B.times + 0.1, b: B.slow - 0.1, cls: 'bad', html: 'ICE<small>10 times farther</small>', anchor: () => [iceX, 1.9, car.g.position.z], box: [700, 640]},
  ].map((l) => {
    const el = document.createElement('div');
    el.className = `lbl ${l.cls || ''}`; el.innerHTML = l.html; ov.appendChild(el);
    return {...l, el};
  });
  const proj = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return {x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight};
  };
  const look = (px, py, pz, tx, ty, tz, fov) => {
    camera.position.set(px, py, pz); camera.up.set(0, 1, 0); camera.lookAt(tx, ty, tz);
    camera.fov = fov; camera.updateProjectionMatrix();
  };

  const render = (t) => {
    ground.visible = shotOf(t) !== 'pedal';
    const shot = shotOf(t), age = crashAge(t), rew = t >= B.rewind && t < B.one, u = uAt(t);
    const hitShake = age >= 0 && !rew ? 0.16 * Math.exp(-age * 6) : 0;
    const jit = (k) => hitShake * Math.sin(t * 71 + k * 2.3);

    // the hero car
    let x, z, h, st, spin = 0, bump = 0;
    if (shot === 'chase') { [x, z, h, st] = RUN(t); spin = t * 9; }
    else if (shot === 'ten') { const k = 1 - (1 - clamp01((t - B.ten - 0.1) / 2.35)) ** 1.9; x = iceX; z = 10 * SEG * k - 1.72; h = 14 * Math.sin(k * 9) * (1 - k); st = 0; }
    else {
      [x, z, h] = W(u);
      st = u < 0 ? 0 : -26 * sm(u, 0, 0.5);
      spin = u < 0.2 ? u * 16 : 3.2;
      if (age >= 0) bump = -0.07 * Math.exp(-age * 5) * Math.cos(age * 16);
    }
    car.pose(x, z, h, st, bump, spin);
    car.brake((shot === 'lock') || (shot === 'ten') || (shot === 'wide' && t >= B.slide && t < B.one && u > 0.3));
    const pov = shot === 'pov';
    cockpit.visible = pov;
    car.snow.visible = !pov; car.shell.visible = !pov;
    car.glass.forEach((m) => { m.visible = !pov; });

    // cameras
    if (shot === 'wide') look(-1.2 + jit(1), 2.75 + jit(2), 10.0, 0.42 + jit(3), 1.52, 0, 44);
    else if (shot === 'pedal') {
      const k = t < B.lock ? sm(t, B.instinct, 1.9) : sm(t, B.one, 2.1), sh = t < B.lock ? 0.1 * Math.exp(-Math.max(0, t - B.slam) * 7) * (t > B.slam ? 1 : 0) : 0;
      look(FX - 3.0 + sh * Math.sin(t * 80), lerp(3.3, 3.0, k), lerp(5.6, 5.0, k), FX + 0.1, 1.72 + sh * Math.sin(t * 67), -0.2, 48);
    } else if (shot === 'lock') { const k = sm(t, B.lock, 1.9); look(1.9, 8.6, lerp(-9.9, -9.3, k), 0.25, 0.2, lerp(-0.5, -0.1, k), 47); }
    else if (shot === 'chase') {
      const a = keyed([[B.steer, 6], [B.three, 14], [B.straighten, 28], [B.ten, 58]], t, linear) * D, wd = sm(t, B.whips - 0.25, 0.6), d = 7.0 + 2.2 * wd;
      look(x + Math.sin(a) * d, 7.2 + 1.6 * wd, z - Math.cos(a) * d, x - Math.sin(a - 0.12) * 2.3 + Math.cos(a) * 1.5 * wd, 0.2, z + Math.cos(a - 0.12) * 2.3 + Math.sin(a) * 1.5 * wd, 48);
    } else if (shot === 'ten') { const k = sm(t, B.ten, 2.2); look(TX + 0.35, lerp(9.2, 12.2, k), lerp(-12, -11.5, k), TX, 0, lerp(5, 11.4, k), 47); }

    // driver: a billboard behind the glass; hidden in his own point of view
    driver.c.mesh.visible = shot !== 'pov' && shot !== 'pedal';
    if (driver.c.mesh.visible) {
      const nx = -Math.sin(h * D), nz = Math.cos(h * D);
      driver.c.mesh.position.set(x - nx * 0.42, 0.02, z - nz * 0.42);
      driver.c.mesh.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
      const wob = 10 * Math.sin(t * 17);
      const calm = shot === 'wide' && t >= B.slow && t < B.orr;
      driver.set(calm ? {expr: 'grin', armL: [70, 120], armR: [70, 120], lookX: 0}
        : age >= 0 && !rew ? {expr: 'shock', armL: [150, 170], armR: [150, 170], lookX: 0.5}
          : {expr: 'shock', armL: [75 + wob, 120], armR: [75 - wob, 120], lean: 5 * Math.sin(t * 9), lookX: 0.5, sweat: true});
    }

    // driver's eye: the nose points at the snow bank, the ring leads the look back to the road
    let ringP = null;
    if (pov) {
      const kl = easeInOutCubic((t - B.two - 0.75) / 0.8), ks = easeInOutCubic((t - B.hands - 0.05) / 0.9);
      const nx = -Math.sin(h * D), nz = Math.cos(h * D), ex = x - nx * 0.42, ez = z - nz * 0.42;
      const g = (h - lerp(5, 17, kl)) * D, wob = 0.012 * Math.sin(t * 11);
      look(ex, 1.52 + wob, ez, ex - Math.sin(g) * 5, 1.52 - 0.72 + wob, ez + Math.cos(g) * 5, 74);
      swheel.rotation.z = lerp(-0.75, 0.95, ks) + 0.03 * Math.sin(t * 13);
      sleeves.forEach((m, i) => {
        const sd = i ? 1 : -1, q = swheel.rotation.z, a = sd * 0.205 * Math.cos(q) - 0.045 * Math.sin(q), b = sd * 0.205 * Math.sin(q) + 0.045 * Math.cos(q);
        const from = new THREE.Vector3(-0.2, 0.92, sd * 0.36), to = new THREE.Vector3(0.36, 1.13 + b, a), d = to.clone().sub(from);
        m.position.copy(from).addScaledVector(d, 0.5); m.scale.y = d.length(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      });
      const lk = Math.round(lerp(0.75, -0.75, kl) * 10) / 10;
      if (lk !== lastLook) { mirror.repaint(-lk); lastLook = lk; }
      const a = [ex - Math.sin(h * D) * 7, 0.5, ez + Math.cos(h * D) * 7], [rx, rz] = arc(58), b = [rx, 0.3, rz];
      ringP = {p: a.map((v, i) => lerp(v, b[i], kl)), good: kl > 0.6};
    }

    // snowman, his hat, the burst
    const gone = age >= 0;
    man.visible = !gone;
    man.position.set(...SNOWMAN);
    man.rotation.y = Math.atan2(camera.position.x - SNOWMAN[0], camera.position.z - SNOWMAN[2]) + 0.06 * Math.sin(t * 2.1);
    if (gone) {
      const hy = 1.85 * SM + 5.2 * age - 5.4 * age * age;
      hat.position.set(SNOWMAN[0] - 0.55 * age, hy, SNOWMAN[2] + 0.5 * age); hat.rotation.set(age * 5, 0, age * 7);
    } else { hat.position.set(SNOWMAN[0], 1.85 * SM, SNOWMAN[2]); hat.rotation.set(0.05, 0, -0.1); }
    let n = 0;
    if (gone) for (let i = 0; i < NB; i++) {
      const a = hash(i) * 6.283, v = 0.8 + hash(i * 3) * 3.4, up = 1.2 + hash(i * 5) * 4.6, y0 = 0.3 + hash(i * 7) * 1.4;
      P.set(SNOWMAN[0] + Math.cos(a) * (0.2 + v * age), Math.max(0.05, y0 + up * age - 5.4 * age * age), SNOWMAN[2] + Math.sin(a) * (0.2 + v * age) + 1.1 * age);
      S.setScalar(0.035 + hash(i * 11) ** 2 * 0.15); burst.setMatrixAt(n++, M4.compose(P, Q.identity(), S));
    }
    burst.count = n; burst.instanceMatrix.needsUpdate = true;
    n = 0;
    const sliding = (shot === 'wide' && u > 0.1 && age < 0 && !rew) || shot === 'lock' || (shot === 'chase' && t < B.straighten);
    if (sliding) for (let i = 0; i < NS; i++) {
      const life = 0.45 + hash(i * 2) * 0.35, a = ((t + hash(i * 9) * life) % life) / life, w = car.wheels[i % 4].st.getWorldPosition(P.clone());
      P.set(w.x + (hash(i * 4) - 0.5) * 1.1 * a, 0.08 + (0.9 * a - a * a) * (0.6 + hash(i * 6)), w.z + 0.35 - 0.2 * a + (hash(i * 8) - 0.2) * 1.0 * a);
      S.setScalar((0.03 + hash(i * 12) * 0.06) * (1 - a * 0.7)); spray.setMatrixAt(n++, M4.compose(P, Q.identity(), S));
    }
    spray.count = n; spray.instanceMatrix.needsUpdate = true;
    n = 0;
    if (shot !== 'pedal') for (let i = 0; i < NF; i++) {
      const cx = camera.position.x, cz = camera.position.z, dir = shot === 'wide' ? -1 : 1, ft = rew ? -t : t;
      const fall = ((hash(i) * 8 - ft * (0.7 + hash(i * 2) * 0.5)) % 8 + 8) % 8;
      P.set(cx + (hash(i * 3) - 0.5) * 11 + 0.25 * Math.sin(ft + i), fall, cz + dir * (4.2 + hash(i * 5) * 13));
      flakes.setMatrixAt(n++, M4.compose(P, Q.identity(), S.setScalar(1)));
    }
    flakes.count = n; flakes.instanceMatrix.needsUpdate = true;

    // marks and arrows
    if (shot === 'wide' || shot === 'lock' || pov) drawMarks(W, 0.02, Math.max(0.02, u));
    else if (shot === 'chase') drawMarks((s) => (s < B.steer ? W(lerp(0.02, 1.1, (s - B.steer + 1) / 1)) : RUN(s)), B.steer - 1, Math.min(t, B.straighten));
    else marks.forEach((m) => { m.visible = false; });
    redArrow.g.visible = shot === 'lock' && t > B.lock + 0.2;
    if (redArrow.g.visible) redArrow.set((s) => [lerp(0.16, SNOWMAN[0], (s - z) / (SNOWMAN[2] - z)), s], z + 2.35, lerp(z + 2.6, SNOWMAN[2] - 1.7, easeInOutCubic((t - B.lock - 0.15) / 0.6)));
    greenArrow.g.visible = shot === 'chase' && t < B.whips;
    if (greenArrow.g.visible) { const a0 = Math.atan2(z - Z0, x + R) / D + 11; greenArrow.set((s) => arc(s, R + 0.1), a0, a0 + 27 * easeInOutCubic((t - B.steer - 0.1) / 0.7)); }

    // what happens if you don't straighten up
    ghost.g.visible = t >= B.whips + 0.1 && t < B.ten;
    if (ghost.g.visible) {
      const k = sm(t, B.whips, 1.25), th = Math.atan2(z - Z0, x + R) / D, [gx, gz] = arc(th - 9 * k, R + 0.95 + 2.5 * k);
      ghost.pose(gx, gz, th - 6 - 100 * k, 25);
      ghost.g.scale.setScalar(1.02);
    }

    // pedals: 0 = boot in the air, 1 = pushed to the floor
    if (shot === 'pedal') {
      const first = t < B.lock, slam = first ? clamp01((t - B.slam + 0.1) / 0.1) : 1 - easeInOutCubic((t - B.off + 0.35) / 0.8);
      const lift = 1 - slam;
      brakeP.rotation.x = 0.36 * slam; gasP.rotation.x = 0;
      const press = Math.sin(brakeP.rotation.x) * 2.5;
      bootL.position.set(-1.9, 0.08, 0.5);
      if (first) bootR.position.set(-0.62, lerp(2.0, 0.98, slam), lerp(1.5, 0.12 - press, slam));
      else bootR.position.set(lerp(-0.62, 0.3, lift), lerp(0.98, 0.08, lift) + 0.75 * Math.sin(lift * Math.PI), lerp(0.12 - press, 1.35, lift));
      bootR.rotation.x = first ? lerp(0.25, 0.75, slam) : lerp(0.75, 0, lift);
    }

    // stopping distance
    dry.g.visible = shot === 'ten';
    if (shot === 'ten') { const k = 1 - (1 - clamp01((t - B.ten - 0.1) / 0.6)) ** 1.8; dry.pose(dryX, SEG * k - 1.72, 0); dry.brake(true); }
    const front = (z + 1.72) / SEG;
    bars10.forEach(([m, s], i) => { const k = shot === 'ten' ? clamp01(front - i) : 0; m.visible = k > 0.02; m.scale.z = Math.max(0.01, k); m.position.z = (i + 0.5 * k) * SEG; s.visible = k > 0.85; });

    // light follows the shot so the shadow map stays sharp
    const fx = shot === 'pedal' ? FX : shot === 'ten' ? TX : x, fz = shot === 'pedal' ? 0 : shot === 'ten' ? 8 : z;
    sun.target.position.set(fx, 0, fz); sun.position.set(fx + 7, 13, fz + (shot === 'pedal' ? 12 : 5));
    renderer.render(scene, camera);
    if (cfg.clean) return {};

    // overlay
    const rk = rew ? inOut(t, B.rewind, B.one - 0.1, 0.08) : 0;
    vhs.style.opacity = rk;
    vline.style.top = `${((t * 1700) % 2200) - 150}px`;
    canvas.style.filter = rew ? 'saturate(0.55) contrast(1.12)' : 'none';
    canvas.style.transform = rew ? `translateX(${(6 * Math.sin(t * 90)).toFixed(2)}px)` : 'none';
    flash.style.opacity = Math.max(age >= 0 && !rew ? 0.7 * Math.exp(-age * 14) : 0, t > B.slam && t < B.lock ? 0.25 * Math.exp(-(t - B.slam) * 12) : 0);
    const hk = HOOKS.find((q) => t >= q.a && t < q.b);
    if (hk) {
      if (h1.dataset.k !== hk.html) { h1.innerHTML = hk.html; h1.dataset.k = hk.html; }
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${0.8 + 0.2 * (hk.f ? pop(t, hk.a, 0.3) : 1)})`;
    } else h1.style.opacity = 0;
    if (ringP) {
      const q = proj(ringP.p);
      ring.style.opacity = inOut(t, B.two + 0.15, B.steer - 0.1, 0.15);
      ring.style.borderColor = ringP.good ? '#7be08a' : '#ffb23f';
      ring.style.transform = `translate(${q.x}px, ${q.y}px) scale(${1 + 0.06 * Math.sin(t * 8)})`;
    } else ring.style.opacity = 0;
    let lines = '';
    LBL.forEach((l) => {
      const kk = inOut(t, l.a, l.b, 0.12);
      l.el.style.opacity = kk;
      if (kk <= 0.001) return;
      const p = pop(t, l.a, 0.3), a = proj(l.anchor()), r = l.el.getBoundingClientRect();
      l.el.style.transform = `translate(${l.box[0]}px, ${l.box[1]}px) scale(${0.7 + 0.3 * p})`;
      const bx = Math.max(l.box[0] + 20, Math.min(l.box[0] + r.width - 20, a.x)), by = a.y < l.box[1] ? l.box[1] : l.box[1] + r.height;
      lines += `<line x1="${bx}" y1="${by}" x2="${a.x}" y2="${a.y}" opacity="${kk}"/><circle cx="${a.x}" cy="${a.y}" r="${12 * p}" opacity="${kk}"/>`;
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
