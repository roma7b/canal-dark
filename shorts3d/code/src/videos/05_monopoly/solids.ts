// Monopoly solids for the checkers + gate waivers (every waiver needs a reason the user accepted).
import {townSolids} from '../../engine/kits/downtown/townData';
import {PT, SKA, SKB, BWT} from './stage';
type Box = [number, number, number, number, number, number, string];
// store shell (hand-built set): thick walls so a camera that leaves the interior is caught; the door gap x -1.2..1.2 stays open
const STORE: Box[] = [[-12, -3.95, 0, 3.7, -14, 3.95, 'store wall W'], [3.95, 12, 0, 3.7, -14, 3.95, 'store wall E'], [-4, 4, 0, 3.7, -24, -13.95, 'store wall back'],
  [-4, -1.2, 0, 3.7, 3.95, 4.2, 'store front'], [1.2, 4, 0, 3.7, 3.95, 4.2, 'store front'], [-4, 4, 3.6, 5, -14, 4.2, 'store roof'], [-3.95, 3.95, 0, 3.6, -2.25, -1.7, 'parlor wall'],
  [-2.65, -1.75, 0, 1.7, -1.75, -1.05, 'bookcase'], [1.75, 2.65, 0, 1.7, -1.75, -1.05, 'bookcase'], [-3.3, -1.5, 0, 1.8, 1.15, 2.05, 'hutch over counter']];
// props people must walk around: the parlor table, the sidewalk sketch tables, the boardwalk table
const tbl = (c: [number, number, number], hx: number, hz: number, name: string): Box => [c[0] - hx, c[0] + hx, 0, 0.8, c[2] - hz, c[2] + hz, name];
const PROPS: Box[] = [tbl(PT, 0.65, 0.45, 'parlor table'), tbl(SKA, 0.45, 0.35, 'sketch table A'), tbl(SKB, 0.45, 0.35, 'sketch table B'), tbl(BWT, 0.5, 0.4, 'boardwalk table')];
export const SOLIDS: Box[] = [...townSolids(), ...STORE];
export const LOGIC_SOLIDS: Box[] = [...townSolids().filter((b) => b[2] < 1.0 && !b[6].startsWith('far car')), ...PROPS];
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
