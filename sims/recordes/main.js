import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';
import GEO from './geo.json';
import EARTH from './earth.jpg';

// Country records, English. One continuous camera flight over a satellite globe;
// each country pops out as its flag cut to the country's shape with an ink outline,
// stick characters (franklin/stick.js) stand on the map. Every beat is keyed to the
// narration's word timings. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'recordes', subtitle: ''}, director: {enabled: false}, watermark: ''};

const frac = (x) => x - Math.floor(x);
const hsh = (i, k = 0) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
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

// ---------------------------------------------------------------- geo helpers
/** unit vector for lat/lon, matching three's SphereGeometry + equirect texture */
const dirOf = (lat, lon, out = new THREE.Vector3()) => {
  const phi = (lon + 180) * DEG, th = (90 - lat) * DEG;
  return out.set(-Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th));
};

// camera keys: [t, lat, lon, dist]; slerp between, with a hop out on long trips
const K = [
  [0, 25.5, 30.8, 0.62], [W(0, 'its') - 0.3, 24.5, 31, 0.56], [W(0, 'sudan'), 16.5, 30.2, 0.85], [L(1).a - 0.45, 16.5, 30.4, 0.78],
  [W(1, 'france'), 46, 2.5, 0.55], [W(1, 'twelve') + 0.1, 44.5, 2, 0.62], [W(1, 'country'), 18, -12, 3.0], [L(2).a - 0.95, 6, -105, 3.0],
  [W(2, 'sweden'), 62, 16, 0.75], [L(3).a - 0.5, 61, 16.5, 0.66],
  [W(3, 'nepal'), 28.4, 84.1, 0.42], [L(4).a - 0.45, 28.2, 84.3, 0.36],
  [W(4, 'maldives'), 3.4, 73.3, 0.38], [L(5).a - 0.5, 3.4, 73.3, 0.33],
  [W(5, 'lesotho'), -29.5, 28.3, 0.36], [L(6).a - 0.6, -29.5, 28.3, 0.31],
  [W(6, 'canada'), 58, -96, 1.7], [L(7).a - 0.2, 56, -97, 1.55],
  [W(7, 'united'), 46, -97, 1.25], [L(8).a - 0.75, 47, -98, 1.15],
  [W(8, 'china'), 48, 95, 2.0], [L(9).a - 0.5, 50, 96, 1.9],
  [W(9, 'vatican'), 41.9, 12.45, 0.32], [L(10).a - 0.5, 41.9, 12.45, 0.27],
  [W(10, 'india'), 22, 79, 0.75], [L(11).a - 0.45, 22, 79, 0.68],
  [W(11, 'niger'), 17, 9, 0.75], [L(12).a - 0.8, 17, 9, 0.68],
  [W(12, 'papua') + 0.1, -6.5, 145.5, 0.7], [L(13).a - 0.7, -6.5, 145.5, 0.62],
  [W(13, 'saudi') + 0.1, 24, 45, 0.8], [L(14).a - 0.55, 24, 45, 0.72],
  [W(14, 'dutch'), 52.2, 5.3, 0.34], [L(15).a - 0.5, 52.2, 5.3, 0.3],
  [W(15, 'liechtenstein'), 47.15, 9.55, 0.32], [W(15, 'and') - 0.05, 47.15, 9.55, 0.3], [W(15, 'uzbekistan'), 41.5, 64, 0.9], [W(15, 'cross') - 0.2, 44, 38, 2.0], [L(16).a - 0.55, 45, 30, 2.0],
  [W(16, 'iceland'), 65, -18.5, 0.5], [L(17).a - 0.6, 65, -18.5, 0.45],
  [W(17, 'south'), 7.5, 30.5, 0.6], [L(18).a - 0.45, 7.5, 30.5, 0.52],
  [W(18, 'san'), 43.94, 12.46, 0.32], [L(19).a - 0.4, 43.94, 12.46, 0.27],
  [W(19, 'these'), 25, 40, 3.2], [TL.duration, 22, 22, 3.4],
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
  const hop = Math.min(1.6, ang * 1.1) * Math.sin(u * Math.PI) * (ang > 0.15 ? 1 : 0);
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

  // ---------------------------------------------------------------- globe
  const earthImg = await loadImg(EARTH);
  const ecv = document.createElement('canvas');
  ecv.width = earthImg.width;
  ecv.height = earthImg.height;
  const ec = ecv.getContext('2d');
  ec.filter = 'saturate(1.12) contrast(1.05) brightness(1.03)';
  ec.drawImage(earthImg, 0, 0);
  const earthTex = new THREE.CanvasTexture(ecv);
  earthTex.colorSpace = THREE.SRGBColorSpace;
  earthTex.anisotropy = 8;
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 96), new THREE.MeshLambertMaterial({map: earthTex}));
  scene.add(globe);
  // ink silhouette and atmosphere: the cartoon touch on a real planet
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1.012, 96, 48), new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide}));
  scene.add(hull);
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 96, 48),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {},
      vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position,1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vP; void main(){ float f = clamp(dot(normalize(-vP), -vN), 0.0, 1.0); float a = pow(clamp(1.0 - f, 0.0, 1.0), 3.0) * 0.0 + smoothstep(0.0, 0.55, f) * (1.0 - smoothstep(0.55, 1.0, f)) * 0.9; gl_FragColor = vec4(0.35, 0.65, 1.0, a); }',
    }),
  );
  scene.add(atmo);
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
  for (const [code, c] of Object.entries(GEO)) {
    const blob = new Blob([c.svg], {type: 'image/svg+xml'});
    FLAGS[code] = await loadImg(URL.createObjectURL(blob));
  }
  const keepNear = (rings, margin) => {
    // drop far-flung territories: keep rings near the biggest ring
    const area = (r) => {
      let s = 0;
      for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
      return Math.abs(s);
    };
    const big = rings.reduce((a, b) => (area(b) > area(a) ? b : a));
    const bx = [Math.min(...big.map((p) => p[0])) - margin, Math.max(...big.map((p) => p[0])) + margin, Math.min(...big.map((p) => p[1])) - margin, Math.max(...big.map((p) => p[1])) + margin];
    return rings.filter((r) => r.some(([x, y]) => x >= bx[0] && x <= bx[1] && y >= bx[2] && y <= bx[3]));
  };
  const makeCountry = (code, margin = 20) => {
    let rings = GEO[code].rings.map((r) => r.map((p) => [p[0], p[1]]));
    const lons = rings.flat().map((p) => p[0]);
    if (Math.max(...lons) > 150 && Math.min(...lons) < -150) rings = rings.map((r) => r.map(([x, y]) => [x < 0 ? x + 360 : x, y]));
    rings = keepNear(rings, margin);
    const all = rings.flat();
    const pad = 0.6;
    let lo0 = Math.min(...all.map((p) => p[0])) - pad, lo1 = Math.max(...all.map((p) => p[0])) + pad;
    let la0 = Math.min(...all.map((p) => p[1])) - pad, la1 = Math.max(...all.map((p) => p[1])) + pad;
    la1 = Math.min(la1, 89.5);
    const midLat = (la0 + la1) / 2, cosM = Math.max(0.2, Math.cos(midLat * DEG));
    const spanX = lo1 - lo0, spanY = la1 - la0;
    const pxPerDeg = Math.min(2048 / spanX, 2048 / spanY, 400);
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
    // flag drawn to cover the country, pre-stretched so it reads right on the sphere
    const img = FLAGS[code];
    const trueW = spanX * cosM, trueH = spanY;
    const s = Math.max(trueW / 4, trueH / 3);
    const fw = ((4 * s) / cosM) * pxPerDeg, fh = 3 * s * pxPerDeg;
    fc.save();
    path(fc);
    fc.clip('evenodd');
    fc.fillStyle = code === 'np' ? '#003893' : '#ffffff';
    fc.fillRect(0, 0, cw, ch);
    fc.drawImage(img, (cw - fw) / 2, (ch - fh) / 2, fw, fh);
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
    const tex = (cv) => {
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    };
    const segX = Math.max(8, Math.ceil(spanX / 1.2)), segY = Math.max(8, Math.ceil(spanY / 1.2));
    const geo = (dLon = 0, dLat = 0) => new THREE.SphereGeometry(1, segX, segY, (lo0 + dLon + 180) * DEG, spanX * DEG, (90 - la1 - dLat) * DEG, spanY * DEG);
    const flag = new THREE.Mesh(geo(), new THREE.MeshBasicMaterial({map: tex(fcv), transparent: true, depthWrite: false, toneMapped: false}));
    const off = Math.max(0.15, Math.min(spanX, spanY) * 0.04);
    const shadow = new THREE.Mesh(geo(off, -off), new THREE.MeshBasicMaterial({map: tex(scv), transparent: true, opacity: 0.55, depthWrite: false}));
    flag.renderOrder = 3;
    shadow.renderOrder = 2;
    scene.add(shadow, flag);
    // centroid of the biggest ring for anchors
    const cLon = (lo0 + lo1) / 2, cLat = (la0 + la1) / 2;
    return {
      code,
      cLat,
      cLon: cLon > 180 ? cLon - 360 : cLon,
      set(k) {
        flag.visible = shadow.visible = k > 0.001;
        const lift = 1.0025 + 0.012 * k;
        flag.scale.setScalar(lift);
        shadow.scale.setScalar(1.0015);
        flag.material.opacity = clamp01(k * 3);
        shadow.material.opacity = 0.55 * clamp01(k * 2) * Math.min(1, k);
      },
    };
  };
  const C = {};
  for (const code of Object.keys(GEO)) C[code] = makeCountry(code, code === 'fr' ? 6 : 26);

  // windows when each country is up: [on, off]
  const END = W(19, 'every');
  const UP = {
    eg: [[-1, W(0, 'its')]],
    sd: [[W(0, 'sudan'), L(1).a - 0.2]],
    fr: [[W(1, 'france'), L(2).a - 0.4]],
    se: [[W(2, 'sweden'), L(3).a - 0.3]],
    np: [[W(3, 'nepal'), L(4).a - 0.3]],
    mv: [[W(4, 'maldives'), L(5).a - 0.3]],
    ls: [[W(5, 'lesotho'), L(6).a - 0.4]],
    ca: [[W(6, 'canada'), L(8).a - 0.5]],
    us: [[W(7, 'united'), L(8).a - 0.5]],
    cn: [[W(8, 'china'), L(9).a - 0.3]],
    ru: [[W(8, 'russia'), L(9).a - 0.3]],
    va: [[W(9, 'vatican'), L(10).a - 0.3]],
    in: [[W(10, 'india'), L(11).a - 0.3]],
    ne: [[W(11, 'niger'), L(12).a - 0.4]],
    pg: [[W(12, 'papua'), L(13).a - 0.4]],
    sa: [[W(13, 'saudi'), L(14).a - 0.3]],
    nl: [[W(14, 'dutch'), L(15).a - 0.3]],
    li: [[W(15, 'liechtenstein'), L(16).a - 0.4]],
    uz: [[W(15, 'uzbekistan'), L(16).a - 0.4]],
    is: [[W(16, 'iceland'), L(17).a - 0.4]],
    ss: [[W(17, 'south'), L(18).a - 0.3]],
    sm: [[W(18, 'san'), L(19).a - 0.2]],
  };
  const upK = (code, t) => {
    let k = 0;
    for (const [a, b] of UP[code]) k = Math.max(k, pop(t, a, 0.4) * (1 - smooth((t - b) / 0.3)));
    if (!['va', 'li', 'sm', 'mv'].includes(code)) k = Math.max(k, pop(t, END + Object.keys(UP).indexOf(code) * 0.05, 0.4));
    return k;
  };

  // ---------------------------------------------------------------- props on the globe
  const tmpN = new THREE.Vector3(), tmpP = new THREE.Vector3(), screenUp = new THREE.Vector3(0, 1, 0);
  const stand = (obj, lat, lon, h = 0) => {
    dirOf(lat, lon, tmpN);
    obj.position.copy(tmpN).multiplyScalar(1 + h);
    obj.up.copy(tmpN);
    return tmpN;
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
  /** a stick character standing on the map, facing the camera, height h (globe radii) */
  const place = (ch, lat, lon, h, vis = true, sy = 1) => {
    ch.mesh.visible = vis && h > 0.0005;
    if (!ch.mesh.visible) return;
    stand(ch.mesh, lat, lon, 0.012);
    ch.mesh.up.copy(screenUp);
    ch.mesh.scale.set(h / 2, (h / 2) * sy, h / 2);
    tmpP.copy(camera.position);
    ch.mesh.lookAt(tmpP);
  };

  // flag on a pole (for countries too small to see)
  const pins = {};
  for (const code of ['np', 'mv', 'va', 'li', 'sm']) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 8), new THREE.MeshBasicMaterial({color: '#e9e4d8'}));
    pole.position.y = 0.5;
    g.add(pole);
    const img = FLAGS[code];
    const cv = document.createElement('canvas');
    cv.width = 400;
    cv.height = 300;
    const c = cv.getContext('2d');
    c.drawImage(img, 0, 0, 400, 300);
    if (code !== 'np') {
      c.lineWidth = 14;
      c.strokeStyle = INK;
      c.strokeRect(7, 7, 386, 286);
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    const fg = new THREE.PlaneGeometry(0.5, 0.375, 12, 1);
    fg.translate(0.25, 0, 0);
    const fl = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({map: t, side: THREE.DoubleSide, transparent: true, toneMapped: false}));
    fl.position.y = 0.8;
    g.add(fl);
    g.userData = {fl, base: fg.attributes.position.array.slice()};
    g.renderOrder = 7;
    g.traverse((o) => {
      if (o.material) o.material.depthTest = false;
      o.renderOrder = 7;
    });
    scene.add(g);
    pins[code] = g;
  }
  const pinAt = {np: [28.4, 84.1], mv: [3.2, 73.5], va: [41.903, 12.453], li: [47.15, 9.55], sm: [43.94, 12.46]};
  const setPin = (code, t, k, h) => {
    const g = pins[code];
    g.visible = k > 0.01;
    if (!g.visible) return;
    const [lat, lon] = pinAt[code];
    stand(g, lat, lon, 0.006);
    g.up.copy(screenUp);
    tmpP.copy(camera.position);
    g.lookAt(tmpP);
    g.scale.setScalar(h * Math.max(0.01, k));
    const {fl, base} = g.userData;
    const pa = fl.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const x = base[i * 3];
      pa.array[i * 3 + 2] = Math.sin(x * 9 - t * 7) * 0.04 * x * 2;
    }
    pa.needsUpdate = true;
  };

  // pyramids in Sudan: flat cut-outs standing up, like the characters
  const pyr = [];
  {
    const r = rng(12);
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 200;
    const c = cv.getContext('2d');
    c.lineJoin = 'round';
    c.fillStyle = '#e8b867';
    c.beginPath();
    c.moveTo(128, 14);
    c.lineTo(244, 188);
    c.lineTo(12, 188);
    c.closePath();
    c.fill();
    c.fillStyle = '#b8823e';
    c.beginPath();
    c.moveTo(128, 14);
    c.lineTo(244, 188);
    c.lineTo(150, 188);
    c.closePath();
    c.fill();
    c.lineWidth = 14;
    c.strokeStyle = INK;
    c.beginPath();
    c.moveTo(128, 14);
    c.lineTo(244, 188);
    c.lineTo(12, 188);
    c.closePath();
    c.stroke();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(1.28, 1);
    geo.translate(0, 0.5, 0);
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: t, transparent: true, alphaTest: 0.5, depthTest: false, toneMapped: false}));
      m.renderOrder = 5;
      m.userData = {lat: 15.8 + r() * 5.0, lon: 30.6 + r() * 3.8, s: 0.7 + r() * 0.6, d: r()};
      scene.add(m);
      pyr.push(m);
    }
    pyr.sort((a2, b2) => b2.userData.lat - a2.userData.lat).forEach((m, i) => (m.renderOrder = 5 + i * 0.01));
  }
  // clocks over France's territories (12 time zones)
  const clockTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 200;
    const c = cv.getContext('2d');
    c.fillStyle = '#fbf6ec';
    c.beginPath();
    c.arc(100, 100, 86, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 16;
    c.strokeStyle = INK;
    c.stroke();
    c.lineCap = 'round';
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(100, 100);
    c.lineTo(100, 42);
    c.moveTo(100, 100);
    c.lineTo(140, 118);
    c.stroke();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const FR = [[46.5, 2.5], [16.2, -61.5], [14.6, -61], [4, -53], [46.9, -56.3], [-21.1, 55.5], [-12.8, 45.1], [-21.3, 165.6], [-17.6, -149.4], [-13.3, -176.2], [10.3, -109.2], [-49.3, 69.3]];
  const clocks = FR.map(([lat, lon]) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map: clockTex, depthTest: false, toneMapped: false}));
    s.renderOrder = 8;
    s.userData = {lat, lon};
    scene.add(s);
    return s;
  });
  // the Canada–US border
  const BORDER = [[-123.3, 49], [-95.15, 49], [-95.15, 49.38], [-94.8, 49.32], [-93.0, 48.6], [-89.6, 48.0], [-84.8, 46.5], [-84.1, 46.2], [-82.4, 45.3], [-82.1, 43.0], [-83.1, 42.0], [-82.7, 41.7], [-79.0, 42.8], [-79.2, 43.5], [-76.5, 44.2], [-74.7, 45.0], [-71.5, 45.0], [-71.1, 45.3], [-70.0, 46.7], [-69.2, 47.45], [-67.8, 47.1], [-67.8, 45.7], [-67.0, 44.8]];
  const ALASKA = [[-141, 69.6], [-141, 60.3], [-139, 60.0], [-137.5, 59.0], [-135.5, 59.8], [-133.4, 58.4], [-131.0, 56.0], [-130.0, 55.9], [-130.0, 54.7]];
  const borderTube = (pts) => {
    const v = pts.map(([lon, lat]) => dirOf(lat, lon).multiplyScalar(1.006));
    const curve = new THREE.CatmullRomCurve3(v);
    const g = new THREE.TubeGeometry(curve, pts.length * 8, 0.008, 6, false);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: '#ff3b3b', depthTest: false, toneMapped: false}));
    m.renderOrder = 9;
    scene.add(m);
    return m;
  };
  const borders = [borderTube(BORDER), borderTube(ALASKA)];

  // characters
  const tourist = mkChar('tourist');
  const swimmer = mkChar('tee');
  const hiker = mkChar('hoodie');
  const walker = mkChar('suit');
  const crowdLooks = ['tee', 'hoodie', 'suit', 'tourist', 'worker', 'lady', 'baker', 'town', 'tee'];
  const crowd = crowdLooks.map(mkChar);
  const kid = mkChar('tee');
  const kid2 = mkChar('hoodie');
  const thirsty = mkChar('worker');
  const tall = mkChar('suit');
  const shorty = mkChar('tourist');

  // labels: screen-space, crisp, positioned over a point on the globe
  const app = document.getElementById('app');
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = '<div class="lbl"></div><div class="lbl b"></div><div class="capw"></div>';
  app.appendChild(ov);
  const lblEls = [...ov.querySelectorAll('.lbl')];
  const capw = ov.querySelector('.capw');
  if (cfg.clean) ov.style.display = 'none';
  const LBL = [
    [W(0, 'two'), L(1).a - 0.25, [21.5, 32], '200+ PYRAMIDS'],
    [W(1, 'twelve'), L(2).a - 0.4, [null, null], '12 TIME ZONES'],
    [W(2, 'sixty'), L(3).a - 0.3, [67.5, 16], '267,570 ISLANDS'],
    [W(4, 'two'), L(5).a - 0.3, [8.2, 73.4], '< 2 m'],
    [W(5, 'fourteen'), L(6).a - 0.4, [-26.2, 28.3], '1,400 m'],
    [W(6, 'coastline'), W(6, 'and') - 0.05, [70, -100], 'LONGEST COASTLINE'],
    [W(6, 'lakes'), L(7).a - 0.2, [70, -100], 'MOST LAKES'],
    [W(7, 'longest'), L(8).a - 0.5, [52, -97], '8,891 km'],
    [W(8, 'fourteen'), L(9).a - 0.3, [62, 95], '14 NEIGHBORS EACH'],
    [W(9, 'smallest'), W(9, 'you') - 0.05, [43.4, 12.45], '0.44 km²'],
    [W(9, 'fifteen'), L(10).a - 0.3, [43.4, 12.45], '15 MIN'],
    [W(10, 'one'), L(11).a - 0.3, [31, 79], '1.4 BILLION'],
    [W(11, 'half'), L(12).a - 0.4, [23.5, 9], 'HALF UNDER 16'],
    [W(12, 'eight'), L(13).a - 0.4, [-1.0, 145.5], '800+ LANGUAGES'],
    [W(13, 'permanent'), L(14).a - 0.3, [31.5, 45], '0 RIVERS'],
    [W(14, 'tallest'), L(15).a - 0.3, [53.6, 5.3], 'TALLEST'],
    [W(15, 'two'), L(16).a - 0.4, [53, 38], '2 BORDERS TO THE SEA'],
    [W(16, 'renewable'), L(17).a - 0.4, [67.4, -18.5], '~100% RENEWABLE'],
    [W(17, 'twenty'), L(18).a - 0.3, [10.6, 30.5], '2011'],
    [W(18, 'three'), L(19).a - 0.2, [45.5, 12.46], '301 AD'],
  ];
  const proj = new THREE.Vector3();
  const screenOf = (lat, lon) => {
    dirOf(lat, lon, proj).multiplyScalar(1.02);
    const facing = proj.clone().normalize().dot(camera.position.clone().sub(proj).normalize());
    proj.project(camera);
    return {x: (proj.x * 0.5 + 0.5) * innerWidth, y: (-proj.y * 0.5 + 0.5) * innerHeight, ok: facing > 0.05};
  };

  const render = (t) => {
    const cam = camAt(t);
    const shift = 2.6 * Math.min(cam.dist, 1.2);
    const hx = Math.sin(t * 0.7) * 0.15 * cam.dist, hy = Math.sin(t * 0.9 + 1) * 0.1 * cam.dist;
    dirOf(cam.lat - shift + hy, cam.lon + hx, vA);
    camera.position.copy(vA).multiplyScalar(1 + cam.dist);
    dirOf(cam.lat - shift * 0.15 + hy, cam.lon + hx, vB);
    camera.up.set(0, 1, 0);
    camera.lookAt(vB.multiplyScalar(cam.dist > 1.5 ? 0 : 1));
    camera.near = Math.max(0.002, cam.dist * 0.05);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    screenUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    sun.position.copy(camera.position).add(new THREE.Vector3(2, 3, 0));
    const zoom = cam.dist;

    for (const code of Object.keys(C)) C[code].set(upK(code, t));
    // pins
    const pinWin = {np: [W(3, 'flag') - 0.1, L(4).a - 0.3], mv: [W(4, 'maldives'), L(5).a - 0.3], va: [W(9, 'vatican'), L(10).a - 0.3], li: [W(15, 'liechtenstein'), W(15, 'uzbekistan')], sm: [W(18, 'san'), L(19).a - 0.2]};
    for (const [code, [a, b]] of Object.entries(pinWin)) setPin(code, t, pop(t, a, 0.4) * (1 - smooth((t - b) / 0.3)), zoom * 0.3);

    // pyramids pop on "two hundred"
    const tp = W(0, 'two') - 0.3;
    pyr.forEach((g, i) => {
      const {lat, lon, s, d} = g.userData;
      const k = pop(t, tp + d * 0.5, 0.3) * (1 - smooth((t - L(1).a + 0.2) / 0.3));
      g.visible = k > 0.01;
      if (!g.visible) return;
      dirOf(lat, lon, tmpN);
      g.position.copy(tmpN).multiplyScalar(1.014);
      g.up.copy(screenUp);
      g.lookAt(camera.position);
      g.scale.setScalar(0.03 * s * k);
    });
    // clocks
    clocks.forEach((s, i) => {
      const t0 = lerp(W(1, 'twelve'), W(1, 'country'), i / 11);
      const k = pop(t, t0, 0.3) * (1 - smooth((t - L(2).a + 0.5) / 0.3));
      s.visible = k > 0.01;
      if (!s.visible) return;
      dirOf(s.userData.lat, s.userData.lon, tmpN);
      s.position.copy(tmpN).multiplyScalar(1.03);
      const facing = tmpN.dot(camera.position.clone().sub(s.position).normalize());
      s.visible = facing > 0;
      s.scale.setScalar(zoom * 0.07 * k * (1 + 0.1 * Math.sin(t * 6 + i)));
    });
    // border trace
    const bk = prog(t, W(7, 'border'), W(7, 'longest') + 0.3, (x) => clamp01(x));
    const bOff = 1 - smooth((t - L(8).a + 0.5) / 0.3);
    borders.forEach((m) => {
      m.visible = bk > 0 && bOff > 0.01;
      const n = m.geometry.index.count;
      m.geometry.setDrawRange(0, Math.floor((n / 3) * bk) * 3);
    });

    // characters
    const h = zoom * 0.25;
    const egyptOn = t < W(0, 'sudan') + 0.6;
    place(tourist, 27.2, 30.2, h * pop(t, -1, 0.3), egyptOn);
    if (egyptOn) tourist.draw({expr: t > W(0, 'isnt') ? 'shock' : 'grin', armR: t > W(0, 'its') ? [100, 70] : [150, 165], propR: t < W(0, 'its') ? 'phone' : null, lookX: t > W(0, 'its') ? 0.4 : -0.3, blink: blink(t)});
    const mvK = pop(t, W(4, 'lowest'), 0.35) * (1 - smooth((t - L(5).a + 0.4) / 0.3));
    place(swimmer, 4.3, 73.2, h * mvK, mvK > 0.01);
    if (mvK > 0.01) swimmer.draw({expr: 'worried', sweat: true, armL: [150, 170], armR: [150, 170], lookX: 0.2, blink: blink(t, 1)});
    const lsK = pop(t, W(5, 'opposite') - 0.1, 0.35) * (1 - smooth((t - L(6).a + 0.4) / 0.3));
    place(hiker, -29.6, 28.0, h * lsK, lsK > 0.01);
    if (lsK > 0.01) hiker.draw({expr: 'grin', armL: [160, 175], armR: [160, 175], squash: 0.04 * Math.sin(t * 10), blink: blink(t, 2)});
    const vaK = pop(t, W(9, 'you'), 0.35) * (1 - smooth((t - L(10).a + 0.3) / 0.3));
    const wk = prog(t, W(9, 'walk'), L(10).a - 0.3, (x) => clamp01(x));
    place(walker, 41.75, lerp(12.0, 13.0, wk), h * 0.45 * vaK, vaK > 0.01);
    if (vaK > 0.01) walker.draw({expr: 'smug', walk: t * 10, armL: [30, 10], armR: [30, 10], lookX: 0.7, blink: blink(t, 0.5)});
    crowd.forEach((ch, i) => {
      const k = pop(t, W(10, 'most') + i * 0.07, 0.3) * (1 - smooth((t - L(11).a + 0.3) / 0.3));
      const a = i * 2.39, r = 2.5 + (i % 3) * 1.6;
      place(ch, 21 + Math.sin(a) * r * 0.8 - 2, 78.5 + Math.cos(a) * r, h * 0.55 * k, k > 0.01);
      if (k > 0.01) ch.draw({expr: i % 3 ? 'grin' : 'neutral', armL: i % 2 ? [150, 170] : [20, 10], armR: [20, 10], lookX: Math.cos(a) * 0.5, blink: blink(t, i)});
    });
    const neK = pop(t, W(11, 'youngest'), 0.35) * (1 - smooth((t - L(12).a + 0.4) / 0.3));
    place(kid, 16.5, 7.0, h * 0.6 * neK, neK > 0.01);
    place(kid2, 16.0, 11.2, h * 0.55 * neK, neK > 0.01);
    if (neK > 0.01) {
      kid.draw({expr: 'grin', armL: [150, 170], armR: [40, 20], squash: 0.05 * Math.sin(t * 12), blink: blink(t, 0.3)});
      kid2.draw({expr: 'laugh', talk: 0.5 + 0.5 * Math.sin(t * 18), armR: [150, 170], armL: [40, 20], squash: 0.05 * Math.sin(t * 12 + 1)});
    }
    const saK = pop(t, W(13, 'without'), 0.35) * (1 - smooth((t - L(14).a + 0.3) / 0.3));
    place(thirsty, 20.5, 47.5, h * saK, saK > 0.01);
    if (saK > 0.01) thirsty.draw({expr: 'worried', sweat: true, armL: [90, 120], armR: [20, 10], lookX: -0.6 + 0.6 * Math.sin(t * 2), blink: blink(t, 1.7)});
    const nlK = pop(t, W(14, 'tallest') - 0.1, 0.35) * (1 - smooth((t - L(15).a + 0.3) / 0.3));
    place(tall, 52.0, 4.75, h * nlK, nlK > 0.01, 1 + 0.45 * prog(t, W(14, 'tallest'), W(14, 'tallest') + 0.5, easeOutBack));
    place(shorty, 51.85, 5.75, h * 0.9 * nlK, nlK > 0.01);
    if (nlK > 0.01) {
      tall.draw({expr: 'smug', armL: [20, 10], armR: [20, 10], lookX: 0.5, blink: blink(t, 0.6)});
      shorty.draw({expr: 'shock', armL: [20, 10], armR: [20, 10], lookX: -0.6, lookY: -0.6});
    }

    renderer.render(scene, camera);

    // labels
    const act = LBL.filter(([a, b]) => t >= a - 0.05 && t < b + 0.25).slice(0, 2);
    lblEls.forEach((el, i) => {
      const lb = act[i];
      if (!lb) {
        el.style.opacity = 0;
        return;
      }
      const [a, b, [lat, lon], txt] = lb;
      const x = innerWidth / 2, y = innerHeight * 0.115 + i * 105;
      void lat;
      void lon;
      if (el.textContent !== txt) el.textContent = txt;
      const p = easeOutBack(clamp01((t - a) / 0.25));
      el.style.opacity = inOut(t, a, b, 0.12);
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${0.6 + 0.4 * p}) rotate(-3deg)`;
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
