import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import {at, ball, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';

// Wesley Autrey, New York 2007: a stranger falls onto the subway tracks, a train is coming,
// and he jumps down and lies on top of him as the train rolls over. New short format (hook
// < 2 s, title on screen at frame 0). Generic cartoons, generic station. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'autrey', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  coming: W(0, 'coming'),
  jumped0: W(0, 'jumped'),
  york: W(1, 'york'),
  seizure: W(1, 'seizure'),
  fell: W(1, 'fell'),
  wesley: W(2, 'wesley'),
  construction: W(2, 'construction'),
  daughters: W(2, 'daughters'),
  lights: W(3, 'lights'),
  tunnel: W(3, 'tunnel'),
  jumped3: W(3, 'jumped'),
  time: W(4, 'time'),
  only: W(4, 'only'),
  pushed: W(5, 'pushed'),
  gap: W(5, 'gap'),
  lay: W(5, 'lay'),
  make: W(6, 'make'),
  rolled: W(7, 'rolled'),
  close: W(7, 'close'),
  grease: W(7, 'grease'),
  cap: W(7, 'cap'),
  both: W(8, 'both'),
  lived: W(8, 'lived'),
  later: W(9, 'later'),
  special: W(9, 'special'),
  help: W(9, 'help'),
};

const cutAt = (n) => L(n).a - 0.12;
const SHOTS = [
  {id: 'hook', start: 0},
  {id: 'fall', start: cutAt(1)},
  {id: 'autrey', start: cutAt(2)},
  {id: 'jump', start: cutAt(3)},
  {id: 'trapped', start: cutAt(4)},
  {id: 'lie', start: cutAt(5)},
  {id: 'arrive', start: cutAt(6)},
  {id: 'over', start: cutAt(7)},
  {id: 'capShot', start: T.grease - 0.25},
  {id: 'lived', start: cutAt(8)},
  {id: 'end', start: cutAt(9)},
];
SHOTS.forEach((s, i) => (s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].start : TL.duration));
const SH = Object.fromEntries(SHOTS.map((s) => [s.id, s]));
const HOOK = ['HE JUMPED IN FRONT', 'OF A TRAIN'];
const PLAT = 1.1;

