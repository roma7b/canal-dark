// Sliced bread camera: one continuous take per location; moves land on the narration word (03_CAMERA_GRAMMAR).
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
import {BX, AX, BENCH, TABLE, STAND, JSIGN} from './stage';
export const PROPS: Props = {
  loaf: [[STAND[0] + 0.05, 0.85, STAND[2]], [0.3, 0.16, 0.14]],
  bsign: [[BX, 3.62, 4.2], [2.2, 0.45, 0.1]],
  jsign: [[JSIGN[0], JSIGN[1], JSIGN[2]], [2.0, 0.48, 0.1]],
  slicerA: [[BENCH[0], 1.15, BENCH[2]], [0.75, 0.38, 0.22]],
  slicerB: [[TABLE[0], 1.15, TABLE[2]], [0.75, 0.38, 0.22]],
  banner: [[0, 5.55, 4.4], [2.0, 1.0, 0.1]],
  loafA: [[BENCH[0] + 0.3, 1.3, BENCH[2]], [0.45, 0.2, 0.15]],
  loafB: [[TABLE[0] + 0.3, 1.3, TABLE[2]], [0.45, 0.2, 0.15]],
  door: [[0, 1.4, 4.2], [1.2, 1.3, 0.1]],
  placardW: [[AX - 0.15, 1.42, 5.75], [0.55, 0.28, 0.05]],
};
export const TAKES: Take[] = [
  {name: 'hook', why: 'close on the sliced loaf, pull back as the cop plants BANNED on "banned"', keys: [
    K(R.hook, 'prop:loaf', 'MCU', -10, 10, 40, {push: 1.04}),
    K(T('hook', 'government'), ['cop', 'woman', 'prop:loaf'], 'FS', -12, 6, 44, {move: 'pullpush', lead: 0.25, dur: 0.9})]},
  {name: 'jeweler', why: 'cut (time change): the inventor, crane up to JEWELER on "jeweler"', keys: [
    K(R.jeweler, 'magee', 'MS', 12, 4, 40),
    K(T('jeweler', 'jeweler'), ['magee', 'prop:jsign'], 'FS', 12, -4, 48, {move: 'pullpush', lead: 0.25, dur: 0.7, push: 1.03})]},
  {name: 'machine', why: 'SOLD in the window, pan to the bench on "machine", push in as the loaf comes out sliced', keys: [
    K(R.machine, ['magee', 'prop:jsign'], 'FS', 12, 2, 48),
    K(T('machine', 'machine'), ['magee', 'prop:slicerA'], 'MS', 10, 8, 40, {move: 'pan', lead: 0.2, dur: 0.8}),
    K(T('machine', 'sliced'), 'prop:loafA', 'MCU', 8, 16, 42, {move: 'pullpush', lead: 0.2, dur: 0.7, push: 1.04})]},
  {name: 'fire', why: 'the flames burst on "fire", push in on his face on "blueprints"', keys: [
    K(R.fire, ['magee', 'prop:slicerA'], 'MS', 10, 8, 40, {push: 1.03}),
    K(T('fire', 'blueprints') - 0.1, 'magee', 'MCU', 18, 3, 40, {move: 'pullpush', lead: 0.2, dur: 0.6, push: 1.05})]},
  {name: 'stale', why: 'cut to the bakery: the bakers laugh on "stale"', keys: [
    K(R.stale, ['baker', 'oldman', 'magee'], 'FS', -14, 5, 40, {push: 1.04}),
    K(T('stale', 'stale') - 0.1, ['baker', 'oldman'], 'MS', -14, 3, 40, {move: 'pullpush', lead: 0.2, dur: 0.6, push: 1.05})]},
  {name: 'yes', why: 'cut inside (1928): the baker and the slicer, push in on the loaf coming out sliced', keys: [
    K(R.yes, 'prop:slicerB', 'MS', -12, 8, 58, {push: 1.03}),
    K(T('yes', 'missouri'), 'prop:loafB', 'MCU', -12, 18, 46, {move: 'pullpush', lead: 0.2, dur: 0.8, push: 1.04})]},
  {name: 'boom', why: 'out front: shoppers pour in; crane up to the banner on "more"', keys: [
    K(R.boom, ['rancher', 'prop:door'], 'FS', -10, 8, 50, {push: 1.04}),
    K(T('boom', 'more') - 0.2, ['prop:door', 'prop:banner'], 'FS', -6, -2, 50, {move: 'pullpush', lead: 0.25, dur: 0.8})]},
  {name: 'war', why: 'cut (1943): the cop and the sign, push in on the sign on "wax"', keys: [
    K(R.war, ['cop', 'baker'], 'FS', -10, 5, 40, {push: 1.04}),
    K(T('war', 'wax') - 0.15, ['prop:placardW', 'baker'], 'MS', -8, 4, 40, {move: 'pullpush', lead: 0.2, dur: 0.6, push: 1.04})]},
  {name: 'letter', why: 'the furious family, then push in on her letter on "wrote"', keys: [
    K(R.letter, ['kid', 'woman', 'youngman'], 'FS', -10, 5, 40, {push: 1.04}),
    K(T('letter', 'wrote') - 0.1, 'woman', 'MCU', -6, 3, 40, {move: 'pullpush', lead: 0.2, dur: 0.7, push: 1.05})]},
  {name: 'end', why: 'the sign comes down on "lifted", push in on the inventor for the last line', keys: [
    K(R.end, ['cop', 'baker', 'magee'], 'FS', -10, 5, 44, {push: 1.04}),
    K(T('end', 'today') - 0.1, ['magee', 'prop:loaf'], 'MS', -6, 4, 40, {move: 'pullpush', lead: 0.2, dur: 0.7, push: 1.05})]},
];
export const KICKS: Kick[] = [];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
