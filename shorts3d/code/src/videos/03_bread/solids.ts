// Sliced bread solids for the checkers + gate waivers (every waiver needs a reason the user accepted).
import {townSolids} from '../../engine/kits/downtown/townData';
import {BENCH, TABLE} from './stage';
type Box = [number, number, number, number, number, number, string];
// store shell (hand-built set): thick walls so a camera that leaves the interior is caught; the door gap x -1.2..1.2 stays open
const STORE: Box[] = [[-12, -3.95, 0, 3.7, -14, 3.95, 'store wall W'], [3.95, 12, 0, 3.7, -14, 3.95, 'store wall E'], [-4, 4, 0, 3.7, -24, -13.95, 'store wall back'],
  [-4, -1.2, 0, 3.7, 3.95, 4.2, 'store front'], [1.2, 4, 0, 3.7, 3.95, 4.2, 'store front'], [-4, 4, 3.6, 5, -14, 4.2, 'store roof']];
// props people must walk around: the inventor's bench, the 1928 table
const PROPS: Box[] = [[BENCH[0] - 0.65, BENCH[0] + 0.65, 0, 0.8, BENCH[2] - 0.32, BENCH[2] + 0.32, 'bench'], [TABLE[0] - 0.65, TABLE[0] + 0.65, 0, 0.8, TABLE[2] - 0.32, TABLE[2] + 0.32, 'table']];   // the stand only appears in hook/end: kept clear by hand
export const SOLIDS: Box[] = [...townSolids(), ...STORE];
export const LOGIC_SOLIDS: Box[] = [...townSolids().filter((b) => b[2] < 1.0 && !b[6].startsWith('far car')), ...PROPS];
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
