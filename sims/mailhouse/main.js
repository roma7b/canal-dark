import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import {at, ball, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';

// The house that came in the mail: Sears kit homes, 1908–1940. Franklin format (2D stick
// characters in a toon 3D world, one-word captions, a camera that never stops), keyed to
// the narration's word timings. No brand logo on screen. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'mailhouse', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  house0: W(0, 'house'),
  mail0: W(0, 'mail'),
  never: W(0, 'never'),
  sears1: W(1, 'sears'),
  entire: W(1, 'entire'),
  catalog: W(1, 'catalog'),
  picked: W(2, 'picked'),
  mailed: W(2, 'mailed'),
  train: W(2, 'train'),
  inside: W(2, 'inside'),
  two: W(3, 'two'),
  thirty: W(3, 'thirty'),
  seven: W(3, 'seven'),
  nails: W(3, 'nails'),
  twenty: W(3, 'twenty'),
  paint: W(3, 'paint'),
  crazy: W(4, 'crazy'),
  whole: W(4, 'whole'),
  box: W(4, 'box'),
  board: W(5, 'board'),
  numbered: W(5, 'numbered'),
  seventy5: W(5, 'seventy'),
  book: W(5, 'book'),
  exactly: W(5, 'exactly'),
  families: W(6, 'families'),
  hands: W(6, 'hands'),
  board6: W(6, 'board'),
  seventy7: W(7, 'seventy'),
  across: W(7, 'across'),
  great: W(8, 'great'),
  hit: W(8, 'hit'),
  buyers: W(8, 'buyers'),
  pay: W(8, 'pay'),
  millions: W(8, 'millions'),
  loans: W(8, 'loans'),
  shut: W(9, 'shut'),
  records: W(9, 'records'),
  destroyed: W(9, 'destroyed'),
  still: W(10, 'still'),
  many: W(10, 'many'),
  idea: W(10, 'idea'),
  how: W(11, 'how'),
  yours: W(11, 'yours'),
  attic: W(12, 'attic'),
  look: W(12, 'look'),
  beams: W(12, 'beams'),
  letter: W(13, 'letter'),
  stamped: W(13, 'stamped'),
  d: W(13, 'd'),
  chance: W(14, 'chance'),
  house14: W(14, 'house'),
  mail14: W(14, 'mail'),
};

const cutAt = (n) => L(n).a - 0.12;
const SHOTS = [
  {id: 'hook', start: 0},
  {id: 'kitchen', start: cutAt(1)},
  {id: 'depot', start: T.train - 0.3},
  {id: 'crazy', start: cutAt(4)},
  {id: 'plans', start: cutAt(5)},
  {id: 'build', start: cutAt(6)},
  {id: 'office', start: cutAt(8)},
  {id: 'today', start: cutAt(10)},
  {id: 'attic', start: cutAt(12)},
];
SHOTS.forEach((s, i) => (s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].start : TL.duration));
const SH = Object.fromEntries(SHOTS.map((s) => [s.id, s]));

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
const gradTex = (stops) =>
  canvasTex(8, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    stops.forEach(([k, col]) => g.addColorStop(k, col));
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 256);
  });
const woodTex = (base, seed, repeat) =>
  canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    const r = rng(seed);
    for (let y = 0; y < h; y += 32) {
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.fillRect(0, y, w, 3);
      const off = r() * w;
      c.fillRect(off, y, 3, 32);
      for (let i = 0; i < 5; i++) {
        c.fillStyle = `rgba(${r() > 0.5 ? '255,240,210' : '60,30,10'},0.08)`;
        c.fillRect(0, y + 4 + r() * 24, w, 2);
      }
    }
  }, repeat);

