import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';
import GEO from './geo.json';
import EARTH from '../recordes/earth.jpg';

// Earth vs space: size comparisons drawn at true scale (~31 s). Same globe engine as sims/groenlandia:
// flags cut to each country's shape, stick characters and cut-out props on the map,
// a stylised inset for islands too small to see. Hook from the 2026-12-02 research.
// Lucas's rules: subtitle lower, labels below the top 18 %, no closing question. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'space', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  [0, 50, 92, 3.0], [L(1).a, 51, 95, 2.35], [L(2).a - 0.5, 51, 97, 2.3],
  [L(2).a + 0.4, -26, 134, 1.95], [L(4).a - 0.4, -26, 134, 1.85],
  [W(4, 'sahara'), 21, 10, 1.95], [L(5).a, 21, 10, 1.85],
  [W(5, 'great'), 15, 20, 4.6], [L(6).a, 15, 20, 4.8], [W(6, 'land'), 15, 20, 7.0], [TL.duration, 15, 20, 7.2],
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
      flag, shadow,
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
  const BIG = new Set(["ru"]);
  for (const code of Object.keys(GEO)) C[code] = makeCountry(code, BIG.has(code) ? 90 : 3);

  const END = TL.duration + 10;
  const UP = {ru: [[0.05, L(2).a]], au: [[W(2, 'australia') - 0.1, L(4).a]], sh: [[W(4, 'sahara') - 0.1, L(5).a + 0.4]], us: [[W(4, 'united') - 0.15, L(5).a + 0.4]]};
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
  const win = (t, a, b, d = 0.35) => pop(t, a, d) * (1 - smooth((t - b) / 0.3));
  // planets drawn at true scale: the disc fills 92 % of its square, so height = diameter / 0.92
  const ball = (paint, c0, c1) => cutout(1, 1, (c, w, h) => {
    const g = c.createRadialGradient(w * 0.38, h * 0.36, w * 0.04, w / 2, h / 2, w * 0.47);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    c.beginPath();
    c.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2);
    c.fillStyle = g;
    c.fill();
    c.save();
    c.clip();
    paint(c, w, h);
    c.restore();
    c.beginPath();
    c.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2);
    ink(c, w * 0.018);
  }, 6, 512);
  const blob = (c, pts, col) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = col;
    c.fill();
  };
  const pluto = ball((c, w, h) => {
    // the bright heart
    c.beginPath();
    c.moveTo(w * 0.62, h * 0.78);
    c.bezierCurveTo(w * 0.36, h * 0.66, w * 0.34, h * 0.42, w * 0.5, h * 0.42);
    c.bezierCurveTo(w * 0.58, h * 0.42, w * 0.62, h * 0.48, w * 0.63, h * 0.52);
    c.bezierCurveTo(w * 0.66, h * 0.46, w * 0.74, h * 0.44, w * 0.8, h * 0.5);
    c.bezierCurveTo(w * 0.88, h * 0.6, w * 0.76, h * 0.72, w * 0.62, h * 0.78);
    c.fillStyle = '#fbf1e2';
    c.fill();
    blob(c, [[0, h * 0.55], [w * 0.3, h * 0.6], [w * 0.36, h * 0.8], [w * 0.1, h * 0.9], [0, h * 0.8]], '#5e3b2a');
  }, '#f0d6b8', '#a87e5e');
  const moon = ball((c, w, h) => {
    for (const [x, y, r, col] of [[0.38, 0.35, 0.14, '#8d8d96'], [0.6, 0.3, 0.09, '#8d8d96'], [0.55, 0.58, 0.12, '#8d8d96'], [0.3, 0.68, 0.05, '#a3a3ab'], [0.72, 0.62, 0.04, '#a3a3ab'], [0.45, 0.82, 0.04, '#a3a3ab']]) {
      c.beginPath();
      c.arc(w * x, h * y, w * r, 0, Math.PI * 2);
      c.fillStyle = col;
      c.fill();
    }
  }, '#ececf0', '#9a9aa3');
  moon.material.alphaTest = 0;
  const mars = ball((c, w, h) => {
    blob(c, [[w * 0.2, h * 0.4], [w * 0.45, h * 0.36], [w * 0.62, h * 0.44], [w * 0.5, h * 0.52], [w * 0.28, h * 0.5]], '#8e3b22');
    blob(c, [[w * 0.55, h * 0.62], [w * 0.8, h * 0.58], [w * 0.86, h * 0.7], [w * 0.62, h * 0.72]], '#8e3b22');
    c.beginPath();
    c.ellipse(w * 0.5, h * 0.07, w * 0.22, h * 0.06, 0, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
  }, '#f08a4b', '#a8401f');
  const setBall = (m, d, k) => {
    if (!m.visible) return;
    m.position.addScaledVector(screenUp, (-d / 0.92) * k / 2);
  };
  const ballAt = (m, lat, lon, d, k) => {
    setCut(m, lat, lon, d / 0.92, k);
    setBall(m, d, k);
  };
  // Jupiter's Great Red Spot: an oval behind the Earth, solid part 0.93 of its width
  const spotCv = document.createElement('canvas');
  spotCv.width = 1024;
  spotCv.height = 512;
  {
    const c = spotCv.getContext('2d'), w = 1024, h = 512;
    c.translate(w / 2, h / 2);
    c.scale(1, h / w);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
    g.addColorStop(0, '#ffd9a6');
    g.addColorStop(0.3, '#ef8a4a');
    g.addColorStop(0.75, '#c8462c');
    g.addColorStop(0.92, 'rgba(176,58,38,0.95)');
    g.addColorStop(1, 'rgba(176,58,38,0)');
    c.beginPath();
    c.arc(0, 0, w * 0.5, 0, Math.PI * 2);
    c.fillStyle = g;
    c.fill();
    c.lineCap = 'round';
    for (const [r, a] of [[0.14, 0.4], [0.23, 2.2], [0.31, 1.0], [0.39, 3.4], [0.44, 0.2]]) {
      c.beginPath();
      c.arc(0, 0, w * r, a, a + Math.PI * 1.3);
      c.strokeStyle = 'rgba(255,232,200,0.5)';
      c.lineWidth = w * 0.014;
      c.stroke();
    }
  }
  const spot = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({map: texOf(spotCv), transparent: true, depthWrite: false, toneMapped: false}));
  scene.add(spot);
  const camR = new THREE.Vector3();
  // move along longitude first, then latitude, so north stays up
  const moveTo = (lon) => new THREE.Quaternion().setFromUnitVectors(dirOf(39, lon), dirOf(23, lon)).multiply(new THREE.Quaternion().setFromUnitVectors(dirOf(0, -97), dirOf(0, lon)));
  const qA = moveTo(-24), qB = moveTo(10);
  // Jupiter's cloud bands behind the spot, faded at the edges
  const bandCv = document.createElement('canvas');
  bandCv.width = 1024;
  bandCv.height = 512;
  {
    const c = bandCv.getContext('2d');
    const cols = ['#efdcbc', '#c98d5a', '#f4e6cc', '#b8774a', '#e8cfa4', '#d49a66', '#f1e2c4', '#a9683f'];
    for (let i = 0; i < 16; i++) {
      c.fillStyle = cols[i % 8];
      c.fillRect(0, i * 32, 1024, 34);
    }
    c.globalCompositeOperation = 'destination-in';
    const g = c.createRadialGradient(512, 256, 60, 512, 256, 512);
    g.addColorStop(0, 'rgba(0,0,0,0.9)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.setTransform(1, 0, 0, 0.5, 0, 128);
    c.fillStyle = g;
    c.fillRect(0, -256, 1024, 1024);
  }
  const bands = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({map: texOf(bandCv), transparent: true, depthWrite: false, toneMapped: false}));
  bands.renderOrder = 0;
  spot.renderOrder = 1;
  scene.add(bands);
  const camF = new THREE.Vector3();
  const qT = new THREE.Quaternion();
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
  const guide = mkChar('host');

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
    [0.05, L(1).a - 0.05, 'RUSSIA'],
    [W(0, 'pluto'), L(1).a - 0.05, 'PLUTO, TRUE SCALE'],
    [W(1, '66'), L(2).a - 0.1, 'RUSSIA: 6.6M SQ MI'],
    [W(1, 'pluto'), L(2).a - 0.1, 'PLUTO: 6.4M SQ MI'],
    [W(2, 'australia'), L(3).a - 0.05, 'AUSTRALIA'],
    [W(2, 'moon'), L(3).a - 0.05, 'MOON, TRUE SCALE'],
    [W(3, '2500'), L(4).a - 0.1, 'AUSTRALIA: 2,500 MI'],
    [W(3, 'moon'), L(4).a - 0.1, 'MOON: 2,160 MI'],
    [W(4, 'sahara'), L(5).a - 0.1, 'SAHARA: 3.6M SQ MI'],
    [W(4, 'united'), L(5).a - 0.1, 'USA: 3.8M SQ MI'],
    [W(5, 'great'), W(5, 'wider') - 0.05, 'GREAT RED SPOT'],
    [W(5, 'wider'), L(6).a - 0.1, 'SPOT: ~10,000 MI'],
    [W(5, 'wider') + 0.2, L(6).a - 0.1, 'EARTH: 7,900 MI'],
    [W(6, 'land'), TL.duration + 1, 'ALL LAND: 57M SQ MI'],
    [W(6, 'mars'), TL.duration + 1, 'MARS: 56M SQ MI'],
  ];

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

    // last line: slide the camera sideways so the Earth and Mars share the frame
    const mk = smooth((t - L(6).a) / 1.0);
    camR.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    if (mk > 0) {
      camera.position.addScaledVector(camR, 0.95 * mk);
      camera.updateMatrixWorld();
    }
    // the host beside each comparison
    const GP = [
      [W(0, 'bigger'), L(2).a - 0.4, 47, 52, 0.1, 'shock'],
      [W(2, 'wider'), L(4).a - 0.4, -36, 113, 0.1, 'happy'],
      [W(4, 'almost'), L(5).a, 6, -10, 0.1, 'shock'],
    ];
    const gp = GP.find(([a, b]) => t >= a - 0.05 && t < b + 0.3);
    if (gp) {
      const [a, b, la, lo, s, ex] = gp;
      const k = win(t, a, b);
      place(guide, la, lo, z * s * k, k > 0.01);
      guide.draw({expr: ex, armR: [100, 80], armL: [150, 170], lookX: 0.6, squash: 0.03 * Math.sin(t * 12), blink: blink(t)});
    } else guide.mesh.visible = false;
    // Pluto beside Russia, the Moon laid over Australia
    ballAt(pluto, 35, 101, 0.373, win(t, W(0, 'pluto') - 0.1, L(2).a - 0.3));
    const km = win(t, W(2, 'moon') - 0.1, L(4).a - 0.3);
    ballAt(moon, -25.5, 134, 0.545, km);
    moon.material.opacity = 0.62 * clamp01(km);
    // the US slides across the Atlantic onto the Sahara, same size
    const ua = easeOutCubic((t - (W(4, 'united') - 0.15)) / 0.8);
    qT.slerpQuaternions(qA, qB, ua);
    C.us.flag.quaternion.copy(qT);
    C.us.shadow.quaternion.copy(qT);
    C.us.flag.renderOrder = 4;
    // the Great Red Spot behind the whole Earth
    const ks = win(t, W(5, 'great') - 0.2, L(6).a + 0.1, 0.5);
    spot.visible = ks > 0.01;
    if (spot.visible) {
      spot.position.set(0, 0, 0);
      spot.up.copy(screenUp);
      spot.lookAt(camera.position);
      const sw = (2.51 / 0.93) * ks;
      spot.scale.set(sw, sw, 1);
    }
    bands.visible = spot.visible;
    if (bands.visible) {
      camF.copy(camera.position).normalize();
      bands.position.copy(camF).multiplyScalar(-0.05);
      bands.up.copy(screenUp);
      bands.lookAt(camera.position);
      bands.scale.set(6.5 * Math.min(1, ks), 6.5 * Math.min(1, ks), 1);
      bands.material.opacity = 0.6 * clamp01(ks);
    }
    // Mars at true scale beside the Earth
    const kr = win(t, W(6, 'surface') - 0.2, TL.duration + 1, 0.45);
    mars.visible = kr > 0.01;
    if (mars.visible) {
      const d = 1.064, hh = (d / 0.92) * kr;
      mars.position.copy(camR).multiplyScalar(1.85).addScaledVector(screenUp, -hh / 2);
      mars.up.copy(screenUp);
      mars.lookAt(camera.position);
      mars.scale.set(hh, hh, hh);
    }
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
