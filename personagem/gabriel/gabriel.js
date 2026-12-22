// Gabriel, the animated host. DRAFT v2: not approved yet, do not animate with it.
// One pure function, no dependencies: gabriel(state) returns the inner SVG of a 600 x 900 drawing (feet at y = 880).
// Works the same in a browser, in Node, in Remotion and as a canvas texture (via a data: URL).
//
//   gabriel({view: 'q', expr: 'shock', armL: [140, 160], armR: [30, 20], handR: 'open'})
//   gabrielSVG(state)  -> a complete <svg> string
//
// view: 'front', 'q' (three-quarter), 'side' or 'back'. q and side face right; flip: true turns him left.
// armL / armR: [upper, lower] angles in degrees, 0 = hanging, 90 = straight out, 180 = up. L is on the left of the screen
//   (in side view: L = far arm, R = near arm, and positive angles swing forward). legL / legR: [thigh, shin], same rule.
// handL / handR: 'relax', 'open', 'fist', 'point', 'thumb', 'hammer', 'mug'. walk: phase in radians (side view) sets arms and legs.
// expr: see EXPRESSIONS. stache: overrides the moustache, -1 droops, 0 rests, 1 curls up. glasses: 'clear' or 'dark'.
// look: [x, y] of the pupils, -1..1. tilt: head tilt in degrees. drop: lowers the whole body (sitting), in px.

export const COLORS = {
  ink: '#1d1b2e', skin: '#f4bf9f', skinShade: '#e09f80', skinDeep: '#c67f62', stubble: '#7d6a68', lip: '#d8747a', hair: '#35241f', hairLight: '#6e4d40', hairDeep: '#221613',
  stache: '#4a2e22', stacheLight: '#7d5342', stacheDeep: '#321d15', iris: '#7fae97', jacket: '#f07f2d', jacketShade: '#cc6119', jacketLight: '#ffa257', shirt: '#17606f', shirtShade: '#0f4753',
  jeans: '#34426d', jeansShade: '#253053', shoe: '#ffffff', shoeShade: '#cfd4e2', frame: '#14131f', lens: '#bff2ff',
};
export const VIEWS = ['front', 'q', 'side', 'back'];
export const EXPRESSIONS = ['confident', 'neutral', 'shock', 'worried', 'laugh', 'think', 'annoyed', 'proud'];
const C = COLORS, W = 10, rad = (d) => (d * Math.PI) / 180, lerp = (a, b, k) => a + (b - a) * k, n1 = (v) => +v.toFixed(1);
const line = (d, w = 7, stroke = C.ink, o = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o}/>`;
const fill = (d, c, op = 1) => `<path d="${d}" fill="${c}"${op < 1 ? ` fill-opacity="${op}"` : ''}/>`;
/** A part: flat colour, soft shadows on top, then the ink line, which hides the shadow's edge. */
const part = (d, c, shades = '', w = W) => fill(d, c) + shades + line(d, w);
const oval = (x, y, a, b, c, w = W, stroke = C.ink) => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(a)}" ry="${n1(b)}" fill="${c}"${w ? ` stroke="${stroke}" stroke-width="${w}"` : ''}/>`;

// open: eyelids 0..1.3 (he is always a bit sleepy), brow: [left inner dy, left outer dy, right inner dy, right outer dy], stache: mood, wide: bristling
const E = {
  neutral: {open: 0.64, brow: [0, 0, 0, 0], mouth: 'lip', stache: 0},
  confident: {open: 0.56, brow: [4, 2, -20, -28], mouth: 'smirk', stache: 0.75},
  shock: {open: 1.3, pupil: 0.6, brow: [-38, -26, -38, -26], mouth: 'o', stache: 0.42, wide: 1},
  worried: {open: 1.02, pupil: 0.85, brow: [-24, 6, -24, 6], mouth: 'wave', stache: -0.75, sweat: 1},
  laugh: {open: 0, brow: [-14, -8, -14, -8], mouth: 'laugh', stache: 0.6},
  think: {open: 0.78, brow: [6, 2, -16, -22], mouth: 'side', look: [0.7, -0.8], stache: 0.1},
  annoyed: {open: 0.4, brow: [14, 0, 14, 0], mouth: 'flat', stache: -0.3},
  proud: {open: 0, brow: [-16, -12, -16, -12], mouth: 'smirk', stache: 1},
};

// ------------------------------------------------------------------ limbs
/**
 * Tapered limb along S, J, H with a rounded joint. w = [start, joint, end]. Returns the shape, a shadow strip and `ink`, the lines
 * to draw: both sides, open at the start so sleeves melt into the shoulder. seam: -1 or 1 also inks that half of the shoulder curve.
 */
