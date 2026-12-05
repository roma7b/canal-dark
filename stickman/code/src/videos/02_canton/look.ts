// Canton light story: winter evening on the street, practical-lit interiors for the counter and the 2008 storeroom.
import type {Tod} from '../../engine/look/look';
import {SHOT_REAL as R} from './timeline';
export const TOD: [number, Tod][] = [[0, 'golden'], [R.letters, 'workshop'], [R.checks, 'golden'], [R.suitcase, 'workshop'], [R.reveal, 'golden']];
export const INTERIOR = {shots: [] as string[], centre: [-2.4, 1.2] as [number, number], pool: [-2.4, 0, 1.2] as [number, number, number],
  lamp: [-2.4, 2.3, 1.2] as [number, number, number], lampPt: [-2.4, 2.25, 1.2] as [number, number, number], cool: [-1.0, 2.2, 3.0] as [number, number, number], warm: [-2.4, 2.7, 1.0] as [number, number, number]};
/** night mood 0..1 (0 = none) */
export const MOOD = (_f: number) => 0;
