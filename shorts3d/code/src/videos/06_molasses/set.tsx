// Molasses set: the downtown block in 1919 with the brown wave rolling down it (an extruded curling crest across the whole street),
// the flood and the stains after it; the harbor wharf with the riveted tank (leaks, the brown paint, the level gauge, the burst into
// flying staves); the store interior behind a panelled wall as the courtroom (bench, two easels) and the engineer's office.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {lookToon} from '../../engine/look/look';
import {drawPlaque, INK} from '../../engine/look/draw';
import {useMats, Set, type Mats} from '../../engine/kits/grocery/store';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {Car, ThingsView} from '../../engine/kits/downtown/street';
import {pop} from '../../engine/core/clock';
import {HZ, TK, TR, TH, GA, GX, GZ, BENCH, DESK, type Stage} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};

const FONT = '"Archivo Black", Impact, sans-serif';
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
const R = (s: number) => () => ((s = (s * 16807 + 11) % 2147483647) / 2147483647);
// browns bypass lookColor (it lifts and saturates them to orange under the warm grade): set raw, dark and greyed
const BROWN = '#2a1307', BROWN_L = '#6a3a1e';
const tone = (hex: string, o: THREE.MeshToonMaterialParameters = {}, gloss = 0) => { const m = lookToon(o, gloss); m.color.set(hex); return m; };
const drawCrack = () => canvasTex(256, 512, (g) => { g.strokeStyle = '#1a0c06'; g.lineCap = g.lineJoin = 'round'; const rnd = R(5);
  const branch = (x: number, y: number, a: number, len: number, w: number) => { let px = x, py = y; g.lineWidth = w; g.beginPath(); g.moveTo(px, py);
    for (let i = 0; i < 8; i++) { px += Math.sin(a) * len / 8 + (rnd() - 0.5) * 14; py += Math.cos(a) * len / 8; g.lineTo(px, py); if (w > 3 && rnd() < 0.3) { g.stroke(); branch(px, py, a + (rnd() - 0.5) * 1.6, len * 0.45, w * 0.55); g.lineWidth = w; g.beginPath(); g.moveTo(px, py); } } g.stroke(); };
  branch(128, 500, Math.PI, 480, 9); });
const drawGauge = () => canvasTex(64, 1024, (g) => { g.fillStyle = '#f4ecdc'; g.fillRect(0, 0, 64, 1024); g.fillStyle = INK; g.fillRect(0, 0, 4, 1024); g.fillRect(60, 0, 4, 1024);
  for (let i = 0; i <= 50; i++) { const y = 1004 - i * 19.6; g.fillRect(4, y, i % 10 === 0 ? 40 : i % 5 === 0 ? 28 : 16, i % 10 === 0 ? 5 : 3); }
  g.save(); g.translate(50, 980); g.rotate(-Math.PI / 2); g.font = `900 22px ${FONT}`; g.fillText('6 IN', 0, 0); g.restore();
  for (const [ft, y] of [[50, 30], [40, 230], [30, 426], [20, 622], [10, 818]] as [number, number][]) { g.save(); g.translate(56, y + 70); g.rotate(-Math.PI / 2); g.font = `900 20px ${FONT}`; g.fillText(`${ft} FT`, 0, 0); g.restore(); } });
const drawPanel = () => canvasTex(512, 256, (g) => { g.fillStyle = '#4e3a2c'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 4; i++) { g.fillStyle = '#423024'; g.fillRect(i * 128 + 10, 20, 108, 216); g.fillStyle = '#7a4e30'; g.fillRect(i * 128 + 16, 26, 96, 204); }
  g.fillStyle = '#2c2018'; g.fillRect(0, 0, 512, 8); g.fillRect(0, 248, 512, 8); });
const drawSeal = () => canvasTex(256, 256, (g) => { g.fillStyle = '#e9b64a'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.fillStyle = '#7a5410'; g.beginPath(); g.arc(128, 128, 100, 0, 7); g.fill();
  g.strokeStyle = '#f6e7b4'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(128, 60); g.lineTo(128, 196); g.moveTo(70, 90); g.lineTo(186, 90); g.moveTo(90, 196); g.lineTo(166, 196); g.stroke();
  for (const x of [70, 186]) { g.beginPath(); g.moveTo(x, 90); g.lineTo(x - 22, 140); g.lineTo(x + 22, 140); g.closePath(); g.stroke(); } });
