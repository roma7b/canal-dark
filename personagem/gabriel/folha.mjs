// Renders the character sheet: node personagem/gabriel/folha.mjs -> personagem/gabriel/folha.png
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {COLORS, EXPRESSIONS, gabriel} from './gabriel.js';

const {chromium} = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const inter = fs.readFileSync(path.join(ROOT, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).toString('base64');
const fig = (s, x, y, w, crop = '0 0 600 900') => { const [, , a, b] = crop.split(' ').map(Number); return `<svg x="${x}" y="${y}" width="${w}" height="${(w * b) / a}" viewBox="${crop}" overflow="${crop === '0 0 600 900' ? 'visible' : 'hidden'}">${gabriel(s)}</svg>`; };
const PT = {confident: 'confiante', neutral: 'neutro', shock: 'susto', worried: 'preocupado', laugh: 'rindo', think: 'pensando', annoyed: 'irritado', proud: 'orgulhoso'};
const POSES = [
  ['conta para a câmera', {expr: 'confident', armL: [20, 14], armR: [62, 150], propR: 'point0'}],
  ['com o martelo', {expr: 'proud', armL: [30, 20], armR: [60, 150], propR: 'hammer'}],
  ['deu errado', {expr: 'shock', armL: [128, 158], armR: [128, 158]}],
  ['não sei', {expr: 'worried', armL: [48, 128], armR: [48, 128]}],
  ['aprendeu', {expr: 'laugh', armL: [18, 12], armR: [58, 158], propR: 'thumb'}],
];
const label = (t, x, y, size = 26, a = 'middle', c = '#1d1b2e') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${a}" fill="${c}">${t}</text>`;
let o = `<rect width="1600" height="1900" fill="#f7efe0"/><rect width="620" height="1040" fill="#167c8c"/><circle cx="310" cy="560" r="300" fill="#2ba3b3"/>`;
o += fig({expr: 'confident', armL: [22, 16], armR: [40, 128]}, 35, 150, 550);
o += label('GABRIEL', 310, 92, 76, 'middle', '#fff') + label('rascunho v1, para aprovar', 310, 130, 26, 'middle', '#d6f3f6');
EXPRESSIONS.forEach((e, i) => { const x = 660 + (i % 4) * 232, y = 90 + Math.floor(i / 4) * 330; o += `<rect x="${x}" y="${y}" width="212" height="280" rx="26" fill="#fff"/>` + fig({expr: e}, x + 6, y + 18, 200, '112 8 376 470') + label(PT[e], x + 106, y + 312, 26); });
o += label('EXPRESSÕES', 660, 62, 34, 'start') + label('NO CELULAR', 660, 806, 30, 'start') + label('SILHUETA', 1000, 806, 30, 'start') + label('ÓCULOS, SE PRECISAR', 1210, 806, 30, 'start');
[110, 76, 48].forEach((w, i) => { const x = 660 + [0, 140, 246][i]; o += `<rect x="${x}" y="832" width="${w + 16}" height="${w * 1.27 + 16}" rx="12" fill="#5f9ede"/>` + fig({expr: 'shock'}, x + 8, 840, w, '112 8 376 470'); });
o += `<g filter="url(#sil)">${fig({expr: 'confident', armL: [22, 16], armR: [40, 128]}, 1010, 822, 138)}</g>`;
['clear', 'dark'].forEach((g, i) => { o += `<rect x="${1210 + i * 180}" y="828" width="166" height="196" rx="20" fill="#fff"/>` + fig({expr: 'confident', glasses: g}, 1218 + i * 180, 836, 150, '112 8 376 470'); });
o += `<rect y="1040" width="1600" height="860" fill="#ffdca8"/>` + label('POSES', 40, 1106, 34, 'start');
POSES.forEach(([t, s], i) => { const x = 6 + i * 318; o += fig(s, x + 4, 1290 - 150, 318 - 8) + label(t, x + 159, 1660, 28); });
o += label('O bigode mostra o humor dele: cai na preocupação, empina no orgulho, arrepia no susto.', 800, 1742, 31);
['jacket', 'shirt', 'jeans', 'hair', 'stache', 'skin', 'iris'].forEach((k, i) => { o += `<rect x="${492 + i * 90}" y="1782" width="74" height="74" rx="18" fill="${COLORS[k]}" stroke="#1d1b2e" stroke-width="6"/>`; });
const html = `<style>@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,${inter})}body{margin:0}text{font-family:Inter;font-weight:900}</style><svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1900"><defs><filter id="sil"><feColorMatrix values="0 0 0 0 .11 0 0 0 0 .1 0 0 0 0 .18 0 0 0 1 0"/></filter></defs>${o}</svg>`;
// one mock frame of the video, to judge him in context
const scene = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5cc4ea"/><stop offset="1" stop-color="#0d4f8f"/></linearGradient><clipPath id="win"><path d="M150,700 L330,470 L930,470 L930,1080 L150,1080 Z"/></clipPath></defs>
<rect width="1080" height="1920" fill="#bfe6f7"/><rect y="390" width="1080" height="1530" fill="url(#w)"/><path d="M0,390 Q135,366 270,390 T540,390 T810,390 T1080,390" fill="none" stroke="#fff" stroke-width="16"/>
<path d="M-60,1150 L-60,1080 L60,760 L290,400 L1140,400 L1140,1560 L-60,1560 Z" fill="#e2412e" stroke="#1d1b2e" stroke-width="16"/><path d="M150,700 L330,470 L930,470 L930,1080 L150,1080 Z" fill="#123a5c"/>
<g clip-path="url(#win)"><rect x="640" y="640" width="260" height="500" rx="70" fill="#27466b" stroke="#1d1b2e" stroke-width="12"/><svg x="205" y="520" width="720" height="1080" viewBox="0 0 600 900" overflow="visible">${gabriel({expr: 'shock', armL: [92, 150], propL: 'hammer', armR: [70, 158], look: [-0.7, 0]})}</svg><rect y="900" width="1080" height="300" fill="#3fa3d8" opacity="0.5"/></g>
<path d="M150,700 L330,470 L930,470 L930,1080 L150,1080 Z" fill="#cfeaff" fill-opacity="0.13" stroke="#1d1b2e" stroke-width="26"/><path d="M520,520 L420,760 M600,520 L470,830" stroke="#fff" stroke-opacity="0.5" stroke-width="16" stroke-linecap="round"/>
<g stroke="#ffd54a" stroke-width="18" stroke-linecap="round"><path d="M262,640 l-70,-56 M236,716 l-92,-8 M330,560 l-34,-80"/></g><path d="M40,1250 L1080,1250" stroke="#1d1b2e" stroke-width="12"/><rect x="760" y="1160" width="190" height="46" rx="23" fill="#f7efe0" stroke="#1d1b2e" stroke-width="12"/>
${[[90, 1500, 34], [170, 1390, 20], [960, 1700, 40], [880, 1640, 22], [240, 1720, 28], [60, 640, 24], [1010, 300, 0]].map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q}" fill="#fff" fill-opacity="0.35" stroke="#fff" stroke-width="6"/>`).join('')}
<g font-size="92" text-anchor="middle" stroke="#1d1b2e" stroke-width="22" stroke-linejoin="round" paint-order="stroke"><text x="540" y="262" fill="#fff">I\u2019M IN A SINKING CAR.</text><text x="540" y="362" fill="#ffb23f">AGAIN.</text></g></svg>`;
const b = await chromium.launch(); const p = await b.newPage({viewport: {width: 1600, height: 1900}, deviceScaleFactor: 1.5});
await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.screenshot({path: path.join(HERE, 'folha.png')}); await p.setViewportSize({width: 1080, height: 1920}); await p.setContent(html.replace(/<svg[\s\S]*$/, '') + scene.replace(/\\u2019/g, '\u2019')); await p.evaluate(() => document.fonts.ready); await p.screenshot({path: path.join(HERE, 'cena-teste.png')}); await b.close();
