import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import {at, ball, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';

// Nicholas Winton: 669 children out of Prague in 1939, a secret kept for fifty years, and
// the 1988 TV audience that stood up. Franklin format, keyed to the narration's word
// timings. No Nazi symbols or likenesses on screen: the threat is dark clouds over Prague.
// render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'winton', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  six0: W(0, 'six'),
  nazis: W(0, 'nazis'),
  secret: W(0, 'secret'),
  fifty0: W(0, 'fifty'),
  nicholas: W(1, 'nicholas'),
  stock: W(1, 'stockbroker'),
  packing: W(1, 'packing'),
  ski: W(1, 'ski'),
  friend: W(2, 'friend'),
  called: W(2, 'called'),
  thousands: W(2, 'thousands'),
  freezing: W(2, 'freezing'),
  hitler: W(3, 'hitler'),
  grabbed: W(3, 'grabbed'),
  everyone: W(3, 'everyone'),
  canceled: W(4, 'canceled'),
  went: W(4, 'went'),
  britain: W(5, 'britain'),
  foster: W(5, 'foster'),
  fifty5: W(5, 'fifty'),
  hotel: W(6, 'hotel'),
  office: W(6, 'office'),
  photos: W(6, 'photos'),
  begged: W(6, 'begged'),
  permits: W(7, 'permits'),
  forged: W(7, 'forged'),
  march: W(8, 'march'),
  eight: W(8, 'eight'),
  six8: W(8, 'six'),
  biggest: W(9, 'biggest'),
  two9: W(9, 'two'),
  september: W(9, 'september'),
  war9: W(9, 'war'),
  never: W(9, 'never'),
  barely: W(10, 'barely'),
  scrapbook: W(10, 'scrapbook'),
  fifty10: W(10, 'fifty'),
  learn: W(11, 'learn'),
  wife: W(12, 'wife'),
  found: W(12, 'found'),
  bbc: W(12, 'bbc'),
  host: W(13, 'host'),
  held: W(13, 'held'),
  anyone: W(13, 'anyone'),
  nicholas13: W(13, 'nicholas'),
  please: W(14, 'please'),
  around: W(15, 'around'),
  stood: W(15, 'stood'),
  up15: W(15, 'up'),
};