const drawOfficeWall = () => canvasTex(256, 256, (g) => { g.fillStyle = '#c8d8c4'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#b8ccb4'; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 3, 256); });
const drawBlueprint = (stamped: boolean) => canvasTex(512, 384, (g) => { g.fillStyle = '#2a5a9a'; g.fillRect(0, 0, 512, 384); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1;
  for (let x = 0; x < 512; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 384); g.stroke(); } for (let y = 0; y < 384; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.strokeStyle = '#f4f8ff'; g.lineWidth = 4; g.strokeRect(70, 90, 170, 240); g.beginPath(); g.moveTo(60, 90); g.lineTo(155, 40); g.lineTo(250, 90); g.stroke();
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(70, 90 + i * 40); g.lineTo(240, 90 + i * 40); g.stroke(); }
  g.lineWidth = 2; g.beginPath(); g.moveTo(40, 90); g.lineTo(40, 330); g.stroke(); g.fillStyle = '#f4f8ff'; g.font = `900 18px ${FONT}`; g.fillText('50 FT', 6, 214);
  g.font = `900 22px ${FONT}`; g.fillText('STRESS CALCS', 280, 70); g.font = `700 16px monospace`; ['t = P r / S', 'P = 0.47 psi/ft', 'SAFETY x 4', 'TEST: FULL'].forEach((t, i) => g.fillText(t, 286, 110 + i * 30));
  if (stamped) { g.save(); g.translate(390, 290); g.rotate(-0.18); g.strokeStyle = '#d0322a'; g.fillStyle = '#d0322a'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 66, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 54, 0, 7); g.stroke();
    g.font = `900 22px ${FONT}`; g.textAlign = 'center'; g.fillText('APPROVED', 0, 2); g.font = `900 16px ${FONT}`; g.fillText('P.E.', 0, 26); g.restore();
    g.strokeStyle = '#f4f8ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(280, 350); g.bezierCurveTo(300, 320, 310, 370, 330, 340); g.bezierCurveTo(345, 320, 350, 360, 372, 345); g.stroke(); } });
/** courtroom easels: the lawyer's bomb, the judge's cracked tank */
const drawBomb = () => canvasTex(384, 448, (g) => { g.fillStyle = '#f4ecdc'; g.fillRect(0, 0, 384, 448); g.strokeStyle = INK; g.lineWidth = 8; g.strokeRect(6, 6, 372, 436);
  g.fillStyle = '#241726'; g.beginPath(); g.arc(180, 270, 95, 0, 7); g.fill(); g.fillRect(150, 160, 60, 30); g.strokeStyle = '#8a5a30'; g.lineWidth = 7; g.beginPath(); g.moveTo(180, 160); g.bezierCurveTo(200, 120, 240, 130, 250, 95); g.stroke();
  g.fillStyle = '#ffb030'; g.beginPath(); g.arc(254, 88, 16, 0, 7); g.fill(); g.fillStyle = '#fff3c0'; g.beginPath(); g.arc(254, 88, 7, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(150, 240, 26, 0, 7); g.fill();
  g.fillStyle = '#b2391f'; g.font = `900 50px ${FONT}`; g.textAlign = 'center'; g.fillText('ANARCHISTS!', 192, 72); });
const drawBadTank = () => canvasTex(384, 448, (g) => { g.fillStyle = '#f4ecdc'; g.fillRect(0, 0, 384, 448); g.strokeStyle = INK; g.lineWidth = 8; g.strokeRect(6, 6, 372, 436);
  g.fillStyle = '#4a3324'; g.fillRect(100, 150, 184, 230); g.beginPath(); g.moveTo(92, 150); g.lineTo(192, 100); g.lineTo(292, 150); g.closePath(); g.fill();
  g.strokeStyle = '#f4ecdc'; g.lineWidth = 5; g.beginPath(); g.moveTo(180, 160); g.lineTo(200, 210); g.lineTo(172, 250); g.lineTo(205, 300); g.lineTo(185, 370); g.stroke();
  g.fillStyle = '#2a1307'; for (const x of [130, 250]) { g.beginPath(); g.moveTo(x, 380); g.lineTo(x + 18, 420); g.lineTo(x - 18, 420); g.closePath(); g.fill(); }
  g.fillStyle = '#b2391f'; g.font = `900 46px ${FONT}`; g.textAlign = 'center'; g.fillText('BAD TANK', 192, 72); });
const drawPuff = (rgb: string, a: number) => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(0.6, `rgba(${rgb},${a * 0.7})`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const drawBoards = () => canvasTex(256, 256, (g) => { g.fillStyle = '#9a7048'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#8e663f' : '#a47a50'; g.fillRect(0, i * 32, 256, 30); g.fillStyle = '#5e3e26'; g.fillRect(0, i * 32 + 30, 256, 2); g.fillRect((i * 97) % 256, i * 32, 2, 30); } });
const drawWater = () => canvasTex(256, 256, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(160,160,160,0.6)'; g.lineWidth = 4; g.lineCap = 'round';
  for (let i = 0; i < 14; i++) { const x = (i * 71) % 256, y = (i * 37) % 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 6, x + 28, y); g.stroke(); } });
const drawGloss = () => canvasTex(256, 256, (g) => { g.fillStyle = BROWN; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(150,96,60,0.55)'; g.lineWidth = 5; g.lineCap = 'round'; const rnd = R(9);
  for (let i = 0; i < 16; i++) { const x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 20, y - 8, x + 44, y + 2); g.stroke(); } });
const drawHat = () => canvasTex(128, 64, (g) => { g.fillStyle = '#3a2a22'; g.beginPath(); g.ellipse(64, 46, 60, 14, 0, 0, 7); g.fill(); g.fillRect(30, 10, 68, 38); g.fillStyle = '#7a2f2a'; g.fillRect(30, 34, 68, 8); });

type Extra = Record<'wave' | 'waveL' | 'flood' | 'stain' | 'drip' | 'steel' | 'steelD' | 'paintB' | 'crack' | 'gauge' | 'water' | 'boards' | 'wood' | 'woodD' | 'iron' | 'hill' | 'hull' | 'sail' | 'white' |
  'panel' | 'seal' | 'officeWall' | 'bp' | 'bpS' | 'bomb' | 'badTank' | 'books' | 'red' | 'blue' | 'dust' | 'hat' | 'paper', THREE.Material>;
export const useSetData = () => {
  const m = useMats();
  return useMemo(() => {
    const water = drawWater(); water.wrapS = water.wrapT = THREE.RepeatWrapping; water.repeat.set(40, 26);
    const boards = drawBoards(); boards.wrapS = boards.wrapT = THREE.RepeatWrapping; boards.repeat.set(6, 5);
    const gloss = drawGloss(); gloss.wrapS = gloss.wrapT = THREE.RepeatWrapping; gloss.repeat.set(30, 6);
    const wg = drawGloss(); wg.wrapS = wg.wrapT = THREE.RepeatWrapping; wg.repeat.set(0.18, 0.3);
    const panel = drawPanel(); panel.wrapS = panel.wrapT = THREE.RepeatWrapping; panel.repeat.set(4, 1.4);
    const ow = drawOfficeWall(); ow.wrapS = ow.wrapT = THREE.RepeatWrapping; ow.repeat.set(6, 3);
    const x: Extra = {
      wave: tone('#ffffff', {map: wg}, 1), waveL: tone(BROWN_L, {}, 1), flood: tone('#ffffff', {map: gloss}, 1),
      stain: new THREE.MeshBasicMaterial({color: '#2a1408', transparent: true, opacity: 0.72, depthWrite: false}),
      drip: new THREE.MeshBasicMaterial({color: '#24110a', transparent: true, opacity: 1}),
      steel: lookToon({color: '#9aa2ac'}), steelD: lookToon({color: '#5a626c'}), paintB: tone('#4a3324'),
      crack: new THREE.MeshBasicMaterial({map: drawCrack(), transparent: true, depthWrite: false, opacity: 0}),
      gauge: lookToon({map: drawGauge(), emissive: '#202020'}),
      water: lookToon({map: water, color: '#3f86b0'}), boards: lookToon({map: boards}), wood: tone('#6e5440'), woodD: tone('#463428'), iron: lookToon({color: '#34323a'}),
      hill: lookToon({color: '#7f9fb0'}), hull: lookToon({color: '#2f4f6a'}), sail: lookToon({color: '#f4ecd6'}), white: lookToon({color: '#f4ecdc'}),
      panel: lookToon({map: panel}), seal: lookToon({map: drawSeal(), emissive: '#2a1a04'}), officeWall: lookToon({map: ow}),
      bp: lookToon({map: drawBlueprint(false), emissive: '#0a1a30'}), bpS: lookToon({map: drawBlueprint(true), emissive: '#0a1a30'}),
      bomb: lookToon({map: drawBomb(), emissive: '#2a2418'}), badTank: lookToon({map: drawBadTank(), emissive: '#2a2418'}), books: tone('#3a2a20'),
      red: lookToon({color: '#b2391f'}), blue: new THREE.MeshBasicMaterial({color: '#3a8ad0'}),
      dust: new THREE.MeshBasicMaterial({map: drawPuff('70,44,28', 0.8), transparent: true, depthWrite: false, side: THREE.DoubleSide}),
      hat: new THREE.MeshBasicMaterial({map: drawHat(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide}), paper: lookToon({color: '#f4ecdc'}),
    };
    return {m, x};
  }, [m]);
};
type D = ReturnType<typeof useSetData>;
type P = {d: D; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};
type V3 = [number, number, number];
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 32), plane = new THREE.PlaneGeometry(1, 1), sph = new THREE.SphereGeometry(1, 14, 10);
const cone = new THREE.ConeGeometry(1, 1, 32), ring = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true);
const B: React.FC<{m: THREE.Material | THREE.Material[]; p: V3; s: V3; g?: THREE.BufferGeometry; r?: V3; sh?: boolean}> = ({m, p, s, g = box, r, sh = true}) =>
  <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const Rod: React.FC<{m: THREE.Material; a: V3; b: V3; r: number}> = ({m, a, b, r}) => { const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), L = d.length();
  return <mesh geometry={cyl} material={m} position={A.clone().lerp(Bv, 0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())} scale={[r, L, r]} />; };
const face = (cam: THREE.Vector3, p: V3) => Math.atan2(cam.x - p[0], cam.z - p[2]);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** a hand-painted sign on a post (one or two lines), popping in with k */
const plaqueCache = new Map<string, THREE.Material>();
const plaqueMat = (a: string, b: string) => { const key = a + '|' + b; if (!plaqueCache.has(key)) plaqueCache.set(key, lookToon({map: drawPlaque(b ? [[a, 1.5, '#b2391f'], [b, 1.5, INK]] : [[a, 1, '#b2391f']], {w: 768, h: 384, bg: '#f4ecd6', border: '#241726'}), emissive: '#2a2418'})); return plaqueCache.get(key)!; };
const Plaque: React.FC<{p: V3; a: string; b: string; k: number; s?: number; x: Extra; cam: THREE.Vector3}> = ({p, a, b, k, s = 1, x, cam}) => k <= 0 ? null : (<group position={p} rotation={[0, face(cam, p) * 0.6, 0.04]} scale={pop(k) * s}>
  <B m={x.woodD} p={[0, 0.6, -0.03]} s={[0.06, 1.2, 0.05]} />
  <B m={[x.woodD, x.woodD, x.woodD, x.woodD, plaqueMat(a, b), x.woodD]} p={[0, 1.42, 0]} s={[1.1, 0.55, 0.03]} />
</group>);

/** the wave: a curling crest profile (front at x = 0) extruded in five lumps across the street, each a little ahead / behind and taller /
 *  lower than the next so it reads as a rolling mass, not a wall; behind it the flood stays ~1 m deep */
const waveGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(-70, 0); s.lineTo(-70, 1.0); s.lineTo(-14, 1.4);
  s.quadraticCurveTo(-6, 2.0, -3.6, 4.4); s.quadraticCurveTo(-2.0, 7.0, 0.2, 7.6); s.quadraticCurveTo(1.6, 7.7, 2.0, 6.6);
  s.quadraticCurveTo(2.1, 5.7, 1.3, 5.6); s.quadraticCurveTo(0.6, 5.7, 0.6, 5.0); s.quadraticCurveTo(0.9, 3.0, 2.2, 0.0); s.lineTo(-70, 0);
  return new THREE.ExtrudeGeometry(s, {depth: 3.8, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.5, bevelSegments: 3, curveSegments: 10});
})();
const crestGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(-2.4, 6.4); s.quadraticCurveTo(-1.6, 7.45, 0.2, 7.75); s.quadraticCurveTo(1.7, 7.85, 2.12, 6.6); s.quadraticCurveTo(1.6, 7.35, 0.2, 7.45); s.quadraticCurveTo(-1.4, 7.15, -2.4, 6.4);
  return new THREE.ExtrudeGeometry(s, {depth: 3.6, bevelEnabled: false, curveSegments: 8});
})();
const SEG: [number, number, number, number][] = [[4.1, 0, 1, 0], [7.7, -1.1, 0.86, 1.3], [11.3, 0.7, 1.08, 2.1], [14.9, -0.6, 0.92, 3.4], [18.4, 0.5, 1.0, 4.6]];   // z0, dx, height, phase
const Wave: React.FC<{x: Extra; xf: number; f: number; cam: THREE.Vector3}> = ({x, xf, f, cam}) => (<group>
  {SEG.map(([z0, dx, sy, ph], i) => <group key={i} position={[xf + dx + Math.sin(f * 0.21 + ph) * 0.35, 0, z0]} scale={[1, sy * (1 + Math.sin(f * 0.27 + ph) * 0.04), 1]}>
    <mesh geometry={waveGeo} material={x.wave} castShadow receiveShadow />
    <mesh geometry={crestGeo} material={x.waveL} position={[0.04, 0.02, 0.1]} />
  </group>)}
  {/* blobs thrown ahead of the crest */}
  {Array.from({length: 26}, (_, i) => { const t = (f * 0.045 + i * 0.173) % 1, z = 4.6 + (i * 7.31) % 17, h = 5 + (i % 5) * 0.7;
    return <B key={i} m={i % 3 ? x.wave : x.waveL} g={sph} p={[xf + 1.2 + t * (2.5 + (i % 4)), h * (1 - t) + 6 * t * (1 - t) * 0.6, z]} s={[0.28 - t * 0.12, 0.24 - t * 0.1, 0.28 - t * 0.12]} sh={false} />; })}
  {Array.from({length: 7}, (_, i) => { const z = 5 + i * 2.6; return <mesh key={'d' + i} geometry={plane} material={x.dust} position={[xf + 2.4, 0.9 + (i % 2) * 0.4, z]} rotation={[0, face(cam, [xf, 0, z]), i]} scale={2.2 + (i % 3) * 0.5} />; })}
</group>);

