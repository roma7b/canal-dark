// Chicago set: the downtown street in the 1850s. A mud road, a plank boardwalk, and two hand-built brick buildings on the near
// side that can be jacked up: the Tremont House hotel and the Lake Street block of three shops. Plus the sewer pipes, the dirt
// bank of the new street grade, a wooden house rolling on logs, and the 1871 fire.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {lookToon} from '../../engine/look/look';
import {drawPlaque, INK} from '../../engine/look/draw';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {ThingsView} from '../../engine/kits/downtown/street';
import {pop} from '../../engine/core/clock';
import {HOTEL, BLOCK, NEXT, HX, BX, SHOPS, GUEST_WIN, HOUSE_Z, PIPE_Z, type Stage} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};

const FONT = '"Archivo Black", Impact, sans-serif';
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};
// browns and greys bypass lookColor (it lifts and saturates browns to orange): set raw
const tone = (hex: string, o: THREE.MeshToonMaterialParameters = {}, gloss = 0) => { const m = lookToon(o, gloss); m.color.set(hex); return m; };
const R = (s: number) => () => ((s = (s * 16807 + 11) % 2147483647) / 2147483647);
const PX = 72;   // facade texture pixels per metre

/** brick courses over a rect (px), each brick its own shade */
const bricks = (g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, base: string, mortar: string, seed: number) => {
  const rnd = R(seed), bh = 5, bw = 17; g.fillStyle = mortar; g.fillRect(x0, y0, w, h);
  for (let y = 0, row = 0; y < h; y += bh + 1, row++) for (let x = -(row % 2) * bw / 2; x < w; x += bw + 1) {
    const c = new THREE.Color(base); c.offsetHSL(0, 0, (rnd() - 0.5) * 0.08); g.fillStyle = '#' + c.getHexString(); g.fillRect(x0 + Math.max(0, x), y0 + y, Math.min(bw, w - x, bw + x), Math.min(bh, h - y)); }
};
/** a sash window (px rect): stone lintel and sill, white frame, dark glass with a sky glint; lit = warm interior instead */
const win = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, o: {arch?: boolean; lit?: boolean; curtain?: string} = {}) => {
  g.fillStyle = '#e8dcc0'; g.fillRect(x - 6, y - 12, w + 12, 12); g.fillRect(x - 5, y + h, w + 10, 8);
  g.fillStyle = '#f4f0e6'; g.fillRect(x, y, w, h);
  const gx = x + 5, gy = y + 5, gw = w - 10, gh = h - 10;
  if (o.lit) { const gr = g.createLinearGradient(0, gy, 0, gy + gh); gr.addColorStop(0, '#5a3a2a'); gr.addColorStop(1, '#2a1a14'); g.fillStyle = gr; g.fillRect(gx, gy, gw, gh); return; }
  const gr = g.createLinearGradient(gx, gy, gx + gw, gy + gh); gr.addColorStop(0, '#41597a'); gr.addColorStop(1, '#1f2a3c'); g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
  g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.moveTo(gx + gw * 0.15, gy + gh); g.lineTo(gx + gw * 0.55, gy); g.lineTo(gx + gw * 0.75, gy); g.lineTo(gx + gw * 0.35, gy + gh); g.fill();
  if (o.curtain) { g.fillStyle = o.curtain; g.fillRect(gx, gy, gw * 0.22, gh); g.fillRect(gx + gw * 0.78, gy, gw * 0.22, gh); }
  g.fillStyle = '#f4f0e6'; g.fillRect(gx, gy + gh / 2 - 3, gw, 6); g.fillRect(gx + gw / 2 - 2, gy, 4, gh);
  g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(x, y, w, h);
};
const signBoard = (g: CanvasRenderingContext2D, txt: string, cx: number, y: number, w: number, h: number, bg: string, fg: string) => {
  g.fillStyle = bg; g.fillRect(cx - w / 2, y, w, h); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(cx - w / 2 + 6, y + 6, w - 12, h - 12); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(cx - w / 2, y, w, h);
  g.fillStyle = fg; let px = h * 0.62; g.font = `900 ${px}px ${FONT}`; while (g.measureText(txt).width > w - 26) { px -= 2; g.font = `900 ${px}px ${FONT}`; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, cx, y + h / 2 + 2);
};
const WINX = [-2.85, -0.95, 0.95, 2.85];
/** the Tremont House front: stone ground floor with an arched entrance, three brick upper floors, the name band, a cornice */
const drawHotel = () => { const W = HOTEL.x1 - HOTEL.x0, H = HOTEL.h, w = Math.round(W * PX), h = Math.round(H * PX), Y = (m: number) => h - m * PX, X = (m: number) => (m + W / 2) * PX;
  return canvasTex(w, h, (g) => {
    bricks(g, 0, 0, w, h, '#9a4428', '#cdbb98', 7);
    // ground floor: rusticated stone
    g.fillStyle = '#d8cdb4'; g.fillRect(0, Y(3.4), w, 3.4 * PX); g.strokeStyle = 'rgba(80,60,40,0.35)'; g.lineWidth = 2;
    for (let y = 0.45; y < 3.4; y += 0.45) { g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(w, Y(y)); g.stroke(); }
    // entrance arch + doors, two shop-style windows each side
    g.fillStyle = '#e8dcc0'; g.beginPath(); g.moveTo(X(-0.9), Y(0)); g.lineTo(X(-0.9), Y(2.2)); g.arc(X(0), Y(2.2), 0.9 * PX, Math.PI, 0); g.lineTo(X(0.9), Y(0)); g.fill();
    g.fillStyle = '#4a2c1c'; g.beginPath(); g.moveTo(X(-0.7), Y(0)); g.lineTo(X(-0.7), Y(2.2)); g.arc(X(0), Y(2.2), 0.7 * PX, Math.PI, 0); g.lineTo(X(0.7), Y(0)); g.fill();
    g.strokeStyle = '#2a1810'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(0), Y(2.6)); g.stroke();
    g.fillStyle = '#e0b44a'; g.fillRect(X(-0.18), Y(1.1), 6, 6); g.fillRect(X(0.12), Y(1.1), 6, 6);
    for (const m of [-2.85, -1.85, 1.85, 2.85]) win(g, X(m) - 0.35 * PX, Y(2.8), 0.7 * PX, 1.9 * PX, {curtain: '#b2391f'});
    // name band
    signBoard(g, 'TREMONT HOUSE', X(0), Y(3.95), W * PX * 0.8, 0.5 * PX, '#241726', '#e9b64a');
    // stone floor bands + upper windows (the guest's window is a dark room: the guest stands in front of it)
    for (let fl = 0; fl < 3; fl++) { const base = 3.4 + fl * 3.0; g.fillStyle = '#e8dcc0'; g.fillRect(0, Y(base + 0.12), w, 0.12 * PX);
      WINX.forEach((m) => { const guest = fl === 0 && Math.abs(HX + m - GUEST_WIN[0]) < 0.1; win(g, X(m) - 0.5 * PX, Y(base + 0.8 + 1.7), 1.0 * PX, 1.7 * PX, {lit: guest, curtain: '#f2e3c0'});
        if (guest) g.clearRect(X(m) - 0.5 * PX + 5, Y(base + 0.8 + 1.7) + 5, 1.0 * PX - 10, 1.7 * PX - 10); }); }
    // cornice with dentils
    g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, w, 0.7 * PX); g.fillStyle = '#b8a888'; for (let x = 4; x < w; x += 14) g.fillRect(x, 0.5 * PX, 7, 0.14 * PX);
    g.fillStyle = INK; g.fillRect(0, 0.7 * PX - 3, w, 3);
  }); };
