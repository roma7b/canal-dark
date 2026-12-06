// Sliced bread set: the grocery kit as the 1928 Chillicothe bakery, the 1930s street (jeweler, bakery), plus the story props:
// the bread slicer (loaf goes in whole, comes out in slices), the inventor's bench, the 1917 fire, the bread stand,
// the "more sliced than unsliced" banner and the housewife's letter.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {lookToon} from '../../engine/look/look';
import {drawPlaque, INK} from '../../engine/look/draw';
import {useMats, Set, type Mats} from '../../engine/kits/grocery/store';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {Car, ThingsView} from '../../engine/kits/downtown/street';
import {pop} from '../../engine/core/clock';
import {JSIGN, type Stage, type Slicer} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};

const FONT = '"Archivo Black", Impact, sans-serif';
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
/** two bars: sliced (long) vs unsliced (short) */
const drawBars = () => canvasTex(1024, 512, (g) => {
  g.fillStyle = '#f6e7b4'; g.fillRect(0, 0, 1024, 512); g.lineWidth = 22; g.strokeStyle = '#b2391f'; g.strokeRect(11, 11, 1002, 490);
  g.fillStyle = INK; g.textAlign = 'center'; g.font = `900 92px ${FONT}`; g.fillText('1933', 512, 112);
  const row = (y: number, label: string, len: number, col: string) => {
    g.textAlign = 'left'; g.fillStyle = INK; g.font = `900 58px ${FONT}`; g.fillText(label, 50, y + 54);
    g.fillStyle = col; g.fillRect(470, y, len, 70); g.lineWidth = 8; g.strokeStyle = INK; g.strokeRect(470, y, len, 70);
  };
  row(170, 'SLICED', 480, '#b2391f'); row(320, 'UNSLICED', 260, '#9a917c');
});
/** a handwritten letter: "Dear Editor," and scribbled lines */
const drawLetter = () => canvasTex(512, 640, (g) => {
  g.fillStyle = '#fbf5e6'; g.fillRect(0, 0, 512, 640); g.lineWidth = 10; g.strokeStyle = INK; g.strokeRect(5, 5, 502, 630);
  g.fillStyle = '#2a3a6a'; g.font = `italic 700 54px Georgia, serif`; g.textAlign = 'left'; g.fillText('Dear Editor,', 40, 92);
  g.strokeStyle = '#2a3a6a'; g.lineWidth = 6; g.lineCap = 'round';
  for (let r = 0; r < 9; r++) { const y = 160 + r * 50, x1 = r === 8 ? 300 : 440 - (r % 3) * 30; g.beginPath(); g.moveTo(40, y);
    for (let x = 40; x < x1; x += 18) g.quadraticCurveTo(x + 6, y - 10 - (x % 5), x + 12, y + ((x / 18) % 2 ? 4 : -2)); g.stroke(); }
  g.fillStyle = '#b2391f'; g.font = `900 46px ${FONT}`; g.fillText('SLICED BREAD!', 40, 612);
});
/** cartoon flame: a teardrop, white-yellow core to red rim, transparent outside */
const drawFlame = () => canvasTex(128, 256, (g) => {
  const path = (k: number) => { g.beginPath(); g.moveTo(64, 248 - 230 * k); g.bezierCurveTo(64 + 60 * k, 140, 64 + 56 * k, 248, 64, 248); g.bezierCurveTo(64 - 56 * k, 248, 64 - 60 * k, 140, 64, 248 - 230 * k); };
  [[1, '#e8401a'], [0.78, '#ff8a1e'], [0.55, '#ffd24a'], [0.3, '#fff3c0']].forEach(([k, c]) => { g.fillStyle = c as string; path(k as number); g.fill(); });
});
const drawPuff = () => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(70,64,78,0.75)'); r.addColorStop(1, 'rgba(70,64,78,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const plaqueCache = new Map<string, THREE.Material>();
const plaqueMat = (a: string, b: string) => { const k = a + '|' + b; if (!plaqueCache.has(k)) plaqueCache.set(k, lookToon({map: drawPlaque([[a, 1.5, '#b2391f'], [b, 1.5, '#b2391f']], {w: 768, h: 384, bg: '#f4ecd6', border: '#241726'}), emissive: '#2a2418'})); return plaqueCache.get(k)!; };
const drawBlueprint = () => canvasTex(256, 192, (g) => {
  g.fillStyle = '#2f5f9e'; g.fillRect(0, 0, 256, 192); g.strokeStyle = '#d8e6f5'; g.lineWidth = 3;
  g.strokeRect(10, 10, 236, 172); g.strokeRect(40, 60, 120, 70); for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(60 + i * 16, 52); g.lineTo(60 + i * 16, 138); g.stroke(); }
  g.beginPath(); g.arc(196, 95, 26, 0, 7); g.stroke(); g.beginPath(); g.moveTo(160, 95); g.lineTo(170, 95); g.stroke();
});

