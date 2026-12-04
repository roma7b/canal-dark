import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import {at, ball, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';

// Vesna Vulovic, January 1972: a bomb tears a DC-9 apart at 33,333 ft and the flight attendant
// falls with the tail into a snowy forest, and lives. Short format (hook < 2 s, title at frame 0),
// series "He Should Have Died" #1. Generic DC-9, no logo, nothing graphic. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'vesna', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  feet0: W(0, 'feet'),
  lived: W(0, 'lived'),
  vesna1: W(1, 'vesna'),
  supposed: W(1, 'supposed'),
  mixed: W(1, 'mixed'),
  vesna1b: W(1, 'vesna', 1),
  january: W(2, 'january'),
  forty: W(2, 'forty'),
  copenhagen: W(2, 'copenhagen'),
  explosion: W(2, 'explosion'),
  apart: W(2, 'apart'),
  twenty: W(3, 'twenty'),
  died: W(3, 'died'),
  tail3: W(3, 'tail'),
  freezing: W(3, 'freezing'),
  villager: W(4, 'villager'),
  screaming: W(4, 'screaming'),
  medic: W(4, 'medic'),
  first: W(4, 'first'),
  came: W(4, 'came'),
  skull: W(5, 'skull'),
  legs: W(5, 'legs'),
  spine: W(5, 'spine'),
  three5: W(5, 'three'),
  survive: W(6, 'survive'),
  killed: W(6, 'killed'),
  food: W(7, 'food'),
  cart: W(7, 'cart'),
  pinned: W(7, 'pinned'),
  landed: W(7, 'landed'),
  snowy: W(7, 'snowy'),
  wooded: W(7, 'wooded'),
  slope: W(7, 'slope'),
  right: W(7, 'right'),
  ten: W(8, 'ten'),
  walking: W(8, 'walking'),
  never: W(8, 'never'),
  fly: W(8, 'fly'),
  record: W(9, 'record'),
  highest: W(9, 'highest'),
  parachute9: W(9, 'parachute'),
};
const SPOKEN_END = L(9).b;

const cutAt = (n) => L(n).a - 0.12;
const SHOTS = [
  {id: 'hook', start: 0},
  {id: 'roster', start: cutAt(1)},
  {id: 'flight', start: cutAt(2)},
  {id: 'blast', start: T.explosion - 0.3},
  {id: 'fall', start: cutAt(3)},
  {id: 'forest', start: cutAt(4)},
  {id: 'xray', start: cutAt(5)},
  {id: 'q', start: cutAt(6)},
  {id: 'cart', start: cutAt(7)},
  {id: 'land', start: T.landed - 0.35},
  {id: 'walk', start: cutAt(8)},
  {id: 'fly', start: T.never - 0.3},
  {id: 'end', start: cutAt(9)},
];
SHOTS.forEach((s, i) => (s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].start : TL.duration));
const SH = Object.fromEntries(SHOTS.map((s) => [s.id, s]));
const HOOK = ['SHE FELL 33,333 FEET', 'NO PARACHUTE'];

// the tail coming down in the 'land' shot: touches the snow at TD and slides to a stop
const TD = T.wooded - 0.05;

