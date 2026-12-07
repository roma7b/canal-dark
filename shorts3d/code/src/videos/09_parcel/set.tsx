// Parcel post set: the downtown street in 1913-15. A small brick post office on the near side, a platform scale on the sidewalk,
// a hand truck of brown-paper parcels, the baby's basket, the Postmaster General's desk, rails laid in the road and a railway mail
// car with an open side door. Big postage stamps stick on the children (billboards that face the camera).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {lookToon} from '../../engine/look/look';
import {drawPlaque, INK} from '../../engine/look/draw';
import {useMats, type Mats} from '../../engine/kits/grocery/store';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {ThingsView} from '../../engine/kits/downtown/street';
import {pop} from '../../engine/core/clock';
import {PO, SCALE, DESK, RAIL_Z, FLOOR, type Stage} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};

const FONT = '"Archivo Black", Impact, sans-serif';
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
// browns and greys bypass lookColor (it lifts and saturates browns to orange): set raw
const tone = (hex: string, o: THREE.MeshToonMaterialParameters = {}, gloss = 0) => { const m = lookToon(o, gloss); m.color.set(hex); return m; };
const R = (s: number) => () => ((s = (s * 16807 + 11) % 2147483647) / 2147483647);
const PX = 72;   // facade texture pixels per metre

