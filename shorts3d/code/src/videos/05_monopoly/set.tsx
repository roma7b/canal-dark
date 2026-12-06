// Monopoly set: the grocery interior closed off by a wallpapered parlor wall (the family game around a table under a hanging lamp),
// the grocery front re-lettered as a dry-goods shop with sidewalk tables where boards are drawn by hand, First National Bank re-signed
// as the U.S. Patent Office (1904) and a game company (1935), and the wharf set turned into the Atlantic City boardwalk.
// The board is a generic one in the style of the 1904 Landlord's Game patent drawing: no trademarked artwork.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {lookToon} from '../../engine/look/look';
import {drawPlaque, INK} from '../../engine/look/draw';
import {useMats, Set, type Mats} from '../../engine/kits/grocery/store';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {Car, ThingsView} from '../../engine/kits/downtown/street';
import {pop} from '../../engine/core/clock';
import {PT, FB, HZ, SKA, SKB, BWT, type Stage} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};

const FONT = '"Archivo Black", Impact, sans-serif', SERIF = 'Georgia, "DejaVu Serif", serif';
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
const R = (s: number) => () => ((s = (s * 16807 + 11) % 2147483647) / 2147483647);
/** the board, 1904-patent style: a ring of plain squares, a railroad mid-side, four labelled corners, the title in the middle.
 *  sketch = pencil on paper (hand-drawn copies) */
const paintBoard = (g: CanvasRenderingContext2D, sketch: boolean) => {
  const S = 512, c = 74, n = 7, q = (S - 2 * c) / n, rnd = R(sketch ? 7 : 3);
  const ink = sketch ? '#4a4a58' : INK, wob = (v: number) => v + (sketch ? (rnd() - 0.5) * 3 : 0);
  g.fillStyle = sketch ? '#f7f3e8' : '#efe2c2'; g.fillRect(0, 0, S, S);
  if (!sketch) { g.fillStyle = '#e4d3ac'; g.fillRect(c, c, S - 2 * c, S - 2 * c); }
  g.strokeStyle = ink; g.lineWidth = sketch ? 3 : 5; g.lineCap = 'round';
  const line = (x0: number, y0: number, x1: number, y1: number) => { g.beginPath(); g.moveTo(wob(x0), wob(y0)); g.lineTo(wob(x1), wob(y1)); g.stroke(); };
  for (const o of [8, c]) { const a = o, b = S - o; line(a, a, b, a); line(b, a, b, b); line(b, b, a, b); line(a, b, a, a); }
  for (let i = 1; i < n; i++) { const v = c + i * q; line(v, 8, v, c); line(v, S - c, v, S - 8); line(8, v, c, v); line(S - c, v, S - 8, v); }
  line(c, 8, c, c); line(S - c, 8, S - c, c); line(c, S - c, c, S - 8); line(S - c, S - c, S - c, S - 8);
  // a railroad mid-side, a few squares with a little house or a price tick
  const mid = c + 3 * q;
  g.lineWidth = sketch ? 2 : 3;
  for (const [x, y, w, h] of [[mid, 8, q, c - 8], [mid, S - c, q, c - 8], [8, mid, c - 8, q], [S - c, mid, c - 8, q]] as [number, number, number, number][]) {
    const vert = h > w; for (let k = 1; k < 5; k++) vert ? line(x + 6, y + (h * k) / 5, x + w - 6, y + (h * k) / 5) : line(x + (w * k) / 5, y + 6, x + (w * k) / 5, y + h - 6);
    vert ? (line(x + w * 0.35, y + 4, x + w * 0.35, y + h - 4), line(x + w * 0.65, y + 4, x + w * 0.65, y + h - 4)) : (line(x + 4, y + h * 0.35, x + w - 4, y + h * 0.35), line(x + 4, y + h * 0.65, x + w - 4, y + h * 0.65)); }
  for (let i = 0; i < n; i++) if (i !== 3) for (const side of [0, 1, 2, 3]) {
    const t = c + i * q + q / 2, [x, y] = side === 0 ? [t, 40] : side === 1 ? [S - 40, t] : side === 2 ? [S - t, S - 40] : [40, S - t];
    if ((i + side) % 3 === 0) { g.beginPath(); g.moveTo(x - 9, y + 6); g.lineTo(x - 9, y - 3); g.lineTo(x, y - 11); g.lineTo(x + 9, y - 3); g.lineTo(x + 9, y + 6); g.closePath(); if (!sketch) { g.fillStyle = '#b2391f'; g.fill(); } g.stroke(); }
    else { line(x - 12, y - 4, x + 12, y - 4); line(x - 8, y + 6, x + 8, y + 6); } }
  // corners
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  const corner = (x: number, y: number, a: string, b: string) => { g.font = sketch ? `italic 700 15px ${SERIF}` : `900 14px ${FONT}`; g.fillText(a, x, y - 9); g.fillText(b, x, y + 9); };
  corner(41, 41, 'PUBLIC', 'PARK'); corner(S - 41, 41, 'GO TO', 'JAIL'); corner(S - 41, S - 41, 'MOTHER', 'EARTH'); corner(41, S - 41, '', 'JAIL');
  if (sketch) { g.font = `italic 700 34px ${SERIF}`; g.fillText('the Landlord’s', S / 2, S / 2 - 20); g.fillText('Game', S / 2, S / 2 + 22); return; }
  g.strokeStyle = '#8a5a30'; g.lineWidth = 4; g.strokeRect(c + 34, c + 120, S - 2 * c - 68, S - 2 * c - 240);
  g.fillStyle = '#7a2a1a'; g.font = `900 22px ${FONT}`; g.fillText('THE', S / 2, S / 2 - 40); g.font = `900 40px ${FONT}`; g.fillText('LANDLORD’S', S / 2, S / 2 - 4); g.fillText('GAME', S / 2, S / 2 + 38);
};
const drawBoard = (sketch: boolean) => canvasTex(512, 512, (g) => paintBoard(g, sketch));
const drawPuff = (rgb: string, a: number) => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(0.6, `rgba(${rgb},${a * 0.7})`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const drawBill = () => canvasTex(256, 128, (g) => { g.fillStyle = '#9fc49a'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#3f6a3a'; g.lineWidth = 8; g.strokeRect(8, 8, 240, 112);
  g.beginPath(); g.ellipse(128, 64, 30, 36, 0, 0, 7); g.lineWidth = 5; g.stroke(); g.fillStyle = '#3f6a3a'; g.font = `900 44px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 128, 66);
  g.font = `900 26px ${FONT}`; g.fillText('100', 44, 36); g.fillText('100', 212, 96); });
const drawSack = () => canvasTex(128, 128, (g) => { g.fillStyle = '#3a2a1a'; g.font = `900 104px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 64, 70); });
const drawWallpaper = () => canvasTex(256, 256, (g) => { g.fillStyle = '#e8dcbc'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#b8c49c'; for (let x = 0; x < 256; x += 64) g.fillRect(x + 26, 0, 12, 256);
  g.fillStyle = '#a8805a'; for (let y = 16; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y + 8); g.lineTo(x, y + 16); g.lineTo(x - 6, y + 8); g.closePath(); g.fill(); } });
