// Penny-auction set in the kit's style: a farm (barn, house, silo, fence, tractor, cows), a courtroom, and the downtown
// block (bank, newsboy, the Guard marching). Story cards: bids, SOLD card, pennies, newspapers, rope, HERO? / CRIMINAL?
import React from 'react';
import * as THREE from 'three';
import {LOOK_RAMP as ramp, type Tod} from '../../engine/look/look';
import {useMats, Set, type Mats} from '../../engine/kits/grocery/store';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {ThingsView} from '../../engine/kits/downtown/street';
import {FX, CX, type Stage} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};
export const TITLE: [string, string] = ['A WHOLE FARM FOR PENNIES', 'HERO OR CRIMINAL?'];
export const CTA = 'HERO or CRIMINAL? Tell us in the comments';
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
const pop = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2));
const faceY = (cam: THREE.Vector3, p: number[]) => Math.atan2(cam.x - p[0], cam.z - p[2]);
const lines = (g: CanvasRenderingContext2D, x0: number, y0: number, w: number, n: number, gap = 22) => { g.fillStyle = '#a89c84'; for (let r = 0; r < n; r++) g.fillRect(x0, y0 + r * gap, w - (r % 4 === 3 ? w * 0.4 : 0), 8); };

const cowTex = () => { const c = cv(512, 360), g = c.getContext('2d')!; g.lineJoin = g.lineCap = 'round';
  const f = (col: string, lw = 9) => { g.fillStyle = col; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); };
  for (const x of [140, 180, 330, 370]) { g.beginPath(); g.roundRect(x - 14, 210, 28, 130, 12); f('#f4efe6'); g.beginPath(); g.roundRect(x - 16, 326, 32, 22, 6); f('#2a1d18', 6); }
  g.beginPath(); g.ellipse(255, 190, 165, 78, 0, 0, 7); f('#f4efe6');
  for (const [x, y, r] of [[200, 170, 40], [300, 205, 34], [250, 150, 22]] as [number, number, number][]) { g.beginPath(); g.ellipse(x, y, r * 1.2, r, 0.3, 0, 7); g.fillStyle = '#2a2420'; g.fill(); }
  g.beginPath(); g.ellipse(430, 150, 58, 46, 0.2, 0, 7); f('#f4efe6'); g.beginPath(); g.ellipse(462, 172, 30, 22, 0.2, 0, 7); f('#e8a0a0', 6);
  g.beginPath(); g.arc(425, 135, 7, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.moveTo(400, 108); g.lineTo(388, 84); g.lineWidth = 8; g.strokeStyle = INK; g.stroke();
  g.beginPath(); g.moveTo(92, 170); g.bezierCurveTo(70, 220, 76, 260, 64, 290); g.lineWidth = 8; g.stroke(); return tex(c); };

