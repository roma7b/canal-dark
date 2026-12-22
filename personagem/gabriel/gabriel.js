// Gabriel, the animated host. DRAFT v1: not approved yet, do not animate with it.
// One pure function, no dependencies: gabriel(state) returns the inner SVG of a 600 x 900 drawing (feet at y = 880).
// Works the same in a browser, in Node, in Remotion and as a canvas texture (via a data: URL).
//
//   gabriel({expr: 'shock', armL: [140, 160], armR: [30, 20], look: [0.5, 0]})
//   gabrielSVG(state)  -> a complete <svg> string
//
// glasses: 'clear' or 'dark' (off by default). stache: overrides the moustache's mood, -1 droops, 0 rests, 1 curls up.
// Arms: [upper, lower] angles in degrees, 0 = hanging down, 90 = straight out to the side, 180 = up.

export const COLORS = {
  ink: '#1d1b2e', skin: '#f4bf9f', skinShade: '#d8957a', stubble: '#7d6a68', lip: '#d8747a', hair: '#35241f', hairLight: '#6a4a3e', stache: '#4a2e22', stacheLight: '#7a5240',
  iris: '#7fae97', jacket: '#f07f2d', jacketShade: '#cf6318', shirt: '#145a68', jeans: '#2e3a5f', shoe: '#ffffff', frame: '#14131f', lens: '#bff2ff',
};
export const EXPRESSIONS = ['confident', 'neutral', 'shock', 'worried', 'laugh', 'think', 'annoyed', 'proud'];
const C = COLORS, W = 11;
const rad = (d) => (d * Math.PI) / 180;
const path = (d, fill = 'none', o = {}) => `<path d="${d}" fill="${fill}" stroke="${o.stroke ?? C.ink}" stroke-width="${o.w ?? W}" stroke-linecap="round" stroke-linejoin="round"${o.x ? ` ${o.x}` : ''}/>`;
const oval = (x, y, a, b, fill, w = W, stroke = C.ink) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;

// open: eyelids 0..1.3 (he is always a bit sleepy), brow: [left inner dy, left outer dy, right inner dy, right outer dy], stache: mood, wide: bristling
const E = {
  neutral: {open: 0.68, brow: [0, 0, 0, 0], mouth: 'lip', stache: 0},
  confident: {open: 0.6, brow: [4, 2, -22, -32], mouth: 'smirk', stache: 0.75},
  shock: {open: 1.3, pupil: 0.6, brow: [-44, -30, -44, -30], mouth: 'o', stache: 0.42, wide: 1},
  worried: {open: 1.05, pupil: 0.85, brow: [-26, 6, -26, 6], mouth: 'wave', stache: -0.75, sweat: 1},
  laugh: {open: 0, brow: [-16, -8, -16, -8], mouth: 'laugh', stache: 0.6},
  think: {open: 0.8, brow: [6, 2, -18, -24], mouth: 'side', look: [0.7, -0.8], stache: 0.1},
  annoyed: {open: 0.42, brow: [16, 0, 16, 0], mouth: 'flat', stache: -0.3},
  proud: {open: 0, brow: [-18, -12, -18, -12], mouth: 'smirk', stache: 1},
};

const limb = (pts, wide, color) => {
  const d = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' L');
  return path(d, 'none', {w: wide + W * 2}) + path(d, 'none', {w: wide, stroke: color});
};
const hand = (x, y, side, a, prop) => {
  const t = `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(-side * a).toFixed(1)})`;
  const tool = prop === 'hammer' ? `<g transform="scale(${side} 1)">${path('M0,34 L0,-96', 'none', {w: 26})}${path('M0,34 L0,-96', 'none', {w: 9, stroke: '#ff3b2e'})}<rect x="-40" y="-128" width="80" height="38" rx="9" fill="#ff3b2e" stroke="${C.ink}" stroke-width="${W}"/>${path('M40,-116 L62,-109 L40,-102 Z', '#cfd6e4', {w: 8})}</g>` : '';
  if (prop === 'thumb') return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${path('M0,0 L0,-48', 'none', {w: 36})}${path('M0,0 L0,-48', 'none', {w: 15, stroke: C.skin})}<rect x="-28" y="-22" width="56" height="50" rx="20" fill="${C.skin}" stroke="${C.ink}" stroke-width="${W}"/></g>`;
  if (tool) return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${side * 28})">${tool}${oval(0, 0, 26, 25, C.skin)}</g>`;
  return `<g transform="${t}">${tool}${oval(0, 6, 25, 26, C.skin)}${prop === 'point' ? path(`M0,24 L0,62`, 'none', {w: 32}) + path('M0,16 L0,62', 'none', {w: 11, stroke: C.skin}) : ''}</g>`;
};
const arm = (side, [a1, a2], prop) => {
  const s = [300 + side * 92, 480], e = [s[0] + side * 98 * Math.sin(rad(a1)), s[1] + 98 * Math.cos(rad(a1))], h = [e[0] + side * 92 * Math.sin(rad(a2)), e[1] + 92 * Math.cos(rad(a2))];
  return limb([s, e, h], 42, C.jacket) + limb([[lerp(e[0], h[0], 0.8), lerp(e[1], h[1], 0.8)], h], 34, C.jacketShade) + hand(h[0] + side * 14 * Math.sin(rad(a2)), h[1] + 14 * Math.cos(rad(a2)), side, a2, prop);
};
const lerp = (a, b, k) => a + (b - a) * k;

