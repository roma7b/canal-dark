// Giannini set: the grocery kit re-lettered as the little Bank of Italy (1906), the downtown street burning after the quake, the
// produce wagon with a cut-out horse, the hot vault behind a marble wall, the wharf with the barrel-and-plank desk, the scaffolds of the
// rebuild and the giant bank that rises behind the little one.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {lookToon} from '../../engine/look/look';
import {drawPlaque, INK} from '../../engine/look/draw';
import {useMats, Set, type Mats} from '../../engine/kits/grocery/store';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {Car, ThingsView} from '../../engine/kits/downtown/street';
import {pop} from '../../engine/core/clock';
import {VAULT, TOWER, HZ, type Stage, type Wagon} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};

const FONT = '"Archivo Black", Impact, sans-serif';
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
/** cartoon flame: a teardrop, white-yellow core to red rim, transparent outside */
const drawFlame = () => canvasTex(128, 256, (g) => {
  const path = (k: number) => { g.beginPath(); g.moveTo(64, 248 - 230 * k); g.bezierCurveTo(64 + 60 * k, 140, 64 + 56 * k, 248, 64, 248); g.bezierCurveTo(64 - 56 * k, 248, 64 - 60 * k, 140, 64, 248 - 230 * k); };
  [[1, '#e8401a'], [0.78, '#ff8a1e'], [0.55, '#ffd24a'], [0.3, '#fff3c0']].forEach(([k, c]) => { g.fillStyle = c as string; path(k as number); g.fill(); });
});
const drawPuff = (rgb: string, a: number) => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(0.6, `rgba(${rgb},${a * 0.7})`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
/** bank window glass: dark green with gold lettering */
const drawWindow = () => canvasTex(512, 410, (g) => {
  g.fillStyle = '#1f3a34'; g.fillRect(0, 0, 512, 410); g.fillStyle = 'rgba(255,255,255,0.07)'; g.beginPath(); g.moveTo(40, 0); g.lineTo(170, 0); g.lineTo(60, 410); g.lineTo(-70, 410); g.fill();
  g.textAlign = 'center'; g.fillStyle = '#e9b64a'; g.font = `900 64px ${FONT}`; g.fillText('BANK', 256, 150); g.font = `900 40px ${FONT}`; g.fillText('OF ITALY', 256, 205);
  g.strokeStyle = '#e9b64a'; g.lineWidth = 5; g.beginPath(); g.moveTo(130, 236); g.lineTo(382, 236); g.stroke();
  g.font = `900 30px ${FONT}`; g.fillStyle = '#f6e7b4'; g.fillText('SAVINGS · LOANS', 256, 285);
});
/** chalkboard: who the bank is for */
const drawChalk = () => canvasTex(512, 384, (g) => {
  g.fillStyle = '#2d4036'; g.fillRect(0, 0, 512, 384); g.lineWidth = 18; g.strokeStyle = '#8a5a30'; g.strokeRect(9, 9, 494, 366);
  g.fillStyle = '#f4f1e6'; g.textAlign = 'center'; g.font = `900 54px ${FONT}`; g.fillText('LOANS FOR', 256, 82);
  g.font = `900 46px ${FONT}`; ['FARMERS', 'MERCHANTS', 'WORKERS'].forEach((t, i) => g.fillText(t, 256, 165 + i * 72));
});
const drawSack = () => canvasTex(128, 128, (g) => { g.fillStyle = '#3a2a1a'; g.font = `900 104px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 64, 70); });
const drawSlats = () => canvasTex(256, 192, (g) => { g.fillStyle = '#b07a44'; g.fillRect(0, 0, 256, 192); g.fillStyle = '#7a4e28';
  for (let i = 0; i < 4; i++) g.fillRect(0, 44 + i * 46, 256, 8); g.fillRect(0, 0, 14, 192); g.fillRect(242, 0, 14, 192);
  g.fillStyle = '#f2992a'; g.font = `900 40px ${FONT}`; g.textAlign = 'center'; g.fillText('ORANGES', 128, 112); });
const drawMarble = () => canvasTex(512, 256, (g) => { g.fillStyle = '#efe6d4'; g.fillRect(0, 0, 512, 256); g.strokeStyle = 'rgba(150,130,110,0.35)'; g.lineWidth = 3;
  for (let i = 0; i < 9; i++) { g.beginPath(); let x = i * 60, y = 0; g.moveTo(x, y); while (y < 256) { x += Math.sin(i * 3 + y * 0.05) * 14 + 6; y += 22; g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = '#c8b898'; for (let x = 0; x < 512; x += 128) g.fillRect(x, 0, 4, 256); g.fillRect(0, 0, 512, 4); });
/** red-hot steel: yellow core to deep red rim (vault door face), with bolt ring */
const drawHot = () => canvasTex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 6, 128, 128, 128); r.addColorStop(0, '#ffe08a'); r.addColorStop(0.45, '#ff9a2a'); r.addColorStop(0.85, '#e0461a'); r.addColorStop(1, '#8a1e10'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#7a2412'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.arc(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104, 7, 0, 7); g.fill(); } });
const drawBoards = () => canvasTex(256, 256, (g) => { g.fillStyle = '#9a7048'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#8e663f' : '#a47a50'; g.fillRect(0, i * 32, 256, 30); g.fillStyle = '#5e3e26'; g.fillRect(0, i * 32 + 30, 256, 2); g.fillRect((i * 97) % 256, i * 32, 2, 30); } });
const drawWater = () => canvasTex(256, 256, (g) => { g.fillStyle = '#3f7fa6'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(220,240,255,0.35)'; g.lineWidth = 4; g.lineCap = 'round';
  for (let i = 0; i < 14; i++) { const x = (i * 71) % 256, y = (i * 37) % 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 6, x + 28, y); g.stroke(); } });
const drawFrieze = () => canvasTex(1024, 160, (g) => { g.fillStyle = '#f2ead8'; g.fillRect(0, 0, 1024, 160); g.strokeStyle = '#c8b898'; g.lineWidth = 8; g.strokeRect(4, 4, 1016, 152);
  g.fillStyle = '#b8862e'; g.font = `900 104px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('B  A  N  K', 512, 86); });
/** flat side-view draught horse with a collar (cut-out, like the characters); phase 0/1 = stride, 2 = standing */
const drawHorse = (phase: number) => canvasTex(512, 420, (g) => {
  g.lineJoin = g.lineCap = 'round';
  const f = (col: string, lw = 9) => { g.fillStyle = col; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); };
  const body = '#8a5530', dark = '#5a3420', sw = phase === 2 ? 0 : (phase === 0 ? 0.28 : -0.28);
  for (const [x, back, a] of [[150, 1, sw], [190, 0, -sw], [345, 1, -sw], [385, 0, sw]] as [number, number, number][]) {
    g.save(); g.translate(x, 236); g.rotate(a); g.beginPath(); g.roundRect(-13, -6, 26, 170, 12); f(back ? dark : body); g.beginPath(); g.roundRect(-16, 152, 32, 24, 6); f('#2a1d18', 6); g.restore(); }
  g.beginPath(); g.moveTo(108, 200); g.bezierCurveTo(120, 280, 120, 330, 80, 360); g.lineWidth = 26; g.strokeStyle = INK; g.stroke(); g.lineWidth = 16; g.strokeStyle = dark; g.stroke();
  g.beginPath(); g.ellipse(265, 205, 160, 72, 0, 0, 7); f(body);
  g.beginPath(); g.moveTo(360, 175); g.lineTo(420, 60); g.lineTo(470, 70); g.lineTo(420, 210); g.closePath(); f(body);
  g.beginPath(); g.ellipse(455, 85, 50, 30, 0.5, 0, 7); f(body);
  g.beginPath(); g.moveTo(425, 45); g.lineTo(432, 18); g.lineTo(445, 46); g.closePath(); f(body, 6);
  g.beginPath(); g.moveTo(405, 55); g.bezierCurveTo(380, 110, 370, 150, 360, 185); g.lineWidth = 22; g.strokeStyle = dark; g.stroke();
  g.beginPath(); g.arc(452, 72, 7, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(495, 100, 4, 0, 7); g.fill();
  g.beginPath(); g.ellipse(250, 170, 60, 22, 0, 0, 7); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fill();
  g.beginPath(); g.ellipse(392, 168, 30, 58, -0.45, 0, 7); g.lineWidth = 26; g.strokeStyle = INK; g.stroke(); g.lineWidth = 16; g.strokeStyle = '#2f5a3a'; g.stroke();   // collar
  g.beginPath(); g.moveTo(370, 205); g.lineTo(150, 215); g.lineWidth = 9; g.strokeStyle = '#3a2a22'; g.stroke();   // trace strap
});

type Extra = Record<'flame' | 'smoke' | 'dust' | 'steam' | 'soot' | 'wood' | 'woodD' | 'burlap' | 'gold' | 'orange' | 'leaf' | 'crate' | 'sack' | 'iron' | 'steel' | 'red' | 'marble' | 'marbleD' |
  'vault' | 'boards' | 'water' | 'hill' | 'hull' | 'sail' | 'white' | 'stone' | 'frieze' | 'bisign' | 'bisignC' | 'note' | 'soot2', THREE.Material> & {horse: THREE.Material[]};
export const useSetData = () => {
  const m = useMats();
  return useMemo(() => {
    const bisign = drawPlaque([['BANK OF ITALY', 2.0, '#f6e7b4'], ['SAN FRANCISCO', 0.9, '#e9b64a']], {w: 1024, h: 288, bg: '#27493f', border: '#f6e7b4', inner: '#e9b64a', rivets: true});
    (m as any).sign = lookToon({map: bisign, emissive: '#10201a'});
    (m as any).sign2 = lookToon({map: drawPlaque([['SAN FRANCISCO', 1.2, '#f2e3c0'], ['1906', 1.6, '#f2e3c0']], {w: 512, h: 640, bg: '#2f6f73', border: '#f2e3c0'})});
    (m as any).chalk = lookToon({map: drawChalk()});
    (m as any).disp = new THREE.MeshBasicMaterial({map: drawWindow(), color: new THREE.Color(0.95, 0.92, 0.88)});
    const water = drawWater(); water.wrapS = water.wrapT = THREE.RepeatWrapping; water.repeat.set(40, 26);
    const boards = drawBoards(); boards.wrapS = boards.wrapT = THREE.RepeatWrapping; boards.repeat.set(6, 5);
    const card = (map: THREE.Texture) => new THREE.MeshBasicMaterial({map, transparent: true, depthWrite: false, side: THREE.DoubleSide});
    const x: Extra = {
      flame: new THREE.MeshBasicMaterial({map: drawFlame(), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false}),
      smoke: card(drawPuff('62,54,62', 0.85)), dust: card(drawPuff('196,176,150', 0.7)), steam: card(drawPuff('255,170,120', 0.5)),
      soot: new THREE.MeshBasicMaterial({color: '#1c1412', transparent: true, opacity: 0.8, depthWrite: false}), soot2: new THREE.MeshBasicMaterial({color: '#1c1412', transparent: true, opacity: 0.78, depthWrite: false}),
      wood: lookToon({color: '#8a5a32'}), woodD: lookToon({color: '#5e3e26'}), burlap: lookToon({color: '#c8a060'}), gold: lookToon({color: '#f2c23a', emissive: '#7a5410'}),
      orange: lookToon({color: '#f2892a', emissive: '#4a2006'}), leaf: lookToon({color: '#3f7a3a'}), crate: lookToon({map: drawSlats()}),
      sack: new THREE.MeshBasicMaterial({map: drawSack(), transparent: true, alphaTest: 0.4, depthWrite: false}),
      iron: lookToon({color: '#34323a'}), steel: lookToon({color: '#8f98a4'}), red: lookToon({color: '#b2391f'}),
      marble: lookToon({map: drawMarble()}), marbleD: lookToon({color: '#d8ccb4'}), vault: new THREE.MeshBasicMaterial({map: drawHot(), toneMapped: false}),
      boards: lookToon({map: boards}), water: lookToon({map: water}), hill: lookToon({color: '#7f9fb0'}), hull: lookToon({color: '#2f4f6a'}), sail: lookToon({color: '#f4ecd6'}),
      white: lookToon({color: '#f4ecdc'}), stone: lookToon({color: '#e2d8c4'}), frieze: lookToon({map: drawFrieze(), emissive: '#2a2418'}),
      bisign: lookToon({map: bisign, emissive: '#10201a'}), bisignC: lookToon({map: bisign, color: '#5a4a40'}), note: lookToon({color: '#9fc49a'}),
      horse: [0, 1, 2].map((ph) => new THREE.MeshBasicMaterial({map: drawHorse(ph), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide})),
    };
    return {m, x};
  }, [m]);
};
type D = ReturnType<typeof useSetData>;
type P = {d: D; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};
type V3 = [number, number, number];
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 18), plane = new THREE.PlaneGeometry(1, 1), sph = new THREE.SphereGeometry(1, 14, 10), cone = new THREE.ConeGeometry(1, 1, 4);
const tor = new THREE.TorusGeometry(1, 0.12, 8, 24);
const B: React.FC<{m: THREE.Material | THREE.Material[]; p: V3; s: V3; g?: THREE.BufferGeometry; r?: V3; sh?: boolean}> = ({m, p, s, g = box, r, sh = true}) =>
  <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const face = (cam: THREE.Vector3, p: V3) => Math.atan2(cam.x - p[0], cam.z - p[2]);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** camera-facing flame tongues at p, size k */
