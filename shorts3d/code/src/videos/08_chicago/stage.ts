// Chicago staging: who / what is where per frame. Beats = shots in timeline.ts (one narration line each).
// Everything happens on the downtown street, 1850s: the road (x, z 8.3..18.15) is mud. Two hand-built buildings stand on the
// near side in front of the kit's shops, facing +z: the Tremont House hotel (x -6.2..1.6) and the Lake Street block of three
// shops (x 2.0..10.1). A plank boardwalk runs in front of them (z 7.3..8.3). The new street grade is a dirt bank on the road.
import {TOTAL, shotAt, W, ease, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq, type ActName} from '../../engine/chars/rig';
import type {Expr} from '../../engine/chars/charparts';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
export {TOTAL, shotAt};
export type Stage = {people: PersonP[]; carts: never[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number;
  hotelLift: number; blockLift: number; guest: 'wave' | 'sleep' | null; zzz: number;
  bank: {h: number; x0: number; x1: number; z0: number; z1: number; planks: number} | null; pipes: number; mud: number; puddleStink: number; bow: number;
  stairs: number; openSign: number; house: {x: number; spin: number} | null; fire: number; barrow: V3[];
  dust: {p: V3; s: number; a: number; dark?: boolean}[]; signs: {p: V3; a: string; b: string; k: number; s?: number}[]};

const mv = (lf: number, f0: number, f1: number, a: V3, b: V3): V3 => { const u = ease((lf - f0) / Math.max(1, f1 - f0)); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
const ramp = (lf: number, f0: number, n: number) => Math.max(0, Math.min(1, (lf - f0) / n));
// HOTEL / BLOCK: x range, front z, height (without lift). GUEST_WIN: the open window on the first upper floor (x, sill y).
export const HOTEL = {x0: -6.2, x1: 1.6, z: 7.3, h: 13.2}, BLOCK = {x0: 2.0, x1: 10.1, z: 7.3, h: 10.0}, NEXT = {x0: 10.25, x1: 14.4, z: 7.3, h: 10.6};
export const HX = (HOTEL.x0 + HOTEL.x1) / 2, BX = (BLOCK.x0 + BLOCK.x1) / 2, SHOPS = [3.35, 6.05, 8.75];
export const GUEST_WIN: [number, number] = [HX + 0.95, 4.2];
export const BANK_H = 1.6, LIFT_H = 1.6, BLOCK_LIFT = 1.42, HOUSE_Z = 12.8, PIPE_Z = 9.9, GUEST_Z = HOTEL.z - 0.45;
const CREW_H = [-5.4, -3.9, -2.4, -0.9, 0.6], CREW_B = [2.45, 3.5, 4.55, 5.6, 6.65, 7.7, 8.75, 9.8];

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, n = s.name, P: PersonP[] = [], th: Things = {};
  let hotelLift = 0, blockLift = 0, guest: Stage['guest'] = null, zzz = 0, bank: Stage['bank'] = null, pipes = 0, mud = 1, puddleStink = 0, bow = 0;
  let stairs = 0, openSign = 0, house: Stage['house'] = null, fire = 0;
  const dust: Stage['dust'] = [], signs: Stage['signs'] = [], barrow: V3[] = [];
  const w = (word: string) => W(n, word);
  // a worker turning a jackscrew: push / pull in turn, out of phase with his neighbours
  const crank = (who: PersonP['who'], p: V3, i: number, expr: Expr = 'neutral', bg = false) => {
    const list: [number, ActName, Expr?][] = []; for (let t = -((i * 7) % 14); t < 400; t += 14) list.push([t, (list.length % 2 ? 'pull' : 'push'), expr]);
    P.push({who, p, ...seq(lf, list, 5), gaze: [p[0], 0.4, p[2] - 0.7], bg} as PersonP);
  };
  const puffs = (x0: number, x1: number, z0: number, z1: number, y0: number, nn: number, a: number, seed: number, dark = false, rise = 0.9) => { for (let i = 0; i < nn; i++) {
    const u = ((i * 0.618 + seed) % 1), ph = (lf * 0.012 + i * 0.37) % 1;
    dust.push({p: [x0 + (x1 - x0) * u + ph * 0.6, y0 + ph * rise * 3, z0 + (z1 - z0) * ((i * 0.381 + seed * 0.7) % 1)], s: (1.4 + ph * 2.2) * (dark ? 1.9 : 1), a: a * Math.sin(Math.PI * ph), dark}); } };
  switch (n) {
    case 'hook': {   // the hotel rises on jackscrews, the crew turning them; a guest leans out of a window and waves
      hotelLift = 0.55 + 1.05 * ease(ramp(lf, 0, 130));
      guest = lf >= w('people') - 6 ? 'wave' : 'sleep'; zzz = lf < w('people') - 6 ? 1 : 0;
      P.push({who: 'grandma', p: [GUEST_WIN[0], hotelLift + GUEST_WIN[1] - 0.6, GUEST_Z], ...seq(lf, [[0, 'idle', 'closed'], [w('people') - 6, 'wave', 'happy']]), inCar: true, gaze: 'cam'});
      (['man', 'mechanic', 'rancher', 'oldman', 'man'] as PersonP['who'][]).forEach((who, i) => crank(who, [CREW_H[i], 0, 7.95], i, 'tired', i === 4));
      P.push({who: 'goldman', p: [3.2, 0, 9.4], ...seq(lf, [[0, 'point', 'happy'], [w('air'), 'cheer', 'grin']]), gaze: [HX, 2, HOTEL.z]});
      if (lf >= w('1850s') - 2) signs.push({p: [0.3, 0, 9.9], a: 'CHICAGO', b: '1850s', k: ramp(lf, w('1850s') - 2, 6), s: 1.15});
      break;
    }
    case 'mud': {   // the street is a swamp: a man stuck to the knees, a woman stepping round a puddle; the sewage stinks
      P.push({who: 'man', p: [-1.0, -0.42, 10.4], ...seq(lf, [[0, 'pull', 'worried'], [w('mud'), 'tired', 'tired'], [w('mud') + 10, 'pull', 'worried']]), inCar: true, sweat: true, gaze: 'cam'});
      P.push({who: 'woman', p: [0.5, 0, 7.85], ...seq(lf, [[0, 'idle', 'worried'], [w('swamp'), 'shrug', 'worried']]), gaze: [-1.0, 0.8, 10.4]});
      P.push({who: 'shopper2', p: [6.9, 0, 7.9], ...seq(lf, [[0, 'idle', 'neutral'], [w('sewage') - 2, 'cross', 'angry']]), gaze: [5.6, 0.2, 10.6]});
      puddleStink = ramp(lf, w('sewage') - 6, 8);
      break;
    }
    case 'cholera': {   // a black bow on a shop door; a mourner and the doctor
      bow = 1;
      P.push({who: 'grandma', p: [3.0, 0, 8.05], ...seq(lf, [[0, 'slump', 'sad']]), gaze: [SHOPS[0], 1.4, BLOCK.z]});
      P.push({who: 'preacher', p: [4.3, 0, 8.25], ...seq(lf, [[0, 'idle', 'sad'], [w('fourteen'), 'shrug', 'sad']]), gaze: lf > w('fourteen') ? 'cam' : [3.0, 1.3, 8.05]});
      if (lf >= w('fourteen') - 3) signs.push({p: [6.2, 0, 8.9], a: 'CHOLERA 1854', b: '1,400+ DIED', k: ramp(lf, w('fourteen') - 3, 6), s: 1.15});
      break;
    }
    case 'sewer': {   // pipes on the old street; the crew heaps dirt over them; planks go on top as the new street
      pipes = 1;
      const h = BANK_H * ease(ramp(lf, w('buried') - 8, 34));
      bank = {h, x0: -12, x1: 14, z0: 8.6, z1: 11.0, planks: ramp(lf, w('built') - 2, 10)};
      const bx = -1.8 + 0.025 * lf;
      barrow.push([bx + 0.75, 0, 11.75]);
      P.push({who: 'man', p: [bx, 0, 11.75], act: 'push', expr: 'tired', dir: 1, pace: 0.9, sweat: true});
      crank('mechanic', [3.6, 0, 11.6], 1, 'tired');
      P.push({who: 'rancher', p: [5.9, 0, 12.4], ...seq(lf, [[0, 'point', 'neutral'], [w('built'), 'cheer', 'happy']]), gaze: [3, 1.0, 9.9]});
      if (lf > w('buried') - 8 && lf < w('buried') + 30) puffs(-6, 9, 8.8, 10.8, h, 7, 0.55, 0.3);
      break;
    }
    case 'below': {   // the new street is up at the first windows; a shopkeeper looks up from her sunken door
      bank = {h: BANK_H, x0: -12, x1: 5.3, z0: 8.6, z1: 18.15, planks: 1}; stairs = 0;
      P.push({who: 'baker', p: [4.0, 0, 7.8], ...seq(lf, [[0, 'idle', 'surprised'], [w('below'), 'shrug', 'worried']]), gaze: [4.3, 2.6, 9.3]});
      P.push({who: 'youngman', p: [4.3, BANK_H, 9.3], ...seq(lf, [[0, 'idle', 'surprised'], [w('road') - 4, 'point', 'shock']]), inCar: true, gaze: [4.0, 1.2, 7.8]});
      break;
    }
    case 'hotel': {   // the hotel goes up to meet the street while the crew turns the screws below; the guest sleeps through it
      bank = {h: BANK_H, x0: -12, x1: 14, z0: 8.6, z1: 18.15, planks: 1};
      hotelLift = LIFT_H * ease(ramp(lf, w('jacked') - 4, w('inside') - w('jacked') + 10));
      guest = 'sleep'; zzz = 1;
      P.push({who: 'grandma', p: [GUEST_WIN[0], hotelLift + GUEST_WIN[1] - 0.6, GUEST_Z], act: 'idle', expr: 'closed', inCar: true, gaze: 'cam'});
      (['man', 'mechanic', 'rancher', 'oldman', 'man'] as PersonP['who'][]).forEach((who, i) => crank(who, [CREW_H[i], 0, 7.95], i, 'tired', i === 4));
      P.push({who: 'goldman', p: [-4.4, BANK_H, 9.4], ...seq(lf, [[0, 'proud', 'smug'], [w('jacked'), 'point', 'happy'], [w('guests'), 'cross', 'smug']]), inCar: true, gaze: lf < w('guests') ? [HX, 2, HOTEL.z] : 'cam'});
      break;
    }
    case 'block': {   // six hundred men, six thousand screws: the whole row of shops goes up at once
      blockLift = BLOCK_LIFT * ease(ramp(lf, w('turned') - 4, w('block') - w('turned') + 12));
      (['man', 'mechanic', 'rancher', 'oldman', 'man', 'mechanic', 'rancher', 'man'] as PersonP['who'][]).forEach((who, i) => crank(who, [CREW_B[i], 0, 7.95], i, i % 3 ? 'tired' : 'neutral', i >= 4));
      P.push({who: 'goldman', p: [12.4, 0, 8.9], ...seq(lf, [[0, 'point', 'happy'], [w('block'), 'cheer', 'grin']]), gaze: [BX, 2, BLOCK.z]});
      if (lf >= w('hundred') - 3) signs.push({p: [10.7, 0, 8.5], a: '600 MEN', b: '6,000 JACKS', k: ramp(lf, w('hundred') - 3, 6), s: 1.15});
      break;
    }
    case 'open': {   // up in the air, the door is open: a customer climbs the steps, the shopkeeper waves her in
      blockLift = BLOCK_LIFT; stairs = 1; openSign = 1;
      P.push({who: 'baker', p: [SHOPS[1] - 0.2, BLOCK_LIFT, 7.55], ...seq(lf, [[0, 'wave', 'happy']]), inCar: true, gaze: lf > w('closed') ? 'cam' : [SHOPS[1], 1.2, 8.8]});
      const up = ramp(lf, 0, 34);
      P.push({who: 'shopper', p: [SHOPS[1] + 0.35, BLOCK_LIFT * ramp(lf, 8, 30) * 0.82, 9.6 - up * 1.5], act: 'walk', expr: 'happy', inCar: true, pace: 0.8});
      P.push({who: 'woman', p: [SHOPS[1] + 1.7, 0, 9.3], ...seq(lf, [[0, 'idle', 'happy'], [w('never'), 'shrug', 'smirk']]), gaze: 'cam'});
      break;
    }
    case 'roll': {   // a wooden house rolls down the street on logs behind a horse; the visitor counts them
      const hx = -4.5 + 0.03 * lf;
      house = {x: hx, spin: -0.03 * lf / 0.18};
      th.horse = {p: [hx + 5.6, 0, HOUSE_Z + 0.2], dir: 1, bob: Math.abs(Math.sin(lf * 0.25)) * 0.04, rope: [hx + 1.9, 0.9, HOUSE_Z + 0.2]};
      P.push({who: 'man', p: [hx - 2.25, 0, HOUSE_Z + 0.1], act: 'push', expr: 'tired', dir: 1, pace: 0.7, sweat: true});
      P.push({who: 'mechanic', p: [hx + 3.4, 0, HOUSE_Z + 1.1], ...seq(lf, [[0, 'pull', 'tired']]), dir: 1, pace: 0.7});
      P.push({who: 'magee', p: [11.6, 0, 8.25], ...seq(lf, [[0, 'idle', 'surprised'], [w('visitor') - 2, 'think', 'surprised'], [w('nine') - 4, 'present', 'shock']]), gaze: lf > w('nine') - 4 ? 'cam' : [hx + 1.8, 1.4, HOUSE_Z]});
      if (lf >= w('nine') - 3) signs.push({p: [12.9, 0, 9.3], a: '9 HOUSES', b: 'IN ONE DAY', k: ramp(lf, w('nine') - 3, 6), s: 1.15});
      puffs(hx - 1.5, hx + 2.5, HOUSE_Z - 1, HOUSE_Z + 1.4, 0.2, 4, 0.35, 0.6);
      break;
    }
    case 'fire': {   // 1871: the whole downtown burns, the hotel and the block with it
      mud = 1; fire = ramp(lf, 0, 26) * (0.85 + 0.15 * ramp(lf, w('burned'), 20));
      puffs(HOTEL.x0, HOTEL.x1, 5.0, 6.8, HOTEL.h + 1.0, 14, 0.9 * fire, 0.2, true, 2.4);
      puffs(BLOCK.x0, NEXT.x1, 5.0, 6.8, BLOCK.h + 1.0, 12, 0.9 * fire, 0.7, true, 2.4);
      if (lf >= w('1871') - 3) signs.push({p: [3.4, 0, 10.6], a: '1871', b: 'THE GREAT FIRE', k: ramp(lf, w('1871') - 3, 6), s: 1.2});
      break;
    }
  }
  autoGaze(P, []);
  return {people: P, carts: [], extra: [], cars: [], meters: [], things: th, clock: 10.2 + f / 30 / 60, nStoryCars: 0,
    hotelLift, blockLift, guest, zzz, bank, pipes, mud, puddleStink, bow, stairs, openSign, house, fire, barrow, dust, signs};
}

// the stage may move the camera's subjects a little; mv is exported for the takes
export {mv};
