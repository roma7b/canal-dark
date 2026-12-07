// Trenton set (December 1776): a snowy Pennsylvania bank with a camp fire and a field table, the Delaware with drifting ice floes and long
// Durham boats, a snowy road with pines, Trenton's street of Georgian houses, and a gilded frame on the bank for the painting. Our own
// sky dome (night / grey dawn / day by the story mood) replaces the downtown town, and falling snow is a points cloud around the camera.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {lookToon} from '../../engine/look/look';
import {drawPlaque, INK} from '../../engine/look/draw';
import {useMats, type Mats} from '../../engine/kits/grocery/store';
import {ThingsView} from '../../engine/kits/downtown/street';
import {pop} from '../../engine/core/clock';
import {RZ, WATER, SEAT, FIRE, TABLE, TOWN_X, HOUSE_Z, FRAME, FRAME_W, FRAME_H, FRAME_Y, type Stage, type Boat} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};

const FONT = '"Archivo Black", Impact, sans-serif';
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
// browns and greys bypass lookColor (it lifts and saturates browns to orange): set raw
const tone = (hex: string, o: THREE.MeshToonMaterialParameters = {}, gloss = 0) => { const m = lookToon(o, gloss); m.color.set(hex); return m; };
const R = (s: number) => () => ((s = (s * 16807 + 11) % 2147483647) / 2147483647);
type V3 = [number, number, number];

