// Trenton camera: one continuous take per beat; moves land on the narration word (03_CAMERA_GRAMMAR).
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
import {FIRE, TABLE, TOWN_X, FRAME, FRAME_H, FRAME_Y, RZ, boatA} from './stage';
const sg = (x: number, z: number, s = 1.1): [[number, number, number], [number, number, number]] => [[x, 1.42 * s, z], [0.62 * s, 0.32 * s, 0.05]];
export const PROPS: Props = {
  fire: [[FIRE[0], 0.6, FIRE[2]], [0.7, 0.6, 0.6]],
  decSign: sg(-1.5, 5.1, 1.15),
  enlistSign: sg(4.8, 5.0),
  table: [[TABLE[0], 0.75, TABLE[2]], [0.7, 0.3, 0.45]],
  map: [[TABLE[0], 0.74, TABLE[2]], [0.6, 0.05, 0.42]],
  surpriseSign: sg(TABLE[0] - 1.45, TABLE[2] + 0.55),
  stormSign: sg(boatA(0)[0] + 4.6, RZ + 0.9),
  fleet: [[-3.6, 0.8, -3.8], [4.4, 0.9, 2.2]],
  menSign: sg(2.4, RZ + 0.95, 1.15),
  lateSigns: [[-4.05, 1.55, 3.65], [1.2, 0.4, 0.3]],
  marchSign: sg(21.8, 6.5, 1.15),
  hessSign: sg(TOWN_X + 3.9, 5.9, 1.15),
  tavern: [[TOWN_X, 0.75, 5.75], [1.0, 0.25, 0.4]],
  mythSign: sg(TOWN_X + 2.4, 6.2, 1.2),
  street: [[TOWN_X, 1.0, 5.6], [3.2, 1.0, 0.8]],
  row: [[TOWN_X + 0.0, 1.0, 5.2], [2.6, 1.0, 0.4]],
  capSign: sg(TOWN_X, 6.7, 1.15),
  costSign: sg(TOWN_X + 2.0, 6.3),
  crowd: [[TOWN_X, 1.0, 5.4], [2.6, 1.0, 0.4]],
  winSign: sg(TOWN_X - 3.5, 6.2, 1.15),
  frame: [[FRAME[0], FRAME_Y + FRAME_H / 2, FRAME[2]], [3.6, FRAME_H / 2 + 0.4, 0.2]],
  paintSign: sg(FRAME[0] + 2.4, FRAME[2] + 3.4, 1.3),
  flag: [[FRAME[0] - 1.3, 2.8, FRAME[2] - 3.4], [0.7, 0.45, 0.1]],
  nightSign: sg(FRAME[0] - 1.9, FRAME[2] + 1.9),
  flagSign: sg(FRAME[0] + 3.0, FRAME[2] + 1.9, 1.05),
};
export const TAKES: Take[] = [
  {name: 'hook', why: 'Christmas night at the ferry: the fire, the men, Washington looking across the river; push in as he turns to us on "losing"', keys: [
    K(R.hook, ['washington', 'prop:fire'], 'FS', 8, 9, 52, {push: 1.04}),
    K(T('hook', 'losing') - 0.3, ['washington'], 'MS', 6, 6, 50, {move: 'dolly', lead: 0.2, dur: 0.7})]},
  {name: 'army', why: 'the men shiver by the fire; pan with the one who walks home on "home" to the ENLISTMENTS card', keys: [
    K(R.army, ['soldier', 'rower', 'prop:fire'], 'FS', -8, 8, 56),
    K(T('army', 'home') + 0.3, ['soldier2', 'prop:enlistSign', 'prop:fire'], 'FS', -4, 8, 58, {move: 'dolly', lead: 0.2, dur: 1.2})]},
  {name: 'plan', why: 'Washington at the field table; tilt down onto the map on "cross", back up to him on "attack"', keys: [
    K(R.plan, ['washington', 'soldier', 'prop:table'], 'MS', 12, 12, 54),
    K(T('plan', 'cross') - 0.2, ['prop:map'], 'MS', 6, 40, 50, {move: 'dolly', lead: 0.2, dur: 0.7}),
    K(T('plan', 'attack') - 0.2, ['washington', 'prop:surpriseSign'], 'MS', 16, 8, 54, {move: 'dolly', lead: 0.2, dur: 0.6})]},
  {name: 'storm', why: 'low on the bank in the storm: the boat with Washington in the bow pushes through the ice', keys: [
    K(R.storm, ['washington', 'rower', 'prop:stormSign'], 'FS', 12, 5, 60, {push: 1.04})]},
  {name: 'boats', why: 'close on a Marblehead rower, then wide on the ferry: boats going both ways, a cannon, a horse', keys: [
    K(R.boats, ['rower', 'washington'], 'MS', 20, 6, 52),
    K(T('boats', 'back') - 0.2, ['prop:fleet'], 'FS', 6, 20, 56, {move: 'dolly', lead: 0.2, dur: 1.2}),
    K(T('boats', 'twenty-four') - 0.2, ['prop:fleet', 'prop:menSign'], 'FS', 10, 18, 56, {move: 'dolly', lead: 0.2, dur: 0.8})]},
  {name: 'late', why: 'the last boat at the bank under a lantern; the two cards: midnight planned, 3 a.m. done', keys: [
    K(R.late, ['washington', 'soldier', 'prop:lateSigns'], 'FS', 10, 8, 58, {push: 1.03})]},
  {name: 'march', why: 'the column marches through the snow before dawn; the camera tracks beside it', keys: [
    K(R.march, ['washington', 'soldier'], 'FS', -6, 6, 58)]},
  {name: 'hessians', why: 'Trenton at first light: Hessian grenadiers and their colonel; dolly to the HESSIANS card', keys: [
    K(R.hessians, ['rall', 'hessian', 'prop:hessSign'], 'FS', 4, 8, 56),
    K(T('hessians', 'hired') - 0.2, ['rall', 'prop:hessSign'], 'MS', 12, 6, 52, {move: 'dolly', lead: 0.2, dur: 0.7})]},
  {name: 'myth', why: 'the legend: toasting Hessians; on "myth" the mugs vanish and they stand to attention by the A MYTH card', keys: [
    K(R.myth, ['rall', 'hessian', 'prop:tavern'], 'MS', 8, 10, 54),
    K(T('myth', 'myth') - 0.25, ['rall', 'prop:mythSign'], 'MS', 14, 6, 54, {move: 'dolly', lead: 0.2, dur: 0.6})]},
  {name: 'attack', why: 'wide on the street: Americans charge in from both ends, the Hessians spin round', keys: [
    K(R.attack, ['prop:street'], 'FS', 0, 9, 56)]},
  {name: 'captured', why: 'a row of Hessians with hands up; the NEARLY 900 card', keys: [
    K(R.captured, ['prop:row', 'prop:capSign'], 'FS', 0, 9, 58, {push: 1.03})]},
  {name: 'cost', why: 'quiet close two-shot in the falling snow; widen to the card on "froze"', keys: [
    K(R.cost, ['washington', 'soldier'], 'MS', 8, 8, 50, {push: 1.04}),
    K(T('cost', 'froze') - 0.25, ['washington', 'soldier', 'prop:costSign'], 'FS', 10, 8, 54, {move: 'dolly', lead: 0.2, dur: 0.7})]},
  {name: 'saved', why: 'the men cheer around Washington; the VICTORY card', keys: [
    K(R.saved, ['washington', 'prop:crowd', 'prop:winSign'], 'FS', 2, 10, 58, {push: 1.04})]},
  {name: 'painting', why: 'daylight: the gilded frame holds the famous pose; widen to the PAINTED 1851 card', keys: [
    K(R.painting, ['prop:frame'], 'WS', 0, 4, 62, {push: 1.02}),
    K(T('painting', 'seventy-five') - 0.25, ['prop:frame', 'prop:paintSign'], 'WS', 6, 6, 62, {move: 'dolly', lead: 0.2, dur: 0.8})]},
  {name: 'flag', why: 'inside the frame: Washington and the flag; the two cards: night, not day; this flag came later', keys: [
    K(R.flag, ['washington', 'prop:flag', 'prop:flagSign'], 'FS', -6, 4, 54),
    K(T('flag', 'flag') - 0.2, ['washington', 'prop:flag', 'prop:flagSign'], 'FS', 10, 4, 54, {move: 'dolly', lead: 0.2, dur: 0.6})]},
];
export const KICKS: Kick[] = [{t: T('storm', 'storm'), a: 1.0, z: 0.003}, {t: T('myth', 'myth'), a: 1.0, z: 0.003}, {t: T('attack', 'charged'), a: 1.2, z: 0.004}];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
