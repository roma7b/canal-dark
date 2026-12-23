// Puts the Gabriel MP drawing (gabriel-mp.mjs, SVG strings) on a canvas or on a three.js billboard, synchronously, so a
// sim's render(t) stays pure and frame-accurate. Knows only the few SVG tags the engine writes: g, path, ellipse, clipPath.
import Gabriel from './gabriel-mp.mjs';

const TAG = /<(\/?)(g|path|ellipse|clipPath)([^>]*?)(\/?)>/g, ATTR = /([\w-]+)="([^"]*)"/g;
const paths = new Map(), path2d = (d) => { let p = paths.get(d); if (!p) { if (paths.size > 4000) paths.clear(); paths.set(d, (p = new Path2D(d))); } return p; };
const transform = (c, s) => {
  for (const [, f, a] of s.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const v = a.trim().split(/[\s,]+/).map(Number);
    if (f === 'translate') c.translate(v[0], v[1] || 0); else if (f === 'rotate') c.rotate((v[0] * Math.PI) / 180); else if (f === 'scale') c.scale(v[0], v[1] ?? v[0]);
  }
};
/** Paints an SVG fragment made by the engine. The caller sets the starting transform. */
export function paint(c, svg) {
  const clips = {};
  let clipId = null;
  for (const [, close, tag, attrs, self] of svg.matchAll(TAG)) {
    if (tag === 'clipPath') { clipId = close ? null : attrs.match(/id="([^"]*)"/)[1]; continue; }
    if (tag === 'g' && close) { c.restore(); continue; }
    const a = Object.fromEntries([...attrs.matchAll(ATTR)].map(([, k, v]) => [k, v]));
    if (clipId) { clips[clipId] = path2d(a.d); continue; }
    if (tag === 'g') {
      c.save();
      if (a['stroke-linecap']) { c.lineCap = a['stroke-linecap']; c.lineJoin = a['stroke-linejoin'] || 'round'; }
      if (a.transform) transform(c, a.transform);
      if (a.opacity) c.globalAlpha *= Number(a.opacity);
      if (a['clip-path']) c.clip(clips[a['clip-path'].slice(5, -1)]);
      if (self) c.restore();
      continue;
    }
    let p;
    if (tag === 'path') p = path2d(a.d); else { p = new Path2D(); p.ellipse(+a.cx, +a.cy, Math.abs(+a.rx), Math.abs(+a.ry), 0, 0, Math.PI * 2); }
    if (a.fill && a.fill !== 'none') { c.fillStyle = a.fill; c.fill(p); }
    if (a.stroke && a.stroke !== 'none' && +a['stroke-width']) { c.strokeStyle = a.stroke; c.lineWidth = +a['stroke-width']; c.stroke(p); }
  }
}

const VB = {x: -330, y: -250, w: 660, h: 726}; // soles at y = 466 in the engine's units
/** Units of the engine per world unit of the billboard: a point (ux, uy) of the drawing sits at (ux * UNIT, (466 - uy) * UNIT). */
export const UNIT = 2 / (466 - VB.y);
export const createGabriel = (THREE, res = 1.5) => createFigure(THREE, Gabriel, res);
/** Billboard with the same interface as franklin/stick.js: {mesh, draw(state)}. Feet on y = 0, 2 units tall. engine: any drawing
 *  with Gabriel's API (his dad, ...). extra: SVG drawn on top, under: SVG drawn behind him. */
export function createFigure(THREE, engine, res = 1.5) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(VB.w * res); cv.height = Math.round(VB.h * res);
  const c = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const k = 2 / (466 - VB.y), geo = new THREE.PlaneGeometry(VB.w * k, VB.h * k);
  geo.translate(0, (VB.h * k) / 2 - (VB.y + VB.h - 466) * k, 0);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, toneMapped: false}));
  let last = '';
  const draw = (state = {}, extra = '', under = '') => {
    const svg = under + engine.draw(state) + extra;
    if (svg === last) return;
    last = svg;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(res, 0, 0, res, -VB.x * res, -VB.y * res);
    paint(c, svg); tex.needsUpdate = true;
  };
  return {mesh, draw};
}
