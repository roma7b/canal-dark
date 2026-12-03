import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import {at, ball, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';

// British Airways 5390, 1990: a cockpit windscreen blows out and the captain is sucked
// halfway out; the crew hold his legs until landing. New short format (hook < 2 s, title on
// screen at frame 0). Built from sims/gimli; generic jet, no airline logo. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'ba5390', subtitle: ''}, director: {enabled: false}, watermark: ''};

const frac = (x) => x - Math.floor(x);
const hsh = (i, k = 0) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const pop = (t, t0, d = 0.35) => prog(t, t0, t0 + d, easeOutBack);
const inOut = (t, a, b, f = 0.25) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const blink = (t, ph = 0) => frac((t + ph) / 3.3) < 0.05;
const lin = (x) => clamp01(x);

const LINES = [];
for (const w of WORDS) (LINES[w.line] ||= []).push(w);
const L = (n) => ({a: LINES[n][0].a, b: LINES[n][LINES[n].length - 1].b});
const W = (n, p, k = 0) => {
  const m = LINES[n].filter((x) => norm(x.w).startsWith(norm(p)));
  if (!m[k]) throw new Error(`word "${p}" #${k} not in line ${n}`);
  return m[k].a;
};
const CAPS = [];
for (const ws of LINES) {
  for (let i = 0; i < ws.length; i++) {
    const g = [ws[i]];
    if (norm(ws[i].w).length <= 3 && i + 1 < ws.length && !/[.?!,:]$/.test(ws[i].w)) g.push(ws[++i]);
    const next = ws[i + 1];
    CAPS.push({
      a: g[0].a - 0.04,
      b: next ? next.a - 0.04 : g[g.length - 1].b + 0.3,
      text: g.map((x) => x.w).join(' ').replace(/[.,:]+$/, ''),
      hot: g.some((x) => TL.accent.includes(norm(x.w))),
    });
  }
}

const T = {
  blew: W(0, 'blew'),
  captain0: W(0, 'captain'),
  seventeen: W(1, 'seventeen'),
  window: W(1, 'window'),
  sucked: W(1, 'sucked'),
  grabbed: W(2, 'grabbed'),
  another: W(2, 'another'),
  held2: W(2, 'held'),
  outside: W(3, 'outside'),
  roar: W(3, 'roar'),
  inside: W(4, 'inside'),
  alone: W(4, 'alone'),
  eighty: W(4, 'eighty'),
  dead: W(5, 'dead'),
  anyway: W(5, 'anyway'),
  twenty: W(6, 'twenty'),
  landed: W(6, 'landed'),
  southampton: W(6, 'southampton'),
  alive: W(7, 'alive'),
  frostbite: W(8, 'frostbite'),
  flying: W(8, 'flying'),
  five: W(8, 'five'),
  cause: W(9, 'cause'),
  wrong: W(9, 'wrong'),
  bolts: W(9, 'bolts'),
};

const cutAt = (n) => L(n).a - 0.12;
const SHOTS = [
  {id: 'hook', start: 0},
  {id: 'intro', start: cutAt(1)},
  {id: 'crew', start: cutAt(2)},
  {id: 'wind', start: cutAt(3)},
  {id: 'pilot', start: cutAt(4)},
  {id: 'dead', start: cutAt(5)},
  {id: 'land', start: cutAt(6)},
  {id: 'alive', start: cutAt(8)},
  {id: 'cause', start: cutAt(9)},
];
SHOTS.forEach((s, i) => (s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].start : TL.duration));
const SH = Object.fromEntries(SHOTS.map((s) => [s.id, s]));
const HOOK = ['THE CAPTAIN WAS', 'SUCKED OUT'];

const TD = SH.land.start + 0.9;
const STOP_X = 6;
const planeX = (t) => {
  if (t < TD) return lerp(-95, -42, prog(t, SH.land.start - 0.2, TD, lin));
  return lerp(-42, STOP_X, prog(t, TD, T.southampton + 1.2, easeOutCubic));
};
const planeY = (t) => (t < TD ? lerp(9, 0, prog(t, SH.land.start - 0.2, TD, (x) => 1 - (1 - clamp01(x)) ** 1.6)) : 0);

/** keys: [t, px, py, pz, tx, ty, tz, fov?] */
const camPath = (keys) => (t) => {
  if (t <= keys[0][0]) return keys[0];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t <= b[0]) {
      const k = easeInOutCubic((t - a[0]) / (b[0] - a[0]));
      return a.map((v, j) => lerp(v ?? 50, b[j] ?? v ?? 50, k));
    }
  }
  return keys[keys.length - 1];
};

const canvasTex = (w, h, paint, repeat) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  paint(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
};
const glowTex = canvasTex(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
const glow = (color, size, opacity = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}));
  s.scale.setScalar(size);
  return s;
};
const woodTex = (base, seed, repeat) =>
  canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    const r = rng(seed);
    for (let y = 0; y < h; y += 32) {
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.fillRect(0, y, w, 3);
      c.fillRect(r() * w, y, 3, 32);
      for (let i = 0; i < 5; i++) {
        c.fillStyle = `rgba(${r() > 0.5 ? '255,240,210' : '60,30,10'},0.08)`;
        c.fillRect(0, y + 4 + r() * 24, w, 2);
      }
    }
  }, repeat);
const lerpCol = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp01(k)).getHexString();

