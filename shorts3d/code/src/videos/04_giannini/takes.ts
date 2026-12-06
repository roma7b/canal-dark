// Giannini camera: one continuous take per beat; moves land on the narration word (03_CAMERA_GRAMMAR).
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
import {WX, WZ, FB, HZ, VAULT} from './stage';
export const PROPS: Props = {
  bed: [[WX, 1.15, WZ], [0.9, 0.3, 0.45]],
  wagonAll: [[WX + 1.3, 1.1, WZ], [2.6, 1.0, 0.6]],
  wagonGo: [[WX + 5.9, 1.1, WZ], [2.6, 1.0, 0.6]],
  bisign: [[0, 3.7, 4.3], [1.8, 0.45, 0.1]],
  bifront: [[0, 2.3, 4.3], [2.4, 2.1, 0.2]],
  street: [[6.8, 1.1, 6.6], [2.4, 1.1, 0.8]],
  roofs: [[6.85, 8.2, 4.35], [2.3, 1.6, 0.2]],
  closedSign: [[FB, 1.42, 6.05], [0.55, 0.28, 0.05]],
  vault: [[VAULT[0], VAULT[1], VAULT[2] + 0.1], [0.95, 0.95, 0.2]],
  desk: [[0, 0.95, HZ], [0.9, 0.5, 0.3]],
  scaffold: [[6.85, 2.2, 5.8], [2.4, 2.2, 0.4]],
  tower: [[0, 17.5, -2], [2.5, 2.0, 1]],
  estate: [[-1.55, 1.42, 5.75], [0.55, 0.28, 0.05]],
  bag: [[2.15, 0.45, 6.5], [0.42, 0.45, 0.36]],
};
export const TAKES: Take[] = [
  {name: 'hook', why: 'close on the gold in the wagon; pull out to the banker as the orange crates cover it', keys: [
    K(R.hook, 'prop:bed', 'MCU', 6, 24, 40, {push: 1.04}),
    K(T('hook', 'crates') - 0.2, ['banker', 'prop:bed'], 'MS', 4, 12, 44, {move: 'pullpush', lead: 0.2, dur: 0.8})]},
  {name: 'quake', why: 'the street shakes on "earthquake"; people run; tilt up to the burning roofs on "burning"', keys: [
    K(R.quake, 'prop:street', 'FS', -8, 6, 50),
    K(T('quake', 'burning') - 0.25, ['prop:roofs'], 'FS', -8, -10, 60, {move: 'pullpush', lead: 0.2, dur: 0.9})]},
  {name: 'giannini', why: 'cut: Giannini and his customers; crane up to BANK OF ITALY on "bank"', keys: [
    K(R.giannini, ['banker', 'man'], 'MS', -8, 4, 40, {push: 1.03}),
    K(T('giannini', 'bank') - 0.1, ['banker', 'prop:bisign'], 'FS', -8, -4, 62, {move: 'pullpush', lead: 0.2, dur: 0.7})]},
  {name: 'wagon', why: 'the sacks pile up, push in as the crates cover them, pan with the wagon as it drives off', keys: [
    K(R.wagon, ['banker', 'prop:bed'], 'MS', 4, 12, 44),
    K(T('wagon', 'covered') - 0.15, 'prop:bed', 'MCU', 6, 22, 40, {move: 'pullpush', lead: 0.2, dur: 0.7}),
    K(T('wagon', 'oranges') + 0.35, 'prop:wagonAll', 'FS', -4, 6, 64, {move: 'pullpush', lead: 0.2, dur: 0.7}),
    K(T('wagon', 'town') + 0.35, 'prop:wagonGo', 'FS', -4, 6, 64, {move: 'pan', lead: 0.6, dur: 1.3})]},
  {name: 'fire', why: 'the bank catches on "fire"; push in as its sign comes down on "down"', keys: [
    K(R.fire, 'prop:bifront', 'FS', -8, 4, 52, {push: 1.04}),
    K(T('fire', 'down') - 0.15, 'prop:bisign', 'MS', -6, 2, 46, {move: 'pullpush', lead: 0.15, dur: 0.5})]},
  {name: 'closed', why: 'cut to the big bank: CLOSED, two bankers with arms crossed', keys: [
    K(R.closed, ['goldman', 'preacher', 'prop:closedSign'], 'FS', -6, 5, 44, {push: 1.05})]},
  {name: 'vault', why: 'inside: the glowing vault; push in on the banker as he jumps on "hot"', keys: [
    K(R.vault, ['goldman', 'prop:vault'], 'MS', -10, 6, 64, {push: 1.03}),
    K(T('vault', 'hot') - 0.1, 'goldman', 'MCU', -12, 4, 52, {move: 'pullpush', lead: 0.15, dur: 0.5, push: 1.04})]},
  {name: 'plank', why: 'the wharf: the plank lands on the barrels; push in on the handshake', keys: [
    K(R.plank, ['banker', 'prop:desk'], 'FS', -10, 8, 46, {push: 1.03}),
    K(T('plank', 'handshake') - 0.2, ['banker', 'man'], 'MS', -10, 5, 42, {move: 'pullpush', lead: 0.2, dur: 0.8, push: 1.04})]},
  {name: 'rebuild', why: 'scaffolds go up, the soot comes off; push in on the OPEN sign on "shops"', keys: [
    K(R.rebuild, ['man', 'mechanic', 'prop:scaffold'], 'FS', -8, 6, 50, {push: 1.04}),
    K(T('rebuild', 'shops') - 0.1, ['woman', 'man'], 'MS', -8, 4, 44, {move: 'pullpush', lead: 0.2, dur: 0.6})]},
  {name: 'america', why: 'the little bank, then pull back and look up as the giant bank rises on "became"', keys: [
    K(R.america, ['banker', 'kid'], 'MS', 4, 4, 44),
    K(T('america', 'became') - 0.1, ['banker', 'prop:tower'], 'FS', 4, -16, 66, {move: 'pullpush', lead: 0.2, dur: 1.0})]},
  {name: 'end', why: 'the estate sign, the offered bag; push in on him for the last line', keys: [
    K(R.end, ['banker', 'goldman', 'prop:estate'], 'FS', -8, 4, 46, {push: 1.04}),
    K(T('end', 'never') - 0.15, 'banker', 'MCU', -6, 3, 40, {move: 'pullpush', lead: 0.2, dur: 0.7, push: 1.05})]},
];
// the earthquake: a run of decaying kicks through "earthquake ... San Francisco"
export const KICKS: Kick[] = Array.from({length: 9}, (_, i) => ({t: T('quake', 'earthquake') + i * 0.11, a: 2.2 * (1 - i / 10), z: 0.006}));
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
