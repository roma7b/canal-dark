import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';
import GEO from './geo.json';
import EARTH from '../recordes/earth.jpg';

// The man who sold the Eiffel Tower (con-man story, ~36 s). Same globe engine as sims/groenlandia:
// flags cut to each country's shape, stick characters and cut-out props on the map,
// a stylised inset for islands too small to see. Hook from the 2026-12-02 research.
// Lucas's rules: subtitle lower, labels below the top 18 %, no closing question. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'eiffel', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  [0, 47, 6, 1.1], [W(0, 'sold'), 49.4, 2.4, 0.22], [L(1).a - 0.2, 49.35, 2.5, 0.16],
  [L(2).a - 0.2, 49.35, 2.6, 0.16], [L(3).a - 0.2, 49.35, 2.7, 0.15], [L(4).a - 0.2, 49.35, 2.7, 0.15],
  [W(4, 'vienna') + 0.2, 48.6, 9.5, 0.55], [L(5).a - 0.4, 48.6, 9.5, 0.55], [W(5, 'came') + 0.3, 49.35, 2.6, 0.16], [W(6, 'police') + 0.3, 49.35, 2.6, 0.16],
  [W(6, 'escaped'), 46, -30, 2.4], [W(6, 'conned'), 42.5, -86, 0.6], [TL.duration, 42.2, -86.8, 0.5],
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
    fr: [[0.1, W(6, 'america')]],
    at: [[W(4, 'vienna'), L(5).a + 0.3]],
    us: [[W(6, 'america'), END]],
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
  const win = (t, a, b, d = 0.35) => pop(t, a, d) * (1 - smooth((t - b) / 0.3));
  const IRON = '#8a5a3c';
  const tower = cutout(0.8, 1.6, (c, w, h) => {
    c.lineJoin = 'round';
    const leg = (s) => {
      c.beginPath();
      c.moveTo(w * 0.5 + s * w * 0.02, h * 0.04);
      c.quadraticCurveTo(w * 0.5 + s * w * 0.12, h * 0.55, w * 0.5 + s * w * 0.44, h * 0.97);
      c.lineTo(w * 0.5 + s * w * 0.3, h * 0.97);
      c.quadraticCurveTo(w * 0.5 + s * w * 0.08, h * 0.6, w * 0.5, h * 0.12);
      c.closePath();
      c.fillStyle = IRON;
      c.fill();
      ink(c, 8);
    };
    leg(-1);
    leg(1);
    // arch and platforms
    c.beginPath();
    c.moveTo(w * 0.24, h * 0.97);
    c.quadraticCurveTo(w * 0.5, h * 0.72, w * 0.76, h * 0.97);
    c.lineWidth = 10;
    c.strokeStyle = INK;
    c.stroke();
    for (const [y, half] of [[0.74, 0.3], [0.5, 0.17], [0.2, 0.06]]) {
      c.beginPath();
      c.rect(w * (0.5 - half), h * y, w * half * 2, h * 0.035);
      c.fillStyle = '#6b4430';
      c.fill();
      ink(c, 6);
    }
    c.beginPath();
    c.moveTo(w * 0.5, h * 0.0);
    c.lineTo(w * 0.5, h * 0.08);
    c.lineWidth = 8;
    c.strokeStyle = INK;
    c.stroke();
  }, 5, 320);
  const stamp = (txt, col) => cutout(2.0, 0.8, (c, w, h) => {
    c.beginPath();
    c.roundRect(w * 0.04, h * 0.1, w * 0.92, h * 0.8, 14);
    c.fillStyle = 'rgba(255,255,255,0.94)';
    c.fill();
    c.lineWidth = 16;
    c.strokeStyle = col;
    c.stroke();
    c.font = `900 ${Math.round(h * 0.48)}px Inter`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = col;
    c.fillText(txt, w / 2, h * 0.54);
  }, 10);
  const sold1 = stamp('SOLD', '#d62828');
  const sold2 = stamp('SOLD?', '#d62828');
  const hotel = cutout(1.2, 1.2, (c, w, h) => {
    c.beginPath();
    c.rect(w * 0.1, h * 0.25, w * 0.8, h * 0.7);
    c.fillStyle = '#efe2c4';
    c.fill();
    ink(c, 9);
    for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) {
      c.beginPath();
      c.rect(w * (0.17 + q * 0.18), h * (0.38 + r * 0.16), w * 0.1, h * 0.1);
      c.fillStyle = '#ffd77a';
      c.fill();
      ink(c, 4);
    }
    c.beginPath();
    c.roundRect(w * 0.18, h * 0.08, w * 0.64, h * 0.15, 10);
    c.fillStyle = '#c0392b';
    c.fill();
    ink(c, 7);
    c.font = `900 ${Math.round(h * 0.1)}px Inter`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff';
    c.fillText('HOTEL', w / 2, h * 0.16);
  }, 5);
  const viennaTag = cityTag('VIENNA');
  const chicagoTag = cityTag('CHICAGO');
  const trail = (() => {
    const pts = [];
    for (let i = 0; i <= 30; i++) {
      const u = i / 30;
      pts.push(dirOf(48.86 + Math.sin(u * Math.PI) * 1.2, 2.35 + u * 14.0).multiplyScalar(1.003));
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.002, 8, false), new THREE.MeshBasicMaterial({color: '#ffd23f', transparent: true, depthTest: false, toneMapped: false}));
    m.renderOrder = 5;
    scene.add(m);
    return m;
  })();
  const drawLine = (m, k) => {
    m.visible = k > 0.005;
    m.geometry.setDrawRange(0, Math.floor((m.geometry.index.count / 3) * clamp01(k)) * 3);
  };
  const lustig = mkChar('conman');
  const poisson = mkChar('worker');
  const dealerB = mkChar('baker');
  const dealerC = mkChar('town');
  const buyer2 = mkChar('clerk');
  const capone = mkChar('suit');
  const lustig2 = mkChar('conman');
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
    [W(0, '1925'), W(0, 'sold'), 'PARIS, 1925'],
    [W(0, 'sold'), L(1).a - 0.1, 'EIFFEL TOWER: SOLD'],
    [W(1, 'victor'), L(2).a - 0.1, 'VICTOR LUSTIG'],
    [W(1, 'posed'), L(2).a - 0.1, 'FAKE OFFICIAL'],
    [W(2, 'scrap'), L(3).a - 0.1, 'SCRAP METAL DEALERS'],
    [W(2, 'tear'), L(3).a - 0.1, '"IT COMES DOWN"'],
    [W(3, 'andre'), L(4).a - 0.1, 'ANDRÉ POISSON'],
    [W(3, 'bribe'), L(4).a - 0.1, '+ A BRIBE'],
    [W(4, 'vienna'), L(5).a - 0.1, 'OFF TO VIENNA'],
    [W(4, 'embarrassed'), L(5).a - 0.1, 'NO POLICE'],
    [W(5, 'again'), L(6).a - 0.1, 'SALE #2'],
    [W(6, 'police'), W(6, 'conned'), 'BUYER CALLS POLICE'],
    [W(6, 'conned'), TL.duration + 1, 'CONNED AL CAPONE'],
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

    guide.mesh.visible = false;
    const inParis = t < W(4, 'vienna') - 0.4 || (t > W(5, 'came') && t < W(6, 'escaped'));
    setCut(tower, 48.86, 2.29, z * 0.28, win(t, W(0, 'eiffel') - 0.3, W(6, 'police') + 0.5));
    setCut(sold1, 48.35, 3.5, z * 0.1, win(t, W(0, 'sold'), L(1).a));
    // Lustig: in Paris, flies to Vienna, comes back, escapes
    const lv = t > W(4, 'fled') - 0.1 && t < L(5).a + 0.2;
    const fu = prog(t, W(4, 'fled'), W(4, 'money'), ease => ease);
    const back = prog(t, W(5, 'so'), W(5, 'back') + 0.2, clamp01);
    let lla = 48.5, llo = 1.35;
    if (lv) {
      const u = clamp01(fu) * (1 - back);
      lla = 48.5 + Math.sin(u * Math.PI) * 1.2 + (48.0 - 48.5) * u;
      llo = 1.35 + u * (16.0 - 1.35);
    }
    const kl = win(t, W(1, 'victor') - 0.2, W(6, 'police') + 0.5);
    const lz = lv ? 0.06 + 0.04 * (1 - Math.abs(clamp01(fu) * (1 - back) * 2 - 1)) : 0.17;
    place(lustig, lla, llo, z * lz * kl, kl > 0.01);
    if (kl > 0.01) lustig.draw({expr: t > W(6, 'police') ? 'shock' : 'smug', armR: t > W(3, 'paid') && t < L(5).a ? [150, 170] : [100, 80], armL: [20, 10], propR: t > W(3, 'paid') && t < L(5).a ? 'cash' : null, lookX: 0.6, squash: lv ? 0.03 * Math.sin(t * 14) : 0, blink: blink(t)});
    drawLine(trail, lv ? prog(t, W(4, 'fled'), W(4, 'money'), clamp01) * (1 - back) : 0);
    setCut(viennaTag, 48.75, 16.37, z * 0.08, win(t, W(4, 'vienna'), L(5).a));
    // the hotel and the dealers
    setCut(hotel, 49.35, 3.75, z * 0.13, win(t, W(2, 'fancy'), L(3).a));
    const kd = win(t, W(2, 'dealers') - 0.2, L(5).a - 0.3);
    place(poisson, 48.45, 3.6, z * 0.16 * kd, kd > 0.01);
    if (kd > 0.01) poisson.draw({expr: t > W(4, 'embarrassed') ? 'sad' : t > W(3, 'paid') ? 'grin' : 'neutral', armR: t > W(3, 'paid') && t < W(4, 'fled') ? [100, 80] : [20, 10], armL: [20, 10], propR: t > W(3, 'paid') && t < W(3, 'top') ? 'cert' : null, lookX: -0.6, blink: blink(t, 0.4)});
    const kd2 = win(t, W(2, 'dealers'), L(3).a);
    place(dealerB, 48.2, 4.35, z * 0.15 * kd2, kd2 > 0.01);
    if (kd2 > 0.01) dealerB.draw({expr: 'shock', armR: [20, 10], armL: [20, 10], lookX: -0.6, blink: blink(t, 1.1)});
    place(dealerC, 48.75, 4.5, z * 0.15 * kd2, kd2 > 0.01);
    if (kd2 > 0.01) dealerC.draw({expr: 'neutral', armR: [20, 10], armL: [20, 10], lookX: -0.6, blink: blink(t, 2.1)});
    // the second buyer
    const kb = win(t, W(5, 'sell'), W(6, 'police') + 0.5);
    place(buyer2, 48.45, 3.6, z * 0.16 * kb, kb > 0.01);
    if (kb > 0.01) buyer2.draw({expr: t > W(6, 'police') ? 'angry' : 'neutral', armR: t > W(6, 'police') ? [150, 170] : [20, 10], armL: [20, 10], lookX: -0.6, blink: blink(t, 0.8)});
    setCut(sold2, 48.35, 3.5, z * 0.1, win(t, W(5, 'again'), W(6, 'police') + 0.5));
    // America: Lustig and Capone in Chicago
    const ka = win(t, W(6, 'america'), TL.duration + 1);
    setCut(chicagoTag, 42.6, -87.65, z * 0.08, ka);
    const kc = win(t, W(6, 'where'), TL.duration + 1);
    place(capone, 41.2, -84.6, z * 0.18 * kc, kc > 0.01);
    if (kc > 0.01) capone.draw({expr: 'grin', armR: [100, 80], propR: 'cash', armL: [20, 10], lookX: -0.6, blink: blink(t, 0.6)});
    const kl2 = win(t, W(6, 'america'), TL.duration + 1);
    place(lustig2, 41.2, -90.2, z * 0.17 * kl2, kl2 > 0.01);
    if (kl2 > 0.01) lustig2.draw({expr: 'smug', armR: [20, 10], armL: [100, 80], lookX: 0.6, blink: blink(t)});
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
