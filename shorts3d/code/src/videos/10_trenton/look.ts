// Trenton light: the engine's blue-evening mood stands in for night (camp, crossing, landing), lifts for the pre-dawn march and the grey
// snowy morning in Trenton, and is off for the daylight painting at the end. Time of day stays 'day' (the mood does the darkening).
import type {Tod} from '../../engine/look/look';
import {SHOT_START as S} from './timeline';
export const TOD: [number, Tod][] = [[0, 'day']];
export const INTERIOR = {shots: [] as string[], centre: [0, -0.3] as [number, number], pool: [0, 0, -0.4] as [number, number, number],
  lamp: [0, 3.0, 0.2] as [number, number, number], lampPt: [0, 2.6, 0.0] as [number, number, number], cool: [3, 2.4, 2.5] as [number, number, number], warm: [-2.2, 2.8, 1.4] as [number, number, number],
  noStreet: true};   // no downtown street lamps / light shafts in this world
/** night mood 0..1 (0 = none); changes only on cuts */
export const MOOD = (f: number) => f < S.march ? 1 : f < S.hessians ? 0.75 : f < S.painting ? 0.4 : 0;
