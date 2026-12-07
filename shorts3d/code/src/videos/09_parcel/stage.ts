// Parcel post staging: who / what is where per frame. Beats = shots in timeline.ts (one narration line each).
// Everything happens on the downtown street in front of a small post office (x -3.6..3.6, front z 5.3): the platform scale on the
// sidewalk, the hand truck of parcels, the baby's basket, the Postmaster General's desk, and a railway mail car on rails in the road.
import {TOTAL, shotAt, W, ease, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
import {SHOT_START} from './timeline';
export {TOTAL, shotAt};
type Who = PersonP['who'];
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number;
  scale: number; desk: number; truck: V3 | null; parcels: {p: V3; s: V3; k: number}[]; basket: {p: V3; k: number} | null;
  car: {x: number; spin: number} | null; stamps: {p: V3; k: number; s?: number}[]; dust: {p: V3; s: number; a: number}[];
  signs: {p: V3; a: string; b: string; k: number; s?: number}[]};

const mv = (lf: number, f0: number, f1: number, a: V3, b: V3): V3 => { const u = ease((lf - f0) / Math.max(1, f1 - f0)); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
const ramp = (lf: number, f0: number, n: number) => Math.max(0, Math.min(1, (lf - f0) / n));
// PO: the post office front; SCALE: the platform scale; DESK: the Postmaster General's desk; RAIL_Z: the mail car's centre line;
// FLOOR: the mail car's floor height; CAR_X0 / CAR_V: where the car starts in the train beat and how fast it rolls (m per frame)
export const PO = {x0: -3.6, x1: 3.6, z: 5.3, h: 7.2}, SCALE: V3 = [1.7, 0, 6.75], DESK: V3 = [-1.7, 0, 6.6], RAIL_Z = 10.7, FLOOR = 1.15;
export const CAR_X0 = -2.6, CAR_RUN = 3.0, CAR_STOP = 1.2;
/** the mail car's x at frame t of the train beat (it rolls in and stops before the door close-up; the clerk beat continues stopped) */
export const carX = (t: number) => CAR_X0 + CAR_RUN * ease(Math.min(1, t / 130));
/** chest of a person (adult or kid): where a stamp sticks */
const chest = (p: V3, kid: boolean, dx = 0): V3 => [p[0] + dx, p[1] + (kid ? 0.55 : 0.95), p[2] + 0.12];

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, n = s.name, P: PersonP[] = [], K: CarP[] = [], Mt: MeterP[] = [], th: Things = {};
  let scale = 0, desk = 0, truck: V3 | null = null, basket: Stage['basket'] = null, car: Stage['car'] = null;
  const parcels: Stage['parcels'] = [], stamps: Stage['stamps'] = [], dust: Stage['dust'] = [], signs: Stage['signs'] = [];
  const w = (word: string) => W(n, word);
  const steam = (x: number, nn: number, a: number) => { for (let i = 0; i < nn; i++) { const ph = (lf * 0.012 + i / nn) % 1;
    dust.push({p: [x + 2.2 - ph * 3.2, 3.2 + ph * 2.2, RAIL_Z - 0.3 + (i % 2) * 0.6], s: 1.2 + ph * 2.2, a: a * Math.sin(Math.PI * ph)}); } };
  const pile = (x: number, z: number, k: number) => ([[0, 0, 0.6, 0.42, 0.5], [0.62, 0, 0.5, 0.36, 0.44], [0.25, 0.42, 0.5, 0.34, 0.42], [0.8, 0.36, 0.36, 0.26, 0.34]] as number[][])
    .forEach(([dx, y, sx, sy, sz], i) => parcels.push({p: [x + dx, y + sy / 2, z + (i % 2) * 0.08], s: [sx, sy, sz], k: ramp(k, i * 0.18, 0.3)}));
  switch (n) {
    case 'hook': {   // a boy stands on the post office scale; the clerk slaps a big stamp on his coat; mom beams
      scale = 1;
      const kp: V3 = [SCALE[0], 0.16, SCALE[2]];
      P.push({who: 'kid', p: kp, ...seq(lf, [[0, 'idle', 'happy'], [w('stamps') + 2, 'cheer', 'grin']]), inCar: true, gaze: lf > w('stamps') ? 'cam' : [SCALE[0] + 1.0, 1.4, SCALE[2]]});
      P.push({who: 'woman', p: [0.45, 0, 7.15], ...seq(lf, [[0, 'idle', 'happy'], [w('mailing') - 4, 'present', 'happy'], [w('stamps') + 6, 'proud', 'grin']]), gaze: kp});
      P.push({who: 'banker', p: [2.75, 0, 6.6], ...seq(lf, [[0, 'idle', 'neutral'], [w('stamps') - 8, 'push', 'happy'], [w('stamps') + 10, 'proud', 'smug']]), gaze: kp});
      stamps.push({p: chest(kp, true), k: ramp(lf, w('stamps') - 2, 5), s: 1.3});
      if (lf >= w('1913') - 3) signs.push({p: [-1.7, 0, 7.6], a: 'USA', b: '1913', k: ramp(lf, w('1913') - 3, 6), s: 1.15});
      break;
    }
    case 'launch': {   // the carrier wheels a hand truck of parcels out of the door; the parcel pile grows on "packages"
      const cp = mv(lf, 0, 70, [-0.2, 0, 5.7], [-0.6, 0, 7.2]);
      P.push({who: 'cop', p: cp, ...seq(lf, [[0, 'push', 'happy'], [70, 'proud', 'happy']])});
      truck = [cp[0], 0, cp[2] + 0.55];
      P.push({who: 'banker', p: [1.55, 0, 5.8], ...seq(lf, [[0, 'idle', 'happy'], [w('parcel') - 4, 'present', 'happy']]), gaze: 'cam'});
      pile(1.9, 6.95, ramp(lf, w('packages') - 6, 24));
      if (lf >= w('parcel') - 3) signs.push({p: [0.75, 0, 7.95], a: 'PARCEL POST', b: 'UP TO 11 LB', k: ramp(lf, w('parcel') - 3, 6), s: 1.15});
      break;
    }
    case 'baby': {   // mom hands the baby's basket to the carrier on "mailed"; he walks it down the street to Grandma
      const give = w('mailed'), go = give + 10, cp = mv(lf, go, go + 66, [-1.1, 0, 7.1], [3.3, 0, 7.25]);
      P.push({who: 'man', p: [-2.85, 0, 6.8], ...seq(lf, [[0, 'idle', 'happy'], [give + 6, 'wave', 'happy']]), gaze: cp});
      P.push({who: 'woman', p: [-2.2, 0, 7.05], ...seq(lf, [[0, 'present', 'happy'], [give + 4, 'wave', 'happy']]), gaze: cp});
      P.push({who: 'cop', p: cp, ...seq(lf, [[0, 'idle', 'happy'], [give - 2, 'present', 'happy'], [go, 'walk', 'happy'], [go + 66, 'idle', 'happy']]), dir: 1});
      basket = {p: lf < give ? [-1.7, 0.66, 7.35] : [cp[0] + 0.42, 0.7, cp[2] + 0.18], k: 1};
      P.push({who: 'grandma', p: [4.6, 0, 7.3], ...seq(lf, [[0, 'idle', 'happy'], [w('grandma') - 4, 'wave', 'happy']]), gaze: cp});
      if (lf >= w('mile') - 3) signs.push({p: [5.85, 0, 7.75], a: '1 MILE', b: 'OHIO', k: ramp(lf, w('mile') - 3, 6), s: 1.1});
      break;
    }
    case 'postage': {   // Grandma takes the basket with the big stamp on it; the postage and the insurance cards pop up
      const hand = 34;
      P.push({who: 'cop', p: [3.3, 0, 7.25], ...seq(lf, [[0, 'present', 'happy'], [hand + 6, 'proud', 'smug']]), gaze: lf > hand ? 'cam' : [4.6, 1.2, 7.3]});
      P.push({who: 'grandma', p: [4.6, 0, 7.3], ...seq(lf, [[0, 'wave', 'happy'], [hand - 4, 'present', 'grin']]), gaze: lf > hand ? [4.15, 0.9, 7.5] : [3.3, 1.4, 7.25]});
      basket = {p: lf < hand ? [3.72, 0.72, 7.43] : [4.15, 0.72, 7.5], k: 1};
      if (lf >= w('fifteen') - 3) signs.push({p: [2.15, 0, 7.75], a: 'POSTAGE', b: '15¢', k: ramp(lf, w('fifteen') - 3, 6), s: 1.1});
      if (lf >= w('insured') - 3) signs.push({p: [5.8, 0, 7.75], a: 'INSURED', b: '$50', k: ramp(lf, w('insured') - 3, 6), s: 1.1});
      break;
    }
    case 'train': case 'clerk': {   // the mail car rolls down the street; the girl waves from the open door, stamps on her coat; the clerk beside her
      const t = n === 'train' ? lf : lf + SHOT_START.clerk - SHOT_START.train;
      const cx = carX(t), moving = t < 130;
      car = {x: cx, spin: -cx * 3.2};
      steam(cx + 2.4, 8, moving ? 0.75 : 0.35);
      const gp: V3 = [cx - 0.35, FLOOR, RAIL_Z + 0.75], kp: V3 = [cx + 0.5, FLOOR, RAIL_Z + 0.5];
      if (n === 'train') {
        P.push({who: 'girl', p: gp, ...seq(lf, [[0, 'wave', 'happy'], [w('stamps') - 2, 'proud', 'grin']]), inCar: true, gaze: 'cam'});
        P.push({who: 'oldman', p: kp, ...seq(lf, [[0, 'idle', 'happy']]), inCar: true, gaze: gp});
        [-0.12, 0.0, 0.12].forEach((dx, i) => stamps.push({p: chest(gp, true, dx), k: ramp(lf, w('fifty-three') - 3 + i * 3, 5), s: 0.55}));
        if (lf >= w('seventy-three') - 3) signs.push({p: [-3.3, 0, 7.7], a: '73 MILES', b: 'IDAHO', k: ramp(lf, w('seventy-three') - 3, 6), s: 1.1});
        if (lf >= w('fifty-three') - 3) signs.push({p: [3.4, 0, 7.7], a: '53¢', b: 'IN STAMPS', k: ramp(lf, w('fifty-three') - 3, 6), s: 1.1});
      } else {
        P.push({who: 'girl', p: gp, ...seq(lf, [[0, 'proud', 'grin'], [w('relative'), 'cheer', 'happy']]), inCar: true, gaze: kp});
        P.push({who: 'oldman', p: kp, ...seq(lf, [[0, 'idle', 'happy'], [w('relative') - 4, 'wink', 'wink']]), inCar: true, gaze: 'cam'});
        [-0.12, 0.0, 0.12].forEach((dx) => stamps.push({p: chest(gp, true, dx), k: 1, s: 0.55}));
      }
      break;
    }
    case 'ban': {   // the Postmaster General at his desk bangs down the rule: no more people in the mail
      desk = 1;
      P.push({who: 'goldman', p: [DESK[0], 0, DESK[2] - 0.6], ...seq(lf, [[0, 'think', 'neutral'], [w('banned') - 4, 'point', 'angry'], [w('people'), 'cross', 'smug']]), gaze: 'cam'});
      if (lf >= w('banned') - 2) signs.push({p: [DESK[0] + 1.55, 0, DESK[2] + 0.75], a: 'NO PEOPLE', b: 'BY MAIL', k: ramp(lf, w('banned') - 2, 5), s: 1.2});
      break;
    }
    case 'florida': {   // it didn't stop everyone: a carrier walks a little girl with a stamp tag past the fuming Postmaster General
      desk = 1;
      P.push({who: 'goldman', p: [DESK[0], 0, DESK[2] - 0.6], ...seq(lf, [[0, 'cross', 'smug'], [24, 'cross', 'angry'], [w('mailed'), 'shrug', 'shock']]), gaze: [DESK[0] + 3, 1.0, 7.8]});
      signs.push({p: [DESK[0] + 1.55, 0, DESK[2] + 0.75], a: 'NO PEOPLE', b: 'BY MAIL', k: 1, s: 1.2});
      const cp = mv(lf, 8, 150, [-3.4, 0, 8.0], [2.2, 0, 8.0]);
      P.push({who: 'cop', p: cp, ...seq(lf, [[0, 'idle', 'happy'], [8, 'walk', 'happy'], [150, 'proud', 'happy']]), dir: 1});
      const gp: V3 = [cp[0] + 0.62, 0, cp[2] + 0.12];
      P.push({who: 'girl', p: gp, ...seq(lf, [[0, 'idle', 'happy'], [8, 'walk', 'happy'], [150, 'wave', 'grin']]), dir: 1, gaze: lf > 150 ? 'cam' : undefined});
      stamps.push({p: chest(gp, true), k: 1, s: 0.9});
      if (lf >= w('1915') - 3) signs.push({p: [4.1, 0, 7.75], a: '720 MILES', b: 'FLA. TO VA.', k: ramp(lf, w('seven') - 3, 6), s: 1.15});
      break;
    }
    case 'few': {   // all the known cases in one row: seven kids with stamps, popping their stamps in turn
      (['kid', 'girl', 'paperboy', 'girl', 'kid', 'girl', 'paperboy'] as Who[]).forEach((who, i) => {
        const p: V3 = [-1.5 + i * 0.6, 0, 7.5 + (i % 2) * 0.2];
        P.push({who, p, ...seq(lf, [[0, 'idle', 'happy'], [w('seven') + i * 2, i % 2 ? 'wave' : 'cheer', 'grin']]), gaze: 'cam', seed: i});
        stamps.push({p: chest(p, true), k: ramp(lf, w('only') + i * 3, 5), s: 0.85});
      });
      if (lf >= w('seven') - 3) signs.push({p: [0.3, 0, 6.55], a: 'ABOUT 7', b: 'KNOWN KIDS', k: ramp(lf, w('seven') - 3, 6), s: 1.15});
      break;
    }
    case 'rode': {   // the mail car stopped at the post office: the carrier and the girl sit in the open door, legs dangling, waving
      car = {x: CAR_STOP, spin: 0};
      const gp: V3 = [CAR_STOP - 0.35, FLOOR - 0.47, RAIL_Z + 1.25], cp: V3 = [CAR_STOP + 0.45, FLOOR - 0.47, RAIL_Z + 1.25];
      P.push({who: 'girl', p: gp, ...seq(lf, [[0, 'idle', 'happy'], [w('rode') - 4, 'wave', 'grin']]), sit: true, inCar: true, gaze: lf > w('rode') ? 'cam' : cp});
      P.push({who: 'cop', p: cp, ...seq(lf, [[0, 'idle', 'happy'], [w('mailman') - 4, 'proud', 'smug']]), sit: true, inCar: true, gaze: 'cam'});
      stamps.push({p: chest([gp[0], gp[1] + 0.02, gp[2]], true), k: 1, s: 0.8});
      break;
    }
  }
  autoGaze(P, Mt);
  return {people: P, carts: [], extra: [], cars: K, meters: Mt, things: th, clock: 10.2 + f / 30 / 60, nStoryCars: K.length,
    scale, desk, truck, parcels, basket, car, stamps, dust, signs};
}
