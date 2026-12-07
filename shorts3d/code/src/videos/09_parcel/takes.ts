// Parcel post camera: one continuous take per beat; moves land on the narration word (03_CAMERA_GRAMMAR).
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
import {PO, SCALE, DESK, RAIL_Z, FLOOR, CAR_STOP, carX} from './stage';
import {SHOT_START} from './timeline';
const carAt = (shot: 'train' | 'clerk', dt = 0) => carX((shot === 'clerk' ? SHOT_START.clerk - SHOT_START.train : 0) + dt * 30);
export const PROPS: Props = {
  poDoor: [[0, 1.6, PO.z], [1.6, 1.6, 0.2]],
  scale: [[SCALE[0] + 0.2, 0.8, SCALE[2]], [0.5, 0.8, 0.4]],
  usa: [[-1.7, 1.55, 7.6], [0.62, 0.32, 0.05]],
  pile: [[2.3, 0.45, 6.95], [0.7, 0.45, 0.35]],
  parcelSign: [[0.75, 1.55, 7.95], [0.62, 0.32, 0.05]],
  basket: [[-1.75, 0.9, 7.3], [0.4, 0.4, 0.3]],
  mileSign: [[5.85, 1.5, 7.75], [0.6, 0.3, 0.05]],
  cards: [[4.0, 1.5, 7.75], [2.3, 0.4, 0.1]],
  carStart: [[carAt('train', 0.6), FLOOR + 1.0, RAIL_Z + 1.15], [2.4, 1.2, 0.1]],
  door: [[carAt('train', 4.6), FLOOR + 1.0, RAIL_Z + 1.15], [1.0, 1.0, 0.1]],
  doorClerk: [[carAt('clerk', 0.8), FLOOR + 1.0, RAIL_Z + 1.15], [1.0, 1.0, 0.1]],
  desk: [[DESK[0] + 0.6, 1.0, DESK[2]], [1.4, 1.0, 0.5]],
  noSign: [[DESK[0] + 1.55, 1.75, DESK[2] + 0.75], [0.7, 0.36, 0.05]],
  walk: [[-2.6, 1.0, 8.0], [1.0, 1.0, 0.4]],
  vaSign: [[4.1, 1.6, 7.75], [0.65, 0.34, 0.05]],
  row: [[0.3, 1.0, 7.5], [2.1, 1.0, 0.3]],
  stopDoor: [[CAR_STOP, FLOOR + 0.6, RAIL_Z + 1.2], [1.4, 1.0, 0.2]],
};
export const TAKES: Take[] = [
  {name: 'hook', why: 'the post office: mom, the clerk and a boy on the scale; push in on the stamp landing on his coat on "stamps"', keys: [
    K(R.hook, ['woman', 'banker', 'prop:scale', 'prop:poDoor'], 'FS', 12, 8, 62, {push: 1.03}),
    K(T('hook', 'stamps') - 0.25, ['kid', 'banker'], 'MS', 18, 6, 52, {move: 'dolly', lead: 0.2, dur: 0.6})]},
  {name: 'launch', why: 'the carrier wheels the parcels out of the door toward us; the pile grows on "packages"', keys: [
    K(R.launch, ['cop', 'banker', 'prop:poDoor'], 'FS', -10, 8, 58),
    K(T('launch', 'packages') - 0.25, ['cop', 'prop:pile', 'prop:parcelSign'], 'FS', 10, 10, 56, {move: 'dolly', lead: 0.2, dur: 0.8})]},
  {name: 'baby', why: 'mom hands the baby basket to the carrier; pan with him down the street to Grandma on "grandma"', keys: [
    K(R.baby, ['woman', 'man', 'cop', 'prop:basket'], 'FS', 8, 8, 62),
    K(T('baby', 'grandma') - 0.3, ['grandma', 'prop:mileSign'], 'FS', 10, 8, 60, {move: 'pan', lead: 0.2, dur: 0.6})]},
  {name: 'postage', why: 'Grandma takes the basket; widen to the two cards: postage, insurance', keys: [
    K(R.postage, ['cop', 'grandma'], 'MS', 5, 6, 54),
    K(T('postage', 'insured') - 0.3, ['cop', 'grandma', 'prop:cards'], 'FS', 0, 8, 60, {move: 'dolly', lead: 0.2, dur: 0.8})]},
  {name: 'train', why: 'the mail car rolls down the street; dolly in on the girl at the open door as the stamps land on her coat', keys: [
    K(R.train, ['prop:carStart'], 'FS', 14, 8, 68),
    K(T('train', 'girl') + 0.1, ['girl', 'oldman', 'prop:door'], 'MS', 10, 4, 56, {move: 'dolly', lead: 0.2, dur: 1.0})]},
  {name: 'clerk', why: 'the clerk beside her winks at us on "relative"', keys: [
    K(R.clerk, ['oldman', 'girl'], 'MS', 18, 4, 50, {push: 1.04})]},
  {name: 'ban', why: 'the Postmaster General at his desk points at us; the NO PEOPLE card on "banned"', keys: [
    K(R.ban, ['goldman', 'prop:desk'], 'MS', 10, 6, 56),
    K(T('ban', 'banned') - 0.2, ['goldman', 'prop:noSign'], 'MS', 15, 6, 56, {move: 'dolly', lead: 0.2, dur: 0.6})]},
  {name: 'florida', why: 'a carrier walks a girl with a stamp past the fuming Postmaster General; pan to the 720 MILES card', keys: [
    K(R.florida, ['goldman', 'prop:noSign', 'prop:walk'], 'FS', 20, 8, 58),
    K(T('florida', 'seven') - 0.3, ['cop', 'girl', 'prop:vaSign'], 'FS', 15, 8, 60, {move: 'pan', lead: 0.2, dur: 1.0})]},
  {name: 'few', why: 'seven kids in a row, their stamps popping in turn', keys: [
    K(R.few, ['prop:row'], 'FS', 5, 10, 58, {push: 1.03})]},
  {name: 'rode', why: 'the stopped mail car: the carrier and the girl sit in the open door and wave', keys: [
    K(R.rode, ['prop:stopDoor'], 'FS', 8, 6, 58, {push: 1.04})]},
];
export const KICKS: Kick[] = [{t: T('hook', 'stamps'), a: 1.0, z: 0.003}, {t: T('ban', 'banned'), a: 1.2, z: 0.004}];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
