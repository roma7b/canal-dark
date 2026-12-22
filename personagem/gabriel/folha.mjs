// Renders the character sheet and one mock video frame: node personagem/gabriel/folha.mjs -> folha.png, cena-teste.png
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {COLORS, EXPRESSIONS, gabriel} from './gabriel.js';

const {chromium} = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..'), INK = '#1d1b2e';
const inter = fs.readFileSync(path.join(ROOT, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).toString('base64');
const fig = (s, x, y, w, crop = '0 0 600 900') => { const [, , a, b] = crop.split(' ').map(Number); return `<svg x="${x}" y="${y}" width="${w}" height="${(w * b) / a}" viewBox="${crop}" overflow="${crop === '0 0 600 900' ? 'visible' : 'hidden'}">${gabriel(s)}</svg>`; };
const label = (t, x, y, size = 28, a = 'middle', c = INK) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${a}" fill="${c}">${t}</text>`;
const shadow = (x, y, w) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * 0.13}" fill="${INK}" opacity="0.2"/>`;
const HEAD = '120 10 360 418';
const PT = {confident: 'confiante', neutral: 'neutro (com sono)', shock: 'susto', worried: 'preocupado', laugh: 'rindo', think: 'pensando', annoyed: 'irritado', proud: 'orgulhoso'};
let o = `<rect width="1800" height="2520" fill="#f7efe0"/><rect width="1800" height="830" fill="#167c8c"/><rect y="700" width="1800" height="130" fill="#11626f"/>`;
o += label('GABRIEL', 60, 96, 78, 'start', '#fff') + label('rascunho v2, para aprovar', 62, 138, 28, 'start', '#cdeff3');
[['frente', {expr: 'confident', armR: [38, 128], handR: 'open'}], ['três quartos', {view: 'q'}], ['perfil', {view: 'side'}], ['costas', {view: 'back'}]].forEach(([t, s], i) => { const x = 60 + i * 425; o += shadow(x + 205, 738, 130) + fig(s, x, 135, 410) + label(t, x + 205, 800, 32, 'middle', '#fff'); });
o += label('EXPRESSÕES', 60, 900, 38, 'start');
EXPRESSIONS.forEach((e, i) => { const x = 60 + i * 212; o += `<rect x="${x}" y="924" width="196" height="236" rx="24" fill="#fff"/>` + fig({expr: e, view: i % 4 === 3 ? 'q' : 'front'}, x + 4, 934, 188, HEAD) + label(PT[e], x + 98, 1192, 21); });
o += `<rect y="1230" width="1800" height="1000" fill="#ffdca8"/>` + label('NO DIA A DIA', 60, 1296, 38, 'start');
const seat = `<rect x="150" y="700" width="230" height="60" rx="18" fill="#5fa58a" stroke="${INK}" stroke-width="10"/><rect x="130" y="470" width="56" height="290" rx="22" fill="#4c8a72" stroke="${INK}" stroke-width="10"/><path d="M170,760 L170,884 M360,760 L360,884" stroke="${INK}" stroke-width="14" stroke-linecap="round"/>`;
const POSES = [
  ['andando', {view: 'side', expr: 'confident', walk: 1.25}], ['café antes de falar', {view: 'side', expr: 'annoyed', legL: [88, 0], legR: [90, -4], armR: [34, 100], handR: 'mug', drop: -10}, seat],
  ['com o martelo', {view: 'q', expr: 'proud', armR: [58, 148], handR: 'hammer', armL: [24, 18]}], ['foi embora', {view: 'back', armL: [30, 20], armR: [16, 10], tilt: -4}],
  ['deu errado', {expr: 'shock', armL: [126, 160], armR: [126, 160], handL: 'open', handR: 'open'}], ['não sei', {expr: 'worried', armL: [40, 126], armR: [40, 126], handL: 'open', handR: 'open'}],
  ['olha isso', {view: 'q', expr: 'think', armR: [66, 98], handR: 'point', armL: [12, 8]}], ['aprendeu', {expr: 'laugh', armR: [44, 140], handR: 'thumb'}],
];
POSES.forEach(([t, s, back], i) => { const x = 40 + (i % 4) * 435, y = 1290 + Math.floor(i / 4) * 460; o += shadow(x + 200, y + 410, 80) + `<svg x="${x + 60}" y="${y}" width="280" height="420" viewBox="0 0 600 900" overflow="visible">${back || ''}${gabriel(s)}</svg>` + label(t, x + 200, y + 452, 27); });
o += label('CELULAR', 60, 2290, 30, 'start') + label('SILHUETA', 440, 2290, 30, 'start') + label('ÓCULOS, SE PRECISAR', 760, 2290, 30, 'start') + label('CORES', 1240, 2290, 30, 'start');
[118, 84, 54].forEach((w, i) => { const x = 60 + [0, 146, 256][i]; o += `<rect x="${x}" y="2312" width="${w + 12}" height="${w * 1.16 + 12}" rx="14" fill="#5f9ede"/>` + fig({expr: 'shock', view: i === 1 ? 'q' : 'front'}, x + 6, 2318, w, HEAD); });
o += `<g filter="url(#sil)">${fig({view: 'side', walk: 1.25}, 440, 2306, 124)}${fig({expr: 'confident', armR: [38, 128], handR: 'open'}, 566, 2306, 124)}</g>`;
['clear', 'dark'].forEach((g, i) => { o += `<rect x="${760 + i * 176}" y="2312" width="162" height="182" rx="20" fill="#fff"/>` + fig({expr: 'confident', glasses: g, view: i ? 'q' : 'front'}, 768 + i * 176, 2318, 146, HEAD); });
['jacket', 'jacketShade', 'shirt', 'jeans', 'hair', 'stache', 'skin', 'skinShade', 'iris', 'ink'].forEach((k, i) => { o += `<rect x="${1240 + (i % 5) * 98}" y="${2312 + Math.floor(i / 5) * 94}" width="82" height="80" rx="18" fill="${COLORS[k]}" stroke="${INK}" stroke-width="6"/>`; });
const css = `<style>@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,${inter})}body{margin:0}text{font-family:Inter;font-weight:900}</style>`;
const html = `${css}<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="2520"><defs><filter id="sil"><feColorMatrix values="0 0 0 0 .11 0 0 0 0 .1 0 0 0 0 .18 0 0 0 1 0"/></filter></defs>${o}</svg>`;
// one mock frame of the video, to judge him in context
const win = 'M120,720 L320,450 L960,450 L960,1110 L120,1110 Z';
const scene = `${css}<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5cc4ea"/><stop offset="1" stop-color="#0d4f8f"/></linearGradient><clipPath id="win"><path d="${win}"/></clipPath></defs>
<rect width="1080" height="1920" fill="#bfe6f7"/><rect y="390" width="1080" height="1530" fill="url(#w)"/><path d="M0,390 Q135,366 270,390 T540,390 T810,390 T1080,390" fill="none" stroke="#fff" stroke-width="16"/>
<path d="M-60,1150 L-60,1090 L40,780 L275,392 L1140,392 L1140,1560 L-60,1560 Z" fill="#e2412e"/><path d="M-60,1330 L1140,1290 L1140,1560 L-60,1560 Z" fill="#b92c1d"/><path d="M-60,1090 L40,780 L275,392 L1140,392 M-60,1560 L1140,1560" fill="none" stroke="${INK}" stroke-width="16"/><path d="${win}" fill="#123a5c"/>
<g clip-path="url(#win)"><rect x="690" y="640" width="290" height="560" rx="80" fill="#27466b" stroke="${INK}" stroke-width="12"/><svg x="235" y="486" width="680" height="1020" viewBox="0 0 600 900" overflow="visible">${gabriel({view: 'q', flip: true, expr: 'shock', armR: [64, 150], handR: 'hammer', armL: [50, 150], handL: 'open'})}</svg><rect y="985" width="1080" height="200" fill="#3fa3d8" opacity="0.55"/><path d="M0,985 H1080" stroke="#d9f2ff" stroke-width="10"/></g>
<path d="${win}" fill="#cfeaff" fill-opacity="0.1" stroke="${INK}" stroke-width="26"/><path d="M560,500 L455,760 M640,500 L505,840" stroke="#fff" stroke-opacity="0.35" stroke-width="16" stroke-linecap="round"/>
<g stroke="#ffd54a" stroke-width="18" stroke-linecap="round"><path d="M150,560 l-66,-60 M122,640 l-88,-14 M214,490 l-40,-80"/></g><path d="M40,1250 L1080,1236" stroke="${INK}" stroke-width="12"/><rect x="780" y="1160" width="190" height="46" rx="23" fill="#f7efe0" stroke="${INK}" stroke-width="12"/>
${[[90, 1640, 34], [170, 1720, 20], [960, 1740, 40], [880, 1660, 22], [520, 1800, 28], [44, 880, 20]].map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q}" fill="#fff" fill-opacity="0.3" stroke="#fff" stroke-width="6"/>`).join('')}
<g font-size="88" text-anchor="middle" stroke="${INK}" stroke-width="22" stroke-linejoin="round" paint-order="stroke"><text x="540" y="246" fill="#fff">I’M IN A SINKING CAR.</text><text x="540" y="342" fill="#ffb23f">AGAIN.</text></g></svg>`;
const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1800, height: 2520}, deviceScaleFactor: 1.5});
const shot = async (body, w, h, file) => { await p.setViewportSize({width: w, height: h}); await p.setContent(body); await p.evaluate(() => document.fonts.ready); await p.screenshot({path: path.join(HERE, file)}); };
await shot(html, 1800, 2520, 'folha.png'); await shot(scene, 1080, 1920, 'cena-teste.png'); await b.close();
