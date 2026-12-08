// Penny auctions camera: one continuous take per beat; the engine solves the framing from subjects.
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
import {FX, CX} from './stage';
export const PROPS: Props = {
  sign: [[21.9, 1.75, 4.45], [0.4, 0.3, 0.05]],
  sold: [[FX + 0.1, 2.4, -0.6], [0.5, 0.3, 0.05]],
  news1: [[13.3, 1.55, 6.2], [0.32, 0.4, 0.05]],
  news2: [[3.6, 1.75, 7.0], [0.32, 0.4, 0.05]],
  bench: [[CX, 1.4, -0.6], [1.3, 0.8, 0.5]],
  hero: [[FX, 2.55, 3.4], [0.6, 0.26, 0.05]],
  crim: [[FX - 0.5, 3.0, 2.0], [0.65, 0.28, 0.05]],
};
export const TAKES: Take[] = [
  {name: 'hook', why: 'the auction yard: farmers raise penny bids, the family watches', keys: [
    K(R.hook, ['rancher', 'mechanic', 'oldman', 'auctioneer'], 'FS', 20, 12, 46, {push: 1.05})]},
  {name: 'bank', why: 'the bank posts the foreclosure, the family outside', keys: [
    K(R.bank, ['banker', 'prop:sign'], 'MS', -10, 6, 42, {push: 1.04}),
    K(T('bank', 'families'), ['man', 'woman', 'kid'], 'MS', 12, 6, 42, {move: 'arc', lead: 0.25, dur: 0.9, push: 1.05})]},
  {name: 'crowd', why: 'the neighbours arrive and fill the yard', keys: [
    K(R.crowd, ['man', 'woman', 'kid', 'auctioneer'], 'FS', 0, 16, 46),
    K(T('crowd', 'dozens'), ['rancher', 'mechanic', 'oldman', 'shopper2', 'magee'], 'FS', -25, 12, 48, {move: 'arc', lead: 0.3, dur: 1.1})]},
  {name: 'bids', why: 'a nickel for the tractor, cents for the cows', keys: [
    K(R.bids, ['rancher', 'mechanic'], 'MS', 15, 8, 42, {push: 1.05}),
    K(T('bids', 'cents'), ['oldman', 'mechanic'], 'MS', -10, 8, 42, {move: 'arc', lead: 0.25, dur: 0.7, push: 1.04})]},
  {name: 'warn', why: 'the outside bidder meets a wall of crossed arms', keys: [
    K(R.warn, ['banker', 'shopper2', 'youngman'], 'MS', 40, 6, 42, {push: 1.06})]},
  {name: 'back', why: 'the farm handed back; the bank gets pennies', keys: [
    K(R.back, ['man', 'woman', 'kid', 'prop:sold'], 'MS', 0, 8, 44, {push: 1.04}),
    K(T('back', 'pennies') - 0.2, 'banker', 'MS', 30, 6, 40, {move: 'arc', lead: 0.2, dur: 0.6, push: 1.06})]},
  {name: 'spread', why: 'the newspaper: 76 sales, 15 states', keys: [
    K(R.spread, ['paperboy', 'prop:news1'], 'MS', -14, 8, 42, {push: 1.05})]},
  {name: 'judge', why: 'the courtroom: the judge refuses', keys: [
    K(R.judge, ['judge', 'prop:bench'], 'MS', 0, 8, 46, {push: 1.05})]},
  {name: 'mob', why: 'the mob drags him out, the rope', keys: [
    K(R.mob, ['judge', 'magee', 'shopper2'], 'MS', 30, 10, 46, {push: 1.04})]},
  {name: 'guard', why: 'the Guard marches in; MARTIAL LAW', keys: [
    K(R.guard, ['guard1', 'prop:news2'], 'MS', -6, 8, 50, {push: 1.04})]},
  {name: 'verdict', why: 'back on the farm: the family saved', keys: [
    K(R.verdict, ['man', 'woman', 'kid', 'rancher'], 'FS', 10, 10, 46, {push: 1.04})]},
  {name: 'end', why: 'HEROES? CRIMINALS? the question to the viewer', keys: [
    K(R.end, ['man', 'woman', 'kid', 'rancher', 'prop:hero', 'prop:crim'], 'FS', 10, 10, 48, {push: 1.03})]},
];
export const KICKS: Kick[] = [];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
