import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import {at, ball, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';

// Air Transat 236, 2001: a cracked fuel line drains the tanks over the Atlantic, both engines
// stop, and the captain glides 19 minutes to a runway on the Azores. Short format (hook < 2 s,
// title on screen at frame 0), built from sims/ba9. Generic twin jet, no logo. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'transat', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  fuel0: W(0, 'fuel'),
  atlantic: W(0, 'atlantic'),
  toronto: W(1, 'toronto'),
  three1: W(1, 'three'),
  cracked: W(1, 'cracked'),
  pouring: W(1, 'pouring'),
  ocean1: W(1, 'ocean'),
  pilots: W(2, 'pilots'),
  gauges: W(2, 'gauges'),
  late: W(2, 'late'),
  right: W(3, 'right'),
  died: W(3, 'died'),
  left: W(3, 'left'),
  gliding: W(3, 'gliding'),
  dark: W(3, 'dark'),
  runway4: W(4, 'runway'),
  island: W(4, 'island'),
  sixty: W(4, 'sixty'),
  glide5: W(5, 'glide'),
  nineteen: W(6, 'nineteen'),
  captain: W(6, 'captain'),
  zigzag: W(6, 'zigzagging'),
  hit: W(6, 'hit'),
  tires: W(6, 'tires'),
  burst: W(6, 'burst'),
  all7: W(7, 'all'),
  survived: W(7, 'survived'),
  longest: W(8, 'longest'),
};

const cutAt = (n) => L(n).a - 0.12;
const SHOTS = [
  {id: 'hook', start: 0},
  {id: 'intro', start: cutAt(1)},
  {id: 'leak', start: T.cracked - 0.3},
  {id: 'gauges', start: cutAt(2)},
  {id: 'engines', start: cutAt(3)},
  {id: 'glide', start: T.gliding - 0.3},
  {id: 'island', start: cutAt(4)},
  {id: 'cabinQ', start: cutAt(5)},
  {id: 'pilot', start: cutAt(6)},
  {id: 'zigzag', start: T.zigzag - 0.3},
  {id: 'land', start: T.hit - 0.9},
  {id: 'walk', start: cutAt(7)},
  {id: 'end', start: cutAt(8)},
];
SHOTS.forEach((s, i) => (s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].start : TL.duration));
const SH = Object.fromEntries(SHOTS.map((s) => [s.id, s]));
const HOOK = ['OUT OF FUEL OVER', 'THE ATLANTIC'];

// engine 0 = left (-z), 1 = right (+z). The hook opens with both already dead.
const engineOn = (i, t) => (t < SH.intro.start ? false : t >= SH.end.start ? false : i === 1 ? t < T.died + 0.1 : t < T.left + 0.1);
const leakK = (t) => (t < SH.intro.start ? 1 : smooth((t - T.cracked) / 0.6) * (1 - smooth((t - T.left) / 0.8)));
// the fuel readout: what the gauges show from "pilots" to "late"
const fuelAt = (t) => Math.round(lerp(9, 0, prog(t, T.pilots, T.late + 0.3, lin)) * 10) / 10;

