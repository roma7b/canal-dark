import * as THREE from 'three';
import Gabriel from '../../personagem/gabriel/gabriel-mp.mjs';
import {clamp01, lerp, smooth} from '../kit/util.js';
import {at, box, cyl, solid} from '../loteria/world.js';

// Shared pieces of the Gabriel MP episodes: his car, his speaking mouth, small mesh helpers.
// The car's nose is +x and the camera is on +z; mirror the canvas (scaleX(-1)) so he sits on the left, as in a US car.

export const DARK = '#1d2233';
const side = {side: THREE.DoubleSide};
export const basic = (color, op = 1, o = {}) => new THREE.MeshBasicMaterial({color, transparent: op < 1, opacity: op, depthWrite: op >= 1, toneMapped: false, ...o});
export const plane = (w, h, mat) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
export const lambert = (color) => new THREE.MeshLambertMaterial({color});
export const casts = (g) => { g.traverse((m) => { if (m.isMesh && m.material.isMeshToonMaterial) { m.castShadow = true; m.receiveShadow = true; } }); return g; };
export const pathOf = (P, pts) => { pts.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y))); P.closePath(); return P; };
export const WIN = [[-0.68, 0.98], [0.94, 0.98], [0.58, 1.92], [-0.68, 1.92]], WIN2 = [[-1.9, 0.98], [-0.86, 0.98], [-0.86, 1.92], [-1.7, 1.92]];
export const rim = (pts, k) => { const c = [0, 0]; pts.forEach((p) => { c[0] += p[0] / pts.length; c[1] += p[1] / pts.length; }); const s = pathOf(new THREE.Shape(), pts); s.holes.push(pathOf(new THREE.Path(), pts.map(([x, y]) => [x + Math.sign(c[0] - x) * k, y + Math.sign(c[1] - y) * k]))); return new THREE.ShapeGeometry(s); };
export const pane = (pts, color, op, order = 10) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(pathOf(new THREE.Shape(), pts)), basic(color, op, side)); m.renderOrder = order; return m; };

/** The car from the sinking-car episodes. wheel: where the steering wheel sits, [x, y]. crash: crumpled nose. */
export function makeCar({color = '#e2412e', shade = '#b83224', seamC = '#7d1d13', wheel = [0.36, 1.12], crash = false} = {}) {
  const NOSE = crash ? [[2.06, 0.2], [2.2, 0.42], [1.98, 0.58], [2.16, 0.8], [1.96, 1.04], [1.7, 0.95], [1.5, 1.08]] : [[2.7, 0.2], [2.75, 0.7], [2.5, 0.95]];
  const g = new THREE.Group();
  const sideShape = () => { const s = pathOf(new THREE.Shape(), [[-2.6, 0.2], ...NOSE, [1.14, 1.0], [0.74, 2.06], [-1.86, 2.06], [-2.3, 1.05], [-2.6, 0.95]]); s.holes.push(pathOf(new THREE.Path(), WIN), pathOf(new THREE.Path(), WIN2)); return s; };
  for (const z of [0.62, -0.7]) { const e = new THREE.ExtrudeGeometry(sideShape(), {depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2}); g.add(at(solid(e, z > 0 ? color : shade, 0.022), 0, 0, z)); }
  g.add(at(box(2.66, 0.1, 1.5, color, 0.022), -0.57, 2.1, 0), at(box(crash ? 4.6 : 5, 0.08, 1.3, '#2b3146', 0), crash ? -0.25 : 0, 0.26, 0));
  if (crash) { const h1 = at(box(0.72, 0.09, 1.34, color, 0.02), 1.42, 1.16, 0), h2 = at(box(0.6, 0.09, 1.3, color, 0.02), 1.88, 1.2, 0); h1.rotation.z = 0.42; h2.rotation.z = -0.5; g.add(h1, h2, at(box(0.12, 0.6, 1.2, shade, 0.015), 2.02, 0.55, 0)); }
  else g.add(at(box(1.6, 0.12, 1.3, color, 0.02), 1.9, 0.93, 0), at(box(0.1, 0.75, 1.3, shade, 0.015), 2.68, 0.55, 0));
  for (const w of [WIN, WIN2]) g.add(at(new THREE.Mesh(rim(w, 0.045), basic(DARK)), 0, 0, 0.725));
  const seam = (x, y, w, h) => g.add(at(plane(w, h, basic(seamC)), x, y, 0.724));
  seam(-0.77, 1.14, 0.018, 1.72); seam(1.08, 0.66, 0.02, 0.75); seam(0.17, 0.3, 1.82, 0.02);
  const handles = [-0.5, -1.7].map((x) => at(box(0.27, 0.07, 0.06, '#e9edf5', 0.014), x, 0.84, 0.76)); g.add(...handles);
  g.add(at(box(0.12, 0.17, 1.2, '#fff4c4', 0.014), crash ? 2.12 : 2.72, 0.74, 0), at(box(0.06, 0.2, 1.2, '#8e1d14', 0.014), -2.62, 0.76, 0));
  for (const x of [1.72, -1.72]) { const w = cyl(0.4, 0.4, 0.2, DARK, 28, 0.02); w.rotation.x = Math.PI / 2; g.add(at(w, x, 0.28, 0.7)); const r = cyl(0.22, 0.22, 0.03, '#e9edf5', 18, 0.01); r.rotation.x = Math.PI / 2; g.add(at(r, x, 0.28, 0.81)); }
  g.add(at(box(0.24, 0.85, 0.7, '#39415c', 0.018), -0.5, 1.0, -0.12), at(box(0.17, 0.26, 0.4, '#48506a', 0.016), -0.5, 1.6, -0.12), at(box(0.9, 0.3, 1.1, '#39415c', 0.018), -1.45, 0.75, -0.05), at(box(0.2, 0.75, 1.1, '#39415c', 0.018), -1.95, 1.05, -0.05), at(box(0.34, 0.16, 1.2, '#2b3146', 0.012), 0.86, 1.02, 0));
  const sw = solid(new THREE.TorusGeometry(0.2, 0.026, 10, 36), DARK, 0.008); sw.rotation.set(0, 1.15, 0); g.add(at(sw, wheel[0], wheel[1], 0.24));
  const glare = (x0) => [[x0, 0.1], [x0 + 0.15, 0.04]].map(([x, w]) => at(pane([[x, 1.03], [x + w, 1.03], [x + w - 0.2, 1.87], [x - 0.2, 1.87]], '#ffffff', 0.2), 0, 0, 0.705));
  g.add(at(pane(WIN, '#bfe6fb', 0.12), 0, 0, 0.7), ...glare(0.52), at(pane(WIN2, '#bfe6fb', 0.26), 0, 0, 0.7), ...glare(-1.2));
  casts(g);
  return {g, handles, sw};
}

/** Expression between two named poses. */
export const ex = (a, b = a, k = 0) => Gabriel.expression(a, b, k);
/** talk(t, expression): the jaw follows the voice while a word is being said. mouth: boca.json from scripts/mouth.py. */
export const talker = (mouth, duration) => {
  const track = (list, t) => { const f = clamp01(t / duration) * duration * mouth.fps, i = Math.floor(f); return lerp(list[i] || 0, list[i + 1] || 0, f - i); };
  return (t, e) => { const on = track(mouth.speaking, t) * smooth(t / 0.12), m = track(mouth.open, t); return {...e, jaw: lerp(e.jaw, 2 + 23 * m, on), width: lerp(e.width, lerp(18, 25, m), on * 0.8), whisk: 2.5 * m * on}; };
};
