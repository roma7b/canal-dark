// Crash-test dummy, drawn in the units of the Gabriel engine (origin between the eyes, soles at y = 466) so it can sit in the
// same car and use the same billboard (createFigure). Writes only g, path and ellipse. draw({neck, armL, armR, legs, mood, crop}).
const INK = '#241a2c', SKIN = '#f3c34e', SHADE = '#d99a2e', JOINT = '#4a4f63';
const p = (d, f = 'none', w = 0, c = INK) => `<path d="${d}" fill="${f}" stroke="${w ? c : 'none'}" stroke-width="${w}"/>`;
const e = (x, y, a, b, f, w = 0, c = INK) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" stroke="${w ? c : 'none'}" stroke-width="${w}"/>`;
const g = (t, b) => `<g transform="${t}">${b}</g>`;
// the black-and-yellow target every dummy wears
const mark = (x, y, r) => e(x, y, r, r, '#fff6dc', 4) + p(`M${x} ${y} V${y - r} A${r} ${r} 0 0 1 ${x + r} ${y}Z M${x} ${y} V${y + r} A${r} ${r} 0 0 1 ${x - r} ${y}Z`, INK) + e(x, y, r, r, 'none', 4);
const limb = (len, w) => p(`M0 0 V${len}`, 'none', w + 9) + p(`M0 0 V${len}`, 'none', w, SKIN) + p(`M${-w * 0.28} 6 V${len - 6}`, 'none', w * 0.2, SHADE);
const arm = (side, a, b) => g(`translate(${side * 78} 128) rotate(${-side * a})`, limb(78, 30) + g(`translate(0 80) rotate(${-side * b})`, limb(66, 26) + e(0, 0, 14, 14, JOINT, 4) + e(0, 80, 19, 21, SKIN, 5)) + e(0, 0, 17, 17, JOINT, 4));
const leg = (side, a, b) => g(`translate(${side * 36} 252) rotate(${-side * a})`, limb(92, 40) + g(`translate(0 94) rotate(${side * b})`, limb(84, 34) + e(0, 0, 18, 18, JOINT, 4) + p('M-24 82 H30 Q46 86 44 116 H-26Z', JOINT, 5)));
const Dummy = {
  draw({neck = 0, armL = [10, 6], armR = [10, 6], legL = [3, 0], legR = [3, 0], mood = 'flat', crop = '', look = 0, tilt = 0} = {}) {
    const eyes = mood === 'out' ? p('M-46 -14 L-26 6 M-26 -14 L-46 6 M26 -14 L46 6 M46 -14 L26 6', 'none', 6) : [-1, 1].map((s) => e(s * 36, -4, 17, 19, '#fff', 5) + e(s * 36 + look * 7, -2, 7, 8, INK)).join('');
    const mouth = mood === 'out' ? p('M-24 52 Q0 40 24 52', 'none', 5) : mood === 'ok' ? p('M-26 46 Q0 64 26 46', 'none', 5) : p('M-24 50 H24', 'none', 5);
    const head = p('M-86 -34 C-88 -108 88 -108 86 -34 L82 44 C80 92 44 106 0 106 C-44 106 -80 92 -82 44Z', SKIN, 5) + p('M-82 40 C-78 90 -40 106 0 106 C44 106 80 92 82 44 Q40 90 -20 84 Q-60 78 -82 40Z', SHADE) + p('M-84 -46 H84', 'none', 3, SHADE) + mark(0, -72, 21) + mark(-78, 24, 19) + mark(78, 24, 19) + eyes + mouth;
    const ribs = [92, 104, 116].map((y) => e(0, y, 25, 9, JOINT, 4)).join('');
    const torso = p('M-76 118 Q0 98 76 118 L80 236 Q0 262 -80 236Z', SKIN, 5) + p('M-80 200 Q0 226 80 200 L80 236 Q0 262 -80 236Z', SHADE) + p('M0 112 V248 M-78 186 Q0 206 78 186', 'none', 3, SHADE) + mark(0, 164, 27);
    const legs = crop === 'bust' ? '' : leg(-1, ...legL) + leg(1, ...legR) + p('M-62 236 H62 L52 268 H-52Z', JOINT, 5);
    return `<g stroke-linecap="round" stroke-linejoin="round">${g(`rotate(${tilt})`, legs + ribs + torso + arm(-1, ...armL) + arm(1, ...armR) + g(`translate(0 100) rotate(${neck}) translate(0 -100)`, head))}</g>`;
  },
};
export default Dummy;
