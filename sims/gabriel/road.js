import * as THREE from 'three';
import {at, box, cyl, solid} from '../loteria/world.js';
import {basic, casts, plane} from './kit.js';

// Road vehicles seen from any side (the car in kit.js only works from its side). Nose at +z, +x is the driver's left.

export const COL = {red: ['#e2412e', '#b83224'], blue: ['#3c7be0', '#2b5cb0'], amber: ['#f6b73c', '#c98d1c'], teal: ['#2fa79b', '#207a72']};
const DS = {side: THREE.DoubleSide};
export const rod = (p, q, r, color) => { const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), m = cyl(r, r, a.distanceTo(b), color, 8, 0.016); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return m; };
const wheel = (g, x, z, r) => { const w = cyl(r, r, 0.26, '#1d2233', 24, 0.018); w.rotation.z = Math.PI / 2; g.add(at(w, x, r - 0.02, z)); const h = cyl(r * 0.52, r * 0.52, 0.03, '#e9edf5', 16, 0.008); h.rotation.z = Math.PI / 2; g.add(at(h, x + Math.sign(x) * 0.14, r - 0.02, z)); };

/** A sedan with a cabin you can look into. rear: the parts to hide when somebody looks out through the back window. */
export function sedan(name) {
  const [c, d] = COL[name], g = new THREE.Group(), body = new THREE.Group(), rear = new THREE.Group(); g.add(body); body.add(rear);
  body.add(at(box(1.72, 0.56, 3.86, c, 0.026), 0, 0.56, 0), at(box(1.6, 0.14, 1.16, c, 0.022), 0, 0.88, 1.28), at(box(1.6, 0.14, 0.72, c, 0.022), 0, 0.88, -1.52));
  for (const s of [-1, 1]) {
    body.add(at(box(0.12, 0.16, 2.0, c, 0.022), s * 0.8, 0.88, -0.2), at(box(0.34, 0.2, 0.08, '#fff4c4', 0.018), s * 0.6, 0.68, 1.94), at(box(0.32, 0.18, 0.08, '#ff4a36', 0.018), s * 0.62, 0.7, -1.94));
    body.add(rod([s * 0.76, 0.94, 0.84], [s * 0.64, 1.98, 0.42], 0.045, c), rod([s * 0.76, 0.94, -1.24], [s * 0.64, 1.98, -0.94], 0.05, c), rod([s * 0.78, 0.94, -0.42], [s * 0.66, 1.98, -0.36], 0.04, c));
    body.add(at(box(0.04, 0.05, 0.24, '#f2f5fa', 0.012), s * 0.88, 0.78, -0.24), at(box(0.04, 0.05, 0.24, '#f2f5fa', 0.012), s * 0.88, 0.78, -1.0), at(box(0.012, 0.52, 0.02, d, 0), s * 0.862, 0.58, -0.42), at(box(0.012, 0.52, 0.02, d, 0), s * 0.862, 0.58, 0.62), at(box(0.012, 0.03, 3.3, d, 0), s * 0.862, 0.44, 0));
  }
  body.add(at(box(1.76, 0.2, 0.14, '#e3e7ef', 0.02), 0, 0.36, 1.95), at(box(1.76, 0.2, 0.14, '#e3e7ef', 0.02), 0, 0.36, -1.95), at(box(0.66, 0.16, 0.05, '#1d2233', 0), 0, 0.66, 1.95), at(box(0.46, 0.2, 0.04, '#ffffff', 0.012), 0, 0.4, 2.03));
  body.add(at(box(1.46, 0.1, 1.9, '#2b3146', 0), 0, 0.86, -0.2), at(box(1.46, 0.16, 0.2, '#2b3146', 0.012), 0, 0.98, 0.62));
  for (const x of [-0.36, 0.36]) body.add(at(box(0.5, 0.66, 0.14, '#39415c', 0.016), x, 1.2, -0.42));
  const sw = solid(new THREE.TorusGeometry(0.19, 0.026, 8, 28), '#1d2233', 0.008); sw.rotation.x = -0.35; body.add(at(sw, 0.36, 0.96, 0.5));
  const roof = at(box(1.46, 0.1, 1.52, c, 0.024), 0, 2.02, -0.26); body.add(roof);
  const back = plane(1.36, 1.02, basic('#2b3146', 1, DS)); back.rotation.x = 0.27; rear.add(at(back, 0, 1.45, -1.06));
  const glassB = plane(1.12, 0.62, basic('#a9d4ee', 1)); glassB.rotation.set(0.27, Math.PI, 0); rear.add(at(glassB, 0, 1.5, -1.12));
  const front = plane(1.3, 1.02, basic('#bfe6fb', 0.16, DS)); front.rotation.x = -0.38; front.renderOrder = 10; body.add(at(front, 0, 1.45, 0.66));
  for (const x of [-0.8, 0.8]) for (const z of [1.2, -1.2]) wheel(g, x, z, 0.36);
  casts(g);
  return {g, body, rear, roof, front};
}