const M = (() => { if (typeof document === 'undefined') return null as any;
  const b = (t: THREE.Texture) => new THREE.MeshBasicMaterial({map: t, side: THREE.DoubleSide, toneMapped: false});
  return {
    grass: toon('#8fae5a'), dirt: toon('#c9a46a'), barn: toon('#b2391f'), barnD: toon('#8a2a18'), roof: toon('#4a3a36'), white: toon('#f2ead8'), trim: toon('#f4ead6'), wood: toon('#8a5a32'), woodD: toon('#5a3a22'),
    silo: toon('#c9ccd4'), hay: toon('#e8c060'), tractor: toon('#c8432a'), tire: toon('#26222a'), iron: toon('#3a3a40'), panel: toon('#7a4a2a'), wall: toon('#d8c8a8'), bench: toon('#5a3420'),
    cow: new THREE.MeshBasicMaterial({map: cowTex(), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide}),
    sign: b(card(512, 360, (g) => { g.fillStyle = '#b2391f'; fit(g, 'FORECLOSURE', 80, 470); g.fillText('FORECLOSURE', 256, 90); g.fillStyle = INK; g.font = `900 46px ${FONT}`; g.fillText('FARM FOR SALE', 256, 190); g.font = `900 30px ${FONT}`; g.fillText('BY ORDER OF THE BANK', 256, 280); }, '#f4ecd6')),
    sold: b(card(512, 300, (g) => { g.fillStyle = INK; g.font = `900 44px ${FONT}`; g.fillText('SOLD BACK TO', 256, 80); g.fillStyle = '#2f7a4f'; fit(g, 'THE FAMILY', 96, 470); g.fillText('THE FAMILY', 256, 180); g.fillStyle = INK; g.font = `900 34px ${FONT}`; g.fillText('TOTAL: $1.18', 256, 258); }, '#f4ecd6')),
    coin: b((() => { const c = cv(128, 128), g = c.getContext('2d')!; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fillStyle = '#c87a3a'; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#7a4420'; g.font = `900 60px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1¢', 64, 68); return tex(c); })()),
    spread: b(card(512, 640, (g) => { g.fillStyle = INK; fit(g, 'THE DAILY NEWS', 64, 460, SERIF); g.fillText('THE DAILY NEWS', 256, 60); g.fillRect(24, 98, 464, 6); g.font = `900 18px ${FONT}`; g.fillText('FEBRUARY 1933', 256, 120);
      fit(g, 'PENNY AUCTIONS', 62, 460); g.fillText('PENNY AUCTIONS', 256, 184); g.fillStyle = '#b2391f'; fit(g, '76 SALES · 15 STATES', 50, 460); g.fillText('76 SALES · 15 STATES', 256, 250); lines(g, 30, 300, 452, 13); }, '#efe6d0')),
    guard: b(card(512, 640, (g) => { g.fillStyle = INK; fit(g, 'THE DAILY NEWS', 64, 460, SERIF); g.fillText('THE DAILY NEWS', 256, 60); g.fillRect(24, 98, 464, 6); g.font = `900 18px ${FONT}`; g.fillText('APRIL 1933', 256, 120);
      g.fillStyle = '#b2391f'; fit(g, 'MARTIAL LAW', 74, 460); g.fillText('MARTIAL LAW', 256, 188); g.fillStyle = INK; fit(g, 'TROOPS SENT TO LE MARS', 40, 460); g.fillText('TROOPS SENT TO LE MARS', 256, 250); lines(g, 30, 300, 452, 13); }, '#efe6d0')),
    hero: b(card(512, 220, (g) => { g.fillStyle = '#2f7a4f'; fit(g, 'HEROES?', 120, 470); g.fillText('HEROES?', 256, 116); }, '#f4ecd6')),
    crim: b(card(512, 220, (g) => { g.fillStyle = '#b2391f'; fit(g, 'CRIMINALS?', 110, 470); g.fillText('CRIMINALS?', 256, 116); }, '#f4ecd6')),
    rope: toon('#c9a068'),
    bid: new Map<string, THREE.Material>(),
  };
})();
const bidMat = (t: string) => { if (!M.bid.has(t)) M.bid.set(t, new THREE.MeshBasicMaterial({side: THREE.DoubleSide, toneMapped: false, map: card(256, 200, (g) => { g.fillStyle = '#b2391f'; g.font = `900 130px ${FONT}`; g.fillText(t, 128, 108); }, '#f4ecd6')})); return M.bid.get(t)!; };
const box = new THREE.BoxGeometry(1, 1, 1), plane = new THREE.PlaneGeometry(1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 16), sph = new THREE.SphereGeometry(1, 16, 10);
const prism = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 0.5); s.closePath(); const g = new THREE.ExtrudeGeometry(s, {depth: 1, bevelEnabled: false}); g.translate(0, 0, -0.5); return g; })();
const O: React.FC<{g?: THREE.BufferGeometry; m: THREE.Material; p: number[]; s: number[]; r?: number[]; ink?: number}> = ({g = box, m, p, s, r = [0, 0, 0], ink = 0.03}) =>
  <group position={p as any} rotation={r as any}><mesh geometry={g} material={m} scale={s as any} castShadow receiveShadow />{ink > 0 && <mesh geometry={g} material={inkMat} scale={s.map((v) => v + ink * 2) as any} />}</group>;
const Card: React.FC<{m: THREE.Material; p: number[]; w: number; h: number; k: number; cam: THREE.Vector3; rz?: number}> = ({m, p, w, h, k, cam, rz = 0}) => k <= 0.001 ? null :
  <group position={p as any} rotation={[0, faceY(cam, p), 0]}><mesh geometry={plane} material={m} rotation={[0, 0, rz]} scale={[w * pop(k), h * pop(k), 1]} /></group>;

