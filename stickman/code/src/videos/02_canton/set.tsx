// Canton set: the 1930s downtown block in winter (snow, wreaths) + the grocery interior as Sam's counter + story props
// (envelope, newspaper ad, letters, the $10 check cut in half, count card, $5 checks, the 2008 suitcase, name cards).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {LOOK_RAMP as ramp, type Tod} from '../../engine/look/look';
import {useMats, Set, type Mats} from '../../engine/kits/grocery/store';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {Car} from '../../engine/kits/downtown/street';
import {LAMPS_N} from '../../engine/kits/downtown/townData';
import type {Stage} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};
/** title on frame 0 (works as the Facebook auto-thumbnail), fades out at 1.5-1.9 s */
export const TITLE: [string, string] = ['HE GAVE AWAY MONEY', 'AND HID HIS NAME'];
export const useSetData = () => useMats();
type P = {d: Mats; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};

const INK = '#241726', FONT = '"Archivo Black", Impact, sans-serif';
const cv = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const fit = (g: CanvasRenderingContext2D, t: string, size: number, maxW: number) => { let s = size; g.font = `900 ${s}px ${FONT}`; while (g.measureText(t).width > maxW && s > 10) { s -= 2; g.font = `900 ${s}px ${FONT}`; } };
const card = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, bg = '#fbf3e0') => { const c = cv(w, h), g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g); g.lineWidth = Math.max(6, w / 50); g.strokeStyle = INK; g.strokeRect(3, 3, w - 6, h - 6); return tex(c); };

