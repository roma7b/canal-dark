// Yes, Virginia camera: one continuous take per beat; keys name a subject + size + angle, the engine solves the framing.
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
import {OX, SX} from './stage';
export const PROPS: Props = {
  cal: [[OX + 1.25, 2.0, -1.98], [0.28, 0.32, 0.05]],
  war: [[OX - 0.2, 2.1, -1.98], [0.36, 0.28, 0.05]],
  deskL: [[OX + 0.25, 0.9, -0.35], [0.3, 0.15, 0.25]],
  yes: [[OX + 0.1, 1.45, 0.35], [0.33, 0.45, 0.05]],
  unsigned: [[12.0, 1.55, 6.6], [0.36, 0.36, 0.05]],
  sun: [[12.0, 5.0, 4.12], [2.4, 0.6, 0.1]],
  board: [[SX + 0.4, 1.75, -1.94], [1.2, 0.7, 0.05]],
};
export const TAKES: Take[] = [
  {name: 'hook', why: 'the old editor at his desk, push in; the calendar pops on "September"', keys: [
    K(R.hook, ['church', 'prop:war'], 'MS', 12, 6, 46, {push: 1.06}),
    K(T('hook', 'september') - 0.2, ['church', 'prop:cal'], 'MS', -10, 6, 46, {move: 'arc', lead: 0.25, dur: 0.8, push: 1.04})]},
  {name: 'home', why: 'home: the girl asks her father', keys: [
    K(R.home, ['virginia', 'philip'], 'FS', 10, 10, 44, {push: 1.04}),
    K(T('home', 'asked'), 'virginia', 'MS', 20, 8, 40, {move: 'arc', lead: 0.25, dur: 0.9, push: 1.05})]},
  {name: 'write', why: 'father points: write to The Sun; she writes', keys: [
    K(R.write, ['virginia', 'philip'], 'MS', -10, 10, 42, {push: 1.04}),
    K(T('write', 'if'), 'philip', 'MS', -20, 4, 40, {move: 'arc', lead: 0.25, dur: 0.8, push: 1.06})]},
  {name: 'desk', why: 'the letter flies onto the editor\'s desk; the Civil War picture', keys: [
    K(R.desk, ['church', 'prop:deskL'], 'MS', 14, 12, 46, {push: 1.04}),
    K(T('desk', 'civil') - 0.3, ['church', 'prop:war'], 'MS', 4, 6, 44, {move: 'pullpush', lead: 0.2, dur: 0.7, push: 1.04})]},
  {name: 'q', why: 'the question: push in on him', keys: [
    K(R.q, 'church', 'MCU', 8, 4, 36, {push: 1.1})]},
  {name: 'reply', why: 'the page: YES, VIRGINIA', keys: [
    K(R.reply, 'prop:yes', 'MS', 0, 2, 34, {push: 1.04})]},
  {name: 'street', why: 'the street reads it; THE SUN behind them', keys: [
    K(R.street, ['grandma', 'paperboy', 'woman'], 'MS', -14, 10, 46, {push: 1.05})]},
  {name: 'unsigned', why: 'the page without a name, then the editor walks by unknown', keys: [
    K(R.unsigned, 'prop:unsigned', 'MS', 0, 2, 36, {push: 1.04}),
    K(T('unsigned', 'nobody'), 'church', 'MS', -10, 6, 42, {move: 'pullpush', lead: 0.2, dur: 0.6})]},
  {name: 'teacher', why: 'Virginia grown up, the letters keep coming', keys: [
    K(R.teacher, ['teacher', 'prop:board'], 'MS', 8, 8, 46, {push: 1.05})]},
  {name: 'end', why: 'the street with papers flying, pull back', keys: [
    K(R.end, ['paperboy', 'kid', 'grandma', 'woman'], 'MS', -14, 12, 46),
    K(R.end + 2.5, ['paperboy', 'grandma', 'woman', 'prop:sun'], 'FS', 0, 28, 48, {move: 'pullpush', lead: 0.2, dur: 1.2})]},
];
export const KICKS: Kick[] = [];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