// ---------- painted textures ----------
const drawSky = (stops: [number, string][]) => canvasTex(16, 512, (g) => { const v = g.createLinearGradient(0, 0, 0, 512); stops.forEach(([o, c]) => v.addColorStop(o, c)); g.fillStyle = v; g.fillRect(0, 0, 16, 512); });
const SKIES = {
  night: [[0, '#070b22'], [0.45, '#141c44'], [0.78, '#2c3866'], [0.9, '#46507a'], [1, '#2a3050']] as [number, string][],
  dawn: [[0, '#2c3a68'], [0.45, '#5a6a96'], [0.74, '#a6aec8'], [0.86, '#e2c6b8'], [1, '#c8b8b8']] as [number, string][],
  day: [[0, '#2f6fd0'], [0.42, '#6aa2e4'], [0.72, '#b4d4f2'], [0.88, '#e4eef6'], [1, '#d8e2ec']] as [number, string][],
};
const drawDisc = () => canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,0.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const drawPuff = (rgb: string, a: number) => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(0.6, `rgba(${rgb},${a * 0.7})`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
/** the field map on Washington's table: Pennsylvania, the river, New Jersey, a star on Trenton, a dashed crossing arrow */
const drawMap = () => canvasTex(512, 360, (g) => {
  g.fillStyle = '#efe2c0'; g.fillRect(0, 0, 512, 360); g.strokeStyle = '#8a6a3a'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 348);
  g.fillStyle = '#6a9ac0'; g.beginPath(); g.moveTo(210, 0); g.bezierCurveTo(250, 90, 190, 180, 260, 250); g.bezierCurveTo(300, 290, 330, 330, 340, 360); g.lineTo(390, 360); g.bezierCurveTo(370, 320, 340, 280, 300, 240); g.bezierCurveTo(240, 170, 300, 90, 262, 0); g.closePath(); g.fill();
  g.fillStyle = INK; g.font = `900 34px ${FONT}`; g.textAlign = 'center'; g.fillText('PA', 100, 120); g.fillText('N.J.', 410, 110);
  g.save(); g.translate(250, 170); g.rotate(1.25); g.font = `900 22px ${FONT}`; g.fillStyle = '#1e3a5a'; g.fillText('DELAWARE', 0, 0); g.restore();
  g.fillStyle = '#b2391f'; const star = (x: number, y: number, r: number) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  star(400, 280, 22); g.fillStyle = INK; g.font = `900 30px ${FONT}`; g.fillText('TRENTON', 400, 330);
  g.strokeStyle = '#b2391f'; g.lineWidth = 8; g.setLineDash([18, 12]); g.beginPath(); g.moveTo(150, 90); g.quadraticCurveTo(300, 60, 380, 250); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#b2391f'; g.beginPath(); g.moveTo(392, 272); g.lineTo(362, 236); g.lineTo(396, 238); g.closePath(); g.fill();
});
/** a Georgian house front (canvas metres -> pixels): 2 storeys, 5 bays, shutters, a central door under a fanlight, snow on the sills */
const PX = 64;
const drawHouse = (W: number, H: number, wall: string, trim: string, shut: string, brick: boolean, seed: number) => canvasTex(Math.round(W * PX), Math.round(H * PX), (g) => {
  const w = Math.round(W * PX), h = Math.round(H * PX), rnd = R(seed);
  g.fillStyle = wall; g.fillRect(0, 0, w, h);
  if (brick) { g.fillStyle = 'rgba(255,255,255,0.10)'; for (let y = 0, r = 0; y < h; y += 7, r++) for (let x = -(r % 2) * 9; x < w; x += 18) g.fillRect(x + 1, y + 1, 16, 5); }
  else { g.strokeStyle = 'rgba(36,23,38,0.18)'; g.lineWidth = 2; for (let y = 8; y < h; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
  g.fillStyle = trim; g.fillRect(0, h - 0.35 * PX, w, 0.35 * PX); g.fillRect(0, 0, w, 0.18 * PX);
  const bay = W / 5, win = (cx: number, y: number, ww: number, hh: number) => { const x = (cx - ww / 2) * PX, yy = h - (y + hh) * PX;
    g.fillStyle = shut; g.fillRect(x - ww * 0.42 * PX, yy, ww * 0.38 * PX, hh * PX); g.fillRect(x + ww * 1.04 * PX, yy, ww * 0.38 * PX, hh * PX);
    g.fillStyle = trim; g.fillRect(x - 4, yy - 4, ww * PX + 8, hh * PX + 8);
    const lit = rnd() < 0.45, gr = g.createLinearGradient(x, yy, x, yy + hh * PX); gr.addColorStop(0, lit ? '#ffd890' : '#3a4a6a'); gr.addColorStop(1, lit ? '#f0a050' : '#1e283c'); g.fillStyle = gr; g.fillRect(x, yy, ww * PX, hh * PX);
    g.strokeStyle = trim; g.lineWidth = 3; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(x + ww * PX * i / 3, yy); g.lineTo(x + ww * PX * i / 3, yy + hh * PX); g.stroke(); }
    g.beginPath(); g.moveTo(x, yy + hh * PX / 2); g.lineTo(x + ww * PX, yy + hh * PX / 2); g.stroke();
    g.fillStyle = '#f4f8ff'; g.fillRect(x - 6, yy + hh * PX, ww * PX + 12, 6);
    g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(x - 4, yy - 4, ww * PX + 8, hh * PX + 8); };
  for (let i = 0; i < 5; i++) win(bay * (i + 0.5), H * 0.56, 0.62, 1.05);
  for (const i of [0, 1, 3, 4]) win(bay * (i + 0.5), 0.75, 0.62, 1.1);
  const dx = (W / 2 - 0.5) * PX, dy = h - 2.15 * PX; g.fillStyle = trim; g.fillRect(dx - 8, dy - 0.45 * PX, 1.0 * PX + 16, 2.15 * PX + 0.45 * PX);
  g.fillStyle = '#3a5a7a'; g.beginPath(); g.arc(W / 2 * PX, dy, 0.42 * PX, Math.PI, 0); g.fill(); g.fillStyle = '#5a2a22'; g.fillRect(dx, dy, 1.0 * PX, 2.15 * PX);
  g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(dx, dy, 1.0 * PX, 2.15 * PX); g.fillStyle = '#e0b84a'; g.beginPath(); g.arc(dx + 0.82 * PX, dy + 1.1 * PX, 4, 0, 7); g.fill();
  g.fillStyle = '#2a7a3a'; g.beginPath(); g.arc(W / 2 * PX, dy + 0.55 * PX, 0.2 * PX, 0, 7); g.fill(); g.strokeStyle = '#c8432a'; g.lineWidth = 5; g.stroke();   // Christmas wreath
});
/** the flag in the painting: thirteen stripes and a ring of thirteen stars */
const drawFlag = () => canvasTex(380, 200, (g) => {
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f6f2ea' : '#c8302a'; g.fillRect(0, i * 200 / 13, 380, 200 / 13 + 1); }
  g.fillStyle = '#26346a'; g.fillRect(0, 0, 160, 108);
  g.fillStyle = '#f6f2ea'; for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2, x = 80 + Math.cos(a) * 34, y = 54 + Math.sin(a) * 34; g.beginPath();
    for (let k = 0; k < 10; k++) { const b = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 3.2 : 7.5; g.lineTo(x + Math.cos(b) * rr, y + Math.sin(b) * rr); } g.closePath(); g.fill(); }
});
/** a bare winter tree (two crossed alpha cards) */
const drawTree = (seed: number) => canvasTex(256, 384, (g) => { const rnd = R(seed); g.strokeStyle = '#2e2430'; g.lineCap = 'round';
  const br = (x: number, y: number, a: number, l: number, w: number, d: number) => { if (d > 6 || l < 6) return; const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l;
    g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke(); const n = d < 2 ? 2 : 2 + (rnd() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) br(x1, y1, a + (rnd() - 0.5) * 1.2 + (i - (n - 1) / 2) * 0.45, l * (0.68 + rnd() * 0.12), w * 0.66, d + 1); };
  br(128, 384, -Math.PI / 2, 120, 16, 0); });

