// Molasses staging: who / what is where per frame. Beats = shots in timeline.ts (one narration line, or part of one, each).
// Street = the downtown block (the wave rolls along +x across the whole street, z 4.1..22). Wharf = the harbor set (z ~ -45) with
// the tank. Interior = the store behind a panelled wall (z -2.2): the courtroom, then the engineer's office.
import {TOTAL, shotAt, W, ease, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export {TOTAL, shotAt};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number;
  wave: number | null; waveH: number; flood: number; stain: number; wharf: boolean; tank: '' | 'whole' | 'burst' | 'ruin'; leak: number; paint: number; roller: number;
  gauge: number; crack: number; burst: number; harborBrown: number; room: '' | 'court' | 'office'; easelA: number; easelB: number; stamp: number; hats: number;
  signs: {p: V3; a: string; b: string; k: number; s?: number}[]};

const mv = (lf: number, f0: number, f1: number, a: V3, b: V3): V3 => { const u = ease((lf - f0) / Math.max(1, f1 - f0)); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
const lin = (lf: number, f0: number, a: V3, v: V3): V3 => { const d = Math.max(0, lf - f0); return [a[0] + v[0] * d, a[1] + v[1] * d, a[2] + v[2] * d]; };
const ramp = (lf: number, f0: number, n: number) => Math.max(0, Math.min(1, (lf - f0) / n));
// HZ: the wharf; TK: the tank (radius TR, height TH); GZ: the level gauge on the tank's front; BENCH / DESK: the courtroom bench, the drafting table
export const HZ = -45, TK: V3 = [-1.5, 0, HZ - 1.0], TR = 3.0, TH = 9.0;
export const GA = 0.35, GX = TK[0] + Math.sin(GA) * (TR + 0.06), GZ = TK[2] + Math.cos(GA) * (TR + 0.06);
export const BENCH: V3 = [0.2, 0, -0.85], DESK: V3 = [0.25, 0, 0.35];
/** wave front x per frame of a shot: enters at x0 when the shot frame reaches f0, then runs at v units / frame */
const front = (lf: number, f0: number, x0: number, v: number) => (lf < f0 ? null : x0 + (lf - f0) * v);

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, n = s.name, P: PersonP[] = [], K: CarP[] = [], Mt: MeterP[] = [], th: Things = {};
  let wave: number | null = null, waveH = 1, flood = 0, stain = 0, wharf = false, tank: Stage['tank'] = '', leak = 0, paint = 0, roller = 0, gauge = 0, crack = 0, burst = 0,
    harborBrown = 0, room: Stage['room'] = '', easelA = 0, easelB = 0, stamp = 0, hats = 0;
  const signs: Stage['signs'] = [];
  const w = (word: string) => W(n, word);
  const run = (who: PersonP['who'], a: V3, f0: number, v: number, sweat = true) => P.push({who, p: lin(lf, f0, a, [v, 0, 0]), ...seq(lf, [[0, 'walk', 'neutral'], [f0, 'walk', 'shock']]), dir: 1, sweat: lf > f0 && sweat} as PersonP);
  switch (n) {
    case 'hook': {   // a calm street; the brown wave appears at the far end and rolls toward us; everyone runs
      wave = front(lf, w('wave') - 4, -44, 0.37);
      const go = w('wave') + 10;
      run('man', [-1.2, 0, 10.6], go, 0.13); run('woman', [-2.4, 0, 12.4], go + 3, 0.125); run('kid', [-0.4, 0, 13.8], go + 1, 0.135); run('youngman', [-3.6, 0, 8.8], go + 5, 0.13);
      if (lf >= w('thirtyfive') - 3) signs.push({p: [8.6, 0, 7.4], a: '35 MPH', b: '', k: ramp(lf, w('thirtyfive') - 3, 6), s: 1.2});
      break;
    }
    case 'tank': {   // the wharf: the giant tank, a worker for scale; the gallons pop on "million"
      wharf = true; tank = 'whole'; leak = 0.35; paint = 0;
      P.push({who: 'mechanic', p: [2.7, 0, HZ + 2.8], ...seq(lf, [[0, 'idle', 'neutral'], [w('giant'), 'lookSide', 'surprised'], [w('million') - 2, 'present', 'happy']]), gaze: lf < w('million') ? [TK[0], 6, TK[2]] : 'cam'});
      if (lf >= w('million') - 3) signs.push({p: [4.1, 0, HZ + 3.2], a: '2,300,000', b: 'GALLONS', k: ramp(lf, w('million') - 3, 6), s: 1.2});
      break;
    }
    case 'paint': {   // it leaks; the kids point at the drips; a painter rolls it brown; the leaks are gone; the painter winks
      wharf = true; tank = 'whole'; leak = 0.35 + 0.65 * ramp(lf, 0, w('painted')); paint = ramp(lf, w('painted') - 2, 34); roller = paint > 0 && paint < 1 ? 1 : 0;
      P.push({who: 'kid', p: [-4.1, 0, HZ + 2.3], ...seq(lf, [[0, 'point', 'surprised'], [w('painted'), 'idle', 'neutral'], [w('show') - 2, 'shrug', 'surprised']]), gaze: [TK[0] - 1.2, 2.2, TK[2] + 2.6]});
      P.push({who: 'woman', p: [-5.2, 0, HZ + 1.6], ...seq(lf, [[0, 'cross', 'worried'], [w('show') - 2, 'shrug', 'worried']]), gaze: [TK[0] - 1.2, 2.2, TK[2] + 2.6]});
      P.push({who: 'mechanic', p: [0.9, 0, HZ + 2.75], ...seq(lf, [[0, 'idle', 'neutral'], [w('painted') - 4, 'push', 'smug'], [w('show') - 3, 'wink', 'wink']]), gaze: lf >= w('show') - 3 ? 'cam' : [TK[0] + 1.5, 3, TK[2] + 2.4]});
      break;
    }
    case 'test': {   // the man in charge shows off his test: six inches of water at the bottom of a 50-foot gauge
      wharf = true; tank = 'whole'; leak = 1; paint = 1; gauge = ramp(lf, w('tested') - 2, 12);
      P.push({who: 'banker', p: [GX + 1.05, 0, GZ + 0.75], ...seq(lf, [[0, 'proud', 'smug'], [w('tested'), 'point', 'happy'], [w('water'), 'proud', 'proud']]), gaze: lf < w('water') - 4 ? [GX, 0.5, GZ] : 'cam'});
      break;
    }
    case 'burst': {   // rivets pop, cracks run, the tank bursts on "burst"
      wharf = true; tank = 'burst'; leak = 1; paint = 1; crack = ramp(lf, w('tank') - 4, 10); burst = ramp(lf, w('burst'), 36);
      break;
    }
    case 'wave': {   // high over the street: the wave, taller than the shop fronts, sweeps across; people run ahead and out of frame
      wave = front(lf, 0, -24, 0.37);
      run('man', [5.0, 0, 11.2], 0, 0.15); run('woman', [6.2, 0, 13.4], 0, 0.15); run('mechanic', [7.4, 0, 9.6], 0, 0.15);
      if (lf >= w('feet') - 3) signs.push({p: [6.0, 0, 7.0], a: '25 FEET', b: '', k: ramp(lf, w('feet') - 3, 6), s: 1.2});
      break;
    }
    case 'died': {   // after: still, the street under brown; hats on the surface; a policeman with his head bowed
      flood = 1; stain = 1; hats = 1;
      P.push({who: 'cop', p: [3.2, 0, 6.2], ...seq(lf, [[0, 'idle', 'sad']]), gaze: [2.0, 0.3, 8.6]});
      P.push({who: 'grandma', p: [4.3, 0, 5.6], ...seq(lf, [[0, 'slump', 'sad']]), gaze: [2.6, 0.3, 9.0]});
      break;
    }
    case 'glue': {   // rescuers wade through molasses as thick as glue; one pulls his leg out
      flood = 1; stain = 1; hats = 1;
      P.push({who: 'cop', p: mv(lf, 0, 70, [-2.2, 0, 10.4], [-0.6, 0, 10.2]), ...seq(lf, [[0, 'tiredWalk', 'tired']]), sweat: true, dir: 1});
      P.push({who: 'mechanic', p: [1.4, 0, 9.4], ...seq(lf, [[0, 'pull', 'angry'], [w('glue') - 2, 'pull', 'rage']]), sweat: true, gaze: [1.4, 0.2, 9.8]});
      P.push({who: 'man', p: mv(lf, 0, 70, [3.6, 0, 11.0], [2.9, 0, 11.2]), ...seq(lf, [[0, 'tiredWalk', 'tired']]), sweat: true, dir: -1});
      break;
    }
    case 'harbor': {   // the harbor stays brown; it turns blue again on "summer"
      wharf = true; tank = 'ruin'; harborBrown = 1 - ramp(lf, w('summer') - 4, 16);
      P.push({who: 'oldman', p: [2.4, 0, HZ - 3.3], ...seq(lf, [[0, 'idle', 'sad'], [w('brown'), 'shrug', 'tired'], [w('summer'), 'cheer', 'happy']]), gaze: lf < w('summer') ? [2.4, -0.2, HZ - 8] : 'cam'});
      signs.push({p: [4.0, 0, HZ - 2.9], a: 'BOSTON', b: 'HARBOR', k: 1, s: 1.1});
      if (lf >= w('summer') - 2) signs.push({p: [1.0, 0, HZ - 4.1], a: 'SUMMER', b: '', k: ramp(lf, w('summer') - 2, 6), s: 1.1});
      break;
    }
    case 'court': {   // the courtroom: the company's lawyer points at a bomb: anarchists did it
      room = 'court'; easelA = ramp(lf, w('anarchists') - 4, 6);
      P.push({who: 'preacher', p: [BENCH[0], 0, BENCH[2] - 0.6], ...seq(lf, [[0, 'cross', 'neutral'], [w('anarchists'), 'think', 'neutral']]), gaze: [-1.2, 1.5, 0.6]});
      P.push({who: 'goldman', p: [-0.85, 0, 0.7], ...seq(lf, [[0, 'talk', 'smug'], [w('anarchists') - 3, 'point', 'angry']]), gaze: lf > w('anarchists') ? [-1.5, 1.3, -0.2] : [0, 1.6, -1.6]});
      P.push({who: 'woman', p: [2.3, 0, 0.6], ...seq(lf, [[0, 'cross', 'angry']]), gaze: [-0.85, 1.5, 0.7]});
      break;
    }
    case 'judge': {   // the judge points at the cracked tank; the lawyer slumps
      room = 'court'; easelA = 1; easelB = ramp(lf, w('tank') - 4, 6);
      P.push({who: 'preacher', p: [BENCH[0], 0, BENCH[2] - 0.6], ...seq(lf, [[0, 'think', 'neutral'], [w('blamed') - 2, 'point', 'angry'], [w('tank') + 14, 'cross', 'smug']]), gaze: lf > w('tank') + 10 ? 'cam' : [1.5, 1.3, -0.2]});
      P.push({who: 'goldman', p: [-0.85, 0, 0.7], ...seq(lf, [[0, 'point', 'smug'], [w('tank'), 'slump', 'shock']]), gaze: [0, 1.6, -1.6]});
      P.push({who: 'woman', p: [2.3, 0, 0.6], ...seq(lf, [[0, 'cross', 'angry'], [w('tank'), 'cheer', 'happy']]), gaze: [0, 1.6, -1.6]});
      break;
    }
    case 'end': {   // today: an engineer checks the plans and stamps them before anything gets built
      room = 'office'; stamp = ramp(lf, w('sign') - 2, 6);
      P.push({who: 'teacher', p: mv(lf, w('plans') - 2, w('plans') + 22, [DESK[0], 0, DESK[2] - 0.7], [DESK[0] + 1.05, 0, DESK[2] - 0.62]), ...seq(lf, [[0, 'think', 'neutral'], [w('sign') - 4, 'push', 'happy'], [w('plans') - 2, 'walk', 'happy'], [w('plans') + 22, 'proud', 'proud'], [w('today'), 'wink', 'wink']]), gaze: lf > w('plans') ? 'cam' : [DESK[0], 0.95, DESK[2]]});
      break;
    }
  }
  autoGaze(P, Mt);
  return {people: P, carts: [], extra: [], cars: K, meters: Mt, things: th, clock: 12.6 + f / 30 / 120, nStoryCars: K.length,
    wave, waveH, flood, stain, wharf, tank, leak, paint, roller, gauge, crack, burst, harborBrown, room, easelA, easelB, stamp, hats, signs};
}