const lipLow = 'M268,374 Q300,386 332,374 Q324,402 300,402 Q276,402 268,374 Z';
const mouths = {
  lip: () => path(lipLow, C.lip, {w: 8}),
  smirk: () => path('M262,378 Q306,398 340,364 Q334,404 300,404 Q272,402 262,378 Z', C.lip, {w: 8}),
  flat: () => path('M268,384 L332,384', 'none', {w: 10}),
  side: () => path('M284,386 Q312,376 338,384', 'none', {w: 10}),
  wave: () => path('M258,390 Q274,372 292,388 T328,388 T344,380', 'none', {w: 9}),
  o: () => oval(300, 392, 25, 30, '#7a1f2b', 9),
  laugh: () => path('M244,362 L356,362 Q350,428 300,428 Q250,428 244,362 Z', '#7a1f2b', {w: 9}) + path('M254,362 L346,362 L343,382 L257,382 Z', '#ffffff', {w: 0, stroke: 'none'}) + `<ellipse cx="300" cy="414" rx="30" ry="12" fill="#e8707e"/>`,
};
// the moustache: one side drawn from the middle out, tips following the mood
const stache = (m, wide = 0) => {
  const side = (d) => { const X = (v) => (300 + d * v).toFixed(1), tx = 108 + 26 * wide + 6 * Math.max(0, m), ty = 372 - 70 * m; return `M300,330 C${X(24)},308 ${X(64)},314 ${X(86)},${340 - 10 * m} Q${X(100)},${356 - 22 * m} ${X(tx)},${ty} Q${X(98)},${388 - 30 * m} ${X(66)},${378 - 8 * m} Q${X(30)},${374} 300,362 Z`; };
  let o = path(side(-1), C.stache, {w: 10}) + path(side(1), C.stache, {w: 10}) + path('M300,334 L300,358', 'none', {w: 16, stroke: C.stache});
  for (const d of [-1, 1]) o += path([20, 42, 64].map((v) => `M${300 + d * v},${334 + v * 0.05} q${d * 10},${10 - 8 * m} ${d * 14},${26 - 16 * m}`).join(' '), 'none', {w: 6, stroke: C.stacheLight});
  if (wide) for (const d of [-1, 1]) o += path(`M${300 + d * 96},${322 - 20 * m} l${d * 20},-16 M${300 + d * 70},318 l${d * 8},-20`, 'none', {w: 7});
  return o;
};

