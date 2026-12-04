import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import {at, ball, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';

// Chiune Sugihara, Kaunas 1940: Tokyo says no, he writes transit visas by hand anyway, day and
// night, and is still signing them from the train. Short format (hook < 2 s, title at frame 0).
// Generic cartoons, no flags or emblems. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'sugihara', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  no0: W(0, 'no'),
  anyway0: W(0, 'anyway'),
  train0: W(0, 'train'),
  lithuania: W(1, 'lithuania'),
  jewish: W(1, 'jewish'),
  lined: W(1, 'lined'),
  consulate: W(1, 'consulate'),
  desperate: W(1, 'desperate'),
  chiune: W(2, 'chiune'),
  asked: W(2, 'asked'),
  visas2: W(2, 'visas'),
  tokyo2: W(2, 'tokyo', 1),
  no2: W(2, 'no'),
  wrote: W(3, 'wrote'),
  hand: W(3, 'hand'),
  morning: W(3, 'morning'),
  night: W(3, 'night'),
  ordered: W(4, 'ordered'),
  country: W(4, 'country'),
  kept: W(4, 'kept'),
  save: W(5, 'save'),
  station: W(6, 'station'),
  signing: W(6, 'signing'),
  move: W(6, 'move'),
  two7: W(7, 'two'),
  whole: W(7, 'whole'),
  today: W(8, 'today'),
  tens: W(8, 'tens'),
  alive: W(8, 'alive'),
  saved: W(8, 'saved'),
};

const cutAt = (n) => L(n).a - 0.12;
const SHOTS = [
  {id: 'hook', start: 0},
  {id: 'line', start: cutAt(1)},
  {id: 'ask', start: cutAt(2)},
  {id: 'write', start: cutAt(3)},
  {id: 'order', start: cutAt(4)},
  {id: 'q', start: cutAt(5)},
  {id: 'station', start: cutAt(6)},
  {id: 'visas', start: cutAt(7)},
  {id: 'end', start: cutAt(8)},
];
SHOTS.forEach((s, i) => (s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].start : TL.duration));
const SH = Object.fromEntries(SHOTS.map((s) => [s.id, s]));
const HOOK = ['HIS GOVERNMENT', 'SAID NO'];

