import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';
import GEO from './geo.json';
import EARTH from '../recordes/earth.jpg';

// Europe part 2, English: the countries viewers asked for. Same engine as sims/europa:
// one continuous flight over a satellite globe, flags cut to each country's shape with an
// ink outline, stick characters and cut-out props on the map. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'europa2', subtitle: ''}, director: {enabled: false}, watermark: ''};

const frac = (x) => x - Math.floor(x);
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const pop = (t, t0, d = 0.35) => prog(t, t0, t0 + d, easeOutBack);
const inOut = (t, a, b, f = 0.25) => smooth((t - a) / f) * (1 - smooth((t - b) / f));
const blink = (t, ph = 0) => frac((t + ph) / 3.3) < 0.05;
const DEG = Math.PI / 180;

// ---------------------------------------------------------------- word timing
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
const off = (n, d = 0.3) => (n + 1 < LINES.length ? L(n + 1).a - d : TL.duration);

const dirOf = (lat, lon, out = new THREE.Vector3()) => {
  const phi = (lon + 180) * DEG, th = (90 - lat) * DEG;
  return out.set(-Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th));
};

// camera keys: [t, lat, lon, dist]
const K = [
  [0, 39.2, 32.8, 0.95], [L(1).a - 0.15, 39.2, 32.8, 0.86],
  [W(1, 'you'), 44, 25, 1.7], [L(2).a - 0.6, 45, 26, 1.6],
  [W(2, 'moldova'), 47.0, 28.8, 0.36], [L(3).a - 0.55, 47.0, 28.8, 0.32],
  [W(3, 'georgia'), 42.2, 43.4, 0.45], [L(4).a - 0.55, 42.2, 43.4, 0.41],
  [W(4, 'armenia'), 40.2, 45.0, 0.38], [L(5).a - 0.5, 40.2, 45.0, 0.35],
  [W(5, 'romania'), 45.9, 25.0, 0.55], [L(6).a - 0.5, 45.9, 25.0, 0.5],
  [W(6, 'bulgaria'), 42.7, 25.3, 0.48], [L(7).a - 0.5, 42.7, 25.3, 0.44],
  [W(7, 'rubiks'), 47.1, 19.4, 0.45], [L(8).a - 0.4, 47.1, 19.4, 0.42],
  [W(8, 'necktie'), 45.0, 16.0, 0.45], [L(9).a - 0.5, 45.0, 16.0, 0.42],
  [W(9, 'austria'), 47.6, 14.1, 0.45], [L(10).a - 0.5, 47.6, 14.1, 0.42],
  [W(10, 'spain'), 40.2, -3.7, 0.65], [L(11).a - 0.6, 40.2, -3.7, 0.6],
  [W(11, 'mountain'), 39.8, 23.0, 0.5], [L(12).a - 0.4, 39.8, 23.0, 0.46],
  [W(12, 'estonia'), 58.7, 25.5, 0.42], [L(13).a - 0.3, 58.7, 25.5, 0.4],
  [W(13, 'strangest'), 52, 8, 1.2], [W(13, 'baarle'), 51.44, 4.93, 0.28], [L(14).a, 51.44, 4.93, 0.22], [L(15).a - 0.3, 51.44, 4.93, 0.2],
  [W(15, 'which') + 0.2, 48, 18, 1.55], [TL.duration, 48, 19, 1.65],
];
const vA = new THREE.Vector3(), vB = new THREE.Vector3();
const camAt = (t) => {
  let i = K.findIndex((k) => k[0] > t);
  if (i === -1) i = K.length;
  if (i === 0) return {lat: K[0][1], lon: K[0][2], dist: K[0][3]};
  if (i === K.length) {
    const k = K[K.length - 1];
    return {lat: k[1], lon: k[2], dist: k[3]};
  }
  const a = K[i - 1], b = K[i];
  const u = easeInOutCubic((t - a[0]) / (b[0] - a[0]));
  dirOf(a[1], a[2], vA);
  dirOf(b[1], b[2], vB);
  const ang = vA.angleTo(vB);
  const d = ang > 1e-4 ? vA.clone().multiplyScalar(Math.sin((1 - u) * ang) / Math.sin(ang)).add(vB.clone().multiplyScalar(Math.sin(u * ang) / Math.sin(ang))) : vA.clone();
  const lat = Math.asin(d.y) / DEG;
  const lon = Math.atan2(d.z, -d.x) / DEG - 180;
  const hop = Math.min(1.2, ang * 1.4) * Math.sin(u * Math.PI) * (ang > 0.08 ? 1 : 0);
  return {lat, lon: ((lon + 540) % 360) - 180, dist: lerp(a[3], b[3], u) + hop};
};

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05081c');
  const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.005, 60);
  scene.add(new THREE.AmbientLight('#ffffff', 1.9));
  const sun = new THREE.DirectionalLight('#fff4e0', 1.1);
  scene.add(sun);
  const loadImg = (src) =>
    new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    });
  const texOf = (cv) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };

  // ---------------------------------------------------------------- globe
  const earthImg = await loadImg(EARTH);
  const ecv = document.createElement('canvas');
  ecv.width = earthImg.width;
  ecv.height = earthImg.height;
  const ec = ecv.getContext('2d');
  ec.filter = 'saturate(1.12) contrast(1.05) brightness(1.03)';
  ec.drawImage(earthImg, 0, 0);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 192, 96), new THREE.MeshLambertMaterial({map: texOf(ecv)})));
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.012, 96, 48), new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide})));
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(1.12, 96, 48),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position,1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }',
        fragmentShader: 'varying vec3 vN; varying vec3 vP; void main(){ float f = clamp(dot(normalize(-vP), -vN), 0.0, 1.0); float a = smoothstep(0.0, 0.55, f) * (1.0 - smoothstep(0.55, 1.0, f)) * 0.9; gl_FragColor = vec4(0.35, 0.65, 1.0, a); }',
      }),
    ),
  );
  {
    const n = 900, pos = new Float32Array(n * 3), r = rng(4);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(30 + r() * 10);
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({color: '#ffffff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.8})));
  }

  // ---------------------------------------------------------------- flags cut to country shapes
  const FLAGS = {};
  for (const [code, c] of Object.entries(GEO)) FLAGS[code] = await loadImg(URL.createObjectURL(new Blob([c.svg], {type: 'image/svg+xml'})));
  const keepNear = (rings, margin) => {
    const area = (r) => {
      let s = 0;
      for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
      return Math.abs(s);
    };
    const big = rings.reduce((a, b) => (area(b) > area(a) ? b : a));
    const bx = [Math.min(...big.map((p) => p[0])) - margin, Math.max(...big.map((p) => p[0])) + margin, Math.min(...big.map((p) => p[1])) - margin, Math.max(...big.map((p) => p[1])) + margin];
    return rings.filter((r) => r.some(([x, y]) => x >= bx[0] && x <= bx[1] && y >= bx[2] && y <= bx[3]));
  };
  const makeCountry = (code, margin) => {
    let rings = GEO[code].rings.map((r) => r.map((p) => [p[0], p[1]]));
    const lons = rings.flat().map((p) => p[0]);
    if (Math.max(...lons) > 150 && Math.min(...lons) < -150) rings = rings.map((r) => r.map(([x, y]) => [x < 0 ? x + 360 : x, y]));
    rings = keepNear(rings, margin);
    const all = rings.flat();
    const pad = 0.3;
    const lo0 = Math.min(...all.map((p) => p[0])) - pad, lo1 = Math.max(...all.map((p) => p[0])) + pad;
    const la0 = Math.min(...all.map((p) => p[1])) - pad, la1 = Math.min(89.5, Math.max(...all.map((p) => p[1])) + pad);
    const midLat = (la0 + la1) / 2, cosM = Math.max(0.2, Math.cos(midLat * DEG));
    const spanX = lo1 - lo0, spanY = la1 - la0;
    const pxPerDeg = Math.min(2048 / spanX, 2048 / spanY, 900);
    const cw = Math.max(64, Math.round(spanX * pxPerDeg)), ch = Math.max(64, Math.round(spanY * pxPerDeg));
    const X = (lon) => (lon - lo0) * pxPerDeg, Y = (lat) => (la1 - lat) * pxPerDeg;
    const path = (c) => {
      c.beginPath();
      for (const r of rings) {
        c.moveTo(X(r[0][0]), Y(r[0][1]));
        for (const p of r.slice(1)) c.lineTo(X(p[0]), Y(p[1]));
        c.closePath();
      }
    };
    const lw = Math.max(3, Math.min(cw, ch * 2) * 0.012);
    const fcv = document.createElement('canvas');
    fcv.width = cw;
    fcv.height = ch;
    const fc = fcv.getContext('2d');
    const trueW = spanX * cosM, trueH = spanY;
    const s = Math.max(trueW / 4, trueH / 3);
    const fw = ((4 * s) / cosM) * pxPerDeg, fh = 3 * s * pxPerDeg;
    fc.save();
    path(fc);
    fc.clip('evenodd');
    fc.fillStyle = '#ffffff';
    fc.fillRect(0, 0, cw, ch);
    fc.drawImage(FLAGS[code], (cw - fw) / 2, (ch - fh) / 2, fw, fh);
    fc.restore();
    fc.lineJoin = 'round';
    fc.lineCap = 'round';
    fc.lineWidth = lw;
    fc.strokeStyle = INK;
    path(fc);
    fc.stroke();
    const scv = document.createElement('canvas');
    scv.width = cw;
    scv.height = ch;
    const sc = scv.getContext('2d');
    sc.filter = `blur(${Math.round(lw * 1.2)}px)`;
    sc.fillStyle = '#000';
    path(sc);
    sc.fill('evenodd');
    const segX = Math.max(8, Math.ceil(spanX / 1.2)), segY = Math.max(8, Math.ceil(spanY / 1.2));
    const geo = (dLon = 0, dLat = 0) => new THREE.SphereGeometry(1, segX, segY, (lo0 + dLon + 180) * DEG, spanX * DEG, (90 - la1 - dLat) * DEG, spanY * DEG);
    const flag = new THREE.Mesh(geo(), new THREE.MeshBasicMaterial({map: texOf(fcv), transparent: true, depthWrite: false, toneMapped: false}));
    const o = Math.max(0.06, Math.min(spanX, spanY) * 0.04);
    const shadow = new THREE.Mesh(geo(o, -o), new THREE.MeshBasicMaterial({map: texOf(scv), transparent: true, opacity: 0.55, depthWrite: false}));
    flag.renderOrder = 3;
    shadow.renderOrder = 2;
    scene.add(shadow, flag);
    return {
      set(k) {
        flag.visible = shadow.visible = k > 0.001;
        flag.scale.setScalar(1.0025 + 0.01 * k);
        shadow.scale.setScalar(1.0015);
        flag.material.opacity = clamp01(k * 3);
        shadow.material.opacity = 0.55 * clamp01(k * 2) * Math.min(1, k);
      },
    };
  };
  const C = {};
  for (const code of Object.keys(GEO)) C[code] = makeCountry(code, 3);

  const END = W(15, 'which');
  const UP = {
    tr: [-1, off(0) + 0.6],
    md: [W(2, 'moldova'), off(2)],
    ge: [W(3, 'georgia'), off(3)],
    am: [W(4, 'armenia'), off(4)],
    ro: [W(5, 'romania'), off(5)],
    bg: [W(6, 'bulgaria'), off(6)],
    hu: [W(7, 'cube'), off(7)],
    hr: [W(8, 'came'), off(8)],
    at: [W(9, 'austria'), off(9)],
    es: [W(10, 'spain'), off(10)],
    gr: [W(11, 'greece'), off(11)],
    ee: [W(12, 'estonia'), off(12)],
    be: [W(13, 'belgium'), off(14)],
    nl: [W(13, 'netherlands'), off(14)],
  };
  const upK = (code, t) => {
    const [a, b] = UP[code];
    let k = pop(t, a, 0.4) * (1 - smooth((t - b) / 0.3));
    k = Math.max(k, pop(t, END + Object.keys(UP).indexOf(code) * 0.05, 0.4));
    return k;
  };

  // ---------------------------------------------------------------- things standing on the map
  const tmpN = new THREE.Vector3(), tmpP = new THREE.Vector3(), screenUp = new THREE.Vector3(0, 1, 0);
  const standUp = (obj, lat, lon, lift = 0.012) => {
    dirOf(lat, lon, tmpN);
    obj.position.copy(tmpN).multiplyScalar(1 + lift);
    obj.up.copy(screenUp);
    tmpP.copy(camera.position);
    obj.lookAt(tmpP);
  };
  const chars = [];
  const mkChar = (look) => {
    const ch = createChar(THREE, look);
    ch.mesh.renderOrder = 6;
    ch.mesh.material.depthTest = false;
    scene.add(ch.mesh);
    chars.push(ch);
    return ch;
  };
  const place = (ch, lat, lon, h, vis = true) => {
    ch.mesh.visible = vis && h > 0.0005;
    if (!ch.mesh.visible) return;
    standUp(ch.mesh, lat, lon);
    ch.mesh.scale.set(h / 2, h / 2, h / 2);
  };
  // flat cut-out props (canvas drawings) standing up like the characters
  const cutout = (w, h, paint, order = 5) => {
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * 256);
    cv.height = Math.round(h * 256);
    const c = cv.getContext('2d');
    c.lineJoin = 'round';
    c.lineCap = 'round';
    paint(c, cv.width, cv.height);
    const geo = new THREE.PlaneGeometry(w / h, 1);
    geo.translate(0, 0.5, 0);
    const tx = texOf(cv);
    return () => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: tx, transparent: true, alphaTest: 0.5, depthTest: false, toneMapped: false}));
      m.renderOrder = order;
      scene.add(m);
      return m;
    };
  };
  const setCut = (m, lat, lon, h, k) => {
    m.visible = k > 0.01 && h > 0;
    if (!m.visible) return;
    standUp(m, lat, lon);
    m.scale.setScalar(h * k);
  };
  const ink = (c, lw) => {
    c.lineWidth = lw;
    c.strokeStyle = INK;
    c.stroke();
  };
  const label = (c, w, h, txt, y, size, col = INK) => {
    c.font = `900 ${size}px Inter`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = col;
    c.fillText(txt, w / 2, y);
  };
  const bottles = cutout(1.6, 1, (c, w, h) => {
    for (let i = 0; i < 5; i++) {
      const x = w * (0.12 + i * 0.19);
      c.beginPath();
      c.moveTo(x - 22, h * 0.95);
      c.lineTo(x - 22, h * 0.42);
      c.quadraticCurveTo(x - 22, h * 0.3, x - 8, h * 0.26);
      c.lineTo(x - 8, h * 0.08);
      c.lineTo(x + 8, h * 0.08);
      c.lineTo(x + 8, h * 0.26);
      c.quadraticCurveTo(x + 22, h * 0.3, x + 22, h * 0.42);
      c.lineTo(x + 22, h * 0.95);
      c.closePath();
      c.fillStyle = i % 2 ? '#5a1e2e' : '#2f5a2a';
      c.fill();
      ink(c, 8);
      c.fillStyle = '#f4ecd8';
      c.fillRect(x - 16, h * 0.55, 32, h * 0.2);
    }
  });
  const jug = cutout(0.9, 1, (c, w, h) => {
    c.beginPath();
    c.moveTo(w * 0.36, h * 0.08);
    c.lineTo(w * 0.64, h * 0.08);
    c.quadraticCurveTo(w * 0.98, h * 0.34, w * 0.8, h * 0.72);
    c.quadraticCurveTo(w * 0.62, h * 0.98, w * 0.5, h * 0.98);
    c.quadraticCurveTo(w * 0.38, h * 0.98, w * 0.2, h * 0.72);
    c.quadraticCurveTo(w * 0.02, h * 0.34, w * 0.36, h * 0.08);
    c.closePath();
    c.fillStyle = '#c0703a';
    c.fill();
    ink(c, 10);
    c.fillStyle = '#7b2d5a';
    for (const [x, y] of [[0.42, 0.5], [0.52, 0.5], [0.47, 0.6], [0.57, 0.6], [0.52, 0.7]]) {
      c.beginPath();
      c.arc(w * x, h * y, w * 0.06, 0, Math.PI * 2);
      c.fill();
    }
  });
  const shoe = cutout(1.4, 0.7, (c, w, h) => {
    c.beginPath();
    c.moveTo(w * 0.06, h * 0.86);
    c.quadraticCurveTo(w * 0.04, h * 0.4, w * 0.3, h * 0.3);
    c.lineTo(w * 0.52, h * 0.34);
    c.quadraticCurveTo(w * 0.7, h * 0.36, w * 0.94, h * 0.66);
    c.quadraticCurveTo(w * 0.98, h * 0.9, w * 0.8, h * 0.92);
    c.lineTo(w * 0.1, h * 0.92);
    c.closePath();
    c.fillStyle = '#8a5a2b';
    c.fill();
    ink(c, 10);
    c.setLineDash([12, 10]);
    c.beginPath();
    c.moveTo(w * 0.3, h * 0.36);
    c.quadraticCurveTo(w * 0.5, h * 0.6, w * 0.82, h * 0.62);
    c.lineWidth = 6;
    c.strokeStyle = '#f4ecd8';
    c.stroke();
    c.setLineDash([]);
  });
  const palace = cutout(1.8, 1, (c, w, h) => {
    const tier = (x0, x1, y0, y1) => {
      c.beginPath();
      c.rect(w * x0, h * y0, w * (x1 - x0), h * (y1 - y0));
      c.fillStyle = '#efe6d2';
      c.fill();
      ink(c, 8);
      for (let x = x0 + 0.03; x < x1 - 0.03; x += 0.05) {
        c.fillStyle = '#5a6582';
        c.fillRect(w * x, h * (y0 + 0.04), w * 0.025, h * (y1 - y0 - 0.08));
      }
    };
    tier(0.04, 0.96, 0.6, 0.96);
    tier(0.14, 0.86, 0.34, 0.6);
    tier(0.3, 0.7, 0.14, 0.34);
    c.fillStyle = '#d64545';
    c.fillRect(w * 0.49, h * 0.02, w * 0.02, h * 0.12);
  });
  const gold = cutout(1.2, 0.8, (c, w, h) => {
    const bar = (x, y) => {
      c.beginPath();
      c.moveTo(x - 46, y);
      c.lineTo(x + 46, y);
      c.lineTo(x + 34, y - 30);
      c.lineTo(x - 34, y - 30);
      c.closePath();
      c.fillStyle = '#f2c14e';
      c.fill();
      ink(c, 7);
    };
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3 - r; k++) bar(w * (0.3 + k * 0.2 + r * 0.1), h * (0.95 - r * 0.24));
  });
  const cube = cutout(1, 1, (c, w, h) => {
    const cols = ['#e63946', '#2f7a3f', '#1d4ed8', '#f2c14e', '#f08a24', '#ffffff'];
    const cx = w / 2, cy = h * 0.5, s = w * 0.27;
    const face = (ox, oy, ax, ay, bx, by, seed) => {
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          const p = (u, v) => [cx + ox + ax * u + bx * v, cy + oy + ay * u + by * v];
          const q = [p(i / 3, j / 3), p((i + 1) / 3, j / 3), p((i + 1) / 3, (j + 1) / 3), p(i / 3, (j + 1) / 3)];
          c.beginPath();
          c.moveTo(...q[0]);
          q.slice(1).forEach((pt) => c.lineTo(...pt));
          c.closePath();
          c.fillStyle = cols[(i * 3 + j + seed) % 6];
          c.fill();
          ink(c, 5);
        }
    };
    face(0, -s * 0.5, s, -s * 0.5, -s, -s * 0.5, 0);
    face(-s, 0, s, s * 0.5, 0, s * 1.1, 2);
    face(0, s * 0.5, s, -s * 0.5, 0, s * 1.1, 4);
  });
  const tie = cutout(0.5, 1, (c, w, h) => {
    c.beginPath();
    c.moveTo(w * 0.3, h * 0.04);
    c.lineTo(w * 0.7, h * 0.04);
    c.lineTo(w * 0.6, h * 0.2);
    c.lineTo(w * 0.8, h * 0.82);
    c.lineTo(w * 0.5, h * 0.98);
    c.lineTo(w * 0.2, h * 0.82);
    c.lineTo(w * 0.4, h * 0.2);
    c.closePath();
    c.fillStyle = '#d64545';
    c.fill();
    ink(c, 9);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) c.fillRect(w * (0.36 + k * 0.16), h * (0.32 + i * 0.13), w * 0.1, h * 0.05);
  });
  const elephant = cutout(1.4, 1, (c, w, h) => {
    for (const x of [0.28, 0.42, 0.62, 0.74]) {
      c.beginPath();
      c.rect(w * x, h * 0.6, w * 0.09, h * 0.34);
      c.fillStyle = '#9aa0ad';
      c.fill();
      ink(c, 8);
    }
    c.beginPath();
    c.ellipse(w * 0.52, h * 0.5, w * 0.32, h * 0.26, 0, 0, Math.PI * 2);
    c.fillStyle = '#9aa0ad';
    c.fill();
    ink(c, 10);
    c.beginPath();
    c.ellipse(w * 0.22, h * 0.36, w * 0.15, h * 0.18, 0, 0, Math.PI * 2);
    c.fill();
    ink(c, 10);
    c.beginPath();
    c.moveTo(w * 0.12, h * 0.44);
    c.quadraticCurveTo(w * 0.04, h * 0.7, w * 0.12, h * 0.86);
    c.lineWidth = 26;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 14;
    c.strokeStyle = '#9aa0ad';
    c.stroke();
    c.beginPath();
    c.ellipse(w * 0.3, h * 0.34, w * 0.07, h * 0.14, 0.3, 0, Math.PI * 2);
    c.fillStyle = '#b8bdc8';
    c.fill();
    ink(c, 7);
    c.beginPath();
    c.arc(w * 0.18, h * 0.32, 6, 0, Math.PI * 2);
    c.fillStyle = INK;
    c.fill();
  });
  const plate = cutout(1.4, 0.8, (c, w, h) => {
    c.beginPath();
    c.ellipse(w / 2, h * 0.7, w * 0.4, h * 0.2, 0, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
    ink(c, 9);
    c.beginPath();
    c.ellipse(w / 2, h * 0.56, w * 0.26, h * 0.2, 0, 0, Math.PI * 2);
    c.fillStyle = '#a8582b';
    c.fill();
    ink(c, 9);
    c.fillStyle = '#d98a4a';
    c.beginPath();
    c.ellipse(w * 0.44, h * 0.5, w * 0.1, h * 0.06, -0.3, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(w * (0.4 + i * 0.1), h * 0.3);
      c.quadraticCurveTo(w * (0.36 + i * 0.1), h * 0.16, w * (0.42 + i * 0.1), h * 0.04);
      c.lineWidth = 6;
      c.strokeStyle = 'rgba(255,255,255,0.8)';
      c.stroke();
    }
  });
  const athos = cutout(1.3, 1, (c, w, h) => {
    c.beginPath();
    c.moveTo(w * 0.5, h * 0.06);
    c.lineTo(w * 0.96, h * 0.95);
    c.lineTo(w * 0.04, h * 0.95);
    c.closePath();
    c.fillStyle = '#7a8a6a';
    c.fill();
    ink(c, 12);
    const cx = w * 0.5, cy = h * 0.6, r = w * 0.2;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
    c.lineWidth = 16;
    c.strokeStyle = '#e63946';
    c.stroke();
    c.fillStyle = INK;
    c.beginPath();
    c.arc(cx, cy - r * 0.42, r * 0.18, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(cx - r * 0.4, cy + r * 0.6);
    c.lineTo(cx, cy - r * 0.2);
    c.lineTo(cx + r * 0.4, cy + r * 0.6);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(cx - r * 0.7, cy - r * 0.7);
    c.lineTo(cx + r * 0.7, cy + r * 0.7);
    c.lineWidth = 16;
    c.strokeStyle = '#e63946';
    c.stroke();
  });
  const laptop = cutout(1.2, 0.9, (c, w, h) => {
    c.beginPath();
    c.roundRect(w * 0.14, h * 0.08, w * 0.72, h * 0.6, 14);
    c.fillStyle = '#3a3d4d';
    c.fill();
    ink(c, 10);
    c.fillStyle = '#e8f4ff';
    c.fillRect(w * 0.2, h * 0.14, w * 0.6, h * 0.48);
    c.beginPath();
    c.moveTo(w * 0.36, h * 0.4);
    c.lineTo(w * 0.46, h * 0.52);
    c.lineTo(w * 0.66, h * 0.24);
    c.lineWidth = 20;
    c.strokeStyle = '#2f7a3f';
    c.stroke();
    c.beginPath();
    c.moveTo(w * 0.06, h * 0.9);
    c.lineTo(w * 0.94, h * 0.9);
    c.lineTo(w * 0.86, h * 0.7);
    c.lineTo(w * 0.14, h * 0.7);
    c.closePath();
    c.fillStyle = '#5a5f6e';
    c.fill();
    ink(c, 9);
  });
  const splitHouse = cutout(1.6, 1.3, (c, w, h) => {
    const body = () => {
      c.beginPath();
      c.moveTo(w * 0.08, h * 0.96);
      c.lineTo(w * 0.08, h * 0.44);
      c.lineTo(w * 0.5, h * 0.12);
      c.lineTo(w * 0.92, h * 0.44);
      c.lineTo(w * 0.92, h * 0.96);
      c.closePath();
    };
    c.save();
    body();
    c.clip();
    c.fillStyle = '#e9c46a';
    c.fillRect(0, 0, w / 2, h);
    c.fillStyle = '#f08a24';
    c.fillRect(w / 2, 0, w / 2, h);
    c.restore();
    body();
    ink(c, 10);
    c.beginPath();
    c.roundRect(w * 0.4, h * 0.6, w * 0.2, h * 0.36, [20, 20, 0, 0]);
    c.fillStyle = '#5a3a22';
    c.fill();
    ink(c, 8);
    c.setLineDash([16, 12]);
    c.beginPath();
    c.moveTo(w / 2, h * 0.14);
    c.lineTo(w / 2, h * 0.98);
    c.lineWidth = 9;
    c.strokeStyle = '#ffffff';
    c.stroke();
    c.setLineDash([]);
    for (const [x, img] of [[0.24, FLAGS.be], [0.76, FLAGS.nl]]) {
      c.drawImage(img, w * x - 46, h * 0.48, 92, 69);
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.strokeRect(w * x - 46, h * 0.48, 92, 69);
    }
  });
  void label;

  // cast and props
  const tallMan = mkChar('suit');
  const tallWoman = mkChar('lady');
  const shorty = mkChar('tourist');
  const tieGuy = mkChar('suit');
  const neighbor = mkChar('tourist');
  const mBottles = bottles(), mJug = jug(), mShoe = shoe(), mPalace = palace(), mGold = gold(), mCube = cube(), mTie = tie(), mEle = elephant(), mPlate = plate(), mAthos = athos(), mLaptop = laptop(), mHouse = splitHouse();

  // labels: screen-space, crisp, upper third
  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = '<div class="lbl"></div><div class="lbl b"></div><div class="capw"></div>';
  app.appendChild(ov);
  const lblEls = [...ov.querySelectorAll('.lbl')];
  const capw = ov.querySelector('.capw');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    [W(0, 'turkiye'), W(0, 'and'), 'MAN: 251 cm'],
    [W(0, 'tallest', 1), off(0), 'WOMAN: 215 cm'],
    [W(1, 'part'), W(1, 'stay'), 'PART 2'],
    [W(1, 'last'), off(1), 'LAST ONE = STRANGEST'],
    [W(2, 'two'), W(2, 'more'), '~2,000,000 BOTTLES'],
    [W(2, 'hundred'), off(2), '120+ MILES OF TUNNELS'],
    [W(3, 'eight'), off(3), '8,000 YEARS AGO'],
    [W(4, 'fifty'), off(4), '5,500 YEARS OLD'],
    [W(5, 'heaviest'), off(5), 'HEAVIEST BUILDING'],
    [W(6, 'six'), off(6), '6,000+ YEARS OLD'],
    [W(7, 'invented'), off(7), "RUBIK'S CUBE, 1974"],
    [W(8, 'necktie'), off(8), 'THE NECKTIE'],
    [W(9, 'seventeen'), off(9), 'SINCE 1752'],
    [W(10, 'seventeen'), off(10), 'SINCE 1725'],
    [W(11, 'banned'), off(11), 'NO WOMEN ALLOWED'],
    [W(12, 'vote'), off(12), 'ONLINE VOTING, 2005'],
    [W(13, 'baarle'), off(13), 'BAARLE'],
    [W(14, 'front'), off(14), 'DOOR = COUNTRY']  ];

  const win = (t, a, b, d = 0.35) => pop(t, a, d) * (1 - smooth((t - b) / 0.3));
  const render = (t) => {
    const cam = camAt(t);
    const shift = 2.6 * Math.min(cam.dist, 1.2);
    const hx = Math.sin(t * 0.7) * 0.15 * cam.dist, hy = Math.sin(t * 0.9 + 1) * 0.1 * cam.dist;
    dirOf(cam.lat - shift + hy, cam.lon + hx, vA);
    camera.position.copy(vA).multiplyScalar(1 + cam.dist);
    dirOf(cam.lat - shift * 0.15 + hy, cam.lon + hx, vB);
    camera.up.set(0, 1, 0);
    camera.lookAt(vB);
    camera.near = Math.max(0.002, cam.dist * 0.05);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    screenUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    sun.position.copy(camera.position).add(new THREE.Vector3(2, 3, 0));
    const z = cam.dist, h = z * 0.25;

    for (const code of Object.keys(C)) C[code].set(upK(code, t));

    // 0: the tallest man and woman, next to an ordinary tourist
    const k0 = win(t, -1, off(0) + 0.5);
    place(shorty, 39.0, 27.6, h * 0.75 * k0, k0 > 0.01);
    place(tallMan, 39.0, 33.0, h * 1.25 * pop(t, W(0, 'turkiye') - 0.2, 0.4) * (1 - smooth((t - off(0) - 0.5) / 0.3)), k0 > 0.01);
    place(tallWoman, 39.0, 38.6, h * 1.1 * pop(t, W(0, 'tallest', 1) - 0.1, 0.4) * (1 - smooth((t - off(0) - 0.5) / 0.3)), k0 > 0.01);
    if (k0 > 0.01) {
      shorty.draw({expr: t > W(0, 'isnt') ? 'shock' : 'neutral', armL: [20, 10], armR: [20, 10], lookX: 0.8, lookY: -0.8, blink: blink(t)});
      tallMan.draw({expr: 'smug', armL: [20, 10], armR: [70, 30], lookX: -0.5, blink: blink(t, 0.6)});
      tallWoman.draw({expr: 'grin', armL: [20, 10], armR: [150, 170], lookX: -0.5, blink: blink(t, 1.3)});
    }
    setCut(mBottles, 48.6, 28.8, z * 0.13, win(t, W(2, 'wine') - 0.1, off(2)));
    setCut(mJug, 43.4, 43.6, z * 0.14, win(t, W(3, 'wine') - 0.1, off(3)));
    setCut(mShoe, 41.3, 45.0, z * 0.08, win(t, W(4, 'shoe') - 0.1, off(4)));
    setCut(mPalace, 45.6, 25.0, z * 0.16, win(t, W(5, 'heaviest') - 0.1, off(5)));
    setCut(mGold, 43.7, 25.3, z * 0.12, win(t, W(6, 'gold') - 0.1, off(6)));
    setCut(mCube, 48.4, 19.4, z * 0.16, win(t, W(7, 'cube') - 0.1, off(7)));
    const k8 = win(t, W(8, 'necktie') - 0.1, off(8));
    setCut(mTie, 45.0, 17.2, z * 0.14, k8);
    place(tieGuy, 45.2, 15.4, h * k8, k8 > 0.01);
    if (k8 > 0.01) tieGuy.draw({expr: 'smug', armR: [110, 140], armL: [20, 10], lookX: 0.5, blink: blink(t, 0.4)});
    setCut(mEle, 47.5, 14.4, z * 0.12, win(t, W(9, 'zoo') - 0.1, off(9)));
    setCut(mPlate, 43.0, -3.7, z * 0.12, win(t, W(10, 'restaurant') - 0.1, off(10)));
    setCut(mAthos, 40.16, 24.33, z * 0.16, win(t, W(11, 'mountain') - 0.1, off(11)));
    setCut(mLaptop, 60.1, 25.5, z * 0.13, win(t, W(12, 'vote') - 0.15, off(12)));
    const kh = win(t, W(13, 'runs') - 0.2, off(14));
    setCut(mHouse, 51.42, 4.93, z * 0.2, kh);
    const kn = win(t, W(14, 'front') - 0.2, off(14));
    place(neighbor, 51.415, 4.985, h * 0.62 * kn, kn > 0.01);
    if (kn > 0.01) neighbor.draw({expr: t > W(14, 'decides') ? 'shock' : 'think', armR: [150, 125], armL: [20, 10], lookX: -0.6, lookY: 0.3, blink: blink(t, 1)});

    renderer.render(scene, camera);

    const act = LBL.filter(([a, b]) => t >= a - 0.05 && t < b + 0.25).slice(0, 2);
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
      el.style.transform = `translate(${innerWidth / 2}px, ${innerHeight * 0.115 + i * 105}px) translate(-50%, -50%) scale(${0.6 + 0.4 * p}) rotate(-3deg)`;
    });
    const w = CAPS.find((x) => t >= x.a && t < x.b);
    if (w) {
      if (capw.textContent !== w.text) capw.textContent = w.text;
      capw.className = 'capw' + (w.hot ? ' hot' : '');
      const p = easeOutBack(clamp01((t - w.a) / 0.1));
      capw.style.transform = `scale(${0.75 + 0.25 * p})`;
      capw.style.opacity = 1;
    } else capw.style.opacity = 0;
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
