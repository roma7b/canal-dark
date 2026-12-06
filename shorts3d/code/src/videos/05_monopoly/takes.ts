// Monopoly camera: one continuous take per beat; moves land on the narration word (03_CAMERA_GRAMMAR).
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
import {PT, FB, HZ, SKA, SKB} from './stage';
export const PROPS: Props = {
  board: [[PT[0] - 0.1, 0.8, PT[2]], [0.4, 0.08, 0.4]],
  pile: [[PT[0] + 0.5, 0.86, PT[2] - 0.15], [0.18, 0.08, 0.15]],
  officeSign: [[FB, 3.62, 4.3], [2.55, 0.48, 0.05]],
  easel: [[FB + 0.55, 1.2, 5.75], [0.45, 0.55, 0.1]],
  patPlaque: [[FB - 1.7, 1.63, 6.3], [0.64, 0.32, 0.05]],
  sketchA: [[SKA[0], 0.78, SKA[2]], [0.34, 0.05, 0.27]],
  sketchB: [[SKB[0], 0.78, SKB[2]], [0.34, 0.05, 0.27]],
  acPlaque: [[2.1, 1.63, HZ - 2.9], [0.64, 0.32, 0.05]],
  bwSign: [[-1.6, 2.3, HZ - 3.6], [0.7, 0.3, 0.3]],
  sold: [[FB + 1.85, 1.56, 6.3], [0.6, 0.3, 0.05]],
  bags: [[FB - 0.2, 0.45, 6.4], [1.3, 0.45, 0.3]],
  p500: [[FB - 1.75, 1.63, 6.3], [0.64, 0.32, 0.05]],
  noRoy: [[FB + 1.9, 1.56, 6.3], [0.6, 0.3, 0.05]],
};
export const TAKES: Take[] = [
  {name: 'hook', why: 'close on the board and the houses; pull back to the landlord gloating over his pile while the others slump', keys: [
    K(R.hook, 'prop:board', 'MCU', 18, 38, 44, {push: 1.05}),
    K(T('hook', 'about') - 0.25, ['goldman', 'man', 'woman'], 'FS', 18, 14, 68, {move: 'pullpush', lead: 0.2, dur: 0.8})]},
  {name: 'lizzie', why: 'crane down from U.S. PATENT OFFICE to Lizzie and her board; widen to the patent number on "patented"', keys: [
    K(R.lizzie, 'prop:officeSign', 'FS', -6, -4, 58),
    K(T('lizzie', 'woman') - 0.15, ['mary', 'prop:easel'], 'MS', -6, 6, 46, {move: 'pullpush', lead: 0.2, dur: 0.8}),
    K(T('lizzie', 'patented') - 0.15, ['mary', 'prop:easel', 'prop:patPlaque'], 'FS', -6, 6, 52, {move: 'pullpush', lead: 0.2, dur: 0.7})]},
  {name: 'rent', why: 'rent flies across the board into the pile; push to the landlord on "landlord"; the tenants slump on "broke"', keys: [
    K(R.rent, ['prop:board', 'prop:pile'], 'MS', 14, 30, 48),
    K(T('rent', 'landlord') - 0.1, ['goldman', 'prop:pile'], 'MS', 10, 10, 48, {move: 'pullpush', lead: 0.2, dur: 0.7}),
    K(T('rent', 'everyone') - 0.1, ['goldman', 'man', 'woman'], 'FS', -14, 14, 68, {move: 'pullpush', lead: 0.2, dur: 0.8})]},
  {name: 'why', why: 'Lizzie steps in by the table; push in to her as she turns to camera on "see"', keys: [
    K(R.why, ['mary', 'goldman'], 'MS', -15, 8, 56),
    K(T('why', 'see') - 0.15, 'mary', 'MCU', -10, 4, 44, {move: 'pullpush', lead: 0.2, dur: 0.6, push: 1.04})]},
  {name: 'copies', why: 'overhead on a board being drawn; pull back to both tables on "boards"', keys: [
    K(R.copies, ['youngwoman', 'oldman', 'prop:sketchA'], 'MS', -4, 26, 50),
    K(T('copies', 'boards') - 0.15, ['youngwoman', 'oldman', 'teacher', 'kid'], 'FS', 0, 18, 60, {move: 'pullpush', lead: 0.2, dur: 0.8})]},
  {name: 'atlantic', why: 'the boardwalk and the sea; push to the street sign as it pops on "street"', keys: [
    K(R.atlantic, ['youngwoman', 'oldman', 'prop:acPlaque'], 'FS', 8, 8, 56),
    K(T('atlantic', 'street') - 0.15, ['oldman', 'prop:bwSign'], 'MS', 10, -2, 50, {move: 'pullpush', lead: 0.2, dur: 0.7})]},
  {name: 'darrow', why: 'the game company; Darrow walks up with the board, sells it on "sold", smirks to camera on "said he invented it"', keys: [
    K(R.darrow, ['prop:officeSign', 'youngman'], 'FS', -6, -2, 62),
    K(T('darrow', 'charles') - 0.15, ['youngman', 'banker'], 'FS', -6, 6, 50, {move: 'pullpush', lead: 0.2, dur: 0.8}),
    K(T('darrow', 'sold') - 0.15, ['youngman', 'banker', 'prop:sold'], 'FS', -6, 6, 54, {move: 'pullpush', lead: 0.2, dur: 0.6}),
    K(T('darrow', 'said') - 0.1, 'youngman', 'MCU', -8, 4, 42, {move: 'pullpush', lead: 0.2, dur: 0.6, push: 1.04})]},
  {name: 'rich', why: 'Darrow alone; on "millionaire" look up from low as the money rains and the sacks pop', keys: [
    K(R.rich, 'youngman', 'MS', 6, 4, 46, {push: 1.03}),
    K(T('rich', 'millionaire') - 0.25, ['youngman', 'prop:bags'], 'FS', 6, -6, 60, {move: 'pullpush', lead: 0.2, dur: 0.8})]},
  {name: 'cash', why: 'Lizzie at the same door: $500 pops on "five"; NO ROYALTIES on "royalties"', keys: [
    K(R.cash, ['mary', 'banker'], 'MS', -6, 5, 48),
    K(T('cash', 'five') - 0.15, ['mary', 'prop:p500'], 'MS', -10, 5, 48, {move: 'pullpush', lead: 0.2, dur: 0.6}),
    K(T('cash', 'royalties') - 0.15, ['mary', 'banker', 'prop:p500', 'prop:noRoy'], 'FS', -6, 6, 62, {move: 'pullpush', lead: 0.2, dur: 0.6})]},
  {name: 'end', why: 'back in the parlor, the landlord still winning; push in on Lizzie for the last line and her wink on "rich"', keys: [
    K(R.end, ['mary', 'goldman', 'prop:pile'], 'FS', -15, 10, 60),
    K(T('end', 'famous') - 0.15, 'mary', 'MCU', -10, 3, 42, {move: 'pullpush', lead: 0.2, dur: 0.8, push: 1.05})]},
];
export const KICKS: Kick[] = [
  {t: T('rent', 'broke'), a: 1.2, z: 0.004}, {t: T('rich', 'millionaire'), a: 1.5, z: 0.006}, {t: T('cash', 'royalties'), a: 0.9, z: 0.004}];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
