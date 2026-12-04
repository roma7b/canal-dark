import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import {at, ball, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';

// Vasili Arkhipov, October 1962: depth charges over submarine B-59, the captain orders the
// nuclear torpedo ready, two officers say yes and the third says no. Short format (hook < 2 s,
// title at frame 0). Generic cartoons, no flags or emblems. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'arkhipov', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  officers0: W(0, 'officers'),
  voted0: W(0, 'voted'),
  fire0: W(0, 'fire'),
  third0: W(0, 'third'),
  no0: W(0, 'no'),
  october: W(1, 'october'),
  cuban: W(1, 'cuban'),
  soviet: W(1, 'soviet'),
  hiding: W(1, 'hiding'),
  american: W(2, 'american'),
  found: W(2, 'found'),
  dropping: W(2, 'dropping'),
  force: W(2, 'force'),
  inside: W(3, 'inside'),
  hot: W(3, 'hot'),
  air: W(3, 'air'),
  contact: W(3, 'contact'),
  moscow: W(3, 'moscow'),
  captain4: W(4, 'captain'),
  war: W(4, 'war'),
  ordered: W(4, 'ordered'),
  torpedo4: W(4, 'torpedo'),
  ready: W(4, 'ready'),
  firing: W(5, 'firing'),
  three5: W(5, 'three'),
  agree: W(5, 'agree'),
  yes1: W(5, 'yes'),
  political: W(5, 'political'),
  yes2: W(5, 'yes', 1),
  third6: W(6, 'third'),
  vasili: W(7, 'vasili'),
  no7: W(7, 'no'),
  argued: W(7, 'argued'),
  backed: W(7, 'backed'),
  submarine7: W(7, 'submarine'),
  surfaced: W(7, 'surfaced'),
  world: W(8, 'world'),
  forty: W(8, 'forty'),
};

const cutAt = (n) => L(n).a - 0.12;
const SHOTS = [
  {id: 'hook', start: 0},
  {id: 'intro', start: cutAt(1)},
  {id: 'sub', start: T.soviet - 0.3},
  {id: 'ships', start: cutAt(2)},
  {id: 'charges', start: T.dropping - 0.3},
  {id: 'inside', start: cutAt(3)},
  {id: 'captain', start: cutAt(4)},
  {id: 'torpedo', start: T.ordered - 0.3},
  {id: 'vote', start: cutAt(5)},
  {id: 'q', start: cutAt(6)},
  {id: 'no', start: cutAt(7)},
  {id: 'surface', start: T.submarine7 - 0.3},
  {id: 'end', start: cutAt(8)},
];
SHOTS.forEach((s, i) => (s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].start : TL.duration));
const SH = Object.fromEntries(SHOTS.map((s) => [s.id, s]));
const HOOK = ['THE VOTE THAT', 'SAVED THE WORLD'];

