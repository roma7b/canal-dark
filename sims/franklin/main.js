import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from './stick.js';
import {at, blobShadow, box, cyl, sign, solid, toon} from '../loteria/world.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';

// Pilot, English: Benjamin Franklin's 200-year joke (compound interest).
// 2.5D format: 2D stick characters (stick.js) as billboards in a toon 3D world,
// one-word captions, a camera that never stops. Every beat is keyed to the
// narration's word timings, so a new voice take re-times the whole film.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'franklin', subtitle: ''}, director: {enabled: false}, watermark: ''};

const frac = (x) => x - Math.floor(x);
const hsh = (i, k = 0) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const pop = (t, t0, d = 0.35) => prog(t, t0, t0 + d, easeOutBack);
const inOut = (t, a, b, f = 0.25) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const pick = (t, keys) => keys.reduce((v, [k, x]) => (t >= k ? x : v), keys[0][1]);
const blink = (t, ph = 0) => frac((t + ph) / 3.3) < 0.05;

// ---------------------------------------------------------------- word timing
const LINES = [];
for (const w of WORDS) (LINES[w.line] ||= []).push(w);
const L = (n) => ({a: LINES[n][0].a, b: LINES[n][LINES[n].length - 1].b});
const W = (n, p, k = 0) => {
  const m = LINES[n].filter((x) => norm(x.w).startsWith(norm(p)));
  if (!m[k]) throw new Error(`word "${p}" #${k} not in line ${n}`);
  return m[k].a;
};
const WE = (n, p, k = 0) => LINES[n].filter((x) => norm(x.w).startsWith(norm(p)))[k].b;

const CAPS = [];
for (const ws of LINES) {
  for (let i = 0; i < ws.length; i++) {
    const g = [ws[i]];
    if (norm(ws[i].w).length <= 3 && i + 1 < ws.length && !/[.?!,]$/.test(ws[i].w)) g.push(ws[++i]);
    const next = ws[i + 1];
    CAPS.push({
      a: g[0].a - 0.04,
      b: next ? next.a - 0.04 : g[g.length - 1].b + 0.3,
      text: g.map((x) => x.w).join(' ').replace(/[.,]+$/, ''),
      hot: g.some((x) => TL.accent.includes(norm(x.w))),
    });
  }
}

const SHOTS = TL.shots.map((s, i) => ({...s, start: i === 0 ? 0 : (s.from[1] ? W(s.from[0], s.from[1]) : L(s.from[0]).a) - 0.12}));
SHOTS.forEach((s, i) => (s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].start : TL.duration));

/** keys: [t, px, py, pz, tx, ty, tz, fov?], eased between keys */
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

