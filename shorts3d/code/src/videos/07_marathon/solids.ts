// Marathon solids for the checkers + gate waivers (every waiver needs a reason the user accepted).
import {townSolids} from '../../engine/kits/downtown/townData';
import {BARREL, TEST} from './stage';
type Box = [number, number, number, number, number, number, string];
// store shell (hand-built set): thick walls so a camera that leaves the interior is caught; the door gap x -1.2..1.2 stays open
const STORE: Box[] = [[-12, -3.95, 0, 3.7, -14, 3.95, 'store wall W'], [3.95, 12, 0, 3.7, -14, 3.95, 'store wall E'], [-4, 4, 0, 3.7, -24, -13.95, 'store wall back'],
  [-4, -1.2, 0, 3.7, 3.95, 4.2, 'store front'], [1.2, 4, 0, 3.7, 3.95, 4.2, 'store front'], [-4, 4, 3.6, 5, -14, 4.2, 'store roof']];
// the banner poles, the water barrel, the test table

const PROPS: Box[] = [[BARREL[0] - 0.35, BARREL[0] + 0.35, 0, 0.9, BARREL[2] - 0.35, BARREL[2] + 0.35, 'water barrel'], [TEST[0] - 0.55, TEST[0] + 0.55, 0, 0.8, TEST[2] - 0.35, TEST[2] + 0.35, 'test table']];
export const SOLIDS: Box[] = [...townSolids(), ...STORE];   // the banner poles stay out: they are only drawn in some shots (thin, checked by eye)
export const LOGIC_SOLIDS: Box[] = [...townSolids().filter((b) => b[2] < 1.0 && !b[6].startsWith('far car')), ...PROPS];
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