const drawBooks = () => canvasTex(256, 256, (g) => { g.fillStyle = '#4a2a1a'; g.fillRect(0, 0, 256, 256); const rnd = R(11), C = ['#7a2a2a', '#2f4f6a', '#3f6a3a', '#a8742a', '#5a3a5a', '#efe2c2'];
  for (let s = 0; s < 4; s++) { let x = 8; const y1 = 60 + s * 64; while (x < 248) { const w = 10 + rnd() * 14, h = 34 + rnd() * 16; g.fillStyle = C[Math.floor(rnd() * C.length)]; g.fillRect(x, y1 - h, w, h); g.fillStyle = 'rgba(255,230,160,.5)'; g.fillRect(x + 2, y1 - h + 6, w - 4, 3); x += w + 2; }
    g.fillStyle = '#2a1810'; g.fillRect(0, y1, 256, 6); } });
const drawPicture = () => canvasTex(256, 200, (g) => { g.fillStyle = '#b8862e'; g.fillRect(0, 0, 256, 200); g.fillStyle = '#9fc0d8'; g.fillRect(16, 16, 224, 168); g.fillStyle = '#7aa04a'; g.fillRect(16, 130, 224, 54);
  g.fillStyle = '#f4ecdc'; g.fillRect(84, 74, 90, 62); g.fillStyle = '#b2391f'; g.beginPath(); g.moveTo(74, 78); g.lineTo(129, 38); g.lineTo(184, 78); g.closePath(); g.fill(); g.fillStyle = '#5a3420'; g.fillRect(120, 104, 18, 32); });
const drawRug = () => canvasTex(256, 192, (g) => { g.fillStyle = '#7a2a2a'; g.fillRect(0, 0, 256, 192); g.strokeStyle = '#e9b64a'; g.lineWidth = 8; g.strokeRect(14, 14, 228, 164); g.lineWidth = 3; g.strokeRect(28, 28, 200, 136);
  g.fillStyle = '#2f4f6a'; g.beginPath(); g.ellipse(128, 96, 60, 40, 0, 0, 7); g.fill(); g.fillStyle = '#e9b64a'; g.beginPath(); g.ellipse(128, 96, 24, 16, 0, 0, 7); g.fill(); });
