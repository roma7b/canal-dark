// Yes, Virginia set: the downtown block in 1897 dress (no cars, a horse, THE SUN), plus three small rooms in the
// kit's style (home, the Sun's editorial office, a school room) and the story papers (letter, editorial page).
import React from 'react';
import * as THREE from 'three';
import {LOOK_RAMP as ramp, type Tod} from '../../engine/look/look';
import {useMats, Set, type Mats} from '../../engine/kits/grocery/store';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {ThingsView} from '../../engine/kits/downtown/street';
import {HX, OX, SX, type Stage} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};
export const TITLE: [string, string] = ['WHO REALLY WROTE', '"YES, VIRGINIA"?'];
export const CTA = 'Send this to someone who loves history';
export const useSetData = () => useMats();
type P = {d: Mats; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};

const INK = '#241726', FONT = '"Archivo Black", Impact, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
const cv = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const fit = (g: CanvasRenderingContext2D, t: string, size: number, maxW: number, font = FONT) => { let s = size; g.font = `900 ${s}px ${font}`; while (g.measureText(t).width > maxW && s > 10) { s -= 2; g.font = `900 ${s}px ${font}`; } };
const card = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, bg: string, frame = true) => { const c = cv(w, h), g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g); if (frame) { g.lineWidth = Math.max(6, w / 50); g.strokeStyle = INK; g.strokeRect(3, 3, w - 6, h - 6); } return tex(c); };
const toon = (color: string, o: THREE.MeshToonMaterialParameters = {}) => new THREE.MeshToonMaterial({gradientMap: ramp, color, ...o});
const inkMat = new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide});
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const pop = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2));
const faceY = (cam: THREE.Vector3, p: number[]) => Math.atan2(cam.x - p[0], cam.z - p[2]);
const lines = (g: CanvasRenderingContext2D, x0: number, y0: number, w: number, n: number, gap = 22) => { g.fillStyle = '#a89c84'; for (let r = 0; r < n; r++) g.fillRect(x0, y0 + r * gap, w - (r % 4 === 3 ? w * 0.4 : 0), 8); };

