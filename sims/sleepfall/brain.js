// The brain on duty: a 2D character in the same ink style as franklin/stick.js. draw(state) is pure.
import * as THREE from 'three';

const INK = '#1d1b2e', W = 640, H = 640, PINK = '#ff9db4', SHADE = '#e87796';
const rad = (d) => (d * Math.PI) / 180;

export function createBrain() {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const geo = new THREE.PlaneGeometry(2, 2); geo.translate(0, 0.94, 0);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: tex, transparent: true, alphaTest: 0.4, toneMapped: false}));
  const line = (pts, w, col = INK) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
  const oval = (x, y, a, b, fill, lw) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); } };
  const LUMPS = [[204, 300, 92], [250, 218, 84], [340, 196, 86], [424, 232, 84], [456, 318, 84], [402, 382, 84], [300, 398, 92], [222, 366, 80]];
  const arm = (s, a1, a2, mug) => {
    const S = [320 + s * 150, 370], E = [S[0] + s * 84 * Math.sin(rad(a1)), S[1] + 84 * Math.cos(rad(a1))], P = [E[0] + s * 84 * Math.sin(rad(a2)), E[1] + 84 * Math.cos(rad(a2))];
    line([S, E, P], 15);
    if (mug) { c.fillStyle = '#ffffff'; c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.arc(P[0] + s * 38, P[1] - 14, 18, 0, 7); c.stroke(); c.beginPath(); c.roundRect(P[0] - 32, P[1] - 48, 64, 72, 10); c.fill(); c.stroke(); }
    oval(P[0], P[1], 19, 19, '#ffffff', 9);
  };
  let last = '';
  const draw = (s) => {
    const k = JSON.stringify(s);
    if (k === last) return;
    last = k;
    c.clearRect(0, 0, W, H);
    for (const sd of [-1, 1]) { line([[320 + sd * 46, 450], [320 + sd * 52, 592]], 15); line([[320 + sd * 52, 592], [320 + sd * 86, 596]], 18); }
    arm(-1, ...(s.armL || [20, 30]), s.mug); arm(1, ...(s.armR || [20, 30]));
    LUMPS.forEach(([x, y, r]) => oval(x, y, r + 7, r + 7, INK));
    oval(328, 300, 150, 128, INK);
    LUMPS.forEach(([x, y, r]) => oval(x, y, r - 6, r - 6, PINK));
    oval(328, 300, 140, 118, PINK);
    c.strokeStyle = SHADE; c.lineWidth = 13; c.lineCap = 'round';
    for (const [x, y, r, a, b] of [[250, 214, 50, 2.6, 5.4], [344, 190, 48, 3.4, 6.2], [424, 236, 46, 4.2, 7.0], [192, 306, 44, 1.6, 4.4], [462, 330, 40, 5.4, 8.1], [330, 214, 34, 0.3, 2.4], [250, 398, 40, 1.0, 3.0], [396, 400, 40, 0.2, 2.2]]) { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); }
    const e = s.expr || 'neutral', lx = (s.lookX || 0) * 12, ly = (s.lookY || 0) * 12;
    for (const sd of [-1, 1]) {
      const x = 326 + sd * 58, y = 296;
      if (e === 'sleepy') { oval(x, y, 38, 40, '#ffffff', 9); oval(x + lx, y + 16, 12, 13, INK); c.save(); c.beginPath(); c.ellipse(x, y, 43, 45, 0, 0, 7); c.clip(); c.fillStyle = SHADE; c.fillRect(x - 50, y - 50, 100, 50 + 26 * (s.lid ?? 0.5)); c.restore(); line([[x - 41, y + 26 * (s.lid ?? 0.5)], [x + 41, y + 26 * (s.lid ?? 0.5)]], 10); }
      else { const big = e === 'shock' ? 1.22 : 1; oval(x, y, 38 * big, 42 * big, '#ffffff', 9); oval(x + lx, y + ly, e === 'shock' ? 9 : 14, e === 'shock' ? 10 : 16, INK); }
      const by = 236 - (e === 'shock' ? 26 : 0), t = {shock: -6, shrug: -12, angry: 14, sleepy: 4}[e] ?? 0;
      line([[x - sd * 28, by + t], [x + sd * 32, by - t * 0.4]], 13);
    }
    if (e === 'shock') oval(326, 376, 24, 32, '#7a1f2b', 10);
    else if (e === 'angry') { c.fillStyle = '#ffffff'; c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.roundRect(284, 358, 84, 30, 10); c.fill(); c.stroke(); for (const x of [305, 326, 347]) line([[x, 360], [x, 386]], 6); }
    else if (e === 'shrug') line([[296, 376], [312, 366], [340, 374], [356, 364]], 10);
    else { c.strokeStyle = INK; c.lineWidth = 10; c.beginPath(); c.arc(326, 356, 24, 0.3, Math.PI - 0.3); c.stroke(); }
    tex.needsUpdate = true;
  };
  return {mesh, draw};
}
