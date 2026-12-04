import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';
import GEO from './geo.json';
import EARTH from '../recordes/earth.jpg';
import STILL from './still.jpg';

// The Concorde hidden in Lucas's runway clip (viral-clip explainer, ~34 s). The live clip is laid over the card by ffmpeg. Same globe engine as sims/groenlandia:
// flags cut to each country's shape, stick characters and cut-out props on the map,
// a stylised inset for islands too small to see. Hook from the 2026-12-02 research.
// Lucas's rules: subtitle lower, labels below the top 18 %, no closing question. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'concorde', subtitle: ''}, director: {enabled: false}, watermark: ''};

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

// camera keys: [t, lat, lon, dist] (the globe only shows from line 2 to line 5)
const K = [
  [0, 50.6, -1.5, 1.0], [L(2).a - 0.3, 50.6, -1.5, 0.95], [W(2, 'france'), 50.0, 0.0, 0.78], [L(3).a - 0.2, 49.9, -0.3, 0.76],
  [W(3, 'sound'), 47, -36, 2.3], [L(4).a - 0.25, 47, -38, 2.25],
  [W(4, 'high'), 40, -32, 3.4], [L(5).a - 0.35, 42, -24, 3.3],
  [W(5, 'crash'), 49.2, 2.2, 0.75], [L(6).a, 49.1, 2.3, 0.68], [TL.duration, 49.1, 2.3, 0.68],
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
    gb: [[W(2, 'britain'), L(4).a + 0.2]],
    fr: [[W(2, 'france'), L(4).a + 0.2], [W(5, 'crash'), END]],
    us: [[W(3, 'new'), L(4).a + 0.2]],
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
  const ease = easeInOutCubic;
  // Concorde seen from above, nose to the right
  const paintConcorde = (c, w, h) => {
    const y = h * 0.5;
    c.beginPath();
    c.moveTo(w * 0.98, y);
    c.quadraticCurveTo(w * 0.9, y - h * 0.035, w * 0.75, y - h * 0.045);
    c.lineTo(w * 0.62, y - h * 0.05);
    c.lineTo(w * 0.22, y - h * 0.4);
    c.lineTo(w * 0.12, y - h * 0.4);
    c.lineTo(w * 0.16, y - h * 0.06);
    c.lineTo(w * 0.04, y - h * 0.04);
    c.lineTo(w * 0.04, y + h * 0.04);
    c.lineTo(w * 0.16, y + h * 0.06);
    c.lineTo(w * 0.12, y + h * 0.4);
    c.lineTo(w * 0.22, y + h * 0.4);
    c.lineTo(w * 0.62, y + h * 0.05);
    c.lineTo(w * 0.75, y + h * 0.045);
    c.quadraticCurveTo(w * 0.9, y + h * 0.035, w * 0.98, y);
    c.closePath();
    c.fillStyle = '#f7f7f4';
    c.fill();
    ink(c, 9);
    // engines under the wings
    for (const s of [-1, 1]) {
      c.beginPath();
      c.roundRect(w * 0.14, y + s * h * 0.17 - h * 0.05, w * 0.2, h * 0.1, 6);
      c.fillStyle = '#c9cbd1';
      c.fill();
      ink(c, 6);
    }
    c.beginPath();
    c.moveTo(w * 0.1, y);
    c.lineTo(w * 0.9, y);
    c.strokeStyle = 'rgba(29,27,46,0.25)';
    c.lineWidth = 5;
    c.stroke();
    // cockpit windows
    c.beginPath();
    c.ellipse(w * 0.86, y, w * 0.025, h * 0.022, 0, 0, Math.PI * 2);
    c.fillStyle = '#2b3a55';
    c.fill();
  };
  const conc = cutout(2.0, 1.0, paintConcorde, 7, 320);
  const concHi = cutout(2.0, 1.0, paintConcorde, 7, 320);
  const concFly = cutout(2.0, 1.0, paintConcorde, 8, 320);
  const jet = cutout(2.0, 1.0, (c, w, h) => {
    const y = h * 0.5;
    c.beginPath();
    c.roundRect(w * 0.1, y - h * 0.07, w * 0.85, h * 0.14, h * 0.07);
    c.fillStyle = '#e9ecf2';
    c.fill();
    ink(c, 8);
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(w * 0.58, y + s * h * 0.06);
      c.lineTo(w * 0.38, y + s * h * 0.42);
      c.lineTo(w * 0.3, y + s * h * 0.42);
      c.lineTo(w * 0.44, y + s * h * 0.06);
      c.closePath();
      c.fill();
      ink(c, 7);
      c.beginPath();
      c.moveTo(w * 0.2, y + s * h * 0.05);
      c.lineTo(w * 0.1, y + s * h * 0.2);
      c.lineTo(w * 0.06, y + s * h * 0.2);
      c.lineTo(w * 0.12, y + s * h * 0.05);
      c.closePath();
      c.fill();
      ink(c, 6);
    }
  }, 7, 256);
  // great-circle route New York - London
  const NYC = dirOf(40.64, -73.78), LHR = dirOf(51.47, -0.45);
  const along = (u, out = new THREE.Vector3()) => {
    const om = NYC.angleTo(LHR), s = Math.sin(om);
    return out.copy(NYC).multiplyScalar(Math.sin((1 - u) * om) / s).addScaledVector(LHR, Math.sin(u * om) / s).normalize();
  };
  const latLon = (v) => [Math.asin(v.y) / DEG, Math.atan2(v.z, -v.x) / DEG - 180];
  const route = (() => {
    const pts = [];
    for (let i = 0; i <= 60; i++) pts.push(along(i / 60).multiplyScalar(1.003));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.004, 8, false), new THREE.MeshBasicMaterial({color: '#ffd23f', transparent: true, depthTest: false, toneMapped: false}));
    m.renderOrder = 5;
    scene.add(m);
    return m;
  })();
  const drawLine = (m, k) => {
    m.visible = k > 0.005;
    m.geometry.setDrawRange(0, Math.floor((m.geometry.index.count / 3) * clamp01(k)) * 3);
  };
  const nyTag = cityTag('NEW YORK');
  const lonTag = cityTag('LONDON');
  const jetTag = cityTag('NORMAL JET');
  const parisTag = cityTag('PARIS');
  const setCutUp = (m, lat, lon, h, k, dy) => {
    setCut(m, lat, lon, h, k);
    if (m.visible) m.position.addScaledVector(screenUp, dy);
  };

  // the real clip's freeze frame in a card, then full screen (the live clip is laid over the card by ffmpeg until FREEZE)
  const FREEZE = 134 / 30;
  const CARD = [440, 480, 480, 854];
  const CON = [870, 1565], END_VIEW = [810, 1440, 2.0];
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.innerHTML = `<div class="pbox"><img class="pimg" src="${STILL}"><svg class="ring" width="10" height="10"><circle class="r0" fill="none" stroke="#1d1b2e" stroke-width="22"/><circle class="r1" fill="none" stroke="#e63946" stroke-width="12"/></svg><div class="tagv">CONCORDE</div></div>`;
  document.getElementById('app').appendChild(panel);
  const pbox = panel.querySelector('.pbox'), pimg = panel.querySelector('.pimg');
  const rings = [...panel.querySelectorAll('circle')], tagv = panel.querySelector('.tagv');
  const host2 = createChar(null, 'host');
  host2.canvas.className = 'hostc';
  panel.appendChild(host2.canvas);
  const lerpV = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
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
    [W(0, 'million'), W(0, 'missed') - 0.05, '1M VIEWS IN A DAY'],
    [W(0, 'missed'), L(1).a - 0.1, 'MOST MISSED IT'],
    [W(1, 'bottom'), L(2).a - 0.1, 'BOTTOM RIGHT'],
    [W(2, 'britain'), L(3).a - 0.1, 'BRITAIN + FRANCE'],
    [W(2, 'twenty'), L(3).a - 0.1, 'ONLY 20 BUILT'],
    [W(3, 'twice'), L(4).a - 0.1, 'MACH 2'],
    [W(3, 'three'), L(4).a - 0.1, 'NY → LONDON: 3.5 HRS'],
    [W(4, 'sixty'), L(5).a - 0.1, '60,000 FT'],
    [W(4, 'curve'), L(5).a - 0.1, 'CURVE OF THE EARTH'],
    [W(5, 'crash'), L(6).a - 0.1, 'PARIS CRASH: 2000'],
    [W(5, 'retired'), L(6).a - 0.1, 'RETIRED: 2003'],
    [W(6, 'alpha'), L(7).a - 0.1, "G-BOAB 'ALPHA BRAVO'"],
    [W(6, 'august'), L(7).a - 0.1, 'LAST FLIGHT: AUG 2000'],
    [W(7, 'heathrow'), TL.duration + 1, 'HEATHROW, LONDON'],
    [W(7, 'ever'), TL.duration + 1, 'STILL PARKED'],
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

    // ---- the globe part (lines 2 to 5)
    const GP = [
      [W(2, 'built') - 0.2, L(3).a - 0.1, 53.0, -8.6, 0.15, 'grin'],
      [W(3, 'from') - 0.2, L(4).a - 0.1, 33, -48, 0.15, 'shock'],
      [W(4, 'passengers'), L(5).a - 0.2, 28, -38, 0.14, 'grin'],
      [W(5, 'fleet') - 0.2, L(6).a - 0.3, 46.6, -3.2, 0.16, 'sad'],
    ];
    const gp = GP.find(([a, b]) => t >= a - 0.05 && t < b + 0.3);
    if (gp) {
      const [a, b, la, lo, s, ex] = gp;
      const k = win(t, a, b);
      place(guide, la, lo, z * s * k, k > 0.01);
      const i = GP.indexOf(gp);
      guide.draw({expr: ex, armR: i === 1 ? [150, 170] : [100, 80], armL: i === 1 ? [150, 170] : [20, 10], lookX: 0.5, squash: i === 1 ? 0.04 * Math.sin(t * 12) : 0, blink: blink(t)});
    } else guide.mesh.visible = false;
    setCut(conc, 48.6, -7.2, z * 0.12 * (1 + 0.02 * Math.sin(t * 6)), win(t, W(2, 'built'), L(3).a));
    // New York to London: the Concorde in half the time of a normal jet
    const kr = t > W(3, 'from') - 0.2 && t < L(4).a + 0.2 ? 1 : 0;
    const u = prog(t, W(3, 'from'), W(3, 'hours') + 0.3, clamp01);
    drawLine(route, u * kr);
    const [fla, flo] = latLon(along(u));
    setCut(concFly, fla, flo, z * 0.09, kr * win(t, W(3, 'from') - 0.1, L(4).a));
    const [jla, jlo] = latLon(along(u * 0.5));
    setCut(jet, jla, jlo, z * 0.06, kr * win(t, W(3, 'from'), L(4).a));
    setCut(jetTag, jla - 3.2, jlo, z * 0.06, kr * win(t, W(3, 'three'), L(4).a));
    setCut(nyTag, 38.2, -74, z * 0.08, win(t, W(3, 'new'), L(4).a));
    setCut(lonTag, 54.2, -1, z * 0.08, win(t, W(3, 'london'), L(4).a));
    // 60,000 ft: the Concorde high over the curve of the Earth
    setCutUp(concHi, 58, -30, z * 0.12, win(t, W(4, 'cruised'), L(5).a), z * 0.045 * (1 + 0.1 * Math.sin(t * 2)));
    // Paris, 2000
    setCut(parisTag, 49.25, 2.47, z * 0.09, win(t, W(5, 'crash'), L(6).a));

    // ---- the clip panel (lines 0-1 and 6-7)
    const pk = 1 - smooth((t - (L(2).a - 0.35)) / 0.35) + smooth((t - (W(6, 'but') - 0.35)) / 0.35);
    panel.style.opacity = clamp01(pk);
    panel.style.display = pk > 0.001 ? 'block' : 'none';
    const zIn = ease(clamp01((t - W(1, 'bottom')) / 0.7));
    const zOut = ease(clamp01((t - W(7, 'parked')) / (W(7, 'runway') + 0.4 - W(7, 'parked'))));
    const full = [0, 0, 1080, 1920];
    const rect = lerpV(CARD, full, zIn);
    const cardS = CARD[2] / 1080;
    const ls = lerp(Math.log(cardS), Math.log(3.0), zIn) * (1 - zOut) + Math.log(END_VIEW[2]) * zOut;
    const s = Math.exp(ls) * (zIn > 0.999 ? 1 + 0.025 * Math.sin(t * 0.5) : 1);
    let cx = lerp(540, CON[0], zIn) * (1 - zOut) + END_VIEW[0] * zOut, cy = lerp(960, CON[1], zIn) * (1 - zOut) + END_VIEW[1] * zOut;
    if (zIn > 0.999) {
      // keep the photo covering the screen
      cx = Math.min(Math.max(cx, 540 / s), 1080 - 540 / s);
      cy = Math.min(Math.max(cy, 960 / s), 1920 - 960 / s);
    }
    pbox.style.left = rect[0] + 'px';
    pbox.style.top = rect[1] + 'px';
    pbox.style.width = rect[2] + 'px';
    pbox.style.height = rect[3] + 'px';
    pbox.style.outlineWidth = 10 * (1 - zIn) + 'px';
    pimg.style.transform = `translate(${rect[2] / 2 - cx * s}px, ${rect[3] / 2 - cy * s}px) scale(${s})`;
    const rx = rect[2] / 2 + (CON[0] - cx) * s, ry = rect[3] / 2 + (CON[1] - cy) * s, rr = Math.max(46, 30 * s);
    const ringK = Math.max(prog(t, W(1, 'that'), W(1, 'that') + 0.45, clamp01) * (t < L(2).a ? 1 : 0), prog(t, W(6, 'this'), W(6, 'this') + 0.45, clamp01));
    const circ = 2 * Math.PI * rr;
    rings.forEach((r) => {
      r.setAttribute('cx', rx);
      r.setAttribute('cy', ry);
      r.setAttribute('r', rr);
      r.setAttribute('stroke-dasharray', circ);
      r.setAttribute('stroke-dashoffset', circ * (1 - ringK));
      r.style.opacity = ringK > 0.01 ? 1 : 0;
    });
    const tk = Math.max(win(t, W(1, 'concorde'), L(2).a - 0.2, 0.3), win(t, W(6, 'alpha'), TL.duration + 1, 0.3));
    tagv.style.opacity = clamp01(tk * 3);
    tagv.style.transform = `translate(${rx}px, ${ry - rr - 20}px) translate(-50%, -100%) scale(${0.5 + 0.5 * tk})`;
    // the host: beside the card at the start, back at the end
    const hk = Math.max(win(t, 0.15, W(1, 'bottom') + 0.2), win(t, W(7, 'parked'), TL.duration + 1));
    host2.canvas.style.opacity = hk > 0.01 ? 1 : 0;
    const endPhase = t > L(6).b;
    host2.canvas.style.transform = `translate(${endPhase ? 680 : 30}px, ${endPhase ? 470 : 760}px) scale(${hk * (endPhase ? 0.9 : 1)})`;
    if (hk > 0.01) host2.draw({expr: t < W(0, 'missed') ? 'grin' : endPhase ? 'smug' : 'shock', armR: endPhase ? [100, 80] : [20, 10], armL: endPhase ? [20, 10] : [100, 80], lookX: endPhase ? -0.7 : 0.7, squash: t < W(0, 'day') ? 0.03 * Math.sin(t * 12) : 0, blink: blink(t)});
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
