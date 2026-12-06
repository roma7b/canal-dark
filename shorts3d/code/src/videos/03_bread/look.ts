// Sliced bread light: day throughout; the 1928 bakery beat uses the practical-lit interior.
import type {Tod} from '../../engine/look/look';
export const TOD: [number, Tod][] = [[0, 'day']];
export const INTERIOR = {shots: ['yes'] as string[], centre: [0, -1.5] as [number, number], pool: [0, 0, -2] as [number, number, number],
  lamp: [0, 3.0, -1.5] as [number, number, number], lampPt: [0, 2.8, -3] as [number, number, number], cool: [3, 2.4, 2.5] as [number, number, number], warm: [-2.2, 2.8, 1.4] as [number, number, number]};
/** night mood 0..1 (0 = none) */
export const MOOD = (_f: number) => 0;