type Extra = {enamel: THREE.Material; trim: THREE.Material; steel: THREE.Material; dark: THREE.Material; crust: THREE.Material; crumb: THREE.Material; wood: THREE.Material;
  flame: THREE.Material; puff: THREE.Material; char: THREE.Material; bars: THREE.Material; letter: THREE.Material; blue: THREE.Material; cloth: THREE.Material; red: THREE.Material; jsign: THREE.Material};
export const useSetData = () => {
  const m = useMats();
  return useMemo(() => {
    (m as any).sign = lookToon({map: drawPlaque([['BAKING COMPANY', 2.0, '#f6e7b4'], ['CHILLICOTHE, MO.', 0.9, '#e9b64a']], {w: 1024, h: 288, bg: '#7a3b22', border: '#f6e7b4', inner: '#e9b64a', rivets: true}), emissive: '#2a1a0a'});
    const x: Extra = {
      enamel: lookToon({color: '#e8e0c8'}), trim: lookToon({color: '#2f6f53'}), steel: lookToon({color: '#a9b2bc'}), dark: lookToon({color: '#34323a'}),
      crust: lookToon({color: '#8a4a1e'}), crumb: lookToon({color: '#fbeacb'}), wood: lookToon({color: '#5e3e26'}), cloth: lookToon({color: '#f4ecd6'}), red: lookToon({color: '#b2391f'}),
      flame: new THREE.MeshBasicMaterial({map: drawFlame(), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false}),
      puff: new THREE.MeshBasicMaterial({map: drawPuff(), transparent: true, depthWrite: false, side: THREE.DoubleSide}),
      char: lookToon({color: '#3a2e2a'}),
      jsign: lookToon({map: drawPlaque([['JEWELER', 2.2, '#f6e7b4'], ['WATCHES & RINGS', 0.8, '#e9b64a']], {w: 1024, h: 256, bg: '#2f3f6a', border: '#f6e7b4', inner: '#e9b64a', rivets: true}), emissive: '#1a1a2a'}),
      bars: lookToon({map: drawBars(), emissive: '#2a1a0a'}), letter: lookToon({map: drawLetter(), emissive: '#2a2418', side: THREE.DoubleSide}), blue: lookToon({map: drawBlueprint()}),
    };
    return {m, x};
  }, [m]);
};
type D = ReturnType<typeof useSetData>;
type P = {d: D; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 18), plane = new THREE.PlaneGeometry(1, 1);
const B: React.FC<{m: THREE.Material | THREE.Material[]; p: [number, number, number]; s: [number, number, number]; g?: THREE.BufferGeometry; r?: [number, number, number]; sh?: boolean}> = ({m, p, s, g = box, r, sh = true}) =>
  <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;

/** a loaf of N slices along x; gaps open slice by slice once cut (cut 0..1), and when fully cut the end slices fall forward to show the crumb */
const Loaf: React.FC<{x: Extra; p: [number, number, number]; cut: number; n?: number}> = ({x, p, cut, n = 10}) => {
  const L = 0.42, t = L / n, mat = [x.crumb, x.crumb, x.crust, x.crust, x.crust, x.crust], cmat = [x.crust, x.crumb, x.crumb];
  const fall = Math.max(0, Math.min(1, (cut - 0.85) / 0.15));
  let off = 0; const out: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const done = cut * n - (n - 1 - i);   // the leading slice (highest x) is cut first
    off += i > 0 ? Math.max(0, Math.min(1, done)) * 0.012 : 0;
    const k = i - (n - 4), tilt = k > 0 ? fall * (0.28 + 0.22 * k) : 0, x0 = p[0] - L / 2 + t * (i + 0.5) + off - 0.05 + (k > 0 ? fall * k * 0.035 : 0);
    out.push(<group key={i} position={[x0 + t / 2, p[1], p[2]]} rotation={[0, 0, -tilt]}><group position={[-t / 2, 0, 0]}>
      <B m={mat} p={[0, 0.06, 0]} s={[t * 0.97, 0.12, 0.17]} /><B m={cmat} g={cyl} p={[0, 0.12, 0]} s={[0.085, t * 0.97, 0.085]} r={[0, 0, Math.PI / 2]} />
    </group></group>);
  }
  return <>{out}</>;
};