type Extra = Record<'snow' | 'snowD' | 'water' | 'bankRim' | 'hull' | 'hullTop' | 'deck' | 'oar' | 'pine' | 'pineD' | 'trunk' | 'log' | 'flame' | 'flameY' | 'glow' |
  'lantern' | 'iron' | 'bronze' | 'wood' | 'woodD' | 'map' | 'roof' | 'chimney' | 'stone' | 'gold' | 'goldD' | 'canvasBack' | 'flag' | 'mug' | 'foam' | 'candle' |
  'smoke' | 'ice' | 'flake' | 'skyNight' | 'skyDawn' | 'skyDay' | 'tree0' | 'tree1', THREE.Material>;
const HOUSES: {x: number; w: number; h: number; wall: string; trim: string; shut: string; brick: boolean}[] = [
  {x: TOWN_X - 9.4, w: 6.2, h: 5.6, wall: '#c8a07a', trim: '#f2ece0', shut: '#2f5a5a', brick: false},
  {x: TOWN_X - 3.1, w: 6.0, h: 6.0, wall: '#a8503e', trim: '#f2ece0', shut: '#2a3a2a', brick: true},
  {x: TOWN_X + 3.1, w: 6.0, h: 5.8, wall: '#9aa6b4', trim: '#f2ece0', shut: '#7a2f22', brick: false},
  {x: TOWN_X + 9.4, w: 6.2, h: 6.0, wall: '#b8644a', trim: '#f2ece0', shut: '#2f4a6a', brick: true},
];
export const useSetData = () => {
  const m = useMats();
  return useMemo(() => {
    const add = (map: THREE.Texture, o = 1) => new THREE.MeshBasicMaterial({map, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false});
    const card = (map: THREE.Texture) => new THREE.MeshBasicMaterial({map, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide});
    const sky = (st: [number, string][]) => new THREE.MeshBasicMaterial({map: drawSky(st), side: THREE.BackSide, fog: false, depthWrite: false});
    const x: Extra = {
      snow: tone('#eef2f8'), snowD: tone('#d8e0ec'), water: tone('#24405c', {}, 1), bankRim: tone('#4a4656'),
      hull: tone('#3a2a24'), hullTop: tone('#7a5a3e'), deck: tone('#5a4232'), oar: tone('#c8a878'),
      pine: tone('#2a4a3a'), pineD: tone('#1e3a2e'), trunk: tone('#4a3428'), log: tone('#5a3a28'),
      flame: new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 0.9, 0.3), fog: false}), flameY: new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 1.9, 0.8), fog: false}),
      glow: add(drawPuff('255,170,90', 0.9), 0.7), lantern: new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 1.6, 0.8), fog: false}),
      iron: tone('#2e2c34'), bronze: tone('#8a6a3a', {}, 1), wood: tone('#7a5a3e'), woodD: tone('#4a3626'), map: lookToon({map: drawMap(), emissive: '#2a2418'}),
      roof: tone('#4a3a3a'), chimney: tone('#7a3a2e'), stone: tone('#b8b0a8'), gold: lookToon({color: '#e0b44a'}, 1.5), goldD: tone('#a87a2a', {}, 1), canvasBack: tone('#2a2420'),
      flag: new THREE.MeshToonMaterial({map: drawFlag(), side: THREE.DoubleSide}), mug: tone('#8a8c94', {}, 1), foam: tone('#f6f2ea'), candle: new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 1.8, 0.9)}),
      smoke: new THREE.MeshBasicMaterial({map: drawPuff('236,234,230', 0.6), transparent: true, depthWrite: false, side: THREE.DoubleSide}),
      ice: tone('#dfeaf6'), flake: new THREE.PointsMaterial({map: drawDisc(), size: 0.075, sizeAttenuation: true, transparent: true, depthWrite: false, color: '#f4f8ff'}),
      skyNight: sky(SKIES.night), skyDawn: sky(SKIES.dawn), skyDay: sky(SKIES.day), tree0: card(drawTree(11)), tree1: card(drawTree(29)),
    };
    const houses = HOUSES.map((h, i) => lookToon({map: drawHouse(h.w, h.h, h.wall, h.trim, h.shut, h.brick, 7 + i), emissive: '#14100c'}));
    return {m, x, houses};
  }, [m]);
};
type D = ReturnType<typeof useSetData>;
type P = {d: D; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 20), cone = new THREE.ConeGeometry(1, 1, 10), plane = new THREE.PlaneGeometry(1, 1), sph = new THREE.SphereGeometry(1, 14, 10);
const B: React.FC<{m: THREE.Material | THREE.Material[]; p: V3; s: V3; g?: THREE.BufferGeometry; r?: V3; sh?: boolean}> = ({m, p, s, g = box, r, sh = true}) =>
  <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const face = (cam: THREE.Vector3, p: V3) => Math.atan2(cam.x - p[0], cam.z - p[2]);

