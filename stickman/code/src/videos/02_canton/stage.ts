// Canton, Christmas 1933: who / what is where per frame (identity timeline: old frame = real frame).
import {TOTAL, shotAt, W, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
import {MAILBOX} from '../../engine/kits/downtown/townData';
export {TOTAL, shotAt};
/** story props drawn by set.tsx */
export type Props3 = {
  env?: {p: V3; k: number};                         // one envelope (hook: into the mailbox)
  ad?: {p: V3; k: number; sig: number};             // the newspaper with the ad, sig = signature highlight 0..1
  rain?: {c: V3; t: number};                        // letters pouring onto the counter, t = seconds since start
  check?: {p: V3; k: number; cut: number};          // the $10 check, cut 0..1 = split into two $5 halves
  board?: {p: V3; n: 75 | 150; k: number};          // the count card
  fives?: {p: V3; k: number}[];                     // $5 checks in the families' hands
  suitcase?: {p: V3; lid: number; burst: number};   // lid 0..1 open, burst = seconds since letters fly out
  cal?: {p: V3};                                    // the 2008 wall calendar
  name?: {p: V3; k: number};                        // SAM STONE card
  daughters?: {p: V3; k: number; i: number}[];      // BARBARA / VIRGINIA / DOROTHY cards
  virdot?: {p: V3; k: number};                      // the merged B. VIRDOT card
};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number;
  props: Props3; snow: number};