const Flames: React.FC<{x: Extra; p: V3; k: number; f: number; cam: THREE.Vector3; seed?: number}> = ({x, p, k, f, cam, seed = 0}) => {
  if (k <= 0) return null;
  const ry = face(cam, p), T = [[-0.42, 0.75], [-0.2, 1.1], [0.02, 1.35], [0.24, 1.05], [0.45, 0.8]];
  return (<group position={p} scale={k}>
    {T.map(([tx, h], i) => { const fl = 0.82 + 0.2 * Math.sin(f * 0.8 + i * 1.7 + seed) + 0.08 * Math.sin(f * 2.1 + i + seed); return <mesh key={i} geometry={plane} material={x.flame} position={[tx, 0.45 * h * fl, 0.01 * i]} rotation={[0, ry, Math.sin(f * 0.5 + i * 2.2 + seed) * 0.08]} scale={[0.42 * h, 0.9 * h * fl, 1]} renderOrder={3} />; })}
  </group>);
};
/** a rising column of puffs (smoke / dust / steam), looping in time */
const Plume: React.FC<{m: THREE.Material; p: V3; f: number; cam: THREE.Vector3; h: number; s0: number; s1: number; n?: number; rate?: number; drift?: number; k?: number}> = ({m, p, f, cam, h, s0, s1, n = 9, rate = 0.006, drift = 0.3, k = 1}) => {
  if (k <= 0) return null;
  const ry = face(cam, p);
  return <group position={p}>{Array.from({length: n}, (_, i) => { const t = (f * rate + i / n + p[0] * 0.013) % 1;
    return <mesh key={i} geometry={plane} material={m} position={[Math.sin(i * 2.4) * s0 * 0.3 + drift * h * t, h * t, Math.cos(i * 1.9) * 0.2]} rotation={[0, ry, i]} scale={k * (s0 + s1 * t)} renderOrder={1} />; })}</group>;
};
/** a hand-painted sign on a post (one or two lines), popping in with k */
const plaqueCache = new Map<string, THREE.Material>();
const plaqueMat = (a: string, b: string) => { const key = a + '|' + b; if (!plaqueCache.has(key)) plaqueCache.set(key, lookToon({map: drawPlaque(b ? [[a, 1.5, '#b2391f'], [b, 1.5, INK]] : [[a, 1, '#b2391f']], {w: 768, h: 384, bg: '#f4ecd6', border: '#241726'}), emissive: '#2a2418'})); return plaqueCache.get(key)!; };
const Plaque: React.FC<{p: V3; a: string; b: string; k: number; s?: number; x: Extra; cam: THREE.Vector3}> = ({p, a, b, k, s = 1, x, cam}) => k <= 0 ? null : (<group position={p} rotation={[0, face(cam, p) * 0.6, 0.04]} scale={pop(k) * s}>
  <B m={x.woodD} p={[0, 0.6, -0.03]} s={[0.06, 1.2, 0.05]} />
  <B m={[x.woodD, x.woodD, x.woodD, x.woodD, plaqueMat(a, b), x.woodD]} p={[0, 1.42, 0]} s={[1.1, 0.55, 0.03]} />
</group>);

