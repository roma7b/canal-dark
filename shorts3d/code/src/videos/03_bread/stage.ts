// Sliced bread staging: who / what is where per frame. Beats = shots in timeline.ts (one narration line each).
// Street: near facades z 4.12, sidewalk z 4.25..8.3, cars z 9.45. BAKERY facade x -9.6..-4.1, JEWELER x -35.5..-30.
// The grocery set (x -4..4) is the Chillicothe bakery in 1928: slicer on a table in front of the aisles.
import {TOTAL, shotAt, W, ease, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export {TOTAL, shotAt};
/** slicer on the set: where, and how far the loaf has gone through (0 = waiting on the in-tray, 1 = sliced on the out-tray) */
export type Slicer = {p: V3; ry: number; u: number};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number;
  slicers: Slicer[]; bench: V3 | null; fire: number; stand: V3 | null; banner: number; letter: {p: V3; k: number} | null; signs: {p: V3; a: string; b: string; k: number}[]};

const mv = (lf: number, f0: number, f1: number, a: V3, b: V3): V3 => { const u = ease((lf - f0) / Math.max(1, f1 - f0)); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
const walking = (lf: number, f0: number, f1: number) => lf > f0 && lf < f1;
const ramp = (lf: number, f0: number, n: number) => Math.max(0, Math.min(1, (lf - f0) / n));
// AX: where the bakery scenes stand, left of the bakery's lamp post (x -6.75, z 7.9) so the post never crosses a face
// JX: the inventor's spot in front of the TAILOR facade (re-signed JEWELER), right of its lamp post (x -33.75)
export const BX = -6.85, JX = -32.7, AX = BX - 1.8, JSIGN: V3 = [-33.5, 3.62, 4.25];
export const BENCH: V3 = [JX + 1.85, 0, 6.5], TABLE: V3 = [0, 0, -0.6], STAND: V3 = [AX + 0.95, 0, 5.85];

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, n = s.name, P: PersonP[] = [], K: CarP[] = [], Mt: MeterP[] = [], th: Things = {};
  let fire = 0, banner = 0, bench: V3 | null = null, stand: V3 | null = null, letter: Stage['letter'] = null;
  const signs: Stage['signs'] = [];
  const slicers: Slicer[] = [];
  const w = (word: string) => W(n, word);
  const street = !['yes'].includes(n);
  if (street) K.push({p: [3.6, 0, 9.45], ry: Math.PI, col: '#2f4f6a'}, {p: [-14.6, 0, 9.45], ry: Math.PI, col: '#a8443a'}, {p: [-26.4, 0, 9.45], ry: Math.PI, col: '#3f6a4a'});
  switch (n) {
    case 'hook': {   // 1943: a sliced loaf on the bakery's stand, the cop plants BANNED on it
      stand = STAND;
      P.push({who: 'cop', p: mv(lf, 0, 40, [AX - 2.4, 0, 6.7], [AX + 0.15, 0, 6.5]), ...seq(lf, [[0, 'walk', 'angry'], [40, 'idle', 'angry'], [w('banned') - 3, 'point', 'angry']]), gaze: lf > 40 ? [STAND[0], 0.9, STAND[2]] : undefined});
      P.push({who: 'woman', p: [AX + 1.6, 0, 6.35], ...seq(lf, [[0, 'idle', 'happy'], [w('banned'), 'shrug', 'shock']]), basket: true});
      P.push({who: 'baker', p: [AX - 0.6, 0, 4.75], ...seq(lf, [[0, 'idle', 'neutral'], [w('banned') + 3, 'slump', 'worried']])});
      if (lf >= w('banned') - 2) th.placards = [{p: [STAND[0] - 0.12, 1.32, STAND[2] + 0.12], text: 'BANNED', tilt: 0.08}];
      break;
    }
    case 'jeweler': {   // the inventor in front of his jewelry store
      P.push({who: 'magee', p: [JX + 0.3, 0, 5.6], ...seq(lf, [[0, 'present', 'happy'], [w('otto'), 'proud', 'proud']]), gaze: 'cam'});
      break;
    }
    case 'machine': {   // sells the stores, builds the slicer on a bench outside
      bench = BENCH;
      const g0 = w('build') - 4, at: V3 = [BENCH[0] - 0.95, 0, BENCH[2] + 0.1];
      P.push({who: 'magee', p: mv(lf, g0, g0 + 30, [JX + 0.3, 0, 5.6], at), ...seq(lf, [[0, 'present', 'happy'], [g0, 'walk', 'happy'], [g0 + 30, 'present', 'proud'], [w('sliced'), 'proud', 'grin']]),
        gaze: lf > g0 + 30 ? [BENCH[0], 1.0, BENCH[2]] : undefined});
      slicers.push({p: [BENCH[0], 0.8, BENCH[2]], ry: 0, u: ramp(lf, w('sliced'), 34)});
      if (lf >= w('sold') - 2) th.placards = [{p: [JX + 1.7, 1.25, 4.6], text: 'SOLD', tilt: 0.05}];
      break;
    }
    case 'fire': {   // 1917: the prototype and the blueprints burn
      bench = BENCH;
      fire = ramp(lf, w('fire') - 3, 8);
      P.push({who: 'magee', p: [BENCH[0] - 0.95, 0, BENCH[2] + 0.1], ...seq(lf, [[0, 'proud', 'happy'], [w('fire'), 'shrug', 'shock'], [w('blueprints'), 'slump', 'sad']]),
        gaze: lf > w('blueprints') ? 'cam' : [BENCH[0], 1.0, BENCH[2]]});
      slicers.push({p: [BENCH[0], 0.8, BENCH[2]], ry: 0, u: 1});
      break;
    }
    case 'stale': {   // the bakers laugh at him
      P.push({who: 'baker', p: [AX - 0.7, 0, 5.35], ...seq(lf, [[0, 'cross', 'smug'], [w('stale') - 2, 'point', 'grin']]), gaze: [AX + 1.8, 1.2, 6.0]});
      P.push({who: 'oldman', p: [AX + 0.35, 0, 5.2], ...seq(lf, [[0, 'cross', 'smirk'], [w('would'), 'shrug', 'grin']]), gaze: [AX + 1.8, 1.2, 6.0]});
      P.push({who: 'magee', p: [AX + 1.8, 0, 6.05], ...seq(lf, [[0, 'present', 'happy'], [w('stale'), 'slump', 'sad']]), gaze: [AX, 1.3, 5.3]});
      break;
    }
    case 'yes': {   // 1928, Chillicothe: the first loaf goes through, the baker says yes
      bench = TABLE;
      slicers.push({p: [TABLE[0], 0.8, TABLE[2]], ry: 0, u: ramp(lf, w('missouri') - 4, 34)});
      P.push({who: 'rancher', p: [TABLE[0] + 0.9, 0, TABLE[2] + 0.05], ...seq(lf, [[0, 'cross', 'worried'], [w('bakery'), 'think', 'neutral'], [w('yes') - 4, 'cheer', 'grin']]),
        gaze: lf > w('yes') - 6 ? 'cam' : [TABLE[0], 1.1, TABLE[2]]});
      break;
    }
    case 'boom': {   // shoppers pour in; the banner: more sliced than unsliced
      banner = ramp(lf, w('more') - 4, 8);
      P.push({who: 'rancher', p: [2.5, 0, 4.5], ...seq(lf, [[0, 'proud', 'proud'], [w('more'), 'cheer', 'grin']]), gaze: 'cam'});
      const crowd: [PersonP['who'], V3, number][] = [['woman', [-3.2, 0, 6.6], 0], ['youngwoman', [3.4, 0, 7.0], 4], ['shopper', [2.9, 0, 7.9], 38], ['shopper2', [-4.2, 0, 7.6], 36], ['grandma', [4.4, 0, 7.4], 14], ['kid', [-2.6, 0, 7.5], 30], ['youngman', [-3.7, 0, 8.1], 24]];
      const DX = [-0.15, 0.85, -0.37, -0.95, -0.09, 0.73, -0.39];
      crowd.forEach(([who, a, d], i) => { const door: V3 = [DX[i], 0, 4.4], f0 = d, f1 = d + 64;
        const q = lf < f1 ? mv(lf, f0, f1, a, door) : mv(lf, f1, f1 + 14, door, [door[0], 0, 2.6]);
        if (lf < f1 + 14) P.push({who, p: q, act: lf > f0 ? 'walk' : 'idle', expr: 'happy', pace: 0.9, basket: i % 2 === 0}); });
      break;
    }
    case 'war': {   // wartime: no sliced bread, to save wax paper and steel
      P.push({who: 'cop', p: [AX + 0.75, 0, 6.45], ...seq(lf, [[0, 'cross', 'angry'], [w('banned') - 2, 'point', 'angry']]), gaze: [AX - 0.2, 1.2, 5.9]});
      P.push({who: 'baker', p: [AX - 0.85, 0, 5.2], ...seq(lf, [[0, 'idle', 'worried'], [w('banned'), 'slump', 'sad'], [w('steel'), 'shrug', 'tired']])});
      if (lf >= w('banned') - 3) signs.push(lf < w('wax') - 2 ? {p: [AX - 0.15, 0, 5.75], a: 'NO SLICED', b: 'BREAD', k: ramp(lf, w('banned') - 3, 8)} : {p: [AX - 0.15, 0, 5.75], a: 'SAVE WAX PAPER', b: '& STEEL', k: 1});
      break;
    }
    case 'letter': {   // families furious; a housewife writes to the paper
      P.push({who: 'woman', p: [AX + 0.45, 0, 6.25], ...seq(lf, [[0, 'flex', 'rage'], [w('wrote') - 2, 'present', 'angry'], [w('sanity'), 'present', 'smug']]), gaze: lf > w('wrote') ? 'cam' : [AX - 1.2, 1.3, 5.6]});
      P.push({who: 'kid', p: [AX - 0.45, 0, 6.6], ...seq(lf, [[0, 'shrug', 'angry'], [w('woman'), 'cross', 'angry']])});
      P.push({who: 'youngman', p: [AX + 1.3, 0, 6.5], ...seq(lf, [[0, 'cross', 'angry'], [w('furious') + 2, 'point', 'rage'], [w('wrote'), 'cross', 'angry']]), gaze: [AX - 1.2, 1.3, 5.6]});
      signs.push({p: [AX - 1.25, 0, 5.6], a: 'NO SLICED', b: 'BREAD', k: 1});
      if (lf >= w('wrote') - 3) letter = {p: [AX + 0.72, 0.78, 6.5], k: ramp(lf, w('wrote') - 3, 8)};
      break;
    }
    case 'end': {   // ban lifted; the inventor and his loaf
      stand = STAND;
      const off = w('lifted');
      P.push({who: 'cop', p: lf < off ? [AX - 1.6, 0, 6.3] : mv(lf, off, off + 40, [AX - 1.6, 0, 6.3], [AX - 4.4, 0, 6.8]), ...seq(lf, [[0, 'idle', 'neutral'], [off, 'walk', 'neutral']])});
      if (lf < off + 6) signs.push({p: [AX - 1.05, 0, 5.75], a: 'NO SLICED', b: 'BREAD', k: 1 - ramp(lf, off, 6)});
      P.push({who: 'baker', p: [AX - 0.5, 0, 4.85], ...seq(lf, [[0, 'idle', 'worried'], [off + 2, 'cheer', 'grin']])});
      P.push({who: 'magee', p: [AX + 1.5, 0, 6.2], ...seq(lf, [[0, 'idle', 'neutral'], [off + 4, 'present', 'happy'], [w('greatest'), 'proud', 'proud'], [w('bread') - 2, 'wink', 'wink']]),
        gaze: lf >= w('today') ? 'cam' : [AX - 1.0, 1.2, 5.8]});
      break;
    }
  }
  autoGaze(P, Mt);
  return {people: P, carts: [], extra: [], cars: K, meters: Mt, things: th, clock: 10 + f / 30 / 120, nStoryCars: K.length, slicers, bench, fire, stand, banner, letter, signs};
}
