import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import {at, ball, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';

// Juliane Koepcke, Christmas Eve 1971: lightning breaks up her plane over the Amazon, she falls
// strapped to her seat, then follows a stream for nine days. Series "He Should Have Died" #2,
// built from sims/vesna. Generic four-engine propliner, no logo, nothing graphic. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'juliane', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  amazon: W(0, 'amazon'),
  strapped: W(0, 'strapped'),
  christmas: W(1, 'christmas'),
  juliane: W(1, 'juliane'),
  seventeen: W(1, 'seventeen'),
  mother1: W(1, 'mother'),
  jungle2: W(2, 'jungle'),
  lightning: W(2, 'lightning'),
  struck: W(2, 'struck'),
  broke: W(2, 'broke'),
  sky: W(2, 'sky'),
  woke: W(3, 'woke'),
  alone3: W(3, 'alone'),
  collarbone: W(3, 'collarbone'),
  cut: W(3, 'cut'),
  mother4: W(4, 'mother'),
  nowhere: W(4, 'nowhere'),
  father: W(5, 'father'),
  water: W(5, 'water'),
  downstream: W(5, 'downstream'),
  waded: W(6, 'waded'),
  stream: W(6, 'stream'),
  day6: W(6, 'day'),
  survive: W(7, 'survive'),
  jungle7: W(7, 'jungle'),
  nine: W(8, 'nine'),
  shelter: W(8, 'shelter'),
  next: W(8, 'next'),
  workers: W(8, 'workers'),
  found: W(8, 'found', 1),
  only: W(9, 'only'),
  ninety: W(9, 'ninety'),
  biologist: W(10, 'biologist'),
  rainforest: W(10, 'rainforest'),
};
const SPOKEN_END = L(10).b;