/** bread slicer: enamel cabinet, a conveyor bed through an open frame of steel blades, a red handwheel; the loaf rides in whole (left) and out sliced (right) */
const SlicerM: React.FC<{x: Extra; s: Slicer; f: number; burnt?: boolean}> = ({x, s, f, burnt}) => {
  const u = s.u, body = burnt ? x.char : x.enamel, trim = burnt ? x.char : x.trim, run = u > 0 && u < 1;
  const lx = -0.7 + u * 1.4, cut = Math.max(0, Math.min(1, (lx + 0.21) / 0.42));
  return (<group position={s.p} rotation={[0, s.ry, 0]}>
    <B m={body} p={[0, 0.17, 0]} s={[0.56, 0.34, 0.38]} /><B m={trim} p={[0, 0.03, 0]} s={[0.6, 0.06, 0.42]} /><B m={trim} p={[0, 0.33, 0]} s={[0.6, 0.03, 0.42]} />
    <B m={trim} p={[0, 0.18, 0.195]} s={[0.34, 0.12, 0.01]} />
    <B m={x.steel} p={[0, 0.36, 0]} s={[1.5, 0.025, 0.26]} />
    {/* open blade frame: two uprights at the ends of the blade row, a top bar */}
    {[-0.24, 0.24].map((bx) => <B key={bx} m={trim} p={[bx, 0.52, 0]} s={[0.05, 0.32, 0.3]} />)}
    <B m={trim} p={[0, 0.7, 0]} s={[0.56, 0.06, 0.32]} />
    {Array.from({length: 9}, (_, i) => <B key={i} m={x.steel} p={[-0.18 + i * 0.045, 0.52 + (run ? Math.sin(f * 1.4 + i * 0.7) * 0.025 : 0), 0]} s={[0.012, 0.3, 0.27]} sh={false} />)}
    {/* handwheel on the right end, seen edge-on from the front with a red rim */}
    <group position={[0.31, 0.2, 0]} rotation={[run ? f * 0.4 : 0, 0, 0]}>
      <B m={burnt ? x.char : x.red} g={cyl} p={[0, 0, 0]} s={[0.13, 0.03, 0.13]} r={[0, 0, Math.PI / 2]} /><B m={x.steel} p={[0.03, 0.09, 0]} s={[0.04, 0.03, 0.03]} />
    </group>
    {!burnt && <Loaf x={x} p={[lx, 0.375, 0]} cut={cut} />}
  </group>);
};

/** cartoon flames + smoke puffs (camera-facing cards), intensity k 0..1, flicker from f */
const Flames: React.FC<{x: Extra; p: [number, number, number]; k: number; f: number; cam: THREE.Vector3}> = ({x, p, k, f, cam}) => {
  if (k <= 0) return null;
  const ry = Math.atan2(cam.x - p[0], cam.z - p[2]);
  const tongues = [[-0.42, 0.05, 0.75], [-0.2, -0.06, 1.1], [0.02, 0.08, 1.35], [0.24, -0.04, 1.05], [0.45, 0.06, 0.8], [-0.08, 0.16, 0.7], [0.14, -0.14, 0.85]];
  return (<group position={p} scale={k * 1.55}>
    {tongues.map(([tx, tz, h], i) => { const fl = 0.82 + 0.2 * Math.sin(f * 0.8 + i * 1.7) + 0.08 * Math.sin(f * 2.1 + i), sw = Math.sin(f * 0.5 + i * 2.2) * 0.08;
      return <mesh key={i} geometry={plane} material={x.flame} position={[tx, 0.45 * h * fl, tz]} rotation={[0, ry, sw]} scale={[0.42 * h, 0.9 * h * fl, 1]} renderOrder={2} />; })}
    {Array.from({length: 7}, (_, i) => { const t = ((f * 0.011 + i / 7) % 1); return <mesh key={'s' + i} geometry={plane} material={x.puff} position={[Math.sin(i * 2.4) * 0.3 + t * 0.25, 1.1 + t * 2.0, Math.cos(i * 1.9) * 0.2]} rotation={[0, ry, i]} scale={0.5 + t * 1.1} renderOrder={1} />; })}
  </group>);
};

