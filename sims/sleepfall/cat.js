// The cat of sims/sleepfall: a small toon model with four poses. set(pose, face) is pure: same input, same cat.
import * as THREE from 'three';
import {at, ball, cyl, sign, solid} from '../loteria/world.js';

const FUR = '#f0913a', DARK = '#c9661a', CREAM = '#ffe9cf', INK = '#1d1b2e';

const paintFace = (c, w, h, mood = 'sleep', look = 0) => {
  c.clearRect(0, 0, w, h);
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = INK;
  const line = (pts, lw) => { c.lineWidth = lw; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
  const arc = (x, y, r, a, b, lw) => { c.lineWidth = lw; c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
  c.fillStyle = CREAM; c.beginPath(); c.ellipse(256, 300, 104, 74, 0, 0, 7); c.fill();
  for (const s of [-1, 1]) {
    const x = 256 + s * 98, y = 196;
    if (mood === 'sleep') arc(x, y - 16, 38, 0.25, Math.PI - 0.25, 15);
    else {
      const r = mood === 'shock' ? 62 : 48;
      c.fillStyle = mood === 'shock' ? '#ffffff' : '#d8f06a'; c.lineWidth = 12; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke();
      c.fillStyle = INK; c.beginPath(); c.ellipse(x + look * 16, y + (mood === 'shock' ? 0 : 6), mood === 'shock' ? 15 : 12, mood === 'shock' ? 17 : 34, 0, 0, 7); c.fill();
      if (mood === 'bored') { c.fillStyle = FUR; c.beginPath(); c.rect(x - r - 9, y - r - 9, r * 2 + 18, r + 5); c.fill(); line([[x - r - 4, y - 4], [x + r + 4, y - 4]], 15); }
    }
    for (const k of [-1, 0, 1]) line([[256 + s * 118, 300 + k * 18], [256 + s * 226, 292 + k * 40]], 7);
  }
  c.fillStyle = '#ff8fa0'; c.beginPath(); c.moveTo(234, 262); c.lineTo(278, 262); c.lineTo(256, 288); c.closePath(); c.fill(); c.lineWidth = 8; c.stroke();
  if (mood === 'shock') { c.fillStyle = '#7a1f2b'; c.lineWidth = 11; c.beginPath(); c.ellipse(256, 340, 30, 40, 0, 0, 7); c.fill(); c.stroke(); }
  else if (mood === 'bored') line([[222, 322], [290, 322]], 12);
  else { arc(236, 296, 20, 0.2, Math.PI - 0.2, 10); arc(276, 296, 20, 0.2, Math.PI - 0.2, 10); }
};

export function makeCat() {
  const g = new THREE.Group();
  const body = new THREE.Group(), head = new THREE.Group();
  body.add(solid(new THREE.SphereGeometry(0.34, 22, 16), FUR, 0.022));
  for (const z of [-0.16, 0, 0.16]) { const r = Math.sqrt(0.345 ** 2 - z * z); body.add(at(new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 6, 28, Math.PI * 0.8).rotateZ(Math.PI * 0.1), new THREE.MeshToonMaterial({color: DARK})), 0, 0, z)); }
  head.add(solid(new THREE.SphereGeometry(0.28, 24, 18).scale(1.08, 0.95, 0.9), FUR, 0.022));
  for (const s of [-1, 1]) {
    const ear = solid(new THREE.ConeGeometry(0.1, 0.2, 4).rotateY(Math.PI / 4), FUR, 0.02);
    ear.position.set(s * 0.17, 0.27, 0); ear.rotation.z = -s * 0.32;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 4).rotateY(Math.PI / 4), new THREE.MeshToonMaterial({color: '#ff9fae'}));
    inner.position.set(s * 0.165, 0.255, 0.055); inner.rotation.z = -s * 0.32;
    head.add(ear, inner);
  }
  const face = sign(0.6, 0.6, 512, 512, paintFace);
  face.mesh.material.transparent = true; face.mesh.position.set(0, -0.015, 0.275); face.mesh.renderOrder = 3;
  head.add(face.mesh);
  // a cycling helmet with a chin strap
  const helmet = new THREE.Group();
  helmet.add(solid(new THREE.SphereGeometry(0.31, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.46).scale(1.06, 0.92, 1), '#3f8fe0', 0.022));
  for (const x of [-0.13, 0, 0.13]) helmet.add(at(solid(new THREE.TorusGeometry(0.305, 0.026, 6, 20, Math.PI * 0.8).rotateZ(Math.PI * 0.1).rotateY(Math.PI / 2).scale(1, 0.92, 1), '#ffffff', 0), x * 0.9, 0.012 - Math.abs(x) * 0.16, 0));
  helmet.position.y = 0.06;
  const strap = at(new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.014, 6, 24, Math.PI).rotateZ(Math.PI), new THREE.MeshBasicMaterial({color: INK})), 0, 0.06, 0.05);
  strap.scale.set(1.08, 1.05, 1);
  head.add(helmet, strap);
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => {
    const l = new THREE.Group();
    l.add(at(cyl(0.06, 0.065, 0.34, FUR, 10, 0.018), 0, -0.17, 0), at(ball(0.082, CREAM, 2, 0.018), 0, -0.35, 0.02));
    g.add(l);
    return {l, x, z};
  });
  const tube = (pts) => solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, 0.052, 8), FUR, 0.018);
  const tails = {
    curl: tube([[-0.16, 0.12, -0.36], [-0.46, 0.1, -0.2], [-0.5, 0.09, 0.16], [-0.26, 0.09, 0.46], [0.0, 0.09, 0.54]]),
    fly: tube([[0, 0.05, -0.36], [0.03, 0.26, -0.56], [-0.05, 0.5, -0.6], [0.05, 0.74, -0.62]]),
    sit: tube([[0.1, 0.1, -0.24], [0.42, 0.07, -0.16], [0.52, 0.07, 0.12], [0.34, 0.07, 0.34]]),
  };
  g.add(body, head, ...Object.values(tails));
  let last = '';
  const set = (pose, mood, {look = 0, wear = 0, breathe = 0} = {}) => {
    const k = `${mood}|${Math.round(look * 5)}`;
    if (k !== last) { last = k; face.repaint(mood, Math.round(look * 5) / 5); }
    for (const [n, t] of Object.entries(tails)) t.visible = n === pose;
    helmet.visible = strap.visible = wear > 0;
    helmet.position.y = 0.06 + (1 - Math.min(1, wear)) * 1.5; strap.visible = wear >= 1;
    legs.forEach(({l, x, z}) => {
      l.visible = pose !== 'curl';
      if (pose === 'fly') { l.position.set(x * 0.22, -0.06, z * 0.26); l.rotation.set(-z * 0.75, 0, x * 0.95); }
      else { l.position.set(x * 0.12, 0.38, z > 0 ? 0.24 : -0.02); l.rotation.set(z > 0 ? -0.1 : 0.5, 0, x * (z > 0 ? 0.02 : 0.55)); if (z < 0) l.visible = false; }
    });
    if (pose === 'curl') { body.position.set(0, 0.2, 0); body.scale.set(1.25, 0.62 + breathe * 0.04, 1.3); body.rotation.set(0, 0.3, 0); head.position.set(0.16, 0.27, 0.36); head.rotation.set(0.12, 0.1, -0.16); }
    else if (pose === 'fly') { body.position.set(0, 0, 0); body.scale.set(0.95, 0.85, 1.2); body.rotation.set(0, 0, 0); head.position.set(0, 0.2, 0.42); head.rotation.set(0, 0, 0); }
    else { body.position.set(0, 0.36, -0.02); body.scale.set(0.92, 1.12, 0.92); body.rotation.set(-0.1, 0, 0); head.position.set(0, 0.86, 0.1); head.rotation.set(0, 0, 0); }
  };
  set('curl', 'sleep');
  return {g, head, set};
}