const plaqueCache = new Map<string, THREE.Material>();
const plaqueMat = (a: string, b: string) => { const key = a + '|' + b; if (!plaqueCache.has(key)) plaqueCache.set(key, lookToon({map: drawPlaque(b ? [[a, 1.5, '#b2391f'], [b, 1.5, INK]] : [[a, 1, '#b2391f']], {w: 768, h: 384, bg: '#f4ecd6', border: '#241726'}), emissive: '#3a3428'})); return plaqueCache.get(key)!; };
const Plaque: React.FC<{p: V3; a: string; b: string; k: number; s?: number; x: Extra; cam: THREE.Vector3}> = ({p, a, b, k, s = 1, x, cam}) => k <= 0 ? null : (<group position={p} rotation={[0, face(cam, p) * 0.6, 0.04]} scale={pop(k) * s}>
  <B m={x.woodD} p={[0, 0.6, -0.03]} s={[0.06, 1.2, 0.05]} />
  <B m={[x.woodD, x.woodD, x.woodD, x.woodD, plaqueMat(a, b), x.woodD]} p={[0, 1.42, 0]} s={[1.1, 0.55, 0.03]} />
</group>);

// ---------- world ----------
const SkyDome: React.FC<{x: Extra; k: number; cam: THREE.Vector3}> = ({x, k, cam}) =>
  <mesh geometry={new THREE.CylinderGeometry(160, 160, 170, 40, 1, true)} material={k > 0.6 ? x.skyNight : k > 0.1 ? x.skyDawn : x.skyDay} position={[cam.x, 55, cam.z]} renderOrder={-10} />;
/** snow fields, the river (x < 30) with its rocky rim, the far (New Jersey) bank */
const Ground: React.FC<{x: Extra}> = ({x}) => (<group>
  <B m={x.snow} p={[0, -0.05, RZ + 40]} s={[220, 0.1, 80]} sh={false} />
  <B m={x.snow} p={[80, -0.05, RZ - 40]} s={[100, 0.1, 80]} sh={false} />
  <B m={x.water} p={[-35, WATER - 0.05, RZ - 40]} s={[130, 0.1, 80]} sh={false} />
  <B m={x.bankRim} p={[-35, -0.08, RZ + 0.06]} s={[130, 0.16, 0.22]} sh={false} />
  <B m={x.snowD} p={[-35, -0.02, RZ + 0.3]} s={[130, 0.06, 0.3]} sh={false} />
  <B m={x.snow} p={[-35, 0.1, -38]} s={[130, 0.4, 24]} sh={false} />
  {Array.from({length: 26}, (_, i) => { const h = [0.9, 1.3, 1.1, 1.6][i % 4]; return <B key={i} m={x.snowD} g={sph} p={[-30 + i * 2.4, -0.05, 9 + (i % 3) * 3]} s={[1.6, 0.18 * h, 1.0]} sh={false} />; })}
</group>);
const PINES: [number, number, number][] = (() => { const r = R(5), out: [number, number, number][] = [];
  for (let i = 0; i < 26; i++) out.push([-60 + i * 4 + r() * 2, -27 - r() * 4, 2.2 + r() * 1.6]);   // far bank row
  for (const [x, z] of [[-9.5, 3.4], [-11, 6.5], [-8.2, 8.8], [9.2, 3.6], [10.6, 6.2], [8.4, 9.2], [12.5, 3.2], [16.2, 2.8], [19.5, 3.4], [23, 2.9], [14, 9.4], [18, 9.8], [24.5, 9.2],
    [TOWN_X - 14, 2.4], [TOWN_X + 14.5, 2.6], [TOWN_X - 5, -1.8], [TOWN_X + 6, -2.0], [-45, 4.2], [-35, 4.6], [-48, 7]] as [number, number][]) out.push([x, z, 1.5 + r() * 1.0]);
  return out; })();
