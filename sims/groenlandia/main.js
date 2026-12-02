import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {clamp01, easeInOutCubic, easeOutBack, lerp, prog, rng, smooth} from '../kit/util.js';
import {createChar, INK} from '../franklin/stick.js';
import TL from './timeline.json';
import WORDS from './narracao-fit-words.json';
import GEO from './geo.json';
import EARTH from '../recordes/earth.jpg';

// Why America wants Greenland (short test, 30–40 s). Same globe engine as sims/europa2:
// flags cut to each country's shape, stick characters and cut-out props on the map,
// a great-circle route over the pole, flag pins for places too small to see.
// Lucas's rules: subtitle lower, labels below the top 18 %, no closing question. render(t) is pure.

const DEFAULTS = {duration: TL.duration, fps: 30, hud: {enabled: false, title: 'groenlandia', subtitle: ''}, director: {enabled: false}, watermark: ''};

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
  [0, 71, -42, 1.05], [W(0, 'three'), 71, -42, 0.95],
  [W(1, 'alaska') - 0.3, 63, -152, 0.9], [W(1, 'william'), 63, -150, 0.82],
  [W(1, 'greenland') - 0.2, 70, -42, 1.2], [L(2).a - 0.1, 68, -30, 1.35],
  [W(2, 'denmark'), 64, -16, 1.45], [L(3).a - 0.2, 65, -20, 1.35],
  [W(3, 'same'), 70, -40, 1.0], [L(4).a - 0.2, 70, -40, 0.95],
  [W(4, 'want'), 66, -40, 2.4], [L(5).a, 66, -40, 2.5], [L(6).a - 0.3, 68, -38, 2.6],
  [W(6, 'northernmost'), 75.5, -62, 1.1], [W(6, 'november'), 75.5, -62, 1.0], [L(7).a - 0.2, 74, -60, 0.9],
  [W(7, '1917'), 18.5, -64.9, 0.75], [W(7, 'today'), 18.4, -64.9, 0.5], [TL.duration, 18.35, -64.85, 0.42],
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
    gl: [-1, L(7).a - 0.3],
    ak: [W(1, 'alaska') - 0.1, L(2).a],
    dk: [W(2, 'denmark'), L(5).a],
    ru: [W(5, 'russia'), L(7).a - 0.3],
    us: [W(5, 'us'), L(7).a - 0.3],
    vi: [W(7, 'caribbean'), TL.duration + 1],
  };
  const upK = (code, t) => {
    const [a, b] = UP[code];
    return pop(t, a, 0.4) * (1 - smooth((t - b) / 0.3));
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
  const signBoard = (txt, bg) =>
    cutout(1.6, 1.2, (c, w, h) => {
      for (const x of [0.3, 0.7]) {
        c.beginPath();
        c.rect(w * x - 10, h * 0.5, 20, h * 0.48);
        c.fillStyle = '#8a5a2b';
        c.fill();
        ink(c, 7);
      }
      c.beginPath();
      c.roundRect(w * 0.06, h * 0.06, w * 0.88, h * 0.5, 18);
      c.fillStyle = bg;
      c.fill();
      ink(c, 10);
      c.font = `900 ${Math.round(h * 0.17)}px Inter`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#ffffff';
      c.lineWidth = 10;
      c.strokeStyle = INK;
      c.strokeText(txt, w / 2, h * 0.32);
      c.fillText(txt, w / 2, h * 0.32);
    });
  const noSign = signBoard('NOT FOR SALE', '#e63946')();
  const goldPile = gold();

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
  const basePin = mkPin(FLAGS.us);
  const viPin = mkPin(FLAGS.vi);

  // the shortest route between Russia and the US, over the pole (great circle)
  const ROUTE = (() => {
    const a = dirOf(62, 60), b = dirOf(40, -90), om = a.angleTo(b), pts = [];
    for (let k = 0; k <= 80; k++) {
      const u = k / 80;
      pts.push(a.clone().multiplyScalar(Math.sin((1 - u) * om) / Math.sin(om)).add(b.clone().multiplyScalar(Math.sin(u * om) / Math.sin(om))).multiplyScalar(1.03));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.011, 8, false);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: '#ff3b3b', depthTest: false, toneMapped: false}));
    m.renderOrder = 9;
    scene.add(m);
    return m;
  })();

  // cast
  const buyer = mkChar('suit');
  const seward = mkChar('wayneOld');
  const dane = mkChar('lady');
  const islander = mkChar('tee');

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
    [W(0, 'least'), L(1).a - 0.1, 'AT LEAST 3 TIMES'],
    [W(1, '1867'), W(1, 'william'), '1867'],
    [W(1, 'william'), L(2).a - 0.1, 'WILLIAM SEWARD'],
    [W(2, '1946'), W(2, 'hundred'), '1946'],
    [W(2, 'hundred'), W(2, 'denmark', 1), '$100,000,000 IN GOLD'],
    [W(2, 'denmark', 1), L(3).a - 0.1, 'DENMARK: NO'],
    [W(3, '2019'), W(3, 'same'), '2019'],
    [W(3, 'same'), L(4).a - 0.1, 'SAME ANSWER'],
    [W(5, 'shortest'), L(6).a - 0.1, 'SHORTEST ROUTE'],
    [W(6, 'northernmost'), W(6, 'november'), 'NORTHERNMOST US BASE'],
    [W(6, 'november'), L(7).a - 0.1, 'NOV 2026: NEW DEAL'],
    [W(7, '1917'), W(7, 'twenty'), '1917'],
    [W(7, 'twenty'), W(7, 'today'), '$25,000,000 IN GOLD'],
    [W(7, 'today'), TL.duration + 1, 'US VIRGIN ISLANDS']  ];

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

    // hook and the 1946/2019 offers: a buyer with cash on Greenland
    const kb = win(t, -1, L(4).a);
    const sad = t > W(2, 'denmark', 1);
    place(buyer, 69.5, -36, h * kb, kb > 0.01);
    if (kb > 0.01) buyer.draw({expr: t > W(3, 'same') ? 'sad' : sad ? 'shock' : 'grin', armR: sad ? [20, 10] : [120, 150], propR: sad ? null : 'cash', armL: [20, 10], lookX: 0.4, blink: blink(t)});
    // 1867: Seward on Alaska, then pointing east
    const ks = win(t, W(1, 'alaska') - 0.1, L(2).a);
    place(seward, 64, -152, h * ks, ks > 0.01);
    if (ks > 0.01) seward.draw({expr: t > W(1, 'wanted') ? 'smug' : 'grin', armR: t > W(1, 'wanted') ? [100, 70] : [20, 10], armL: [20, 10], lookX: 0.8, blink: blink(t, 0.6)});
    // 1946: gold, Denmark says no
    setCut(goldPile, 65.5, -48, z * 0.13, win(t, W(2, 'hundred') - 0.1, W(2, 'denmark', 1) + 0.6));
    const kd = win(t, W(2, 'denmark') + 0.2, L(4).a);
    place(dane, 56.4, 9.6, h * kd, kd > 0.01);
    if (kd > 0.01) dane.draw({expr: t > W(2, 'denmark', 1) ? 'angry' : 'neutral', armL: t > W(2, 'denmark', 1) ? [100, 120] : [20, 10], armR: t > W(2, 'denmark', 1) ? [100, 120] : [20, 10], lookX: -0.7, lookY: Math.sin(t * 9) * (t > W(2, 'said') ? 0.3 : 0), blink: blink(t, 1.2)});
    // 2019: not for sale
    setCut(noSign, 64.5, -47, z * 0.17, win(t, W(3, 'same') - 0.15, L(5).a));
    // the route over the pole
    const rk = prog(t, W(5, 'shortest'), W(5, 'pole') + 0.3, (x) => clamp01(x));
    ROUTE.visible = rk > 0.005 && t < L(6).a + 0.2;
    ROUTE.geometry.setDrawRange(0, Math.floor((ROUTE.geometry.index.count / 3) * rk) * 3);
    // the base
    setPin(basePin, 76.53, -68.7, z * 0.3, win(t, W(6, 'base') - 0.15, L(7).a - 0.2), t);
    // 1917: the Virgin Islands
    setPin(viPin, 18.34, -64.93, z * 0.3, win(t, W(7, 'caribbean'), TL.duration + 1), t);
    const ki = win(t, W(7, 'today') - 0.1, TL.duration + 1);
    place(islander, 18.0, -65.6, h * 0.8 * ki, ki > 0.01);
    if (ki > 0.01) islander.draw({expr: 'grin', armL: [150, 170], armR: [40, 20], squash: 0.04 * Math.sin(t * 10), blink: blink(t, 2)});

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