const T = (() => { if (typeof document === 'undefined') return null as any; return {
  env: card(256, 160, (g) => { g.strokeStyle = '#c9b48a'; g.lineWidth = 6; g.beginPath(); g.moveTo(6, 6); g.lineTo(128, 92); g.lineTo(250, 6); g.stroke();
    g.fillStyle = '#b2391f'; g.fillRect(196, 18, 40, 46); g.fillStyle = '#7a6a50'; for (let i = 0; i < 3; i++) g.fillRect(70, 104 + i * 14, 116 - i * 20, 6); }, '#f2e6c8'),
  ad: card(512, 680, (g) => {
    g.fillStyle = INK; fit(g, 'THE REPOSITORY', 60, 470); g.fillText('THE REPOSITORY', 256, 54); g.fillRect(24, 92, 464, 6); g.font = `900 18px ${FONT}`; g.fillText('CANTON, OHIO  ·  DECEMBER 18, 1933', 256, 116);
    g.fillStyle = '#a89c84'; for (let r = 0; r < 18; r++) for (const x0 of [24, 268]) if (!(x0 === 268 && r > 1 && r < 15)) g.fillRect(x0, 150 + r * 26, 220, 9);
    g.fillStyle = '#fffaf0'; g.fillRect(262, 180, 228, 330); g.lineWidth = 6; g.strokeStyle = INK; g.strokeRect(262, 180, 228, 330);
    g.fillStyle = INK; fit(g, 'IN NEED?', 46, 200); g.fillText('IN NEED?', 376, 222);
    g.font = `900 21px ${FONT}`; ['Write and tell me', 'your story.', 'I will help.', 'Your name will', 'stay a secret.'].forEach((t, i) => g.fillText(t, 376, 270 + i * 30));
    g.font = `900 30px ${FONT}`; g.fillStyle = '#b2391f'; g.fillText('B. VIRDOT', 376, 448); g.font = `900 16px ${FONT}`; g.fillStyle = INK; g.fillText('GENERAL DELIVERY', 376, 482);
    g.fillStyle = '#a89c84'; for (let r = 0; r < 5; r++) g.fillRect(24, 560 + r * 22, 464, 9); }, '#efe6d0'),
  ring: (() => { const c = cv(256, 128), g = c.getContext('2d')!; g.strokeStyle = '#d0342a'; g.lineWidth = 12; g.beginPath(); g.ellipse(128, 64, 118, 52, -0.06, 0, Math.PI * 2); g.stroke(); return tex(c); })(),
  check10: card(512, 240, (g) => { g.fillStyle = '#2f6f53'; g.fillRect(0, 0, 512, 46); g.fillStyle = '#fbf3e0'; g.font = `900 26px ${FONT}`; g.fillText('PAY TO THE ORDER OF', 256, 24);
    g.fillStyle = INK; g.font = `900 110px ${FONT}`; g.fillText('$10', 256, 140); g.font = `900 24px ${FONT}`; g.fillStyle = '#2a5f9a'; g.fillText('B. Virdot', 400, 212); }, '#e8f2e4'),
  five: card(256, 240, (g) => { g.fillStyle = '#2f6f53'; g.fillRect(0, 0, 256, 46); g.fillStyle = INK; g.font = `900 110px ${FONT}`; g.fillText('$5', 128, 140); g.font = `900 22px ${FONT}`; g.fillStyle = '#2a5f9a'; g.fillText('B. Virdot', 150, 212); }, '#e8f2e4'),
  b75: card(512, 300, (g) => { g.fillStyle = INK; g.font = `900 150px ${FONT}`; g.fillText('75', 256, 120); g.font = `900 52px ${FONT}`; g.fillText('FAMILIES', 256, 236); }, '#f4ecd6'),
  b150: card(512, 300, (g) => { g.fillStyle = '#b2391f'; g.font = `900 150px ${FONT}`; g.fillText('150', 256, 120); g.fillStyle = INK; g.font = `900 52px ${FONT}`; g.fillText('FAMILIES', 256, 236); }, '#f4ecd6'),
  cal: card(256, 300, (g) => { g.fillStyle = '#c8432a'; g.fillRect(0, 0, 256, 80); g.fillStyle = '#fbf3e0'; g.font = `900 46px ${FONT}`; g.fillText('2008', 128, 42); g.fillStyle = INK; g.font = `900 120px ${FONT}`; g.fillText('75', 128, 180); g.font = `900 26px ${FONT}`; g.fillText('YEARS LATER', 128, 262); }, '#fbf3e0'),
  tag: card(256, 128, (g) => { g.fillStyle = INK; g.font = `900 40px ${FONT}`; g.fillText('S. STONE', 128, 66); }, '#f2e3c0'),
  sam: card(512, 160, (g) => { g.fillStyle = INK; fit(g, 'SAM STONE', 96, 460); g.fillText('SAM STONE', 256, 86); }, '#fbf3e0'),
  virdot: card(512, 160, (g) => { g.fillStyle = '#b2391f'; fit(g, 'B. VIRDOT', 104, 460); g.fillText('B. VIRDOT', 256, 86); }, '#fbf3e0'),
  // each card: the piece of the pen name big in red, the daughter's name under it (DOT = Dorothy's nickname, Dottie)
  daughters: [['B', 'BARBARA'], ['VIR', 'VIRGINIA'], ['DOT', 'DOROTHY']].map(([hi, n]) => card(512, 300, (g) => {
    g.fillStyle = '#b2391f'; fit(g, hi, 150, 460); g.fillText(hi, 256, 118); g.fillStyle = INK; fit(g, n, 64, 440); g.fillText(n, 256, 238); }, '#fbf3e0')),
}; })();
const M = (() => { if (typeof document === 'undefined') return null as any;
  const b = (t: THREE.Texture) => new THREE.MeshBasicMaterial({map: t, side: THREE.DoubleSide, toneMapped: false});
  return {env: b(T.env), ad: b(T.ad), ring: new THREE.MeshBasicMaterial({map: T.ring, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, toneMapped: false}),
    check10: b(T.check10), five: b(T.five), b75: b(T.b75), b150: b(T.b150), cal: b(T.cal), tag: b(T.tag), sam: b(T.sam), virdot: b(T.virdot), daughters: T.daughters.map(b),
    snow: new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}), case: new THREE.MeshToonMaterial({gradientMap: ramp, color: '#7a3b22'}), caseIn: new THREE.MeshToonMaterial({gradientMap: ramp, color: '#c9a46a'}),
    brass: new THREE.MeshToonMaterial({gradientMap: ramp, color: '#d8b040'}), wreath: new THREE.MeshToonMaterial({gradientMap: ramp, color: '#2f6b3a'}), bow: new THREE.MeshToonMaterial({gradientMap: ramp, color: '#c8342a'}),
    ink: new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide})};
})();
const plane = new THREE.PlaneGeometry(1, 1), box = new THREE.BoxGeometry(1, 1, 1), torus = new THREE.TorusGeometry(1, 0.32, 8, 20), sph = new THREE.SphereGeometry(1, 6, 4);
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const pop = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2));
const faceY = (cam: THREE.Vector3, p: number[]) => Math.atan2(cam.x - p[0], cam.z - p[2]);
/** a flat card that turns to the camera */
const Card: React.FC<{m: THREE.Material; p: number[]; w: number; h: number; k: number; cam: THREE.Vector3; rz?: number}> = ({m, p, w, h, k, cam, rz = 0}) => k <= 0.001 ? null :
  <group position={p as any} rotation={[0, faceY(cam, p), 0]}><mesh geometry={plane} material={m} rotation={[0, 0, rz]} scale={[w * pop(k), h * pop(k), 1]} /></group>;