const SHOP_LOOK: {sign: string; bg: string; fg: string; brick: string; awn: [string, string]}[] = [
  {sign: 'DRY GOODS', bg: '#27493f', fg: '#f6e7b4', brick: '#b05a32', awn: ['#2f6f53', '#f2e3c0']},
  {sign: 'BOOTS', bg: '#7a2f2a', fg: '#fbf3e0', brick: '#c99a5a', awn: ['#c8432a', '#fbf3e0']},
  {sign: 'PRINTER', bg: '#2a3f6a', fg: '#f6e7b4', brick: '#7a3b2a', awn: ['#2a5f9a', '#f2e3c0']}];
const NEXT_LOOK: typeof SHOP_LOOK = [{sign: 'GROCER', bg: '#5a3a5a', fg: '#f2c23a', brick: '#a8502e', awn: ['#7a3b22', '#f2e3c0']}, {sign: 'SADDLES', bg: '#3f6a4a', fg: '#fbf3e0', brick: '#c99a5a', awn: ['#3f6a4a', '#fbf3e0']}];
/** a row of shop fronts (the Lake Street block, and its neighbour): display windows and doors below, two floors of windows, a street plate */
const drawBlock = (b = BLOCK, looks = SHOP_LOOK, plate = true) => { const W = b.x1 - b.x0, H = b.h, w = Math.round(W * PX), h = Math.round(H * PX), sw = w / looks.length, Y = (m: number) => h - m * PX;
  return canvasTex(w, h, (g) => {
    looks.forEach((s, i) => { const x0 = i * sw, cx = x0 + sw / 2; bricks(g, x0, 0, sw, h, s.brick, '#d8c9a8', 11 + i * 5);
      // shopfront: wood frame, display window with goods, door
      g.fillStyle = '#3a2a22'; g.fillRect(x0 + 6, Y(3.1), sw - 12, 3.1 * PX);
      const dx = i === 1 ? cx - 0.45 * PX : x0 + sw - 1.15 * PX;
      g.fillStyle = '#5a3a26'; g.fillRect(dx, Y(2.4), 0.9 * PX, 2.4 * PX); g.fillStyle = '#41597a'; g.fillRect(dx + 8, Y(2.25), 0.9 * PX - 16, 0.9 * PX); g.fillStyle = '#e0b44a'; g.fillRect(dx + 0.7 * PX, Y(1.1), 6, 6);
      const wx0 = i === 1 ? x0 + 12 : x0 + 12, wx1 = i === 1 ? dx - 8 : dx - 10; const gr = g.createLinearGradient(0, Y(2.7), 0, Y(0.5)); gr.addColorStop(0, '#5b6f8a'); gr.addColorStop(1, '#2a3446'); g.fillStyle = gr; g.fillRect(wx0, Y(2.7), wx1 - wx0, 2.2 * PX);
      if (i === 1) { g.fillRect(dx + 0.9 * PX + 8, Y(2.7), x0 + sw - 12 - (dx + 0.9 * PX + 8), 2.2 * PX); }
      const rnd = R(30 + i); for (let k = 0; k < 7; k++) { g.fillStyle = ['#c8432a', '#e9b64a', '#f2e3c0', '#3f9a8c', '#8a5a32'][k % 5]; const bx = wx0 + 6 + rnd() * (wx1 - wx0 - 30), by = Y(0.55) - (8 + rnd() * 40); g.fillRect(bx, by, 14 + rnd() * 12, Y(0.55) - by); }
      g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(x0 + 6, Y(3.1), sw - 12, 3.1 * PX);
      signBoard(g, s.sign, cx, Y(3.75), sw - 18, 0.55 * PX, s.bg, s.fg);
      for (let fl = 0; fl < 2; fl++) { const base = 3.9 + fl * 3.0; for (const m of [-0.62, 0.62]) win(g, cx + m * PX - 0.4 * PX, Y(base + 0.7 + 1.6), 0.8 * PX, 1.6 * PX, {curtain: ['#f2e3c0', '#d0607a', '#f2e3c0'][i]}); }
      g.fillStyle = '#e8dcc0'; g.fillRect(x0, 0, sw, 0.5 * PX); g.fillStyle = INK; g.fillRect(x0, 0.5 * PX - 3, sw, 3); g.fillRect(x0 + sw - 2, 0, 3, h);
    });
    if (!plate) return;
    // the street plate on the corner
    g.fillStyle = '#f4f0e6'; g.fillRect(14, Y(3.95), 1.0 * PX, 0.32 * PX); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(14, Y(3.95), 1.0 * PX, 0.32 * PX);
    g.fillStyle = INK; g.font = `900 ${0.2 * PX}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LAKE ST.', 14 + 0.5 * PX, Y(3.95) + 0.17 * PX);
  }); };
const drawMud = () => canvasTex(512, 512, (g) => { const rnd = R(5); g.fillStyle = '#4e3a28'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) { const x = rnd() * 512, y = rnd() * 512, r = 6 + rnd() * 40; g.fillStyle = rnd() > 0.5 ? 'rgba(90,66,44,0.35)' : 'rgba(40,28,18,0.3)'; g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(30,20,12,0.45)'; g.lineWidth = 7; for (const y of [150, 190, 330, 372]) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.03 + y) * 6); g.stroke(); }
  g.fillStyle = 'rgba(160,140,110,0.25)'; for (let i = 0; i < 900; i++) g.fillRect(rnd() * 512, rnd() * 512, 2, 2); }, true);
const drawDirt = () => canvasTex(256, 256, (g) => { const rnd = R(9); g.fillStyle = '#6a4e34'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) { g.fillStyle = rnd() > 0.5 ? 'rgba(130,100,70,0.5)' : 'rgba(50,34,22,0.45)'; g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 5, 2 + rnd() * 4); } }, true);
const drawPlanks = (base: string, vertical = false) => canvasTex(256, 256, (g) => { const rnd = R(13); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) { const c = new THREE.Color(base); c.offsetHSL(0, 0, (rnd() - 0.5) * 0.12); g.fillStyle = '#' + c.getHexString(); if (vertical) g.fillRect(i * 32 + 1, 0, 30, 256); else g.fillRect(0, i * 32 + 1, 256, 30); }
  g.fillStyle = 'rgba(30,18,10,0.6)'; for (let i = 0; i < 8; i++) { if (vertical) g.fillRect(i * 32, 0, 2, 256); else g.fillRect(0, i * 32, 256, 2); }
  g.fillStyle = 'rgba(30,18,10,0.5)'; for (let i = 0; i < 30; i++) g.fillRect(rnd() * 256, rnd() * 256, 3, 3); }, true);
const drawClap = () => canvasTex(512, 384, (g) => { g.fillStyle = '#efe4c8'; g.fillRect(0, 0, 512, 384); g.fillStyle = 'rgba(120,96,64,0.45)'; for (let y = 0; y < 384; y += 24) g.fillRect(0, y, 512, 4);
  // door + two windows (house front, 3.6 x 2.6 m)
  g.fillStyle = '#2f6f73'; g.fillRect(222, 160, 68, 224); g.fillStyle = '#e0b44a'; g.fillRect(276, 270, 7, 7); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(222, 160, 68, 224);
  for (const x of [70, 352]) { g.fillStyle = '#f4f0e6'; g.fillRect(x - 6, 120, 102, 124); g.fillStyle = '#41597a'; g.fillRect(x, 126, 90, 112); g.fillStyle = '#f4f0e6'; g.fillRect(x + 43, 126, 4, 112); g.fillRect(x, 180, 90, 4);
    g.fillStyle = '#2f6f73'; g.fillRect(x - 28, 120, 20, 124); g.fillRect(x + 98, 120, 20, 124); g.strokeStyle = INK; g.strokeRect(x - 6, 120, 102, 124); } });
const drawFlame = () => canvasTex(128, 256, (g) => { const gr = g.createRadialGradient(64, 190, 6, 64, 170, 120); gr.addColorStop(0, 'rgba(255,250,200,1)'); gr.addColorStop(0.3, 'rgba(255,200,60,0.95)'); gr.addColorStop(0.65, 'rgba(240,90,20,0.8)'); gr.addColorStop(1, 'rgba(200,40,10,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(64, 0); g.bezierCurveTo(100, 80, 128, 140, 116, 200); g.bezierCurveTo(104, 250, 24, 250, 12, 200); g.bezierCurveTo(0, 140, 28, 80, 64, 0); g.fill(); });
const drawPuff = (rgb: string, a: number) => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(0.6, `rgba(${rgb},${a * 0.7})`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const drawZ = () => canvasTex(128, 128, (g) => { g.font = `900 110px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = INK; g.strokeText('Z', 64, 68); g.fillStyle = '#f4f0e6'; g.fillText('Z', 64, 68); });
const drawStink = () => canvasTex(64, 256, (g) => { g.strokeStyle = 'rgba(120,170,60,0.9)'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); for (let y = 250; y > 6; y -= 4) g.lineTo(32 + Math.sin(y * 0.06) * 18, y); g.stroke(); });
const drawBow = () => canvasTex(256, 256, (g) => { g.fillStyle = '#141018'; g.beginPath(); g.ellipse(80, 90, 62, 38, -0.3, 0, 7); g.ellipse(176, 90, 62, 38, 0.3, 0, 7); g.fill();
  g.beginPath(); g.moveTo(118, 100); g.lineTo(84, 250); g.lineTo(112, 236); g.lineTo(128, 120); g.lineTo(144, 236); g.lineTo(172, 250); g.lineTo(138, 100); g.fill(); g.beginPath(); g.arc(128, 92, 22, 0, 7); g.fill(); });
