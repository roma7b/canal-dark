// Trenton solids for the checkers + gate waivers (every waiver needs a reason the user accepted).
import {TOWN_X, HOUSE_Z} from './stage';
type Box = [number, number, number, number, number, number, string];
// Trenton's four houses (the town kit is not drawn in this story); boats, the frame, tables and cannons are checked by eye
const W = [[TOWN_X - 9.4, 6.2, 5.6], [TOWN_X - 3.1, 6.0, 6.0], [TOWN_X + 3.1, 6.0, 5.8], [TOWN_X + 9.4, 6.2, 6.0]];
const BLDG: Box[] = W.map(([x, w, h], i) => [x - w / 2, x + w / 2, 0, h + 1.9, HOUSE_Z - 4.0, HOUSE_Z, `bldg house ${i}`] as Box);
export const SOLIDS: Box[] = [...BLDG];
export const LOGIC_SOLIDS: Box[] = [...BLDG];
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