const Snow: React.FC<{f: number; cam: THREE.Vector3; k: number}> = ({f, cam, k}) => {
  const ref = React.useRef<THREE.InstancedMesh>(null), N = 420, D = new THREE.Object3D();
  React.useLayoutEffect(() => { const m = ref.current; if (!m) return;
    for (let i = 0; i < N; i++) { const x = cam.x + (hash(i) - 0.5) * 16, z = cam.z - 1 - hash(i + 7) * 14, sp = 0.012 + hash(i + 3) * 0.01;
      const y = 6.5 - ((hash(i + 11) * 6.5 + f * sp) % 6.5); D.position.set(x + Math.sin(f * 0.03 + i) * 0.15, y, z); D.scale.setScalar(0.022 + hash(i + 5) * 0.02); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }
    m.instanceMatrix.needsUpdate = true; });
  return k > 0 ? <instancedMesh ref={ref} args={[sph, M.snow, N]} frustumCulled={false} /> : null;
};
const Rain: React.FC<{c: number[]; t: number}> = ({c, t}) => {
  const ref = React.useRef<THREE.InstancedMesh>(null), N = 70, D = new THREE.Object3D();
  React.useLayoutEffect(() => { const m = ref.current; if (!m) return;
    for (let i = 0; i < N; i++) { const t0 = hash(i) * 2.2, u = Math.max(0, Math.min(1, (t - t0) / 0.7)), land = u >= 1;
      const px = c[0] + (hash(i + 1) - 0.5) * 1.1, pz = c[2] + (hash(i + 2) - 0.5) * 0.5, top = 2.6 + hash(i + 3);
      D.position.set(px, land ? c[1] + 0.02 + Math.floor(i / 6) * 0.012 : top - (top - c[1]) * u * u, pz);
      D.rotation.set(land ? -Math.PI / 2 : -Math.PI / 2 + Math.sin(t * 9 + i) * 0.9, 0, hash(i + 4) * 6 + (land ? 0 : t * 4));
      D.scale.set(0.24, 0.15, 1); if (t < t0) D.scale.set(0, 0, 0); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }
    m.instanceMatrix.needsUpdate = true; });
  return <instancedMesh ref={ref} args={[plane, M.env, N]} frustumCulled={false} />;
};
const Suitcase: React.FC<{p: number[]; lid: number; burst: number; cam: THREE.Vector3}> = ({p, lid, burst, cam}) => {
  const ref = React.useRef<THREE.InstancedMesh>(null), N = 40, D = new THREE.Object3D();
  React.useLayoutEffect(() => { const m = ref.current; if (!m) return;
    for (let i = 0; i < N; i++) { const a = burst - hash(i) * 0.5, u = Math.max(0, a);
      D.position.set(p[0] + (hash(i + 1) - 0.5) * 1.6 * u, 0.3 + u * (2.2 + hash(i + 2)) - u * u * 1.6, p[2] + (hash(i + 3) - 0.3) * 1.2 * u);
      D.rotation.set(u * 6 + i, u * 4, i); D.scale.set(a > 0 ? 0.22 : 0, a > 0 ? 0.14 : 0, 1); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }
    m.instanceMatrix.needsUpdate = true; });
  return (<group>
    <group position={p as any} rotation={[0, -0.35, 0]}>
      <mesh geometry={box} material={M.case} position={[0, 0.12, 0]} scale={[0.9, 0.24, 0.6]} castShadow />
      <mesh geometry={box} material={M.caseIn} position={[0, 0.245, 0]} scale={[0.84, 0.01, 0.54]} />
      <group position={[0, 0.24, -0.3]} rotation={[-lid * 1.9, 0, 0]}><mesh geometry={box} material={M.case} position={[0, 0.04, 0.3]} scale={[0.9, 0.08, 0.6]} castShadow /></group>
      <mesh geometry={box} material={M.brass} position={[0, 0.2, 0.31]} scale={[0.16, 0.05, 0.02]} />
      <mesh geometry={plane} material={M.tag} position={[0.32, 0.16, 0.33]} rotation={[0, 0, 0.2]} scale={[0.22, 0.11, 1]} />
      {lid > 0.3 && Array.from({length: 8}, (_, i) => <mesh key={i} geometry={plane} material={M.env} position={[-0.3 + (i % 4) * 0.2, 0.26 + Math.floor(i / 4) * 0.01, -0.12 + Math.floor(i / 4) * 0.22]} rotation={[-Math.PI / 2, 0, i * 0.4]} scale={[0.2, 0.13, 1]} />)}
    </group>
    <instancedMesh ref={ref} args={[plane, M.env, N]} frustumCulled={false} />
  </group>);
};

