// Hero or criminal? The penny auctions (1933): who / what is where per frame (identity timeline).
// A farm built off the block (x=200), the courtroom (x=260), and the downtown street (bank, newsboy, the Guard).
import {TOTAL, shotAt, W, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export {TOTAL, shotAt};
export const FX = 200, CX = 260;
export type Props3 = {
  bids?: {p: V3; text: string; k: number}[];     // bid cards over raised hands
  keyc?: {p: V3; k: number};                     // the farm handed back (a SOLD-TO card)
  coins?: {p: V3; k: number};                    // the bank's pennies
  news?: {p: V3; k: number; kind: 'spread' | 'guard'};
  rope?: {k: number};                            // the rope around the judge's neck (drawn from his position)
  verdict?: {k1: number; k2: number};            // HERO? / CRIMINAL? cards
  sign?: {p: V3; k: number};                     // FORECLOSURE notice
};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number;
  props: Props3; world: 'farm' | 'street' | 'court'};
const cl = (x: number) => Math.max(0, Math.min(1, x));
const ramp = (lf: number, a: number, d = 9) => cl((lf - a) / d);
const FARMERS: [string, V3][] = [['rancher', [FX - 1.6, 0, 2.2]], ['mechanic', [FX - 0.4, 0, 2.6]], ['oldman', [FX + 0.8, 0, 2.3]], ['shopper2', [FX + 2.0, 0, 2.7]], ['magee', [FX - 2.7, 0, 2.9]], ['youngman', [FX + 3.1, 0, 2.2]]];

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, P: PersonP[] = [], pr: Props3 = {}, things: Things = {};
  let world: Stage['world'] = 'farm';
  const family = (act: any, expr: any, dz = 0) => {
    P.push({who: 'man', p: [FX - 0.9, 0, -0.6 + dz], act, expr});
    P.push({who: 'woman', p: [FX + 0.1, 0, -0.75 + dz], act, expr});
    P.push({who: 'kid', p: [FX + 0.9, 0, -0.5 + dz], act, expr});
  };
  const farmers = (n: number, act: any, expr: any, gz?: V3) => FARMERS.slice(0, n).forEach(([w, p], i) => P.push({who: w as any, p, act: Array.isArray(act) ? act[i % act.length] : act, expr, gaze: gz}));
  switch (s.name) {
    case 'hook': case 'crowd': case 'bids': case 'warn': case 'back': {
      const auct: PersonP = {who: 'auctioneer', p: [FX + 2.2, 0, -0.8], act: 'talk', expr: 'happy', talk: true};
      P.push(auct);
      if (s.name === 'hook') {
        farmers(6, ['cheer', 'point', 'cross', 'idle', 'cross', 'proud'], 'smug', [FX + 2.2, 1.6, -0.8]);
        family('slump', 'worried');
        pr.bids = [{p: [FX - 1.6, 2.35, 2.2], text: '1¢', k: ramp(lf, 6)}, {p: [FX + 0.8, 2.35, 2.3], text: '3¢', k: ramp(lf, 20)}];
      } else if (s.name === 'crowd') {
        const k = cl(lf / 60);
        FARMERS.forEach(([w, p], i) => P.push({who: w as any, p: [p[0] + (1 - k) * Math.sign(p[0] - FX + 0.01) * 5, 0, p[2] + (1 - k) * 4], act: k < 1 ? 'walk' : 'cross', expr: 'smug'}));
        family('slump', 'sad');
      } else if (s.name === 'bids') {
        farmers(6, ['cheer', 'idle', 'cheer', 'idle', 'cross', 'idle'], 'smug', [FX + 2.2, 1.6, -0.8]);
        family('idle', 'surprised');
        pr.bids = [{p: [FX - 1.6, 2.35, 2.2], text: '5¢', k: ramp(lf, W('bids', 'nickel') - 4)}, {p: [FX + 0.8, 2.35, 2.3], text: '3¢', k: ramp(lf, W('bids', 'cents') - 4)}];
      } else if (s.name === 'warn') {
        farmers(6, 'cross', 'angry', [FX + 4.6, 1.5, 3.4]);
        P.push({who: 'banker', p: [FX + 4.6, 0, 3.4], ...seq(lf, [[0, 'point', 'smug'], [W('warn', 'warned'), 'shrug', 'worried']])});
        family('idle', 'worried');
      } else {
        farmers(6, ['cheer', 'proud', 'cheer', 'proud', 'cheer', 'proud'], 'grin');
        family('cheer', 'grin');
        pr.keyc = {p: [FX + 0.1, 2.4, -0.6], k: ramp(lf, W('back', 'handed') - 3)};
        pr.coins = {p: [FX + 4.0, 1.3, 2.6], k: ramp(lf, W('back', 'pennies') - 4)};
        P.push({who: 'banker', p: [FX + 4.0, 0, 2.9], act: lf > W('back', 'pennies') ? 'slump' : 'idle', expr: 'sad'});
      }
      break;
    }
    case 'bank': {
      world = 'street';
      P.push({who: 'banker', p: [21.2, 0, 5.2], ...seq(lf, [[0, 'idle', 'smug'], [W('bank', 'banks'), 'point', 'smug']])});
      P.push({who: 'man', p: [23.0, 0, 5.6], act: 'slump', expr: 'sad'}, {who: 'woman', p: [23.9, 0, 5.4], act: 'tired', expr: 'worried'}, {who: 'kid', p: [23.5, 0, 6.0], act: 'idle', expr: 'sad'});
      pr.sign = {p: [21.9, 1.75, 4.45], k: ramp(lf, W('bank', 'taking') - 4)};
      break;
    }
    case 'spread': {
      world = 'street';
      P.push({who: 'paperboy', p: [12.9, 0, 5.1], act: 'wave', expr: 'happy', talk: true, gaze: 'cam'});
      P.push({who: 'rancher', p: [13.9, 0, 4.8], act: 'proud', expr: 'smug'});
      pr.news = {p: [13.3, 1.55, 6.2], k: ramp(lf, W('spread', 'happened') - 4), kind: 'spread'};
      break;
    }
    case 'judge': case 'mob': {
      world = 'court';
      const mob = s.name === 'mob';
      const pull = mob ? cl((lf - W('mob', 'dragged') + 3) / 40) : 0;
      P.push({who: 'judge', p: [CX + 1.5 - pull * 0.3, 0, -0.2 + pull * 1.0], ...(mob ? {act: 'shrug', expr: 'shock'} : seq(lf, [[0, 'idle', 'neutral'], [W('judge', 'refused'), 'cross', 'angry']]))});
      if (mob || lf > W('judge', 'refused')) FARMERS.slice(0, 5).forEach(([w, p], i) => P.push({who: w as any, p: [CX - 3.4 + i * 1.0 + (mob ? pull * 0.2 : 0), 0, 1.8 + (i % 2) * 0.5], act: mob ? (i % 2 ? 'point' : 'cheer') : 'cross', expr: 'angry', gaze: [CX + 1.5 - pull * 0.3, 1.4, -0.2 + pull * 1.0]}));
      if (mob) pr.rope = {k: ramp(lf, W('mob', 'rope') - 3)};
      break;
    }
    case 'guard': {
      world = 'street';
      const k = lf / 30;
      [['guard1', 0], ['guard2', 1], ['guard1', 2], ['guard2', 3]].forEach(([w, i]) => P.push({who: w as any, p: [1.4 + (i as number) * 1.0 + k * 0.9, 0, 6.0 + ((i as number) % 2) * 0.6], act: 'walk', expr: 'neutral', view: 'side', dir: 1}));
      pr.news = {p: [3.6, 1.75, 7.0], k: ramp(lf, W('guard', 'national') - 4), kind: 'guard'};
      break;
    }
    case 'verdict': case 'end': {
      family('cheer', 'grin', 3.9);
      farmers(4, ['cross', 'proud', 'cross', 'proud'], 'smug');
      P.push({who: 'auctioneer', p: [FX + 2.2, 0, -0.8], act: 'idle', expr: 'neutral'});
      const out = s.name === 'end' ? 1 - ramp(lf, W('end', 'comments') + 16) : 1;
      pr.verdict = {k1: s.name === 'end' ? ramp(lf, W('end', 'heroes') - 3) * out : 0, k2: s.name === 'end' ? ramp(lf, W('end', 'criminals') - 3) * out : 0};
      break;
    }
  }
  autoGaze(P, []);
  return {people: P, carts: [], extra: [], cars: [], meters: [], things, clock: 15 + f / 30 / 600, nStoryCars: 0, props: pr, world};
}
