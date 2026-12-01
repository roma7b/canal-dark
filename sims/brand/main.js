import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {createChar, INK} from '../franklin/stick.js';

// Profile picture and cover photo for the user's own profile (nostalgia stories).
// Same look as the videos: cream-headed stick characters, ink outlines, warm palette.
//   node sims/capture.mjs brand --size 1080x1080 --dpr 1 --config '{"mode":"profile"}' --still 0 --out posts/perfil-foto.png
//   node sims/capture.mjs brand --size 1640x624 --dpr 1 --config '{"mode":"cover"}' --still 0 --out posts/perfil-capa.png

const DEFAULTS = {duration: 1, fps: 30, hud: {enabled: false}, director: {enabled: false}, watermark: '', mode: 'profile',
  line1: 'TRUE STORIES', line2: 'FROM THE GOOD OLD DAYS'};
const ORANGE = '#ffa646', CREAM = '#fbefd5';

runSim(DEFAULTS, async ({canvas, cfg}) => {
  await document.fonts.load('900 40px "Inter"').catch(() => {});
  const W = innerWidth, H = innerHeight;
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  const c = canvas.getContext('2d');
  c.lineJoin = 'round';
  c.lineCap = 'round';

  const ch = (look, s, res = 1) => {
    const k = createChar(THREE, look, res);
    k.draw(s);
    return k.canvas;
  };
  // draws a character canvas with its feet at (x, y), h = height in px of the full 768-tall frame
  const put = (cv, x, y, h) => {
    const w = (h * 512) / 768;
    c.drawImage(cv, x - w / 2, y - (h * 748) / 768, w, h);
  };
  const ink = (lw) => {
    c.lineWidth = lw;
    c.strokeStyle = INK;
    c.stroke();
  };
  const title = (str, x, y, size, col, stroke) => {
    c.font = `900 ${size}px Inter`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = stroke;
    c.strokeStyle = INK;
    c.fillStyle = 'rgba(29,27,46,0.55)';
    c.fillText(str, x, y + size * 0.08);
    c.strokeText(str, x, y);
    c.fillStyle = col;
    c.fillText(str, x, y);
  };
  const house = (x, y, s, wall, roof) => {
    // little bungalow, feet at (x, y)
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.beginPath();
    c.rect(-110, -150, 220, 150);
    c.fillStyle = wall;
    c.fill();
    ink(7);
    c.fillStyle = 'rgba(0,0,0,0.1)';
    for (let yy = -140; yy < 0; yy += 16) c.fillRect(-108, yy, 216, 3);
    c.beginPath();
    c.moveTo(-136, -146);
    c.lineTo(0, -250);
    c.lineTo(136, -146);
    c.closePath();
    c.fillStyle = roof;
    c.fill();
    ink(7);
    c.beginPath();
    c.rect(18, -96, 44, 96);
    c.fillStyle = '#7a3b2a';
    c.fill();
    ink(6);
    c.beginPath();
    c.rect(-84, -110, 70, 52);
    c.fillStyle = '#ffe2a0';
    c.fill();
    ink(6);
    c.beginPath();
    c.moveTo(-49, -110);
    c.lineTo(-49, -58);
    c.moveTo(-84, -84);
    c.lineTo(-14, -84);
    ink(4);
    c.beginPath();
    c.rect(-20, -214, 40, 30);
    c.fillStyle = '#ffe2a0';
    c.fill();
    ink(5);
    c.restore();
  };
  const puff = (x, y, r, a = 1) => {
    c.save();
    c.globalAlpha = a;
    for (const [dx, dy, k] of [[0, 0, 1], [-0.7, 0.2, 0.7], [0.7, 0.15, 0.75], [0.1, -0.5, 0.7]]) {
      c.beginPath();
      c.arc(x + dx * r, y + dy * r, r * k, 0, Math.PI * 2);
      c.fillStyle = '#ffffff';
      c.fill();
      c.lineWidth = 5;
      c.strokeStyle = 'rgba(29,27,46,0.45)';
      c.stroke();
    }
    for (const [dx, dy, k] of [[0, 0, 1], [-0.7, 0.2, 0.7], [0.7, 0.15, 0.75], [0.1, -0.5, 0.7]]) {
      c.beginPath();
      c.arc(x + dx * r, y + dy * r, r * k - 3, 0, Math.PI * 2);
      c.fillStyle = '#ffffff';
      c.fill();
    }
    c.restore();
  };
  const train = (x, y, s) => {
    // side view, feet (rails) at y, heading right; x = left end
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    const car = (cx, label) => {
      c.beginPath();
      c.rect(cx, -150, 200, 120);
      c.fillStyle = '#9a3b2b';
      c.fill();
      ink(7);
      c.beginPath();
      c.rect(cx - 6, -162, 212, 14);
      c.fillStyle = '#5a2a22';
      c.fill();
      ink(6);
      c.beginPath();
      c.rect(cx + 64, -140, 72, 100);
      c.fillStyle = '#b24a36';
      c.fill();
      ink(5);
      c.beginPath();
      c.moveTo(cx + 68, -136);
      c.lineTo(cx + 132, -44);
      c.moveTo(cx + 132, -136);
      c.lineTo(cx + 68, -44);
      c.strokeStyle = '#f4efe4';
      c.lineWidth = 5;
      c.stroke();
      c.font = '900 18px Inter';
      c.fillStyle = '#f4efe4';
      c.textAlign = 'center';
      c.fillText(label, cx + 34, -120);
      for (const wx of [cx + 34, cx + 166]) {
        c.beginPath();
        c.arc(wx, -18, 18, 0, Math.PI * 2);
        c.fillStyle = '#2b2d42';
        c.fill();
        ink(5);
      }
    };
    car(0, '');
    car(214, '');
    // tender + loco
    c.beginPath();
    c.rect(428, -120, 100, 90);
    c.fillStyle = '#2b2d42';
    c.fill();
    ink(7);
    c.beginPath();
    c.rect(540, -170, 90, 140);
    c.fillStyle = '#c0392b';
    c.fill();
    ink(7);
    c.beginPath();
    c.rect(556, -150, 56, 44);
    c.fillStyle = '#ffe2a0';
    c.fill();
    ink(5);
    c.beginPath();
    c.rect(530, -182, 112, 14);
    c.fillStyle = '#2b2d42';
    c.fill();
    ink(5);
    c.beginPath();
    c.roundRect(630, -128, 170, 84, 30);
    c.fillStyle = '#2f3245';
    c.fill();
    ink(7);
    for (const bx of [680, 740]) {
      c.beginPath();
      c.rect(bx, -128, 10, 84);
      c.fillStyle = '#e8b53a';
      c.fill();
    }
    c.beginPath();
    c.moveTo(758, -128);
    c.lineTo(752, -186);
    c.lineTo(796, -186);
    c.lineTo(786, -128);
    c.closePath();
    c.fillStyle = '#2b2d42';
    c.fill();
    ink(6);
    c.beginPath();
    c.moveTo(800, -40);
    c.lineTo(842, -6);
    c.lineTo(800, -6);
    c.closePath();
    c.fillStyle = '#c0392b';
    c.fill();
    ink(6);
    c.beginPath();
    c.arc(806, -100, 12, 0, Math.PI * 2);
    c.fillStyle = '#ffe08a';
    c.fill();
    ink(5);
    for (const wx of [470, 500]) {
      c.beginPath();
      c.arc(wx, -18, 16, 0, Math.PI * 2);
      c.fillStyle = '#2b2d42';
      c.fill();
      ink(5);
    }
    for (const wx of [600, 680, 760]) {
      c.beginPath();
      c.arc(wx, -32, wx === 760 ? 20 : 32, 0, Math.PI * 2);
      c.fillStyle = '#c0392b';
      c.fill();
      ink(6);
    }
    c.restore();
    puff(x + 775 * s, y - 220 * s, 34 * s);
    puff(x + 720 * s, y - 280 * s, 44 * s, 0.9);
    puff(x + 640 * s, y - 330 * s, 54 * s, 0.75);
  };

  const profile = () => {
    // sunburst behind the storyteller, sized for a circular crop
    const cx = W / 2, cy = H * 0.44;
    c.fillStyle = ORANGE;
    c.fillRect(0, 0, W, H);
    const n = 28;
    for (let i = 0; i < n; i++) {
      c.beginPath();
      c.moveTo(cx, cy);
      c.arc(cx, cy, W, (i / n) * Math.PI * 2, ((i + 0.5) / n) * Math.PI * 2);
      c.closePath();
      c.fillStyle = '#ffb860';
      c.fill();
    }
    const g = c.createRadialGradient(cx, cy, W * 0.15, cx, cy, W * 0.75);
    g.addColorStop(0, 'rgba(255,240,200,0.55)');
    g.addColorStop(1, 'rgba(180,80,20,0.35)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const s = 2.2;
    const cv = ch('teller', {expr: 'grin', armR: [160, 150], armL: [55, 150], propL: 'bookOpen', lookX: 0.1, tilt: -4}, 3);
    const w = 512 * s, h = 768 * s;
    c.drawImage(cv, cx + 50 - 256 * s, cy - 196 * s, w, h);
  };

  const cover = () => {
    // sunset over a small town: a steam train, the bungalow, the family, today's homeowner
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#5f8fd6');
    sky.addColorStop(0.55, '#f2b07a');
    sky.addColorStop(0.8, '#f7d39a');
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    const sun = c.createRadialGradient(W * 0.5, H * 0.66, 10, W * 0.5, H * 0.66, 360);
    sun.addColorStop(0, 'rgba(255,240,190,0.95)');
    sun.addColorStop(0.25, 'rgba(255,220,150,0.5)');
    sun.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = sun;
    c.fillRect(0, 0, W, H);
    // clouds
    for (const [x, y, r] of [[230, 120, 34], [1420, 90, 30], [1500, 250, 22]]) puff(x, y, r, 0.9);
    // far hills + rooftops
    c.fillStyle = '#b9a6a0';
    c.beginPath();
    c.moveTo(0, H * 0.7);
    for (let x = 0; x <= W; x += 40) c.lineTo(x, H * 0.66 - 26 * Math.sin(x / 170) - 14 * Math.cos(x / 67));
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.fill();
    for (let i = 0; i < 18; i++) {
      const x = 60 + i * 92 + (i % 3) * 12;
      house(x, H * 0.72, 0.26 + (i % 2) * 0.05, ['#e8c07a', '#d98c6a', '#a7c4a0', '#e9e4d6', '#9fb8d6'][i % 5], ['#5c4a60', '#8a3b2b', '#4a5a7a'][i % 3]);
    }
    // near ground + track
    c.fillStyle = '#86b86a';
    c.beginPath();
    c.moveTo(0, H * 0.8);
    for (let x = 0; x <= W; x += 40) c.lineTo(x, H * 0.78 - 8 * Math.sin(x / 210));
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.fill();
    c.fillStyle = '#6b4a32';
    for (let x = 0; x < W * 0.62; x += 26) c.fillRect(x, H * 0.785, 14, 10);
    c.fillStyle = '#7a7f8a';
    c.fillRect(0, H * 0.78, W * 0.62, 5);
    train(50, H * 0.785, 0.62);
    // the bungalow, right side
    house(1330, H * 0.93, 1.05, '#9cbfae', '#5c4a60');
    // fence
    c.fillStyle = '#ffffff';
    c.strokeStyle = INK;
    c.lineWidth = 3;
    for (let x = 1120; x < W; x += 22) {
      c.beginPath();
      c.moveTo(x, H * 0.97);
      c.lineTo(x, H * 0.885);
      c.lineTo(x + 7, H * 0.87);
      c.lineTo(x + 14, H * 0.885);
      c.lineTo(x + 14, H * 0.97);
      c.closePath();
      c.fill();
      c.stroke();
    }
    // people: 1920s family, the storyteller in the middle, today's homeowner by the house
    const fy = H * 0.985, hh = 300;
    put(ch('dad20', {expr: 'grin', armR: [150, 165], armL: [30, 20], lookX: 0.4}), 640, fy, hh);
    put(ch('mom20', {expr: 'grin', armL: [60, 150], armR: [20, 10], lookX: 0.4}), 735, fy, hh * 0.95);
    put(ch('teller', {expr: 'grin', armR: [160, 150], armL: [30, 150], propL: 'bookOpen', lookX: 0}), 860, fy, hh * 1.08);
    put(ch('gran', {expr: 'grin', armR: [35, 150], propR: 'mug', armL: [20, 10], lookX: -0.4}), 1000, fy, hh * 0.95);
    // tagline, centered in the mobile-safe middle
    title(cfg.line1, W / 2, 96, 104, '#ffffff', 22);
    title(cfg.line2, W / 2, 196, 58, ORANGE, 16);
  };

  return {
    render() {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, W, H);
      if (cfg.mode === 'cover') cover();
      else profile();
      return {};
    },
    resize() {},
  };
});
