// Yes, Virginia (1897): who / what is where per frame (identity timeline). Three small rooms built off the block
// (home x=100, the Sun's editorial office x=120, a school room x=140) + the downtown street in front of THE SUN.
import {TOTAL, shotAt, W, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export {TOTAL, shotAt};
export const HX = 100, OX = 120, SX = 140;
export type Props3 = {
  letter?: {p: V3; k: number; flat?: boolean};        // Virginia's letter (paper card)
  cal?: {k: number};                                   // SEPTEMBER 1897 on the office wall
  war?: {k: number};                                   // the Civil War picture on the office wall
  paper?: {p: V3; k: number; kind: 'yes' | 'unsigned'}; // the editorial page, big
  held?: {p: V3; k: number}[];                         // newspapers in readers' hands
  rain?: {c: V3; t: number};                           // letters raining on the teacher's desk
  fly?: {t: number};                                   // newspapers flying over the street (end)
};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number;
  props: Props3; world: 'street' | 'home' | 'office' | 'school'};
const cl = (x: number) => Math.max(0, Math.min(1, x));
const ramp = (lf: number, a: number, d = 9) => cl((lf - a) / d);
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, P: PersonP[] = [], pr: Props3 = {}, things: Things = {};
  let world: Stage['world'] = 'street';
  const readers = (n: number) => {
    const R: [string, V3][] = [['grandma', [12.2, 0, 4.7]], ['woman', [14.0, 0, 4.6]], ['shopper2', [14.6, 0, 5.0]], ['man', [9.0, 0, 5.0]], ['teacher', [16.6, 0, 4.7]]];
    R.slice(0, n).forEach(([w, p], i) => { P.push({who: w as any, p, act: i % 2 ? 'proud' : 'idle', expr: i % 2 ? 'happy' : 'smug', look: 0.3 * (i % 2 ? 1 : -1)}); });
    pr.held = R.slice(0, n).map(([, p]) => ({p: [p[0] + 0.28, 1.15, p[2] + 0.25] as V3, k: 1}));
  };
  switch (s.name) {
    case 'hook': case 'desk': case 'q': {
      world = 'office';
      const desk = s.name === 'desk', q = s.name === 'q';
      P.push({who: 'church', p: [OX, 0, -1.0], ...(s.name === 'hook' ? seq(lf, [[0, 'think', 'smug'], [40, 'talk', 'smug']]) : desk ? seq(lf, [[0, 'idle', 'neutral'], [W('desk', 'tough') - 4, 'cross', 'smug']]) : {act: 'think', expr: 'surprised'}), gaze: q ? 'cam' : [OX + 0.2, 0.85, -0.3]});
      pr.cal = {k: s.name === 'hook' ? ramp(lf, W('hook', 'september') - 4, 8) : 1};
      pr.war = {k: desk ? ramp(lf, W('desk', 'civil') - 4, 8) : s.name === 'hook' ? ramp(lf, W('hook', 'war') - 4, 8) : 1};
      if (desk) { const k = ramp(lf, W('desk', 'letter') - 4, 14); pr.letter = {p: lerp3([OX + 1.6, 2.2, 0.6], [OX + 0.25, 0.86, -0.35], k), k: 1, flat: k >= 1}; }
      if (q) pr.letter = {p: [OX + 0.25, 0.86, -0.35], k: 1, flat: true};
      break;
    }
    case 'home': case 'write': {
      world = 'home';
      const wr = s.name === 'write';
      P.push({who: 'virginia', p: [HX - 0.55, 0, 0.55], ...(wr ? seq(lf, [[0, 'slump', 'sad'], [W('write', 'write') - 2, 'present', 'happy']]) : seq(lf, [[0, 'talk', 'worried'], [W('home', 'asked'), 'talk', 'worried']])), talk: !wr, gaze: [HX + 0.75, 1.5, 0.3]});
      P.push({who: 'philip', p: [HX + 0.75, 0, 0.3], ...(wr ? seq(lf, [[0, 'idle', 'neutral'], [W('write', 'told'), 'point', 'proud'], [W('write', 'if'), 'present', 'smug']]) : {act: 'idle', expr: 'neutral'}), gaze: [HX - 0.55, 0.9, 0.55]});
      if (wr) pr.letter = {p: [HX - 0.15, 0.81, -0.3], k: ramp(lf, W('write', 'write'), 8), flat: true};
      break;
    }
    case 'reply': {
      world = 'office';
      P.push({who: 'church', p: [OX, 0, -1.0], act: 'proud', expr: 'smug', gaze: 'cam'});
      pr.paper = {p: [OX + 0.1, 1.45, 0.35], k: ramp(lf, 0, 8), kind: 'yes'};
      pr.cal = {k: 1};
      pr.war = {k: 1};
      break;
    }
    case 'street': {
      readers(4);
      P.push({who: 'paperboy', p: [13.1, 0, 5.1], act: 'wave', expr: 'happy', talk: true, gaze: 'cam'});
      things.horse = {p: [4.0 + lf * 0.03, 0, 11.7], dir: 1, bob: Math.abs(Math.sin(lf * 0.25)) * 0.04};
      break;
    }
    case 'unsigned': {
      const k = (lf - W('unsigned', 'nobody')) / 30;
      pr.paper = {p: [12.0, 1.55, 6.6], k: lf < W('unsigned', 'nobody') ? ramp(lf, 0, 8) : 0, kind: 'unsigned'};
      if (lf >= W('unsigned', 'nobody')) P.push({who: 'church', p: [11.2 + Math.max(0, k) * 1.2, 0, 5.2], act: 'walk', expr: 'smug', view: 'side', dir: 1});
      readers(2);
      break;
    }
    case 'teacher': {
      world = 'school';
      P.push({who: 'teacher', p: [SX, 0, -0.9], ...seq(lf, [[0, 'proud', 'happy'], [W('teacher', 'answered'), 'talk', 'happy']]), gaze: 'cam'});
      pr.rain = {c: [SX + 0.35, 0.82, -0.3], t: Math.max(0, lf - W('teacher', 'answered') + 6) / 30};
      break;
    }
    case 'end': {
      readers(5);
      P.push({who: 'paperboy', p: [13.1, 0, 5.1], act: 'cheer', expr: 'grin', gaze: 'cam'});
      P.push({who: 'kid', p: [12.7, 0, 5.5], act: 'bounce', expr: 'happy'});
      pr.fly = {t: lf / 30};
      things.horse = {p: [-2.0 + lf * 0.03, 0, 11.7], dir: 1, bob: Math.abs(Math.sin(lf * 0.25)) * 0.04};
      break;
    }
  }
  autoGaze(P, []);
  return {people: P, carts: [], extra: [], cars: [], meters: [], things, clock: 16.5 + f / 30 / 600, nStoryCars: 0, props: pr, world};
}
