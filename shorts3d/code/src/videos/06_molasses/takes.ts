// Molasses camera: one continuous take per beat; moves land on the narration word (03_CAMERA_GRAMMAR).
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
import {HZ, TK, TR, TH, GX, GZ, BENCH, DESK} from './stage';
export const PROPS: Props = {
  tankAll: [[TK[0], TH / 2 + 0.4, TK[2]], [TR, TH / 2 + 0.6, TR]],
  tankFront: [[TK[0] + 0.8, 3.4, TK[2] + TR], [2.2, 3.2, 0.3]],
  leaks: [[TK[0] + 0.2, 2.4, TK[2] + TR], [1.2, 1.8, 0.3]],
  galSign: [[4.1, 1.7, HZ + 3.2], [0.66, 0.34, 0.05]],
  gaugeLow: [[GX, 0.4, GZ], [0.3, 0.3, 0.05]],
  gaugeAll: [[GX, 4.6, GZ], [0.3, 4.5, 0.05]],
  street: [[-6, 3.0, 13], [4, 3.0, 6]],
  waveZone: [[2, 3.6, 13], [6, 3.6, 8]],
  harborSign: [[4.0, 1.6, HZ - 2.9], [0.6, 0.32, 0.05]],
  summerSign: [[1.0, 1.6, HZ - 4.1], [0.6, 0.32, 0.05]],
  easelA: [[-1.5, 1.3, -0.15], [0.42, 0.48, 0.08]],
  easelB: [[1.5, 1.3, -0.15], [0.42, 0.48, 0.08]],
  desk: [[DESK[0], 1.0, DESK[2]], [0.55, 0.3, 0.35]],
  bench: [[BENCH[0], 0.95, BENCH[2]], [1.0, 0.35, 0.3]],
  judgeSpot: [[BENCH[0], 1.45, BENCH[2] - 0.6], [0.35, 0.5, 0.2]],
};
export const TAKES: Take[] = [
  {name: 'hook', why: 'down the street at people height: the brown wave rises at the far end and rolls at us; everyone runs toward camera', keys: [
    K(R.hook, ['man', 'woman', 'kid', 'youngman'], 'FS', 90, 5, 58, {push: 1.03}),
    K(T('hook', 'miles') - 0.2, ['man', 'woman', 'kid', 'youngman'], 'FS', 90, 7, 62, {move: 'dolly', lead: 0.3, dur: 1.0})]},
  {name: 'tank', why: 'a worker on the wharf; tilt up the giant tank on "giant"; settle on the worker and the gallons sign', keys: [
    K(R.tank, 'mechanic', 'MS', -10, 4, 46),
    K(T('tank', 'giant') - 0.1, 'prop:tankAll', 'FS', -14, -14, 64, {move: 'pullpush', lead: 0.2, dur: 0.9}),
    K(T('tank', 'million') - 0.15, ['mechanic', 'prop:galSign'], 'MS', -8, 4, 50, {move: 'pullpush', lead: 0.2, dur: 0.7})]},
  {name: 'paint', why: 'the leaks and the kids pointing; pull back as the painter rolls it brown; push in on his wink on "show"', keys: [
    K(R.paint, ['kid', 'prop:leaks'], 'MS', 10, 6, 60),
    K(T('paint', 'painted') - 0.1, ['mechanic', 'prop:tankFront'], 'FS', 14, 2, 68, {move: 'dolly', lead: 0.2, dur: 0.8}),
    K(T('paint', 'show') - 0.15, 'mechanic', 'MCU', 16, 3, 42, {move: 'pullpush', lead: 0.2, dur: 0.6})]},
  {name: 'test', why: 'the man in charge at the gauge; close on six inches of water; tilt up the gauge to 50 FT on "water"', keys: [
    K(R.test, ['banker', 'prop:gaugeLow'], 'MS', 14, 6, 46),
    K(T('test', 'six') - 0.1, 'prop:gaugeLow', 'MCU', 10, 12, 40, {move: 'pullpush', lead: 0.2, dur: 0.6}),
    K(T('test', 'water') - 0.05, ['prop:gaugeAll', 'banker'], 'FS', 12, -16, 66, {move: 'pullpush', lead: 0.2, dur: 0.9})]},
  {name: 'burst', why: 'the whole tank; rivets fly, cracks run; it bursts on "burst" and the camera is shoved back', keys: [
    K(R.burst, 'prop:tankAll', 'FS', 8, 6, 60, {push: 1.04}),
    K(T('burst', 'burst') - 0.02, 'prop:tankAll', 'FS', 8, 10, 74, {move: 'dolly', lead: 0.05, dur: 0.5})]},
  {name: 'wave', why: 'high over the street: the wave is taller than the shop fronts; people run ahead and out of frame', keys: [
    K(R.wave, 'prop:waveZone', 'FS', 75, 26, 62),
    K(T('wave', 'flattened') - 0.15, 'prop:waveZone', 'FS', 80, 18, 68, {move: 'dolly', lead: 0.2, dur: 0.9})]},
  {name: 'died', why: 'still: the street under brown, hats on the surface, a policeman with his head bowed; a slow push', keys: [
    K(R.died, ['cop', 'grandma'], 'FS', -20, 10, 56, {push: 1.04})]},
  {name: 'glue', why: 'rescuers wading; push in to the man pulling his leg out on "thick as glue"', keys: [
    K(R.glue, ['cop', 'mechanic', 'man'], 'FS', -50, 12, 58),
    K(T('glue', 'thick') - 0.15, 'mechanic', 'MS', -50, 4, 44, {move: 'pullpush', lead: 0.2, dur: 0.7})]},
  {name: 'harbor', why: 'the brown harbor; it turns blue again and the old man cheers on "summer"', keys: [
    K(R.harbor, ['oldman', 'prop:harborSign'], 'FS', 10, 14, 56),
    K(T('harbor', 'summer') - 0.2, ['oldman', 'prop:summerSign'], 'MS', 8, 4, 50, {move: 'pullpush', lead: 0.2, dur: 0.7})]},
  {name: 'court', why: 'the courtroom; the company lawyer points at a bomb on "anarchists"', keys: [
    K(R.court, ['goldman', 'preacher'], 'FS', 8, 8, 58),
    K(T('court', 'anarchists') - 0.15, ['goldman', 'prop:easelA'], 'MS', 8, 4, 70, {move: 'dolly', lead: 0.2, dur: 0.6})]},
  {name: 'judge', why: 'the judge; he points at the bad tank on "tank"; the lawyer slumps', keys: [
    K(R.judge, 'preacher', 'MS', 0, 9, 48),
    K(T('judge', 'tank') - 0.15, ['prop:judgeSpot', 'prop:easelB'], 'FS', 6, 6, 72, {move: 'dolly', lead: 0.2, dur: 0.6})]},
  {name: 'end', why: 'today: over the plans; the APPROVED stamp lands on "sign"; pull out to the engineer and her wink', keys: [
    K(R.end, 'prop:desk', 'MCU', 0, 32, 44, {push: 1.03}),
    K(T('end', 'plans') + 0.1, 'teacher', 'MS', 6, 12, 46, {move: 'pullpush', lead: 0.2, dur: 0.8})]},
];
export const KICKS: Kick[] = [
  ...Array.from({length: 7}, (_, i) => ({t: T('burst', 'burst') + i * 0.1, a: 2.4 * (1 - i / 8), z: 0.006})),
  {t: T('wave', 'flattened'), a: 1.6, z: 0.006}, {t: T('judge', 'tank'), a: 1.0, z: 0.004}];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