function limb(S, J, H, w, seam = 0) {
  const pts = [], add = (x, y, k) => pts.push([x, y, k < 1 ? lerp(w[0], w[1], k) : lerp(w[1], w[2], k - 1) + 7 * Math.sin((k - 1) * Math.PI)]);
  const a = [lerp(S[0], J[0], 0.72), lerp(S[1], J[1], 0.72)], b = [lerp(J[0], H[0], 0.3), lerp(J[1], H[1], 0.3)];
  for (let i = 0; i <= 5; i++) add(lerp(S[0], a[0], i / 5), lerp(S[1], a[1], i / 5), (0.72 * i) / 5);
  for (let i = 1; i <= 6; i++) { const t = i / 6, u = 1 - t; add(u * u * a[0] + 2 * u * t * J[0] + t * t * b[0], u * u * a[1] + 2 * u * t * J[1] + t * t * b[1], lerp(0.72, 1.3, t)); }
  for (let i = 1; i <= 5; i++) add(lerp(b[0], H[0], i / 5), lerp(b[1], H[1], i / 5), lerp(1.3, 2, i / 5));
  const nor = pts.map((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(i - 1, 0)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
  const off = (k) => pts.map((p, i) => `${n1(p[0] + nor[i][0] * p[2] * k)},${n1(p[1] + nor[i][1] * p[2] * k)}`);
  const L = off(0.5), R = off(-0.5).reverse(), r = w[0] / 2;
  const d = `M${L.join(' L')} L${R.join(' L')} A${r},${r} 0 0 0 ${L[0]} Z`;
  const s = nor.reduce((t, v) => t + v[0] * 0.45 + v[1] * 0.9, 0) > 0 ? 1 : -1; // the side turned down and right
  const from = (a, side) => a.slice(side === seam ? 0 : 2).join(' L'), L2 = off(0.5), R2 = off(-0.5), tip = `M${L2[L2.length - 1]} L${R2[R2.length - 1]}`;
  const top = [n1(S[0] - (J[0] - S[0]) / (Math.hypot(J[0] - S[0], J[1] - S[1]) || 1) * r), n1(S[1] - (J[1] - S[1]) / (Math.hypot(J[0] - S[0], J[1] - S[1]) || 1) * r)];
  const ink = `M${from(L2, 1)} M${from(R2, -1)} ${tip}` + (seam ? ` M${top} A${r},${r} 0 0 ${seam > 0 ? 0 : 1} ${seam > 0 ? L2[0] : R2[0]}` : '');
  return {ink, box: `M${L2.join(' L')} L${R2.slice().reverse().join(' L')} Z`, d, shade: `M${off(0.14 * s).join(' L')} L${off(0.5 * s).reverse().join(' L')} Z`, pts, nor};
}
const across = (g, i, k0, k1) => { const p = g.pts[i], v = g.nor[i]; return `M${n1(p[0] + v[0] * p[2] * k0)},${n1(p[1] + v[1] * p[2] * k0)} L${n1(p[0] + v[0] * p[2] * k1)},${n1(p[1] + v[1] * p[2] * k1)}`; };

const finger = (x, y, a, l, w = 15) => { const d = `M${x},${y} l${n1(l * Math.sin(rad(a)))},${n1(l * Math.cos(rad(a)))}`; return [line(d, w + 13), line(d, w, C.skin)]; };
/** Hands are drawn hanging from the wrist at (0, 0), thumb on the left. */
const HANDS = {
  relax: () => part('M-18,-6 C-26,14 -27,34 -22,50 C-19,66 -8,72 3,71 C16,70 22,60 22,42 L19,-6 Z', C.skin, fill('M6,-4 C10,20 8,46 2,70 C16,70 22,60 22,42 L19,-4 Z', C.skinShade), 9) + line('M-7,69 L-6,50 M8,70 L8,51', 5) + part('M-20,8 C-36,16 -38,36 -29,46 C-20,52 -13,42 -16,28', C.skin, '', 8),
  open: () => { const f = [finger(-13, 40, -20, 34), finger(0, 44, -3, 40), finger(13, 40, 15, 36), finger(-14, 14, -68, 32, 16)]; return f.map((q) => q[0]).join('') + part('M-18,-6 C-26,12 -27,34 -20,44 C-10,54 12,54 21,43 C26,30 24,10 18,-6 Z', C.skin, '', 9) + f.map((q) => q[1]).join('') + line('M-10,20 Q4,28 14,16', 5, C.skinDeep); },
  fist: () => part('M-19,-6 C-30,8 -31,34 -22,46 C-10,56 14,56 23,45 C30,32 28,8 18,-6 Z', C.skin, fill('M8,-4 C14,16 12,38 4,52 C16,53 24,46 25,38 C29,24 26,6 18,-4 Z', C.skinShade), 9) + line('M-12,50 L-11,34 M2,52 L2,35 M14,49 L14,34', 5) + part('M-24,12 C-12,8 4,10 8,18 C10,28 -4,30 -14,27', C.skin, '', 7),
  point: () => finger(-11, 38, -4, 46, 15).join('') + HANDS.fist(),
};
function hand(kind, [x, y], ang, dir) {
  const T = (inner, a = -dir * ang, sx = dir) => `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(a)}) scale(${sx} 1)">${inner}</g>`;
  if (kind === 'thumb') return `<g transform="translate(${n1(x)} ${n1(y)})">${line('M-4,-6 L-6,-46', 31)}${line('M-4,-6 L-6,-46', 17, C.skin)}${part('M-24,-20 C-32,-4 -30,22 -20,28 C-4,34 18,32 25,24 C32,8 30,-14 22,-22 C8,-28 -12,-28 -24,-20 Z', C.skin, fill('M10,-22 C18,-4 14,18 4,30 C16,30 24,26 26,20 C31,6 28,-14 22,-21 Z', C.skinShade), 9)}${line('M24,-6 L6,-8 M27,8 L6,6 M23,20 L6,19', 5)}</g>`;
  if (kind === 'hammer') return `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${dir * 24}) scale(${dir} 1)">${line('M0,46 L0,-92', 27)}${line('M0,46 L0,-92', 12, '#ff3b2e')}${part('M-40,-126 L36,-126 Q44,-126 44,-118 L44,-96 Q44,-88 36,-88 L-32,-88 Q-40,-88 -40,-96 Z', '#ff3b2e', fill('M-38,-104 L42,-104 L42,-90 L-36,-90 Z', '#c9241a'), 9)}${part('M44,-114 L64,-107 L44,-100 Z', '#cfd6e4', '', 7)}<g transform="rotate(90) translate(-2 -22)">${HANDS.fist()}</g></g>`;
  if (kind === 'mug') return `<g transform="translate(${n1(x)} ${n1(y)}) scale(${dir} 1)"><g transform="translate(58 -12)">${line('M-32,-22 C-64,-26 -64,24 -32,20', 24)}${line('M-32,-22 C-64,-26 -64,24 -32,20', 9, '#fff')}${part('M-34,-42 L42,-42 L37,40 Q2,50 -30,40 Z', '#fff', fill('M16,-40 L40,-40 L35,40 Q22,44 10,45 Z', C.shoeShade) + oval(4, -40, 34, 7, '#6b3d24', 0), 9)}</g><g transform="rotate(-86) translate(4 2) scale(-1 1)">${HANDS.fist()}</g></g>`;
  const up = kind === 'open' && ang > 100;
  return T((HANDS[kind] || HANDS.relax)(), -dir * ang, up ? -dir : dir);
}
function arm(S, [a1, a2], dir, kind = 'relax', side = false) {
  const J = [S[0] + dir * 98 * Math.sin(rad(a1)), S[1] + 98 * Math.cos(rad(a1))], H = [J[0] + dir * 92 * Math.sin(rad(a2)), J[1] + 92 * Math.cos(rad(a2))], g = limb(S, J, H, [66, 54, 44], side || a1 > 72 ? 0 : -dir);
  const bend = Math.abs(a2 - a1) > 28, cuff = limb([lerp(J[0], H[0], 0.8), lerp(J[1], H[1], 0.8)], [lerp(J[0], H[0], 0.92), lerp(J[1], H[1], 0.92)], [lerp(J[0], H[0], 1.06), lerp(J[1], H[1], 1.06)], [46, 44, 46]);
  const cx = dir * (a2 > a1 ? 1 : -1);
  return hand(kind, [lerp(J[0], H[0], 1.06), lerp(J[1], H[1], 1.06)], a2, dir)
    + fill(g.d, C.jacket) + fill(g.shade, C.jacketShade) + line(g.ink, W) + (bend ? line(`${across(g, 7, 0.5 * cx, 0.12 * cx)} ${across(g, 9, 0.5 * cx, 0.18 * cx)}`, 6) : line(across(g, 8, -0.5, -0.24), 6))
    + part(cuff.box, C.jacketShade, '', 9) + line([4, 8, 12].map((i) => across(cuff, i, -0.3, 0.3)).join(' '), 4, C.ink, ' stroke-opacity="0.45"');
}
const shoeFront = (x, y, d) => `<g transform="translate(${n1(x)} ${n1(y)}) scale(${d} 1)">${part('M-30,34 C-34,8 -22,-10 2,-10 C24,-8 44,10 50,28 C52,40 46,42 40,42 L-24,42 Q-30,42 -30,34 Z', C.shoe, fill('M10,-8 C26,-4 44,12 49,28 L30,28 C26,12 20,0 10,-8 Z', C.shoeShade))}${line('M-30,29 L50,29', 6)}${line('M-12,4 L12,2 M-14,14 L18,12', 5)}</g>`;
const shoeSide = (x, y, a = 0) => `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(a)})">${part('M-28,-8 C-34,12 -34,26 -30,40 L70,40 Q78,40 76,28 C70,12 44,10 30,-6 C14,-14 -10,-14 -28,-8 Z', C.shoe, fill('M-28,8 L30,8 C44,14 66,16 74,28 L-32,28 Z', C.shoeShade))}${line('M-32,28 L76,28', 6)}${line('M22,0 L10,8 M34,8 L22,15', 5)}</g>`;
function leg(S, [a1, a2], dir, side) {
  const K = [S[0] + dir * 84 * Math.sin(rad(a1)), S[1] + 84 * Math.cos(rad(a1))], F = [K[0] + dir * 74 * Math.sin(rad(a2)), K[1] + 74 * Math.cos(rad(a2))], g = limb(S, K, F, [72, 58, 50]);
  const foot = side ? shoeSide(F[0], F[1] + 4, -a2 * 0.75) : shoeFront(F[0], F[1] + 4, dir);
  return foot + fill(g.d, C.jeans) + fill(g.shade, C.jeansShade) + line(g.ink, W) + line(`${across(g, 8, 0.36, 0.1)} ${across(g, 9, 0.28, 0.02)}`, 5, C.ink, ' stroke-opacity="0.6"') + line(across(g, 15, -0.5, 0.5), 6);
}

// ------------------------------------------------------------------ face
/** One eye. sx narrows the far eye of the three-quarter view. */
function eye(x, y, e, [lx, ly], sx = 1) {
  if (e.open === 0) return line(`M${x - 28 * sx},${y + 8} Q${x},${y - 22} ${x + 28 * sx},${y + 8}`, 11);
  const big = Math.max(1, e.open), pu = e.pupil || 1, px = x + lx * 12 * sx, py = y + 3 + ly * 10;
  let o = oval(x, y, 35 * big * sx, 32 * big, '#ffffff', 8) + fill(`M${x - 33 * sx * big},${y - 8} Q${x},${y - 32 * big} ${x + 33 * sx * big},${y - 8} Q${x},${y - 14} ${x - 33 * sx * big},${y - 8} Z`, '#cfd8e6') + oval(px, py, 17 * pu * sx, 17 * pu, C.iris, 5) + oval(px, py, 8.5 * pu * sx, 8.5 * pu, C.ink, 0) + oval(px + 5 * sx, py - 7, 4.4 * pu, 4.4 * pu, '#fff', 0);
  if (e.open < 1) { const ly1 = y - 34 + (1 - e.open) * 70; o += fill(`M${x - 39 * sx},${n1(ly1 + 3)} Q${x - 36 * sx},${y - 40} ${x},${y - 40} Q${x + 36 * sx},${y - 40} ${x + 39 * sx},${n1(ly1 + 3)} Q${x},${n1(ly1 - 5)} ${x - 39 * sx},${n1(ly1 + 3)} Z`, C.skinShade) + line(`M${x - 38 * sx},${n1(ly1 + 3)} Q${x},${n1(ly1 - 5)} ${x + 38 * sx},${n1(ly1 + 3)}`, 10) + line(`M${x - 24 * sx},${y - 36} Q${x},${y - 44} ${x + 24 * sx},${y - 36}`, 4, C.skinDeep); }
  return o + line(`M${x - 22 * sx},${y + 41} Q${x},${y + 48} ${x + 20 * sx},${y + 41}`, 5, C.skinShade);
}
const brow = (x, y, d, inner, outer, sx = 1) => { const m = (inner + outer) / 2, X = (v) => n1(x + d * v * sx); return part(`M${X(-40)},${y + inner - 6} Q${X(-38)},${y + inner - 14} ${X(-28)},${n1(y + inner * 0.8 + outer * 0.2 - 15)} Q${X(12)},${n1(y - 26 + m)} ${X(48)},${y + 6 + outer} Q${X(12)},${n1(y + 1 + m)} ${X(-32)},${y + inner + 12} Q${X(-42)},${y + inner + 10} ${X(-40)},${y + inner - 6} Z`, C.stache, '', 6); };
const mouth = (kind, x, k = 1) => `<g transform="translate(${x} 0) scale(${k} 1)">${{
  lip: () => part('M-30,372 Q0,384 30,372 Q22,398 0,398 Q-22,398 -30,372 Z', C.lip, '', 7),
  smirk: () => part('M-36,376 Q6,394 38,362 Q32,400 0,400 Q-28,398 -36,376 Z', C.lip, '', 7),
  flat: () => line('M-30,382 L30,382', 9), side: () => line('M-14,384 Q12,374 36,382', 9), wave: () => line('M-40,388 Q-26,370 -8,386 T26,386 T42,378', 8),
  o: () => oval(0, 388, 23, 27, '#7a1f2b', 8),
  laugh: () => part('M-52,360 L52,360 Q48,416 0,416 Q-48,416 -52,360 Z', '#7a1f2b', fill('M-46,360 L46,360 L42,378 L-42,378 Z', '#fff') + oval(0, 406, 26, 10, '#e8707e', 0), 8),
}[kind]()}</g>`;
/** The moustache: each side is drawn from the middle out, with its own length, tips following the mood. */
function stache(x, m, wide, lenL = 1, lenR = 1) {
  const S = (d, k) => { const X = (v) => n1(x + d * v * k), tx = 104 + 24 * wide + 6 * Math.max(0, m), ty = 370 - 66 * m; return `M${x},328 C${X(24)},304 ${X(62)},310 ${X(84)},${n1(336 - 10 * m)} Q${X(98)},${n1(354 - 22 * m)} ${X(tx)},${n1(ty)} Q${X(96)},${n1(388 - 32 * m)} ${X(64)},${n1(378 - 8 * m)} Q${X(30)},374 ${x},360 Z`; };
  let o = '';
  for (const [d, k] of [[-1, lenL], [1, lenR]]) if (k) {
    const X = (v) => n1(x + d * v * k);
    o += part(S(d, k), C.stache, fill(`M${x},352 Q${X(34)},362 ${X(66)},${n1(366 - 8 * m)} Q${X(84)},${n1(366 - 22 * m)} ${X(94)},${n1(358 - 34 * m)} Q${X(92)},${n1(384 - 32 * m)} ${X(64)},${n1(376 - 8 * m)} Q${X(30)},372 ${x},360 Z`, C.stacheDeep), 9)
      + line([18, 38, 58].map((v) => `M${X(v)},${330 + v * 0.05} q${d * 8 * k},${n1(9 - 8 * m)} ${d * 13 * k},${n1(23 - 15 * m)}`).join(' '), 5, C.stacheLight)
      + (wide ? line(`M${X(92)},${n1(320 - 20 * m)} l${d * 16},-14 M${X(68)},314 l${d * 7},-17`, 6) : '');
  }
  return o + line(`M${x},332 L${x},354`, 13, C.stache);
}
const ear = (x, y, d = 1) => part(`M${x},${y - 32} C${x + d * 26},${y - 36} ${x + d * 34},${y - 4} ${x + d * 22},${y + 16} C${x + d * 14},${y + 32} ${x + d * 2},${y + 34} ${x},${y + 26} Z`, C.skin, fill(`M${x + d * 4},${y - 12} C${x + d * 18},${y - 18} ${x + d * 22},${y + 2} ${x + d * 8},${y + 14} Z`, C.skinShade), 9);
const lens = (x, y, sx, dk, d) => `<path d="M${n1(x - d * 46 * sx)},${y - 42} L${n1(x + d * 56 * sx)},${y - 46} Q${n1(x + d * 58 * sx)},${y + 6} ${n1(x + d * 40 * sx)},${y + 38} Q${x},${y + 50} ${n1(x - d * 32 * sx)},${y + 36} Q${n1(x - d * 46 * sx)},${y + 10} ${n1(x - d * 46 * sx)},${y - 42} Z" fill="${dk ? '#1a2f45' : C.lens}" fill-opacity="${dk ? 1 : 0.1}" stroke="${C.frame}" stroke-width="15" stroke-linejoin="round"/>${line(`M${n1(x - 22 * sx)},${y - 26} l-10,22${dk ? ` M${x},${y - 28} l-20,44` : ''}`, 6, 'rgba(255,255,255,0.8)')}`;

// ------------------------------------------------------------------ heads: [behind the hair, hair]
const HEAD = {
  front: (e, L, s) => {
    const sk = 'M178,214 C176,140 220,92 300,92 C380,92 424,140 422,214 C422,262 421,298 412,332 C400,384 354,424 300,424 C246,424 200,384 188,332 C179,298 178,262 178,214 Z';
    return ear(182, 262, -1) + ear(418, 262, 1) + part(sk, C.skin,
      fill('M392,150 C414,180 422,214 421,240 C420,280 416,304 408,328 C394,382 350,424 300,424 C352,398 382,350 390,290 C396,240 398,190 392,150 Z', C.skinShade, 0.75)
      + fill('M186,300 C198,340 226,332 246,322 C284,300 316,300 354,322 C374,332 402,340 414,300 C408,356 366,424 300,424 C234,424 192,356 186,300 Z', C.stubble, 0.27) + fill('M196,176 C230,206 262,196 272,172 L352,140 C362,176 384,190 408,198 L404,150 L300,110 L200,140 Z', C.skinShade, 0.55))
      + line('M282,412 Q300,418 318,412', 5, C.skinDeep) + mouth(e.mouth, 300)
      + fill('M232,346 Q300,384 368,346 L352,384 Q300,398 248,384 Z', C.skinDeep, 0.35) + stache(300, s.stache ?? e.stache, e.wide || 0)
      + fill('M306,214 C322,250 338,276 334,298 C328,314 306,314 300,312 C316,300 312,250 306,214 Z', C.skinShade) + line('M318,216 C322,256 338,276 336,294 C333,312 318,314 300,313 C280,314 264,310 268,290', 7, C.skinDeep)
      + eye(238, 226, e, L) + eye(362, 226, e, L)
      + (s.glasses ? lens(238, 226, 1, s.glasses === 'dark', -1) + lens(362, 226, 1, s.glasses === 'dark', 1) + line('M284,202 Q300,190 316,202', 13, C.frame) : '')
      + hair.front() + brow(236, 170, -1, e.brow[0], e.brow[1]) + brow(364, 170, 1, e.brow[2], e.brow[3]) + locks.front();
  },
  q: (e, L, s) => {
    const sk = 'M198,250 C178,140 228,92 314,92 C392,92 428,144 424,210 C423,236 431,254 427,276 C424,302 420,322 411,342 C396,392 358,424 316,424 C262,424 224,384 208,332 C202,304 200,278 198,250 Z';
    return part(sk, C.skin,
      fill('M216,350 C232,394 270,424 316,424 C358,424 396,392 411,342 C420,322 424,302 427,276 C412,330 372,390 318,392 C274,392 238,372 216,350 Z', C.skinShade, 0.75)
      + fill('M212,320 C236,346 268,330 292,322 C322,306 366,304 392,322 C404,328 416,326 420,312 C410,372 366,424 316,424 C262,424 224,384 212,320 Z', C.stubble, 0.27) + fill('M214,190 C262,206 300,186 322,160 L380,140 C390,170 408,184 426,196 L416,140 L310,108 L214,150 Z', C.skinShade, 0.55))
      + mouth(e.mouth, 348, 0.86) + fill('M288,348 Q350,382 404,346 L392,384 Q348,396 300,384 Z', C.skinDeep, 0.35) + stache(352, s.stache ?? e.stache, e.wide || 0, 1, 0.62)
      + eye(282, 226, e, [L[0] + 0.2, L[1]]) + eye(388, 226, e, [L[0] + 0.2, L[1]], 0.74)
      + part('M350,218 C356,252 386,274 384,296 C382,314 360,316 344,313 C330,312 322,304 326,292', C.skin, fill('M352,300 C364,306 378,304 384,294 C383,314 360,316 344,313 Z', C.skinShade), 1) + line('M352,214 C356,252 387,274 385,296 C383,314 360,316 344,313 C330,312 322,304 326,292', 7, C.skinDeep)
      + (s.glasses ? lens(282, 226, 1, s.glasses === 'dark', -1) + lens(388, 226, 0.76, s.glasses === 'dark', 1) + line('M328,202 Q340,190 352,202 M226,190 L206,204', 13, C.frame) : '')
      + ear(204, 272, 0.9) + line('M212,262 q14,4 8,18', 5, C.skinDeep) + hair.q() + brow(280, 170, -1, e.brow[0], e.brow[1]) + brow(388, 170, 1, e.brow[2], e.brow[3], 0.74) + locks.q();
  },
  side: (e, L, s) => {
    const sk = 'M206,250 C190,150 236,92 318,92 C374,92 404,126 408,176 C410,196 406,206 411,216 C415,224 411,232 413,240 C420,258 448,278 446,296 C444,310 426,314 412,313 C415,324 414,332 409,340 C417,352 415,364 406,369 C411,378 409,386 402,394 C398,416 372,426 340,424 C300,420 262,396 246,356 C224,330 210,290 206,250 Z';
    const m = s.stache ?? e.stache, wd = e.wide || 0, tx = 316 - 16 * wd, ty = 374 - 60 * m;
    const st = `M424,318 C398,302 360,312 342,${n1(338 - 8 * m)} Q328,${n1(356 - 22 * m)} ${tx},${n1(ty)} Q336,${n1(388 - 30 * m)} 360,${n1(378 - 6 * m)} Q396,372 422,352 Q431,334 424,318 Z`;
    const open = {o: 1, laugh: 1}[e.mouth];
    return part(sk, C.skin,
      fill('M246,356 C262,396 300,420 340,424 C372,426 398,416 402,394 C370,404 318,396 288,366 C268,344 262,310 264,290 L238,336 Z', C.skinShade, 0.75) + fill('M284,320 C312,344 344,320 372,316 L412,316 L409,340 C417,352 415,364 406,369 C411,378 409,386 402,394 C398,416 372,426 340,424 C306,420 276,376 284,320 Z', C.stubble, 0.27) + fill('M330,196 C350,176 380,166 408,170 L404,146 L360,130 L320,160 Z', C.skinShade, 0.55))
      + (open ? part('M352,372 Q384,368 408,362 Q412,398 384,404 Q358,402 352,372 Z', '#7a1f2b', e.mouth === 'laugh' ? fill('M358,374 L406,366 L406,378 L362,384 Z', '#fff') : '', 7) : line(e.mouth === 'wave' ? 'M364,388 Q376,376 388,384 T406,376' : e.mouth === 'smirk' || e.mouth === 'lip' ? 'M360,378 Q384,396 406,376' : 'M368,384 L404,382', 8))
      + part(st, C.stache, fill(`M422,344 Q392,364 360,${n1(368 - 6 * m)} Q342,${n1(374 - 26 * m)} ${tx + 8},${n1(ty)} Q336,${n1(388 - 30 * m)} 360,${n1(378 - 6 * m)} Q396,372 422,352 Z`, C.stacheDeep), 9) + line([0, 20, 40].map((v) => `M${406 - v},${322 + v * 0.1} q-8,${n1(8 - 8 * m)} -13,${n1(22 - 14 * m)}`).join(' '), 5, C.stacheLight)
      + (wd ? line('M336,316 l-15,-13 M358,308 l-6,-16', 6) : '') + line('M428,300 Q416,294 414,306', 6, C.skinDeep)
      + eye(374, 226, e, [L[0] * 0.4 + 0.5, L[1]], 0.6) + (s.glasses ? lens(378, 226, 0.7, s.glasses === 'dark', 1) + line('M346,196 L268,212', 13, C.frame) : '')
      + ear(282, 262, -1) + line('M300,298 C301,316 306,330 314,340', 5, C.skinShade) + hair.side() + brow(370, 170, 1, e.brow[2], e.brow[3], 0.72) + locks.side();
  },
  back: () => ear(180, 264, -1) + ear(420, 264, 1) + part('M190,240 C190,340 230,412 300,412 C370,412 410,340 410,240 Z', C.skin, fill('M300,412 C370,412 410,340 410,240 L370,300 Z', C.skinShade)) + hair.back(),
};

const HL = (d, w = 6) => line(d, w, C.hairLight), HD = (d) => fill(d, C.hairDeep, 0.75);
const hair = {
  front: () => part('M182,268 C160,266 149,246 158,226 C134,216 130,190 145,173 C126,154 132,122 158,114 C156,84 186,58 218,63 C234,34 276,24 304,42 C334,20 386,28 402,58 C436,58 464,88 458,120 C482,136 484,168 462,184 C478,206 466,238 442,242 C444,262 432,272 420,266 C426,240 420,214 412,198 C400,186 396,166 400,148 C382,146 364,132 356,114 C342,102 326,100 316,108 C304,120 284,128 264,126 C254,142 234,150 214,142 C216,160 208,176 194,180 C200,210 198,250 182,268 Z', C.hair,
    HD('M182,266 C160,264 150,246 158,228 C172,222 178,204 192,196 C199,222 198,250 182,266 Z M420,266 C426,240 420,214 412,198 C424,196 440,202 452,190 C468,208 462,236 442,242 C444,260 432,270 420,266 Z')
    + HL('M304,106 C276,78 226,86 196,124 C182,144 186,160 172,176 M296,72 C262,50 222,66 204,92 M326,100 C360,78 410,96 426,132 C436,152 430,168 444,184 M334,68 C368,50 402,68 418,92 M172,206 C164,214 166,226 174,232 M250,112 C232,116 222,126 208,130 M392,122 C404,134 410,150 422,160')) + line('M374,40 C382,14 412,16 412,34 C410,48 392,48 392,36', 8, C.hair) + line('M190,68 C176,54 160,60 160,72 M446,96 C462,84 474,92 470,104 M448,240 C466,244 474,256 464,266 M158,226 C142,232 138,246 148,252', 6, C.hair),
  q: () => part('M206,258 C184,262 168,250 172,232 C148,224 144,200 163,184 C146,156 158,120 186,112 C188,76 228,52 260,62 C288,30 342,28 368,50 C406,46 438,74 436,106 C460,122 462,154 446,172 C452,190 446,206 434,210 C430,192 420,174 408,164 C394,156 388,140 390,126 C374,112 354,108 344,116 C332,128 312,138 292,136 C282,152 262,160 242,154 C246,176 236,196 220,200 C228,226 222,250 206,258 Z', C.hair,
    HD('M206,256 C186,260 172,248 174,234 C194,232 206,216 218,204 C227,226 221,248 206,256 Z')
    + HL('M334,120 C300,90 246,100 218,140 C204,162 208,180 194,196 M324,84 C286,58 240,76 222,106 M352,112 C378,96 410,112 420,142 M356,76 C386,64 412,84 420,104 M186,206 C178,214 180,226 188,232 M276,122 C258,126 250,138 238,142')) + line('M352,40 C360,14 390,16 390,34 C388,48 370,48 370,36', 8, C.hair) + line('M218,68 C204,54 188,60 188,72', 6, C.hair),
  side: () => part('M240,352 C212,346 198,322 206,298 C178,284 170,250 188,230 C164,204 172,160 202,150 C198,108 236,72 274,78 C298,44 352,42 376,66 C408,68 426,98 418,126 C426,138 424,154 412,160 C398,150 386,154 380,166 C362,164 346,178 340,196 C322,200 312,218 314,236 C312,256 306,272 296,276 C292,240 264,226 250,250 C242,274 252,302 254,322 C254,340 248,350 240,352 Z', C.hair,
    HD('M240,350 C212,344 200,322 207,300 C226,300 232,282 246,276 C248,296 254,308 254,322 C254,340 248,348 240,350 Z M296,274 C292,240 264,226 250,250 C256,226 284,220 300,232 C308,236 312,230 314,236 C312,256 306,270 296,274 Z')
    + HL('M392,130 C360,104 300,108 262,146 C238,172 240,196 220,216 M376,92 C340,70 284,82 252,116 M236,250 C222,262 226,282 236,290 M330,160 C308,170 300,188 286,198 M224,176 C208,188 210,204 220,212')) + line('M340,50 C348,24 378,26 378,44 C376,58 358,58 358,46', 8, C.hair) + line('M206,122 C190,112 178,120 180,132', 6, C.hair),
  back: () => part('M206,372 C184,366 176,346 184,326 C160,316 150,290 162,268 C140,252 134,216 150,196 C130,168 136,130 160,118 C158,84 188,58 220,64 C238,32 280,26 304,42 C334,22 384,30 402,60 C436,60 462,90 456,122 C478,140 482,174 462,194 C480,216 474,254 450,268 C460,292 448,318 424,326 C432,348 420,368 398,372 C388,392 362,396 346,384 C330,400 300,400 286,386 C266,398 236,392 206,372 Z', C.hair,
    HD('M206,370 C186,364 178,346 185,328 C210,352 250,350 286,362 C330,374 390,360 424,328 C430,348 420,366 398,370 C388,390 362,394 346,382 C330,398 300,398 286,384 C266,396 236,390 206,370 Z')
    + HL('M300,84 C262,68 214,86 194,128 M308,84 C350,66 402,88 420,130 M296,112 C262,122 236,152 232,190 M312,112 C350,124 372,152 376,194 M302,120 C292,160 306,200 296,240 M194,170 C180,200 190,226 206,244 M418,172 C432,200 422,228 408,246 M232,226 C222,258 240,280 236,310 M372,230 C384,262 364,284 370,312 M300,268 C290,300 308,322 300,346')) + line('M374,42 C382,16 412,18 412,36 C410,50 392,50 392,38', 8, C.hair),
};
// loose strands over the forehead, drawn above the eyebrows
const strand = (d, hl) => part(d, C.hair, '', 6) + HL(hl, 4);
const locks = {
  front: () => `<g transform="translate(0 -10)">` + strand('M312,112 C324,136 350,146 352,170 C353,188 338,194 331,184 C339,178 336,168 326,160 C312,150 304,134 302,118 Z', 'M314,128 C324,144 340,152 344,168') + strand('M286,126 C284,142 292,152 284,166 C278,174 266,170 268,161 C275,159 276,151 272,144 C270,137 272,130 276,126 Z', 'M280,134 C280,146 285,152 281,161') + '</g>',
  q: () => `<g transform="translate(0 -10)">` + strand('M346,122 C364,142 388,148 390,170 C390,186 377,190 371,181 C378,175 374,166 364,160 C348,152 338,140 334,128 Z', 'M350,134 C362,148 378,152 382,168') + strand('M314,138 C312,154 320,164 312,178 C306,186 294,182 296,173 C303,171 304,163 300,156 C298,149 300,142 304,138 Z', 'M308,146 C308,158 313,164 309,173') + '</g>',
  side: () => strand('M400,146 C416,160 424,176 416,192 C410,204 396,200 398,189 C406,186 406,176 398,170 C390,164 386,156 388,150 Z', 'M403,158 C412,168 414,178 410,188'),
};

// ------------------------------------------------------------------ bodies
const NECK = (x) => part(`M${x - 40},392 L${x - 44},452 Q${x},476 ${x + 44},452 L${x + 40},392 Z`, C.skin, fill(`M${x - 40},398 Q${x},444 ${x + 40},398 L${x + 43},452 Q${x + 20},464 ${x},464 Q${x - 26},456 ${x - 41},426 Z`, C.skinDeep, 0.7));
const ribs = (x0, x1, y0, y1) => { let d = ''; for (let x = x0; x <= x1; x += 15) d += `M${x},${y0} L${x},${y1} `; return line(d, 4, C.ink, ' stroke-opacity="0.45"'); };
const TORSO = {
  front: () => part('M240,444 C206,452 186,468 182,500 C188,560 190,620 190,696 C224,714 376,714 410,696 C410,620 412,560 418,500 C414,468 394,452 360,444 Z', C.jacket, fill('M372,456 C396,464 412,476 416,500 C411,560 409,620 409,694 C390,704 366,708 340,709 C362,640 374,540 372,456 Z', C.jacketShade) + fill('M200,560 C216,600 214,650 206,700 L191,694 C190,650 189,610 187,560 Z', C.jacketShade, 0.6) + fill('M214,470 C226,464 238,462 246,466 C232,500 226,540 226,580 C216,540 210,500 214,470 Z', C.jacketLight, 0.6))
    + part('M262,446 C268,474 332,474 338,446 C346,530 344,620 338,709 L264,709 C254,620 254,530 262,446 Z', C.shirt, fill('M314,466 C330,462 336,456 338,446 C346,530 344,620 338,708 L312,708 C322,630 322,540 314,466 Z', C.shirtShade) + fill('M262,450 C268,486 332,486 338,450 L340,474 C324,500 276,500 261,474 Z', C.shirtShade, 0.8), 8)
    + line('M276,560 Q296,572 318,560 M272,640 Q300,656 326,640', 5, C.shirtShade) + part('M190,672 L262,680 L262,709 C234,708 206,704 190,696 Z', C.jacketShade, '', 7) + part('M410,672 L340,680 L340,709 C368,708 394,704 410,696 Z', C.jacketShade, '', 7) + ribs(204, 252, 682, 700) + ribs(352, 400, 682, 700)
    + line('M216,592 L232,644 M386,592 L370,644', 7),
  q: () => part('M250,444 C214,452 200,470 198,502 C204,560 204,620 202,696 C238,714 372,714 404,694 C404,620 410,560 410,500 C408,470 392,452 366,444 Z', C.jacket, fill('M206,560 C226,610 226,660 218,703 L203,695 C205,650 205,610 203,560 Z', C.jacketShade, 0.7) + fill('M392,470 C404,480 409,490 409,502 C409,560 404,620 403,693 L380,702 C388,620 392,540 392,470 Z', C.jacketShade) + fill('M232,468 C244,462 258,462 266,466 C250,500 246,540 246,580 C236,540 228,500 232,468 Z', C.jacketLight, 0.6))
    + part('M296,448 C304,474 360,474 364,446 C376,530 376,620 370,708 L304,710 C292,620 290,530 296,448 Z', C.shirt, fill('M344,466 C358,462 363,456 364,446 C376,530 376,620 370,707 L346,708 C354,630 354,540 344,466 Z', C.shirtShade) + fill('M296,452 C304,486 360,486 364,450 L366,474 C352,500 306,500 295,474 Z', C.shirtShade, 0.8), 8)
    + part('M202,672 L302,682 L304,710 C262,710 222,706 202,696 Z', C.jacketShade, '', 7) + part('M404,670 L372,678 L370,708 C386,706 398,700 404,694 Z', C.jacketShade, '', 7) + ribs(216, 292, 684, 702) + line('M240,592 L258,644', 7),
  side: () => part('M268,444 C230,454 214,482 218,522 C226,580 232,632 238,694 C268,712 340,712 370,692 C376,630 390,574 384,520 C380,478 362,452 336,444 Z', C.jacket, fill('M222,556 C248,610 258,660 252,703 L239,694 C234,640 228,600 222,556 Z', C.jacketShade, 0.8) + fill('M356,474 C372,486 377,498 377,512 C381,570 374,630 371,690 L350,700 C362,620 364,540 356,474 Z', C.jacketShade))
    + part('M350,452 C376,466 388,494 386,524 C392,580 380,640 371,691 L358,698 C368,620 370,540 350,452 Z', C.shirt, '', 7) + part('M236,670 L362,678 L360,704 C318,710 262,710 236,694 Z', C.jacketShade, '', 7) + ribs(250, 350, 682, 700),
  back: () => part('M240,444 C206,452 186,468 182,500 C188,560 190,620 190,696 C224,714 376,714 410,696 C410,620 412,560 418,500 C414,468 394,452 360,444 Z', C.jacket, fill('M372,456 C396,464 412,476 416,500 C411,560 409,620 409,694 C390,704 366,708 340,709 C366,640 378,540 372,456 Z', C.jacketShade) + fill('M224,478 C240,470 262,470 270,474 C246,510 236,550 236,590 C224,550 218,510 224,478 Z', C.jacketLight, 0.6))
    + line('M192,520 Q300,560 408,520', 6) + line('M300,542 L300,670', 5, C.jacketShade) + line('M226,600 Q240,620 236,650 M374,600 Q360,620 364,650', 5, C.jacketShade) + part('M190,672 C240,684 360,684 410,672 L410,696 C376,714 224,714 190,696 Z', C.jacketShade, '', 7) + ribs(206, 400, 688, 704)
    + part('M236,436 C222,456 226,478 240,488 C280,502 320,502 360,488 C374,478 378,456 364,436 Z', C.jacketShade, fill('M240,440 C280,456 320,456 360,440 L364,452 C320,470 280,470 236,452 Z', C.jacket)),
};
const COLLAR = {
  front: () => part('M246,436 C222,452 220,484 242,506 L284,476 C266,466 254,452 252,438 Z', C.jacket, fill('M242,506 L284,476 L272,468 L236,496 Z', C.jacketShade), 9) + part('M354,436 C378,452 380,484 358,506 L316,476 C334,466 346,452 348,438 Z', C.jacketShade, '', 9),
  q: () => part('M268,436 C246,452 244,486 266,508 L318,476 C298,466 284,452 282,438 Z', C.jacket, fill('M266,508 L318,476 L304,468 L260,498 Z', C.jacketShade), 9) + part('M376,438 C394,454 394,480 382,500 L346,476 C362,466 370,452 372,438 Z', C.jacketShade, '', 9),
  side: () => part('M264,436 C250,454 252,478 270,492 L352,486 C356,466 350,448 342,436 Z', C.jacket, fill('M270,492 L352,486 L352,472 L262,478 Z', C.jacketShade), 9),
  back: () => '',
};
const HIPS = (x0, x1) => fill(`M${x0},676 L${x0},744 Q${lerp(x0, x1, 0.25)},752 ${lerp(x0, x1, 0.5)},750 Q${lerp(x0, x1, 0.75)},752 ${x1},744 L${x1},676 Z`, C.jeans) + fill(`M${x1 - 26},680 L${x1},680 L${x1},746 L${x1 - 22},748 Z`, C.jeansShade) + line(`M${x0},676 L${x0},746 M${x1},676 L${x1},746`, W);
const SEAT = () => part('M258,690 C250,730 262,762 300,764 C340,764 350,730 346,690 Z', C.jeans, fill('M262,730 C268,756 284,764 300,764 C336,764 348,736 346,700 C340,734 304,750 262,730 Z', C.jeansShade));

export function gabriel(s = {}) {
  const view = s.view || 'front', e = E[s.expr || 'neutral'], look = s.look || e.look || [0, 0], drop = s.drop || 0, o = [];
  const wk = s.walk, sw = wk != null ? Math.sin(wk) : 0;
  let aL = s.armL || (view === 'side' ? [-6, 6] : [14, 6]), aR = s.armR || (view === 'side' ? [2, 14] : [14, 6]), lL = s.legL || (view === 'side' ? [4, 0] : [3, 0]), lR = s.legR || (view === 'side' ? [-3, -3] : [3, 0]);
  if (wk != null) { aL = [34 * sw, 34 * sw + 26]; aR = [-34 * sw, -34 * sw + 26]; lL = [-28 * sw, -28 * sw - 26 * Math.max(0, Math.cos(wk))]; lR = [28 * sw, 28 * sw - 26 * Math.max(0, -Math.cos(wk))]; }
  if (view === 'side') {
    o.push(arm([318, 494], aL, 1, s.handL, true), leg([306, 726], lL, 1, true), leg([300, 726], lR, 1, true), lL[0] > 50 && lR[0] > 50 ? SEAT() : HIPS(265, 341), NECK(308), TORSO.side(), arm([298, 498], aR, 1, s.handR, true), COLLAR.side());
  } else if (view === 'q') {
    o.push(arm([392, 490], aR, 1, s.handR), leg([346, 724], lR, 1, true), leg([266, 724], lL, -1, true), HIPS(230, 382) + line('M306,746 L306,764', 7), NECK(314), TORSO.q(), arm([222, 494], aL, -1, s.handL), COLLAR.q());
  } else {
    const F = view === 'front';
    o.push(leg([254, 724], lL, -1, false), leg([346, 724], lR, 1, false), HIPS(218, 382) + line('M300,746 L300,764', 7), NECK(300), F ? '' : arm([206, 494], aL, -1, s.handL) + arm([394, 494], aR, 1, s.handR), TORSO[view](), F ? arm([206, 494], aL, -1, s.handL) + arm([394, 494], aR, 1, s.handR) : '', COLLAR[view]());
  }
  let head = HEAD[view](e, look, s);
  if ((e.sweat || s.sweat) && view !== 'back') head += part(`M${view === 'side' ? 330 : view === 'q' ? 450 : 468},${view === 'side' ? 190 : 258} q20,34 0,44 q-20,-10 0,-44 Z`, '#7fd4ff', '', 7);
  o.push(`<g transform="rotate(${s.tilt || 0} 300 430)">${head}</g>`);
  const inner = `<g transform="translate(16.5 ${n1(3 + drop)}) scale(0.945)">${o.join('')}</g>`; // soles on y = 880
  return s.flip ? `<g transform="translate(600 0) scale(-1 1)">${inner}</g>` : inner;
}
export const gabrielSVG = (s, w = 600, h = 900) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="${w}" height="${h}">${gabriel(s)}</svg>`;
