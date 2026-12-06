// No-parachute camera: one continuous take per beat; the engine solves the framing from subjects.
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
export const PROPS: Props = {
  bomber: [[0, 0.5, 0], [11.5, 2.2, 15]],
  tailgun: [[-10.8, 1.1, 0], [1.6, 1.2, 1.4]],
  wing: [[1.5, 0.2, 4.5], [3.5, 1.2, 3]],
  pack: [[-0.6, 0.5, -0.35], [0.45, 0.35, 0.3]],
  packF: [[-3.4, 0.4, -2.6], [0.5, 0.4, 0.4]],
  tree: [[2.4, 3.0, -2.2], [2.4, 3.6, 2.4]],
  cert: [[0.2, 1.6, 0.95], [0.42, 0.52, 0.05]],
};
export const TAKES: Take[] = [
  {name: 'hook', why: 'falling through the night clouds, the burning bomber above him', keys: [
    K(R.hook, 'alkemade', 'MS', 15, -10, 44, {push: 1.08})]},
  {name: 'intro', why: 'the bomber over the clouds, then travel to the tail turret on "tail gunner"', keys: [
    K(R.intro, 'prop:tailgun', 'WS', 140, 14, 46, {push: 1.04}),
    K(T('intro', 'tail'), ['alkemade', 'prop:tailgun'], 'MS', 50, 6, 40, {move: 'arc', lead: 0.3, dur: 1.1, push: 1.05})]},
  {name: 'hit', why: 'the hit: the wing on fire, back to him', keys: [
    K(R.hit, 'prop:wing', 'MS', 20, 14, 44, {push: 1.08})]},
  {name: 'chute', why: 'inside: the parachute pack burning', keys: [
    K(R.chute, ['alkemade', 'prop:pack'], 'MS', 10, 8, 52, {push: 1.06})]},
  {name: 'jump', why: 'the choice at the tail, then he drops away', keys: [
    K(R.jump, ['alkemade', 'prop:tailgun'], 'MS', 60, 4, 40, {push: 1.05}),
    K(T('jump', 'jumped'), 'prop:tailgun', 'FS', 70, -12, 44, {move: 'pullpush', lead: 0.2, dur: 0.7})]},
  {name: 'fall', why: 'falling, the clouds racing up', keys: [
    K(R.fall, 'alkemade', 'MS', -15, -12, 46, {push: 1.08})]},
  {name: 'woke', why: 'night forest: he wakes in the snow under the stars', keys: [
    K(R.woke, 'alkemade', 'FS', 15, 22, 44, {push: 1.06})]},
  {name: 'hurt', why: 'closer: hurt but alive', keys: [
    K(R.hurt, 'alkemade', 'MS', -10, 8, 40, {push: 1.05})]},
  {name: 'q', why: 'the question: push on his face', keys: [
    K(R.q, 'alkemade', 'MCU', 5, 4, 36, {push: 1.1})]},
  {name: 'trees', why: 'the answer: down through the pine into the snow', keys: [
    K(R.trees, ['alkemade', 'prop:tree'], 'FS', 10, 6, 50, {push: 1.03})]},
  {name: 'gestapo', why: 'day: the officers don\'t believe him', keys: [
    K(R.gestapo, ['alkemade', 'officer1', 'officer2'], 'MS', 10, 6, 42, {push: 1.05})]},
  {name: 'found', why: 'the burned parachute in the wreck', keys: [
    K(R.found, ['alkemade', 'prop:packF'], 'FS', 12, 10, 44, {push: 1.05})]},
  {name: 'end', why: 'the certificate', keys: [
    K(R.end, ['alkemade', 'prop:cert'], 'MS', 6, 4, 40, {push: 1.06})]},
];
export const KICKS: Kick[] = [];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [{t: T('hit', 'hit'), a: 0.6}];