const drawAwn = (a: string, b: string) => canvasTex(256, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 32, 0, 32, 64); } g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 54, 256, 10); });

type Extra = Record<'hotel' | 'block' | 'next' | 'awn3' | 'awn4' | 'room' | 'ember' | 'brickH' | 'brickB' | 'roof' | 'stone' | 'dark' | 'iron' | 'timber' | 'timberD' | 'mud' | 'puddle' | 'dirt' | 'planks' | 'walk' | 'retain' |
  'pipe' | 'pipeIn' | 'clap' | 'shingle' | 'chimney' | 'flame' | 'glow' | 'smoke' | 'dust' | 'zzz' | 'stink' | 'bow' | 'awn0' | 'awn1' | 'awn2' | 'wheel', THREE.Material>;
export const useSetData = () => useMemo(() => {
  const brick = (base: string, rep: [number, number]) => { const t = canvasTex(256, 256, (g) => bricks(g, 0, 0, 256, 256, base, '#cdbb98', 3), true); t.repeat.set(rep[0], rep[1]); return tone('#ffffff', {map: t}); };
  const rep = (t: THREE.Texture, a: number, b: number) => { t.repeat.set(a, b); return t; };
  const x: Extra = {
    hotel: tone('#ffffff', {map: drawHotel(), alphaTest: 0.5}), block: tone('#ffffff', {map: drawBlock()}), next: tone('#ffffff', {map: drawBlock(NEXT, NEXT_LOOK, false)}),
    awn3: lookToon({map: drawAwn(...NEXT_LOOK[0].awn)}), awn4: lookToon({map: drawAwn(...NEXT_LOOK[1].awn)}), room: tone('#5a4c5c', {side: THREE.BackSide}),
    ember: new THREE.MeshBasicMaterial({color: '#ffb040'}), brickH: brick('#9a4428', [1, 3.5]), brickB: brick('#a8502e', [1, 3]),
    roof: tone('#3a3236'), stone: tone('#e8dcc0'), dark: new THREE.MeshBasicMaterial({color: '#1a120e'}), iron: tone('#34323a', {}, 1),
    timber: tone('#8a6a48'), timberD: tone('#5a4230'), mud: tone('#ffffff', {map: rep(drawMud(), 10, 1.4)}), puddle: tone('#5e5236', {}, 1),
    dirt: tone('#ffffff', {map: rep(drawDirt(), 12, 4)}), planks: tone('#ffffff', {map: rep(drawPlanks('#9a7a54'), 6, 26)}), walk: tone('#ffffff', {map: rep(drawPlanks('#8a6a48', true), 40, 1)}),
    retain: tone('#ffffff', {map: rep(drawPlanks('#7a5a3e'), 20, 1)}), pipe: tone('#8a6450'), pipeIn: new THREE.MeshBasicMaterial({color: '#20140c'}),
    clap: tone('#ffffff', {map: drawClap()}), shingle: tone('#5a3a30'), chimney: tone('#9a4428'),
    flame: new THREE.MeshBasicMaterial({map: drawFlame(), transparent: true, depthWrite: false, side: THREE.DoubleSide}),
    glow: new THREE.MeshBasicMaterial({color: '#ff8a2a', transparent: true, opacity: 0.85}),
    smoke: new THREE.MeshBasicMaterial({map: drawPuff('40,34,36', 0.55), transparent: true, depthWrite: false, side: THREE.DoubleSide}),
    dust: new THREE.MeshBasicMaterial({map: drawPuff('150,118,84', 0.35), transparent: true, depthWrite: false, side: THREE.DoubleSide}),
    zzz: new THREE.MeshBasicMaterial({map: drawZ(), transparent: true, depthWrite: false}), stink: new THREE.MeshBasicMaterial({map: drawStink(), transparent: true, depthWrite: false, side: THREE.DoubleSide}),
    bow: new THREE.MeshBasicMaterial({map: drawBow(), transparent: true, alphaTest: 0.4}),
    awn0: lookToon({map: drawAwn(...SHOP_LOOK[0].awn)}), awn1: lookToon({map: drawAwn(...SHOP_LOOK[1].awn)}), awn2: lookToon({map: drawAwn(...SHOP_LOOK[2].awn)}),
    wheel: tone('#3a2a22'),
  };
  return {x};
}, []);
type D = ReturnType<typeof useSetData>;
type P = {d: D; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};
type V3 = [number, number, number];
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 24), plane = new THREE.PlaneGeometry(1, 1), circ = new THREE.CircleGeometry(1, 28);
const B: React.FC<{m: THREE.Material | THREE.Material[]; p: V3; s: V3; g?: THREE.BufferGeometry; r?: V3; sh?: boolean}> = ({m, p, s, g = box, r, sh = true}) =>
  <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const face = (cam: THREE.Vector3, p: V3) => Math.atan2(cam.x - p[0], cam.z - p[2]);