// the train: x of its front end. Far in the tunnel at the start, rolls over them on "rolled"
const trainFront = (t) => {
  if (t < SH.fall.start) return lerp(-40, -26, prog(t, 0, SH.fall.start, lin));
  if (t < T.lights - 0.2) return -60;
  if (t < T.rolled) return lerp(-46, -9, prog(t, T.lights - 0.2, T.rolled, (x) => clamp01(x) ** 1.6));
  return lerp(-9, 9, prog(t, T.rolled, T.both - 0.2, easeOutCubic));
};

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

  // ===================================================================== the subway station
  const sub = new THREE.Group();
  const SB = {};
  {
    const g = sub;
    ground(g, toon('#3a3836'), 120);
    const tiles = toon('#ffffff', {map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#e9e6dc';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(0,0,0,0.12)';
      c.lineWidth = 3;
      for (let y = 0; y <= h; y += 32) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y);
        c.stroke();
      }
      for (let x = 0; x <= w; x += 64) for (let y = 0; y < h; y += 64) {
        c.beginPath();
        c.moveTo(x + ((y / 32) % 2 ? 32 : 0), y);
        c.lineTo(x + ((y / 32) % 2 ? 32 : 0), y + 32);
        c.stroke();
      }
    }, [10, 2])});
    // the wall beyond the tracks, with a name band
    g.add(at(solid(new THREE.BoxGeometry(60, 4.6, 0.3), tiles, 0.03), 0, 2.3, -3.2));
    const band = sign(60, 0.5, 2400, 20, (c, w, h) => {
      c.fillStyle = '#2f6b4f';
      c.fillRect(0, 0, w, h);
    });
    g.add(at(band.mesh, 0, 2.6, -3.04));
    for (let x = -24; x <= 24; x += 12) {
      const nm = sign(2.4, 0.7, 480, 140, (c, w, h) => {
        c.fillStyle = '#1d1b2e';
        c.fillRect(0, 0, w, h);
        ttext(c, 'UPTOWN', w / 2, h / 2 + 3, 84, '#ffffff');
      });
      g.add(at(nm.mesh, x, 2.6, -3.02));
    }
    // track bed, rails and the trough between them
    g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(120, 0.55), new THREE.MeshBasicMaterial({color: '#1a1918'})).rotateX(-Math.PI / 2), 0, 0.012, -1.0));
    for (const z of [-1.4, -0.6]) g.add(at(box(120, 0.12, 0.09, '#8a8f9a', 0), 0, 0.12, z));
    g.add(at(box(120, 0.08, 0.12, '#c9a84a', 0), 0, 0.3, -2.1));
    SB.ties = pool(new THREE.BoxGeometry(0.2, 0.06, 1.4), toon('#4a3a2e'), 300, g);
    SB.ties.begin();
    for (let x = -60; x < 60; x += 0.5) SB.ties.push(x, 0.03, -1.0);
    SB.ties.end();
    // the platform, its yellow edge, columns and ceiling
    g.add(at(solid(new THREE.BoxGeometry(60, PLAT, 4), tiles, 0.03), 0, PLAT / 2, 2.0));
    g.add(at(box(60, 0.02, 0.4, '#ffd23f', 0), 0, PLAT + 0.01, 0.2));
    g.add(at(box(60, 0.15, 4.2, '#5a5f6a', 0.02), 0, PLAT + 0.01 - 0.07, 2.0).translateY(-0.0));
    for (const x of [-14, -10, -6, 6, 10, 14]) g.add(at(box(0.22, 4.0, 0.22, '#2f6b4f', 0.02), x, PLAT + 2.0, 0.9));
    g.add(at(box(60, 0.2, 7, '#4a4f5a', 0.02), 0, 5.0, 0.3));
    SB.lamps = [];
    for (let x = -18; x <= 18; x += 6) {
      const l = glow('#fff2cc', 2.6, 0.45);
      g.add(at(l, x, 4.7, 1.2));
      SB.lamps.push(l);
    }
    // the tunnel mouth on the left
    g.add(at(box(0.4, 1.6, 6.5, '#1a1918', 0), -16.5, 4.2, 0.0));
    // the train: three silver cars, headlights at the front (+x)
    SB.train = new THREE.Group();
    g.add(SB.train);
    const carTex = canvasTex(512, 160, (c, w, h) => {
      c.fillStyle = '#c9ccd4';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.08)';
      for (let x = 0; x < w; x += 12) c.fillRect(x, 0, 3, h);
      c.fillStyle = '#2b3550';
      for (let i = 0; i < 4; i++) c.fillRect(30 + i * 120, 30, 80, 55);
      c.fillStyle = '#5a5f6e';
      c.fillRect(0, 100, w, 10);
      c.fillStyle = '#7a2f3a';
      c.fillRect(0, 118, w, 8);
    });
    for (let i = 0; i < 3; i++) {
      const car = solid(new THREE.BoxGeometry(4.6, 2.3, 1.7), toon('#ffffff', {map: carTex}), 0.03);
      car.position.set(-2.4 - i * 4.75, 1.85, -1.0);
      SB.train.add(car);
      SB.train.add(at(box(4.4, 0.25, 1.5, '#2b2d42', 0.015), -2.4 - i * 4.75, 0.6, -1.0));
    }
    SB.train.add(at(box(0.1, 1.0, 1.2, '#2b3550', 0.01), 0.0, 2.3, -1.0));
    SB.heads = [-0.5, 0.5].map((dz) => {
      const h = glow('#fff6c4', 1.6, 0.9);
      SB.train.add(at(h, 0.15, 1.2, -1.0 + dz));
      return h;
    });
    SB.beam = glow('#fff2b0', 8, 0.0);
    g.add(SB.beam);
    SB.sparks = pool(new THREE.BoxGeometry(0.05, 0.05, 0.05), new THREE.MeshBasicMaterial({color: '#ffcf4a', toneMapped: false}), 150, g);
    // the grease-marked cap close-up
    SB.cap = cutout(g, 0.9, 0.6, (c, w, h) => {
      c.fillStyle = '#1d1b2e';
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.beginPath();
      c.ellipse(w / 2, h * 0.7, w * 0.42, h * 0.5, 0, Math.PI, 0);
      c.closePath();
      c.fill();
      c.beginPath();
      c.roundRect(w * 0.06, h * 0.62, w * 0.88, h * 0.2, 10);
      c.fillStyle = '#2b2d42';
      c.fill();
      c.stroke();
      c.fillStyle = 'rgba(120,110,90,0.9)';
      c.beginPath();
      c.ellipse(w * 0.55, h * 0.36, w * 0.18, h * 0.07, -0.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(160,150,120,0.7)';
      c.beginPath();
      c.ellipse(w * 0.45, h * 0.4, w * 0.12, h * 0.04, -0.1, 0, Math.PI * 2);
      c.fill();
    }, {center: true});
    SB.autrey = mkChar('autrey', g);
    SB.holl = mkChar('holl', g);
    SB.kids = [mkChar('kid2', g, 1.15), mkChar('kid4', g, 1.3)];
    SB.crowd = ['tourist', 'suit', 'hoodie', 'aud2', 'tee'].map((lk) => mkChar(lk, g));
  }

  const SETS_G = [sub];
  for (const grp of SETS_G) scene.add(grp);

  // ------------------------------------------------------------------- per-shot updates
  let LOW = false;
  const lieFlat = (ch, x, z, yaw = 0) => {
    if (LOW) {
      ch.flat = false;
      ch.place(x + (ch === SB.autrey ? 0.9 : 0.4), ch === SB.autrey ? 0.3 : 0.2, z, true, 0.9);
      ch.mesh.rotation.x = 0;
      ch.mesh.rotation.z = Math.PI / 2;
      return;
    }
    ch.flat = true;
    ch.place(x, 0.06, z);
    ch.mesh.rotation.set(-Math.PI / 2, 0, yaw);
  };
  const stand = (ch, x, y, z, vis = true) => {
    ch.flat = false;
    ch.mesh.rotation.x = 0;
    ch.mesh.rotation.z = 0;
    ch.place(x, y, z, vis);
  };

  const subUpd = (t, mode) => {
    LOW = mode === 'hook' || mode === 'arrive' || mode === 'over' || mode === 'capShot';
    scene.background = new THREE.Color('#1a1918');
    scene.fog = new THREE.Fog('#1a1918', 18, 45);
    hemi.color.set('#fff4e0');
    hemi.groundColor.set('#3a3836');
    hemi.intensity = 1.1;
    sun.color.set('#fff2d8');
    sun.intensity = 1.1;
    sun.position.set(2, 6, 6);
    const fx = trainFront(t);
    SB.train.position.x = fx;
    SB.train.visible = fx > -55;
    SB.beam.position.set(fx + 3, 1.0, -1.0);
    SB.beam.material.opacity = SB.train.visible ? 0.35 : 0;
    warm.position.set(fx + 2, 1.2, -1.0);
    warm.color.set('#fff2b0');
    warm.distance = 10;
    warm.intensity = SB.train.visible ? 3 : 0;
    // sparks under the wheels while it brakes over them
    SB.sparks.begin();
    if (t > T.make - 0.3 && t < T.both) {
      for (let i = 0; i < 150; i++) {
        const age = frac(hsh(i, 1) + t * 3) * 0.4;
        SB.sparks.push(fx - 0.8 - hsh(i, 5) * 9 + age * 3, 0.15 + age * (1.5 + hsh(i, 2) * 2) - 6 * age * age, -1.0 + (hsh(i, 3) > 0.5 ? 0.45 : -0.45) + (hsh(i, 4) - 0.5) * age * 3);
      }
    }
    SB.sparks.end();
    SB.cap.show(0.4, 0.6, -2.4, mode === 'capShot' ? pop(t, T.grease - 0.1, 0.3) : 0, -0.1);
    // bystanders and the girls on the platform
    const shocked = t > T.fell - 0.2;
    SB.crowd.forEach((ch, i) => {
      stand(ch, [-5.2, -4.0, -2.8, 4.4, 5.6][i], PLAT, 1.0 + (i % 2) * 0.5);
      const cheer = t > T.both - 0.2;
      ch.draw({expr: cheer ? 'laugh' : shocked ? 'shock' : 'neutral', armL: cheer ? [150, 170] : shocked ? [80, 160] : [20, 10], armR: cheer ? [150, 170] : shocked ? [80, 160] : [20, 10], talk: cheer ? 0.5 + 0.5 * Math.sin(t * 18 + i) : 0, lookX: 0.5, lookY: shocked ? 0.6 : 0, blink: blink(t, i)});
    });
    SB.kids.forEach((ch, i) => {
      stand(ch, 1.4 + i * 0.6, PLAT, 1.3 + i * 0.25);
      const scared = t > T.jumped3 && t < T.both;
      ch.draw({expr: t > T.both ? 'grin' : scared ? 'shock' : 'neutral', armL: scared ? [80, 160] : [20, 10], armR: [20, 10], lookX: -0.4, lookY: scared ? 0.6 : 0, blink: blink(t, i * 1.3)});
    });
    // the young man: seizure, falls onto the track, then pressed into the trough
    const hk = mode === 'hook';
    if (hk) lieFlat(SB.holl, 0.0, -1.0, 0.1);
    else if (t < T.fell - 0.1) {
      stand(SB.holl, -0.6, PLAT, 0.8);
    } else if (t < T.pushed) {
      const k = prog(t, T.fell - 0.1, T.fell + 0.4, (x) => clamp01(x) ** 2);
      if (k < 1) {
        stand(SB.holl, lerp(-0.6, -0.3, k), lerp(PLAT, 0.1, k), lerp(0.8, -0.3, k));
        SB.holl.mesh.rotation.z = -1.4 * k;
      } else lieFlat(SB.holl, -0.2, -0.4, 0.4);
    } else lieFlat(SB.holl, 0.0, -1.0, 0.1);
    const hs = t < T.fell - 0.1 && t > T.seizure - 0.1 ? {expr: 'closed', lookX: Math.sin(t * 40) * 0.5, tilt: 10 * Math.sin(t * 37), armL: [60 + 30 * Math.sin(t * 31), 150], armR: [60 + 30 * Math.sin(t * 29), 150]} : t > T.lived ? {expr: 'grin', armL: [30, 20], armR: [30, 20]} : {expr: 'closed', armL: [20, 10], armR: [20, 10]};
    SB.holl.draw(hs);
    // Autrey: on the platform, jumps, lies on top of him
    if (hk) {
      const k = prog(t, T.jumped0 - 0.1, T.jumped0 + 0.5, lin);
      if (k < 1) stand(SB.autrey, 0.4, lerp(PLAT, 0.1, k * k) + Math.sin(k * Math.PI) * 0.5, lerp(0.9, -0.6, k));
      else lieFlat(SB.autrey, 0.05, -1.0, 0.12);
    } else if (t < T.jumped3) stand(SB.autrey, 0.9, PLAT, 1.1);
    else if (t < T.lay) {
      const k = prog(t, T.jumped3, T.jumped3 + 0.55, lin);
      stand(SB.autrey, lerp(0.9, 0.3, k), lerp(PLAT, 0.1, k * k) + Math.sin(k * Math.PI) * 0.5, lerp(1.1, -0.5, k));
    } else if (t < T.both + 0.4) lieFlat(SB.autrey, 0.05, -1.0, 0.12);
    else if (mode === 'end') stand(SB.autrey, 0.9, PLAT, 1.1);
    else stand(SB.autrey, 0.4, 0.1, -0.7);
    let as = {expr: 'neutral', armL: [20, 10], armR: [20, 10], lookX: -0.3, blink: blink(t, 0.5)};
    if (hk) as = {...as, expr: 'serious', armL: [150, 170], armR: [150, 170]};
    else if (mode === 'autrey') as = {...as, expr: 'grin', armL: [40, 140]};
    else if (mode === 'jump' || mode === 'trapped') as = {...as, expr: t > T.time ? 'worried' : 'serious', sweat: t > T.time, armL: [120, 160], armR: [120, 160], lookX: -0.8};
    else if (mode === 'lie' || mode === 'arrive' || mode === 'over') as = {...as, expr: 'closed', armL: [150, 170], armR: [150, 170]};
    else if (mode === 'lived' || mode === 'end' || mode === 'capShot') as = {...as, expr: 'grin', armL: [150, 170], armR: [20, 10], lookX: 0.2};
    SB.autrey.draw(as);
  };

  const SETS = {
    hook: {g: sub, upd: (t) => subUpd(t, 'hook'), cam: camPath([
      [0, 6.0, 0.9, -1.0, 0.0, 0.5, -1.0, 52],
      [SH.hook.end, 5.4, 0.8, -1.0, 0.0, 0.5, -1.0, 52],
    ])},
    fall: {g: sub, upd: (t) => subUpd(t, 'fall'), cam: camPath([
      [SH.fall.start, -0.4, 2.3, -2.8, -0.5, 1.6, 0.6, 50],
      [T.seizure, -0.5, 2.1, -2.75, -0.55, 1.8, 0.7, 46],
      [T.fell + 0.3, -0.2, 2.0, -2.8, -0.2, 0.5, -0.4, 50],
      [SH.fall.end, -0.1, 2.0, -2.8, -0.1, 0.4, -0.5, 50],
    ])},
    autrey: {g: sub, upd: (t) => subUpd(t, 'autrey'), cam: camPath([
      [SH.autrey.start, 2.6, 2.6, 4.6, 1.2, 2.3, 1.1, 48],
      [T.daughters, 2.2, 2.4, 3.9, 1.5, 2.0, 1.2, 46],
      [SH.autrey.end, 2.1, 2.35, 3.7, 1.5, 2.0, 1.2, 46],
    ])},
    jump: {g: sub, upd: (t) => subUpd(t, 'jump'), cam: camPath([
      [SH.jump.start, 1.6, 1.6, -2.7, -10.0, 1.0, -1.0, 50],
      [T.jumped3 - 0.2, 1.6, 2.2, -2.8, 0.6, 1.2, 0.5, 50],
      [SH.jump.end, 1.3, 2.0, -2.8, 0.3, 0.5, -0.6, 50],
    ])},
    trapped: {g: sub, upd: (t) => subUpd(t, 'trapped'), cam: camPath([
      [SH.trapped.start, 2.2, 2.2, 2.0, 0.2, 0.6, -0.8, 50],
      [T.only, 3.4, 0.9, -1.9, -12.0, 1.2, -1.0, 50],
      [SH.trapped.end, 3.0, 0.9, -1.9, -6.0, 1.0, -1.0, 50],
    ])},
    lie: {g: sub, upd: (t) => subUpd(t, 'lie'), cam: camPath([
      [SH.lie.start, 0.4, 3.4, 0.4, 0.0, 0.0, -1.0, 48],
      [SH.lie.end, 0.2, 2.6, 0.1, 0.0, 0.0, -1.0, 44],
    ])},
    arrive: {g: sub, upd: (t) => subUpd(t, 'arrive'), cam: camPath([
      [SH.arrive.start, 3.8, 0.6, -2.2, -8.0, 0.9, -1.0, 50],
      [SH.arrive.end, 3.2, 0.5, -2.2, -4.0, 0.7, -1.0, 52],
    ])},
    over: {g: sub, upd: (t) => subUpd(t, 'over'), cam: camPath([
      [SH.over.start, 6.0, 0.7, -1.0, 0.0, 0.3, -1.0, 52],
      [SH.over.end, 6.5, 0.8, -1.0, 0.0, 0.4, -1.0, 52],
    ])},
    capShot: {g: sub, upd: (t) => subUpd(t, 'capShot'), cam: camPath([
      [SH.capShot.start, 0.4, 0.75, -3.05, 0.4, 0.6, -2.4, 60],
      [SH.capShot.end, 0.4, 0.74, -3.0, 0.4, 0.6, -2.4, 58],
    ])},
    lived: {g: sub, upd: (t) => subUpd(t, 'lived'), cam: camPath([
      [SH.lived.start, 6.0, 3.4, 8.0, 0.0, 1.6, 0.5, 52],
      [SH.lived.end, 5.0, 3.0, 7.4, 0.0, 1.6, 0.5, 52],
    ])},
    end: {g: sub, upd: (t) => subUpd(t, 'end'), cam: camPath([
      [SH.end.start, 1.6, 2.4, 4.4, 1.2, 1.9, 1.0, 48],
      [TL.duration, 1.3, 2.3, 3.8, 1.2, 1.9, 1.0, 46],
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
    [SH.fall.start + 0.15, T.seizure - 0.1, 'New York, 2007', 'subway station'],
  ];
  const LBL = [
    [T.construction, SH.autrey.end, 'WESLEY AUTREY, 50'],
    [T.daughters, SH.autrey.end, 'WITH HIS 2 GIRLS'],
    [T.gap, SH.lie.end, 'BETWEEN THE RAILS'],
    [T.close, T.grease - 0.25, 'INCHES TO SPARE'],
    [T.both, SH.lived.end, 'BOTH SURVIVED'],
  ];
  const hookEl = document.createElement('div');
  hookEl.className = 'cover';
  hookEl.innerHTML = `<div class="l1">${HOOK[0]}</div><div class="l2" style="font-size:124px">${HOOK[1]}</div>`;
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
    for (const ch of chars) if (!ch.flat) ch.mesh.rotation.y = Math.atan2(camera.position.x - ch.mesh.position.x, camera.position.z - ch.mesh.position.z);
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
    flash.style.opacity = 0.3 * Math.exp(-Math.max(0, t - T.both) * 4) * (t >= T.both ? 1 : 0);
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
