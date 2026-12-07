// Yes, Virginia light: warm lamp-lit rooms, golden late-September light on the street.
import type {Tod} from '../../engine/look/look';
import {SHOT_REAL as R} from './timeline';
export const NEWS_SIGN = 'THE SUN';
export const TOD: [number, Tod][] = [[0, 'workshop'], [R.street, 'golden'], [R.teacher, 'workshop'], [R.end, 'golden']];
export const INTERIOR = {shots: [] as string[], centre: [0, 0] as [number, number], pool: [0, 0, 0] as [number, number, number],
  lamp: [0, 2.3, 0] as [number, number, number], lampPt: [0, 2.25, 0] as [number, number, number], cool: [0, 2.2, 0] as [number, number, number], warm: [0, 2.7, 0] as [number, number, number]};
export const MOOD = (_f: number) => 0;
