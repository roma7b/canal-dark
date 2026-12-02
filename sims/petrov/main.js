import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import {at, ball, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';
import EARTH from '../recordes/earth.jpg';

// Stanislav Petrov, 26 September 1983: the early-warning system says five US missiles are
// coming, and the duty officer calls it a false alarm. Franklin format, keyed to the
// narration's word timings. Generic bunker, no flags or emblems. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'petrov', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  computer: W(0, 'computer'),
  launched: W(0, 'launched'),
  decided: W(0, 'decided'),
  believe: W(0, 'believe'),
  september: W(1, 'september'),
  bunker: W(1, 'bunker'),
  stanislav: W(1, 'stanislav'),
  satellites1: W(1, 'satellites'),
  cold: W(2, 'cold'),
  weeks: W(2, 'weeks'),
  korean: W(2, 'korean'),
  alarm: W(3, 'alarm'),
  screen: W(3, 'screen'),
  launch: W(3, 'launch'),
  one: W(4, 'one'),
  another: W(4, 'another'),
  five: W(4, 'five'),
  orders: W(5, 'orders'),
  report: W(5, 'report'),
  strike: W(5, 'strike'),
  team: W(6, 'team'),
  wrong: W(7, 'wrong'),
  why: W(7, 'why'),
  radars: W(7, 'radars'),
  nothing7: W(7, 'nothing'),
  phone: W(8, 'phone'),
  false8: W(8, 'false'),
  fifty: W(9, 'fifty'),
  hit9: W(9, 'hit'),
  right10: W(10, 'right'),
  twenty: W(11, 'twenty'),
  nothing11: W(11, 'nothing'),
  satellites11: W(11, 'satellites'),
  sunlight: W(11, 'sunlight'),
  medal: W(12, 'medal'),
  secret: W(12, 'secret'),
  fifteen: W(12, 'fifteen'),
  died: W(13, 'died'),
  hero: W(13, 'hero'),
};

