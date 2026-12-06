// Monopoly staging: who / what is where per frame. Beats = shots in timeline.ts (one narration line, or part of one, each).
// Parlor = the store interior behind a wallpaper wall (z -2.2): the family game around a table. Street: the grocery set (x -4..4) is a
// stationery shop; FIRST NATIONAL BANK (x 19.4..25.4) is re-signed U.S. PATENT OFFICE (1904) and GAME COMPANY (1935).
// The boardwalk is the wharf set (z ~ -45) facing the ocean.
import {TOTAL, shotAt, W, ease, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export {TOTAL, shotAt};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number;
  parlor: boolean; houses: number; pile: number; flow: number; easel: V3 | null; office: '' | 'patent' | 'games'; sketch: number[]; boardwalk: boolean; streetSigns: number;
  rain: number; bags: number; carry: V3 | null; signs: {p: V3; a: string; b: string; k: number; s?: number}[]};

const mv = (lf: number, f0: number, f1: number, a: V3, b: V3): V3 => { const u = ease((lf - f0) / Math.max(1, f1 - f0)); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
const ramp = (lf: number, f0: number, n: number) => Math.max(0, Math.min(1, (lf - f0) / n));
// PT: the parlor table (board on top at y 0.77); FB: First National Bank front centre; HZ: the boardwalk; SKA/SKB: sidewalk sketch tables
export const PT: V3 = [-0.1, 0, -0.55], FB = 22.4, HZ = -45, SKA: V3 = [-1.55, 0, 6.15], SKB: V3 = [1.75, 0, 6.35], BWT: V3 = [0.1, 0, HZ - 1.2];
const LANDLORD: V3 = [PT[0], 0, PT[2] - 0.8], TEN_L: V3 = [PT[0] - 0.98, 0, PT[2] + 0.2], TEN_R: V3 = [PT[0] + 0.98, 0, PT[2] + 0.25], LIZ: V3 = [PT[0] + 1.4, 0, PT[2] + 0.95];

export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, n = s.name, P: PersonP[] = [], K: CarP[] = [], Mt: MeterP[] = [], th: Things = {};
  let parlor = false, houses = 0, pile = 0, flow = 0, easel: V3 | null = null, office: Stage['office'] = '', boardwalk = false, streetSigns = 0, rain = 0, bags = 0, carry: V3 | null = null;
  const sketch: number[] = [], signs: Stage['signs'] = [];
  const w = (word: string) => W(n, word);
  const family = (lfx: number, landlordSeq: [number, PersonP['act'], PersonP['expr']][], tenantSeq: [number, PersonP['act'], PersonP['expr']][]) => {
    P.push({who: 'goldman', p: LANDLORD, ...seq(lfx, landlordSeq as any), gaze: [PT[0], 0.8, PT[2]]});
    P.push({who: 'man', p: TEN_L, ...seq(lfx, tenantSeq as any), gaze: [PT[0], 0.8, PT[2]]});
    P.push({who: 'woman', p: TEN_R, ...seq(lfx, tenantSeq as any), gaze: [PT[0], 0.8, PT[2]]});
  };
  switch (n) {
    case 'hook': {   // the family game: houses on the board, the landlord's pile of money
      parlor = true; houses = 8; pile = 0.7;
      family(lf, [[0, 'proud', 'smug'], [w('monopolies') - 2, 'cheer', 'grin']], [[0, 'idle', 'worried'], [w('monopolies'), 'slump', 'sad']]);
      break;
    }
    case 'lizzie': {   // 1904: Lizzie and her board on an easel outside the patent office
      office = 'patent'; easel = [FB + 0.55, 0, 5.75];
      P.push({who: 'mary', p: [FB - 0.55, 0, 6.0], ...seq(lf, [[0, 'present', 'happy'], [w('lizzie'), 'proud', 'proud'], [w('patented'), 'present', 'happy']]), gaze: lf > w('lizzie') - 3 ? 'cam' : [FB + 0.55, 1.2, 5.75]});
      if (lf >= w('patented') - 2) signs.push({p: [FB - 1.7, 0, 6.3], a: 'U.S. PATENT', b: 'No. 748,626', k: ramp(lf, w('patented') - 2, 6), s: 1.15});
      break;
    }
    case 'rent': {   // rent flows to the landlord until he owns everything; the tenants go broke
      parlor = true; houses = Math.min(12, 8 + Math.max(0, (lf - w('landlord')) / 6)); flow = lf >= w('paid') - 2 && lf < w('broke') + 6 ? 1 : 0; pile = 0.7 + 0.6 * ramp(lf, w('paid'), 70);
      family(lf, [[0, 'proud', 'smug'], [w('everything') - 2, 'cheer', 'grin']], [[0, 'push', 'worried'], [w('broke') - 2, 'slump', 'sad']]);
      break;
    }
    case 'why': {   // Lizzie at the table: see how unfair it is
      parlor = true; houses = 12; pile = 1.3;
      family(lf + 200, [[0, 'cheer', 'grin']], [[0, 'slump', 'sad']]);
      P.push({who: 'mary', p: LIZ, ...seq(lf, [[0, 'point', 'angry'], [w('unfair') - 2, 'present', 'worried']]), gaze: lf > w('see') - 2 ? 'cam' : [PT[0], 0.9, PT[2]]});
      break;
    }
    case 'copies': {   // people draw their own boards on sidewalk tables
      sketch.push(ramp(lf, w('drew') - 6, 30), ramp(lf, w('boards') - 6, 30));
      P.push({who: 'youngwoman', p: [SKA[0] - 0.8, 0, SKA[2] - 0.2], ...seq(lf, [[0, 'think', 'happy'], [w('hand'), 'proud', 'happy']]), gaze: [SKA[0], 0.8, SKA[2]]});
      P.push({who: 'oldman', p: [SKA[0] + 0.8, 0, SKA[2] - 0.25], ...seq(lf, [[0, 'idle', 'neutral'], [w('drew'), 'think', 'happy']]), gaze: [SKA[0], 0.8, SKA[2]]});
      P.push({who: 'teacher', p: [SKB[0] - 0.8, 0, SKB[2] - 0.2], ...seq(lf, [[0, 'think', 'happy'], [w('boards'), 'present', 'happy']]), gaze: [SKB[0], 0.8, SKB[2]]});
      P.push({who: 'kid', p: [SKB[0] + 0.75, 0, SKB[2] - 0.2], ...seq(lf, [[0, 'bounce', 'happy']]), gaze: [SKB[0], 0.7, SKB[2]]});
      break;
    }
    case 'atlantic': {   // the boardwalk: Atlantic City street names go onto the board
      boardwalk = true; streetSigns = ramp(lf, w('street') - 6, 10); sketch.push(1);
      signs.push({p: [2.1, 0, HZ - 2.9], a: 'ATLANTIC', b: 'CITY', k: ramp(lf, w('atlantic') - 4, 6), s: 1.15});
      P.push({who: 'youngwoman', p: [BWT[0] - 0.85, 0, BWT[2] - 0.2], ...seq(lf, [[0, 'think', 'happy'], [w('names') - 2, 'present', 'grin']]), gaze: lf > w('names') ? 'cam' : [BWT[0], 0.8, BWT[2]]});
      P.push({who: 'oldman', p: [BWT[0] + 0.85, 0, BWT[2] - 0.2], ...seq(lf, [[0, 'point', 'happy'], [w('names'), 'proud', 'happy']]), gaze: [BWT[0] - 1.6, 1.5, HZ - 3.6]});
      break;
    }
    case 'darrow': {   // 1935: Darrow walks up with a board under his arm, sells it at the game company's door, claims he invented it
      office = 'games';
      const a: V3 = [FB - 3.0, 0, 6.35], b: V3 = [FB - 0.8, 0, 6.05], arrive = 60, ex: V3 = [FB + 0.85, 0, 5.95];
      const dp = mv(lf, 6, arrive, a, b);
      P.push({who: 'youngman', p: dp, ...seq(lf, [[0, 'idle', 'neutral'], [6, 'walk', 'happy'], [arrive, 'present', 'happy'], [w('invented') - 3, 'proud', 'smug']]), gaze: lf >= w('said') - 3 ? 'cam' : lf > arrive ? [ex[0], 1.4, ex[2]] : undefined});
      carry = lf < w('sold') ? [dp[0] + 0.3, 0.95, dp[2] + 0.14] : [ex[0] - 0.3, 0.95, ex[2] + 0.14];
      P.push({who: 'banker', p: ex, ...seq(lf, [[0, 'cross', 'neutral'], [w('sold') - 2, 'present', 'happy'], [w('brothers'), 'cheer', 'grin']]), gaze: [dp[0], 1.4, dp[2]]});
      if (lf >= w('sold') - 2) signs.push({p: [FB + 1.85, 0, 6.3], a: 'SOLD!', b: '', k: ramp(lf, w('sold') - 2, 6), s: 1.1});
      break;
    }
    case 'rich': {   // money rains on Darrow
      office = 'games'; rain = ramp(lf, w('millionaire') - 10, 6); bags = ramp(lf, w('made') - 2, 12);
      P.push({who: 'youngman', p: [FB - 0.2, 0, 6.1], ...seq(lf, [[0, 'proud', 'smug'], [w('millionaire') - 2, 'cheer', 'grin']]), gaze: 'cam'});
      break;
    }
    case 'cash': {   // Lizzie gets five hundred dollars; no royalties
      office = 'games';
      P.push({who: 'mary', p: [FB - 0.6, 0, 6.05], ...seq(lf, [[0, 'idle', 'neutral'], [w('dollars'), 'shrug', 'sad'], [w('royalties'), 'slump', 'tired']]), gaze: lf > w('dollars') ? 'cam' : [FB + 0.85, 1.4, 5.95]});
      P.push({who: 'banker', p: [FB + 0.85, 0, 5.95], ...seq(lf, [[0, 'present', 'smug'], [w('royalties'), 'cross', 'smug']]), gaze: [FB - 0.6, 1.4, 6.05]});
      if (lf >= w('five') - 2) signs.push({p: [FB - 1.75, 0, 6.3], a: '$500', b: '', k: ramp(lf, w('five') - 2, 6), s: 1.15});
      if (lf >= w('royalties') - 3) signs.push({p: [FB + 1.9, 0, 6.3], a: 'NO', b: 'ROYALTIES', k: ramp(lf, w('royalties') - 3, 6), s: 1.1});
      break;
    }
    case 'end': {   // back at the table: the landlord wins again; Lizzie's look to camera
      parlor = true; houses = 12; pile = 1.3;
      family(lf + 200, [[0, 'cheer', 'grin']], [[0, 'slump', 'sad']]);
      P.push({who: 'mary', p: LIZ, ...seq(lf, [[0, 'cross', 'neutral'], [w('famous'), 'shrug', 'smirk'], [w('rich') - 2, 'wink', 'wink']]), gaze: 'cam'});
      break;
    }
  }
  autoGaze(P, Mt);
  return {people: P, carts: [], extra: [], cars: K, meters: Mt, things: th, clock: 15.5 + f / 30 / 120, nStoryCars: K.length,
    parlor, houses, pile, flow, easel, office, sketch, boardwalk, streetSigns, rain, bags, carry, signs};
}