// after the blast: how far the pieces have gone, and where the tail is (also drives the camera)
const blastK = (t) => Math.min(Math.max(0, t - T.explosion), 6);
const tailPos = (t) => {
  const ks = blastK(t);
  return [-3.2 - ks * 0.8, -ks * ks * 0.22, ks * 0.2];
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

  // ---------------------------------------------------------------- the DC-9: three sections that can come apart (nose +x)
  const white = toon('#ffffff', {map: bodyTex});
  const cap = (parent, x, dir) => {
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({color: '#2b2d42', side: THREE.DoubleSide}));
    d.rotation.y = dir * Math.PI / 2;
    parent.add(at(d, x, 0, 0));
  };
  const tube = (parent, x0, x1) => {
    const m = solid(new THREE.CylinderGeometry(0.5, 0.5, x1 - x0, 24, 1, true).rotateZ(Math.PI / 2), white, 0.03);
    m.material.side = THREE.DoubleSide;
    parent.add(at(m, (x0 + x1) / 2, 0, 0));
  };
  const makeDC9 = (parent) => {
    const P1 = {g: new THREE.Group()};
    const sec = (cx) => {
      const s = new THREE.Group();
      s.cx = cx;
      s.position.x = cx;
      const inner = new THREE.Group();
      inner.position.x = -cx;
      s.add(inner);
      P1.g.add(s);
      return [s, inner];
    };
    // front: cockpit and forward cabin
    const [front, fi] = sec(2.6);
    tube(fi, 1.2, 3.6);
    const nose = solid(new THREE.SphereGeometry(0.5, 24, 16), '#f7f7f4', 0.03);
    nose.scale.set(1.6, 1, 1);
    fi.add(at(nose, 3.6, 0, 0));
    for (const sd of [-1, 1]) {
      const cw = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.14), new THREE.MeshBasicMaterial({color: '#1d2438', side: THREE.DoubleSide}));
      cw.position.set(4.05, 0.2, sd * 0.38);
      cw.rotation.y = sd > 0 ? 0.55 : Math.PI - 0.55;
      fi.add(cw);
    }
    cap(fi, 1.2, 1);
    // middle: wings
    const [mid, mi] = sec(-0.1);
    tube(mi, -1.4, 1.2);
    for (const sd of [-1, 1]) {
      const wing = solid(new THREE.BoxGeometry(1.3, 0.08, 3.4), '#dfe2e8', 0.03);
      wing.position.set(-0.1, -0.3, sd * 2.0);
      wing.rotation.set(sd * 0.06, sd * 0.42, 0);
      mi.add(wing);
    }
    cap(mi, 1.2, -1);
    cap(mi, -1.4, 1);
    // tail: rear engines and the T-tail
    const [tail, ti] = sec(-3.2);
    tube(ti, -4.4, -1.4);
    const cone = solid(new THREE.ConeGeometry(0.5, 1.0, 24, 1, true).rotateZ(Math.PI / 2), '#f7f7f4', 0.03);
    cone.material.side = THREE.DoubleSide;
    ti.add(at(cone, -4.9, 0.05, 0));
    for (const sd of [-1, 1]) {
      const e = new THREE.Group();
      e.add(solid(new THREE.CylinderGeometry(0.24, 0.2, 1.0, 16).rotateZ(Math.PI / 2), '#c9ccd4', 0.025));
      const intake = new THREE.Mesh(new THREE.CircleGeometry(0.19, 16), new THREE.MeshBasicMaterial({color: '#1d1b2e'}));
      intake.rotation.y = Math.PI / 2;
      e.add(at(intake, 0.51, 0, 0));
      e.add(at(box(0.5, 0.06, 0.3, '#c9ccd4', 0.015), 0, 0, -sd * 0.25));
      ti.add(at(e, -3.5, 0.25, sd * 0.85));
    }
    const fin = new THREE.Shape();
    fin.moveTo(0, 0);
    fin.lineTo(1.4, 0);
    fin.lineTo(0.7, 1.6);
    fin.lineTo(0.15, 1.6);
    fin.closePath();
    const finGeo = new THREE.ExtrudeGeometry(fin, {depth: 0.08, bevelEnabled: false});
    finGeo.translate(-5.0, 0.35, -0.04);
    ti.add(solid(finGeo, '#c0392b', 0.03));
    const stab = solid(new THREE.BoxGeometry(0.7, 0.06, 2.4), '#dfe2e8', 0.025);
    stab.position.set(-4.3, 1.95, 0);
    ti.add(stab);
    cap(ti, -1.4, -1);
    P1.front = front;
    P1.mid = mid;
    P1.tail = tail;
    P1.secs = [front, mid, tail];
    P1.gear = new THREE.Group();
    for (const sd of [-1, 1]) {
      P1.gear.add(at(box(0.07, 0.5, 0.07, '#8a8f9a', 0.01), -0.4, -0.7, sd * 0.6));
      P1.gear.add(at(cyl(0.15, 0.15, 0.14, '#2b2d42', 14, 0.015).rotateX(Math.PI / 2), -0.4, -0.95, sd * 0.6));
    }
    P1.gear.add(at(box(0.06, 0.45, 0.06, '#8a8f9a', 0.01), 3.2, -0.7, 0));
    P1.gear.add(at(cyl(0.12, 0.12, 0.12, '#2b2d42', 14, 0.015).rotateX(Math.PI / 2), 3.2, -0.95, 0));
    P1.g.add(P1.gear);
    P1.reset = () => P1.secs.forEach((s) => (s.position.set(s.cx, 0, 0), s.rotation.set(0, 0, 0), (s.visible = true)));
    parent.add(P1.g);
    return P1;
  };

  // ===================================================================== the sky at dusk: the jet, the clouds, the falling tail
  const sky = new THREE.Group();
  const K = {};
  {
    const g = sky;
    K.plane = makeDC9(g);
    K.clouds = puffs(g, 40, '#ffffff');
    K.clouds.forEach((c, i) => (c.ph = hsh(i, 1)));
    K.sea = puffs(g, 30, '#dfe6f2');
    K.debris = pool(new THREE.BoxGeometry(0.12, 0.04, 0.1), toon('#c9ccd4'), 60, g);
    K.smoke = puffs(g, 18, '#5a5560');
    K.flash = glow('#fff2c4', 10, 0);
    g.add(K.flash);
    K.sun = glow('#ffb46a', 60, 0.5);
    g.add(at(K.sun, 120, -10, -160));
    // the tail, big, cut open at the front so we can look inside
    K.big = new THREE.Group();
    const outer = solid(new THREE.CylinderGeometry(1.45, 1.45, 5, 28, 1, true).rotateZ(Math.PI / 2), white, 0.05);
    K.big.add(at(outer, -2.5, 0, 0));
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 5, 28, 1, true).rotateZ(Math.PI / 2), toon('#e8dcc4', {side: THREE.BackSide}));
    K.big.add(at(inner, -2.5, 0, 0));
    const back = new THREE.Mesh(new THREE.CircleGeometry(1.4, 28), toon('#cfc4ac'));
    back.rotation.y = Math.PI / 2;
    K.big.add(at(back, -4.95, 0, 0));
    K.big.add(at(box(5, 0.08, 2.4, '#7a2f3a', 0.02), -2.5, -0.95, 0));
    const rim = new THREE.Mesh(new THREE.RingGeometry(1.38, 1.5, 28, 1), new THREE.MeshBasicMaterial({color: '#2b2d42', side: THREE.DoubleSide}));
    rim.rotation.y = Math.PI / 2;
    K.big.add(rim);
    const bfin = new THREE.Shape();
    bfin.moveTo(0, 0);
    bfin.lineTo(3.2, 0);
    bfin.lineTo(1.6, 3.4);
    bfin.lineTo(0.4, 3.4);
    bfin.closePath();
    const bfinGeo = new THREE.ExtrudeGeometry(bfin, {depth: 0.15, bevelEnabled: false});
    bfinGeo.translate(-4.6, 1.3, -0.07);
    K.big.add(solid(bfinGeo, '#c0392b', 0.05));
    // the food cart and the seats further back
    const cartTex = canvasTex(128, 160, (c, w, h) => {
      c.fillStyle = '#b9bec8';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = INK;
      c.lineWidth = 6;
      for (let i = 0; i < 4; i++) c.strokeRect(10, 10 + i * 36, w - 20, 30);
      c.fillStyle = '#5a5f6a';
      for (let i = 0; i < 4; i++) c.fillRect(w / 2 - 12, 22 + i * 36, 24, 6);
    });
    K.cart = solid(new THREE.BoxGeometry(0.55, 1.1, 0.75), toon('#ffffff', {map: cartTex}), 0.03);
    K.big.add(at(K.cart, -0.95, -0.36, 0.3));
    for (let r = 0; r < 3; r++) for (const z of [-0.8, 0.8]) K.big.add(at(box(0.15, 0.9, 0.7, '#3f5fa8', 0.02), -2.6 - r * 0.8, -0.45, z));
    K.vesna = mkChar('vesna', K.big, 1.55);
    g.add(K.big);
  }

  // ===================================================================== the apron in winter: the jet on the ground, the crew
  const apron = new THREE.Group();
  const AP = {};
  {
    const g = apron;
    ground(g, toon('#dfe5ea'), 300);
    g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(80, 16), toon('#6a6d76')).rotateX(-Math.PI / 2), 0, 0.01, -4));
    for (let x = -30; x <= 30; x += 4) g.add(at(box(2, 0.01, 0.15, '#ffd23f', 0), x, 0.02, 2.5));
    const term = new THREE.Group();
    term.add(at(box(40, 5, 6, '#c9bfae', 0.05), 0, 2.5, 0));
    term.add(at(box(40, 0.5, 6.4, '#8a8f9a', 0.03), 0, 5.2, 0));
    const glass = sign(38, 2, 1520, 80, (c, w, h) => {
      c.fillStyle = '#5a7a9a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#2b3550';
      for (let x = 0; x < w; x += 40) c.fillRect(x, 0, 6, h);
    });
    term.add(at(glass.mesh, 0, 3.0, 3.02));
    term.add(at(box(1.2, 2.5, 1.2, '#c9bfae', 0.03), 12, 6.5, 0));
    term.add(at(box(2.4, 1.2, 2.4, '#5a7a9a', 0.03), 12, 8.3, 0));
    g.add(at(term, 0, 0, -26));
    for (let i = 0; i < 8; i++) g.add(at(ball(1.2 + hsh(i, 1), '#f4f7fa', 1, 0.03), -24 + i * 7, 0.2, 6 + hsh(i, 2) * 3));
    AP.plane = makeDC9(g);
    AP.plane.g.scale.setScalar(2.0);
    AP.plane.g.position.set(0, 2.1, -9.0);
    // stairs from the front door down toward the camera
    AP.stairs = new THREE.Group();
    AP.stairs.add(at(box(0.9, 0.2, 3.4, '#c9ccd4', 0.02).rotateX(-0.62), 0, 0.95, 1.4));
    AP.stairs.add(at(box(0.9, 0.08, 0.9, '#c9ccd4', 0.02), 0, 1.95, -0.2));
    g.add(at(AP.stairs, 5.6, 0, -8.1));
    AP.vesna = mkChar('vesna', g);
    AP.vesnaC = mkChar('vesnaC', g);
    AP.vesna2 = mkChar('vesna2', g);
    AP.crew = ['captain', 'fo'].map((lk) => mkChar(lk, g));
    AP.roster = cutout(g, 1.8, 1.25, (c, w, h) => {
      c.fillStyle = '#fbf3df';
      c.beginPath();
      c.rect(8, 8, w - 16, h - 16);
      c.fill();
      ink(c, 8);
      ttext(c, 'CREW LIST', w / 2, h * 0.15, 48, '#5a4a3a');
      c.fillStyle = '#9a8f80';
      c.fillRect(w * 0.1, h * 0.25, w * 0.8, 5);
      ttext(c, 'VESNA', w * 0.38, h * 0.45, 76, '#1d1b2e');
      ttext(c, 'VESNA', w * 0.38, h * 0.72, 76, '#1d1b2e');
      c.strokeStyle = '#c0392b';
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(w * 0.72, h * 0.4);
      c.bezierCurveTo(w * 0.92, h * 0.45, w * 0.92, h * 0.68, w * 0.72, h * 0.74);
      c.stroke();
      c.beginPath();
      c.moveTo(w * 0.72, h * 0.74);
      c.lineTo(w * 0.8, h * 0.68);
      c.moveTo(w * 0.72, h * 0.74);
      c.lineTo(w * 0.81, h * 0.8);
      c.stroke();
      ttext(c, '?', w * 0.88, h * 0.57, 70, '#c0392b');
    }, {center: true});
  }

  // ===================================================================== the snowy wooded slope at night
  const forest = new THREE.Group();
  const FO = {};
  {
    const g = forest;
    ground(g, toon('#e9eef5'), 300);
    const hills = sign(300, 30, 1200, 120, (c, w, h) => {
      c.fillStyle = '#c9d4e4';
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 30) c.lineTo(x, h * (0.35 + 0.3 * Math.sin(x / 140) * Math.cos(x / 53)));
      c.lineTo(w, h);
      c.fill();
    });
    g.add(at(hills.mesh, 0, 10, -70));
    const pineG = new THREE.ConeGeometry(1, 2.4, 10);
    const snowG = new THREE.ConeGeometry(0.55, 0.8, 10);
    for (let i = 0; i < 70; i++) {
      const x = -30 + hsh(i, 1) * 60, z = -30 + hsh(i, 2) * 28;
      if (x > -16 && x < 9 && z > -6) continue;
      const s = 0.9 + hsh(i, 3) * 0.9;
      const tr = new THREE.Group();
      tr.add(at(cyl(0.12, 0.15, 0.8, '#4a3a2e', 8, 0.02), 0, 0.4, 0));
      tr.add(at(solid(pineG, '#2f5a3f', 0.04), 0, 1.9, 0));
      const top = solid(pineG, '#2f5a3f', 0.04);
      top.scale.setScalar(0.72);
      tr.add(at(top, 0, 3.0, 0));
      tr.add(at(solid(snowG, '#f4f7fa', 0.03), 0, 3.95, 0));
      tr.scale.setScalar(s);
      g.add(at(tr, x, 0, z));
    }
    FO.tail = makeDC9(g);
    FO.tail.front.visible = FO.tail.mid.visible = false;
    FO.tail.gear.visible = false;
    FO.tail.g.scale.setScalar(1.6);
    FO.snow = puffs(g, 24, '#f4f7fa');
    FO.flakes = pool(new THREE.SphereGeometry(0.03, 4, 3), new THREE.MeshBasicMaterial({color: '#ffffff'}), 300, g);
    FO.vesna = mkChar('vesna', g);
    FO.honke = mkChar('honke', g);
    FO.beam = glow('#fff2b0', 3.0, 0);
    g.add(FO.beam);
    FO.moon = glow('#dfe8ff', 14, 0.6);
    g.add(at(FO.moon, -30, 30, -60));
  }

  // ===================================================================== the hospital room
  const hosp = new THREE.Group();
  const HO = {};
  {
    const g = hosp;
    ground(g, toon('#d8d4c8'), 40);
    g.add(at(box(12, 4, 0.2, '#cfe0d4', 0.03), 0, 2, -1.6));
    g.add(at(box(12, 0.8, 0.24, '#9fb8a8', 0.03), 0, 0.4, -1.55));
    const win = window2(1.4, 1.2, '#bcd6f2', '#ffffff', 2);
    g.add(at(win.mesh, 2.0, 2.3, -1.48));
    // the bed
    g.add(at(box(2.3, 0.1, 1.0, '#8a8f9a', 0.02), 0, 0.45, 0));
    for (const [x, z] of [[-1.1, -0.45], [1.1, -0.45], [-1.1, 0.45], [1.1, 0.45]]) g.add(at(box(0.06, 0.45, 0.06, '#8a8f9a', 0.01), x, 0.22, z));
    g.add(at(box(0.08, 1.0, 1.0, '#c9ccd4', 0.02), -1.18, 0.95, 0));
    g.add(at(box(2.2, 0.22, 0.95, '#ffffff', 0.02), 0, 0.61, 0));
    g.add(at(box(0.5, 0.12, 0.4, '#ffffff', 0.02), -0.85, 0.78, -0.25));
    HO.blanket = box(1.5, 0.3, 1.0, '#9fc8d8', 0.03);
    g.add(at(HO.blanket, 0.35, 0.86, 0.02));
    // the X-ray lightbox: skull, legs, spine
    HO.xray = sign(2.4, 1.2, 720, 360, (c, w, h, n = 0) => {
      c.fillStyle = '#1d2438';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#0f1424';
      for (let i = 0; i < 3; i++) c.fillRect(20 + i * 230, 20, 220, h - 40);
      c.strokeStyle = '#dfe8ff';
      c.lineWidth = 8;
      // skull
      c.beginPath();
      c.ellipse(130, 150, 70, 80, 0, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.ellipse(105, 150, 14, 18, 0, 0, Math.PI * 2);
      c.ellipse(155, 150, 14, 18, 0, 0, Math.PI * 2);
      c.stroke();
      c.strokeRect(100, 230, 60, 40);
      // legs
      for (const x of [320, 400]) {
        c.beginPath();
        c.moveTo(x, 50);
        c.lineTo(x, 310);
        c.stroke();
      }
      // spine
      for (let i = 0; i < 9; i++) c.strokeRect(560, 40 + i * 32, 60, 24);
      c.strokeStyle = '#ff5a4a';
      c.lineWidth = 10;
      const crack = (pts) => {
        c.beginPath();
        pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.stroke();
      };
      if (n > 0) crack([[90, 90], [115, 120], [100, 140], [125, 170]]);
      if (n > 1) {
        crack([[300, 150], [340, 165]]);
        crack([[380, 220], [420, 205]]);
      }
      if (n > 2) for (const y of [120, 184, 248]) crack([[540, y], [640, y + 6]]);
      c.strokeStyle = INK;
      c.lineWidth = 14;
      c.strokeRect(7, 7, w - 14, h - 14);
    });
    g.add(at(HO.xray.mesh, -0.5, 2.45, -1.48));
    HO.vesna = mkChar('vesnaH', g);
    HO.walker = mkChar('vesnaH', g);
    HO.nurse = mkChar('nurse', g);
    HO.lamp = glow('#fff2d0', 2.0, 0.35);
    g.add(at(HO.lamp, 0, 3.7, 0));
  }

  const SETS_G = [sky, apron, forest, hosp];
  for (const grp of SETS_G) scene.add(grp);

  // ------------------------------------------------------------------- per-shot updates
  const lieSide = (ch, x, y, z, s = 1) => {
    ch.flat = false;
    ch.place(x, y, z, true, s);
    ch.mesh.rotation.x = 0;
    ch.mesh.rotation.z = Math.PI / 2;
    ch.shadow.visible = false;
  };
  const stand = (ch, x, y, z, vis = true, s = 1) => {
    ch.flat = false;
    ch.mesh.rotation.x = 0;
    ch.mesh.rotation.z = 0;
    ch.place(x, y, z, vis, s);
  };
  const lights = (bg, fogFar, hemiC, hemiG, hi, sunC, si) => {
    scene.background = new THREE.Color(bg);
    scene.fog = fogFar ? new THREE.Fog(bg, fogFar * 0.3, fogFar) : null;
    hemi.color.set(hemiC);
    hemi.groundColor.set(hemiG);
    hemi.intensity = hi;
    sun.color.set(sunC);
    sun.intensity = si;
    sun.position.set(4, 8, 6);
    warm.intensity = 0;
  };

  const skyUpd = (t, mode) => {
    const dark = mode === 'fall' ? prog(t, SH.fall.start, SH.fall.end, lin) : mode === 'hook' || mode === 'cart' ? 0.6 : 0;
    const bg = mode === 'end' ? '#f0b47a' : lerpCol('#3a4a7a', '#0f1530', dark);
    lights(bg, 260, mode === 'end' ? '#fff2e0' : '#c8d0f0', '#3a3050', 1.1, mode === 'end' ? '#ffe0c0' : '#ffd8b0', 1.3);
    K.sun.material.opacity = mode === 'end' ? 0.8 : (1 - dark) * 0.5;
    const P1 = K.plane;
    P1.reset();
    P1.gear.visible = false;
    const falling = mode === 'hook' || mode === 'fall' || mode === 'cart';
    K.big.visible = mode === 'cart';
    P1.g.visible = mode !== 'cart';
    P1.g.scale.setScalar(1);
    P1.g.position.set(0, Math.sin(t * 1.3) * 0.05, 0);
    P1.g.rotation.set(0, 0, 0);
    if (mode === 'blast' || mode === 'fall') {
      const k = Math.max(0, t - T.explosion);
      const ks = blastK(t);
      P1.front.position.set(2.6 + ks * 0.9, -ks * ks * 0.25, ks * 0.3);
      P1.front.rotation.set(ks * 0.2, 0, -ks * 0.35);
      P1.mid.position.set(-0.1, -ks * ks * 0.3, -ks * 0.4);
      P1.mid.rotation.set(-ks * 0.25, ks * 0.1, ks * 0.15);
      P1.tail.position.set(...tailPos(t));
      P1.tail.rotation.set(0, 0, ks * 0.45);
      if (mode === 'fall') {
        // follow the tail down: the other pieces drift away and out of frame
        P1.front.visible = P1.mid.visible = k < 4.5;
      }
    }
    if (mode === 'hook') {
      P1.front.visible = P1.mid.visible = false;
      P1.tail.position.set(0, 0, 0);
      P1.tail.rotation.set(0.25 * Math.sin(t * 0.8), 0.5, 0.7 + t * 0.12);
    }
    if (mode === 'end') {
      P1.g.position.set(-14 + (t - SH.end.start) * 1.6, 0, -6);
    }
    // clouds: rushing up past a falling piece, or a calm sea below the jet
    K.clouds.forEach((c, i) => {
      const y = falling ? ((frac(c.ph + t * (mode === 'fall' ? 0.5 : 0.35)) - 0.5) * 60) : -4 - hsh(i, 4) * 3;
      const ref = mode === 'fall' ? P1.tail.position : {x: 0, y: 0, z: 0};
      c.position.set(ref.x + (hsh(i, 2) - 0.5) * 40, ref.y + y, ref.z - 12 - hsh(i, 3) * 22);
      c.scale.setScalar(6 + hsh(i, 5) * 8);
      c.material.opacity = falling ? 0.4 : 0.0;
      c.material.color.set(falling ? lerpCol('#c8d0e8', '#4a5070', dark) : '#ffffff');
      c.visible = falling;
    });
    K.sea.forEach((c, i) => {
      c.visible = !falling;
      c.position.set(-60 + hsh(i, 1) * 120 + (mode === 'end' ? 0 : -t * 2) % 10, -9 - hsh(i, 2) * 2, -40 + hsh(i, 3) * 50);
      c.scale.setScalar(14 + hsh(i, 4) * 10);
      c.material.opacity = 0.9;
      c.material.color.set(mode === 'end' ? '#ffe2c8' : '#9aa6c8');
    });
    // the blast
    const age = t - T.explosion;
    K.flash.position.set(-1.4, 0, 0.5);
    K.flash.material.opacity = mode === 'blast' && age > 0 ? Math.max(0, 1 - age / 0.6) : 0;
    K.flash.scale.setScalar(4 + Math.max(0, age) * 14);
    K.debris.begin();
    if ((mode === 'blast' || mode === 'fall') && age > 0) {
      for (let i = 0; i < 60; i++) {
        const a = hsh(i, 1) * Math.PI * 2, b = (hsh(i, 2) - 0.5) * 2;
        const sp = 1.5 + hsh(i, 3) * 2.5;
        K.debris.push(-1.4 + Math.cos(a) * sp * age, Math.sin(a) * sp * age * 0.6 - age * age * 0.8, b * sp * age, age * 7 + i, age * 5, 0);
      }
    }
    K.debris.end();
    K.smoke.forEach((s, i) => {
      const a2 = age - (i % 6) * 0.1;
      const src = P1.secs[i % 3].position;
      s.visible = (mode === 'blast' || mode === 'fall') && a2 > 0;
      s.position.set(src.x + (i % 3 === 2 ? 1.6 : i % 3 === 0 ? -1.4 : 0) - a2 * 0.5, src.y + a2 * 0.8, src.z);
      s.scale.setScalar(0.6 + Math.min(a2, 3) * 0.8);
      s.material.opacity = Math.max(0, 1 - a2 / 3) * 0.7;
    });
    // inside the open tail: Vesna pinned behind the food cart
    if (mode === 'cart') {
      K.big.rotation.set(0.12 * Math.sin(t * 0.9), 0, 0.25 + 0.08 * Math.sin(t * 0.6));
      stand(K.vesna, -1.25, -0.92, -0.45);
      K.vesna.shadow.visible = false;
      K.vesna.draw({expr: 'closed', armL: [40, 30], armR: [70, 140], lookX: 0.3});
      K.clouds.forEach((c) => (c.material.opacity = 0.4));
    }
  };

  const apronUpd = (t, mode) => {
    lights('#c9d6e4', 160, '#ffffff', '#8a9aaa', 1.25, '#fff4e8', 1.4);
    AP.plane.reset();
    AP.plane.gear.visible = true;
    const st = [5.6, 0, -6.7];
    if (mode === 'roster') {
      const k = prog(t, SH.roster.start, SH.roster.end + 0.5, lin);
      stand(AP.vesna, lerp(-1.6, 3.6, k), 0, lerp(3.2, 0.6, k));
      AP.vesna.draw({expr: t > T.mixed ? 'think' : 'grin', armL: [20, 10], armR: [25, 15], propR: 'suitcase', walk: t * 9, lookX: 0.6, blink: blink(t, 0.4)});
      stand(AP.vesna2, 3.4, 0, 0.6, t > T.mixed - 0.3);
      AP.vesnaC.place(0, 0, 0, false);
      AP.vesna2.draw({expr: 'shock', armL: [80, 150], armR: [80, 150], lookX: -0.5, blink: blink(t, 1.2)});
      AP.crew.forEach((ch, i) => {
        stand(ch, st[0] - 0.7 + i * 1.4, 0, -4.4);
        ch.draw({expr: 'neutral', armL: [20, 10], armR: [20, 10], lookX: -0.6, blink: blink(t, i * 0.7)});
      });
      AP.roster.show(2.2, 2.25, 1.2, pop(t, T.mixed - 0.1, 0.3) * 1.0, 0.04);
    } else {
      AP.roster.show(0, 0, 0, 0);
      AP.vesna2.place(0, 0, 0, false);
      AP.crew.forEach((ch) => ch.place(0, 0, 0, false));
      // 'fly': later, limping a little, smiling, climbing the stairs again
      const k = prog(t, SH.fly.start, SH.fly.end - 0.2, lin);
      const kc = clamp01((k - 0.35) / 0.65);
      const x = st[0], z = k < 0.35 ? lerp(-0.6, -3.1, k / 0.35) : lerp(-3.1, -7.9, kc);
      const y = k < 0.35 ? 0 : kc * 2.0;
      AP.vesna.place(0, 0, 0, false);
      stand(AP.vesnaC, x, y + Math.abs(Math.sin(t * 4.5)) * 0.04, z);
      AP.vesnaC.draw({expr: 'grin', armL: [20, 10], armR: k > 0.8 ? [150, 170] : [25, 15], propR: k > 0.8 ? null : 'suitcase', walk: k < 1 ? t * 9 : null, lookX: 0.3, blink: blink(t, 0.4)});
    }
  };

  const forestUpd = (t, mode) => {
    const land = mode === 'land';
    lights(land ? '#26305a' : '#0d1530', 120, land ? '#c8d0f0' : '#8aa0d8', '#3a4060', land ? 1.1 : 0.95, '#c8d8ff', land ? 1.0 : 0.8);
    const P1 = FO.tail;
    const rest = [0.5, 0.75, -2.0];
    if (land) {
      const k = prog(t, SH.land.start, TD, lin);
      const ks = prog(t, TD, TD + 0.9, easeOutCubic);
      if (t < TD) P1.g.position.set(lerp(-16, rest[0] - 2.2, k), lerp(9, rest[1], k), rest[2]);
      else P1.g.position.set(lerp(rest[0] - 2.2, rest[0], ks), rest[1], rest[2]);
      P1.g.rotation.set(0, 0.25, t < TD ? lerp(-0.25, -0.1, k) : lerp(-0.1, 0.05, ks));
    } else {
      P1.g.position.set(...rest);
      P1.g.rotation.set(0, 0.25, 0.05);
    }
    FO.snow.forEach((s, i) => {
      const age = t - TD - (i % 6) * 0.05;
      s.visible = land && age > 0 && age < 2.2;
      s.position.set(rest[0] - 6 + (i % 8) * 0.9 + age * 0.4, 0.4 + age * (0.8 + hsh(i, 1)), rest[2] + (hsh(i, 2) - 0.5) * 3);
      s.scale.setScalar(0.8 + age * 1.6);
      s.material.opacity = Math.max(0, 1 - age / 2.2) * 0.9;
    });
    FO.flakes.begin();
    for (let i = 0; i < 300; i++) FO.flakes.push(-12 + hsh(i, 1) * 24, 8 - frac(hsh(i, 2) + t * 0.08) * 8, -8 + hsh(i, 3) * 14);
    FO.flakes.end();
    // Vesna in the snow by the open end of the tail; the villager with his torch
    const fx = rest[0] - 3.2 * 1.6 + 3.2 * 1.6 * 0 + 0.0;
    if (mode === 'forest') {
      lieSide(FO.vesna, 0.9, 0.3, -0.1, 0.9);
      FO.vesna.draw({expr: t > T.came ? 'sad' : 'shock', tear: true, armL: [120, 160], armR: [40, 20], talk: t < T.medic ? 0.5 + 0.5 * Math.sin(t * 14) : 0, lookX: -0.4});
      const k = prog(t, SH.forest.start, T.medic, lin);
      const kneel = t > T.first - 0.2;
      stand(FO.honke, lerp(-5.5, -0.6, k), kneel ? -0.25 : 0, lerp(2.6, 0.4, k));
      FO.honke.draw({expr: kneel ? 'serious' : 'shock', armL: kneel ? [80, 140] : [20, 10], armR: [85, 100], propR: 'flashlight', walk: k < 1 ? t * 8 : null, lookX: 0.7, lookY: kneel ? 0.4 : 0, blink: blink(t, 0.9)});
      FO.beam.position.set(FO.honke.mesh.position.x + 0.6, 1.0, FO.honke.mesh.position.z);
      FO.beam.material.opacity = 0.7;
      warm.position.set(FO.honke.mesh.position.x + 1.0, 1.0, FO.honke.mesh.position.z + 0.3);
      warm.color.set('#fff2b0');
      warm.distance = 6;
      warm.intensity = 3;
    } else {
      FO.vesna.place(0, 0, 0, false);
      FO.honke.place(0, 0, 0, false);
      FO.beam.material.opacity = 0;
    }
    void fx;
  };

  const hospUpd = (t, mode) => {
    lights('#cfe0d4', 0, '#ffffff', '#8a9a8a', 1.2, '#fff6e8', 1.2);
    const n = mode === 'xray' ? (t > T.spine ? 3 : t > T.legs ? 2 : t > T.skull - 0.05 ? 1 : 0) : 3;
    if (HO.lastN !== n) HO.xray.repaint(n), (HO.lastN = n);
    if (mode === 'walk') {
      HO.vesna.place(0, 0, 0, false);
      HO.blanket.scale.y = 0.4;
      const k = prog(t, SH.walk.start, SH.walk.end, lin);
      const limp = Math.abs(Math.sin(t * 4.5));
      stand(HO.walker, lerp(-2.4, 1.0, k), limp * 0.05, 1.2);
      HO.walker.draw({expr: t > T.walking ? 'grin' : 'serious', sweat: t < T.walking, armL: [30, 20], armR: [40, 30], walk: t * 9, tilt: limp * 4, lookX: 0.5, blink: blink(t, 0.4)});
      stand(HO.nurse, 1.5, 0, 0.5);
      HO.nurse.draw({expr: 'laugh', armL: [100, 120 + 20 * Math.sin(t * 12)], armR: [100, 120 + 20 * Math.sin(t * 12 + 1)], talk: 0.5 + 0.5 * Math.sin(t * 16), lookX: -0.6, blink: blink(t, 1.1)});
    } else {
      HO.walker.place(0, 0, 0, false);
      HO.nurse.place(0, 0, 0, false);
      HO.blanket.scale.y = 1;
      lieSide(HO.vesna, 0.35, 0.92, 0.08, 0.95);
      HO.vesna.draw({expr: mode === 'q' ? 'closed' : 'sad', armL: [20, 10], armR: [20, 10], lookX: 0.3});
    }
  };

  const SETS = {
    hook: {g: sky, upd: (t) => skyUpd(t, 'hook'), cam: camPath([
      [0, 2.0, 1.2, 10.0, 0.0, 0.2, 0.0, 48],
      [SH.hook.end, 1.4, 0.8, 8.6, 0.0, 0.1, 0.0, 46],
    ])},
    roster: {g: apron, upd: (t) => apronUpd(t, 'roster'), cam: camPath([
      [SH.roster.start, -3.0, 2.2, 9.0, 0.5, 1.4, 1.5, 48],
      [T.mixed, 0.5, 2.3, 7.6, 1.4, 1.8, 1.4, 46],
      [SH.roster.end, 1.8, 2.3, 7.0, 2.0, 1.8, 1.0, 46],
    ])},
    flight: {g: sky, upd: (t) => skyUpd(t, 'flight'), cam: camPath([
      [SH.flight.start, -9.0, 2.5, 11.0, 0.0, 0.0, 0.0, 50],
      [SH.flight.end, 3.0, 1.8, 10.0, 0.0, 0.0, 0.0, 48],
    ])},
    blast: {g: sky, upd: (t) => skyUpd(t, 'blast'), cam: camPath([
      [SH.blast.start, 4.0, 1.8, 10.5, 0.0, 0.0, 0.0, 48],
      [SH.blast.end, 2.0, 1.0, 14.0, -0.5, -1.2, 0.0, 52],
    ])},
    fall: {g: sky, upd: (t) => skyUpd(t, 'fall'), cam: (t) => {
      const [x, y, z] = tailPos(t);
      return [t, x + 3.5, y + 2.0, z + 11.0, x, y, z, 50];
    }},
    forest: {g: forest, upd: (t) => forestUpd(t, 'forest'), cam: camPath([
      [SH.forest.start, -5.0, 2.6, 8.5, -1.5, 0.8, -0.5, 48],
      [T.medic, -1.5, 1.8, 5.2, 0.0, 0.6, -0.2, 46],
      [SH.forest.end, -0.4, 1.4, 4.0, 0.3, 0.5, -0.1, 44],
    ])},
    xray: {g: hosp, upd: (t) => hospUpd(t, 'xray'), cam: camPath([
      [SH.xray.start, -0.4, 1.7, 4.2, -0.5, 1.6, -1.0, 50],
      [SH.xray.end, -0.5, 1.8, 3.7, -0.5, 1.7, -1.2, 48],
    ])},
    q: {g: hosp, upd: (t) => hospUpd(t, 'q'), cam: camPath([
      [SH.q.start, -0.75, 1.5, 3.0, -0.8, 0.95, 0.0, 40],
      [SH.q.end, -0.8, 1.4, 2.5, -0.82, 0.92, 0.0, 34],
    ])},
    cart: {g: sky, upd: (t) => skyUpd(t, 'cart'), cam: camPath([
      [SH.cart.start, 6.0, 0.8, 1.6, -1.2, -0.1, 0.0, 50],
      [SH.cart.end, 4.6, 0.4, 1.0, -1.3, -0.2, 0.0, 46],
    ])},
    land: {g: forest, upd: (t) => forestUpd(t, 'land'), cam: camPath([
      [SH.land.start, 6.0, 3.0, 11.0, -4.0, 3.0, -2.0, 50],
      [TD, 4.0, 2.2, 10.0, -2.0, 0.8, -2.0, 50],
      [SH.land.end, 3.0, 2.0, 9.0, -1.2, 0.8, -2.0, 48],
    ])},
    walk: {g: hosp, upd: (t) => hospUpd(t, 'walk'), cam: camPath([
      [SH.walk.start, -0.4, 1.8, 5.6, -0.4, 1.3, 0.5, 50],
      [SH.walk.end, 0.6, 1.8, 5.0, 0.6, 1.3, 0.5, 48],
    ])},
    fly: {g: apron, upd: (t) => apronUpd(t, 'fly'), cam: camPath([
      [SH.fly.start, 9.5, 2.2, 3.5, 5.6, 1.8, -3.5, 48],
      [SH.fly.end, 9.2, 2.8, 2.0, 5.6, 2.4, -6.0, 46],
    ])},
    end: {g: sky, upd: (t) => skyUpd(t, 'end'), cam: camPath([
      [SH.end.start, -6.0, 1.0, 6.0, -8.0, 0.0, -6.0, 50],
      [TL.duration, 2.0, 4.0, 16.0, -4.0, 0.0, -6.0, 50],
    ])},
  };

  // ------------------------------------------------------------------- overlay
  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = '<div class="tag"></div><div class="lbl"></div><div class="lbl b"></div><div class="capw"></div><div class="flash"></div><div class="cta">Send this to someone<br>who loves history</div>';
  app.appendChild(ov);
  const capw = ov.querySelector('.capw');
  const tag = ov.querySelector('.tag');
  const flash = ov.querySelector('.flash');
  const cta = ov.querySelector('.cta');
  const lblEls = [...ov.querySelectorAll('.lbl')];
  if (cfg.clean) ov.style.display = 'none';
  if (cfg.cover) {
    ov.style.display = '';
    ov.innerHTML = `<div class="cover"><div class="l1">${cfg.cover.l1}</div><div class="l2" style="font-size:${cfg.cover.size2 || 150}px">${cfg.cover.l2}</div></div>`;
  }
  const TAGS = [
    [SH.roster.start + 0.15, T.mixed - 0.2, 'Copenhagen, 1972', 'flight attendant'],
    [SH.flight.start + 0.1, T.explosion - 0.4, 'JAT Flight 367', 'January 26, 1972'],
  ];
  const LBL = [
    [2.0, SH.hook.end, '33,333 FT'],
    [T.vesna1, T.mixed - 0.2, 'VESNA VULOVIC'],
    [T.mixed, SH.roster.end, 'THE WRONG VESNA'],
    [T.forty, T.explosion - 0.3, '46 MINUTES IN'],
    [T.twenty, T.tail3 - 0.2, '27 DIED'],
    [T.tail3, SH.fall.end, 'SHE WAS IN THE TAIL'],
    [T.villager, T.medic - 0.1, 'BRUNO HONKE'],
    [T.medic, SH.forest.end, 'FORMER MEDIC'],
    [T.skull, T.spine - 0.1, 'SKULL FRACTURED'],
    [T.legs, T.spine - 0.1, 'LEGS BROKEN'],
    [T.spine, SH.xray.end, 'SPINE: 3 BREAKS'],
    [T.cart, SH.cart.end, 'PINNED BY A FOOD CART'],
    [T.snowy, SH.land.end, 'TREES + DEEP SNOW'],
    [T.ten, SH.walk.end, '10 MONTHS LATER'],
    [T.never, SH.fly.end, 'NO FEAR OF FLYING'],
    [T.record, TL.duration + 1, 'WORLD RECORD'],
    [T.highest, TL.duration + 1, '33,333 FT'],
  ];
  const hookEl = document.createElement('div');
  hookEl.className = 'cover';
  hookEl.innerHTML = `<div class="l1" style="font-size:84px">${HOOK[0]}</div><div class="l2" style="font-size:118px">${HOOK[1]}</div>`;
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
    flash.style.opacity = 0.4 * Math.exp(-Math.max(0, t - T.explosion) * 5) * (t >= T.explosion && t < SH.fall.start ? 1 : 0) + 0.3 * Math.exp(-Math.max(0, t - TD) * 5) * (t >= TD && t < SH.walk.start ? 1 : 0);
    hookEl.style.opacity = 1 - smooth((t - 1.5) / 0.4);
    const kc = clamp01((t - SPOKEN_END - 0.25) / 0.3);
    cta.style.opacity = kc;
    cta.style.transform = `translateY(${(1 - easeOutBack(kc)) * 60}px)`;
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