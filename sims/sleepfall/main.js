import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, hash, keyed, lerp, smooth} from '../kit/util.js';
import {createChar} from '../franklin/stick.js';
import {at, box, cyl, sign, sky, solid} from '../loteria/world.js';
import {createBrain} from './brain.js';
import {makeCat} from './cat.js';
import TL from './timeline.json';

// "You're almost asleep. Then you fall." Pilot of the "this has happened to me" line. One sleeper, one bed, one cat who
// is launched by every jolt and ends up wearing a helmet. Sets sit far apart on x: fall (0), bed (100), flats (220),
// brain (340), bedside table (460). The last frames drop her out of bed again into frame 0 (loop). render(t) is pure.

const B = TL.beats, END = TL.duration;
const DEFAULTS = {duration: END, fps: 30, hud: {enabled: false, title: 'sleepfall', subtitle: ''}, director: {enabled: false}, watermark: ''};
const pop = (t, a, d = 0.3) => easeOutBack(clamp01((t - a) / d));
const sm = (t, a, d) => smooth((t - a) / d);
const X = {fall: 0, bed: 100, flats: 220, brain: 340, table: 460};
const JOLTS = [B.jolt + 0.04, B.awake + 0.02, B.oops]; // when the body kicks
const FLIGHT = 1.12; // seconds the cat spends in the air
const shotOf = (t) => (t < B.jolt ? 'fall' : t < B.up ? 'bed' : t < B.nobody ? 'flats' : t < B.drift - 0.1 ? 'brain' : t < B.muscles ? 'bed' : t < B.awake ? 'brain' : t < B.coffee ? 'bed' : t < B.harmless ? 'table' : t < B.except_ ? 'bed' : t < B.relax ? 'cat' : t < B.and_ ? 'bed' : 'fall');
const lastJolt = (t) => { let r = -1; for (const j of JOLTS) if (t >= j) r = t - j; return r; };

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const night = sky('#1a1650', '#7a4aa0'), dark = new THREE.Color('#12143a');
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.05, 300);
  const hemi = new THREE.HemisphereLight('#ffffff', '#6a63b0', 1.2);
  const sun = new THREE.DirectionalLight('#ffffff', 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 40});
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);
  const lit = (color, o = {}) => new THREE.MeshLambertMaterial({color, ...o});
  const flat = (color, op = 1, o = {}) => new THREE.MeshBasicMaterial({color, transparent: op < 1, opacity: op, depthWrite: op >= 1, toneMapped: false, ...o});
  const set3 = (g) => { g.traverse((m) => { if (m.isMesh && !m.material.isMeshBasicMaterial) { m.castShadow = true; m.receiveShadow = true; } }); return g; };
  const zone = (k) => { const g = new THREE.Group(); g.position.x = X[k]; scene.add(g); return g; };
  const canvasTex = (w, h, paint, rep) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; paint(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
    return t;
  };
  const glowTex = canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const glow = (color, size, op) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({map: glowTex, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false})); m.renderOrder = 2; return m; };
  const quiltTex = canvasTex(1024, 1024, (c) => {
    const C = ['#2f7fc1', '#e2554a', '#f4ead2', '#2fa58a', '#7a5bc0', '#f29a3a'];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
      const q = 1024 / 5, k = (x * 2 + y * 3) % 6;
      c.fillStyle = C[k]; c.fillRect(x * q, y * q, q, q);
      c.fillStyle = 'rgba(255,255,255,0.35)';
      if (k % 3 === 0) for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(x * q + 34 + (i % 3) * 68, y * q + 34 + Math.floor(i / 3) * 68, 13, 0, 7); c.fill(); }
      if (k % 3 === 1) for (let i = 0; i < 4; i++) c.fillRect(x * q + 18 + i * 50, y * q, 18, q);
      c.setLineDash([16, 12]); c.lineWidth = 5; c.strokeStyle = 'rgba(29,27,46,0.55)'; c.strokeRect(x * q + 9, y * q + 9, q - 18, q - 18);
    }
  });
  const woodTex = canvasTex(1024, 1024, (c) => {
    for (let i = 0; i < 6; i++) { c.fillStyle = ['#9a6a48', '#a37350', '#916142'][i % 3]; c.fillRect(i * 171, 0, 171, 1024); c.fillStyle = 'rgba(40,20,20,0.5)'; c.fillRect(i * 171, 0, 7, 1024); c.fillRect(i * 171, (hash(i) * 900) | 0, 171, 7); }
  }, [2, 2]);
  const person = (parent, look, sc) => {
    const c = createChar(THREE, look); c.mesh.scale.setScalar(sc); parent.add(c.mesh);
    const o = {mesh: c.mesh, last: ''};
    o.set = (s) => { const k = JSON.stringify(s); if (k !== o.last) { o.last = k; c.draw(s); } };
    return o;
  };
  const bedSide = (w, quilt) => { // a bed seen from the side, headboard on the left, origin on the floor at its centre
    const g = new THREE.Group();
    g.add(at(box(0.12, 1.15, 1.25, '#8a5434', 0.025), -w / 2 - 0.04, 0.6, 0), at(box(0.1, 0.7, 1.25, '#8a5434', 0.025), w / 2 + 0.04, 0.35, 0));
    g.add(at(box(w, 0.24, 1.15, '#a5683f', 0.02), 0, 0.28, 0), at(box(w, 0.26, 1.1, '#f6f1e6', 0.02), 0, 0.52, 0));
    g.add(at(solid(new THREE.SphereGeometry(1, 18, 12).scale(0.3, 0.14, 0.42), '#ffffff', 0.02), -w / 2 + 0.36, 0.72, 0));
    if (quilt) g.add(at(box(w * 0.62, 0.16, 1.2, new THREE.MeshLambertMaterial({map: quiltTex}), 0.02), w * 0.19, 0.7, 0));
    return g;
  };

  // =============== fall: a slice of the bedroom hanging in the night, and her under it
  const F = zone('fall');
  const stars = new THREE.InstancedMesh(new THREE.CircleGeometry(0.045, 6), flat('#ffffff', 0.9), 90);
  for (let i = 0; i < 90; i++) stars.setMatrixAt(i, new THREE.Matrix4().makeTranslation((hash(i) - 0.5) * 16, (hash(i * 3) - 0.5) * 22, -9).scale(new THREE.Vector3().setScalar(0.5 + hash(i * 7) * 1.3)));
  F.add(stars, at(new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), flat('#fff3cf')), -2.7, -3.1, -8.5), at(glow('#ffe9b0', 6.5, 0.5), -2.7, -3.1, -8.6));
  const isle = new THREE.Group();
  isle.position.set(0.15, 1.05, -2.6); isle.rotation.y = -0.22;
  isle.add(at(box(3.6, 0.22, 2.3, lit('#ffffff', {map: woodTex}), 0.035), 0, -0.11, 0), at(box(3.6, 1.95, 0.12, '#3f9a94', 0.035), 0, 0.97, -1.1), at(box(0.12, 1.95, 2.3, '#4aaaa2', 0.035), 1.75, 0.97, 0));
  isle.add(at(box(0.95, 0.85, 0.08, '#ffffff', 0.02), 0.75, 1.18, -1.03), at(new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.7), flat('#ffe7a0')), 0.75, 1.18, -0.98));
  const isleBed = bedSide(2.1, false); isleBed.position.set(-0.55, 0, -0.35); isle.add(isleBed);
  const isleLamp = new THREE.Group();
  isleLamp.add(at(box(0.45, 0.55, 0.45, '#8a5434', 0.02), 0, 0.27, 0), at(cyl(0.04, 0.06, 0.25, '#e9edf5', 8, 0.01), 0, 0.66, 0), at(cyl(0.13, 0.22, 0.26, flat('#ffd873'), 14, 0.02), 0, 0.88, 0), at(glow('#ffcf70', 2.4, 0.8), 0, 0.9, 0.2));
  isleLamp.position.set(1.3, 0, -0.6); isle.add(isleLamp);
  F.add(set3(isle));
  const catF = makeCat(); catF.g.scale.setScalar(0.95); isle.add(set3(catF.g));
  const faller = new THREE.Group(); F.add(faller);
  const fallP = person(faller, 'pj', 1.72); fallP.mesh.position.y = -1.72;
  const RIB = 34, ribGeo = new THREE.PlaneGeometry(1, 1, 5, RIB);
  const ribbon = new THREE.Mesh(ribGeo, lit('#ffffff', {map: quiltTex, side: THREE.DoubleSide})); ribbon.frustumCulled = false; F.add(ribbon);
  const loose = [];
  const drop = (m, x, y, z, k) => { F.add(set3(m)); loose.push({m, x, y, z, k}); };
  drop(solid(new THREE.SphereGeometry(1, 20, 14).scale(0.62, 0.2, 0.42), '#ffffff', 0.03), 1.55, -0.55, 0.6, 1);
  const slipper = () => { const g = new THREE.Group(); g.add(solid(new THREE.SphereGeometry(1, 16, 10).scale(0.17, 0.1, 0.32), '#ff8fa8', 0.025), at(solid(new THREE.SphereGeometry(0.11, 12, 10), '#ffffff', 0.02), 0, 0.09, 0.14)); return g; };
  drop(slipper(), -1.72, 0.05, 0.4, 2); drop(slipper(), -1.35, -2.55, 0.8, 3);
  const alarm = new THREE.Group();
  alarm.add(cyl(0.3, 0.3, 0.16, '#e2554a', 24, 0.03).rotateX(Math.PI / 2), at(new THREE.Mesh(new THREE.CircleGeometry(0.24, 24), flat('#ffffff')), 0, 0, 0.1), at(box(0.03, 0.16, 0.02, flat('#1d1b2e'), 0), 0, 0.07, 0.11), at(box(0.12, 0.03, 0.02, flat('#1d1b2e'), 0), 0.05, 0, 0.11));
  for (const s of [-1, 1]) alarm.add(at(solid(new THREE.SphereGeometry(0.1, 12, 8), '#f4c542', 0.02), s * 0.19, 0.3, 0));
  drop(alarm, 1.6, -2.35, 0.7, 4);
  const NST = 46, streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 1, 0.022), flat('#dcd4ff', 0.5), NST);
  streaks.frustumCulled = false; F.add(streaks);
  const puffs = [...Array(7)].map((_, i) => {
    const g = new THREE.Group();
    for (let j = 0; j < 5; j++) g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.5 + hash(i * 5 + j) * 0.45, 16, 12), lit(i < 4 ? '#6a5bc0' : '#9a86e0')), (j - 2) * 0.62, hash(i + j * 3) * 0.35, 0));
    F.add(g); return g;
  });

  // =============== bed: seen from above, head up the screen
  const BD = zone('bed');
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), lit('#ffffff', {map: woodTex})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.7, 48), lit('#3f4fa8')); rug.rotation.x = -Math.PI / 2; rug.receiveShadow = true;
  const rug2 = new THREE.Mesh(new THREE.RingGeometry(2.25, 2.42, 48), lit('#f4ead2')); rug2.rotation.x = -Math.PI / 2; rug2.receiveShadow = true;
  BD.add(floor, at(rug, 0, 0.01, 1.2), at(rug2, 0, 0.015, 1.2), at(box(14, 5, 0.2, '#35608f', 0), 0, 2.5, -3.1), at(box(14, 0.35, 0.3, '#f4ead2', 0.02), 0, 0.17, -2.95));
  const bed = new THREE.Group(); BD.add(bed);
  bed.add(at(box(3.2, 1.7, 0.18, '#8a5434', 0.035), 0, 0.85, -2.42), at(box(3.1, 0.5, 4.7, '#a5683f', 0.03), 0, 0.3, -0.05), at(box(2.95, 0.3, 4.55, '#f6f1e6', 0.03), 0, 0.62, -0.05), at(box(3.2, 0.75, 0.16, '#8a5434', 0.035), 0, 0.38, 2.34));
  const pillow = solid(new THREE.SphereGeometry(1, 26, 16).scale(1.12, 0.16, 0.6), '#ffffff', 0.025); bed.add(at(pillow, 0, 0.84, -1.62));
  const stand = (x) => { const g = new THREE.Group(); g.add(at(box(0.95, 0.75, 0.9, '#8a5434', 0.03), 0, 0.37, 0), at(cyl(0.06, 0.1, 0.42, '#e9edf5', 10, 0.02), 0, 0.96, 0)); return at(g, x, 0, -1.9); };
  BD.add(stand(2.2));
  const lampOn = flat('#ffe08a'), lampOff = lit('#8c86a8'), shade = cyl(0.22, 0.4, 0.42, lampOn, 18, 0.025), lampGlow = glow('#ffc860', 5.2, 0.7);
  BD.add(at(shade, 2.2, 1.32, -1.9), at(lampGlow, 2.1, 1.7, -1.6)); lampGlow.rotation.x = -0.9;
  for (const [x, z, r] of [[-1.95, 1.9, 0.5], [-1.6, 2.35, 0.2]]) { const s = slipper(); s.scale.setScalar(1.25); s.rotation.y = r; BD.add(at(s, x, 0.14, z)); }
  const sleeper = new THREE.Group(); sleeper.position.set(0, 0.84, 0.82); BD.add(sleeper);
  const sleepP = person(sleeper, 'pj', 1.55);
  const QN = 34, qGeo = new THREE.PlaneGeometry(3.3, 3.0, QN, QN), qBase = qGeo.attributes.position.array.slice();
  const quilt = new THREE.Mesh(qGeo, lit('#ffffff', {map: quiltTex, side: THREE.DoubleSide})); BD.add(quilt);
  const hem = new THREE.Mesh(new THREE.BufferGeometry(), lit('#fffaf0')); BD.add(hem);
  const kickAt = (j) => (j < 0 ? 0 : j < 0.1 ? smooth(j / 0.1) : Math.exp(-(j - 0.1) * 4.2) * Math.cos((j - 0.1) * 11));
  const quiltY = (x, z, k, t, up = 0) => {
    const legs = Math.exp(-((x / 0.5) ** 2)) * (0.2 + 0.04 * Math.sin(t * 1.9)) * smooth((1.95 - z) / 0.5);
    const kick = k * (0.95 * Math.exp(-((x / 0.75) ** 2) - ((z - 0.35) / 0.75) ** 2) + 0.2 * Math.sin(z * 4 + x * 3) * Math.max(0, k));
    const chest = Math.exp(-((x / 0.62) ** 4)) * smooth((0.9 - z) / 1.3) * (0.2 + 0.78 * up);
    return 0.83 + legs + chest + Math.max(-0.05, kick) - Math.max(0, Math.abs(x) - 1.42) * 2.6 - Math.max(0, z - 2.05) * 1.4 + 0.02 * Math.sin(x * 7 + z * 5);
  };
  const cat = makeCat(); BD.add(set3(cat.g));
  const CATP = [0.82, 1.42];
  set3(BD); floor.castShadow = false;
  const zzz = sign(0.7, 0.7, 256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.font = '900 210px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 30; c.lineJoin = 'round'; c.strokeStyle = '#1d1b2e'; c.strokeText('z', 128, 118); c.fillStyle = '#bfe4ff'; c.fillText('z', 128, 118); });
  zzz.mesh.material.transparent = true;
  const zs = [0, 1, 2].map(() => { const m = zzz.mesh.clone(); m.renderOrder = 6; BD.add(m); return m; });

  // =============== flats: ten bedrooms, seven jolts
  const FL = zone('flats');
  const RW = 2.18, RH = 1.42, GAP = 0.2, rooms = [];
  const LOOK10 = ['tee', 'aud2', 'wayne', 'hoodie', 'dad20', 'mom20', 'aud1', 'kid3', 'teller', 'aud4'], WALL = ['#4f8fc0', '#c9705a', '#5fa58a', '#8a6cc0', '#c99a4a'];
  const ORDER = [0, 3, 4, 7, 1, 8, 5];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group(), col = i % 2, row = Math.floor(i / 2);
    g.position.set((col - 0.5) * (RW + GAP), 2.55 - row * (RH + GAP), 0);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(RW, RH, 0.05), new THREE.MeshBasicMaterial({color: '#232a55', toneMapped: false}));
    g.add(at(wall, 0, RH / 2, -0.75), at(box(RW, 0.08, 1.5, '#6b4a3a', 0), 0, 0.02, 0));
    const b = bedSide(1.75, false); b.scale.set(1, 0.6, 0.9); b.position.set(0.06, 0.04, -0.1); g.add(b);
    const cover = solid(new THREE.SphereGeometry(1, 22, 14).scale(0.66, 0.24, 0.78), WALL[(i + 2) % 5], 0.022); g.add(at(cover, 0.34, 0.46, 0.0));
    const p = person(g, LOOK10[i], 0.78), k = ORDER.indexOf(i);
    const bulb = at(new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), flat('#fff2b8')), 0.75, 1.18, 0.1), gl = at(glow('#ffd873', 1.9, 0.75), 0.75, 1.15, 0.12); g.add(bulb, gl);
    FL.add(g); rooms.push({g, wall, cover, p, bulb, gl, on: k < 0 ? 1e9 : B.seven - 0.1 + k * 0.19, c: WALL[i % 5], i});
  }
  const brick = canvasTex(512, 512, (c) => { c.fillStyle = '#7d3f46'; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { c.fillStyle = ['#94505a', '#8a4650', '#9c5862'][Math.floor(hash(x * 3 + y * 7) * 3)]; c.fillRect(x * 128 + (y % 2) * 64 + 5, y * 64 + 5, 118, 54); } }, [0.55, 0.55]);
  const strip = (w, h, x, y) => { const geo = new THREE.BoxGeometry(w, h, 0.5), uv = geo.attributes.uv, m = new THREE.Mesh(geo, lit('#ffffff', {map: brick})); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); FL.add(at(m, x, y, 0.62)); };
  const topY = 2.55 + RH, botY = 2.55 - 4 * (RH + GAP);
  for (const x of [-(RW + GAP), 0, RW + GAP]) strip(x ? GAP * 2.4 : GAP, topY - botY + 0.4, x ? x + Math.sign(x) * 0.14 : 0, (topY + botY) / 2);
  for (let r = 0; r <= 5; r++) strip(5.2, GAP, 0, 2.55 - (r - 1) * (RH + GAP) - GAP / 2);
  FL.add(at(box(5.7, 0.34, 1.1, '#5a2c36', 0.03), 0, topY + 0.3, 0.5));

  // =============== brain: a control room behind the eyes
  const BR = zone('brain');
  const wallB = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), lit('#9a62b4')); BR.add(at(wallB, 0, 3, -2.4), at(box(14, 0.2, 7, '#3a1c4c', 0), 0, -0.1, 0));
  for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.55 + hash(i) * 0.5, 0.17, 10, 26, 2 + hash(i * 3) * 2.4), lit(i % 2 ? '#b07cc8' : '#8a54a4')); m.position.set((hash(i * 5) - 0.5) * 7.5, hash(i * 7) * 7, -2.32); m.rotation.z = hash(i * 9) * 6; BR.add(m); }
  const screen = sign(3.3, 2.06, 1120, 700, (c, w, h, mode = 'why', v = 1, blink = 0) => {
    const man = (x, y, a, s) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.strokeStyle = c.fillStyle = '#ffffff'; c.lineWidth = 20; c.lineCap = 'round'; c.beginPath(); c.arc(0, -86, 34, 0, 7); c.fill(); c.beginPath(); for (const [p, q] of [[[0, -50], [0, 34]], [[0, -30], [-62, -74]], [[0, -30], [62, -74]], [[0, 34], [-48, 92]], [[0, 34], [48, 92]]]) { c.moveTo(...p); c.lineTo(...q); } c.stroke(); c.restore(); };
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (mode === 'why') {
      c.fillStyle = '#16305c'; c.fillRect(0, 0, w, h); c.fillStyle = '#7fd0ff';
      c.font = '900 400px Inter'; c.fillText('?', w / 2, h / 2 + 20); c.font = '900 200px Inter'; c.globalAlpha = 0.5; c.fillText('?', 230, 250); c.fillText('?', w - 230, 470); c.globalAlpha = 1;
    } else if (mode === 'gauge') {
      c.fillStyle = '#123a44'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.font = '900 118px Inter'; c.fillText('MUSCLES', w / 2, 130);
      c.fillStyle = '#0a2228'; c.beginPath(); c.roundRect(110, 250, w - 220, 200, 40); c.fill();
      c.fillStyle = v > 0.5 ? '#4fdc8a' : v > 0.2 ? '#ffb23f' : '#ff5a3c'; c.beginPath(); c.roundRect(130, 270, Math.max(60, (w - 260) * v), 160, 28); c.fill();
      c.fillStyle = '#ffffff'; c.font = '900 120px Inter'; c.fillText(v > 0.6 ? 'ON' : v > 0.12 ? 'RELAXING...' : 'OFF', w / 2, 570);
    } else {
      c.fillStyle = blink ? '#ff2f1f' : '#a3140c'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffffff'; c.font = '900 178px Inter'; c.fillText('FALLING!', w / 2, 555); man(w / 2, 235, 0.5 + v, 1.55);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(w / 2 + s * (210 + i * 80), 90 + i * 60, 16, 190); }
    }
  });
  BR.add(at(box(3.75, 2.5, 0.3, '#2a2140', 0.05), 0, 4.0, -1.75), at(screen.mesh, 0, 4.0, -1.58));
  for (const s of [-1, 1]) BR.add(at(cyl(0.09, 0.09, 2.4, '#2a2140', 8, 0.02), s * 1.3, 6.3, -1.8));
  const siren = at(solid(new THREE.SphereGeometry(0.26, 18, 10, 0, 7, 0, Math.PI / 2), new THREE.MeshBasicMaterial({color: '#7a1a14', toneMapped: false}), 0.03), 1.35, 5.26, -1.7), sirenG = at(glow('#ff3a22', 4.4, 0), 1.35, 5.4, -1.4); BR.add(siren, sirenG);
  BR.add(at(box(4.7, 1.15, 1.1, '#7f6cc9', 0.045), 0, 0.57, 0.55), at(box(4.9, 0.14, 1.3, '#a595ea', 0.04), 0, 1.2, 0.55));
  for (let i = 0; i < 9; i++) BR.add(at(cyl(0.085, 0.085, 0.08, flat(['#4fdc8a', '#ffb23f', '#7fd0ff'][i % 3]), 12, 0.015), -1.6 + (i % 5) * 0.27, 1.3, 0.42 + Math.floor(i / 5) * 0.3));
  const button = new THREE.Group(); BR.add(at(button, 0.98, 1.27, 0.62));
  button.add(at(cyl(0.5, 0.56, 0.16, '#f4c542', 26, 0.03), 0, 0.06, 0));
  const knob = solid(new THREE.SphereGeometry(0.4, 26, 14, 0, 7, 0, Math.PI / 2).scale(1, 0.8, 1), '#ff3a2e', 0.035); button.add(at(knob, 0, 0.13, 0));
  const plate = sign(1.35, 0.4, 540, 160, (c, w, h) => { c.fillStyle = '#1d1b2e'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd54a'; c.font = '900 98px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('WAKE UP', w / 2, h / 2 + 6); }); BR.add(at(plate.mesh, 0.98, 0.72, 1.115));
  const brain = createBrain(); BR.add(brain.mesh); brain.mesh.scale.setScalar(1.18);
  set3(BR);

  // =============== bedside table: what makes it more likely
  const TB = zone('table');
  TB.add(at(box(9, 0.26, 3.2, lit('#ffffff', {map: woodTex}), 0.03), 0, -0.13, 0), at(box(9, 2.6, 2.9, '#7a4a30', 0.03), 0, -1.6, -0.1), at(new THREE.Mesh(new THREE.PlaneGeometry(14, 12), lit('#2f3f86')), 0, 2, -3));
  TB.add(at(box(2.0, 2.0, 0.14, '#f4ead2', 0.03), 0.65, 2.45, -2.9), at(new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), flat('#1a1650')), 0.65, 2.45, -2.8), at(new THREE.Mesh(new THREE.CircleGeometry(0.4, 30), flat('#fff3cf')), 0.95, 2.65, -2.78), at(box(0.09, 1.8, 0.1, '#f4ead2', 0.01), 0.65, 2.45, -2.76), at(box(1.8, 0.09, 0.1, '#f4ead2', 0.01), 0.65, 2.45, -2.76));
  const mug = (col) => { const g = new THREE.Group(); g.add(at(cyl(0.36, 0.32, 0.62, col, 24, 0.03), 0, 0.31, 0), at(cyl(0.3, 0.3, 0.02, '#4a2a1a', 24, 0), 0, 0.622, 0)); const h = solid(new THREE.TorusGeometry(0.17, 0.05, 8, 20), col, 0.025); g.add(at(h, 0.42, 0.32, 0)); return g; };
  const mugs = [mug('#e2554a'), mug('#f4ead2'), mug('#2fa58a')]; mugs.forEach((m) => TB.add(m));
  const phone = new THREE.Group();
  const pScreen = sign(0.94, 1.78, 470, 890, (c, w, h, n = 1) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4a7fe0'); g.addColorStop(1, '#8a5bd0'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.textBaseline = 'middle';
    for (let i = 0; i < Math.min(n, 5); i++) { c.fillStyle = 'rgba(255,255,255,0.94)'; c.beginPath(); c.roundRect(28, 250 + i * 122, w - 56, 104, 26); c.fill(); c.fillStyle = ['#e2554a', '#2fa58a', '#f29a3a'][i % 3]; c.beginPath(); c.arc(86, 302 + i * 122, 32, 0, 7); c.fill(); c.fillStyle = '#8a90a8'; c.fillRect(140, 278 + i * 122, 240, 16); c.fillRect(140, 310 + i * 122, 170, 16); }
    c.fillStyle = '#ff3a2e'; c.beginPath(); c.roundRect(w / 2 - 120, 60, 240, 140, 70); c.fill(); c.fillStyle = '#ffffff'; c.font = '900 104px Inter'; c.textAlign = 'center'; c.fillText(n > 5 ? '99+' : String(n), w / 2, 136);
  });
  phone.add(at(box(1.06, 1.92, 0.12, '#1d1b2e', 0.02), 0, 0.96, 0), at(pScreen.mesh, 0, 0.96, 0.068)); TB.add(phone);
  const clock = new THREE.Group();
  const cFace = sign(1.42, 0.62, 710, 310, (c, w, h, on = 1) => { c.fillStyle = '#0c0c18'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff4a3a'; c.font = '900 250px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(on ? '3:07' : '3 07', w / 2, h / 2 + 12); });
  clock.add(at(box(1.62, 0.82, 0.6, '#3a4261', 0.035), 0, 0.41, 0), at(cFace.mesh, 0, 0.41, 0.31), at(glow('#ff4a3a', 2.6, 0.4), 0, 0.4, 0.34)); TB.add(clock);
  set3(TB);

  // =============== overlay
  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = '<div class="dim"></div><div class="alarm"></div><div class="flash"></div><div class="hook" id="h1"></div>';
  app.appendChild(ov);
  const [dim, alarmEl, flash, h1] = ['.dim', '.alarm', '.flash', '#h1'].map((q) => ov.querySelector(q));
  if (cfg.clean) ov.style.display = 'none';
  const HOOKS = [
    {a: 0, b: B.jolt, html: 'ALMOST ASLEEP...<br><span class="hot">THEN YOU FALL.</span>', f: 0},
    {a: B.hypnic, b: B.up, html: 'IT\u2019S CALLED A<br><span class="hot">HYPNIC JERK.</span>', f: 0.12},
    {a: B.up, b: B.nobody, html: 'UP TO <span class="hot">7 IN 10</span><br>KNOW THE FEELING.', f: 0.12},
    {a: B.nobody, b: B.theory, html: 'NOBODY KNOWS<br><span class="hot">EXACTLY WHY.</span>', f: 0.12},
    {a: B.theory, b: B.falling, html: 'ONE THEORY:<br><span class="good">MUSCLES RELAX...</span>', f: 0.12},
    {a: B.falling, b: B.yanks, html: 'YOUR BRAIN THINKS<br><span class="bad">YOU\u2019RE FALLING.</span>', f: 0.12},
    {a: B.yanks, b: B.coffee, html: 'SO IT YANKS YOU<br><span class="hot">AWAKE!</span>', f: 0.12},
    {a: B.coffee, b: B.stress, html: 'MORE LIKELY WITH<br><span class="bad">COFFEE</span>', f: 0.12},
    {a: B.stress, b: B.nights, html: 'MORE LIKELY WITH<br><span class="bad">STRESS</span>', f: 0.08},
    {a: B.nights, b: B.harmless, html: 'MORE LIKELY WITH<br><span class="bad">SHORT NIGHTS</span>', f: 0.08},
    {a: B.harmless, b: B.except_, html: 'USUALLY<br><span class="good">HARMLESS.</span>', f: 0.12},
    {a: B.except_, b: B.relax, html: 'EXCEPT FOR<br><span class="hot">THE CAT.</span>', f: 0.12},
    {a: B.relax, b: B.and_, html: 'SO RELAX.<br><span class="good">CLOSE YOUR EYES.</span>', f: 0.12},
    {a: B.and_, b: END + 1, html: '<span class="hot">AND...</span>', f: 0.1},
  ];
  const look = (z, px, py, pz, tx, ty, tz, fov) => { camera.position.set(X[z] + px, py, pz); camera.up.set(0, 1, 0); camera.lookAt(X[z] + tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); };
  const light = (sky1, gnd, hi, col, si, x, y, z, k) => { hemi.color.set(sky1); hemi.groundColor.set(gnd); hemi.intensity = hi; sun.color.set(col); sun.intensity = si; sun.target.position.set(X[k], 0, 0); sun.position.set(X[k] + x, y, z); };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3();
  const bounce = (s) => (s < 0 ? null : s < 0.16 ? 3.6 * (1 - s / 0.16) ** 1 : 0.16 * Math.abs(Math.sin((s - 0.16) * 13)) * Math.exp(-(s - 0.16) * 7));

  const render = (t) => {
    const shot = shotOf(t), j = lastJolt(t);
    F.visible = shot === 'fall'; BD.visible = shot === 'bed' || shot === 'cat'; FL.visible = shot === 'flats'; BR.visible = shot === 'brain'; TB.visible = shot === 'table';
    scene.background = shot === 'fall' || shot === 'flats' ? night : dark;
    let dimK = 0, red = 0, fl = 0;

    if (shot === 'fall') {
      // s: seconds relative to frame 0; negative at the end of the video, when she slides out of bed again
      const s = t < B.jolt ? t : t - END, k = s < 0 ? easeInOutCubic(1 + s / (END - B.and_)) : 1;
      light('#d8d0ff', '#5a48a8', 1.5, '#ffe2bc', 1.6, 3, 7, 8, 'fall');
      look('fall', 0.1 * Math.sin(t * 9) * (s > 0 ? 1 : 0), 0, 11, 0, 0, 0, 42);
      const px = lerp(-0.7, -0.05, k) + 0.1 * Math.sin(s * 2.1) * k, py = lerp(1.95, -1.0, k) - 0.3 * Math.max(0, s), pz = lerp(-1.6, 0.4, k);
      faller.position.set(px, py, pz);
      faller.scale.setScalar(lerp(0.5, 1.08, k));
      faller.rotation.z = lerp(1.35, 0.42, k) + 0.2 * Math.sin(s * 3.1) * k;
      const w = 16 * Math.sin(t * 19), w2 = 16 * Math.sin(t * 17 + 1);
      fallP.set(k > 0.25 ? {expr: 'shock', armL: [128 + w, 150 - w], armR: [132 + w2, 118 - w2], walk: t * 15, lookX: 0.15} : {expr: 'closed', armL: [40, 30], armR: [40, 30]});
      catF.g.position.set(-0.35, 0.02, 0.92); catF.g.rotation.set(0.42, 0.22, 0);
      catF.set('sit', k > 0.3 ? 'shock' : 'sleep', {look: -0.1}); catF.head.rotation.x = 0.35;
      // the quilt she is still holding, from the bed down to her hand
      F.updateMatrixWorld(true);
      const a = isleBed.localToWorld(V.set(0.6, 0.72, 0.5)).clone(), hand = faller.localToWorld(new THREE.Vector3(1.0, 0.42, -0.05)).clone(), pa = ribGeo.attributes.position;
      for (let r = 0; r <= RIB; r++) for (let q = 0; q <= 5; q++) {
        const u = r / RIB, wv = Math.sin(u * 7 - t * 9) * 0.26 * Math.sin(u * Math.PI), wid = lerp(0.95, 0.42, u) * (q / 5 - 0.5);
        const cx = lerp(a.x, hand.x, u) + 1.05 * Math.sin(u * Math.PI) * k + wv, cy = lerp(a.y, hand.y, u * u * 0.5 + u * 0.5) + 0.1 * wv, cz = lerp(a.z, hand.z, u) + 0.5 * Math.sin(u * Math.PI);
        pa.setXYZ(r * 6 + q, cx + wid * 0.9, cy + wid * 0.35, cz + 0.12 * Math.sin(q * 1.6 + u * 9 - t * 6));
      }
      pa.needsUpdate = true; ribGeo.computeVertexNormals();
      loose.forEach(({m, x, y, z, k: i}) => { m.position.set(lerp(-0.3, x, k) + 0.08 * Math.sin(s * 3 + i), lerp(1.45, y, k) + 0.14 * k * Math.sin(s * 2.3 + i * 2), lerp(-2.4, z, k)); m.scale.setScalar(lerp(0.4, 1, k)); m.rotation.set(0.5 + 0.5 * Math.sin(s * 1.7 + i), 0.4 * Math.sin(s * 1.3 + i * 3), 0.5 * i + 0.9 * s); });
      for (let i = 0; i < NST; i++) { const sp = 9 + hash(i) * 8, y = ((hash(i * 3) * 14 + s * sp) % 14 + 14) % 14 - 7; streaks.setMatrixAt(i, M4.compose(P.set((hash(i * 5) - 0.5) * 7.4, y, -1 - hash(i * 7) * 4), Q.identity(), S.set(1, 0.5 + hash(i * 9) * 1.3, 1))); }
      streaks.instanceMatrix.needsUpdate = true;
      puffs.forEach((g, i) => { const front = i >= 5, sp = front ? 7 : 2.4, y = ((hash(i * 4 + 1) * 15 + s * sp) % 15 + 15) % 15 - 7.5; g.position.set((i % 2 ? 1 : -1) * (front ? 3.1 : 2.3 + hash(i) * 1.5), y, front ? 1.6 : -6); g.scale.setScalar(front ? 0.8 : 1.15); });
    }

    if (shot === 'bed' || shot === 'cat') {
      const kick = Math.max(-0.4, kickAt(j)), up = shot === 'cat' || j < 0 ? 0 : j < 0.12 ? smooth(j / 0.12) : 1 - sm(j, 0.7, 0.5), calm = t >= B.relax;
      const off = calm ? sm(t, B.close + 0.25, 0.25) : 0;
      light('#cfd8ff', '#584a90', lerp(1.35, 0.85, off), '#ffe0ae', lerp(1.75, 0.55, off), 4, 9, 4.5, 'bed');
      shade.material = off > 0.5 ? lampOff : lampOn; lampGlow.material.opacity = 0.7 * (1 - off); dimK = 0.3 * off;
      const shake = j >= 0 ? 0.13 * Math.exp(-j * 8) : 0;
      const doze = t > B.drift - 0.2 && t < B.muscles, dk = sm(t, B.drift - 0.1, 1.05); // close on her face as she drifts off
      if (doze) look('bed', 0, lerp(4.9, 4.6, dk), lerp(1.6, 1.35, dk), 0.05, 0.75, -1.2, 42);
      else if (shot === 'bed') { const push = calm ? sm(t, B.relax, 1.8) : 0; look('bed', shake * Math.sin(t * 80), lerp(8.0, 7.3, push), lerp(4.9, 4.4, push) + shake * Math.sin(t * 67), 0, 0.5, lerp(-0.3, -0.35, push), 42); }
      else look('bed', 0.35 + shake * Math.sin(t * 80), 2.15, 5.0, 0.4, 1.42, 1.0, 41);
      if (shot === 'cat') { sleeper.rotation.x = -0.18; sleeper.position.set(-0.4, -0.42, -1.05); }
      else { sleeper.rotation.x = -Math.PI / 2 + 0.17 + 0.5 * up; sleeper.position.set(0, 0.88 + 0.25 * Math.max(0, kick), 0.82); }
      const jolted = j >= 0 && j < 1.3 && !calm;
      sleepP.set(doze ? {expr: dk < 0.52 ? 'bored' : 'closed', tilt: Math.round(12 * dk), armL: [Math.round(lerp(120, 52, dk)), Math.round(lerp(150, 8, dk))], armR: [52, 8]} : shot === 'cat' ? {expr: 'grin', armL: [30, 150], armR: [30, 150]} : jolted ? {expr: 'shock', armL: [120 + 14 * Math.sin(t * 22), 160], armR: [120 - 14 * Math.sin(t * 22), 160]} : {expr: calm && t < B.close ? 'grin' : 'closed', armL: [52, 8], armR: [52, 8]});
      const pa = qGeo.attributes.position;
      for (let i = 0; i < pa.count; i++) { const x = qBase[i * 3], z = 0.88 - qBase[i * 3 + 1]; pa.setXYZ(i, Math.sign(x) * Math.min(1.56, Math.abs(x)), quiltY(x, z, kick, t, up), z); }
      pa.needsUpdate = true; qGeo.computeVertexNormals();
      const pts = []; for (let i = 0; i <= 18; i++) { const x = -1.5 + i / 6; pts.push(new THREE.Vector3(x, quiltY(x, -0.6, kick, t, up) + 0.03, -0.62)); }
      hem.geometry.dispose(); hem.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.115, 10);
      // the cat: asleep on the quilt, in the air, or sitting with a helmet
      const rest = quiltY(CATP[0], CATP[1], kick, t) + 0.02, wears = t >= B.cat - 0.1;
      if (shot === 'cat') {
        const s = t - B.except_, fall = clamp01(s / 0.2), sq = s > 0.2 ? Math.exp(-(s - 0.2) * 9) * Math.cos((s - 0.2) * 24) : 0;
        cat.g.position.set(CATP[0] - 0.12, rest + 2.6 * (1 - fall * fall), CATP[1] + 0.25); cat.g.rotation.set(0, -0.1, 0); cat.g.scale.set(1.16 * (1 + 0.16 * sq), 1.16 * (1 - 0.24 * sq), 1.16 * (1 + 0.16 * sq));
        const wear = clamp01((t - B.cat + 0.12) / 0.16), hs = t - B.cat - 0.04;
        cat.set(fall < 1 ? 'fly' : 'sit', fall < 1 ? 'shock' : 'bored', {wear, look: t > B.cat + 0.5 ? 0 : -0.4});
        if (hs > 0) cat.head.position.y -= 0.11 * Math.exp(-hs * 9) * Math.cos(hs * 22);
      } else if (j >= 0 && j < FLIGHT && !calm) {
        const u = j / FLIGHT, h = 4 * u * (1 - u);
        cat.g.position.set(lerp(CATP[0], 0.05, h), rest + 4.35 * h, lerp(CATP[1], 3.05, h));
        cat.g.lookAt(camera.position); cat.g.rotateX(-0.5); cat.g.rotateZ(0.9 * Math.sin(u * 7) + 0.3); cat.g.scale.setScalar(1.12);
        cat.set('fly', 'shock');
      } else {
        const s = j - FLIGHT, sq = !calm && s >= 0 ? Math.exp(-s * 8) * Math.cos(s * 20) : 0;
        cat.g.position.set(CATP[0], rest, CATP[1]); cat.g.rotation.set(-0.35, -0.25, 0); cat.g.scale.set(1.12 * (1 + 0.15 * sq), 1.12 * (1 - 0.3 * sq), 1.12 * (1 + 0.15 * sq));
        cat.set('curl', !calm && s >= 0 ? 'bored' : 'sleep', {breathe: Math.sin(t * 2.4), wear: wears ? 1 : 0});
      }
      const showZ = shot === 'bed' && (doze ? dk > 0.5 : calm ? t > B.close : j > 1.25 || j < 0 || t >= B.harmless && t < B.oops);
      zs.forEach((m, i) => { const u = ((t * 0.55 + i / 3) % 1); m.visible = showZ; m.position.set(0.62 + 0.75 * u, 1.35 + 0.25 * u, -1.35 - 0.6 * u); m.scale.setScalar(0.3 + 0.45 * u); m.quaternion.copy(camera.quaternion); });
      fl = j >= 0 && !calm ? 0.55 * Math.exp(-j * 16) : 0;
    }

    if (shot === 'flats') {
      light('#aab4ff', '#4a4090', 1.35, '#cdd6ff', 1.1, 3, 8, 12, 'flats');
      const k = sm(t, B.up, 2.6);
      look('flats', 0, 0.98, lerp(14.9, 14.1, k), 0, 0.98, 0, 40);
      rooms.forEach(({wall, cover, p, bulb, gl, on, c, i}) => {
        const s = t - on, a = s >= 0, up = a ? pop(t, on, 0.22) : 0, hop = a ? 0.16 * Math.exp(-s * 6) * Math.abs(Math.sin(s * 16)) : 0;
        wall.material.color.set(a ? c : '#232a55'); bulb.visible = gl.visible = a;
        p.mesh.rotation.z = lerp(Math.PI / 2, 0.06, clamp01(up)); p.mesh.position.set(lerp(0.52, -0.2, clamp01(up)), lerp(0.56, -0.12, clamp01(up)) + hop, lerp(0.56, 0.1, clamp01(up)));
        p.set(a ? {expr: 'shock', armL: [118 + 10 * Math.sin(t * 20 + i), 150], armR: [118 - 10 * Math.sin(t * 20 + i), 150]} : {expr: 'closed', armL: [16, 6], armR: [16, 6]});
        cover.position.y = 0.46 + hop * 0.5; cover.scale.y = 1 + 0.35 * clamp01(up);
      });
    }

    if (shot === 'brain') {
      const al = t >= B.falling, drowse = clamp01((t - B.theory - 0.3) / 2.6);
      light('#ffd9f2', '#5a3a80', al ? 1.05 : 1.35, '#fff0d8', al ? 1.1 : 1.6, 3.5, 9, 7, 'brain');
      const k = sm(t, B.nobody, 5), z = sm(t, B.falling, 0.25), sh = t >= B.press ? 0.12 * Math.exp(-(t - B.press) * 9) : 0;
      look('brain', sh * Math.sin(t * 83) + 0.22 * z, lerp(3.35, 3.2, k), lerp(9.6, 9.0, k) - 0.5 * z, 0.05 + 0.17 * z, lerp(3.35, 3.2, k) + sh * Math.sin(t * 71), 0, 41);
      const val = keyed([[B.theory, 1], [B.drift, 0.92], [B.muscles, 0.55], [B.falling - 0.25, 0.03]], t);
      const bl = Math.floor(t * 9) % 2;
      if (al) screen.repaint('fall', 0.25 * Math.sin(t * 12), bl); else if (t >= B.theory) screen.repaint('gauge', Math.round(val * 200) / 200); else screen.repaint('why');
      siren.material.color.set(al && bl ? '#ff5a3c' : '#7a1a14'); sirenG.material.opacity = al ? 0.45 + 0.4 * bl : 0; red = al ? 0.35 + 0.25 * Math.sin(t * 19) : 0;
      const slam = clamp01((t - B.press + 0.12) / 0.12), wind = sm(t, B.yanks, 0.35);
      brain.mesh.position.set(lerp(-0.5, -0.12, wind), 0.86 + (al && t < B.yanks ? 0.1 * Math.abs(Math.sin(t * 15)) : 0) + 0.25 * Math.sin(Math.PI * clamp01((t - B.press + 0.3) / 0.35)), -0.35);
      brain.draw(t < B.theory ? {expr: 'shrug', armL: [105, 150], armR: [105, 150], lookX: Math.round(Math.sin(t * 2.4)), lookY: -0.6}
        : !al ? {expr: 'sleepy', lid: Math.round(lerp(0.1, 1.2, drowse) * 20) / 20, armL: [70, 135], armR: [24, 12], mug: 1}
          : t < B.yanks ? {expr: 'shock', armL: [140 + 5 * Math.round(3 * Math.sin(t * 21)), 165], armR: [140 - 5 * Math.round(3 * Math.sin(t * 21)), 165]}
            : {expr: 'angry', armL: [40, 100], armR: slam < 1 ? [Math.round(lerp(150, 95, slam)), Math.round(lerp(175, 55, slam))] : [80, 42], lookX: 0.7, lookY: 0.5});
      knob.scale.y = 1 - 0.55 * slam;
      fl = t >= B.press ? 0.4 * Math.exp(-(t - B.press) * 14) : 0;
    }

    if (shot === 'table') {
      light('#c4ccff', '#5a4a90', 1.35, '#ffe0b8', 1.7, 3, 7, 7, 'table');
      const k = sm(t, B.coffee, 2.6), hit = [B.coffee + 0.08, B.stress + 0.02, B.nights + 0.02].reduce((m, a) => (t > a + 0.16 ? Math.max(m, Math.exp(-(t - a - 0.16) * 12)) : m), 0);
      look('table', 0.05 * hit * Math.sin(t * 90), 2.0, lerp(7.7, 7.2, k), 0, 1.55 + 0.06 * hit * Math.sin(t * 77), 0, 42);
      mugs.forEach((m, i) => { const y = bounce(t - B.coffee + 0.05 - i * 0.12); m.visible = y !== null; if (y !== null) m.position.set(-0.98 + 0.05 * (i % 2), i * 0.64 + y, 0.1); m.rotation.y = 0.5 + i * 0.5; m.rotation.z = 0.03 * Math.sin(i * 2 + 1); });
      const py = bounce(t - B.stress + 0.05), n = t < B.stress + 0.2 ? 1 : Math.min(6, 1 + Math.floor((t - B.stress - 0.2) / 0.09)); phone.visible = py !== null;
      if (py !== null) { pScreen.repaint(n); phone.position.set(0.62 + 0.015 * Math.sin(t * 95), py, -0.75); phone.rotation.set(-0.14, -0.12, 0.03 + 0.012 * Math.sin(t * 88)); }
      const cy = bounce(t - B.nights + 0.05); clock.visible = cy !== null; if (cy !== null) { cFace.repaint(Math.floor(t * 2) % 2 ? 1 : 0); clock.position.set(0.62, cy, 0.82); clock.rotation.y = -0.12; }
    }

    renderer.render(scene, camera);
    if (cfg.clean) return {};
    dim.style.opacity = dimK; alarmEl.style.opacity = red; flash.style.opacity = fl;
    const hk = HOOKS.find((q) => t >= q.a && t < q.b);
    if (hk) {
      if (h1.dataset.k !== hk.html) { h1.innerHTML = hk.html; h1.dataset.k = hk.html; }
      h1.style.opacity = hk.f ? clamp01((t - hk.a) / 0.08) : 1;
      h1.style.transform = `scale(${0.8 + 0.2 * (hk.f ? pop(t, hk.a, 0.3) : 1)})`;
    } else h1.style.opacity = 0;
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