export const SetBefore: React.FC<P> = ({d, f, st, tod}) => (<>
  <Set m={d} f={f} /><Town tod={tod} /><StreetClock hours={st.clock} />
  {st.cars.map((c, i) => <Car key={i} c={c} />)}
  {/* Christmas wreaths with red bows on the near-side lamp posts */}
  {LAMPS_N.map((x) => <group key={x} position={[x, 2.3, 8.05]}><mesh geometry={torus} material={M.wreath} scale={0.2} /><mesh geometry={box} material={M.bow} position={[0, -0.18, 0.05]} scale={[0.14, 0.08, 0.04]} /></group>)}
</>);
export const SetAfter: React.FC<P> = ({f, st, cam}) => { const pr = st.props; return (<>
  <Snow f={f} cam={cam} k={st.snow} />
  {pr.env && pr.env.k > 0 && <mesh geometry={plane} material={M.env} position={pr.env.p} rotation={[0, faceY(cam, pr.env.p), -0.15]} scale={[0.26, 0.16, 1]} />}
  {pr.ad && <><Card m={M.ad} p={pr.ad.p} w={0.62} h={0.82} k={pr.ad.k} cam={cam} />{pr.ad.sig > 0 && <Card m={M.ring} p={[pr.ad.p[0], pr.ad.p[1] - 0.115, pr.ad.p[2]]} w={0.17 + 0.03 * pr.ad.sig} h={0.07} k={pr.ad.sig} cam={cam} />}</>}
  {pr.rain && <Rain c={pr.rain.c} t={pr.rain.t} />}
  {pr.check && (pr.check.cut < 0.05 ? <Card m={M.check10} p={pr.check.p} w={0.42} h={0.2} k={pr.check.k} cam={cam} /> : <>
    <Card m={M.five} p={[pr.check.p[0] - 0.12 - pr.check.cut * 0.14, pr.check.p[1] + pr.check.cut * 0.06, pr.check.p[2]]} w={0.21} h={0.2} k={1} cam={cam} rz={0.15 * pr.check.cut} />
    <Card m={M.five} p={[pr.check.p[0] + 0.12 + pr.check.cut * 0.14, pr.check.p[1] - pr.check.cut * 0.02, pr.check.p[2]]} w={0.21} h={0.2} k={1} cam={cam} rz={-0.12 * pr.check.cut} /></>)}
  {pr.board && <Card m={pr.board.n === 150 ? M.b150 : M.b75} p={pr.board.p} w={0.52} h={0.3} k={pr.board.k} cam={cam} />}
  {pr.fives?.map((q, i) => <Card key={i} m={M.five} p={q.p} w={0.24} h={0.22} k={q.k} cam={cam} rz={Math.sin(f * 0.2 + i) * 0.08} />)}
  {pr.suitcase && <Suitcase p={pr.suitcase.p} lid={pr.suitcase.lid} burst={pr.suitcase.burst} cam={cam} />}
  {pr.cal && <mesh geometry={plane} material={M.cal} position={pr.cal.p} scale={[0.42, 0.5, 1]} />}
  {pr.name && <Card m={M.sam} p={pr.name.p} w={0.9} h={0.28} k={pr.name.k} cam={cam} />}
  {pr.daughters?.map((q) => <Card key={q.i} m={M.daughters[q.i]} p={q.p} w={0.56} h={0.33} k={q.k} cam={cam} />)}
  {pr.virdot && <Card m={M.virdot} p={pr.virdot.p} w={1.0} h={0.31} k={pr.virdot.k} cam={cam} />}
</>); };
