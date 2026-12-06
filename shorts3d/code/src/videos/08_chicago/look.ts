// Chicago light: a clear day on the 1850s street; the 1871 fire is a golden-hour shot lit by the flames.
import type {Tod} from '../../engine/look/look';
import {SHOT_REAL} from './timeline';
export const TOD: [number, Tod][] = [[0, 'day'], [SHOT_REAL.fire, 'golden']];
export const INTERIOR = {shots: [] as string[], centre: [0, -0.3] as [number, number], pool: [0, 0, -0.4] as [number, number, number],
  lamp: [0, 3.0, 0.2] as [number, number, number], lampPt: [0, 2.6, 0.0] as [number, number, number], cool: [3, 2.4, 2.5] as [number, number, number], warm: [-2.2, 2.8, 1.4] as [number, number, number]};
/** night mood 0..1 (0 = none) */
export const MOOD = (_f: number) => 0;