/** A pickup with a bed and a grille that looks like teeth. */
export function pickup(name) {
  const [c, d] = COL[name], g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  body.add(at(box(2.0, 0.74, 5.1, c, 0.03), 0, 0.98, 0), at(box(1.86, 0.2, 1.4, c, 0.026), 0, 1.42, 1.72), at(box(1.7, 0.1, 1.9, '#2b3146', 0), 0, 1.36, -1.5));
  for (const s of [-1, 1]) {
    body.add(at(box(0.14, 0.4, 2.1, c, 0.026), s * 0.92, 1.5, -1.46), at(cyl(0.17, 0.17, 0.1, '#fff4c4', 20, 0.02), s * 0.74, 1.18, 2.56), at(box(0.2, 0.3, 0.08, '#ff4a36', 0.018), s * 0.86, 1.14, -2.56));
    body.children.at(-2).rotation.x = Math.PI / 2;
    body.add(rod([s * 0.9, 1.5, 1.02], [s * 0.76, 2.52, 0.62], 0.055, c), rod([s * 0.9, 1.4, -0.42], [s * 0.76, 2.52, -0.36], 0.055, c), at(box(0.05, 0.06, 0.26, '#f2f5fa', 0.012), s * 1.02, 1.22, 0.02), at(box(0.012, 0.66, 0.02, d, 0), s * 1.002, 1.0, -0.42), at(box(0.012, 0.66, 0.02, d, 0), s * 1.002, 1.0, 0.98));
  }
  body.add(at(box(0.14, 0.4, 0.14, c, 0.02), 0, 1.5, -2.48), at(box(2.0, 0.4, 0.1, c, 0.026), 0, 1.5, -2.5), at(box(1.72, 0.12, 1.16, c, 0.026), 0, 2.56, 0.12));
  body.add(at(box(2.12, 0.26, 0.2, '#e3e7ef', 0.024), 0, 0.62, 2.6), at(box(1.16, 0.44, 0.06, '#1d2233', 0.02), 0, 1.06, 2.56)); for (let i = -2; i <= 2; i++) body.add(at(box(0.15, 0.34, 0.05, '#f4f6fb', 0.012), i * 0.21, 1.06, 2.6));
  const inner = plane(1.6, 1.1, basic('#2b3146', 1, DS)); body.add(at(inner, 0, 1.95, -0.36));
  const front = plane(1.54, 1.02, basic('#bfe6fb', 0.16, DS)); front.rotation.x = -0.36; front.renderOrder = 10; body.add(at(front, 0, 2.0, 0.84));
  const sw = solid(new THREE.TorusGeometry(0.2, 0.028, 8, 28), '#1d2233', 0.008); sw.rotation.x = -0.35; body.add(at(sw, 0.42, 1.52, 0.68));
  for (const x of [-0.92, 0.92]) for (const z of [1.6, -1.55]) wheel(g, x, z, 0.5);
  casts(g);
  return {g, body};
}