// the landing at Lajes: touchdown on "hit"
const TD = T.hit + 0.05;
const planeX = (t) => {
  if (t < TD) return lerp(-60, -30, prog(t, SH.land.start - 0.1, TD, lin));
  return lerp(-30, 4, prog(t, TD, SH.walk.start + 0.2, easeOutCubic));
};
const planeY = (t) => (t < TD ? lerp(6, 0, prog(t, SH.land.start - 0.1, TD, (x) => clamp01(x) ** 1.4)) : 0);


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
    g.add(solid(finGeo, '#2f6b8a', 0.03));
    // engines: +z is the right engine
    P1.engines = [];
    for (const [ex0, ez] of [[0.75, -1.75], [0.75, 1.75]]) {
      const e = new THREE.Group();
      e.add(solid(new THREE.CylinderGeometry(0.36, 0.32, 1.3, 18).rotateZ(Math.PI / 2), '#c9ccd4', 0.03));
      const intake = new THREE.Mesh(new THREE.CircleGeometry(0.24, 18), new THREE.MeshBasicMaterial({color: '#1d1b2e'}));
      intake.rotation.y = Math.PI / 2;
      e.add(at(intake, 0.58, 0, 0));
      e.add(at(box(0.5, 0.3, 0.08, '#c9ccd4', 0.015), 0.1, 0.3, 0));
      const ex = glow('#bfe6ff', 0.9, 0.5);
      e.add(at(ex, -0.75, 0, 0));
      e.ex = ex;
      e.position.set(ex0, -0.6 + Math.abs(ez) * 0.06, ez);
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
      const sw = window2(1.0, 0.7, '#0f1630', '#4a4f5c', 1, (c, w, h, b) => {
        c.fillStyle = '#ffffff';
        for (let i = 0; i < 12; i++) {
          c.beginPath();
          c.arc(b + 10 + hsh(i, 1) * 160, b + 10 + hsh(i, 2) * 100, 2, 0, Math.PI * 2);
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
    CK.screens = sign(2.8, 0.75, 840, 225, (c, w, h, dark = 0, alarm = 0, fuel = null) => {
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
      c.roundRect(w / 2 - 100, 190, 200, 30, 6);
      c.fill();
      c.fillStyle = alarm ? '#fff' : '#a07070';
      c.font = '900 22px Inter';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(alarm === 2 ? 'ENGINE FAIL' : 'FUEL LOW', w / 2, 206);
      if (fuel !== null) {
        // the fuel readout on the second screen, in tonnes
        c.fillStyle = '#111';
        c.fillRect(228, 28, 154, 144);
        c.fillStyle = fuel < 3 ? '#ff5a4a' : '#7dffa0';
        c.font = '900 30px Inter';
        c.fillText('FUEL', 305, 58);
        c.font = '900 62px Inter';
        c.fillText(fuel.toFixed(1), 305, 118);
      }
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
    CK.elmo = [-1, 1].map((sd) => {
      const e = glow('#7fc8ff', 1.4, 0);
      g.add(at(e, sd * 1.7, 1.7, 0.35));
      return e;
    });
    CK.captain = mkChar('captain', g);
    CK.fo = mkChar('fo', g);
  }

  // ===================================================================== night over the Atlantic: the ocean, the island
  const sky = new THREE.Group();
  const K = {};
  {
    const g = sky;
    K.plane = makePlane(g);
    K.ocean = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), toon('#ffffff', {map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#0d1a33';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(140,170,220,0.18)';
      c.lineWidth = 3;
      for (let i = 0; i < 40; i++) {
        const x = hsh(i, 1) * w, y = hsh(i, 2) * h;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 20, y);
        c.stroke();
      }
    }, [60, 60])}));
    K.ocean.rotation.x = -Math.PI / 2;
    g.add(K.ocean);
    K.stars = pool(new THREE.SphereGeometry(0.15, 4, 3), new THREE.MeshBasicMaterial({color: '#ffffff'}), 300, g);
    K.stars.begin();
    for (let i = 0; i < 300; i++) {
      const a = (hsh(i, 1) - 0.5) * Math.PI * 1.6, b = 0.05 + hsh(i, 2) * 1.3;
      K.stars.push(Math.cos(a) * Math.cos(b) * 160, Math.sin(b) * 160 - 20, Math.sin(a) * Math.cos(b) * 160);
    }
    K.stars.end();
    K.moon = glow('#fff6dc', 14, 0.8);
    g.add(at(K.moon, 120, 60, -80));
    const moonDisk = new THREE.Mesh(new THREE.CircleGeometry(3, 24), new THREE.MeshBasicMaterial({color: '#fff6dc'}));
    moonDisk.lookAt(0, 0, 0);
    g.add(at(moonDisk, 120, 60, -80));
    // the island: a dark hump with a lit runway along its top
    K.island = new THREE.Group();
    const hump = solid(new THREE.SphereGeometry(20, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), '#1f2a24', 0.3);
    hump.scale.set(1.3, 0.16, 0.8);
    K.island.add(hump);
    K.island.add(at(new THREE.Mesh(new THREE.PlaneGeometry(16, 1.2), new THREE.MeshBasicMaterial({color: '#3a3b42'})).rotateX(-Math.PI / 2), 0, 3.25, 0));
    for (let x = -8; x <= 8; x += 0.8) for (const z of [-0.7, 0.7]) K.island.add(at(glow('#ffe08a', 0.9, 0.9), x, 3.4, z));
    for (let i = 0; i < 30; i++) K.island.add(at(glow(['#ffe08a', '#ffffff', '#ffb46a'][i % 3], 0.6, 0.7), -14 + hsh(i, 1) * 26, 2.4, -9 + hsh(i, 2) * 18));
    g.add(K.island);
    K.beacon = glow('#ffe08a', 26, 0.0);
    g.add(K.beacon);
    // engine smoke when each one quits, and the fuel streaming off the right wing
    K.smoke = puffs(g, 16, '#8a8f9a');
    K.mist = puffs(g, 26, '#dfe8ff');
  }


  // ===================================================================== the passenger cabin
  const cabin = new THREE.Group();
  const CB = {};
  {
    const g = cabin;
    ground(g, toon('#3a3f5a'), 30);
    g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 20), new THREE.MeshBasicMaterial({color: '#7a2f3a'})).rotateX(-Math.PI / 2), 0, 0.01, -5));
    for (const sd of [-1, 1]) {
      g.add(at(box(0.2, 3.2, 20, '#d8d4c8', 0.03), sd * 2.2, 1.6, -5));
      g.add(at(box(0.7, 0.5, 20, '#c9c4b8', 0.03), sd * 1.75, 2.45, -5));
      for (let i = 0; i < 9; i++) {
        const wnd = sign(0.32, 0.42, 64, 84, (c, w, h) => {
          c.fillStyle = '#0f1630';
          c.beginPath();
          c.roundRect(4, 4, w - 8, h - 8, 18);
          c.fill();
          c.strokeStyle = INK;
          c.lineWidth = 6;
          c.stroke();
        });
        wnd.mesh.rotation.y = -sd * Math.PI / 2;
        g.add(at(wnd.mesh, sd * 2.09, 1.55, 0.4 - i * 1.0));
      }
    }
    g.add(at(box(4.6, 0.2, 20, '#e8e4d8', 0.02), 0, 2.85, -5));
    const back = pool(new THREE.BoxGeometry(0.52, 0.65, 0.12), toon('#3f5fa8'), 60, g);
    const cush = pool(new THREE.BoxGeometry(0.52, 0.14, 0.45), toon('#2f4f8a'), 60, g);
    back.begin();
    cush.begin();
    CB.seats = [];
    for (let r = 0; r < 8; r++) for (const x of [-1.5, -0.95, 0.95, 1.5]) {
      back.push(x, 0.85, -r * 1.0 - 0.38);
      cush.push(x, 0.45, -r * 1.0 - 0.12);
      CB.seats.push([x, -r * 1.0]);
    }
    back.end();
    cush.end();
    const looks = ['tee', 'tourist', 'hoodie', 'aud1', 'aud2', 'gran', 'suit', 'aud4', 'kid3', 'aud3', 'mom20', 'kid4'];
    CB.pax = CB.seats.slice(0, 20).map(([x, z], i) => {
      const kid = looks[i % looks.length].startsWith('kid');
      const ch = mkChar(looks[i % looks.length], g, kid ? 1.3 : 1.9);
      ch.x = x;
      ch.z = z - 0.15;
      ch.kid = kid;
      ch.ph = hsh(i, 3) * 3;
      return ch;
    });
    CB.masks = CB.seats.slice(0, 20).map(([x, z]) => {
      const m = cutout(g, 0.22, 0.5, (c, w, h) => {
        c.strokeStyle = '#f4efe4';
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(w / 2, 0);
        c.lineTo(w / 2, h * 0.6);
        c.stroke();
        c.fillStyle = '#ffd23f';
        c.beginPath();
        c.ellipse(w / 2, h * 0.78, w * 0.36, h * 0.14, 0, 0, Math.PI * 2);
        c.fill();
        ink(c, 6);
      });
      m.x = x;
      m.z = z;
      return m;
    });
    CB.haze = puffs(g, 18, '#b8b0a8');
    CB.lights = [0, -3, -6].map((z) => {
      const l = glow('#fff2d0', 2.2, 0.35);
      g.add(at(l, 0, 2.7, z));
      return l;
    });
  }

  // ===================================================================== Lajes, the runway on the island
  const run = new THREE.Group();
  const RN = {};
  {
    const g = run;
    ground(g, toon('#1a2420'), 400);
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(240, 9), toon('#3a3b42'));
    rw.rotation.x = -Math.PI / 2;
    g.add(at(rw, 0, 0.01, -2.2));
    RN.lights = pool(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshBasicMaterial({color: '#ffe08a', toneMapped: false}), 200, g);
    RN.lights.begin();
    for (let x = -110; x <= 110; x += 3) for (const z of [-6.7, 2.3]) RN.lights.push(x, 0.1, z);
    RN.lights.end();
    for (let x = -100; x <= 100; x += 12) for (const z of [-6.7, 2.3]) g.add(at(glow('#ffe08a', 1.0, 0.5), x, 0.2, z));
    const city = sign(400, 20, 1600, 80, (c, w, h) => {
      c.fillStyle = '#141c2e';
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 40) c.lineTo(x, h * (0.3 + 0.25 * Math.sin(x / 160) * Math.cos(x / 61)));
      c.lineTo(w, h);
      c.fill();
      for (let i = 0; i < 120; i++) {
        c.fillStyle = ['#ffe08a', '#ffffff', '#ffb46a'][i % 3];
        c.fillRect(hsh(i, 1) * w, h * 0.4 + hsh(i, 2) * h * 0.6, 3, 3);
      }
    });
    g.add(at(city.mesh, 0, 8, -120));
    RN.plane = makePlane(g);
    RN.plane.g.scale.setScalar(2.4);
    RN.plane.rat.visible = false;
    // the evacuation slide, smoke and sparks for the burst tyres
    RN.slide = new THREE.Group();
    RN.slide.add(at(box(1.2, 0.2, 4.2, '#ffd23f', 0.02).rotateX(0.62), 0, 1.3, 1.6));
    g.add(RN.slide);
    RN.tire = puffs(g, 24, '#c9c4bc');
    RN.sparks = pool(new THREE.BoxGeometry(0.06, 0.06, 0.06), new THREE.MeshBasicMaterial({color: '#ffcf4a', toneMapped: false}), 120, g);
    const looks = ['tee', 'tourist', 'hoodie', 'aud1', 'aud2', 'gran', 'suit', 'aud4', 'kid3', 'captain'];
    RN.pax = looks.map((lk, i) => {
      const kid = lk.startsWith('kid');
      const ch = mkChar(lk, g, kid ? 1.3 : 1.9);
      ch.i = i;
      return ch;
    });
  }

  const SETS_G = [sky, cabin, cock, run];
  for (const grp of SETS_G) scene.add(grp);

  // ------------------------------------------------------------------- per-shot updates
  const skyUpd = (t, mode) => {
    scene.background = new THREE.Color(mode === 'end' ? '#14183a' : '#070b1e');
    scene.fog = new THREE.Fog('#0a1028', 80, 400);
    hemi.color.set('#9fb4e8');
    hemi.groundColor.set('#1a2030');
    hemi.intensity = 0.95;
    sun.color.set('#dfe8ff');
    sun.intensity = 1.2;
    sun.position.set(6, 8, 5);
    warm.intensity = 0;
    const P1 = K.plane;
    const zig = mode === 'zigzag';
    K.ocean.position.y = mode === 'island' || mode === 'end' ? -40 : zig ? -26 : -90;
    // the island: a speck far ahead, then right underneath while he circles down
    K.island.visible = mode === 'island' || zig || mode === 'end';
    if (mode === 'island') K.island.position.set(190, -40, -12);
    else if (zig) K.island.position.set(6, -26, -8);
    else K.island.position.set(260, -40, -30);
    K.island.scale.setScalar(zig ? 1 : 2.4);
    K.beacon.position.set(K.island.position.x, K.island.position.y + 6, K.island.position.z);
    K.beacon.material.opacity = mode === 'island' ? prog(t, T.island - 0.2, T.island + 0.3, lin) * (0.5 + 0.3 * Math.sin(t * 6)) : 0;
    P1.engines.forEach((e, i) => {
      e.ex.visible = engineOn(i, t);
      e.ex.material.opacity = 0.45 + 0.15 * Math.sin(t * 30 + i);
    });
    K.smoke.forEach((s, i) => {
      const e = i % 2;
      const t0 = (e === 1 ? T.died : T.left) + Math.floor(i / 2) * 0.08;
      const age = t - t0;
      s.visible = age > 0 && age < 1.4 && mode === 'engines';
      const ep = P1.engines[e].position;
      s.position.set(ep.x - 0.8 - age * 5, ep.y + age * 0.3, ep.z);
      s.scale.setScalar(0.3 + age * 0.7);
      s.material.opacity = Math.max(0, 1 - age / 1.4) * 0.7;
    });
    const lk = leakK(t) * (zig || mode === 'end' || mode === 'island' ? 0 : 1);
    K.mist.forEach((s, i) => {
      const age = frac(hsh(i, 1) + t * 0.9) * 1.6;
      s.visible = lk > 0.02;
      s.position.set(0.3 - age * 6, -0.55 - age * 0.5 + (hsh(i, 2) - 0.5) * age * 0.6, 1.75 + (hsh(i, 3) - 0.5) * age * 0.8);
      s.scale.setScalar(0.25 + age * 0.9);
      s.material.opacity = lk * Math.max(0, 1 - age / 1.6) * 0.55;
    });
    P1.gear.visible = P1.noseGear.visible = false;
    P1.rat.visible = t > T.left + 0.6 && t < SH.end.start;
    P1.ratProp.rotation.x = t * 30;
    if (zig) {
      // S-turns and circles over the island to bleed off height
      const k = t - SH.zigzag.start;
      P1.g.rotation.set(-0.55 * Math.sin(k * 2.4), 0.9 * Math.cos(k * 2.4), -0.06);
      P1.g.position.set(0, -k * 2.2, 3 * Math.sin(k * 2.4));
    } else {
      const glide = t > T.died ? 1 : 0;
      P1.g.rotation.set(0, 0, glide ? -0.05 : 0);
      P1.g.position.set(0, Math.sin(t * 1.3) * 0.05, 0);
    }
  };

  const cabinUpd = (t, mode) => {
    scene.background = new THREE.Color('#1a1c28');
    scene.fog = null;
    hemi.color.set('#fff4e4');
    hemi.groundColor.set('#4a4a5a');
    hemi.intensity = 0.8;
    sun.color.set('#fff4e4');
    sun.intensity = 0.7;
    sun.position.set(0, 5, 6);
    warm.intensity = 0;
    CB.haze.forEach((p) => (p.visible = false));
    CB.masks.forEach((m) => m.show(0, 0, 0, 0));
    CB.lights.forEach((l) => (l.material.opacity = 0.12));
    CB.pax.forEach((ch, i) => {
      ch.place(ch.x, -0.42 * (ch.kid ? 0.7 : 1), ch.z);
      ch.draw({expr: i % 3 === 0 ? 'shock' : i % 3 === 1 ? 'worried' : 'sad', sweat: i % 4 === 0, armL: i % 5 === 0 ? [100, 150] : [20, 10], armR: [20, 10], lookX: (i % 2 ? 1 : -1) * 0.6, lookY: -0.2, blink: blink(t, ch.ph)});
    });
  };

  const cockUpd = (t, mode) => {
    scene.background = new THREE.Color('#070b1e');
    scene.fog = null;
    hemi.color.set('#c8d4ff');
    hemi.groundColor.set('#3a3a5a');
    hemi.intensity = 1.0;
    sun.color.set('#e8eeff');
    sun.intensity = 1.1;
    sun.position.set(0, 5, 6);
    warm.intensity = 0;
    const alarm = mode === 'pilot' ? 2 : t > T.gauges - 0.1 ? 1 : 0;
    const on = alarm && frac(t * 2.2) < 0.55;
    CK.screens.repaint(mode === 'pilot' ? 0.5 : 0, on ? alarm : 0, mode === 'pilot' ? null : fuelAt(t));
    CK.alarm.material.opacity = on ? 0.7 : 0;
    CK.elmo.forEach((e) => (e.material.opacity = 0));
    CK.bubble.show(0, 0, 0, 0);
    CK.captain.place(-0.62, 0, -0.2);
    CK.fo.place(0.62, 0, -0.2);
    let cs = {expr: 'think', armL: [60, 150], armR: [60, 150], lookX: 0.4, lookY: 0.6, blink: blink(t, 0.6)};
    let fs = {expr: 'think', armL: [60, 150], armR: [60, 150], lookX: -0.4, lookY: 0.6, blink: blink(t, 1.7)};
    if (mode === 'gauges' && t > T.late - 0.4) {
      cs = {...cs, expr: 'shock', lookY: 0.3};
      fs = {...fs, expr: 'shock', sweat: true, lookY: 0.3};
    }
    if (mode === 'pilot') {
      cs = {expr: 'serious', sweat: true, armL: [70, 150], armR: [70, 150], lookX: 0.1, lookY: 0.3, blink: blink(t, 0.6)};
      fs = {expr: 'worried', sweat: true, armL: [60, 150], armR: [60, 150], lookX: -0.6, lookY: 0.2, blink: blink(t, 1.7)};
    }
    CK.captain.draw(cs);
    CK.fo.draw(fs);
  };

  const runUpd = (t, phase) => {
    scene.background = new THREE.Color('#1a2448');
    scene.fog = new THREE.Fog('#1a2448', 60, 220);
    hemi.color.set('#b8c8f0');
    hemi.groundColor.set('#1a2030');
    hemi.intensity = 1.05;
    sun.color.set('#ffe2c8');
    sun.intensity = 1.2;
    sun.position.set(-6, 8, 8);
    warm.intensity = 0;
    const P1 = RN.plane;
    const px = planeX(t), py = planeY(t);
    const bounce = t > TD ? 0.35 * Math.abs(Math.sin((t - TD) * 7)) * Math.exp(-(t - TD) * 3) : 0;
    P1.g.position.set(px, 2.65 + py + bounce, -2.2);
    P1.g.rotation.set(0, 0, t < TD ? 0.06 : 0.06 * (1 - prog(t, TD, TD + 0.6, lin)));
    P1.engines.forEach((e) => (e.ex.visible = false));
    P1.rat.visible = false;
    P1.ratProp.rotation.x = t * 30;
    // the touchdown: tyres bursting, smoke and sparks off the main gear
    const gx = px + 0.1 * 2.4;
    RN.tire.forEach((s, i) => {
      const t0 = TD + (i % 8) * 0.12;
      const age = t - t0;
      s.visible = age > 0 && age < 2.0 && phase === 'land';
      s.position.set(gx - age * 3 - (i % 3) * 0.6, 0.4 + age * 0.9, -2.2 + (i % 2 ? 1.8 : -1.8));
      s.scale.setScalar(0.6 + age * 1.8);
      s.material.opacity = Math.max(0, 1 - age / 2.0) * 0.75;
    });
    RN.sparks.begin();
    if (phase === 'land' && t > TD && t < TD + 2.2) {
      for (let i = 0; i < 120; i++) {
        const age = frac(hsh(i, 1) + t * 3) * 0.4;
        RN.sparks.push(gx - age * 6, 0.1 + age * (1.2 + hsh(i, 2) * 2) - 6 * age * age, -2.2 + (hsh(i, 3) > 0.5 ? 1.8 : -1.8) + (hsh(i, 4) - 0.5) * age * 3);
      }
    }
    RN.sparks.end();
    RN.slide.visible = phase === 'walk';
    RN.slide.position.set(STOP_DOOR, 0, -0.2);
    RN.pax.forEach((ch, i) => {
      const t0 = SH.walk.start + 0.1 + i * 0.2;
      const k = prog(t, t0, t0 + 2.4, lin);
      const on = phase === 'walk' && t > t0;
      const x = STOP_DOOR + (hsh(i, 1) - 0.5) * 2.2;
      ch.place(x + k * 1.5, k < 0.35 ? lerp(2.6, 0, k / 0.35) : 0, lerp(-0.2, 3.5 + (i % 3) * 0.9, k), on);
      if (on) ch.draw({expr: i % 2 ? 'laugh' : 'grin', armL: i % 3 === 0 ? [150, 170] : [20, 10], armR: i % 2 ? [150, 170] : [20, 10], talk: 0.5 + 0.5 * Math.sin(t * 18 + i), walk: k > 0.35 && k < 1 ? t * 11 + i : null, blink: blink(t, i)});
    });
  };
  const STOP_DOOR = 4 + 2.6 * 2.4;

  const landCam = (t) => {
    const px = planeX(t), py = planeY(t);
    const A = [px + 18, 2.4, 13.0, px + 3, 2.6 + py * 2.4, -2.2, 46];
    const C = [px + 14, 2.8, 15.0, px + 1, 2.4, -2.2, 50];
    const kc = prog(t, TD + 0.2, SH.land.end, easeInOutCubic);
    return [t, ...A.map((v, i) => lerp(v, C[i], kc))];
  };

  const SETS = {
    hook: {g: sky, upd: (t) => skyUpd(t, 'hook'), cam: camPath([
      [0, 9.0, 1.6, 8.0, 0.0, -0.3, 0.5, 46],
      [SH.hook.end, 5.0, 1.2, 9.5, -0.5, -0.4, 0.8, 48],
    ])},
    intro: {g: sky, upd: (t) => skyUpd(t, 'intro'), cam: camPath([
      [SH.intro.start, -10.0, 3.0, 12.0, 0.0, 0.0, 0.0, 50],
      [SH.intro.end, 6.0, 2.4, 12.0, 0.0, 0.0, 0.0, 50],
    ])},
    leak: {g: sky, upd: (t) => skyUpd(t, 'leak'), cam: camPath([
      [SH.leak.start, -0.6, -0.6, 6.4, -0.6, -0.7, 1.75, 48],
      [SH.leak.end, -1.8, -0.7, 5.8, -1.4, -0.8, 1.75, 46],
    ])},
    gauges: {g: cock, upd: (t) => cockUpd(t, 'gauges'), cam: camPath([
      [SH.gauges.start, 0.0, 1.85, 3.6, 0.0, 1.3, 0.6, 50],
      [T.late - 0.5, 0.0, 1.8, 3.0, 0.0, 1.3, 0.7, 48],
      [SH.gauges.end, 0.0, 1.85, 3.5, 0.0, 1.4, 0.0, 50],
    ])},
    engines: {g: sky, upd: (t) => skyUpd(t, 'engines'), cam: camPath([
      [SH.engines.start, -2.6, -1.2, 7.6, 0.8, -0.6, 1.75, 46],
      [T.left - 0.25, -2.8, -1.2, 7.8, 0.8, -0.6, 1.75, 46],
      [T.left + 0.15, -2.6, -1.2, -7.6, 0.8, -0.6, -1.75, 46],
      [SH.engines.end, -3.0, -1.1, -8.0, 0.8, -0.6, -1.75, 48],
    ])},
    glide: {g: sky, upd: (t) => skyUpd(t, 'glide'), cam: camPath([
      [SH.glide.start, -12.0, 2.5, 6.0, 4.0, -1.0, 0.0, 52],
      [SH.glide.end, -14.0, 3.0, 3.0, 8.0, -2.0, 0.0, 54],
    ])},
    island: {g: sky, upd: (t) => skyUpd(t, 'island'), cam: camPath([
      [SH.island.start, -7.0, 3.2, 6.0, 60.0, -10.0, -6.0, 50],
      [SH.island.end, -6.0, 3.0, 5.0, 90.0, -18.0, -9.0, 42],
    ])},
    cabinQ: {g: cabin, upd: (t) => cabinUpd(t, 'q'), cam: camPath([
      [SH.cabinQ.start, 0.0, 2.25, 3.2, 0.0, 1.1, -3.0, 54],
      [SH.cabinQ.end, 0.0, 2.2, 2.6, 0.0, 1.1, -3.0, 50],
    ])},
    pilot: {g: cock, upd: (t) => cockUpd(t, 'pilot'), cam: camPath([
      [SH.pilot.start, 0.0, 1.85, 3.7, -0.3, 1.5, 0, 50],
      [SH.pilot.end, -0.45, 1.7, 2.7, -0.62, 1.45, 0, 44],
    ])},
    zigzag: {g: sky, upd: (t) => skyUpd(t, 'zigzag'), cam: camPath([
      [SH.zigzag.start, -10.0, 6.0, 14.0, 2.0, -3.0, 0.0, 54],
      [SH.zigzag.end, -9.0, 2.0, 15.0, 2.0, -6.0, 0.0, 56],
    ])},
    land: {g: run, upd: (t) => runUpd(t, 'land'), cam: landCam},
    walk: {g: run, upd: (t) => runUpd(t, 'walk'), cam: camPath([
      [SH.walk.start, 18.0, 2.6, 10.0, 9.0, 1.8, 0.0, 50],
      [SH.walk.end, 16.5, 2.3, 9.0, 10.0, 1.6, 1.0, 50],
    ])},
    end: {g: sky, upd: (t) => skyUpd(t, 'end'), cam: camPath([
      [SH.end.start, -6.0, 1.0, 9.0, 0.0, -0.3, 0.0, 48],
      [TL.duration, -10.0, 2.0, 12.0, 4.0, -1.0, 0.0, 50],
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
    [SH.intro.start + 0.15, T.cracked - 0.4, 'August 2001', 'Air Transat Flight 236'],
    [SH.pilot.start + 0.1, T.zigzag - 0.35, 'Capt. Robert Piché', 'gliding, no engines'],
  ];
  const LBL = [
    [2.0, SH.hook.end, '0 ENGINES'],
    [T.three1, SH.intro.end, '306 ON BOARD'],
    [T.pouring, SH.leak.end, 'FUEL LEAK'],
    [T.died, T.left, 'RIGHT ENGINE: OUT'],
    [T.left, SH.engines.end, 'LEFT ENGINE: OUT'],
    [T.gliding, SH.glide.end, '0 ENGINES'],
    [T.sixty, SH.island.end, '65 MILES AWAY'],
    [T.nineteen, T.captain - 0.1, '19 MINUTES'],
    [T.tires, SH.land.end, 'TIRES BURST'],
    [T.survived, SH.walk.end, '306 SURVIVED'],
    [T.longest, TL.duration + 1, 'A 19-MINUTE GLIDE'],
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
    flash.style.opacity = 0.35 * Math.exp(-Math.max(0, t - T.hit - 0.05) * 5) * (t >= T.hit + 0.05 && t < SH.walk.start ? 1 : 0) + 0.3 * Math.exp(-Math.max(0, t - T.survived) * 4) * (t >= T.survived && t < SH.end.start ? 1 : 0);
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