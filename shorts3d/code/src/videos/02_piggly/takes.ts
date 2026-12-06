// Piggly Wiggly camera: one continuous take per location; moves land on the narration word (03_CAMERA_GRAMMAR).
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
import {GX, MANSION_Z} from './stage';
export const PROPS: Props = {
  prices: [[-1.13, 0.85, -3.6], [0.05, 0.45, 0.7]],
  sign: [[0, 3.7, 4.24], [1.9, 0.5, 0.1]],
  banner: [[0, 5.55, 4.4], [2.2, 0.8, 0.1]],
  counter: [[-2.4, 0.8, 1.6], [0.9, 0.5, 0.45]],
  placard: [[GX - 0.35, 1.7, 6.75], [0.4, 0.25, 0.05]],
  mansion: [[1.8, 3.2, MANSION_Z + 1], [4.4, 3.2, 2.0]],
  door: [[0, 1.4, 4.2], [1.2, 1.3, 0.1]],
  clerkside: [[-2.8, 0.9, 1.3], [0.4, 0.5, 0.95]],
};
export const TAKES: Take[] = [
  {name: 'hook', why: 'down the aisle: shoppers help themselves, push in on Saunders on "rich"', keys: [
    K(R.hook, ['goldman', 'woman', 'youngwoman'], 'WS', 0, 6, 40, {push: 1.04}),
    K(T('hook', 'and'), 'goldman', 'MS', 8, 3, 40, {move: 'pullpush', lead: 0.25, dur: 0.8, push: 1.06})]},
  {name: 'old', why: 'cut (time change): the counter line, travel to the clerk on "fetched"', keys: [
    K(R.old, ['man', 'shopper'], 'FS', 82, 12, 50, {push: 1.04}),
    K(T('old', 'waited'), ['shopper', 'grandma'], 'MS', 92, 10, 50, {move: 'pan', lead: 0.2, dur: 0.7}),
    K(T('old', 'fetched'), 'prop:clerkside', 'MS', 86, 12, 54, {move: 'pullpush', lead: 0.2, dur: 0.7, push: 1.05})]},
  {name: 'idea', why: 'Saunders presents, pan to a basket, push in on the price cards', keys: [
    K(R.idea, 'goldman', 'MS', -12, 4, 40, {push: 1.04}),
    K(T('idea', 'baskets'), ['woman', 'kid'], 'FS', 0, 6, 40, {move: 'pan', lead: 0.2, dur: 0.7}),
    K(T('idea', 'price'), 'prop:prices', 'MCU', 35, 6, 40, {move: 'arc', lead: 0.25, dur: 0.7, push: 1.05})]},
  {name: 'name', why: 'cut outside: low angle, crane up to the sign on "Piggly"', keys: [
    K(R.name, 'goldman', 'MS', 8, -4, 40),
    K(T('name', 'piggly'), ['goldman', 'prop:sign'], 'FS', 4, -6, 50, {move: 'pullpush', lead: 0.25, dur: 0.6, push: 1.03})]},
  {name: 'boom', why: 'the crowd pours in; crane up to the banner on "twelve"', keys: [
    K(R.boom, ['goldman', 'prop:door'], 'FS', -10, 8, 50, {push: 1.04}),
    K(T('boom', 'twelve') - 0.2, ['prop:door', 'prop:banner'], 'FS', -6, -2, 50, {move: 'pullpush', lead: 0.25, dur: 0.8})]},
  {name: 'wall', why: 'cut to the bank: the traders, push in on the banker on "crash"', keys: [
    K(R.wall, ['banker', 'shopper2', 'youngman'], 'FS', -5, 6, 40, {push: 1.04}),
    K(T('wall', 'crash') - 0.1, 'banker', 'MCU', -12, 3, 40, {move: 'pullpush', lead: 0.2, dur: 0.6, push: 1.05})]},
  {name: 'corner', why: 'Saunders strides in, arc to the worried traders on "every share"', keys: [
    K(R.corner, ['goldman', 'banker'], 'FS', 15, 5, 40, {push: 1.04}),
    K(T('corner', 'every') - 0.1, ['banker', 'shopper2', 'youngman'], 'FS', -10, 5, 40, {move: 'arc', lead: 0.25, dur: 0.8})]},
  {name: 'rules', why: 'the cop with the sign, then Saunders slumps on "rules"', keys: [
    K(R.rules, ['goldman', 'banker'], 'FS', 12, 5, 40, {push: 1.04}),
    K(T('rules', 'stopped') - 0.1, ['cop', 'prop:placard'], 'MS', 15, 3, 40, {move: 'pullpush', lead: 0.2, dur: 0.6}),
    K(T('rules', 'rules') - 0.15, 'goldman', 'MCU', 20, 3, 40, {move: 'arc', lead: 0.2, dur: 0.6, push: 1.05})]},
  {name: 'lost', why: 'cut: close on the sad face, pull back to reveal the pink mansion on "pink"', keys: [
    K(R.lost, 'goldman', 'MCU', 0, 3, 40, {push: 1.04}),
    K(T('lost', 'pink') - 0.2, 'prop:mansion', 'FS', 6, 2, 46, {move: 'pullpush', lead: 0.25, dur: 1.0})]},
  {name: 'end', why: 'back at the sign: the question, push in on the wink', keys: [
    K(R.end, ['youngwoman', 'youngman', 'goldman'], 'FS', -8, 5, 46, {push: 1.04}),
    K(T('end', 'said'), 'goldman', 'MCU', 6, 3, 40, {move: 'pullpush', lead: 0.2, dur: 0.7, push: 1.06})]},
];
export const KICKS: Kick[] = [];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
