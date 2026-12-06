// Marathon set: the downtown street on a hot afternoon in 1904: START and FINISH banners on poles across the road, the one water
// barrel on the sidewalk, dust from the cars, three stray dogs, the trainers' two bottles, and today's drug-test table.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {lookToon} from '../../engine/look/look';
import {drawPlaque, INK} from '../../engine/look/draw';
import {useMats, Set, type Mats} from '../../engine/kits/grocery/store';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {Car, ThingsView} from '../../engine/kits/downtown/street';
import {pop} from '../../engine/core/clock';
import {START, FINISH, BARREL, TEST, type Stage, type Dog} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};

const FONT = '"Archivo Black", Impact, sans-serif';
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
// browns and greys bypass lookColor (it lifts and saturates browns to orange): set raw
const tone = (hex: string, o: THREE.MeshToonMaterialParameters = {}, gloss = 0) => { const m = lookToon(o, gloss); m.color.set(hex); return m; };
const drawBanner = (text: string) => canvasTex(1024, 160, (g) => { g.fillStyle = '#f4ecd6'; g.fillRect(0, 0, 1024, 160); g.strokeStyle = '#b2391f'; g.lineWidth = 14; g.strokeRect(7, 7, 1010, 146);
  g.fillStyle = '#b2391f'; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(70 + i * 884, 80, 22, 0, 7); g.fill(); }
  g.fillStyle = INK; g.font = `900 104px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 86); });
const drawPuff = (rgb: string, a: number) => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(0.6, `rgba(${rgb},${a * 0.7})`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const drawLabel = (kind: 'poison' | 'brandy') => canvasTex(128, 128, (g) => { g.fillStyle = kind === 'poison' ? '#f4ecd6' : '#e9b64a'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(4, 4, 120, 120);
  if (kind === 'poison') { g.fillStyle = INK; g.beginPath(); g.arc(64, 54, 26, 0, 7); g.fill(); g.fillRect(48, 72, 32, 14); g.fillStyle = '#f4ecd6'; g.beginPath(); g.arc(54, 52, 7, 0, 7); g.arc(74, 52, 7, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.moveTo(30, 96); g.lineTo(98, 118); g.moveTo(98, 96); g.lineTo(30, 118); g.stroke(); }
  else { g.fillStyle = '#7a2f2a'; g.font = `900 40px ${FONT}`; g.textAlign = 'center'; g.fillText('XXX', 64, 80); } });

type Extra = Record<'pole' | 'start' | 'finish' | 'cloth' | 'wood' | 'woodD' | 'iron' | 'water' | 'tin' | 'dust' | 'black' | 'glassG' | 'glassA' | 'cork' | 'labelP' | 'labelB' |
  'white' | 'table' | 'clip' | 'paper' | 'carRed' | 'brass' | 'seat' | 'tire' | 'cream', THREE.Material>;
export const useSetData = () => {
  const m = useMats();
  return useMemo(() => {
    const x: Extra = {
      pole: lookToon({color: '#f4ecdc'}), start: lookToon({map: drawBanner('START'), emissive: '#2a2418'}), finish: lookToon({map: drawBanner('FINISH'), emissive: '#2a2418'}),
      cloth: lookToon({color: '#f4ecd6'}), wood: tone('#7a5a3e'), woodD: tone('#4a3626'), iron: tone('#34323a'), water: new THREE.MeshBasicMaterial({color: '#4a9ad0'}),
      tin: lookToon({color: '#b8c0c8'}), dust: new THREE.MeshBasicMaterial({map: drawPuff('222,204,168', 0.32), transparent: true, depthWrite: false, side: THREE.DoubleSide}),
      black: new THREE.MeshBasicMaterial({color: '#141018'}), glassG: tone('#2f5a3a', {}, 1), glassA: tone('#8a4a1a', {}, 1), cork: tone('#a07850'),
      labelP: lookToon({map: drawLabel('poison'), emissive: '#2a2418'}), labelB: lookToon({map: drawLabel('brandy'), emissive: '#2a2418'}),
      white: lookToon({color: '#f4f4f0'}), table: tone('#6e5440'), clip: tone('#8a6a48'), paper: lookToon({color: '#f8f6ee'}),
      carRed: lookToon({color: '#a8322a'}, 1), brass: lookToon({color: '#e0b44a'}, 1), seat: tone('#3a2a22'), tire: tone('#24202a'), cream: lookToon({color: '#f2e3c0'}),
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

/** a hand-painted sign on a post (one or two lines), popping in with k */
const plaqueCache = new Map<string, THREE.Material>();
const plaqueMat = (a: string, b: string) => { const key = a + '|' + b; if (!plaqueCache.has(key)) plaqueCache.set(key, lookToon({map: drawPlaque(b ? [[a, 1.5, '#b2391f'], [b, 1.5, INK]] : [[a, 1, '#b2391f']], {w: 768, h: 384, bg: '#f4ecd6', border: '#241726'}), emissive: '#2a2418'})); return plaqueCache.get(key)!; };
const Plaque: React.FC<{p: V3; a: string; b: string; k: number; s?: number; x: Extra; cam: THREE.Vector3}> = ({p, a, b, k, s = 1, x, cam}) => k <= 0 ? null : (<group position={p} rotation={[0, face(cam, p) * 0.6, 0.04]} scale={pop(k) * s}>
  <B m={x.woodD} p={[0, 0.6, -0.03]} s={[0.06, 1.2, 0.05]} />
  <B m={[x.woodD, x.woodD, x.woodD, x.woodD, plaqueMat(a, b), x.woodD]} p={[0, 1.42, 0]} s={[1.1, 0.55, 0.03]} />
</group>);

/** a cloth banner on two poles across the road (text on both faces, read from up and down the road) */
const Banner: React.FC<{x: Extra; bx: number; mat: THREE.Material; f: number}> = ({x, bx, mat, f}) => (<group position={[bx, 0, 0]}>
  {[8.6, 14.2].map((z) => <group key={z}><B m={x.pole} g={cyl} p={[0, 1.7, z]} s={[0.06, 3.4, 0.06]} /><B m={x.iron} g={cyl} p={[0, 0.04, z]} s={[0.16, 0.08, 0.16]} /></group>)}
  <group position={[0, 2.95, 11.4]} rotation={[Math.sin(f * 0.07) * 0.03, 0, 0]}>
    <B m={[mat, mat, x.cloth, x.cloth, x.cloth, x.cloth]} p={[0, 0, 0]} s={[0.04, 0.78, 5.0]} />
  </group>
  {/* bunting along the top rope */}
  <B m={x.iron} p={[0, 3.36, 11.4]} s={[0.02, 0.02, 5.6]} sh={false} />
  {Array.from({length: 11}, (_, i) => <mesh key={i} geometry={plane} material={i % 2 ? x.cloth : x.labelB} position={[0, 3.26, 8.9 + i * 0.5]} rotation={[0, Math.PI / 2, Math.PI / 4]} scale={0.16} />)}
</group>);

/** the water stop: a barrel, a tin cup, a bucket */
const Barrel: React.FC<{x: Extra}> = ({x}) => (<group position={BARREL}>
  <B m={x.wood} g={cyl} p={[0, 0.43, 0]} s={[0.32, 0.86, 0.32]} />
  {[0.12, 0.74].map((y) => <B key={y} m={x.iron} g={cyl} p={[0, y, 0]} s={[0.335, 0.05, 0.335]} sh={false} />)}
  <B m={x.water} g={cyl} p={[0, 0.865, 0]} s={[0.29, 0.01, 0.29]} sh={false} />
  <B m={x.tin} g={cyl} p={[0.12, 0.92, 0.1]} s={[0.05, 0.1, 0.05]} />
  <group position={[0.55, 0, 0.15]}><B m={x.tin} g={cyl} p={[0, 0.16, 0]} s={[0.15, 0.32, 0.15]} /><B m={x.water} g={cyl} p={[0, 0.3, 0]} s={[0.13, 0.01, 0.13]} sh={false} /></group>
</group>);

/** a stray dog at full gallop (local +z forward) */
const DogV: React.FC<{d: Dog}> = ({d}) => {
  const m = useMemo(() => tone(d.col), [d.col]), t = d.t, bob = Math.abs(Math.sin(t)) * 0.06;
  const legs: [number, number, number][] = [[-0.08, 0.2, 0], [0.08, 0.2, Math.PI], [-0.08, -0.2, Math.PI], [0.08, -0.2, 0]];
  return (<group position={d.p} rotation={[0, d.ry, 0]}>
    <group position={[0, bob, 0]} rotation={[Math.sin(t * 2) * 0.06, 0, 0]}>
      <B m={m} g={sph} p={[0, 0.44, 0]} s={[0.15, 0.15, 0.33]} />
      <B m={m} g={sph} p={[0, 0.62, 0.34]} s={[0.13, 0.12, 0.14]} />
      <B m={m} g={sph} p={[0, 0.57, 0.48]} s={[0.065, 0.06, 0.1]} />
      <B m={MATS_BLACK} g={sph} p={[0, 0.58, 0.58]} s={[0.035, 0.03, 0.03]} sh={false} />
      {[-0.07, 0.07].map((ex) => <group key={ex}><B m={MATS_BLACK} g={sph} p={[ex, 0.66, 0.45]} s={[0.022, 0.022, 0.022]} sh={false} /><B m={m} g={sph} p={[ex, 0.73, 0.31]} s={[0.035, 0.08, 0.03]} r={[-0.3, 0, ex * 3]} /></group>)}
      <group position={[0, 0.52, -0.3]} rotation={[-0.7 + Math.sin(t * 3) * 0.3, 0, 0]}><B m={m} g={cyl} p={[0, 0, -0.12]} s={[0.025, 0.26, 0.025]} r={[Math.PI / 2, 0, 0]} /></group>
    </group>
    {legs.map(([lx, lz, ph], i) => <group key={i} position={[lx, 0.34 + bob, lz]} rotation={[Math.sin(t + ph) * 0.7, 0, 0]}><B m={m} g={cyl} p={[0, -0.16, 0]} s={[0.035, 0.32, 0.035]} /></group>)}
  </group>);
};
const MATS_BLACK = new THREE.MeshBasicMaterial({color: '#141018'});

/** a trainer's bottle held up: green glass with a skull label, or amber brandy */
const Bottle: React.FC<{x: Extra; p: V3; kind: 'poison' | 'brandy'; k: number; cam: THREE.Vector3}> = ({x, p, kind, k, cam}) => k <= 0 ? null : (
  <group position={p} rotation={[0, face(cam, p), 0.12]} scale={pop(k) * 1.6}>
    <B m={kind === 'poison' ? x.glassG : x.glassA} g={cyl} p={[0, 0, 0]} s={[0.06, 0.2, 0.06]} />
    <B m={kind === 'poison' ? x.glassG : x.glassA} g={cyl} p={[0, 0.14, 0]} s={[0.025, 0.09, 0.025]} />
    <B m={x.cork} g={cyl} p={[0, 0.2, 0]} s={[0.022, 0.03, 0.022]} sh={false} />
    <mesh geometry={plane} material={kind === 'poison' ? x.labelP : x.labelB} position={[0, 0, 0.062]} scale={[0.09, 0.1, 1]} />
  </group>);

/** a 1904 open touring car (front +x): red body, brass lamps, spoked wheels, two bench seats; who rides in it is staged as people */
const OpenCar: React.FC<{x: Extra; p: V3; spin: number}> = ({x, p, spin}) => (<group position={p}>
  <mesh geometry={plane} material={MATS_SHADOW} position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[3.4, 1.6, 1]} />
  <B m={x.carRed} p={[-0.15, 0.62, 0]} s={[2.7, 0.36, 1.3]} />
  <B m={x.carRed} p={[1.25, 0.82, 0]} s={[0.75, 0.42, 1.0]} />
  <B m={x.brass} p={[1.64, 0.82, 0]} s={[0.05, 0.4, 0.9]} />
  {[0.3, -0.85].map((sx) => <group key={sx}><B m={x.seat} p={[sx, 0.86, 0]} s={[0.55, 0.12, 1.22]} /><B m={x.seat} p={[sx - 0.3, 1.08, 0]} s={[0.1, 0.55, 1.22]} /></group>)}
  <B m={x.carRed} p={[-1.42, 0.92, 0]} s={[0.12, 0.3, 1.3]} />
  <B m={x.iron} g={cyl} p={[0.72, 1.05, -0.3]} s={[0.025, 0.5, 0.025]} r={[0, 0, 0.5]} />
  <B m={x.iron} g={cyl} p={[0.62, 1.27, -0.3]} s={[0.17, 0.02, 0.17]} r={[0, 0, 0.5]} sh={false} />
  {[-0.38, 0.38].map((z) => <B key={z} m={x.brass} g={sph} p={[1.68, 1.08, z]} s={[0.09, 0.09, 0.09]} />)}
  {[[1.05, 0.72], [1.05, -0.72], [-1.05, 0.72], [-1.05, -0.72]].map(([wx, wz], i) => <group key={i} position={[wx, 0.42, wz]}>
    <B m={x.iron} g={sph} p={[0, 0.22, 0]} s={[0.46, 0.12, 0.2]} sh={false} />
    <group rotation={[Math.PI / 2, 0, 0]}><group rotation={[0, spin, 0]}>
      <B m={x.tire} g={cyl} p={[0, 0, 0]} s={[0.4, 0.1, 0.4]} />
      <B m={x.cream} g={cyl} p={[0, 0, 0]} s={[0.3, 0.11, 0.3]} />
      {[0, 1, 2, 3].map((k) => <B key={k} m={x.carRed} p={[0, 0, 0]} s={[0.56, 0.12, 0.04]} r={[0, k * Math.PI / 4, 0]} sh={false} />)}
      <B m={x.brass} g={cyl} p={[0, 0, 0]} s={[0.07, 0.13, 0.07]} sh={false} />
    </group></group>
  </group>)}
</group>);
const MATS_SHADOW = new THREE.MeshBasicMaterial({color: '#000000', transparent: true, opacity: 0.22, depthWrite: false});

/** today: a folding table with sample cups and a clipboard */
const TestTable: React.FC<{x: Extra}> = ({x}) => (<group position={TEST}>
  <B m={x.table} p={[0, 0.76, 0]} s={[1.1, 0.04, 0.7]} />
  <B m={x.white} p={[0, 0.66, 0.36]} s={[1.12, 0.22, 0.01]} sh={false} />
  {[[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]].map(([a, b], i) => <B key={i} m={x.iron} p={[a, 0.38, b]} s={[0.04, 0.76, 0.04]} />)}
  {[-0.3, -0.18, -0.06].map((cx) => <B key={cx} m={x.white} g={cyl} p={[cx, 0.84, 0.1]} s={[0.04, 0.11, 0.04]} />)}
  <group position={[0.25, 0.79, 0.05]} rotation={[0, -0.2, 0]}><B m={x.clip} p={[0, 0, 0]} s={[0.26, 0.015, 0.34]} /><B m={x.paper} p={[0, 0.01, 0.01]} s={[0.22, 0.01, 0.28]} sh={false} /></group>
</group>);

export const SetBefore: React.FC<P> = ({d, f, st, cam, tod}) => {
  const x = d.x;
  return (<>
    <Set m={d.m} f={f} /><Town tod={tod} /><StreetClock hours={st.clock} />
    {st.cars.map((c, i) => <Car key={i} c={c} />)}
    <ThingsView t={st.things} f={f} cam={cam} />
    {st.start > 0 && <Banner x={x} bx={START} mat={x.start} f={f} />}
    {st.finish > 0 && <Banner x={x} bx={FINISH} mat={x.finish} f={f} />}
    {st.barrel > 0 && <Barrel x={x} />}
    {st.testTable > 0 && <TestTable x={x} />}
    {st.openCar && <OpenCar x={x} p={st.openCar.p} spin={st.openCar.spin} />}
    {st.dogs.map((g, i) => <DogV key={i} d={g} />)}
    {st.bottles.map((b, i) => <Bottle key={i} x={x} p={b.p} kind={b.kind} k={b.k} cam={cam} />)}
    {st.dust.map((u, i) => u.a > 0.02 && <mesh key={'du' + i} geometry={plane} material={x.dust} position={u.p} rotation={[0, face(cam, u.p), i]} scale={u.s * (0.6 + 0.8 * u.a)} renderOrder={5} />)}
    {st.signs.map((g, i) => <Plaque key={i} p={g.p} a={g.a} b={g.b} k={g.k} s={g.s} x={x} cam={cam} />)}
  </>);
};
export const SetAfter: React.FC<P> = () => null;
export type {Mats};
