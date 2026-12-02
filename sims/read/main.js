import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import {at, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';

// The janitor who left $8 million. Story format (see sims/franklin, sims/wayne): 2D stick
// characters in a toon 3D world, one-word captions, a camera that never stops. Beats keyed
// to the narration's word timings. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'read', subtitle: ''}, director: {enabled: false}, watermark: ''};

const frac = (x) => x - Math.floor(x);
const hsh = (i, k = 0) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const pop = (t, t0, d = 0.35) => prog(t, t0, t0 + d, easeOutBack);
const inOut = (t, a, b, f = 0.25) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const win = (t, a, b, d = 0.35) => pop(t, a, d) * (1 - smooth((t - b) / 0.25));
const blink = (t, ph = 0) => frac((t + ph) / 3.3) < 0.05;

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
const cutAt = (n) => L(n).a - 0.12;
const SHOTS = [
  {id: 'hook', start: 0},
  {id: 'town', start: cutAt(1)},
  {id: 'office', start: cutAt(5)},
  {id: 'gifts', start: cutAt(8)},
  {id: 'stage', start: cutAt(12)},
  {id: 'payoff', start: cutAt(15)},
];
SHOTS.forEach((s, i) => (s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].start : TL.duration));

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
const gradTex = (stops) =>
  canvasTex(8, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    stops.forEach(([k, col]) => g.addColorStop(k, col));
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 256);
  });

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.1, 400);
  const hemi = new THREE.HemisphereLight('#ffffff', '#7a7a9a', 1.25);
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(-4, 7, 7);
  const warm = new THREE.PointLight('#ffb347', 0, 9, 1.6);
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
      ch.shadow.scale.setScalar(s);
      ch.mesh.visible = ch.shadow.visible = vis && s > 0.01;
    };
    chars.push(ch);
    return ch;
  };
  const cutouts = [];
  const cutout = (parent, w, h, paint) => {
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * 300);
    cv.height = Math.round(h * 300);
    const c = cv.getContext('2d');
    c.lineJoin = 'round';
    c.lineCap = 'round';
    paint(c, cv.width, cv.height);
    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, h / 2, 0);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: t, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false}));
    parent.add(m);
    m.show = (x, y, z, k) => {
      m.visible = k > 0.01;
      m.position.set(x, y, z);
      m.scale.setScalar(Math.max(0.01, k));
    };
    cutouts.push(m);
    return m;
  };
  const ink = (c, lw) => {
    c.lineWidth = lw;
    c.strokeStyle = INK;
    c.stroke();
  };
  const ttext = (c, str, x, y, size, col, weight = 900) => {
    c.font = `${weight} ${size}px Inter`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const fit = (c.canvas.width * 0.92) / c.measureText(str).width;
    if (fit < 1) c.font = `${weight} ${Math.floor(size * fit)}px Inter`;
    c.fillStyle = col;
    c.fillText(str, x, y);
  };
  const coinGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.034, 18);
  const goldMat = toon('#f2c14e');
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const coinPool = (n, parent) => {
    const m = new THREE.InstancedMesh(coinGeo, goldMat, n);
    m.frustumCulled = false;
    m.count = 0;
    parent.add(m);
    m.k = 0;
    m.begin = () => (m.k = 0);
    m.push = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => {
      if (m.k >= n) return;
      P.set(x, y, z);
      Q.setFromEuler(E.set(rx, ry, rz));
      S.set(s, s, s);
      M.compose(P, Q, S);
      m.setMatrixAt(m.k++, M);
    };
    m.end = () => {
      m.count = m.k;
      m.instanceMatrix.needsUpdate = true;
    };
    return m;
  };
  /** a plain building: toon box + painted front (windows, door, sign) + snowy roof slab */
  const building = (parent, x, z, w, h, d, col, paint) => {
    const g = new THREE.Group();
    g.add(at(box(w, h, d, col, 0.04), 0, h / 2, 0));
    const ft = canvasTex(Math.round(w * 120), Math.round(h * 120), (c, cw, ch) => {
      c.fillStyle = col;
      c.fillRect(0, 0, cw, ch);
      paint(c, cw, ch);
    });
    g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({map: ft})), 0, h / 2, d / 2 + 0.01));
    g.add(at(box(w + 0.3, 0.22, d + 0.3, '#f4f7fb', 0.03), 0, h + 0.11, 0));
    g.position.set(x, 0, z);
    parent.add(g);
    return g;
  };
  const windows = (c, cw, ch, cols, rows, top, bottom, lit = 0.5, seed = 1) => {
    const gx = cw / cols, gy = (ch - top - bottom) / rows;
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < cols; k++) {
        const x = gx * k + gx * 0.2, y = top + gy * r + gy * 0.18, ww = gx * 0.6, hh = gy * 0.62;
        c.fillStyle = '#f4eee0';
        c.fillRect(x - 5, y - 5, ww + 10, hh + 10);
        c.fillStyle = hsh(seed * 31 + r * 7 + k, 3) < lit ? '#ffd98a' : '#3a4566';
        c.fillRect(x, y, ww, hh);
        c.fillStyle = '#f4eee0';
        c.fillRect(x + ww / 2 - 2, y, 4, hh);
      }
  };
  const car = (parent, x, z, col) => {
    const g = new THREE.Group();
    g.add(at(box(1.5, 0.42, 0.8, col, 0.03), 0, 0.42, 0));
    g.add(at(box(0.9, 0.36, 0.74, col, 0.03), -0.1, 0.8, 0));
    g.add(at(box(0.86, 0.26, 0.76, '#a8d8ff', 0.02), -0.1, 0.82, 0));
    for (const [wx, wz] of [[-0.48, 0.4], [0.48, 0.4], [-0.48, -0.4], [0.48, -0.4]]) {
      const wh = cyl(0.17, 0.17, 0.1, '#2b2d42', 14, 0.02);
      wh.rotation.x = Math.PI / 2;
      g.add(at(wh, wx, 0.2, wz));
    }
    g.add(at(box(1.55, 0.06, 0.84, '#f4f7fb', 0.01), -0.1, 1.0, 0));
    g.position.set(x, 0, z);
    parent.add(g);
    return g;
  };
  const pine = (parent, x, z, s = 1) => {
    const g = new THREE.Group();
    g.add(at(cyl(0.08, 0.1, 0.5, '#6b4426', 6, 0.02), 0, 0.25, 0));
    g.add(at(solid(new THREE.ConeGeometry(0.6, 1.1, 8), '#3f7a52', 0.035), 0, 0.95, 0));
    g.add(at(solid(new THREE.ConeGeometry(0.45, 0.9, 8), '#4a8a5c', 0.03), 0, 1.45, 0));
    g.add(at(solid(new THREE.ConeGeometry(0.25, 0.4, 8), '#f4f7fb', 0.02), 0, 1.85, 0));
    g.scale.setScalar(s);
    g.position.set(x, 0, z);
    parent.add(g);
  };

  // ===================================================================== the town (snowy Vermont street)
  const town = new THREE.Group();
  const TW = {};
  {
    const g = town;
    const snowTex = canvasTex(256, 256, (c) => {
      c.fillStyle = '#e9eef6';
      c.fillRect(0, 0, 256, 256);
      const r = rng(5);
      for (let i = 0; i < 300; i++) {
        c.fillStyle = `rgba(150,170,210,${0.05 + r() * 0.08})`;
        c.beginPath();
        c.arc(r() * 256, r() * 256, 2 + r() * 8, 0, Math.PI * 2);
        c.fill();
      }
    }, [30, 30]);
    const gnd = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshToonMaterial({map: snowTex}));
    gnd.rotation.x = -Math.PI / 2;
    g.add(gnd);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 2.4), new THREE.MeshToonMaterial({color: '#6c6f7f'}));
    road.rotation.x = -Math.PI / 2;
    road.position.set(4, 0.005, 2.0);
    g.add(road);
    for (let x = -30; x < 40; x += 2) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.08), new THREE.MeshBasicMaterial({color: '#f2d36b'}));
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.01, 2.0);
      g.add(dash);
    }
    // gas station
    const gs = new THREE.Group();
    gs.add(at(box(3.4, 0.25, 2.0, '#d64545', 0.035), 0, 2.7, 0));
    gs.add(at(box(3.5, 0.08, 2.1, '#f4f7fb', 0.02), 0, 2.86, 0));
    for (const x of [-1.4, 1.4]) gs.add(at(cyl(0.09, 0.09, 2.6, '#e9e4d8', 8, 0.02), x, 1.3, 0));
    TW.pump = cutout(gs, 0.6, 1.2, (c, w, h) => {
      c.beginPath();
      c.roundRect(12, 20, w - 24, h - 30, 14);
      c.fillStyle = '#d64545';
      c.fill();
      ink(c, 10);
      c.beginPath();
      c.roundRect(34, 50, w - 68, h * 0.26, 8);
      c.fillStyle = '#e8f4ff';
      c.fill();
      ink(c, 6);
      ttext(c, '$0.99', w / 2, 50 + h * 0.13, 34, INK);
    });
    TW.pump.show(-0.6, 0, -0.3, 1);
    const kiosk = building(gs, 0.4, -2.0, 2.6, 2.3, 1.6, '#efe2c4', (c, cw, ch) => {
      windows(c, cw, ch, 2, 1, ch * 0.18, ch * 0.35, 1, 2);
      c.fillStyle = '#d64545';
      c.fillRect(0, 0, cw, ch * 0.14);
      ttext(c, 'GAS', cw / 2, ch * 0.07, ch * 0.11, '#ffffff');
      c.fillStyle = '#5a3a22';
      c.fillRect(cw * 0.42, ch * 0.62, cw * 0.16, ch * 0.38);
    });
    void kiosk;
    gs.position.set(-8, 0, 0);
    g.add(gs);
    TW.gasCar = car(g, -9.7, 0.6, '#5d8fc4');
    // department store
    building(g, -2.2, -1.6, 4.8, 3.8, 2.4, '#c46a4a', (c, cw, ch) => {
      c.fillStyle = '#2f3a52';
      c.fillRect(0, ch * 0.12, cw, ch * 0.16);
      ttext(c, 'DEPARTMENT STORE', cw / 2, ch * 0.2, ch * 0.1, '#ffd23f');
      c.fillStyle = '#f4eee0';
      c.fillRect(cw * 0.06, ch * 0.42, cw * 0.36, ch * 0.4);
      c.fillRect(cw * 0.58, ch * 0.42, cw * 0.36, ch * 0.4);
      c.fillStyle = '#ffe3a1';
      c.fillRect(cw * 0.08, ch * 0.44, cw * 0.32, ch * 0.36);
      c.fillRect(cw * 0.6, ch * 0.44, cw * 0.32, ch * 0.36);
      c.fillStyle = '#5a3a22';
      c.fillRect(cw * 0.44, ch * 0.5, cw * 0.12, ch * 0.5);
    });
    // Read's little house, woodpile, used car
    const hs = new THREE.Group();
    hs.add(at(box(2.6, 2.0, 2.2, '#9a6a48', 0.04), 0, 1.0, 0));
    const sh = new THREE.Shape();
    sh.moveTo(-1.5, 0);
    sh.lineTo(1.5, 0);
    sh.lineTo(0, 1.2);
    sh.closePath();
    const rg = new THREE.ExtrudeGeometry(sh, {depth: 2.5, bevelEnabled: false});
    rg.translate(0, 0, -1.25);
    hs.add(at(solid(rg, '#f4f7fb', 0.04), 0, 2.0, 0));
    hs.add(at(box(0.6, 1.2, 0.06, '#5a3a22', 0.02), 0.5, 0.6, 1.12));
    hs.add(at(box(0.6, 0.5, 0.06, '#ffd98a', 0.02), -0.6, 1.2, 1.12));
    hs.add(at(box(0.3, 0.9, 0.3, '#7a4a32', 0.03), 0.8, 2.6, -0.3));
    TW.smoke = [];
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshBasicMaterial({color: '#d8dce6', transparent: true, opacity: 0.7}));
      hs.add(s);
      TW.smoke.push(s);
    }
    hs.position.set(4.4, 0, -1.4);
    g.add(hs);
    TW.wood = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const lg = cyl(0.12, 0.12, 0.8, i % 2 ? '#a8763e' : '#8a5a2b', 10, 0.02);
      lg.rotation.x = Math.PI / 2;
      TW.wood.add(at(lg, (i % 4) * 0.26 - 0.4, 0.13 + Math.floor(i / 4) * 0.23, 0));
    }
    TW.wood.position.set(6.2, 0, -0.6);
    g.add(TW.wood);
    TW.stump = cyl(0.25, 0.28, 0.4, '#8a5a2b', 12, 0.025);
    g.add(at(TW.stump, 5.3, 0.2, 0.2));
    TW.log = cyl(0.13, 0.13, 0.4, '#a8763e', 10, 0.02);
    g.add(TW.log);
    TW.myCar = car(g, 2.5, 0.2, '#c9a24a');
    // hospital and library
    building(g, 10.4, -1.8, 4.2, 4.6, 2.6, '#f1ece0', (c, cw, ch) => {
      windows(c, cw, ch, 4, 3, ch * 0.22, ch * 0.28, 0.6, 4);
      c.fillStyle = '#d64545';
      c.fillRect(cw * 0.44, ch * 0.04, cw * 0.12, ch * 0.14);
      c.fillRect(cw * 0.39, ch * 0.08, cw * 0.22, ch * 0.06);
      ttext(c, 'HOSPITAL', cw / 2, ch * 0.78, ch * 0.08, '#2f5d8a');
      c.fillStyle = '#8fb3d9';
      c.fillRect(cw * 0.4, ch * 0.84, cw * 0.2, ch * 0.16);
    });
    const lib = building(g, 15.6, -1.8, 4.2, 3.6, 2.4, '#b5543c', (c, cw, ch) => {
      c.fillStyle = '#efe6d2';
      c.fillRect(0, ch * 0.08, cw, ch * 0.14);
      ttext(c, 'LIBRARY', cw / 2, ch * 0.15, ch * 0.1, '#5a3a22');
      windows(c, cw, ch, 3, 1, ch * 0.32, ch * 0.3, 0.8, 7);
      c.fillStyle = '#5a3a22';
      c.fillRect(cw * 0.42, ch * 0.66, cw * 0.16, ch * 0.34);
    });
    for (const x of [-1.6, -0.55, 0.55, 1.6]) lib.add(at(cyl(0.12, 0.14, 2.6, '#efe6d2', 10, 0.025), x, 1.3, 1.45));
    lib.add(at(box(4.0, 0.3, 0.6, '#efe6d2', 0.03), 0, 2.75, 1.45));
    [[-11, -4, 1.3], [-5.2, -3.6, 1.1], [1.2, -3.8, 1.2], [7.4, -3.4, 1.3], [13.0, -3.8, 1.1], [18.4, -3.2, 1.2], [-10, 4.2, 1.0], [8.0, 4.4, 1.1]].forEach(([x, z, s2]) => pine(g, x, z, s2));
    // far hills
    const hills = sign(80, 10, 1600, 200, (c, w, h) => {
      c.fillStyle = '#c7d3e6';
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 40) c.lineTo(x, h * (0.3 + 0.25 * Math.sin(x * 0.006) + 0.12 * hsh(x, 3)));
      c.lineTo(w, h);
      c.fill();
    });
    hills.mesh.material.transparent = true;
    g.add(at(hills.mesh, 4, 3.0, -28));
    // giant cheques
    const cheque = (amount, to) =>
      cutout(g, 2.6, 1.2, (c, w, h) => {
        c.beginPath();
        c.roundRect(8, 8, w - 16, h - 16, 18);
        c.fillStyle = '#eaf7e6';
        c.fill();
        ink(c, 10);
        c.fillStyle = '#2f7a3f';
        c.fillRect(8, 8, w - 16, h * 0.18);
        ttext(c, 'PAY TO THE ORDER OF', w * 0.5, h * 0.17, h * 0.1, '#ffffff', 800);
        ttext(c, to, w * 0.5, h * 0.4, h * 0.16, INK);
        ttext(c, amount, w * 0.5, h * 0.7, h * 0.26, '#2f7a3f');
      });
    TW.chqH = cheque('$4,800,000', 'THE HOSPITAL');
    TW.chqL = cheque('$1,200,000', 'THE LIBRARY');
    TW.read = mkChar('readOld', g);
    TW.halo = solid(new THREE.TorusGeometry(0.26, 0.045, 6, 20), '#ffd23f', 0.015);
    TW.halo.rotation.x = Math.PI / 2;
    g.add(TW.halo);
    TW.nbrs = ['lady', 'tee', 'baker', 'hoodie'].map((n) => mkChar(n, g, 1.8));
    TW.nurse = mkChar('lady', g, 1.8);
    TW.doc = mkChar('suit', g);
    TW.librarian = mkChar('town', g, 1.8);
    TW.reader = mkChar('tourist', g, 1.7);
    TW.coins = coinPool(320, g);
    TW.pile = coinPool(1000, g);
    // falling snow
    const NS = 700;
    const snowPos = new Float32Array(NS * 3);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    TW.snow = new THREE.Points(sg, new THREE.PointsMaterial({color: '#ffffff', size: 0.06, transparent: true, opacity: 0.9}));
    TW.snow.frustumCulled = false;
    g.add(TW.snow);
    TW.snowAt = (t, cx) => {
      for (let i = 0; i < NS; i++) {
        const fall = 0.35 + hsh(i, 1) * 0.3;
        snowPos[i * 3] = cx - 9 + hsh(i, 2) * 18 + Math.sin(t * 0.8 + i) * 0.2;
        snowPos[i * 3 + 1] = 6 - frac(t * fall / 6 + hsh(i, 3)) * 6;
        snowPos[i * 3 + 2] = -3 + hsh(i, 4) * 9;
      }
      sg.attributes.position.needsUpdate = true;
    };
  }

  // ===================================================================== the lawyer's office
  const office = new THREE.Group();
  const OF = {};
  {
    const g = office;
    g.add(at(box(12, 0.2, 9, '#8a6a4a', 0), 0, -0.1, 0.5));
    g.add(at(box(12, 7, 0.2, '#5d7a6a', 0), 0, 3.5, -2.2));
    g.add(at(box(12, 0.4, 0.15, '#efe6d2', 0.02), 0, 0.2, -2.05));
    const shelf = sign(2.2, 3.0, 440, 600, (c, w, h) => {
      c.fillStyle = '#5a361e';
      c.fillRect(0, 0, w, h);
      for (let r = 0; r < 5; r++) {
        const y = 16 + r * 116;
        c.fillStyle = '#3a2414';
        c.fillRect(14, y, w - 28, 98);
        let x = 20, k = 0;
        while (x < w - 36) {
          const bw = 14 + 16 * hsh(r * 40 + k, 1), bh = 64 + 30 * hsh(r * 40 + k, 2);
          c.fillStyle = ['#7a2f2f', '#2f4a7a', '#3f6a3f', '#7a6a2f', '#4a2f6a'][Math.floor(hsh(r * 40 + k, 3) * 5)];
          c.fillRect(x, y + 98 - bh, bw, bh);
          x += bw + 3;
          k++;
        }
      }
    });
    g.add(at(shelf.mesh, -2.6, 1.7, -2.08));
    const winS = sign(1.6, 1.8, 320, 360, (c, w, h) => {
      c.fillStyle = '#9fb3d9';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 60; i++) {
        c.beginPath();
        c.arc(hsh(i, 1) * w, hsh(i, 2) * h, 3 + hsh(i, 3) * 4, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#e9eef6';
      c.fillRect(0, h * 0.8, w, h * 0.2);
      c.fillStyle = '#efe6d2';
      c.fillRect(w / 2 - 6, 0, 12, h);
      c.fillRect(0, h * 0.45, w, 12);
    });
    g.add(at(box(1.8, 2.0, 0.1, '#efe6d2', 0.03), 2.4, 2.6, -2.08));
    g.add(at(winS.mesh, 2.4, 2.6, -2.02));
    g.add(at(box(2.8, 0.1, 1.2, '#6b4226', 0.03), 0.2, 0.92, -0.2));
    g.add(at(box(2.6, 0.85, 1.0, '#5a361e', 0.03), 0.2, 0.44, -0.25));
    g.add(at(glow('#ffcf7a', 1.4, 0.5), -0.9, 1.5, -0.2));
    OF.will = cutout(g, 0.75, 0.95, (c, w, h) => {
      c.fillStyle = '#fff8e6';
      c.beginPath();
      c.roundRect(8, 8, w - 16, h - 16, 8);
      c.fill();
      ink(c, 8);
      ttext(c, 'LAST WILL', w / 2, h * 0.14, 40, INK);
      ttext(c, 'Ronald Read', w / 2, h * 0.26, 28, '#5a3a22', 700);
      c.fillStyle = '#9a8f80';
      for (let i = 0; i < 7; i++) c.fillRect(30, h * 0.36 + i * 24, w - 60 - (i % 3) * 30, 6);
      ttext(c, '$7,998,000', w / 2, h * 0.86, 40, '#2f7a3f');
    });
    OF.lawyer = mkChar('suit', g);
    OF.family = ['lady', 'tee', 'baker'].map((n) => mkChar(n, g, 1.75));
  }

  // ===================================================================== the explanation stage
  const stage = new THREE.Group();
  const ST = {};
  {
    const g = stage;
    const floor = canvasTex(512, 512, (c) => {
      c.fillStyle = '#1b2350';
      c.fillRect(0, 0, 512, 512);
      c.strokeStyle = 'rgba(140,160,255,0.22)';
      c.lineWidth = 3;
      for (let i = 0; i <= 512; i += 64) {
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i, 512);
        c.moveTo(0, i);
        c.lineTo(512, i);
        c.stroke();
      }
    }, [20, 20]);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshToonMaterial({map: floor}));
    fl.rotation.x = -Math.PI / 2;
    g.add(fl);
    g.add(at(glow('#9fb4ff', 7, 0.35), 0, 2.4, -1.5));
    ST.read = mkChar('read', g);
    // company icons: little buildings with a product sign
    const ICONS = [['SOAP', '#5aa0d6'], ['BANK', '#2f7a3f'], ['DRUGS', '#d64545'], ['RAIL', '#7a5a3a'], ['FOOD', '#e8b53a'], ['OIL', '#2b2d42']];
    ST.icons = ICONS.map(([lbl, col]) =>
      cutout(g, 0.9, 0.9, (c, w, h) => {
        c.beginPath();
        c.moveTo(w * 0.1, h * 0.95);
        c.lineTo(w * 0.1, h * 0.35);
        c.lineTo(w * 0.5, h * 0.08);
        c.lineTo(w * 0.9, h * 0.35);
        c.lineTo(w * 0.9, h * 0.95);
        c.closePath();
        c.fillStyle = col;
        c.fill();
        ink(c, 10);
        c.fillStyle = '#ffffff';
        c.fillRect(w * 0.18, h * 0.46, w * 0.64, h * 0.22);
        ttext(c, lbl, w / 2, h * 0.57, h * 0.15, INK);
        c.fillStyle = '#ffd98a';
        c.fillRect(w * 0.42, h * 0.74, w * 0.16, h * 0.21);
      }),
    );
    ST.tech = cutout(g, 0.9, 0.9, (c, w, h) => {
      c.beginPath();
      c.roundRect(w * 0.12, h * 0.18, w * 0.76, h * 0.5, 12);
      c.fillStyle = '#3a3d4d';
      c.fill();
      ink(c, 10);
      c.fillStyle = '#7fd4ff';
      c.fillRect(w * 0.2, h * 0.26, w * 0.6, h * 0.34);
      c.beginPath();
      c.rect(w * 0.3, h * 0.72, w * 0.4, h * 0.08);
      c.fillStyle = '#3a3d4d';
      c.fill();
      ink(c, 8);
      c.beginPath();
      c.moveTo(w * 0.1, h * 0.1);
      c.lineTo(w * 0.9, h * 0.9);
      c.moveTo(w * 0.9, h * 0.1);
      c.lineTo(w * 0.1, h * 0.9);
      c.lineWidth = 22;
      c.strokeStyle = '#e63946';
      c.stroke();
    });
    ST.jar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.1, 24, 1, true), new THREE.MeshToonMaterial({color: '#bfe8ff', transparent: true, opacity: 0.35, side: THREE.DoubleSide}));
    g.add(ST.jar);
    ST.coins = coinPool(400, g);
    ST.flow = coinPool(80, g);
    // 95 tiny company squares
    ST.grid = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 0.05), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}), 95);
    ST.grid.frustumCulled = false;
    const cols = ['#5aa0d6', '#2f7a3f', '#d64545', '#e8b53a', '#7a5a3a', '#8e44ad', '#f08a24'];
    for (let i = 0; i < 95; i++) ST.grid.setColorAt(i, new THREE.Color(cols[i % cols.length]));
    g.add(ST.grid);
  }

  for (const grp of [town, office, stage]) scene.add(grp);
  const skyWinter = gradTex([[0, '#6f86c9'], [0.6, '#c9d4ec'], [1, '#f3e6d8']]);
  const skyDusk = gradTex([[0, '#2c3a7a'], [0.55, '#9a6a9a'], [1, '#f4b07a']]);

  const T = {
    pumped: W(0, 'pumped'), mopped: W(0, 'mopped'), held: W(0, 'held'), pins: W(0, 'pins'), died0: W(0, 'died'), eight0: W(0, 'eight'),
    name: W(1, 'name'), vermont: W(1, 'vermont'),
    gas2: W(2, 'gas'), janitor2: W(2, 'janitor'), store: W(2, 'store'),
    drove: W(3, 'drove'), cut: W(3, 'cut'), dime: W(3, 'dime'), never3: W(3, 'never'),
    nobody: W(4, 'nobody'), money4: W(4, 'money'),
    died5: W(5, 'died'), lawyer: W(5, 'lawyer'), will: W(5, 'will'),
    two6: W(6, 'two'), friends: W(6, 'friends'),
    part: W(7, 'part'), expected: W(7, 'expected'),
    four8: W(8, 'four'), hospital: W(8, 'hospital'),
    one9: W(9, 'one'), library: W(9, 'library'),
    biggest: W(10, 'biggest'), received: W(10, 'received'),
    where: W(11, 'where'), janitor11: W(11, 'janitor'), eight11: W(11, 'eight'),
    read12: W(12, 'read'), journal: W(12, 'journal'), bought: W(12, 'bought'), companies12: W(12, 'companies'),
    boring: W(13, 'boring'), tech: W(13, 'tech'), cash: W(13, 'cash'), every13: W(13, 'every', 1), buy: W(13, 'buy'),
    sold: W(14, 'sold'), owned: W(14, 'owned'), ninety: W(14, 'ninety'),
    lottery: W(15, 'lottery'), inheritance: W(15, 'inheritance'), paycheck: W(15, 'paycheck'), become: W(15, 'become'), eight15: W(15, 'eight'), dollars: W(15, 'dollars'),
  };

  // ---------------------------------------------------------------- town update (hook, life, gifts, payoff)
  const townUpd = (t, mode) => {
    scene.background = mode === 'payoff' ? skyDusk : skyWinter;
    scene.fog = new THREE.Fog(mode === 'payoff' ? '#d9a7a0' : '#dfe6f2', mode === 'payoff' ? 24 : 16, 70);
    hemi.color.set('#ffffff');
    hemi.groundColor.set('#8a90b0');
    hemi.intensity = 1.25;
    sun.color.set(mode === 'payoff' ? '#ffc896' : '#fff4e6');
    sun.intensity = 1.5;
    sun.position.set(-5, 7, 7);
    TW.snowAt(t, camera.position.x);
    TW.smoke.forEach((s, i) => {
      const k = frac(t * 0.35 + i / 5);
      s.position.set(0.8 + Math.sin(t + i) * 0.15 + k * 0.4, 3.1 + k * 1.6, -0.3);
      s.scale.setScalar(0.6 + k * 1.4);
      s.material.opacity = 0.7 * (1 - k);
    });
    // Read: where he stands and what he does
    const R = TW.read;
    let rx = -8.3, rz = 0.35, rOn = true, s = {expr: 'neutral', blink: blink(t, 0.4), lookX: 0.4};
    if (mode === 'hook') {
      if (t < T.mopped) s = {...s, expr: 'neutral', armR: [70, 30], propR: 'nozzle', lookX: 0.7};
      else if (t < T.held) s = {...s, expr: 'neutral', armR: [40, 10], propR: 'mop', armL: [60, 30], lookX: 0.3};
      else if (t < T.died0) s = {...s, expr: 'grin', armL: [30, 10], armR: [30, 10], lookY: 0.4};
      else s = {...s, expr: 'closed', armL: [40, 30], armR: [40, 30]};
    } else if (mode === 'town') {
      if (t < T.janitor2 - 0.1) {
        s = {...s, expr: 'grin', armR: [70, 30], propR: 'nozzle', lookX: 0.7};
      } else if (t < T.drove - 0.15) {
        rx = -2.0;
        rz = 0.3;
        s = {...s, expr: 'neutral', armR: [40, 10 + 14 * Math.sin(t * 6)], propR: 'mop', armL: [60, 30], lookX: -0.3};
      } else if (t < T.cut) {
        rx = 3.6;
        rz = 1.1;
        s = {...s, expr: 'smug', armR: [60, 20], lookX: -0.5};
      } else if (t < T.nobody - 0.1) {
        rx = 5.0;
        rz = 0.25;
        const sw = Math.sin(t * 7);
        s = {...s, expr: t > T.never3 ? 'smug' : 'serious', armR: [150 - 60 * Math.max(0, sw), 170 - 60 * Math.max(0, sw)], armL: [140 - 50 * Math.max(0, sw), 165 - 50 * Math.max(0, sw)], lookX: 0.3};
      } else {
        rx = 4.6;
        rz = 0.5;
        s = {...s, expr: 'neutral', armL: [20, 10], armR: [20, 10], lookX: -0.3};
      }
    } else rOn = false;
    const gone = mode === 'hook' ? smooth((t - T.died0 - 0.1) / 0.8) : 0;
    R.place(rx, gone * 1.0, rz, rOn);
    R.mesh.material.opacity = 1 - gone * 0.85;
    R.mesh.material.alphaTest = 0.5 * (1 - gone) + 0.01;
    if (rOn) R.draw(s);
    TW.halo.visible = mode === 'hook' && t > T.died0;
    TW.halo.position.set(rx, 2.0 + gone * 1.0, rz);
    TW.halo.scale.setScalar(pop(t, T.died0, 0.3) + 0.01);
    // chopping wood: a log on the stump that splits on each swing
    const chop = mode === 'town' && t > T.cut - 0.1 && t < T.nobody;
    TW.log.visible = chop;
    TW.log.position.set(5.3, 0.6 + 0.05 * Math.max(0, -Math.sin(t * 7)), 0.2);
    // neighbours
    const nOn = mode === 'town' && t > T.nobody - 0.2;
    TW.nbrs.forEach((ch, i) => {
      const k = nOn ? pop(t, T.nobody - 0.2 + i * 0.08, 0.3) : 0;
      ch.place(2.8 + i * 0.7, 0, 1.0 + (i % 2) * 0.3, k > 0.01, k);
      if (k > 0.01) ch.draw({expr: t > T.money4 ? 'smug' : 'neutral', armL: i % 2 ? [100, 70] : [20, 10], armR: [20, 10], lookX: 0.5, talk: t > T.nobody && t < T.money4 + 0.4 ? 0.4 + 0.4 * Math.sin(t * 18 + i) : 0, blink: blink(t, i)});
    });
    // the gifts
    const gOn = mode === 'gifts';
    const kh = gOn ? pop(t, T.four8 - 0.05, 0.4) : 0;
    const kl = gOn ? pop(t, T.one9 - 0.05, 0.4) : 0;
    TW.chqH.show(10.4, 1.25, 1.4, kh * 0.75);
    TW.chqL.show(15.6, 1.25, 1.4, kl * 0.75);
    const hit = (t0) => t > t0 + 0.2;
    TW.nurse.place(9.0, 0, 1.0, gOn);
    TW.doc.place(11.8, 0, 1.0, gOn);
    TW.librarian.place(14.2, 0, 1.1, gOn);
    TW.reader.place(17.0, 0, 1.1, gOn);
    if (gOn) {
      const jump = (t0, ph) => (hit(t0) ? Math.abs(Math.sin(t * 9 + ph)) * 0.12 : 0);
      TW.nurse.draw({expr: hit(T.hospital) ? 'shock' : 'neutral', armL: hit(T.hospital) ? [150, 170] : [20, 10], armR: hit(T.hospital) ? [150, 170] : [20, 10], lookX: 0.6, blink: blink(t)});
      TW.doc.draw({expr: hit(T.hospital) ? 'grin' : 'neutral', armL: hit(T.hospital) ? [150, 170] : [20, 10], armR: [20, 10], lookX: -0.6, blink: blink(t, 1)});
      TW.librarian.draw({expr: hit(T.library) ? 'shock' : 'neutral', armL: hit(T.library) ? [150, 170] : [20, 10], armR: hit(T.library) ? [150, 170] : [20, 10], lookX: 0.6, blink: blink(t, 2)});
      TW.reader.draw({expr: hit(T.library) ? 'laugh' : 'neutral', talk: hit(T.library) ? 0.5 + 0.5 * Math.sin(t * 18) : 0, armL: hit(T.library) ? [150, 170] : [20, 10], armR: [20, 10], lookX: -0.6});
      TW.nurse.mesh.position.y = jump(T.hospital, 0);
      TW.doc.mesh.position.y = jump(T.hospital, 1);
      TW.librarian.mesh.position.y = jump(T.library, 2);
      TW.reader.mesh.position.y = jump(T.library, 3);
      // the question: the whole town stares, puzzled
      if (t > L(11).a - 0.2)
        [TW.nurse, TW.doc, TW.librarian, TW.reader].forEach((ch, i) => {
          ch.place(12.0 + i * 0.7, 0, 1.3 + (i % 2) * 0.3);
          ch.draw({expr: 'think', armR: [150, 125], armL: [20, 10], lookX: 0, lookY: 0.3, blink: blink(t, 0.5 + i)});
        });
    }
    // hook coins rain on "eight million"
    const C = TW.coins;
    C.begin();
    if (mode === 'hook' && t > T.eight0 - 0.1) {
      for (let i = 0; i < 320; i++) {
        const t0 = T.eight0 - 0.1 + hsh(i, 1) * 0.5;
        const tau = t - t0;
        if (tau <= 0) continue;
        const y = 5.5 - 4.9 * tau * tau;
        if (y < 0.02) continue;
        C.push(-8.3 + (hsh(i, 2) - 0.5) * 4, y, 0.3 + (hsh(i, 3) - 0.5) * 3, tau * 8 + i, tau * 5, i);
      }
    }
    C.end();
    // payoff: a mountain of coins behind his house, burst on "dollars"
    const PL = TW.pile;
    PL.begin();
    if (mode === 'payoff') {
      const pk = prog(t, T.lottery - 0.2, T.eight15 + 0.2, easeInOutCubic);
      const r = rng(19);
      const H = 4.6 * pk;
      for (let i = 0; i < 760; i++) {
        const u = r(), a = r() * Math.PI * 2, rr = Math.sqrt(r());
        if (pk <= 0) break;
        PL.push(6.9 + Math.cos(a) * (1 - u) * 1.9 * rr, u * H, -3.2 + Math.sin(a) * (1 - u) * 1.6 * rr, (r() - 0.5) * 0.8, r() * 3, (r() - 0.5) * 0.8, 1.6);
      }
      if (t > T.dollars - 0.05) {
        for (let i = 0; i < 240; i++) {
          const t0 = T.dollars - 0.05 + r() * 0.3;
          const a = r() * Math.PI * 2, sp = 1.2 + r() * 2.4, up = 4 + r() * 4;
          const tau = t - t0;
          if (tau <= 0) continue;
          PL.push(6.9 + Math.cos(a) * sp * tau, Math.max(0.02, 4.0 + up * tau - 4.9 * tau * tau), -3.0 + Math.sin(a) * sp * tau * 0.6 + 2.0 * tau, tau * 9, tau * 6, i, 1.4);
        }
      }
      warm.position.set(6.9, 3, -1.6);
      warm.intensity = 4 * pk;
      warm.color.set('#ffcf5a');
    } else warm.intensity = 0;
    PL.end();
    for (const m of [TW.pump, TW.chqH, TW.chqL]) m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z) * 0.6;
  };

  const officeUpd = (t) => {
    scene.background = new THREE.Color('#2f4a3e');
    scene.fog = null;
    hemi.color.set('#fff4e0');
    hemi.intensity = 1.2;
    sun.color.set('#ffe0b8');
    sun.intensity = 1.4;
    warm.position.set(-0.9, 1.8, 0.4);
    warm.intensity = 3;
    warm.color.set('#ffcf7a');
    const shock = t > T.part;
    OF.lawyer.place(0.2, 0, -0.95);
    OF.lawyer.draw({expr: shock ? (t > T.expected ? 'shock' : 'worried') : t > T.will ? 'serious' : 'neutral', armR: [130, 150], propR: 'paper', armL: shock ? [150, 170] : [60, 30], lookX: 0.1, lookY: shock ? -0.2 : 0.4, blink: blink(t, 0.7), sweat: shock});
    OF.will.show(0.25, 0.98, -0.05, pop(t, T.will - 0.05, 0.35) * (1 - smooth((t - T.part + 0.3) / 0.25)));
    OF.will.rotation.x = -0.9;
    OF.family.forEach((ch, i) => {
      const k = pop(t, T.friends - 0.1 + i * 0.12, 0.3);
      ch.place(-1.9 + i * 0.75, 0, 0.9 + (i % 2) * 0.25, k > 0.01, k);
      if (k > 0.01) ch.draw({expr: shock ? 'shock' : 'grin', armL: shock ? [20, 10] : [150, 170], armR: [20, 10], lookX: 0.6, blink: blink(t, i * 0.8)});
    });
  };

  const stageUpd = (t) => {
    scene.background = new THREE.Color('#10153a');
    scene.fog = new THREE.Fog('#10153a', 12, 40);
    hemi.color.set('#cdd6ff');
    hemi.intensity = 1.2;
    sun.color.set('#ffffff');
    sun.intensity = 1.5;
    warm.intensity = 0;
    ST.read.place(-1.6, 0, 0.6);
    const reading = t < T.boring;
    ST.read.draw({expr: reading ? 'think' : t > T.owned ? 'grin' : 'smug', armL: reading ? [150, 125] : [20, 10], armR: reading ? [150, 125] : [100, 70], propR: reading ? 'news' : null, lookY: reading ? 0.5 : 0, lookX: reading ? 0.2 : 0.6, blink: blink(t, 0.3)});
    // companies pop on "bought small pieces"
    const pos = [[-0.2, 1.7], [0.9, 1.9], [2.0, 1.7], [-0.2, 0.6], [0.9, 0.8], [2.0, 0.6]];
    const gridOn = t > T.owned - 0.1;
    ST.icons.forEach((m, i) => {
      const k = pop(t, T.bought + i * 0.12, 0.3) * (gridOn ? 1 - smooth((t - T.owned + 0.1) / 0.3) : 1);
      m.show(pos[i][0], pos[i][1] - 0.6, -0.6, k);
    });
    ST.tech.show(2.9, 1.25, -0.5, pop(t, T.tech - 0.05, 0.3) * (1 - smooth((t - T.cash) / 0.3)));
    // the jar and dividend coins flowing from each company into it, then back out to buy more
    const jx = 0.9, jz = 0.9;
    ST.jar.position.set(jx, 0.55, jz);
    ST.jar.visible = t > T.cash - 0.3 && !gridOn;
    const F = ST.flow;
    F.begin();
    if (t > T.cash && !gridOn) {
      for (let i = 0; i < 60; i++) {
        const src = pos[i % 6];
        const ph = frac(t * 0.9 + i / 60);
        const back = t > T.buy && i % 3 === 0;
        const a = back ? [jx, 1.2, jz] : [src[0], src[1], -0.5];
        const b = back ? [src[0], src[1], -0.5] : [jx, 0.9, jz];
        F.push(lerp(a[0], b[0], ph), lerp(a[1], b[1], ph) + Math.sin(ph * Math.PI) * 0.5, lerp(a[2], b[2], ph), ph * 8, ph * 5, i);
      }
    }
    F.end();
    const C = ST.coins;
    C.begin();
    const n = t > T.cash && !gridOn ? Math.floor(120 * prog(t, T.cash, T.sold, (x) => clamp01(x))) : 0;
    for (let i = 0; i < n; i++) C.push(jx + Math.cos(i * 2.4) * 0.22 * ((i % 5) / 4), 0.04 + Math.floor(i / 5) * 0.034, jz + Math.sin(i * 2.4) * 0.22 * ((i % 5) / 4), 0, i, 0);
    C.end();
    // 95 companies fill a grid
    const gk = Math.floor(95 * prog(t, T.owned, T.ninety + 0.6, (x) => clamp01(x)));
    for (let i = 0; i < 95; i++) {
      const col = i % 10, row = Math.floor(i / 10);
      if (i < gk) M.compose(P.set(-0.1 + col * 0.24, 0.35 + row * 0.24, -0.4), Q.identity(), S.set(1, 1, 1));
      else M.makeScale(0, 0, 0);
      ST.grid.setMatrixAt(i, M);
    }
    ST.grid.instanceMatrix.needsUpdate = true;
    for (const m of [...ST.icons, ST.tech]) m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z);
  };

  const SETS = {
    hook: {g: town, upd: (t) => townUpd(t, 'hook'), cam: camPath([
      [0, -6.9, 1.4, 2.6, -7.6, 1.2, 0.1, 46],
      [T.mopped, -7.4, 1.5, 2.3, -8.0, 1.25, 0.2, 46],
      [T.held, -8.0, 1.5, 1.7, -8.3, 1.25, 0.35, 42],
      [T.pins + 0.3, -8.1, 1.45, 1.55, -8.3, 1.2, 0.35, 40],
      [T.died0, -8.0, 1.8, 2.6, -8.3, 1.6, 0.3, 46],
      [SHOTS[0].end, -8.0, 2.6, 5.4, -8.3, 2.4, 0.0, 50],
    ])},
    town: {g: town, upd: (t) => townUpd(t, 'town'), cam: camPath([
      [SHOTS[1].start, -6.0, 6.5, 10.0, -1.0, 1.5, -1.0],
      [T.vermont + 0.3, -3.0, 5.0, 9.0, 1.0, 1.3, -1.0],
      [T.gas2 - 0.2, -7.7, 1.7, 3.8, -8.3, 1.3, 0.2],
      [T.janitor2, -2.4, 1.7, 3.4, -2.0, 1.4, 0.2],
      [T.store + 0.3, -1.6, 1.7, 3.2, -2.0, 1.45, 0.0],
      [T.drove, 2.6, 1.9, 4.8, 3.0, 1.0, 0.3],
      [T.cut, 4.6, 1.7, 3.0, 5.1, 1.2, 0.2],
      [T.dime, 5.0, 1.6, 2.6, 5.0, 1.3, 0.2],
      [T.nobody, 4.2, 2.0, 5.0, 4.0, 1.4, 0.4],
      [SHOTS[1].end, 4.2, 2.2, 5.6, 4.1, 1.5, 0.2],
    ])},
    office: {g: office, upd: officeUpd, cam: camPath([
      [SHOTS[2].start, 0.9, 1.7, 3.2, 0.2, 1.4, -0.7],
      [T.will, 0.4, 1.6, 2.2, 0.2, 1.3, -0.6],
      [T.friends, -0.3, 1.8, 3.8, -0.6, 1.3, 0.0],
      [T.part, 0.25, 1.55, 1.9, 0.2, 1.42, -0.9, 44],
      [SHOTS[2].end, 0.2, 1.5, 1.5, 0.2, 1.45, -0.95, 40],
    ])},
    gifts: {g: town, upd: (t) => townUpd(t, 'gifts'), cam: camPath([
      [SHOTS[3].start, 10.4, 2.4, 8.0, 10.4, 1.9, 0],
      [T.hospital + 0.4, 10.4, 2.2, 7.2, 10.4, 1.8, 0],
      [T.one9, 15.6, 2.2, 7.4, 15.6, 1.8, 0],
      [T.library + 0.4, 15.6, 2.1, 7.0, 15.6, 1.7, 0],
      [T.biggest, 13.0, 3.6, 9.6, 13.0, 1.8, -1.0],
      [T.received + 0.4, 13.0, 3.2, 8.8, 13.0, 1.6, -1.0],
      [L(11).a, 13.05, 1.7, 4.6, 13.05, 1.4, 1.3],
      [SHOTS[3].end, 13.05, 1.6, 4.0, 13.05, 1.35, 1.3],
    ])},
    stage: {g: stage, upd: stageUpd, cam: camPath([
      [SHOTS[4].start, -1.2, 1.6, 3.6, -1.4, 1.4, 0.3, 46],
      [T.journal + 0.2, -1.25, 1.55, 3.1, -1.4, 1.42, 0.4, 44],
      [T.bought, 0.6, 1.9, 7.2, 0.8, 1.3, -0.4],
      [T.cash, 0.7, 1.7, 6.6, 0.9, 1.15, -0.2],
      [T.buy + 0.3, 0.8, 1.8, 6.8, 0.9, 1.2, -0.2],
      [T.owned, 1.0, 1.5, 5.4, 1.0, 1.4, -0.4],
      [SHOTS[4].end, 1.0, 1.6, 5.8, 1.0, 1.45, -0.4],
    ])},
    payoff: {g: town, upd: (t) => townUpd(t, 'payoff'), cam: camPath([
      [SHOTS[5].start, 5.4, 2.6, 6.6, 5.6, 1.9, -2.0],
      [T.paycheck, 5.5, 2.9, 8.0, 5.7, 2.3, -2.4],
      [T.eight15, 5.6, 3.2, 10.4, 5.8, 2.8, -2.8],
      [TL.duration, 5.6, 3.4, 11.2, 5.8, 3.0, -2.8],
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
  const TAGS = [
    [T.name - 0.1, T.gas2 - 0.3, 'Ronald Read', 'Brattleboro, Vermont'],
    [SHOTS[2].start + 0.1, T.friends - 0.2, '2014', 'his lawyer reads the will'],
  ];
  const LBL = [
    [T.eight0, SHOTS[1].start, '$8,000,000'],
    [T.dime, T.nobody, '$0 WASTED'],
    [T.died5, T.lawyer, 'AGE 92'],
    [T.two6, T.part, '$2,000,000'],
    [T.four8, T.one9, '$4,800,000'],
    [T.one9, T.biggest, '$1,200,000'],
    [T.biggest, L(11).a, 'BIGGEST GIFTS EVER'],
    [T.janitor11, SHOTS[4].start, 'A JANITOR?'],
    [T.journal, T.bought, 'EVERY DAY'],
    [T.boring, T.tech, 'BORING = GOOD'],
    [T.cash, T.buy, 'DIVIDENDS'],
    [T.buy, SHOTS[4].end, 'REINVESTED'],
    [T.ninety, SHOTS[4].end, '95 COMPANIES'],
    [T.become, TL.duration + 1, '$8,000,000'],
  ];

  const render = (t) => {
    const sh = SHOTS.find((s) => t >= s.start && t < s.end) || SHOTS[SHOTS.length - 1];
    const set = SETS[sh.id];
    const c = set.cam(t);
    const hx = Math.sin(t * 0.9) * 0.03 + Math.sin(t * 2.3) * 0.01, hy = Math.sin(t * 1.3 + 1) * 0.02;
    camera.position.set(c[1] + hx, c[2] + hy, c[3]);
    camera.lookAt(c[4] + hx * 0.5, c[5] + hy * 0.5, c[6]);
    camera.fov = c[7] ?? 50;
    camera.updateProjectionMatrix();
    for (const grp of [town, office, stage]) grp.visible = grp === set.g;
    set.upd(t);
    for (const ch of chars) ch.mesh.rotation.y = Math.atan2(camera.position.x - ch.mesh.position.x, camera.position.z - ch.mesh.position.z);
    renderer.render(scene, camera);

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
      const [a, b, txt] = lb;
      if (el.textContent !== txt) el.textContent = txt;
      const p = easeOutBack(clamp01((t - a) / 0.25));
      el.style.opacity = inOut(t, a, b, 0.12);
      el.style.transform = `translate(${innerWidth / 2}px, ${innerHeight * 0.2 + i * 110}px) translate(-50%, -50%) scale(${0.6 + 0.4 * p}) rotate(-3deg)`;
    });
    flash.style.opacity = 0.7 * Math.exp(-Math.max(0, t - T.dollars) * 7) * (t >= T.dollars ? 1 : 0) + 0.4 * Math.exp(-Math.max(0, t - T.eight0) * 8) * (t >= T.eight0 && t < SHOTS[1].start ? 1 : 0);
    return {};
  };

  const resize = () => {
    renderer.setPixelRatio(1);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  void win;
  return {render, resize};
});