const Farm: React.FC<{f: number; cam: THREE.Vector3}> = ({f, cam}) => (<group position={[FX, 0, 0]}>
  <O m={M.grass} p={[0, -0.05, 0]} s={[200, 0.1, 200]} ink={0} /><O m={M.dirt} p={[0, -0.03, 0.5]} s={[12, 0.08, 9]} ink={0} />
  {/* the barn and the house behind the yard */}
  <O m={M.barn} p={[-4.5, 2.0, -6.5]} s={[6, 4, 5]} /><O g={prism} m={M.roof} p={[-4.5, 4.0, -6.5]} s={[6.6, 4.0, 5.4]} r={[0, Math.PI / 2, 0]} />
  <O m={M.white} p={[-4.5, 1.5, -3.98]} s={[2.2, 3.0, 0.06]} ink={0.02} /><O m={M.barnD} p={[-4.5, 1.5, -3.95]} s={[1.8, 2.6, 0.06]} ink={0} />
  <O g={cyl} m={M.silo} p={[-8.6, 3.5, -7.5]} s={[1.3, 7, 1.3]} /><O g={sph} m={M.silo} p={[-8.6, 7.0, -7.5]} s={[1.3, 1.0, 1.3]} />
  <O m={M.white} p={[4.5, 1.6, -6.0]} s={[5, 3.2, 4]} /><O g={prism} m={M.roof} p={[4.5, 3.2, -6.0]} s={[5.6, 3.2, 4.4]} r={[0, 0, 0]} />
  <O m={M.woodD} p={[4.5, 1.1, -3.98]} s={[0.9, 2.2, 0.06]} ink={0.02} />
  {[[3.2, 2.0], [5.8, 2.0]].map(([x, y], i) => <O key={i} m={M.trim} p={[x, y, -3.98]} s={[0.8, 0.9, 0.06]} ink={0.02} />)}
  {/* fence along the back of the yard */}
  {Array.from({length: 14}, (_, i) => <O key={i} m={M.wood} p={[-9 + i * 1.4, 0.5, -3.4]} s={[0.12, 1.0, 0.12]} ink={0.015} />)}
  <O m={M.wood} p={[0, 0.8, -3.4]} s={[18.5, 0.08, 0.06]} ink={0.015} /><O m={M.wood} p={[0, 0.45, -3.4]} s={[18.5, 0.08, 0.06]} ink={0.015} />
  {/* hay bales, the tractor, the auction crate */}
  {[[-6.5, 1.2], [-7.4, 1.8], [-6.9, 2.6]].map(([x, z], i) => <O key={i} g={cyl} m={M.hay} p={[x, 0.45, z]} s={[0.5, 0.9, 0.5]} r={[0, 0, Math.PI / 2]} />)}
  <group position={[5.2, 0, 0.6]} rotation={[0, -0.5, 0]}>
    <O m={M.tractor} p={[0, 0.75, 0]} s={[1.6, 0.6, 0.7]} /><O m={M.tractor} p={[-0.4, 1.25, 0]} s={[0.5, 0.5, 0.5]} />
    <O g={cyl} m={M.tire} p={[-0.5, 0.55, 0.5]} s={[0.55, 0.22, 0.55]} r={[Math.PI / 2, 0, 0]} /><O g={cyl} m={M.tire} p={[-0.5, 0.55, -0.5]} s={[0.55, 0.22, 0.55]} r={[Math.PI / 2, 0, 0]} />
    <O g={cyl} m={M.tire} p={[0.65, 0.3, 0.4]} s={[0.3, 0.16, 0.3]} r={[Math.PI / 2, 0, 0]} /><O g={cyl} m={M.tire} p={[0.65, 0.3, -0.4]} s={[0.3, 0.16, 0.3]} r={[Math.PI / 2, 0, 0]} />
    <O g={cyl} m={M.iron} p={[0.4, 1.3, 0]} s={[0.05, 0.6, 0.05]} />
  </group>
  {[[-7.5, -1.5, 1], [-5.6, -2.2, -1]].map(([x, z, d], i) => <group key={i} position={[x, 0, z]}><mesh geometry={plane} material={M.cow} position={[0, 0.85, 0]} rotation={[0, faceY(cam, [FX + x, 0, z]), 0]} scale={[2.0 * d, 1.4, 1]} /></group>)}
  <O m={M.wood} p={[2.2, 0.22, -0.8]} s={[0.7, 0.44, 0.6]} />
</group>);
const Court: React.FC = () => (<group position={[CX, 0, 0]}>
  <O m={M.wood} p={[2, -0.05, 5]} s={[18, 0.1, 15]} ink={0} />
  <O m={M.wall} p={[2, 1.8, -2.55]} s={[12, 3.6, 0.1]} ink={0} /><O m={M.wall} p={[-4, 1.8, 5]} s={[0.1, 3.6, 15]} ink={0} /><O m={M.wall} p={[8, 1.8, 5]} s={[0.1, 3.6, 15]} ink={0} />
  <O m={M.panel} p={[2, 0.6, -2.48]} s={[12, 1.2, 0.06]} ink={0} />
  <O m={M.bench} p={[0, 0.55, -0.45]} s={[2.4, 1.1, 0.6]} /><O m={M.woodD} p={[0, 1.13, -0.45]} s={[2.6, 0.06, 0.7]} />
  <O m={M.bench} p={[0, 1.2, -2.2]} s={[1.2, 2.4, 0.2]} ink={0.02} />
  {[-2.2, -1.1, 0, 1.1, 2.2].map((x) => <O key={x} m={M.woodD} p={[x, 0.45, 0.9]} s={[0.06, 0.9, 0.06]} ink={0.01} />)}
  <O m={M.woodD} p={[0, 0.9, 0.9]} s={[5, 0.06, 0.08]} ink={0.01} />
  <pointLight position={[0, 3.0, 1.0]} intensity={10} distance={9} decay={1.4} color={'#ffe2b0'} />
</group>);

