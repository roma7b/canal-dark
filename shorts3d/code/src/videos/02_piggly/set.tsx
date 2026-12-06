// Piggly Wiggly set: the grocery kit (renamed PIGGLY WIGGLY), the 1930s street with its bank, a "1,200 STORES" roof banner,
// and the unfinished pink mansion on a lawn behind the block (z -36).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {lookToon} from '../../engine/look/look';
import {drawPlaque} from '../../engine/look/draw';
import {useMats, Set, type Mats} from '../../engine/kits/grocery/store';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {Car, ThingsView} from '../../engine/kits/downtown/street';
import {pop} from '../../engine/core/clock';
import {MANSION_Z, type Stage} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};

type Extra = {banner: THREE.Material; sold: THREE.Material; pink: THREE.Material; pinkD: THREE.Material; white: THREE.Material; roof: THREE.Material; lawn: THREE.Material;
  wood: THREE.Material; glass: THREE.Material; leaf: THREE.Material; trunk: THREE.Material; hedge: THREE.Material; path: THREE.Material};
export const useSetData = () => {
  const m = useMats();
  return useMemo(() => {
    (m as any).sign = lookToon({map: drawPlaque([['PIGGLY WIGGLY', 2.6, '#f6e7b4'], ['SELF-SERVING STORE', 0.9, '#e9b64a']], {w: 1024, h: 288, bg: '#b2391f', border: '#f6e7b4', inner: '#e9b64a', rivets: true}), emissive: '#3a2410'});
    const x: Extra = {
      banner: lookToon({map: drawPlaque([['1,200 STORES!', 1.6, '#b2391f'], ['IN JUST SIX YEARS', 0.8, '#241726']], {w: 1024, h: 384, bg: '#f6e7b4', border: '#b2391f', inner: '#241726', rivets: true}), emissive: '#2a1a0a'}),
      sold: lookToon({map: drawPlaque([['SOLD', 1.4, '#f6e7b4'], ['TO THE CITY', 0.6, '#f6e7b4']], {w: 512, h: 320, bg: '#b2391f', border: '#f6e7b4'})}),
      pink: lookToon({color: '#e9a0b4'}), pinkD: lookToon({color: '#c9788f'}), white: lookToon({color: '#fbf3e0'}), roof: lookToon({color: '#7a5a6a'}),
      lawn: lookToon({color: '#7aa04a'}), wood: lookToon({color: '#b8864e'}), glass: lookToon({color: '#4a5a7a'}), leaf: lookToon({color: '#5e8f3e'}), trunk: lookToon({color: '#6b4a30'}),
      hedge: lookToon({color: '#4f7a36'}), path: lookToon({color: '#e8d8b0'}),
    };
    return {m, x};
  }, [m]);
};
type D = ReturnType<typeof useSetData>;
type P = {d: D; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 16), sph = new THREE.SphereGeometry(1, 16, 12), cone = new THREE.ConeGeometry(1, 1, 4);
const B: React.FC<{m: THREE.Material; p: [number, number, number]; s: [number, number, number]; g?: THREE.BufferGeometry; r?: [number, number, number]}> = ({m, p, s, g = box, r}) =>
  <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow receiveShadow />;

