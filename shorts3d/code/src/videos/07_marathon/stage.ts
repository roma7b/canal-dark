// Marathon staging: who / what is where per frame. Beats = shots in timeline.ts (one narration line each).
// Everything happens on the downtown street (the road runs along x, z 8.3..18.15; the near sidewalk z 4.1..8.3): the start line at
// x -2.4, the water barrel at x 12.6, the dogs, the car on the road, the finish line at x 20.
import {TOTAL, shotAt, W, ease, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export {TOTAL, shotAt};
export type Dog = {p: V3; ry: number; t: number; col: string};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number;
  start: number; finish: number; barrel: number; dogs: Dog[]; dust: {p: V3; s: number; a: number}[]; bottles: {p: V3; kind: 'poison' | 'brandy'; k: number}[];
  testTable: number; openCar: {p: V3; spin: number} | null; signs: {p: V3; a: string; b: string; k: number; s?: number}[]};

const mv = (lf: number, f0: number, f1: number, a: V3, b: V3): V3 => { const u = ease((lf - f0) / Math.max(1, f1 - f0)); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
const lin = (lf: number, f0: number, a: V3, v: V3): V3 => { const d = Math.max(0, lf - f0); return [a[0] + v[0] * d, a[1] + v[1] * d, a[2] + v[2] * d]; };
const ramp = (lf: number, f0: number, n: number) => Math.max(0, Math.min(1, (lf - f0) / n));
// START / FINISH: the x of the two banners across the road; BARREL: the one water stop; TEST: the drug-test table (today)
export const START = -2.4, FINISH = 20, BARREL: V3 = [11.85, 0, 6.8], TEST: V3 = [22.4, 0, 6.6], SEAT: V3 = [-0.8, 0.45, 0.2];
const LANES = [9.6, 10.5, 11.4, 12.3, 13.2];

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, n = s.name, P: PersonP[] = [], K: CarP[] = [], Mt: MeterP[] = [], th: Things = {};
  let start = 0, finish = 0, barrel = 0, testTable = 0, openCar: Stage['openCar'] = null;
  const dogs: Dog[] = [], dust: Stage['dust'] = [], bottles: Stage['bottles'] = [], signs: Stage['signs'] = [];
  const w = (word: string) => W(n, word);
  const runner = (who: PersonP['who'], a: V3, f0: number, v: number, act: PersonP['act'] = 'walk', expr: PersonP['expr'] = 'neutral', sweat = false) =>
    P.push({who, p: lin(lf, f0, a, [v, 0, 0]), ...seq(lf, [[0, lf < f0 ? 'idle' : act, expr]]), dir: 1, sweat, pace: v > 0.06 ? 1.6 : 1} as PersonP);
  const puffs = (x0: number, x1: number, z0: number, z1: number, nn: number, a: number, seed: number) => { for (let i = 0; i < nn; i++) {
    const u = ((i * 0.618 + seed) % 1), ph = (lf * 0.01 + i * 0.37) % 1;
    dust.push({p: [x0 + (x1 - x0) * u + ph * 1.5, 0.4 + ph * 0.9, z0 + (z1 - z0) * ((i * 0.381 + seed * 0.7) % 1)], s: 1.6 + ph * 1.6, a: a * Math.sin(Math.PI * ph)}); } };
  switch (n) {
    case 'hook': {   // the start line: runners lined up, the starter's arm goes up, they set off; a car roars past and buries them in dust
      start = 1;
      const go = w('marathon');
      P.push({who: 'preacher', p: [START - 0.4, 0, 7.9], ...seq(lf, [[0, 'idle', 'neutral'], [w('olympic') - 6, 'point', 'happy'], [go + 10, 'proud', 'happy']]), gaze: [START + 2, 1.2, 11]});
      (['youngman', 'man', 'mechanic', 'paperboy', 'magee'] as PersonP['who'][]).forEach((who, i) => runner(who, [START + 0.6 + (i % 2) * 0.25, 0, LANES[i]], go + i * 2, 0.05,
        'walk', lf > w('disaster') - 2 ? 'shock' : 'happy', lf > w('disaster')));
      const cx = -30 + Math.max(0, lf - (w('total') - 14)) * 0.9;
      if (cx > -30 && cx < 40) { K.push({p: [cx, 0, 15.4], col: '#2f4f6a', spin: lf * 0.6, driver: '#3a2a22'}); puffs(cx - 9, cx - 2.2, 14.2, 16.4, 9, 0.9, 0.2); }
      if (lf > w('disaster') - 4) puffs(START + 1, START + 6, 9, 14, 10, 0.75 * ramp(lf, w('disaster') - 4, 8), 0.5);
      if (lf >= w('louis') - 3) signs.push({p: [START + 3.4, 0, 7.6], a: 'ST. LOUIS', b: '1904', k: ramp(lf, w('louis') - 3, 6), s: 1.15});
      break;
    }
    case 'heat': {   // the heat and the dust; the one water barrel down the road
      barrel = 1;
      (['man', 'mechanic', 'paperboy', 'youngman'] as PersonP['who'][]).forEach((who, i) => runner(who, [4.4 + i * 0.85, 0, 12.0 - i * 0.7], 0, 0.035, 'tiredWalk', 'tired', true));
      puffs(2, 12, 9, 15, 14, 0.7, 0.1);
      if (lf >= w('ninety') - 3) signs.push({p: [7.4, 0, 9.0], a: 'OVER 90°F', b: '', k: ramp(lf, w('ninety') - 3, 6), s: 1.15});
      if (lf >= w('water') - 4) signs.push({p: [BARREL[0] + 1.0, 0, BARREL[2] + 0.1], a: 'WATER', b: '1 STOP', k: ramp(lf, w('water') - 4, 6), s: 1.0});
      break;
    }
    case 'thirst': {   // the man in charge by the barrel, arms crossed; a runner begs for a drink
      barrel = 1;
      P.push({who: 'goldman', p: [BARREL[0] - 0.75, 0, BARREL[2] - 0.05], ...seq(lf, [[0, 'cross', 'smug'], [w('see') - 2, 'think', 'smug'], [w('runners') - 2, 'cross', 'grin']]), gaze: lf > w('thirst') ? 'cam' : [BARREL[0] - 1.6, 1.4, 9.0]});
      P.push({who: 'paperboy', p: mv(lf, 0, 26, [BARREL[0] - 2.4, 0, 9.6], [BARREL[0] - 1.65, 0, 8.7]), ...seq(lf, [[0, 'tiredWalk', 'tired'], [26, 'point', 'sad'], [w('thirst'), 'slump', 'tired']]), sweat: true, gaze: [BARREL[0], 0.9, BARREL[2]]});
      puffs(6, 16, 10, 15, 8, 0.5, 0.3);
      break;
    }
    case 'dogs': {   // one runner leaves the course at full speed with three dogs behind him
      const a: V3 = [1.2, 0, 10.2], v: V3 = [0.065, 0, 0.042], go = 4;
      const rp = lin(lf, go, a, v);
      P.push({who: 'mechanic', p: rp, ...seq(lf, [[0, 'walk', 'shock']]), dir: 1, sweat: true, pace: 1.9, gaze: lf > w('chased') ? 'cam' : undefined});
      ['#6a5040', '#3a3434', '#8a7458'].forEach((col, i) => { const back = 0.7 + (i % 2) * 0.45, zo = (i - 1) * 0.55;
        dogs.push({p: [rp[0] - back * 0.84 + zo * 0.54, 0, rp[2] - back * 0.54 - zo * 0.84], ry: Math.atan2(v[0], v[2]), t: lf * 0.55 + i * 1.7, col}); });
      if (lf >= w('mile') - 3) signs.push({p: [6.8, 0, 7.6], a: '1 MILE', b: 'OFF COURSE', k: ramp(lf, w('mile') - 3, 6), s: 1.15});
      puffs(rp[0] - 4, rp[0] - 0.5, rp[2] - 2, rp[2] + 0.5, 6, 0.6, 0.7);
      break;
    }
    case 'car': {   // Lorz gives up at the mile 9 marker; a car pulls up; he rides off waving past the runners still on foot
      signs.push({p: [-8.8, 0, 13.0], a: 'MILE 9', b: '', k: 1, s: 1.1});
      const stopX = -5.0, arrive = w('rode') - 4, leave = w('car') + 8;
      const cx = lf < leave ? -24 + (stopX + 24) * ease(ramp(lf, arrive - 40, 40)) : stopX + 0.0035 * (lf - leave) ** 2;
      const lz = 10.7;
      openCar = {p: [cx, 0, lz], spin: -lf * 0.3};
      P.push({who: 'oldman', p: [cx + 0.35, 0.45, lz - 0.28], act: 'idle', expr: 'neutral', sit: true, inCar: true, view: 'side', dir: 1});
      if (lf < w('car') - 2) P.push({who: 'youngman', p: mv(lf, 0, w('quit'), [-7.4, 0, 12.0], [-6.2, 0, 12.0]), ...seq(lf, [[0, 'walk', 'tired'], [w('quit'), 'tired', 'tired'], [arrive + 10, 'idle', 'smirk']]), sweat: true, gaze: lf > arrive ? [cx, 1.2, lz] : undefined});
      else P.push({who: 'youngman', p: [cx + SEAT[0], SEAT[1], lz + SEAT[2]], ...seq(lf, [[0, 'wave', 'grin']]), sit: true, inCar: true, gaze: 'cam'});
      runner('man', [3.6, 0, 9.0], 0, 0.03, 'tiredWalk', 'tired', true);
      runner('paperboy', [5.4, 0, 9.6], 0, 0.03, 'tiredWalk', 'tired', true);
      if (lf > leave) puffs(cx - 8, cx - 2.4, lz - 1, lz + 1.2, 8, 0.8, 0.4);
      if (lf >= w('ten') - 3) signs.push({p: [-2.2, 0, 7.6], a: '10 MILES', b: 'BY CAR', k: ramp(lf, w('ten') - 3, 6), s: 1.15});
      break;
    }
    case 'finish': {   // Lorz jogs through the finish line first; the crowd cheers him
      finish = 1;
      const arriveF = w('line') + 4;
      P.push({who: 'youngman', p: mv(lf, 0, arriveF, [FINISH - 6.5, 0, 10.4], [FINISH + 1.4, 0, 10.2]), ...seq(lf, [[0, 'walk', 'happy'], [arriveF, 'cheer', 'grin'], [w('winner') - 2, 'proud', 'smug']]), pace: 1.5, gaze: lf > arriveF ? 'cam' : undefined});
      ([['woman', 16.6, 7.5], ['grandma', 17.5, 7.7], ['teacher', 18.5, 7.5], ['kid', 21.9, 7.7], ['shopper', 22.8, 7.5], ['baker', 23.7, 7.7]] as [PersonP['who'], number, number][]).forEach(([who, x, z], i) =>
        P.push({who, p: [x, 0, z], ...seq(lf, [[0, 'idle', 'happy'], [w('cheered') - 4 + (i % 3) * 2, 'cheer', 'happy']]), gaze: [FINISH, 1.4, 10.3]}));
      break;
    }
    case 'joke': {   // the official calls him out; Lorz shrugs: just a joke
      finish = 1;
      P.push({who: 'youngman', p: [FINISH + 1.6, 0, 10.0], ...seq(lf, [[0, 'proud', 'smug'], [w('found'), 'shrug', 'worried'], [w('joke') - 3, 'wink', 'wink']]), gaze: lf > w('said') ? 'cam' : [FINISH + 2.9, 1.5, 9.4]});
      P.push({who: 'goldman', p: [FINISH + 2.9, 0, 9.4], ...seq(lf, [[0, 'point', 'angry'], [w('joke'), 'cross', 'angry']]), gaze: [FINISH + 1.6, 1.5, 10.0]});
      if (lf >= w('joke') - 3) signs.push({p: [FINISH - 0.3, 0, 9.4], a: 'JUST A', b: 'JOKE!', k: ramp(lf, w('joke') - 3, 6), s: 1.1});
      break;
    }
    case 'hicks': {   // Hicks staggers on, his trainers either side; one holds up the rat poison, then the brandy
      const hp = lin(lf, 0, [3.2, 0, 10.4], [0.012, 0, 0]);
      P.push({who: 'man', p: hp, ...seq(lf, [[0, 'tiredWalk', 'tired'], [w('poison'), 'tiredWalk', 'shock'], [w('going') - 4, 'tiredWalk', 'tired']]), dir: 1, sweat: true, pace: 0.6});
      P.push({who: 'rancher', p: [hp[0] + 0.95, 0, hp[2]], ...seq(lf, [[0, 'push', 'worried'], [w('poison') - 4, 'present', 'happy'], [w('brandy') + 8, 'push', 'worried']]), gaze: [hp[0], 1.5, hp[2]]});
      P.push({who: 'cop', p: [hp[0] - 0.95, 0, hp[2]], ...seq(lf, [[0, 'push', 'worried'], [w('brandy') - 4, 'present', 'happy']]), gaze: [hp[0], 1.5, hp[2]]});
      bottles.push({p: [hp[0] + 1.35, 1.2, hp[2] + 0.3], kind: 'poison', k: ramp(lf, w('poison') - 5, 6)});
      bottles.push({p: [hp[0] + 1.7, 1.2, hp[2] + 0.25], kind: 'brandy', k: ramp(lf, w('brandy') - 5, 6)});
      if (lf >= w('rat') - 3) signs.push({p: [5.0, 0, 8.9], a: 'RAT POISON', b: '+ BRANDY', k: ramp(lf, w('rat') - 3, 6), s: 1.1});
      break;
    }
    case 'slow': {   // Hicks crosses the line held up by his trainers; the slowest winning time ever
      finish = 1;
      const hp = mv(lf, 0, w('slowest'), [FINISH - 2.6, 0, 10.2], [FINISH + 0.9, 0, 10.2]);
      P.push({who: 'man', p: hp, ...seq(lf, [[0, 'tiredWalk', 'tired'], [w('slowest'), 'tired', 'tired'], [w('olympic'), 'proud', 'tired']]), sweat: true, pace: 0.6, gaze: lf > w('slowest') ? 'cam' : undefined});
      P.push({who: 'rancher', p: [hp[0] + 0.8, 0, hp[2] + 0.2], ...seq(lf, [[0, 'push', 'worried'], [w('slowest') + 4, 'idle', 'tired']]), gaze: [hp[0], 1.5, hp[2]]});
      P.push({who: 'cop', p: [hp[0] - 0.8, 0, hp[2] - 0.2], ...seq(lf, [[0, 'push', 'worried'], [w('olympic'), 'cheer', 'happy']]), gaze: [hp[0], 1.5, hp[2]]});
      ([['grandma', 18.2, 7.7], ['kid', 21.6, 7.7]] as [PersonP['who'], number, number][]).forEach(([who, x, z]) =>
        P.push({who, p: [x, 0, z], ...seq(lf, [[0, 'idle', 'tired'], [w('won'), 'cheer', 'happy']]), gaze: [hp[0], 1.4, hp[2]]}));
      if (lf >= w('slowest') - 3) signs.push({p: [FINISH + 2.6, 0, 9.0], a: '3 HRS', b: '28 MIN', k: ramp(lf, w('slowest') - 3, 6), s: 1.1});
      break;
    }
    case 'end': {   // today: a nurse at the drug-test table; Hicks shrugs and winks
      testTable = 1;
      P.push({who: 'nurse', p: [TEST[0] - 0.1, 0, TEST[2] - 0.75], ...seq(lf, [[0, 'present', 'happy'], [w('1968') - 2, 'cross', 'smug']]), gaze: lf > w('1968') ? 'cam' : [TEST[0] + 1.2, 1.4, TEST[2] + 0.6]});
      P.push({who: 'man', p: [TEST[0] + 1.25, 0, TEST[2] + 0.55], ...seq(lf, [[0, 'idle', 'worried'], [w('testing'), 'shrug', 'smirk'], [w('1968') - 3, 'wink', 'wink']]), gaze: 'cam'});
      if (lf >= w('1968') - 4) signs.push({p: [TEST[0] - 0.75, 0, TEST[2] - 0.45], a: 'DRUG TESTS', b: 'SINCE 1968', k: ramp(lf, w('1968') - 4, 6), s: 1.3});
      break;
    }
  }
  autoGaze(P, Mt);
  return {people: P, carts: [], extra: [], cars: K, meters: Mt, things: th, clock: 15.05 + f / 30 / 60, nStoryCars: K.length,
    start, finish, barrel, dogs, dust, bottles, testTable, openCar, signs};
}
