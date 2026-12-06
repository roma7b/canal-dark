// Molasses solids for the checkers + gate waivers (every waiver needs a reason the user accepted).
import {townSolids} from '../../engine/kits/downtown/townData';
import {TK, TR, BENCH, DESK} from './stage';
type Box = [number, number, number, number, number, number, string];
// store shell (hand-built set): thick walls so a camera that leaves the interior is caught; the door gap x -1.2..1.2 stays open
const STORE: Box[] = [[-12, -3.95, 0, 3.7, -14, 3.95, 'store wall W'], [3.95, 12, 0, 3.7, -14, 3.95, 'store wall E'], [-4, 4, 0, 3.7, -24, -13.95, 'store wall back'],
  [-4, -1.2, 0, 3.7, 3.95, 4.2, 'store front'], [1.2, 4, 0, 3.7, 3.95, 4.2, 'store front'], [-4, 4, 3.6, 5, -14, 4.2, 'store roof'], [-3.95, 3.95, 0, 3.6, -2.25, -2.15, 'room wall'],
  [-2.65, -1.75, 0, 1.7, -1.75, -1.05, 'bookcase'], [1.75, 2.65, 0, 1.7, -1.75, -1.05, 'bookcase'], [-3.3, -1.5, 0, 1.8, 1.15, 2.05, 'cabinet over counter']];
// props people must walk around: the tank, the judge's bench, the drafting table
const PROPS: Box[] = [[TK[0] - TR, TK[0] + TR, 0, 1.0, TK[2] - TR, TK[2] + TR, 'tank'], [BENCH[0] - 1.05, BENCH[0] + 1.05, 0, 1.0, BENCH[2] - 0.28, BENCH[2] + 0.3, 'bench'],
  [DESK[0] - 0.6, DESK[0] + 0.6, 0, 0.9, DESK[2] - 0.38, DESK[2] + 0.38, 'drafting table']];
export const SOLIDS: Box[] = [...townSolids(), ...STORE];   // the tank stays out: it would occlude its own prop (wharf cameras checked with camdbg)
export const LOGIC_SOLIDS: Box[] = [...townSolids().filter((b) => b[2] < 1.0 && !b[6].startsWith('far car')), ...PROPS];
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