const M = (() => { if (typeof document === 'undefined') return null as any;
  const b = (t: THREE.Texture) => new THREE.MeshBasicMaterial({map: t, side: THREE.DoubleSide, toneMapped: false});
  const wall = (base: string, stripe: string) => toon('#ffffff', {map: (() => { const c = cv(256, 256), g = c.getContext('2d')!; g.fillStyle = base; g.fillRect(0, 0, 256, 256); g.fillStyle = stripe; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 10, 256); const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); return t; })()});
  return {
    wallHome: wall('#e9d6b0', '#dcc49a'), wallOffice: wall('#9fb4a0', '#8ea490'), wallSchool: wall('#e8dcc0', '#dccfae'),
    floor: toon('#8a5a32'), floorD: toon('#6b4426'), wood: toon('#7a3b22'), woodL: toon('#a8743a'), trim: toon('#f2e3c0'), cloth: toon('#c8432a'), iron: toon('#2c2a30'),
    glass: new THREE.MeshBasicMaterial({color: '#cfe4f4', toneMapped: false}), lamp: new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 1.4, 1.0)}),
    board: toon('#2f4a3a'), chalk: b(card(512, 300, (g) => { g.fillStyle = '#f4f0e6'; g.font = `900 64px ${SERIF}`; g.fillText('Yes, Virginia...', 256, 120); g.font = `900 40px ${SERIF}`; g.fillText('there is a Santa Claus', 256, 210); }, '#2f4a3a', false)),
    letter: b(card(256, 320, (g) => { g.fillStyle = '#3a4a8a'; g.font = `italic 26px ${SERIF}`; g.textAlign = 'left'; ['Dear Editor,', 'I am 8 years old.', 'Some of my little', 'friends say there is', 'no Santa Claus...', '', 'Virginia'].forEach((t, i) => g.fillText(t, 22, 40 + i * 38)); }, '#fbf6e6')),
    cal: b(card(256, 300, (g) => { g.fillStyle = '#b2391f'; g.fillRect(0, 0, 256, 78); g.fillStyle = '#fbf3e0'; g.font = `900 34px ${FONT}`; g.fillText('SEPTEMBER', 128, 42); g.fillStyle = INK; g.font = `900 110px ${FONT}`; g.fillText('21', 128, 170); g.font = `900 36px ${FONT}`; g.fillText('1897', 128, 258); }, '#fbf3e0')),
    war: b(card(320, 240, (g) => { g.fillStyle = '#d8c8a0'; g.fillRect(18, 18, 284, 204); g.fillStyle = '#6b5a40'; g.beginPath(); g.moveTo(40, 190); g.lineTo(90, 110); g.lineTo(140, 190); g.fill(); g.beginPath(); g.moveTo(130, 190); g.lineTo(175, 120); g.lineTo(220, 190); g.fill();
      g.fillRect(230, 160, 50, 14); g.beginPath(); g.arc(245, 182, 12, 0, 7); g.arc(270, 182, 12, 0, 7); g.fill(); g.fillStyle = INK; g.font = `900 24px ${FONT}`; g.fillText('1863', 160, 52); }, '#7a5a3a')),
    yes: b(card(512, 720, (g) => { g.fillStyle = INK; fit(g, 'THE SUN', 84, 440, SERIF); g.fillText('THE SUN', 256, 66); g.fillRect(24, 112, 464, 6); g.font = `900 18px ${FONT}`; g.fillText('NEW YORK  ·  SEPTEMBER 21, 1897', 256, 134);
      fit(g, 'IS THERE A SANTA CLAUS?', 44, 440); g.fillText('IS THERE A SANTA CLAUS?', 256, 190); lines(g, 30, 230, 452, 5);
      g.fillStyle = '#fffaf0'; g.fillRect(36, 352, 440, 150); g.lineWidth = 5; g.strokeStyle = '#b2391f'; g.strokeRect(36, 352, 440, 150);
      g.fillStyle = '#b2391f'; g.font = `900 46px ${SERIF}`; g.fillText('Yes, VIRGINIA,', 256, 400); g.fillStyle = INK; g.font = `900 36px ${SERIF}`; g.fillText('there is a Santa Claus.', 256, 460); lines(g, 30, 530, 452, 8); }, '#efe6d0')),
    unsigned: b(card(512, 520, (g) => { g.fillStyle = INK; fit(g, 'THE SUN', 70, 440, SERIF); g.fillText('THE SUN', 256, 58); g.fillRect(24, 96, 464, 6); lines(g, 30, 130, 452, 9);
      g.font = `900 34px ${SERIF}`; g.textAlign = 'right'; g.fillText('— written by:', 330, 380); g.fillStyle = '#b2391f'; g.font = `900 120px ${FONT}`; g.textAlign = 'center'; g.fillText('?', 410, 384); lines(g, 30, 450, 452, 3); }, '#efe6d0')),
    held: b(card(256, 200, (g) => { g.fillStyle = INK; g.font = `900 34px ${SERIF}`; g.fillText('THE SUN', 128, 34); g.fillRect(16, 56, 224, 4); g.font = `900 20px ${FONT}`; g.fillText('YES, VIRGINIA', 128, 84); lines(g, 18, 108, 220, 4, 20); }, '#efe6d0')),
    env: b(card(256, 160, (g) => { g.strokeStyle = '#c9b48a'; g.lineWidth = 6; g.beginPath(); g.moveTo(6, 6); g.lineTo(128, 92); g.lineTo(250, 6); g.stroke(); g.fillStyle = '#b2391f'; g.fillRect(196, 18, 40, 46); }, '#f2e6c8')),
  };
})();
const box = new THREE.BoxGeometry(1, 1, 1), plane = new THREE.PlaneGeometry(1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
const O: React.FC<{g?: THREE.BufferGeometry; m: THREE.Material; p: number[]; s: number[]; r?: number[]; ink?: number}> = ({g = box, m, p, s, r = [0, 0, 0], ink = 0.02}) =>
  <group position={p as any} rotation={r as any}><mesh geometry={g} material={m} scale={s as any} castShadow receiveShadow />{ink > 0 && <mesh geometry={g} material={inkMat} scale={s.map((v) => v + ink * 2) as any} />}</group>;
const Card: React.FC<{m: THREE.Material; p: number[]; w: number; h: number; k: number; cam: THREE.Vector3; rz?: number}> = ({m, p, w, h, k, cam, rz = 0}) => k <= 0.001 ? null :
  <group position={p as any} rotation={[0, faceY(cam, p), 0]}><mesh geometry={plane} material={m} rotation={[0, 0, rz]} scale={[w * pop(k), h * pop(k), 1]} /></group>;

/** a small room open toward +z: floor, three walls, a window and a ceiling lamp; children are the furniture */
const Room: React.FC<{x: number; wall: THREE.Material; children?: React.ReactNode}> = ({x, wall, children}) => (<group position={[x, 0, 0]}>
  <O m={M.floor} p={[0, -0.05, 1]} s={[6.4, 0.1, 6.4]} ink={0} />
  <O m={wall} p={[0, 1.6, -2.05]} s={[6.4, 3.2, 0.1]} ink={0} /><O m={wall} p={[-3.2, 1.6, 1]} s={[0.1, 3.2, 6.4]} ink={0} /><O m={wall} p={[3.2, 1.6, 1]} s={[0.1, 3.2, 6.4]} ink={0} />
  <O m={M.trim} p={[0, 0.08, -1.98]} s={[6.4, 0.16, 0.06]} ink={0} />
  <group position={[-1.9, 1.85, -1.98]}><O m={M.glass} p={[0, 0, 0]} s={[1.1, 1.2, 0.02]} ink={0} /><O m={M.trim} p={[0, 0, 0.02]} s={[0.06, 1.2, 0.04]} ink={0} /><O m={M.trim} p={[0, 0, 0.02]} s={[1.1, 0.06, 0.04]} ink={0} /><O m={M.trim} p={[0, -0.64, 0.05]} s={[1.3, 0.08, 0.14]} /></group>
  <O m={M.lamp} g={new THREE.SphereGeometry(1, 12, 8)} p={[0, 2.7, 0]} s={[0.14, 0.14, 0.14]} ink={0} />
  <pointLight position={[0, 2.5, 0.6]} intensity={9} distance={8} decay={1.4} color={'#ffd9a0'} />
  {children}
</group>);
const Table: React.FC<{p: number[]; w?: number; cloth?: boolean}> = ({p, w = 1.4, cloth}) => (<group position={p as any}>
  <O m={cloth ? M.cloth : M.wood} p={[0, 0.76, 0]} s={[w, 0.06, 0.8]} />
  {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => <O key={i} m={M.floorD} p={[a * (w / 2 - 0.08), 0.37, b * 0.32]} s={[0.07, 0.74, 0.07]} ink={0.01} />)}
</group>);
const Chair: React.FC<{p: number[]; ry?: number}> = ({p, ry = 0}) => (<group position={p as any} rotation={[0, ry, 0]}>
  <O m={M.woodL} p={[0, 0.45, 0]} s={[0.42, 0.05, 0.4]} /><O m={M.woodL} p={[0, 0.75, -0.19]} s={[0.42, 0.55, 0.04]} />
  {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => <O key={i} m={M.floorD} p={[a * 0.18, 0.22, b * 0.17]} s={[0.04, 0.45, 0.04]} ink={0.01} />)}