/** a hand-painted sign on a post (one or two lines), popping in with k */
const plaqueCache = new Map<string, THREE.Material>();
const plaqueMat = (a: string, b: string) => { const key = a + '|' + b; if (!plaqueCache.has(key)) plaqueCache.set(key, lookToon({map: drawPlaque(b ? [[a, 1.5, '#b2391f'], [b, 1.5, INK]] : [[a, 1, '#b2391f']], {w: 768, h: 384, bg: '#f4ecd6', border: '#241726'}), emissive: '#2a2418'})); return plaqueCache.get(key)!; };
const Plaque: React.FC<{p: V3; a: string; b: string; k: number; s?: number; x: Extra; cam: THREE.Vector3}> = ({p, a, b, k, s = 1, x, cam}) => k <= 0 ? null : (<group position={p} rotation={[0, face(cam, p) * 0.6, 0.04]} scale={pop(k) * s}>
  <B m={x.timberD} p={[0, 0.6, -0.03]} s={[0.06, 1.2, 0.05]} />
  <B m={[x.timberD, x.timberD, x.timberD, x.timberD, plaqueMat(a, b), x.timberD]} p={[0, 1.42, 0]} s={[1.1, 0.55, 0.03]} />
</group>);

/** what holds a lifted building up: the dark gap, timber needles, cribbing and a row of jackscrews whose bars turn */
const Jacks: React.FC<{x: Extra; x0: number; x1: number; z: number; lift: number; f: number}> = ({x, x0, x1, z, lift, f}) => {
  if (lift < 0.04) return null;
  const n = Math.max(2, Math.round((x1 - x0) / 0.62)), xs = Array.from({length: n}, (_, i) => x0 + 0.3 + (i * (x1 - x0 - 0.6)) / (n - 1));
  return (<group>
    <B m={x.dark} p={[(x0 + x1) / 2, lift / 2, (4.3 + z - 0.35) / 2]} s={[x1 - x0 - 0.1, lift, z - 0.35 - 4.3]} sh={false} />
    <B m={x.timberD} p={[(x0 + x1) / 2, lift - 0.12, z - 0.3]} s={[x1 - x0, 0.24, 0.3]} />
    {xs.map((jx, i) => <group key={i} position={[jx, 0, z - 0.25]}>
      <B m={x.timber} p={[0, 0.08, 0]} s={[0.34, 0.16, 0.34]} />
      <B m={x.iron} g={cyl} p={[0, 0.16 + (lift - 0.4) / 2, 0]} s={[0.07, Math.max(0.05, lift - 0.4), 0.07]} />
      <B m={x.iron} g={cyl} p={[0, lift - 0.3, 0]} s={[0.12, 0.08, 0.12]} />
      <group position={[0, 0.3 + (lift - 0.4) * 0.45, 0]} rotation={[0, f * 0.12 + i * 0.9, 0]}><B m={x.iron} p={[0, 0, 0]} s={[0.62, 0.035, 0.035]} /></group>
      {i % 2 === 1 && lift > 0.7 && Array.from({length: Math.floor((lift - 0.3) / 0.16)}, (_, k) => <B key={k} m={k % 2 ? x.timber : x.timberD} p={[0.31, 0.08 + k * 0.16, -0.05]} s={k % 2 ? [0.14, 0.15, 0.42] : [0.42, 0.15, 0.14]} />)}
    </group>)}
  </group>);
};