/** shop windows: patent office lettering / the game company's display / the dry-goods window */
const drawPatentWin = () => canvasTex(384, 448, (g) => { g.fillStyle = '#1f2f3a'; g.fillRect(0, 0, 384, 448); g.fillStyle = 'rgba(255,255,255,0.07)'; g.beginPath(); g.moveTo(30, 0); g.lineTo(130, 0); g.lineTo(40, 448); g.lineTo(-60, 448); g.fill();
  g.textAlign = 'center'; g.fillStyle = '#e9b64a'; g.font = `900 52px ${FONT}`; g.fillText('PATENTS', 192, 170); g.strokeStyle = '#e9b64a'; g.lineWidth = 4; g.beginPath(); g.moveTo(70, 196); g.lineTo(314, 196); g.stroke();
  g.font = `900 30px ${FONT}`; g.fillStyle = '#f6e7b4'; g.fillText('INVENTIONS', 192, 246); g.fillText('MODELS', 192, 290); });
const drawToyWin = () => canvasTex(384, 448, (g) => { const gr = g.createLinearGradient(0, 0, 0, 448); gr.addColorStop(0, '#7a5a48'); gr.addColorStop(0.5, '#c89a6a'); gr.addColorStop(1, '#8a6040'); g.fillStyle = gr; g.fillRect(0, 0, 384, 448);
  g.fillStyle = '#5a3a2a'; g.fillRect(0, 230, 384, 12); g.fillRect(0, 392, 384, 56);
  const C = ['#b2391f', '#2f6f73', '#e9b64a', '#3f6a3a', '#7a4a6a']; for (let i = 0; i < 5; i++) { g.fillStyle = C[i]; g.fillRect(24 + i * 70, 150 - (i % 2) * 20, 60, 80 + (i % 2) * 20); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(30 + i * 70, 164 - (i % 2) * 20, 48, 8); }
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { g.fillStyle = (r + k) % 2 ? '#241726' : '#f2e3c0'; g.fillRect(60 + k * 30, 270 + r * 28, 30, 28); }
  g.fillStyle = '#b2391f'; g.beginPath(); g.arc(280, 330, 40, 0, 7); g.fill(); g.fillStyle = '#f2e3c0'; g.beginPath(); g.arc(280, 330, 14, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(240, 0); g.lineTo(300, 0); g.lineTo(140, 448); g.lineTo(80, 448); g.closePath(); g.fill(); });
const drawDryWin = () => canvasTex(512, 410, (g) => { const gr = g.createLinearGradient(0, 0, 0, 410); gr.addColorStop(0, '#7a5a48'); gr.addColorStop(0.5, '#c89a6a'); gr.addColorStop(1, '#8a6040'); g.fillStyle = gr; g.fillRect(0, 0, 512, 410);
  g.fillStyle = '#5a3a2a'; g.fillRect(0, 350, 512, 60);
  for (let i = 0; i < 6; i++) { g.fillStyle = ['#f4ecdc', '#e9d0a8', '#f4ecdc'][i % 3]; g.fillRect(40 + i * 72, 210, 56, 140); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(40 + i * 72, 210, 56, 10); }
  for (let i = 0; i < 9; i++) { g.save(); g.translate(70 + i * 44, 180); g.rotate(-0.3 + i * 0.07); g.fillStyle = ['#e9b64a', '#b2391f', '#2f6f73'][i % 3]; g.fillRect(-5, -70, 10, 70); g.fillStyle = '#241726'; g.fillRect(-5, -78, 10, 8); g.restore(); }
  g.textAlign = 'center'; g.fillStyle = '#f6e7b4'; g.font = `900 40px ${FONT}`; g.fillText('PAPER · INK', 256, 70);
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(300, 0); g.lineTo(380, 0); g.lineTo(180, 410); g.lineTo(100, 410); g.closePath(); g.fill(); });
const drawChalk = () => canvasTex(512, 384, (g) => {
  g.fillStyle = '#2d4036'; g.fillRect(0, 0, 512, 384); g.lineWidth = 18; g.strokeStyle = '#8a5a30'; g.strokeRect(9, 9, 494, 366);
  g.fillStyle = '#f4f1e6'; g.textAlign = 'center'; g.font = `900 62px ${FONT}`; g.fillText('GAME NIGHT', 256, 120);
  g.font = `900 44px ${FONT}`; g.fillText('BRING YOUR', 256, 220); g.fillText('OWN BOARD', 256, 290);
});
const drawBlade = (t: string) => canvasTex(512, 96, (g) => { g.fillStyle = '#2f6a46'; g.fillRect(0, 0, 512, 96); g.strokeStyle = '#f4f1e6'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 80);
  g.fillStyle = '#f4f1e6'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 58; g.font = `900 ${fs}px ${FONT}`; while (g.measureText(t).width > 460) { fs -= 2; g.font = `900 ${fs}px ${FONT}`; } g.fillText(t, 256, 52); });
