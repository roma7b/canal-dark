// Trenton staging: who / what is where per frame. Beats = shots in timeline.ts (one narration line each).
// One winter world: the Pennsylvania bank (snow, z > RZ) with the camp around x 0, the Delaware (water, z < RZ, x < 30) with ice floes and
// Durham boats, a snowy road (x 12..26) and Trenton's street (x 36..54, houses fronting z 3.6). The painting tableau stands at x -40.
import {TOTAL, shotAt, W, ease, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
import {MOOD} from './look';
import {SHOT_START} from './timeline';
export {TOTAL, shotAt};
type Who = PersonP['who'];
export type Boat = {p: V3; ry: number; row: number; cargo?: 'cannon' | 'horse'; seats: number};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number;
  mood: number; snow: number; boats: Boat[]; fire: number; table: number; lanterns: V3[]; cannons: {p: V3; ry: number}[]; puffs: {p: V3; s: number; a: number}[];
  tavern: number; mugs: number; frame: number; flag: V3 | null; signs: {p: V3; a: string; b: string; k: number; s?: number}[]};

const mv = (lf: number, f0: number, f1: number, a: V3, b: V3): V3 => { const u = ease((lf - f0) / Math.max(1, f1 - f0)); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
const lin = (lf: number, f0: number, f1: number, a: V3, b: V3): V3 => { const u = Math.max(0, Math.min(1, (lf - f0) / Math.max(1, f1 - f0))); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
const ramp = (lf: number, f0: number, n: number) => Math.max(0, Math.min(1, (lf - f0) / n));
/** RZ: the near bank's edge (land z > RZ); WATER: the river surface; FIRE: the camp fire; TABLE: Washington's field table; TOWN_X: Trenton's
 *  street centre; HOUSE_Z: the house fronts; FRAME: the painting frame's centre on the bank (the tableau boat floats behind it) */
export const RZ = 1.2, WATER = -0.12, DECK = 0.0, SEAT = 0.26, FIRE: V3 = [2.6, 0, 3.0], TABLE: V3 = [-2.4, 0, 4.4], TOWN_X = 45, HOUSE_Z = 3.6;
export const FRAME: V3 = [-40, 0, 2.4], FRAME_W = 6.4, FRAME_H = 4.4, FRAME_Y = 0.35;
/** the boat that carries Washington across, in the storm and boats beats */
export const boatA = (t: number): V3 => [-6.2 + t * 0.022, WATER, -1.7];
/** a Durham boat's crew: rowers on the thwarts (seated, facing the stern), standing passengers; local x along the boat (bow +x) */
const crew = (P: PersonP[], b: Boat, lf: number, stand: [Who, number, number][], rowers: number, seed: number) => {
  const s = b.ry === 0 ? 1 : -1, at = (dx: number, dz: number, y: number): V3 => [b.p[0] + dx * s, y, b.p[2] + dz * s];
  for (let i = 0; i < rowers; i++) { const dx = -1.7 + i * 1.05;
    P.push({who: 'rower', p: at(dx, (i % 2 ? 0.18 : -0.18), SEAT - 0.47), ...seq(lf, [[0, 'pull', 'tired']]), sit: true, inCar: true, seed: seed + i, pace: 1.4}); }
  stand.forEach(([who, dx, dz], i) => P.push({who, p: at(dx, dz, DECK), ...seq(lf, [[0, 'idle', 'neutral']]), inCar: true, seed: seed + 10 + i}));
};

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, n = s.name, P: PersonP[] = [], K: CarP[] = [], Mt: MeterP[] = [], th: Things = {};
  let snow = 0.5, fire = 0, table = 0, tavern = 0, mugs = 0, frame = 0, flag: V3 | null = null;
  const boats: Boat[] = [], lanterns: V3[] = [], cannons: Stage['cannons'] = [], puffs: Stage['puffs'] = [], signs: Stage['signs'] = [];
  const w = (word: string) => W(n, word);
  const sign = (p: V3, a: string, b: string, word: string, sc = 1.1) => { if (lf >= w(word) - 3) signs.push({p, a, b, k: ramp(lf, w(word) - 3, 6), s: sc}); };
  const moored = () => { boats.push({p: [-4.4, WATER, -0.75], ry: 0, row: 0, seats: 3}, {p: [6.4, WATER, -0.9], ry: Math.PI, row: 0, seats: 3}); };
  const street = () => { cannons.push({p: [TOWN_X - 8.2, 0, 7.4], ry: 0.5}); };
  switch (n) {
    case 'hook': {   // Christmas night at the ferry: snow falls, men huddle at a fire, Washington stares across the river, then turns to us
      fire = 1; moored();
      P.push({who: 'washington', p: [0.5, 0, 4.3], ...seq(lf, [[0, 'think', 'neutral'], [w('losing') - 4, 'slump', 'worried']]), gaze: lf > w('losing') - 6 ? 'cam' : [0.2, 1.4, -3]});
      P.push({who: 'soldier', p: [2.0, 0, 3.55], ...seq(lf, [[0, 'tired', 'tired']]), gaze: FIRE, seed: 1});
      P.push({who: 'soldier2', p: [3.3, 0, 3.65], ...seq(lf, [[0, 'cross', 'sad']]), gaze: FIRE, seed: 2});
      sign([-1.5, 0, 5.1], 'DEC. 25', '1776', '1776', 1.15);
      break;
    }
    case 'army': {   // the men shiver by the fire; on "home" one of them shoulders off into the snow, waving goodbye
      fire = 1; moored();
      const go = w('home') - 2, gp = mv(lf, go, go + 60, [3.4, 0, 3.7], [6.2, 0, 4.6]);
      P.push({who: 'soldier', p: [1.9, 0, 3.6], ...seq(lf, [[0, 'tired', 'tired'], [w('home') + 4, 'shrug', 'worried']]), gaze: lf > w('home') ? gp : FIRE, seed: 1});
      P.push({who: 'soldier2', p: gp, ...seq(lf, [[0, 'cross', 'tired'], [go, 'walk', 'happy'], [go + 60, 'wave', 'happy']]), dir: 1, gaze: lf > go + 50 ? 'cam' : undefined, seed: 2});
      P.push({who: 'rower', p: [2.7, 0, 4.25], ...seq(lf, [[0, 'tired', 'tired'], [w('freezing'), 'cross', 'tired']]), gaze: 'cam', seed: 3});
      sign([4.8, 0, 5.0], 'ENLISTMENTS', 'END DEC. 31', 'year', 1.1);
      break;
    }
    case 'plan': {   // at the field table Washington taps the map ("surprise"), then points across the river ("Trenton")
      fire = 1; table = 1; moored();
      P.push({who: 'washington', p: [TABLE[0], 0, TABLE[2] - 0.7], ...seq(lf, [[0, 'think', 'neutral'], [w('surprise') - 4, 'point', 'smug'], [w('attack') - 2, 'present', 'proud']]),
        gaze: lf < w('attack') - 2 ? [TABLE[0], 0.8, TABLE[2]] : 'cam'});
      P.push({who: 'soldier', p: [TABLE[0] + 1.15, 0, TABLE[2] - 0.35], ...seq(lf, [[0, 'idle', 'neutral'], [w('icy'), 'think', 'worried'], [w('attack') + 2, 'cheer', 'grin']]), gaze: [TABLE[0], 0.8, TABLE[2]], seed: 1});
      sign([TABLE[0] - 1.45, 0, TABLE[2] + 0.55], 'SURPRISE', 'ATTACK', 'surprise', 1.1);
      break;
    }
    case 'storm': {   // out on the river in the storm: sleet, ice floes, Washington standing in the bow of a Durham boat
      snow = 1.6;
      const b: Boat = {p: boatA(lf), ry: 0, row: 1, seats: 3}; boats.push(b);
      crew(P, b, lf, [['washington', 2.0, 0.0], ['soldier', 1.15, 0.25]], 3, 20);
      const wi = P.findIndex((q) => q.who === 'washington'); P[wi] = {...P[wi], ...seq(lf, [[0, 'proud', 'neutral'], [w('ice') - 2, 'point', 'worried']]), gaze: [b.p[0] + 6, 1.0, b.p[2] - 2]};
      sign([boatA(0)[0] + 4.6, 0, RZ + 0.9], 'SLEET, SNOW', 'AND ICE', 'Sleet', 1.1);
      break;
    }
    case 'boats': {   // the Marblehead men row: close on a rower, then wide on the ferry: men, a cannon, a horse, back and forth
      snow = 1.0;
      const tt = lf + (SHOT_LEN.storm ?? 0);
      const a: Boat = {p: boatA(tt), ry: 0, row: 1, seats: 3}, c: Boat = {p: [-1.0 - lf * 0.02, WATER, -3.9], ry: Math.PI, row: 1, seats: 2, cargo: 'cannon'},
        h: Boat = {p: [-9.0 + lf * 0.02, WATER, -6.0], ry: 0, row: 1, seats: 2, cargo: 'horse'};
      boats.push(a, c, h);
      crew(P, a, lf, [['washington', 2.0, 0.0], ['soldier', 1.15, 0.25], ['soldier2', 0.75, -0.25]], 3, 20);
      crew(P, c, lf, [['soldier', -1.9, 0.0]], 2, 40);
      crew(P, h, lf, [], 2, 60);
      th.horse = {p: [h.p[0] + 1.2, DECK, h.p[2]], dir: 1, bob: Math.sin(lf * 0.12) * 0.02};
      sign([-1.8, 0, RZ + 0.95], 'MARBLEHEAD', 'MASSACHUSETTS', 'Marblehead', 1.1);
      sign([2.4, 0, RZ + 0.95], '2,400 MEN', '18 CANNONS', 'twenty-four', 1.15);
      break;
    }
    case 'late': {   // the last boat lands at the far bank under a lantern; the clock signs: midnight planned, 3 a.m. done
      snow = 0.8; lanterns.push([-7.2, 0, RZ + 0.7]);
      boats.push({p: [-9.0, WATER, -0.6], ry: 0, row: 0, seats: 2});
      P.push({who: 'washington', p: [-6.3, 0, 2.6], ...seq(lf, [[0, 'think', 'neutral'], [w('three') - 4, 'shrug', 'tired']]), gaze: lf > w('three') - 6 ? 'cam' : [-9, 1, -0.6]});
      const sp = mv(lf, 6, 70, [-8.6, 0, RZ + 0.35], [-7.7, 0, 3.2]);
      P.push({who: 'soldier', p: sp, ...seq(lf, [[0, 'tiredWalk', 'tired'], [70, 'tired', 'tired']]), dir: 1, seed: 1});
      P.push({who: 'rower', p: [-9.6, SEAT - 0.47, -0.6], ...seq(lf, [[0, 'tired', 'tired']]), sit: true, inCar: true, seed: 3});
      sign([-4.7, 0, 3.4], 'PLAN', 'MIDNIGHT', 'midnight', 1.05);
      sign([-3.4, 0, 3.9], 'DONE', '3 A.M.', 'three', 1.15);
      break;
    }
    case 'march': {   // before dawn the column marches along the snowy road toward Trenton, Washington in front
      snow = 0.9;
      const x0 = 13.0 + lf * 0.03;
      P.push({who: 'washington', p: [x0 + 1.4, 0, 5.8], ...seq(lf, [[0, 'walk', 'neutral']]), dir: 1, pace: 0.9});
      (['soldier', 'soldier2', 'rower', 'soldier', 'soldier2'] as Who[]).forEach((who, i) =>
        P.push({who, p: [x0 - i * 0.85, 0, 5.8 + (i % 2 ? 0.28 : -0.1)], ...seq(lf, [[0, 'tiredWalk', 'tired']]), dir: 1, seed: 30 + i, pace: 0.9}));
      sign([21.8, 0, 6.5], 'TO TRENTON', '', 'Trenton', 1.15);
      break;
    }
    case 'hessians': {   // Trenton's street at first light: Hessian grenadiers on guard in tall brass caps, their colonel in front
      snow = 0.6; street();
      P.push({who: 'rall', p: [TOWN_X, 0, 5.3], ...seq(lf, [[0, 'proud', 'smug'], [w('hired') - 2, 'cross', 'smug']]), gaze: 'cam'});
      [-1.3, 1.3, -2.5, 2.5].forEach((dx, i) => P.push({who: 'hessian', p: [TOWN_X + dx, 0, 4.85 + (i > 1 ? -0.2 : 0)], ...seq(lf, [[0, 'idle', 'neutral'], [w('German') + i * 3, 'proud', 'neutral']]), gaze: 'cam', seed: 50 + i}));
      sign([TOWN_X + 3.9, 0, 5.9], 'HESSIANS', 'HIRED BY BRITAIN', 'Hessians', 1.15);
      break;
    }
    case 'myth': {   // the legend: Hessians toasting at a table with mugs ... on "myth" the mugs vanish and they stand to attention
      snow = 0.5; street(); tavern = 1; mugs = 1 - ramp(lf, w('myth') - 2, 5);
      const snap = w('myth');
      [[-0.85, 'hessian'], [0.0, 'rall'], [0.85, 'hessian']].forEach(([dx, who], i) => P.push({who: who as Who, p: [TOWN_X + (dx as number), 0, 5.0],
        ...seq(lf, [[0, i === 1 ? 'cheer' : 'bounce', 'happy'], [w('drunk'), 'cheer', 'grin'], [snap, 'proud', 'neutral']]), gaze: lf > snap ? 'cam' : [TOWN_X, 0.9, 5.7], seed: 60 + i}));
      sign([TOWN_X + 2.4, 0, 6.2], 'DRUNK?', 'A MYTH', 'myth', 1.2);
      break;
    }
    case 'attack': {   // the Americans charge in from both ends of the street; the Hessians spin round, shocked
      snow = 0.6; street();
      const L = (i: number) => mv(lf, 2 + i * 3, 46 + i * 3, [TOWN_X - 4.2 - i * 0.6, 0, 6.2 + i * 0.35], [TOWN_X - 1.9 - i * 0.5, 0, 6.0 + i * 0.35]);
      const R = (i: number) => mv(lf, 4 + i * 3, 48 + i * 3, [TOWN_X + 4.2 + i * 0.6, 0, 6.3 + i * 0.35], [TOWN_X + 1.9 + i * 0.5, 0, 6.1 + i * 0.35]);
      P.push({who: 'washington', p: L(0), ...seq(lf, [[0, 'walk', 'angry'], [46, 'point', 'angry']]), dir: 1, pace: 1.7});
      P.push({who: 'soldier', p: L(1), ...seq(lf, [[0, 'walk', 'angry'], [49, 'point', 'angry']]), dir: 1, pace: 1.7, seed: 1});
      P.push({who: 'soldier2', p: R(0), ...seq(lf, [[0, 'walk', 'angry'], [48, 'point', 'angry']]), dir: -1, pace: 1.7, seed: 2});
      P.push({who: 'rower', p: R(1), ...seq(lf, [[0, 'walk', 'angry'], [51, 'point', 'angry']]), dir: -1, pace: 1.7, seed: 3});
      P.push({who: 'rall', p: [TOWN_X, 0, 5.1], ...seq(lf, [[0, 'idle', 'neutral'], [12, 'shrug', 'shock']]), gaze: lf < 30 ? [TOWN_X - 6, 1.2, 6] : [TOWN_X + 6, 1.2, 6]});
      P.push({who: 'hessian', p: [TOWN_X + 1.0, 0, 4.7], ...seq(lf, [[0, 'idle', 'neutral'], [16, 'shrug', 'surprised']]), gaze: [TOWN_X + 6, 1.2, 6], seed: 51});
      P.push({who: 'hessian', p: [TOWN_X - 1.0, 0, 4.7], ...seq(lf, [[0, 'idle', 'neutral'], [14, 'shrug', 'surprised']]), gaze: [TOWN_X - 6, 1.2, 6], seed: 52});
      if (lf > 6) puffs.push({p: [TOWN_X - 7.0, 1.0, 7.9], s: 1.2 + ramp(lf, 6, 30) * 2.2, a: 0.7 * (1 - ramp(lf, 20, 40))});
      break;
    }
    case 'captured': {   // a row of Hessians, hands up; two Americans keep watch
      snow = 0.5; street();
      for (let i = 0; i < 6; i++) P.push({who: 'hessian', p: [TOWN_X - 2.0 + i * 0.8, 0, 5.0 + (i % 2) * 0.22], ...seq(lf, [[0, 'idle', 'worried'], [4 + i * 3, 'cheer', 'worried']]), gaze: 'cam', seed: 70 + i});
      P.push({who: 'soldier', p: [TOWN_X - 3.2, 0, 5.9], ...seq(lf, [[0, 'proud', 'smug']]), gaze: [TOWN_X, 1.2, 5], seed: 1});
      P.push({who: 'soldier2', p: [TOWN_X + 3.2, 0, 5.9], ...seq(lf, [[0, 'proud', 'smug']]), gaze: [TOWN_X, 1.2, 5], seed: 2});
      sign([TOWN_X + 0.0, 0, 6.7], 'NEARLY 900', 'CAPTURED', 'nine', 1.15);
      break;
    }
    case 'cost': {   // quiet: snow falls on Washington and a soldier standing with bowed heads; the card names the cost
      snow = 1.0; street();
      P.push({who: 'washington', p: [TOWN_X - 0.6, 0, 5.6], ...seq(lf, [[0, 'slump', 'sad']]), gaze: [TOWN_X - 0.4, 0, 6.6]});
      P.push({who: 'soldier', p: [TOWN_X + 0.45, 0, 5.75], ...seq(lf, [[0, 'slump', 'sad'], [w('froze') - 2, 'tired', 'sad']]), gaze: [TOWN_X, 0, 6.6], seed: 1});
      sign([TOWN_X + 2.0, 0, 6.3], '2 AMERICANS DIED', 'FROM THE COLD', 'froze', 1.1);
      break;
    }
    case 'saved': {   // the men cheer in the street, Washington proud in the middle
      snow = 0.4; street();
      P.push({who: 'washington', p: [TOWN_X, 0, 5.6], ...seq(lf, [[0, 'proud', 'smug']]), gaze: 'cam'});
      ([['soldier', -1.1], ['soldier2', 1.1], ['rower', -2.2], ['soldier', 2.2]] as [Who, number][]).forEach(([who, dx], i) =>
        P.push({who, p: [TOWN_X + dx, 0, 5.3 + (i > 1 ? -0.2 : 0)], ...seq(lf, [[0, 'idle', 'happy'], [w('win') + i * 2, 'cheer', 'grin']]), gaze: 'cam', seed: 80 + i}));
      sign([TOWN_X - 3.5, 0, 6.2], 'VICTORY', 'DEC. 26, 1776', 'win', 1.15);
      break;
    }
    case 'painting': case 'flag': {   // daylight: a gilded frame on the bank holds the famous pose - Washington standing in the bow, the flag behind
      snow = 0; frame = 1;
      const b: Boat = {p: [FRAME[0] - 0.4, WATER, FRAME[2] - 3.2], ry: 0, row: n === 'painting' ? 0.6 : 0.4, seats: 3}; boats.push(b);
      crew(P, b, lf, [['washington', 1.9, 0.0], ['soldier2', -0.55, -0.2]], 3, 90);
      const wi = P.findIndex((q) => q.who === 'washington'); P[wi] = {...P[wi], ...seq(lf, [[0, 'proud', 'proud']]), gaze: [b.p[0] + 8, 1.6, b.p[2] + 1]};
      flag = [b.p[0] - 0.3, DECK, b.p[2] - 0.2];
      if (n === 'painting') sign([FRAME[0] + 2.4, 0, FRAME[2] + 3.4], 'PAINTED 1851', 'IN GERMANY', 'seventy-five', 1.3);
      else if (lf < w('flag') - 3) sign([FRAME[0] + 3.0, 0, FRAME[2] + 1.9], 'REAL CROSSING', 'WAS AT NIGHT', 'daylight', 1.05); else sign([FRAME[0] + 3.0, 0, FRAME[2] + 1.9], 'THIS FLAG', 'CAME IN 1777', 'flag', 1.05);
      break;
    }
  }
  autoGaze(P, Mt);
  return {people: P, carts: [], extra: [], cars: K, meters: Mt, things: th, clock: 0, nStoryCars: 0,
    mood: MOOD(f), snow, boats, fire, table, lanterns, cannons, puffs, tavern, mugs, frame, flag, signs};
}
const SHOT_LEN: Record<string, number> = {storm: SHOT_START.boats - SHOT_START.storm};
