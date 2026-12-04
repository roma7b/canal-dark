import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';
import GEO from './geo.json';
import EARTH from '../recordes/earth.jpg';

// The Ghost Army (story, ~37 s), from Lucas's topic list. Same globe engine as sims/groenlandia:
// flags cut to each country's shape, stick characters and cut-out props on the map,
// a stylised inset for islands too small to see. Hook from the 2026-12-02 research.
// Lucas's rules: subtitle lower, labels below the top 18 %, no closing question. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'ghost', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  [0, 49.6, 3.4, 1.2], [W(0, 'rubber'), 49.4, 3.3, 0.23], [L(1).a - 0.2, 49.35, 3.3, 0.22],
  [W(1, 'artists'), 49.3, 3.3, 0.22], [W(2, 'inflatable'), 49.35, 3.4, 0.23], [L(3).a - 0.2, 49.3, 3.4, 0.22],
  [W(3, 'radio'), 49.25, 3.4, 0.22], [L(4).a - 0.2, 49.3, 3.5, 0.25],
  [W(4, 'march'), 51.45, 6.5, 0.14], [W(4, 'divisions'), 51.42, 6.45, 0.085], [L(5).a, 51.45, 6.55, 0.08],
  [W(5, 'rhine'), 51.5, 6.6, 0.078], [L(6).a, 51.45, 6.5, 0.082], [TL.duration, 51.45, 6.5, 0.078],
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
  const BIG = new Set([]);
  for (const code of Object.keys(GEO)) C[code] = makeCountry(code, BIG.has(code) ? 90 : 3);

  const END = TL.duration + 10;
  const UP = {
    fr: [[W(0, 'world'), END]],
    de: [[W(0, 'german'), END]],
    be: [[L(4).a, END]],
    nl: [[L(4).a + 0.1, END]],
    lu: [[L(4).a + 0.2, END]],
  };
  const upK = (code, t) => Math.max(0, ...UP[code].map(([a, b]) => pop(t, a, 0.4) * (1 - smooth((t - b) / 0.3))));

  // ---------------------------------------------------------------- things standing on the map
  const tmpN = new THREE.Vector3(), tmpP = new THREE.Vector3(), screenUp = new THREE.Vector3(0, 1, 0);
  const standUp = (obj, lat, lon, lift = 0.012) => {
    dirOf(lat, lon, tmpN);
    obj.position.copy(tmpN).multiplyScalar(1 + lift);
    obj.up.copy(screenUp);
    tmpP.copy(camera.position);
    obj.lookAt(tmpP);
  };
  const mkChar = (look) => {
    const ch = createChar(THREE, look);
    ch.mesh.renderOrder = 6;
    ch.mesh.material.depthTest = false;
    scene.add(ch.mesh);
    return ch;
  };
  const place = (ch, lat, lon, h, vis = true) => {
    ch.mesh.visible = vis && h > 0.0005;
    if (!ch.mesh.visible) return;
    standUp(ch.mesh, lat, lon);
    ch.mesh.scale.set(h / 2, h / 2, h / 2);
  };
  // flat cut-out props (canvas drawings) standing up like the characters
  const cutout = (w, h, paint, order = 5, res = 256) => {
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * res);
    cv.height = Math.round(h * res);
    const c = cv.getContext('2d');
    c.lineJoin = 'round';
    c.lineCap = 'round';
    paint(c, cv.width, cv.height);
    const geo = new THREE.PlaneGeometry(w / h, 1);
    geo.translate(0, 0.5, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: texOf(cv), transparent: true, alphaTest: 0.5, depthTest: false, toneMapped: false}));
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  const setCut = (m, lat, lon, h, k, sx = 1) => {
    m.visible = k > 0.01 && h > 0;
    if (!m.visible) return;
    standUp(m, lat, lon);
    m.scale.set(h * k * sx, h * k, h * k);
  };
  const ink = (c, lw) => {
    c.lineWidth = lw;
    c.strokeStyle = INK;
    c.stroke();
  };
  const outlined = (c, txt, x, y, px, fill = '#ffffff', lw = 10) => {
    c.font = `900 ${px}px Inter`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = lw;
    c.strokeStyle = INK;
    c.strokeText(txt, x, y);
    c.fillStyle = fill;
    c.fillText(txt, x, y);
  };
  // city name on a little post
  const cityTag = (txt) =>
    cutout(1.6, 1.0, (c, w, h) => {
      c.beginPath();
      c.rect(w / 2 - 9, h * 0.45, 18, h * 0.5);
      c.fillStyle = '#e9e4d8';
      c.fill();
      ink(c, 6);
      c.beginPath();
      c.arc(w / 2, h * 0.93, 18, 0, Math.PI * 2);
      c.fillStyle = '#e63946';
      c.fill();
      ink(c, 7);
      c.beginPath();
      c.roundRect(w * 0.06, h * 0.05, w * 0.88, h * 0.42, 22);
      c.fillStyle = '#ffffff';
      c.fill();
      ink(c, 10);
      let px = Math.round(h * 0.26);
      c.font = `900 ${px}px Inter`;
      while (c.measureText(txt).width > w * 0.8) c.font = `900 ${(px -= 2)}px Inter`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = INK;
      c.fillText(txt, w / 2, h * 0.27);
    });
  // raise a cut-out above the ground along the screen's up direction (a tank held overhead)
  const setCutUp = (m, lat, lon, h, k, dy) => {
    setCut(m, lat, lon, h, k);
    if (m.visible) m.position.addScaledVector(screenUp, dy);
  };
  const OLIVE = '#6b7d3a', OLIVE_D = '#4e5c2a';
  const paintTank = (c, w, h) => {
    c.beginPath();
    c.roundRect(w * 0.06, h * 0.62, w * 0.88, h * 0.3, h * 0.15);
    c.fillStyle = '#3a3d33';
    c.fill();
    ink(c, 9);
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.arc(w * (0.16 + i * 0.136), h * 0.77, h * 0.09, 0, Math.PI * 2);
      c.fillStyle = '#8a8d80';
      c.fill();
      ink(c, 6);
    }
    c.beginPath();
    c.moveTo(w * 0.08, h * 0.62);
    c.lineTo(w * 0.18, h * 0.4);
    c.lineTo(w * 0.86, h * 0.4);
    c.lineTo(w * 0.94, h * 0.62);
    c.closePath();
    c.fillStyle = OLIVE;
    c.fill();
    ink(c, 9);
    c.beginPath();
    c.rect(w * 0.55, h * 0.2, w * 0.4, h * 0.07);
    c.fillStyle = OLIVE_D;
    c.fill();
    ink(c, 7);
    c.beginPath();
    c.ellipse(w * 0.46, h * 0.36, w * 0.17, h * 0.17, 0, Math.PI, 0);
    c.closePath();
    c.fillStyle = OLIVE;
    c.fill();
    ink(c, 9);
    // white star
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? h * 0.035 : h * 0.085, a = -Math.PI / 2 + (i * Math.PI) / 5;
      c.lineTo(w * 0.32 + Math.cos(a) * r, h * 0.51 + Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = '#ffffff';
    c.fill();
  };
  const tank = () => cutout(1.8, 1.0, paintTank);
  const liftTank = tank();
  const ROW = [[49.9, 1.3], [50.0, 2.5], [49.9, 3.7], [50.0, 4.9], [49.9, 6.0]].map(([la, lo]) => ({la, lo, m: tank()}));
  const DECOY = [];
  for (let i = 0; i < 12; i++) DECOY.push({la: 51.18 + (i % 4) * 0.1, lo: 5.85 + Math.floor(i / 4) * 0.25 + (i % 2) * 0.1, m: tank()});
  const truck = cutout(1.8, 1.0, (c, w, h) => {
    c.beginPath();
    c.roundRect(w * 0.06, h * 0.35, w * 0.6, h * 0.42, 10);
    c.fillStyle = OLIVE;
    c.fill();
    ink(c, 9);
    c.beginPath();
    c.moveTo(w * 0.66, h * 0.77);
    c.lineTo(w * 0.66, h * 0.45);
    c.lineTo(w * 0.84, h * 0.45);
    c.lineTo(w * 0.94, h * 0.6);
    c.lineTo(w * 0.94, h * 0.77);
    c.closePath();
    c.fillStyle = OLIVE_D;
    c.fill();
    ink(c, 9);
    for (const x of [0.2, 0.52, 0.82]) {
      c.beginPath();
      c.arc(w * x, h * 0.8, h * 0.11, 0, Math.PI * 2);
      c.fillStyle = '#2b2d42';
      c.fill();
      ink(c, 7);
    }
    // speaker cone on the roof
    c.beginPath();
    c.moveTo(w * 0.24, h * 0.33);
    c.lineTo(w * 0.24, h * 0.18);
    c.lineTo(w * 0.5, h * 0.02);
    c.lineTo(w * 0.5, h * 0.33);
    c.closePath();
    c.fillStyle = '#c9cbbf';
    c.fill();
    ink(c, 8);
  });
  const waves = cutout(1.0, 1.0, (c, w, h) => {
    c.lineWidth = 14;
    for (const r of [0.22, 0.38, 0.54]) {
      c.beginPath();
      c.arc(0, h / 2, w * r, -0.7, 0.7);
      c.strokeStyle = INK;
      c.lineWidth = 22;
      c.stroke();
      c.strokeStyle = '#ffd23f';
      c.lineWidth = 10;
      c.stroke();
    }
  }, 6);
  const stamp = cutout(2.2, 0.8, (c, w, h) => {
    c.beginPath();
    c.roundRect(w * 0.04, h * 0.1, w * 0.92, h * 0.8, 14);
    c.fillStyle = 'rgba(255,255,255,0.92)';
    c.fill();
    c.lineWidth = 16;
    c.strokeStyle = '#d62828';
    c.stroke();
    c.font = `900 ${Math.round(h * 0.45)}px Inter`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#d62828';
    c.fillText('TOP SECRET', w / 2, h * 0.53);
  }, 10);
  const tube = (pts, r, color, order) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([a, b]) => dirOf(a, b).multiplyScalar(1.003))), 160, r, 8, false), new THREE.MeshBasicMaterial({color, transparent: true, depthTest: false, toneMapped: false}));
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  const rhine = tube([[51.1, 6.88], [51.23, 6.77], [51.33, 6.72], [51.43, 6.73], [51.55, 6.62], [51.66, 6.6], [51.78, 6.4], [51.87, 6.12]], 0.0013, '#3fa9f5', 4);
  const crossing = tube([[51.74, 6.25], [51.72, 6.45], [51.7, 6.65], [51.69, 6.85], [51.68, 7.05]], 0.0011, '#ffd23f', 9);
  const drawLine = (m, k) => {
    m.visible = k > 0.005;
    m.geometry.setDrawRange(0, Math.floor((m.geometry.index.count / 3) * clamp01(k)) * 3);
  };
  const rhineTag = cityTag('RHINE');
  const lifter = mkChar('soldier');
  const artist = mkChar('artist');
  const soldier2 = mkChar('soldier');
  const german = mkChar('grayCoat');
  // flags on poles for places too small to see
  const mkPin = (img) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 8), new THREE.MeshBasicMaterial({color: '#e9e4d8'}));
    pole.position.y = 0.5;
    g.add(pole);
    const cv = document.createElement('canvas');
    cv.width = 400;
    cv.height = 300;
    const c = cv.getContext('2d');
    c.drawImage(img, 0, 0, 400, 300);
    c.lineWidth = 14;
    c.strokeStyle = INK;
    c.strokeRect(7, 7, 386, 286);
    const fg = new THREE.PlaneGeometry(0.5, 0.375, 12, 1);
    fg.translate(0.25, 0, 0);
    const fl = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({map: texOf(cv), side: THREE.DoubleSide, transparent: true, toneMapped: false}));
    fl.position.y = 0.8;
    g.add(fl);
    g.userData = {fl, base: fg.attributes.position.array.slice()};
    g.traverse((o) => {
      if (o.material) o.material.depthTest = false;
      o.renderOrder = 7;
    });
    scene.add(g);
    return g;
  };
  const setPin = (g, lat, lon, h, k, t) => {
    g.visible = k > 0.01;
    if (!g.visible) return;
    standUp(g, lat, lon, 0.004);
    g.scale.setScalar(h * k);
    const {fl, base} = g.userData;
    const pa = fl.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const x = base[i * 3];
      pa.array[i * 3 + 2] = Math.sin(x * 9 - t * 7) * 0.08 * x;
    }
    pa.needsUpdate = true;
  };


  // our guide, popping up at each fact
  const guide = mkChar('tourist');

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
    [W(0, 'world'), W(0, 'rubber'), 'WORLD WAR II'],
    [W(0, 'rubber'), L(1).a - 0.1, 'RUBBER TANKS'],
    [W(1, 'ghost'), L(2).a - 0.1, 'THE GHOST ARMY'],
    [W(1, 'eleven'), L(2).a - 0.1, '1,100 MEN'],
    [W(2, 'inflatable'), L(3).a - 0.1, 'INFLATABLE'],
    [W(2, 'real'), L(3).a - 0.1, 'LOOKED REAL'],
    [W(3, 'speakers'), L(4).a - 0.1, 'FAKE SOUNDS'],
    [W(3, 'radio'), L(4).a - 0.1, 'FAKE RADIO'],
    [W(4, 'march'), W(4, 'two'), 'MARCH 1945'],
    [W(4, 'six'), L(5).a - 0.1, '600+ INFLATABLES'],
    [W(4, 'two'), L(5).a - 0.1, '= 2 DIVISIONS'],
    [W(5, 'wrong'), W(5, 'real'), 'WRONG WAY'],
    [W(5, 'real'), L(6).a - 0.1, 'REAL CROSSING'],
    [W(6, 'secret'), TL.duration + 1, 'SECRET UNTIL 1996'],
  ];

  const win = (t, a, b, d = 0.35) => pop(t, a, d) * (1 - smooth((t - b) / 0.3));
  const render = (t) => {
    const cam = camAt(t);
    const shift = 1.5 * Math.min(cam.dist, 1.2);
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

    guide.mesh.visible = false;
    // the soldier who lifts a rubber tank over his head
    const kl = win(t, W(0, 'one'), L(4).a);
    const hl = z * 0.16 * kl;
    place(lifter, 49.4, 1.9, hl, kl > 0.01);
    const lifting = t > W(0, 'tanks') && t < L(2).a;
    if (kl > 0.01) lifter.draw({expr: lifting ? 'grin' : 'smug', armL: lifting ? [160, 175] : [20, 10], armR: lifting ? [160, 175] : [20, 10], squash: lifting ? 0.03 * Math.sin(t * 9) : 0, blink: blink(t)});
    setCutUp(liftTank, 49.4, 1.9, z * 0.11, win(t, W(0, 'tanks'), W(1, 'ghost')), hl * 0.98);
    // the artists
    const ka = win(t, W(1, 'artists') - 0.2, L(4).a);
    place(artist, 48.9, 5.1, z * 0.15 * ka, ka > 0.01);
    if (ka > 0.01) artist.draw({expr: 'grin', armR: [110, 140], armL: [20, 10], lookX: -0.5, blink: blink(t, 0.7)});
    const k2 = win(t, W(1, 'hundred'), L(4).a);
    place(soldier2, 48.7, 0.7, z * 0.15 * k2, k2 > 0.01);
    if (k2 > 0.01) soldier2.draw({expr: t > W(3, 'speakers') ? 'shock' : 'neutral', armR: [20, 10], armL: [20, 10], lookX: 0.6, blink: blink(t, 1.3)});
    // a row of inflatable tanks
    ROW.forEach((r, i) => setCut(r.m, r.la, r.lo, z * 0.07, win(t, W(2, 'inflatable') + i * 0.12, L(4).a)));
    // the sound truck
    setCut(truck, 48.45, 3.0, z * 0.08, win(t, W(2, 'trucks'), L(4).a));
    const kw = win(t, W(3, 'speakers'), L(4).a);
    setCut(waves, 48.7, 3.85, z * 0.1 * (1 + 0.15 * Math.sin(t * 12)) * kw, kw > 0.01 ? 1 : 0);
    // the Rhine, the decoys, the real crossing
    drawLine(rhine, prog(t, W(4, 'march'), W(4, '1945') + 0.6, clamp01));
    setCut(rhineTag, 51.6, 6.6, z * 0.09, win(t, W(4, '1945'), TL.duration + 1));
    DECOY.forEach((d, i) => setCut(d.m, d.la, d.lo, z * 0.034, win(t, W(4, 'six') + i * 0.09, TL.duration + 1)));
    const kg = win(t, W(5, 'germans') - 0.1, TL.duration + 1);
    place(german, 51.3, 7.0, z * 0.17 * kg, kg > 0.01);
    if (kg > 0.01) german.draw({expr: t > W(5, 'real') ? 'shock' : 'neutral', armR: t > W(5, 'real') ? [150, 170] : [20, 10], armL: [20, 10], lookX: t > W(5, 'real') ? 0.6 : -0.8, blink: blink(t, 0.4)});
    drawLine(crossing, prog(t, W(5, 'real'), W(5, 'unopposed') + 0.3, clamp01));
    setCut(stamp, 51.4, 6.6, z * 0.11, win(t, W(6, 'secret') - 0.1, TL.duration + 1));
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
      el.style.transform = `translate(${innerWidth / 2}px, ${innerHeight * 0.2 + i * 105}px) translate(-50%, -50%) scale(${0.6 + 0.4 * p}) rotate(-3deg)`;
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
