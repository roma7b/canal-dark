import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import {at, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';

// The man who sold 10 % of Apple for $800. Franklin format: 2D stick characters in a
// toon 3D world, one-word captions, a camera that never stops. Beats keyed to the
// narration's word timings. No brand logo on screen. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'wayne', subtitle: ''}, director: {enabled: false}, watermark: ''};

const frac = (x) => x - Math.floor(x);
const hsh = (i, k = 0) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const pop = (t, t0, d = 0.35) => prog(t, t0, t0 + d, easeOutBack);
const inOut = (t, a, b, f = 0.25) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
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
  {id: 'steves', start: cutAt(1)},
  {id: 'order', start: cutAt(4)},
  {id: 'math', start: cutAt(5)},
  {id: 'quit', start: cutAt(6)},
  {id: 'boom', start: cutAt(8)},
  {id: 'porch', start: cutAt(9)},
];
SHOTS.forEach((s, i) => (s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].start : TL.duration));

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

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.1, 400);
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
      ch.shadow.position.set(x, 0.012, z);
      ch.shadow.scale.setScalar(s);
      ch.mesh.visible = ch.shadow.visible = vis && s > 0.01;
    };
    chars.push(ch);
    return ch;
  };
  // flat cut-out props: canvas drawings standing up in the world, facing the camera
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
  const ground = (parent, mat, size = 80) => {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    g.rotation.x = -Math.PI / 2;
    parent.add(g);
    return g;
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

  // ===================================================================== the garage, California 1976
  const garage = new THREE.Group();
  const G = {};
  {
    const g = garage;
    ground(g, new THREE.MeshToonMaterial({map: canvasTex(256, 256, (c) => {
      c.fillStyle = '#9b9690';
      c.fillRect(0, 0, 256, 256);
      const r = rng(3);
      for (let i = 0; i < 400; i++) {
        c.fillStyle = `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},0.04)`;
        c.fillRect(r() * 256, r() * 256, 3 + r() * 6, 3 + r() * 6);
      }
      c.fillStyle = 'rgba(0,0,0,0.12)';
      c.fillRect(0, 126, 256, 4);
      c.fillRect(126, 0, 4, 256);
    }, [16, 16])}));
    // back wall with an open garage door on the right
    const wallMat = new THREE.MeshToonMaterial({color: '#e6d3b3'});
    g.add(at(solid(new THREE.BoxGeometry(5.0, 4.2, 0.2), wallMat, 0.04), -2.1, 2.1, -2.4));
    g.add(at(solid(new THREE.BoxGeometry(3.6, 1.1, 0.2), wallMat, 0.04), 2.2, 3.65, -2.4));
    g.add(at(solid(new THREE.BoxGeometry(1.2, 4.2, 0.2), wallMat, 0.04), 4.6, 2.1, -2.4));
    g.add(at(solid(new THREE.BoxGeometry(0.2, 4.2, 6), wallMat, 0.04), -4.6, 2.1, 0.6));
    // outside: dusk sky, street, palms
    const outside = sign(9, 5.5, 900, 550, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#5b6fd1');
      gr.addColorStop(0.55, '#f2a65e');
      gr.addColorStop(1, '#f7d08a');
      c.fillStyle = gr;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#7d8aa8';
      c.fillRect(0, h * 0.72, w, h * 0.28);
      c.fillStyle = '#5a6582';
      c.fillRect(0, h * 0.7, w, 10);
      for (const [x, s] of [[0.2, 1], [0.48, 0.8], [0.8, 1.1]]) {
        const bx = w * x, by = h * 0.72;
        c.strokeStyle = '#3a2a2a';
        c.lineWidth = 12 * s;
        c.beginPath();
        c.moveTo(bx, by);
        c.quadraticCurveTo(bx + 20 * s, by - 160 * s, bx + 6 * s, by - 290 * s);
        c.stroke();
        c.fillStyle = '#2f4a3a';
        for (let i = 0; i < 6; i++) {
          c.save();
          c.translate(bx + 6 * s, by - 290 * s);
          c.rotate((i / 6) * Math.PI * 2);
          c.beginPath();
          c.ellipse(55 * s, 0, 60 * s, 14 * s, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      }
      c.fillStyle = '#c96a5a';
      c.fillRect(w * 0.58, h * 0.46, w * 0.18, h * 0.26);
      c.fillStyle = '#5a2f3f';
      c.beginPath();
      c.moveTo(w * 0.56, h * 0.46);
      c.lineTo(w * 0.67, h * 0.36);
      c.lineTo(w * 0.78, h * 0.46);
      c.fill();
    });
    g.add(at(outside.mesh, 2.2, 2.0, -5.5));
    // the garage door: rolls down on "forever"
    G.door = new THREE.Group();
    const doorTex = canvasTex(360, 300, (c, w, h) => {
      c.fillStyle = '#efe6d2';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.12)';
      for (let i = 1; i < 5; i++) c.fillRect(0, (h * i) / 5 - 3, w, 6);
    });
    G.door.add(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.1), new THREE.MeshToonMaterial({map: doorTex})));
    G.door.position.set(2.2, 4.6, -2.35);
    g.add(G.door);
    // pegboard and workbench
    g.add(at(sign(3.2, 1.4, 640, 280, (c, w, h) => {
      c.fillStyle = '#c9a477';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#8a6a40';
      for (let y = 14; y < h; y += 28) for (let x = 14; x < w; x += 28) c.fillRect(x - 3, y - 3, 6, 6);
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(80, 60);
      c.lineTo(80, 200);
      c.moveTo(60, 60);
      c.lineTo(100, 60);
      c.stroke();
      c.fillStyle = '#d64545';
      c.fillRect(150, 50, 26, 150);
      c.fillStyle = '#5a5f6e';
      c.beginPath();
      c.arc(280, 120, 50, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#c9a477';
      c.beginPath();
      c.arc(280, 120, 30, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e8b53a';
      c.fillRect(400, 70, 160, 22);
      c.fillRect(470, 92, 22, 110);
    }).mesh, -2.4, 2.6, -2.28));
    g.add(at(box(3.4, 0.12, 1.0, '#8a5a2b', 0.03), -2.4, 0.95, -1.8));
    g.add(at(box(3.2, 0.9, 0.9, '#6b4226', 0.03), -2.4, 0.45, -1.85));
    // circuit boards and a wooden computer
    const board = (x, z, r) => {
      const b = sign(0.55, 0.38, 220, 152, (c, w, h) => {
        c.fillStyle = '#2f7a3f';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#1d1b2e';
        for (let i = 0; i < 8; i++) c.fillRect(16 + (i % 4) * 50, 20 + Math.floor(i / 4) * 64, 34, 22);
        c.strokeStyle = '#e8b53a';
        c.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          c.beginPath();
          c.moveTo(10, 10 + i * 24);
          c.lineTo(w - 10, 14 + i * 24);
          c.stroke();
        }
      });
      b.mesh.rotation.x = -Math.PI / 2;
      b.mesh.rotation.z = r;
      g.add(at(b.mesh, x, 1.015, z));
    };
    board(-3.4, -1.7, 0.2);
    board(-2.8, -1.55, -0.15);
    const comp = new THREE.Group();
    comp.add(at(box(0.9, 0.22, 0.6, '#9a6532', 0.025), 0, 0.11, 0));
    comp.add(at(box(0.7, 0.04, 0.3, '#2b2d42', 0.01), 0, 0.24, 0.08));
    comp.add(at(box(0.6, 0.45, 0.35, '#3a3d4d', 0.025), 0, 0.45, -0.18));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.32), new THREE.MeshBasicMaterial({color: '#7dffa0', toneMapped: false}));
    comp.add(at(scr, 0, 0.47, 0.0));
    comp.position.set(-1.7, 1.01, -1.75);
    g.add(comp);
    const lamp = glow('#ffcf7a', 2.2, 0.55);
    g.add(at(lamp, -2.4, 2.4, -1.6));
    // the first logo: a framed sketch of a man reading under a tree (generic)
    G.logo = cutout(g, 0.8, 1.0, (c, w, h) => {
      c.fillStyle = '#5a3a22';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#f4ecd8';
      c.fillRect(14, 14, w - 28, h - 28);
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(w * 0.5, h * 0.82);
      c.lineTo(w * 0.5, h * 0.42);
      c.stroke();
      c.beginPath();
      c.arc(w * 0.5, h * 0.34, w * 0.26, 0, Math.PI * 2);
      c.fillStyle = '#c7d9b7';
      c.fill();
      c.stroke();
      c.fillStyle = '#d64545';
      c.beginPath();
      c.arc(w * 0.6, h * 0.42, 9, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(w * 0.34, h * 0.7, 12, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(w * 0.34, h * 0.74);
      c.lineTo(w * 0.34, h * 0.84);
      c.lineTo(w * 0.44, h * 0.84);
      c.stroke();
      c.strokeRect(w * 0.12, h * 0.86, w * 0.76, h * 0.06);
    });
    G.paper = cutout(g, 0.6, 0.78, (c, w, h) => {
      c.fillStyle = '#fffaf0';
      c.beginPath();
      c.roundRect(8, 8, w - 16, h - 16, 10);
      c.fill();
      ink(c, 8);
      ttext(c, 'PARTNERSHIP', w / 2, h * 0.16, 28, INK);
      c.fillStyle = '#9a8f80';
      for (let i = 0; i < 6; i++) c.fillRect(30, h * 0.28 + i * 26, w - 60 - (i % 3) * 30, 7);
      ttext(c, '45% · 45% · 10%', w / 2, h * 0.84, 30, '#c0392b');
    });
    // Wayne's worry: a thought bubble with his house and savings
    G.bubble = cutout(g, 1.5, 1.1, (c, w, h) => {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(w / 2, h * 0.42, w * 0.46, h * 0.38, 0, 0, Math.PI * 2);
      c.fill();
      ink(c, 10);
      for (const [x, y, r] of [[0.3, 0.86, 0.06], [0.22, 0.95, 0.035]]) {
        c.beginPath();
        c.arc(w * x, h * y, w * r, 0, Math.PI * 2);
        c.fillStyle = '#ffffff';
        c.fill();
        ink(c, 7);
      }
      // house
      c.fillStyle = '#e8b53a';
      c.fillRect(w * 0.18, h * 0.36, w * 0.26, h * 0.26);
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.strokeRect(w * 0.18, h * 0.36, w * 0.26, h * 0.26);
      c.beginPath();
      c.moveTo(w * 0.14, h * 0.38);
      c.lineTo(w * 0.31, h * 0.16);
      c.lineTo(w * 0.48, h * 0.38);
      c.closePath();
      c.fillStyle = '#c0392b';
      c.fill();
      ink(c, 7);
      // piggy bank
      c.beginPath();
      c.ellipse(w * 0.7, h * 0.46, w * 0.15, h * 0.14, 0, 0, Math.PI * 2);
      c.fillStyle = '#f2a7b5';
      c.fill();
      ink(c, 7);
      c.fillStyle = INK;
      c.fillRect(w * 0.66, h * 0.31, w * 0.08, 6);
      ttext(c, '$', w * 0.7, h * 0.49, 46, '#7a2f45');
    });
    G.debt = cutout(g, 1.2, 1.0, (c, w, h) => {
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.roundRect(w * 0.08 + (i % 2) * 12, h * 0.8 - i * h * 0.12, w * 0.84, h * 0.14, 8);
        c.fillStyle = i % 2 ? '#e05a5a' : '#c0392b';
        c.fill();
        ink(c, 7);
      }
      ttext(c, 'DEBT', w / 2, h * 0.3, 90, '#ffffff');
    });
    G.cal = cutout(g, 0.8, 0.9, (c, w, h) => {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.roundRect(8, 8, w - 16, h - 16, 16);
      c.fill();
      ink(c, 9);
      c.fillStyle = '#d64545';
      c.fillRect(12, 12, w - 24, h * 0.26);
      ttext(c, 'APRIL', w / 2, h * 0.17, 42, '#ffffff');
      ttext(c, '12', w / 2, h * 0.62, 120, INK);
    });
    G.coins = coinPool(80, g);
    G.jobs = mkChar('jobs', g);
    G.woz = mkChar('woz', g);
    G.wayne = mkChar('wayne', g);
  }

  // ===================================================================== the boom: a company worth trillions
  const boom = new THREE.Group();
  const B = {};
  {
    const g = boom;
    ground(g, new THREE.MeshToonMaterial({map: canvasTex(512, 512, (c) => {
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
    }, [20, 20])}));
    B.stacks = coinPool(600, g);
    const N = 12;
    B.h = Array.from({length: N}, (_, i) => Math.round(2 + Math.pow(1.42, i) * 1.2));
    B.x = (i) => -1.9 + i * 0.36;
    const pts = B.h.map((n, i) => new THREE.Vector3(B.x(i), 0.034 * n + 0.08, 0));
    B.curve = new THREE.CatmullRomCurve3(pts);
    B.tubeGeo = new THREE.TubeGeometry(B.curve, 120, 0.045, 8, false);
    B.tube = new THREE.Mesh(B.tubeGeo, new THREE.MeshBasicMaterial({color: '#7dffa0', toneMapped: false}));
    g.add(B.tube);
    B.tip = glow('#7dffa0', 1.2, 0.9);
    g.add(B.tip);
    B.player = cutout(g, 0.6, 0.9, (c, w, h) => {
      c.beginPath();
      c.roundRect(10, 10, w - 20, h - 20, 30);
      c.fillStyle = '#f4f4f4';
      c.fill();
      ink(c, 10);
      c.beginPath();
      c.roundRect(34, 34, w - 68, h * 0.34, 10);
      c.fillStyle = '#5a7bb5';
      c.fill();
      ink(c, 6);
      c.beginPath();
      c.arc(w / 2, h * 0.7, w * 0.24, 0, Math.PI * 2);
      c.fillStyle = '#d8d8dc';
      c.fill();
      ink(c, 6);
      c.beginPath();
      c.arc(w / 2, h * 0.7, w * 0.08, 0, Math.PI * 2);
      c.fillStyle = '#f4f4f4';
      c.fill();
      ink(c, 5);
    });
    B.phone = cutout(g, 0.55, 1.0, (c, w, h) => {
      c.beginPath();
      c.roundRect(10, 10, w - 20, h - 20, 40);
      c.fillStyle = '#2b2d42';
      c.fill();
      ink(c, 10);
      c.beginPath();
      c.roundRect(30, 46, w - 60, h - 110, 12);
      c.fillStyle = '#9fd3ff';
      c.fill();
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 12; i++) {
        c.beginPath();
        c.roundRect(42 + (i % 3) * 36, 62 + Math.floor(i / 3) * 40, 24, 24, 6);
        c.fill();
      }
    });
    B.jobs = mkChar('jobs', g);
    B.woz = mkChar('woz', g);
  }

  // ===================================================================== the porch, Nevada, today
  const porch = new THREE.Group();
  const PO = {};
  {
    const g = porch;
    ground(g, new THREE.MeshToonMaterial({color: '#d9a066'}));
    // a small adobe house off to the side, open desert behind him
    const house = new THREE.Group();
    house.add(at(box(3.2, 2.6, 2.6, '#c96a4a', 0.04), 0, 1.3, 0));
    house.add(at(box(3.5, 0.2, 2.9, '#8a4a32', 0.03), 0, 2.7, 0));
    house.add(at(box(0.8, 1.5, 0.06, '#5a3a22', 0.02), 0.5, 0.75, 1.31));
    house.add(at(box(0.8, 0.7, 0.06, '#a8d8ff', 0.02), -0.8, 1.6, 1.31));
    for (const x of [-1.2, -0.4, 0.4, 1.2]) house.add(at(cyl(0.06, 0.06, 0.5, '#6b4226', 6, 0.015), x, 2.3, 1.35).rotateX(Math.PI / 2));
    house.position.set(-3.4, 0, -1.6);
    house.rotation.y = 0.5;
    g.add(house);
    const r = rng(7);
    for (let i = 0; i < 6; i++) {
      const cx = (r() - 0.5) * 18, cz = -6 - r() * 10;
      const cac = new THREE.Group();
      cac.add(at(cyl(0.18, 0.2, 1.6, '#4f8a4a', 8, 0.03), 0, 0.8, 0));
      cac.add(at(cyl(0.1, 0.1, 0.6, '#4f8a4a', 8, 0.025), 0.32, 1.0, 0).rotateZ(-0.2));
      g.add(at(cac, cx, 0, cz));
    }
    PO.mountains = sign(40, 8, 1200, 240, (c, w, h) => {
      c.fillStyle = '#9b5a6a';
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 60) c.lineTo(x, h * (0.35 + 0.3 * hsh(x, 2)));
      c.lineTo(w, h);
      c.fill();
    });
    PO.mountains.mesh.material.transparent = true;
    g.add(at(PO.mountains.mesh, 0, 3.5, -25));
    PO.grave = cutout(g, 1.0, 1.3, (c, w, h) => {
      c.beginPath();
      c.moveTo(w * 0.12, h * 0.95);
      c.lineTo(w * 0.12, h * 0.42);
      c.quadraticCurveTo(w * 0.12, h * 0.12, w * 0.5, h * 0.12);
      c.quadraticCurveTo(w * 0.88, h * 0.12, w * 0.88, h * 0.42);
      c.lineTo(w * 0.88, h * 0.95);
      c.closePath();
      c.fillStyle = '#a7a4b3';
      c.fill();
      ink(c, 10);
      c.beginPath();
      c.moveTo(w * 0.3, h * 0.12);
      c.lineTo(w * 0.34, h * 0.0 + 6);
      c.lineTo(w * 0.42, h * 0.07);
      c.lineTo(w * 0.5, h * 0.0 + 4);
      c.lineTo(w * 0.58, h * 0.07);
      c.lineTo(w * 0.66, h * 0.0 + 6);
      c.lineTo(w * 0.7, h * 0.12);
      c.closePath();
      c.fillStyle = '#e8b53a';
      c.fill();
      ink(c, 7);
      ttext(c, 'RICHEST', w / 2, h * 0.42, 50, INK);
      ttext(c, 'MAN', w / 2, h * 0.56, 50, INK);
      ttext(c, 'R.I.P.', w / 2, h * 0.76, 40, '#5a5f6e', 800);
    });
    PO.pile = coinPool(900, g);
    PO.burst = coinPool(260, g);
    PO.wayne = mkChar('wayneOld', g);
    PO.chair = new THREE.Group();
    PO.chair.add(at(box(0.9, 0.08, 0.7, '#6b4226', 0.02), 0, 0.75, 0));
    PO.chair.add(at(box(0.9, 0.9, 0.08, '#6b4226', 0.02), 0, 1.2, -0.32));
    for (const [x, z] of [[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.3], [0.4, 0.3]]) PO.chair.add(at(box(0.06, 0.75, 0.06, '#5a3a22', 0.01), x, 0.4, z));
    PO.chair.position.set(0.75, 0, -0.85);
    g.add(PO.chair);
  }
  for (const grp of [garage, boom, porch]) scene.add(grp);
  const skyDusk = gradTex([[0, '#3a3f8f'], [0.55, '#c86f8a'], [1, '#f6b26b']]);
  const skyNevada = gradTex([[0, '#2c3a7a'], [0.5, '#e07a5f'], [1, '#f6c177']]);

  // ------------------------------------------------------------------- timing
  const T = {
    percent0: W(0, 'percent'),
    sold0: W(0, 'sold'),
    eight0: W(0, 'eight'),
    steve: W(1, 'steve'),
    arguing: W(2, 'arguing'),
    grownup: W(2, 'grownup'),
    ronald: W(2, 'ronald'),
    drew: W(3, 'drew'),
    wrote: W(3, 'wrote'),
    ten3: W(3, 'ten'),
    jobs4: W(4, 'jobs'),
    order: W(4, 'order'),
    borrowed: W(4, 'borrowed'),
    math: W(5, 'math'),
    wrong: W(5, 'wrong'),
    debts: W(5, 'debts'),
    land: W(5, 'land'),
    house: W(5, 'house'),
    twelve: W(6, 'twelve'),
    quit: W(6, 'quit'),
    sold6: W(6, 'sold'),
    eight6: W(6, 'eight'),
    year7: W(7, 'year'),
    fifteen: W(7, 'fifteen'),
    forever: W(7, 'forever'),
    apple8: W(8, 'apple'),
    public8: W(8, 'public'),
    ipod: W(8, 'ipod'),
    iphone: W(8, 'iphone'),
    trillions: W(8, 'trillions'),
    regret: W(9, 'regret'),
    not: W(10, 'not'),
    richest: W(10, 'richest'),
    cemetery: W(10, 'cemetery'),
    ten11: W(11, 'ten'),
    hundreds: W(11, 'hundreds'),
    dollars: W(11, 'dollars'),
  };

  const garageUpd = (t) => {
    scene.background = skyDusk;
    scene.fog = null;
    hemi.color.set('#fff4e0');
    hemi.groundColor.set('#7a6a6a');
    hemi.intensity = 1.25;
    sun.color.set('#ffd2a6');
    sun.intensity = 1.6;
    sun.position.set(4, 6, 6);
    warm.position.set(-2.4, 2.2, -1.2);
    warm.intensity = 2.5;
    warm.color.set('#ffcf7a');
    // the door rolls down on "forever"
    const dk = prog(t, T.forever - 0.2, T.forever + 0.6, easeOutCubic);
    G.door.position.y = lerp(4.6, 1.55, dk);
    // the 1976 crew
    const steveOn = t >= SHOTS[1].start && t < SHOTS[5].start;
    const argue = t > T.arguing - 0.1 && t < T.ronald;
    G.jobs.place(-1.6, 0, -0.75, steveOn);
    G.woz.place(-0.45, 0, -1.0, steveOn);
    if (steveOn) {
      const tagT = t > T.ten3;
      const orderOn = t > T.jobs4 - 0.1 && t < SHOTS[4].start;
      G.jobs.draw({expr: argue ? 'angry' : orderOn ? 'grin' : t > T.sold6 ? 'shock' : 'smug', talk: argue ? 0.5 + 0.5 * Math.sin(t * 20) : 0, armR: argue ? [120, 90 + 20 * Math.sin(t * 14)] : orderOn ? [140, 165] : t > T.quit && t < T.year7 ? [100, 80] : [20, 10], propR: orderOn ? 'paper' : t > T.sold6 && t < T.year7 ? 'cert' : null, armL: orderOn && t > T.borrowed ? [110, 140] : [20, 10], propL: orderOn && t > T.borrowed ? 'cash' : null, lookX: argue ? 0.8 : 0.5, blink: blink(t, 0.3)});
      G.woz.draw({expr: argue ? 'angry' : t > T.quit ? 'worried' : 'neutral', talk: argue ? 0.5 + 0.5 * Math.sin(t * 22 + 1) : 0, armL: argue ? [120, 90 + 20 * Math.sin(t * 13)] : [20, 10], armR: [20, 10], lookX: argue ? -0.8 : 0.4, blink: blink(t, 1.6), sweat: t > T.debts && t < SHOTS[5].start});
    }
    // Wayne: hook close-up, then walks in on "Ronald", worries, quits, leaves
    let wx = 0.9, wz = -0.4, wOn = true, walk = null, face = 1;
    if (t >= SHOTS[1].start && t < T.ronald) wOn = false;
    if (t >= T.ronald && t < T.ronald + 1.0) {
      const k = prog(t, T.ronald, T.ronald + 1.0, (x) => clamp01(x));
      wx = lerp(3.4, 0.9, k);
      walk = t * 11;
      face = -1;
    }
    if (t > T.quit + 0.2 && t < T.year7) {
      // walks out after taking the cash
      const k = prog(t, T.eight6 + 0.4, L(6).b + 0.9, (x) => clamp01(x));
      wx = lerp(0.9, 3.6, k);
      if (k > 0 && k < 1) walk = t * 11;
    }
    if (t >= T.year7) {
      // a year later he is back at the door for the second cheque
      const k = prog(t, T.year7, T.year7 + 0.6, easeOutCubic);
      wx = lerp(3.6, 2.4, k);
      wz = lerp(-0.4, -0.2, k);
      const out = prog(t, T.forever - 0.5, T.forever + 0.2, (x) => clamp01(x));
      wz = lerp(wz, -0.2, out);
      wx = lerp(wx, 3.0, out);
    }
    G.wayne.place(wx, 0, wz, wOn);
    if (wOn) {
      let s = {expr: 'smug', blink: blink(t, 0.8), lookX: -0.4, walk, face};
      if (t < SHOTS[1].start) s = {...s, expr: t > T.sold0 ? 'grin' : 'smug', armR: [125, 150], propR: t < T.sold0 ? 'cert' : 'cash', lookX: 0.1};
      else if (t < T.drew) s = {...s, expr: 'neutral', lookX: -0.6};
      else if (t < SHOTS[2].start) s = {...s, expr: 'grin', armR: t > T.ten3 ? [140, 165] : [80, 40], propR: t > T.ten3 ? 'cert' : 'paper', lookX: -0.5};
      else if (t < SHOTS[4].start) s = {...s, expr: t > T.debts ? 'shock' : 'worried', sweat: t > T.wrong, armL: [150, 170], armR: [150, 170], squash: t > T.land ? 0.18 * Math.exp(-(t - T.land) * 6) : 0, lookY: -0.4};
      else if (t < T.year7) s = {...s, expr: t > T.sold6 ? 'smug' : 'serious', armR: t > T.sold6 ? [120, 150] : [100, 70], propR: t > T.eight6 ? 'cash' : t > T.quit ? 'cert' : null, lookX: -0.6};
      else s = {...s, expr: 'grin', armR: t > T.fifteen ? [130, 160] : [20, 10], propR: t > T.fifteen ? 'cash' : null, armL: t > T.forever ? [160, 175] : [20, 10], lookX: -0.5};
      G.wayne.draw(s);
    }
    // props
    G.logo.show(-0.6, 1.02, -1.55, inOut(t, T.drew - 0.05, SHOTS[2].start, 0.2) * pop(t, T.drew - 0.05, 0.3));
    G.paper.show(0.05, 1.02, -1.5, inOut(t, T.wrote - 0.05, SHOTS[2].start, 0.2) * pop(t, T.wrote - 0.05, 0.3));
    const mathOn = t >= SHOTS[3].start && t < SHOTS[4].start;
    G.bubble.show(1.55, 1.95, -0.2, mathOn ? pop(t, T.math - 0.1, 0.35) * (1 - smooth((t - SHOTS[4].start + 0.2) / 0.2)) : 0);
    const fall = prog(t, T.debts - 0.1, T.land, (x) => x * x);
    G.debt.show(0.9, lerp(3.4, 1.55, fall), -0.35, mathOn ? pop(t, T.debts - 0.2, 0.25) : 0);
    G.cal.show(-0.4, 1.02, -1.2, t >= SHOTS[4].start && t < T.year7 ? pop(t, T.twelve - 0.05, 0.35) : 0);
    // coins: the $800 hand-off
    const C = G.coins;
    C.begin();
    C.end();
    for (const m of [G.bubble, G.debt, G.cal, G.logo, G.paper]) m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z);
  };

  const boomUpd = (t) => {
    scene.background = new THREE.Color('#10153a');
    scene.fog = new THREE.Fog('#10153a', 12, 40);
    hemi.color.set('#cdd6ff');
    hemi.intensity = 1.2;
    sun.color.set('#ffffff');
    sun.intensity = 1.6;
    warm.intensity = 0;
    const N = B.h.length;
    B.stacks.begin();
    for (let i = 0; i < N; i++) {
      const t0 = lerp(T.apple8, T.trillions + 0.2, i / (N - 1));
      const n = Math.round(B.h[i] * prog(t, t0, t0 + 0.35, easeOutCubic));
      for (let j = 0; j < n; j++) B.stacks.push(B.x(i) + (hsh(i * 97 + j, 1) - 0.5) * 0.02, 0.017 + j * 0.034, (hsh(i * 97 + j, 2) - 0.5) * 0.02, 0, j * 0.7, 0);
    }
    B.stacks.end();
    const ck = prog(t, T.apple8, T.trillions + 0.5, (x) => clamp01(x));
    B.tube.visible = ck > 0.01;
    B.tubeGeo.setDrawRange(0, Math.floor((B.tubeGeo.index.count / 3) * ck) * 3);
    B.tip.position.copy(B.curve.getPoint(Math.min(1, ck)));
    B.tip.visible = ck > 0.01;
    B.player.show(-1.3, 0, 0.9, pop(t, T.ipod - 0.05, 0.35));
    B.phone.show(-0.3, 0, 1.1, pop(t, T.iphone - 0.05, 0.35));
    for (const m of [B.player, B.phone]) m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z);
    B.jobs.place(-2.6, 0, 0.6);
    B.woz.place(-3.4, 0, 0.2);
    B.jobs.draw({expr: 'grin', armL: [150, 170], armR: [150, 170], squash: 0.04 * Math.sin(t * 11), blink: blink(t)});
    B.woz.draw({expr: 'laugh', talk: 0.5 + 0.5 * Math.sin(t * 18), armL: [150, 170], armR: [40, 20], squash: 0.04 * Math.sin(t * 11 + 1)});
  };

  const porchUpd = (t) => {
    scene.background = skyNevada;
    scene.fog = new THREE.Fog('#e9a07a', 14, 60);
    hemi.color.set('#fff0e0');
    hemi.groundColor.set('#8a5a4a');
    hemi.intensity = 1.25;
    sun.color.set('#ffc896');
    sun.intensity = 1.7;
    sun.position.set(-6, 4, 6);
    // the pile rises behind him on "ten percent"
    const pk = prog(t, T.ten11 - 0.3, T.hundreds + 0.3, easeInOutCubic);
    warm.position.set(0, 3, -4);
    warm.intensity = 4 * pk;
    warm.color.set('#ffcf5a');
    const P2 = PO.pile;
    P2.begin();
    if (pk > 0) {
      const r = rng(19);
      const H = 5.2 * pk;
      for (let i = 0; i < 900; i++) {
        const u = r(), a = r() * Math.PI * 2, rr = Math.sqrt(r());
        const y = u * H;
        const rad = (1 - u) * 3.4 * rr;
        P2.push(Math.cos(a) * rad + 0.5, y, Math.sin(a) * rad * 0.7 - 5.5, (r() - 0.5) * 0.8, r() * 3, (r() - 0.5) * 0.8, 1.6);
      }
    }
    P2.end();
    const Bu = PO.burst;
    Bu.begin();
    if (t > T.dollars - 0.05) {
      const r = rng(31);
      for (let i = 0; i < 260; i++) {
        const t0 = T.dollars - 0.05 + r() * 0.3;
        const a = r() * Math.PI * 2, sp = 1.0 + r() * 2.2, up = 4 + r() * 4;
        const tau = t - t0;
        if (tau <= 0) continue;
        Bu.push(0.5 + Math.cos(a) * sp * tau, Math.max(0.02, 3.5 + up * tau - 4.9 * tau * tau), -5.5 + Math.sin(a) * sp * tau * 0.6 + 1.5 * tau, tau * 9, tau * 6, i);
      }
    }
    Bu.end();
    PO.grave.show(-1.15, 0, -0.2, pop(t, T.cemetery - 0.15, 0.35) * (1 - smooth((t - T.ten11) / 0.3)));
    PO.grave.rotation.y = Math.atan2(camera.position.x - PO.grave.position.x, camera.position.z - PO.grave.position.z);
    PO.wayne.place(0.05, 0, -0.75);
    const s = t < T.not ? {expr: 'think', lookX: 0.3, lookY: -0.2} : t < T.ten11 ? {expr: 'grin', armR: [100, 60], lookX: 0.2} : t < T.dollars ? {expr: 'shock', lookX: -0.6, lookY: -0.5} : {expr: 'laugh', talk: 0.5 + 0.5 * Math.sin(t * 20), armL: [150, 170], armR: [150, 170]};
    PO.wayne.draw({...s, blink: blink(t, 0.4), armL: s.armL || [40, 20], armR: s.armR || [40, 20]});
  };

  const SETS = {
    hook: {g: garage, upd: garageUpd, cam: camPath([[0, 1.25, 1.5, 1.6, 0.85, 1.38, -0.4, 46], [T.sold0, 1.15, 1.48, 1.35, 0.85, 1.4, -0.4, 44], [SHOTS[0].end, 1.35, 1.55, 1.9, 0.9, 1.4, -0.4, 46]])},
    steves: {
      g: garage,
      upd: garageUpd,
      cam: camPath([
        [SHOTS[1].start, 0.6, 2.2, 5.4, -0.6, 1.4, -1.2],
        [T.steve, 0.1, 1.9, 4.2, -0.9, 1.35, -1.0],
        [T.arguing, -1.0, 1.6, 2.6, -1.0, 1.35, -0.9],
        [T.ronald - 0.1, -0.6, 1.65, 3.0, -0.6, 1.35, -0.9],
        [T.ronald + 1.0, 0.9, 1.7, 3.4, 0.4, 1.35, -0.7],
        [T.drew, -0.3, 1.9, 1.4, -0.45, 1.35, -1.5],
        [T.wrote, 0.2, 1.95, 1.25, 0.05, 1.35, -1.5],
        [T.ten3, 0.4, 1.8, 3.6, -0.3, 1.4, -0.9],
        [SHOTS[1].end, 0.3, 1.8, 3.9, -0.3, 1.4, -0.9],
      ]),
    },
    order: {g: garage, upd: garageUpd, cam: camPath([[SHOTS[2].start, -0.6, 1.55, 2.0, -1.55, 1.4, -0.8, 46], [T.borrowed, -1.0, 1.55, 1.7, -1.55, 1.4, -0.8, 44], [SHOTS[2].end, -1.25, 1.55, 1.55, -1.55, 1.42, -0.8, 42]])},
    math: {g: garage, upd: garageUpd, cam: camPath([[SHOTS[3].start, 1.4, 1.9, 2.8, 1.15, 1.75, -0.4], [T.debts, 1.25, 1.85, 2.5, 1.05, 1.7, -0.4], [T.land + 0.2, 1.2, 1.5, 2.2, 0.9, 1.3, -0.4], [SHOTS[3].end, 1.15, 1.45, 2.0, 0.9, 1.3, -0.4]])},
    quit: {g: garage, upd: garageUpd, cam: camPath([[SHOTS[4].start, 0.5, 1.7, 3.2, -0.1, 1.3, -0.8], [T.quit, 0.6, 1.65, 3.0, 0.2, 1.35, -0.7], [T.eight6 + 0.2, 1.3, 1.7, 3.6, 1.0, 1.4, -0.6], [T.year7, 2.2, 1.8, 4.2, 2.2, 1.5, -1.0], [T.forever + 0.5, 2.0, 2.0, 5.2, 2.2, 1.7, -1.5], [SHOTS[4].end, 1.9, 2.1, 5.6, 2.2, 1.8, -1.6]])},
    boom: {g: boom, upd: boomUpd, cam: camPath([[SHOTS[5].start, -2.0, 1.4, 4.2, -1.6, 1.0, 0], [T.ipod, -1.2, 1.5, 4.4, -0.9, 1.0, 0], [T.trillions, 0.6, 2.2, 6.4, 0.2, 1.6, 0], [SHOTS[5].end, 0.7, 2.6, 7.0, 0.3, 2.0, 0]])},
    porch: {
      g: porch,
      upd: porchUpd,
      cam: camPath([
        [SHOTS[6].start, 0.5, 1.6, 3.4, 0.05, 1.4, -0.8],
        [T.regret + 0.2, 0.2, 1.5, 1.7, 0.05, 1.42, -0.8, 44],
        [T.not, 0.2, 1.5, 1.9, 0.05, 1.42, -0.8, 46],
        [T.cemetery, -0.5, 1.6, 3.4, -0.6, 1.3, -0.6],
        [T.ten11, 0.2, 1.7, 4.4, 0.2, 1.8, -2.0],
        [T.hundreds + 0.3, 0.3, 2.0, 7.4, 0.4, 2.8, -4.0],
        [TL.duration, 0.3, 2.2, 8.2, 0.4, 3.0, -4.0],
      ]),
    },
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
    [SHOTS[1].start + 0.1, T.arguing - 0.2, 'California, 1976', 'two guys named Steve'],
    [T.ronald + 0.2, T.drew - 0.2, 'Ronald Wayne', '41, engineer'],
    [SHOTS[6].start + 0.1, T.not - 0.2, 'Nevada, today', 'Ronald Wayne'],
  ];
  const LBL = [
    [T.percent0, T.sold0, '10% OF APPLE'],
    [T.eight0, SHOTS[1].start, '$800'],
    [T.ten3, SHOTS[2].start, '45% · 45% · 10%'],
    [T.order, T.borrowed, '50 COMPUTERS'],
    [T.borrowed, SHOTS[3].start, 'LOAN'],
    [T.house, SHOTS[4].start, 'HE COULD LOSE IT ALL'],
    [T.twelve, T.sold6, 'DAY 12'],
    [T.eight6, T.year7, '$800'],
    [T.year7, T.fifteen, '1977'],
    [T.fifteen, SHOTS[5].start, '+$1,500'],
    [T.public8, T.ipod, '1980: GOES PUBLIC'],
    [T.trillions, SHOTS[6].start, 'TRILLIONS'],
    [T.hundreds, TL.duration + 1, '$300–400 BILLION'],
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
    for (const grp of [garage, boom, porch]) grp.visible = grp === set.g;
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
    flash.style.opacity = 0.7 * Math.exp(-Math.max(0, t - T.dollars) * 7) * (t >= T.dollars ? 1 : 0);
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
