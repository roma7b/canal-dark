// No parachute, 1944: who / what is where per frame (identity timeline). No town here: the story builds its own
// night sky with the bomber, the burning fuselage, and a snowy pine forest (see set.tsx).
import {TOTAL, shotAt, W, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export {TOTAL, shotAt};
export type World = 'sky' | 'fuse' | 'forest';
export type Props3 = {
  bomber?: {p: V3; s: number; fire: number; ry?: number; roll?: number};   // fire 0..1
  clouds?: {speed: number; up: number};                                    // up = falling (clouds rise past)
  pack?: {p: V3; burn: number; k: number};                                 // the parachute pack, burn 0..1
  wreck?: {p: V3};
  tree?: {p: V3; hit: number};                                             // the pine he falls through, hit = seconds since impact
  thud?: {p: V3; t: number};                                               // snow burst, t = seconds since landing
  cert?: {p: V3; k: number};
  drift?: {p: V3};                                                         // snowdrift he sits in
};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number;
  props: Props3; snow: number; world: World};
const cl = (x: number) => Math.max(0, Math.min(1, x));
const ramp = (lf: number, a: number, d = 9) => cl((lf - a) / d);

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, P: PersonP[] = [], pr: Props3 = {};
  let world: World = 'sky', snow = 0;
  const TAIL: V3 = [-10.6, 0.25, 0];   // the tail turret (bomber at the origin, nose +x)
  switch (s.name) {
    case 'hook': {
      P.push({who: 'alkemade', p: [0, 0, 0], act: 'cheer', expr: 'shock', gaze: 'cam'});
      pr.bomber = {p: [14, 22, -40], s: 1, fire: 1, ry: 0.4, roll: 0.3};
      pr.clouds = {speed: 0, up: 9};
      break;
    }
    case 'intro': {
      pr.bomber = {p: [0, 0, 0], s: 1, fire: 0};
      pr.clouds = {speed: 6, up: 0};
      P.push({who: 'alkemade', p: TAIL, act: 'idle', expr: 'neutral', look: 0.2});
      break;
    }
    case 'hit': {
      pr.bomber = {p: [0, 0, 0], s: 1, fire: ramp(lf, W('hit', 'hit'), 8), roll: 0.08 * Math.sin(lf * 0.4) * ramp(lf, W('hit', 'hit'), 6)};
      pr.clouds = {speed: 6, up: 0};
      P.push({who: 'alkemade', p: TAIL, ...seq(lf, [[0, 'idle', 'neutral'], [W('hit', 'hit'), 'idle', 'shock']])});
      break;
    }
    case 'chute': {
      world = 'fuse';
      P.push({who: 'alkemade', p: [0.9, 0, 0.3], ...seq(lf, [[0, 'point', 'shock'], [W('chute', 'burning') - 4, 'shrug', 'worried']]), gaze: [-0.6, 0.6, -0.3]});
      pr.pack = {p: [-0.6, 0.5, -0.35], burn: 0.5 + 0.5 * ramp(lf, 10, 60), k: 1};
      break;
    }
    case 'jump': {
      pr.bomber = {p: [0, 0, 0], s: 1, fire: 1, roll: 0.06 * Math.sin(lf * 0.4)};
      pr.clouds = {speed: 6, up: 0};
      const j = W('jump', 'jumped');
      if (lf < j) P.push({who: 'alkemade', p: TAIL, ...seq(lf, [[0, 'idle', 'worried'], [W('jump', 'jump'), 'think', 'worried']]), sweat: true});
      else { const u = (lf - j) / 30; P.push({who: 'alkemade', p: [TAIL[0] - 1.2 - u * 3.5, TAIL[1] - u * u * 9, TAIL[2] + u * 1.5], act: 'cheer', expr: 'shock'}); }
      break;
    }
    case 'fall': {
      P.push({who: 'alkemade', p: [0, 0, 0], act: 'cheer', expr: 'shock', gaze: 'cam'});
      pr.bomber = {p: [10, 26, -36], s: 1, fire: 1, ry: 0.4, roll: 0.3};
      pr.clouds = {speed: 0, up: 9};
      break;
    }
    case 'woke': case 'hurt': case 'q': {
      world = 'forest'; snow = 1;
      const hurt = s.name !== 'woke';
      P.push({who: 'alkemade', p: [0, 0.18, 0], sit: true, ...(s.name === 'woke' ? {act: 'tired', expr: 'tired'} : s.name === 'hurt' ? seq(lf, [[0, 'tired', 'sad'], [W('hurt', 'burns'), 'shrug', 'tired']]) : {act: 'think', expr: 'worried'}),
        gaze: s.name === 'woke' ? [0.6, 12, -3] : 'cam', sweat: hurt});
      pr.drift = {p: [0, 0, 0]};
      pr.wreck = {p: [-9, 0, -9]};
      break;
    }
    case 'trees': {
      world = 'forest'; snow = 1;
      const T0 = 0, tp = W('trees', 'branches') - 2, ts = W('trees', 'snow') + 2;
      // falling: fast to the treetop, slowed by the branches, then into the snow
      const y = lf < tp ? 8.5 - 4 * cl((lf - T0) / Math.max(1, tp - T0)) : lf < ts ? 4.5 - 4.5 * cl((lf - tp) / Math.max(1, ts - tp)) : 0;
      P.push({who: 'alkemade', p: [2.0, y, -0.1], act: lf < ts ? 'cheer' : 'slump', expr: lf < ts ? 'shock' : 'surprised', gaze: 'cam'});
      pr.tree = {p: [2.4, 0, -2.2], hit: lf > tp ? (lf - tp) / 30 : -1};
      pr.thud = {p: [2.0, 0, -0.1], t: lf > ts ? (lf - ts) / 30 : -1};
      pr.wreck = {p: [-9, 0, -9]};
      break;
    }
    case 'gestapo': case 'found': case 'end': {
      world = 'forest'; snow = 0;
      const end = s.name === 'end', found = s.name === 'found';
      P.push({who: 'alkemade', p: [-0.4, 0, 0.4], ...(end ? seq(lf, [[0, 'idle', 'surprised'], [W('end', 'certificate'), 'present', 'grin']]) : found ? seq(lf, [[0, 'point', 'happy']]) : {act: 'talk', expr: 'worried', talk: true}), gaze: found ? [-3.4, 0.6, -2.6] : undefined});
      P.push({who: 'officer1', p: [1.2, 0, 0.1], ...(end ? {act: 'present', expr: 'surprised'} : found ? {act: 'idle', expr: 'surprised'} : {act: 'cross', expr: 'smug'}), gaze: found ? [-3.4, 0.6, -2.6] : [-0.4, 1.5, 0.4]});
      P.push({who: 'officer2', p: [2.3, 0, -0.3], ...(end ? {act: 'idle', expr: 'surprised'} : found ? {act: 'idle', expr: 'shock'} : {act: 'cross', expr: 'angry'}), gaze: found ? [-3.4, 0.6, -2.6] : [-0.4, 1.5, 0.4]});
      pr.wreck = {p: [-7.5, 0, -6.5]};
      pr.pack = {p: [-3.4, 0.35, -2.6], burn: 1, k: found || end ? ramp(lf, found ? W('found', 'parachute') - 6 : -99, 8) : 0};
      if (end) pr.cert = {p: [0.2, 1.6, 0.95], k: ramp(lf, W('end', 'certificate') - 3, 8)};
      break;
    }
  }
  autoGaze(P, []);
  return {people: P, carts: [], extra: [], cars: [], meters: [], things: {}, clock: 0, nStoryCars: 0, props: pr, snow, world};
}
