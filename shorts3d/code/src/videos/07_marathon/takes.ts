// Marathon camera: one continuous take per beat; moves land on the narration word (03_CAMERA_GRAMMAR).
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
import {START, FINISH, BARREL, TEST} from './stage';
export const PROPS: Props = {
  startBanner: [[START, 2.2, 11.4], [0.2, 1.2, 2.9]],
  stl: [[START + 3.4, 1.55, 7.6], [0.62, 0.32, 0.05]],
  barrel: [[BARREL[0] + 0.5, 1.0, BARREL[2]], [0.9, 0.8, 0.4]],
  mile9: [[-8.8, 1.5, 13.0], [0.6, 0.3, 0.05]],
  finishBanner: [[FINISH, 2.4, 11.0], [0.2, 1.0, 2.4]],
  ratSign: [[5.0, 1.55, 8.9], [0.62, 0.32, 0.05]],
  timeSign: [[FINISH + 2.6, 1.55, 9.0], [0.6, 0.32, 0.05]],
  testSign: [[TEST[0] - 0.75, 1.85, TEST[2] - 0.45], [0.72, 0.36, 0.05]],
};
const RUN5 = ['youngman', 'man', 'mechanic', 'paperboy', 'magee'];
export const TAKES: Take[] = [
  {name: 'hook', why: 'the start line from in front: the starter, the runners set off toward us; a car buries them in dust on "disaster"', keys: [
    K(R.hook, [...RUN5, 'prop:startBanner'], 'FS', 75, 8, 62, {push: 1.03}),
    K(T('hook', 'louis') - 0.2, [...RUN5, 'prop:stl'], 'FS', 70, 9, 66, {move: 'dolly', lead: 0.2, dur: 0.9})]},
  {name: 'heat', why: 'runners trudge through the dust; pan down the road to the one water barrel on "water"', keys: [
    K(R.heat, ['man', 'mechanic', 'paperboy'], 'FS', 40, 20, 62),
    K(T('heat', 'water') - 0.25, 'prop:barrel', 'FS', -20, 16, 62, {move: 'pan', lead: 0.2, dur: 0.8})]},
  {name: 'thirst', why: 'the man in charge by the barrel, arms crossed, while a runner begs; push in on his grin', keys: [
    K(R.thirst, ['goldman', 'paperboy'], 'MS', 18, 6, 50),
    K(T('thirst', 'thirst') - 0.1, 'goldman', 'MCU', 12, 4, 42, {move: 'pullpush', lead: 0.2, dur: 0.6})]},
  {name: 'dogs', why: 'the runner comes straight at us with three dogs on his heels', keys: [
    K(R.dogs, ['mechanic'], 'WS', -30, 14, 60, {push: 1.04})]},
  {name: 'car', why: 'Lorz stops at the mile 9 marker; the car pulls up; follow him riding off, waving', keys: [
    K(R.car, ['youngman', 'prop:mile9'], 'FS', -15, 14, 62),
    K(T('car', 'car') - 0.2, ['youngman', 'oldman'], 'WS', 40, 10, 62, {move: 'pan', lead: 0.2, dur: 0.8})]},
  {name: 'finish', why: 'Lorz jogs through the finish banner toward us; widen to the crowd cheering on "cheered"', keys: [
    K(R.finish, ['youngman', 'prop:finishBanner'], 'FS', 60, 6, 62),
    K(T('finish', 'cheered') - 0.2, ['youngman', 'woman', 'teacher', 'kid'], 'FS', 22, 18, 64, {move: 'dolly', lead: 0.2, dur: 0.8})]},
  {name: 'joke', why: 'the official points at him; push in on Lorz winking: just a joke', keys: [
    K(R.joke, ['youngman', 'goldman'], 'MS', 10, 4, 62),
    K(T('joke', 'joke') - 0.15, 'youngman', 'MCU', 12, 4, 50, {move: 'pullpush', lead: 0.2, dur: 0.6})]},
  {name: 'hicks', why: 'Hicks staggers on between his trainers; the bottles go up on "poison" and "brandy"', keys: [
    K(R.hicks, ['man', 'rancher', 'cop'], 'FS', 35, 16, 58),
    K(T('hicks', 'rat') - 0.2, ['man', 'rancher', 'prop:ratSign'], 'MS', 10, 6, 56, {move: 'dolly', lead: 0.2, dur: 0.8})]},
  {name: 'slow', why: 'Hicks crosses the line held up by his trainers; the time card on "slowest"', keys: [
    K(R.slow, ['man', 'rancher', 'cop', 'prop:finishBanner'], 'FS', 55, 14, 64),
    K(T('slow', 'slowest') - 0.2, ['man', 'prop:timeSign'], 'MS', 25, 6, 66, {move: 'dolly', lead: 0.2, dur: 0.8})]},
  {name: 'end', why: 'today: the nurse at the drug-test table; Hicks shrugs and winks on "1968"', keys: [
    K(R.end, ['nurse', 'man'], 'MS', 0, 6, 60, {push: 1.03}),
    K(T('end', '1968') - 0.3, ['man', 'nurse', 'prop:testSign'], 'MS', 6, 5, 56, {move: 'dolly', lead: 0.2, dur: 0.7})]},
];
export const KICKS: Kick[] = [{t: T('hook', 'disaster'), a: 1.2, z: 0.004}, {t: T('finish', 'cheered'), a: 0.8, z: 0.003}, {t: T('slow', 'slowest'), a: 0.8, z: 0.003}];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