const bricks = (g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, base: string, mortar: string, seed: number) => {
  const rnd = R(seed), bh = 5, bw = 17; g.fillStyle = mortar; g.fillRect(x0, y0, w, h);
  for (let y = 0, row = 0; y < h; y += bh + 1, row++) for (let x = -(row % 2) * bw / 2; x < w; x += bw + 1) {
    const c = new THREE.Color(base); c.offsetHSL(0, 0, (rnd() - 0.5) * 0.08); g.fillStyle = '#' + c.getHexString(); g.fillRect(x0 + Math.max(0, x), y0 + y, Math.min(bw, w - x, bw + x), Math.min(bh, h - y)); }
};
const win = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, poster?: string) => {
  g.fillStyle = '#e8dcc0'; g.fillRect(x - 8, y - 14, w + 16, 14); g.fillRect(x - 6, y + h, w + 12, 10);
  g.fillStyle = '#f4f0e6'; g.fillRect(x, y, w, h);
  const gx = x + 6, gy = y + 6, gw = w - 12, gh = h - 12;
  const gr = g.createLinearGradient(gx, gy, gx + gw, gy + gh); gr.addColorStop(0, '#41597a'); gr.addColorStop(1, '#1f2a3c'); g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
  g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.moveTo(gx + gw * 0.15, gy + gh); g.lineTo(gx + gw * 0.55, gy); g.lineTo(gx + gw * 0.75, gy); g.lineTo(gx + gw * 0.35, gy + gh); g.fill();
  if (poster) { const pw = gw * 0.7, ph = gh * 0.42, px = gx + (gw - pw) / 2, py = gy + gh * 0.4;
    g.fillStyle = '#f4ecd6'; g.fillRect(px, py, pw, ph); g.strokeStyle = '#b2391f'; g.lineWidth = 5; g.strokeRect(px + 5, py + 5, pw - 10, ph - 10);
    g.fillStyle = '#b2391f'; g.textAlign = 'center'; g.textBaseline = 'middle'; const lines = poster.split('|');
    lines.forEach((l, i) => { let fs = ph * 0.3; g.font = `900 ${fs}px ${FONT}`; while (g.measureText(l).width > pw - 20) { fs -= 2; g.font = `900 ${fs}px ${FONT}`; }
      g.fillStyle = i ? INK : '#b2391f'; g.fillText(l, px + pw / 2, py + ph * (0.33 + i * 0.36)); }); }
  else { g.fillStyle = '#f4f0e6'; g.fillRect(gx, gy + gh / 2 - 3, gw, 6); g.fillRect(gx + gw / 2 - 2, gy, 4, gh); }
  g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(x, y, w, h);
};
/** the post office front: brick, a stone base, a double door under a fanlight, four windows (two with parcel post posters), the name band */
const drawPO = () => { const W = PO.x1 - PO.x0, H = PO.h, w = Math.round(W * PX), h = Math.round(H * PX), Y = (m: number) => h - m * PX, X = (m: number) => (m + W / 2) * PX;
  return canvasTex(w, h, (g) => {
    bricks(g, 0, 0, w, h, '#b8574a', '#d9c6ae', 7);
    g.fillStyle = '#e4d8bc'; g.fillRect(0, Y(0.6), w, 0.6 * PX); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(0, Y(0.6), w, 0.6 * PX);
    // name band
    g.fillStyle = '#2c3a5a'; g.fillRect(X(-3.1), Y(3.75), 6.2 * PX, 0.62 * PX); g.strokeStyle = '#e0b44a'; g.lineWidth = 5; g.strokeRect(X(-3.1) + 6, Y(3.75) + 6, 6.2 * PX - 12, 0.62 * PX - 12);
    g.fillStyle = '#f4ead6'; g.font = `900 ${0.4 * PX}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POST OFFICE', X(0), Y(3.44) + 2);
    // door: two leaves under a fanlight
    g.fillStyle = '#e8dcc0'; g.fillRect(X(-0.95), Y(3.0), 1.9 * PX, 3.0 * PX);
    g.fillStyle = '#5a3a2a'; g.fillRect(X(-0.8), Y(2.55), 1.6 * PX, 2.55 * PX);
    g.fillStyle = '#41597a'; g.beginPath(); g.arc(X(0), Y(2.55), 0.8 * PX, Math.PI, 0); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    g.strokeStyle = '#3a2418'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(0), Y(2.55)); g.lineTo(X(0), Y(0)); g.stroke();
    [-0.4, 0.4].forEach((d) => { g.strokeStyle = '#7a5440'; g.lineWidth = 3; g.strokeRect(X(d) - 0.28 * PX, Y(2.3), 0.56 * PX, 0.9 * PX); g.strokeRect(X(d) - 0.28 * PX, Y(1.2), 0.56 * PX, 0.9 * PX); });
    g.fillStyle = '#e0b44a'; [-0.1, 0.1].forEach((d) => { g.beginPath(); g.arc(X(d), Y(1.3), 4, 0, 7); g.fill(); });
    g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(X(-0.8), Y(2.55), 1.6 * PX, 2.55 * PX);
    // ground floor windows with posters, upper floor windows
    win(g, X(-2.75), Y(2.6), 1.3 * PX, 1.7 * PX, 'PARCEL|POST');
    win(g, X(1.45), Y(2.6), 1.3 * PX, 1.7 * PX, 'NOW|OPEN');
    [-2.6, -1.0, 0.6, 2.2].forEach((x) => win(g, X(x), Y(6.2), 0.8 * PX, 1.5 * PX));
    g.fillStyle = '#e4d8bc'; g.fillRect(0, 0, w, 0.3 * PX);
  }); };
const drawStamp = (face: string, val: string) => canvasTex(160, 192, (g) => {
  g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, 160, 192);
  g.fillStyle = 'rgba(0,0,0,0)'; g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(i * 20, 0, 6, 0, 7); g.arc(i * 20, 192, 6, 0, 7); g.fill(); }
  for (let i = 0; i < 11; i++) { g.beginPath(); g.arc(0, i * 19.2, 6, 0, 7); g.arc(160, i * 19.2, 6, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = face; g.fillRect(16, 16, 128, 160); g.strokeStyle = '#f4ead6'; g.lineWidth = 4; g.strokeRect(24, 24, 112, 144);
  g.fillStyle = '#f4ead6'; g.beginPath(); g.ellipse(80, 82, 30, 36, 0, 0, 7); g.fill();
  g.fillStyle = face; g.font = `900 30px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('US', 80, 84);
  g.fillStyle = '#f4ead6'; g.font = `900 36px ${FONT}`; g.fillText(val, 80, 146);
});
const drawMail = () => canvasTex(1024, 256, (g) => {
  g.fillStyle = '#3d5a3a'; g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = '#e0b44a'; g.lineWidth = 8; g.strokeRect(18, 18, 988, 220);
  g.fillStyle = '#e0b44a'; g.font = `900 92px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('U.S. MAIL', 512, 132);
});
const drawPuff = (rgb: string, a: number) => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(0.6, `rgba(${rgb},${a * 0.7})`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const drawWicker = () => canvasTex(128, 64, (g) => { g.fillStyle = '#c89a5a'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#8a6234'; g.lineWidth = 3;
  for (let x = 0; x < 128; x += 10) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 5, 64); g.stroke(); } for (let y = 6; y < 64; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } });
const drawParcel = () => canvasTex(128, 128, (g) => { g.fillStyle = '#c8a070'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#f4ead6'; g.fillRect(58, 0, 10, 128); g.fillRect(0, 58, 128, 10);
  g.fillStyle = '#fbf7ee'; g.fillRect(14, 14, 34, 24); g.fillStyle = '#b2391f'; g.fillRect(90, 14, 22, 26); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(1, 1, 126, 126); });
const drawDial = () => canvasTex(128, 128, (g) => { g.fillStyle = '#fbf7ee'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.stroke();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); g.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); g.lineWidth = 3; g.stroke(); }
  g.strokeStyle = '#b2391f'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(98, 40); g.stroke(); });

type Extra = Record<'po' | 'brick' | 'roof' | 'dark' | 'stone' | 'wood' | 'woodD' | 'iron' | 'steel' | 'brass' | 'mail' | 'green' | 'greenD' | 'tie' | 'roomIn' |
  'wicker' | 'blanket' | 'skin' | 'bonnet' | 'black' | 'parcel' | 'dial' | 'paper' | 'red' | 'steam' | 'stampA' | 'stampB' | 'stampC' | 'tire' | 'sack', THREE.Material>;
export const useSetData = () => {
  const m = useMats();
  return useMemo(() => {
    const x: Extra = {
      po: lookToon({map: drawPO(), emissive: '#1a1410'}), brick: tone('#a24a3e'), roof: tone('#4a3a3a'), dark: tone('#2a2024'), stone: lookToon({color: '#e4d8bc'}),
      wood: tone('#7a5a3e'), woodD: tone('#4a3626'), iron: tone('#34323a'), steel: tone('#8a8c94', {}, 1), brass: lookToon({color: '#e0b44a'}, 1),
      mail: lookToon({map: drawMail(), emissive: '#141810'}), green: tone('#3d5a3a'), greenD: tone('#2a3e28'), tie: tone('#5a4232'), roomIn: tone('#3a2c26', {side: THREE.BackSide}),
      wicker: lookToon({map: drawWicker()}), blanket: lookToon({color: '#f4ead6'}), skin: lookToon({color: '#f8e6d6'}), bonnet: lookToon({color: '#9ac0e0'}),
      black: new THREE.MeshBasicMaterial({color: '#141018'}), parcel: lookToon({map: drawParcel()}), dial: lookToon({map: drawDial(), emissive: '#2a2418'}),
      paper: lookToon({color: '#f8f6ee'}), red: lookToon({color: '#b2391f'}),
      steam: new THREE.MeshBasicMaterial({map: drawPuff('240,238,232', 0.5), transparent: true, depthWrite: false, side: THREE.DoubleSide}),
      stampA: new THREE.MeshBasicMaterial({map: drawStamp('#b2391f', '2¢'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide}),
      stampB: new THREE.MeshBasicMaterial({map: drawStamp('#2c5a8a', '5¢'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide}),
      stampC: new THREE.MeshBasicMaterial({map: drawStamp('#3d7a4a', '10¢'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide}),
      tire: tone('#24202a'), sack: tone('#9a8a6a'),
    };
    return {m, x};
  }, [m]);
};
type D = ReturnType<typeof useSetData>;
type P = {d: D; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};
type V3 = [number, number, number];
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 24), plane = new THREE.PlaneGeometry(1, 1), sph = new THREE.SphereGeometry(1, 14, 10);
const B: React.FC<{m: THREE.Material | THREE.Material[]; p: V3; s: V3; g?: THREE.BufferGeometry; r?: V3; sh?: boolean}> = ({m, p, s, g = box, r, sh = true}) =>
  <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const face = (cam: THREE.Vector3, p: V3) => Math.atan2(cam.x - p[0], cam.z - p[2]);

const plaqueCache = new Map<string, THREE.Material>();
const plaqueMat = (a: string, b: string) => { const key = a + '|' + b; if (!plaqueCache.has(key)) plaqueCache.set(key, lookToon({map: drawPlaque(b ? [[a, 1.5, '#b2391f'], [b, 1.5, INK]] : [[a, 1, '#b2391f']], {w: 768, h: 384, bg: '#f4ecd6', border: '#241726'}), emissive: '#2a2418'})); return plaqueCache.get(key)!; };
const Plaque: React.FC<{p: V3; a: string; b: string; k: number; s?: number; x: Extra; cam: THREE.Vector3}> = ({p, a, b, k, s = 1, x, cam}) => k <= 0 ? null : (<group position={p} rotation={[0, face(cam, p) * 0.6, 0.04]} scale={pop(k) * s}>
  <B m={x.woodD} p={[0, 0.6, -0.03]} s={[0.06, 1.2, 0.05]} />
  <B m={[x.woodD, x.woodD, x.woodD, x.woodD, plaqueMat(a, b), x.woodD]} p={[0, 1.42, 0]} s={[1.1, 0.55, 0.03]} />
</group>);

/** the post office: a brick box in front of the town facade, a cornice, front steps */
const PostOffice: React.FC<{x: Extra}> = ({x}) => { const W = PO.x1 - PO.x0, D = PO.z - 4.2, cx = (PO.x0 + PO.x1) / 2;
  return (<group>
    <B m={[x.brick, x.brick, x.roof, x.dark, x.po, x.brick]} p={[cx, PO.h / 2, 4.2 + D / 2]} s={[W, PO.h, D]} />
    <B m={x.stone} p={[cx, PO.h - 0.12, PO.z + 0.16]} s={[W + 0.3, 0.26, 0.4]} />
    <B m={x.stone} p={[cx, 3.85, PO.z + 0.06]} s={[W + 0.1, 0.14, 0.18]} />
    <B m={x.stone} p={[cx, 0.07, PO.z + 0.3]} s={[2.4, 0.14, 0.6]} />
  </group>); };

/** a platform scale: low deck, a column and a round dial facing the street */
const Scale: React.FC<{x: Extra}> = ({x}) => (<group position={SCALE}>
  <B m={x.iron} p={[0, 0.07, 0]} s={[0.8, 0.14, 0.7]} />
  <B m={x.wood} p={[0, 0.145, 0]} s={[0.7, 0.02, 0.6]} sh={false} />
  <B m={x.iron} p={[0.36, 0.7, -0.28]} s={[0.08, 1.2, 0.08]} />
  <group position={[0.36, 1.38, -0.28]}><B m={x.brass} g={cyl} p={[0, 0, 0]} s={[0.24, 0.06, 0.24]} r={[Math.PI / 2, 0, 0]} />
    <mesh geometry={plane} material={x.dial} position={[0, 0, 0.032]} scale={[0.4, 0.4, 1]} /></group>
</group>);

/** the Postmaster General's desk: a heavy wooden desk with papers, an ink pad and a rubber stamp */
const Desk: React.FC<{x: Extra}> = ({x}) => (<group position={DESK}>
  <B m={x.woodD} p={[0, 0.74, 0]} s={[1.5, 0.08, 0.8]} />
  <B m={x.wood} p={[-0.55, 0.36, 0]} s={[0.36, 0.72, 0.74]} /><B m={x.wood} p={[0.55, 0.36, 0]} s={[0.36, 0.72, 0.74]} />
  <B m={x.woodD} p={[0, 0.5, 0.36]} s={[0.76, 0.42, 0.04]} />
  <group position={[-0.25, 0.79, 0.05]} rotation={[0, 0.15, 0]}><B m={x.paper} p={[0, 0, 0]} s={[0.4, 0.015, 0.3]} sh={false} /><B m={x.paper} p={[0.03, 0.015, 0.02]} s={[0.4, 0.015, 0.3]} sh={false} /></group>
  <B m={x.dark} p={[0.3, 0.8, 0.05]} s={[0.2, 0.03, 0.14]} />
  <group position={[0.45, 0.78, -0.12]}><B m={x.woodD} p={[0, 0.03, 0]} s={[0.12, 0.05, 0.08]} /><B m={x.woodD} g={cyl} p={[0, 0.11, 0]} s={[0.025, 0.12, 0.025]} /><B m={x.red} g={sph} p={[0, 0.19, 0]} s={[0.05, 0.05, 0.05]} /></group>
</group>);

/** a two-wheeled hand truck carrying a stack of parcels (p = the wheels' ground point; it leans back toward the carrier at -z) */
const Truck: React.FC<{x: Extra; p: V3}> = ({x, p}) => (<group position={p} rotation={[-0.35, 0, 0]}>
  {[-0.3, 0.3].map((dx) => <B key={dx} m={x.iron} g={cyl} p={[dx, 0.6, -0.05]} s={[0.025, 1.2, 0.025]} />)}
  <B m={x.iron} p={[0, 0.03, 0.12]} s={[0.66, 0.03, 0.26]} />
  {[-0.36, 0.36].map((dx) => <B key={dx} m={x.tire} g={cyl} p={[dx, 0.13, -0.08]} s={[0.13, 0.05, 0.13]} r={[0, 0, Math.PI / 2]} />)}
  <B m={x.parcel} p={[0, 0.27, 0.06]} s={[0.56, 0.44, 0.4]} /><B m={x.parcel} p={[0.02, 0.66, 0.04]} s={[0.48, 0.34, 0.36]} /><B m={x.parcel} p={[-0.02, 0.98, 0.02]} s={[0.4, 0.3, 0.32]} />
</group>);

/** the baby's basket: wicker, a blanket, the baby's face in a bonnet, a big stamp on the side */
const Basket: React.FC<{x: Extra; p: V3; cam: THREE.Vector3; f: number}> = ({x, p, cam, f}) => (<group position={p} rotation={[0, face(cam, p) * 0.5, Math.sin(f * 0.15) * 0.03]}>
  <B m={x.wicker} p={[0, 0.1, 0]} s={[0.52, 0.22, 0.32]} />
  <B m={x.woodD} g={new THREE.TorusGeometry(0.22, 0.015, 6, 16, Math.PI)} p={[0, 0.2, 0]} s={[1, 1, 1]} sh={false} />
  <B m={x.blanket} g={sph} p={[0.05, 0.22, 0]} s={[0.22, 0.07, 0.14]} />
  <group position={[-0.14, 0.27, 0.0]}>
    <B m={x.bonnet} g={sph} p={[-0.015, 0.01, 0]} s={[0.1, 0.1, 0.1]} />
    <B m={x.skin} g={sph} p={[0.012, 0.0, 0.03]} s={[0.075, 0.075, 0.075]} />
    {[-0.025, 0.025].map((ex) => <B key={ex} m={x.black} g={sph} p={[ex + 0.012, 0.012, 0.1]} s={[0.009, 0.012, 0.005]} sh={false} />)}
    <B m={x.red} g={sph} p={[0.012, -0.03, 0.1]} s={[0.012, 0.007, 0.004]} sh={false} />
  </group>
  <mesh geometry={plane} material={x.stampA} position={[0.12, 0.1, 0.165]} scale={[0.16, 0.19, 1]} />
</group>);

/** rails along the road (ties every 0.6 m) */
const Rails: React.FC<{x: Extra}> = ({x}) => (<group position={[0, 0, RAIL_Z]}>
  {[-0.72, 0.72].map((z) => <B key={z} m={x.steel} p={[0, 0.06, z]} s={[90, 0.08, 0.08]} sh={false} />)}
  {Array.from({length: 120}, (_, i) => <B key={i} m={x.tie} p={[-36 + i * 0.6, 0.02, 0]} s={[0.22, 0.04, 2.0]} sh={false} />)}
</group>);

/** a railway mail car (front +x): green body on two trucks, a roof with a clerestory, U.S. MAIL boards, an open sliding door at the centre of
 *  the street side (+z), the dark interior behind it with mail sacks and pigeonholes */
const MailCar: React.FC<{x: Extra; cx: number; spin: number}> = ({x, cx, spin}) => { const L = 6.4, Wd = 2.3, H = 2.6, Y0 = FLOOR, dw = 1.7, dh = 2.0, side = (L - dw) / 2;
  return (<group position={[cx, 0, RAIL_Z]}>
    {/* floor and underframe */}
    <B m={x.greenD} p={[0, Y0 - 0.08, 0]} s={[L, 0.16, Wd]} />
    <B m={x.iron} p={[0, Y0 - 0.32, 0]} s={[L - 0.6, 0.3, Wd - 0.5]} />
    {/* walls: back, ends, the two front pieces either side of the door, the lintel over it */}
    <B m={x.green} p={[0, Y0 + H / 2, -Wd / 2 + 0.05]} s={[L, H, 0.1]} />
    {[-1, 1].map((e) => <B key={e} m={x.green} p={[e * (L / 2 - 0.05), Y0 + H / 2, 0]} s={[0.1, H, Wd]} />)}
    {[-1, 1].map((e) => <B key={e} m={[x.green, x.green, x.green, x.green, x.mail, x.green]} p={[e * (dw / 2 + side / 2), Y0 + H / 2, Wd / 2 - 0.05]} s={[side, H, 0.1]} />)}
    <B m={x.green} p={[0, Y0 + dh + (H - dh) / 2, Wd / 2 - 0.05]} s={[dw, H - dh, 0.1]} />
    {/* the slid-open door leaf, door frame trim */}
    <B m={x.greenD} p={[dw / 2 + 0.85, Y0 + dh / 2 + 0.05, Wd / 2 + 0.06]} s={[dw, dh, 0.06]} />
    <B m={x.brass} p={[0, Y0 + dh + 0.04, Wd / 2 + 0.02]} s={[dw + 1.8, 0.05, 0.04]} sh={false} />
    {/* interior: back-faced dark room, pigeonholes on the back wall, two mail sacks */}
    <B m={x.roomIn} p={[0, Y0 + H / 2, 0]} s={[L - 0.25, H - 0.05, Wd - 0.25]} sh={false} />
    <B m={x.wood} p={[0, Y0 + 1.4, -Wd / 2 + 0.25]} s={[2.4, 1.2, 0.2]} />
    {[0, 1, 2].map((r) => [0, 1, 2, 3, 4, 5].map((c) => <B key={r + '-' + c} m={x.dark} p={[-1.0 + c * 0.4, Y0 + 1.0 + r * 0.38, -Wd / 2 + 0.36]} s={[0.32, 0.3, 0.02]} sh={false} />))}
    {[[-1.2, -0.5], [1.3, -0.45]].map(([sx, sz], i) => <B key={i} m={x.sack} g={sph} p={[sx, Y0 + 0.32, sz]} s={[0.35, 0.32, 0.3]} />)}
    {/* roof with a clerestory */}
    <B m={x.roof} p={[0, Y0 + H + 0.06, 0]} s={[L + 0.3, 0.12, Wd + 0.2]} />
    <B m={x.greenD} p={[0, Y0 + H + 0.28, 0]} s={[L - 1.2, 0.32, Wd * 0.55]} />
    <B m={x.roof} p={[0, Y0 + H + 0.48, 0]} s={[L - 1.0, 0.08, Wd * 0.62]} />
    {/* steps under the door, couplers, two trucks with wheels */}
    <B m={x.iron} p={[0, Y0 - 0.45, Wd / 2 + 0.08]} s={[0.6, 0.04, 0.24]} />
    {[-1, 1].map((e) => <B key={e} m={x.iron} p={[e * (L / 2 + 0.25), Y0 - 0.3, 0]} s={[0.5, 0.16, 0.24]} />)}
    {[-1, 1].map((e) => <group key={e} position={[e * (L / 2 - 1.1), 0, 0]}>
      <B m={x.iron} p={[0, 0.5, 0]} s={[1.6, 0.22, Wd - 0.3]} />
      {[-0.5, 0.5].map((wx) => [-0.72, 0.72].map((wz) => <group key={wx + ':' + wz} position={[wx, 0.4, wz]} rotation={[Math.PI / 2, 0, 0]}><group rotation={[0, spin, 0]}>
        <B m={x.iron} g={cyl} p={[0, 0, 0]} s={[0.36, 0.08, 0.36]} />
        <B m={x.steel} p={[0, 0.045, 0]} s={[0.5, 0.01, 0.06]} sh={false} />
      </group></group>))}
    </group>)}
  </group>); };

const Parcel: React.FC<{x: Extra; p: V3; s: V3; k: number}> = ({x, p, s, k}) => k <= 0 ? null : <group position={p} scale={pop(k)}><B m={x.parcel} p={[0, 0, 0]} s={s} /></group>;

/** a postage stamp stuck on a child (or the basket): a billboard just in front of the chest, turned to the camera */
const Stamp: React.FC<{x: Extra; p: V3; k: number; s?: number; i: number; cam: THREE.Vector3}> = ({x, p, k, s = 1, i, cam}) => { if (k <= 0) return null;
  const d = new THREE.Vector3(cam.x - p[0], 0, cam.z - p[2]).normalize().multiplyScalar(0.1);
  return <mesh geometry={plane} material={[x.stampA, x.stampB, x.stampC][i % 3]} position={[p[0] + d.x, p[1], p[2] + d.z]} rotation={[0, face(cam, p), (i % 2 ? 1 : -1) * 0.12]} scale={[0.16 * s * pop(k), 0.19 * s * pop(k), 1]} renderOrder={4} />; };

export const SetBefore: React.FC<P> = ({d, f, st, cam, tod}) => {
  const x = d.x;
  return (<>
    <Town tod={tod} /><StreetClock hours={st.clock} />
    <ThingsView t={st.things} f={f} cam={cam} />
    <PostOffice x={x} />
    <Rails x={x} />
    {st.scale > 0 && <Scale x={x} />}
    {st.desk > 0 && <Desk x={x} />}
    {st.truck && <Truck x={x} p={st.truck} />}
    {st.parcels.map((q, i) => <Parcel key={i} x={x} p={q.p} s={q.s} k={q.k} />)}
    {st.basket && <Basket x={x} p={st.basket.p} cam={cam} f={f} />}
    {st.car && <MailCar x={x} cx={st.car.x} spin={st.car.spin} />}
    {st.stamps.map((q, i) => <Stamp key={'st' + i} x={x} p={q.p} k={q.k} s={q.s} i={i} cam={cam} />)}
    {st.dust.map((u, i) => u.a > 0.02 && <mesh key={'du' + i} geometry={plane} material={x.steam} position={u.p} rotation={[0, face(cam, u.p), i]} scale={u.s * (0.6 + 0.8 * u.a)} renderOrder={5} />)}
    {st.signs.map((g, i) => <Plaque key={i} p={g.p} a={g.a} b={g.b} k={g.k} s={g.s} x={x} cam={cam} />)}
  </>);
};
export const SetAfter: React.FC<P> = () => null;
export type {Mats};