/** a hand-painted sign on a post (two lines), popping in with k */
const Plaque: React.FC<{p: [number, number, number]; a: string; b: string; k: number; x: Extra; cam: THREE.Vector3}> = ({p, a, b, k, x, cam}) => (<group position={p} rotation={[0, Math.atan2(cam.x - p[0], cam.z - p[2]) * 0.6, 0.04]} scale={pop(k)}>
  <B m={x.wood} p={[0, 0.6, -0.03]} s={[0.06, 1.2, 0.05]} />
  <B m={[x.wood, x.wood, x.wood, x.wood, plaqueMat(a, b), x.wood]} p={[0, 1.42, 0]} s={[1.1, 0.55, 0.03]} />
</group>);

const Bench: React.FC<{x: Extra; p: [number, number, number]; burnt: boolean}> = ({x, p, burnt}) => (<group position={p}>
  <B m={burnt ? x.char : x.wood} p={[0, 0.78, 0]} s={[1.3, 0.05, 0.64]} />
  {[[-0.58, -0.26], [0.58, -0.26], [-0.58, 0.26], [0.58, 0.26]].map(([a, b], i) => <B key={i} m={x.wood} p={[a, 0.38, b]} s={[0.06, 0.76, 0.06]} />)}
  {!burnt && <B m={x.blue} p={[0.42, 0.81, 0.12]} s={[0.34, 0.006, 0.25]} r={[0, 0.25, 0]} />}
  {!burnt && <B m={x.blue} g={cyl} p={[0.48, 0.83, -0.18]} s={[0.025, 0.3, 0.025]} r={[0, 0, Math.PI / 2]} />}
</group>);

/** small bread stand: a crate on legs with a cloth and a sliced loaf */
const Stand: React.FC<{x: Extra; p: [number, number, number]}> = ({x, p}) => (<group position={p}>
  <B m={x.wood} p={[0, 0.34, 0]} s={[0.6, 0.68, 0.44]} /><B m={x.cloth} p={[0, 0.69, 0]} s={[0.64, 0.02, 0.48]} />
  <Loaf x={x} p={[0.05, 0.7, 0]} cut={1} />
</group>);

export const SetBefore: React.FC<P> = ({d, f, st, cam, tod}) => (<>
  <Set m={d.m} f={f} /><Town tod={tod} /><StreetClock hours={st.clock} />
  {st.cars.map((c, i) => <Car key={i} c={c} />)}
  <ThingsView t={st.things} f={f} cam={cam} />
  {st.bench && <Bench x={d.x} p={st.bench} burnt={st.fire > 0.5} />}
  {st.slicers.map((s, i) => <SlicerM key={i} x={d.x} s={s} f={f} burnt={st.fire > 0.6} />)}
  {st.bench && <Flames x={d.x} p={[st.bench[0], 0.8, st.bench[2]]} k={st.fire} f={f} cam={cam} />}
  {st.fire > 0 && st.bench && <pointLight position={[st.bench[0], 1.6, st.bench[2] + 0.6]} color="#ff9a3a" intensity={6 * st.fire * (0.85 + 0.15 * Math.sin(f * 1.3))} distance={6} decay={2} />}
  {st.stand && <Stand x={d.x} p={st.stand} />}
  {st.signs.map((g, i) => <Plaque key={i} p={g.p} a={g.a} b={g.b} k={g.k} x={d.x} cam={cam} />)}
  <B m={d.x.jsign} p={[JSIGN[0], JSIGN[1], JSIGN[2]]} s={[4.0, 0.95, 0.06]} />
  {st.banner > 0 && <group position={[0, 5.55, 4.4]} scale={pop(st.banner)}>
    <B m={d.x.bars} p={[0, 0, 0]} s={[4.0, 2.0, 0.08]} />
    {[-1.7, 1.7].map((bx) => <B key={bx} m={d.x.wood} p={[bx, -1.1, -0.05]} s={[0.1, 0.5, 0.1]} />)}
  </group>}
  {st.letter && <mesh geometry={box} material={d.x.letter} position={st.letter.p} rotation={[-0.1, Math.atan2(cam.x - st.letter.p[0], cam.z - st.letter.p[2]), 0.06]} scale={[0.34 * pop(st.letter.k), 0.42 * pop(st.letter.k), 0.004]} />}
</>);
export const SetAfter: React.FC<P> = () => null;
export type {Mats};