/** produce wagon (bed along x, horse to the right), gold sacks, orange crates popping in from above */
const SLOTS: [number, number][] = [[-0.72, -0.27], [-0.18, -0.27], [0.36, -0.27], [-0.72, 0.27], [-0.18, 0.27], [0.36, 0.27]];
const WagonM: React.FC<{x: Extra; w: Wagon; f: number; cam: THREE.Vector3}> = ({x, w, f, cam}) => {
  const roll = -(w.p[0] - 1.4) / 0.42, stride = w.walk ? Math.floor(f / 4) % 2 : 2, hx = w.p[0] + 2.55;
  return (<>
    <group position={w.p}>
      <B m={x.wood} p={[0, 0.85, 0]} s={[2.3, 0.12, 1.2]} />
      {[-0.6, 0.6].map((z) => <B key={z} m={x.woodD} p={[-0.1, 1.04, z]} s={[2.1, 0.26, 0.05]} />)}
      <B m={x.woodD} p={[-1.15, 1.04, 0]} s={[0.05, 0.26, 1.2]} />
      <B m={x.woodD} p={[0.72, 1.22, 0]} s={[0.34, 0.08, 1.0]} /><B m={x.woodD} p={[0.86, 1.42, 0]} s={[0.05, 0.36, 1.0]} />
      {[-0.75, 0.75].map((wx) => [-0.66, 0.66].map((wz) => <group key={wx + ':' + wz} position={[wx, 0.42, wz]} rotation={[0, 0, roll]}>
        <B m={x.woodD} g={tor} p={[0, 0, 0]} s={[0.4, 0.4, 0.5]} r={[0, 0, 0]} />
        {[0, 1, 2].map((i) => <B key={i} m={x.wood} p={[0, 0, 0]} s={[0.78, 0.04, 0.03]} r={[0, 0, i * Math.PI / 3]} sh={false} />)}
        <B m={x.iron} g={cyl} p={[0, 0, 0]} s={[0.07, 0.08, 0.07]} r={[Math.PI / 2, 0, 0]} sh={false} />
      </group>))}
      {[-0.32, 0.32].map((z) => <B key={'sh' + z} m={x.woodD} p={[1.6, 0.78, z]} s={[1.0, 0.04, 0.04]} r={[0, 0, -0.08]} sh={false} />)}
      {SLOTS.map(([sx, sz], i) => { const k = clamp01(w.sacks - i); return k > 0 && <group key={'s' + i} position={[sx, 1.08, sz]} scale={pop(k)}>
        <B m={x.burlap} g={sph} p={[0, 0, 0]} s={[0.22, 0.2, 0.19]} /><B m={x.burlap} g={cyl} p={[0, 0.2, 0]} s={[0.06, 0.1, 0.06]} sh={false} />
        <mesh geometry={plane} material={x.sack} position={[0, 0.01, 0.195]} scale={[0.2, 0.2, 1]} />
      </group>; })}
      {w.sacks >= 6 && [[-0.45, 0.02], [0.1, -0.02], [0.62, 0.05]].map(([gx, gz], i) => <B key={'g' + i} m={x.gold} p={[gx, 1.0, gz]} s={[0.2, 0.07, 0.1]} r={[0, i * 0.6, 0]} sh={false} />)}
      {SLOTS.map(([sx, sz], i) => { const order = [0, 1, 2, 3, 4, 5][i], k = clamp01(w.crates - order); return k > 0 && <group key={'c' + i} position={[sx, 1.12 + (1 - k) * 0.7, sz]} scale={pop(Math.min(1, k * 1.4))}>
        <B m={x.crate} p={[0, 0.0, 0]} s={[0.52, 0.34, 0.5]} />
        {Array.from({length: 9}, (_, j) => <B key={j} m={x.orange} g={sph} p={[-0.16 + (j % 3) * 0.16, 0.22, -0.15 + Math.floor(j / 3) * 0.15]} s={[0.085, 0.08, 0.085]} sh={false} />)}
        {i % 2 === 0 && <B m={x.leaf} p={[0.05, 0.3, 0.02]} s={[0.07, 0.02, 0.04]} r={[0, 0.6, 0.3]} sh={false} />}
      </group>; })}
    </group>
    <mesh geometry={plane} material={x.horse[stride]} position={[hx, 0.98 + (w.walk ? Math.abs(Math.sin(f * 0.4)) * 0.04 : 0), w.p[2]]} rotation={[0, face(cam, [hx, 0, w.p[2]]), 0]} scale={[2.4, 1.97, 1]} />
    {w.walk && <Plume m={x.dust} p={[w.p[0] - 1.3, 0.05, w.p[2] + 0.2]} f={f} cam={cam} h={0.9} s0={0.4} s1={0.8} n={6} rate={0.03} drift={-1.2} />}
  </>);
};