</group>);

const Rain: React.FC<{c: number[]; t: number}> = ({c, t}) => (<group>{Array.from({length: 60}, (_, i) => { const t0 = hash(i) * 2.4, u = Math.max(0, Math.min(1, (t - t0) / 0.7)); if (t < t0) return null;
  const land = u >= 1, top = 2.8 + hash(i + 3), px = c[0] + (hash(i + 1) - 0.5) * 1.0, pz = c[2] + (hash(i + 2) - 0.5) * 0.4;
  return <mesh key={i} geometry={plane} material={M.env} position={[px, land ? c[1] + 0.02 + Math.floor(i / 6) * 0.012 : top - (top - c[1]) * u * u, pz]} rotation={[-Math.PI / 2 + (land ? 0 : Math.sin(t * 9 + i) * 0.9), 0, hash(i + 4) * 6]} scale={[0.24, 0.15, 1]} />; })}</group>);
const Fly: React.FC<{t: number; cam: THREE.Vector3}> = ({t, cam}) => (<group>{Array.from({length: 26}, (_, i) => { const a = (t * 0.25 + hash(i)) % 1;
  return <mesh key={i} geometry={plane} material={M.held} position={[cam.x - 5 + hash(i + 1) * 10 + a * 3, 0.5 + a * 6, cam.z - 4 - hash(i + 2) * 5]} rotation={[a * 6 + i, a * 4, i]} scale={[0.5, 0.4, 1]} />; })}</group>);