// a child's face for the photo wall and the scrapbook
const kidFace = (c, x, y, r, i) => {
  const hair = ['#2a1d16', '#5a3a22', '#c98a3a', '#7a4a2a', '#1d1b2e', '#a0522d'][i % 6];
  c.lineWidth = Math.max(2, r * 0.12);
  c.strokeStyle = INK;
  if (i % 3 === 1) {
    c.fillStyle = hair;
    c.beginPath();
    c.ellipse(x, y + r * 0.2, r * 1.15, r * 1.2, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#fbf6ec';
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = hair;
  c.fillRect(x - r, y - r, 2 * r, r * (0.55 + 0.15 * (i % 2)));
  c.restore();
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = INK;
  for (const sd of [-1, 1]) {
    c.beginPath();
    c.ellipse(x + sd * r * 0.35, y + r * 0.05, r * 0.09, r * 0.13, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.beginPath();
  c.arc(x, y + r * 0.35, r * 0.25, 0.15 * Math.PI, 0.85 * Math.PI);
  c.stroke();
};

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 400);
  const hemi = new THREE.HemisphereLight('#ffffff', '#7a6a8a', 1.2);
  const sun = new THREE.DirectionalLight('#ffffff', 1.8);
  sun.position.set(-4, 6, 7);
  const warm = new THREE.PointLight('#ffb347', 0, 8, 1.6);
  scene.add(hemi, sun, warm);

  const chars = [];
  const mkChar = (look, parent, h = 1.9) => {
    const ch = createChar(THREE, look);
    ch.shadow = blobShadow(0.42 * (h / 2));
    parent.add(ch.mesh, ch.shadow);
    ch.place = (x, y, z, vis = true, s = 1) => {
      ch.mesh.scale.setScalar((h / 2) * s);
      ch.mesh.position.set(x, y, z);
      ch.shadow.position.set(x, y + 0.012, z);
      ch.shadow.scale.set(s, s * 0.55, s);
      ch.mesh.visible = ch.shadow.visible = vis && s > 0.01;
    };
    const raw = ch.draw;
    ch.draw = (s) => {
      // skip the canvas redraw when nothing changed: big crowds stay cheap
      const k = JSON.stringify(s);
      if (k === ch.last) return;
      ch.last = k;
      raw(s);
    };
    chars.push(ch);
    return ch;
  };
  const cutouts = [];
  const cutout = (parent, w, h, paint, opts = {}) => {
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * 300);
    cv.height = Math.round(h * 300);
    const c = cv.getContext('2d');
    c.lineJoin = 'round';
    c.lineCap = 'round';
    paint(c, cv.width, cv.height);
    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, opts.center ? 0 : h / 2, 0);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: t, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false}));
    m.visible = false;
    parent.add(m);
    m.show = (x, y, z, k, rz = 0) => {
      m.visible = k > 0.01;
      m.position.set(x, y, z);
      m.scale.setScalar(Math.max(0.01, k));
      m.rz = rz;
    };
    m.billboard = !opts.flat;
    cutouts.push(m);
    return m;
  };
  const ink = (c, lw) => {
    c.lineWidth = lw;
    c.strokeStyle = INK;
    c.stroke();
  };
  const ttext = (c, str, x, y, size, col, weight = 900, maxW = 0.92) => {
    c.font = `${weight} ${size}px Inter`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const fit = (c.canvas.width * maxW) / c.measureText(str).width;
    if (fit < 1) c.font = `${weight} ${Math.floor(size * fit)}px Inter`;
    c.fillStyle = col;
    c.fillText(str, x, y);
  };
  const ground = (parent, mat, size = 80) => {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    g.rotation.x = -Math.PI / 2;
    parent.add(g);
    return g;
  };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), COL = new THREE.Color();
  const pool = (geo, mat, n, parent) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.frustumCulled = false;
    m.count = 0;
    parent.add(m);
    m.k = 0;
    m.begin = () => (m.k = 0);
    m.push = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, col) => {
      if (m.k >= n) return;
      P.set(x, y, z);
      Q.setFromEuler(E.set(rx, ry, rz));
      S.set(sx, sy, sz);
      M4.compose(P, Q, S);
      if (col) m.setColorAt(m.k, COL.set(col));
      m.setMatrixAt(m.k++, M4);
    };
    m.end = () => {
      m.count = m.k;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    };
    return m;
  };
  const window2 = (w, h, glass = '#a8d4f0', trim = '#ffffff', panes = 2, scene2) =>
    sign(w, h, Math.round(w * 200), Math.round(h * 200), (c, cw, ch) => {
      c.fillStyle = trim;
      c.fillRect(0, 0, cw, ch);
      const b = 14;
      c.fillStyle = glass;
      c.fillRect(b, b, cw - 2 * b, ch - 2 * b);
      if (scene2) scene2(c, cw, ch, b);
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.beginPath();
      c.moveTo(b + 20, ch - b);
      c.lineTo(b + 70, b);
      c.lineTo(b + 100, b);
      c.lineTo(b + 50, ch - b);
      c.fill();
      c.fillStyle = trim;
      for (let i = 1; i < panes; i++) c.fillRect((cw * i) / panes - 5, 0, 10, ch);
      c.fillRect(0, ch * 0.42 - 5, cw, 10);
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.strokeRect(4, 4, cw - 8, ch - 8);
    });
  const spires = (c, w, h, col, base = 1) => {
    // a generic old-town skyline: towers with pointed roofs and a castle on a hill
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(0, h);
    c.quadraticCurveTo(w * 0.25, h * (base - 0.25), w * 0.5, h * (base - 0.22));
    c.quadraticCurveTo(w * 0.75, h * (base - 0.2), w, h * (base - 0.05));
    c.lineTo(w, h);
    c.fill();
    const tower = (x, tw, th, roof) => {
      c.fillRect(x - tw / 2, h * base - th, tw, th);
      c.beginPath();
      c.moveTo(x - tw * 0.65, h * base - th);
      c.lineTo(x, h * base - th - roof);
      c.lineTo(x + tw * 0.65, h * base - th);
      c.fill();
    };
    for (let i = 0; i < 14; i++) tower(w * (0.05 + i * 0.068), w * 0.025, h * (0.18 + 0.12 * hsh(i, 9)), h * 0.1);
    c.fillRect(w * 0.38, h * (base - 0.5), w * 0.24, h * 0.28);
    tower(w * 0.45, w * 0.03, h * 0.62, h * 0.16);
    tower(w * 0.5, w * 0.035, h * 0.72, h * 0.2);
    tower(w * 0.56, w * 0.03, h * 0.6, h * 0.15);
  };

  const puffTex = canvasTex(128, 128, (c) => {
    const B = [[64, 70, 40], [40, 60, 26], [88, 58, 28], [64, 44, 26]];
    c.strokeStyle = 'rgba(29,27,46,0.5)';
    c.lineWidth = 6;
    for (const [x, y, rr] of B) {
      c.beginPath();
      c.arc(x, y, rr, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = '#ffffff';
    for (const [x, y, rr] of B) {
      c.beginPath();
      c.arc(x, y, rr - 2, 0, Math.PI * 2);
      c.fill();
    }
  });
  const puffs = (parent, n, color = '#ffffff') =>
    Array.from({length: n}, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({map: puffTex, color, transparent: true, depthWrite: false}));
      s.visible = false;
      parent.add(s);
      return s;
    });

  // ---------------------------------------------------------------- the jet (nose +x, fuselage centre at y = 0)
  const bodyTex = canvasTex(512, 1024, (c, w, h) => {
    c.fillStyle = '#f7f7f4';
    c.fillRect(0, 0, w, h);
    // canvas y runs from the tail (top) to the nose (bottom); u = 0 is the +z side
    for (const u0 of [0.06, 0.44]) {
      c.fillStyle = '#c0392b';
      c.fillRect(w * (u0 - 0.035), h * 0.08, w * 0.012, h * 0.86);
      c.fillStyle = '#2b3550';
      for (let y = h * 0.12; y < h * 0.86; y += 26) {
        c.beginPath();
        c.roundRect(w * u0 - 7, y, 14, 17, 5);
        c.fill();
      }
      c.fillStyle = '#8a8f9a';
      c.fillRect(w * u0 - 9, h * 0.78, 18, 42);
    }
    c.fillStyle = '#c9ccd4';
    c.fillRect(w * 0.7, 0, w * 0.1, h);
  });
  const makePlane = (parent) => {
    const g = new THREE.Group();
    const P1 = {g, cws: []};
    const white = toon('#ffffff', {map: bodyTex});
    const fus = solid(new THREE.CylinderGeometry(0.55, 0.55, 7.0, 28).rotateZ(Math.PI / 2), white, 0.035);
    g.add(fus);
    const nose = solid(new THREE.SphereGeometry(0.55, 24, 16), '#f7f7f4', 0.035);
    nose.scale.set(1.7, 1, 1);
    g.add(at(nose, 3.5, 0, 0));
    for (const sd of [-1, 1]) {
      const cw = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), new THREE.MeshBasicMaterial({color: '#1d2438', side: THREE.DoubleSide}));
      P1.cws.push(cw);
      cw.position.set(4.05, 0.2, sd * 0.42);
      cw.rotation.y = sd > 0 ? 0.55 : Math.PI - 0.55;
      g.add(cw);
    }
    const tail = solid(new THREE.ConeGeometry(0.55, 1.7, 24).rotateZ(Math.PI / 2), '#f7f7f4', 0.035);
    tail.scale.set(1, 0.85, 1);
    g.add(at(tail, -4.35, 0.08, 0));
    for (const sd of [-1, 1]) {
      const wing = solid(new THREE.BoxGeometry(1.5, 0.09, 3.7), '#dfe2e8', 0.03);
      wing.position.set(0.15, -0.28, sd * 2.25);
      wing.rotation.set(sd * 0.07, sd * 0.38, 0);
      g.add(wing);
      const stab = solid(new THREE.BoxGeometry(0.8, 0.06, 1.6), '#dfe2e8', 0.025);
      stab.position.set(-4.3, 0.18, sd * 0.95);
      stab.rotation.y = sd * 0.4;
      g.add(stab);
    }
    const fin = new THREE.Shape();
    fin.moveTo(0, 0);
    fin.lineTo(1.6, 0);
    fin.lineTo(0.6, 2.0);
    fin.lineTo(-0.15, 2.0);
    fin.closePath();
    const finGeo = new THREE.ExtrudeGeometry(fin, {depth: 0.08, bevelEnabled: false});
    finGeo.translate(-5.0, 0.3, -0.04);
    g.add(solid(finGeo, '#c0392b', 0.03));
    // engines: +z is the right engine
    P1.engines = [];
    for (const sd of [-1, 1]) {
      const e = new THREE.Group();
      e.add(solid(new THREE.CylinderGeometry(0.3, 0.26, 1.15, 18).rotateZ(Math.PI / 2), '#c9ccd4', 0.03));
      const intake = new THREE.Mesh(new THREE.CircleGeometry(0.24, 18), new THREE.MeshBasicMaterial({color: '#1d1b2e'}));
      intake.rotation.y = Math.PI / 2;
      e.add(at(intake, 0.58, 0, 0));
      e.add(at(box(0.5, 0.3, 0.08, '#c9ccd4', 0.015), 0.1, 0.3, 0));
      const ex = glow('#bfe6ff', 0.9, 0.5);
      e.add(at(ex, -0.75, 0, 0));
      e.ex = ex;
      e.position.set(0.85, -0.62, sd * 1.75);
      g.add(e);
      P1.engines.push(e);
    }
    // landing gear: two main bogies and the nose wheel
    P1.gear = new THREE.Group();
    g.add(P1.gear);
    for (const sd of [-1, 1]) {
      P1.gear.add(at(box(0.08, 0.6, 0.08, '#8a8f9a', 0.01), 0.1, -0.75, sd * 0.75));
      for (const dx of [-0.18, 0.18]) P1.gear.add(at(cyl(0.16, 0.16, 0.14, '#2b2d42', 14, 0.015).rotateX(Math.PI / 2), 0.1 + dx, -1.05, sd * 0.75));
    }
    P1.noseGear = new THREE.Group();
    P1.noseGear.add(at(box(0.07, 0.55, 0.07, '#8a8f9a', 0.01), 0, -0.27, 0));
    P1.noseGear.add(at(cyl(0.14, 0.14, 0.12, '#2b2d42', 14, 0.015).rotateX(Math.PI / 2), 0, -0.55, 0));
    P1.noseGear.position.set(3.1, -0.5, 0);
    g.add(P1.noseGear);
    // the ram air turbine: a tiny propeller that drops out of the belly
    P1.rat = new THREE.Group();
    P1.rat.add(at(box(0.05, 0.3, 0.05, '#8a8f9a', 0.01), 0, -0.15, 0));
    P1.ratProp = new THREE.Group();
    P1.ratProp.add(box(0.02, 0.36, 0.06, '#e8b53a', 0.01));
    P1.ratProp.add(box(0.02, 0.06, 0.36, '#e8b53a', 0.01));
    P1.ratProp.position.set(0.05, -0.32, 0);
    P1.rat.add(P1.ratProp);
    P1.rat.position.set(1.6, -0.45, 0.35);
    g.add(P1.rat);
    parent.add(g);
    return P1;
  };

  // ===================================================================== the sky: a jet at 41,000 ft, later low over the prairie
  const sky = new THREE.Group();
  const K = {};
  {
    const g = sky;
    K.plane = makePlane(g);
    K.groundMat = toon('#ffffff', {map: canvasTex(512, 512, (c, w, h) => {
      const r = rng(21);
      const cols = ['#9cbf6a', '#c9b56a', '#7fa85a', '#d9c98a', '#86b06a', '#b8a45a'];
      for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) {
        c.fillStyle = cols[Math.floor(r() * cols.length)];
        c.fillRect(x, y, 64, 64);
      }
      c.strokeStyle = 'rgba(80,60,30,0.35)';
      c.lineWidth = 3;
      for (let i = 0; i <= w; i += 64) {
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i, h);
        c.moveTo(0, i);
        c.lineTo(w, i);
        c.stroke();
      }
    }, [40, 40])});
    K.ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), K.groundMat);
    K.ground.rotation.x = -Math.PI / 2;
    g.add(K.ground);
    K.runway = new THREE.Mesh(new THREE.PlaneGeometry(60, 3), toon('#55565e'));
    K.runway.rotation.x = -Math.PI / 2;
    g.add(K.runway);
    K.clouds = Array.from({length: 14}, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({map: puffTex, transparent: true, depthWrite: false}));
      s.scale.setScalar(4 + hsh(i, 1) * 5);
      s.ph = hsh(i, 2);
      s.y0 = -6 + hsh(i, 3) * 10;
      s.z0 = -22 + hsh(i, 4) * 18;
      g.add(s);
      return s;
    });
    K.smoke = puffs(g, 10, '#8a8f9a');
    K.glider = cutout(g, 2.6, 0.7, (c, w, h) => {
      c.fillStyle = '#f4f4f4';
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(20, h * 0.55);
      c.quadraticCurveTo(w * 0.35, h * 0.3, w * 0.9, h * 0.5);
      c.quadraticCurveTo(w * 0.35, h * 0.75, 20, h * 0.55);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(w * 0.3, h * 0.5);
      c.lineTo(w * 0.05, h * 0.1);
      c.lineTo(w * 0.62, h * 0.1);
      c.lineTo(w * 0.55, h * 0.5);
      c.closePath();
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(30, h * 0.55);
      c.lineTo(12, h * 0.15);
      c.lineTo(46, h * 0.15);
      c.lineTo(60, h * 0.5);
      c.closePath();
      c.fillStyle = '#d64545';
      c.fill();
      c.stroke();
      c.fillStyle = '#9fd3ff';
      c.beginPath();
      c.ellipse(w * 0.74, h * 0.45, 30, 12, -0.1, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }, {center: true});
  }

  // ===================================================================== the ramp in Montreal: the fuel math
  const ramp = new THREE.Group();
  const RP = {};
  {
    const g = ramp;
    ground(g, toon('#ffffff', {map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#8f9096';
      c.fillRect(0, 0, w, h);
      const r = rng(3);
      for (let i = 0; i < 500; i++) {
        c.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
        c.fillRect(r() * w, r() * h, 3, 3);
      }
      c.fillStyle = 'rgba(0,0,0,0.15)';
      c.fillRect(0, 126, w, 3);
    }, [40, 40])}), 200);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(80, 0.25), new THREE.MeshBasicMaterial({color: '#e8c75a'}));
    line.rotation.x = -Math.PI / 2;
    g.add(at(line, 0, 0.01, 3.6));
    const term = sign(90, 12, 1800, 240, (c, w, h) => {
      c.fillStyle = '#c9ccd4';
      c.fillRect(0, h * 0.25, w, h * 0.75);
      c.fillStyle = '#5b8fc9';
      for (let x = 20; x < w; x += 60) c.fillRect(x, h * 0.4, 44, h * 0.3);
      c.fillStyle = '#7d8290';
      c.fillRect(w * 0.6, 0, 60, h * 0.3);
      c.fillRect(w * 0.6 - 30, 0, 120, 30);
    });
    term.mesh.material.transparent = true;
    g.add(at(term.mesh, 0, 6, -40));
    RP.plane = makePlane(g);
    RP.plane.g.scale.setScalar(2.4);
    RP.plane.g.position.set(-2, 2.75, -2);
    RP.plane.rat.visible = false;
    // fuel truck
    const truck = new THREE.Group();
    truck.add(at(box(1.4, 1.4, 1.6, '#e8b53a', 0.03), 2.0, 1.0, 0));
    truck.add(at(box(0.9, 0.6, 1.5, '#8fc0e0', 0.02), 2.2, 1.45, 0));
    truck.add(at(solid(new THREE.CylinderGeometry(0.85, 0.85, 3.2, 18).rotateZ(Math.PI / 2), '#f4f4f4', 0.03), -0.4, 1.25, 0));
    for (const x of [-1.4, 0.4, 2.0]) for (const z of [-0.75, 0.75]) truck.add(at(cyl(0.32, 0.32, 0.25, '#2b2d42', 14, 0.015).rotateX(Math.PI / 2), x, 0.32, z));
    const tl = sign(2.6, 0.5, 520, 100, (c, w, h) => {
      c.fillStyle = '#f4f4f4';
      c.fillRect(0, 0, w, h);
      ttext(c, 'JET FUEL', w / 2, h / 2 + 3, 70, '#c0392b');
    });
    truck.add(at(tl.mesh, -0.4, 1.3, 0.86));
    truck.position.set(3.5, 0, 3.2);
    g.add(truck);
    RP.calc = cutout(g, 1.3, 1.05, (c, w, h) => {
      c.fillStyle = '#fffaf0';
      c.beginPath();
      c.roundRect(10, 10, w - 20, h - 20, 12);
      c.fill();
      ink(c, 10);
      c.fillStyle = '#8a6a40';
      c.fillRect(w / 2 - 50, 0, 100, 30);
      ttext(c, 'FUEL × 1.77', w / 2, h * 0.3, 52, INK, 900, 0.8);
      ttext(c, 'POUNDS', w / 2, h * 0.52, 58, '#c0392b', 900, 0.8);
      ttext(c, 'should be × 0.8 KG', w / 2, h * 0.78, 34, '#2f7a4f', 800, 0.8);
      c.strokeStyle = '#c0392b';
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(w * 0.2, h * 0.42);
      c.lineTo(w * 0.8, h * 0.62);
      c.stroke();
    }, {center: true});
    RP.gauge = cutout(g, 1.1, 1.1, (c, w, h, k = 1) => {
      c.fillStyle = '#2b2d42';
      c.beginPath();
      c.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2);
      c.fill();
      ink(c, 12);
      c.fillStyle = '#f4f4f4';
      c.beginPath();
      c.arc(w / 2, h / 2, w * 0.4, 0, Math.PI * 2);
      c.fill();
      ttext(c, 'FUEL', w / 2, h * 0.68, 44, INK, 900, 0.5);
      ttext(c, 'E', w * 0.22, h * 0.52, 40, '#c0392b', 900, 0.2);
      ttext(c, 'F', w * 0.78, h * 0.52, 40, '#2f7a4f', 900, 0.2);
      c.strokeStyle = INK;
      c.lineWidth = 8;
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI * (1 + i / 8);
        c.beginPath();
        c.moveTo(w / 2 + Math.cos(a) * w * 0.34, h / 2 + Math.sin(a) * w * 0.34);
        c.lineTo(w / 2 + Math.cos(a) * w * 0.4, h / 2 + Math.sin(a) * w * 0.4);
        c.stroke();
      }
      const a = Math.PI * (1 + 0.45);
      c.strokeStyle = '#c0392b';
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(w / 2, h / 2);
      c.lineTo(w / 2 + Math.cos(a) * w * 0.33, h / 2 + Math.sin(a) * w * 0.33);
      c.stroke();
      c.fillStyle = INK;
      c.beginPath();
      c.arc(w / 2, h / 2, 18, 0, Math.PI * 2);
      c.fill();
    }, {center: true});
    RP.worker = mkChar('worker', g);
    RP.captain = mkChar('captain', g);
    RP.fo = mkChar('fo', g);
  }

  // ===================================================================== the cockpit
  const cock = new THREE.Group();
  const CK = {};
  {
    const g = cock;
    g.add(at(box(4, 0.1, 3, '#3a3d4d', 0.02), 0, -0.05, 0));
    g.add(at(box(4, 3, 0.2, '#4a4f5c', 0.03), 0, 1.5, -1.3));
    const door = sign(0.9, 1.9, 180, 380, (c, w, h) => {
      c.fillStyle = '#5a5f6e';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#2b2d42';
      c.fillRect(w / 2 - 25, h * 0.3, 50, 30);
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.strokeRect(4, 4, w - 8, h - 8);
    });
    g.add(at(door.mesh, 0, 1.15, -1.19));
    for (const sd of [-1, 1]) {
      const sw = window2(1.0, 0.7, '#8fc3f0', '#4a4f5c', 1, (c, w, h, b) => {
        c.fillStyle = '#ffffff';
        for (let i = 0; i < 3; i++) {
          c.beginPath();
          c.arc(b + 40 + i * 60, h * 0.6, 26, 0, Math.PI * 2);
          c.fill();
        }
      });
      sw.mesh.rotation.y = -sd * 1.2;
      g.add(at(sw.mesh, sd * 1.75, 1.7, 0.3));
      g.add(at(box(0.2, 3, 3, '#4a4f5c', 0.02).rotateY(-sd * 0.37), sd * 1.95, 1.5, 0.1));
      const seat = new THREE.Group();
      seat.add(at(box(0.7, 1.2, 0.2, '#2f3a5a', 0.03), 0, 1.2, 0));
      seat.add(at(box(0.5, 0.35, 0.18, '#2f3a5a', 0.02), 0, 1.95, 0.02));
      seat.position.set(sd * 0.62, 0, -0.45);
      g.add(seat);
    }
    g.add(at(box(3.2, 0.55, 0.9, '#2b2d42', 0.03), 0, 0.75, 1.05));
    CK.screens = sign(2.8, 0.75, 840, 225, (c, w, h, dark = 0, alarm = 0) => {
      c.fillStyle = '#3a3d4d';
      c.fillRect(0, 0, w, h);
      const sc = [[30, '#1d3a6a', '#8a5a2b'], [220, '#0f1a2a', null], [600, '#1d3a6a', '#8a5a2b'], [430, '#0f1a2a', null]];
      sc.forEach(([x, top, bot], i) => {
        const off = dark > i * 0.2 + 0.05 && !(i === 1 && dark < 1);
        c.fillStyle = '#111';
        c.fillRect(x, 20, 170, 160);
        if (!off) {
          if (bot) {
            c.fillStyle = top;
            c.fillRect(x + 8, 28, 154, 72);
            c.fillStyle = bot;
            c.fillRect(x + 8, 100, 154, 72);
            c.strokeStyle = '#ffd23f';
            c.lineWidth = 5;
            c.beginPath();
            c.moveTo(x + 40, 100);
            c.lineTo(x + 130, 100);
            c.stroke();
          } else {
            c.fillStyle = top;
            c.fillRect(x + 8, 28, 154, 144);
            c.fillStyle = '#7dffa0';
            for (let k = 0; k < 6; k++) c.fillRect(x + 20, 40 + k * 22, 90 - (k % 3) * 20, 8);
          }
        }
        c.strokeStyle = INK;
        c.lineWidth = 6;
        c.strokeRect(x, 20, 170, 160);
      });
      // warning light
      c.fillStyle = alarm ? '#ff3b2f' : '#5a2a2a';
      c.beginPath();
      c.roundRect(w / 2 - 60, 190, 120, 30, 6);
      c.fill();
      c.fillStyle = alarm ? '#fff' : '#a07070';
      c.font = '900 22px Inter';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('FUEL', w / 2, 206);
    });
    CK.screens.mesh.rotation.x = -1.0;
    g.add(at(CK.screens.mesh, 0, 1.1, 1.0));
    CK.alarm = glow('#ff3b2f', 1.6, 0);
    g.add(at(CK.alarm, 0, 1.25, 1.0));
    CK.bubble = cutout(g, 1.5, 1.15, (c, w, h) => {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(w / 2, h * 0.42, w * 0.46, h * 0.38, 0, 0, Math.PI * 2);
      c.fill();
      ink(c, 10);
      for (const [x, y, r] of [[0.25, 0.86, 0.05], [0.16, 0.95, 0.03]]) {
        c.beginPath();
        c.arc(w * x, h * y, w * r, 0, Math.PI * 2);
        c.fillStyle = '#ffffff';
        c.fill();
        ink(c, 7);
      }
      c.fillStyle = '#86b86a';
      c.fillRect(w * 0.12, h * 0.5, w * 0.76, h * 0.2);
      c.fillStyle = '#55565e';
      c.fillRect(w * 0.12, h * 0.56, w * 0.76, h * 0.08);
      c.fillStyle = '#c9ccd4';
      c.beginPath();
      c.moveTo(w * 0.22, h * 0.5);
      c.lineTo(w * 0.22, h * 0.3);
      c.quadraticCurveTo(w * 0.36, h * 0.16, w * 0.5, h * 0.3);
      c.lineTo(w * 0.5, h * 0.5);
      c.closePath();
      c.fill();
      ink(c, 6);
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(w * 0.68, h * 0.5);
      c.lineTo(w * 0.68, h * 0.18);
      c.stroke();
      c.fillStyle = '#d64545';
      c.fillRect(w * 0.68, h * 0.18, 50, 30);
    }, {center: true});
    CK.captain = mkChar('captain', g);
    CK.fo = mkChar('fo', g);
  }

  // ===================================================================== Gimli: an old air base, now a race track, full of families
  const strip = new THREE.Group();
  const ST = {};
  {
    const g = strip;
    ground(g, toon('#ffffff', {map: canvasTex(256, 256, (c) => {
      c.fillStyle = '#8dba6a';
      c.fillRect(0, 0, 256, 256);
      const r = rng(6);
      for (let i = 0; i < 500; i++) {
        c.fillStyle = r() > 0.5 ? 'rgba(40,90,30,0.12)' : 'rgba(255,255,200,0.1)';
        c.fillRect(r() * 256, r() * 256, 2 + r() * 3, 4 + r() * 6);
      }
    }, [50, 50])}), 300);
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(240, 9), toon('#ffffff', {map: canvasTex(512, 64, (c, w, h) => {
      c.fillStyle = '#5c5d64';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#f4f4f4';
      for (let x = 0; x < w; x += 64) c.fillRect(x, h / 2 - 2, 32, 4);
      c.fillStyle = 'rgba(0,0,0,0.15)';
      c.fillRect(0, 0, w, 4);
      c.fillRect(0, h - 4, w, 4);
    }, [12, 1])}));
    rw.rotation.x = -Math.PI / 2;
    g.add(at(rw, 0, 0.01, -1.5));
    // the guardrail down the middle of the drag strip
    g.add(at(box(70, 0.55, 0.25, '#c9ccd4', 0.02), -10, 0.28, 0.6));
    ST.sky = sign(300, 80, 16, 256, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#5f8fd6');
      gr.addColorStop(0.65, '#f2c08a');
      gr.addColorStop(1, '#f7dcaa');
      c.fillStyle = gr;
      c.fillRect(0, 0, w, h);
    });
    g.add(at(ST.sky.mesh, 0, 30, -120));
    const r = rng(9);
    for (let i = 0; i < 26; i++) {
      const x = -120 + i * 9 + r() * 4, z = -30 - r() * 20;
      const tr = new THREE.Group();
      tr.add(at(cyl(0.2, 0.3, 2.2, '#7a5230', 6, 0.02), 0, 1.1, 0));
      tr.add(at(ball(1.5 + r(), '#4f8a4a', 1, 0.03), 0, 3.0, 0));
      g.add(at(tr, x, 0, z));
    }
    // race cars, campers, canopies, a barbecue
    ST.cars = ['#d64545', '#3f6fa8', '#e8b53a'].map((col, i) => {
      const car = new THREE.Group();
      car.add(at(box(2.2, 0.45, 1.0, col, 0.025), 0, 0.45, 0));
      car.add(at(box(1.0, 0.4, 0.9, '#2b2d42', 0.02), -0.2, 0.85, 0));
      for (const x of [-0.7, 0.7]) for (const z of [-0.5, 0.5]) car.add(at(cyl(0.24, 0.24, 0.18, '#1d1b2e', 12, 0.012).rotateX(Math.PI / 2), x, 0.24, z));
      car.add(at(box(0.08, 0.06, 0.9, '#f4f4f4', 0), 0.3, 0.68, 0));
      g.add(car);
      return car;
    });
    for (let i = 0; i < 6; i++) {
      const rv = new THREE.Group();
      rv.add(at(box(3.2, 1.6, 1.6, ['#f4efe4', '#e9dcc0', '#dfe6ef'][i % 3], 0.03), 0, 1.1, 0));
      rv.add(at(box(3.24, 0.25, 1.64, ['#c96a5a', '#3f6fa8', '#3aa76d'][i % 3], 0), 0, 1.2, 0));
      for (const x of [-0.9, 0.9]) rv.add(at(cyl(0.3, 0.3, 0.2, '#1d1b2e', 12, 0.012).rotateX(Math.PI / 2), x, 0.3, 0.8));
      rv.position.set(4 + i * 4.5, 0, 15 + (i % 2) * 1.5);
      rv.rotation.y = (r() - 0.5) * 0.3;
      g.add(rv);
    }
    for (let i = 0; i < 3; i++) {
      const tent = new THREE.Group();
      tent.add(at(solid(new THREE.ConeGeometry(1.6, 0.7, 4), ['#e05a47', '#ffd23f', '#5b8fc9'][i], 0.03).rotateY(Math.PI / 4), 0, 2.2, 0));
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tent.add(at(box(0.06, 1.9, 0.06, '#f4f4f4', 0.01), x, 0.95, z));
      tent.position.set(12 + i * 5, 0, 10.5);
      g.add(tent);
    }
    ST.grill = new THREE.Group();
    ST.grill.add(at(solid(new THREE.SphereGeometry(0.35, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI), '#2b2d42', 0.02), 0, 0.9, 0));
    for (const a of [0, 2.1, 4.2]) ST.grill.add(at(box(0.04, 0.9, 0.04, '#2b2d42', 0.01), Math.sin(a) * 0.2, 0.45, Math.cos(a) * 0.2));
    ST.grill.position.set(17, 0, 7.5);
    g.add(ST.grill);
    ST.bbq = puffs(g, 6, '#e9e9ee');
    // the crowd at the far end of the strip
    const looks = ['tee', 'tourist', 'hoodie', 'cowboy', 'kid3', 'gran', 'kid4', 'aud3', 'mom20', 'suit', 'kid1', 'aud2'];
    ST.crowd = looks.map((lk, i) => {
      const kid = lk.startsWith('kid');
      const ch = mkChar(lk, g, kid ? 1.25 : 1.9);
      ch.x = 15 + (i % 6) * 1.1 + (i >= 6 ? 0.5 : 0);
      ch.z = (i >= 6 ? -3.6 : 3.2) + (hsh(i, 2) - 0.5) * 0.6;
      ch.ph = hsh(i, 5) * 3;
      return ch;
    });
    ST.plane = makePlane(g);
    ST.plane.g.scale.setScalar(2.4);
    ST.plane.rat.visible = true;
    ST.sparks = pool(new THREE.BoxGeometry(0.06, 0.06, 0.06), new THREE.MeshBasicMaterial({color: '#ffcf4a', toneMapped: false}), 260, g);
    ST.dust = puffs(g, 14, '#d8cdb8');
  }

  const SETS_G = [sky, ramp, cock, strip];
  for (const grp of SETS_G) scene.add(grp);
  const skyBlue = new THREE.Color('#7fb0e6');

  // ------------------------------------------------------------------- extra actors for this story
  // the captain outside, lying back over the nose (sky scale and landing scale)
  const capSky = mkChar('captain', sky, 0.85);
  const capRun = mkChar('captain', strip, 1.5);
  const att = mkChar('clerk30', cock);
  const streakGeo = new THREE.BoxGeometry(1.2, 0.015, 0.015);
  const streaks = pool(streakGeo, new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.7}), 80, sky);
  const papers = [0, 1, 2, 3, 4].map((i) =>
    cutout(cock, 0.3, 0.38, (c, w, h) => {
      c.fillStyle = '#fffaf0';
      c.beginPath();
      c.rect(6, 6, w - 12, h - 12);
      c.fill();
      ink(c, 5);
      c.fillStyle = '#9a8f80';
      for (let k = 0; k < 4; k++) c.fillRect(16, 22 + k * 18, w - 32, 5);
    }, {center: true}),
  );
  const bolts = cutout(cock, 1.3, 0.9, (c, w, h) => {
    c.fillStyle = '#fffaf0';
    c.beginPath();
    c.roundRect(8, 8, w - 16, h - 16, 16);
    c.fill();
    ink(c, 9);
    const bolt = (x, len, wd, col) => {
      c.fillStyle = col;
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.rect(x - wd / 2, 90, wd, len);
      c.fill();
      c.stroke();
      c.beginPath();
      c.rect(x - wd * 1.1, 70, wd * 2.2, 24);
      c.fill();
      c.stroke();
      c.strokeStyle = 'rgba(29,27,46,0.5)';
      c.lineWidth = 3;
      for (let y = 110; y < 90 + len; y += 12) {
        c.beginPath();
        c.moveTo(x - wd / 2, y);
        c.lineTo(x + wd / 2, y + 6);
        c.stroke();
      }
    };
    bolt(w * 0.3, 140, 34, '#c9ccd4');
    bolt(w * 0.7, 140, 26, '#c9ccd4');
    ttext(c, 'NEEDED', w * 0.3, h * 0.86, 34, '#2f7a4f', 900, 0.4);
    ttext(c, 'USED', w * 0.7, h * 0.86, 34, '#c0392b', 900, 0.4);
  }, {center: true});

  const flap = (t) => ({expr: 'shock', armL: [170 + 8 * Math.sin(t * 23), 175], armR: [168 + 8 * Math.sin(t * 19 + 1), 175], lookX: 0, lookY: -0.3, tilt: 6 * Math.sin(t * 17)});

  const skyUpd = (t, mode) => {
    scene.background = skyBlue;
    scene.fog = new THREE.Fog('#bcd6f2', 60, 260);
    hemi.color.set('#ffffff');
    hemi.groundColor.set('#8a9aaa');
    hemi.intensity = 1.25;
    sun.color.set('#ffffff');
    sun.intensity = 1.6;
    sun.position.set(4, 8, 6);
    warm.intensity = 0;
    const P1 = K.plane;
    K.ground.position.y = -90;
    K.runway.visible = false;
    P1.engines.forEach((e, i) => {
      e.ex.visible = true;
      e.ex.material.opacity = 0.45 + 0.15 * Math.sin(t * 30 + i);
    });
    P1.rat.visible = false;
    P1.gear.visible = P1.noseGear.visible = false;
    P1.g.rotation.set(0, 0, -0.02);
    P1.g.position.set(0, Math.sin(t * 1.3) * 0.05, 0);
    K.smoke.forEach((s) => (s.visible = false));
    K.glider.show(0, 0, 0, 0);
    K.clouds.forEach((cl) => {
      cl.position.set(60 - frac(cl.ph + (t * 16) / 120) * 120, cl.y0, cl.z0);
      cl.visible = true;
    });
    // the open windshield, and the captain pinned over the nose
    P1.cws[1].visible = false;
    capSky.place(3.45, 0.55, 0.4);
    capSky.mesh.rotation.z = -1.25 + 0.06 * Math.sin(t * 21);
    capSky.draw(flap(t));
    streaks.begin();
    for (let i = 0; i < 80; i++) {
      const x = 8 - frac(hsh(i, 1) + t * 1.6) * 16;
      streaks.push(x, -1.5 + hsh(i, 2) * 3.5, -2 + hsh(i, 3) * 4.5);
    }
    streaks.end();
  };

  const cockUpd = (t, mode) => {
    scene.background = skyBlue;
    scene.fog = null;
    hemi.color.set('#eef2ff');
    hemi.groundColor.set('#4a4a5a');
    hemi.intensity = 1.2;
    sun.color.set('#ffffff');
    sun.intensity = 1.4;
    sun.position.set(0, 5, 6);
    warm.intensity = 0;
    CK.screens.repaint(0, mode === 'alive' ? 0 : frac(t * 2.2) < 0.55 ? 1 : 0);
    CK.screens.mesh.position.y = 0.98;
    CK.screens.mesh.rotation.x = -1.3;
    CK.alarm.material.opacity = 0;
    CK.bubble.show(0, 0, 0, 0);
    const storm = mode !== 'alive' && mode !== 'cause';
    papers.forEach((p, i) => {
      const k = frac(t * 0.9 + i / papers.length);
      p.show(lerp(1.4, -2.4, k), 2.15 + Math.sin(k * 6 + i) * 0.25 + i * 0.08, lerp(0.4, -0.2, k), storm ? 0.7 : 0, k * 9 + i);
    });
    CK.fo.place(0.62, 0, -0.2);
    CK.fo.draw({expr: mode === 'pilot' ? 'serious' : 'worried', sweat: storm, armL: [70, 150], armR: [70, 150], lookX: -0.2, lookY: 0.4, blink: blink(t, 1.7)});
    CK.captain.place(-0.62, 0, -0.2, mode === 'alive');
    CK.captain.draw({expr: 'grin', armL: [20, 10], armR: [150, 165], propR: 'finger', lookX: 0.3, blink: blink(t, 0.6)});
    att.place(-0.45, 0, 0.25, storm);
    att.draw({expr: mode === 'dead' ? 'sad' : 'worried', tear: mode === 'dead', sweat: mode !== 'dead', armL: [95 + 4 * Math.sin(t * 15), 80], armR: [95 + 4 * Math.sin(t * 17), 80], lean: -14, lookX: -0.8, lookY: -0.3, blink: blink(t, 0.4)});
    bolts.show(0.0, 1.85, 1.1, mode === 'cause' ? pop(t, T.cause + 0.2, 0.35) : 0);
  };

  const landUpd = (t) => {
    scene.background = new THREE.Color('#b8d4ee');
    scene.fog = new THREE.Fog('#cfe0f0', 60, 200);
    hemi.color.set('#ffffff');
    hemi.groundColor.set('#6a7a5a');
    hemi.intensity = 1.25;
    sun.color.set('#fff6e8');
    sun.intensity = 1.6;
    sun.position.set(-6, 6, 8);
    warm.intensity = 0;
    ST.cars.forEach((c) => (c.visible = false));
    ST.crowd.forEach((ch) => ch.place(0, 0, 0, false));
    ST.bbq.forEach((s) => (s.visible = false));
    ST.sparks.begin();
    ST.sparks.end();
    ST.dust.forEach((s) => (s.visible = false));
    const P1 = ST.plane;
    const px = planeX(t), py = planeY(t);
    P1.g.position.set(px, 2.65 + py, -2.2);
    P1.g.rotation.set(0, 0, t < TD ? 0.06 : 0.06 * (1 - prog(t, TD, TD + 0.6, lin)));
    P1.noseGear.visible = true;
    P1.rat.visible = false;
    P1.engines.forEach((e) => (e.ex.visible = false));
    P1.cws[1].visible = false;
    capRun.place(px + 3.55 * 2.4, 2.65 + py + 0.5 * 2.4, -2.2 + 0.38 * 2.4);
    capRun.mesh.rotation.z = -1.25 + (t < T.southampton + 1.2 ? 0.06 * Math.sin(t * 21) : 0);
    capRun.draw(t < T.southampton + 1.2 ? flap(t) : {expr: 'closed', armL: [150, 170], armR: [150, 170]});
  };

  const landCam = (t) => {
    const px = planeX(t), py = planeY(t);
    const A = [24, 2.4, 7.0, px + 6, 2.8 + py * 2.4, -2.2, 46];
    const C = [px + 14, 4.2, 4.5, px + 8.5, 3.6, -1.6, 44];
    const kc = prog(t, T.southampton + 0.8, T.alive, easeInOutCubic);
    return [t, ...A.map((v, i) => lerp(v, C[i], kc))];
  };

  const SETS = {
    hook: {g: sky, upd: (t) => skyUpd(t, 'hook'), cam: camPath([
      [0, 6.2, 1.4, 3.2, 3.4, 0.4, 0.3, 44],
      [SH.hook.end, 5.6, 1.2, 2.8, 3.4, 0.4, 0.3, 42],
    ])},
    intro: {g: sky, upd: (t) => skyUpd(t, 'intro'), cam: camPath([
      [SH.intro.start, 11.0, 2.4, 9.0, 0.5, -0.2, 0, 46],
      [T.sucked, 7.0, 1.4, 5.0, 3.2, 0.3, 0.3, 46],
      [SH.intro.end, 6.0, 1.3, 3.6, 3.4, 0.4, 0.3, 44],
    ])},
    crew: {g: cock, upd: (t) => cockUpd(t, 'crew'), cam: camPath([
      [SH.crew.start, 0.2, 2.0, 4.0, -0.2, 1.6, 0, 50],
      [SH.crew.end, -0.3, 1.95, 3.6, -0.4, 1.6, 0.1, 48],
    ])},
    wind: {g: sky, upd: (t) => skyUpd(t, 'wind'), cam: camPath([
      [SH.wind.start, 5.4, 1.1, 2.4, 3.5, 0.45, 0.35, 42],
      [SH.wind.end, 5.0, 1.0, 2.0, 3.5, 0.45, 0.35, 40],
    ])},
    pilot: {g: cock, upd: (t) => cockUpd(t, 'pilot'), cam: camPath([
      [SH.pilot.start, 0.9, 1.95, 3.6, 0.62, 1.6, -0.2, 46],
      [SH.pilot.end, 0.75, 1.9, 3.3, 0.62, 1.6, -0.2, 44],
    ])},
    dead: {g: cock, upd: (t) => cockUpd(t, 'dead'), cam: camPath([
      [SH.dead.start, -0.6, 1.95, 3.6, -0.45, 1.6, 0.25, 46],
      [SH.dead.end, -0.5, 1.9, 3.3, -0.45, 1.6, 0.25, 44],
    ])},
    land: {g: strip, upd: landUpd, cam: landCam},
    alive: {g: cock, upd: (t) => cockUpd(t, 'alive'), cam: camPath([
      [SH.alive.start, -0.4, 2.0, 3.8, -0.62, 1.6, -0.2, 48],
      [SH.alive.end, -0.55, 1.95, 3.4, -0.62, 1.6, -0.2, 44],
    ])},
    cause: {g: cock, upd: (t) => cockUpd(t, 'cause'), cam: camPath([
      [SH.cause.start, 0.0, 1.9, 3.8, 0.0, 1.6, 0.5, 48],
      [SH.cause.end, 0.0, 1.75, 3.0, 0.0, 1.6, 1.1, 44],
    ])},
  };

  // ------------------------------------------------------------------- overlay
  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = '<div class="tag"></div><div class="lbl"></div><div class="lbl b"></div><div class="capw"></div><div class="flash"></div>';
  app.appendChild(ov);
  const capw = ov.querySelector('.capw');
  const tag = ov.querySelector('.tag');
  const flash = ov.querySelector('.flash');
  const lblEls = [...ov.querySelectorAll('.lbl')];
  if (cfg.clean) ov.style.display = 'none';
  if (cfg.cover) {
    ov.style.display = '';
    ov.innerHTML = `<div class="cover"><div class="l1">${cfg.cover.l1}</div><div class="l2" style="font-size:${cfg.cover.size2 || 150}px">${cfg.cover.l2}</div></div>`;
  }
  const TAGS = [
    [SH.intro.start + 0.15, T.window - 0.1, 'Over England, 1990', 'British Airways 5390'],
  ];
  const LBL = [
    [T.seventeen, T.sucked, '17,000 FT'],
    [T.grabbed, SH.crew.end, 'HOLDING HIS LEGS'],
    [T.eighty, SH.pilot.end, '81 PASSENGERS'],
    [T.twenty, T.southampton, '20 MINUTES'],
    [T.flying, SH.alive.end, 'BACK IN 5 MONTHS'],
    [T.wrong, TL.duration + 1, 'WRONG BOLTS'],
  ];
  const hookEl = document.createElement('div');
  hookEl.className = 'cover';
  hookEl.innerHTML = `<div class="l1">${HOOK[0]}</div><div class="l2" style="font-size:118px">${HOOK[1]}</div>`;
  if (!cfg.cover && !cfg.clean) ov.appendChild(hookEl);

  const render = (t) => {
    const sh = SHOTS.find((s) => t >= s.start && t < s.end) || SHOTS[SHOTS.length - 1];
    const set = SETS[sh.id];
    const c = cfg.cover?.cam ? [t, ...cfg.cover.cam] : set.cam(t);
    const hx = Math.sin(t * 0.9) * 0.03 + Math.sin(t * 2.3) * 0.01, hy = Math.sin(t * 1.3 + 1) * 0.02;
    camera.position.set(c[1] + hx, c[2] + hy, c[3]);
    camera.lookAt(c[4] + hx * 0.5, c[5] + hy * 0.5, c[6]);
    camera.fov = c[7] ?? 50;
    camera.updateProjectionMatrix();
    for (const grp of SETS_G) grp.visible = grp === set.g;
    set.upd(t);
    for (const ch of chars) ch.mesh.rotation.y = Math.atan2(camera.position.x - ch.mesh.position.x, camera.position.z - ch.mesh.position.z);
    for (const m of cutouts) {
      if (!m.billboard) continue;
      m.rotation.set(0, Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z), 0);
      m.rotateZ(m.rz || 0);
    }
    renderer.render(scene, camera);
    if (cfg.cover) return {};

    const w = CAPS.find((x) => t >= x.a && t < x.b);
    if (w) {
      if (capw.textContent !== w.text) capw.textContent = w.text;
      capw.className = 'capw' + (w.hot ? ' hot' : '');
      const p = easeOutBack(clamp01((t - w.a) / 0.1));
      capw.style.transform = `scale(${0.75 + 0.25 * p})`;
      capw.style.opacity = 1;
    } else capw.style.opacity = 0;
    const tg = TAGS.find(([a, b]) => t >= a - 0.3 && t < b + 0.3);
    if (tg) {
      const html = `${tg[2]}<small>${tg[3]}</small>`;
      if (tag.innerHTML !== html) tag.innerHTML = html;
      tag.style.opacity = inOut(t, tg[0], tg[1], 0.2);
      tag.style.transform = `translateX(${(1 - easeOutCubic(clamp01((t - tg[0]) / 0.3))) * -50}px)`;
    } else tag.style.opacity = 0;
    const act = LBL.filter(([a, b]) => t >= a - 0.05 && t < b + 0.25).slice(-2);
    lblEls.forEach((el, i) => {
      const lb = act[i];
      if (!lb) {
        el.style.opacity = 0;
        return;
      }
      const [a, b, txt0] = lb;
      const txt = typeof txt0 === 'function' ? txt0(t) : txt0;
      if (el.textContent !== txt) el.textContent = txt;
      const p = easeOutBack(clamp01((t - a) / 0.25));
      el.style.opacity = inOut(t, a, b, 0.12);
      el.style.transform = `translate(${innerWidth / 2}px, ${innerHeight * 0.2 + i * 110}px) translate(-50%, -50%) scale(${0.6 + 0.4 * p}) rotate(-3deg)`;
    });
    flash.style.opacity = 0;
    hookEl.style.opacity = 1 - smooth((t - 1.5) / 0.4);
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