const drawBoards = () => canvasTex(256, 256, (g) => { g.fillStyle = '#9a7048'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#8e663f' : '#a47a50'; g.fillRect(i * 32, 0, 30, 256); g.fillStyle = '#5e3e26'; g.fillRect(i * 32 + 30, 0, 2, 256); g.fillRect(i * 32, (i * 97) % 256, 30, 2); } });
const drawWater = () => canvasTex(256, 256, (g) => { g.fillStyle = '#3f86b0'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(220,240,255,0.4)'; g.lineWidth = 4; g.lineCap = 'round';
  for (let i = 0; i < 14; i++) { const x = (i * 71) % 256, y = (i * 37) % 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 6, x + 28, y); g.stroke(); } });
const drawStripes = () => canvasTex(256, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4ecdc' : '#c8432a'; g.fillRect(i * 32, 0, 32, 64); } });

type Extra = Record<'smoke' | 'wood' | 'woodD' | 'burlap' | 'gold' | 'iron' | 'red' | 'white' | 'cloth' | 'bill' | 'sack' | 'wall' | 'wain' | 'books' | 'picture' | 'rug' | 'shade' | 'cord' |
  'board' | 'paper' | 'pencil' | 'patentSign' | 'gamesSign' | 'patentWin' | 'toyWin' | 'boards' | 'water' | 'sand' | 'hull' | 'sail' | 'umb' | 'post' | 'bladeA' | 'bladeB' | 'lampG', THREE.Material>
  & {sketch: THREE.MeshBasicMaterial[]};
export const useSetData = () => {
  const m = useMats();
  return useMemo(() => {
    (m as any).sign = lookToon({map: drawPlaque([['DRY GOODS', 2.0, '#f6e7b4'], ['PAPER · PENS · INK', 0.9, '#e9b64a']], {w: 1024, h: 288, bg: '#5a2a3a', border: '#f6e7b4', inner: '#e9b64a', rivets: true}), emissive: '#1a0e12'});
    (m as any).sign2 = lookToon({map: drawPlaque([['PAPER', 1.3, '#f2e3c0'], ['PAINT', 1.3, '#f2e3c0'], ['PENCILS', 1.1, '#f2e3c0']], {w: 512, h: 640, bg: '#2f6f73', border: '#f2e3c0'})});
    (m as any).chalk = lookToon({map: drawChalk()});
    (m as any).disp = new THREE.MeshBasicMaterial({map: drawDryWin(), color: new THREE.Color(0.95, 0.92, 0.88)});
    const water = drawWater(); water.wrapS = water.wrapT = THREE.RepeatWrapping; water.repeat.set(40, 26);
    const boards = drawBoards(); boards.wrapS = boards.wrapT = THREE.RepeatWrapping; boards.repeat.set(6, 5);
    const wall = drawWallpaper(); wall.wrapS = wall.wrapT = THREE.RepeatWrapping; wall.repeat.set(6, 2.2);
    const card = (map: THREE.Texture) => new THREE.MeshBasicMaterial({map, transparent: true, depthWrite: false, side: THREE.DoubleSide});
    const sk = drawBoard(true), sketch = [0, 1, 2].map(() => { const t = sk.clone(); t.needsUpdate = true; return new THREE.MeshBasicMaterial({map: t, color: new THREE.Color(0.93, 0.92, 0.9)}); });
    const x: Extra = {
      smoke: card(drawPuff('230,230,230', 0.6)),
      wood: lookToon({color: '#8a5a32'}), woodD: lookToon({color: '#5e3e26'}), burlap: lookToon({color: '#c8a060'}), gold: lookToon({color: '#f2c23a', emissive: '#7a5410'}),
      iron: lookToon({color: '#34323a'}), red: lookToon({color: '#b2391f'}), white: lookToon({color: '#f4ecdc'}), cloth: lookToon({color: '#2f5a3a'}),
      bill: new THREE.MeshBasicMaterial({map: drawBill(), side: THREE.DoubleSide, color: new THREE.Color(0.92, 0.92, 0.9)}),
      sack: new THREE.MeshBasicMaterial({map: drawSack(), transparent: true, alphaTest: 0.4, depthWrite: false}),
      wall: lookToon({map: wall}), wain: lookToon({color: '#6a3a22'}), books: lookToon({map: drawBooks()}), picture: lookToon({map: drawPicture()}), rug: lookToon({map: drawRug()}),
      shade: new THREE.MeshBasicMaterial({color: '#ffd98a', side: THREE.DoubleSide, toneMapped: false}), cord: lookToon({color: '#241726'}),
      board: lookToon({map: drawBoard(false), emissive: '#1a140a'}), paper: lookToon({color: '#f7f3e8'}), pencil: lookToon({color: '#e9b64a'}),
      patentSign: lookToon({map: drawPlaque([['U.S. PATENT OFFICE', 1.5, '#f6e7b4']], {w: 1024, h: 192, bg: '#27384a', border: '#f6e7b4', inner: '#e9b64a'}), emissive: '#0e141a'}),
      gamesSign: lookToon({map: drawPlaque([['GAMES & TOYS CO.', 1.5, '#fff1c8']], {w: 1024, h: 192, bg: '#7a2a2a', border: '#fff1c8', inner: '#e9b64a'}), emissive: '#1a0a0a'}),
      patentWin: new THREE.MeshBasicMaterial({map: drawPatentWin(), color: new THREE.Color(0.95, 0.92, 0.88)}), toyWin: new THREE.MeshBasicMaterial({map: drawToyWin(), color: new THREE.Color(0.95, 0.92, 0.88)}),
      boards: lookToon({map: boards}), water: lookToon({map: water}), sand: lookToon({color: '#e8d4a4'}), hull: lookToon({color: '#2f4f6a'}), sail: lookToon({color: '#f4ecd6'}),
      umb: lookToon({map: drawStripes(), side: THREE.DoubleSide}), post: lookToon({color: '#2f4a3a'}),
      bladeA: lookToon({map: drawBlade('BOARDWALK'), emissive: '#0a140e'}), bladeB: lookToon({map: drawBlade('ATLANTIC AVE'), emissive: '#0a140e'}), lampG: lookToon({color: '#fff3c8', emissive: '#a08a50'}),
      sketch,
    };
    return {m, x};
  }, [m]);
};
type D = ReturnType<typeof useSetData>;
type P = {d: D; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};
type V3 = [number, number, number];
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 18), plane = new THREE.PlaneGeometry(1, 1), sph = new THREE.SphereGeometry(1, 14, 10);
const shadeG = new THREE.CylinderGeometry(0.12, 0.34, 0.26, 20, 1, true), umbG = new THREE.ConeGeometry(1, 0.35, 8, 1, true);
const B: React.FC<{m: THREE.Material | THREE.Material[]; p: V3; s: V3; g?: THREE.BufferGeometry; r?: V3; sh?: boolean}> = ({m, p, s, g = box, r, sh = true}) =>
  <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const face = (cam: THREE.Vector3, p: V3) => Math.atan2(cam.x - p[0], cam.z - p[2]);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** a hand-painted sign on a post (one or two lines), popping in with k */
const plaqueCache = new Map<string, THREE.Material>();
const plaqueMat = (a: string, b: string) => { const key = a + '|' + b; if (!plaqueCache.has(key)) plaqueCache.set(key, lookToon({map: drawPlaque(b ? [[a, 1.5, '#b2391f'], [b, 1.5, INK]] : [[a, 1, '#b2391f']], {w: 768, h: 384, bg: '#f4ecd6', border: '#241726'}), emissive: '#2a2418'})); return plaqueCache.get(key)!; };
const Plaque: React.FC<{p: V3; a: string; b: string; k: number; s?: number; x: Extra; cam: THREE.Vector3}> = ({p, a, b, k, s = 1, x, cam}) => k <= 0 ? null : (<group position={p} rotation={[0, face(cam, p) * 0.6, 0.04]} scale={pop(k) * s}>
  <B m={x.woodD} p={[0, 0.6, -0.03]} s={[0.06, 1.2, 0.05]} />
  <B m={[x.woodD, x.woodD, x.woodD, x.woodD, plaqueMat(a, b), x.woodD]} p={[0, 1.42, 0]} s={[1.1, 0.55, 0.03]} />
</group>);

/** house slots along the inside of the ring (board-local x/z on a 0.72 board) */
const HOUSES: [number, number][] = Array.from({length: 12}, (_, i) => { const side = i % 4, t = [-0.17, 0.02, 0.2][Math.floor(i / 4)], r = 0.24;
  return side === 0 ? [t, r] : side === 1 ? [r, -t] : side === 2 ? [-t, -r] : [-r, t]; });
const BS = 0.72, PILE: V3 = [PT[0] + 0.5, 0.78, PT[2] - 0.15];
/** the parlor: wallpaper wall closing the store, bookcases over the can pyramids, a hutch over the counter, rug, table, board, houses, the
 *  landlord's pile of money and the rent flying into it, the hanging lamp */
const Parlor: React.FC<{x: Extra; st: Stage; f: number}> = ({x, st, f}) => {
  const nH = Math.floor(st.houses), fr = st.houses - nH, nP = Math.min(9, Math.round(st.pile * 7));
  const from: V3[] = [[PT[0] - 0.75, 1.05, PT[2] + 0.2], [PT[0] + 0.75, 1.05, PT[2] + 0.25]];
  return (<group>
    <B m={x.wall} p={[0, 1.8, -2.2]} s={[7.9, 3.6, 0.1]} />
    <B m={x.wain} p={[0, 0.45, -2.13]} s={[7.9, 0.9, 0.06]} /><B m={x.woodD} p={[0, 0.92, -2.1]} s={[7.9, 0.06, 0.1]} />
    <B m={x.picture} p={[-0.1, 2.2, -2.13]} s={[1.0, 0.78, 0.04]} />
    {[-2.2, 2.2].map((px) => <group key={px} position={[px, 0, -1.4]}><B m={x.woodD} p={[0, 0.85, 0]} s={[0.92, 1.7, 0.72]} />
      <B m={[x.woodD, x.woodD, x.woodD, x.woodD, x.books, x.woodD]} p={[0, 0.85, 0.02]} s={[0.84, 1.56, 0.7]} /></group>)}
    <group position={[-2.4, 0, 1.6]}><B m={x.woodD} p={[0, 0.9, 0]} s={[1.8, 1.8, 0.92]} /><B m={[x.woodD, x.woodD, x.woodD, x.woodD, x.books, x.woodD]} p={[0, 1.3, 0]} s={[1.6, 0.8, 0.95]} /></group>
    <B m={x.rug} g={plane} p={[PT[0], 0.006, PT[2] + 0.1]} s={[3.0, 2.2, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
    <group position={PT}>
      <B m={x.wood} p={[0, 0.72, 0]} s={[1.3, 0.06, 0.9]} />
      {[[-0.58, -0.38], [0.58, -0.38], [-0.58, 0.38], [0.58, 0.38]].map(([a, b], i) => <B key={i} m={x.woodD} p={[a, 0.35, b]} s={[0.06, 0.7, 0.06]} />)}
      <B m={x.board} g={plane} p={[-0.1, 0.756, 0]} s={[BS, BS, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
      {HOUSES.slice(0, nH + (fr > 0 ? 1 : 0)).map(([hx, hz], i) => <group key={i} position={[-0.1 + hx, 0.76, hz]} scale={i < nH ? 1 : pop(fr)}>
        <B m={x.red} p={[0, 0.025, 0]} s={[0.05, 0.05, 0.05]} /><B m={x.red} p={[0, 0.06, 0]} s={[0.042, 0.042, 0.052]} r={[0, 0, Math.PI / 4]} />
      </group>)}
    </group>
    {Array.from({length: nP}, (_, i) => <group key={'p' + i} position={[PILE[0] + ((i % 3) - 1) * 0.11, PILE[1], PILE[2] + (Math.floor(i / 3) - 1) * 0.2]}>
      {Array.from({length: 3 + (i * 7) % 5}, (_, j) => <B key={j} m={x.bill} p={[0, j * 0.014, 0]} s={[0.1, 0.012, 0.18]} r={[0, (j * 0.7 + i) % 0.4, 0]} sh={j === 0} />)}
    </group>)}
    {st.flow > 0 && Array.from({length: 8}, (_, i) => { const t = (f * 0.05 + i / 8) % 1, a = from[i % 2], p = lerp3(a, [PILE[0], PILE[1] + 0.05, PILE[2]], t);
      return <mesh key={'fl' + i} geometry={plane} material={x.bill} position={[p[0], p[1] + Math.sin(t * Math.PI) * 0.45, p[2]]} rotation={[t * 5 + i, t * 3, i]} scale={[0.14, 0.07, 1]} />; })}
    <B m={x.cord} g={cyl} p={[PT[0], 3.05, PT[2]]} s={[0.012, 1.1, 0.012]} sh={false} />
    <mesh geometry={shadeG} material={x.shade} position={[PT[0], 2.42, PT[2]]} />
    <B m={x.lampG} g={sph} p={[PT[0], 2.36, PT[2]]} s={[0.07, 0.07, 0.07]} sh={false} />
  </group>);
};

/** a sidewalk table with a sheet of paper on which a board is being drawn (k 0..1), pencil at the drawing edge */
const SketchTable: React.FC<{x: Extra; p: V3; k: number; mat: THREE.MeshBasicMaterial; f: number}> = ({x, p, k, mat, f}) => {
  mat.map!.repeat.set(Math.max(0.001, k), 1); mat.map!.offset.set(0, 0);
  const W = 0.8, D = 0.62, edge = -W / 2 + W * k;
  return (<group position={p}>
    <B m={x.wood} p={[0, 0.72, 0]} s={[1.0, 0.05, 0.76]} />
    {[[-0.44, -0.33], [0.44, -0.33], [-0.44, 0.33], [0.44, 0.33]].map(([a, b], i) => <B key={i} m={x.woodD} p={[a, 0.35, b]} s={[0.05, 0.7, 0.05]} />)}
    <B m={x.paper} g={plane} p={[0, 0.748, 0]} s={[W, D, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
    {k > 0 && <mesh geometry={plane} material={mat} position={[-W / 2 + (W * k) / 2, 0.75, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[W * k, D, 1]} />}
    {k > 0 && k < 1 && <B m={x.pencil} g={cyl} p={[edge, 0.82, Math.sin(f * 0.9) * 0.18]} s={[0.018, 0.22, 0.018]} r={[0.5, 0, -0.4]} sh={false} />}
  </group>);
};

/** the Atlantic City boardwalk: plank deck, railing, sand, umbrellas, ocean, a boat; the street-name sign pops in with k */
const Boardwalk: React.FC<{x: Extra; st: Stage; f: number}> = ({x, st, f}) => {
  (x.water as THREE.MeshToonMaterial).map?.offset.set(f * 0.0006, f * 0.0009);
  const z0 = HZ - 4.5, k = st.streetSigns;
  return (<group>
    <B m={x.water} g={plane} p={[0, -0.06, HZ - 80]} s={[320, 152, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
    {[-1, 1].map((sx) => <B key={sx} m={x.water} g={plane} p={[sx * 40, -0.06, HZ + 8]} s={[60, 25, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />)}
    <B m={x.sand} g={plane} p={[0, -0.04, z0 - 4]} s={[80, 8, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
    <B m={x.boards} p={[0, -0.15, HZ + 3]} s={[20, 0.3, 15]} />
    {Array.from({length: 17}, (_, i) => <B key={'rp' + i} m={x.white} p={[-10 + i * 1.25, 0.48, z0 + 0.15]} s={[0.07, 0.96, 0.07]} />)}
    <B m={x.white} p={[0, 0.96, z0 + 0.15]} s={[20, 0.07, 0.1]} /><B m={x.white} p={[0, 0.55, z0 + 0.15]} s={[20, 0.05, 0.06]} />
    {[[-4.2, -7.2, 0], [3.4, -8.6, 1], [7.6, -6.8, 2]].map(([ux, uz, i]) => <group key={'u' + i} position={[ux, 0, HZ + uz]}>
      <B m={x.woodD} g={cyl} p={[0, 0.9, 0]} s={[0.03, 1.8, 0.03]} sh={false} /><mesh geometry={umbG} material={x.umb} position={[0, 1.85, 0]} scale={[1.1, 1, 1.1]} castShadow /></group>)}
    <group position={[-9, -0.05, HZ - 22]} rotation={[0, 0.25, Math.sin(f * 0.05) * 0.02]}>
      <B m={x.hull} p={[0, 0.35, 0]} s={[4.2, 0.7, 1.4]} /><B m={x.white} p={[0, 0.72, 0]} s={[4.3, 0.08, 1.5]} />
      <B m={x.woodD} g={cyl} p={[0.8, 2.6, 0]} s={[0.06, 3.8, 0.06]} sh={false} /><B m={x.sail} p={[1.5, 2.6, 0]} s={[1.3, 2.6, 0.02]} />
    </group>
    {[-6.5, 6.5].map((lx) => <group key={'l' + lx} position={[lx, 0, z0 + 0.6]}><B m={x.post} g={cyl} p={[0, 1.6, 0]} s={[0.06, 3.2, 0.06]} /><B m={x.lampG} g={sph} p={[0, 3.3, 0]} s={[0.2, 0.2, 0.2]} sh={false} /></group>)}
    {k > 0 && <group position={[-1.6, 0, HZ - 3.6]} scale={[1, pop(k), 1]}>
      <B m={x.post} g={cyl} p={[0, 1.4, 0]} s={[0.05, 2.8, 0.05]} />
      <B m={[x.post, x.post, x.post, x.post, x.bladeA, x.bladeA]} p={[0, 3.18, 0]} s={[1.6, 0.3, 0.03]} />
      <B m={[x.post, x.post, x.post, x.post, x.bladeB, x.bladeB]} p={[0, 2.86, 0]} s={[1.6, 0.3, 0.03]} r={[0, 0.5, 0]} />
    </group>}
  </group>);
};

export const SetBefore: React.FC<P> = ({d, f, st, cam, tod}) => {
  const x = d.x, office = st.office;
  return (<>
    <Set m={d.m} f={f} /><Town tod={tod} /><StreetClock hours={st.clock} />
    {st.cars.map((c, i) => <Car key={i} c={c} />)}
    <ThingsView t={st.things} f={f} cam={cam} />
    {/* First National Bank re-signed: board over its sign, panels over its two display windows */}
    {office && <>
      <B m={office === 'patent' ? x.patentSign : x.gamesSign} p={[FB, 3.62, 4.28]} s={[5.1, 0.95, 0.06]} />
      {[-1.675, 1.675].map((dx) => <B key={dx} m={office === 'patent' ? x.patentWin : x.toyWin} g={plane} p={[FB + dx, 1.68, 4.165]} s={[1.85, 2.15, 1]} sh={false} />)}
    </>}
    {st.parlor && <Parlor x={x} st={st} f={f} />}
    {st.easel && <group position={st.easel} rotation={[0, face(cam, st.easel) * 0.5, 0]}>
      {[[-0.32, 0.12, 0.12], [0.32, 0.12, -0.12]].map(([lx, lz, rz], i) => <B key={i} m={x.woodD} p={[lx, 0.8, lz]} s={[0.05, 1.7, 0.05]} r={[-0.12, 0, rz]} />)}
      <B m={x.woodD} p={[0, 0.85, -0.28]} s={[0.05, 1.7, 0.05]} r={[0.3, 0, 0]} /><B m={x.woodD} p={[0, 0.82, 0.12]} s={[0.9, 0.05, 0.08]} />
      <B m={[x.woodD, x.woodD, x.woodD, x.woodD, x.board, x.woodD]} p={[0, 1.27, 0.08]} s={[0.8, 0.8, 0.03]} r={[-0.12, 0, 0]} />
    </group>}
    {st.sketch.length > 0 && !st.boardwalk && <>
      <SketchTable x={x} p={SKA} k={st.sketch[0]} mat={x.sketch[0]} f={f} />
      <SketchTable x={x} p={SKB} k={st.sketch[1] ?? 0} mat={x.sketch[1]} f={f + 20} />
    </>}
    {st.boardwalk && <><Boardwalk x={x} st={st} f={f} /><SketchTable x={x} p={BWT} k={1} mat={x.sketch[2]} f={f} /></>}
    {st.carry && <group position={st.carry} rotation={[0, face(cam, st.carry) * 0.7, 0.05]}>
      <B m={[x.woodD, x.woodD, x.woodD, x.woodD, x.board, x.woodD]} p={[0, 0, 0]} s={[0.5, 0.5, 0.03]} />
    </group>}
    {st.rain > 0 && Array.from({length: 46}, (_, i) => { const t = (f * 0.022 + i * 0.137) % 1, a = i * 2.39, r = 0.35 + (i % 7) * 0.22;
      return <mesh key={'r' + i} geometry={plane} material={x.bill} position={[FB - 0.2 + Math.cos(a) * r * 1.3, 4.6 - t * 4.6 * st.rain, 6.1 + Math.sin(a) * r * 0.7]} rotation={[t * 7 + i, t * 4 + i * 0.3, i]} scale={[0.2, 0.1, 1]} />; })}
    {st.bags > 0 && [[FB - 1.05, 6.4, 0], [FB + 0.7, 6.45, 1]].map(([bx, bz, i]) => <group key={'bg' + i} position={[bx, 0, bz]} scale={pop(clamp01(st.bags * 1.5 - i * 0.5))}>
      <B m={x.burlap} g={sph} p={[0, 0.36, 0]} s={[0.4, 0.37, 0.34]} /><B m={x.burlap} g={cyl} p={[0, 0.76, 0]} s={[0.09, 0.13, 0.09]} />
      <mesh geometry={plane} material={x.sack} position={[0, 0.38, 0.35]} scale={[0.4, 0.4, 1]} /></group>)}
    {st.signs.map((g, i) => <Plaque key={i} p={g.p} a={g.a} b={g.b} k={g.k} s={g.s} x={x} cam={cam} />)}
  </>);
};
export const SetAfter: React.FC<P> = () => null;
export type {Mats};
