// Giannini light: golden (fire glow) while the city burns, day from the wharf on; the vault beat uses the practical-lit interior.
import type {Tod} from '../../engine/look/look';
import {SHOT_START} from './timeline';
export const TOD: [number, Tod][] = [[0, 'golden'], [SHOT_START.plank, 'day']];
export const INTERIOR = {shots: ['vault'] as string[], centre: [0, 0.9] as [number, number], pool: [0, 0, 0.8] as [number, number, number],
  lamp: [0, 3.0, 0.9] as [number, number, number], lampPt: [0, 2.8, 0.6] as [number, number, number], cool: [3, 2.4, 2.5] as [number, number, number], warm: [-2.2, 2.8, 1.4] as [number, number, number]};
/** night mood 0..1 (0 = none) */
export const MOOD = (_f: number) => 0;