/** two-storey pink mansion with a white portico; the right wing is still a frame of scaffolding */
const Mansion: React.FC<{x: Extra; sold: number}> = ({x, sold}) => {
  const z = MANSION_Z;
  return (<group>
    <B m={x.lawn} p={[0, -0.04, z + 20]} s={[90, 0.08, 80]} />
    <B m={x.path} p={[0, 0.005, z + 6]} s={[1.6, 0.02, 9]} />
    {/* main block */}
    <B m={x.pink} p={[-1.5, 2.6, z]} s={[9, 5.2, 5]} />
    <B m={x.roof} p={[-1.5, 5.45, z]} s={[9.6, 0.5, 5.6]} /><B m={x.roof} g={cone} p={[-1.5, 6.6, z]} s={[6.8, 1.8, 4]} r={[0, Math.PI / 4, 0]} />
    {/* portico: columns, pediment, steps */}
    {[-3.3, -2.1, -0.9, 0.3].map((cx) => <B key={cx} m={x.white} g={cyl} p={[cx + 0.3, 2.3, z + 2.9]} s={[0.22, 4.6, 0.22]} />)}
    <B m={x.white} p={[-1.2, 4.75, z + 2.9]} s={[4.4, 0.4, 1.0]} /><B m={x.white} g={cone} p={[-1.2, 5.4, z + 2.9]} s={[3.2, 0.9, 0.7]} r={[0, Math.PI / 4, 0]} />
    {[0, 1, 2].map((i) => <B key={i} m={x.white} p={[-1.2, 0.1 + i * 0.2, z + 3.8 - i * 0.35]} s={[3.8 - i * 0.3, 0.2, 0.8]} />)}
    {/* windows + door */}
    {[-5, -3.6, 0.6, 2.0].map((wx) => [1.5, 3.7].map((wy) => <B key={wx + '_' + wy} m={x.glass} p={[wx, wy, z + 2.52]} s={[0.8, 1.2, 0.06]} />))}
    {[-5, -3.6, 0.6, 2.0].map((wx) => [1.5, 3.7].map((wy) => <B key={'f' + wx + '_' + wy} m={x.white} p={[wx, wy, z + 2.5]} s={[0.98, 1.38, 0.05]} />))}
    <B m={x.pinkD} p={[-1.2, 1.4, z + 2.53]} s={[1.1, 2.4, 0.06]} />
    {/* unfinished wing: floor slab, bare posts, scaffold planks */}
    <B m={x.pinkD} p={[5.6, 1.2, z]} s={[5, 2.4, 5]} />
    {[3.4, 5.6, 7.8].map((px) => [z - 2.2, z + 2.2].map((pz) => <B key={px + '_' + pz} m={x.wood} p={[px, 3.8, pz]} s={[0.14, 2.8, 0.14]} />))}
    {[2.6, 4.4].map((py) => <B key={py} m={x.wood} p={[5.6, py, z + 2.45]} s={[4.8, 0.1, 0.5]} />)}
    {[3.0, 8.2].map((px) => <B key={px} m={x.wood} g={cyl} p={[px, 2.6, z + 2.9]} s={[0.05, 5.2, 0.05]} />)}
    {/* hedges + trees */}
    {[-6.5, 4.6].map((hx) => <B key={hx} m={x.hedge} p={[hx, 0.45, z + 4.6]} s={[4.2, 0.9, 0.8]} />)}
    {[[-9.5, z + 2], [9.8, z + 1], [-12, z - 4], [12.5, z - 5]].map(([tx, tz], i) => <group key={i}><B m={x.trunk} g={cyl} p={[tx, 1.2, tz]} s={[0.22, 2.4, 0.22]} /><B m={x.leaf} g={sph} p={[tx, 3.2, tz]} s={[1.7, 1.9, 1.7]} /></group>)}
    {/* SOLD sign on its post */}
    {sold > 0 && <group position={[-3.1, 0, z + 5.6]} scale={pop(sold)}>
      <B m={x.wood} p={[0, 0.55, 0]} s={[0.08, 1.1, 0.08]} /><B m={x.sold} p={[0, 1.3, 0.02]} s={[0.95, 0.6, 0.04]} />
    </group>}
  </group>);
};

export const SetBefore: React.FC<P> = ({d, f, st, cam, tod}) => (<>
  <Set m={d.m} f={f} /><Town tod={tod} /><StreetClock hours={st.clock} />
  {st.cars.map((c, i) => <Car key={i} c={c} />)}
  <ThingsView t={st.things} f={f} cam={cam} />
  {st.banner > 0 && <group position={[0, 5.55, 4.4]} scale={pop(st.banner)}>
    <B m={d.x.banner} p={[0, 0, 0]} s={[4.4, 1.6, 0.08]} />
    {[-1.9, 1.9].map((bx) => <B key={bx} m={d.x.wood} p={[bx, -0.9, -0.05]} s={[0.1, 0.6, 0.1]} />)}
  </group>}
  <Mansion x={d.x} sold={st.sold} />
</>);
export const SetAfter: React.FC<P> = () => null;
export type {Mats};