// ---------------------------------------------------------------- textures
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
  const sun = new THREE.DirectionalLight('#ffffff', 2.0);
  sun.position.set(-6, 7, 8);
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
    ch.mesh.material.opacity = 1;
    chars.push(ch);
    return ch;
  };

  const board = (w, h, ppu, paint, frame = '#6b4226') => {
    const g = new THREE.Group();
    const s = sign(w, h, Math.round(w * ppu), Math.round(h * ppu), paint);
    let key = null;
    g.add(at(box(w + 0.12, h + 0.12, 0.08, frame, 0.02), 0, 0, -0.05));
    g.add(at(s.mesh, 0, 0, 0.001));
    g.set = (k, ...args) => {
      if (k === key) return;
      key = k;
      s.repaint(...args);
    };
    return g;
  };
  const text = (c, str, x, y, size, col, weight = 900, align = 'center', strokeW = 0) => {
    c.font = `${weight} ${size}px Inter`;
    const fit = (c.canvas.width * 0.9) / (c.measureText(str).width + strokeW);
    if (fit < 1) c.font = `${weight} ${Math.floor(size * fit)}px Inter`;
    c.textAlign = align;
    c.textBaseline = 'middle';
    if (strokeW) {
      c.lineJoin = 'round';
      c.lineWidth = strokeW;
      c.strokeStyle = INK;
      c.strokeText(str, x, y);
    }
    c.fillStyle = col;
    c.fillText(str, x, y);
  };

  // coins
  const coinGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.034, 18);
  const goldMat = toon('#f2c14e');
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const coinPool = (n, parent, mat = goldMat) => {
    const m = new THREE.InstancedMesh(coinGeo, mat, n);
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
  /** coins thrown from a to b along an arc, staggered over [t0, t0 + dur] */
  const arcCoins = (pool, t, t0, dur, n, a, b, h, seed) => {
    for (let i = 0; i < n; i++) {
      const s0 = t0 + (i / n) * dur * 0.6;
      const k = (t - s0) / (dur * 0.4 + 0.25 * hsh(i, seed));
      if (k <= 0 || k >= 1) continue;
      const j = [(hsh(i, seed + 1) - 0.5) * 0.6, (hsh(i, seed + 2) - 0.5) * 0.3, (hsh(i, seed + 3) - 0.5) * 0.6];
      pool.push(lerp(a[0], b[0] + j[0], k), lerp(a[1], b[1] + j[1], k) + Math.sin(k * Math.PI) * h, lerp(a[2], b[2] + j[2], k), k * 9 + i, k * 5, i);
    }
  };

  const ground = (parent, mat, size = 120) => {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    g.rotation.x = -Math.PI / 2;
    parent.add(g);
    return g;
  };

  // chest: the fund. lid opens on k (0..1), padlock, inner glow
  const makeChest = (parent) => {
    const g = new THREE.Group();
    g.add(at(box(1.9, 0.62, 1.3, '#8d8a99', 0.035), 0, 0.31, 0));
    g.add(at(box(2.05, 0.1, 1.45, '#a7a4b3', 0.03), 0, 0.66, 0));
    const body = new THREE.Group();
    body.position.y = 0.71;
    g.add(body);
    body.add(at(box(1.5, 0.72, 0.95, '#8a5a2b', 0.035), 0, 0.36, 0));
    for (const x of [-0.55, 0.55]) body.add(at(box(0.12, 0.74, 0.97, '#e8b53a', 0.02), x, 0.36, 0));
    body.add(at(box(1.52, 0.1, 0.97, '#e8b53a', 0.02), 0, 0.06, 0));
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.82), new THREE.MeshBasicMaterial({color: '#ffd166', toneMapped: false}));
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.66;
    body.add(inner);
    const mound = coinPool(60, body);
    mound.begin();
    const r = rng(9);
    for (let i = 0; i < 60; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.5;
      mound.push(Math.cos(a) * d * 1.2, 0.68 + (0.5 - d) * 0.25 + r() * 0.04, Math.sin(a) * d * 0.7, (r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6);
    }
    mound.end();
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.72, -0.475);
    body.add(lidPivot);
    const lidGeo = new THREE.CylinderGeometry(0.475, 0.475, 1.5, 16, 1, false, 0, Math.PI);
    lidGeo.rotateZ(Math.PI / 2);
    lidGeo.rotateX(-Math.PI / 2);
    const lid = solid(lidGeo, '#9a6532', 0.035);
    lid.position.set(0, 0, 0.475);
    lidPivot.add(lid);
    for (const x of [-0.55, 0.55]) {
      const bandGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.12, 16, 1, false, 0, Math.PI);
      bandGeo.rotateZ(Math.PI / 2);
      bandGeo.rotateX(-Math.PI / 2);
      lidPivot.add(at(solid(bandGeo, '#e8b53a', 0.02), x, 0, 0.475));
    }
    const lock = new THREE.Group();
    lock.add(at(box(0.3, 0.3, 0.12, '#c9a227', 0.025), 0, 0, 0));
    lock.add(at(solid(new THREE.TorusGeometry(0.1, 0.03, 6, 14, Math.PI), '#9aa0ad', 0.015), 0, 0.15, 0));
    lock.add(at(box(0.05, 0.1, 0.02, INK, 0), 0, -0.02, 0.07));
    lock.position.set(0, 0.62, 0.5);
    body.add(lock);
    const gl = glow('#ffcf5a', 1.8, 0);
    gl.position.set(0, 1.5, 0);
    g.add(gl);
    const webs = [];
    const webTex = canvasTex(256, 256, (c) => {
      c.strokeStyle = 'rgba(235,235,245,0.85)';
      c.lineWidth = 3;
      for (let i = 0; i < 7; i++) {
        c.beginPath();
        c.moveTo(0, 0);
        const a = (i / 6) * (Math.PI / 2);
        c.lineTo(Math.cos(a) * 250, Math.sin(a) * 250);
        c.stroke();
      }
      for (let r2 = 40; r2 < 250; r2 += 42) {
        c.beginPath();
        c.arc(0, 0, r2, 0, Math.PI / 2);
        c.stroke();
      }
    });
    for (const [x, sx] of [[-0.75, 1], [0.75, -1]]) {
      const wbm = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({map: webTex, transparent: true, opacity: 0, depthWrite: false}));
      wbm.position.set(x + sx * 0.3 * -1, 1.12, 0.49);
      wbm.scale.x = sx;
      wbm.rotation.z = Math.PI;
      body.add(wbm);
      webs.push(wbm);
    }
    parent.add(g);
    return {
      g,
      body,
      lock,
      set(open, {glowK = open, shake = 0, lockOn = 1, lockFly = 0, dust = 0} = {}) {
        lidPivot.rotation.x = -open * 1.9;
        inner.visible = mound.visible = open > 0.02;
        gl.material.opacity = 0.55 * Math.min(1.6, glowK);
        body.rotation.z = shake;
        lock.visible = lockOn > 0.01;
        lock.scale.setScalar(Math.max(0.01, lockOn));
        lock.position.set(lockFly * 0.6, 0.62 + lockFly * 1.2 - lockFly * lockFly * 1.6, 0.5 + lockFly * 0.8);
        lock.rotation.z = lockFly * 5;
        webs.forEach((w) => (w.material.opacity = dust));
      },
    };
  };

  // ---------------------------------------------------------------- town pieces
  const facadeTex = (col, cols, rows, seed, w, h) => {
    const pw = Math.round(w * 110), ph = Math.round(h * 110);
    const paint = (emit) => (c) => {
      c.fillStyle = emit ? '#000000' : col;
      c.fillRect(0, 0, pw, ph);
      if (!emit) {
        c.globalAlpha = 0.12;
        c.fillStyle = '#000';
        for (let y = 0; y < ph; y += 14) c.fillRect(0, y, pw, 2);
        c.globalAlpha = 1;
        c.fillStyle = '#efe6d2';
        c.fillRect(0, 0, pw, 18);
      }
      const ww = 46, wh = 64, gx = pw / cols, gy = (ph - 150) / rows;
      for (let r = 0; r < rows; r++)
        for (let k = 0; k < cols; k++) {
          const x = gx * (k + 0.5) - ww / 2, y = 40 + gy * r + (gy - wh) / 2;
          const lit = hsh(seed * 31 + r * 7 + k, 4) > 0.45;
          if (emit) {
            if (lit) {
              c.fillStyle = '#ffd27a';
              c.fillRect(x + 5, y + 5, ww - 10, wh - 10);
            }
            continue;
          }
          c.fillStyle = '#f4eee0';
          c.fillRect(x - 5, y - 5, ww + 10, wh + 10);
          c.fillStyle = lit ? '#ffd27a' : '#2e3550';
          c.fillRect(x + 4, y + 4, ww - 8, wh - 8);
          c.fillStyle = '#f4eee0';
          c.fillRect(x + ww / 2 - 2, y, 4, wh);
          c.fillRect(x, y + wh / 2 - 2, ww, 4);
          c.fillStyle = '#2f3a2e';
          c.fillRect(x - 16, y - 4, 10, wh + 8);
          c.fillRect(x + ww + 6, y - 4, 10, wh + 8);
        }
      if (!emit) {
        c.fillStyle = '#3a2a20';
        c.fillRect(pw / 2 - 30, ph - 110, 60, 110);
        c.fillStyle = '#f4eee0';
        c.fillRect(pw / 2 - 40, ph - 118, 80, 10);
      }
    };
    return [canvasTex(pw, ph, paint(false)), canvasTex(pw, ph, paint(true))];
  };
  const houseMats = [];
  const house = (w, h, d, col, seed, roof = '#3d4057') => {
    const g = new THREE.Group();
    g.add(at(box(w, h, d, col, 0.05), 0, h / 2, 0));
    const [map, emap] = facadeTex(col, Math.max(2, Math.round(w / 1.0)), Math.max(1, Math.round((h - 1.4) / 1.25)), seed, w, h);
    const fm = new THREE.MeshToonMaterial({map, emissiveMap: emap, emissive: '#ffffff', emissiveIntensity: 0.5});
    houseMats.push(fm);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fm);
    front.position.set(0, h / 2, d / 2 + 0.01);
    g.add(front);
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2 - 0.2, 0);
    sh.lineTo(w / 2 + 0.2, 0);
    sh.lineTo(0, w * 0.38);
    sh.closePath();
    const rg = new THREE.ExtrudeGeometry(sh, {depth: d + 0.3, bevelEnabled: false});
    rg.translate(0, 0, -(d + 0.3) / 2);
    g.add(at(solid(rg, roof, 0.05), 0, h, 0));
    g.add(at(box(0.4, 1.0, 0.4, col, 0.04), w * 0.28, h + w * 0.2, -d * 0.1));
    return g;
  };
  const roundTree = (s = 1) => {
    const g = new THREE.Group();
    g.add(at(cyl(0.1, 0.14, 1.2, '#6b4426', 6, 0.03), 0, 0.6, 0));
    const r = rng(Math.round(s * 100));
    for (let i = 0; i < 3; i++) {
      const b = solid(new THREE.IcosahedronGeometry(0.55 + r() * 0.2, 1), i % 2 ? '#3f8f4f' : '#4fa35c', 0.04);
      g.add(at(b, (r() - 0.5) * 0.5, 1.5 + i * 0.3, (r() - 0.5) * 0.4));
    }
    g.scale.setScalar(s);
    return g;
  };
  const lamp = (parent, x, z) => {
    const g = new THREE.Group();
    g.add(at(cyl(0.05, 0.07, 2.6, INK, 6, 0), 0, 1.3, 0));
    g.add(at(box(0.32, 0.4, 0.32, '#2b2d42', 0.02), 0, 2.75, 0));
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), new THREE.MeshBasicMaterial({color: '#ffe3a1', toneMapped: false}));
    g.add(at(b, 0, 2.75, 0));
    g.add(at(solid(new THREE.ConeGeometry(0.28, 0.22, 4), '#2b2d42', 0.02), 0, 3.05, 0));
    const gl = glow('#ffc46b', 1.6, 0.7);
    g.add(at(gl, 0, 2.75, 0));
    parent.add(at(g, x, 0, z));
    return gl;
  };

  const SETS = {};
  const tagEl = {};

  // ===================================================================== square (Boston)
  const square = new THREE.Group();
  const SQ = {};
  {
    const g = square;
    const cobble = canvasTex(512, 512, (c) => {
      c.fillStyle = '#5c4f4a';
      c.fillRect(0, 0, 512, 512);
      const r = rng(5);
      for (let y = 0; y < 16; y++)
        for (let x = -1; x < 13; x++) {
          const ox = (y % 2) * 21;
          c.fillStyle = `hsl(${18 + r() * 14},${10 + r() * 10}%,${46 + r() * 12}%)`;
          c.beginPath();
          c.roundRect(x * 42 + ox + 3, y * 32 + 3, 36, 26, 10);
          c.fill();
        }
    }, [26, 26]);
    ground(g, new THREE.MeshToonMaterial({map: cobble}));
    // houses ring
    const cols = ['#b5543c', '#a8473a', '#c46a4a', '#8e3b32', '#b8653f', '#9c4a36'];
    const ring = [
      [-7.2, -6.5, 3.2, 5.4, 3, 0.25], [-3.9, -7.4, 3.0, 6.2, 3, 0], [-0.8, -7.8, 2.8, 5.0, 3, 0], [2.2, -7.6, 3.0, 5.8, 3, 0], [5.4, -7.0, 3.2, 5.2, 3, -0.15],
      [8.4, -5.2, 3.0, 5.6, 3, -0.6], [-9.6, -3.4, 3.0, 5.0, 3, 0.8], [9.8, -1.6, 3.0, 4.8, 3, -1.1], [-10.2, 0.6, 3.0, 5.6, 3, 1.2], [-6.8, -11, 3.4, 6.0, 3, 0], [6.8, -11.4, 3.2, 6.6, 3, 0],
    ];
    ring.forEach(([x, z, w, h, d, ry], i) => {
      const hs = house(w, h, d, cols[i % cols.length], i + 1);
      hs.position.set(x, 0, z);
      hs.rotation.y = ry;
      g.add(hs);
    });
    // church steeple
    const st = new THREE.Group();
    st.add(at(box(2.4, 7.5, 2.4, '#f1ece0', 0.05), 0, 3.75, 0));
    st.add(at(box(1.7, 2.2, 1.7, '#f1ece0', 0.04), 0, 8.6, 0));
    st.add(at(solid(new THREE.ConeGeometry(1.0, 3.6, 8), '#3d4057', 0.05), 0, 11.5, 0));
    const clockFace = sign(1.2, 1.2, 240, 240, (c) => {
      c.fillStyle = '#fbf6ec';
      c.beginPath();
      c.arc(120, 120, 112, 0, Math.PI * 2);
      c.fill();
      c.lineWidth = 14;
      c.strokeStyle = INK;
      c.stroke();
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(120, 120);
      c.lineTo(120, 44);
      c.moveTo(120, 120);
      c.lineTo(170, 140);
      c.stroke();
    });
    st.add(at(clockFace.mesh, 0, 8.7, 0.86));
    st.position.set(3.2, 0, -13.5);
    g.add(st);
    [[-4.6, -3.6, 1.1], [5.2, -3.2, 1.0], [-6.2, 2.4, 1.2], [6.6, 1.2, 1.1]].forEach(([x, z, s]) => g.add(at(roundTree(s), x, 0, z)));
    SQ.lamps = [lamp(g, -3.4, 1.6), lamp(g, 3.6, 1.9), lamp(g, -4.4, -4.6), lamp(g, 4.8, -4.8)];

    // modern towers behind the old town (rise during the last century)
    const towerTex = (seed, cw, ch) =>
      canvasTex(256, 512, (c) => {
        c.fillStyle = '#26345e';
        c.fillRect(0, 0, 256, 512);
        for (let y = 0; y < ch; y++)
          for (let x = 0; x < cw; x++) {
            c.fillStyle = hsh(seed * 13 + y * cw + x, 2) > 0.55 ? '#ffd98a' : hsh(seed + y + x * 3, 5) > 0.5 ? '#3b5288' : '#1c2647';
            c.fillRect(8 + x * (240 / cw), 8 + y * (496 / ch), 240 / cw - 8, 496 / ch - 8);
          }
      });
    SQ.towers = [];
    const tw = [[-8, -20, 3.2, 16], [-3.5, -24, 3.6, 22], [1.2, -22, 3.0, 26], [5.5, -25, 4.0, 19], [10, -21, 3.2, 14], [-12, -26, 4, 18], [14, -27, 4.2, 24], [-1.5, -32, 5, 30], [8, -34, 4.4, 28]];
    tw.forEach(([x, z, w, h], i) => {
      const mat = new THREE.MeshBasicMaterial({map: towerTex(i + 3, Math.round(w * 1.4), Math.round(h * 0.9)), toneMapped: false});
      const geo = new THREE.BoxGeometry(w, h, w);
      geo.translate(0, h / 2, 0);
      const m = solid(geo, mat, 0.06);
      m.position.set(x, 0, z);
      m.userData = {i};
      g.add(m);
      SQ.towers.push(m);
    });

    // trade school (built with the first payout)
    const school = house(4.0, 4.4, 3.0, '#c9774e', 77, '#2f3a52');
    const schoolSign = sign(2.6, 0.55, 520, 110, (c, w, h) => {
      c.fillStyle = '#1d2a4a';
      c.fillRect(0, 0, w, h);
      text(c, 'TRADE SCHOOL', w / 2, h / 2 + 3, 64, '#ffd23f');
    });
    school.add(at(schoolSign.mesh, 0, 3.9, 1.53));
    school.position.set(-5.4, 0, -3.2);
    school.rotation.y = 0.45;
    g.add(school);
    SQ.school = school;

    SQ.chest = makeChest(g);
    SQ.coins = coinPool(420, g);

    // the lock / year board
    const yb = board(1.5, 0.95, 300, (c, w, h, st = {}) => {
      c.fillStyle = '#f6ecd4';
      c.fillRect(0, 0, w, h);
      c.lineWidth = 14;
      c.strokeStyle = INK;
      c.strokeRect(14, 14, w - 28, h - 28);
      if (st.kind === 'lock') {
        text(c, 'LOCKED', w / 2, h * 0.3, 74, '#c0392b');
        text(c, st.label, w / 2, h * 0.66, 104, INK);
      } else if (st.kind === 'year') {
        text(c, 'YEAR', w / 2, h * 0.27, 60, '#7a5a3a');
        text(c, String(st.y), w / 2, h * 0.64, 150, INK);
      }
    });
    const post = new THREE.Group();
    post.add(at(cyl(0.05, 0.05, 2.5, '#6b4226', 6, 0.02), 0, 1.25, -0.08));
    post.add(at(yb, 0, 2.55, 0));
    post.position.set(-1.65, 0, -0.65);
    post.rotation.y = 0.2;
    g.add(post);
    SQ.post = post;
    SQ.yb = yb;

    // loan desk
    const desk = new THREE.Group();
    desk.add(at(box(1.6, 0.08, 0.8, '#7a4a22', 0.025), 0, 0.82, 0));
    desk.add(at(box(1.5, 0.78, 0.7, '#6b4226', 0.025), 0, 0.39, 0));
    const pct = board(0.8, 0.5, 300, (c, w, h) => {
      c.fillStyle = '#fffaf0';
      c.fillRect(0, 0, w, h);
      text(c, '5%', w / 2, h * 0.46, 120, '#2a7d50');
      text(c, 'INTEREST', w / 2, h * 0.84, 34, INK, 800);
    });
    pct.set('x');
    desk.add(at(pct, 0.45, 1.18, 0.05));
    SQ.pct = pct;
    desk.position.set(2.9, 0, -0.1);
    desk.rotation.y = -0.35;
    g.add(desk);
    SQ.desk = desk;
    SQ.papers = [];
    for (let i = 0; i < 7; i++) {
      const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.28), new THREE.MeshToonMaterial({color: '#fffaf0', side: THREE.DoubleSide}));
      g.add(pp);
      SQ.papers.push(pp);
    }

    // Franklin's math vs reality
    const mathB = board(1.7, 1.45, 260, (c, w, h, k = 0) => {
      c.fillStyle = '#24533f';
      c.fillRect(0, 0, w, h);
      const base = h - 70;
      const b1 = 0.86 * k * (base - 80), b2 = 0.17 * k * (base - 80);
      c.fillStyle = '#ffd23f';
      c.fillRect(w * 0.14, base - b1, w * 0.3, b1);
      c.fillStyle = '#ff6b6b';
      c.fillRect(w * 0.56, base - b2, w * 0.3, b2);
      c.fillStyle = '#f4f4f4';
      c.fillRect(30, base, w - 60, 6);
      text(c, "FRANKLIN'S", w * 0.29, base + 22, 30, '#f4f4f4', 800);
      text(c, 'MATH', w * 0.29, base + 50, 30, '#f4f4f4', 800);
      text(c, 'REALITY', w * 0.71, base + 36, 32, '#f4f4f4', 800);
    }, '#8a5a2b');
    mathB.position.set(-2.55, 1.55, -0.3);
    mathB.rotation.y = 0.5;
    const easel = new THREE.Group();
    for (const sx of [-0.6, 0.6]) easel.add(at(box(0.07, 2.2, 0.07, '#6b4226', 0.02), sx, 1.0, -0.05).rotateZ(sx * -0.12));
    easel.position.set(-2.55, 0, -0.35);
    easel.rotation.y = 0.5;
    g.add(mathB, easel);
    SQ.mathB = mathB;
    SQ.easel = easel;

    SQ.halo = solid(new THREE.TorusGeometry(0.28, 0.045, 6, 20), '#ffd23f', 0.015);
    SQ.halo.rotation.x = Math.PI / 2;
    g.add(SQ.halo);

    SQ.money = board(2.2, 0.72, 340, (c, w, h) => {
      c.fillStyle = '#2a7d50';
      c.fillRect(0, 0, w, h);
      c.lineWidth = 16;
      c.strokeStyle = '#ffd23f';
      c.strokeRect(14, 14, w - 28, h - 28);
      text(c, '$6,000,000+', w / 2, h / 2 + 6, 148, '#ffffff', 900, 'center', 18);
    }, '#ffd23f');
    SQ.money.set('x');
    g.add(SQ.money);

    SQ.ben = mkChar('franklin', g);
    SQ.lady = mkChar('lady', g, 1.75);
    SQ.town = mkChar('town', g);
    SQ.baker = mkChar('baker', g, 1.8);
    SQ.worker = mkChar('worker', g, 1.8);
    SQ.clerk = mkChar('clerk', g);
    SQ.mod = ['suit', 'hoodie', 'tee', 'tourist', 'suit'].map((n, i) => mkChar(n, g, i === 4 ? 1.7 : 1.85));
    SQ.burst = coinPool(320, g);
  }
  const skyDusk = gradTex([[0, '#2c2f6e'], [0.55, '#9a5c8f'], [1, '#f6a65e']]);
  const skyNight = gradTex([[0, '#070a24'], [0.6, '#1b2456'], [1, '#3d3f7e']]);
  const moon = glow('#fff6dc', 9, 0.95);
  moon.position.set(-14, 22, -60);
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(2.0, 32), new THREE.MeshBasicMaterial({color: '#fff8e6', toneMapped: false, fog: false}));
  moonDisc.position.set(-14, 22, -60.1);
  square.add(moon, moonDisc);
  const starPts = (() => {
    const n = 220, pos = new Float32Array(n * 3), r = rng(21);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (r() - 0.5) * 160;
      pos[i * 3 + 1] = 18 + r() * 60;
      pos[i * 3 + 2] = -70 - r() * 10;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({color: '#ffffff', size: 0.35, transparent: true, opacity: 0, fog: false}));
  })();
  square.add(starPts);

  // ---------------------------------------------------------------- square timing
  const T = {
    drop: W(0, 'thousand') + 0.25,
    slam: W(0, 'made'),
    lock: W(0, 'nobody'),
    spend0: W(0, 'spend'),
    two: W(0, 'two'),
    young: W(5, 'young'),
    five: W(5, 'five'),
    touch: W(5, 'touch'),
    hundred5: W(5, 'hundred'),
    spendMost: W(6, 'spend'),
    rest6: W(6, 'rest'),
    another6: W(6, 'another'),
    dies: W(7, 'dies'),
    borrow: W(7, 'borrowers'),
    mis: W(7, 'mismanaged'),
    ninety: W(8, 'ninety'),
    fund: W(8, 'fund'),
    behind: W(8, 'behind'),
    cities: W(9, 'cities'),
    share: W(9, 'share'),
    rest9: W(9, 'rest'),
    century: W(9, 'century'),
    what: W(10, 'what'),
    clock: W(10, 'clock'),
    ranout: W(10, 'out'),
    up13: W(13, 'up'),
    gifts: W(13, 'gifts'),
    six: W(13, 'six'),
    dollars: W(13, 'dollars'),
  };
  const yearAt = (t) => {
    if (t < T.borrow) return 1790;
    if (t < T.rest9) return Math.round(lerp(1790, 1890, prog(t, T.borrow, T.ninety + 0.15, (x) => clamp01(x))));
    return Math.round(lerp(1890, 1990, prog(t, T.rest9, T.clock + 0.25, (x) => easeInOutCubic(x))));
  };
  const eraK = (t) => prog(t, T.rest9, T.clock + 0.25, (x) => smooth(x)); // 0 colonial, 1 modern
  const dusk = new THREE.Color('#e9a77a'), night = new THREE.Color('#2a2f63'), tmpC = new THREE.Color();
  let skyKey = -1;
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 8;
  skyCanvas.height = 256;
  const skyMix = new THREE.CanvasTexture(skyCanvas);
  skyMix.colorSpace = THREE.SRGBColorSpace;
  const paintSky = (k) => {
    const q = Math.round(k * 40);
    if (q === skyKey) return;
    skyKey = q;
    const c = skyCanvas.getContext('2d');
    c.globalAlpha = 1;
    c.drawImage(skyDusk.image, 0, 0);
    c.globalAlpha = q / 40;
    c.drawImage(skyNight.image, 0, 0);
    c.globalAlpha = 1;
    skyMix.needsUpdate = true;
  };

  const squareUpd = (t, finale) => {
    const era = finale ? 1 : eraK(t);
    paintSky(era);
    scene.background = skyMix;
    scene.fog = new THREE.Fog(tmpC.copy(dusk).lerp(night, era).getHex(), 14, 70);
    hemi.color.set('#ffffff').lerp(new THREE.Color('#8f9fe0'), era);
    hemi.groundColor.set('#7a5a6a');
    hemi.intensity = lerp(1.25, 0.95, era);
    sun.color.set('#ffd2a6').lerp(new THREE.Color('#9fb2ff'), era);
    sun.intensity = lerp(1.9, 0.9, era);
    sun.position.set(-6, 5, 8);
    starPts.material.opacity = era;
    houseMats.forEach((m) => (m.emissiveIntensity = lerp(0.35, 0.9, era)));
    SQ.lamps.forEach((l, i) => (l.material.opacity = lerp(0.55, 0.85, era) + 0.06 * Math.sin(t * 7 + i)));
    // towers rise across the last century
    SQ.towers.forEach((m) => {
      const k = finale ? 1 : prog(t, lerp(T.rest9, T.clock - 0.4, m.userData.i / 9) - 0.2, lerp(T.rest9, T.clock - 0.4, m.userData.i / 9) + 1.0, easeOutCubic);
      m.visible = k > 0.01;
      m.scale.set(1, Math.max(0.01, k), 1);
    });
    const sk = finale ? 1 : pop(t, T.cities - 0.1, 0.6);
    SQ.school.visible = sk > 0.01;
    SQ.school.scale.set(1, Math.max(0.01, sk), 1);

    // chest state
    const C = SQ.chest;
    let open = 0, lockOn = 0, lockFly = 0, shake = 0, glowK;
    if (finale) {
      lockOn = 1;
      lockFly = prog(t, T.up13, T.up13 + 0.6, (x) => clamp01(x));
      if (lockFly >= 1) lockOn = 0;
      open = prog(t, T.gifts, T.six, easeInOutCubic) * 0.35 + prog(t, T.six, T.six + 0.25, easeOutBack) * 0.65;
      shake = t < T.six ? Math.sin(t * 40) * 0.02 * smooth((t - T.gifts + 0.6) / 0.5) : 0;
      glowK = open + prog(t, T.six, T.dollars, (x) => clamp01(x)) * 1.2;
    } else {
      // open at the start, slammed on "made", locked on "nobody"; opened again for the payouts
      const openings = [[-1, T.slam], [T.spendMost - 0.2, T.rest6 + 0.15], [T.cities - 0.1, T.share + 0.45]];
      for (const [a, b] of openings) open = Math.max(open, inOut(t, a, b, 0.18));
      if (t < T.slam + 0.15) open = Math.max(open, 1 - prog(t, T.slam, T.slam + 0.15, (x) => x * x));
      lockOn = t < T.lock ? 0 : open > 0.05 ? 0 : 1;
      if (t >= T.lock && t < T.lock + 0.4) lockOn = pop(t, T.lock, 0.3);
      shake = t > T.clock - 0.2 ? Math.sin(t * 46) * 0.018 * smooth((t - T.clock + 0.2) / 0.3) : 0;
      glowK = open;
    }
    const dust = finale ? 1 : smooth((t - T.rest9 - 0.3) / 1.5);
    C.set(open, {glowK, shake, lockOn, lockFly, dust});
    warm.position.set(0, 2.0, 0.6);
    warm.intensity = 2.5 * glowK;
    warm.color.set('#ffbf5a');

    // board: lock labels, then the year counter
    let st = null;
    if (finale) st = {kind: 'year', y: 1990};
    else if (t >= T.dies) st = {kind: 'year', y: yearAt(t)};
    else if (t >= T.another6) st = {kind: 'lock', label: '+100 YRS'};
    else if (t >= T.hundred5) st = {kind: 'lock', label: '100 YRS'};
    else if (t >= T.two) st = {kind: 'lock', label: '200 YRS'};
    const pp = st ? (t < T.two + 0.4 ? pop(t, T.two, 0.35) : 1) : 0;
    SQ.post.visible = pp > 0.01;
    SQ.post.scale.setScalar(Math.max(0.01, pp));
    if (st) SQ.yb.set(JSON.stringify(st), st);
    const bump = [T.hundred5, T.another6, T.ninety, T.clock].reduce((m, x) => Math.max(m, Math.exp(-Math.max(0, t - x) * 9) * (t >= x ? 1 : 0)), 0);
    SQ.yb.scale.setScalar(1 + 0.12 * bump);

    // coins in flight
    const pool = SQ.coins;
    pool.begin();
    if (!finale) {
      arcCoins(pool, t, T.spendMost, 1.1, 70, [0, 1.5, 0], [-7, 1.5, 3], 1.6, 3);
      arcCoins(pool, t, T.cities, 1.3, 90, [0, 1.5, 0], [-5.2, 3.2, -2.6], 2.2, 7);
      if (t > T.mis - 0.2 && t < T.mis + 1.4) arcCoins(pool, t, T.mis, 0.9, 10, [2.7, 0.95, 0.1], [2.4, 0.02, 0.9], 0.3, 11);
    }
    pool.end();

    // burst on the payoff
    const B = SQ.burst;
    B.begin();
    if (finale && t > T.six) {
      const r = rng(31);
      for (let i = 0; i < 320; i++) {
        const t0 = T.six + r() * 0.5 + (i > 200 ? T.dollars - T.six : 0);
        const a = r() * Math.PI * 2, sp = 1.2 + r() * 2.4, up = 5 + r() * 4;
        const vx = Math.cos(a) * sp, vz = Math.sin(a) * sp * 0.7 + 0.6, spin = r() * 10;
        const tau = t - t0;
        if (tau <= 0) continue;
        const y = 1.6 + up * tau - 4.9 * tau * tau;
        B.push(vx * tau, Math.max(0.02, y), vz * tau, tau * spin, tau * spin * 0.7, i);
      }
    }
    B.end();
    const mk = finale ? pop(t, T.six + 0.1, 0.4) : 0;
    SQ.money.visible = mk > 0.01;
    SQ.money.position.set(0, 3.7 + 0.08 * Math.sin(t * 3), 2.0);
    SQ.money.scale.setScalar(Math.max(0.01, mk * (1 + 0.15 * Math.exp(-Math.max(0, t - T.dollars) * 8) * (t > T.dollars ? 1 : 0))));

    // ---------- characters
    const colonial = !finale && t < T.rest9 + 1.2;
    const fade = finale ? 0 : 1 - smooth((t - T.rest9 - 0.6) / 0.6);
    // Franklin: drops the bag, locks it, gives the rule; gone on "dies"
    const B0 = SQ.ben;
    const benGone = smooth((t - T.dies) / 0.9);
    const benOn = !finale && t < T.dies + 1.0;
    B0.place(-1.1, benGone * 1.2, 0.85, benOn);
    B0.mesh.material.opacity = 1 - benGone;
    B0.mesh.material.alphaTest = 0.5 * (1 - benGone) + 0.01;
    SQ.halo.visible = benOn && t > T.dies;
    SQ.halo.position.set(-1.1, 2.05 + benGone * 1.2, 0.85);
    SQ.halo.scale.setScalar(pop(t, T.dies, 0.3) + 0.01);
    if (benOn) {
      let s = {expr: 'smug', blink: blink(t, 0.4), lookX: 0.4};
      if (t < T.drop) s = {...s, expr: 'grin', armR: [118, 150], propR: 'bag', lookX: 0.6};
      else if (t < T.slam) s = {...s, expr: 'grin', armR: [104, 120], lookX: 0.6};
      else if (t < T.two + 1) s = {...s, expr: 'smug', armR: [60, 40], armL: [40, 20]};
      else if (t < T.touch) s = {...s, expr: 'neutral', armR: [100, 70], lookX: 0.8}; // points at the loan desk
      else if (t < T.spendMost) s = {...s, expr: 'serious', armR: [150 + 10 * Math.sin(t * 16), 175], propR: 'finger'};
      else if (t < T.dies) s = {...s, expr: 'smug', armL: [120, 100], armR: [30, 20], lookX: -0.4};
      else s = {expr: 'closed', armL: [40, 30], armR: [40, 30]};
      B0.draw(s);
    }
    // townsfolk
    const reach = t > T.spend0 - 0.05 && t < T.two;
    SQ.lady.place(1.15, 0, 0.75, colonial, fade);
    SQ.town.place(1.85, 0, -0.35, colonial, fade);
    SQ.baker.place(-2.6, 0, -1.0, colonial && t < T.mis + 2, fade);
    if (colonial) {
      const sad = t > T.dies && t < T.borrow + 0.4;
      SQ.lady.draw({expr: sad ? 'sad' : reach ? 'shock' : t > T.lock ? 'worried' : 'grin', armL: reach ? [100, 80] : [18, 8], lookX: -0.8, blink: blink(t, 1.1)});
      SQ.town.draw({expr: sad ? 'sad' : reach ? 'shock' : t > T.two ? 'angry' : 'think', armL: reach ? [110, 95] : [20, 10], armR: [20, 10], lookX: -0.7, blink: blink(t, 2.0)});
      SQ.baker.draw({expr: sad ? 'sad' : t > T.mis ? 'laugh' : 'neutral', armL: [26, 12], armR: [26, 12], lookX: 0.6, blink: blink(t, 0.2), talk: t > T.mis ? 0.5 + 0.5 * Math.sin(t * 20) : 0});
    }
    // worker borrows, then sneaks off
    const wk = SQ.worker;
    const sneak = prog(t, T.borrow, T.mis + 0.3, (x) => clamp01(x));
    const wOn = !finale && t > SHOTS[5].start - 0.1 && t < T.mis + 1.2;
    wk.place(lerp(2.15, -4.2, sneak), Math.abs(Math.sin(t * 11)) * 0.05 * (sneak > 0 && sneak < 1 ? 1 : 0), 0.85, wOn);
    if (wOn) {
      const got = t > T.young + 0.3;
      wk.draw({expr: sneak > 0 ? 'worried' : got ? 'grin' : 'neutral', sweat: sneak > 0, armR: got ? [70, 30] : [20, 10], propR: got ? 'bagS' : null, armL: sneak > 0 ? [40, -10] : [20, 10], walk: sneak > 0 && sneak < 1 ? t * 11 : null, lookX: sneak > 0 ? 0.9 : 0.6, lean: sneak > 0 && sneak < 1 ? -6 : 0, face: sneak > 0 ? -1 : 1});
    }
    // clerk behind the desk
    const deskOn = !finale && t > SHOTS[5].start - 0.1 && colonial;
    SQ.desk.visible = deskOn && fade > 0.02;
    SQ.desk.scale.setScalar(Math.max(0.01, fade));
    SQ.clerk.place(3.05, 0, -0.65, deskOn, fade);
    const pk = pop(t, T.five, 0.3);
    SQ.pct.scale.setScalar(Math.max(0.01, pk));
    if (deskOn) {
      const mess = t > T.mis - 0.1;
      const shrug = t > T.behind - 0.2;
      SQ.clerk.draw({expr: shrug ? 'worried' : mess ? 'shock' : t > T.young ? 'smug' : 'neutral', sweat: shrug, armL: shrug ? [95, 50] : mess ? [150, 160] : [70, 40], armR: shrug ? [95, 50] : mess ? [150, 175] : [60, 30], propR: mess || shrug ? null : 'paper', lookX: -0.6, blink: blink(t, 2.6)});
    }
    SQ.papers.forEach((pp, i) => {
      const k = t - T.mis;
      const on = deskOn && k > 0 && k < 3.2;
      pp.visible = on;
      if (!on) return;
      const a = i * 0.9 + k * (1.2 + hsh(i, 1));
      pp.position.set(3.0 + Math.cos(a) * (0.5 + 0.1 * i), 1.0 + Math.min(1.6, k * 2.2) * (0.5 + 0.5 * hsh(i, 2)) - Math.max(0, k - 1.6) * 0.9, -0.1 + Math.sin(a) * 0.4);
      pp.rotation.set(k * 3 + i, k * 2, i);
    });
    // math board
    const mb = !finale && colonial ? pop(t, T.fund - 0.1, 0.35) * fade : 0;
    SQ.mathB.visible = SQ.easel.visible = mb > 0.01;
    SQ.mathB.scale.setScalar(Math.max(0.01, mb));
    SQ.easel.scale.setScalar(Math.max(0.01, mb));
    const mk2 = prog(t, T.fund, T.behind + 0.5, easeOutCubic);
    SQ.mathB.set(Math.round(mk2 * 30), mk2);

    // modern crowd
    const crowd = [[-1.25, 0.55], [1.2, 0.7], [-0.55, 1.35], [1.75, -0.2], [0.45, 1.5]];
    SQ.mod.forEach((ch, i) => {
      const k = finale ? 1 : pop(t, T.what + i * 0.12, 0.35);
      const [x, z] = crowd[i];
      ch.place(x, 0, z, k > 0.01, k);
      if (k <= 0.01) return;
      const hit = finale && t > T.six;
      const lean = finale && t > T.gifts && !hit ? (x < 0 ? 8 : -8) : 0;
      ch.draw({expr: hit ? (i % 2 ? 'shock' : 'grin') : t > T.clock ? 'think' : 'neutral', armL: hit ? [150, 165] : [20, 10], armR: hit ? [150, 170] : i === 3 ? [70, 30] : [20, 10], propR: !hit && i === 3 ? 'phone' : null, lookX: x < 0 ? 0.6 : -0.6, lean, blink: blink(t, i * 0.7), squash: hit ? 0.04 * Math.sin(t * 14 + i) : 0});
      ch.mesh.position.y = hit ? Math.abs(Math.sin(t * 9 + i)) * 0.15 : 0;
    });
  };

  // shot cameras for the square (one continuous path) and the finale
  const sqCam = camPath([
    [0, -0.3, 1.65, 4.3, -0.6, 1.3, 0.1],
    [T.drop, -0.45, 1.75, 4.6, -0.6, 1.3, 0.0],
    [T.lock, -0.3, 1.9, 4.9, -0.5, 1.35, 0],
    [T.two + 0.6, -0.5, 2.2, 6.0, -0.6, 1.55, -0.2],
    // second visit: the rule, the loan desk
    [SHOTS[5].start, 3.2, 1.7, 3.8, 2.5, 1.2, -0.2],
    [T.young + 0.4, 2.9, 1.55, 3.4, 2.55, 1.25, -0.2],
    [T.touch, 0.0, 1.9, 4.6, -0.75, 1.6, 0],
    [T.hundred5 + 0.3, -0.3, 2.0, 4.4, -0.85, 1.75, 0],
    [T.spendMost, -0.8, 2.6, 4.8, -0.8, 1.5, 0],
    [T.another6 + 0.2, -0.4, 2.1, 4.6, -0.8, 1.7, 0],
    // Franklin dies, the borrower runs, the clerk loses it
    [T.dies + 0.4, -1.1, 2.0, 4.6, -1.25, 1.9, -0.2],
    [T.borrow + 0.2, 1.4, 1.6, 4.4, 0.8, 1.1, 0.4],
    [T.mis, 3.2, 1.8, 3.6, 2.5, 1.2, 0],
    [T.mis + 0.8, 2.6, 2.0, 3.8, 2.6, 1.5, -0.2],
    // 1890: the math board
    [T.fund, 0.2, 1.8, 3.6, -1.8, 1.5, -0.3],
    [T.behind + 0.6, -1.4, 1.75, 3.7, -2.3, 1.65, -0.3],
    // payout to the school, then the century passes: crane up over the city
    [T.cities, -1.4, 2.4, 5.2, -2.8, 2.0, -1.8],
    [T.rest9, 0.0, 3.0, 6.0, -0.2, 1.4, -1],
    [T.century, 0.8, 7.5, 12.5, 0, 6.0, -14],
    [T.what, 0.4, 6.2, 9.5, 0, 2.5, -6],
    [T.clock, -0.5, 2.3, 5.2, -0.6, 1.5, 0],
    [SHOTS[6].start, 0.0, 1.7, 3.4, 0, 1.15, 0.2],
  ]);
  const finCam = camPath([
    [SHOTS[7].start, 0.0, 1.2, 2.6, 0, 1.25, 0],
    [T.up13, 0.2, 1.4, 3.2, 0, 1.3, 0],
    [T.gifts, -0.3, 1.8, 4.2, 0, 1.6, 0],
    [T.six, -0.1, 2.4, 7.0, 0, 2.3, 0],
    [TL.duration, 0.0, 2.7, 8.2, 0, 2.6, 0],
  ]);
  SETS.square = {g: square, upd: (t) => squareUpd(t, false), cam: sqCam};
  SETS.finale = {g: square, upd: (t) => squareUpd(t, true), cam: finCam};

  // ===================================================================== Paris, 1784
  const paris = new THREE.Group();
  {
    const g = paris;
    g.add(at(box(14, 0.2, 10, '#7a5233', 0), 0, -0.1, 0));
    const wall = canvasTex(512, 512, (c) => {
      c.fillStyle = '#4e6fa3';
      c.fillRect(0, 0, 512, 512);
      c.fillStyle = '#5b7db3';
      for (let x = 0; x < 512; x += 64) c.fillRect(x, 0, 28, 512);
      c.fillStyle = 'rgba(255,230,160,0.35)';
      for (let y = 32; y < 512; y += 96) for (let x = 46; x < 512; x += 64) c.fillRect(x - 4, y - 4, 8, 8);
    }, [4, 2]);
    const wm = new THREE.MeshToonMaterial({map: wall});
    g.add(at(solid(new THREE.BoxGeometry(14, 7, 0.2), wm, 0), 0, 3.5, -2.2));
    g.add(at(box(14, 0.4, 0.15, '#f1e6c8', 0.02), 0, 0.2, -2.05));
    // window: night rooftops and the moon
    const win = sign(1.8, 2.2, 360, 440, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#141a3d');
      gr.addColorStop(1, '#3d3f7e');
      c.fillStyle = gr;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff6dc';
      c.beginPath();
      c.arc(w * 0.7, h * 0.22, 34, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#1b1e3a';
      for (let i = 0; i < 6; i++) {
        const x = i * 70 - 20, top = h * (0.62 + 0.08 * hsh(i, 3));
        c.beginPath();
        c.moveTo(x, h);
        c.lineTo(x, top + 30);
        c.lineTo(x + 18, top);
        c.lineTo(x + 52, top);
        c.lineTo(x + 70, top + 30);
        c.lineTo(x + 70, h);
        c.fill();
        c.fillStyle = '#ffd27a';
        c.fillRect(x + 26, top + 40, 14, 18);
        c.fillStyle = '#1b1e3a';
      }
      c.fillStyle = '#e9dcc0';
      c.fillRect(w / 2 - 6, 0, 12, h);
      c.fillRect(0, h * 0.45, w, 12);
    });
    g.add(at(box(2.0, 2.4, 0.1, '#e9dcc0', 0.03), -2.0, 3.0, -2.08));
    g.add(at(win.mesh, -2.0, 3.0, -2.02));
    // portrait of Franklin with a doodled moustache (he is the joke)
    const pic = sign(1.0, 1.2, 250, 300, (c, w, h) => {
      c.fillStyle = '#3d2a1e';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#e8d9b0';
      c.fillRect(18, 18, w - 36, h - 36);
      c.lineWidth = 7;
      c.strokeStyle = INK;
      c.fillStyle = '#dcd6cc';
      for (const sd of [-1, 1]) {
        c.beginPath();
        c.ellipse(w / 2 + sd * 52, 150, 18, 34, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.fillStyle = '#fbf6ec';
      c.beginPath();
      c.arc(w / 2, 125, 56, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      for (const sd of [-1, 1]) {
        c.beginPath();
        c.arc(w / 2 + sd * 20, 122, 13, 0, Math.PI * 2);
        c.stroke();
      }
      c.strokeStyle = '#c0392b';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(w / 2 - 28, 152);
      c.quadraticCurveTo(w / 2 - 14, 140, w / 2, 150);
      c.quadraticCurveTo(w / 2 + 14, 140, w / 2 + 28, 152);
      c.stroke();
      c.fillStyle = '#8a5a34';
      c.fillRect(w / 2 - 44, 186, 88, 70);
    });
    g.add(at(pic.mesh, 2.1, 3.2, -2.06));
    // desk, candle, books, the joke book
    g.add(at(box(2.6, 0.1, 1.1, '#6b4226', 0.03), 0.3, 0.9, -0.1));
    g.add(at(box(2.4, 0.85, 0.9, '#5a361e', 0.03), 0.3, 0.43, -0.15));
    g.add(at(cyl(0.06, 0.06, 0.32, '#f4efe2', 8, 0.015), -0.7, 1.11, 0.05));
    const fl = glow('#ffb347', 0.9, 0.9);
    g.add(at(fl, -0.7, 1.33, 0.05));
    g.add(at(solid(new THREE.ConeGeometry(0.035, 0.1, 6), '#ffcc66', 0), -0.7, 1.32, 0.05));
    [['#c0392b', 0], ['#2e6f9e', 0.13], ['#e8b53a', 0.26]].forEach(([col, y], i) => g.add(at(box(0.55 - i * 0.04, 0.12, 0.4, col, 0.015), 1.2, 1.01 + y, -0.3).rotateY(i * 0.2)));
    const jb = new THREE.Group();
    jb.add(at(box(0.62, 0.08, 0.82, '#c0392b', 0.015), 0, 0, 0));
    const cover = sign(0.56, 0.76, 280, 380, (c, w, h) => {
      c.fillStyle = '#c0392b';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#e8c75a';
      c.lineWidth = 8;
      c.strokeRect(14, 14, w - 28, h - 28);
      text(c, 'TESTAMENT', w / 2, h * 0.28, 34, '#e8c75a', 800);
      text(c, 'OF', w / 2, h * 0.38, 28, '#e8c75a', 700);
      text(c, 'FORTUNÉ', w / 2, h * 0.53, 46, '#fffaf0');
      text(c, 'RICARD', w / 2, h * 0.66, 46, '#fffaf0');
      text(c, '1784', w / 2, h * 0.85, 30, '#e8c75a', 700);
    });
    cover.mesh.rotation.x = -Math.PI / 2;
    jb.add(at(cover.mesh, 0, 0.042, 0));
    jb.position.set(0.25, 0.99, 0.12);
    jb.rotation.y = 0.15;
    g.add(jb);
    const fr = mkChar('french', g);
    SETS.paris = {
      g,
      bg: new THREE.Color('#2a3354'),
      cam: camPath([
        [SHOTS[1].start, 1.4, 1.65, 3.4, 0.3, 1.3, -0.6],
        [W(1, 'writer'), 0.85, 1.6, 2.7, 0.35, 1.35, -0.7],
        [W(1, 'fun'), 0.4, 1.55, 2.2, 0.35, 1.4, -0.75],
        [W(1, 'book') - 0.05, 0.3, 2.3, 1.3, 0.25, 0.99, 0.1],
        [SHOTS[1].end, 0.28, 2.0, 0.85, 0.25, 0.99, 0.12],
      ]),
      light: ['#fff1d6', 1.0, '#ffd2a6', 1.5],
      upd(t) {
        fr.place(0.35, 0, -0.75);
        const laugh = t > W(1, 'fun') - 0.1;
        fr.draw({expr: laugh ? 'laugh' : 'smug', talk: laugh ? 0.5 + 0.5 * Math.sin(t * 22) : 0, armL: laugh ? [140, 160] : [60, 30], armR: laugh ? [70, 20] : [70, 40], propR: laugh ? null : 'quill', lean: laugh ? -4 + 3 * Math.sin(t * 11) : 0, squash: laugh ? 0.03 * Math.sin(t * 22) : 0, lookX: laugh ? 0 : -0.3, blink: blink(t, 0.3)});
        warm.position.set(-0.7, 1.6, 0.4);
        warm.intensity = 5;
        warm.color.set('#ffb35c');
      },
    };
    SETS.parisLaugh = {
      g,
      bg: SETS.paris.bg,
      cam: camPath([
        [SHOTS[3].start, -0.3, 1.5, 1.5, 0.35, 1.42, -0.75, 46],
        [SHOTS[3].end, 0.15, 1.52, 1.15, 0.35, 1.45, -0.75, 44],
      ]),
      light: SETS.paris.light,
      upd(t) {
        fr.place(0.35, 0, -0.75);
        fr.draw({expr: 'laugh', talk: 0.5 + 0.5 * Math.sin(t * 24), armL: [150, 170], armR: [120, 150], lean: -6 + 5 * Math.sin(t * 12), squash: 0.05 * Math.sin(t * 24), tilt: 8 * Math.sin(t * 12)});
        warm.position.set(-0.7, 1.6, 0.4);
        warm.intensity = 5;
      },
    };
  }

  // ===================================================================== the story inside the book
  const bookSet = new THREE.Group();
  {
    const g = bookSet;
    g.add(at(box(12, 0.3, 8, '#5a361e', 0), 0, -0.15, 0));
    const page = canvasTex(512, 640, (c, w, h) => {
      c.fillStyle = '#f6ecd4';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(80,60,40,0.18)';
      for (let y = 60; y < h - 40; y += 26) c.fillRect(40, y, w - 80 - 120 * hsh(y, 2), 6);
    });
    const pm = new THREE.MeshToonMaterial({map: page});
    for (const sd of [-1, 1]) {
      const pg = solid(new THREE.BoxGeometry(2.6, 0.06, 3.3), pm, 0.02);
      pg.position.set(sd * 1.32, 0.12 + 0.05, 0);
      pg.rotation.z = sd * -0.05;
      g.add(pg);
    }
    g.add(at(box(5.5, 0.12, 3.5, '#8e2b22', 0.025), 0, 0.06, 0));
    // jar on the right page
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 24, 1, true), new THREE.MeshToonMaterial({color: '#bfe8ff', transparent: true, opacity: 0.35, side: THREE.DoubleSide}));
    jar.position.set(1.4, 0.7, 0.1);
    g.add(jar);
    g.add(at(box(0.9, 0.05, 0.9, '#a0d8f0', 0.015), 1.4, 0.22, 0.1));
    const pile = coinPool(300, g);
    const man = mkChar('town', g, 1.3);
    const flags = [1, 2, 3].map((n) => {
      const f = board(0.9, 0.34, 300, (c, w, h) => {
        c.fillStyle = '#fffaf0';
        c.fillRect(0, 0, w, h);
        text(c, `${n} ${n === 1 ? 'CENTURY' : 'CENTURIES'}`, w / 2, h / 2 + 2, 42, INK, 900);
      }, '#c0392b');
      f.set('x');
      g.add(f);
      return f;
    });
    const tLeave = W(2, 'leaves'), tPile = W(2, 'pile'), tEnd = L(2).b + 0.5;
    SETS.book = {
      g,
      bg: new THREE.Color('#3a2733'),
      cam: camPath([
        [SHOTS[2].start, 0.0, 6.2, 1.2, 0.2, 0, 0],
        [tLeave, 0.9, 1.7, 3.4, 0.95, 0.8, 0],
        [tPile, 1.2, 1.75, 3.2, 1.3, 1.0, 0],
        [SHOTS[2].end, 1.5, 2.9, 3.8, 1.55, 2.0, 0],
      ]),
      light: ['#ffe6c0', 1.1, '#ffcf99', 1.7],
      upd(t) {
        man.place(0.5, 0.2, 0.4);
        const drop = t > tLeave && t < tLeave + 0.8;
        man.draw({expr: t > tPile ? 'grin' : 'smug', armR: drop ? [100, 80] : [20, 10], propR: t < tLeave + 0.3 ? 'bagS' : null, lookX: 0.8, blink: blink(t, 0.5)});
        const n = Math.floor(300 * prog(t, tLeave + 0.3, tEnd, (x) => Math.pow(clamp01(x), 2.2)));
        pile.begin();
        for (let i = 0; i < n; i++) {
          const inJar = i < 110;
          const y = inJar ? 0.26 + Math.floor(i / 5) * 0.035 : 0.26 + 22 * 0.035 + Math.floor((i - 110) / 4) * 0.035;
          const a = i * 2.4;
          const rr = inJar ? 0.22 : 0.16;
          pile.push(1.4 + Math.cos(a) * rr * (i % 5) / 4, y, 0.1 + Math.sin(a) * rr * (i % 5) / 4, (hsh(i, 1) - 0.5) * 0.3, a, (hsh(i, 2) - 0.5) * 0.3);
        }
        pile.end();
        const top = n < 110 ? 0.26 + Math.floor(n / 5) * 0.035 : 0.26 + 22 * 0.035 + Math.floor((n - 110) / 4) * 0.035;
        flags.forEach((f, i) => {
          const th = 0.9 + i * 0.85;
          const k = top > th ? pop(t, tLeave + 0.3 + (i + 1) * 0.6, 0.3) : 0;
          f.visible = k > 0.01 && top > th;
          f.scale.setScalar(Math.max(0.01, k));
          f.position.set(1.95, th, 0.35);
        });
        warm.position.set(-1.5, 2.5, 1.5);
        warm.intensity = 4;
        warm.color.set('#ffb35c');
      },
    };
  }

  // ===================================================================== Franklin's study, 1789
  const study = new THREE.Group();
  {
    const g = study;
    g.add(at(box(14, 0.2, 10, '#6e4a2c', 0), 0, -0.1, 0));
    g.add(at(box(14, 7, 0.2, '#41725e', 0), 0, 3.5, -2.2));
    g.add(at(box(14, 0.5, 0.15, '#e9dcc0', 0.02), 0, 0.25, -2.05));
    const shelf = sign(2.4, 3.2, 480, 640, (c, w, h) => {
      c.fillStyle = '#5a361e';
      c.fillRect(0, 0, w, h);
      for (let r = 0; r < 5; r++) {
        const y = 20 + r * 124;
        c.fillStyle = '#3a2414';
        c.fillRect(16, y, w - 32, 104);
        let x = 24;
        let k = 0;
        while (x < w - 40) {
          const bw = 14 + 18 * hsh(r * 40 + k, 1), bh = 70 + 30 * hsh(r * 40 + k, 2);
          c.fillStyle = ['#c0392b', '#2e6f9e', '#e8b53a', '#3f8f4f', '#8e44ad', '#d35400'][Math.floor(hsh(r * 40 + k, 3) * 6)];
          c.fillRect(x, y + 104 - bh, bw, bh);
          x += bw + 3;
          k++;
        }
        c.fillStyle = '#6b4226';
        c.fillRect(0, y + 104, w, 16);
      }
    });
    g.add(at(box(2.5, 3.3, 0.5, '#5a361e', 0.035), 2.6, 1.65, -1.85));
    g.add(at(shelf.mesh, 2.6, 1.65, -1.59));
    const win = sign(1.6, 2.0, 320, 400, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#3a3a7a');
      gr.addColorStop(1, '#f2a35e');
      c.fillStyle = gr;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#5a2f3f';
      for (let i = 0; i < 5; i++) c.fillRect(i * 70, h * (0.66 + 0.1 * hsh(i, 9)), 60, h);
      c.fillStyle = '#e9dcc0';
      c.fillRect(w / 2 - 6, 0, 12, h);
      c.fillRect(0, h * 0.45, w, 12);
    });
    g.add(at(box(1.8, 2.2, 0.1, '#e9dcc0', 0.03), -2.3, 3.0, -2.08));
    g.add(at(win.mesh, -2.3, 3.0, -2.02));
    g.add(at(box(2.8, 0.1, 1.2, '#7a4a22', 0.03), 0, 0.9, 0));
    g.add(at(box(2.6, 0.85, 1.0, '#5e3a1e', 0.03), 0, 0.43, -0.05));
    g.add(at(cyl(0.06, 0.06, 0.34, '#f4efe2', 8, 0.015), -1.05, 1.12, -0.25));
    g.add(at(glow('#ffb347', 0.9, 0.9), -1.05, 1.36, -0.25));
    g.add(at(cyl(0.09, 0.1, 0.12, INK, 10, 0.01), 0.95, 1.01, 0.15));
    // the codicil, written line by line
    const will = sign(1.0, 1.3, 400, 520, (c, w, h, n = 0) => {
      c.fillStyle = '#f3e3bd';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#c9a66b';
      c.lineWidth = 6;
      c.strokeRect(10, 10, w - 20, h - 20);
      if (n >= 1) text(c, 'Codicil, 1789', w / 2, 66, 40, '#5a3a22', 800);
      if (n >= 1) for (let i = 0; i < 2; i++) c.fillRect(50, 110 + i * 26, w - 100 - 60 * i, 5);
      if (n >= 2) {
        text(c, '£1,000', w / 2, 210, 62, INK);
        text(c, 'to BOSTON', w / 2, 262, 40, '#5a3a22', 800);
      }
      if (n >= 3) {
        text(c, '£1,000', w / 2, 340, 62, INK);
        text(c, 'to PHILADELPHIA', w / 2, 392, 34, '#5a3a22', 800);
      }
      if (n >= 4) text(c, 'B. Franklin', w / 2, 468, 38, '#2b2d42', 700);
    });
    will.mesh.rotation.x = -Math.PI / 2;
    g.add(at(will.mesh, 0.15, 0.956, 0.15));
    let willN = -1;
    const ben = mkChar('franklin', g);
    const tSer = W(3, 'seriously'), tWill = W(4, 'will'), tBos = W(4, 'boston'), tPhi = W(4, 'philadelphia'), tEach = W(4, 'each'), tRule = W(4, 'with');
    SETS.study = {
      g,
      bg: new THREE.Color('#1f3a30'),
      cam: camPath([
        [SHOTS[4].start, 0.9, 1.6, 2.4, 0.05, 1.4, -0.6, 46],
        [tSer + 0.4, 0.45, 1.58, 1.7, 0.0, 1.45, -0.6, 44],
        [tWill, 0.9, 2.4, 2.6, 0.1, 1.3, -0.3],
        [tBos - 0.1, 0.35, 2.55, 1.15, 0.15, 0.96, 0.18],
        [tEach, 0.2, 2.45, 1.05, 0.15, 0.96, 0.12],
        [tRule + 0.05, 0.55, 1.6, 2.1, 0.0, 1.5, -0.6, 46],
        [SHOTS[4].end, 0.2, 1.58, 1.5, 0.0, 1.55, -0.6, 42],
      ]),
      light: ['#fff1d6', 1.1, '#ffd2a6', 1.5],
      upd(t) {
        ben.place(0.0, 0, -0.6);
        const n = t < tWill ? 0 : t < tBos ? 1 : t < tPhi ? 2 : t < tEach + 0.3 ? 3 : 4;
        if (n !== willN) {
          will.repaint(n);
          willN = n;
        }
        let s;
        if (t < tSer) s = {expr: 'think', armL: [150, 125], armR: [150, 125], propR: 'bookOpen', lookY: 0.4, lookX: 0.2};
        else if (t < tWill - 0.15) s = {expr: 'serious', armL: [60, 30], armR: [120, 100], propR: 'book', lookX: 0.1};
        else if (t < tRule) s = {expr: 'think', armR: [130 + 8 * Math.sin(t * 14), 165 + 10 * Math.sin(t * 9)], propR: 'quill', armL: [40, 60], lookY: 0.6, lookX: 0.3};
        else s = {expr: 'smug', armR: [170, 178], propR: 'finger', armL: [30, 20], lookX: 0.2};
        ben.draw({...s, blink: blink(t, 1.3)});
        warm.position.set(-1.05, 1.7, 0.2);
        warm.intensity = 5;
        warm.color.set('#ffb35c');
      },
    };
  }

  // ===================================================================== explanation stage
  const chart = new THREE.Group();
  {
    const g = chart;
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
    ground(g, new THREE.MeshToonMaterial({map: floor}), 80);
    const spot = glow('#9fb4ff', 7, 0.35);
    spot.position.set(-0.6, 2.2, -1.5);
    g.add(spot);
    // coin family tree: money begets money
    const gens = [];
    const faceTex = canvasTex(128, 128, (c) => {
      c.fillStyle = '#f2c14e';
      c.beginPath();
      c.arc(64, 64, 62, 0, Math.PI * 2);
      c.fill();
      c.lineWidth = 8;
      c.strokeStyle = '#b8862a';
      c.beginPath();
      c.arc(64, 64, 48, 0, Math.PI * 2);
      c.stroke();
      text(c, '£', 64, 68, 70, '#8a5a1a');
    });
    const bigCoin = (r) => {
      const grp = new THREE.Group();
      const geo = new THREE.CylinderGeometry(r, r, r * 0.22, 28);
      geo.rotateX(Math.PI / 2);
      grp.add(solid(geo, '#e9b23a', 0.025));
      const f = new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 28), new THREE.MeshBasicMaterial({map: faceTex, toneMapped: false}));
      f.position.z = r * 0.115;
      grp.add(f);
      return grp;
    };
    const lines = [];
    const tree = [];
    const pos = [[0, 1.55, 0.34]];
    for (let gi = 1; gi < 4; gi++) {
      const n = 1 << gi, span = [0, 0.62, 0.95, 1.12][gi];
      for (let k = 0; k < n; k++) pos.push([n === 1 ? 0 : -span + (2 * span * k) / (n - 1), 1.55 + gi * 0.6, [0.34, 0.25, 0.18, 0.13][gi]]);
    }
    pos.forEach(([x, y, r], i) => {
      const cn = bigCoin(r);
      cn.position.set(x + 0.35, y, -0.4);
      g.add(cn);
      tree.push(cn);
      if (i > 0) {
        const p = pos[Math.floor((i - 1) / 2)];
        const dx = x - p[0], dy = y - p[1], len = Math.hypot(dx, dy);
        const ln = new THREE.Mesh(new THREE.BoxGeometry(0.035, len, 0.02), new THREE.MeshBasicMaterial({color: '#ffd98a', toneMapped: false}));
        ln.position.set((x + p[0]) / 2 + 0.35, (y + p[1]) / 2, -0.45);
        ln.rotation.z = -Math.atan2(dx, dy);
        g.add(ln);
        lines.push(ln);
      }
    });
    const genT = [W(11, 'money', 0), W(11, 'beget', 0) + 0.15, W(11, 'offspring'), W(11, 'beget', 1) + 0.1];
    // stacks: 5 % a year, one stack every 5 years for 70 years
    const N = 15, base = 3, sp = 0.36;
    const counts = [], lin = [];
    for (let i = 0; i < N; i++) {
      counts.push(Math.round(base * Math.pow(1.05, 5 * i)));
      lin.push(Math.round(base * (1 + 0.05 * 5 * i)));
    }
    const stackX = (i) => 3.4 + i * sp;
    const stacks = coinPool(460, g, goldMat);
    const stacksB = coinPool(460, g, toon('#ffab2e'));
    const linePts = [], curvePts = [];
    for (let i = 0; i < N; i++) {
      linePts.push(new THREE.Vector3(stackX(i), 0.034 * lin[i] + 0.06, 0));
      curvePts.push(new THREE.Vector3(stackX(i), 0.034 * counts[i] + 0.06, 0));
    }
    const dashes = [];
    for (let i = 0; i < N - 1; i++) {
      const a = linePts[i], b = linePts[i + 1];
      const d = new THREE.Mesh(new THREE.BoxGeometry(a.distanceTo(b) * 0.6, 0.035, 0.035), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}));
      d.position.copy(a).lerp(b, 0.5);
      d.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
      g.add(d);
      dashes.push(d);
    }
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const tubeGeo = new THREE.TubeGeometry(curve, 120, 0.045, 8, false);
    const tube = new THREE.Mesh(tubeGeo, new THREE.MeshBasicMaterial({color: '#ffd23f', toneMapped: false}));
    g.add(tube);
    const tubeGlow = glow('#ffd23f', 1.4, 0.8);
    g.add(tubeGlow);
    const mkLabel = (txt, col, bgc) => {
      const b = board(1.3, 0.42, 300, (c, w, h) => {
        c.fillStyle = bgc;
        c.fillRect(0, 0, w, h);
        text(c, txt, w / 2, h / 2 + 3, 62, col);
      }, INK);
      b.set('x');
      g.add(b);
      return b;
    };
    const lblPct = mkLabel('5% A YEAR', INK, '#ffd23f');
    const lblLin = mkLabel('SIMPLE', INK, '#ffffff');
    const lblCur = mkLabel('COMPOUND', INK, '#ffd23f');
    const lblYrs = mkLabel('70 YEARS', '#ffffff', '#2b2d42');
    const ben = mkChar('franklin', g);
    const t12 = {five: W(12, 'five'), every: W(12, 'every'), own: W(12, 'own'), doesnt: W(12, 'doesn'), line: W(12, 'line'), curves: W(12, 'curves')};
    SETS.chart = {
      g,
      bg: new THREE.Color('#10153a'),
      fog: ['#10153a', 12, 40],
      cam: camPath([
        [SHOTS[6].start, -0.2, 1.7, 5.0, -0.1, 1.8, -0.2],
        [genT[1], 0.0, 1.9, 5.3, 0.1, 2.1, -0.3],
        [genT[3] + 0.3, 0.15, 2.1, 5.6, 0.2, 2.3, -0.4],
        [L(11).b + 0.1, 0.2, 2.15, 5.5, 0.25, 2.35, -0.4],
        [t12.five, 2.6, 1.3, 3.4, 3.8, 0.7, -0.2],
        [t12.every + 0.3, 2.8, 1.1, 2.6, 4.2, 0.6, 0],
        [t12.own, 4.2, 1.5, 3.0, 5.4, 1.0, 0],
        [t12.doesnt, 8.8, 1.6, 8.4, 5.95, 1.45, -0.4],
        [t12.curves, 9.0, 1.85, 8.8, 5.9, 1.65, -0.4],
        [SHOTS[6].end, 9.2, 2.1, 9.2, 5.85, 1.85, -0.4],
      ]),
      light: ['#cdd6ff', 1.2, '#ffffff', 1.6],
      upd(t) {
        ben.place(-0.85, 0, 0.6);
        const talkTree = t < t12.five;
        ben.draw({expr: talkTree ? (t > genT[2] ? 'grin' : 'smug') : 'smug', armR: talkTree ? [110, 70] : [30, 20], armL: [30, 20], propL: null, lookX: 0.6, blink: blink(t, 0.8)});
        tree.forEach((cn, i) => {
          const gi = i === 0 ? 0 : i < 3 ? 1 : i < 7 ? 2 : 3;
          const k = pop(t, genT[gi] + (i - [0, 1, 3, 7][gi]) * 0.04, 0.35);
          cn.visible = k > 0.01;
          cn.scale.setScalar(Math.max(0.01, k));
          cn.rotation.y = Math.sin(t * 1.4 + i) * 0.35;
        });
        lines.forEach((ln, i) => (ln.visible = tree[i + 1].visible));
        // stacks grow one by one
        stacks.begin();
        stacksB.begin();
        for (let i = 0; i < N; i++) {
          const t0 = lerp(t12.five, t12.own + 0.2, i / (N - 1));
          const k = prog(t, t0, t0 + 0.4, easeOutCubic);
          const n = Math.round(counts[i] * k);
          for (let j = 0; j < n; j++) (j < lin[i] ? stacks : stacksB).push(stackX(i) + (hsh(i * 97 + j, 1) - 0.5) * 0.02, 0.017 + j * 0.034, (hsh(i * 97 + j, 2) - 0.5) * 0.02, 0, j * 0.7, 0);
        }
        stacks.end();
        stacksB.end();
        const dk = prog(t, t12.doesnt, t12.line + 0.3, (x) => clamp01(x));
        dashes.forEach((d, i) => (d.visible = dk * (N - 1) > i));
        const ck = prog(t, t12.curves - 0.1, t12.curves + 0.6, easeInOutCubic);
        tube.visible = ck > 0.01;
        tubeGeo.setDrawRange(0, Math.floor((tubeGeo.index.count / 3) * ck) * 3);
        tubeGlow.visible = ck > 0.01 && ck < 1.2;
        tubeGlow.position.copy(curve.getPoint(Math.min(1, ck)));
        const lp = (b, tt, x, y, z) => {
          const k = pop(t, tt, 0.3);
          b.visible = k > 0.01;
          b.scale.setScalar(Math.max(0.01, k) * 0.8);
          b.position.set(x, y, z);
        };
        lp(lblPct, t12.five, 3.6, 1.0, 0.3);
        lp(lblYrs, t12.own, stackX(N - 1) - 0.95, 0.25, 0.6);
        lp(lblLin, t12.line - 0.1, stackX(N - 1) - 1.1, linePts[N - 1].y + 0.36, 0.3);
        lp(lblCur, t12.curves + 0.3, stackX(N - 1) - 1.5, curvePts[N - 1].y + 0.1, 0.3);
        warm.intensity = 0;
      },
    };
  }

  for (const grp of [square, paris, bookSet, study, chart]) scene.add(grp);

  // ------------------------------------------------------------------- overlay
  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = '<div class="tag"></div><div class="capw"></div><div class="flash"></div>';
  app.appendChild(ov);
  const capw = ov.querySelector('.capw');
  const tag = ov.querySelector('.tag');
  const flash = ov.querySelector('.flash');
  if (cfg.clean) ov.style.display = 'none';
  const TAGS = [
    [SHOTS[1].start + 0.1, SHOTS[1].end - 0.15, 'Paris, 1784', 'a French writer'],
    [SHOTS[4].start + 0.1, W(4, 'boston') - 0.2, 'Philadelphia, 1789', 'Benjamin Franklin'],
    [SHOTS[6].start + 0.1, W(11, 'more') + 0.4, 'Benjamin Franklin', 'Advice to a Young Tradesman, 1748'],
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
    for (const grp of [square, paris, bookSet, study, chart]) grp.visible = grp === set.g;
    if (set.g !== square) {
      scene.background = set.bg;
      const f = set.fog || [set.bg.getHex(), 10, 30];
      scene.fog = new THREE.Fog(f[0], f[1], f[2]);
      const [hc, hi, sc, si] = set.light;
      hemi.color.set(hc);
      hemi.groundColor.set('#6a5a6a');
      hemi.intensity = hi;
      sun.color.set(sc);
      sun.intensity = si;
      sun.position.set(-4, 6, 7);
    }
    set.upd(t, sh);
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
    flash.style.opacity = sh.id === 'finale' ? 0.75 * Math.exp(-Math.max(0, t - T.dollars) * 7) * (t >= T.dollars ? 1 : 0) + 0.35 * Math.exp(-Math.max(0, t - T.six) * 9) * (t >= T.six ? 1 : 0) : 0;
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
