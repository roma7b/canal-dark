// Chicago camera: one continuous take per beat; moves land on the narration word (03_CAMERA_GRAMMAR).
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
import {HOTEL, BLOCK, HX, BX, SHOPS, PIPE_Z, GUEST_WIN} from './stage';
export const PROPS: Props = {
  hotel: [[HX, 6.6, HOTEL.z], [3.9, 6.6, 0.2]],
  hotelLow: [[HX, 2.7, HOTEL.z + 0.4], [3.9, 2.7, 0.6]],
  hookBox: [[GUEST_WIN[0] - 0.6, 3.0, HOTEL.z + 0.4], [2.6, 3.0, 0.6]],
  guestWin: [[GUEST_WIN[0], 1.3 + GUEST_WIN[1] + 0.5, HOTEL.z], [1.3, 1.3, 0.1]],
  bankS: [[3.0, 0.8, 10.0], [3.0, 0.8, 1.2]],
  openBox: [[SHOPS[1] + 0.1, 1.9, 8.1], [1.4, 1.9, 1.0]],
  menSign: [[10.7, 1.1, 8.5], [0.8, 1.1, 0.2]],
  fireBox: [[HX + 1.2, 9.6, HOTEL.z], [4.4, 8.0, 0.2]],
  block: [[BX, 5.0, BLOCK.z], [4.05, 5.0, 0.2]],
  blockLow: [[BX, 1.5, BLOCK.z + 0.5], [4.05, 1.5, 0.5]],
  pipes: [[0.5, 0.45, PIPE_Z], [5.5, 0.45, 0.5]],
  bank: [[1.0, 0.8, 12.5], [6, 0.8, 2]],
  puddle: [[5.6, 0.4, 10.6], [1.0, 0.4, 0.6]],
  door1: [[SHOPS[0] + 0.85, 1.6, BLOCK.z], [0.6, 1.2, 0.05]],
  chol: [[6.2, 1.55, 8.9], [0.62, 0.32, 0.05]],
  stairs: [[SHOPS[1] + 0.35, 0.8, 8.3], [0.6, 0.8, 0.9]],
  nineSign: [[12.9, 1.55, 9.3], [0.62, 0.32, 0.05]],
  rollEnd: [[1.2, 1.0, 13.9], [0.4, 1.0, 0.4]],
  houseMid: [[-3.6, 1.8, 12.8], [1.9, 1.8, 1.4]],
  fireSign: [[3.4, 1.65, 10.6], [0.66, 0.34, 0.05]],
};
export const TAKES: Take[] = [
  {name: 'hook', why: 'the hotel creeping up on its screws, the crew cranking below; push up to the guest waving from her window on "people"', keys: [
    K(R.hook, ['prop:hookBox'], 'FS', 18, 4, 66, {push: 1.04}),
    K(T('hook', 'people') - 0.3, 'prop:guestWin', 'FS', 8, 2, 50, {move: 'dolly', lead: 0.2, dur: 0.8})]},
  {name: 'mud', why: 'a man stuck to the knees in the mud street; pan to the stinking puddle on "sewage"', keys: [
    K(R.mud, ['man', 'woman'], 'FS', 20, 14, 60),
    K(T('mud', 'sewage') - 0.2, ['shopper2', 'prop:puddle'], 'FS', -15, 14, 58, {move: 'pan', lead: 0.2, dur: 0.7})]},
  {name: 'cholera', why: 'the black bow on the shop door, a widow and the preacher; the toll card on "fourteen"', keys: [
    K(R.cholera, ['grandma', 'preacher', 'prop:door1'], 'FS', 10, 6, 56),
    K(T('cholera', 'fourteen') - 0.2, ['preacher', 'prop:chol'], 'MS', -10, 6, 54, {move: 'dolly', lead: 0.2, dur: 0.7})]},
  {name: 'sewer', why: 'pipes on the old street, a barrow of dirt; the bank rises over them on "buried"', keys: [
    K(R.sewer, ['man', 'mechanic'], 'FS', 20, 18, 66),
    K(T('sewer', 'buried') - 0.3, ['rancher', 'mechanic', 'prop:bankS'], 'FS', 30, 22, 64, {move: 'dolly', lead: 0.2, dur: 0.9})]},
  {name: 'below', why: 'side view: the new street at head height, the shopkeeper down at her sunken door', keys: [
    K(R.below, ['baker', 'youngman'], 'FS', 95, 4, 64, {push: 1.04})]},
  {name: 'hotel', why: 'Pullman on the new street directs; the whole hotel rises; the guest sleeps through it', keys: [
    K(R.hotel, ['goldman', 'prop:hotelLow'], 'FS', -20, 12, 64),
    K(T('hotel', 'tremont') - 0.2, 'prop:hotel', 'FS', 0, -6, 72, {move: 'dolly', lead: 0.2, dur: 0.9}),
    K(T('hotel', 'guests') - 0.2, 'prop:guestWin', 'FS', 6, 2, 50, {move: 'pullpush', lead: 0.2, dur: 0.6})]},
  {name: 'block', why: 'the row of shops with its crew; in on the cranking; out again as the block goes up', keys: [
    K(R.block, ['prop:block', 'goldman'], 'FS', 25, 8, 62),
    K(T('block', 'thousand') - 0.3, ['man', 'mechanic', 'prop:blockLow', 'prop:menSign'], 'FS', 35, 10, 58, {move: 'dolly', lead: 0.2, dur: 0.8}),
    K(T('block', 'block') - 0.3, 'prop:block', 'FS', 10, 6, 62, {move: 'dolly', lead: 0.2, dur: 0.8})]},
  {name: 'open', why: 'up in the air, the shop is open: a customer climbs the steps, the shopkeeper waves', keys: [
    K(R.open, ['prop:openBox', 'woman'], 'FS', -25, 10, 64)]},
  {name: 'roll', why: 'a house rolls by on logs behind a horse; pan to the visitor counting on "visitor"', keys: [
    K(R.roll, ['prop:houseMid', 'mechanic', 'prop:rollEnd'], 'FS', 45, 14, 66),
    K(T('roll', 'visitor') + 0.05, ['magee', 'prop:nineSign'], 'FS', 10, 8, 62, {move: 'pan', lead: 0.2, dur: 0.8})]},
  {name: 'fire', why: '1871: the hotel burning against an orange sky; push in on "burned"', keys: [
    K(R.fire, ['prop:fireBox'], 'FS', 22, -8, 72),
    K(T('fire', 'burned') - 0.2, 'prop:hotel', 'FS', 10, -4, 70, {move: 'dolly', lead: 0.2, dur: 1.0})]},
];
export const KICKS: Kick[] = [{t: T('hook', 'air'), a: 0.8, z: 0.003}, {t: T('block', 'lift'), a: 0.8, z: 0.003}, {t: T('fire', 'fire'), a: 1.2, z: 0.004}];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
