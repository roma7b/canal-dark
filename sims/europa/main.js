import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';
import GEO from './geo.json';
import EARTH from '../recordes/earth.jpg';

// Europe records, English. Same engine as sims/recordes: one continuous flight over a
// satellite globe, flags cut to each country's shape with an ink outline, stick
// characters and cut-out props standing on the map. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'europa', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  [0, 49.5, 6, 0.95], [W(0, 'its') - 0.25, 49.5, 9, 0.9], [W(0, 'ukraine'), 48.8, 31.5, 0.72], [L(1).a - 0.25, 48.6, 31.5, 0.66],
  [W(1, 'mont'), 45.9, 6.9, 0.4], [W(1, 'its') - 0.1, 45.8, 7.2, 0.36], [W(1, 'elbrus'), 44.2, 42.4, 0.5], [L(2).a - 0.5, 44.5, 42.4, 0.56],
  [W(2, 'monaco'), 43.8, 7.4, 0.3], [L(3).a - 0.6, 43.8, 7.4, 0.26],
  [W(3, 'iceland'), 65, -18.5, 0.5], [L(4).a - 0.6, 65, -18.5, 0.45],
  [W(4, 'norways'), 65, 14, 0.9], [L(5).a - 0.5, 65.5, 15, 0.82],
  [W(5, 'finland'), 64.5, 26, 0.75], [L(6).a - 0.5, 64.5, 26, 0.68],
  [W(6, 'netherlands') - 0.2, 52.2, 5.3, 0.34], [L(7).a - 0.5, 52.2, 5.3, 0.3],
  [W(7, 'switzerland'), 46.8, 8.2, 0.34], [L(8).a - 0.55, 46.8, 8.2, 0.3],
  [W(8, 'luxembourg'), 49.7, 6.1, 0.3], [L(9).a - 0.6, 49.7, 6.1, 0.27],
  [W(9, 'andorra'), 42.55, 1.6, 0.3], [L(10).a - 0.5, 42.55, 1.6, 0.27],
  [W(10, 'belgium'), 50.6, 4.6, 0.36], [L(11).a - 0.55, 50.6, 4.6, 0.32],
  [W(11, 'portugal'), 39.6, -8, 0.5], [L(12).a - 0.6, 39.6, -8, 0.45],
  [W(12, 'denmark'), 56, 10.5, 0.45], [L(13).a - 0.5, 56, 10.5, 0.41],
  [W(13, 'italy'), 42.5, 12.5, 0.75], [L(14).a - 0.55, 42.5, 12.5, 0.68],
  [W(14, 'czechs'), 49.8, 15.5, 0.45], [L(15).a - 0.55, 49.8, 15.5, 0.41],
  [W(15, 'poland'), 52.5, 19, 0.6], [L(16).a - 0.5, 53, 19, 0.54],
  [W(16, 'albania'), 41.1, 20, 0.38], [L(17).a - 0.6, 41.1, 20, 0.34],
  [W(17, 'ireland'), 53.3, -8, 0.5], [L(18).a - 0.4, 53.3, -8, 0.45],
  [W(18, 'these'), 50, 14, 1.5], [TL.duration, 50, 16, 1.65],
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

  const END = W(18, 'every');
  const UP = {
    fr: [-1, W(0, 'its') + 0.1],
    de: [W(0, 'germany'), W(0, 'its') + 0.1],
    ua: [W(0, 'ukraine'), off(0)],
    ru: [W(1, 'russia'), off(1)],
    mc: [W(2, 'monaco'), off(2)],
    is: [W(3, 'iceland'), off(3)],
    no: [W(4, 'norways'), off(4)],
    fi: [W(5, 'finland'), off(5)],
    nl: [W(6, 'netherlands'), off(6)],
    ch: [W(7, 'switzerland'), off(7)],
    lu: [W(8, 'luxembourg'), off(8)],
    ad: [W(9, 'andorra'), off(9)],
    be: [W(10, 'belgium'), off(10)],
    pt: [W(11, 'portugal'), off(11)],
    dk: [W(12, 'denmark'), off(12)],
    it: [W(13, 'italy'), off(13)],
    cz: [W(14, 'czechs'), off(14)],
    pl: [W(15, 'poland'), off(15)],
    al: [W(16, 'albania'), off(16)],
    ie: [W(17, 'ireland'), off(17)],
  };
  const upK = (code, t) => {
    const [a, b] = UP[code];
    let k = pop(t, a, 0.4) * (1 - smooth((t - b) / 0.3));
    if (!['mc', 'ad', 'ru'].includes(code)) k = Math.max(k, pop(t, END + Object.keys(UP).indexOf(code) * 0.05, 0.4));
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
    c.beginPath();
    c.moveTo(w * 0.5, h * 0.06);
    c.lineTo(w * 0.96, h * 0.95);
    c.lineTo(w * 0.04, h * 0.95);
    c.closePath();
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
    c.beginPath();
    c.moveTo(w * 0.5, h * 0.06);
    c.lineTo(w * 0.96, h * 0.95);
    c.lineTo(w * 0.04, h * 0.95);
    c.closePath();
    ink(c, 12);
  });
  const castle = cutout(1.4, 1, (c, w, h) => {
    c.fillStyle = '#b5543c';
    const rect = (x, y, ww, hh) => {
      c.beginPath();
      c.rect(x, y, ww, hh);
      c.fillStyle = '#b5543c';
      c.fill();
      ink(c, 9);
    };
    rect(w * 0.18, h * 0.42, w * 0.64, h * 0.52);
    for (const x of [0.06, 0.74]) rect(w * x, h * 0.22, w * 0.2, h * 0.72);
    rect(w * 0.4, h * 0.12, w * 0.2, h * 0.82);
    for (const [x, y] of [[0.16, 0.22], [0.84, 0.22], [0.5, 0.12]]) {
      c.beginPath();
      c.moveTo(w * (x - 0.12), h * y);
      c.lineTo(w * x, h * (y - 0.12));
      c.lineTo(w * (x + 0.12), h * y);
      c.closePath();
      c.fillStyle = '#3d4057';
      c.fill();
      ink(c, 9);
    }
    c.beginPath();
    c.roundRect(w * 0.44, h * 0.7, w * 0.12, h * 0.24, [30, 30, 0, 0]);
    c.fillStyle = '#3a2a20';
    c.fill();
  });
  const bunker = cutout(1.6, 1, (c, w, h) => {
    c.beginPath();
    c.ellipse(w / 2, h * 0.95, w * 0.44, h * 0.82, 0, Math.PI, 0);
    c.closePath();
    c.fillStyle = '#9a9a92';
    c.fill();
    ink(c, 12);
    c.beginPath();
    c.roundRect(w * 0.34, h * 0.5, w * 0.32, h * 0.12, 8);
    c.fillStyle = INK;
    c.fill();
  });
  const bubble = (txt) =>
    cutout(2.2, 1, (c, w, h) => {
      c.beginPath();
      c.roundRect(w * 0.04, h * 0.06, w * 0.92, h * 0.66, 40);
      c.moveTo(w * 0.3, h * 0.7);
      c.lineTo(w * 0.24, h * 0.94);
      c.lineTo(w * 0.44, h * 0.7);
      c.fillStyle = '#ffffff';
      c.fill();
      ink(c, 10);
      c.font = `900 ${Math.round(h * 0.36)}px Inter`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = INK;
      c.fillText(txt, w / 2, h * 0.4);
    }, 8);

  // flags on poles for the tiny countries
  const pins = {};
  for (const code of ['mc', 'ad', 'lu']) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 8), new THREE.MeshBasicMaterial({color: '#e9e4d8'}));
    pole.position.y = 0.5;
    g.add(pole);
    const cv = document.createElement('canvas');
    cv.width = 400;
    cv.height = 300;
    const c = cv.getContext('2d');
    c.drawImage(FLAGS[code], 0, 0, 400, 300);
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
    pins[code] = g;
  }
  const PIN = {mc: [43.74, 7.42, W(2, 'monaco'), off(2)], ad: [42.55, 1.58, W(9, 'andorra'), off(9)], lu: [49.75, 6.13, W(8, 'luxembourg'), off(8)]};
  const setPin = (code, t, h) => {
    const [lat, lon, a, b] = PIN[code];
    const k = pop(t, a, 0.4) * (1 - smooth((t - b) / 0.3));
    const g = pins[code];
    g.visible = k > 0.01;
    if (!g.visible) return;
    standUp(g, lat, lon, 0.006);
    g.scale.setScalar(h * k);
    const {fl, base} = g.userData;
    const pa = fl.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const x = base[i * 3];
      pa.array[i * 3 + 2] = Math.sin(x * 9 - t * 7) * 0.08 * x;
    }
    pa.needsUpdate = true;
  };

  // cast and props
  const thinker = mkChar('tourist');
  const blanc = mountain(), elbrus = mountain();
  const crowd = ['tee', 'hoodie', 'suit', 'tourist', 'worker', 'lady', 'baker'].map(mkChar);
  const loner = mkChar('hoodie');
  const wader = mkChar('tee');
  const pres = mkChar('suit'), bishop = mkChar('bishop');
  const waiter = mkChar('suit');
  const drinker = mkChar('worker');
  const malbork = castle();
  const bunkers = Array.from({length: 12}, () => bunker());
  const bubbles = ['Hallo', 'Bonjour', 'Ciao', 'Allegra'].map((s) => bubble(s)());
  const rider = mkChar('tourist');
  const r = rng(8);
  const bunkerAt = bunkers.map((_, i) => [39.9 + (i / 11) * 2.5, 19.5 + ((i * 0.618) % 1) * 1.3, 0.7 + r() * 0.4, r()]);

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
    [W(0, 'ukraine') + 0.2, off(0), '603,600 km²'],
    [W(1, 'mont'), W(1, 'its'), 'MONT BLANC 4,806 m'],
    [W(1, 'elbrus'), off(1), 'ELBRUS 5,642 m'],
    [W(2, 'crowded'), off(2), '18,000 PER km²'],
    [W(3, 'four'), off(3), '4 PER km²'],
    [W(4, 'coastline'), W(4, 'could'), '100,915 km'],
    [W(4, 'two'), off(4), '2.5× AROUND EARTH'],
    [W(5, 'ninety'), off(5), '187,888 LAKES'],
    [W(6, 'below'), off(6), '26% BELOW SEA LEVEL'],
    [W(7, 'four'), off(7), '4 LANGUAGES'],
    [W(8, 'richest'), W(8, 'and'), 'RICHEST PER PERSON'],
    [W(8, 'free'), off(8), 'FREE BUSES & TRAINS'],
    [W(9, 'two'), off(9), '2 HEADS OF STATE'],
    [W(10, 'five'), off(10), '541 DAYS'],
    [W(11, 'twelve'), off(11), 'SINCE 1297'],
    [W(12, 'oldest'), off(12), 'OLDEST FLAG'],
    [W(13, 'unesco'), off(13), '61 SITES'],
    [W(14, 'beer'), off(14), '#1 IN BEER'],
    [W(15, 'castle'), off(15), 'MALBORK CASTLE'],
    [W(16, 'seventy'), off(16), '170,000+ BUNKERS'],
    [W(17, 'snakes'), off(17), '0 SNAKES'],
  ];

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

    // 0: the thinker on France
    const k0 = win(t, -1, W(0, 'ukraine') + 0.4);
    place(thinker, 44.6, 4.2, h * k0, k0 > 0.01);
    if (k0 > 0.01) thinker.draw({expr: t > W(0, 'its') ? 'shock' : 'think', armR: [150, 170], armL: [20, 10], lookX: t > W(0, 'its') ? 0.9 : 0.2, blink: blink(t)});
    // 1: the two mountains
    setCut(blanc, 45.83, 6.86, z * 0.18, win(t, W(1, 'mont') - 0.1, off(1)));
    setCut(elbrus, 43.35, 42.44, z * 0.2, win(t, W(1, 'elbrus') - 0.1, off(1)));
    // 2: Monaco crowd squeezed round the pin
    crowd.forEach((ch, i) => {
      const k = win(t, W(2, 'most') + i * 0.06, off(2), 0.3);
      place(ch, 43.35 + (i % 2) * 0.25, 5.9 + i * 0.32, h * 0.8 * k, k > 0.01);
      if (k > 0.01) ch.draw({expr: i % 2 ? 'worried' : 'shock', sweat: i % 3 === 0, armL: [10, 5], armR: [10, 5], squash: 0.06 * Math.sin(t * 14 + i), lookX: i % 2 ? 0.6 : -0.6});
    });
    // 3: alone in Iceland
    const k3 = win(t, W(3, 'emptiest'), off(3));
    place(loner, 64.8, -18.8, h * k3, k3 > 0.01);
    if (k3 > 0.01) loner.draw({expr: 'sad', armL: [10, 5], armR: [10, 5], lookX: -0.3 + 0.6 * Math.sin(t * 1.5), blink: blink(t, 1)});
    // 6: below sea level
    const k6 = win(t, W(6, 'sits'), off(6));
    place(wader, 52.0, 6.9, h * k6, k6 > 0.01);
    if (k6 > 0.01) wader.draw({expr: 'worried', sweat: true, armL: [150, 170], armR: [150, 170], blink: blink(t, 0.4)});
    // 7: four greetings
    bubbles.forEach((m, i) => {
      const [lat, lon] = [[48.1, 8.2], [46.7, 5.3], [45.3, 8.8], [46.5, 10.9]][i];
      setCut(m, lat, lon, z * 0.12, win(t, W(7, 'four') + i * 0.15, off(7), 0.3));
    });
    // 8: free trains
    const k8 = win(t, W(8, 'buses'), off(8));
    place(rider, 49.3, 5.2, h * k8, k8 > 0.01);
    if (k8 > 0.01) rider.draw({expr: 'grin', armL: [150, 170], armR: [150, 170], squash: 0.04 * Math.sin(t * 12), blink: blink(t, 2)});
    // 9: the co-princes
    const k9 = win(t, W(9, 'president'), off(9));
    place(pres, 42.3, 0.85, h * k9, k9 > 0.01);
    place(bishop, 42.3, 2.3, h * pop(t, W(9, 'spanish'), 0.35) * (1 - smooth((t - off(9)) / 0.3)), k9 > 0.01);
    if (k9 > 0.01) {
      pres.draw({expr: 'smug', armL: [20, 10], armR: [100, 70], lookX: 0.6, blink: blink(t, 0.7)});
      bishop.draw({expr: 'neutral', armL: [100, 70], armR: [20, 10], lookX: -0.6, blink: blink(t, 1.9)});
    }
    // 10: waiting 541 days
    const k10 = win(t, W(10, 'went'), off(10));
    place(waiter, 50.7, 4.5, h * k10, k10 > 0.01);
    if (k10 > 0.01) waiter.draw({expr: t > W(10, 'without') ? 'bored' : 'neutral', armL: [40, 70], armR: [40, 70], lookX: 0.3, blink: blink(t, 0.3)});
    // 14: beer
    const k14 = win(t, W(14, 'drink'), off(14));
    place(drinker, 49.9, 15.3, h * k14, k14 > 0.01);
    if (k14 > 0.01) drinker.draw({expr: 'grin', armR: [130, 160], propR: 'beer', armL: [20, 10], squash: 0.03 * Math.sin(t * 9), blink: blink(t, 1.2)});
    // 15: Malbork, 16: bunkers
    setCut(malbork, 54.04, 19.03, z * 0.18, win(t, W(15, 'biggest'), off(15)));
    bunkers.forEach((m, i) => {
      const [lat, lon, s, d] = bunkerAt[i];
      setCut(m, lat, lon, z * 0.04 * s, win(t, W(16, 'built') + d * 1.2, off(16), 0.25));
    });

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
