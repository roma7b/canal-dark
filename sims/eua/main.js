import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';
import GEO from './geo.json';
import EARTH from '../recordes/earth.jpg';

// US state records, English, for the US-heavy audience. Same engine as sims/europa:
// one continuous flight over a satellite globe, state flags cut to each state's shape
// with an ink outline, stick characters and cut-out props on the map. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'eua', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  [0, 28.5, -83.5, 0.72], [W(0, 'florida') + 0.25, 28.3, -83, 0.66], [W(0, 'california'), 37, -119.5, 0.7], [W(0, 'its') - 0.05, 37, -119.5, 0.66], [W(0, 'alaska'), 63, -152, 1.15], [L(1).a - 0.3, 63, -150, 1.05],
  [W(1, 'texas'), 52, -125, 2.0], [L(2).a - 0.4, 52, -128, 2.0],
  [W(2, 'rhode'), 41.6, -71.5, 0.16], [L(3).a - 0.55, 41.6, -71.5, 0.14],
  [W(3, 'texas'), 31, -99.5, 0.72], [L(4).a - 0.5, 31, -99.5, 0.66],
  [W(4, 'california'), 37, -119.5, 0.62], [L(5).a - 0.55, 37, -119.5, 0.56],
  [W(5, 'wyoming'), 43, -107.5, 0.45], [L(6).a - 0.55, 43, -107.5, 0.41],
  [W(6, 'montana'), 47, -109.6, 0.5], [L(7).a - 0.55, 47, -109.6, 0.46],
  [W(7, 'kentucky'), 37.6, -85.3, 0.38], [L(8).a - 0.55, 37.6, -85.3, 0.35],
  [W(8, 'maine'), 45.3, -69.2, 0.4], [L(9).a - 0.5, 45.3, -69.2, 0.36],
  [W(9, 'tennessee'), 37, -88.5, 0.62], [L(10).a - 0.45, 37, -88.5, 0.57],
  [W(10, 'michigan'), 45, -85.5, 0.62], [L(11).a - 0.55, 45, -85.5, 0.57],
  [W(11, 'louisiana'), 31, -92, 0.42], [L(12).a - 0.55, 31, -92, 0.38],
  [W(12, 'nebraska'), 41.5, -99.8, 0.45], [L(13).a - 0.6, 41.5, -99.8, 0.41],
  [W(13, 'hawaii'), 20.6, -157.2, 0.45], [L(14).a - 0.6, 20.6, -157.2, 0.41],
  [W(14, 'arizona'), 34.2, -111.7, 0.45], [L(15).a - 0.5, 34.2, -111.7, 0.41],
  [W(15, 'new'), 40.2, -74.7, 0.24], [L(16).a - 0.5, 40.2, -74.7, 0.22],
  [W(16, 'colorados'), 39, -105.5, 0.45], [L(17).a - 0.45, 39, -105.5, 0.41],
  [W(17, 'delaware'), 39, -75.5, 0.2], [L(18).a - 0.4, 39, -75.5, 0.18],
  [W(18, 'these'), 44, -112, 1.75], [TL.duration, 44, -110, 1.85]];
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
    // sticker rim: white outside the ink, so dark flags still read on the map
    fc.save();
    path(fc);
    fc.rect(0, 0, cw, ch);
    fc.clip('evenodd');
    fc.lineWidth = lw * 3.2;
    fc.strokeStyle = '#ffffff';
    path(fc);
    fc.stroke();
    fc.restore();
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
  for (const code of Object.keys(GEO)) C[code] = makeCountry(code, code === 'hi' ? 7 : 3);

  const END = W(18, 'every');
  const UP = {
    fl: [-1, W(0, 'its') + 0.1],
    ca: [W(0, 'california'), W(0, 'its') + 0.1],
    ak: [W(0, 'alaska'), off(2)],
    tx: [W(1, 'texas'), off(4)],
    mt: [W(1, 'montana'), off(1)],
    ri: [W(2, 'rhode'), off(2)],
    wy: [W(5, 'wyoming'), off(5)],
    ky: [W(7, 'kentucky'), off(7)],
    me: [W(8, 'maine'), off(8)],
    tn: [W(9, 'tennessee'), off(9)],
    mo: [W(9, 'missouri'), off(9)],
    mi: [W(10, 'michigan'), off(10)],
    la: [W(11, 'louisiana'), off(11)],
    ne: [W(12, 'nebraska'), off(12)],
    hi: [W(13, 'hawaii'), off(13)],
    az: [W(14, 'arizona'), off(14)],
    nj: [W(15, 'new'), off(15)],
    co: [W(16, 'colorados'), off(16)],
    de: [W(17, 'delaware'), off(17)],
  };
  // states that come back for a second line
  const AGAIN = {ca: [[W(1, 'california'), off(1)], [W(4, 'california'), off(4)]], mt: [[W(6, 'montana'), off(6)]]};
  const upK = (code, t) => {
    let k = 0;
    for (const [a, b] of [UP[code], ...(AGAIN[code] || [])]) k = Math.max(k, pop(t, a, 0.4) * (1 - smooth((t - b) / 0.3)));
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
  const mountain = cutout(1.3, 1, (c, w, h) => {
    const tri = () => {
      c.beginPath();
      c.moveTo(w * 0.5, h * 0.06);
      c.lineTo(w * 0.96, h * 0.95);
      c.lineTo(w * 0.04, h * 0.95);
      c.closePath();
    };
    tri();
    c.fillStyle = '#8a8fa3';
    c.fill();
    c.beginPath();
    c.moveTo(w * 0.5, h * 0.06);
    c.lineTo(w * 0.64, h * 0.34);
    c.lineTo(w * 0.56, h * 0.3);
    c.lineTo(w * 0.5, h * 0.38);
    c.lineTo(w * 0.43, h * 0.3);
    c.lineTo(w * 0.36, h * 0.34);
    c.closePath();
    c.fillStyle = '#ffffff';
    c.fill();
    tri();
    ink(c, 12);
  });
  const cow = cutout(1.5, 1, (c, w, h) => {
    const leg = (x) => {
      c.beginPath();
      c.rect(w * x, h * 0.6, w * 0.07, h * 0.34);
      c.fillStyle = '#ffffff';
      c.fill();
      ink(c, 8);
    };
    [0.2, 0.3, 0.62, 0.72].forEach(leg);
    c.beginPath();
    c.roundRect(w * 0.14, h * 0.28, w * 0.66, h * 0.4, 30);
    c.fillStyle = '#ffffff';
    c.fill();
    ink(c, 10);
    c.fillStyle = INK;
    for (const [x, y, rx, ry] of [[0.32, 0.4, 0.07, 0.07], [0.55, 0.5, 0.08, 0.06], [0.68, 0.36, 0.05, 0.05]]) {
      c.beginPath();
      c.ellipse(w * x, h * y, w * rx, h * ry, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.beginPath();
    c.roundRect(w * 0.74, h * 0.14, w * 0.2, h * 0.3, 18);
    c.fillStyle = '#ffffff';
    c.fill();
    ink(c, 10);
    c.beginPath();
    c.roundRect(w * 0.76, h * 0.32, w * 0.18, h * 0.14, 12);
    c.fillStyle = '#f2a7b5';
    c.fill();
    ink(c, 8);
  });
  const barrel = cutout(0.8, 1, (c, w, h) => {
    c.beginPath();
    c.ellipse(w / 2, h / 2, w * 0.44, h * 0.46, 0, 0, Math.PI * 2);
    c.fillStyle = '#9a6532';
    c.fill();
    ink(c, 10);
    c.fillStyle = '#5a5f6e';
    for (const y of [0.26, 0.74]) c.fillRect(w * 0.08, h * y - 8, w * 0.84, 16);
    c.beginPath();
    c.ellipse(w / 2, h / 2, w * 0.44, h * 0.46, 0, 0, Math.PI * 2);
    ink(c, 10);
  });
  const pump = cutout(0.8, 1.2, (c, w, h) => {
    c.beginPath();
    c.roundRect(w * 0.12, h * 0.08, w * 0.6, h * 0.86, 14);
    c.fillStyle = '#d64545';
    c.fill();
    ink(c, 10);
    c.beginPath();
    c.roundRect(w * 0.22, h * 0.16, w * 0.4, h * 0.22, 8);
    c.fillStyle = '#e8f4ff';
    c.fill();
    ink(c, 7);
    c.beginPath();
    c.moveTo(w * 0.72, h * 0.3);
    c.quadraticCurveTo(w * 0.98, h * 0.4, w * 0.9, h * 0.7);
    ink(c, 9);
  });
  const clock = cutout(1, 1, (c, w, h) => {
    c.beginPath();
    c.arc(w / 2, h / 2, w * 0.42, 0, Math.PI * 2);
    c.fillStyle = '#fbf6ec';
    c.fill();
    ink(c, 14);
    c.beginPath();
    c.moveTo(w / 2, h / 2);
    c.lineTo(w / 2, h * 0.22);
    c.moveTo(w / 2, h / 2);
    c.lineTo(w * 0.7, h * 0.58);
    ink(c, 12);
    c.beginPath();
    c.moveTo(w * 0.16, h * 0.16);
    c.lineTo(w * 0.84, h * 0.84);
    c.lineWidth = 22;
    c.strokeStyle = '#e63946';
    c.stroke();
  });
  const pins = {};
  const setPin = () => {};

  // cast and props
  const thinker = mkChar('tourist');
  const cowboy = mkChar('cowboy');
  const loner = mkChar('hoodie');
  const rancher = mkChar('worker');
  const sipper = mkChar('suit');
  const surfer = mkChar('tee');
  const islander = mkChar('tourist');
  const attendant = mkChar('worker');
  const hiker = mkChar('hoodie');
  const cows = Array.from({length: 7}, () => cow());
  const barrels = Array.from({length: 9}, () => barrel());
  const gas = pump();
  const noClock = clock();
  const peak = mountain();
  const r = rng(8);
  const cowAt = cows.map((_, i) => [45.6 + (i % 3) * 1.1 + r() * 0.4, -113 + i * 1.15 + r() * 0.3, 0.8 + r() * 0.3, r()]);
  const barrelAt = barrels.map((_, i) => [36.9 + (i % 3) * 0.55, -88 + i * 0.6, 0.8 + r() * 0.3, r()]);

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
    [W(0, 'combined') - 0.3, off(0), '6,640 MILES OF COAST'],
    [W(1, 'together') - 0.2, off(1), 'TX + CA + MT < AK'],
    [W(2, 'four'), off(2), '430×'],
    [W(3, 'europe'), off(3), 'BIGGER THAN FRANCE'],
    [W(4, 'fourth'), off(4), '#4 ECONOMY ON EARTH'],
    [W(5, 'under'), off(5), '587,000 PEOPLE'],
    [W(6, 'cows'), off(6), '2 COWS PER PERSON'],
    [W(7, 'bourbon'), off(7), '14 MILLION BARRELS'],
    [W(8, 'one'), off(8), '1 NEIGHBOR'],
    [W(9, 'eight'), off(9), '8 NEIGHBORS EACH'],
    [W(10, 'four'), off(10), '4 OF 5 GREAT LAKES'],
    [W(11, 'parishes'), off(11), '64 PARISHES'],
    [W(12, 'onehouse'), off(12), '1 HOUSE'],
    [W(13, 'islands'), off(13), '100% ISLANDS'],
    [W(14, 'never'), off(14), 'NO DAYLIGHT SAVING'],
    [W(15, 'pump'), off(15), 'NO SELF-SERVE'],
    [W(16, 'three'), off(16), '3,317 ft'],
    [W(17, 'first'), off(17), 'DEC 7, 1787']  ];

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
    for (const code of Object.keys(pins)) setPin(code, t, z * 0.3);

    // 0: a tourist in Florida
    const k0 = win(t, -1, W(0, 'alaska') + 0.3);
    place(thinker, 27.0, -81.0, h * 0.9 * k0, k0 > 0.01);
    if (k0 > 0.01) thinker.draw({expr: t > W(0, 'its') ? 'shock' : 'grin', armR: [150, 170], armL: [20, 10], lookX: t > W(0, 'its') ? -0.8 : 0.3, blink: blink(t)});
    // 3: Texas cowboy
    const k3 = win(t, W(3, 'bigger'), off(4));
    place(cowboy, 31.5, -100.5, h * k3, k3 > 0.01);
    if (k3 > 0.01) cowboy.draw({expr: 'smug', armL: [30, 10], armR: [70, 30], lookX: 0.4, blink: blink(t, 0.6)});
    // 4: California surfer
    const k4 = win(t, W(4, 'alone'), off(4));
    place(surfer, 36.0, -120.5, h * k4, k4 > 0.01);
    if (k4 > 0.01) surfer.draw({expr: 'grin', armL: [150, 170], armR: [150, 170], squash: 0.04 * Math.sin(t * 11), blink: blink(t, 1)});
    // 5: alone in Wyoming
    const k5 = win(t, W(5, 'fewest'), off(5));
    place(loner, 43.0, -107.5, h * k5, k5 > 0.01);
    if (k5 > 0.01) loner.draw({expr: 'sad', armL: [10, 5], armR: [10, 5], lookX: -0.4 + 0.8 * Math.sin(t * 1.4), blink: blink(t, 1.3)});
    // 6: cows outnumber the rancher
    cows.forEach((m, i) => {
      const [lat, lon, s, d] = cowAt[i];
      setCut(m, lat, lon, z * 0.07 * s, win(t, W(6, 'twice') + d * 0.6, off(6), 0.25));
    });
    const k6 = win(t, W(6, 'people'), off(6));
    place(rancher, 46.0, -109.5, h * k6, k6 > 0.01);
    if (k6 > 0.01) rancher.draw({expr: 'worried', sweat: true, armL: [20, 10], armR: [20, 10], lookX: Math.sin(t * 3) * 0.8});
    // 7: bourbon barrels
    barrels.forEach((m, i) => {
      const [lat, lon, s, d] = barrelAt[i];
      setCut(m, lat, lon, z * 0.07 * s, win(t, W(7, 'more') + d * 0.6, off(7), 0.25));
    });
    const k7 = win(t, W(7, 'bourbon'), off(7));
    place(sipper, 37.9, -84.2, h * k7, k7 > 0.01);
    if (k7 > 0.01) sipper.draw({expr: 'smug', armR: [130, 160], propR: 'beer', armL: [20, 10], blink: blink(t, 0.2)});
    // 13: Hawaii
    const k13 = win(t, W(13, 'only'), off(13));
    place(islander, 19.9, -155.6, h * k13, k13 > 0.01);
    if (k13 > 0.01) islander.draw({expr: 'grin', armL: [150, 170], armR: [40, 20], squash: 0.04 * Math.sin(t * 11), blink: blink(t, 1)});
    // 14: no clock change in Arizona
    setCut(noClock, 34.6, -111.7, z * 0.2, win(t, W(14, 'never'), off(14)));
    // 15: New Jersey pump and attendant
    setCut(gas, 40.35, -74.95, z * 0.25, win(t, W(15, 'jersey'), off(15)));
    const k15 = win(t, W(15, 'allowed'), off(15));
    place(attendant, 40.3, -74.35, h * k15, k15 > 0.01);
    if (k15 > 0.01) attendant.draw({expr: 'angry', armL: [100, 60], armR: [20, 10], lookX: -0.7, blink: blink(t, 0.9)});
    // 16: Colorado peak and hiker
    setCut(peak, 39.4, -106.0, z * 0.2, win(t, W(16, 'colorados'), off(16)));
    const k16 = win(t, W(16, 'lowest'), off(16));
    place(hiker, 38.6, -104.6, h * k16, k16 > 0.01);
    if (k16 > 0.01) hiker.draw({expr: 'grin', armL: [160, 175], armR: [160, 175], squash: 0.04 * Math.sin(t * 10), blink: blink(t, 2)});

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
