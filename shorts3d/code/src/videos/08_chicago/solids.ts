// Chicago solids for the checkers + gate waivers (every waiver needs a reason the user accepted).
import {townSolids} from '../../engine/kits/downtown/townData';
import {HOTEL, BLOCK, NEXT} from './stage';
type Box = [number, number, number, number, number, number, string];
// the two hand-built buildings (with room for the lift above them); the parked far cars are not drawn in this story
// the hotel's box stops short of its front wall: the guest stands in the room behind the open window
const BLDG: Box[] = [[HOTEL.x0, HOTEL.x1, 0, HOTEL.h + 1.6, 4.2, HOTEL.z - 0.75, 'bldg Tremont House'], [BLOCK.x0, BLOCK.x1, 0, BLOCK.h + 1.5, 4.2, BLOCK.z, 'bldg Lake Street block'],
  [NEXT.x0, NEXT.x1, 0, NEXT.h, 4.2, NEXT.z, 'bldg Lake Street neighbour']];
const TOWN = townSolids().filter((b) => !b[6].startsWith('far car'));
export const SOLIDS: Box[] = [...TOWN, ...BLDG];   // the dirt bank and the rolling house stay out: only drawn in some shots (checked by eye)
export const LOGIC_SOLIDS: Box[] = [...TOWN.filter((b) => b[2] < 1.0), ...BLDG];
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