/** snow-dusted pines: three stacked cones on a trunk */
const Pines: React.FC<{x: Extra}> = ({x}) => (<group>{PINES.map(([px, pz, h], i) => <group key={i} position={[px, pz < -20 ? 0.3 : 0, pz]} scale={h}>
  <B m={x.trunk} g={cyl} p={[0, 0.25, 0]} s={[0.12, 0.5, 0.12]} />
  {[0, 1, 2].map((k) => <group key={k}><B m={k % 2 ? x.pineD : x.pine} g={cone} p={[0, 0.85 + k * 0.62, 0]} s={[0.9 - k * 0.22, 1.1, 0.9 - k * 0.22]} />
    <B m={x.snow} g={cone} p={[0, 1.18 + k * 0.62, 0]} s={[(0.9 - k * 0.22) * 0.55, 0.45, (0.9 - k * 0.22) * 0.55]} sh={false} /></group>)}
</group>)}</group>);
const TREES: [number, number, number, number][] = [[-6.8, 6.6, 0, 3.6], [6.0, 7.4, 1, 3.2], [-12.5, 4.0, 1, 4.0], [20.8, 3.8, 0, 3.8], [15.4, 8.6, 1, 3.4], [TOWN_X - 12.6, 3.8, 0, 4.2], [-42.5, 5.2, 1, 3.8]];
const Trees: React.FC<{x: Extra}> = ({x}) => (<group>{TREES.map(([px, pz, k, h], i) => <group key={i} position={[px, 0, pz]}>
  {[0, Math.PI / 2].map((ry) => <mesh key={ry} geometry={plane} material={k ? x.tree1 : x.tree0} position={[0, h * 0.75, 0]} rotation={[0, ry + i, 0]} scale={[h, h * 1.5, 1]} />)}
</group>)}</group>);
/** ice floes drifting downstream (+x), wrapping inside a band in front of the camp */
const FLOES = (() => { const r = R(17); return Array.from({length: 46}, () => ({x: -30 + r() * 52, z: -14 + r() * 14.4, s: 0.5 + r() * 1.3, a: r() * 6.3, v: 0.004 + r() * 0.006,
  g: (() => { const n = 7 + Math.floor(r() * 3), sh = new THREE.Shape(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr = 0.7 + r() * 0.5; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const geo = new THREE.ExtrudeGeometry(sh, {depth: 0.08, bevelEnabled: false}); geo.rotateX(-Math.PI / 2); return geo; })()})); })();
const Floes: React.FC<{x: Extra; f: number}> = ({x, f}) => (<group>{FLOES.map((o, i) => { const px = -30 + ((o.x + 30 + f * o.v) % 52);
  if (Math.abs(o.z - RZ) < 0.8 * o.s) return null;
  return <mesh key={i} geometry={o.g} material={x.ice} position={[px, WATER - 0.03, o.z]} rotation={[0, o.a + f * 0.0015, 0]} scale={[o.s, 1, o.s * 0.7]} receiveShadow />; })}</group>);

// ---------- Durham boat ----------
const BL = 5.6, BW = 1.3;
const hullShape = (L: number, Wd: number) => { const s = new THREE.Shape(); s.moveTo(-L / 2, 0); s.quadraticCurveTo(-L / 2 + 0.5, Wd / 2, -L / 2 + 1.2, Wd / 2); s.lineTo(L / 2 - 1.2, Wd / 2);
  s.quadraticCurveTo(L / 2 - 0.5, Wd / 2, L / 2, 0); s.quadraticCurveTo(L / 2 - 0.5, -Wd / 2, L / 2 - 1.2, -Wd / 2); s.lineTo(-L / 2 + 1.2, -Wd / 2); s.quadraticCurveTo(-L / 2 + 0.5, -Wd / 2, -L / 2, 0); return s; };
const HULL = (() => { const o = hullShape(BL, BW); o.holes.push(hullShape(BL - 0.16, BW - 0.14) as unknown as THREE.Path); const g = new THREE.ExtrudeGeometry(o, {depth: 0.8, bevelEnabled: false}); g.rotateX(-Math.PI / 2); g.translate(0, -0.3, 0); return g; })();
const FLOOR = (() => { const g = new THREE.ShapeGeometry(hullShape(BL - 0.16, BW - 0.14)); g.rotateX(-Math.PI / 2); g.translate(0, 0.1, 0); return g; })();
/** a long black cargo boat (bow +x): open hull, plank floor, thwarts, oars that sweep while `row` > 0, optional cannon */
const BoatV: React.FC<{x: Extra; b: Boat; f: number}> = ({x, b, f}) => { const ph = f * 0.17 * (b.row || 0);
  return (<group position={b.p} rotation={[0, b.ry, 0]}>
    <mesh geometry={HULL} material={[x.hullTop, x.hull]} castShadow receiveShadow />
    <mesh geometry={FLOOR} material={x.deck} receiveShadow />
    {Array.from({length: b.seats}, (_, i) => <B key={i} m={x.woodD} p={[-1.7 + i * 1.05, SEAT - WATER - 0.03, 0]} s={[0.22, 0.05, BW - 0.16]} />)}
    {b.row > 0 && Array.from({length: b.seats}, (_, i) => [-1, 1].map((sd) => { const sw = Math.sin(ph + i * 0.2) * 0.42, tl = 0.3 - 0.12 * Math.cos(ph + i * 0.2);
      return <group key={i + ':' + sd} position={[-1.45 + i * 1.05, 0.5, sd * BW / 2]} rotation={[0, sw * sd, 0]}><group rotation={[sd * tl, 0, 0]}>
        <B m={x.oar} p={[0, 0, sd * 0.9]} s={[0.05, 0.05, 2.6]} /><B m={x.oar} p={[0, 0, sd * 2.05]} s={[0.22, 0.03, 0.5]} /></group></group>; }))}
    {b.cargo === 'cannon' && <group position={[0.9, 0.1, 0]}><Cannon x={x} /></group>}
    <mesh geometry={plane} material={x.foam} position={[BL / 2 - 0.2, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.9, 1.4, 1]} visible={b.row > 0} />
  </group>); };
const Cannon: React.FC<{x: Extra}> = ({x}) => (<group>
  <B m={x.woodD} p={[-0.3, 0.22, 0]} s={[1.1, 0.16, 0.34]} r={[0, 0, 0.12]} />
  <B m={x.bronze} g={cyl} p={[0.12, 0.46, 0]} s={[0.12, 1.3, 0.12]} r={[0, 0, Math.PI / 2 - 0.08]} />
  <B m={x.bronze} g={sph} p={[-0.52, 0.5, 0]} s={[0.14, 0.14, 0.14]} />
  {[-0.27, 0.27].map((z) => <B key={z} m={x.wood} g={cyl} p={[0.1, 0.3, z]} s={[0.3, 0.06, 0.3]} r={[Math.PI / 2, 0, 0]} />)}
</group>);

// ---------- camp ----------
const Fire: React.FC<{x: Extra; f: number; cam: THREE.Vector3}> = ({x, f, cam}) => { const fl = 1 + Math.sin(f * 0.9) * 0.08 + Math.sin(f * 2.3) * 0.05;
  return (<group position={FIRE}>
    {[0, 1.1, 2.2].map((a) => <B key={a} m={x.log} g={cyl} p={[0, 0.08, 0]} s={[0.07, 0.8, 0.07]} r={[Math.PI / 2, a, 0.0]} />)}
    {Array.from({length: 7}, (_, i) => <B key={i} m={x.stone} g={sph} p={[Math.cos(i * 0.9) * 0.48, 0.05, Math.sin(i * 0.9) * 0.48]} s={[0.12, 0.08, 0.1]} />)}
    <B m={x.flame} g={cone} p={[0, 0.32 * fl, 0]} s={[0.22, 0.6 * fl, 0.22]} sh={false} />
    <B m={x.flameY} g={cone} p={[0.06, 0.24 * fl, 0.04]} s={[0.12, 0.4 * fl, 0.12]} sh={false} />
    <B m={x.flame} g={cone} p={[-0.1, 0.22, -0.05]} s={[0.12, 0.36 / fl, 0.12]} sh={false} />
    <mesh geometry={plane} material={x.glow} position={[0, 0.5, 0]} rotation={[0, face(cam, FIRE), 0]} scale={1.6 * fl} />
    <pointLight position={[0, 0.7, 0]} intensity={9 * fl} distance={8} decay={1.6} color={'#ffa050'} />
  </group>); };
const Lantern: React.FC<{x: Extra; p: V3; cam: THREE.Vector3}> = ({x, p, cam}) => (<group position={p}>
  <B m={x.woodD} p={[0, 0.8, 0]} s={[0.07, 1.6, 0.07]} /><B m={x.woodD} p={[0.15, 1.58, 0]} s={[0.34, 0.05, 0.05]} />
  <B m={x.iron} p={[0.3, 1.36, 0]} s={[0.16, 0.04, 0.16]} /><B m={x.lantern} p={[0.3, 1.25, 0]} s={[0.12, 0.18, 0.12]} sh={false} />
  <mesh geometry={plane} material={x.glow} position={[0.3, 1.25, 0.05]} rotation={[0, face(cam, p), 0]} scale={1.6} />
  <pointLight position={[0.3, 1.25, 0.2]} intensity={6} distance={7} decay={1.6} color={'#ffb060'} />
</group>);
const Table: React.FC<{x: Extra}> = ({x}) => (<group position={TABLE}>
  <B m={x.woodD} p={[0, 0.7, 0]} s={[1.3, 0.06, 0.8]} />
  {[[-0.55, -0.32], [0.55, -0.32], [-0.55, 0.32], [0.55, 0.32]].map(([dx, dz], i) => <B key={i} m={x.wood} p={[dx, 0.34, dz]} s={[0.06, 0.68, 0.06]} />)}
  <mesh geometry={plane} material={x.map} position={[0, 0.735, 0.02]} rotation={[-Math.PI / 2, 0, 0.05]} scale={[1.12, 0.78, 1]} receiveShadow />
  <B m={x.iron} p={[0.5, 0.79, -0.25]} s={[0.1, 0.12, 0.1]} /><B m={x.lantern} p={[0.5, 0.79, -0.25]} s={[0.07, 0.09, 0.07]} sh={false} />
  <pointLight position={[0.5, 1.0, -0.1]} intensity={3} distance={4} decay={1.6} color={'#ffb060'} />
</group>);

// ---------- Trenton ----------
/** gable end: a unit triangle (base z -1..1, apex y 1), 0.12 thick along x */
const GABLE = (() => { const sh = new THREE.Shape(); sh.moveTo(-1, 0); sh.lineTo(1, 0); sh.lineTo(0, 1); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, {depth: 0.12, bevelEnabled: false}); g.translate(0, 0, -0.06); g.rotateY(Math.PI / 2); return g; })();
const House: React.FC<{x: Extra; h: (typeof HOUSES)[number]; mat: THREE.Material}> = ({x, h, mat}) => { const D = 4.0, zc = HOUSE_Z - D / 2, rh = 1.9, half = D / 2 + 0.25, sl = Math.hypot(half, rh), ang = Math.atan2(rh, half);
  return (<group position={[h.x, 0, zc]}>
    <B m={[x.stone, x.stone, x.roof, x.stone, mat, x.stone]} p={[0, h.h / 2, 0]} s={[h.w, h.h, D]} />
    {[-1, 1].map((sd) => <group key={sd} position={[0, h.h + rh / 2, sd * half / 2]} rotation={[sd * ang, 0, 0]}>
      <B m={x.roof} p={[0, 0, 0]} s={[h.w + 0.3, 0.14, sl]} /><B m={x.snow} p={[0, 0.1, 0]} s={[h.w + 0.34, 0.08, sl * 0.98]} sh={false} /></group>)}
    {[-1, 1].map((sd) => <mesh key={'g' + sd} geometry={GABLE} material={x.stone} position={[sd * (h.w / 2 - 0.06), h.h, 0]} scale={[1, rh, D / 2]} castShadow receiveShadow />)}
    {[-1, 1].map((sd) => <group key={'c' + sd}><B m={x.chimney} p={[sd * (h.w / 2 - 0.5), h.h + rh * 0.9, 0]} s={[0.55, 1.6, 0.6]} /><B m={x.snow} p={[sd * (h.w / 2 - 0.5), h.h + rh * 0.9 + 0.82, 0]} s={[0.62, 0.08, 0.66]} sh={false} /></group>)}
    <B m={x.stone} p={[0, 0.1, D / 2 + 0.35]} s={[1.6, 0.2, 0.7]} />
  </group>); };