// depth charges: when each one goes off (they keep coming through the inside shots)
const BOOMS = [];
for (let i = 0; i < 18; i++) BOOMS.push(T.dropping + 0.5 + i * 0.72 + (i % 3) * 0.13);
const lastBoom = (t) => {
  let b = -9;
  for (const x of BOOMS) if (x <= t) b = x;
  return b;
};
const shakeK = (t) => (t < SH.vote.start ? Math.exp(-(t - lastBoom(t)) * 5) : 0);
const subY = (t) => (t < SH.surface.start ? -9 : lerp(-9, -0.35, prog(t, SH.surface.start, T.surfaced + 0.6, easeInOutCubic)));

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


  const card = (parent, txt, col) =>
    cutout(parent, 0.9, 0.55, (c, w, h) => {
      c.fillStyle = col;
      c.beginPath();
      c.roundRect(8, 8, w - 16, h - 16, 18);
      c.fill();
      ink(c, 10);
      ttext(c, txt, w / 2, h / 2 + 4, 120, '#ffffff');
    }, {center: true});

  // ===================================================================== the sea: surface, destroyers, the submarine below
  const sea = new THREE.Group();
  const SE = {};
  {
    const g = sea;
    SE.top = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), toon('#ffffff', {map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#1d3a5a';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(200,220,255,0.25)';
      c.lineWidth = 3;
      for (let i = 0; i < 40; i++) {
        const x = hsh(i, 1) * w, y = hsh(i, 2) * h;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 24, y);
        c.stroke();
      }
    }, [40, 40])}));
    SE.top.rotation.x = -Math.PI / 2;
    g.add(SE.top);
    SE.under = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({color: '#7fb8d8', side: THREE.BackSide, transparent: true, opacity: 0.9}));
    SE.under.rotation.x = -Math.PI / 2;
    g.add(SE.under);
    SE.floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), toon('#0c1e30'));
    SE.floor.rotation.x = -Math.PI / 2;
    SE.floor.position.y = -30;
    g.add(SE.floor);
    // the submarine: a long dark hull and a sail, bow at +x
    SE.sub = new THREE.Group();
    const hull = solid(new THREE.CapsuleGeometry(0.85, 10, 8, 20).rotateZ(Math.PI / 2), '#2b2f36', 0.05);
    SE.sub.add(hull);
    const sail = solid(new THREE.BoxGeometry(2.2, 1.4, 0.7), '#2b2f36', 0.04);
    SE.sub.add(at(sail, 1.2, 1.2, 0));
    SE.sub.add(at(box(0.08, 1.0, 0.08, '#5a5f6a', 0.01), 1.6, 2.3, 0));
    SE.sub.add(at(box(1.6, 0.06, 2.0, '#2b2f36', 0.02), -5.2, 0, 0));
    SE.sub.add(at(box(1.0, 1.4, 0.06, '#2b2f36', 0.02), -5.6, 0, 0));
    const num = sign(1.0, 0.45, 200, 90, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      ttext(c, 'B-59', w / 2, h / 2 + 3, 70, '#e8e4d8');
    });
    num.mesh.material.transparent = true;
    SE.sub.add(at(num.mesh, 1.2, 1.25, 0.36));
    SE.sub.arkh = mkChar('arkhipov', SE.sub, 1.9 * 0.35);
    g.add(SE.sub);
    // destroyers: grey hulls with a bridge and a funnel, hulls poke below the surface
    const ship = () => {
      const s = new THREE.Group();
      const hs = new THREE.Shape();
      hs.moveTo(-7, 0.9);
      hs.lineTo(7.5, 0.9);
      hs.lineTo(6.5, -0.7);
      hs.lineTo(-6.5, -0.7);
      hs.closePath();
      const hg = new THREE.ExtrudeGeometry(hs, {depth: 1.6, bevelEnabled: false});
      hg.translate(0, 0, -0.8);
      s.add(solid(hg, '#8a929c', 0.05));
      s.add(at(box(2.4, 1.4, 1.2, '#a8b0ba', 0.04), 2.0, 1.6, 0));
      s.add(at(box(1.2, 0.6, 1.0, '#a8b0ba', 0.03), 2.4, 2.6, 0));
      s.add(at(cyl(0.35, 0.4, 1.3, '#6a727c', 12, 0.03), -0.6, 1.6, 0));
      s.add(at(box(0.1, 2.0, 0.1, '#5a5f6a', 0.01), 1.6, 3.6, 0));
      s.add(at(box(1.0, 0.5, 0.8, '#a8b0ba', 0.03), -4.0, 1.15, 0));
      g.add(s);
      return s;
    };
    SE.ships = [ship(), ship(), ship()];
    SE.charges = pool(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 10), toon('#3a3d44'), 20, g);
    SE.blasts = BOOMS.map(() => {
      const b = glow('#fff2c4', 6, 0);
      g.add(b);
      return b;
    });
    SE.bubbles = pool(new THREE.SphereGeometry(0.12, 6, 4), new THREE.MeshBasicMaterial({color: '#cfe8f8', transparent: true, opacity: 0.7}), 300, g);
    SE.rays = Array.from({length: 6}, (_, i) => {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(3, 40), new THREE.MeshBasicMaterial({color: '#bfe0f0', transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide}));
      r.position.set(-20 + i * 9, -14, -6 + (i % 2) * 4);
      r.rotation.z = 0.25;
      g.add(r);
      return r;
    });
  }

  // ===================================================================== inside: the control room, red light, the torpedo room
  const room = new THREE.Group();
  const RM = {};
  {
    const g = room;
    ground(g, toon('#3a3d40'), 40);
    const wall = toon('#ffffff', {map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#6b7068';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.18)';
      for (let y = 0; y < h; y += 64) c.fillRect(0, y, w, 4);
      for (let x = 0; x < w; x += 64) for (let y = 16; y < h; y += 64) {
        c.beginPath();
        c.arc(x + 8, y, 4, 0, Math.PI * 2);
        c.fill();
      }
    }, [6, 2])});
    g.add(at(solid(new THREE.BoxGeometry(24, 4, 0.3), wall, 0.03), 4, 2, -2.2));
    g.add(at(box(24, 0.3, 6, '#4a4f48', 0.02), 4, 3.3, 0.5));
    // pipes along the ceiling and the back wall
    for (const [y, z, r, col] of [[3.0, -1.8, 0.12, '#8a8f9a'], [2.8, -1.5, 0.08, '#c0392b'], [3.05, -1.2, 0.1, '#8a8f9a'], [2.6, -1.95, 0.07, '#e8c75a']]) g.add(at(cyl(r, r, 24, col, 10, 0.015).rotateZ(Math.PI / 2), 4, y, z));
    // gauges and valves on the back wall
    RM.gauges = [];
    for (let i = 0; i < 7; i++) {
      const gg = cutout(g, 0.42, 0.42, (c, w, h) => {
        c.fillStyle = '#f4ecd8';
        c.beginPath();
        c.arc(w / 2, h / 2, w * 0.44, 0, Math.PI * 2);
        c.fill();
        ink(c, 9);
        c.strokeStyle = '#c0392b';
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(w / 2, h / 2);
        c.lineTo(w * 0.8, h * 0.3);
        c.stroke();
      }, {center: true, flat: true});
      gg.show(-3.5 + i * 1.15, 1.9 + (i % 2) * 0.55, -2.03, 1);
      RM.gauges.push(gg);
    }
    for (const x of [-2.6, 2.4]) {
      g.add(at(box(1.3, 1.0, 0.5, '#4a5a52', 0.03), x, 0.5, -1.8));
      g.add(at(box(0.9, 0.35, 0.05, '#2b3530', 0.01), x, 0.85, -1.53));
    }
    // the periscope column
    g.add(at(cyl(0.16, 0.16, 3.3, '#8a8f9a', 14, 0.02), -2.0, 1.65, -0.9));
    g.add(at(box(0.5, 0.3, 0.3, '#5a5f6a', 0.02), -2.0, 1.6, -0.75));
    RM.red = [];
    for (const x of [-3, 0, 3, 9]) {
      const l = glow('#ff3b2f', 1.4, 0.8);
      g.add(at(l, x, 3.05, -0.4));
      RM.red.push(l);
    }
    RM.therm = cutout(g, 0.5, 1.3, (c, w, h) => {
      c.fillStyle = '#f4ecd8';
      c.beginPath();
      c.roundRect(10, 10, w - 20, h - 20, 20);
      c.fill();
      ink(c, 8);
      c.fillStyle = '#c0392b';
      c.fillRect(w / 2 - 10, h * 0.12, 20, h * 0.66);
      c.beginPath();
      c.arc(w / 2, h * 0.82, 24, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 4;
      for (let y = h * 0.15; y < h * 0.75; y += 30) {
        c.beginPath();
        c.moveTo(w / 2 + 16, y);
        c.lineTo(w / 2 + 34, y);
        c.stroke();
      }
    }, {center: true, flat: true});
    RM.therm.show(4.2, 2.0, -2.03, 1);
    RM.cap = mkChar('savitsky', g);
    RM.pol = mkChar('maslen', g);
    RM.ark = mkChar('arkhipov', g);
    RM.sailors = ['sailor1', 'sailor2', 'sailor1'].map((lk) => mkChar(lk, g));
    RM.cards = [card(g, 'YES', '#2f7a4f'), card(g, 'YES', '#2f7a4f'), card(g, 'NO', '#c0392b')];
    RM.radio = cutout(g, 1.5, 0.7, (c, w, h) => {
      c.fillStyle = '#fbf3df';
      c.beginPath();
      c.roundRect(8, 8, w - 16, h - 16, 14);
      c.fill();
      ink(c, 8);
      ttext(c, 'MOSCOW: NO SIGNAL', w / 2, h / 2 + 3, 60, '#c0392b');
    }, {center: true});
    // the torpedo room, further along the hull (+x)
    for (const z of [-1.2]) g.add(at(cyl(0.42, 0.42, 3, '#8a8f9a', 18, 0.03).rotateZ(Math.PI / 2), 11.5, 1.0, z));
    for (const z of [-1.2]) {
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.34, 18), new THREE.MeshBasicMaterial({color: '#1d1b2e'}));
      d.rotation.y = -Math.PI / 2;
      g.add(at(d, 9.99, 1.0, z));
    }
    RM.torp = new THREE.Group();
    RM.torp.add(solid(new THREE.CapsuleGeometry(0.3, 2.4, 6, 16).rotateZ(Math.PI / 2), '#5a6052', 0.03));
    RM.torp.add(at(cyl(0.31, 0.31, 0.3, '#e8c75a', 16, 0.01).rotateZ(Math.PI / 2), 0.6, 0, 0));
    RM.torp.add(at(cyl(0.31, 0.31, 0.12, '#1d1b2e', 16, 0.01).rotateZ(Math.PI / 2), 0.6, 0, 0));
    g.add(RM.torp);
    RM.loader = mkChar('sailor2', g);
  }

  const SETS_G = [sea, room];
  for (const grp of SETS_G) scene.add(grp);

  // ------------------------------------------------------------------- per-shot updates
  const seaUpd = (t, mode) => {
    const below = mode === 'sub' || mode === 'charges';
    if (below) {
      scene.background = new THREE.Color('#0f2c48');
      scene.fog = new THREE.Fog('#0f2c48', 8, 55);
      hemi.color.set('#9fd0f0');
      hemi.groundColor.set('#0c1e30');
      hemi.intensity = 1.0;
      sun.color.set('#bfe6ff');
      sun.intensity = 0.9;
    } else {
      scene.background = new THREE.Color(mode === 'end' ? '#e8b48a' : '#b8c8dc');
      scene.fog = new THREE.Fog(mode === 'end' ? '#e8b48a' : '#b8c8dc', 50, 220);
      hemi.color.set('#ffffff');
      hemi.groundColor.set('#3a4a5a');
      hemi.intensity = 1.2;
      sun.color.set(mode === 'end' ? '#ffd8b0' : '#ffffff');
      sun.intensity = 1.4;
    }
    sun.position.set(4, 10, 6);
    warm.intensity = 0;
    SE.top.visible = !below;
    SE.under.visible = below;
    SE.floor.visible = below;
    SE.rays.forEach((r) => (r.visible = below));
    SE.sub.position.set(0, subY(t), 0);
    SE.sub.visible = below || t > SH.surface.start;
    const sk = shakeK(t) * (below ? 1 : 0);
    SE.sub.rotation.set(0.04 * sk * Math.sin(t * 50), 0, 0.03 * sk * Math.sin(t * 43));
    SE.sub.arkh.place(1.0, 1.9, 0.0, mode === 'end');
    SE.sub.arkh.draw({expr: 'grin', armL: [30, 20], armR: [30, 20], lookX: 0.4, blink: blink(t, 0.6)});
    SE.sub.arkh.shadow.visible = false;
    const ring = mode === 'surface' || mode === 'end';
    SE.ships.forEach((s, i) => {
      const a = i * 2.1 + t * 0.05;
      if (ring) s.position.set(Math.cos(a) * 26, 0, Math.sin(a) * 22 - 12);
      else s.position.set(-10 + i * 12 + t * 0.4, 0, -6 + i * 5);
      s.rotation.y = ring ? -a - Math.PI / 2 : 0.15 * (i - 1);
    });
    // depth charges: dropped off the sterns, sink, burst near the hull
    SE.charges.begin();
    BOOMS.forEach((tb, i) => {
      const t0 = tb - 1.6;
      const k = (t - t0) / 1.6;
      if (k > 0 && k < 1 && (below || mode === 'ships')) {
        const sx = SE.ships[i % 3].position.x - 6;
        SE.charges.push(lerp(sx, (hsh(i, 1) - 0.5) * 10, k), lerp(0.6, -7.5 + hsh(i, 2) * 2, k), lerp(SE.ships[i % 3].position.z, (hsh(i, 3) - 0.5) * 6, k), k * 6, 0, k * 4);
      }
    });
    SE.charges.end();
    SE.blasts.forEach((b, i) => {
      const age = t - BOOMS[i];
      b.visible = below && age > 0 && age < 0.8;
      b.position.set((hsh(i, 1) - 0.5) * 10, -7.5 + hsh(i, 2) * 2, (hsh(i, 3) - 0.5) * 6);
      b.scale.setScalar(3 + age * 12);
      b.material.opacity = Math.max(0, 1 - age / 0.8);
    });
    SE.bubbles.begin();
    if (below || mode === 'surface') {
      for (let i = 0; i < 300; i++) {
        const src = mode === 'surface' ? -1 : i % BOOMS.length;
        const age = mode === 'surface' ? frac(hsh(i, 5) + t * 0.6) * 2 : t - BOOMS[src];
        if (age < 0 || age > 2.5) continue;
        const bx = mode === 'surface' ? (hsh(i, 1) - 0.5) * 12 : (hsh(src, 1) - 0.5) * 10 + (hsh(i, 6) - 0.5) * 2;
        const by = mode === 'surface' ? 0.1 + age * 0.4 : -7.5 + hsh(src, 2) * 2 + age * 3;
        SE.bubbles.push(bx, by, (mode === 'surface' ? (hsh(i, 2) - 0.5) * 3 : (hsh(src, 3) - 0.5) * 6 + (hsh(i, 7) - 0.5) * 2), 0, 0, 0, 0.6 + hsh(i, 4));
      }
    }
    SE.bubbles.end();
  };

  const roomUpd = (t, mode) => {
    const sk = shakeK(t);
    scene.background = new THREE.Color('#1a1416');
    scene.fog = null;
    hemi.color.set('#ffb0a0');
    hemi.groundColor.set('#3a2a2a');
    hemi.intensity = 0.95 - 0.3 * sk;
    sun.color.set('#ffcfc0');
    sun.intensity = 0.9;
    sun.position.set(1, 5, 6);
    warm.position.set(0, 2.6, 0.6);
    warm.color.set('#ff4a3a');
    warm.distance = 9;
    warm.intensity = 3 + 2 * Math.sin(t * 9) * 0.3 + 4 * sk;
    RM.red.forEach((l, i) => (l.material.opacity = 0.5 + 0.4 * Math.abs(Math.sin(t * 5 + i))));
    const vote = mode === 'vote' || mode === 'q' || mode === 'no' || mode === 'hook';
    // the three officers around the periscope
    RM.cap.place(-1.0, 0, -0.3);
    RM.pol.place(0.0, 0, -0.1);
    RM.ark.place(1.0, 0, -0.3);
    const hot = !vote || t > T.inside;
    let cs = {expr: 'angry', sweat: hot, armL: [20, 10], armR: [20, 10], lookX: 0.5, blink: blink(t, 0.6)};
    if (mode === 'captain' || mode === 'torpedo') cs = {...cs, armR: [120 + 10 * Math.sin(t * 12), 160], talk: 0.5 + 0.5 * Math.sin(t * 17)};
    if (mode === 'no' && t > T.argued) cs = t > T.backed ? {...cs, expr: 'sad', talk: 0} : {...cs, armR: [110, 150], talk: 0.5 + 0.5 * Math.sin(t * 17)};
    if (mode === 'inside') cs = {...cs, expr: 'worried', armL: [80, 150], lookY: -0.6};
    RM.cap.draw(cs);
    RM.pol.draw({expr: mode === 'inside' ? 'worried' : 'serious', sweat: hot, armL: [20, 10], armR: [20, 10], lookX: -0.4, blink: blink(t, 1.3)});
    let as = {expr: 'serious', sweat: hot, armL: [20, 10], armR: [20, 10], lookX: -0.6, blink: blink(t, 2.1)};
    if (mode === 'q') as = {...as, expr: 'think', lookX: -0.2};
    if (mode === 'no' || (mode === 'hook' && t > T.third0 - 0.2)) as = {...as, armR: [95, 90], talk: t < T.argued + 1.2 ? 0.4 + 0.4 * Math.sin(t * 15) : 0};
    if (mode === 'no' && t > T.backed) as = {...as, expr: 'smug', talk: 0};
    RM.ark.draw(as);
    RM.sailors.forEach((ch, i) => {
      ch.place([-3.3, -2.4, 3.3][i], 0, [-1.2, 0.8, -1.0][i], !vote || mode === 'q');
      ch.draw({expr: mode === 'inside' && t > T.air ? 'sad' : 'worried', sweat: true, armL: i === 1 ? [70, 150] : [20, 10], armR: [80 + 6 * Math.sin(t * 7 + i), 150], lookY: -0.6, lookX: 0.3, blink: blink(t, i)});
    });
    // the vote: YES over the captain, YES over the political officer, NO over Arkhipov
    const kc = mode === 'hook' ? pop(t, T.voted0 - 0.1) : mode === 'vote' ? pop(t, T.yes1 - 0.1) : mode === 'q' || mode === 'no' ? 1 : 0;
    const kp = mode === 'hook' ? pop(t, T.voted0 + 0.15) : mode === 'vote' ? pop(t, T.yes2 - 0.1) : mode === 'q' || mode === 'no' ? 1 : 0;
    const ka = mode === 'hook' ? pop(t, T.no0 - 0.1) : mode === 'no' ? pop(t, T.no7 - 0.1) : 0;
    RM.cards[0].show(-1.0, 2.5, -0.3, 0.72 * kc * (mode === 'no' && t > T.backed ? 1 - prog(t, T.backed, T.backed + 0.3, lin) : 1), -0.08);
    RM.cards[1].show(0.0, 2.6, -0.1, 0.72 * kp, 0.06);
    RM.cards[2].show(1.0, 2.5, -0.3, ka * 0.85, -0.05);
    RM.radio.show(1.2, 2.6, 0.2, mode === 'inside' ? pop(t, T.contact - 0.1) : 0, 0.04);
    // the torpedo slides toward its tube
    RM.torp.position.set(lerp(14.8, 12.4, mode === 'torpedo' ? prog(t, SH.torpedo.start, T.ready + 0.4, easeInOutCubic) : 0), 1.0, -1.2);
    RM.loader.place(14.2, 0, 0.0, mode === 'torpedo');
    RM.loader.draw({expr: 'worried', sweat: true, armL: [80, 150], armR: [80, 150], lookX: -0.6, blink: blink(t, 0.3)});
  };

  const shake = (cam) => (t) => {
    const c = cam(t).slice();
    const sk = shakeK(t) * 0.12;
    c[1] += sk * Math.sin(t * 61);
    c[2] += sk * Math.sin(t * 53 + 1);
    return c;
  };

  const SETS = {
    hook: {g: room, upd: (t) => roomUpd(t, 'hook'), cam: camPath([
      [0, 0.0, 2.0, 5.8, 0.0, 1.9, -0.3, 50],
      [SH.hook.end, 0.0, 1.95, 5.6, 0.0, 1.9, -0.3, 50],
    ])},
    intro: {g: sea, upd: (t) => seaUpd(t, 'intro'), cam: camPath([
      [SH.intro.start, -26.0, 9.0, 30.0, 2.0, 0.0, 0.0, 46],
      [SH.intro.end, -20.0, 6.0, 26.0, 4.0, 0.0, 0.0, 46],
    ])},
    sub: {g: sea, upd: (t) => seaUpd(t, 'sub'), cam: camPath([
      [SH.sub.start, 10.0, -6.5, 14.0, 0.0, -8.5, 0.0, 50],
      [SH.sub.end, 6.0, -7.5, 11.0, 0.0, -8.8, 0.0, 48],
    ])},
    ships: {g: sea, upd: (t) => seaUpd(t, 'ships'), cam: camPath([
      [SH.ships.start, -14.0, 4.0, 22.0, 4.0, 1.0, 0.0, 46],
      [SH.ships.end, -10.0, 3.0, 18.0, 4.0, 1.0, 0.0, 44],
    ])},
    charges: {g: sea, upd: (t) => seaUpd(t, 'charges'), cam: shake(camPath([
      [SH.charges.start, 4.0, -5.0, 20.0, 0.0, -5.0, 0.0, 52],
      [SH.charges.end, 3.0, -7.0, 16.0, 0.0, -7.0, 0.0, 52],
    ]))},
    inside: {g: room, upd: (t) => roomUpd(t, 'inside'), cam: shake(camPath([
      [SH.inside.start, -1.6, 2.0, 4.6, -0.2, 1.6, -1.0, 52],
      [T.contact - 0.3, 0.2, 1.9, 4.4, 0.6, 1.8, -0.6, 52],
      [SH.inside.end, 0.6, 1.9, 4.0, 0.8, 1.9, -0.4, 50],
    ]))},
    captain: {g: room, upd: (t) => roomUpd(t, 'captain'), cam: shake(camPath([
      [SH.captain.start, -0.5, 1.95, 2.6, -1.0, 1.75, -0.3, 48],
      [SH.captain.end, -0.7, 1.9, 2.2, -1.0, 1.75, -0.3, 44],
    ]))},
    torpedo: {g: room, upd: (t) => roomUpd(t, 'torpedo'), cam: shake(camPath([
      [SH.torpedo.start, 13.8, 2.0, 4.0, 13.2, 1.1, -0.8, 50],
      [SH.torpedo.end, 13.4, 1.8, 3.4, 12.8, 1.0, -0.9, 46],
    ]))},
    vote: {g: room, upd: (t) => roomUpd(t, 'vote'), cam: camPath([
      [SH.vote.start, 0.0, 2.1, 6.0, 0.0, 1.9, -0.3, 50],
      [SH.vote.end, 0.0, 2.0, 5.4, 0.0, 1.95, -0.3, 50],
    ])},
    q: {g: room, upd: (t) => roomUpd(t, 'q'), cam: camPath([
      [SH.q.start, 0.8, 1.95, 2.6, 1.0, 1.8, -0.3, 46],
      [SH.q.end, 0.9, 1.9, 2.0, 1.0, 1.8, -0.3, 40],
    ])},
    no: {g: room, upd: (t) => roomUpd(t, 'no'), cam: camPath([
      [SH.no.start, 0.9, 2.0, 3.2, 1.0, 1.9, -0.3, 48],
      [T.argued, 0.0, 2.0, 5.8, 0.0, 1.9, -0.3, 50],
      [SH.no.end, 0.0, 2.0, 5.6, 0.0, 1.9, -0.3, 50],
    ])},
    surface: {g: sea, upd: (t) => seaUpd(t, 'surface'), cam: camPath([
      [SH.surface.start, 10.0, 2.0, 12.0, 0.0, 0.0, 0.0, 48],
      [SH.surface.end, 9.0, 2.6, 11.0, 0.0, 0.4, 0.0, 46],
    ])},
    end: {g: sea, upd: (t) => seaUpd(t, 'end'), cam: camPath([
      [SH.end.start, 5.5, 3.0, 8.5, 1.0, 1.6, 0.0, 46],
      [TL.duration, 14.0, 7.0, 22.0, 0.0, 0.5, 0.0, 50],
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
    [SH.intro.start + 0.15, SH.intro.end - 0.1, 'October 27, 1962', 'Cuban Missile Crisis'],
    [SH.no.start + 0.1, T.argued - 0.2, 'Vasili Arkhipov', 'second in command'],
  ];
  const LBL = [
    [T.hiding, SH.sub.end, 'SUBMARINE B-59'],
    [T.dropping, SH.charges.end, 'DEPTH CHARGES'],
    [T.hot, T.contact - 0.2, 'SCORCHING HEAT'],
    [T.war, SH.captain.end, '"THE WAR HAS STARTED"'],
    [T.torpedo4, SH.torpedo.end, 'NUCLEAR TORPEDO'],
    [T.three5, T.yes1 - 0.1, 'ALL 3 MUST AGREE'],
    [T.backed, SH.no.end, 'HE BACKED DOWN'],
    [T.surfaced, SH.surface.end, 'NO TORPEDO FIRED'],
    [T.forty, TL.duration + 1, 'REVEALED IN 2002'],
  ];
  const hookEl = document.createElement('div');
  hookEl.className = 'cover';
  hookEl.innerHTML = `<div class="l1">${HOOK[0]}</div><div class="l2" style="font-size:100px">${HOOK[1]}</div>`;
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
    flash.style.opacity = 0.3 * Math.exp(-Math.max(0, t - T.no7) * 5) * (t >= T.no7 && t < SH.surface.start ? 1 : 0) + 0.25 * Math.exp(-Math.max(0, t - T.surfaced) * 4) * (t >= T.surfaced ? 1 : 0);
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