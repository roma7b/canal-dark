// No-parachute set, built in the kit's style (flat toon materials, ink outlines): a night sky with a four-engine bomber,
// clouds, searchlights and fire; the burning fuselage with the parachute pack; a snowy pine forest with the wreck.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {LOOK_RAMP as ramp, type Tod} from '../../engine/look/look';
import {shotAt} from '../../engine/core/clock';
import type {Stage} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};
export const TITLE: [string, string] = ['NO PARACHUTE.', '18,000 FEET.'];
export const CTA = 'Send this to someone who loves history';
export const useSetData = () => null;
type P = {d: any; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};
export const NIGHT = new Set(['hook', 'intro', 'hit', 'chute', 'jump', 'fall', 'woke', 'hurt', 'q', 'trees']);

const INK = '#241726', FONT = '"Archivo Black", Impact, sans-serif';
const cv = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const toon = (color: string, o: THREE.MeshToonMaterialParameters = {}) => new THREE.MeshToonMaterial({gradientMap: ramp, color, ...o});
const inkMat = new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide});
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const pop = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2));
const faceY = (cam: THREE.Vector3, p: number[]) => Math.atan2(cam.x - p[0], cam.z - p[2]);
const glowTex = (() => { if (typeof document === 'undefined') return null as any; const c = cv(128, 128), g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return tex(c); })();
const card = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, bg: string) => { const c = cv(w, h), g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g); g.lineWidth = Math.max(6, w / 50); g.strokeStyle = INK; g.strokeRect(3, 3, w - 6, h - 6); return tex(c); };