export const SetBefore: React.FC<P> = ({d, f, st, tod, cam}) => (<>
  {st.world === 'street' && <><Set m={d} f={f} /><Town tod={tod} /><StreetClock hours={st.clock} /><ThingsView t={st.things} f={f} cam={cam} /></>}
  {st.world === 'farm' && <Farm f={f} cam={cam} />}
  {st.world === 'court' && <Court />}
</>);
export const SetAfter: React.FC<P> = ({f, st, cam}) => { const pr = st.props; const judge = st.people.find((p) => p.who === 'judge'); return (<>
  {pr.bids?.map((q, i) => <Card key={i} m={bidMat(q.text)} p={q.p} w={0.5} h={0.39} k={q.k} cam={cam} rz={Math.sin(f * 0.2 + i) * 0.08} />)}
  {pr.keyc && <Card m={M.sold} p={pr.keyc.p} w={1.0} h={0.59} k={pr.keyc.k} cam={cam} />}
  {pr.coins && pr.coins.k > 0 && [0, 1, 2].map((i) => <Card key={i} m={M.coin} p={[pr.coins!.p[0] + (i - 1) * 0.16, pr.coins!.p[1] + Math.sin(f * 0.2 + i) * 0.03, pr.coins!.p[2]]} w={0.14} h={0.14} k={pr.coins!.k} cam={cam} />)}
  {pr.news && <Card m={pr.news.kind === 'spread' ? M.spread : M.guard} p={pr.news.p} w={0.6} h={0.75} k={pr.news.k} cam={cam} />}
  {pr.sign && <mesh geometry={plane} material={M.sign} position={pr.sign.p} scale={[0.75 * pop(pr.sign.k), 0.53 * pop(pr.sign.k), 1]} />}
  {pr.rope && pr.rope.k > 0 && judge && <group position={[judge.p[0], 1.28, judge.p[2] + 0.05]}>
    <mesh geometry={new THREE.TorusGeometry(0.16, 0.025, 6, 18)} material={M.rope} rotation={[Math.PI / 2, 0, 0]} />
    <mesh geometry={cyl} material={M.rope} position={[0.5 * pr.rope.k, -0.05, 0.25]} rotation={[0, 0, Math.PI / 2 - 0.2]} scale={[0.025, 1.0 * pr.rope.k, 0.025]} /></group>}
  {pr.verdict && <><Card m={M.hero} p={[FX, 2.55, 3.4]} w={1.1} h={0.47} k={pr.verdict.k1} cam={cam} rz={0.05} /><Card m={M.crim} p={[FX - 0.5, 3.0, 2.0]} w={1.2} h={0.51} k={pr.verdict.k2} cam={cam} rz={-0.05} /></>}
</>); };