/** the vault room: marble wall in front of the aisles, a round vault door glowing hot, heat puffs */
const VaultRoom: React.FC<{x: Extra; k: number; f: number; cam: THREE.Vector3}> = ({x, k, f, cam}) => {
  const glow = k * (0.75 + 0.25 * Math.sin(f * 0.35));
  (x.vault as THREE.MeshBasicMaterial).color.setRGB(0.75 + 0.25 * glow, 0.7 + 0.3 * glow, 0.7 + 0.3 * glow);
  return (<>
    <B m={x.marble} p={[0, 1.8, -2.2]} s={[7.8, 3.6, 0.1]} />
    {[-3.1, -1.9, 2.6].map((px) => <B key={px} m={x.marbleD} p={[px, 1.8, -2.1]} s={[0.3, 3.6, 0.16]} />)}
    <B m={x.marbleD} p={[0, 3.45, -2.1]} s={[7.8, 0.3, 0.2]} />
    {[-2.2, 2.2].map((px) => <group key={'pd' + px} position={[px, 0, -1.4]}><B m={x.marbleD} p={[0, 0.4, 0]} s={[0.62, 0.8, 0.62]} /><B m={x.marble} p={[0, 0.83, 0]} s={[0.72, 0.06, 0.72]} /></group>)}
    <group position={VAULT} scale={0.9}>
      <B m={x.iron} g={cyl} p={[0, 0, -0.08]} s={[1.2, 0.12, 1.2]} r={[Math.PI / 2, 0, 0]} />
      <B m={x.vault} g={cyl} p={[0, 0, 0.06]} s={[1.02, 0.18, 1.02]} r={[Math.PI / 2, 0, 0]} />
      {Array.from({length: 12}, (_, i) => <B key={i} m={x.steel} g={sph} p={[Math.cos(i * Math.PI / 6) * 0.86, Math.sin(i * Math.PI / 6) * 0.86, 0.16]} s={[0.05, 0.05, 0.03]} sh={false} />)}
      <B m={x.steel} g={tor} p={[0, 0, 0.2]} s={[0.32, 0.32, 0.4]} />
      {[0, 1, 2].map((i) => <B key={'sp' + i} m={x.steel} p={[0, 0, 0.2]} s={[0.66, 0.04, 0.04]} r={[0, 0, i * Math.PI / 3]} sh={false} />)}
    </group>
    {k > 0 && <Plume m={x.steam} p={[VAULT[0], 0.6, VAULT[2] + 0.35]} f={f} cam={cam} h={2.6} s0={0.5} s1={1.1} n={8} rate={0.02} drift={0.05} />}
    {k > 0 && <pointLight position={[VAULT[0], 1.3, VAULT[2] + 1.0]} color="#ff7a3a" intensity={5 * glow} distance={5} decay={2} />}
  </>);
};