export const SetBefore: React.FC<P> = ({d, f, st, tod, cam}) => (<>
  {st.world === 'street' && <><Set m={d} f={f} /><Town tod={tod} /><StreetClock hours={st.clock} /><ThingsView t={st.things} f={f} cam={cam} /></>}
  {st.world === 'home' && <Room x={HX} wall={M.wallHome}>
    <Table p={[0, 0, -0.35]} cloth /><Chair p={[-0.35, 0, -0.95]} /><Chair p={[0.45, 0, -0.95]} />
    <O m={M.wood} p={[1.9, 0.6, -1.7]} s={[1.2, 1.2, 0.5]} /><O m={M.trim} p={[1.9, 1.24, -1.65]} s={[1.4, 0.08, 0.62]} />
    <O m={M.iron} p={[1.9, 0.45, -1.43]} s={[0.6, 0.6, 0.04]} ink={0} />
  </Room>}
  {st.world === 'office' && <Room x={OX} wall={M.wallOffice}>
    <O m={M.wood} p={[0, 0.4, -0.3]} s={[1.8, 0.8, 0.8]} /><O m={M.floorD} p={[0, 0.82, -0.3]} s={[1.9, 0.05, 0.9]} />
    <O m={M.iron} p={[-0.5, 0.95, -0.4]} s={[0.4, 0.18, 0.3]} /><O m={M.trim} p={[-0.5, 1.08, -0.5]} s={[0.36, 0.1, 0.02]} ink={0.01} />
    {Array.from({length: 6}, (_, i) => <O key={i} m={M.trim} p={[0.6, 0.86 + i * 0.015, -0.45]} s={[0.36, 0.012, 0.46]} r={[0, i * 0.12, 0]} ink={0} />)}
    <O m={M.lamp} g={cyl} p={[0.75, 1.15, -0.55]} s={[0.08, 0.06, 0.08]} ink={0} /><O m={M.cloth} g={new THREE.ConeGeometry(1, 1, 12, 1, true)} p={[0.75, 1.25, -0.55]} s={[0.18, 0.16, 0.18]} ink={0.01} />
  </Room>}
  {st.world === 'school' && <Room x={SX} wall={M.wallSchool}>
    <O m={M.wood} p={[0.3, 0.4, -0.3]} s={[1.6, 0.8, 0.7]} /><O m={M.floorD} p={[0.3, 0.82, -0.3]} s={[1.7, 0.05, 0.8]} />
    <O m={M.wood} p={[0.4, 1.75, -1.98]} s={[2.5, 1.45, 0.06]} /><mesh geometry={plane} material={M.chalk} position={[0.4, 1.75, -1.94]} scale={[2.3, 1.3, 1]} />
  </Room>}
</>);
export const SetAfter: React.FC<P> = ({f, st, cam}) => { const pr = st.props; return (<>
  {pr.cal && pr.cal.k > 0 && <mesh geometry={plane} material={M.cal} position={[OX + 1.25, 2.0, -1.98]} scale={[0.5 * pop(pr.cal.k), 0.58 * pop(pr.cal.k), 1]} />}
  {pr.war && pr.war.k > 0 && <mesh geometry={plane} material={M.war} position={[OX - 0.2, 2.1, -1.98]} scale={[0.66 * pop(pr.war.k), 0.5 * pop(pr.war.k), 1]} />}
  {pr.letter && pr.letter.k > 0 && (pr.letter.flat ? <mesh geometry={plane} material={M.letter} position={pr.letter.p} rotation={[-Math.PI / 2, 0, 0.3]} scale={[0.26 * pop(pr.letter.k), 0.32 * pop(pr.letter.k), 1]} />
    : <Card m={M.env} p={pr.letter.p} w={0.32} h={0.2} k={1} cam={cam} rz={Math.sin(f * 0.4) * 0.3} />)}
  {pr.paper && <Card m={pr.paper.kind === 'yes' ? M.yes : M.unsigned} p={pr.paper.p} w={pr.paper.kind === 'yes' ? 0.62 : 0.66} h={pr.paper.kind === 'yes' ? 0.87 : 0.67} k={pr.paper.k} cam={cam} />}
  {pr.held?.map((q, i) => <Card key={i} m={M.held} p={q.p} w={0.4} h={0.31} k={q.k} cam={cam} rz={0.08 * Math.sin(f * 0.1 + i)} />)}
  {pr.rain && <Rain c={pr.rain.c} t={pr.rain.t} />}
  {pr.fly && <Fly t={pr.fly.t} cam={cam} />}
</>); };