const cutAt = (n) => L(n).a - 0.12;
const SHOTS = [
  {id: 'hook', start: 0},
  {id: 'london', start: cutAt(1)},
  {id: 'camp', start: T.thousands - 0.4},
  {id: 'leave', start: cutAt(4)},
  {id: 'office', start: cutAt(5)},
  {id: 'forge', start: cutAt(7)},
  {id: 'station', start: cutAt(8)},
  {id: 'attic', start: cutAt(10)},
  {id: 'studio', start: W(12, 'invited') - 0.15},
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

  // ===================================================================== the TV studio, 1988
  const studio = new THREE.Group();
  const SD = {};
  {
    const g = studio;
    ground(g, toon('#2b2f4a'), 60);
    const stageFloor = new THREE.Mesh(new THREE.CircleGeometry(3.4, 40), toon('#3a4a8a'));
    stageFloor.rotation.x = -Math.PI / 2;
    g.add(at(stageFloor, 1.6, 0.01, 3.3));
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.4, 40), new THREE.MeshBasicMaterial({color: '#ffd23f', toneMapped: false}));
    ring.rotation.x = -Math.PI / 2;
    g.add(at(ring, 1.6, 0.015, 3.3));
    SD.rowY = (r) => r * 0.35;
    SD.rowZ = (r) => -r * 1.1;
    for (let r = 1; r < 4; r++) g.add(at(box(13, SD.rowY(r), 1.1, '#3a3f66', 0.03), 0, SD.rowY(r) / 2, SD.rowZ(r)));
    g.add(at(box(13, 0.75, 0.12, '#1d2240', 0.03), 0, 0.375, 0.6));
    const seatBack = pool(new THREE.BoxGeometry(0.56, 0.62, 0.1), toon('#b23a48'), 60, g);
    const cushion = pool(new THREE.BoxGeometry(0.56, 0.12, 0.42), toon('#9a2f3c'), 60, g);
    seatBack.begin();
    cushion.begin();
    for (let r = 0; r < 4; r++) for (let x = -4.5; x <= 4.51; x += 0.75) {
      seatBack.push(x, SD.rowY(r) + 0.76, SD.rowZ(r) - 0.38);
      cushion.push(x, SD.rowY(r) + 0.44, SD.rowZ(r) - 0.12);
    }
    seatBack.end();
    cushion.end();
    // back wall: a bright, striped show set
    const wall = sign(16, 6.5, 1600, 650, (c, w, h) => {
      c.fillStyle = '#2a2f6a';
      c.fillRect(0, 0, w, h);
      const cols = ['#e05a47', '#ffd23f', '#3aa76d', '#5b8fc9', '#c96aa0'];
      for (let i = 0; i < 20; i++) {
        c.fillStyle = cols[i % 5];
        c.globalAlpha = 0.85;
        c.beginPath();
        c.moveTo(i * 90 - 100, h);
        c.lineTo(i * 90 - 40, h);
        c.lineTo(i * 90 + 260, 0);
        c.lineTo(i * 90 + 200, 0);
        c.fill();
      }
      c.globalAlpha = 1;
      c.fillStyle = 'rgba(20,22,50,0.55)';
      c.fillRect(0, h * 0.62, w, h * 0.38);
    });
    g.add(at(wall.mesh, 0, 3.25, -5.0));
    SD.lights = [];
    for (let i = 0; i < 9; i++) {
      const l = glow(['#ffe7a0', '#ffffff', '#a8d4ff'][i % 3], 1.3, 0.55);
      g.add(at(l, -6 + i * 1.5, 5.2, -4.6));
      SD.lights.push(l);
    }
    for (let i = 0; i < 2; i++) {
      const cam = new THREE.Group();
      cam.add(at(box(0.5, 0.42, 0.8, '#3a3d4d', 0.02), 0, 1.5, 0));
      cam.add(at(cyl(0.12, 0.14, 0.3, '#2b2d42', 10, 0.015).rotateX(Math.PI / 2), 0, 1.5, 0.52));
      for (const a of [0, 2.1, 4.2]) cam.add(at(box(0.05, 1.4, 0.05, '#2b2d42', 0.01).rotateZ(0.25).rotateY(a), Math.sin(a) * 0.15, 0.7, Math.cos(a) * 0.15));
      cam.position.set(i ? 4.6 : -4.0, 0, 4.2);
      cam.rotation.y = i ? 2.6 : -2.6;
      g.add(cam);
    }
    // the audience: the rescuer in row 1, the people he saved all around him
    const looks = ['aud1', 'aud2', 'aud3', 'aud4', 'suit', 'gran', 'wayneOld', 'grete', 'tee', 'mom20', 'aud1', 'aud3'];
    SD.crowd = [];
    let li = 0;
    for (let r = 0; r < 4; r++) for (let x = -3.0; x <= 3.01; x += 0.75) {
      if (r === 1 && Math.abs(x) < 0.01) continue;
      if (r === 0 && Math.abs(x) < 0.8) continue;
      if (r === 3 && Math.abs(x) > 2.3) continue;
      const ch = mkChar(looks[li++ % looks.length], g);
      ch.r = r;
      ch.x = x;
      ch.d = Math.hypot(x, (r - 1) * 1.2);
      ch.ph = hsh(li, 3) * 3;
      SD.crowd.push(ch);
    }
    SD.winton = mkChar('wintonOld', g);
    SD.host = mkChar('host', g);
  }

  // ===================================================================== a room: London flat, then the Prague hotel office
  const room = new THREE.Group();
  const R = {};
  {
    const g = room;
    ground(g, toon('#ffffff', {map: woodTex('#8a5a3a', 13, [6, 6])}), 30);
    R.paperMat = toon('#ffffff', {map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.08)';
      for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 12, h);
      c.fillStyle = 'rgba(0,0,0,0.1)';
      for (let y = 20; y < h; y += 64) for (let x = 22; x < w; x += 64) {
        c.beginPath();
        c.arc(x, y, 6, 0, Math.PI * 2);
        c.fill();
      }
    }, [5, 3])});
    g.add(at(solid(new THREE.BoxGeometry(10, 4.2, 0.2), R.paperMat, 0.03), 0, 2.1, -1.7));
    g.add(at(box(10, 0.9, 0.24, '#5a3a22', 0.03), 0, 0.45, -1.62));
    R.winLondon = window2(1.5, 1.3, '#2c3a6e', '#f4efe4', 2, (c, w, h, b) => {
      c.fillStyle = '#ffd98a';
      c.beginPath();
      c.arc(w * 0.78, h * 0.25, 16, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#1b2244';
      c.fillRect(b, h * 0.72, w - 2 * b, h * 0.28 - b);
      // a clock tower over the roofs
      c.fillRect(w * 0.3, h * 0.25, 34, h * 0.5);
      c.beginPath();
      c.moveTo(w * 0.3 - 6, h * 0.25);
      c.lineTo(w * 0.3 + 17, h * 0.1);
      c.lineTo(w * 0.3 + 40, h * 0.25);
      c.fill();
      c.fillStyle = '#ffe9a8';
      c.beginPath();
      c.arc(w * 0.3 + 17, h * 0.33, 10, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 40; i++) c.fillRect(b + hsh(i, 1) * (w - 2 * b), b + hsh(i, 2) * (h * 0.7), 3, 3);
    });
    R.winPrague = window2(1.5, 1.3, '#1d2650', '#f4efe4', 2, (c, w, h, b) => {
      c.save();
      c.translate(b, b);
      spires(c, w - 2 * b, h - 2 * b, '#0f1430', 1);
      c.restore();
      c.fillStyle = '#ffe7a0';
      for (let i = 0; i < 18; i++) c.fillRect(b + hsh(i, 4) * (w - 2 * b), h * 0.7 + hsh(i, 5) * h * 0.2, 4, 5);
    });
    g.add(at(R.winLondon.mesh, 1.9, 2.1, -1.58));
    g.add(at(R.winPrague.mesh, 1.9, 2.1, -1.585));
    // London decor: table with an open suitcase, skis, a candlestick phone
    R.london = new THREE.Group();
    g.add(R.london);
    R.london.add(at(box(1.5, 0.08, 0.8, '#7a4a2a', 0.02), -0.9, 0.8, -0.6));
    for (const [x, z] of [[-1.55, -0.9], [-0.25, -0.9], [-1.55, -0.3], [-0.25, -0.3]]) R.london.add(at(box(0.07, 0.8, 0.07, '#5a3a22', 0.01), x, 0.4, z));
    R.london.add(at(box(0.9, 0.3, 0.55, '#8a5a2b', 0.025), -0.9, 0.99, -0.6));
    R.lid = new THREE.Group();
    R.lid.add(at(box(0.9, 0.05, 0.55, '#8a5a2b', 0.02), 0, 0, -0.275));
    R.lid.position.set(-0.9, 1.15, -0.88);
    R.lid.rotation.x = -1.9;
    R.london.add(R.lid);
    R.london.add(at(box(0.8, 0.06, 0.45, '#c96a5a', 0.01), -0.9, 1.15, -0.6));
    R.skis = cutout(R.london, 0.5, 2.0, (c, w, h) => {
      for (const x of [w * 0.32, w * 0.62]) {
        c.beginPath();
        c.moveTo(x - 12, h - 10);
        c.lineTo(x - 12, 40);
        c.quadraticCurveTo(x, 6, x + 12, 40);
        c.lineTo(x + 12, h - 10);
        c.closePath();
        c.fillStyle = '#d64545';
        c.fill();
        ink(c, 6);
      }
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(w * 0.15, h * 0.2);
      c.lineTo(w * 0.1, h - 6);
      c.moveTo(w * 0.85, h * 0.2);
      c.lineTo(w * 0.9, h - 6);
      c.stroke();
    }, {flat: true});
    R.london.add(at(box(0.6, 0.75, 0.5, '#6b4226', 0.02), 1.1, 0.375, -1.2));
    R.phone = cutout(R.london, 0.34, 0.6, (c, w, h) => {
      c.fillStyle = '#2b2d42';
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.ellipse(w / 2, h - 16, w * 0.38, 12, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillRect(w / 2 - 7, h * 0.3, 14, h * 0.62);
      c.beginPath();
      c.ellipse(w / 2, h * 0.28, w * 0.2, 14, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(w * 0.78, h * 0.25);
      c.lineTo(w * 0.86, h * 0.62);
      c.lineWidth = 12;
      c.stroke();
      c.beginPath();
      c.ellipse(w * 0.84, h * 0.66, 10, 16, 0.2, 0, Math.PI * 2);
      c.fillStyle = '#2b2d42';
      c.fill();
      c.lineWidth = 5;
      c.stroke();
    });
    R.ring = cutout(R.london, 0.7, 0.45, (c, w, h) => {
      c.strokeStyle = INK;
      c.lineWidth = 10;
      for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) {
        c.beginPath();
        c.arc(w / 2, h * 0.7, 60 + i * 40, sd < 0 ? Math.PI * 1.1 : Math.PI * 1.65, sd < 0 ? Math.PI * 1.35 : Math.PI * 1.9);
        c.stroke();
      }
    }, {center: true});
    // Prague office decor: a desk, a typewriter, a wall of photos, permits and a stamp
    R.office = new THREE.Group();
    g.add(R.office);
    R.office.add(at(box(2.4, 0.09, 1.0, '#6b4226', 0.025), 0, 0.84, 0.1));
    R.office.add(at(box(2.3, 0.8, 0.08, '#5a3a22', 0.025), 0, 0.42, 0.58));
    const tw = new THREE.Group();
    tw.add(at(box(0.6, 0.18, 0.45, '#2b2d42', 0.02), 0, 0.09, 0));
    tw.add(at(cyl(0.05, 0.05, 0.66, '#3a3d4d', 10, 0.01).rotateZ(Math.PI / 2), 0, 0.22, -0.15));
    const twPaper = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.4), new THREE.MeshBasicMaterial({color: '#fffaf0'}));
    tw.add(at(twPaper, 0, 0.42, -0.17));
    tw.position.set(-0.6, 0.885, 0.0);
    R.office.add(tw);
    R.office.add(at(cyl(0.05, 0.1, 0.35, '#e8b53a', 8, 0.012), 0.95, 1.06, -0.15));
    R.office.add(at(solid(new THREE.CylinderGeometry(0.06, 0.24, 0.14, 12, 1, true), '#2f7a4f', 0.015), 0.95, 1.28, -0.15));
    R.lamp = glow('#ffe7a0', 1.4, 0.5);
    R.office.add(at(R.lamp, 0.95, 1.15, -0.05));
    R.photos = [];
    const photoTex = Array.from({length: 8}, (_, i) =>
      canvasTex(120, 150, (c, w, h) => {
        c.fillStyle = '#f4efe4';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#c9c2b0';
        c.fillRect(10, 10, w - 20, h - 46);
        kidFace(c, w / 2, h * 0.42, 30, i);
        c.fillStyle = '#5a4a3a';
        c.fillRect(22, h - 28, w - 44, 7);
        c.strokeStyle = INK;
        c.lineWidth = 5;
        c.strokeRect(2, 2, w - 4, h - 4);
      }),
    );
    for (let i = 0; i < 40; i++) {
      const col = i % 8, row = Math.floor(i / 8);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.375), new THREE.MeshBasicMaterial({map: photoTex[(i * 5) % 8], toneMapped: false}));
      m.position.set(-2.45 + col * 0.36 + (hsh(i, 1) - 0.5) * 0.05, 3.05 - row * 0.44 + (hsh(i, 2) - 0.5) * 0.05, -1.585 + i * 0.0002);
      m.rotation.z = (hsh(i, 3) - 0.5) * 0.2;
      R.office.add(m);
      R.photos.push(m);
    }
    R.reqs = cutout(R.office, 0.75, 0.62, (c, w, h) => {
      c.fillStyle = '#fffaf0';
      c.beginPath();
      c.rect(8, 8, w - 16, h - 16);
      c.fill();
      ink(c, 8);
      ttext(c, 'TO ENTER BRITAIN:', w / 2, h * 0.18, 26, INK, 900, 0.86);
      c.strokeStyle = '#2f7a4f';
      c.lineWidth = 8;
      for (const y of [0.45, 0.72]) {
        c.beginPath();
        c.moveTo(w * 0.1, h * y);
        c.lineTo(w * 0.15, h * y + 10);
        c.lineTo(w * 0.24, h * y - 10);
        c.stroke();
      }
      ttext(c, 'FOSTER FAMILY', w * 0.6, h * 0.45, 26, INK, 900, 0.66);
      ttext(c, '£50 GUARANTEE', w * 0.6, h * 0.72, 26, INK, 900, 0.66);
    });
    R.permit = sign(0.55, 0.42, 330, 252, (c, w, h, k = 0) => {
      c.fillStyle = '#efe6cf';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.strokeRect(4, 4, w - 8, h - 8);
      ttext(c, 'ENTRY PERMIT', w / 2, 36, 36, INK, 900, 0.86);
      c.fillStyle = '#9a8f80';
      for (let i = 0; i < 4; i++) c.fillRect(30, 70 + i * 26, w - 60 - (i % 2) * 60, 8);
      kidFace(c, w - 60, h - 64, 30, 2);
      if (k > 0) {
        c.save();
        c.globalAlpha = 0.85 * k;
        c.translate(w * 0.36, h * 0.72);
        c.rotate(-0.25);
        c.strokeStyle = '#c0392b';
        c.lineWidth = 7;
        c.beginPath();
        c.arc(0, 0, 46, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.arc(0, 0, 34, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = '#c0392b';
        c.font = '900 22px Inter';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('OK', 0, 0);
        c.restore();
      }
    });
    R.permit.mesh.rotation.x = -Math.PI / 2;
    R.permit.mesh.rotation.z = 0.08;
    R.office.add(at(R.permit.mesh, 0.25, 0.892, 0.25));
    R.letters = [0, 1, 2, 3, 4].map(() =>
      cutout(R.office, 0.36, 0.25, (c, w, h) => {
        c.fillStyle = '#fbf3df';
        c.beginPath();
        c.rect(8, 8, w - 16, h - 16);
        c.fill();
        ink(c, 6);
        c.beginPath();
        c.moveTo(8, 8);
        c.lineTo(w / 2, h * 0.55);
        c.lineTo(w - 8, 8);
        ink(c, 5);
        c.fillStyle = '#d64545';
        c.fillRect(w - 34, 14, 18, 22);
      }, {center: true}),
    );
    R.winton = mkChar('winton', g);
  }

  // ===================================================================== the refugee camp outside Prague, winter
  const camp = new THREE.Group();
  const C = {};
  {
    const g = camp;
    ground(g, toon('#ffffff', {map: canvasTex(256, 256, (c) => {
      c.fillStyle = '#e9eef6';
      c.fillRect(0, 0, 256, 256);
      const r = rng(4);
      for (let i = 0; i < 300; i++) {
        c.fillStyle = r() > 0.5 ? 'rgba(150,170,200,0.18)' : 'rgba(255,255,255,0.6)';
        c.beginPath();
        c.ellipse(r() * 256, r() * 256, 4 + r() * 10, 2 + r() * 4, 0, 0, Math.PI * 2);
        c.fill();
      }
    }, [30, 30])}), 140);
    C.sky = sign(120, 40, 16, 256, (c, w, h, k = 0) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, lerpCol('#8aa4c8', '#2a2c3e', k));
      gr.addColorStop(0.7, lerpCol('#d7dfe9', '#5a4a5a', k));
      gr.addColorStop(1, lerpCol('#eef2f7', '#7a6070', k));
      c.fillStyle = gr;
      c.fillRect(0, 0, w, h);
    });
    g.add(at(C.sky.mesh, 0, 12, -40));
    const sky2 = sign(60, 9, 1500, 225, (c, w, h) => spires(c, w, h, '#7d879c', 1));
    sky2.mesh.material.transparent = true;
    g.add(at(sky2.mesh, 0, 4.0, -30));
    C.clouds = [0, 1, 2, 3, 4].map((i) =>
      cutout(g, 9, 3.2, (c, w, h) => {
        c.fillStyle = i % 2 ? '#3a3a4a' : '#2e2e3c';
        c.strokeStyle = INK;
        c.lineWidth = 10;
        const blobs = [[0.2, 0.62, 0.18], [0.38, 0.45, 0.24], [0.6, 0.5, 0.22], [0.8, 0.62, 0.17], [0.5, 0.7, 0.2]];
        for (const [x, y, r] of blobs) {
          c.beginPath();
          c.arc(w * x, h * y, h * r * 1.4, 0, Math.PI * 2);
          c.stroke();
        }
        for (const [x, y, r] of blobs) {
          c.beginPath();
          c.arc(w * x, h * y, h * r * 1.4 - 4, 0, Math.PI * 2);
          c.fill();
        }
      }, {flat: true, center: true}),
    );
    const r = rng(12);
    const tentMat = '#c9b48a';
    for (let i = 0; i < 16; i++) {
      const x = (r() - 0.5) * 18, z = -2.5 - r() * 14;
      if (Math.abs(x) < 2 && z > -4) continue;
      const s = 0.8 + r() * 0.5;
      const tent = solid(new THREE.ConeGeometry(1.1 * s, 1.5 * s, 4), i % 3 ? tentMat : '#a8946a', 0.035);
      tent.rotation.y = Math.PI / 4 + (r() - 0.5) * 0.4;
      g.add(at(tent, x, 0.75 * s, z));
      const flap = new THREE.Mesh(new THREE.PlaneGeometry(0.4 * s, 0.7 * s), new THREE.MeshBasicMaterial({color: '#2a2420'}));
      g.add(at(flap, x, 0.35 * s, z + 0.8 * s));
    }
    C.fires = [[-2.4, -3.2], [2.8, -5.5]].map(([x, z]) => {
      g.add(at(cyl(0.3, 0.26, 0.7, '#5a5f6e', 12, 0.02), x, 0.35, z));
      const f = glow('#ff9a3a', 1.8, 0.7);
      g.add(at(f, x, 0.9, z));
      return f;
    });
    C.snow = pool(new THREE.SphereGeometry(0.03, 5, 4), new THREE.MeshBasicMaterial({color: '#ffffff'}), 420, g);
    C.people = [['refA', -1.1, 0.6], ['kid1', -0.55, 0.9, 1.25], ['refB', 0.2, 0.5], ['kid2', 0.75, 0.95, 1.2], ['kid3', -1.7, 1.1, 1.2], ['kid4', 1.4, 0.8, 1.25]].map(([look, x, z, h]) => {
      const ch = mkChar(look, g, h || 1.9);
      ch.x = x;
      ch.z = z;
      return ch;
    });
  }

  // ===================================================================== the station: eight trains, and the ninth
  const station = new THREE.Group();
  const D = {};
  {
    const g = station;
    ground(g, toon('#ffffff', {map: canvasTex(256, 256, (c) => {
      c.fillStyle = '#9a9488';
      c.fillRect(0, 0, 256, 256);
      const r = rng(8);
      for (let i = 0; i < 900; i++) {
        c.fillStyle = `rgba(${r() > 0.5 ? '60,55,50' : '230,225,215'},0.15)`;
        c.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3);
      }
    }, [30, 30])}), 140);
    for (const z of [-1.38, -0.62]) g.add(at(box(140, 0.09, 0.09, '#7a7f8a', 0), 0, 0.13, z));
    D.ties = pool(new THREE.BoxGeometry(0.22, 0.08, 1.3), toon('#5a4a3a'), 260, g);
    D.ties.begin();
    for (let x = -70; x < 70; x += 0.55) D.ties.push(x, 0.04, -1.0);
    D.ties.end();
    g.add(at(box(18, 0.32, 2.4, '#b9b0a0', 0.03), 0, 0.16, 1.2));
    g.add(at(box(18, 0.05, 0.18, '#e8c75a', 0), 0, 0.33, 0.09));
    // station roof on columns
    for (let x = -8; x <= 8; x += 4) g.add(at(cyl(0.08, 0.1, 3.6, '#4a4f5c', 8, 0.015), x, 2.12, 2.1));
    const roof = at(box(18, 0.14, 3.4, '#5a3a3a', 0.03), 0, 3.95, 1.0);
    roof.rotation.x = -0.08;
    g.add(roof);
    D.lamps = [-6, -2, 2, 6].map((x) => {
      g.add(at(cyl(0.12, 0.2, 0.2, '#2b2d42', 10, 0.01), x, 3.7, 1.6));
      const l = glow('#ffe7a0', 1.2, 0.6);
      g.add(at(l, x, 3.55, 1.6));
      return l;
    });
    D.sky = sign(120, 40, 16, 256, (c, w, h, k = 0) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, lerpCol('#7fa6d6', '#3a1a26', k));
      gr.addColorStop(0.7, lerpCol('#e9d6b8', '#a83a2a', k));
      gr.addColorStop(1, lerpCol('#f4e6c8', '#d8683a', k));
      c.fillStyle = gr;
      c.fillRect(0, 0, w, h);
    });
    g.add(at(D.sky.mesh, 0, 12, -40));
    const town = sign(70, 10, 1400, 200, (c, w, h) => spires(c, w, h, '#6d6a78', 1));
    town.mesh.material.transparent = true;
    g.add(at(town.mesh, 0, 4.5, -28));
    // the departures board
    D.board = sign(2.4, 2.9, 480, 580, (c, w, h, n = 0, cancel = 0, hi = 0) => {
      c.fillStyle = '#1d2233';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = INK;
      c.lineWidth = 12;
      c.strokeRect(6, 6, w - 12, h - 12);
      ttext(c, 'PRAGUE → LONDON', w / 2, 44, 40, '#ffd23f', 900, 0.86);
      const rows = ['14 MAR', '19 MAR', '20 MAR', '27 MAR', '1 JUL', '18 JUL', '29 JUL', '2 AUG', '1 SEP'];
      rows.forEach((d, i) => {
        const y = 100 + i * 52;
        const on = i < 8 ? i < n : true;
        c.globalAlpha = on ? 1 : 0.35;
        if (i === 8 && hi > 0) {
          c.fillStyle = `rgba(255,210,63,${0.25 * hi})`;
          c.fillRect(16, y - 24, w - 32, 48);
        }
        c.font = '900 30px Inter';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillStyle = '#f4efe4';
        c.fillText(`${i + 1}`, 30, y);
        c.fillText(d, 80, y);
        c.textAlign = 'right';
        if (i < 8) {
          c.fillStyle = on ? '#7dffa0' : '#f4efe4';
          c.fillText(on ? 'LEFT ✓' : '—', w - 30, y);
        } else {
          c.fillStyle = cancel ? '#ff6b5a' : '#ffd23f';
          c.fillText(cancel ? 'CANCELLED' : '250 KIDS', w - 30, y);
        }
        c.globalAlpha = 1;
      });
    });
    g.add(at(D.board.mesh, -4.6, 2.3, 2.6));
    D.boardGlow = glow('#ff5a4a', 3.2, 0);
    g.add(at(D.boardGlow, -4.6, 2.3, 2.7));
    // the train: three coaches with children at the windows, and the engine
    D.train = new THREE.Group();
    g.add(D.train);
    D.wheels = [];
    const wheel = (x, z, rr, col) => {
      const w = new THREE.Group();
      w.add(solid(new THREE.CylinderGeometry(rr, rr, 0.12, 16).rotateX(Math.PI / 2), col, 0.02));
      w.add(at(box(rr * 1.7, 0.07, 0.14, '#e8c75a', 0), 0, 0, 0));
      w.position.set(x, rr + 0.04, z);
      w.r = rr;
      D.train.add(w);
      D.wheels.push(w);
    };
    [-3.6, 0, 3.6].forEach((cx, i) => {
      D.train.add(at(box(3.3, 0.24, 1.2, '#2b2d42', 0.02), cx, 0.46, -1.0));
      D.train.add(at(box(3.4, 1.7, 1.5, '#3f6f5a', 0.035), cx, 1.43, -1.0));
      const roofM = at(solid(new THREE.CylinderGeometry(0.8, 0.8, 3.5, 16, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), '#2a4a3c', 0.03), cx, 2.28, -1.0);
      roofM.scale.set(1, 0.3, 1);
      D.train.add(roofM);
      const side = sign(3.3, 1.0, 660, 200, (c, w, h) => {
        c.fillStyle = '#3f6f5a';
        c.fillRect(0, 0, w, h);
        for (let k = 0; k < 5; k++) {
          const x = 40 + k * 124;
          c.fillStyle = '#ffe7a0';
          c.fillRect(x, 26, 96, 120);
          kidFace(c, x + 48, 104, 30, i * 5 + k);
          // a waving hand
          c.strokeStyle = INK;
          c.lineWidth = 7;
          c.beginPath();
          c.moveTo(x + 78, 140);
          c.lineTo(x + 90, 80);
          c.stroke();
          c.fillStyle = INK;
          c.beginPath();
          c.arc(x + 90, 76, 8, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = INK;
          c.lineWidth = 8;
          c.strokeRect(x, 26, 96, 120);
        }
        c.fillStyle = '#e8c75a';
        c.fillRect(0, 168, w, 8);
      });
      D.train.add(at(side.mesh, cx, 1.5, -0.243));
      for (const dx of [-1.15, -0.7, 0.7, 1.15]) wheel(cx + dx, -0.36, 0.22, '#2b2d42');
    });
    D.train.add(at(box(1.8, 1.3, 1.5, '#2b2d42', 0.035), 6.4, 1.15, -1.0));
    D.train.add(at(box(3.6, 0.3, 1.2, '#2b2d42', 0.02), 8.9, 0.6, -1.0));
    D.train.add(at(solid(new THREE.CylinderGeometry(0.58, 0.58, 2.7, 18).rotateZ(Math.PI / 2), '#2f3245', 0.035), 9.35, 1.35, -1.0));
    for (const x of [8.5, 9.5, 10.4]) D.train.add(at(solid(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 18).rotateZ(Math.PI / 2), '#e8b53a', 0), x, 1.35, -1.0));
    D.train.add(at(box(1.4, 1.8, 1.55, '#7a2f2f', 0.035), 7.75, 1.55, -1.0));
    D.train.add(at(box(1.6, 0.12, 1.75, '#2b2d42', 0.025), 7.75, 2.5, -1.0));
    D.train.add(at(cyl(0.17, 0.26, 0.75, '#2b2d42', 10, 0.025), 10.2, 2.15, -1.0));
    const catcher = solid(new THREE.ConeGeometry(0.55, 0.6, 4).rotateZ(-Math.PI / 2), '#7a2f2f', 0.025);
    D.train.add(at(catcher, 11.0, 0.4, -1.0));
    for (const dx of [8.2, 9.2]) wheel(dx, -0.33, 0.42, '#7a2f2f');
    for (const dx of [6.0, 6.8]) wheel(dx, -0.36, 0.22, '#2b2d42');
    const puffTex = canvasTex(128, 128, (c) => {
      c.fillStyle = '#ffffff';
      c.strokeStyle = 'rgba(29,27,46,0.55)';
      c.lineWidth = 6;
      const B = [[64, 70, 40], [40, 60, 26], [88, 58, 28], [64, 44, 26]];
      for (const [x, y, rr] of B) {
        c.beginPath();
        c.arc(x, y, rr, 0, Math.PI * 2);
        c.stroke();
      }
      for (const [x, y, rr] of B) {
        c.beginPath();
        c.arc(x, y, rr - 2, 0, Math.PI * 2);
        c.fill();
      }
    });
    D.puffs = Array.from({length: 16}, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({map: puffTex, transparent: true, depthWrite: false}));
      g.add(s);
      return s;
    });
    // people on the platform: parents waving, then the children waiting for the ninth train
    D.parents = ['refA', 'refB', 'aud2', 'refA'].map((lk) => mkChar(lk, g));
    D.kids = ['kid1', 'kid2', 'kid3', 'kid4', 'kid2', 'kid1', 'kid4', 'kid3'].map((lk) => mkChar(lk, g, 1.2));
    D.crowd = cutout(g, 6, 1.4, (c, w, h) => {
      for (let i = 0; i < 26; i++) {
        const x = 40 + (i % 13) * ((w - 80) / 12) + (i >= 13 ? 30 : 0), y = i >= 13 ? h * 0.38 : h * 0.62;
        c.fillStyle = ['#7a6a5a', '#b04a5a', '#3f6f5a', '#c9a46a', '#5a5f6e'][i % 5];
        c.beginPath();
        c.roundRect(x - 34, y + 30, 68, 120, 26);
        c.fill();
        ink(c, 7);
        kidFace(c, x, y, 34, i);
      }
    }, {flat: true});
  }

  // ===================================================================== the attic, 1988
  const attic = new THREE.Group();
  const A = {};
  {
    const g = attic;
    ground(g, toon('#ffffff', {map: woodTex('#a07a4e', 31, [5, 5])}), 30);
    const rafterMat = toon('#ffffff', {map: woodTex('#c89a62', 33, [1, 4])});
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
    g.add(at(box(9.2, 0.3, 0.1, '#b88a52', 0.025), 0, HR + 0.05, 0));
    const sheath = toon('#ffffff', {map: woodTex('#6a4a2e', 35, [4, 2]), side: THREE.DoubleSide});
    const th = Math.atan2(EV, HR);
    for (const sd of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(9.4, len), sheath);
      p.rotation.x = sd < 0 ? th : -th;
      p.position.set(0, HR / 2 + 0.12, (sd * EV) / 2 + sd * 0.1);
      g.add(p);
    }
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-EV, 0);
    gableShape.lineTo(EV, 0);
    gableShape.lineTo(0, HR);
    gableShape.closePath();
    const gabMat = toon('#ffffff', {map: woodTex('#7a5634', 37, [0.4, 0.4]), side: THREE.DoubleSide});
    for (const gx of [-4.5, 4.5]) {
      const gab = new THREE.Mesh(new THREE.ShapeGeometry(gableShape), gabMat);
      gab.rotation.y = Math.PI / 2;
      g.add(at(gab, gx, 0, 0));
    }
    const gw = window2(0.9, 0.65, '#cfe8ff', '#f4efe4', 2);
    gw.mesh.rotation.y = Math.PI / 2;
    g.add(at(gw.mesh, -4.48, 1.5, 0));
    A.winGlow = glow('#cfe8ff', 2.6, 0.4);
    g.add(at(A.winGlow, -4.3, 1.5, 0));
    // the trunk with the scrapbook
    A.trunk = new THREE.Group();
    A.trunk.add(at(box(1.2, 0.6, 0.65, '#6b4226', 0.03), 0, 0.3, 0));
    for (const x of [-0.45, 0.45]) A.trunk.add(at(box(0.08, 0.62, 0.67, '#3a3d4d', 0.01), x, 0.3, 0));
    A.lid = new THREE.Group();
    A.lid.add(at(solid(new THREE.CylinderGeometry(0.33, 0.33, 1.2, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), '#7a4a2a', 0.025), 0, 0, 0.325));
    A.lid.position.set(0, 0.6, -0.325);
    A.trunk.add(A.lid);
    A.trunk.add(at(box(0.16, 0.18, 0.05, '#e8b53a', 0.01), 0, 0.52, 0.335));
    A.trunk.position.set(0.2, 0, 0.2);
    g.add(A.trunk);
    g.add(at(box(0.6, 0.45, 0.5, '#c99a62', 0.025), 2.1, 0.225, -0.6));
    g.add(at(box(0.5, 0.35, 0.45, '#b98a52', 0.025), 2.35, 0.625, -0.6));
    g.add(at(box(0.7, 0.4, 0.5, '#c99a62', 0.025), -2.6, 0.2, -0.4));
    A.book = cutout(g, 1.2, 0.85, (c, w, h) => {
      for (const sd of [-1, 1]) {
        c.beginPath();
        c.moveTo(w / 2, h * 0.12);
        c.quadraticCurveTo(w / 2 + sd * w * 0.22, h * 0.05, w / 2 + sd * w * 0.47, h * 0.09);
        c.lineTo(w / 2 + sd * w * 0.47, h * 0.9);
        c.quadraticCurveTo(w / 2 + sd * w * 0.22, h * 0.85, w / 2, h * 0.94);
        c.closePath();
        c.fillStyle = '#f4ead2';
        c.fill();
        ink(c, 9);
      }
      for (let i = 0; i < 6; i++) {
        const x = w * (0.15 + (i % 3) * 0.12), y = h * (0.3 + Math.floor(i / 3) * 0.32);
        c.fillStyle = '#c9c2b0';
        c.fillRect(x - 26, y - 34, 52, 64);
        kidFace(c, x, y - 6, 18, i);
        c.strokeStyle = INK;
        c.lineWidth = 3;
        c.strokeRect(x - 26, y - 34, 52, 64);
      }
      c.save();
      c.font = '900 22px Inter';
      c.fillStyle = INK;
      c.textAlign = 'center';
      c.fillText('CHILDREN', w * 0.73, h * 0.2);
      c.restore();
      c.fillStyle = '#7a6a5a';
      for (let i = 0; i < 9; i++) c.fillRect(w * 0.58, h * 0.3 + i * 18, w * 0.3 - (i % 3) * 12, 5);
    });
    A.motes = pool(new THREE.SphereGeometry(0.012, 4, 3), new THREE.MeshBasicMaterial({color: '#fff6d0', toneMapped: false}), 50, g);
    A.grete = mkChar('grete', g);
  }

  const SETS_G = [studio, room, camp, station, attic];
  for (const grp of SETS_G) scene.add(grp);

  // ------------------------------------------------------------------- per-shot updates
  const studioLights = (bright = 1) => {
    scene.background = new THREE.Color('#141632');
    scene.fog = null;
    hemi.color.set('#e8ecff');
    hemi.groundColor.set('#3a3a5a');
    hemi.intensity = 1.25 * bright;
    sun.color.set('#fff2dc');
    sun.intensity = 1.6 * bright;
    sun.position.set(2, 6, 8);
    warm.intensity = 0;
  };
  const studioUpd = (t, finale) => {
    studioLights();
    SD.lights.forEach((l, i) => (l.material.opacity = 0.45 + 0.15 * Math.sin(t * 2 + i)));
    const seatY = (r) => SD.rowY(r) - 0.42;
    const standStart = T.around - 0.15;
    SD.crowd.forEach((ch) => {
      const t0 = standStart + ch.d * 0.22 + ch.ph * 0.08;
      const k = finale ? prog(t, t0, t0 + 0.45, easeOutBack) : 0;
      ch.place(ch.x, lerp(seatY(ch.r), SD.rowY(ch.r), k), SD.rowZ(ch.r) - 0.15);
      const up = k > 0.5;
      ch.draw({expr: up ? (ch.ph > 1.5 ? 'grin' : 'sad') : finale && t > T.anyone ? 'serious' : 'neutral', tear: up && ch.ph < 1.2, armL: [20, 10], armR: up && ch.ph > 2 ? [130, 160] : [20, 10], lookX: (0 - ch.x) * 0.25, lookY: up ? 0.3 : 0, blink: blink(t, ch.ph)});
    });
    SD.winton.place(0, seatY(1), SD.rowZ(1) - 0.15);
    let s = {expr: 'grin', blink: blink(t, 0.7), armL: [20, 10], armR: [20, 10], lookX: 0.2};
    if (!finale) {
      if (t > T.secret - 0.1) s = {...s, expr: 'smug', shh: true, lookX: 0.1};
    } else {
      if (t > T.around + 0.1) s = {...s, expr: 'sad', tear: true, lookX: Math.sin((t - T.around) * 2.2) * 0.9, lookY: -0.2};
      else if (t > T.please - 0.1) s = {...s, expr: 'shock', lookX: 0.5};
      else if (t > T.anyone) s = {...s, expr: 'serious', lookX: 0.6};
      else s = {...s, expr: 'neutral', lookX: 0.6};
    }
    SD.winton.draw(s);
    SD.host.place(2.3, 0, 2.6, finale);
    if (finale) {
      const hold = t > T.held - 0.1;
      SD.host.draw({expr: t > T.please ? 'grin' : 'serious', talk: t > T.anyone && t < L(14).b ? 0.5 + 0.5 * Math.sin(t * 20) : 0, armR: hold ? [150, 165] : [30, 20], propR: hold ? 'bookOpen' : null, armL: [30, 20], lookX: -0.6, blink: blink(t, 1.3)});
    }
  };

  const roomUpd = (t, mode) => {
    const office = mode === 'office' || mode === 'forge';
    scene.background = new THREE.Color('#2a2220');
    scene.fog = null;
    hemi.color.set('#fff0dc');
    hemi.groundColor.set('#5a4a3a');
    hemi.intensity = office ? 1.1 : 1.25;
    sun.color.set('#ffe6c4');
    sun.intensity = 1.4;
    sun.position.set(3, 5, 6);
    warm.position.set(0.9, 1.6, 0.4);
    warm.intensity = office ? 2.0 : 0;
    warm.color.set('#ffd28a');
    R.paperMat.color.set(office ? '#e8d9b8' : '#cfe0c8');
    R.london.visible = !office;
    R.office.visible = office;
    R.winLondon.mesh.visible = !office;
    R.winPrague.mesh.visible = office;
    if (!office) {
      const ringing = t > T.called - 0.1 && t < SH.camp.start;
      const shake = ringing ? Math.sin(t * 60) * 0.04 : 0;
      R.phone.show(1.1 + shake, 0.75, -1.2, 1, shake * 2);
      R.ring.show(1.12, 1.45, -1.15, ringing ? pop(t, T.called - 0.1, 0.2) * (0.9 + 0.1 * Math.sin(t * 30)) : 0);
      const fall = prog(t, T.canceled, T.canceled + 0.45, (x) => clamp01(x) ** 2);
      R.skis.show(-2.4, 0, -1.45, 1);
      R.skis.rotation.set(0, 0, -0.12 - fall * 1.3);
      const leaving = mode === 'leave';
      const walk = leaving ? prog(t, T.went - 0.15, T.went + 0.9, lin) : 0;
      R.winton.place(lerp(0.0, 3.2, walk), 0, lerp(-0.5, 0.2, walk));
      let s = {expr: 'neutral', blink: blink(t, 0.4), armL: [30, 20], armR: [70, 120], lookX: -0.6};
      if (leaving) s = {expr: t > T.canceled ? 'serious' : 'think', armR: t > T.canceled + 0.3 ? [20, 5] : [60, 120], propR: t > T.canceled + 0.3 ? 'suitcase' : null, armL: [30, 20], lookX: 0.6, walk: walk > 0 && walk < 1 ? t * 11 : null, blink: blink(t, 0.4)};
      else if (t > T.called) s = {...s, expr: 'shock', armR: [30, 20], lookX: 0.8};
      else if (t > T.packing) s = {...s, expr: 'grin', armL: [60, 120], armR: [60, 120], propR: 'paper'};
      R.winton.draw(s);
      R.lid.rotation.x = leaving ? lerp(-1.9, 0, prog(t, T.canceled + 0.1, T.canceled + 0.4, easeOutCubic)) : -1.9;
      return;
    }
    // office: photos fill the wall, letters fly out, then the forgery
    R.photos.forEach((m, i) => {
      const k = pop(t, lerp(T.photos - 0.3, T.begged + 0.6, i / 39), 0.25);
      m.visible = k > 0.01;
      m.scale.setScalar(Math.max(0.01, k));
    });
    R.reqs.show(-0.15, 0.885, 0.05, mode === 'office' ? pop(t, T.foster - 0.2, 0.35) * (1 - smooth((t - T.hotel + 0.1) / 0.2)) : 0);
    R.letters.forEach((l, i) => {
      const t0 = T.begged + i * 0.18;
      const k = prog(t, t0, t0 + 0.9, easeInOutCubic);
      l.show(lerp(0.4, 2.2 + i * 0.1, k), lerp(1.2, 2.4 + 0.2 * Math.sin(i), k), lerp(0.2, -1.5, k), mode === 'office' && k > 0 && k < 1 ? 1 : 0, k * 5 + i);
    });
    const stampK = prog(t, T.forged - 0.05, T.forged + 0.1, (x) => clamp01(x));
    R.permit.repaint(mode === 'forge' ? stampK : 0);
    R.winton.place(0.05, 0, -0.45);
    let s = {expr: 'serious', blink: blink(t, 0.9), armL: [30, 20], armR: [30, 20], lookX: 0.3};
    if (mode === 'forge') {
      const lift = t < T.forged ? prog(t, T.permits, T.forged - 0.1, easeInOutCubic) : 1 - prog(t, T.forged - 0.1, T.forged, lin);
      s = {...s, expr: t > T.forged + 0.2 ? 'smug' : 'serious', armR: [lerp(60, 130, lift), lerp(150, 110, lift)], propR: 'stamp', lookX: 0.6, lookY: 0.4, tilt: t > T.forged + 0.2 ? 4 : 0};
    } else if (t > T.begged) s = {...s, expr: 'worried', armL: [150, 170], armR: [150, 170], lookX: 0.2};
    else if (t > T.photos - 0.2) s = {...s, expr: 'grin', armR: [150, 160], propR: 'paper', lookX: -0.6, lookY: -0.4};
    else if (t > T.foster) s = {...s, expr: 'worried', armL: [80, 150], lookX: 0.3, lookY: 0.5};
    R.winton.draw(s);
  };

  const campUpd = (t) => {
    const dk = prog(t, T.hitler - 0.2, T.grabbed + 0.8, easeInOutCubic);
    C.sky.repaint(dk * 0.85);
    scene.background = new THREE.Color(lerpCol('#c9d4e2', '#4a4050', dk));
    scene.fog = new THREE.Fog(lerpCol('#dfe6ef', '#6a5a66', dk), 14, 45);
    hemi.color.set(lerpCol('#eef4ff', '#b8a8b8', dk));
    hemi.groundColor.set('#6a7a8a');
    hemi.intensity = 1.25 - 0.3 * dk;
    sun.color.set('#e8f0ff');
    sun.intensity = 1.5 - 0.6 * dk;
    sun.position.set(-4, 6, 6);
    warm.intensity = 0;
    C.clouds.forEach((cl, i) => {
      const k = prog(t, T.hitler - 0.3 + i * 0.12, T.grabbed + 0.6 + i * 0.12, easeOutCubic);
      cl.show(lerp(-40 - i * 6, -13 + i * 6.5, k), 8.5 + (i % 2) * 2.2, -27 + i * 0.3, k > 0 ? 1.4 + 0.2 * (i % 3) : 0);
    });
    C.fires.forEach((f, i) => (f.material.opacity = 0.55 + 0.2 * Math.sin(t * 13 + i * 2)));
    C.snow.begin();
    for (let i = 0; i < 420; i++) {
      const sp = 0.6 + hsh(i, 2) * 0.5;
      const y = 7 - frac(t * sp / 7 + hsh(i, 1)) * 7;
      C.snow.push((hsh(i, 3) - 0.5) * 16 + Math.sin(t * 0.8 + i) * 0.25, y, 3 - hsh(i, 4) * 16);
    }
    C.snow.end();
    const scared = t > T.everyone - 0.1;
    C.people.forEach((ch, i) => {
      const shiver = Math.sin(t * 42 + i) * 0.006;
      ch.place(ch.x + shiver, 0, ch.z);
      const kid = ch.mesh.scale.x < 0.9;
      ch.draw({expr: scared ? (kid ? 'shock' : 'worried') : i % 2 ? 'sad' : 'worried', armL: kid ? [40, 140] : [60, 150], armR: kid ? [40, 140] : [60, 150], lookX: scared ? -0.5 : (i % 2 ? 0.4 : -0.3), lookY: scared ? -0.6 : 0.3, blink: blink(t, i * 0.7)});
    });
  };

  const trainX = (t) => {
    // train 1–8 leaves during line 8; the ninth just stands there
    if (t < T.biggest - 0.3) return lerp(0, 46, prog(t, T.march - 0.3, L(8).b + 0.2, (x) => clamp01(x) ** 2));
    return 0;
  };
  const stationUpd = (t) => {
    const ninth = t > T.biggest - 0.3;
    const warK = ninth ? prog(t, T.war9 - 0.15, T.war9 + 0.6, easeOutCubic) : 0;
    D.sky.repaint(warK);
    scene.background = new THREE.Color(lerpCol('#e9d6b8', '#6a2a2a', warK));
    scene.fog = new THREE.Fog(lerpCol('#e9dcc8', '#7a3a32', warK), 22, 80);
    hemi.color.set(lerpCol('#fff4e4', '#ffb0a0', warK));
    hemi.groundColor.set('#5a5050');
    hemi.intensity = 1.25 - 0.35 * warK;
    sun.color.set(lerpCol('#fff0d8', '#ff8a6a', warK));
    sun.intensity = 1.6 - 0.5 * warK;
    sun.position.set(4, 7, 8);
    warm.intensity = 0;
    const neverK = prog(t, T.never - 0.1, T.never + 0.6, easeInOutCubic);
    D.lamps.forEach((l, i) => (l.material.opacity = 0.6 * (1 - neverK) * (warK > 0 ? 0.6 + 0.4 * Math.sin(t * 9 + i) : 1)));
    const x = trainX(t);
    D.train.position.x = x;
    for (const w of D.wheels) w.rotation.z = -x / w.r;
    D.puffs.forEach((p, i) => {
      const period = 0.25 * D.puffs.length;
      const te = Math.floor((t - i * 0.25) / period) * period + i * 0.25;
      const age = t - te;
      const k = age / period;
      p.visible = !ninth;
      p.position.set(trainX(te) + 10.2 - k * 1.2, 2.5 + age * 1.0, -1.0 - age * 0.3);
      p.scale.setScalar(0.5 + age * 0.8);
      p.material.opacity = Math.max(0, 1 - k) * 0.9;
    });
    const n = Math.min(8, Math.floor(prog(t, T.march - 0.2, T.six8, lin) * 8.999));
    D.board.repaint(ninth ? 8 : n, t > T.war9 + 0.05 ? 1 : 0, ninth ? prog(t, T.september - 0.2, T.september + 0.3, lin) : 0);
    D.boardGlow.material.opacity = t > T.war9 ? 0.5 * Math.exp(-(t - T.war9) * 2) + 0.2 : 0;
    // parents wave the first trains off; the ninth train's children wait
    D.parents.forEach((ch, i) => {
      ch.place(-1.5 + i * 1.3, 0.32, 1.6 + (i % 2) * 0.3, !ninth);
      if (!ninth) ch.draw({expr: i % 2 ? 'sad' : 'worried', tear: i === 1, armR: [150 + 15 * Math.sin(t * 9 + i), 160], armL: [20, 10], lookX: 0.6, blink: blink(t, i)});
    });
    D.kids.forEach((ch, i) => {
      ch.place(-2.4 + i * 0.6 + (i % 2) * 0.15, 0.32, 1.2 + (i % 3) * 0.35, ninth);
      if (ninth) ch.draw({expr: warK > 0.5 ? (i % 2 ? 'shock' : 'sad') : 'neutral', armL: [20, 10], armR: [20, 10], propR: i % 3 === 0 ? 'suitcase' : null, lookX: warK > 0.5 ? -0.4 : 0.2, lookY: warK > 0.5 ? -0.5 : 0, blink: blink(t, i * 0.6)});
    });
    D.crowd.show(-0.3, 0.32, 0.55, ninth ? 1 : 0);
  };

  const flashFrom = new THREE.Vector3();
  const atticUpd = (t) => {
    scene.background = new THREE.Color('#1c140f');
    scene.fog = new THREE.Fog('#1c140f', 5, 16);
    hemi.color.set('#c9b8a0');
    hemi.groundColor.set('#3a2a20');
    hemi.intensity = 0.85;
    sun.color.set('#ffe6c0');
    sun.intensity = 0.6;
    sun.position.set(-4, 3, 3);
    warm.color.set('#ffe9b0');
    warm.position.set(0.2, 1.4, 1.0);
    const open = prog(t, T.found - 0.15, T.found + 0.45, easeOutCubic);
    warm.intensity = 2.2 * open;
    warm.distance = 5;
    A.lid.rotation.x = -2.0 * open;
    const lift = prog(t, T.found + 0.2, T.found + 0.8, easeOutBack);
    A.book.show(0.2, lerp(0.35, 1.0, lift), 0.4, lift > 0 ? 0.6 + 0.4 * lift : 0);
    A.motes.begin();
    for (let i = 0; i < 50; i++) {
      flashFrom.set((hsh(i, 1) - 0.5) * 4, frac(hsh(i, 2) + t * 0.03 * (0.5 + hsh(i, 6))) * 2.6, (hsh(i, 3) - 0.5) * 3);
      A.motes.push(flashFrom.x + Math.sin(t * 0.5 + i) * 0.2, flashFrom.y, flashFrom.z + Math.cos(t * 0.4 + i * 1.7) * 0.2);
    }
    A.motes.end();
    const gOn = t > L(12).a - 0.5;
    const walk = prog(t, L(12).a - 0.5, T.found - 0.2, lin);
    A.grete.place(lerp(-2.2, -0.6, walk), 0, 0.55, gOn);
    if (gOn) A.grete.draw({expr: t > T.found + 0.3 ? 'shock' : 'think', armL: t > T.found ? [70, 150] : [20, 10], armR: t > T.found ? [70, 150] : [20, 10], lookX: 0.6, lookY: 0.4, walk: walk > 0 && walk < 1 ? t * 10 : null, blink: blink(t, 0.5)});
  };

  const SETS = {
    hook: {g: studio, upd: (t) => studioUpd(t, false), cam: camPath([
      [0, 0.15, 1.45, 1.1, 0.0, 1.22, -1.4, 44],
      [T.nazis, 0.2, 1.45, 1.5, 0.0, 1.24, -1.4, 46],
      [T.secret, 0.1, 1.42, 0.95, 0.0, 1.26, -1.4, 42],
      [SH.hook.end, 0.08, 1.42, 0.85, 0.0, 1.27, -1.4, 41],
    ])},
    london: {g: room, upd: (t) => roomUpd(t, 'london'), cam: camPath([
      [SH.london.start, 1.2, 1.8, 4.2, 0.2, 1.3, -0.6, 48],
      [T.stock, 0.5, 1.6, 3.0, 0.0, 1.3, -0.6, 46],
      [T.ski - 0.1, -0.9, 1.7, 2.8, -1.3, 1.1, -0.9, 48],
      [T.called, 0.8, 1.6, 2.6, 0.7, 1.25, -0.9, 48],
      [SH.london.end, 0.9, 1.55, 2.3, 0.8, 1.25, -1.0, 46],
    ])},
    camp: {g: camp, upd: campUpd, cam: camPath([
      [SH.camp.start, 0.2, 1.6, 4.4, -0.1, 1.2, 0.6, 50],
      [T.freezing, 0.0, 1.4, 3.4, -0.1, 1.1, 0.7, 48],
      [T.hitler, 0.4, 2.4, 6.5, 0.0, 3.2, -10, 52],
      [T.everyone, 0.2, 1.7, 5.2, 0.0, 2.2, -6, 52],
      [SH.camp.end, -0.1, 1.45, 3.6, -0.2, 1.15, 0.7, 48],
    ])},
    leave: {g: room, upd: (t) => roomUpd(t, 'leave'), cam: camPath([
      [SH.leave.start, -0.8, 1.7, 3.6, -1.0, 1.2, -0.8, 50],
      [T.went, 0.6, 1.7, 3.8, 0.4, 1.3, -0.5, 50],
      [SH.leave.end, 2.0, 1.7, 3.6, 2.4, 1.3, -0.2, 48],
    ])},
    office: {g: room, upd: (t) => roomUpd(t, 'office'), cam: camPath([
      [SH.office.start, 0.4, 1.7, 3.2, -0.1, 1.2, 0.0, 48],
      [T.foster, 0.0, 1.55, 2.0, -0.15, 1.08, 0.05, 46],
      [T.hotel - 0.1, 0.1, 1.55, 1.9, -0.15, 1.1, 0.0, 46],
      [T.photos, 0.4, 2.0, 3.8, -0.9, 2.2, -1.5, 50],
      [T.begged + 0.3, -0.6, 2.1, 3.4, -1.2, 2.3, -1.5, 50],
      [SH.office.end, 0.5, 1.8, 3.4, 0.6, 1.6, -0.8, 50],
    ])},
    forge: {g: room, upd: (t) => roomUpd(t, 'forge'), cam: camPath([
      [SH.forge.start, 0.6, 1.55, 1.6, 0.2, 1.1, -0.2, 46],
      [T.forged - 0.1, 0.35, 1.55, 1.15, 0.25, 0.9, 0.25, 44],
      [SH.forge.end, 0.3, 1.5, 1.05, 0.25, 0.9, 0.25, 42],
    ])},
    station: {g: station, upd: stationUpd, cam: camPath([
      [SH.station.start, -2.4, 2.0, 6.0, -3.6, 2.1, 2.6, 48],
      [T.eight, 0.6, 1.9, 6.8, 1.0, 1.4, 0.0, 52],
      [T.six8, 3.0, 1.9, 6.6, 4.0, 1.5, 0.0, 52],
      [T.biggest, -0.4, 1.6, 4.6, -0.6, 1.0, 1.2, 50],
      [T.september, -3.3, 1.95, 5.2, -4.6, 2.0, 2.6, 46],
      [T.war9 + 0.2, -1.2, 2.1, 6.4, -1.0, 1.6, 0.4, 52],
      [SH.station.end, -0.6, 2.6, 8.2, -0.6, 1.8, 0.0, 54],
    ])},
    attic: {g: attic, upd: atticUpd, cam: camPath([
      [SH.attic.start, 1.4, 1.5, 3.4, 0.2, 0.6, 0.2, 50],
      [T.fifty10, 0.6, 1.1, 2.0, 0.2, 0.55, 0.2, 46],
      [T.learn, 0.6, 1.15, 2.1, 0.2, 0.5, 0.2, 46],
      [L(12).a, 0.55, 1.15, 2.0, 0.2, 0.55, 0.2, 46],
      [T.found + 0.2, 0.9, 1.45, 3.1, -0.2, 0.95, 0.4, 50],
      [SH.attic.end, 0.8, 1.5, 2.8, -0.1, 1.0, 0.4, 48],
    ])},
    studio: {g: studio, upd: (t) => studioUpd(t, true), cam: camPath([
      [SH.studio.start, 0.6, 2.4, 7.2, 0.3, 1.2, -1.2, 52],
      [T.host, 3.2, 1.75, 5.6, 2.3, 1.4, 2.6, 48],
      [T.held + 0.3, 3.0, 1.75, 5.2, 2.3, 1.5, 2.6, 46],
      [T.anyone + 0.3, 0.6, 1.6, 3.4, 0.0, 1.3, -1.3, 48],
      [T.please, 0.15, 1.45, 1.15, 0.0, 1.27, -1.4, 42],
      [T.around + 0.1, 0.2, 1.5, 1.6, 0.0, 1.3, -1.4, 44],
      [T.up15 + 0.2, 0.5, 2.1, 5.8, 0.0, 1.45, -1.8, 52],
      [TL.duration, 0.55, 2.3, 6.6, 0.0, 1.5, -1.9, 54],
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
    [SH.london.start + 0.15, T.packing - 0.1, 'London, 1938', 'Nicholas Winton, 29'],
    [SH.camp.start + 0.15, T.hitler - 0.2, 'Prague', 'refugee camps'],
    [SH.office.start + 0.15, T.foster - 0.2, 'Prague, 1939', 'his hotel room'],
    [L(12).a, T.found - 0.1, '1988', 'his wife, Grete'],
    [SH.studio.start + 0.15, T.held - 0.1, 'BBC, 1988', "That's Life!"],
  ];
  const LBL = [
    [T.six0, T.secret, '669 CHILDREN'],
    [T.fifty0, SH.hook.end, '50 YEARS'],
    [T.grabbed, T.everyone + 0.4, 'OCTOBER 1938'],
    [T.forged, SH.forge.end, 'FORGED'],
    [T.eight, T.six8, '8 TRANSPORTS'],
    [T.six8, T.biggest - 0.2, '669 CHILDREN'],
    [T.two9, T.war9 - 0.1, '250 CHILDREN'],
    [T.war9, SH.station.end, 'SEPT 1, 1939: WAR'],
    [SH.attic.start + 0.2, T.learn - 0.2, (t) => String(Math.round(lerp(1945, 1988, prog(t, SH.attic.start + 0.2, T.learn - 0.3, lin))))],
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
    flash.style.opacity = 0.45 * Math.exp(-Math.max(0, t - T.war9) * 5) * (t >= T.war9 && t < SH.attic.start ? 1 : 0) + 0.35 * Math.exp(-Math.max(0, t - T.stood) * 4) * (t >= T.stood ? 1 : 0);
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