const Tavern: React.FC<{x: Extra; mugs: number}> = ({x, mugs}) => (<group position={[TOWN_X, 0, 5.75]}>
  <B m={x.woodD} p={[0, 0.66, 0]} s={[1.9, 0.06, 0.7]} />
  {[[-0.85, -0.28], [0.85, -0.28], [-0.85, 0.28], [0.85, 0.28]].map(([dx, dz], i) => <B key={i} m={x.wood} p={[dx, 0.32, dz]} s={[0.06, 0.64, 0.06]} />)}
  {mugs > 0 && [-0.7, -0.15, 0.4, 0.75].map((dx, i) => <group key={i} position={[dx, 0.69, (i % 2) * 0.12 - 0.05]} scale={pop(mugs)}>
    <B m={x.mug} g={cyl} p={[0, 0.09, 0]} s={[0.07, 0.18, 0.07]} /><B m={x.foam} g={sph} p={[0, 0.19, 0]} s={[0.075, 0.04, 0.075]} sh={false} /></group>)}
  <B m={x.foam} g={cyl} p={[0.05, 0.75, -0.12]} s={[0.03, 0.14, 0.03]} /><B m={x.candle} g={sph} p={[0.05, 0.85, -0.12]} s={[0.02, 0.035, 0.02]} sh={false} />
</group>);

