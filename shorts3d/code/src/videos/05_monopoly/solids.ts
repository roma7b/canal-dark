// Giannini solids for the checkers + gate waivers (every waiver needs a reason the user accepted).
import {townSolids} from '../../engine/kits/downtown/townData';
import {HZ} from './stage';
type Box = [number, number, number, number, number, number, string];
// store shell (hand-built set): thick walls so a camera that leaves the interior is caught; the door gap x -1.2..1.2 stays open
const STORE: Box[] = [[-12, -3.95, 0, 3.7, -14, 3.95, 'store wall W'], [3.95, 12, 0, 3.7, -14, 3.95, 'store wall E'], [-4, 4, 0, 3.7, -24, -13.95, 'store wall back'],
  [-4, -1.2, 0, 3.7, 3.95, 4.2, 'store front'], [1.2, 4, 0, 3.7, 3.95, 4.2, 'store front'], [-4, 4, 3.6, 5, -14, 4.2, 'store roof'], [-3.95, 3.95, 0, 3.6, -2.25, -1.7, 'marble wall + vault'], [-2.55, -1.85, 0, 0.9, -1.75, -1.05, 'pedestal'], [1.85, 2.55, 0, 0.9, -1.75, -1.05, 'pedestal']];
// props people must walk around: the barrel desk on the wharf
const PROPS: Box[] = [[-0.85, 0.85, 0, 1.0, HZ - 0.3, HZ + 0.3, 'barrel desk']];
export const SOLIDS: Box[] = [...townSolids(), ...STORE];
export const LOGIC_SOLIDS: Box[] = [...townSolids().filter((b) => b[2] < 1.0 && !b[6].startsWith('far car')), ...PROPS];
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