/** the Tremont House (lift = metres up on the screws); the guest's window has a real sill and jambs so the guest can lean in it */
const Hotel: React.FC<{x: Extra; lift: number; f: number; fire: number}> = ({x, lift, f, fire}) => {
  const W = HOTEL.x1 - HOTEL.x0, D = HOTEL.z - 4.2, H = HOTEL.h, [gx, gy] = GUEST_WIN;
  return (<group>
    <group position={[0, lift, 0]}>
      <B m={[x.brickH, x.brickH, x.roof, x.dark, x.hotel, x.brickH]} p={[HX, H / 2, 4.2 + D / 2]} s={[W, H, D]} />
      <B m={x.stone} p={[HX, H - 0.12, HOTEL.z + 0.18]} s={[W + 0.3, 0.3, 0.42]} />
      <B m={x.stone} p={[HX, 3.42, HOTEL.z + 0.06]} s={[W + 0.04, 0.16, 0.14]} />
      {/* the guest's window is cut out of the facade: a small warm room behind it, lit from inside; stone sill, jambs and lintel */}
      <B m={x.room} p={[gx, gy + 0.85, HOTEL.z - 0.72]} s={[1.0, 1.8, 1.4]} sh={false} />
      <pointLight position={[gx + 0.3, gy + 1.3, HOTEL.z - 0.5]} intensity={3} distance={3.2} decay={1.4} color={'#ffe2b8'} />
      <B m={x.stone} p={[gx, gy + 0.03, HOTEL.z + 0.2]} s={[1.4, 0.08, 0.44]} />
      {[-0.56, 0.56].map((dx) => <B key={dx} m={x.stone} p={[gx + dx, gy + 0.85, HOTEL.z + 0.12]} s={[0.14, 1.7, 0.26]} />)}
      <B m={x.stone} p={[gx, gy + 1.78, HOTEL.z + 0.12]} s={[1.4, 0.18, 0.28]} />
      {fire > 0 && <Fire x={x} f={f} k={fire} roofY={H} x0={HOTEL.x0} x1={HOTEL.x1} wins={[[HX - 2.85, 5.0], [HX + 2.85, 8.0], [HX - 0.95, 11.0], [HX + 0.95, 8.0], [HX - 2.85, 11.0]]} seed={1} />}
    </group>
    <Jacks x={x} x0={HOTEL.x0} x1={HOTEL.x1} z={HOTEL.z} lift={lift} f={f} />
  </group>);
};
const Next: React.FC<{x: Extra; f: number; fire: number}> = ({x, f, fire}) => { const W = NEXT.x1 - NEXT.x0, D = NEXT.z - 4.2, H = NEXT.h, sw = W / 2;
  return (<group>
    <B m={[x.brickB, x.brickB, x.roof, x.dark, x.next, x.brickB]} p={[(NEXT.x0 + NEXT.x1) / 2, H / 2, 4.2 + D / 2]} s={[W, H, D]} />
    <B m={x.stone} p={[(NEXT.x0 + NEXT.x1) / 2, H - 0.1, NEXT.z + 0.14]} s={[W + 0.2, 0.24, 0.34]} />
    {[x.awn3, x.awn4].map((m, i) => <group key={i} position={[NEXT.x0 + sw * (i + 0.5), 3.15, NEXT.z]}>
      <B m={m} p={[0, -0.25, 0.48]} s={[sw - 0.24, 0.05, 1.05]} r={[0.5, 0, 0]} />
      <B m={m} p={[0, -0.55, 0.94]} s={[sw - 0.24, 0.24, 0.03]} sh={false} />
    </group>)}
    {fire > 0 && <Fire x={x} f={f} k={fire} roofY={H} x0={NEXT.x0} x1={NEXT.x1} wins={[[NEXT.x0 + 1.0, 5.5], [NEXT.x1 - 1.0, 8.5]]} seed={3} />}
  </group>); };