const cutAt = (n) => L(n).a - 0.12;
const SHOTS = [
  {id: 'hook', start: 0},
  {id: 'intro', start: cutAt(1)},
  {id: 'space1', start: T.satellites1 - 0.6},
  {id: 'news', start: cutAt(2)},
  {id: 'alarm', start: cutAt(3)},
  {id: 'orders', start: cutAt(5)},
  {id: 'doubt', start: cutAt(7)},
  {id: 'call', start: cutAt(8)},
  {id: 'wait', start: cutAt(11)},
  {id: 'space2', start: T.satellites11 - 0.25},
  {id: 'secret', start: cutAt(12)},
  {id: 'apt', start: cutAt(13)},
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

  const loadImg = (src) =>
    new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    });
  const earthImg = await loadImg(EARTH);

  // what the big screen shows at time t
  const screenState = (t) => {
    if (t < SH.intro.start) return {alarm: 1, n: 5, launch: 1, radar: 0, clear: 0};
    if (t < T.alarm - 0.05) return {alarm: 0, n: 0, launch: 0, radar: 0, clear: 0};
    if (t >= T.nothing11 - 0.1) return {alarm: 0, n: 0, launch: 0, radar: 0, clear: 1};
    const n = t >= T.five ? 5 : t >= T.another ? 2 : t >= T.one ? 1 : 0;
    return {alarm: 1, n, launch: t >= T.launch - 0.05 ? 1 : 0, radar: t >= T.radars - 0.1 ? 1 : 0, clear: 0};
  };

  // ===================================================================== the bunker, Serpukhov-15
  const bunker = new THREE.Group();
  const B = {};
  {
    const g = bunker;
    ground(g, toon('#ffffff', {map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#4a4f48';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i <= w; i += 64) {
        c.fillRect(i, 0, 3, h);
        c.fillRect(0, i, w, 3);
      }
    }, [10, 10])}), 40);
    const wallMat = toon('#ffffff', {map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#6b7564';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.12)';
      for (let y = 0; y < h; y += 64) c.fillRect(0, y, w, 4);
      for (let i = 0; i < 40; i++) c.fillRect(hsh(i, 1) * w, hsh(i, 2) * h, 6, 6);
    }, [4, 2])});
    g.add(at(solid(new THREE.BoxGeometry(14, 6, 0.3), wallMat, 0.03), 0, 3, -5.0));
    for (const sd of [-1, 1]) g.add(at(solid(new THREE.BoxGeometry(0.3, 6, 10), wallMat, 0.03), sd * 6.0, 3, -0.5));
    g.add(at(box(14, 0.3, 10, '#3a4038', 0.02), 0, 5.6, -0.5));
    // the big screen
    B.screen = sign(8.4, 4.0, 1260, 600, (c, w, h, st = {}, ft = 0) => {
      c.fillStyle = '#071a1c';
      c.fillRect(0, 0, w, h);
      c.save();
      c.filter = 'grayscale(1) brightness(0.7) contrast(1.4)';
      const iw = earthImg.width, ih = earthImg.height;
      c.drawImage(earthImg, iw * 0.08, ih * 0.08, iw * 0.66, ih * 0.36, 0, 0, w, h);
      c.restore();
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = st.alarm ? '#ff7a6a' : '#5affc8';
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = st.alarm ? 'rgba(255,120,100,0.35)' : 'rgba(90,255,200,0.25)';
      c.lineWidth = 2;
      for (let x = 0; x < w; x += 70) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, h);
        c.stroke();
      }
      for (let y = 0; y < h; y += 70) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y);
        c.stroke();
      }
      // missile tracks from North America towards the USSR, over the pole
      const from = [w * 0.27, h * 0.42], to = [w * 0.85, h * 0.32];
      for (let i = 0; i < (st.n || 0); i++) {
        const sx = from[0] + (i - 2) * 26, sy = from[1] + (i % 2) * 22;
        const k = 0.35 + 0.08 * i;
        c.strokeStyle = '#ff3b2f';
        c.lineWidth = 6;
        c.setLineDash([16, 10]);
        c.beginPath();
        c.moveTo(sx, sy);
        c.quadraticCurveTo((sx + to[0]) / 2, h * 0.02, lerp(sx, to[0], k * 1.4), lerp(sy, h * 0.05, k));
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = '#ffd23f';
        c.beginPath();
        c.arc(sx, sy, 12, 0, Math.PI * 2);
        c.fill();
      }
      if (st.launch && frac(ft * 2) < 0.6) {
        c.fillStyle = '#ff2a1f';
        c.fillRect(w * 0.3, h * 0.42, w * 0.4, h * 0.2);
        c.font = '900 110px Inter';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#ffffff';
        c.fillText('LAUNCH', w / 2, h * 0.525);
      }
      if (st.radar) {
        c.fillStyle = 'rgba(10,40,30,0.85)';
        c.fillRect(w * 0.03, h * 0.7, w * 0.3, h * 0.16);
        c.font = '900 34px Inter';
        c.textAlign = 'left';
        c.fillStyle = '#7dffa0';
        c.fillText('GROUND RADAR:', w * 0.05, h * 0.76);
        c.fillText('NO CONTACT', w * 0.05, h * 0.83);
      }
      if (st.clear) {
        c.fillStyle = '#1f8a4f';
        c.fillRect(w * 0.3, h * 0.42, w * 0.4, h * 0.2);
        c.font = '900 96px Inter';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#ffffff';
        c.fillText('ALL CLEAR', w / 2, h * 0.525);
      }
      c.strokeStyle = INK;
      c.lineWidth = 16;
      c.strokeRect(8, 8, w - 16, h - 16);
    });
    g.add(at(B.screen.mesh, 0, 3.0, -4.83));
    B.screenGlow = glow('#ff3b2f', 7, 0);
    g.add(at(B.screenGlow, 0, 3.0, -4.6));
    // consoles and operators
    B.crew = [];
    const consoleTop = canvasTex(200, 100, (c, w, h) => {
      c.fillStyle = '#2b3530';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#5affc8';
      c.fillRect(20, 20, 70, 50);
      for (let i = 0; i < 6; i++) {
        c.fillStyle = ['#ff3b2f', '#ffd23f', '#7dffa0'][i % 3];
        c.beginPath();
        c.arc(115 + (i % 3) * 25, 30 + Math.floor(i / 3) * 30, 7, 0, Math.PI * 2);
        c.fill();
      }
    });
    const looks = ['sold1', 'sold2', 'sold3', 'sold1'];
    [[-2.6, -1.8], [-0.9, -1.8], [0.9, -1.8], [2.6, -1.8]].forEach(([x, z], i) => {
      g.add(at(box(1.4, 0.95, 0.7, '#5a6052', 0.03), x, 0.475, z + 0.6));
      const top = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.6), new THREE.MeshBasicMaterial({map: consoleTop, toneMapped: false}));
      top.rotation.x = -Math.PI / 2 + 0.35;
      g.add(at(top, x, 0.98, z + 0.6));
      const ch = mkChar(looks[i], g);
      ch.x = x;
      ch.z = z;
      ch.ph = hsh(i, 4) * 3;
      B.crew.push(ch);
    });
    // Petrov's desk with the phone, a clock on the wall, red alarm lamps
    g.add(at(box(2.2, 0.9, 0.9, '#6a5a44', 0.03), 0, 0.45, 1.25));
    g.add(at(box(2.3, 0.07, 1.0, '#7a6a52', 0.02), 0, 0.93, 1.25));
    B.phone = new THREE.Group();
    B.phone.add(at(box(0.36, 0.14, 0.28, '#c0392b', 0.015), 0, 0.07, 0));
    B.handset = at(box(0.42, 0.08, 0.1, '#c0392b', 0.012), 0, 0.18, 0);
    B.phone.add(B.handset);
    B.phone.position.set(0.7, 0.965, 1.3);
    g.add(B.phone);
    B.clock = sign(1.3, 0.5, 260, 100, (c, w, h, txt = '00:15') => {
      c.fillStyle = '#111';
      c.fillRect(0, 0, w, h);
      c.font = '900 64px Inter';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#ff5a3a';
      c.fillText(txt, w / 2, h / 2 + 3);
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.strokeRect(4, 4, w - 8, h - 8);
    });
    g.add(at(B.clock.mesh, 4.6, 4.6, -4.83));
    B.lamps = [-5, -2, 2, 5].map((x) => {
      g.add(at(cyl(0.18, 0.22, 0.25, '#7a2a2a', 10, 0.015), x, 5.3, -4.7));
      const l = glow('#ff3b2f', 2.2, 0);
      g.add(at(l, x, 5.15, -4.55));
      return l;
    });
    B.news = cutout(g, 1.0, 1.25, (c, w, h) => {
      c.fillStyle = '#f2ead6';
      c.beginPath();
      c.rect(8, 8, w - 16, h - 16);
      c.fill();
      ink(c, 8);
      ttext(c, 'KOREAN JET', w / 2, h * 0.14, 50, INK, 900, 0.86);
      ttext(c, 'SHOT DOWN', w / 2, h * 0.26, 50, '#c0392b', 900, 0.86);
      c.fillStyle = '#c9c2b0';
      c.fillRect(w * 0.12, h * 0.34, w * 0.76, h * 0.3);
      c.fillStyle = '#5a5f6e';
      c.beginPath();
      c.moveTo(w * 0.2, h * 0.5);
      c.lineTo(w * 0.8, h * 0.46);
      c.lineTo(w * 0.82, h * 0.5);
      c.lineTo(w * 0.22, h * 0.53);
      c.fill();
      c.beginPath();
      c.moveTo(w * 0.45, h * 0.49);
      c.lineTo(w * 0.38, h * 0.6);
      c.lineTo(w * 0.52, h * 0.49);
      c.fill();
      c.fillStyle = '#9a8f80';
      for (let i = 0; i < 8; i++) c.fillRect(w * 0.12, h * 0.7 + i * 26, w * (0.76 - (i % 3) * 0.1), 8);
    }, {center: true});
    B.folder = cutout(g, 1.1, 0.85, (c, w, h, ) => {
      c.fillStyle = '#c99a62';
      c.beginPath();
      c.moveTo(10, 30);
      c.lineTo(w * 0.35, 30);
      c.lineTo(w * 0.42, 10);
      c.lineTo(w - 10, 10);
      c.lineTo(w - 10, h - 10);
      c.lineTo(10, h - 10);
      c.closePath();
      c.fill();
      ink(c, 9);
      c.save();
      c.translate(w / 2, h * 0.58);
      c.rotate(-0.15);
      c.strokeStyle = '#c0392b';
      c.lineWidth = 9;
      c.strokeRect(-w * 0.34, -h * 0.16, w * 0.68, h * 0.32);
      c.fillStyle = '#c0392b';
      c.font = '900 64px Inter';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('SECRET', 0, 4);
      c.restore();
    }, {center: true});
    B.petrov = mkChar('petrov', g);
  }

  // ===================================================================== space: the early-warning satellite
  const space = new THREE.Group();
  const SP = {};
  {
    const g = space;
    const ecv = document.createElement('canvas');
    ecv.width = earthImg.width;
    ecv.height = earthImg.height;
    const ec = ecv.getContext('2d');
    ec.filter = 'saturate(1.1) contrast(1.05)';
    ec.drawImage(earthImg, 0, 0);
    const earthTex = new THREE.CanvasTexture(ecv);
    earthTex.colorSpace = THREE.SRGBColorSpace;
    earthTex.anisotropy = 8;
    SP.globe = new THREE.Mesh(new THREE.SphereGeometry(4, 128, 64), new THREE.MeshLambertMaterial({map: earthTex}));
    g.add(SP.globe);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(4.05, 64, 32), new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide})));
    const atmo = glow('#8fc7ff', 11, 0.35);
    atmo.material.blending = THREE.AdditiveBlending;
    g.add(atmo);
    SP.stars = pool(new THREE.SphereGeometry(0.03, 4, 3), new THREE.MeshBasicMaterial({color: '#ffffff'}), 400, g);
    SP.stars.begin();
    for (let i = 0; i < 400; i++) {
      const a = hsh(i, 1) * Math.PI * 2, b = (hsh(i, 2) - 0.5) * Math.PI;
      SP.stars.push(Math.cos(a) * Math.cos(b) * 40, Math.sin(b) * 40, Math.sin(a) * Math.cos(b) * 40 - 10);
    }
    SP.stars.end();
    SP.sat = new THREE.Group();
    SP.sat.add(solid(new THREE.CylinderGeometry(0.25, 0.25, 0.7, 12), '#e8b53a', 0.02));
    SP.sat.add(at(solid(new THREE.ConeGeometry(0.2, 0.3, 12).rotateX(Math.PI), '#c9ccd4', 0.015), 0, -0.5, 0));
    const panelTex = canvasTex(128, 64, (c, w, h) => {
      c.fillStyle = '#2f4f9a';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#9fc3ff';
      c.lineWidth = 2;
      for (let x = 0; x < w; x += 16) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, h);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(0, h / 2);
      c.lineTo(w, h / 2);
      c.stroke();
    });
    for (const sd of [-1, 1]) {
      const pnl = solid(new THREE.BoxGeometry(1.1, 0.03, 0.45), toon('#ffffff', {map: panelTex}), 0.015);
      pnl.position.set(sd * 0.85, 0.1, 0);
      SP.sat.add(pnl);
    }
    SP.sat.position.set(0.6, 1.2, 6.2);
    g.add(SP.sat);
    SP.glint = glow('#fff4d0', 1.6, 0);
    g.add(SP.glint);
    SP.beam = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1, 20, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: '#ff6a5a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
    g.add(SP.beam);
  }

  // ===================================================================== a small apartment, 2017
  const apt = new THREE.Group();
  const AP = {};
  {
    const g = apt;
    ground(g, toon('#ffffff', {map: woodTex('#8a5a3a', 51, [6, 6])}), 30);
    const paper = toon('#ffffff', {map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#d9c9a8';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(120,80,40,0.15)';
      for (let y = 16; y < h; y += 48) for (let x = (y / 48) % 2 ? 24 : 0; x < w; x += 48) {
        c.beginPath();
        c.arc(x, y, 8, 0, Math.PI * 2);
        c.fill();
      }
    }, [5, 3])});
    g.add(at(solid(new THREE.BoxGeometry(10, 4.2, 0.2), paper, 0.03), 0, 2.1, -1.7));
    const win = window2(1.6, 1.4, '#e9a87a', '#f4efe4', 2, (c, w, h, b) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#6a7ab8');
      gr.addColorStop(1, '#f2a87a');
      c.fillStyle = gr;
      c.fillRect(b, b, w - 2 * b, h - 2 * b);
      c.fillStyle = '#4a4f68';
      for (let i = 0; i < 4; i++) c.fillRect(b + 10 + i * 70, h * (0.35 + 0.1 * (i % 2)), 54, h);
      c.fillStyle = '#ffe7a0';
      for (let i = 0; i < 24; i++) c.fillRect(b + 18 + (i % 4) * 70 + (i % 3) * 12, h * 0.5 + Math.floor(i / 4) * 20, 8, 8);
    });
    g.add(at(win.mesh, 1.6, 2.1, -1.58));
    const chair = new THREE.Group();
    chair.add(at(box(1.1, 0.5, 0.9, '#7a3b3b', 0.03), 0, 0.45, 0));
    chair.add(at(box(1.1, 1.0, 0.25, '#7a3b3b', 0.03), 0, 1.0, -0.38));
    for (const sd of [-1, 1]) chair.add(at(box(0.2, 0.75, 0.9, '#6a2f2f', 0.02), sd * 0.55, 0.6, 0));
    chair.position.set(-1.2, 0, -0.9);
    g.add(chair);
    g.add(at(box(0.6, 0.6, 0.5, '#5a3a22', 0.02), 0.2, 0.3, -1.2));
    AP.photo = sign(0.35, 0.28, 140, 112, (c, w, h) => {
      c.fillStyle = '#c9a46a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#5a6b3a';
      c.fillRect(14, 14, w - 28, h - 28);
      c.fillStyle = '#fbf6ec';
      c.beginPath();
      c.arc(w / 2, h * 0.45, 20, 0, Math.PI * 2);
      c.fill();
    });
    AP.photo.mesh.rotation.x = -0.2;
    g.add(at(AP.photo.mesh, 0.2, 0.75, -1.1));
    AP.lamp = glow('#ffd58a', 1.4, 0.45);
    g.add(at(AP.lamp, -2.4, 1.6, -1.2));
    g.add(at(cyl(0.03, 0.03, 1.6, INK, 6, 0), -2.4, 0.8, -1.3));
    g.add(at(solid(new THREE.ConeGeometry(0.28, 0.3, 12, 1, true), '#e8c75a', 0.015), -2.4, 1.72, -1.3));
    AP.petrov = mkChar('petrovOld', g);
  }

  const SETS_G = [bunker, space, apt];
  for (const grp of SETS_G) scene.add(grp);

  // ------------------------------------------------------------------- per-shot updates
  const bunkerUpd = (t, mode) => {
    const st = screenState(t);
    const pulse = st.alarm ? 0.5 + 0.5 * Math.sin(t * 9) : 0;
    scene.background = new THREE.Color('#141812');
    scene.fog = null;
    hemi.color.set(st.alarm ? '#ffd0c8' : '#e0eee4');
    hemi.groundColor.set('#3a3a34');
    hemi.intensity = 1.05;
    sun.color.set('#f4fff0');
    sun.intensity = 1.0;
    sun.position.set(0, 5, 6);
    warm.position.set(0, 3.5, -1.5);
    warm.color.set(st.alarm ? '#ff3b2f' : '#5affc8');
    warm.distance = 12;
    warm.intensity = st.alarm ? 2 + 4 * pulse : 1.2;
    B.screen.repaint(st, t);
    B.screenGlow.material.color.set(st.alarm ? '#ff3b2f' : st.clear ? '#3aff8a' : '#5affc8');
    B.screenGlow.material.opacity = st.alarm ? 0.25 + 0.2 * pulse : 0.18;
    B.lamps.forEach((l, i) => (l.material.opacity = st.alarm ? 0.9 * (0.5 + 0.5 * Math.sin(t * 9 + i * 1.6)) : 0));
    const mins = t >= T.twenty - 0.1 && t < SH.space2.start ? `00:${String(15 + Math.round(23 * prog(t, T.twenty - 0.1, T.nothing11, lin))).padStart(2, '0')}` : t >= T.alarm ? '00:15' : '00:14';
    B.clock.repaint(mode === 'hook' ? '00:15' : mins);
    // the handset lifts on "phone"
    const lift = mode === 'call' && t > T.phone - 0.1 ? 1 : 0;
    B.handset.visible = !lift;
    B.news.show(-0.75, 1.55, 1.9, mode === 'news' ? pop(t, T.weeks - 0.2, 0.35) : 0, 0.06);
    B.folder.show(0.55, 1.3, 1.4, mode === 'secret' ? pop(t, T.secret - 0.2, 0.35) * 0.6 : 0, -0.05);
    // the crew
    B.crew.forEach((ch, i) => {
      ch.place(ch.x, 0, ch.z, mode !== 'secret');
      let s = {expr: 'neutral', armL: [40, 140], armR: [40, 140], lookX: 0.4 * Math.sign(-ch.x), lookY: 0.5, blink: blink(t, ch.ph)};
      if (st.alarm) s = {...s, expr: t > T.five ? 'shock' : 'worried', sweat: t > T.five, lookX: Math.sign(-ch.x) * 0.8, lookY: 0.2, armL: i % 2 ? [150, 170] : [40, 140]};
      if (mode === 'call' || mode === 'doubt') s = {...s, expr: 'worried', lookX: Math.sign(-ch.x) * 0.9, lookY: 0.3};
      if (st.clear) s = {...s, expr: i % 2 ? 'laugh' : 'grin', armL: [150, 170], armR: [150, 170], talk: 0.5 + 0.5 * Math.sin(t * 18 + i), sweat: false};
      ch.draw(s);
    });
    B.petrov.place(0, 0, 0.55, true);
    let s = {expr: 'neutral', armL: [30, 20], armR: [30, 20], lookX: 0, lookY: 0.2, blink: blink(t, 0.8)};
    if (mode === 'hook') s = {...s, expr: t > T.decided - 0.1 ? 'serious' : 'shock', lookX: t > T.decided ? Math.sin((t - T.decided) * 10) * 0.8 : 0, lookY: -0.2, tilt: t > T.decided ? Math.sin((t - T.decided) * 10) * 4 : 0};
    else if (mode === 'intro') s = {...s, expr: 'neutral', armR: [40, 150], propR: 'mug', lookX: 0.2};
    else if (mode === 'news') s = {...s, expr: 'serious', armL: [60, 150], armR: [60, 150], lookX: -0.3, lookY: 0.5};
    else if (mode === 'alarm') s = {...s, expr: t > T.five ? 'shock' : 'worried', sweat: t > T.another, lookX: 0, lookY: -0.6, armL: t > T.five ? [100, 60] : [30, 20], armR: t > T.five ? [100, 60] : [30, 20]};
    else if (mode === 'orders') s = {...s, expr: t > T.team ? 'worried' : 'serious', sweat: true, lookX: t > T.team ? Math.sin(t * 3) * 0.7 : 0.2, lookY: 0.2};
    else if (mode === 'doubt') s = {...s, expr: 'think', armR: [60, 150], propR: 'finger', lookX: 0.5, lookY: -0.6};
    else if (mode === 'call') s = {...s, expr: t > T.fifty ? 'worried' : 'serious', sweat: t > T.fifty, armR: lift ? [130, 180] : [30, 20], propR: lift ? 'receiver' : null, lookX: -0.2, lookY: 0.2, talk: t > T.phone && t < L(8).b ? 0.5 + 0.5 * Math.sin(t * 20) : 0};
    else if (mode === 'wait') s = {...s, expr: t > T.nothing11 ? 'sad' : 'worried', sweat: t < T.nothing11, lookX: 0, lookY: -0.4, armL: t > T.nothing11 ? [60, 150] : [30, 20], armR: t > T.nothing11 ? [60, 150] : [30, 20]};
    else if (mode === 'secret') s = {...s, expr: 'sad', lookX: 0.3, lookY: 0.5};
    B.petrov.draw(s);
  };

  const spaceUpd = (t, mode) => {
    scene.background = new THREE.Color('#03050f');
    scene.fog = null;
    hemi.color.set('#ffffff');
    hemi.groundColor.set('#202840');
    hemi.intensity = 0.7;
    sun.color.set('#fff4e0');
    sun.intensity = 2.2;
    sun.position.set(8, 4, 6);
    warm.intensity = 0;
    SP.globe.rotation.set(0.55, 1.0 + t * 0.01, 0);
    SP.sat.rotation.set(0.3, t * 0.2, 0.15);
    SP.sat.position.set(0.6, 1.2 + Math.sin(t) * 0.05, 6.2);
    // the satellite looks down; on "sunlight" a glint off the clouds fools it
    const gk = mode === 'space2' ? prog(t, T.sunlight - 0.2, T.sunlight + 0.4, easeOutCubic) : 0;
    const gp = P.set(-0.9, 1.6, 3.55);
    SP.glint.position.copy(gp);
    SP.glint.scale.setScalar(0.6 + 2.4 * gk * (0.9 + 0.1 * Math.sin(t * 20)));
    SP.glint.material.opacity = gk;
    SP.beam.position.copy(SP.sat.position);
    SP.beam.lookAt(gp);
    SP.beam.scale.set(1, 1, SP.sat.position.distanceTo(gp));
    SP.beam.material.opacity = mode === 'space2' ? 0.15 * gk : 0.08;
    SP.beam.material.color.set(mode === 'space2' ? '#fff0a0' : '#5affc8');
  };

  const aptUpd = (t) => {
    scene.background = new THREE.Color('#2a2220');
    scene.fog = null;
    hemi.color.set('#ffe8d0');
    hemi.groundColor.set('#5a4a3a');
    hemi.intensity = 1.15;
    sun.color.set('#ffd8b0');
    sun.intensity = 1.3;
    sun.position.set(3, 5, 6);
    warm.position.set(-2.2, 1.6, -0.6);
    warm.color.set('#ffd58a');
    warm.intensity = 1.6;
    warm.distance = 6;
    AP.petrov.place(0.9, 0, -0.5);
    AP.petrov.draw({expr: t > T.hero - 0.2 ? 'grin' : 'neutral', armL: [30, 20], armR: [30, 20], lookX: -0.3, lookY: 0.1, blink: blink(t, 0.6)});
  };

  const SETS = {
    hook: {g: bunker, upd: (t) => bunkerUpd(t, 'hook'), cam: camPath([
      [0, 0.1, 1.55, 2.4, 0.0, 1.24, 0.55, 44],
      [T.launched, 0.3, 1.9, 3.8, 0.0, 1.8, 0.0, 48],
      [T.decided, 0.0, 1.5, 2.1, 0.0, 1.22, 0.55, 42],
      [SH.hook.end, 0.0, 1.5, 1.95, 0.0, 1.22, 0.55, 41],
    ])},
    intro: {g: bunker, upd: (t) => bunkerUpd(t, 'intro'), cam: camPath([
      [SH.intro.start, 4.5, 3.6, 5.5, 0.0, 2.0, -2.0, 52],
      [T.stanislav, 1.2, 1.8, 3.6, 0.0, 1.5, 0.3, 48],
      [SH.intro.end, 0.6, 1.7, 3.0, 0.0, 1.45, 0.4, 46],
    ])},
    space1: {g: space, upd: (t) => spaceUpd(t, 'space1'), cam: camPath([
      [SH.space1.start, 2.4, 2.2, 9.0, 0.3, 1.0, 5.0, 46],
      [SH.space1.end, 1.8, 2.0, 8.5, 0.3, 1.0, 5.0, 46],
    ])},
    news: {g: bunker, upd: (t) => bunkerUpd(t, 'news'), cam: camPath([
      [SH.news.start, 0.2, 1.8, 4.0, 0.0, 1.6, 0.4, 48],
      [T.weeks + 0.2, -0.5, 1.7, 3.3, -0.6, 1.5, 1.3, 46],
      [SH.news.end, -0.6, 1.65, 3.1, -0.7, 1.5, 1.4, 44],
    ])},
    alarm: {g: bunker, upd: (t) => bunkerUpd(t, 'alarm'), cam: camPath([
      [SH.alarm.start, 0.0, 1.6, 2.6, 0.0, 1.45, 0.5, 46],
      [T.screen, 0.6, 2.0, 2.4, 0.0, 2.6, -4.8, 52],
      [T.one, 0.0, 2.6, 1.0, 0.0, 3.0, -4.8, 52],
      [T.five, 0.0, 2.8, 0.4, 0.0, 3.1, -4.8, 52],
      [SH.alarm.end, 0.0, 2.7, 0.6, 0.0, 3.0, -4.8, 52],
    ])},
    orders: {g: bunker, upd: (t) => bunkerUpd(t, 'orders'), cam: camPath([
      [SH.orders.start, 0.0, 1.5, 2.2, 0.0, 1.22, 0.55, 44],
      [T.strike, 0.0, 1.5, 1.95, 0.0, 1.22, 0.55, 42],
      [T.team, -2.0, 2.4, 4.4, -0.6, 1.4, -1.0, 50],
      [SH.orders.end, -2.4, 2.4, 4.6, -0.8, 1.4, -1.2, 50],
    ])},
    doubt: {g: bunker, upd: (t) => bunkerUpd(t, 'doubt'), cam: camPath([
      [SH.doubt.start, 0.5, 1.6, 2.4, 0.0, 1.26, 0.55, 46],
      [T.why, 0.2, 1.55, 2.0, 0.0, 1.24, 0.55, 42],
      [T.radars, -1.6, 2.4, 1.6, -2.4, 3.6, -4.8, 52],
      [SH.doubt.end, -1.8, 2.5, 1.4, -2.4, 3.7, -4.8, 52],
    ])},
    call: {g: bunker, upd: (t) => bunkerUpd(t, 'call'), cam: camPath([
      [SH.call.start, 1.2, 1.6, 2.6, 0.4, 1.3, 0.8, 46],
      [T.phone + 0.3, 0.6, 1.55, 2.2, 0.1, 1.26, 0.55, 44],
      [T.fifty, 0.0, 1.5, 1.9, 0.0, 1.24, 0.55, 42],
      [T.hit9, 0.0, 2.0, 3.6, 0.0, 2.2, -2.0, 50],
      [T.right10, 4.3, 4.2, 1.0, 4.6, 4.5, -4.8, 46],
      [SH.call.end, 4.4, 4.3, 0.6, 4.6, 4.55, -4.8, 44],
    ])},
    wait: {g: bunker, upd: (t) => bunkerUpd(t, 'wait'), cam: camPath([
      [SH.wait.start, 4.3, 4.3, 0.4, 4.6, 4.6, -4.8, 44],
      [T.nothing11 - 0.2, 3.0, 3.0, 4.0, 1.5, 2.0, -2.0, 52],
      [SH.wait.end, 0.4, 1.8, 4.2, 0.0, 1.6, -0.5, 50],
    ])},
    space2: {g: space, upd: (t) => spaceUpd(t, 'space2'), cam: camPath([
      [SH.space2.start, 1.6, 2.6, 9.4, -0.3, 1.4, 4.0, 46],
      [T.sunlight + 0.3, 0.6, 2.2, 7.6, -0.6, 1.5, 3.8, 44],
      [SH.space2.end, 0.4, 2.1, 7.3, -0.7, 1.5, 3.8, 44],
    ])},
    secret: {g: bunker, upd: (t) => bunkerUpd(t, 'secret'), cam: camPath([
      [SH.secret.start, 0.6, 1.8, 3.6, 0.0, 1.5, 0.4, 48],
      [T.secret, 0.4, 1.7, 3.4, 0.25, 1.3, 0.8, 46],
      [SH.secret.end, 0.35, 1.68, 3.2, 0.25, 1.3, 0.8, 45],
    ])},
    apt: {g: apt, upd: aptUpd, cam: camPath([
      [SH.apt.start, 1.6, 1.8, 4.2, 0.4, 1.5, -0.8, 50],
      [T.hero, 1.1, 1.6, 2.8, 0.8, 1.45, -0.5, 46],
      [TL.duration, 1.0, 1.58, 2.6, 0.85, 1.45, -0.5, 45],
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
    [SH.intro.start + 0.15, T.satellites1 - 0.7, 'Near Moscow, 1983', 'Lt. Col. Stanislav Petrov'],
    [SH.apt.start + 0.15, TL.duration, '1939–2017', 'Stanislav Petrov'],
  ];
  const LBL = [
    [T.launched, T.decided - 0.1, 'NUCLEAR LAUNCH?'],
    [T.september, T.bunker, 'SEPT 26, 1983'],
    [T.weeks, SH.news.end, '269 KILLED'],
    [T.one, T.another, '1 MISSILE'],
    [T.another, T.five, '2 MISSILES'],
    [T.five, SH.alarm.end, '5 MISSILES'],
    [T.strike, SH.orders.start + 3.5, 'MINUTES TO DECIDE'],
    [T.why, T.radars - 0.1, 'ONLY 5?'],
    [T.false8, SH.call.start + 2.6, 'FALSE ALARM'],
    [T.fifty, T.hit9 + 0.4, '50/50'],
    [T.twenty, T.nothing11, '+23 MINUTES'],
    [T.sunlight, SH.space2.end, 'SUNLIGHT ON CLOUDS'],
    [T.medal, T.secret - 0.1, 'NO MEDAL'],
    [T.secret, SH.secret.end, 'SECRET UNTIL 1998'],
  ];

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
    flash.style.opacity = 0.3 * Math.exp(-Math.max(0, t - T.nothing11) * 4) * (t >= T.nothing11 && t < SH.space2.start ? 1 : 0);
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