// the stamp code painted on the hero beam: a letter and a number, like the real kits
const paintCode = (c, w, h, code, alpha = 0.85) => {
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = '#26314f';
  c.font = `900 ${Math.round(h * 0.62)}px Inter`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(code, w / 2, h * 0.54);
  c.globalAlpha = alpha * 0.25;
  const r = rng(code.length * 7);
  for (let i = 0; i < 120; i++) c.clearRect(r() * w, r() * h, 2 + r() * 5, 1 + r() * 3);
  c.restore();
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
    chars.push(ch);
    return ch;
  };
  // flat cut-out props: canvas drawings standing up in the world, facing the camera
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
  const flat = (parent, w, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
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
  const plankGeo = new THREE.BoxGeometry(1.4, 0.07, 0.16);
  const plankMat = toon('#e2bf8a');
  const window2 = (w, h, glass = '#a8d4f0', trim = '#ffffff', panes = 2) =>
    sign(w, h, Math.round(w * 200), Math.round(h * 200), (c, cw, ch) => {
      c.fillStyle = trim;
      c.fillRect(0, 0, cw, ch);
      const b = 14;
      c.fillStyle = glass;
      c.fillRect(b, b, cw - 2 * b, ch - 2 * b);
      c.fillStyle = 'rgba(255,255,255,0.45)';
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
  const paintStamp = (c, w, h) => {
    // perforated postage stamp with a little house, cancelled by a wavy postmark
    c.fillStyle = '#fbf3df';
    c.beginPath();
    c.rect(18, 18, w - 36, h - 36);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    const R = 14;
    for (let x = 18; x <= w - 18; x += 36) for (const y of [18, h - 18]) {
      c.beginPath();
      c.arc(x, y, R, 0, Math.PI * 2);
      c.fill();
    }
    for (let y = 18; y <= h - 18; y += 36) for (const x of [18, w - 18]) {
      c.beginPath();
      c.arc(x, y, R, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#c0392b';
    c.fillRect(46, 46, w - 92, h - 92);
    c.fillStyle = '#fbf3df';
    c.fillRect(62, 62, w - 124, h - 124);
    // house
    const hx = w / 2, hy = h * 0.56;
    c.fillStyle = '#e8b53a';
    c.fillRect(hx - 110, hy - 40, 220, 120);
    c.strokeStyle = INK;
    c.lineWidth = 9;
    c.strokeRect(hx - 110, hy - 40, 220, 120);
    c.beginPath();
    c.moveTo(hx - 140, hy - 36);
    c.lineTo(hx, hy - 150);
    c.lineTo(hx + 140, hy - 36);
    c.closePath();
    c.fillStyle = '#c0392b';
    c.fill();
    c.stroke();
    c.fillStyle = '#5a3a22';
    c.fillRect(hx + 20, hy + 6, 50, 74);
    c.fillStyle = '#a8d4f0';
    c.fillRect(hx - 80, hy, 64, 46);
    c.strokeRect(hx - 80, hy, 64, 46);
    ttext(c, 'U.S. MAIL', w / 2, h * 0.17, 64, '#c0392b');
    ttext(c, 'BY RAIL', w / 2, h * 0.84, 54, INK);
    // postmark
    c.strokeStyle = 'rgba(29,27,46,0.8)';
    c.lineWidth = 10;
    c.beginPath();
    c.arc(w * 0.78, h * 0.22, 110, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      for (let x = w * 0.15; x < w * 1.0; x += 8) c.lineTo(x, h * (0.12 + i * 0.07) + Math.sin(x / 30) * 12);
      c.stroke();
    }
  };

  // ===================================================================== the street: the hero house, 1920s lot or today
  const street = new THREE.Group();
  const ST = {};
  {
    const g = street;
    ground(g, toon('#ffffff', {map: canvasTex(256, 256, (c) => {
      c.fillStyle = '#86b86a';
      c.fillRect(0, 0, 256, 256);
      const r = rng(5);
      for (let i = 0; i < 600; i++) {
        c.fillStyle = r() > 0.5 ? 'rgba(40,90,30,0.12)' : 'rgba(255,255,200,0.10)';
        c.fillRect(r() * 256, r() * 256, 2 + r() * 3, 4 + r() * 8);
      }
    }, [30, 30])}), 140);
    ST.roadMat = toon('#55565e');
    flat(g, 140, 3.8, ST.roadMat, 0, 0.01, 7.5);
    ST.walkMat = toon('#c9c4ba');
    ST.walk = flat(g, 140, 1.1, ST.walkMat, 0, 0.014, 4.85);
    ST.path = flat(g, 1.1, 1.0, ST.walkMat, 0.9, 0.013, 4.0);
    // the house
    ST.house = new THREE.Group();
    g.add(ST.house);
    ST.found = at(box(4.4, 0.4, 3.8, '#8d8a86', 0.035), 0, 0.2, 0);
    ST.house.add(ST.found);
    const siding = canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.13)';
      for (let y = 0; y < h; y += 21) c.fillRect(0, y, w, 4);
    });
    ST.wallMat = toon('#e8c07a', {map: siding});
    ST.gableMat = toon('#b8653f');
    ST.trimMat = toon('#f4efe4');
    const roofMat = toon('#ffffff', {map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#5c4a60';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.22)';
      for (let y = 0; y < h; y += 32) {
        c.fillRect(0, y, w, 4);
        for (let x = (y / 32) % 2 ? 16 : 0; x < w; x += 32) c.fillRect(x, y, 3, 32);
      }
    }, [3, 3])});
    ST.body = new THREE.Group();
    ST.body.position.y = 0.4;
    ST.house.add(ST.body);
    ST.body.add(at(solid(new THREE.BoxGeometry(4.2, 2.4, 3.6), ST.wallMat, 0.04), 0, 1.2, 0));
    const win = window2(1.3, 1.0, '#a8d4f0', '#f4efe4', 3);
    ST.body.add(at(win.mesh, -1.0, 1.35, 1.805));
    const door = sign(0.8, 1.75, 160, 350, (c, w, h) => {
      c.fillStyle = '#7a3b2a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#a8d4f0';
      for (let i = 0; i < 3; i++) c.fillRect(24 + i * 40, 30, 32, 60);
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.fillRect(24, 130, w - 48, 80);
      c.fillRect(24, 230, w - 48, 90);
      c.fillStyle = '#e8b53a';
      c.beginPath();
      c.arc(w - 26, h * 0.56, 8, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.strokeRect(4, 4, w - 8, h - 8);
    });
    ST.body.add(at(door.mesh, 0.9, 0.88, 1.805));
    for (const z of [-0.9, 0.9]) {
      const sw = window2(0.9, 1.0);
      sw.mesh.rotation.y = Math.PI / 2;
      ST.body.add(at(sw.mesh, 2.105, 1.35, z));
      const sw2 = window2(0.9, 1.0);
      sw2.mesh.rotation.y = -Math.PI / 2;
      ST.body.add(at(sw2.mesh, -2.105, 1.35, z));
    }
    // gable roof facing the street, with an attic window
    ST.roof = new THREE.Group();
    ST.roof.position.y = 2.8;
    ST.house.add(ST.roof);
    const tri = new THREE.Shape();
    tri.moveTo(-2.6, -0.05);
    tri.lineTo(2.6, -0.05);
    tri.lineTo(0, 1.65);
    tri.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(tri, {depth: 4.4, bevelEnabled: false});
    roofGeo.translate(0, 0, -2.2);
    const roofMesh = solid(roofGeo, roofMat, 0.04);
    roofMesh.material = [ST.gableMat, roofMat];
    ST.roof.add(roofMesh);
    const aw = window2(0.7, 0.5, '#a8d4f0', '#f4efe4', 2);
    ST.roof.add(at(aw.mesh, 0, 0.55, 2.205));
    ST.chimney = at(box(0.5, 1.9, 0.5, '#a65a3a', 0.03), -1.5, 3.35, -0.8);
    ST.house.add(ST.chimney);
    // porch
    ST.porch = new THREE.Group();
    ST.house.add(ST.porch);
    ST.porch.add(at(box(4.4, 0.38, 1.4, '#9a8f84', 0.03), 0, 0.19, 2.5));
    for (const x of [-1.95, 1.95]) {
      ST.porch.add(at(box(0.44, 0.9, 0.44, '#a65a3a', 0.03), x, 0.83, 3.0));
      ST.porch.add(at(cyl(0.11, 0.17, 1.4, '#f4efe4', 8, 0.025), x, 1.98, 3.0));
    }
    const proof = at(box(4.7, 0.14, 1.75, roofMat, 0.03), 0, 2.72, 2.6);
    proof.rotation.x = 0.1;
    ST.porch.add(proof);
    ST.porch.add(at(box(1.2, 0.25, 0.35, '#9a8f84', 0.02), 0.9, 0.125, 3.37));
    ST.porch.add(at(box(1.2, 0.12, 0.35, '#9a8f84', 0.02), 0.9, 0.06, 3.72));
    // studs, for the build
    ST.studs = pool(new THREE.BoxGeometry(0.09, 1, 0.13), toon('#e2bf8a'), 60, ST.house);
    ST.studPts = [];
    for (let x = -2.05; x <= 2.06; x += 0.41) ST.studPts.push([x, 1.75], [x, -1.75]);
    for (let z = -1.35; z <= 1.36; z += 0.45) ST.studPts.push([2.05, z], [-2.05, z]);
    ST.studPts.sort((a, b) => a[0] + a[1] * 0.3 - (b[0] + b[1] * 0.3));
    // yard: mailbox, fence, trees
    ST.mailbox = new THREE.Group();
    ST.mailbox.add(at(box(0.1, 1.0, 0.1, '#6b4226', 0.015), 0, 0.5, 0));
    ST.mailbox.add(at(solid(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 12, 1, false, 0, Math.PI), '#3f6fa8', 0.02).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), 0, 1.04, 0));
    ST.mailbox.add(at(box(0.34, 0.2, 0.5, '#3f6fa8', 0.02), 0, 0.98, 0));
    ST.mailbox.add(at(box(0.03, 0.22, 0.08, '#d64545', 0.01), 0.19, 1.15, 0.1));
    ST.mailbox.position.set(2.4, 0, 4.25);
    g.add(ST.mailbox);
    ST.fence = new THREE.Group();
    const picket = new THREE.BoxGeometry(0.09, 0.7, 0.04);
    const fenceMat = toon('#ffffff');
    for (let x = -5.5; x <= 5.5; x += 0.24) {
      if (x > 0.25 && x < 1.55) continue;
      ST.fence.add(at(new THREE.Mesh(picket, fenceMat), x, 0.35, 4.2));
    }
    ST.fence.add(at(box(5.75, 0.07, 0.03, '#ffffff', 0.012), -2.62, 0.5, 4.17));
    ST.fence.add(at(box(3.95, 0.07, 0.03, '#ffffff', 0.012), 3.52, 0.5, 4.17));
    g.add(ST.fence);
    const oak = () => {
      const t = new THREE.Group();
      t.add(at(cyl(0.12, 0.18, 1.6, '#7a5230', 7, 0.025), 0, 0.8, 0));
      t.add(at(ball(0.9, '#4f9a4a', 1, 0.035), 0, 2.1, 0));
      t.add(at(ball(0.65, '#5aab52', 1, 0.03), 0.55, 2.5, 0.2));
      t.add(at(ball(0.6, '#4a8f45', 1, 0.03), -0.5, 2.4, -0.1));
      return t;
    };
    ST.trees = [[-4.2, 0, 1.2], [4.6, 0, -0.6], [-6.5, 0, -4], [6.8, 0, 2.6]].map(([x, y, z]) => {
      const t = oak();
      t.position.set(x, y, z);
      g.add(t);
      return t;
    });
    // the 1920s lot: a lumber pile, sawhorses with numbered boards, the instruction book
    ST.pile = pool(plankGeo, plankMat, 120, g);
    ST.boards = new THREE.Group();
    g.add(ST.boards);
    const codes = ['A 116', 'B 204', 'C 37'];
    for (const sx of [-0.25, 1.45]) {
      ST.boards.add(at(box(0.09, 0.09, 1.3, '#8a5a2b', 0.012), sx, 0.67, 3.36));
      for (const sz of [2.8, 3.92]) for (const sd of [-1, 1]) ST.boards.add(at(box(0.06, 0.7, 0.06, '#8a5a2b', 0.01), sx + sd * 0.07, 0.33, sz).rotateZ(sd * 0.12));
    }
    codes.forEach((code, i) => {
      const x = 0.6 + (i - 1) * 0.22;
      const pl = sign(0.3, 1.5, 120, 600, (c, w, h) => {
        const wt = c.createLinearGradient(0, 0, w, 0);
        wt.addColorStop(0, '#e9c896');
        wt.addColorStop(1, '#d7ae76');
        c.fillStyle = wt;
        c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(120,70,30,0.25)';
        c.lineWidth = 3;
        for (let k = 0; k < 6; k++) {
          c.beginPath();
          c.moveTo(10 + k * 18, 0);
          c.bezierCurveTo(30 + k * 15, h * 0.3, k * 18, h * 0.6, 14 + k * 18, h);
          c.stroke();
        }
        c.save();
        c.translate(w / 2, h * 0.5);
        c.rotate(-Math.PI / 2);
        c.globalAlpha = 0.9;
        c.fillStyle = '#26314f';
        c.font = '900 86px Inter';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(code, 0, 0);
        c.restore();
        c.strokeStyle = INK;
        c.lineWidth = 6;
        c.strokeRect(3, 3, w - 6, h - 6);
      });
      pl.mesh.rotation.x = -Math.PI / 2;
      pl.mesh.rotation.z = -Math.PI / 2 + (i - 1) * 0.05;
      ST.boards.add(at(pl.mesh, x, 0.725 + i * 0.003, 3.0 + i * 0.36));
    });
    ST.book = cutout(g, 1.15, 0.8, (c, w, h) => {
      for (const sd of [-1, 1]) {
        c.beginPath();
        c.moveTo(w / 2, h * 0.14);
        c.quadraticCurveTo(w / 2 + sd * w * 0.22, h * 0.06, w / 2 + sd * w * 0.47, h * 0.1);
        c.lineTo(w / 2 + sd * w * 0.47, h * 0.9);
        c.quadraticCurveTo(w / 2 + sd * w * 0.22, h * 0.84, w / 2, h * 0.94);
        c.closePath();
        c.fillStyle = '#fffaf0';
        c.fill();
        ink(c, 9);
      }
      // left page: framing diagram with letters
      c.strokeStyle = '#3f6fa8';
      c.lineWidth = 5;
      const x0 = w * 0.1, y0 = h * 0.75;
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.moveTo(x0 + i * 26, y0);
        c.lineTo(x0 + i * 26, y0 - 110);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(x0 - 10, y0 - 110);
      c.lineTo(x0 + 52, y0 - 170);
      c.lineTo(x0 + 114, y0 - 110);
      c.stroke();
      ttext(c, 'A', x0 + 150, y0 - 140, 34, '#c0392b');
      ttext(c, 'B', x0 + 150, y0 - 60, 34, '#c0392b');
      // right page: title + lines
      c.save();
      c.font = '900 21px Inter';
      c.fillStyle = INK;
      c.textAlign = 'center';
      c.fillText('HOW TO BUILD', w * 0.73, h * 0.24);
      c.fillText('YOUR HOME', w * 0.73, h * 0.32);
      c.restore();
      c.fillStyle = '#9a8f80';
      for (let i = 0; i < 6; i++) c.fillRect(w * 0.57, h * 0.4 + i * 18, w * 0.32 - (i % 3) * 14, 6);
      ttext(c, 'p. 1 of 75', w * 0.73, h * 0.8, 20, '#5a4a3a', 700, 0.3);
    });
    ST.crate = at(box(0.7, 0.55, 0.5, '#b08050', 0.025), -1.65, 0.275, 3.3);
    g.add(ST.crate);
    // the neighbourhood: 70,000 more of them
    const nb = [];
    const r = rng(42);
    for (let gx = -6; gx <= 6; gx++) for (let gz = -5; gz <= 2; gz++) {
      const x = gx * 7 + (r() - 0.5) * 1.2, z = gz * 9 + (r() - 0.5) * 1.0;
      if (Math.abs(gx) <= 1 && gz >= -1) continue;
      nb.push({x, z, ry: (r() - 0.5) * 0.2, s: 0.8 + r() * 0.35, c: ['#e8c07a', '#d98c6a', '#a7c4a0', '#e9e4d6', '#9fb8d6', '#d6b4c8'][Math.floor(r() * 6)], d: Math.hypot(x, z)});
    }
    nb.sort((a, b) => a.d - b.d);
    ST.nb = nb;
    ST.nbBody = pool(new THREE.BoxGeometry(4.0, 2.4, 3.4), toon('#ffffff'), nb.length, g);
    const nbTri = new THREE.ExtrudeGeometry(tri, {depth: 3.8, bevelEnabled: false});
    nbTri.translate(0, 0, -1.9);
    ST.nbRoof = pool(nbTri, toon('#ffffff'), nb.length, g);
    ST.gran = mkChar('gran', g);
    ST.dad = mkChar('dad20', g);
    ST.mom = mkChar('mom20', g);
    ST.nb1 = mkChar('nb1', g);
    ST.nb2 = mkChar('nb2', g);
    ST.stamp = cutout(g, 1.6, 1.9, paintStamp, {center: true});
  }

  // ===================================================================== the kitchen, 1920s
  const kitchen = new THREE.Group();
  const K = {};
  {
    const g = kitchen;
    ground(g, toon('#ffffff', {map: woodTex('#a8743e', 11, [6, 6])}), 30);
    const paper = canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#f3e3c3';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(201,106,90,0.35)';
      for (let x = 0; x < w; x += 64) c.fillRect(x + 28, 0, 8, h);
      c.fillStyle = 'rgba(80,140,90,0.45)';
      for (let y = 16; y < h; y += 64) for (let x = 0; x < w; x += 64) {
        c.beginPath();
        c.arc(x + 4, y, 7, 0, Math.PI * 2);
        c.fill();
      }
    }, [5, 3]);
    g.add(at(solid(new THREE.BoxGeometry(10, 4.2, 0.2), toon('#ffffff', {map: paper}), 0.03), 0, 2.1, -1.7));
    g.add(at(box(10, 1.0, 0.24, '#7a4a2a', 0.03), 0, 0.5, -1.62));
    const kw = sign(1.5, 1.25, 300, 250, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#8fc7f2');
      gr.addColorStop(1, '#d9eefc');
      c.fillStyle = gr;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#7fb069';
      c.fillRect(0, h * 0.7, w, h * 0.3);
      c.fillStyle = '#ffffff';
      for (let x = 10; x < w; x += 22) c.fillRect(x, h * 0.62, 10, h * 0.2);
      c.fillRect(0, h * 0.66, w, 6);
      c.fillStyle = '#4f9a4a';
      c.beginPath();
      c.arc(w * 0.75, h * 0.42, 50, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f4efe4';
      c.fillRect(0, 0, w, 14);
      c.fillRect(0, h - 14, w, 14);
      c.fillRect(0, 0, 14, h);
      c.fillRect(w - 14, 0, 14, h);
      c.fillRect(w / 2 - 6, 0, 12, h);
      c.fillRect(0, h / 2 - 6, w, 12);
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.strokeRect(4, 4, w - 8, h - 8);
    });
    g.add(at(kw.mesh, 1.8, 2.05, -1.58));
    // curtains
    for (const sd of [-1, 1]) {
      const cur = sign(0.4, 1.45, 80, 290, (c, w, h) => {
        c.fillStyle = '#ffffff';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#d64545';
        for (let y = 0; y < h; y += 20) for (let x = (y / 20) % 2 ? 10 : 0; x < w; x += 20) c.fillRect(x, y, 10, 10);
      });
      g.add(at(cur.mesh, 1.8 + sd * 0.86, 2.1, -1.56));
    }
    // stove
    const stove = new THREE.Group();
    stove.add(at(box(1.1, 0.9, 0.7, '#2b2d42', 0.03), 0, 0.45, 0));
    stove.add(at(box(1.2, 0.08, 0.8, '#3a3d4d', 0.02), 0, 0.94, 0));
    stove.add(at(cyl(0.11, 0.11, 3.2, '#2b2d42', 8, 0.02), 0.3, 2.5, -0.15));
    for (const x of [-0.25, 0.2]) stove.add(at(cyl(0.16, 0.16, 0.04, '#5a5f6e', 12, 0.01), x, 1.0, 0.05));
    const fire = glow('#ff8a3a', 0.6, 0.8);
    stove.add(at(fire, 0, 0.4, 0.36));
    stove.position.set(-2.6, 0, -1.05);
    g.add(stove);
    // shelf
    g.add(at(box(1.6, 0.06, 0.3, '#7a4a2a', 0.015), -0.3, 2.45, -1.45));
    ['#e8b53a', '#c96a5a', '#7fb069', '#a8d4f0'].forEach((col, i) => g.add(at(cyl(0.1, 0.1, 0.26, col, 10, 0.015), -0.85 + i * 0.36, 2.61, -1.45)));
    // hanging lamp
    g.add(at(cyl(0.01, 0.01, 0.9, INK, 4, 0), 0, 3.75, 0.1));
    g.add(at(solid(new THREE.ConeGeometry(0.32, 0.25, 14, 1, true), '#3f6fa8', 0.02), 0, 3.2, 0.1));
    K.lamp = glow('#ffd58a', 1.6, 0.6);
    g.add(at(K.lamp, 0, 3.05, 0.1));
    // table + checked cloth + the catalog
    g.add(at(box(2.2, 0.08, 1.2, '#a8743e', 0.02), 0, 0.85, 0.15));
    for (const [x, z] of [[-1, -0.35], [1, -0.35], [-1, 0.65], [1, 0.65]]) g.add(at(box(0.08, 0.85, 0.08, '#7a4a2a', 0.012), x, 0.425, z));
    const cloth = sign(2.4, 1.4, 480, 280, (c, w, h) => {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(214,69,69,0.55)';
      for (let x = 0; x < w; x += 40) c.fillRect(x, 0, 20, h);
      for (let y = 0; y < h; y += 40) c.fillRect(0, y, w, 20);
    });
    cloth.mesh.rotation.x = -Math.PI / 2;
    g.add(at(cloth.mesh, 0, 0.895, 0.15));
    K.cat = sign(1.0, 0.68, 1000, 680, (c, w, h) => {
      for (const sd of [0, 1]) {
        c.fillStyle = sd ? '#fbf6ea' : '#f8f1e2';
        c.fillRect(sd * w / 2, 0, w / 2, h);
      }
      c.fillStyle = 'rgba(0,0,0,0.12)';
      c.fillRect(w / 2 - 6, 0, 12, h);
      ttext(c, 'MODERN HOMES', w * 0.25, 60, 52, '#c0392b', 900, 0.44);
      ttext(c, 'BUILD IT YOURSELF', w * 0.75, 60, 44, '#c0392b', 900, 0.44);
      const house = (cx, cy, s, wall, roof, label) => {
        c.save();
        c.translate(cx, cy);
        c.scale(s, s);
        c.strokeStyle = INK;
        c.lineWidth = 7;
        c.fillStyle = wall;
        c.fillRect(-120, -40, 240, 130);
        c.strokeRect(-120, -40, 240, 130);
        c.beginPath();
        c.moveTo(-150, -36);
        c.lineTo(0, -150);
        c.lineTo(150, -36);
        c.closePath();
        c.fillStyle = roof;
        c.fill();
        c.stroke();
        c.fillStyle = '#7a3b2a';
        c.fillRect(30, 10, 46, 80);
        c.fillStyle = '#a8d4f0';
        c.fillRect(-90, 0, 80, 50);
        c.strokeRect(-90, 0, 80, 50);
        c.restore();
        ttext(c, label, cx, cy + 135 * s, 40, INK, 900, 0.3);
      };
      house(w * 0.25, h * 0.48, 0.95, '#e8c07a', '#5c4a60', 'MODEL 7');
      house(w * 0.75, h * 0.46, 1.0, '#d98c6a', '#4a5a7a', 'MODEL 12');
      c.fillStyle = '#9a8f80';
      for (let i = 0; i < 3; i++) {
        c.fillRect(w * 0.08, h * 0.82 + i * 26, w * 0.34, 8);
        c.fillRect(w * 0.58, h * 0.82 + i * 26, w * 0.34, 8);
      }
      c.strokeStyle = INK;
      c.lineWidth = 10;
      c.strokeRect(5, 5, w - 10, h - 10);
    });
    K.cat.mesh.rotation.x = -Math.PI / 2;
    K.cat.mesh.rotation.z = 0.04;
    g.add(at(K.cat.mesh, 0.05, 0.9, 0.38));
    K.circle = sign(0.5, 0.42, 250, 210, (c, w, h, k = 0) => {
      c.clearRect(0, 0, w, h);
      if (k <= 0) return;
      c.strokeStyle = '#d63a3a';
      c.lineWidth = 12;
      c.lineCap = 'round';
      c.beginPath();
      c.ellipse(w / 2, h / 2, w * 0.43, h * 0.4, -0.1, -2.2, -2.2 + k * Math.PI * 2.15);
      c.stroke();
    });
    K.circle.mesh.material.transparent = true;
    K.circle.mesh.rotation.x = -Math.PI / 2;
    K.circle.mesh.rotation.z = 0.04;
    g.add(at(K.circle.mesh, 0.3, 0.905, 0.38));
    K.dad = mkChar('dad20', g);
    K.mom = mkChar('mom20', g);
    K.letter = cutout(g, 0.42, 0.3, (c, w, h) => {
      c.fillStyle = '#fbf3df';
      c.beginPath();
      c.rect(8, 8, w - 16, h - 16);
      c.fill();
      ink(c, 7);
      c.beginPath();
      c.moveTo(8, 8);
      c.lineTo(w / 2, h * 0.55);
      c.lineTo(w - 8, 8);
      ink(c, 6);
      c.fillStyle = '#d64545';
      c.fillRect(w - 40, 16, 22, 26);
    }, {center: true});
  }

  // ===================================================================== the depot: a train with a house inside
  const depot = new THREE.Group();
  const D = {};
  {
    const g = depot;
    ground(g, toon('#ffffff', {map: canvasTex(256, 256, (c) => {
      c.fillStyle = '#c9ad84';
      c.fillRect(0, 0, 256, 256);
      const r = rng(8);
      for (let i = 0; i < 900; i++) {
        c.fillStyle = `rgba(${r() > 0.5 ? '90,70,50' : '255,240,220'},0.15)`;
        c.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3);
      }
    }, [30, 30])}), 140);
    for (const z of [-1.38, -0.62]) g.add(at(box(140, 0.09, 0.09, '#7a7f8a', 0), 0, 0.13, z));
    D.ties = pool(new THREE.BoxGeometry(0.22, 0.08, 1.3), toon('#6b4a32'), 260, g);
    D.ties.begin();
    for (let x = -70; x < 70; x += 0.55) D.ties.push(x, 0.04, -1.0);
    D.ties.end();
    // platform + station building
    g.add(at(box(16, 0.32, 2.2, '#b9a58a', 0.03), 0, 0.16, 1.1));
    g.add(at(box(16, 0.05, 0.18, '#e8c75a', 0), 0, 0.33, 0.09));
    const st = new THREE.Group();
    st.add(at(box(3.4, 2.4, 2.0, '#c9a46a', 0.04), 0, 1.2, 0));
    const sr = at(box(4.0, 0.16, 2.8, '#5a3a3a', 0.03), 0, 2.5, 0.2);
    sr.rotation.x = 0.08;
    st.add(sr);
    const ssign = sign(1.8, 0.45, 360, 90, (c, w, h) => {
      c.fillStyle = '#f4efe4';
      c.fillRect(0, 0, w, h);
      ttext(c, 'DEPOT', w / 2, h / 2 + 3, 66, INK);
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.strokeRect(4, 4, w - 8, h - 8);
    });
    st.add(at(ssign.mesh, 0, 2.0, 1.01));
    const sdoor = window2(0.8, 1.4, '#5a3a22', '#f4efe4', 1);
    st.add(at(sdoor.mesh, 0.7, 0.72, 1.01));
    const swin = window2(0.9, 0.7);
    st.add(at(swin.mesh, -0.8, 1.2, 1.01));
    st.position.set(-6.3, 0.32, 1.2);
    g.add(st);
    // poles + hills
    for (let x = -30; x <= 30; x += 7) {
      g.add(at(cyl(0.06, 0.08, 4.2, '#6b4a32', 6, 0.012), x, 2.1, -3.6));
      g.add(at(box(0.9, 0.07, 0.07, '#6b4a32', 0.01), x, 3.9, -3.6));
    }
    const hills = sign(80, 7, 1600, 140, (c, w, h) => {
      c.fillStyle = '#9cbf7a';
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 40) c.lineTo(x, h * (0.3 + 0.35 * (0.5 + 0.5 * Math.sin(x / 140) * Math.cos(x / 61))));
      c.lineTo(w, h);
      c.fill();
    });
    hills.mesh.material.transparent = true;
    g.add(at(hills.mesh, 0, 3.0, -26));
    // the train: local x = 0 is the middle of the two boxcars
    D.train = new THREE.Group();
    g.add(D.train);
    D.wheels = [];
    const wheel = (x, z, r, col) => {
      const w = new THREE.Group();
      w.add(solid(new THREE.CylinderGeometry(r, r, 0.12, 16).rotateX(Math.PI / 2), col, 0.02));
      w.add(at(box(r * 1.7, 0.07, 0.14, '#e8c75a', 0), 0, 0, 0));
      w.position.set(x, r + 0.04, z);
      w.r = r;
      D.train.add(w);
      D.wheels.push(w);
    };
    D.doors = [];
    D.cars = [-1.75, 1.75];
    D.cars.forEach((cx, i) => {
      D.train.add(at(box(3.0, 0.24, 1.2, '#2b2d42', 0.02), cx, 0.46, -1.0));
      D.train.add(at(box(3.2, 1.8, 1.5, '#9a3b2b', 0.035), cx, 1.48, -1.0));
      D.train.add(at(box(3.35, 0.12, 1.66, '#5a2a22', 0.025), cx, 2.44, -1.0));
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.45), new THREE.MeshBasicMaterial({color: '#2a1d1a'}));
      D.train.add(at(hole, cx, 1.42, -0.243));
      for (let k = 0; k < 4; k++) D.train.add(at(box(1.15, 0.2, 0.2, '#e2bf8a', 0.012), cx, 0.85 + k * 0.22, -0.45));
      const door = at(box(1.36, 1.55, 0.07, '#b24a36', 0.025), cx, 1.42, -0.2);
      const dl = sign(1.2, 1.4, 240, 280, (c, w, h) => {
        c.fillStyle = '#b24a36';
        c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(0,0,0,0.25)';
        c.lineWidth = 6;
        for (let k = 1; k < 6; k++) {
          c.beginPath();
          c.moveTo((w * k) / 6, 0);
          c.lineTo((w * k) / 6, h);
          c.stroke();
        }
        c.strokeStyle = '#f4efe4';
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(10, 10);
        c.lineTo(w - 10, h - 10);
        c.moveTo(w - 10, 10);
        c.lineTo(10, h - 10);
        c.stroke();
      });
      door.add(at(dl.mesh, 0, 0, 0.037));
      D.train.add(door);
      door.x0 = cx;
      D.doors.push(door);
      const lt = sign(1.0, 0.36, 250, 90, (c, w, h) => {
        c.fillStyle = '#9a3b2b';
        c.fillRect(0, 0, w, h);
        ttext(c, i ? 'HOUSE KIT · 1' : 'HOUSE KIT · 2', w / 2, h / 2 + 2, 40, '#f4efe4', 900, 0.94);
      });
      D.train.add(at(lt.mesh, cx + (i ? 1.0 : -1.0), 1.95, -0.243));
      for (const dx of [-1.05, -0.6, 0.6, 1.05]) wheel(cx + dx, -0.36, 0.22, '#2b2d42');
    });
    // tender + locomotive
    D.train.add(at(box(1.8, 1.3, 1.5, '#2b2d42', 0.035), 4.45, 1.15, -1.0));
    D.train.add(at(box(1.6, 0.2, 1.3, '#141420', 0.01), 4.45, 1.85, -1.0));
    for (const dx of [-0.45, 0.45]) wheel(4.45 + dx, -0.36, 0.22, '#2b2d42');
    D.train.add(at(box(3.6, 0.3, 1.2, '#2b2d42', 0.02), 7.0, 0.6, -1.0));
    D.train.add(at(solid(new THREE.CylinderGeometry(0.58, 0.58, 2.7, 18).rotateZ(Math.PI / 2), '#2f3245', 0.035), 7.45, 1.35, -1.0));
    for (const x of [6.6, 7.6, 8.5]) D.train.add(at(solid(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 18).rotateZ(Math.PI / 2), '#e8b53a', 0), x, 1.35, -1.0));
    D.train.add(at(box(1.4, 1.8, 1.55, '#c0392b', 0.035), 5.85, 1.55, -1.0));
    D.train.add(at(box(1.6, 0.12, 1.75, '#2b2d42', 0.025), 5.85, 2.5, -1.0));
    D.train.add(at(window2(0.6, 0.5, '#ffe6a8', '#f4efe4', 1).mesh, 5.85, 1.95, -0.22));
    D.train.add(at(cyl(0.17, 0.26, 0.75, '#2b2d42', 10, 0.025), 8.3, 2.15, -1.0));
    D.train.add(at(cyl(0.22, 0.26, 0.35, '#e8b53a', 10, 0.02), 7.2, 1.98, -1.0));
    D.train.add(at(box(0.3, 0.3, 0.3, '#2b2d42', 0.02), 8.85, 1.75, -1.0));
    D.lamp = glow('#ffe08a', 1.0, 0.7);
    D.train.add(at(D.lamp, 9.05, 1.75, -1.0));
    const catcher = solid(new THREE.ConeGeometry(0.55, 0.6, 4).rotateZ(-Math.PI / 2), '#c0392b', 0.025);
    D.train.add(at(catcher, 9.1, 0.4, -1.0));
    for (const dx of [6.3, 7.3]) wheel(dx, -0.33, 0.42, '#c0392b');
    wheel(8.3, -0.36, 0.24, '#2b2d42');
    // smoke puffs
    const puffTex = canvasTex(128, 128, (c) => {
      c.fillStyle = '#ffffff';
      c.strokeStyle = 'rgba(29,27,46,0.55)';
      c.lineWidth = 6;
      for (const [x, y, r] of [[64, 70, 40], [40, 60, 26], [88, 58, 28], [64, 44, 26]]) {
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.stroke();
      }
      for (const [x, y, r] of [[64, 70, 40], [40, 60, 26], [88, 58, 28], [64, 44, 26]]) {
        c.beginPath();
        c.arc(x, y, r - 2, 0, Math.PI * 2);
        c.fill();
      }
    });
    D.puffs = Array.from({length: 18}, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({map: puffTex, transparent: true, depthWrite: false}));
      g.add(s);
      return s;
    });
    // platform cargo
    D.pile = pool(plankGeo, plankMat, 260, g);
    D.kegs = [0, 1, 2].map((i) => {
      const k = new THREE.Group();
      k.add(solid(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 14), '#9a6532', 0.02));
      for (const y of [-0.16, 0.16]) k.add(at(cyl(0.225, 0.225, 0.04, '#3a3d4d', 14, 0), 0, y, 0));
      k.position.set(3.4 + i * 0.5, 0.57, 0.7 + (i % 2) * 0.3);
      g.add(k);
      return k;
    });
    D.cans = ['#d64545', '#3f6fa8', '#e8b53a', '#f4efe4', '#3aa76d', '#c96a5a'].map((col, i) => {
      const k = new THREE.Group();
      k.add(solid(new THREE.CylinderGeometry(0.13, 0.13, 0.26, 12), '#c9ccd4', 0.015));
      k.add(at(cyl(0.132, 0.132, 0.14, col, 12, 0), 0, 0, 0));
      k.position.set(-1.55 + (i % 3) * 0.32, 0.45, 1.25 + Math.floor(i / 3) * 0.3);
      g.add(k);
      return k;
    });
    D.dad = mkChar('dad20', g);
    D.mom = mkChar('mom20', g);
    D.nb1 = mkChar('nb1', g);
    D.nb2 = mkChar('nb2', g);
  }

  // ===================================================================== the office, the 1930s
  const office = new THREE.Group();
  const O = {};
  {
    const g = office;
    ground(g, toon('#ffffff', {map: woodTex('#6b4a32', 21, [6, 6])}), 30);
    g.add(at(box(10, 4.2, 0.2, '#7d8a74', 0.03), 0, 2.1, -1.9));
    g.add(at(box(10, 1.0, 0.24, '#4f5a48', 0.03), 0, 0.5, -1.82));
    g.add(at(box(0.2, 4.2, 6, '#73806b', 0.03), -4.2, 2.1, 0.6));
    O.sky = sign(1.7, 1.4, 340, 280, (c, w, h, k = 0) => {
      c.fillStyle = k > 0 ? `rgb(${120 + 135 * k},${128 + 127 * k},${150 + 105 * k})` : '#6f7890';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#4a5068';
      for (let i = 0; i < 7; i++) {
        const bw = 30 + hsh(i, 3) * 30, bh = 60 + hsh(i, 4) * 120;
        c.fillRect(i * 50, h - bh, bw, bh);
      }
    });
    g.add(at(O.sky.mesh, -1.9, 2.15, -1.78));
    O.rain = sign(1.7, 1.4, 170, 140, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = 'rgba(220,230,255,0.75)';
      c.lineWidth = 2;
      for (let i = 0; i < 60; i++) {
        const x = hsh(i, 1) * w, y = hsh(i, 2) * h;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - 4, y + 16);
        c.stroke();
      }
    });
    O.rain.mesh.material.transparent = true;
    O.rain.mesh.material.map.wrapS = O.rain.mesh.material.map.wrapT = THREE.RepeatWrapping;
    g.add(at(O.rain.mesh, -1.9, 2.15, -1.775));
    const frame = sign(1.85, 1.55, 370, 310, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = '#f4efe4';
      c.fillRect(0, 0, w, 16);
      c.fillRect(0, h - 16, w, 16);
      c.fillRect(0, 0, 16, h);
      c.fillRect(w - 16, 0, 16, h);
      c.fillRect(w / 2 - 6, 0, 12, h);
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.strokeRect(4, 4, w - 8, h - 8);
    });
    frame.mesh.material.transparent = true;
    g.add(at(frame.mesh, -1.9, 2.15, -1.77));
    const door = sign(1.1, 2.3, 220, 460, (c, w, h) => {
      c.fillStyle = '#6b4226';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#dfe7e4';
      c.fillRect(20, 20, w - 40, h * 0.42);
      c.save();
      c.fillStyle = INK;
      c.font = '900 26px Inter';
      c.textAlign = 'center';
      c.fillText('MODERN', w / 2, 80);
      c.fillText('HOMES', w / 2, 112);
      c.fillText('DEPT.', w / 2, 144);
      c.restore();
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.fillRect(20, h * 0.55, w - 40, h * 0.38);
      c.fillStyle = '#e8b53a';
      c.beginPath();
      c.arc(w - 26, h * 0.56, 9, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.strokeRect(4, 4, w - 8, h - 8);
    });
    g.add(at(door.mesh, 1.6, 1.16, -1.78));
    O.closed = cutout(g, 1.2, 0.42, (c, w, h) => {
      c.fillStyle = '#d64545';
      c.beginPath();
      c.roundRect(8, 8, w - 16, h - 16, 14);
      c.fill();
      ink(c, 9);
      ttext(c, 'CLOSED', w / 2, h / 2 + 3, 96, '#ffffff');
    }, {flat: true, center: true});
    // file cabinets
    for (const x of [-3.4, -2.6]) {
      const fc = sign(0.76, 1.5, 152, 300, (c, w, h) => {
        c.fillStyle = '#6d7b7b';
        c.fillRect(0, 0, w, h);
        c.strokeStyle = INK;
        c.lineWidth = 6;
        for (let i = 0; i < 4; i++) {
          c.strokeRect(10, 10 + i * 72, w - 20, 64);
          c.fillStyle = '#e8c75a';
          c.fillRect(w / 2 - 20, 34 + i * 72, 40, 10);
        }
      });
      g.add(at(box(0.8, 1.5, 0.7, '#6d7b7b', 0.03), x, 0.75, -1.4));
      g.add(at(fc.mesh, x, 0.75, -1.045));
    }
    // desk
    g.add(at(box(2.5, 0.09, 1.1, '#6b4226', 0.025), 0, 0.84, 0.05));
    g.add(at(box(2.4, 0.8, 0.08, '#5a3a22', 0.025), 0, 0.42, 0.58));
    g.add(at(cyl(0.05, 0.1, 0.35, '#e8b53a', 8, 0.012), -0.9, 1.06, -0.1));
    g.add(at(solid(new THREE.CylinderGeometry(0.06, 0.24, 0.14, 12, 1, true), '#2f7a4f', 0.015), -0.9, 1.28, -0.1));
    O.lamp = glow('#ffe7a0', 1.4, 0.55);
    g.add(at(O.lamp, -0.9, 1.15, 0.0));
    O.papers = pool(new THREE.BoxGeometry(0.36, 0.022, 0.27), toon('#ffffff'), 220, g);
    // records boxes and the barrel
    O.barrel = new THREE.Group();
    O.barrel.add(solid(new THREE.CylinderGeometry(0.42, 0.36, 0.95, 16, 1, true), '#7a7f8a', 0.025));
    O.barrel.add(at(new THREE.Mesh(new THREE.CircleGeometry(0.4, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: '#2a1d1a'})), 0, 0.3, 0));
    O.barrel.position.set(2.5, 0.475, 0.5);
    g.add(O.barrel);
    O.flames = [0, 1, 2].map((i) => {
      const f = cutout(g, 0.5, 0.75, (c, w, h) => {
        c.beginPath();
        c.moveTo(w / 2, 6);
        c.bezierCurveTo(w * 0.95, h * 0.45, w * 0.9, h * 0.95, w / 2, h - 6);
        c.bezierCurveTo(w * 0.1, h * 0.95, w * 0.05, h * 0.45, w / 2, 6);
        c.fillStyle = i === 1 ? '#ffb43b' : '#f2683a';
        c.fill();
        ink(c, 8);
        c.beginPath();
        c.moveTo(w / 2, h * 0.4);
        c.bezierCurveTo(w * 0.75, h * 0.65, w * 0.7, h * 0.92, w / 2, h - 18);
        c.bezierCurveTo(w * 0.3, h * 0.92, w * 0.25, h * 0.65, w / 2, h * 0.4);
        c.fillStyle = '#ffe58a';
        c.fill();
      });
      return f;
    });
    O.fireGlow = glow('#ff9a3a', 2.4, 0.0);
    g.add(at(O.fireGlow, 2.5, 1.2, 0.5));
    O.boxes = [0, 1, 2].map(() =>
      cutout(g, 0.6, 0.45, (c, w, h) => {
        c.fillStyle = '#c99a62';
        c.beginPath();
        c.rect(8, 8, w - 16, h - 16);
        c.fill();
        ink(c, 8);
        c.fillStyle = '#fbf3df';
        c.fillRect(w * 0.15, h * 0.3, w * 0.7, h * 0.4);
        c.strokeStyle = INK;
        c.lineWidth = 4;
        c.strokeRect(w * 0.15, h * 0.3, w * 0.7, h * 0.4);
        ttext(c, 'SALES', w / 2, h * 0.42, 28, INK, 900, 0.6);
        ttext(c, 'RECORDS', w / 2, h * 0.58, 24, INK, 900, 0.6);
      }, {center: true}),
    );
    O.clerk = mkChar('clerk30', g);
  }

  // ===================================================================== the attic, today
  const attic = new THREE.Group();
  const A = {};
  {
    const g = attic;
    ground(g, toon('#ffffff', {map: woodTex('#b0824e', 31, [5, 5])}), 30);
    const rafterMat = toon('#ffffff', {map: woodTex('#d2a46a', 33, [1, 4])});
    const EV = 6, HR = 4.2;
    const ang = Math.atan2(HR, EV), len = Math.hypot(HR, EV) + 0.3;
    for (let x = -4.2; x <= 4.21; x += 0.7) {
      for (const sd of [-1, 1]) {
        const r = solid(new THREE.BoxGeometry(0.12, 0.26, len), rafterMat, 0.025);
        r.position.set(x, HR / 2, (sd * EV) / 2);
        r.rotation.x = sd * ang;
        g.add(r);
      }
    }
    g.add(at(box(9.2, 0.3, 0.1, '#c29458', 0.025), 0, HR + 0.05, 0));
    const sheath = toon('#ffffff', {map: woodTex('#7a5634', 35, [4, 2]), side: THREE.DoubleSide});
    const th = Math.atan2(EV, HR);
    for (const sd of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(9.4, len), sheath);
      p.rotation.x = sd < 0 ? th : -th;
      p.position.set(0, HR / 2 + 0.12, (sd * EV) / 2 + sd * 0.1);
      g.add(p);
    }
    // gable end with a little window (the one seen from the street)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-EV, 0);
    gableShape.lineTo(EV, 0);
    gableShape.lineTo(0, HR);
    gableShape.closePath();
    const gabMat = toon('#ffffff', {map: woodTex('#8a6440', 37, [0.4, 0.4]), side: THREE.DoubleSide});
    for (const gx of [-4.5, 4.5]) {
      const gab = new THREE.Mesh(new THREE.ShapeGeometry(gableShape), gabMat);
      gab.rotation.y = Math.PI / 2;
      g.add(at(gab, gx, 0, 0));
    }
    const gw = window2(0.9, 0.65, '#cfe8ff', '#f4efe4', 2);
    gw.mesh.rotation.y = Math.PI / 2;
    g.add(at(gw.mesh, -4.48, 1.5, 0));
    A.winGlow = glow('#cfe8ff', 2.4, 0.35);
    g.add(at(A.winGlow, -4.3, 1.5, 0));
    // the beam with the stamp
    A.beam = at(solid(new THREE.BoxGeometry(7.6, 0.28, 0.16), rafterMat, 0.025), 0, 1.95, -0.2);
    g.add(A.beam);
    for (const x of [-3.3, 3.3]) g.add(at(box(0.14, 1.85, 0.14, '#c29458', 0.02), x, 0.92, -0.2));
    A.code = sign(0.62, 0.26, 310, 130, (c, w, h, k = 1) => {
      c.clearRect(0, 0, w, h);
      paintCode(c, w, h, 'D 655', 0.92 * k);
    });
    A.code.mesh.material.transparent = true;
    g.add(at(A.code.mesh, 0.9, 1.95, -0.118));
    // clutter
    const trunk = new THREE.Group();
    trunk.add(at(box(1.1, 0.55, 0.6, '#6b4226', 0.03), 0, 0.275, 0));
    trunk.add(at(solid(new THREE.CylinderGeometry(0.3, 0.3, 1.1, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), '#7a4a2a', 0.025), 0, 0.55, 0));
    trunk.add(at(box(0.16, 0.16, 0.05, '#e8b53a', 0.01), 0, 0.5, 0.31));
    trunk.position.set(-2.4, 0, -0.9);
    g.add(trunk);
    g.add(at(box(0.6, 0.45, 0.5, '#c99a62', 0.025), 2.3, 0.225, -0.9));
    g.add(at(box(0.5, 0.35, 0.45, '#b98a52', 0.025), 2.55, 0.625, -0.9));
    g.add(at(box(0.7, 0.4, 0.5, '#c99a62', 0.025), -3.1, 0.2, 0.9));
    // the hatch, lit from below
    A.hatch = flat(g, 1.0, 1.0, new THREE.MeshBasicMaterial({color: '#ffdca0', toneMapped: false}), -0.6, 0.006, 1.25);
    g.add(at(box(1.1, 0.05, 0.08, '#6b4226', 0.01), -0.6, 0.03, 0.73));
    g.add(at(box(1.1, 0.05, 0.08, '#6b4226', 0.01), -0.6, 0.03, 1.77));
    A.hatchGlow = glow('#ffd28a', 2.0, 0.5);
    g.add(at(A.hatchGlow, -0.6, 0.4, 1.25));
    // flashlight beam
    A.cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1, 24, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: '#fff2b0', transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false}));
    g.add(A.cone);
    A.spot = glow('#fff2b0', 0.9, 0.7);
    g.add(A.spot);
    A.motes = pool(new THREE.SphereGeometry(0.012, 4, 3), new THREE.MeshBasicMaterial({color: '#fff6d0', toneMapped: false}), 50, g);
    A.gran = mkChar('gran', g);
    A.stamp = cutout(g, 1.0, 1.2, paintStamp, {center: true});
  }
  const SETS_G = [street, kitchen, depot, office, attic];
  for (const grp of SETS_G) scene.add(grp);
  const skyDay = gradTex([[0, '#6fa8e6'], [0.6, '#bfe0f7'], [1, '#f7e7c4']]);
  const skyOld = gradTex([[0, '#8fb3d9'], [0.6, '#e9dcc0'], [1, '#f6d9a8']]);

  // ------------------------------------------------------------------- the street, per shot
  const streetEra = (modern) => {
    scene.background = modern ? skyDay : skyOld;
    scene.fog = new THREE.Fog(modern ? '#cfe6f5' : '#efdcbc', 30, 120);
    hemi.color.set('#fff6e8');
    hemi.groundColor.set('#6a7a5a');
    hemi.intensity = 1.25;
    sun.color.set('#fff0d8');
    sun.intensity = 1.7;
    sun.position.set(5, 8, 7);
    warm.intensity = 0;
    ST.wallMat.color.set(modern ? '#9cbfae' : '#e8c07a');
    ST.gableMat.color.set(modern ? '#f4efe4' : '#b8653f');
    ST.roadMat.color.set(modern ? '#55565e' : '#b08a5e');
    ST.walk.visible = ST.path.visible = modern;
    ST.fence.visible = modern;
    ST.mailbox.visible = modern;
    ST.trees.forEach((tr, i) => tr.scale.setScalar(modern ? 1.25 + 0.15 * (i % 2) : 0.45 + 0.1 * (i % 2)));
  };
  const setBuild = (b) => {
    // b: 0 empty foundation, 1 finished house
    const sk = prog(b, 0.0, 0.42, lin);
    const wk = prog(b, 0.4, 0.72, easeInOutCubic);
    const rk = prog(b, 0.68, 0.9, easeOutBack);
    const pk = prog(b, 0.86, 1.0, easeOutCubic);
    ST.body.scale.y = Math.max(0.001, wk);
    ST.body.visible = wk > 0.002;
    ST.roof.visible = rk > 0.01;
    ST.roof.scale.setScalar(Math.max(0.01, rk));
    ST.chimney.visible = rk > 0.6;
    ST.porch.visible = pk > 0.01;
    ST.porch.scale.set(1, Math.max(0.01, pk), 1);
    ST.studs.begin();
    if (wk < 0.999) {
      const n = ST.studPts.length;
      ST.studPts.forEach(([x, z], i) => {
        const k = prog(sk * n, i, i + 3, easeOutCubic);
        if (k > 0) ST.studs.push(x, 0.4 + 1.2 * k, z, 0, 0, 0, 1, 2.4 * k, 1);
      });
    }
    ST.studs.end();
  };
  const neighbourhood = (k, spread = 1) => {
    ST.nbBody.begin();
    ST.nbRoof.begin();
    const n = ST.nb.length;
    ST.nb.forEach((h, i) => {
      const s = h.s * (spread >= 1 ? 1 : pop(k * n * 1.0, i * spread, 1.5));
      if (s < 0.01) return;
      ST.nbBody.push(h.x, 0.2 + 1.2 * s, h.z, 0, h.ry, 0, s, s, s, h.c);
      ST.nbRoof.push(h.x, 0.2 + 2.4 * s, h.z, 0, h.ry, 0, s * 0.94, s, s, i % 3 ? '#5c4a60' : i % 2 ? '#8a3b2b' : '#4a5a7a');
    });
    ST.nbBody.end();
    ST.nbRoof.end();
  };
  const hideAll = (...cs) => cs.forEach((ch) => ch.place(0, 0, 0, false));

  const hookUpd = (t) => streetModern(t, 'hook');
  const todayUpd = (t) => streetModern(t, 'today');
  const streetModern = (t, mode) => {
    streetEra(true);
    setBuild(1);
    ST.pile.begin();
    ST.pile.end();
    ST.boards.visible = ST.crate.visible = false;
    ST.book.show(0, 0, 0, 0);
    neighbourhood(1, 1);
    hideAll(ST.dad, ST.mom, ST.nb1, ST.nb2);
    ST.gran.place(0.9, 0, 4.7);
    let s = {expr: 'grin', armR: [35, 150], propR: 'mug', armL: [20, 10], blink: blink(t, 0.5), lookX: 0.1};
    if (mode === 'hook') {
      if (t > T.never - 0.05) s = {...s, expr: 'smug', armL: [110, 40], armR: [110, 40], propR: null, tilt: 6, lookX: -0.3};
      else if (t > T.mail0) s = {...s, expr: 'grin', lookX: 0.5, lookY: -0.4};
      const st = pop(t, T.mail0 - 0.05, 0.35);
      ST.stamp.show(2.3, 3.75, 2.4, st * 1.0, -0.12);
    } else {
      ST.stamp.show(0, 0, 0, 0);
      if (t > T.how - 0.05) s = {...s, expr: 'think', lookY: -0.7, lookX: 0.3, armL: [40, 150], propL: 'finger'};
      else if (t > T.many) s = {...s, expr: 'grin', armR: [60, 165], talk: 0};
    }
    ST.gran.draw(s);
  };

  const plansUpd = (t) => {
    streetEra(false);
    setBuild(0.04);
    neighbourhood(0, 0.5);
    ST.boards.visible = ST.crate.visible = true;
    ST.stamp.show(0, 0, 0, 0);
    ST.pile.begin();
    for (let i = 0; i < 120; i++) ST.pile.push(-3.6 + (i % 3) * 0.17, 0.035 + Math.floor(i / 3) * 0.07, 2.3, 0, Math.PI / 2, 0);
    ST.pile.end();
    ST.book.show(-1.65, 0.55, 3.3, pop(t, T.seventy5 - 0.1, 0.35));
    hideAll(ST.gran, ST.nb1, ST.nb2);
    ST.dad.place(-2.75, 0, 2.6);
    ST.mom.place(1.9, 0, 2.4, false);
    ST.dad.draw({expr: t > T.book ? 'grin' : 'think', armR: t > T.seventy5 ? [100, 95] : [30, 20], propR: t > T.seventy5 ? 'finger' : null, armL: [30, 150], propL: 'hammer', lookX: 0.5, blink: blink(t, 0.2)});
  };

  const buildUpd = (t) => {
    streetEra(false);
    const b = prog(t, T.families - 0.2, L(6).b + 0.5, (x) => clamp01(x));
    setBuild(b);
    ST.boards.visible = false;
    ST.crate.visible = false;
    ST.book.show(0, 0, 0, 0);
    ST.stamp.show(0, 0, 0, 0);
    ST.pile.begin();
    const left = Math.round(120 * (1 - b));
    for (let i = 0; i < left; i++) ST.pile.push(-3.6 + (i % 3) * 0.17, 0.035 + Math.floor(i / 3) * 0.07, 2.3, 0, Math.PI / 2, 0);
    ST.pile.end();
    neighbourhood(prog(t, T.seventy7 - 0.2, L(7).b, (x) => clamp01(x)), 0.4);
    hideAll(ST.gran);
    const hammer = (ph) => [95 + 45 * Math.max(0, Math.sin(t * 13 + ph)), 120];
    const done = t > L(6).b + 0.4;
    ST.dad.place(-0.1, 0, 3.6);
    ST.mom.place(1.6, 0, 3.4);
    ST.dad.draw({expr: done ? 'laugh' : 'grin', talk: done ? 0.5 + 0.5 * Math.sin(t * 18) : 0, armR: done ? [150, 170] : hammer(0), propR: 'hammer', armL: done ? [150, 170] : [30, 20], lookX: 0.4, blink: blink(t)});
    ST.mom.draw({expr: done ? 'grin' : 'serious', armR: done ? [150, 170] : hammer(1.7), propR: 'hammer', armL: [30, 20], lookX: -0.4, blink: blink(t, 1.2)});
    ST.nb1.place(2.9, 0, 4.7);
    ST.nb2.place(3.6, 0, 4.4);
    const wow = t > T.hands;
    ST.nb1.draw({expr: wow ? 'shock' : 'smug', armL: [20, 10], armR: wow ? [150, 170] : [20, 10], lookX: -0.7, blink: blink(t, 0.7)});
    ST.nb2.draw({expr: wow ? 'shock' : 'smug', armL: wow ? [60, 150] : [20, 10], armR: [20, 10], lookX: -0.7, blink: blink(t, 2.0)});
  };

  const kitchenUpd = (t) => {
    scene.background = new THREE.Color('#3a2a22');
    scene.fog = null;
    hemi.color.set('#fff2dc');
    hemi.groundColor.set('#6a4a3a');
    hemi.intensity = 1.3;
    sun.color.set('#ffe6c4');
    sun.intensity = 1.4;
    sun.position.set(3, 5, 6);
    warm.position.set(0, 2.8, 0.4);
    warm.intensity = 2.2;
    warm.color.set('#ffd28a');
    const ck = prog(t, T.picked + 0.05, T.picked + 0.6, easeOutCubic);
    K.circle.repaint(ck);
    K.dad.place(-0.55, 0, -0.5);
    K.mom.place(0.7, 0, -0.55);
    const point = t > T.picked - 0.1 && t < T.mailed;
    K.dad.draw({expr: point ? 'grin' : t > T.catalog ? 'think' : 'neutral', armR: point ? [70, 110] : [30, 150], propR: point ? 'finger' : null, armL: [30, 20], lookX: 0.4, lookY: 0.6, blink: blink(t, 0.3)});
    const send = t > T.mailed - 0.1;
    K.mom.draw({expr: send ? 'grin' : 'think', armR: send ? [150, 165] : [20, 10], propR: send ? 'letter' : null, armL: [30, 20], lookX: -0.4, lookY: send ? 0 : 0.6, blink: blink(t, 1.5)});
    // the letter flies off on "train"
    const fk = prog(t, T.mailed + 0.45, T.mailed + 1.1, easeInOutCubic);
    K.letter.show(lerp(1.05, 3.4, fk), lerp(2.05, 3.0, fk), lerp(-0.5, 0.6, fk), fk > 0 && fk < 1 ? 1 : 0, fk * 3);
  };

  const trainX = (t) => lerp(-34, 0, prog(t, SH.depot.start - 0.2, T.inside + 0.15, easeOutCubic));
  const depotUpd = (t) => {
    scene.background = skyOld;
    scene.fog = new THREE.Fog('#efdcbc', 25, 90);
    hemi.color.set('#fff6e8');
    hemi.groundColor.set('#7a6a5a');
    hemi.intensity = 1.25;
    sun.color.set('#fff0d8');
    sun.intensity = 1.7;
    sun.position.set(4, 7, 8);
    warm.intensity = 0;
    const x = trainX(t);
    D.train.position.x = x;
    for (const w of D.wheels) w.rotation.z = -(x + 34) / w.r;
    D.doors.forEach((d, i) => {
      const k = prog(t, T.two + i * 0.3, T.two + i * 0.3 + 0.45, easeOutCubic);
      d.position.x = d.x0 + 1.25 * k * (i ? 1 : -1);
    });
    // smoke: one puff every 0.22 s, rising from where the stack was
    D.puffs.forEach((p, i) => {
      const period = 0.22 * D.puffs.length;
      const te = Math.floor((t - i * 0.22) / period) * period + i * 0.22;
      const age = t - te;
      const vx = x - trainX(te);
      const moving = trainX(te + 0.1) - trainX(te) > 0.01;
      const k = age / period;
      const emitX = trainX(te) + 8.3;
      p.visible = moving || age < 2.5;
      p.position.set(emitX - k * 0.8 + vx * 0, 2.5 + age * 1.1, -1.0 - age * 0.3);
      p.scale.setScalar(0.5 + age * 0.9);
      p.material.opacity = Math.max(0, 1 - k) * (moving ? 0.95 : 0.6);
    });
    // lumber piles, kegs, cans
    D.pile.begin();
    const pk = prog(t, T.thirty - 0.1, T.seven, (q) => clamp01(q));
    const piles = [[-1.2, 0.7], [0.4, 0.55], [-2.9, 0.55]];
    const per = 80;
    piles.forEach(([px, pz], j) => {
      const n = Math.round(per * prog(pk, j * 0.15, 0.7 + j * 0.15, lin));
      for (let i = 0; i < n; i++) D.pile.push(px + ((i % 4) - 1.5) * 0.18 * 0 + (i % 2) * 0.02, 0.355 + Math.floor(i / 4) * 0.07, pz + ((i % 4) - 1.5) * 0.17, 0, (hsh(i, j) - 0.5) * 0.06, 0);
    });
    D.pile.end();
    D.kegs.forEach((k, i) => k.scale.setScalar(Math.max(0.001, pop(t, T.nails - 0.25 + i * 0.12, 0.3))));
    D.cans.forEach((k, i) => k.scale.setScalar(Math.max(0.001, pop(t, T.paint - 0.3 + i * 0.07, 0.3))));
    // people
    const crazyOn = t >= SH.crazy.start;
    D.dad.place(1.3, 0.32, 1.65);
    D.mom.place(2.1, 0.32, 1.85);
    const cheer = t > T.two - 0.1;
    const shrug = t > T.box - 0.15;
    D.dad.draw({expr: shrug ? 'smug' : cheer ? 'grin' : 'neutral', armL: shrug ? [110, 40] : cheer ? [150, 170] : [20, 10], armR: shrug ? [110, 40] : cheer ? [150, 170] : [20, 10], lookX: crazyOn ? 0.6 : -0.6, tilt: shrug ? 6 : 0, blink: blink(t, 0.4)});
    D.mom.draw({expr: t > T.nails ? 'shock' : cheer ? 'grin' : 'neutral', armL: cheer ? [60, 150] : [20, 10], armR: [20, 10], lookX: crazyOn ? 0.6 : -0.6, blink: blink(t, 1.9)});
    const nk = prog(t, SH.crazy.start - 0.1, SH.crazy.start + 0.6, easeOutCubic);
    D.nb1.place(lerp(6.5, 3.3, nk), 0.32, 1.55, crazyOn);
    D.nb2.place(lerp(7.3, 4.1, nk), 0.32, 1.8, crazyOn);
    const walking = nk > 0 && nk < 1;
    D.nb1.draw({expr: 'laugh', talk: 0.5 + 0.5 * Math.sin(t * 19), armR: [100, 90], propR: 'finger', armL: [30, 120], lookX: -0.6, walk: walking ? t * 11 : null, face: -1});
    D.nb2.draw({expr: 'laugh', talk: 0.5 + 0.5 * Math.sin(t * 21 + 1), armL: [40, 130], armR: [40, 130], lookX: -0.6, squash: 0.05 * Math.sin(t * 16), walk: walking ? t * 11 : null, face: -1});
  };

  const officeUpd = (t) => {
    scene.background = new THREE.Color('#2a2c34');
    scene.fog = null;
    hemi.color.set('#e8ecf4');
    hemi.groundColor.set('#4a4a5a');
    hemi.intensity = 1.15;
    sun.color.set('#dfe6f4');
    sun.intensity = 1.3;
    sun.position.set(-3, 5, 6);
    warm.position.set(-0.9, 1.4, 0.3);
    warm.intensity = 1.6;
    warm.color.set('#ffe0a0');
    const thunder = Math.exp(-Math.max(0, t - T.hit) * 6) * (t >= T.hit ? 1 : 0);
    O.sky.repaint(thunder);
    O.rain.mesh.material.map.offset.set(t * 0.3, t * 2.2);
    // unpaid loans pile up on the desk
    O.papers.begin();
    const r = rng(77);
    const n = Math.round(200 * prog(t, T.buyers - 0.1, T.loans + 0.3, (q) => clamp01(q)));
    for (let i = 0; i < 200; i++) {
      const jx = (r() - 0.5) * 0.25, jz = (r() - 0.5) * 0.2, ry = (r() - 0.5) * 0.9, red = r() < 0.45;
      if (i >= n) continue;
      const t0 = T.buyers - 0.1 + (i / 200) * (T.loans + 0.3 - T.buyers + 0.1);
      const fall = prog(t, t0, t0 + 0.25, (q) => clamp01(q) ** 2);
      const yTop = 0.9 + Math.floor(i / 3) * 0.02;
      O.papers.push(0.5 + (i % 3) * 0.3 + jx * 0.3, lerp(yTop + 0.45, yTop, fall), 0.1 + jz, 0, ry, 0, 1, 1, 1, red ? '#e05a5a' : '#fbf3df');
    }
    O.papers.end();
    O.closed.show(1.6, 1.75, -1.7, pop(t, T.shut - 0.05, 0.3), -0.25);
    O.closed.rotation.z = -0.25;
    // records boxes arc into the barrel and the fire flares
    O.boxes.forEach((b, i) => {
      const t0 = T.records - 0.25 + i * 0.28;
      const k = prog(t, t0, t0 + 0.55, (q) => clamp01(q));
      const vis = t > t0 - 0.6 && k < 1;
      const x = lerp(0.6, 2.5, k), y = 1.3 + Math.sin(k * Math.PI) * 0.9 - k * 0.35, z = lerp(0.1, 0.5, k);
      b.show(t < t0 ? 0.7 - i * 0.05 : x, t < t0 ? 0.95 + i * 0.12 : y, t < t0 ? 0.0 : z, vis ? 1 : 0, k * 4);
    });
    const fire = prog(t, T.records + 0.1, T.destroyed + 0.2, easeOutCubic);
    O.flames.forEach((f, i) => {
      const fl = fire * (0.8 + 0.25 * Math.sin(t * 17 + i * 2.1));
      f.show(2.5 + (i - 1) * 0.2, 0.9, 0.5 + (i === 1 ? 0.05 : 0), fl * (i === 1 ? 1.25 : 0.9));
    });
    O.fireGlow.material.opacity = 0.75 * fire;
    O.clerk.place(-0.45, 0, -0.45);
    let s = {expr: 'neutral', blink: blink(t, 0.6), armL: [30, 20], armR: [30, 20], lookX: 0.2};
    if (t > T.records - 0.3) s = {...s, expr: 'serious', armR: [130, 150], armL: [130, 150], lookX: 0.8};
    else if (t > T.shut - 0.1) s = {...s, expr: 'sad', lookX: 0.6};
    else if (t > T.buyers) s = {...s, expr: t > T.millions ? 'shock' : 'worried', sweat: true, armL: [150, 170], armR: [150, 170], lookX: 0.5, lookY: -0.3};
    else if (t > T.hit) s = {...s, expr: 'shock', lookX: -0.7};
    O.clerk.draw(s);
  };

  const flashFrom = new THREE.Vector3(), flashTo = new THREE.Vector3();
  const atticUpd = (t) => {
    scene.background = new THREE.Color('#1c140f');
    scene.fog = new THREE.Fog('#1c140f', 5, 16);
    hemi.color.set('#c9b8a0');
    hemi.groundColor.set('#3a2a20');
    hemi.intensity = 0.8;
    sun.color.set('#ffe6c0');
    sun.intensity = 0.55;
    sun.position.set(-4, 3, 3);
    const rise = prog(t, T.attic - 0.25, T.attic + 0.55, easeOutCubic);
    const gx = -0.6, gz = 1.25, gy = lerp(-1.5, 0, rise);
    A.gran.place(gx, gy, gz);
    const lit = t > T.attic + 0.1;
    // the beam of light sweeps the rafters, then settles on the stamp
    const sweep = prog(t, T.look - 0.1, T.beams + 0.3, easeInOutCubic);
    const settle = prog(t, T.beams + 0.2, T.letter, easeInOutCubic);
    flashFrom.set(gx + 0.35, gy + 1.15, gz + 0.05);
    flashTo.set(lerp(-2.6, 2.2, sweep), 2.66, -2.2);
    flashTo.lerp(P.set(0.9, 1.95, -0.11), settle);
    A.cone.visible = A.spot.visible = lit;
    if (lit) {
      const d = flashFrom.distanceTo(flashTo);
      A.cone.position.copy(flashFrom);
      A.cone.lookAt(flashTo);
      A.cone.scale.set(1, 1, d);
      A.spot.position.copy(flashTo);
      A.spot.material.opacity = (0.55 + 0.1 * Math.sin(t * 9)) * (1 - 0.75 * settle);
    }
    warm.color.set('#ffe9b0');
    warm.position.copy(flashTo).add(P.set(0, 0, 0.5));
    warm.intensity = lit ? 3.2 - 2.0 * settle : 0;
    warm.distance = 4;
    const ck = prog(t, T.stamped - 0.15, T.stamped + 0.35, easeOutCubic);
    A.code.repaint(0.15 + 0.85 * ck);
    A.motes.begin();
    for (let i = 0; i < 50; i++) {
      const u = frac(hsh(i, 5) + t * 0.02 * (0.5 + hsh(i, 6)));
      A.motes.push(flashFrom.x + (flashTo.x - flashFrom.x) * u + Math.sin(t * 0.7 + i) * 0.12, flashFrom.y + (flashTo.y - flashFrom.y) * u + Math.cos(t * 0.5 + i * 1.7) * 0.1, flashFrom.z + (flashTo.z - flashFrom.z) * u + Math.sin(t * 0.4 + i * 2.3) * 0.1);
    }
    A.motes.end();
    A.motes.visible = lit;
    let s = {expr: 'neutral', armR: lit ? [100, 75] : [20, 10], propR: lit ? 'flashlight' : null, armL: [30, 20], lookX: 0.5, lookY: -0.5, blink: blink(t, 0.9)};
    if (t > T.mail14 - 0.05) s = {...s, expr: 'laugh', talk: 0.5 + 0.5 * Math.sin(t * 20), armL: [150, 170], lookY: -0.2};
    else if (t > T.chance - 0.1) s = {...s, expr: 'shock', lookX: 0.6, lookY: -0.4, armL: [80, 160]};
    else if (t > T.stamped) s = {...s, expr: 'shock', lookX: 0.7, lookY: -0.6};
    else if (t > T.look) s = {...s, expr: 'think', lookX: 0.4, lookY: -0.8};
    A.gran.draw(s);
    A.stamp.show(0.12, 2.5, 0.6, pop(t, T.mail14 - 0.05, 0.3) * 0.62, 0.12);
  };

  const SETS = {
    hook: {g: street, upd: hookUpd, cam: camPath([
      [0, 1.0, 1.45, 7.1, 0.9, 1.22, 4.7, 44],
      [T.house0, 1.05, 1.45, 6.8, 0.9, 1.24, 4.7, 42],
      [T.mail0 + 0.1, 2.6, 2.6, 11.5, 1.1, 2.2, 2.0, 48],
      [SH.hook.end, 2.9, 2.7, 12.0, 1.1, 2.2, 2.0, 48],
    ])},
    kitchen: {g: kitchen, upd: kitchenUpd, cam: camPath([
      [SH.kitchen.start, 0.4, 1.85, 3.8, 0.0, 1.3, -0.3, 48],
      [T.entire, 0.15, 1.8, 3.2, 0.05, 1.2, -0.2, 48],
      [T.catalog + 0.05, 0.12, 2.15, 1.05, 0.08, 0.9, 0.36, 46],
      [T.picked + 0.4, 0.22, 1.95, 0.95, 0.2, 0.9, 0.38, 44],
      [T.mailed + 0.15, 1.35, 1.75, 2.3, 0.8, 1.5, -0.4, 46],
      [SH.kitchen.end, 1.6, 1.85, 2.4, 1.3, 1.9, -0.2, 46],
    ])},
    depot: {g: depot, upd: depotUpd, cam: camPath([
      [SH.depot.start, 3.4, 1.0, 3.6, -6, 1.5, -1.0, 46],
      [T.inside + 0.2, 1.6, 1.9, 7.6, 0.9, 1.3, -0.2, 50],
      [T.two + 0.3, 0.0, 1.75, 5.6, 0.0, 1.35, -0.5, 48],
      [T.thirty + 0.3, -0.4, 2.3, 4.6, -1.2, 0.8, 0.5, 48],
      [T.nails, 3.9, 1.45, 3.4, 3.9, 0.75, 0.8, 46],
      [T.paint, -1.1, 1.4, 3.7, -1.25, 0.6, 1.3, 46],
      [SH.depot.end, -1.3, 1.5, 3.9, -1.3, 0.7, 1.3, 46],
    ])},
    crazy: {g: depot, upd: depotUpd, cam: camPath([
      [SH.crazy.start, 3.9, 1.75, 4.4, 3.6, 1.55, 1.6, 46],
      [T.whole, 3.4, 1.8, 4.6, 3.3, 1.55, 1.6, 44],
      [T.box - 0.1, 2.4, 1.9, 6.4, 2.5, 1.45, 1.5, 48],
      [SH.crazy.end, 2.3, 1.95, 6.8, 2.4, 1.45, 1.5, 48],
    ])},
    plans: {g: street, upd: plansUpd, cam: camPath([
      [SH.plans.start, 0.3, 2.6, 5.5, 0.6, 0.72, 3.36, 46],
      [T.numbered, 0.9, 2.3, 5.1, 0.6, 0.72, 3.36, 46],
      [T.seventy5 + 0.1, -1.5, 1.5, 6.0, -1.75, 0.95, 3.3, 44],
      [T.exactly, -1.6, 1.5, 5.8, -1.8, 1.0, 3.3, 44],
      [SH.plans.end, -1.7, 1.55, 6.0, -1.9, 1.05, 3.3, 46],
    ])},
    build: {g: street, upd: buildUpd, cam: camPath([
      [SH.build.start, 3.8, 2.8, 10.6, 0.5, 1.5, 1.4, 50],
      [L(6).b, -2.5, 3.0, 10.8, 0.0, 1.6, 1.0, 50],
      [T.seventy7 + 0.2, -1.5, 6.0, 15.0, 0.0, 1.5, 0.0, 50],
      [SH.build.end, 2.0, 22.0, 30.0, 0.0, 0.0, -6.0, 52],
    ])},
    office: {g: office, upd: officeUpd, cam: camPath([
      [SH.office.start, 0.5, 1.7, 3.9, -0.3, 1.45, -0.4, 48],
      [T.buyers, 0.4, 1.65, 3.1, 0.0, 1.3, -0.1, 46],
      [T.millions, 0.5, 2.2, 3.3, 0.2, 1.6, 0.0, 48],
      [L(8).b, 0.6, 2.3, 3.5, 0.25, 1.7, 0.0, 48],
      [T.shut + 0.1, 1.2, 1.75, 2.8, 1.6, 1.6, -1.7, 46],
      [T.records + 0.2, 2.2, 1.65, 3.2, 2.4, 1.15, 0.5, 48],
      [SH.office.end, 2.3, 1.7, 3.5, 2.45, 1.2, 0.5, 48],
    ])},
    today: {g: street, upd: todayUpd, cam: camPath([
      [SH.today.start, 1.5, 20.0, 28.0, 0.0, 0.0, -2.0, 52],
      [T.still + 0.3, 2.6, 4.5, 14.0, 0.6, 2.0, 1.5, 50],
      [T.many, 2.4, 2.3, 10.5, 0.9, 1.8, 3.0, 48],
      [L(10).b, 1.3, 1.6, 8.0, 0.9, 1.35, 4.7, 46],
      [T.yours, 1.05, 1.5, 7.0, 0.9, 1.28, 4.7, 42],
      [SH.today.end, 1.0, 1.5, 6.8, 0.9, 1.28, 4.7, 41],
    ])},
    attic: {g: attic, upd: atticUpd, cam: camPath([
      [SH.attic.start, 1.1, 1.0, 3.8, -0.5, 0.8, 1.0, 50],
      [T.attic + 0.5, 0.7, 1.35, 3.6, -0.4, 1.3, 0.9, 48],
      [T.look, 0.5, 1.3, 3.4, -0.4, 1.9, 0.0, 52],
      [T.beams + 0.3, 1.1, 1.5, 3.0, 0.8, 2.1, -0.6, 50],
      [T.stamped, 0.9, 2.03, 1.75, 0.9, 1.84, -0.12, 42],
      [T.d, 0.9, 2.02, 1.6, 0.9, 1.84, -0.12, 40],
      [T.chance - 0.05, 0.9, 2.02, 1.55, 0.9, 1.84, -0.12, 40],
      [T.house14 + 0.1, -0.33, 1.5, 3.4, -0.3, 1.65, 0.3, 56],
      [TL.duration, -0.36, 1.5, 3.35, -0.3, 1.67, 0.3, 56],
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
  // cover mode: clean frame + a two-line title that teases without giving the answer
  if (cfg.cover) {
    ov.style.display = '';
    ov.innerHTML = `<div class="cover"><div class="l1">${cfg.cover.l1}</div><div class="l2">${cfg.cover.l2}</div></div>`;
  }
  const TAGS = [
    [SH.kitchen.start + 0.15, T.catalog - 0.2, 'America, 1908', 'the Sears catalog'],
    [SH.today.start + 0.15, T.many - 0.1, 'Today', 'still standing'],
  ];
  const LBL = [
    [T.two, T.thirty, '2 BOXCARS'],
    [T.thirty, T.seven, '30,000 PIECES'],
    [T.seven, T.twenty, '750 LBS OF NAILS'],
    [T.twenty, SH.depot.end, '27 GALLONS OF PAINT'],
    [T.seventy5, SH.plans.end, '75 PAGES'],
    [T.seventy7, SH.build.end, '70,000+ HOMES'],
    [T.great, T.buyers, '1929'],
    [T.millions, L(8).b + 0.4, 'MILLIONS IN LOANS'],
    [T.destroyed, SH.office.end, 'RECORDS: GONE'],
  ];

  const render = (t) => {
    const sh = SHOTS.find((s) => t >= s.start && t < s.end) || SHOTS[SHOTS.length - 1];
    const set = SETS[sh.id];
    const c = cfg.cover?.cam ? [t, ...cfg.cover.cam] : set.cam(t);
    const hx = Math.sin(t * 0.9) * 0.03 + Math.sin(t * 2.3) * 0.01, hy = Math.sin(t * 1.3 + 1) * 0.02;
    const shake = sh.id === 'attic' && t > T.stamped - 0.1 && t < T.chance ? 0.35 : 1;
    camera.position.set(c[1] + hx * shake, c[2] + hy * shake, c[3]);
    camera.lookAt(c[4] + hx * 0.5 * shake, c[5] + hy * 0.5 * shake, c[6]);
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
      const [a, b, txt] = lb;
      if (el.textContent !== txt) el.textContent = txt;
      const p = easeOutBack(clamp01((t - a) / 0.25));
      el.style.opacity = inOut(t, a, b, 0.12);
      el.style.transform = `translate(${innerWidth / 2}px, ${innerHeight * 0.2 + i * 110}px) translate(-50%, -50%) scale(${0.6 + 0.4 * p}) rotate(-3deg)`;
    });
    flash.style.opacity = 0.7 * Math.exp(-Math.max(0, t - T.mail14) * 7) * (t >= T.mail14 ? 1 : 0) + 0.35 * Math.exp(-Math.max(0, t - T.hit) * 8) * (t >= T.hit && t < SH.today.start ? 1 : 0);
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
