import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';
import GEO from './geo.json';
import EARTH from '../recordes/earth.jpg';

// Geography facts that sound fake (short test, ~31 s). Same globe engine as sims/groenlandia:
// flags cut to each country's shape, stick characters and cut-out props on the map,
// a stylised inset for islands too small to see. Hook from the 2026-12-02 research.
// Lucas's rules: subtitle lower, labels below the top 18 %, no closing question. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'soundfake', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  [0, 38, -100, 2.3], [L(1).a - 0.45, 38, -101, 2.0],
  [W(1, 'nevada'), 37.6, -118.6, 0.85], [W(1, 'los'), 37.2, -118.9, 0.72], [L(2).a - 0.25, 37.2, -118.9, 0.68],
  [W(2, 'us') + 0.1, 65.8, -169, 1.1], [W(2, 'miles'), 65.8, -169, 0.62], [L(3).a - 0.2, 65.8, -169, 0.52],
  [W(3, 'france') + 0.25, 46.6, 2.5, 0.9], [W(3, 'europe') + 0.1, 46.6, 2.5, 0.82], [W(3, 'brazil') + 0.15, 1.5, -53, 1.15], [L(4).a - 0.25, 3, -53, 0.85],
  [W(4, 'washington'), 48.2, -122.4, 0.6], [W(4, 'country'), 48.5, -122.6, 0.46], [W(4, 'canada'), 48.95, -122.85, 0.3], [L(5).a - 0.25, 48.95, -122.85, 0.27],
  [W(5, 'egypt'), 29.98, 31.1, 0.75], [W(5, 'pyramid'), 29.9, 31.1, 0.6], [W(5, 'last') + 0.1, 30, 31.1, 0.58],
  [W(5, 'island') + 0.15, 71.2, -179.6, 0.72], [TL.duration, 71.25, -179.6, 0.56],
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
  for (const code of Object.keys(GEO)) C[code] = makeCountry(code, code === 'ru' ? 26 : 3);

  const END = TL.duration + 10;
  const UP = {
    nv: [[W(1, 'reno'), L(2).a + 0.3]],
    ca: [[W(1, 'los'), L(2).a + 0.3]],
    ru: [[W(2, 'russia'), L(3).a + 0.3], [W(5, 'island') - 0.2, END]],
    ak: [[W(2, 'us'), L(3).a + 0.3]],
    fr: [[W(3, 'france'), W(3, 'brazil') + 0.3]],
    br: [[W(3, 'brazil'), L(4).a + 0.3]],
    gf: [[W(3, 'french'), L(4).a + 0.3]],
    wa: [[W(4, 'point'), L(5).a - 0.1]],
    cn: [[W(4, 'canada') - 0.15, L(5).a - 0.1]],
    eg: [[W(5, 'egypt'), W(5, 'island') + 0.3]],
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
      c.font = `900 ${Math.round(h * 0.26)}px Inter`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = INK;
      c.fillText(txt, w / 2, h * 0.27);
    });
  const renoTag = cityTag('RENO');
  const laTag = cityTag('L.A.');

  // north-south lines through Reno and L.A.: Reno's is further left
  const meridian = (lon, color) => {
    const pts = [];
    for (let k = 0; k <= 40; k++) pts.push(dirOf(43 - k * 0.29, lon).multiplyScalar(1.004));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.006, 8, false), new THREE.MeshBasicMaterial({color, transparent: true, depthTest: false, toneMapped: false}));
    m.renderOrder = 4;
    scene.add(m);
    return m;
  };
  const merR = meridian(-119.81, '#ffd23f');
  const merL = meridian(-118.24, '#ffffff');
  const drawLine = (m, k) => {
    m.visible = k > 0.005;
    m.geometry.setDrawRange(0, Math.floor((m.geometry.index.count / 3) * clamp01(k)) * 3);
  };

  // the Diomede Islands as a stylised inset: too small to see on the satellite map
  const diomede = cutout(2.4, 1.2, (c, w, h) => {
    c.beginPath();
    c.ellipse(w / 2, h * 0.78, w * 0.48, h * 0.2, 0, 0, Math.PI * 2);
    c.fillStyle = '#7fc8f0';
    c.fill();
    ink(c, 10);
    const isle = (x, rw, rh) => {
      c.beginPath();
      c.moveTo(x - rw, h * 0.8);
      c.bezierCurveTo(x - rw * 0.7, h * 0.8 - rh, x + rw * 0.6, h * 0.8 - rh * 1.05, x + rw, h * 0.8);
      c.closePath();
      c.fillStyle = '#8a9a5b';
      c.fill();
      ink(c, 9);
      return h * 0.8 - rh;
    };
    const flagOn = (x, top, img) => {
      c.beginPath();
      c.rect(x - 6, top - h * 0.36, 12, h * 0.36 + 6);
      c.fillStyle = '#e9e4d8';
      c.fill();
      ink(c, 5);
      const fw = h * 0.3, fh = fw * 0.75, fy = top - h * 0.36;
      c.drawImage(img, x + 6, fy, fw, fh);
      c.beginPath();
      c.rect(x + 6, fy, fw, fh);
      ink(c, 7);
    };
    const xa = w * 0.27, xb = w * 0.74;
    flagOn(xa, isle(xa, w * 0.17, h * 0.3), FLAGS.ru);
    flagOn(xb, isle(xb, w * 0.1, h * 0.2), FLAGS.ak);
    // arrow between the islands
    const y = h * 0.86, x0 = xa + w * 0.17 + 14, x1 = xb - w * 0.1 - 14;
    c.beginPath();
    c.moveTo(x0, y);
    c.lineTo(x1, y);
    c.lineWidth = 16;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 7;
    c.strokeStyle = '#ffd23f';
    c.stroke();
    for (const [x, d] of [[x0, 1], [x1, -1]]) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + d * 30, y - 22);
      c.lineTo(x + d * 30, y + 22);
      c.closePath();
      c.fillStyle = '#ffd23f';
      c.fill();
      ink(c, 6);
    }
  }, 5, 400);

  // the road to Point Roberts: north out of the US, through Canada, back in
  const ROAD = [[47.6, -122.33], [48.3, -122.35], [48.99, -122.73], [49.09, -122.86], [49.06, -123.06], [48.99, -123.07]];
  const roadAt = (u) => {
    const s = clamp01(u) * (ROAD.length - 1), i = Math.min(ROAD.length - 2, Math.floor(s)), f = s - i;
    return [lerp(ROAD[i][0], ROAD[i + 1][0], f), lerp(ROAD[i][1], ROAD[i + 1][1], f)];
  };
  const road = (() => {
    const pts = [];
    for (let k = 0; k <= 100; k++) {
      const [la, lo] = roadAt(k / 100);
      pts.push(dirOf(la, lo).multiplyScalar(1.002));
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.003, 6, false), new THREE.MeshBasicMaterial({color: '#ff3b3b', transparent: true, depthTest: false, toneMapped: false}));
    m.renderOrder = 8;
    scene.add(m);
    return m;
  })();
  const car = cutout(1.6, 0.9, (c, w, h) => {
    c.beginPath();
    c.moveTo(w * 0.06, h * 0.72);
    c.lineTo(w * 0.06, h * 0.48);
    c.lineTo(w * 0.24, h * 0.44);
    c.lineTo(w * 0.36, h * 0.18);
    c.lineTo(w * 0.7, h * 0.18);
    c.lineTo(w * 0.82, h * 0.44);
    c.lineTo(w * 0.95, h * 0.5);
    c.lineTo(w * 0.95, h * 0.72);
    c.closePath();
    c.fillStyle = '#e63946';
    c.fill();
    ink(c, 10);
    for (const [a, b] of [[0.39, 0.52], [0.55, 0.68]]) {
      c.beginPath();
      c.moveTo(w * a, h * 0.42);
      c.lineTo(w * (a + 0.02), h * 0.25);
      c.lineTo(w * b, h * 0.25);
      c.lineTo(w * (b + 0.06), h * 0.42);
      c.closePath();
      c.fillStyle = '#bfe6ff';
      c.fill();
      ink(c, 7);
    }
    for (const x of [0.26, 0.76]) {
      c.beginPath();
      c.arc(w * x, h * 0.74, h * 0.15, 0, Math.PI * 2);
      c.fillStyle = '#2b2d42';
      c.fill();
      ink(c, 8);
      c.beginPath();
      c.arc(w * x, h * 0.74, h * 0.06, 0, Math.PI * 2);
      c.fillStyle = '#e9e4d8';
      c.fill();
    }
  });

  // the Great Pyramid and the woolly mammoths
  const pyramid = cutout(1.3, 1.0, (c, w, h) => {
    const tri = (pts, fill) => {
      c.beginPath();
      c.moveTo(...pts[0]);
      for (const p of pts.slice(1)) c.lineTo(...p);
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    };
    tri([[w / 2, h * 0.06], [w * 0.95, h * 0.94], [w * 0.05, h * 0.94]], '#e8b867');
    tri([[w / 2, h * 0.06], [w * 0.95, h * 0.94], [w * 0.6, h * 0.94]], '#b8823e');
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(29,27,46,0.35)';
    for (let k = 1; k < 7; k++) {
      const y = h * (0.06 + 0.88 * (k / 7)), dx = (w * 0.45 * k) / 7;
      c.beginPath();
      c.moveTo(w / 2 - dx, y);
      c.lineTo(w / 2 + dx, y);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(w / 2, h * 0.06);
    c.lineTo(w * 0.95, h * 0.94);
    c.lineTo(w * 0.05, h * 0.94);
    c.closePath();
    ink(c, 12);
  }, 5, 320);
  const paintMammoth = (c, w, h) => {
    const fur = '#8a5a34', dark = '#6a4224';
    const leg = (x) => {
      c.beginPath();
      c.roundRect(x, h * 0.55, w * 0.1, h * 0.4, 18);
      c.fillStyle = dark;
      c.fill();
      ink(c, 9);
    };
    leg(w * 0.2);
    leg(w * 0.55);
    // body and head
    c.beginPath();
    c.ellipse(w * 0.45, h * 0.48, w * 0.32, h * 0.28, 0, 0, Math.PI * 2);
    c.fillStyle = fur;
    c.fill();
    ink(c, 10);
    leg(w * 0.3);
    leg(w * 0.64);
    c.beginPath();
    c.ellipse(w * 0.74, h * 0.3, w * 0.13, h * 0.2, -0.3, 0, Math.PI * 2);
    c.fillStyle = fur;
    c.fill();
    ink(c, 10);
    // trunk
    c.beginPath();
    c.moveTo(w * 0.82, h * 0.36);
    c.bezierCurveTo(w * 0.95, h * 0.5, w * 0.9, h * 0.78, w * 0.96, h * 0.86);
    c.lineWidth = w * 0.07;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = w * 0.045;
    c.strokeStyle = fur;
    c.stroke();
    // tusk
    c.beginPath();
    c.moveTo(w * 0.8, h * 0.44);
    c.bezierCurveTo(w * 0.76, h * 0.72, w * 0.98, h * 0.7, w * 0.94, h * 0.52);
    c.lineWidth = w * 0.045;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = w * 0.025;
    c.strokeStyle = '#f6efe0';
    c.stroke();
    // shaggy fringe
    c.lineWidth = 6;
    c.strokeStyle = dark;
    for (let k = 0; k < 14; k++) {
      const x = w * (0.18 + k * 0.042);
      c.beginPath();
      c.moveTo(x, h * 0.62);
      c.lineTo(x + 8, h * 0.74);
      c.stroke();
    }
    // eye
    c.beginPath();
    c.arc(w * 0.78, h * 0.25, 9, 0, Math.PI * 2);
    c.fillStyle = INK;
    c.fill();
  };
  const mammothA = cutout(1.5, 1.1, paintMammoth, 6, 320);
  const mammothB = cutout(1.5, 1.1, paintMammoth, 6, 320);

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
  const prPin = mkPin(FLAGS.ak);
  const gfPin = mkPin(FLAGS.fr);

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
    [W(0, 'fake'), W(0, 'true'), 'SOUNDS FAKE'],
    [W(0, 'true'), L(1).a - 0.1, '100% TRUE'],
    [W(1, 'reno'), L(2).a - 0.1, 'RENO: 119.8° W'],
    [W(1, 'los'), L(2).a - 0.1, 'L.A.: 118.2° W'],
    [W(2, 'two'), L(3).a - 0.1, '2.4 MILES'],
    [W(2, 'bering'), L(3).a - 0.1, 'BERING STRAIT'],
    [W(3, 'longest'), W(3, 'brazil'), 'LONGEST BORDER'],
    [W(3, 'europe'), W(3, 'brazil'), 'NOT IN EUROPE'],
    [W(3, 'brazil'), L(4).a - 0.1, 'FRANCE + BRAZIL'],
    [W(3, 'french'), L(4).a - 0.1, 'FRENCH GUIANA'],
    [W(4, 'point'), L(5).a - 0.1, 'POINT ROBERTS, WA'],
    [W(4, 'canada'), L(5).a - 0.1, 'VIA CANADA'],
    [W(5, 'mammoths'), W(5, 'last'), 'WOOLLY MAMMOTHS'],
    [W(5, 'great'), W(5, 'last'), 'PYRAMID: 2560 BC'],
    [W(5, 'island'), TL.duration + 1, 'WRANGEL ISLAND'],
    [W(5, 'russia'), TL.duration + 1, '~4,000 YEARS AGO'],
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

    // guide: on the US for the hook, then beside each fact
    const GP = [
      [-1, L(1).a - 0.3, 39, -98, 0.25],
      [W(1, 'west'), L(2).a, 39.6, -111.4, 0.15],
      [W(2, 'apart'), L(3).a, 64.3, -157.5, 0.15],
      [W(3, 'french'), L(4).a, -5, -46, 0.16],
      [W(5, 'great') + 0.1, W(5, 'island') - 0.2, 28.2, 35.6, 0.2],
    ];
    const gp = GP.find(([a, b]) => t >= a && t < b + 0.3);
    if (gp) {
      const [a, b, la, lo, s] = gp;
      const k = win(t, a, b);
      place(guide, la, lo, z * s * k, k > 0.01);
      const i = GP.indexOf(gp);
      const ex = i === 0 ? (t > W(0, 'true') ? 'grin' : 'smug') : i === 4 ? (t > W(5, 'pyramid') ? 'shock' : 'grin') : 'shock';
      const point = i === 1 || i === 3;
      guide.draw({expr: ex, armR: point ? [100, 80] : [150, 170], armL: i === 4 ? [150, 170] : [20, 10], lookX: i === 1 ? -0.8 : 0.5, squash: i === 0 && t > W(0, 'true') ? 0.04 * Math.sin(t * 12) : 0, blink: blink(t)});
    } else guide.mesh.visible = false;

    // 1. Reno west of L.A.
    setCut(renoTag, 39.53, -119.81, z * 0.1, win(t, W(1, 'reno'), L(2).a));
    setCut(laTag, 34.05, -118.24, z * 0.1, win(t, W(1, 'los'), L(2).a));
    const km = t < L(2).a + 0.2 ? 1 : 0;
    drawLine(merR, prog(t, W(1, 'farther'), W(1, 'west') + 0.3, clamp01) * km);
    drawLine(merL, prog(t, W(1, 'los'), W(1, 'angeles') + 0.3, clamp01) * km);
    // 2. the Diomede Islands
    setCut(diomede, 65.0, -169.4, z * 0.22, win(t, W(2, 'two') - 0.1, L(3).a + 0.1));
    // 3. Brazil and French Guiana
    setPin(gfPin, 4.0, -53.0, z * 0.16, win(t, W(3, 'french') - 0.1, L(4).a), t);
    // 4. the road to Point Roberts
    const ru = prog(t, W(4, 'rest'), W(4, 'canada') + 0.5, (x) => clamp01(x));
    const kr = t >= W(4, 'rest') - 0.1 && t < L(5).a + 0.2;
    road.visible = kr && ru > 0.005;
    road.geometry.setDrawRange(0, Math.floor((road.geometry.index.count / 3) * ru) * 3);
    const [cla, clo] = roadAt(ru);
    setCut(car, cla, clo, z * 0.07, kr ? win(t, W(4, 'rest') - 0.1, L(5).a) : 0);
    setPin(prPin, 48.985, -123.06, z * 0.17, win(t, W(4, 'roberts') - 0.1, L(5).a), t);
    // 5. the pyramid, a mammoth beside it, the last mammoths on Wrangel Island
    setCut(pyramid, 29.98, 31.13, z * 0.3, win(t, W(5, 'egypt'), W(5, 'island') - 0.2));
    const bob = 1 + 0.03 * Math.sin(t * 7);
    setCut(mammothA, 29.9, 26.8, z * 0.2 * bob, win(t, W(5, 'mammoths') - 0.1, W(5, 'island') - 0.2));
    setCut(mammothB, 71.1, -179.8, z * 0.22 * bob, win(t, W(5, 'island'), TL.duration + 1));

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