/** the street after: brown flood across both sidewalks, stains on the facades, hats and a crate on the surface */
const Flood: React.FC<{x: Extra; st: Stage; f: number}> = ({x, st, f}) => {
  (x.flood as THREE.MeshToonMaterial).map?.offset.set(f * 0.0002, 0); (x.wave as THREE.MeshToonMaterial).map?.offset.set(0, f * 0.004);
  return (<group>
    {st.flood > 0 && <B m={x.flood} g={plane} p={[0, 0.42, 13.06]} s={[100, 17.9, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />}
    {st.stain > 0 && <>
      <mesh geometry={plane} material={x.stain} position={[0, 1.25, 4.14]} scale={[100, 2.5, 1]} renderOrder={2} />
      <mesh geometry={plane} material={x.stain} position={[0, 1.25, 21.98]} rotation={[0, Math.PI, 0]} scale={[100, 2.5, 1]} renderOrder={2} />
    </>}
    {st.hats > 0 && [[1.2, 8.8, 0.2], [2.6, 9.4, 1.4], [-0.6, 11.2, 2.6], [4.8, 10.4, 0.9], [-2.4, 9.0, 2.0]].map(([hx, hz, r], i) => <group key={i} position={[hx, 0.45 + Math.sin(f * 0.08 + i) * 0.01, hz]} rotation={[0, r, 0]}>
      <B m={x.iron} g={cyl} p={[0, 0.04, 0]} s={[0.2, 0.02, 0.2]} sh={false} /><B m={x.iron} g={cyl} p={[0, 0.1, 0]} s={[0.12, 0.12, 0.12]} sh={false} />
    </group>)}
    {st.hats > 0 && <group position={[-1.6, 0.42, 12.4]} rotation={[0.1, 0.5, 0.15]}><B m={x.wood} p={[0, 0.1, 0]} s={[0.7, 0.4, 0.5]} /></group>}
  </group>);
};

/** the harbor wharf: plank deck, pilings, bollards, a moored boat, hills across the water (the water's tint follows harborBrown) */
const Wharf: React.FC<{x: Extra; st: Stage; f: number}> = ({x, st, f}) => {
  const wm = x.water as THREE.MeshToonMaterial; wm.map?.offset.set(f * 0.0006, f * 0.0009);
  wm.color.set('#3f86b0').lerp(new THREE.Color('#3a2414'), st.harborBrown);
  const z0 = HZ - 4.5;
  return (<group>
    <B m={x.water} g={plane} p={[0, -0.05, HZ - 80]} s={[320, 152, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
    {[-1, 1].map((sx) => <B key={sx} m={x.water} g={plane} p={[sx * 40, -0.05, HZ + 8]} s={[60, 25, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />)}
    <B m={x.boards} p={[0, -0.15, HZ + 3]} s={[20, 0.3, 15]} />
    <B m={x.woodD} p={[0, -0.12, z0]} s={[20, 0.16, 0.12]} />
    {Array.from({length: 9}, (_, i) => <B key={i} m={x.woodD} g={cyl} p={[-9 + i * 2.25, -0.1, z0 - 0.05]} s={[0.14, 0.5, 0.14]} />)}
    {[-6.4, 4.1].map((bx) => <group key={bx} position={[bx, 0, z0 + 0.35]}><B m={x.iron} g={cyl} p={[0, 0.18, 0]} s={[0.12, 0.36, 0.12]} /><B m={x.iron} g={cyl} p={[0, 0.38, 0]} s={[0.17, 0.06, 0.17]} /></group>)}
    <group position={[7.5, -0.05, HZ - 9]} rotation={[0, -0.3, Math.sin(f * 0.05) * 0.02]}>
      <B m={x.hull} p={[0, 0.35, 0]} s={[4.2, 0.7, 1.4]} /><B m={x.white} p={[0, 0.72, 0]} s={[4.3, 0.08, 1.5]} /><B m={x.wood} p={[-0.6, 1.05, 0]} s={[1.4, 0.6, 1.0]} />
      <B m={x.woodD} g={cyl} p={[0.8, 2.6, 0]} s={[0.06, 3.8, 0.06]} sh={false} /><B m={x.sail} p={[1.5, 2.6, 0]} s={[1.3, 2.6, 0.02]} />
    </group>
    {[[-60, -150, 26, 7], [-15, -165, 34, 10], [35, -155, 30, 8], [80, -140, 26, 6]].map(([hx, hz, r, h], i) => <B key={'h' + i} m={x.hill} g={sph} p={[hx, -1, hz]} s={[r, h, 10]} sh={false} />)}
  </group>);
};

/** the tank: riveted bands, cone roof, ladder; leaks streak down its front until the paint line covers them; the level gauge; cracks */
const LEAKS: [number, number, number][] = [[0.15, 6.8, 0.9], [-0.25, 5.2, 0.7], [0.55, 7.6, 1.0], [-0.6, 4.4, 0.8], [0.9, 3.6, 0.6]];
const TankWhole: React.FC<{x: Extra; st: Stage}> = ({x, st}) => {
  const ph = st.paint * TH;
  (x.drip as THREE.MeshBasicMaterial).opacity = 1 - st.paint;
  const rollerY = Math.max(0.6, ph), ra = 0.62, rx = TK[0] + Math.sin(ra) * (TR + 0.12), rz = TK[2] + Math.cos(ra) * (TR + 0.12);
  return (<group>
    <group position={TK}>
      <B m={x.steel} g={cyl} p={[0, TH / 2, 0]} s={[TR, TH, TR]} />
      {ph > 0.01 && <B m={x.paintB} g={cyl} p={[0, ph / 2, 0]} s={[TR + 0.015, ph, TR + 0.015]} />}
      {Array.from({length: 6}, (_, i) => <B key={i} m={st.paint * TH > 0.6 + i * 1.6 ? x.paintB : x.steelD} g={ring} p={[0, 0.6 + i * 1.6, 0]} s={[TR + 0.03, 0.06, TR + 0.03]} sh={false} />)}
      <mesh geometry={cone} material={st.paint >= 1 ? x.paintB : x.steel} position={[0, TH + 0.5, 0]} scale={[TR + 0.1, 1.0, TR + 0.1]} castShadow />
      {/* ladder on the right side */}
      <group rotation={[0, 1.35, 0]}><group position={[0, 0, TR + 0.15]}>
        {[-0.22, 0.22].map((lx) => <B key={lx} m={x.iron} p={[lx, TH / 2, 0]} s={[0.04, TH, 0.04]} sh={false} />)}
        {Array.from({length: 22}, (_, i) => <B key={'r' + i} m={x.iron} p={[0, 0.3 + i * 0.4, 0]} s={[0.44, 0.03, 0.03]} sh={false} />)}
      </group></group>
    </group>
    {LEAKS.map(([a, y0, wd], i) => { const L = y0 * clamp01(st.leak * 1.3 - i * 0.08), ax = TK[0] + Math.sin(a) * (TR + 0.03), az = TK[2] + Math.cos(a) * (TR + 0.03);
      return L > 0.05 && st.paint < 1 && <mesh key={'lk' + i} geometry={box} material={x.drip} position={[ax, y0 - L / 2, az]} rotation={[0, a, 0]} scale={[0.09 * wd, L, 0.02]} />; })}
    {st.leak > 0.5 && st.paint < 1 && LEAKS.map(([a], i) => <B key={'pd' + i} m={x.drip} g={cyl} p={[TK[0] + Math.sin(a) * (TR + 0.3), 0.01, TK[2] + Math.cos(a) * (TR + 0.3)]} s={[0.35, 0.02, 0.25]} sh={false} />)}
    {st.roller > 0 && <group>
      <Rod m={x.woodD} a={[0.75, 1.15, HZ + 2.5]} b={[rx, rollerY, rz]} r={0.025} />
      <B m={x.paintB} g={cyl} p={[rx, rollerY, rz]} s={[0.1, 0.5, 0.1]} r={[0, 0, Math.PI / 2]} />
    </group>}
    {st.gauge > 0 && <group position={[GX, 0, GZ]} rotation={[0, GA, 0]}>
      <B m={[x.woodD, x.woodD, x.woodD, x.woodD, x.gauge, x.woodD]} p={[0, 4.6, 0]} s={[0.42, 8.8, 0.04]} />
      <mesh geometry={plane} material={x.blue} position={[-0.08, 0.2 + 0.08 * pop(st.gauge), 0.022]} scale={[0.2, 0.16 * pop(st.gauge), 1]} />
    </group>}
  </group>);
};
/** the burst: rivets fly, cracks run, then the staves fall outward and the molasses spreads */
const NS = 18;
const TankBurst: React.FC<{x: Extra; st: Stage; f: number; cam: THREE.Vector3}> = ({x, st, f, cam}) => {
  const b = st.burst, eb = 1 - Math.pow(1 - b, 3), wseg = 2 * Math.PI * TR / NS + 0.02;
  (x.crack as THREE.MeshBasicMaterial).opacity = st.crack * (1 - b);
  const rnd = R(3), fly = Array.from({length: NS}, () => 0.6 + rnd() * 0.9);
  return (<group>
    {Array.from({length: NS}, (_, i) => { const a = (i + 0.5) * 2 * Math.PI / NS, k = fly[i], out = eb * 4.5 * k, tilt = eb * (1.2 + 0.35 * k), spin = eb * (i % 2 ? 0.4 : -0.4) * k;
      return <group key={i} position={[TK[0] + Math.sin(a) * (TR + out), 0, TK[2] + Math.cos(a) * (TR + out)]} rotation={[0, a, 0]}>
        <group rotation={[tilt, 0, spin]}><B m={x.paintB} p={[0, TH / 2, 0]} s={[wseg, TH, 0.1]} /></group>
      </group>; })}
    <mesh geometry={cone} material={x.paintB} position={[TK[0] + eb * 1.5, TH + 0.5 - eb * (TH - 0.2), TK[2] - eb * 1.0]} rotation={[eb * 0.8, 0, eb * 0.5]} scale={[TR + 0.1, 1.0, TR + 0.1]} castShadow />
    <mesh geometry={plane} material={x.crack} position={[TK[0] + 0.3, TH * 0.42, TK[2] + TR + 0.09]} scale={[2.6, TH * 0.84, 1]} renderOrder={3} />
    {/* rivets popping off before the burst */}
    {st.crack > 0 && b < 0.5 && Array.from({length: 14}, (_, i) => { const t = ((f * 0.07 + i * 0.29) % 1), a = 0.6 * Math.sin(i * 2.1), y = 1.5 + (i * 0.53) % 6;
      return <B key={'rv' + i} m={x.steelD} g={sph} p={[TK[0] + Math.sin(a) * (TR + 0.1 + t * 2.2), y - t * t * 2, TK[2] + Math.cos(a) * (TR + 0.1 + t * 2.2)]} s={[0.07, 0.07, 0.07]} sh={false} />; })}
    {/* the column of molasses collapsing as the flood spreads over the deck */}
    {b > 0 && <>
      <B m={x.wave} g={cyl} p={[TK[0], (TH * (1 - eb) ** 2 + 0.5) / 2, TK[2]]} s={[TR * (0.96 + eb * 0.8), TH * (1 - eb) ** 2 + 0.5, TR * (0.96 + eb * 0.8)]} />
      <B m={x.flood} g={cyl} p={[TK[0], 0.2, TK[2]]} s={[TR + eb * 14, 0.4, TR + eb * 14]} sh={false} />
      {Array.from({length: 22}, (_, i) => { const a = i * 2.39, t = clamp01(b * 1.6 - (i % 5) * 0.06), r = TR + t * (4 + (i % 4) * 1.5);
        return <B key={'bl' + i} m={i % 3 ? x.wave : x.waveL} g={sph} p={[TK[0] + Math.sin(a) * r, 1 + (i % 6) * 0.9 + 4 * t * (1 - t), TK[2] + Math.cos(a) * r]} s={[0.4 * (1 - t * 0.5), 0.35 * (1 - t * 0.5), 0.4 * (1 - t * 0.5)]} sh={false} />; })}
      {Array.from({length: 6}, (_, i) => { const a = i * 1.05; return <mesh key={'du' + i} geometry={plane} material={x.dust} position={[TK[0] + Math.sin(a) * (TR + eb * 6), 1.4, TK[2] + Math.cos(a) * (TR + eb * 6)]} rotation={[0, face(cam, TK), i]} scale={3 * eb} />; })}
    </>}
  </group>);
};
/** what's left: staves lying on the deck, the stump of the base */
const TankRuin: React.FC<{x: Extra}> = ({x}) => (<group>
  <B m={x.paintB} g={ring} p={[TK[0], 0.5, TK[2]]} s={[TR, 1.0, TR]} />
  {Array.from({length: 7}, (_, i) => { const a = i * 0.9 + 0.3, r = TR + 2.2 + (i % 3) * 1.1; return <B key={i} m={x.paintB} p={[TK[0] + Math.sin(a) * r, 0.08, TK[2] + Math.cos(a) * r]} s={[1.1, 0.1, 4.2]} r={[0, a + 0.4, 0.05]} />; })}
</group>);

/** the room behind the panelled wall: a courtroom (bench, seal, two easels) or the engineer's office (drafting table, blueprints) */
const Room: React.FC<{x: Extra; st: Stage}> = ({x, st}) => {
  const court = st.room === 'court';
  return (<group>
    <B m={court ? x.panel : x.officeWall} p={[0, 1.8, -2.2]} s={[7.9, 3.6, 0.1]} />
    <B m={x.woodD} p={[0, 0.45, -2.13]} s={[7.9, 0.9, 0.06]} />
    {[-2.2, 2.2].map((px) => <group key={px} position={[px, 0, -1.4]}><B m={x.woodD} p={[0, 0.85, 0]} s={[0.92, 1.7, 0.72]} /><B m={x.books} p={[0, 0.85, 0.02]} s={[0.84, 1.56, 0.7]} /></group>)}
    <group position={[-2.4, 0, 1.6]}><B m={x.woodD} p={[0, 0.9, 0]} s={[1.8, 1.8, 0.92]} /></group>
    {court && <>
      <B m={x.seal} g={cyl} p={[0, 2.75, -2.12]} s={[0.55, 0.04, 0.55]} r={[Math.PI / 2, 0, 0]} />
      <group position={BENCH}><B m={x.woodD} p={[0, 0.47, 0]} s={[2.0, 0.94, 0.5]} /><B m={x.wood} p={[0, 0.96, 0.02]} s={[2.15, 0.06, 0.62]} />
        {[-0.6, 0, 0.6].map((px) => <B key={px} m={x.wood} p={[px, 0.47, 0.26]} s={[0.5, 0.7, 0.02]} sh={false} />)}</group>
      {([[-1.5, x.bomb, st.easelA], [1.5, x.badTank, st.easelB]] as [number, THREE.Material, number][]).map(([ex, mat, k]) => k > 0 && <group key={ex} position={[ex, 0, -0.2]} rotation={[0, -ex * 0.15, 0]} scale={pop(k)}>
        {[[-0.32, 0.12, 0.12], [0.32, 0.12, -0.12]].map(([lx, lz, rz], i) => <B key={i} m={x.woodD} p={[lx, 0.8, lz]} s={[0.05, 1.7, 0.05]} r={[-0.12, 0, rz]} />)}
        <B m={x.woodD} p={[0, 0.85, -0.28]} s={[0.05, 1.7, 0.05]} r={[0.3, 0, 0]} />
        <B m={[x.woodD, x.woodD, x.woodD, x.woodD, mat, x.woodD]} p={[0, 1.3, 0.08]} s={[0.78, 0.9, 0.03]} r={[-0.12, 0, 0]} />
      </group>)}
    </>}
    {!court && <>
      {[-1.1, 1.1].map((px) => <B key={px} m={x.bp} p={[px, 2.2, -2.13]} s={[1.1, 0.8, 0.02]} />)}
      <group position={DESK}>
        {[[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]].map(([a, b], i) => <B key={i} m={x.woodD} p={[a, 0.45, b]} s={[0.05, 0.9, 0.05]} />)}
        <group position={[0, 0.98, 0]} rotation={[0.45, 0, 0]}>
          <B m={x.wood} p={[0, 0, 0]} s={[1.25, 0.05, 0.8]} />
          <B m={st.stamp > 0.5 ? x.bpS : x.bp} g={plane} p={[0, 0.03, 0]} s={[1.0, 0.72, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
        </group>
      </group>
    </>}
  </group>);
};

export const SetBefore: React.FC<P> = ({d, f, st, cam, tod}) => {
  const x = d.x;
  return (<>
    <Set m={d.m} f={f} /><Town tod={tod} /><StreetClock hours={st.clock} />
    {st.cars.map((c, i) => <Car key={i} c={c} />)}
    <ThingsView t={st.things} f={f} cam={cam} />
    {st.wave !== null && <Wave x={x} xf={st.wave} f={f} cam={cam} />}
    {(st.flood > 0 || st.stain > 0) && <Flood x={x} st={st} f={f} />}
    {st.wharf && <Wharf x={x} st={st} f={f} />}
    {st.tank === 'whole' && <TankWhole x={x} st={st} />}
    {st.tank === 'burst' && <TankBurst x={x} st={st} f={f} cam={cam} />}
    {st.tank === 'ruin' && <TankRuin x={x} />}
    {st.room && <Room x={x} st={st} />}
    {st.signs.map((g, i) => <Plaque key={i} p={g.p} a={g.a} b={g.b} k={g.k} s={g.s} x={x} cam={cam} />)}
  </>);
};
export const SetAfter: React.FC<P> = () => null;
export type {Mats};
