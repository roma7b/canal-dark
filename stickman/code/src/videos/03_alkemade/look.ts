// Night for the sky, the fuselage and the forest at night; day for the Gestapo and the certificate.
import type {Tod} from '../../engine/look/look';
import {SHOT_START} from './timeline';
export const TOD: [number, Tod][] = [[0, 'day']];
export const INTERIOR = {shots: [] as string[], centre: [0, 0] as [number, number], pool: [0, 0, 0] as [number, number, number],
  lamp: [0, 2.3, 0] as [number, number, number], lampPt: [0, 2.25, 0] as [number, number, number], cool: [0, 2.2, 0] as [number, number, number], warm: [0, 2.7, 0] as [number, number, number]};
/** night mood 0..1: night until the Gestapo scene (staging frames) */
export const MOOD = (f: number) => (f < SHOT_START.gestapo ? 0.6 : 0.22);
