// Solids for the checkers: the bomber hull in the sky shots is the only big thing the camera could enter.
type Box = [number, number, number, number, number, number, string];
export const SOLIDS: Box[] = [];
export const LOGIC_SOLIDS: Box[] = [];
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [
  {key: 'intro0', kind: 'FLOOR', why: 'sky shots have no floor: he stands in the tail turret of the flying bomber / falls through the air (story action)'},
  {key: 'intro1', kind: 'FLOOR', why: 'sky shots have no floor: he stands in the tail turret of the flying bomber / falls through the air (story action)'},
  {key: 'intro1~', kind: 'FLOOR', why: 'sky shots have no floor: he stands in the tail turret of the flying bomber / falls through the air (story action)'},
  {key: 'hit0', kind: 'FLOOR', why: 'sky shots have no floor: he stands in the tail turret of the flying bomber / falls through the air (story action)'},
  {key: 'hit1', kind: 'FLOOR', why: 'sky shots have no floor: he stands in the tail turret of the flying bomber / falls through the air (story action)'},
  {key: 'hit1~', kind: 'FLOOR', why: 'sky shots have no floor: he stands in the tail turret of the flying bomber / falls through the air (story action)'},
  {key: 'jump0', kind: 'FLOOR', why: 'sky shots have no floor: he stands in the tail turret of the flying bomber / falls through the air (story action)'},
  {key: 'jump1', kind: 'FLOOR', why: 'sky shots have no floor: he stands in the tail turret of the flying bomber / falls through the air (story action)'},
  {key: 'jump1~', kind: 'FLOOR', why: 'sky shots have no floor: he stands in the tail turret of the flying bomber / falls through the air (story action)'},
  {key: 'trees0', kind: 'FLOOR', why: 'sky shots have no floor: he stands in the tail turret of the flying bomber / falls through the air (story action)'},
  {key: 'hook0', kind: 'FLOOR', why: 'sky shots have no floor: he stands in the tail turret of the flying bomber / falls through the air (story action)'},
  {key: 'fall0', kind: 'FLOOR', why: 'sky shots have no floor: he stands in the tail turret of the flying bomber / falls through the air (story action)'},
  {key: 'fall0', kind: 'CAMIN', why: 'sky shots have no floor: a camera below him in the night sky is not under any ground'},
  {key: 'hook0', kind: 'CAMIN', why: 'sky shots have no floor: a camera below him in the night sky is not under any ground'},
  {key: 'jump1~', kind: 'CAMIN', why: 'sky shots have no floor: a camera below him in the night sky is not under any ground'},
  {key: 'jump1', kind: 'CAMIN', why: 'sky shots have no floor: a camera below him in the night sky is not under any ground'},
  {key: 'intro0', kind: 'CAMIN', why: 'sky shots have no floor: a camera below him in the night sky is not under any ground'},
  {key: 'intro1', kind: 'CAMIN', why: 'sky shots have no floor: a camera below him in the night sky is not under any ground'},
  {key: 'intro1~', kind: 'CAMIN', why: 'sky shots have no floor: a camera below him in the night sky is not under any ground'},
];