const Block: React.FC<{x: Extra; lift: number; f: number; fire: number}> = ({x, lift, f, fire}) => {
  const W = BLOCK.x1 - BLOCK.x0, D = BLOCK.z - 4.2, H = BLOCK.h, sw = W / 3;
  return (<group>
    <group position={[0, lift, 0]}>
      <B m={[x.brickB, x.brickB, x.roof, x.dark, x.block, x.brickB]} p={[BX, H / 2, 4.2 + D / 2]} s={[W, H, D]} />
      <B m={x.stone} p={[BX, H - 0.1, BLOCK.z + 0.14]} s={[W + 0.2, 0.24, 0.34]} />
      {[x.awn0, x.awn1, x.awn2].map((m, i) => <group key={i} position={[BLOCK.x0 + sw * (i + 0.5), 3.15, BLOCK.z]}>
        <B m={m} p={[0, -0.25, 0.48]} s={[sw - 0.24, 0.05, 1.05]} r={[0.5, 0, 0]} />
        <B m={m} p={[0, -0.55, 0.94]} s={[sw - 0.24, 0.24, 0.03]} sh={false} />
      </group>)}
      {fire > 0 && <Fire x={x} f={f} k={fire} roofY={H} x0={BLOCK.x0} x1={BLOCK.x1} wins={[[SHOPS[0] - 0.62, 5.5], [SHOPS[2] + 0.62, 5.5], [SHOPS[1] + 0.62, 8.5]]} seed={2} />}
    </group>
    <Jacks x={x} x0={BLOCK.x0} x1={BLOCK.x1} z={BLOCK.z} lift={lift} f={f} />
  </group>);
};

