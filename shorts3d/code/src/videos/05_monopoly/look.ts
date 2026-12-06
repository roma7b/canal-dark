// Monopoly light: daylight outside (patent office 1904, the boardwalk, the game company 1935); the parlor beats use the practical-lit interior.
import type {Tod} from '../../engine/look/look';
export const TOD: [number, Tod][] = [[0, 'day']];
export const INTERIOR = {shots: ['hook', 'rent', 'why', 'end'] as string[], centre: [-0.1, -0.4] as [number, number], pool: [-0.1, 0, -0.55] as [number, number, number],
  lamp: [-0.1, 3.0, -0.3] as [number, number, number], lampPt: [-0.1, 2.5, -0.4] as [number, number, number], cool: [3, 2.4, 2.5] as [number, number, number], warm: [-2.2, 2.8, 1.4] as [number, number, number]};
/** night mood 0..1 (0 = none) */
export const MOOD = (_f: number) => 0;