// the train: x offset of the carriages. Creeps off in the hook, then starts to move on "began"
const trainX = (t) => {
  if (t < SH.line.start) return lerp(0, 2.2, prog(t, 0, SH.line.start, (x) => clamp01(x) ** 1.5));
  return lerp(0, 3.0, prog(t, W(6, 'began') - 0.2, SH.station.end, (x) => clamp01(x) ** 1.7));
};
// how many visas lie on the desk
const stackN = (t) => Math.floor(lerp(2, 60, prog(t, T.wrote, SH.order.end, lin)));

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


  const visaPaint = (c, w, h) => {
    c.fillStyle = '#fbf3df';
    c.beginPath();
    c.rect(6, 6, w - 12, h - 12);
    c.fill();
    ink(c, 6);
    c.fillStyle = '#9a8f80';
    for (let k = 0; k < 5; k++) c.fillRect(w * 0.12, h * (0.2 + k * 0.1), w * (0.5 - (k % 2) * 0.15), 5);
    c.strokeStyle = '#c0392b';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(w * 0.75, h * 0.32, w * 0.12, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#1d3a6a';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(w * 0.15, h * 0.82);
    c.bezierCurveTo(w * 0.3, h * 0.7, w * 0.4, h * 0.92, w * 0.6, h * 0.78);
    c.stroke();
  };
  const REF = ['refA', 'refB', 'gran', 'kid1', 'aud3', 'mom20', 'kid4', 'dad20', 'refB', 'aud1', 'kid3', 'refA', 'aud2', 'gran', 'kid2', 'aud4', 'dad20', 'refA'];

  // ===================================================================== the consulate: a house, a fence, the queue
  const ext = new THREE.Group();
  const EX = {};
  {
    const g = ext;
    ground(g, toon('#7a9a5a'), 160);
    g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(60, 5), toon('#b9ad98')).rotateX(-Math.PI / 2), 0, 0.01, 3.5));
    const wall = '#efe4cc';
    g.add(at(box(9, 5.2, 5, wall, 0.04), 0, 2.6, -4.5));
    const roof = solid(new THREE.ConeGeometry(6.6, 2.2, 4).rotateY(Math.PI / 4), '#8a4a3a', 0.04);
    roof.scale.set(1.0, 1, 0.62);
    g.add(at(roof, 0, 6.3, -4.5));
    for (const [x, y] of [[-3, 1.5], [3, 1.5], [-3, 3.9], [0, 3.9], [3, 3.9]]) {
      const w = window2(1.1, 1.3, '#a8c8e0', '#ffffff', 2);
      g.add(at(w.mesh, x, y, -1.98));
    }
    EX.win = window2(1.1, 1.3, '#a8c8e0', '#ffffff', 2);
    const door = sign(1.3, 2.2, 260, 440, (c, w, h) => {
      c.fillStyle = '#6b4a32';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = INK;
      c.lineWidth = 10;
      c.strokeRect(5, 5, w - 10, h - 10);
      c.strokeRect(30, 30, w - 60, h * 0.4);
      c.strokeRect(30, h * 0.52, w - 60, h * 0.4);
    });
    g.add(at(door.mesh, 0, 1.1, -1.98));
    const plate = sign(2.6, 0.5, 520, 100, (c, w, h) => {
      c.fillStyle = '#1d1b2e';
      c.fillRect(0, 0, w, h);
      ttext(c, 'CONSULATE', w / 2, h / 2 + 3, 64, '#f4ecd8');
    });
    g.add(at(plate.mesh, 0, 2.6, -1.97));
    // an iron fence with a gate
    const bars = pool(new THREE.BoxGeometry(0.05, 1.4, 0.05), toon('#2b2d42'), 200, g);
    bars.begin();
    for (let x = -10; x <= 10; x += 0.22) if (Math.abs(x) > 0.8) bars.push(x, 0.7, 1.0);
    bars.end();
    g.add(at(box(20, 0.08, 0.08, '#2b2d42', 0), 0, 1.35, 1.0));
    for (const x of [-0.85, 0.85]) g.add(at(box(0.25, 1.8, 0.25, '#b9ad98', 0.02), x, 0.9, 1.0));
    for (let i = 0; i < 6; i++) {
      const tr = solid(new THREE.SphereGeometry(1.4, 12, 8), '#4f7a3a', 0.04);
      tr.scale.set(1, 1.2, 1);
      g.add(at(tr, (i % 2 ? 1 : -1) * (7 + i * 1.6), 2.8, -1 - i * 1.2));
      g.add(at(box(0.25, 1.6, 0.25, '#6b4a32', 0.02), (i % 2 ? 1 : -1) * (7 + i * 1.6), 0.8, -1 - i * 1.2));
    }
    // the queue: from the gate down the street
    EX.q = REF.map((lk) => mkChar(lk, g, lk.startsWith('kid') ? 1.25 : 1.9));
    EX.sugi = mkChar('sugihara', g);
    // the end: everyone alive because of him
    EX.crowd = Array.from({length: 34}, (_, i) => {
      const lk = ['aud1', 'aud2', 'aud3', 'aud4', 'kid1', 'kid2', 'kid3', 'kid4', 'mom20', 'dad20', 'tee', 'hoodie', 'tourist', 'suit', 'gran', 'nb1', 'nb2'][i % 17];
      const ch = mkChar(lk, g, lk.startsWith('kid') ? 1.25 : 1.9);
      ch.x = (hsh(i, 1) - 0.5) * 12;
      ch.z = 2.4 + hsh(i, 2) * 3.8;
      return ch;
    });
    EX.cards = Array.from({length: 18}, () => cutout(g, 0.42, 0.56, visaPaint, {center: true}));
  }

  // ===================================================================== the office: desk, lamp, the stack of visas
  const off = new THREE.Group();
  const OF = {};
  {
    const g = off;
    ground(g, toon('#ffffff', {map: woodTex('#8a5a3a', 13, [6, 6])}), 30);
    g.add(at(box(10, 4.2, 0.2, '#d9cdb4', 0.03), 0, 2.1, -1.7));
    g.add(at(box(10, 0.9, 0.24, '#5a3a22', 0.03), 0, 0.45, -1.62));
    OF.sky = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), new THREE.MeshBasicMaterial({color: '#a8d4f0'}));
    g.add(at(OF.sky, 1.6, 2.3, -1.58));
    OF.win = sign(1.6, 1.4, 320, 280, (c, w, h) => {
      c.strokeStyle = '#f4efe4';
      c.lineWidth = 22;
      c.strokeRect(11, 11, w - 22, h - 22);
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(w / 2, 0);
      c.lineTo(w / 2, h);
      c.moveTo(0, h * 0.45);
      c.lineTo(w, h * 0.45);
      c.stroke();
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.strokeRect(4, 4, w - 8, h - 8);
    });
    OF.win.mesh.material.transparent = true;
    g.add(at(OF.win.mesh, 1.6, 2.3, -1.56));
    const pic = sign(1.0, 0.7, 200, 140, (c, w, h) => {
      c.fillStyle = '#c9a46a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#e8dcc0';
      c.fillRect(14, 14, w - 28, h - 28);
      c.fillStyle = '#7a8a6a';
      c.beginPath();
      c.moveTo(14, h - 14);
      c.lineTo(w * 0.4, h * 0.35);
      c.lineTo(w * 0.6, h * 0.6);
      c.lineTo(w * 0.75, h * 0.4);
      c.lineTo(w - 14, h - 14);
      c.fill();
    });
    g.add(at(pic.mesh, -1.6, 2.5, -1.58));
    // the desk
    g.add(at(box(2.6, 0.12, 1.2, '#6b4a32', 0.03), 0, 0.85, 0.2));
    for (const x of [-1.1, 1.1]) g.add(at(box(0.4, 0.8, 1.1, '#5a3a22', 0.03), x, 0.4, 0.2));
    OF.lamp = new THREE.Group();
    OF.lamp.add(at(box(0.08, 0.5, 0.08, '#2f6b4f', 0.01), 0, 0.25, 0));
    OF.lamp.add(at(solid(new THREE.ConeGeometry(0.25, 0.22, 16, 1, true), '#2f6b4f', 0.02), 0, 0.55, 0));
    OF.bulb = glow('#ffd98a', 1.6, 0.0);
    OF.lamp.add(at(OF.bulb, 0, 0.45, 0));
    g.add(at(OF.lamp, -0.9, 0.91, 0.0));
    OF.stack = pool(new THREE.BoxGeometry(0.34, 0.012, 0.44), toon('#fbf3df'), 80, g);
    OF.ink = cyl(0.06, 0.06, 0.1, '#1d1b2e', 10, 0.01);
    g.add(at(OF.ink, 0.35, 0.96, 0.35));
    OF.sugi = mkChar('sugihara', g);
    OF.wife = mkChar('grete', g);
    OF.tele = cutout(g, 1.3, 0.9, (c, w, h) => {
      c.fillStyle = '#fbf3df';
      c.beginPath();
      c.rect(8, 8, w - 16, h - 16);
      c.fill();
      ink(c, 8);
      ttext(c, 'TELEGRAM', w / 2, h * 0.2, 44, '#5a4a3a');
      c.fillStyle = '#9a8f80';
      c.fillRect(w * 0.12, h * 0.33, w * 0.76, 6);
      ttext(c, 'REQUEST', w / 2, h * 0.52, 80, '#1d1b2e');
      ttext(c, 'DENIED', w / 2, h * 0.76, 110, '#c0392b');
    }, {center: true});
    OF.tele2 = cutout(g, 1.3, 0.9, (c, w, h) => {
      c.fillStyle = '#fbf3df';
      c.beginPath();
      c.rect(8, 8, w - 16, h - 16);
      c.fill();
      ink(c, 8);
      ttext(c, 'TELEGRAM', w / 2, h * 0.2, 44, '#5a4a3a');
      c.fillStyle = '#9a8f80';
      c.fillRect(w * 0.12, h * 0.33, w * 0.76, 6);
      ttext(c, 'CLOSE THE', w / 2, h * 0.52, 80, '#1d1b2e');
      ttext(c, 'CONSULATE', w / 2, h * 0.76, 90, '#c0392b');
    }, {center: true});
  }

  // ===================================================================== the station: an old train, the crowd on the platform
  const stn = new THREE.Group();
  const SN = {};
  {
    const g = stn;
    ground(g, toon('#5a5650'), 160);
    const PL = 0.6;
    g.add(at(box(60, PL, 4, '#9a8f80', 0.03), 0, PL / 2, 2.0));
    g.add(at(box(60, 0.02, 0.3, '#e8e4d8', 0), 0, PL + 0.01, 0.15));
    for (const z of [-1.4, -0.6]) g.add(at(box(120, 0.1, 0.08, '#8a8f9a', 0), 0, 0.1, z));
    const ties = pool(new THREE.BoxGeometry(0.2, 0.06, 1.4), toon('#4a3a2e'), 300, g);
    ties.begin();
    for (let x = -60; x < 60; x += 0.5) ties.push(x, 0.03, -1.0);
    ties.end();
    // a canopy on posts
    g.add(at(box(40, 0.15, 3.6, '#6b4a32', 0.02), 0, 4.0, 2.4));
    for (let x = -18; x <= 18; x += 4) if (Math.abs(x) > 6) g.add(at(box(0.18, 3.4, 0.18, '#4a3a2e', 0.02), x, PL + 1.7, 3.6));
    const sky = sign(200, 40, 800, 160, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#9fc4e8');
      gr.addColorStop(1, '#e8ddc8');
      c.fillStyle = gr;
      c.fillRect(0, 0, w, h);
    });
    g.add(at(sky.mesh, 0, 0, -30));
    // the train: dark green carriages, open windows (holes in the side panel)
    SN.train = new THREE.Group();
    g.add(SN.train);
    const side = (c, w, h) => {
      c.fillStyle = '#2f5a3f';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#e8c75a';
      c.fillRect(0, h * 0.78, w, 8);
      c.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.roundRect(w * (0.08 + i * 0.235), h * 0.18, w * 0.16, h * 0.34, 12);
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = INK;
      c.lineWidth = 8;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.roundRect(w * (0.08 + i * 0.235), h * 0.18, w * 0.16, h * 0.34, 12);
        c.stroke();
      }
      c.strokeRect(4, 4, w - 8, h - 8);
    };
    for (let i = 0; i < 3; i++) {
      const x0 = -i * 5.2;
      SN.train.add(at(box(5.0, 2.4, 0.8, '#3a2a22', 0.02), x0, 1.75, -1.65));
      const pn = cutout(SN.train, 5.0, 2.4, side, {flat: true});
      pn.show(x0, 0.55, -0.42, 1);
      SN.train.add(at(box(5.1, 0.25, 1.9, '#2b2d42', 0.02), x0, 3.05, -1.0));
      SN.train.add(at(box(4.6, 0.4, 1.4, '#1d1b2e', 0.015), x0, 0.35, -1.0));
    }
    SN.sugi = mkChar('sugihara', SN.train);
    SN.crowd = REF.slice(0, 12).map((lk) => mkChar(lk, g, lk.startsWith('kid') ? 1.25 : 1.9));
    SN.papers = Array.from({length: 8}, () => cutout(g, 0.3, 0.4, visaPaint, {center: true}));
  }

  const SETS_G = [ext, off, stn];
  for (const grp of SETS_G) scene.add(grp);

  // ------------------------------------------------------------------- per-shot updates
  const day = (bg = '#bcd6f2') => {
    scene.background = new THREE.Color(bg);
    scene.fog = new THREE.Fog(bg, 30, 90);
    hemi.color.set('#ffffff');
    hemi.groundColor.set('#7a8a6a');
    hemi.intensity = 1.25;
    sun.color.set('#fff2d8');
    sun.intensity = 1.5;
    sun.position.set(-4, 7, 7);
    warm.intensity = 0;
  };

  const extUpd = (t, mode) => {
    day();
    const glad = mode === 'visas';
    EX.q.forEach((ch, i) => {
      const x = 1.2 + i * 0.95, z = 2.2 + (i % 2) * 0.55 + i * 0.12;
      ch.place(x, 0, z, mode !== 'end');
      const worried = t > T.desperate - 0.2;
      ch.draw({expr: glad ? (i % 2 ? 'laugh' : 'grin') : worried ? (i % 3 ? 'worried' : 'sad') : 'neutral', tear: !glad && worried && i % 4 === 1, armL: glad ? [150, 170] : [20, 10], armR: glad ? [120, 160] : [30, 20], propR: glad ? 'paper' : null, talk: glad ? 0.5 + 0.5 * Math.sin(t * 18 + i) : 0, lookX: -0.7, lookY: 0.2, blink: blink(t, i * 0.7)});
    });
    EX.cards.forEach((m, i) => {
      const k = glad ? pop(t, T.two7 + i * 0.08, 0.3) : 0;
      m.show(-3.2 + (i % 6) * 1.3, 2.4 + (Math.floor(i / 6) % 2) * 0.75 + 0.06 * Math.sin(t * 2 + i), 4.2, i < 12 ? k * 1.1 : 0, 0.15 * Math.sin(i * 2.1));
    });
    EX.sugi.place(0, 0, 7.0, mode === 'end');
    EX.sugi.draw({expr: 'grin', armL: [30, 20], armR: [30, 20], lookX: 0.3, blink: blink(t, 0.4)});
    EX.crowd.forEach((ch, i) => {
      const k = mode === 'end' ? pop(t, SH.end.start + 0.05 + (i % 12) * 0.08, 0.3) : 0;
      ch.place(ch.x, 0, ch.z, k > 0.01, k);
      ch.draw({expr: i % 3 ? 'grin' : 'laugh', armL: i % 4 === 0 ? [150, 170] : [20, 10], armR: i % 3 === 0 ? [150, 170] : [20, 10], talk: 0.4 + 0.4 * Math.sin(t * 16 + i), blink: blink(t, i * 0.5)});
    });
  };

  const offUpd = (t, mode) => {
    const nk = mode === 'write' ? prog(t, T.morning, T.night + 0.4, lin) : mode === 'order' ? 1 : 0;
    scene.background = new THREE.Color('#2a2420');
    scene.fog = null;
    hemi.color.set(lerpCol('#fff4e0', '#8a90b8', nk));
    hemi.groundColor.set('#4a3a2e');
    hemi.intensity = lerp(1.2, 0.8, nk);
    sun.color.set('#fff2d8');
    sun.intensity = lerp(1.3, 0.5, nk);
    sun.position.set(2, 6, 6);
    warm.position.set(-0.9, 1.6, 0.4);
    warm.color.set('#ffb347');
    warm.distance = 5;
    warm.intensity = lerp(0, 4, nk);
    OF.bulb.material.opacity = nk * 0.9;
    OF.sky.material.color.set(lerpCol('#a8d4f0', '#1b2244', nk));
    const n = mode === 'ask' ? 2 : stackN(t);
    OF.stack.begin();
    for (let i = 0; i < n; i++) OF.stack.push(0.6 + (i % 2) * 0.05, 0.92 + Math.floor(i / 2) * 0.014, 0.25, 0, (hsh(i, 1) - 0.5) * 0.2, 0);
    OF.stack.end();
    OF.sugi.place(0, 0, -0.6);
    const writing = mode === 'write' || (mode === 'order' && t > T.kept - 0.2);
    let s = {expr: 'serious', armL: [60, 140], armR: [60, 140], lookX: 0, lookY: 0.5, blink: blink(t, 0.6)};
    if (mode === 'ask') s = t > T.no2 - 0.3 ? {...s, expr: 'sad', lookY: 0.6} : {...s, expr: 'think', armR: [110, 150], propR: 'receiver', lookY: 0};
    if (writing) s = {...s, expr: 'serious', sweat: t > T.night || mode === 'order', armR: [75 + 10 * Math.sin(t * 14), 140 + 8 * Math.sin(t * 9)], propR: 'quill', lookY: 0.7};
    if (mode === 'order' && t < T.kept - 0.2) s = {...s, expr: 'worried', lookY: 0.4};
    OF.sugi.draw(s);
    OF.wife.place(-1.9, 0, -0.9, mode === 'order');
    OF.wife.draw({expr: 'worried', armL: [70, 150], armR: [20, 10], lookX: 0.6, blink: blink(t, 1.4)});
    OF.tele.show(0, 1.95, 0.9, mode === 'ask' ? 0.7 * pop(t, T.tokyo2 - 0.15, 0.3) : 0, -0.05);
    OF.tele2.show(-0.35, 1.95, 0.9, mode === 'order' ? 0.7 * pop(t, T.ordered - 0.1, 0.3) * (1 - smooth((t - T.kept + 0.15) / 0.2)) : 0, 0.05);
  };

  const stnUpd = (t, mode) => {
    day('#cfdcea');
    const tx = trainX(t);
    SN.train.position.x = tx;
    // Sugihara inside the second window of the first carriage, leaning out
    SN.sugi.place(-0.525, 0.75, -0.85);
    SN.sugi.shadow.visible = false;
    SN.sugi.draw({expr: 'serious', sweat: true, armL: [60 + 8 * Math.sin(t * 12), 140], armR: [100 + 12 * Math.sin(t * 9), 160], propR: 'paper', lookX: 0.6, lookY: 0.3, blink: blink(t, 0.6)});
    SN.crowd.forEach((ch, i) => {
      const x = -4.5 + i * 0.85 + tx * 0.6 * (i % 2), z = 0.9 + (i % 3) * 0.45;
      ch.place(x, 0.6, z);
      ch.draw({expr: i % 3 ? 'worried' : 'shock', armL: i % 2 ? [150, 165] : [20, 10], armR: [150 + 8 * Math.sin(t * 10 + i), 165], propR: i % 4 === 0 ? 'paper' : null, lookX: -0.4, lookY: -0.5, walk: tx > 0.2 && i % 2 ? t * 10 + i : null, blink: blink(t, i * 0.6)});
    });
    SN.papers.forEach((m, i) => {
      const k = frac(t * 0.5 + i / SN.papers.length);
      m.show(tx - 0.2 + k * 2.0 + hsh(i, 1) * 1.0, 1.85 - k * 1.0 + Math.sin(k * 7 + i) * 0.15, -0.2 + k * 1.6, 1, k * 8 + i);
    });
  };

  const SETS = {
    hook: {g: stn, upd: (t) => stnUpd(t, 'hook'), cam: camPath([
      [0, 1.6, 2.0, 4.6, 0.0, 1.9, -0.8, 48],
      [SH.hook.end, 2.4, 1.9, 4.2, 0.8, 1.9, -0.8, 46],
    ])},
    line: {g: ext, upd: (t) => extUpd(t, 'line'), cam: camPath([
      [SH.line.start, 14.0, 3.0, 9.0, 4.0, 1.4, 1.0, 46],
      [T.desperate - 0.2, 9.0, 2.0, 6.0, 4.0, 1.4, 2.5, 46],
      [SH.line.end, 7.5, 1.9, 5.2, 4.5, 1.4, 2.8, 44],
    ])},
    ask: {g: off, upd: (t) => offUpd(t, 'ask'), cam: camPath([
      [SH.ask.start, 0.6, 1.9, 3.6, 0.0, 1.5, -0.4, 48],
      [T.tokyo2 - 0.2, 0.2, 1.8, 3.0, 0.0, 1.6, -0.2, 46],
      [SH.ask.end, 0.1, 1.85, 3.2, 0.0, 1.75, 0.2, 48],
    ])},
    write: {g: off, upd: (t) => offUpd(t, 'write'), cam: camPath([
      [SH.write.start, 1.6, 2.3, 2.4, 0.2, 1.0, 0.0, 46],
      [T.morning, 1.2, 2.0, 2.0, 0.2, 1.1, 0.0, 44],
      [SH.write.end, -0.6, 1.9, 3.0, 0.0, 1.4, -0.3, 48],
    ])},
    order: {g: off, upd: (t) => offUpd(t, 'order'), cam: camPath([
      [SH.order.start, -0.4, 1.9, 3.8, -0.4, 1.6, 0.0, 50],
      [SH.order.end, 0.3, 1.8, 2.6, 0.1, 1.3, -0.3, 46],
    ])},
    q: {g: ext, upd: (t) => extUpd(t, 'q'), cam: camPath([
      [SH.q.start, 3.0, 2.0, 9.0, 6.0, 1.2, 2.0, 50],
      [SH.q.end, 2.0, 7.0, 15.0, 7.0, 0.5, 1.0, 50],
    ])},
    station: {g: stn, upd: (t) => stnUpd(t, 'station'), cam: camPath([
      [SH.station.start, -2.0, 2.4, 5.6, 0.0, 1.6, -0.5, 50],
      [SH.station.end, 2.2, 2.0, 4.6, 1.8, 1.8, -0.8, 46],
    ])},
    visas: {g: ext, upd: (t) => extUpd(t, 'visas'), cam: camPath([
      [SH.visas.start, 1.0, 2.4, 11.0, 1.0, 2.2, 2.0, 50],
      [SH.visas.end, 1.5, 2.3, 10.0, 1.5, 2.1, 2.0, 50],
    ])},
    end: {g: ext, upd: (t) => extUpd(t, 'end'), cam: camPath([
      [SH.end.start, 0.0, 2.0, 10.2, 0.0, 1.5, 5.0, 46],
      [TL.duration, 0.0, 5.0, 18.0, 0.0, 1.2, 4.0, 50],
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
    [SH.line.start + 0.15, T.desperate - 0.2, 'Kaunas, Lithuania', 'summer 1940'],
  ];
  const LBL = [
    [T.consulate, SH.line.end, 'JAPANESE CONSULATE'],
    [T.chiune, T.tokyo2 - 0.2, 'CHIUNE SUGIHARA'],
    [T.hand, SH.write.end, 'BY HAND'],
    [T.night, SH.write.end, 'DAY AND NIGHT'],
    [T.kept, SH.order.end, 'HE KEPT WRITING'],
    [T.signing, SH.station.end, 'STILL SIGNING'],
    [T.two7, SH.visas.end, '2,000+ VISAS'],
    [T.whole, SH.visas.end, 'WHOLE FAMILIES'],
    [T.tens, TL.duration + 1, 'TENS OF THOUSANDS'],
  ];
  const hookEl = document.createElement('div');
  hookEl.className = 'cover';
  hookEl.innerHTML = `<div class="l1">${HOOK[0]}</div><div class="l2" style="font-size:150px">${HOOK[1]}</div>`;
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
    flash.style.opacity = 0.3 * Math.exp(-Math.max(0, t - T.today) * 4) * (t >= T.today ? 1 : 0);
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