export function gabriel(s = {}) {
  const name = s.expr || 'neutral', e = E[name], [lx, ly] = s.look || e.look || [0, 0], o = [];
  // legs and shoes
  const st = s.stance ?? 0;
  for (const d of [-1, 1]) {
    o.push(limb([[300 + d * 40, 690], [300 + d * (46 + st), 838]], 46, C.jeans));
    o.push(`<g transform="translate(${300 + d * (46 + st)} 0) scale(${d} 1)">${path('M-32,872 Q-36,832 0,830 Q24,832 44,850 Q58,872 40,872 Z', C.shoe)}</g>`);
  }
  // body: bomber jacket open over a teal shirt
  o.push(path('M206,476 Q214,438 262,430 L338,430 Q386,438 394,476 L404,680 Q404,712 372,712 L228,712 Q196,712 196,680 Z', C.jacket));
  o.push(path('M262,430 L300,470 L338,430 L330,712 L270,712 Z', C.shirt, {w: 8}));
  o.push(path('M196,676 L404,676', 'none', {w: 8}), path('M232,560 l0,52 M368,560 l0,52', 'none', {w: 8}));
  o.push(path('M250,428 Q236,470 276,500 L300,462 Z', C.jacketShade, {w: 9}), path('M350,428 Q364,470 324,500 L300,462 Z', C.jacketShade, {w: 9}));
  o.push(arm(-1, s.armL || [18, 12], s.propL), arm(1, s.armR || [18, 12], s.propR));
  // head
  const h = [];
  for (const d of [-1, 1]) h.push(oval(300 + d * 132, 262, 24, 32, C.skin), path(`M${300 + d * 134},250 q${d * 8},12 0,24`, 'none', {w: 6, stroke: C.skinShade}));
  h.push(path('M170,220 Q166,100 300,98 Q434,100 430,220 L430,330 Q424,406 368,434 Q300,456 232,434 Q176,406 170,330 Z', C.skin));
  h.push(`<path d="M177,300 Q196,352 232,338 Q300,300 368,338 Q404,352 423,300 L424,332 Q418,402 364,428 Q300,448 236,428 Q182,402 176,332 Z" fill="${C.stubble}" fill-opacity="0.3"/>`);
  h.push(path('M286,424 Q300,430 314,424', 'none', {w: 6, stroke: C.skinShade}));
  h.push((mouths[e.mouth])());
  h.push(stache(s.stache ?? e.stache, e.wide));
  h.push(path('M318,214 Q322,262 336,288 Q344,314 314,314 L286,314 Q262,312 268,292', C.skin, {w: 9, stroke: C.skinShade}));
  // eyes: green, heavy lids
  const fx = 66, fy = 226;
  for (const d of [-1, 1]) {
    const x = 300 + d * fx;
    if (e.open === 0) { h.push(path(`M${x - 30},${fy + 8} Q${x},${fy - 24} ${x + 30},${fy + 8}`, 'none', {w: 12})); continue; }
    const big = Math.max(1, e.open), pu = e.pupil || 1, px = x + lx * 13, py = fy + 3 + ly * 11;
    h.push(oval(x, fy, 37 * big, 33 * big, '#ffffff', 9), oval(px, py, 18 * pu, 18 * pu, C.iris, 5), `<circle cx="${px}" cy="${py}" r="${9 * pu}" fill="${C.ink}"/><circle cx="${px + 6}" cy="${py - 7}" r="${4.5 * pu}" fill="#fff"/>`);
    if (e.open < 1) { const y = fy - 36 + (1 - e.open) * 74; h.push(`<path d="M${x - 42},${fy - 20} Q${x - 36},${fy - 42} ${x},${fy - 42} Q${x + 36},${fy - 42} ${x + 42},${fy - 20} L${x + 41},${y.toFixed(1)} L${x - 41},${y.toFixed(1)} Z" fill="${C.skinShade}"/>`, path(`M${x - 40},${y.toFixed(1)} L${x + 40},${y.toFixed(1)}`, 'none', {w: 11})); }
  }
  if (s.glasses) for (const d of [-1, 1]) {
    const x = 300 + d * fx, dk = s.glasses === 'dark';
    h.push(`<path d="M${x - d * 48},${fy - 42} L${x + d * 60},${fy - 48} Q${x + d * 62},${fy + 6} ${x + d * 42},${fy + 38} Q${x},${fy + 52} ${x - d * 34},${fy + 36} Q${x - d * 48},${fy + 10} ${x - d * 48},${fy - 42} Z" fill="${dk ? '#1a2f45' : C.lens}" fill-opacity="${dk ? 1 : 0.1}" stroke="${C.frame}" stroke-width="17" stroke-linejoin="round"/>`, path(`M${x - 24},${fy - 26} l-12,24${dk ? ` M${x},${fy - 28} l-22,46` : ''}`, 'none', {w: 7, stroke: 'rgba(255,255,255,0.8)'}));
    if (d === 1) h.push(path(`M${300 - 18},${fy - 26} Q300,${fy - 38} ${300 + 18},${fy - 26}`, 'none', {w: 15, stroke: C.frame}));
  }
  // dark curls, parted in the middle, falling to the temples
  h.push(path('M300,108 Q276,94 250,110 Q254,132 226,136 Q228,160 200,160 Q206,188 184,190 Q190,226 164,228 Q144,232 150,206 Q126,196 138,170 Q116,152 138,130 Q128,100 160,92 Q164,60 200,62 Q218,34 254,46 Q280,24 312,42 Q344,26 368,50 Q404,46 414,78 Q446,82 444,116 Q470,134 456,162 Q474,186 452,204 Q456,232 434,232 Q412,228 416,190 Q394,188 400,160 Q372,160 374,136 Q346,132 350,110 Q324,94 300,108 Z', C.hair));
  h.push(path('M168,204 q-20,-16 0,-32 q18,-4 16,14 M186,148 q-24,-18 2,-38 q24,-4 18,18 M226,102 q-20,-22 8,-36 q24,0 18,20 M432,204 q20,-16 0,-32 q-18,-4 -16,14 M414,148 q24,-18 -2,-38 q-24,-4 -18,18 M374,102 q20,-22 -8,-36 q-24,0 -18,20 M300,98 L302,56', 'none', {w: 8, stroke: C.hairLight}));
  h.push(path('M378,50 q8,-34 34,-24 q20,14 0,28 q-18,2 -14,-14', 'none', {w: 10, stroke: C.hair}));
  const [li, lo, ri, ro] = e.brow, by = fy - 60;
  h.push(path(`M${300 - 26},${by + li} Q${300 - 70},${by - 10 + (li + lo) / 2} ${300 - 106},${by + 8 + lo}`, 'none', {w: 24, stroke: C.hair}), path(`M${300 + 26},${by + ri} Q${300 + 70},${by - 10 + (ri + ro) / 2} ${300 + 106},${by + 8 + ro}`, 'none', {w: 24, stroke: C.hair}));
  if (e.sweat || s.sweat) h.push(path('M462,250 Q484,288 462,298 Q441,288 462,250 Z', '#7fd4ff', {w: 8}));
  o.push(`<g transform="rotate(${s.tilt || 0} 300 440)">${h.join('')}</g>`);
  return o.join('');
}
export const gabrielSVG = (s, w = 600, h = 900) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="${w}" height="${h}">${gabriel(s)}</svg>`;