/** flames along a roof line and out of some windows, flickering; an orange light */
const Fire: React.FC<{x: Extra; f: number; k: number; roofY: number; x0: number; x1: number; wins: [number, number][]; seed: number}> = ({x, f, k, roofY, x0, x1, wins, seed}) => {
  const n = Math.round((x1 - x0) / 0.9);
  return (<group>
    {Array.from({length: n}, (_, i) => { const fx = x0 + 0.45 + i * ((x1 - x0 - 0.9) / Math.max(1, n - 1)), fl = 0.75 + 0.25 * Math.sin(f * 0.5 + i * 1.7 + seed), hh = (1.6 + (i * 7 + seed) % 3 * 0.5) * k * fl;
      return <group key={i}><mesh geometry={plane} material={x.flame} position={[fx, roofY + hh * 0.42, HOTEL.z - 0.25 - ((i * 3) % 3) * 0.7]} scale={[1.5 * k, hh * 1.5, 1]} renderOrder={6} />
        <mesh geometry={plane} material={x.ember} position={[fx + Math.sin(f * 0.07 + i) * 0.6, roofY + 1 + ((f * 0.02 + i * 0.29) % 1) * 5, HOTEL.z - 0.4]} scale={0.06 * k} /></group>; })}
    {wins.map(([wx, wy], i) => { const fl = 0.8 + 0.2 * Math.sin(f * 0.6 + i * 2.3 + seed);
      return <group key={'w' + i}><B m={x.glow} p={[wx, wy, HOTEL.z + 0.02]} s={[0.9, 1.5, 0.02]} sh={false} />
        <mesh geometry={plane} material={x.flame} position={[wx, wy + 0.7 + 0.5 * k * fl, HOTEL.z + 0.2]} scale={[1.1 * k, 2.0 * k * fl, 1]} renderOrder={6} /></group>; })}
    <pointLight position={[(x0 + x1) / 2, roofY + 1.5, 9]} intensity={40 * k} distance={18} decay={1.3} color={'#ff8a3a'} />
  </group>);
};

/** the new street: a dirt bank with a plank retaining wall, planked on top once built */
const Bank: React.FC<{x: Extra; b: NonNullable<Stage['bank']>}> = ({x, b}) => b.h < 0.02 ? null : (<group>
  <B m={[x.dirt, x.dirt, b.planks > 0.5 ? x.planks : x.dirt, x.dirt, x.dirt, x.retain]} p={[(b.x0 + b.x1) / 2, b.h / 2, (b.z0 + b.z1) / 2]} s={[b.x1 - b.x0, b.h, b.z1 - b.z0]} />
  {Array.from({length: Math.floor((b.x1 - b.x0) / 2) + 1}, (_, i) => <B key={i} m={x.timberD} p={[b.x0 + 0.4 + i * 2, b.h / 2, b.z0 - 0.06]} s={[0.16, b.h + 0.08, 0.14]} />)}
</group>);

/** a wooden house on log rollers (front +z), x = centre */
const House: React.FC<{x: Extra; hx: number; spin: number}> = ({x, hx, spin}) => (<group position={[hx, 0, HOUSE_Z]}>
  {[-1.25, 0, 1.25].map((rx) => <group key={rx} position={[rx, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]}><group rotation={[0, spin, 0]}><B m={x.timber} g={cyl} p={[0, 0, 0]} s={[0.18, 3.4, 0.18]} /><B m={x.timberD} p={[0, 0, 0]} s={[0.36, 3.42, 0.04]} sh={false} /></group></group>)}
  {[-1.15, 1.15].map((z) => <B key={z} m={x.timberD} p={[0, 0.44, z]} s={[4.2, 0.18, 0.26]} />)}
  <B m={[x.clap, x.clap, x.clap, x.clap, x.clap, x.clap]} p={[0, 0.53 + 1.3, 0]} s={[3.6, 2.6, 2.8]} />
  {[1, -1].map((sd) => <B key={sd} m={x.shingle} p={[0, 3.55, sd * 0.78]} s={[3.9, 0.12, 1.85]} r={[sd * 0.62, 0, 0]} />)}
  <B m={x.clap} p={[1.79, 3.3, 0]} s={[0.02, 1.0, 2.4]} sh={false} /><B m={x.clap} p={[-1.79, 3.3, 0]} s={[0.02, 1.0, 2.4]} sh={false} />
  <B m={x.chimney} p={[1.0, 3.9, -0.4]} s={[0.36, 0.9, 0.36]} />
</group>);

