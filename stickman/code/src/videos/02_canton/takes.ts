// Canton camera: one continuous take per beat; keys name a subject + size + angle, the engine solves the framing.
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
export const PROPS: Props = {
  ad: [[17.65, 1.32, 6.95], [0.34, 0.44, 0.05]],
  counter: [[11.7, 1.05, -1.05], [0.6, 0.25, 0.35]],
  check: [[11.45, 1.5, 0.05], [0.3, 0.14, 0.05]],
  board: [[11.75, 2.1, -0.35], [0.3, 0.18, 0.05]],
  suitcase: [[12.5, 0.3, 0.15], [0.6, 0.4, 0.4]],
  cal: [[12.9, 2.2, -1.43], [0.26, 0.3, 0.05]],
  virdot: [[-29.2, 2.45, 5.9], [0.55, 0.2, 0.05]],
  name: [[-29.2, 2.3, 6.45], [0.48, 0.15, 0.05]],
  cards: [[-29.2, 1.6, 7.2], [1.05, 0.3, 0.1]],
};
export const TAKES: Take[] = [
  {name: 'hook', why: 'snowy evening, Sam at the mailbox with an envelope; push in on him', keys: [
    K(R.hook, 'stone', 'MS', -26, 6, 40, {push: 1.06}),
    K(T('hook', 'never'), 'stone', 'MCU', -16, 4, 38, {move: 'arc', lead: 0.25, dur: 0.9, push: 1.05})]},
  {name: 'town', why: 'the Depression street: wide reveal of the block, then travel down to the slumped men', keys: [
    K(R.town, ['man', 'grandma', 'oldman'], 'FS', 6, 20, 48, {push: 1.04}),
    K(T('town', 'great'), ['man', 'oldman'], 'FS', 24, 6, 42, {move: 'arc', lead: 0.3, dur: 1.2, push: 1.04}),
    K(T('town', 'families'), ['grandma', 'man'], 'MS', -14, 4, 40, {move: 'arc', lead: 0.3, dur: 1.0, push: 1.05})]},
  {name: 'ad', why: 'cross-dissolve to the newspaper office: paperboy, then push into the ad; land on the signature', keys: [
    K(R.ad, ['paperboy', 'woman'], 'FS', -8, 6, 42, {push: 1.05}),
    K(T('ad', 'newspaper'), 'prop:ad', 'MS', 6, 2, 34, {move: 'pullpush', lead: 0.25, dur: 0.9, push: 1.05}),
    K(T('ad', 'signed'), 'prop:ad', 'CU', 4, 0, 32, {move: 'dolly', lead: 0.2, dur: 0.6, push: 1.03, sy: 0.1})]},
  {name: 'letters', why: 'interior: Sam behind the counter, letters rain down', keys: [
    K(R.letters, ['stone', 'prop:counter'], 'MS', 6, 12, 60, {push: 1.06})]},
  {name: 'split', why: 'the count card, then the check cut in half, then Sam proud', keys: [
    K(R.split, ['stone', 'prop:board'], 'MS', -4, 10, 60, {push: 1.04}),
    K(T('split', 'cut'), ['stone', 'prop:check'], 'MCU', 8, 6, 52, {move: 'arc', lead: 0.25, dur: 0.8, push: 1.05}),
    K(T('split', 'hundred'), ['stone', 'prop:board'], 'MS', -4, 10, 60, {move: 'pullpush', lead: 0.2, dur: 0.7, push: 1.04})]},
  {name: 'checks', why: 'dolly along the sidewalk past three happy doorsteps', keys: [
    K(R.checks, ['woman', 'kid'], 'MS', 0, 5, 40),
    K(T('checks', 'secret'), ['man', 'grandma'], 'MS', 0, 5, 40, {move: 'dolly', lead: 0.3, dur: 0.9}),
    ]},
  {name: 'q', why: 'the question: slow push on his face in the snow', keys: [
    K(R.q, 'stone', 'MCU', -12, 3, 36, {push: 1.12})]},
  {name: 'suitcase', why: 'cut to 2008: the calendar, then the grandson opens the suitcase', keys: [
    K(R.suitcase, ['gup', 'prop:cal'], 'FS', -8, 8, 56, {push: 1.04}),
    K(T('suitcase', 'opened'), ['gup', 'prop:suitcase'], 'MS', 0, 20, 60, {move: 'arc', lead: 0.25, dur: 0.9, push: 1.06})]},
  {name: 'reveal', why: 'Sam Stone himself, the name card pops on his name', keys: [
    K(R.reveal, ['stone', 'prop:name'], 'MS', 16, 4, 40, {push: 1.08})]},
  {name: 'name', why: 'pull back to his three daughters; the cards, then B. VIRDOT', keys: [
    K(R.name, ['stone', 'girl1', 'girl2', 'girl3'], 'FS', 6, 6, 42, {push: 1.04}),
    K(T('name', 'barbara'), ['girl1', 'girl2', 'girl3', 'prop:cards'], 'MS', 4, 6, 40, {move: 'pullpush', lead: 0.2, dur: 0.6, push: 1.03}),
    K(T('name', 'dorothy') + 0.3, ['stone', 'girl1', 'girl2', 'girl3', 'prop:virdot'], 'FS', 4, 5, 42, {move: 'pullpush', lead: 0.2, dur: 0.6, push: 1.03})]},
];
export const KICKS: Kick[] = [];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
