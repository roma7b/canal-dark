// Parcel post solids for the checkers + gate waivers (every waiver needs a reason the user accepted).
import {townSolids} from '../../engine/kits/downtown/townData';
import {PO} from './stage';
type Box = [number, number, number, number, number, number, string];
// the post office building; the parked far cars are not drawn in this story; the mail car moves and is checked by eye
const BLDG: Box[] = [[PO.x0, PO.x1, 0, PO.h, 4.2, PO.z, 'bldg post office']];

const TOWN = townSolids().filter((b) => !b[6].startsWith('far car'));
export const SOLIDS: Box[] = [...TOWN, ...BLDG];
export const LOGIC_SOLIDS: Box[] = [...TOWN.filter((b) => b[2] < 1.0), ...BLDG];   // desk and scale only appear in some beats: kept out (checked by eye)
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [
  {key: 'baby0', kind: 'CROP', why: 'the dad on the left leaves frame during the pan to Grandma (one frame half out, by design)'}];