const M = (() => { if (typeof document === 'undefined') return null as any; return {
  hull: toon('#7d8a6a'), hullD: toon('#5c6650'), belly: toon('#2c3028'), glass: new THREE.MeshToonMaterial({gradientMap: ramp, color: '#cfe4f4', transparent: true, opacity: 0.18, depthWrite: false}),
  prop: toon('#26222a'), cloud: toon('#8a94b8'), cloudD: toon('#c8d0e8'), snow: toon('#eef3fa'), pine: toon('#2f5a3f'), pineD: toon('#24483a'), trunk: toon('#4a3a2e'), white: new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}),
  fire: new THREE.SpriteMaterial({map: glowTex, color: '#ff8a2a', blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
  fire2: new THREE.SpriteMaterial({map: glowTex, color: '#ffd23f', blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
  smoke: new THREE.SpriteMaterial({map: glowTex, color: '#3a3640', transparent: true, opacity: 0.55, depthWrite: false}),
  beam: new THREE.MeshBasicMaterial({color: '#fff2c0', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false}),
  wall: toon('#6b6a5a', {side: THREE.BackSide}), floor: toon('#4a4038'), rib: toon('#5a5848'), port: new THREE.MeshBasicMaterial({color: '#1a2350'}),
  pack: new THREE.MeshToonMaterial({gradientMap: ramp, map: card(256, 180, (g) => { g.fillStyle = INK; g.font = `900 40px ${FONT}`; g.fillText('PARACHUTE', 128, 92); }, '#a8925a')}), packS: toon('#8a7648'),
  char: toon('#2a2420'),
  cert: new THREE.MeshBasicMaterial({side: THREE.DoubleSide, toneMapped: false, map: card(512, 640, (g) => {
    g.fillStyle = '#7a5a2a'; g.fillRect(24, 24, 464, 6); g.fillRect(24, 610, 464, 6);
    g.fillStyle = INK; g.font = `900 58px ${FONT}`; g.fillText('CERTIFICATE', 256, 92);
    g.font = `900 30px ${FONT}`; ['This airman fell', '18,000 FEET', 'without a parachute', 'and survived.'].forEach((t, i) => { g.font = `900 ${i === 1 ? 54 : 30}px ${FONT}`; g.fillStyle = i === 1 ? '#b2391f' : INK; g.fillText(t, 256, 200 + i * 70 + (i > 1 ? 10 : 0)); });
    g.fillStyle = '#a89c84'; for (let r = 0; r < 3; r++) g.fillRect(70, 500 + r * 24, 372, 8);
    g.strokeStyle = '#b2391f'; g.lineWidth = 6; g.beginPath(); g.arc(400, 560, 40, 0, Math.PI * 2); g.stroke(); }, '#f6edd6')}),
}; })();
const box = new THREE.BoxGeometry(1, 1, 1), sph = new THREE.SphereGeometry(1, 18, 12), ico = new THREE.IcosahedronGeometry(1, 1), cone = new THREE.ConeGeometry(1, 1, 10), plane = new THREE.PlaneGeometry(1, 1);
const cylX = new THREE.CylinderGeometry(1, 1, 1, 22).rotateZ(Math.PI / 2), coneX = new THREE.ConeGeometry(1, 1, 22).rotateZ(Math.PI / 2), beamG = new THREE.ConeGeometry(1, 1, 16, 1, true);
/** a mesh with an ink outline (inverted hull) */
const O: React.FC<{g: THREE.BufferGeometry; m: THREE.Material; p?: number[]; s?: number[] | number; r?: number[]; ink?: number}> = ({g, m, p = [0, 0, 0], s = 1, r = [0, 0, 0], ink = 0.04}) => {
  const sc = Array.isArray(s) ? s : [s, s, s];
  return <group position={p as any} rotation={r as any}><mesh geometry={g} material={m} scale={sc as any} castShadow />{ink > 0 && <mesh geometry={g} material={inkMat} scale={sc.map((v) => v + ink * 2) as any} />}</group>;
};

// ---------- the bomber (nose +x, 21 m long, 31 m span); piece = only the rear section (the wreck) ----------
const Bomber: React.FC<{f: number; fire: number; piece?: boolean}> = ({f, fire, piece}) => (<group>
  {!piece && <><O g={cylX} m={M.hull} p={[1, 0, 0]} s={[17, 1.05, 1.05]} /><O g={sph} m={M.hull} p={[9.6, 0, 0]} s={[1.6, 1.05, 1.05]} />
    <O g={sph} m={M.glass} p={[10.6, -0.1, 0]} s={0.75} ink={0.02} /><O g={sph} m={M.glass} p={[5.2, 1.0, 0]} s={[1.3, 0.55, 0.6]} ink={0.02} />
    {[-1, 1].map((sd) => <group key={sd}>
      <O g={box} m={M.hullD} p={[1.2, -0.2, sd * 8]} s={[3.2, 0.25, 14]} r={[0, sd * 0.06, 0]} />
      {[3.5, 7.2].map((z) => <group key={z} position={[2.4 - z * 0.05, -0.1, sd * z]}><O g={cylX} m={M.hull} s={[3, 0.5, 0.5]} /><O g={coneX} m={M.belly} p={[1.7, 0, 0]} s={[0.4, 0.35, 0.35]} ink={0.02} />
        <group position={[1.95, 0, 0]} rotation={[f * 1.9 + z, 0, 0]}>{[0, 1, 2].map((b) => <mesh key={b} geometry={box} material={M.prop} rotation={[(b * Math.PI * 2) / 3, 0, 0]} scale={[0.06, 2.0, 0.2]} />)}</group></group>)}
    </group>)}</>}
  {piece && <O g={cylX} m={M.hull} p={[-6.5, 0, 0]} s={[8, 1.05, 1.05]} />}
  <O g={coneX} m={M.hull} p={[-10.2, 0.15, 0]} s={[-1.4, 0.95, 0.95]} />
  <O g={box} m={M.hullD} p={[-9.8, 0.6, 0]} s={[2.2, 0.18, 10]} />
  {[-1, 1].map((sd) => <O key={sd} g={sph} m={M.hullD} p={[-10, 1.6, sd * 5]} s={[1.2, 1.7, 0.12]} />)}
  <O g={sph} m={M.glass} p={[-11.1, 0.95, 0]} s={0.95} ink={0.012} />
  {fire > 0 && <group>{Array.from({length: 7}, (_, i) => <sprite key={i} material={i % 2 ? M.fire2 : M.fire} position={[1.4 - i * 0.6, 0.4 + Math.sin(f * 0.7 + i) * 0.2, 3.3 + (i % 3) * 0.4]} scale={(2.6 + Math.sin(f * 0.9 + i * 2) * 0.7) * fire} />)}
    {Array.from({length: 10}, (_, i) => { const a = ((f * 0.06 + i / 10) % 1); return <sprite key={'s' + i} material={M.smoke} position={[0.5 - a * 26, 0.6 + a * 4, 3.6 + a * 2]} scale={(1.2 + a * 6) * fire} />; })}</group>}
</group>);

const Clouds: React.FC<{f: number; speed: number; up: number; anchor: number[]}> = ({f, speed, up, anchor}) => (<group>
  {Array.from({length: 46}, (_, i) => {
    const big = 3 + hash(i) * 5;
    let x, y, z;
    if (up > 0) { x = anchor[0] + (hash(i + 1) - 0.5) * 60; z = anchor[2] - 8 - hash(i + 2) * 50; y = anchor[1] + (((hash(i + 3) * 80 + f / 30 * up) % 80) - 40); }
    else { x = ((hash(i + 1) * 160 - f / 30 * speed) % 160 + 160) % 160 - 80; z = -40 + hash(i + 2) * 80; y = -10 - hash(i + 3) * 6; }
    return <group key={i} position={[x, y, z]}>{[0, 1, 2].map((k) => <mesh key={k} geometry={ico} material={k ? M.cloudD : M.cloud} position={[(k - 1) * big * 0.7, k === 1 ? big * 0.3 : 0, 0]} scale={big * (k === 1 ? 1 : 0.75)} />)}</group>;
  })}
</group>);
const Stars: React.FC = () => <group>{Array.from({length: 220}, (_, i) => { const a = hash(i) * Math.PI * 2, b = 0.08 + hash(i + 9) * 1.3, r = 300;
  return <mesh key={i} geometry={sph} material={M.white} position={[Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r - 30, Math.sin(a) * Math.cos(b) * r]} scale={0.5 + hash(i + 4) * 0.6} />; })}</group>;
const Pine: React.FC<{p: number[]; s: number; hit?: number}> = ({p, s, hit = -1}) => {
  const shake = hit >= 0 && hit < 1.2 ? Math.sin(hit * 30) * 0.12 * (1 - hit / 1.2) : 0;
  return <group position={p as any} scale={s} rotation={[0, 0, shake]}>
    <O g={new THREE.CylinderGeometry(0.15, 0.22, 1.2, 8)} m={M.trunk} p={[0, 0.6, 0]} ink={0.02} />
    {[0, 1, 2].map((k) => <O key={k} g={cone} m={k % 2 ? M.pineD : M.pine} p={[0, 1.6 + k * 1.05, 0]} s={[1.5 - k * 0.38, 1.9, 1.5 - k * 0.38]} />)}
    <O g={cone} m={M.snow} p={[0, 4.15, 0]} s={[0.42, 0.55, 0.42]} ink={0.02} />
  </group>;
};
const Forest: React.FC<{f: number; night: boolean}> = ({f, night}) => {
  const trees = useMemo(() => { const o: [number, number, number][] = []; for (let i = 0; i < 90; i++) { const x = -40 + hash(i) * 80, z = -45 + hash(i + 50) * 42; if (Math.abs(x) < 6 && z > -6) continue; o.push([x, z, 0.9 + hash(i + 7) * 0.7]); } return o; }, []);
  return <group>
    <mesh geometry={plane} material={M.snow} rotation={[-Math.PI / 2, 0, 0]} scale={300} receiveShadow />
    {trees.map(([x, z, s], i) => <Pine key={i} p={[x, 0, z]} s={s} />)}
    {night && <Stars />}
  </group>;
};
const Fuse: React.FC<{f: number}> = ({f}) => (<group>
  <mesh geometry={cylX} material={M.wall} scale={[9, 1.5, 1.5]} position={[0, 0.9, 0]} />
  <O g={box} m={M.floor} p={[0, -0.05, 0]} s={[9, 0.1, 1.6]} ink={0} />
  {[-3.5, -2.1, -0.7, 0.7, 2.1, 3.5].map((x) => <mesh key={x} geometry={new THREE.TorusGeometry(1.48, 0.05, 6, 24)} material={M.rib} position={[x, 0.9, 0]} rotation={[0, Math.PI / 2, 0]} />)}
  {[-2.8, -1.4, 1.4, 2.8].map((x) => <mesh key={x} geometry={new THREE.CircleGeometry(0.16, 16)} material={M.port} position={[x, 1.3, -1.38]} />)}
</group>);
const Pack: React.FC<{p: number[]; burn: number; k: number; f: number; cam: THREE.Vector3}> = ({p, burn, k, f, cam}) => k <= 0.01 ? null : (<group position={p as any} scale={pop(k)}>
  <group rotation={[0, faceY(cam, p) * 0.3, 0]}><O g={box} m={M.packS} s={[0.6, 0.42, 0.3]} ink={0.02} /><mesh geometry={plane} material={M.pack} position={[0, 0, 0.152]} scale={[0.56, 0.38, 1]} />
    {burn > 0.7 && <O g={box} m={M.char} p={[0.12, 0.12, 0.16]} s={[0.3, 0.16, 0.02]} ink={0} />}</group>
  {burn > 0 && burn < 1.01 && k >= 1 && Array.from({length: 6}, (_, i) => <sprite key={i} material={i % 2 ? M.fire2 : M.fire} position={[(i - 2.5) * 0.1, 0.25 + Math.abs(Math.sin(f * 0.5 + i)) * 0.25, 0.1]} scale={(0.35 + Math.sin(f * 0.8 + i * 2) * 0.12) * (burn < 1 ? 1.5 : 0)} />)}
</group>);
const Burst: React.FC<{p: number[]; t: number}> = ({p, t}) => t < 0 || t > 1.6 ? null : (<group position={p as any}>
  {Array.from({length: 14}, (_, i) => { const a = (i / 14) * Math.PI * 2, r = t * (1.2 + hash(i) * 0.8); return <mesh key={i} geometry={ico} material={M.snow} position={[Math.cos(a) * r, 0.2 + t * (1.6 + hash(i + 3)) - t * t * 1.4, Math.sin(a) * r * 0.6]} scale={(0.18 + hash(i + 5) * 0.15) * (1 - t / 1.6)} />; })}
</group>);
const Snowfall: React.FC<{f: number; cam: THREE.Vector3}> = ({f, cam}) => <group>{Array.from({length: 160}, (_, i) => { const sp = 0.012 + hash(i + 3) * 0.01;
  return <mesh key={i} geometry={sph} material={M.white} position={[cam.x + (hash(i) - 0.5) * 14, 6 - ((hash(i + 11) * 6 + f * sp) % 6), cam.z - 1 - hash(i + 7) * 12]} scale={0.025 + hash(i + 5) * 0.02} />; })}</group>;

export const SetBefore: React.FC<P> = ({f, st, cam}) => { const pr = st.props, night = NIGHT.has(shotAt(f).name);
  if (st.world === 'sky') return (<>
    <Stars />
    {pr.bomber && <group position={pr.bomber.p} rotation={[pr.bomber.roll ?? 0, pr.bomber.ry ?? 0, 0]} scale={pr.bomber.s}><Bomber f={f} fire={pr.bomber.fire} /></group>}
    {pr.clouds && <Clouds f={f} speed={pr.clouds.speed} up={pr.clouds.up} anchor={[0, 0, 0]} />}
    {[[-30, -60, -40, 0.25], [20, -60, -70, -0.2], [50, -60, -20, 0.35]].map(([x, y, z, a], i) => <mesh key={i} geometry={beamG} material={M.beam} position={[x, y + 45, z]} rotation={[0, 0, a + Math.sin(f * 0.01 + i) * 0.1]} scale={[5, 90, 5]} />)}
  </>);
  if (st.world === 'fuse') return <><Fuse f={f} /><pointLight position={[-0.6, 1.0, 0]} intensity={18 + Math.sin(f * 0.9) * 6} distance={7} decay={1.4} color={'#ff9a40'} /></>;
  return (<>
    <Forest f={f} night={night} />
    {pr.wreck && <group position={pr.wreck.p} rotation={[0.05, -0.5, -0.15]} scale={0.8}><group position={[6, 0.6, 0]}><Bomber f={0} fire={0} piece /></group></group>}
    {pr.tree && <Pine p={pr.tree.p} s={1.6} hit={pr.tree.hit} />}
    {pr.drift && <O g={sph} m={M.snow} p={pr.drift.p} s={[0.9, 0.35, 0.8]} ink={0.02} />}
  </>);
};
export const SetAfter: React.FC<P> = ({f, st, cam}) => { const pr = st.props; return (<>
  {pr.pack && <Pack p={pr.pack.p} burn={pr.pack.burn} k={pr.pack.k} f={f} cam={cam} />}
  {pr.thud && <Burst p={pr.thud.p} t={pr.thud.t} />}
  {pr.tree && pr.tree.hit >= 0 && pr.tree.hit < 1.2 && Array.from({length: 10}, (_, i) => { const t = pr.tree!.hit; return <mesh key={i} geometry={box} material={M.trunk} position={[pr.tree!.p[0] - 0.4 + hash(i) * 0.8 + (hash(i + 1) - 0.5) * t * 2, 4.5 - t * 3 - t * t * 2 + hash(i + 2), pr.tree!.p[2] + 0.6]} rotation={[t * 8 + i, t * 5, i]} scale={[0.04, 0.4, 0.04]} />; })}
  {pr.cert && pr.cert.k > 0 && <group position={pr.cert.p} rotation={[0, faceY(cam, pr.cert.p), -0.05]}><mesh geometry={plane} material={M.cert} scale={[0.8 * pop(pr.cert.k), 1.0 * pop(pr.cert.k), 1]} /></group>}
  {st.snow > 0 && <Snowfall f={f} cam={cam} />}
</>); };