/** the wharf: plank deck on the bay, pilings and bollards, a moored boat, hills across the water, the barrel desk */
const Wharf: React.FC<{x: Extra; st: Stage; f: number}> = ({x, st, f}) => {
  (x.water as THREE.MeshToonMaterial).map?.offset.set(f * 0.0006, f * 0.0009);
  const z0 = HZ - 4.5;
  return (<group>
    <B m={x.water} g={plane} p={[0, -0.05, HZ - 80]} s={[320, 152, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
    {[-1, 1].map((sx) => <B key={sx} m={x.water} g={plane} p={[sx * 40, -0.05, HZ + 8]} s={[60, 25, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />)}
    <B m={x.boards} p={[0, -0.15, HZ + 3]} s={[20, 0.3, 15]} />
    <B m={x.woodD} p={[0, -0.12, z0]} s={[20, 0.16, 0.12]} />
    {Array.from({length: 9}, (_, i) => <B key={i} m={x.woodD} g={cyl} p={[-9 + i * 2.25, -0.1, z0 - 0.05]} s={[0.14, 0.5, 0.14]} />)}
    {[-3.4, 4.1].map((bx) => <group key={bx} position={[bx, 0, z0 + 0.35]}><B m={x.iron} g={cyl} p={[0, 0.18, 0]} s={[0.12, 0.36, 0.12]} /><B m={x.iron} g={cyl} p={[0, 0.38, 0]} s={[0.17, 0.06, 0.17]} /></group>)}
    <group position={[-5.2, -0.05, HZ - 7.5]} rotation={[0, 0.25, Math.sin(f * 0.05) * 0.02]}>
      <B m={x.hull} p={[0, 0.35, 0]} s={[4.2, 0.7, 1.4]} /><B m={x.white} p={[0, 0.72, 0]} s={[4.3, 0.08, 1.5]} /><B m={x.wood} p={[-0.6, 1.05, 0]} s={[1.4, 0.6, 1.0]} />
      <B m={x.woodD} g={cyl} p={[0.8, 2.6, 0]} s={[0.06, 3.8, 0.06]} sh={false} /><B m={x.sail} p={[1.5, 2.6, 0]} s={[1.3, 2.6, 0.02]} />
    </group>
    {[[-60, -150, 26, 7], [-15, -165, 34, 10], [35, -155, 30, 8], [80, -140, 26, 6]].map(([hx, hz, r, h], i) => <B key={'h' + i} m={x.hill} g={sph} p={[hx, -1, hz]} s={[r, h, 10]} sh={false} />)}
    {[-0.55, 0.55].map((bx) => <group key={'b' + bx} position={[bx, 0, HZ]}>
      <B m={x.wood} g={cyl} p={[0, 0.45, 0]} s={[0.28, 0.9, 0.28]} />{[0.15, 0.75].map((hy) => <B key={hy} m={x.iron} g={cyl} p={[0, hy, 0]} s={[0.29, 0.05, 0.29]} sh={false} />)}
    </group>)}
    {st.desk > 0 && <group position={[0, 0.95 + (1 - pop(st.desk)) * 0.8, HZ]}><B m={x.wood} p={[0, 0, 0]} s={[1.7, 0.07, 0.5]} /></group>}
    {st.coins > 0 && <group position={[0, 0.99, HZ]} scale={pop(st.coins)}>
      {[[-0.35, 0.05, 3], [-0.2, -0.08, 5], [0.3, 0.06, 2]].map(([cx, cz, nn], i) => Array.from({length: nn}, (_, j) => <B key={i + ':' + j} m={x.gold} g={cyl} p={[cx, 0.012 + j * 0.022, cz]} s={[0.05, 0.02, 0.05]} sh={false} />))}
      <B m={x.note} p={[0.05, 0.005, 0.02]} s={[0.22, 0.01, 0.11]} r={[0, 0.3, 0]} sh={false} />
    </group>}
  </group>);
};

/** wooden scaffold in front of a facade (x0..x1), growing with k */
const Scaffold: React.FC<{x: Extra; x0: number; x1: number; z: number; k: number}> = ({x, x0, x1, z, k}) => {
  if (k <= 0) return null;
  const xs = [x0, (x0 + x1) / 2, x1], up = clamp01(k / 0.5), l1 = clamp01((k - 0.45) / 0.25), l2 = clamp01((k - 0.7) / 0.3);
  return (<group>
    {xs.map((px) => [z, z + 0.6].map((pz) => <B key={px + ':' + pz} m={x.wood} p={[px, 2.15 * up, pz]} s={[0.08, 4.3 * up, 0.08]} />))}
    {l1 > 0 && <group position={[(x0 + x1) / 2, 1.75, z + 0.3]} scale={[1, pop(l1), 1]}><B m={x.wood} p={[0, 0, 0]} s={[x1 - x0 + 0.3, 0.06, 0.62]} /></group>}
    {l2 > 0 && <group position={[(x0 + x1) / 2, 3.45, z + 0.3]} scale={[1, pop(l2), 1]}><B m={x.wood} p={[0, 0, 0]} s={[x1 - x0 + 0.3, 0.06, 0.62]} />
      <B m={x.woodD} p={[(x1 - x0) / 4, -0.85, 0.3]} s={[(x1 - x0) / 2 + 0.3, 0.05, 0.05]} r={[0, 0, 0.62]} /></group>}
  </group>);
};

/** the giant bank: columns, frieze, pediment; rises from the ground with k */
const Tower: React.FC<{x: Extra; k: number}> = ({x, k}) => {
  if (k <= 0) return null;
  const W = 14, Dd = 10;
  return (<group position={[TOWER[0], 0, TOWER[2]]} scale={[1, Math.max(0.02, k), 1]}>
    <B m={x.stone} p={[0, 1.2, 0]} s={[W + 1.2, 2.4, Dd + 1.2]} />
    <B m={x.white} p={[0, 9, -0.6]} s={[W - 0.6, 13.2, Dd - 1.4]} />
    {Array.from({length: 8}, (_, i) => <B key={i} m={x.white} g={cyl} p={[-W / 2 + 0.9 + i * (W - 1.8) / 7, 8.4, Dd / 2 - 0.3]} s={[0.55, 12, 0.55]} />)}
    <B m={[x.stone, x.stone, x.stone, x.stone, x.frieze, x.stone]} p={[0, 15.3, Dd / 2 - 0.2]} s={[W + 0.4, 1.8, 1.2]} />
    <B m={x.stone} p={[0, 15.3, 0]} s={[W + 0.4, 1.8, Dd]} />
    <mesh geometry={cone} material={x.white} position={[0, 18.0, 0]} rotation={[0, Math.PI / 4, 0]} scale={[W * 0.72, 3.6, Dd * 0.72]} castShadow receiveShadow />
    <B m={x.gold} p={[0, 20.2, Dd / 2 - 1.2]} s={[0.12, 1.4, 0.12]} sh={false} />
  </group>);
};

export const SetBefore: React.FC<P> = ({d, f, st, cam, tod}) => {
  const x = d.x, wharf = st.desk > 0 || st.people.some((p) => p.p[2] < -30);
  (x.soot as THREE.MeshBasicMaterial).opacity = 0.82 * st.char;
  return (<>
    <Set m={d.m} f={f} /><Town tod={tod} /><StreetClock hours={st.clock} />
    {st.cars.map((c, i) => <Car key={i} c={c} />)}
    <ThingsView t={st.things} f={f} cam={cam} />
    {/* the Bank of Italy board over the kit sign: swings down when the fire takes the bank */}
    <group position={[-1.8, 4.15, 4.3]} rotation={[0, 0, -1.05 * pop(st.signFall)]}><B m={st.char > 0.5 ? x.bisignC : x.bisign} p={[1.8, -0.45, 0]} s={[3.6, 0.9, 0.05]} /></group>
    {/* soot over the Bank of Italy front and its awning */}
    {st.char > 0 && <mesh geometry={plane} material={x.soot} position={[0, 2.4, 4.4]} scale={[8.2, 4.8, 1]} renderOrder={2} />}
    {st.char > 0 && <mesh geometry={plane} material={x.soot} position={[0, 2.78, 4.72]} rotation={[-0.95, 0, 0]} scale={[8.25, 1.12, 1]} renderOrder={2} />}
    {/* the city burning: smoke columns behind the near row, flames on its roofs */}
    {st.smoke > 0 && [[-11, 7, -4, 1.0], [3.5, 6, -7, 1.3], [9.5, 9, -1.5, 1.0], [15, 9, -3, 1.0], [27, 8, -6, 1.2], [-24, 8, -5, 0.9]].map(([px, py, pz, s], i) =>
      <Plume key={'pl' + i} m={x.smoke} p={[px, py, pz]} f={f} cam={cam} h={18 * s} s0={2.4 * s} s1={6 * s} n={10} rate={0.004} drift={0.25} />)}
    {st.roofFire > 0 && [[4.9, 8.0, 3.6, 2.6], [6.6, 8.0, 3.6, 3.2], [8.4, 8.0, 3.6, 2.6], [5.6, 5.55, 4.3, 0.9], [8.1, 5.55, 4.3, 0.8], [11.2, 11.4, 3.6, 2.6], [13.6, 11.4, 3.6, 2.0], [16.4, 8.0, 3.6, 2.4], [-6.0, 8.0, 3.6, 2.2], [-12.0, 8.0, 3.6, 2.4]].map(([px, py, pz, s], i) =>
      <Flames key={'rf' + i} x={x} p={[px, py - 0.3, pz]} k={s * st.roofFire} f={f} cam={cam} seed={i * 1.3} />)}
    {st.roofFire > 0 && <pointLight position={[10, 9, 6]} color="#ff8a3a" intensity={30 * st.roofFire} distance={18} decay={2} />}
    {/* the Bank of Italy on fire */}
    {st.bankFire > 0 && <>
      {[[-2.4, 0.95, 4.35, 1.5], [2.4, 0.95, 4.35, 1.5], [0, 0.4, 4.3, 1.7], [-2.6, 4.6, 4.0, 2.2], [0.2, 4.7, 4.0, 2.8], [2.8, 4.6, 4.0, 2.1]].map(([px, py, pz, s], i) =>
        <Flames key={'bf' + i} x={x} p={[px, py, pz]} k={s * st.bankFire} f={f} cam={cam} seed={i * 2.1} />)}
      <Plume m={x.smoke} p={[0, 5.5, 3.6]} f={f} cam={cam} h={9} s0={1.6} s1={4} n={9} rate={0.012} drift={0.2} k={st.bankFire} />
      <pointLight position={[0, 2.2, 6.2]} color="#ff9a3a" intensity={14 * st.bankFire * (0.85 + 0.15 * Math.sin(f * 1.3))} distance={9} decay={2} />
    </>}
    {/* rubble after the quake */}
    {st.dust > 0 && [[4.8, 4.5], [7.2, 4.5], [9.4, 4.5], [11.8, 4.5]].map(([dx, dz], i) => <Plume key={'du' + i} m={x.dust} p={[dx, 0.2, dz]} f={f} cam={cam} h={3.2} s0={1.2} s1={2.2} n={6} rate={0.02} drift={0.1} k={st.dust} />)}
    {st.dust > 0 && Array.from({length: 10}, (_, i) => { const t = ((f * 0.05 + i * 0.37) % 1); return <B key={'fd' + i} m={i % 2 ? x.red : x.stone} p={[4.6 + i * 0.8, 7.6 - t * 7.4, 4.35 + (i % 3) * 0.08]} s={[0.18, 0.1, 0.12]} r={[t * 6, i, t * 4]} />; })}
    {st.rubble && [[5.4, 4.7], [9.0, 4.65], [12.6, 4.75], [16.8, 4.7]].map(([rx, rz], i) => <group key={'rb' + i} position={[rx, 0, rz]}>
      {Array.from({length: 7}, (_, j) => <B key={j} m={j % 3 ? x.red : x.stone} p={[Math.sin(j * 2.1 + i) * 0.45, 0.08 + (j % 3) * 0.07, Math.cos(j * 1.7 + i) * 0.22]} s={[0.26, 0.12, 0.14]} r={[j * 0.4, j * 0.9 + i, j * 0.2]} />)}
    </group>)}
    {st.wagon && <WagonM x={x} w={st.wagon} f={f} cam={cam} />}
    <VaultRoom x={x} k={st.vault} f={f} cam={cam} />
    {wharf && <Wharf x={x} st={st} f={f} />}
    <Scaffold x={x} x0={4.6} x1={9.1} z={5.5} k={st.scaffold} />
    {st.hatsChar > 0 && <mesh geometry={plane} material={x.soot2} position={[6.85, 8 - 4 * st.hatsChar, 4.15]} scale={[5.5, 8 * st.hatsChar, 1]} renderOrder={2} />}
    <Tower x={x} k={st.tower} />
    {st.bag && <group position={[2.15, 0, 6.5]}><B m={x.burlap} g={sph} p={[0, 0.36, 0]} s={[0.42, 0.38, 0.36]} /><B m={x.burlap} g={cyl} p={[0, 0.78, 0]} s={[0.1, 0.14, 0.1]} />
      <mesh geometry={plane} material={x.sack} position={[0, 0.38, 0.37]} scale={[0.42, 0.42, 1]} /></group>}
    {st.signs.map((g, i) => <Plaque key={i} p={g.p} a={g.a} b={g.b} k={g.k} s={g.s} x={x} cam={cam} />)}
  </>);
};
export const SetAfter: React.FC<P> = () => null;
export type {Mats};
