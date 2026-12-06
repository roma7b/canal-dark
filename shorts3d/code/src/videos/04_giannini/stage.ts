// Giannini staging (San Francisco, 1906): who / what is where per frame. Beats = shots in timeline.ts (one narration line each).
// Street: near facades z 4.12, sidewalk z 4.25..8.3 (awnings reach z 5.37). The grocery set (x -4..4) is the little Bank of Italy;
// FIRST NATIONAL BANK (x 19.4..25.4) stands for the big banks; the store interior behind a marble wall is a vault room;
// the wharf is its own small set behind the town (z ~ -45) facing the bay.
import {TOTAL, shotAt, W, ease, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export {TOTAL, shotAt};
/** the produce wagon: bed centre p (moves with dx), gold sacks loaded (0..6), orange crates on top (0..6, fractional = popping), horse walking */
export type Wagon = {p: V3; sacks: number; crates: number; walk: boolean; driver: boolean};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number;
  wagon: Wagon | null; smoke: number; roofFire: number; bankFire: number; signFall: number; char: number; scaffold: number; hatsChar: number;
  vault: number; desk: number; coins: number; tower: number; bag: boolean; rubble: boolean; dust: number; signs: {p: V3; a: string; b: string; k: number; s?: number}[]};

const mv = (lf: number, f0: number, f1: number, a: V3, b: V3): V3 => { const u = ease((lf - f0) / Math.max(1, f1 - f0)); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
const ramp = (lf: number, f0: number, n: number) => Math.max(0, Math.min(1, (lf - f0) / n));
// WX/WZ: wagon bed centre at the curb in front of the Bank of Italy (horse to the right, facing +x)
export const WX = 1.4, WZ = 9.35, SEAT: V3 = [WX + 0.72, 0.78, WZ];
// FB: First National Bank front; HZ: the wharf (barrel desk at x 0, z HZ)
export const FB = 22.2, HZ = -45;
export const VAULT: V3 = [0.3, 1.15, -1.95], TOWER: V3 = [0, 0, -7];

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, n = s.name, P: PersonP[] = [], K: CarP[] = [], Mt: MeterP[] = [], th: Things = {};
  let wagon: Wagon | null = null, smoke = 0, roofFire = 0, bankFire = 0, signFall = 0, char = 0, scaffold = 0, hatsChar = 0, vault = 0, desk = 0, coins = 0, tower = 0, bag = false, rubble = false, dust = 0;
  const signs: Stage['signs'] = [];
  const w = (word: string) => W(n, word);
  switch (n) {
    case 'hook': {   // the gold on the wagon disappears under orange crates, one by one
      smoke = 1;
      wagon = {p: [WX, 0, WZ], sacks: 6, crates: Math.max(0, Math.min(6, (lf - (w('crates') - 6)) / 5)), walk: false, driver: false};
      P.push({who: 'banker', p: [WX - 1.6, 0, WZ + 0.15], ...seq(lf, [[0, 'lookSide', 'smirk'], [w('crates') - 6, 'push', 'neutral'], [w('oranges') + 12, 'proud', 'smug']]),
        gaze: lf > w('oranges') + 10 ? 'cam' : [WX, 1.0, WZ]});
      break;
    }
    case 'quake': {   // the street shakes, people run, the rooftops burn
      smoke = 1; roofFire = ramp(lf, w('city') - 4, 10); rubble = true; dust = lf < 4 ? 0 : 1 - ramp(lf, 30, 40);
      const run: [PersonP['who'], V3, V3, number][] = [['woman', [9.6, 0, 6.45], [1.2, 0, 6.5], 0], ['man', [10.6, 0, 7.0], [2.2, 0, 7.05], 0], ['kid', [10.2, 0, 5.95], [4.6, 0, 5.95], 6], ['grandma', [9.0, 0, 5.85], [3.6, 0, 5.9], 2]];
      run.forEach(([who, a, b, d]) => P.push({who, p: mv(lf, d, d + 100, a, b), act: 'walk', expr: 'shock', pace: 1.7, dir: -1}));
      break;
    }
    case 'giannini': {   // the little bank for immigrants
      smoke = 1;
      P.push({who: 'banker', p: [-0.7, 0, 5.85], ...seq(lf, [[0, 'present', 'happy'], [w('giannini'), 'proud', 'proud']]), gaze: lf > w('giannini') - 2 ? 'cam' : [1.0, 1.3, 6.1]});
      P.push({who: 'man', p: [1.05, 0, 6.15], ...seq(lf, [[0, 'idle', 'happy'], [w('immigrants') - 2, 'wave', 'happy']])});
      P.push({who: 'grandma', p: [2.05, 0, 6.65], ...seq(lf, [[0, 'idle', 'happy'], [w('immigrants'), 'bounce', 'happy']])});
      P.push({who: 'woman', p: [-2.2, 0, 6.45], ...seq(lf, [[0, 'idle', 'happy'], [w('bank'), 'wave', 'happy']]), basket: true});
      break;
    }
    case 'wagon': {   // loads the gold, covers it with oranges, drives off to the right
      smoke = 1;
      const go = w('drove') - 2, u = Math.min(1, (lf - go) / 49), dx = lf < go ? 0 : 5.2 * (u * u * (3 - 2 * u) * 0.7 + u * 0.3);
      const hop = w('oranges') + 2, seat = go - 6;
      wagon = {p: [WX + dx, 0, WZ], sacks: Math.max(0, Math.min(6, (lf - 2) / 5)), crates: Math.max(0, Math.min(6, (lf - w('covered')) / 4)), walk: lf > go, driver: lf >= seat};
      if (lf < seat) P.push({who: 'banker', p: lf < hop ? [WX - 1.6, 0, WZ + 0.15] : mv(lf, hop, seat - 2, [WX - 1.6, 0, WZ + 0.15], [WX - 0.4, 0, WZ - 0.95]),
        ...seq(lf, [[0, 'push', 'neutral'], [w('dollars'), 'proud', 'smug'], [w('covered') - 2, 'push', 'neutral'], [hop, 'walk', 'neutral']]), gaze: lf < hop ? [WX, 1.0, WZ] : undefined});
      else P.push({who: 'banker', p: [SEAT[0] + dx, SEAT[1], SEAT[2]], act: 'idle', expr: 'smirk', sit: true, inCar: true, view: 'side', dir: 1});
      if (lf >= w('eighty') - 2 && lf < w('covered')) th.placards = [{p: [WX + 0.1, 1.95, WZ + 0.2], text: '$80,000', tilt: 0.06}];
      break;
    }
    case 'fire': {   // the Bank of Italy burns; its sign comes down on "down"
      smoke = 1; roofFire = 1; rubble = true; bankFire = ramp(lf, w('fire') - 3, 8); char = ramp(lf, w('burned'), 22); signFall = ramp(lf, w('down') - 2, 12);
      break;
    }
    case 'closed': {   // the big bank: CLOSED, bankers with arms crossed
      smoke = 1;
      P.push({who: 'goldman', p: [FB - 1.15, 0, 5.75], ...seq(lf, [[0, 'cross', 'smug']]), gaze: 'cam'});
      P.push({who: 'preacher', p: [FB + 1.15, 0, 5.85], ...seq(lf, [[0, 'cross', 'neutral'], [w('closed'), 'cross', 'angry']]), gaze: 'cam'});
      signs.push({p: [FB, 0, 6.05], a: 'CLOSED', b: '', k: ramp(lf, w('closed') - 3, 6), s: 1.45});
      break;
    }
    case 'vault': {   // the vault door glows; a banker touches it and jumps
      vault = 1;
      P.push({who: 'goldman', p: [-0.5, 0, -0.85], ...seq(lf, [[0, 'push', 'neutral'], [w('hot') - 2, 'shrug', 'shock']]), sweat: lf >= w('hot') - 2, gaze: lf > w('hot') + 6 ? 'cam' : [VAULT[0], 1.2, VAULT[2]]});
      P.push({who: 'preacher', p: [1.3, 0, -0.5], ...seq(lf, [[0, 'cross', 'worried'], [w('open'), 'shrug', 'tired']]), sweat: true, gaze: [-0.5, 1.3, -0.85]});
      break;
    }
    case 'plank': {   // the wharf: a plank on two barrels, a loan on a handshake
      desk = ramp(lf, w('plank') - 4, 8); coins = ramp(lf, w('money') - 3, 6);
      const shake = w('handshake') - 5;
      P.push({who: 'banker', p: [-0.05, 0, HZ - 0.72], ...seq(lf, [[0, 'present', 'happy'], [w('plank'), 'proud', 'proud'], [shake, 'present', 'happy']]),
        gaze: lf < shake ? 'cam' : [0.85, 1.3, HZ + 0.6]});
      P.push({who: 'man', p: mv(lf, 24, 74, [3.6, 0, HZ + 1.45], [0.85, 0, HZ + 0.62]), ...seq(lf, [[0, 'idle', 'worried'], [24, 'walk', 'worried'], [74, 'idle', 'neutral'], [shake, 'present', 'happy']]),
        gaze: lf > 70 ? [-0.05, 1.4, HZ - 0.72] : undefined});
      P.push({who: 'woman', p: [2.25, 0, HZ + 0.15], ...seq(lf, [[0, 'idle', 'neutral'], [w('handshake'), 'cheer', 'happy']]), basket: true});
      P.push({who: 'grandma', p: [3.05, 0, HZ - 0.3], ...seq(lf, [[0, 'idle', 'neutral'], [w('handshake') + 3, 'bounce', 'happy']])});
      break;
    }
    case 'rebuild': {   // scaffolds go up, the soot comes off, a shop opens
      scaffold = ramp(lf, w('rebuilt') - 6, 24); hatsChar = 1 - ramp(lf, w('rebuilt'), 36);
      P.push({who: 'man', p: [5.7, 0, 6.45], ...seq(lf, [[0, 'push', 'neutral'], [w('shops'), 'cheer', 'grin']])});
      P.push({who: 'mechanic', p: [8.35, 0, 6.6], ...seq(lf, [[0, 'pull', 'neutral'], [w('shops') + 3, 'proud', 'proud']])});
      P.push({who: 'woman', p: [4.0, 0, 6.8], ...seq(lf, [[0, 'idle', 'happy'], [w('shops') - 2, 'cheer', 'grin']]), gaze: 'cam'});
      if (lf >= w('shops') - 3) th.placards = [{p: [4.45, 1.55, 7.0], text: 'OPEN', tilt: 0.05}];
      break;
    }
    case 'america': {   // the little bank, then the giant bank rising behind it
      tower = ease(ramp(lf, w('became') - 2, 28));
      P.push({who: 'banker', p: [0.15, 0, 5.9], ...seq(lf, [[0, 'proud', 'proud'], [w('became'), 'present', 'happy'], [w('biggest'), 'cheer', 'grin']]), gaze: 'cam'});
      P.push({who: 'man', p: [-1.25, 0, 6.35], ...seq(lf, [[0, 'idle', 'happy'], [w('america'), 'cheer', 'grin']])});
      P.push({who: 'kid', p: [1.2, 0, 6.55], ...seq(lf, [[0, 'idle', 'happy'], [w('america') + 3, 'bounce', 'grin']])});
      P.push({who: 'grandma', p: [-2.2, 0, 6.85], ...seq(lf, [[0, 'idle', 'happy'], [w('biggest'), 'cheer', 'happy']])});
      break;
    }
    case 'end': {   // the estate; a fat banker offers a bag of money, he waves it off and winks
      tower = 1; bag = true;
      P.push({who: 'banker', p: [-0.15, 0, 5.95], ...seq(lf, [[0, 'idle', 'neutral'], [w('less'), 'shrug', 'smirk'], [w('never'), 'wave', 'smug'], [w('millionaire') - 2, 'wink', 'wink']]),
        gaze: lf >= w('never') - 4 ? 'cam' : [-1.4, 1.2, 5.7]});
      P.push({who: 'goldman', p: [1.55, 0, 6.3], ...seq(lf, [[0, 'idle', 'neutral'], [w('never') - 6, 'present', 'happy'], [w('millionaire'), 'shrug', 'surprised']]), gaze: [-0.15, 1.4, 5.95]});
      signs.push({p: [-1.55, 0, 5.75], a: 'ESTATE', b: '$489,278', k: ramp(lf, w('half') - 3, 6)});
      break;
    }
  }
  autoGaze(P, Mt);
  return {people: P, carts: [], extra: [], cars: K, meters: Mt, things: th, clock: 5.2 + f / 30 / 120, nStoryCars: K.length,
    wagon, smoke, roofFire, bankFire, signFall, char, scaffold, hatsChar, vault, desk, coins, tower, bag, rubble, dust, signs};
}