const cutAt = (n) => L(n).a - 0.12;
const SHOTS = [
  {id: 'hook', start: 0},
  {id: 'cabin', start: cutAt(1)},
  {id: 'storm', start: cutAt(2)},
  {id: 'breakup', start: T.broke - 0.3},
  {id: 'woke', start: cutAt(3)},
  {id: 'mother', start: cutAt(4)},
  {id: 'father', start: cutAt(5)},
  {id: 'stream', start: cutAt(6)},
  {id: 'q', start: cutAt(7)},
  {id: 'shelter', start: cutAt(8)},
  {id: 'found', start: T.next - 0.3},
  {id: 'only', start: cutAt(9)},
  {id: 'end', start: cutAt(10)},
];
SHOTS.forEach((s, i) => (s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].start : TL.duration));
const SH = Object.fromEntries(SHOTS.map((s) => [s.id, s]));
const HOOK = ['SHE FELL 10,000 FEET', 'INTO THE AMAZON'];
// the day counter while she follows the stream
const dayAt = (t) => (t < SH.stream.start ? 1 : t < SH.q.start ? 1 + Math.floor(prog(t, SH.stream.start, SH.q.start, lin) * 7.99) : t < SH.shelter.start ? 8 : t < SH.found.start ? 9 : 10);
// after the break-up: how far the pieces have gone
const blastK = (t) => Math.min(Math.max(0, t - T.broke), 6);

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

  // ---------------------------------------------------------------- a four-engine propliner in three sections (nose +x)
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
      for (const zz of [1.1, 2.3]) {
        const e = new THREE.Group();
        e.add(solid(new THREE.CylinderGeometry(0.17, 0.15, 0.9, 14).rotateZ(Math.PI / 2), '#c9ccd4', 0.02));
        const hub = solid(new THREE.ConeGeometry(0.08, 0.2, 10).rotateZ(-Math.PI / 2), '#8a8f9a', 0.01);
        e.add(at(hub, 0.55, 0, 0));
        for (let b = 0; b < 4; b++) e.add(at(box(0.02, 0.62, 0.07, '#2b2d42', 0).rotateX((b * Math.PI) / 4), 0.5, 0, 0));
        mi.add(at(e, 0.25 - (zz - 1.1) * 0.35, -0.25, sd * zz));
      }
    }
    cap(mi, 1.2, -1);
    cap(mi, -1.4, 1);
    // tail: rear engines and the T-tail
    const [tail, ti] = sec(-3.2);
    tube(ti, -4.4, -1.4);
    const cone = solid(new THREE.ConeGeometry(0.5, 1.0, 24, 1, true).rotateZ(Math.PI / 2), '#f7f7f4', 0.03);
    cone.material.side = THREE.DoubleSide;
    ti.add(at(cone, -4.9, 0.05, 0));
    const fin = new THREE.Shape();
    fin.moveTo(0, 0);
    fin.lineTo(1.4, 0);
    fin.lineTo(0.7, 1.6);
    fin.lineTo(0.15, 1.6);
    fin.closePath();
    const finGeo = new THREE.ExtrudeGeometry(fin, {depth: 0.08, bevelEnabled: false});
    finGeo.translate(-5.0, 0.35, -0.04);
    ti.add(solid(finGeo, '#2f6b8a', 0.03));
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


  // ---------------------------------------------------------------- a row of three seats (Juliane's row)
  const seatRow = (parent) => {
    const r = new THREE.Group();
    for (const x of [-0.55, 0, 0.55]) {
      r.add(at(box(0.5, 0.65, 0.12, '#3f5fa8', 0.02), x, 0.85, -0.2));
      r.add(at(box(0.5, 0.14, 0.45, '#2f4f8a', 0.02), x, 0.45, 0.02));
      r.add(at(box(0.06, 0.38, 0.06, '#8a8f9a', 0.01), x, 0.19, 0.02));
    }
    r.add(at(box(1.7, 0.05, 0.05, '#8a8f9a', 0.01), 0, 0.05, 0.02));
    parent.add(r);
    return r;
  };

  // ===================================================================== the storm: the plane, black clouds, lightning, the falling row
  const sky = new THREE.Group();
  const K = {};
  {
    const g = sky;
    K.plane = makeDC9(g);
    K.clouds = puffs(g, 40, '#4a5068');
    K.clouds.forEach((c, i) => (c.ph = hsh(i, 1)));
    K.debris = pool(new THREE.BoxGeometry(0.12, 0.04, 0.1), toon('#c9ccd4'), 60, g);
    K.smoke = puffs(g, 18, '#3a3840');
    K.flash = glow('#e8f0ff', 14, 0);
    g.add(K.flash);
    K.bolt = cutout(g, 2.0, 7.0, (c, w, h) => {
      c.strokeStyle = '#ffffff';
      c.lineWidth = 26;
      c.shadowColor = '#bfe0ff';
      c.shadowBlur = 30;
      c.beginPath();
      const pts = [[0.55, 0], [0.4, 0.22], [0.6, 0.38], [0.35, 0.6], [0.55, 0.75], [0.45, 1]];
      pts.forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h)));
      c.stroke();
    }, {center: true});
    // the canopy far below, for the hook
    K.canopy = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), toon('#ffffff', {map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#2f5a2f';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) {
        c.fillStyle = ['#3f7a3a', '#25502a', '#4f8a42'][i % 3];
        c.beginPath();
        c.arc(hsh(i, 1) * w, hsh(i, 2) * h, 8 + hsh(i, 3) * 14, 0, Math.PI * 2);
        c.fill();
      }
    }, [40, 40])}));
    K.canopy.rotation.x = -Math.PI / 2;
    g.add(K.canopy);
    K.row = seatRow(g);
    K.jul = mkChar('juliane', K.row);
  }

  // ===================================================================== the cabin
  const cabin = new THREE.Group();
  const CB = {};
  {
    const g = cabin;
    ground(g, toon('#3a3f5a'), 30);
    g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 20), new THREE.MeshBasicMaterial({color: '#7a2f3a'})).rotateX(-Math.PI / 2), 0, 0.01, -5));
    CB.wins = [];
    for (const sd of [-1, 1]) {
      g.add(at(box(0.2, 3.2, 20, '#d8d4c8', 0.03), sd * 2.2, 1.6, -5));
      g.add(at(box(0.7, 0.5, 20, '#c9c4b8', 0.03), sd * 1.75, 2.45, -5));
      for (let i = 0; i < 9; i++) {
        const wnd = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.42), new THREE.MeshBasicMaterial({color: '#1a2030'}));
        wnd.rotation.y = -sd * Math.PI / 2;
        g.add(at(wnd, sd * 2.09, 1.55, 0.4 - i * 1.0));
        CB.wins.push(wnd);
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
    CB.jul = mkChar('juliane', g);
    CB.mom = mkChar('maria', g);
    const looks = ['tee', 'tourist', 'aud1', 'aud2', 'gran', 'suit', 'aud4', 'kid3', 'aud3', 'mom20', 'kid4', 'dad20'];
    CB.pax = CB.seats.slice(4, 18).map(([x, z], i) => {
      const kid = looks[i % looks.length].startsWith('kid');
      const ch = mkChar(looks[i % looks.length], g, kid ? 1.3 : 1.9);
      ch.x = x;
      ch.z = z - 0.15;
      ch.kid = kid;
      return ch;
    });
    CB.lights = [0, -3, -6].map((z) => {
      const l = glow('#fff2d0', 2.2, 0.35);
      g.add(at(l, 0, 2.7, z));
      return l;
    });
  }

  // ===================================================================== the jungle: the floor, the stream, the shelter
  const jungle = new THREE.Group();
  const JG = {};
  {
    const g = jungle;
    ground(g, toon('#3f6b3a'), 300);
    // the stream runs along +x (downstream), z in [-1.3, 1.3]
    JG.water = new THREE.Mesh(new THREE.PlaneGeometry(200, 2.6), toon('#ffffff', {map: canvasTex(256, 64, (c, w, h) => {
      c.fillStyle = '#5a8a9a';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(220,240,255,0.35)';
      c.lineWidth = 3;
      for (let i = 0; i < 16; i++) {
        const x = hsh(i, 1) * w, y = hsh(i, 2) * h;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 18, y);
        c.stroke();
      }
    }, [40, 1])}));
    JG.water.rotation.x = -Math.PI / 2;
    g.add(at(JG.water, 0, 0.03, 0));
    for (const z of [-1.4, 1.4]) g.add(at(box(200, 0.12, 0.3, '#6b5a3a', 0), 0, 0.04, z));
    const trunkG = new THREE.CylinderGeometry(0.18, 0.28, 7, 8);
    const leafG = new THREE.IcosahedronGeometry(1.6, 0);
    for (let i = 0; i < 120; i++) {
      const x = -40 + hsh(i, 1) * 90;
      // the camera side (+z) keeps a clear band so no trunk crosses the lens
      const z = hsh(i, 2) > 0.5 ? 8.5 + hsh(i, 3) * 14 : -(2.4 + hsh(i, 3) * 16);
      const s = 0.7 + hsh(i, 4) * 0.8;
      const tr = new THREE.Group();
      tr.add(at(solid(trunkG, '#5a4030', 0.03), 0, 3.5, 0));
      for (let k = 0; k < 3; k++) tr.add(at(solid(leafG, ['#2f6b35', '#3f7a3a', '#25502a'][(i + k) % 3], 0.04), (hsh(i, 5 + k) - 0.5) * 2, 6.6 + k * 0.5, (hsh(i, 8 + k) - 0.5) * 2));
      tr.scale.setScalar(s);
      g.add(at(tr, x, 0, z));
    }
    const fernG = new THREE.ConeGeometry(0.5, 0.7, 6);
    const ferns = pool(fernG, toon('#4f8a42'), 160, g);
    ferns.begin();
    for (let i = 0; i < 160; i++) {
      const z = hsh(i, 12) > 0.5 ? 7.5 + hsh(i, 13) * 6 : -(1.7 + hsh(i, 13) * 8);
      const fx = -40 + hsh(i, 11) * 90;
      if (z < 0 && fx > -23 && fx < -9) continue;
      ferns.push(fx, 0.3, z, 0, hsh(i, 14) * 3, 0, 0.8 + hsh(i, 15) * 0.8);
    }
    ferns.end();
    JG.rays = [0, 1, 2, 3].map((i) => {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 12), new THREE.MeshBasicMaterial({color: '#fff2c4', transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide}));
      r.rotation.z = 0.3;
      g.add(r);
      return r;
    });
    // the wreck: her row of seats on the forest floor, away from the water (x -20)
    JG.row = seatRow(g);
    JG.row.position.set(-20, 0, -4);
    JG.row.rotation.set(0, 0.5, 0.25);
    JG.jul = mkChar('juliane', g);
    JG.old = mkChar('julianeOld', g);
    JG.bubble = cutout(g, 1.6, 1.25, (c, w, h) => {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(w / 2, h * 0.42, w * 0.47, h * 0.38, 0, 0, Math.PI * 2);
      c.fill();
      ink(c, 10);
      for (const [x, y, r] of [[0.25, 0.86, 0.05], [0.16, 0.95, 0.03]]) {
        c.beginPath();
        c.arc(w * x, h * y, w * r, 0, Math.PI * 2);
        c.fillStyle = '#ffffff';
        c.fill();
        ink(c, 7);
      }
      // a wavy stream with an arrow downstream
      c.strokeStyle = '#3f8ab0';
      c.lineWidth = 26;
      c.beginPath();
      c.moveTo(w * 0.12, h * 0.48);
      c.bezierCurveTo(w * 0.3, h * 0.3, w * 0.45, h * 0.62, w * 0.62, h * 0.44);
      c.lineTo(w * 0.72, h * 0.4);
      c.stroke();
      c.fillStyle = '#3f8ab0';
      c.beginPath();
      c.moveTo(w * 0.86, h * 0.36);
      c.lineTo(w * 0.7, h * 0.26);
      c.lineTo(w * 0.72, h * 0.52);
      c.closePath();
      c.fill();
      ttext(c, 'FOLLOW THE WATER', w / 2, h * 0.66, 50, '#1d1b2e', 900, 0.6);
    }, {center: true});
    // the shelter by the river (x 30), a canoe, and the workers
    JG.hut = new THREE.Group();
    for (const [x, z] of [[-1.2, -0.9], [1.2, -0.9], [-1.2, 0.9], [1.2, 0.9]]) JG.hut.add(at(cyl(0.07, 0.07, 2.2, '#6b4a32', 8, 0.015), x, 1.1, z));
    const roof = solid(new THREE.ConeGeometry(2.2, 1.0, 4).rotateY(Math.PI / 4), '#c9a46a', 0.04);
    roof.scale.set(1.2, 1, 0.95);
    JG.hut.add(at(roof, 0, 2.6, 0));
    JG.hut.add(at(box(2.4, 0.12, 1.8, '#8a6a4a', 0.02), 0, 0.3, 0));
    g.add(at(JG.hut, 30, 0, -3.4));
    JG.canoe = new THREE.Group();
    JG.canoe.add(solid(new THREE.CapsuleGeometry(0.3, 2.6, 4, 12).rotateZ(Math.PI / 2).scale(1, 0.5, 1), '#7a4a2a', 0.03));
    g.add(JG.canoe);
    JG.workers = ['worker', 'cowboy', 'tee'].map((lk) => mkChar(lk, g));
  }

  const SETS_G = [sky, cabin, jungle];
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
  const strikeK = (t) => (t > T.lightning && t < T.lightning + 0.5 ? Math.exp(-(t - T.lightning) * 6) : 0) + (t > T.struck + 0.1 && t < T.struck + 0.5 ? 0.6 * Math.exp(-(t - T.struck - 0.1) * 8) : 0);

  const skyUpd = (t, mode) => {
    const sk = strikeK(t);
    lights(lerpCol('#1d2238', '#8a96c0', sk), 220, '#a8b0d0', '#2a2a3a', 0.9 + sk, '#c8d0f0', 1.0 + sk);
    const P1 = K.plane;
    P1.reset();
    P1.gear.visible = false;
    const hook = mode === 'hook';
    P1.g.visible = !hook;
    K.row.visible = hook;
    K.canopy.visible = hook;
    K.canopy.position.y = lerp(-80, -30, prog(t, 0, SH.hook.end, lin));
    P1.g.position.set(0, Math.sin(t * 2.3) * 0.08, 0);
    P1.g.rotation.set(0.03 * Math.sin(t * 3.1), 0, 0.02 * Math.sin(t * 2.7));
    const ks = blastK(t);
    if (mode === 'breakup') {
      P1.front.position.set(2.6 + ks * 0.9, -ks * ks * 0.25, ks * 0.3);
      P1.front.rotation.set(ks * 0.2, 0, -ks * 0.35);
      P1.mid.position.set(-0.1, -ks * ks * 0.3, -ks * 0.4);
      P1.mid.rotation.set(-ks * 0.25, ks * 0.1, ks * 0.15);
      P1.tail.position.set(-3.2 - ks * 0.8, -ks * ks * 0.22, ks * 0.2);
      P1.tail.rotation.set(0, 0, ks * 0.45);
    }
    K.clouds.forEach((c, i) => {
      const y = hook ? (frac(c.ph + t * 0.45) - 0.5) * 40 : (hsh(i, 4) - 0.5) * 10;
      c.position.set((hsh(i, 2) - 0.5) * 50 + (hook ? 0 : -((t * 3 + hsh(i, 6) * 50) % 50) + 25), y, -8 - hsh(i, 3) * 20);
      c.scale.setScalar(7 + hsh(i, 5) * 8);
      c.material.opacity = hook ? 0.45 : 0.75;
      c.material.color.set(lerpCol('#3a3f58', '#c8d0f0', sk));
      c.visible = true;
    });
    K.bolt.show(1.2, 3.6, -0.5, mode === 'storm' && sk > 0.05 ? 1.2 : 0, 0.1);
    const age = t - T.broke;
    K.flash.position.set(-0.6, 0, 0.5);
    K.flash.material.opacity = (mode === 'breakup' && age > 0 ? Math.max(0, 1 - age / 0.5) : 0) + (mode === 'storm' ? sk * 0.8 : 0);
    K.flash.scale.setScalar(6 + Math.max(0, age) * 12);
    K.debris.begin();
    if (mode === 'breakup' && age > 0) {
      for (let i = 0; i < 60; i++) {
        const a = hsh(i, 1) * Math.PI * 2, b = (hsh(i, 2) - 0.5) * 2;
        const sp = 1.5 + hsh(i, 3) * 2.5;
        K.debris.push(-0.6 + Math.cos(a) * sp * age, Math.sin(a) * sp * age * 0.6 - age * age * 0.8, b * sp * age, age * 7 + i, age * 5, 0);
      }
    }
    K.debris.end();
    K.smoke.forEach((s, i) => {
      const a2 = age - (i % 6) * 0.1;
      const src = P1.secs[i % 3].position;
      s.visible = mode === 'breakup' && a2 > 0;
      s.position.set(src.x - a2 * 0.5, src.y + a2 * 0.8, src.z);
      s.scale.setScalar(0.6 + Math.min(a2, 3) * 0.8);
      s.material.opacity = Math.max(0, 1 - a2 / 3) * 0.7;
    });
    // the hook: her row of seats falling, Juliane strapped in
    K.row.position.set(0, 0, 0);
    K.row.rotation.set(0.15 * Math.sin(t * 1.1), 0, 0.18 * Math.sin(t * 0.9));
    stand(K.jul, 0, -0.42, 0.08);
    K.jul.shadow.visible = false;
    K.jul.draw({expr: 'shock', armL: [150 + 10 * Math.sin(t * 13), 170], armR: [150 + 10 * Math.sin(t * 11), 170], tilt: 8 * Math.sin(t * 5)});
  };

  const cabinUpd = (t, mode) => {
    const sk = strikeK(t);
    lights('#1a1c28', 0, '#fff4e4', '#4a4a5a', 1.05, '#fff4e4', 1.0);
    const bump = t > T.mother1 - 0.4 ? 0.04 : 0.015;
    cabin.position.set(0, bump * Math.sin(t * 17) * Math.sin(t * 3.3), 0);
    CB.wins.forEach((w, i) => w.material.color.set(frac(t * 0.7 + i * 0.13) < 0.05 ? '#c8d8ff' : '#1a2030'));
    CB.lights.forEach((l) => (l.material.opacity = 0.35));
    stand(CB.jul, 1.5, -0.42, -0.15);
    stand(CB.mom, 0.95, -0.42, -0.15);
    const nervous = t > T.mother1 - 0.4;
    CB.jul.draw({expr: nervous ? 'worried' : 'grin', armL: [20, 10], armR: [20, 10], lookX: nervous ? 0.7 : -0.5, blink: blink(t, 0.4)});
    CB.mom.draw({expr: nervous ? 'worried' : 'grin', armL: [20, 10], armR: [60, 140], lookX: 0.5, talk: !nervous ? 0.4 + 0.4 * Math.sin(t * 14) : 0, blink: blink(t, 1.2)});
    CB.pax.forEach((ch, i) => {
      stand(ch, ch.x, -0.42 * (ch.kid ? 0.7 : 1), ch.z);
      ch.draw({expr: nervous ? (i % 2 ? 'worried' : 'neutral') : 'neutral', armL: [20, 10], armR: [20, 10], lookX: -ch.x * 0.3, blink: blink(t, i * 0.7)});
    });
    void sk;
  };

  const jungleUpd = (t, mode) => {
    const dusk = mode === 'q' ? 1 : 0;
    lights(lerpCol('#5a8a5a', '#2a3a4a', dusk), 70, lerpCol('#fff8e0', '#9aa8c8', dusk), '#2a3a20', 1.15 - dusk * 0.3, '#fff2d0', 1.3 - dusk * 0.5);
    JG.rays.forEach((r, i) => {
      r.position.set(-24 + i * 1.6 + (mode === 'stream' || mode === 'q' ? (t - SH.stream.start) * 3 : 0) + (mode === 'shelter' || mode === 'found' ? 50 : 0), 5, -2 - i);
      r.material.opacity = 0.08 * (1 - dusk);
    });
    JG.old.place(0, 0, 0, false);
    JG.bubble.show(0, 0, 0, 0);
    JG.workers.forEach((ch) => ch.place(0, 0, 0, false));
    JG.canoe.visible = false;
    const J = JG.jul;
    if (mode === 'woke') {
      const sit = t > T.collarbone - 0.3;
      if (!sit) lieSide(J, -17.6, 0.32, -2.8, 0.95);
      else stand(J, -18.6, 0, -2.9);
      J.draw({expr: sit ? 'sad' : 'closed', tear: sit, armL: sit ? [60, 120] : [20, 10], armR: [20, 10], lookX: 0.3, blink: blink(t, 0.5)});
    } else if (mode === 'mother') {
      stand(J, -17.6, 0, -2.2);
      J.draw({expr: 'worried', tear: true, armL: [130, 150], armR: [20, 10], talk: 0.5 + 0.5 * Math.sin(t * 9), lookX: Math.sin(t * 1.5), blink: blink(t, 0.5)});
    } else if (mode === 'father') {
      stand(J, -12.0, 0, -2.0);
      J.draw({expr: 'think', armL: [20, 10], armR: [100, 120], lookX: 0.6, lookY: -0.3, blink: blink(t, 0.5)});
      JG.bubble.show(-11.2, 3.1, -2.0, pop(t, T.father - 0.1, 0.35));
    } else if (mode === 'stream' || mode === 'q') {
      const x = mode === 'stream' ? lerp(-6, 6, prog(t, SH.stream.start, SH.stream.end, lin)) : 7;
      stand(J, x, mode === 'q' ? -0.35 : -0.3, 0.2);
      J.draw({expr: mode === 'q' ? 'sad' : 'serious', sweat: true, armL: [40, 30], armR: [40, 30], walk: mode === 'stream' ? t * 7 : null, lookX: 0.6, blink: blink(t, 0.5)});
    } else if (mode === 'shelter' || mode === 'found') {
      stand(J, 30.3, 0.36, -3.3);
      const saved = mode === 'found' && t > T.found - 0.2;
      J.draw({expr: saved ? 'grin' : 'closed', tear: saved, armL: saved ? [120, 150] : [20, 10], armR: [20, 10], lookX: 0.6, blink: blink(t, 0.5)});
      if (mode === 'found') {
        const k = prog(t, SH.found.start, T.found, easeOutCubic);
        JG.canoe.visible = true;
        JG.canoe.position.set(lerp(22, 29.5, k), 0.08, 0.1);
        JG.workers.forEach((ch, i) => {
          const arrived = k >= 1;
          stand(ch, arrived ? 31.3 + i * 0.8 : JG.canoe.position.x - 0.9 + i * 0.9, arrived ? 0 : 0.0, arrived ? -1.6 + (i % 2) * 0.4 : 0.1);
          ch.draw({expr: arrived ? 'shock' : 'neutral', armL: arrived ? [80, 150] : [60, 140], armR: arrived ? [80, 150] : [60, 140], lookX: -0.6, blink: blink(t, i)});
        });
      }
    } else if (mode === 'only') {
      J.place(0, 0, 0, false);
      JG.canoe.visible = true;
      const x = lerp(32, 40, prog(t, SH.only.start, SH.only.end, lin));
      JG.canoe.position.set(x, 0.08, 0.1);
      stand(J, x, 0.0, 0.1);
      J.draw({expr: 'sad', armL: [20, 10], armR: [20, 10], lookX: 0.3, blink: blink(t, 0.5)});
      JG.workers.forEach((ch, i) => {
        stand(ch, x - 1.0 + i * (i === 2 ? 1.1 : 0.7) - (i === 1 ? 0.0 : 0), 0, 0.1, i !== 1);
        ch.draw({expr: 'neutral', armL: [60, 140], armR: [60, 140], lookX: 0.4, blink: blink(t, i)});
      });
    } else if (mode === 'end') {
      J.place(0, 0, 0, false);
      stand(JG.old, 30.0, 0.36, -3.0);
      JG.old.draw({expr: 'grin', armL: [20, 10], armR: [90, 120], propR: 'book', lookX: 0.5, blink: blink(t, 0.5)});
    }
  };

  const SETS = {
    hook: {g: sky, upd: (t) => skyUpd(t, 'hook'), cam: camPath([
      [0, 0.4, 1.4, 4.2, 0.0, 0.8, 0.0, 50],
      [SH.hook.end, 0.2, 1.2, 3.6, 0.0, 0.8, 0.0, 48],
    ])},
    cabin: {g: cabin, upd: (t) => cabinUpd(t, 'cabin'), cam: camPath([
      [SH.cabin.start, 0.2, 2.1, 3.0, 1.2, 1.0, -0.3, 52],
      [T.mother1 - 0.3, 0.4, 1.8, 1.9, 1.2, 1.05, -0.2, 46],
      [SH.cabin.end, 0.4, 1.75, 1.7, 1.25, 1.05, -0.2, 44],
    ])},
    storm: {g: sky, upd: (t) => skyUpd(t, 'storm'), cam: camPath([
      [SH.storm.start, -9.0, 2.5, 11.0, 0.0, 0.5, 0.0, 50],
      [SH.storm.end, 3.0, 2.0, 11.0, 0.0, 0.5, 0.0, 48],
    ])},
    breakup: {g: sky, upd: (t) => skyUpd(t, 'breakup'), cam: camPath([
      [SH.breakup.start, 3.0, 2.0, 11.0, 0.0, 0.3, 0.0, 48],
      [SH.breakup.end, 1.5, 1.0, 14.0, -0.5, -1.2, 0.0, 52],
    ])},
    woke: {g: jungle, upd: (t) => jungleUpd(t, 'woke'), cam: camPath([
      [SH.woke.start, -16.8, 1.9, 0.6, -18.2, 0.5, -3.0, 46],
      [SH.woke.end, -16.9, 1.9, 0.6, -18.8, 0.9, -3.0, 46],
    ])},
    mother: {g: jungle, upd: (t) => jungleUpd(t, 'mother'), cam: camPath([
      [SH.mother.start, -15.0, 3.0, 4.5, -17.6, 1.2, -2.2, 50],
      [SH.mother.end, -14.0, 5.0, 6.5, -17.6, 1.0, -2.2, 50],
    ])},
    father: {g: jungle, upd: (t) => jungleUpd(t, 'father'), cam: camPath([
      [SH.father.start, -10.0, 2.0, 3.6, -11.6, 1.8, -2.0, 50],
      [SH.father.end, -10.4, 2.2, 3.2, -11.5, 2.0, -2.0, 48],
    ])},
    stream: {g: jungle, upd: (t) => jungleUpd(t, 'stream'), cam: (t) => {
      const x = lerp(-6, 6, prog(t, SH.stream.start, SH.stream.end, lin));
      return [t, x + 2.6, 1.6, 4.2, x, 1.0, 0.0, 50];
    }},
    q: {g: jungle, upd: (t) => jungleUpd(t, 'q'), cam: camPath([
      [SH.q.start, 8.6, 1.6, 2.6, 7.0, 1.3, 0.2, 44],
      [SH.q.end, 8.0, 1.55, 1.9, 7.0, 1.35, 0.2, 38],
    ])},
    shelter: {g: jungle, upd: (t) => jungleUpd(t, 'shelter'), cam: camPath([
      [SH.shelter.start, 26.0, 2.6, 5.0, 30.0, 1.4, -3.0, 50],
      [SH.shelter.end, 27.5, 2.2, 3.6, 30.2, 1.3, -3.1, 48],
    ])},
    found: {g: jungle, upd: (t) => jungleUpd(t, 'found'), cam: camPath([
      [SH.found.start, 27.0, 2.4, 5.5, 29.0, 1.2, -1.5, 50],
      [SH.found.end, 28.0, 2.2, 5.0, 30.5, 1.2, -2.2, 48],
    ])},
    only: {g: jungle, upd: (t) => jungleUpd(t, 'only'), cam: camPath([
      [SH.only.start, 30.0, 3.0, 6.0, 33.0, 0.8, 0.0, 50],
      [SH.only.end, 31.5, 4.5, 7.2, 37.0, 0.5, 0.0, 52],
    ])},
    end: {g: jungle, upd: (t) => jungleUpd(t, 'end'), cam: camPath([
      [SH.end.start, 29.5, 1.9, 0.8, 30.0, 1.6, -3.0, 46],
      [TL.duration, 29.2, 2.8, 4.6, 30.0, 1.6, -3.0, 50],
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
    [SH.cabin.start + 0.15, T.mother1 - 0.3, 'LANSA Flight 508', 'Christmas Eve, 1971'],
  ];
  const LBL = [
    [2.0, SH.hook.end, 'STILL IN HER SEAT'],
    [T.juliane, SH.cabin.end, 'JULIANE KOEPCKE, 17'],
    [T.lightning, SH.storm.end, 'LIGHTNING'],
    [T.collarbone, SH.woke.end, 'BROKEN COLLARBONE'],
    [T.cut, SH.woke.end, 'DEEP CUT ON HER ARM'],
    [T.nowhere, SH.mother.end, 'ALONE'],
    [T.water, SH.father.end, "DAD'S ADVICE"],
    [SH.stream.start + 0.2, SH.shelter.start + 1.3, (t) => `DAY ${dayAt(t)}`],
    [T.found, SH.found.end, 'FOUND'],
    [T.only, SH.only.end, '1 SURVIVOR OF 92'],
    [T.biologist, TL.duration + 1, 'NOW A BIOLOGIST'],
  ];
  const hookEl = document.createElement('div');
  hookEl.className = 'cover';
  hookEl.innerHTML = `<div class="l1" style="font-size:84px">${HOOK[0]}</div><div class="l2" style="font-size:104px">${HOOK[1]}</div>`;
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
    flash.style.opacity = 0.5 * strikeK(t) * (t < SH.breakup.start ? 1 : 0) + 0.4 * Math.exp(-Math.max(0, t - T.broke) * 5) * (t >= T.broke && t < SH.woke.start ? 1 : 0) + 0.3 * Math.exp(-Math.max(0, t - T.found) * 4) * (t >= T.found && t < SH.only.start ? 1 : 0);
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