// Piggly Wiggly staging: who / what is where per frame. Beats = shots in timeline.ts (one narration line each).
// Store interior: centre aisle x -1.3..1.3, z -11.8..-2.3; counter x -2.4 z 1.6 (customers on z > 2); front door x 0, z 4.
// Street: store front z 4.12, sidewalk z 4.25..8.3; bank x 19.4..25.4. Mansion lot behind the block at z -34.
import {TOTAL, shotAt, W, ease, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export {TOTAL, shotAt};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number; banner: number; sold: number};

/** walk from a to b between local frames f0..f1 (eased) */
const mv = (lf: number, f0: number, f1: number, a: V3, b: V3): V3 => { const u = ease((lf - f0) / Math.max(1, f1 - f0)); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
const walking = (lf: number, f0: number, f1: number) => lf > f0 && lf < f1;
export const BANK_X = 22.4, MANSION_Z = -100, GX = BANK_X + 1.2;   // GX: where the bank scenes stand (clear of the hydrant at x 20.5)

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, n = s.name, P: PersonP[] = [], K: CarP[] = [], Mt: MeterP[] = [], th: Things = {};
  let banner = 0, sold = 0;
  const w = (word: string) => W(n, word);
  const street = !['hook', 'old', 'idea', 'lost'].includes(n);
  if (street) K.push({p: [7.5, 0, 9.45], ry: Math.PI, col: '#2f4f6a'}, {p: [-7.2, 0, 9.45], ry: Math.PI, col: '#a8443a'}, {p: [12.2, 0, 9.45], ry: Math.PI, col: '#3f6a4a'});
  switch (n) {
    case 'hook': {   // the self-service store: shoppers help themselves, Saunders proud in the aisle
      P.push({who: 'goldman', p: [-0.05, 0, -3.1], ...seq(lf, [[0, 'present', 'happy'], [w('rich') - 4, 'proud', 'proud']]), gaze: 'cam'});
      const a = mv(lf, 0, 110, [-0.95, 0, -8.6], [-0.95, 0, -5.6]);
      P.push({who: 'woman', p: a, act: walking(lf, 0, 110) ? 'walk' : 'idle', expr: 'happy', basket: true, pace: 0.8});
      P.push({who: 'youngwoman', p: [0.98, 0, -6.6], ...seq(lf, [[0, 'pull', 'happy'], [60, 'idle', 'grin']]), basket: true, view: 'side', dir: 1});
      P.push({who: 'shopper2', p: [-0.5, 0, -10.2], act: 'walk', expr: 'happy', basket: true, pace: 0.7, bg: true});
      break;
    }
    case 'old': {   // before: a clerk behind the counter fetches every item while the line waits
      const g0 = w('fetched') - 6, back: V3 = [-2.4, 0, 1.0], shelf: V3 = [-3.45, 0, 0.4];
      const p = lf < g0 ? back : lf < g0 + 24 ? mv(lf, g0, g0 + 24, back, shelf) : lf < g0 + 38 ? shelf : mv(lf, g0 + 38, g0 + 62, shelf, back);
      const act = walking(lf, g0, g0 + 24) || walking(lf, g0 + 38, g0 + 62) ? 'walk' : lf >= g0 + 24 && lf < g0 + 38 ? 'pull' : 'idle';
      P.push({who: 'man', p, act, expr: lf < g0 ? 'neutral' : 'tired'});
      P.push({who: 'shopper', p: [-2.3, 0, 2.45], ...seq(lf, [[0, 'present', 'neutral'], [w('waited'), 'tired', 'tired']])});
      P.push({who: 'grandma', p: [-2.55, 0, 3.05], ...seq(lf, [[0, 'idle', 'neutral'], [w('every'), 'tired', 'tired']])});
      P.push({who: 'shopper2', p: [-2.2, 0, 3.6], ...seq(lf, [[0, 'cross', 'tired'], [w('single'), 'shrug', 'angry']])});
      break;
    }
    case 'idea': {   // Saunders' store: baskets, open aisles, a price on every item
      P.push({who: 'goldman', p: [1.0, 0, -0.3], ...seq(lf, [[0, 'present', 'proud'], [w('baskets'), 'point', 'happy'], [w('price'), 'proud', 'grin']]), gaze: 'cam'});
      const a = mv(lf, 0, 130, [-0.35, 0, -2.6], [-0.4, 0, -7.4]);
      P.push({who: 'woman', p: a, act: 'walk', expr: 'happy', basket: true, pace: 0.8});
      P.push({who: 'kid', p: mv(lf, 10, 120, [0.65, 0, -8.8], [0.6, 0, -4.6]), act: walking(lf, 10, 120) ? 'walk' : 'idle', expr: 'grin', basket: true});
      P.push({who: 'youngwoman', p: [0.85, 0, -10.2], ...seq(lf, [[0, 'pull', 'happy']]), basket: true, view: 'side', dir: 1, bg: true});
      break;
    }
    case 'name': {   // out front: the sign
      P.push({who: 'goldman', p: [0.9, 0, 5.7], ...seq(lf, [[0, 'present', 'proud'], [w('piggly'), 'cheer', 'grin']]), gaze: 'cam'});
      break;
    }
    case 'boom': {   // shoppers pour in; the banner counts the stores
      banner = Math.max(0, Math.min(1, (lf - (w('twelve') - 4)) / 8));
      P.push({who: 'goldman', p: [2.5, 0, 4.5], ...seq(lf, [[0, 'proud', 'proud'], [w('twelve'), 'cheer', 'grin']]), gaze: 'cam'});
      const crowd: [PersonP['who'], V3, number][] = [['woman', [-3.2, 0, 6.6], 0], ['youngwoman', [3.4, 0, 7.0], 4], ['shopper', [2.9, 0, 7.9], 38], ['shopper2', [-4.2, 0, 7.6], 36], ['grandma', [4.4, 0, 7.4], 14], ['kid', [-2.6, 0, 7.5], 30], ['youngman', [-3.7, 0, 8.1], 24]];
      const DX = [-0.15, 0.85, -0.37, -0.95, -0.09, 0.73, -0.39];
      crowd.forEach(([who, a, d], i) => { const door: V3 = [DX[i], 0, 4.4], f0 = d, f1 = d + 64;
        const q = lf < f1 ? mv(lf, f0, f1, a, door) : mv(lf, f1, f1 + 14, door, [door[0], 0, 2.6]);
        if (lf < f1 + 14) P.push({who, p: q, act: lf > f0 ? 'walk' : 'idle', expr: 'happy', pace: 0.9}); });
      break;
    }
    case 'wall': {   // Wall Street traders bet against the stock
      P.push({who: 'banker', p: [GX - 0.9, 0, 5.4], ...seq(lf, [[0, 'cross', 'smug'], [w('crash') - 2, 'point', 'grin']])});
      P.push({who: 'shopper2', p: [GX + 0.15, 0, 5.75], ...seq(lf, [[0, 'talk', 'smirk'], [w('bet'), 'cross', 'smug']])});
      P.push({who: 'youngman', p: [GX + 1.2, 0, 5.45], ...seq(lf, [[0, 'idle', 'grin'], [w('stock'), 'cheer', 'grin']])});
      th.placards = [{p: [GX + 1.45, 1.75, 5.65], text: 'SELL!'}];
      break;
    }
    case 'corner': {   // Saunders buys up the shares
      const sp = mv(lf, 0, 34, [GX - 4.6, 0, 6.1], [GX - 2.2, 0, 6.0]);
      P.push({who: 'goldman', p: sp, ...seq(lf, [[0, 'walk', 'angry'], [34, 'flex', 'angry'], [w('every') - 4, 'proud', 'smug']]), gaze: lf > 34 ? [GX, 1, 5.5] : undefined});
      P.push({who: 'banker', p: [GX - 0.9, 0, 5.4], ...seq(lf, [[0, 'cross', 'smug'], [w('buy'), 'idle', 'worried']])});
      P.push({who: 'shopper2', p: [GX + 0.15, 0, 5.75], ...seq(lf, [[0, 'idle', 'smirk'], [w('almost'), 'shrug', 'worried']])});
      P.push({who: 'youngman', p: [GX + 1.2, 0, 5.45], ...seq(lf, [[0, 'idle', 'grin'], [w('share') - 2, 'tired', 'shock']])});
      if (lf > w('millions') - 4) th.coins = [{p: [GX - 1.6, 1.25, 5.9], n: 5, t: lf / 30}, {p: [GX - 1.2, 1.55, 5.8], n: 4, t: lf / 30 + 0.5}];
      break;
    }
    case 'rules': {   // the exchange stops the trading
      const cp = mv(lf, 0, 26, [GX + 2.6, 0, 6.6], [GX - 0.6, 0, 6.6]);
      P.push({who: 'cop', p: cp, ...seq(lf, [[0, 'walk', 'angry'], [26, 'point', 'angry']]), gaze: lf > 26 ? [GX - 2.2, 1, 6.0] : undefined});
      P.push({who: 'goldman', p: [GX - 2.2, 0, 6.0], ...seq(lf, [[0, 'proud', 'smug'], [w('stopped'), 'shrug', 'shock'], [w('rules'), 'slump', 'worried']])});
      P.push({who: 'banker', p: [GX - 0.9, 0, 5.4], ...seq(lf, [[0, 'idle', 'worried'], [w('changed'), 'cheer', 'grin']])});
      P.push({who: 'shopper2', p: [GX + 0.15, 0, 5.75], ...seq(lf, [[0, 'idle', 'worried'], [w('changed') + 4, 'cross', 'smug']])});
      if (lf > 22) th.placards = [{p: [GX - 0.35, 1.7, 6.75], text: lf < w('changed') ? 'TRADING STOPPED' : 'NEW RULES'}];
      break;
    }
    case 'lost': {   // broke, in front of the pink mansion he never finished
      sold = Math.max(0, Math.min(1, (lf - (w('pink') - 2)) / 8));
      P.push({who: 'goldman', p: [1.0, 0, MANSION_Z + 9], ...seq(lf, [[0, 'slump', 'sad'], [w('fortune'), 'tired', 'sad'], [w('mansion'), 'slump', 'tired']])});
      break;
    }
    case 'end': {   // the punchline under his sign
      P.push({who: 'youngwoman', p: [-0.9, 0, 6.6], ...seq(lf, [[0, 'talk', 'surprised'], [w('said'), 'idle', 'surprised']]), talk: lf < w('said')});
      P.push({who: 'youngman', p: [-0.05, 0, 7.1], ...seq(lf, [[0, 'point', 'happy'], [w('said'), 'think', 'neutral']])});
      P.push({who: 'goldman', p: [1.1, 0, 5.75], ...seq(lf, [[0, 'idle', 'smug'], [w('said'), 'present', 'smirk'], [w('question') - 2, 'wink', 'wink']]), gaze: lf >= w('said') ? 'cam' : [-0.5, 1, 6.8], talk: lf >= w('so') && lf < w('question') + 14});
      break;
    }
  }
  autoGaze(P, Mt);
  return {people: P, carts: [], extra: [], cars: K, meters: Mt, things: th, clock: 10 + f / 30 / 120, nStoryCars: K.length, banner, sold};
}