// ---------- the painting ----------
const Frame: React.FC<{x: Extra}> = ({x}) => { const t = 0.42, W = FRAME_W, H = FRAME_H, y0 = FRAME_Y;
  return (<group position={FRAME}>
    <B m={x.gold} p={[0, y0 + H + t / 2, 0]} s={[W + 2 * t, t, 0.22]} /><B m={x.gold} p={[0, y0 - t / 2, 0]} s={[W + 2 * t, t, 0.22]} />
    {[-1, 1].map((sd) => <B key={sd} m={x.gold} p={[sd * (W / 2 + t / 2), y0 + H / 2, 0]} s={[t, H, 0.22]} />)}
    <B m={x.goldD} p={[0, y0 + H + 0.03, 0.12]} s={[W + 0.1, 0.07, 0.06]} sh={false} /><B m={x.goldD} p={[0, y0 - 0.03, 0.12]} s={[W + 0.1, 0.07, 0.06]} sh={false} />
    {[-1, 1].map((sd) => <B key={'i' + sd} m={x.goldD} p={[sd * (W / 2 + 0.03), y0 + H / 2, 0.12]} s={[0.07, H + 0.1, 0.06]} sh={false} />)}
    {[-1, 1].map((sd) => <B key={'o' + sd} m={x.goldD} g={sph} p={[sd * (W / 2 + t / 2), y0 + H + t / 2, 0.12]} s={[0.24, 0.24, 0.1]} />)}
    {[-1, 1].map((sd) => <B key={'l' + sd} m={x.woodD} p={[sd * (W / 2 + 0.1), y0 / 2, -0.1]} s={[0.14, y0 + 0.1, 0.14]} />)}
  </group>); };