const Barrow: React.FC<{x: Extra; p: V3; f: number}> = ({x, p, f}) => (<group position={p}>
  <B m={x.timber} p={[0, 0.52, 0]} s={[0.8, 0.28, 0.55]} r={[0, 0, -0.12]} />
  <B m={x.dirt} p={[0, 0.69, 0]} s={[0.66, 0.1, 0.44]} r={[0, 0, -0.12]} sh={false} />
  <group position={[0.5, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}><group rotation={[0, -f * 0.2, 0]}><B m={x.wheel} g={cyl} p={[0, 0, 0]} s={[0.2, 0.08, 0.2]} /><B m={x.timber} p={[0, 0, 0]} s={[0.36, 0.09, 0.04]} sh={false} /></group></group>
  {[-0.22, 0.22].map((z) => <B key={z} m={x.timberD} p={[-0.55, 0.62, z]} s={[0.6, 0.05, 0.05]} r={[0, 0, 0.2]} />)}
</group>);

const PUDDLES: [number, number, number, number][] = [[-3.4, 12.6, 1.6, 0.9], [2.4, 14.8, 2.2, 1.0], [5.6, 10.6, 1.3, 0.7], [-7.5, 10.2, 1.1, 0.6], [9.8, 13.4, 1.8, 0.8], [-1.4, 11.2, 0.9, 0.6]];
export const SetBefore: React.FC<P> = ({d, f, st, cam, tod}) => {
  const x = d.x;
  return (<>
    <Town tod={tod} /><StreetClock hours={st.clock} />
    <ThingsView t={st.things} f={f} cam={cam} />
    {/* 1850s ground: mud road, puddles, plank boardwalk in front of the two buildings */}
    <mesh geometry={plane} material={x.mud} position={[0, 0.012, 13.22]} rotation={[-Math.PI / 2, 0, 0]} scale={[90, 9.9, 1]} receiveShadow />
    {PUDDLES.map(([px, pz, a, b], i) => <mesh key={'pd' + i} geometry={circ} material={x.puddle} position={[px, 0.02, pz]} rotation={[-Math.PI / 2, 0, i]} scale={[a, b, 1]} receiveShadow />)}
    <B m={x.walk} p={[2.2, 0.03, 7.8]} s={[17.6, 0.06, 1.0]} />
    <Hotel x={x} lift={st.hotelLift} f={f} fire={st.fire} />
    <Block x={x} lift={st.blockLift} f={f} fire={st.fire} />
    <Next x={x} f={f} fire={st.fire} />
    {st.bank && <Bank x={x} b={st.bank} />}
    {st.pipes > 0 && Array.from({length: 11}, (_, i) => <group key={'pi' + i} position={[-9.6 + i * 2.2, 0.45, PIPE_Z]} rotation={[0, 0, Math.PI / 2]}>
      <B m={x.pipe} g={cyl} p={[0, 0, 0]} s={[0.45, 2.1, 0.45]} /><B m={x.pipe} g={cyl} p={[0, 1.02, 0]} s={[0.51, 0.16, 0.51]} />
      {i === 0 && <B m={x.pipeIn} g={cyl} p={[0, -1.06, 0]} s={[0.36, 0.02, 0.36]} sh={false} />}
    </group>)}
    {st.barrow.map((p, i) => <Barrow key={'bw' + i} x={x} p={p} f={f} />)}
    {st.house && <House x={x} hx={st.house.x} spin={st.house.spin} />}
    {st.stairs > 0 && <group position={[SHOPS[1] + 0.35, 0, BLOCK.z]}>
      {Array.from({length: 5}, (_, i) => <B key={i} m={x.timber} p={[0, (i + 1) * 0.284 - 0.04, 1.62 - i * 0.3]} s={[1.0, 0.07, 0.34]} />)}
      {[-0.5, 0.5].map((sx) => <B key={sx} m={x.timberD} p={[sx, 0.72, 0.95]} s={[0.07, 0.12, 1.85]} r={[-0.69, 0, 0]} />)}
    </group>}
    {st.openSign > 0 && <group position={[SHOPS[1] - 0.45, st.blockLift + 2.28, BLOCK.z + 0.12]}>
      <B m={[x.timberD, x.timberD, x.timberD, x.timberD, plaqueMat('OPEN', ''), x.timberD]} p={[0, 0, 0]} s={[0.8, 0.4, 0.03]} />
    </group>}
    {st.bow > 0 && <mesh geometry={plane} material={x.bow} position={[SHOPS[0] + 0.85, 1.9, BLOCK.z + 0.03]} scale={0.55} />}
    {st.zzz > 0 && [0, 1, 2].map((i) => { const ph = (f * 0.012 + i / 3) % 1;
      return <mesh key={'z' + i} geometry={plane} material={x.zzz} position={[GUEST_WIN[0] + 0.35 + ph * 0.5, st.hotelLift + GUEST_WIN[1] + 0.75 + ph * 1.0, HOTEL.z + 0.45]} rotation={[0, face(cam, [GUEST_WIN[0], 5, HOTEL.z]), -0.2]} scale={0.22 + 0.16 * ph} renderOrder={7} />; })}
    {st.puddleStink > 0 && [0, 1, 2].map((i) => <mesh key={'sk' + i} geometry={plane} material={x.stink} position={[5.2 + i * 0.4, 0.5 + ((f * 0.01 + i * 0.33) % 1) * 0.4, 10.6 + (i - 1) * 0.2]} rotation={[0, face(cam, [5.6, 0, 10.6]), Math.sin(f * 0.1 + i) * 0.15]} scale={[0.22 * st.puddleStink, 0.9 * st.puddleStink, 1]} renderOrder={6} />)}
    {st.dust.map((u, i) => u.a > 0.02 && <mesh key={'du' + i} geometry={plane} material={u.dark ? x.smoke : x.dust} position={u.p} rotation={[0, face(cam, u.p), i]} scale={u.s * (0.6 + 0.8 * u.a)} renderOrder={5} />)}
    {st.signs.map((g, i) => <Plaque key={i} p={g.p} a={g.a} b={g.b} k={g.k} s={g.s} x={x} cam={cam} />)}
  </>);
};
export const SetAfter: React.FC<P> = () => null;