const cl = (x: number) => Math.max(0, Math.min(1, x));
const ramp = (lf: number, a: number, d = 9) => cl((lf - a) / d);
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const walkX = (lf: number, x0: number, x1: number, len: number) => x0 + (x1 - x0) * cl(lf / len);

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, P: PersonP[] = [], K: CarP[] = [], Mt: MeterP[] = [], pr: Props3 = {};
  let snow = 1;
  // parked cars along the near curb, a little life on the far side
  K.push({p: [-38.25, 0, 9.45], ry: Math.PI, col: '#2f4f6a'}, {p: [6.75, 0, 9.45], ry: Math.PI, col: '#3f6a4a'}, {p: [33.75, 0, 9.45], ry: Math.PI, col: '#c9a24a'});
  const mb: V3 = [MAILBOX[0], 0, MAILBOX[2]];
  switch (s.name) {
    case 'hook': {
      P.push({who: 'stone', p: [mb[0] - 0.8, 0, mb[2] - 0.4], ...seq(lf, [[0, 'present', 'smirk'], [W('hook', 'never') - 4, 'idle', 'smug']]), gaze: [mb[0], 1.0, mb[2]]});
      P.push({who: 'shopper', p: [walkX(lf, -17.5, -14.6, s.len), 0, 5.2], act: 'tiredWalk', expr: 'tired', bg: false});
      P.push({who: 'kid', p: [walkX(lf, -17.0, -14.1, s.len), 0, 5.6], act: 'tiredWalk', expr: 'sad'});
      const k = ramp(lf, 18, 30);
      pr.env = {p: lerp3([mb[0] - 0.45, 1.05, mb[2] - 0.25], [mb[0] - 0.05, 1.12, mb[2]], k), k: k < 1 ? 1 : 0};
      break;
    }
    case 'town': {
      P.push({who: 'man', p: [-2.0, 0, 5.4], act: 'slump', expr: 'sad'});
      P.push({who: 'grandma', p: [-0.7, 0, 6.2], act: 'tired', expr: 'worried'});
      P.push({who: 'oldman', p: [-3.3, 0, 5.0], act: 'slump', expr: 'tired'});
      P.push({who: 'shopper2', p: [walkX(lf, 3.2, 0.4, s.len), 0, 7.2], act: 'tiredWalk', expr: 'sad'});
      break;
    }
    case 'ad': {
      P.push({who: 'paperboy', p: [17.0, 0, 6.6], ...seq(lf, [[0, 'wave', 'happy'], [40, 'present', 'happy']]), gaze: 'cam'});
      P.push({who: 'woman', p: [18.3, 0, 6.2], ...seq(lf, [[0, 'idle', 'surprised'], [W('ad', 'signed'), 'idle', 'surprised']]), gaze: [17.65, 1.3, 7.2]});
      const a = W('ad', 'newspaper') - 6;
      pr.ad = {p: [17.65, 1.32, 6.95], k: ramp(lf, a, 10), sig: ramp(lf, W('ad', 'signed'), 8)};
      break;
    }
    case 'letters': {
      snow = 0;
      P.push({who: 'stone', p: [11.0, 0, -0.2], ...seq(lf, [[0, 'idle', 'surprised'], [W('letters', 'asking'), 'think', 'worried']]), gaze: [11.6, 0.95, -1.0]});
      pr.rain = {c: [11.7, 0.93, -1.05], t: lf / 30};
      break;
    }
    case 'split': {
      snow = 0;
      P.push({who: 'stone', p: [11.0, 0, -0.2], ...seq(lf, [[0, 'think', 'worried'], [W('split', 'cut') - 3, 'eureka', 'surprised'], [W('split', 'could'), 'proud', 'proud']]), gaze: 'cam'});
      pr.rain = {c: [11.7, 0.93, -1.05], t: 99};
      pr.check = {p: [11.45, 1.5, 0.05], k: ramp(lf, 4, 8), cut: ramp(lf, W('split', 'cut'), 12)};
      pr.board = {p: [11.75, 2.1, -0.35], n: lf >= W('split', 'hundred') ? 150 : 75, k: ramp(lf, W('split', 'seventyfive') - 4, 8) * (lf >= W('split', 'after') && lf < W('split', 'hundred') ? 0.0 : 1)};
      break;
    }
    case 'checks': {
      P.push({who: 'woman', p: [-17.0, 0, 5.0], ...seq(lf, [[0, 'idle', 'surprised'], [12, 'cheer', 'grin']])});
      P.push({who: 'kid', p: [-16.3, 0, 5.5], ...seq(lf, [[0, 'bounce', 'happy'], [14, 'cheer', 'grin']])});
      P.push({who: 'man', p: [-21.2, 0, 5.0], ...seq(lf, [[0, 'idle', 'surprised'], [W('checks', 'secret'), 'cheer', 'happy']])});
      P.push({who: 'grandma', p: [-20.3, 0, 5.4], ...seq(lf, [[0, 'idle', 'surprised'], [W('checks', 'secret') + 4, 'proud', 'happy']])});
      pr.fives = [{p: [-16.65, 1.75, 5.5], k: ramp(lf, 6, 8)}, {p: [-20.75, 1.95, 5.5], k: ramp(lf, W('checks', 'secret') - 4, 8)}];
      break;
    }
    case 'q': {
      P.push({who: 'stone', p: [mb[0] - 0.8, 0, mb[2] - 0.4], act: 'idle', expr: 'smirk', gaze: 'cam'});
      break;
    }
    case 'suitcase': {
      snow = 0;
      P.push({who: 'gup', p: [11.6, 0, -0.25], ...seq(lf, [[0, 'idle', 'neutral'], [W('suitcase', 'opened') - 2, 'present', 'surprised'], [W('suitcase', 'letters'), 'idle', 'shock']]), gaze: [12.5, 0.3, 0.15]});
      const o = W('suitcase', 'opened');
      pr.suitcase = {p: [12.5, 0, 0.15], lid: ramp(lf, o, 10), burst: lf > o + 4 ? (lf - o - 4) / 30 : -1};
      pr.cal = {p: [12.9, 2.2, -1.43]};
      break;
    }
    case 'reveal': {
      P.push({who: 'stone', p: [-29.2, 0, 6.3], ...seq(lf, [[0, 'idle', 'smug'], [W('reveal', 'sam'), 'proud', 'proud']]), gaze: 'cam'});
      pr.name = {p: [-29.2, 2.3, 6.45], k: ramp(lf, W('reveal', 'sam') - 2, 8)};
      break;
    }
    case 'name': {
      P.push({who: 'stone', p: [-29.2, 0, 5.7], act: 'proud', expr: 'happy', gaze: 'cam'});
      const g: V3[] = [[-29.9, 0, 7.1], [-29.2, 0, 7.25], [-28.5, 0, 7.1]];
      (['girl1', 'girl2', 'girl3'] as const).forEach((w, i) => P.push({who: w, p: g[i], ...seq(lf, [[0, 'idle', 'happy'], [W('name', ['barbara', 'virginia', 'dorothy'][i]), 'cheer', 'grin']]), gaze: 'cam'}));
      pr.daughters = g.map((q, i) => ({p: [q[0], 1.45 + (i % 2) * 0.3, q[2] + 0.1] as V3, k: ramp(lf, W('name', ['barbara', 'virginia', 'dorothy'][i]) - 2, 7), i}));
      pr.virdot = {p: [-29.2, 2.45, 5.9], k: ramp(lf, W('name', 'dorothy') + 10, 8)};
      break;
    }
  }
  autoGaze(P, Mt);
  return {people: P, carts: [], extra: [], cars: K, meters: Mt, things: {}, clock: 17.5 + f / 30 / 600, nStoryCars: K.length, props: pr, snow};
}