const Flag: React.FC<{x: Extra; p: V3; f: number}> = ({x, p, f}) => (<group position={p} rotation={[0, 0, 0.12]}>
  <B m={x.woodD} g={cyl} p={[0, 1.6, 0]} s={[0.03, 3.2, 0.03]} />
  <mesh geometry={plane} material={x.flag} position={[-0.62, 2.85, 0]} rotation={[0, Math.sin(f * 0.08) * 0.18, Math.sin(f * 0.11) * 0.03]} scale={[1.2, 0.66, 1]} castShadow />
</group>);

// ---------- snow ----------
const NF = 1600, BX = 22, BY = 10, BZ = 22;
const FLAKES = (() => { const r = R(41); return Array.from({length: NF}, () => [r() * BX, r() * BY, r() * BZ, 0.6 + r() * 0.8, r() * 6.3]); })();
const Snow: React.FC<{x: Extra; f: number; cam: THREE.Vector3; amt: number}> = ({x, f, cam, amt}) => {
  const pts = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NF * 3), 3)); const o = new THREE.Points(g, x.flake); o.frustumCulled = false; return o; }, [x]);
  const a = pts.geometry.getAttribute('position') as THREE.BufferAttribute, n = Math.round(NF * Math.min(1, amt / 1.6)), wind = 0.012 + amt * 0.01, t = f;
  const wrap = (v: number, L: number) => ((v % L) + L) % L;
  for (let i = 0; i < NF; i++) { const q = FLAKES[i];
    const px = wrap(q[0] + t * wind * q[3] + Math.sin(t * 0.03 + q[4]) * 0.3 - cam.x, BX) + cam.x - BX / 2, py = wrap(q[1] - t * 0.022 * q[3], BY), pz = wrap(q[2] - cam.z, BZ) + cam.z - BZ * 0.7;
    a.setXYZ(i, i < n ? px : 0, i < n ? py : -50, i < n ? pz : 0); }
  a.needsUpdate = true; (x.flake as THREE.PointsMaterial).size = 0.06 + amt * 0.025;
  return amt > 0 ? <primitive object={pts} /> : null;
};

export const SetBefore: React.FC<P> = ({d, f, st, cam}) => {
  const x = d.x;
  return (<>
    <SkyDome x={x} k={st.mood} cam={cam} />
    <Ground x={x} /><Pines x={x} /><Trees x={x} /><Floes x={x} f={f} />
    {HOUSES.map((h, i) => <House key={i} x={x} h={h} mat={d.houses[i]} />)}
    <ThingsView t={st.things} f={f} cam={cam} />
    {st.boats.map((b, i) => <BoatV key={i} x={x} b={b} f={f + i * 13} />)}
    {st.fire > 0 && <Fire x={x} f={f} cam={cam} />}
    {st.table > 0 && <Table x={x} />}
    {st.lanterns.map((p, i) => <Lantern key={i} x={x} p={p} cam={cam} />)}
    {st.cannons.map((c, i) => <group key={i} position={c.p} rotation={[0, c.ry, 0]}><Cannon x={x} /></group>)}
    {st.puffs.map((u, i) => u.a > 0.02 && <mesh key={'pf' + i} geometry={plane} material={x.smoke} position={u.p} rotation={[0, face(cam, u.p), i]} scale={u.s} renderOrder={5} />)}
    {st.tavern > 0 && <Tavern x={x} mugs={st.mugs} />}
    {st.frame > 0 && <Frame x={x} />}
    {st.flag && <Flag x={x} p={st.flag} f={f} />}
    {st.signs.map((g, i) => <Plaque key={i} p={g.p} a={g.a} b={g.b} k={g.k} s={g.s} x={x} cam={cam} />)}
    <Snow x={x} f={f} cam={cam} amt={st.snow} />
  </>);
};
export const SetAfter: React.FC<P> = () => null;
export type {Mats};
