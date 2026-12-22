// 2.5D stick characters: big round cream head, bean body, ink stick limbs.
// Drawn on a canvas and shown as a billboard in the 3D world. draw(state) is
// pure: the same state always gives the same picture.

export const INK = '#1d1b2e';
const W = 512, H = 768, CX = 256, FEET = 748, HEAD = '#fbf6ec';
const rad = (d) => (d * Math.PI) / 180;

export const LOOKS = {
  franklin: {coat: '#8a5a34', dark: '#5e3a1e', hair: '#dcd6cc', hairStyle: 'franklin', glasses: true, cravat: true, buttons: '#e8b53a'},
  french: {coat: '#3557a6', dark: '#243f80', hair: '#f4f1ea', hairStyle: 'wig', trim: '#e8c75a', cravat: true},
  worker: {coat: '#c9733a', dark: '#9a5426', hat: 'cap', hatColor: '#4a4f5c', apron: '#efe2c4'},
  clerk: {coat: '#2f6b4f', dark: '#1f4a36', hat: 'tricorn', hatColor: '#2a2a33', glasses: true, vest: '#e9d9a8', buttons: '#e8b53a'},
  lady: {coat: '#b04a6a', dark: '#86344f', hat: 'bonnet', hatColor: '#f2e6d0', dress: true},
  town: {coat: '#5d63a8', dark: '#43488a', hat: 'tricorn', hatColor: '#3b2a22', cravat: true},
  baker: {coat: '#e6d6b8', dark: '#c4b08c', hat: 'cap', hatColor: '#8a4b2a', apron: '#ffffff'},
  suit: {coat: '#2e3440', dark: '#1f242d', hairStyle: 'short', hair: '#2a1d16', tie: '#d64545'},
  hoodie: {coat: '#e05a47', dark: '#b8402f', hairStyle: 'bun', hair: '#5a3a22', hoodie: true},
  tee: {coat: '#3aa76d', dark: '#2a7d50', hat: 'beanie', hatColor: '#2b2d42'},
  tourist: {coat: '#f2b134', dark: '#c98d1c', hat: 'capB', hatColor: '#3557a6'},
  cowboy: {coat: '#c0392b', dark: '#962d22', hat: 'cowboy', hatColor: '#8a5a2b', vest: '#5a3a22'},
  wayne: {coat: '#7a5230', dark: '#5a3a22', hairStyle: 'short', hair: '#4a3426', glasses: true, mustache: '#4a3426', tie: '#2f5d8a'},
  wayneOld: {coat: '#5d6b7a', dark: '#46525e', hairStyle: 'short', hair: '#d8d3ca', glasses: true, mustache: '#e9e5dd'},
  jobs: {coat: '#b08a5a', dark: '#8a6a40', hairStyle: 'long', hair: '#2a1d16', beard: '#2a1d16'},
  woz: {coat: '#3f6fa8', dark: '#2f5583', hairStyle: 'short', hair: '#3a2a20', beard: '#3a2a20', glasses: true},
  bishop: {coat: '#7b3fa0', dark: '#5a2c78', hat: 'mitre', hatColor: '#f4f1ea', dress: true, trim: '#e8c75a'},
  // mailhouse (own profile): a 1920s family, their neighbours, a Sears clerk, today's homeowner
  dad20: {coat: '#ece6d6', dark: '#c9c0aa', vest: '#6b4a32', hat: 'cap', hatColor: '#6e5c48', mustache: '#5a3a22'},
  mom20: {coat: '#d06d7a', dark: '#a8505c', dress: true, hairStyle: 'bun', hair: '#7a4a2a', apron: '#f6efe0'},
  nb1: {coat: '#7c8f4e', dark: '#5d6d38', hat: 'fedora', hatColor: '#4a3f36', mustache: '#3a2a20', tie: '#8a3a2a'},
  nb2: {coat: '#8a62a8', dark: '#694884', dress: true, hat: 'cloche', hatColor: '#e0b84a'},
  clerk30: {coat: '#3d4250', dark: '#2b2f3a', hairStyle: 'short', hair: '#2a1d16', tie: '#c0392b', glasses: true},
  gran: {coat: '#5b8fc9', dark: '#41709f', hairStyle: 'bun', hair: '#dcd7cf', glasses: true, buttons: '#f4ecd8'},
  // winton (own profile): the rescuer young and old, his wife, a TV host, refugee kids and adults, a 1988 audience
  winton: {coat: '#2e3440', dark: '#1f242d', hairStyle: 'short', hair: '#2a1d16', tie: '#c0392b', buttons: '#8a8f9a'},
  wintonOld: {coat: '#4a4f5c', dark: '#363a44', hairStyle: 'short', hair: '#ece8e0', glasses: true, tie: '#3f6fa8'},
  grete: {coat: '#8a5a7a', dark: '#6b4260', dress: true, hairStyle: 'bun', hair: '#cfc8bd', glasses: true},
  host: {coat: '#d64545', dark: '#a83232', hairStyle: 'short', hair: '#e8c06a', buttons: '#f4ecd8'},
  kid1: {coat: '#7a6a5a', dark: '#5a4a3a', hat: 'cap', hatColor: '#4a4f5c'},
  kid2: {coat: '#b04a5a', dark: '#86344f', dress: true, hairStyle: 'bun', hair: '#5a3a22'},
  kid3: {coat: '#3f6f5a', dark: '#2a4f40', hat: 'beanie', hatColor: '#c0392b'},
  kid4: {coat: '#c9a46a', dark: '#a8844a', dress: true, hairStyle: 'long', hair: '#c98a3a'},
  refA: {coat: '#5a5f6e', dark: '#43474f', hat: 'fedora', hatColor: '#3a3a3a', mustache: '#3a2a20'},
  refB: {coat: '#6b4f5a', dark: '#4f3a42', dress: true, hat: 'bonnet', hatColor: '#8a7a6a'},
  aud1: {coat: '#3f6fa8', dark: '#2f5583', hairStyle: 'short', hair: '#bdb6aa', glasses: true},
  aud2: {coat: '#c96a5a', dark: '#a04a3a', dress: true, hairStyle: 'bun', hair: '#8a6a4a'},
  aud3: {coat: '#3aa76d', dark: '#2a7d50', hairStyle: 'short', hair: '#d8d3ca', mustache: '#d8d3ca'},
  aud4: {coat: '#8a62a8', dark: '#694884', hairStyle: 'long', hair: '#d9d4cc', glasses: true},
  // gimli (own profile): the two pilots of Flight 143
  captain: {coat: '#f4f4f4', dark: '#d2d2d2', hat: 'pilot', hatColor: '#1f2a44', mustache: '#6b4a32', tie: '#1d1b2e'},
  fo: {coat: '#f4f4f4', dark: '#d2d2d2', hat: 'pilot', hatColor: '#1f2a44', tie: '#1d1b2e', glasses: true},
  // petrov (own profile): Soviet duty officers in the bunker, and Petrov old
  otis: {coat: '#2e3440', dark: '#1f242d', hairStyle: 'short', hair: '#5a4a3a', beard: '#5a4a3a', tie: '#1d1b2e', buttons: '#8a8f9a'},
  doc: {coat: '#4a9a8a', dark: '#357a6c', hat: 'beanie', hatColor: '#3f8a7a', glasses: true},
  patient: {coat: '#a9c8e0', dark: '#86a8c4', hairStyle: 'short', hair: '#6b4a32'},
  spy: {coat: '#2a2a33', dark: '#1a1a22', hat: 'beanie', hatColor: '#1a1a22'},
  guard: {coat: '#2f3f66', dark: '#22304e', hat: 'capB', hatColor: '#1d1b2e', mustache: '#3a2a20', buttons: '#e8b53a'},
  fire: {coat: '#c9a24a', dark: '#9a7a2a', hat: 'capB', hatColor: '#c0392b', band: '#f2e14a', buttons: '#1d1b2e'},
  petrov: {coat: '#5a6b3a', dark: '#46552c', hat: 'pilot', hatColor: '#4f5f34', band: '#c0392b', tie: '#3a3f2a'},
  petrovOld: {coat: '#6b6f7a', dark: '#50545e', hairStyle: 'short', hair: '#e2ddd4', glasses: true},
  sold1: {coat: '#5a6b3a', dark: '#46552c', hairStyle: 'short', hair: '#3a2a20', tie: '#3a3f2a'},
  sold2: {coat: '#5a6b3a', dark: '#46552c', hat: 'pilot', hatColor: '#4f5f34', band: '#c0392b', mustache: '#3a2a20', tie: '#3a3f2a', glasses: true},
  sold3: {coat: '#5a6b3a', dark: '#46552c', hairStyle: 'short', hair: '#8a6a4a', tie: '#3a3f2a'},
  // autrey (own profile): the subway rescuer and the young man
  // sugihara (own profile): the vice-consul, and the arkhipov submarine officers
  sugihara: {coat: '#2e3440', dark: '#1f242d', hairStyle: 'short', hair: '#1d1b2e', glasses: true, tie: '#3f6fa8', buttons: '#8a8f9a'},
  savitsky: {coat: '#1f2a44', dark: '#151d30', hat: 'pilot', hatColor: '#1f2a44', band: '#e8c75a', mustache: '#3a2a20', tie: '#1d1b2e'},
  maslen: {coat: '#1f2a44', dark: '#151d30', hairStyle: 'short', hair: '#8a6a4a', glasses: true, tie: '#1d1b2e'},
  arkhipov: {coat: '#1f2a44', dark: '#151d30', hat: 'pilot', hatColor: '#1f2a44', band: '#e8c75a', hair: '#3a2a20', tie: '#1d1b2e'},
  sailor1: {coat: '#e8e4d8', dark: '#c9c4b8', hat: 'beanie', hatColor: '#1f2a44'},
  sailor2: {coat: '#e8e4d8', dark: '#c9c4b8', hairStyle: 'short', hair: '#3a2a20', mustache: '#3a2a20'},
  // vesna (own profile): the flight attendant, the other Vesna, the villager, a nurse
  vesna: {coat: '#2fb5b0', dark: '#238a86', dress: true, hat: 'cloche', hatColor: '#238a86', hair: '#5a3a22'},
  vesna2: {coat: '#2fb5b0', dark: '#238a86', dress: true, hairStyle: 'bun', hair: '#e8c06a'},
  honke: {coat: '#5a4a3a', dark: '#43372b', hat: 'fedora', hatColor: '#3a3a3a', mustache: '#d8d3ca'},
  vesnaH: {coat: '#cfe0f0', dark: '#a8c0d8', dress: true, hairStyle: 'long', hair: '#5a3a22'},
  vesnaC: {coat: '#c0392b', dark: '#962d22', dress: true, hairStyle: 'long', hair: '#5a3a22'},
  nurse: {coat: '#f4f4f4', dark: '#d2d2d2', dress: true, hairStyle: 'bun', hair: '#7a4a2a'},
  // juliane (own profile): the teenager, her mother, her father, Juliane today
  juliane: {coat: '#e8c96a', dark: '#c9a84a', dress: true, hairStyle: 'long', hair: '#c98a3a'},
  maria: {coat: '#6b8a5a', dark: '#506b42', dress: true, hairStyle: 'bun', hair: '#8a6a4a', glasses: true},
  julianeOld: {coat: '#8a7a5a', dark: '#6b5d44', hairStyle: 'short', hair: '#e8dcc0', glasses: true},
  // alkemade (own profile): the RAF tail gunner in his flying jacket, two generic grey-uniform officers
  alkemade: {coat: '#7a5232', dark: '#5a3a22', hairStyle: 'short', hair: '#3a2a20', tie: '#e8dcc0'},
  officer1: {coat: '#6a7068', dark: '#50564e', hat: 'pilot', hatColor: '#5a6058', band: '#3a3e38', tie: '#3a3e38'},
  officer2: {coat: '#6a7068', dark: '#50564e', hat: 'pilot', hatColor: '#5a6058', band: '#3a3e38', mustache: '#3a2a20', glasses: true, tie: '#3a3e38'},
  autrey: {coat: '#3f5f8a', dark: '#2f4a6e', hat: 'beanie', hatColor: '#1d1b2e', mustache: '#2a1d16'},
  holl: {coat: '#c96a5a', dark: '#a04a3a', hairStyle: 'short', hair: '#7a4a2a'},
  // sleepfall (own profile): the sleeper in her pyjamas
  pj: {coat: '#f7c948', dark: '#c98d1c', hairStyle: 'bun', hair: '#7a4a2a'},
  teller: {coat: '#3f6fa8', dark: '#2f5583', hat: 'cap', hatColor: '#b5653f', glasses: true, mustache: '#f1ede6', tie: '#d64545'},
};

export function createChar(THREE, lookName, res = 1) {
  const L = LOOKS[lookName];
  const cv = document.createElement('canvas');
  cv.width = W * res;
  cv.height = H * res;
  const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const geo = new THREE.PlaneGeometry(4 / 3, 2);
  geo.translate(0, 1 - (2 * (H - FEET)) / H, 0); // feet on y = 0
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false}));

  const stroke = (pts, w, col = INK) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) c.lineTo(p[0], p[1]);
    c.stroke();
  };
  const blob = (x, y, rx, ry, fill, lw = 8, rot = 0) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (lw) {
      c.lineWidth = lw;
      c.strokeStyle = INK;
      c.stroke();
    }
  };

  const bodyPath = () => {
    const top = 318, bot = 572, wt = L.dress ? 64 : 70, wb = L.dress ? 112 : 88;
    c.beginPath();
    c.moveTo(CX - wt, top + 40);
    c.quadraticCurveTo(CX - wt, top, CX, top);
    c.quadraticCurveTo(CX + wt, top, CX + wt, top + 40);
    c.lineTo(CX + wb, bot - 36);
    c.quadraticCurveTo(CX + wb, bot, CX + wb - 36, bot);
    c.lineTo(CX - wb + 36, bot);
    c.quadraticCurveTo(CX - wb, bot, CX - wb, bot - 36);
    c.closePath();
  };

  const prop = (kind, x, y, side, ang) => {
    c.save();
    c.translate(x, y);
    if (kind === 'book' || kind === 'bookOpen') {
      c.rotate(side * 0.2);
      if (kind === 'bookOpen') {
        for (const sd of [-1, 1]) {
          c.fillStyle = '#fffaf0';
          c.strokeStyle = INK;
          c.lineWidth = 6;
          c.beginPath();
          c.moveTo(0, -30);
          c.quadraticCurveTo(sd * 30, -40, sd * 62, -32);
          c.lineTo(sd * 62, 30);
          c.quadraticCurveTo(sd * 30, 22, 0, 32);
          c.closePath();
          c.fill();
          c.stroke();
          for (let i = 0; i < 3; i++) stroke([[sd * 12, -14 + i * 14], [sd * 50, -16 + i * 14]], 3, '#9a8f80');
        }
      } else {
        c.fillStyle = '#c0392b';
        c.strokeStyle = INK;
        c.lineWidth = 6;
        c.beginPath();
        c.roundRect(-34, -46, 68, 92, 8);
        c.fill();
        c.stroke();
        c.fillStyle = '#e8c75a';
        c.fillRect(-22, -26, 44, 8);
        c.fillRect(-22, 18, 44, 5);
      }
    } else if (kind === 'quill') {
      c.rotate(-side * 0.5 + rad(ang * 0.3));
      c.fillStyle = '#ffffff';
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(0, 6);
      c.quadraticCurveTo(-26, -50, 4, -112);
      c.quadraticCurveTo(22, -52, 0, 6);
      c.fill();
      c.stroke();
      stroke([[0, 6], [3, -100]], 3);
    } else if (kind === 'bag' || kind === 'bagS') {
      const s = kind === 'bagS' ? 0.7 : 1;
      c.scale(s, s);
      blob(0, 52, 46, 44, '#d9a441', 7);
      c.fillStyle = '#d9a441';
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(-16, 14);
      c.lineTo(16, 14);
      c.lineTo(9, -4);
      c.lineTo(-9, -4);
      c.closePath();
      c.fill();
      c.stroke();
      c.font = '900 48px Inter';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = INK;
      c.fillText('£', 0, 56);
    } else if (kind === 'paper') {
      c.rotate(side * 0.3 + rad(ang));
      c.fillStyle = '#fffaf0';
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(-28, -38, 56, 70, 4);
      c.fill();
      c.stroke();
      for (let i = 0; i < 4; i++) stroke([[-16, -22 + i * 14], [16, -22 + i * 14]], 3, '#9a8f80');
    } else if (kind === 'phone') {
      c.rotate(side * 0.2);
      c.fillStyle = '#2b2d42';
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(-18, -34, 36, 62, 7);
      c.fill();
      c.stroke();
      c.fillStyle = '#9fd3ff';
      c.fillRect(-12, -27, 24, 44);
    } else if (kind === 'cash') {
      c.rotate(side * 0.15);
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i % 2 ? '#7fc47a' : '#9ad694';
        c.strokeStyle = INK;
        c.lineWidth = 5;
        c.beginPath();
        c.roundRect(-46 + (i % 2) * 5, -34 - i * 12, 92, 40, 5);
        c.fill();
        c.stroke();
      }
      c.font = '900 30px Inter';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#1f5e2a';
      c.fillText('$', 2, -54);
    } else if (kind === 'cert') {
      c.rotate(side * 0.12);
      c.fillStyle = '#fff6d8';
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(-52, -78, 104, 80, 6);
      c.fill();
      c.stroke();
      c.strokeStyle = '#c9a227';
      c.lineWidth = 4;
      c.strokeRect(-44, -70, 88, 64);
      c.font = '900 34px Inter';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = INK;
      c.fillText('10%', 0, -38);
    } else if (kind === 'beer') {
      c.rotate(side * 0.1);
      c.fillStyle = '#f2b134';
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(-26, -62, 52, 72, 8);
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(side * 34, -26, 16, -Math.PI / 2, Math.PI / 2, side < 0);
      c.stroke();
      blob(-14, -64, 16, 12, '#ffffff', 5);
      blob(8, -68, 18, 13, '#ffffff', 5);
    } else if (kind === 'finger') {
      stroke([[0, 0], [side * 2, -36]], 9);
    } else if (kind === 'suitcase') {
      c.fillStyle = '#8a5a2b';
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(-44, 14, 88, 64, 8);
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(0, 14, 14, Math.PI, 0);
      c.stroke();
      c.fillStyle = '#e8b53a';
      c.fillRect(-30, 40, 10, 10);
      c.fillRect(20, 40, 10, 10);
    } else if (kind === 'stamp') {
      c.rotate(side * 0.1);
      stroke([[0, 0], [0, -40]], 14, '#7a4a2a');
      blob(0, -48, 16, 14, '#7a4a2a', 6);
      c.fillStyle = '#c0392b';
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(-30, 0, 60, 22, 4);
      c.fill();
      c.stroke();
    } else if (kind === 'receiver') {
      c.rotate(side * 0.25);
      c.fillStyle = '#2b2d42';
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(-11, -58, 22, 100, 10);
      c.fill();
      c.stroke();
      blob(-4, -58, 18, 14, '#2b2d42', 6);
      blob(-4, 42, 18, 14, '#2b2d42', 6);
    } else if (kind === 'mug') {
      c.rotate(side * 0.1);
      c.fillStyle = '#e05a47';
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(-24, -54, 48, 60, 8);
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(side * 30, -24, 14, -Math.PI / 2, Math.PI / 2, side < 0);
      c.stroke();
      c.fillStyle = '#ffffff';
      c.fillRect(-14, -40, 28, 8);
    } else if (kind === 'letter') {
      c.rotate(side * 0.2 + rad(ang * 0.3));
      c.fillStyle = '#fbf3df';
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(-40, -30, 80, 54, 4);
      c.fill();
      c.stroke();
      stroke([[-40, -30], [0, 0], [40, -30]], 4);
      c.fillStyle = '#d64545';
      c.fillRect(20, -24, 14, 16);
    } else if (kind === 'hammer') {
      c.rotate(-side * 0.6 + rad(ang * 0.4));
      stroke([[0, 20], [0, -70]], 12, '#9a6532');
      stroke([[0, 20], [0, -70]], 4, INK);
      c.fillStyle = '#5a5f6e';
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(-30, -92, 60, 26, 6);
      c.fill();
      c.stroke();
    } else if (kind === 'flashlight') {
      c.rotate(-side * 1.2);
      c.fillStyle = '#d64545';
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(-14, -70, 28, 80, 6);
      c.fill();
      c.stroke();
      c.fillStyle = '#fff6c4';
      c.beginPath();
      c.roundRect(-20, -86, 40, 20, 5);
      c.fill();
      c.stroke();
    }
    c.restore();
  };

  const arm = (side, a1, a2, p) => {
    const S = [CX + side * 64, 362];
    const E = [S[0] + side * 88 * Math.sin(rad(a1)), S[1] + 88 * Math.cos(rad(a1))];
    const Hn = [E[0] + side * 82 * Math.sin(rad(a2)), E[1] + 82 * Math.cos(rad(a2))];
    stroke([S, E, Hn], 11);
    if (p) prop(p, Hn[0], Hn[1], side, a2);
    blob(Hn[0], Hn[1], 11, 11, INK, 0);
  };

  const hatOn = (hx, hy) => {
    const col = L.hatColor;
    if (L.hat === 'cap' || L.hat === 'capB') {
      c.fillStyle = col;
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.ellipse(hx, hy - 70, 116, 64, 0, Math.PI, 0);
      c.closePath();
      c.fill();
      c.stroke();
      c.beginPath();
      if (L.hat === 'capB') c.ellipse(hx + 96, hy - 72, 70, 16, 0.05, 0, Math.PI * 2);
      else c.ellipse(hx + 30, hy - 72, 128, 18, 0.04, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    } else if (L.hat === 'tricorn') {
      c.fillStyle = col;
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(hx - 150, hy - 74);
      c.quadraticCurveTo(hx - 70, hy - 196, hx, hy - 150);
      c.quadraticCurveTo(hx + 70, hy - 196, hx + 150, hy - 74);
      c.quadraticCurveTo(hx, hy - 110, hx - 150, hy - 74);
      c.closePath();
      c.fill();
      c.stroke();
      stroke([[hx - 120, hy - 86], [hx, hy - 108], [hx + 120, hy - 86]], 6, '#e8c75a');
    } else if (L.hat === 'bonnet') {
      c.fillStyle = col;
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.arc(hx, hy - 6, 142, Math.PI * 0.92, Math.PI * 2.08);
      c.quadraticCurveTo(hx, hy - 86, hx - 140, hy + 8);
      c.closePath();
      c.fill();
      c.stroke();
      stroke([[hx - 40, hy + 112], [hx - 70, hy + 150]], 7, '#d64545');
      stroke([[hx + 40, hy + 112], [hx + 70, hy + 150]], 7, '#d64545');
    } else if (L.hat === 'cowboy') {
      c.fillStyle = col;
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.ellipse(hx, hy - 78, 176, 30, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(hx - 92, hy - 84);
      c.quadraticCurveTo(hx - 100, hy - 190, hx - 30, hy - 176);
      c.quadraticCurveTo(hx, hy - 150, hx + 30, hy - 176);
      c.quadraticCurveTo(hx + 100, hy - 190, hx + 92, hy - 84);
      c.closePath();
      c.fill();
      c.stroke();
      stroke([[hx - 88, hy - 104], [hx + 88, hy - 104]], 12, '#2b2d42');
    } else if (L.hat === 'mitre') {
      c.fillStyle = col;
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(hx - 92, hy - 70);
      c.quadraticCurveTo(hx - 100, hy - 170, hx, hy - 236);
      c.quadraticCurveTo(hx + 100, hy - 170, hx + 92, hy - 70);
      c.closePath();
      c.fill();
      c.stroke();
      stroke([[hx, hy - 200], [hx, hy - 100]], 10, '#e8b53a');
      stroke([[hx - 28, hy - 160], [hx + 28, hy - 160]], 10, '#e8b53a');
    } else if (L.hat === 'pilot') {
      c.fillStyle = col;
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.ellipse(hx, hy - 108, 134, 50, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.roundRect(hx - 104, hy - 112, 208, 42, 10);
      c.fill();
      c.stroke();
      stroke([[hx - 100, hy - 84], [hx + 100, hy - 84]], 10, L.band || '#e8b53a');
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(hx + 10, hy - 66, 120, 20, 0.03, 0, Math.PI);
      c.fill();
      blob(hx, hy - 120, 18, 14, '#e8b53a', 5);
    } else if (L.hat === 'fedora') {
      c.fillStyle = col;
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.ellipse(hx, hy - 80, 160, 26, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(hx - 96, hy - 84);
      c.lineTo(hx - 84, hy - 170);
      c.quadraticCurveTo(hx, hy - 150, hx + 84, hy - 170);
      c.lineTo(hx + 96, hy - 84);
      c.closePath();
      c.fill();
      c.stroke();
      stroke([[hx - 92, hy - 104], [hx + 92, hy - 104]], 14, '#2b2d42');
    } else if (L.hat === 'cloche') {
      c.fillStyle = col;
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.ellipse(hx, hy - 40, 132, 104, 0, Math.PI * 1.02, Math.PI * 1.98);
      c.quadraticCurveTo(hx + 140, hy - 10, hx + 120, hy + 10);
      c.quadraticCurveTo(hx, hy - 50, hx - 120, hy + 10);
      c.quadraticCurveTo(hx - 140, hy - 10, hx - 131, hy - 58);
      c.closePath();
      c.fill();
      c.stroke();
      stroke([[hx - 118, hy - 60], [hx + 118, hy - 60]], 12, '#c0392b');
      blob(hx + 84, hy - 70, 20, 16, '#f4ecd8', 6);
    } else if (L.hat === 'beanie') {
      c.fillStyle = col;
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.ellipse(hx, hy - 58, 116, 80, 0, Math.PI, 0);
      c.closePath();
      c.fill();
      c.stroke();
      c.beginPath();
      c.roundRect(hx - 122, hy - 74, 244, 34, 14);
      c.fill();
      c.stroke();
      blob(hx, hy - 146, 22, 22, col, 8);
    }
  };

  const face = (s, hx, hy) => {
    const e = s.expr || 'neutral';
    const lx = (s.lookX || 0) * 14, ly = (s.lookY || 0) * 8;
    const ex = 40, ey = hy + 2 + ly;
    for (const sd of [-1, 1]) {
      const x = hx + sd * ex + lx;
      if (s.blink || e === 'closed' || e === 'sad') {
        stroke(e === 'sad' ? [[x - 13, ey - 2], [x, ey + 4], [x + 13, ey - 2]] : [[x - 13, ey + 2], [x + 13, ey + 2]], 8);
      } else if (e === 'shock') {
        blob(x, ey, 24, 26, '#ffffff', 6);
        blob(x + lx * 0.3, ey + 2, 7, 8, INK, 0);
      } else if (e === 'grin' || e === 'laugh') {
        c.strokeStyle = INK;
        c.lineWidth = 8;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(x, ey + 8, 14, Math.PI * 1.1, Math.PI * 1.9);
        c.stroke();
      } else if (e === 'smug' || e === 'bored') {
        c.save();
        c.beginPath();
        c.rect(x - 20, ey - 3, 40, 30);
        c.clip();
        blob(x, ey, 10, 15, INK, 0);
        c.restore();
        stroke([[x - 15, ey - 3], [x + 15, ey - 3]], 7);
      } else {
        blob(x, ey, 10, 15, INK, 0);
        blob(x + 3, ey - 6, 3.5, 3.5, '#ffffff', 0);
      }
    }
    if (L.glasses) {
      c.strokeStyle = INK;
      c.lineWidth = 6;
      for (const sd of [-1, 1]) {
        c.beginPath();
        c.arc(hx + sd * ex + lx, ey, 30, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,255,255,0.25)';
        c.fill();
        c.stroke();
      }
      stroke([[hx + lx - 10, ey - 4], [hx + lx + 10, ey - 4]], 6);
    }
    // brows: [inner dy, outer dy] for left and right
    const B = {neutral: [0, 0, 0, 0], grin: [-8, -4, -8, -4], laugh: [-10, -2, -10, -2], smug: [4, 0, -10, -8], bored: [6, 6, 6, 6], shock: [-16, -14, -16, -14], worried: [-12, 4, -12, 4], think: [4, 0, -12, -8], angry: [10, -8, 10, -8], sad: [-10, 6, -10, 6], closed: [2, 2, 2, 2], serious: [6, -2, 6, -2]}[e] || [0, 0, 0, 0];
    const by = ey - (L.glasses ? 44 : 32);
    [[-1, B[0], B[1]], [1, B[2], B[3]]].forEach(([sd, din, dout]) => stroke([[hx + sd * 20 + lx, by + din], [hx + sd * 58 + lx, by + dout]], 9));
    // mouth
    const mx = hx + lx * 0.6, my = hy + 54 + ly * 0.5;
    const talk = s.talk || 0;
    if (e === 'grin' || e === 'laugh') {
      const d = e === 'laugh' ? 40 + 10 * talk : 34;
      c.beginPath();
      c.moveTo(mx - 40, my - 8);
      c.lineTo(mx + 40, my - 8);
      c.quadraticCurveTo(mx + 36, my + d, mx, my + d);
      c.quadraticCurveTo(mx - 36, my + d, mx - 40, my - 8);
      c.closePath();
      c.fillStyle = '#7a1f2b';
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = '#ffffff';
      c.fillRect(mx - 50, my - 10, 100, 14);
      c.fillStyle = '#e8707e';
      c.beginPath();
      c.ellipse(mx, my + d + 2, 22, 12, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
      c.lineWidth = 7;
      c.strokeStyle = INK;
      c.stroke();
      c.globalAlpha = 0.3;
      blob(hx - 74 + lx, hy + 30, 16, 10, '#ff6b81', 0);
      blob(hx + 74 + lx, hy + 30, 16, 10, '#ff6b81', 0);
      c.globalAlpha = 1;
    } else if (e === 'shock') {
      blob(mx, my + 8, 14 + 4 * talk, 20 + 6 * talk, '#7a1f2b', 7);
    } else if (talk > 0.05) {
      blob(mx, my + 4, 22, 6 + 16 * talk, '#7a1f2b', 7);
    } else if (e === 'smug') {
      stroke([[mx - 26, my + 4], [mx + 6, my + 12], [mx + 30, my - 6]], 7);
    } else if (e === 'worried' || e === 'sad') {
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(mx - 24, my + 12);
      c.quadraticCurveTo(mx, my - 4, mx + 24, my + 12);
      c.stroke();
    } else if (e === 'angry' || e === 'serious' || e === 'bored') {
      stroke([[mx - 20, my + 6], [mx + 20, my + 6]], 7);
    } else if (e === 'think') {
      stroke([[mx - 14, my + 8], [mx + 20, my + 2]], 7);
    } else {
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(mx - 20, my + 2);
      c.quadraticCurveTo(mx, my + 16, mx + 20, my + 2);
      c.stroke();
    }
    if (s.tear) {
      const tx = hx - ex + lx + 8, ty = ey + 30 + (s.tear > 1 ? 0 : 0);
      c.fillStyle = '#7fd4ff';
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(tx, ty);
      c.quadraticCurveTo(tx + 16, ty + 30, tx, ty + 36);
      c.quadraticCurveTo(tx - 16, ty + 30, tx, ty);
      c.fill();
      c.stroke();
    }
    if (e === 'worried' || s.sweat) {
      c.fillStyle = '#7fd4ff';
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(hx + 96, hy - 60);
      c.quadraticCurveTo(hx + 118, hy - 20, hx + 96, hy - 14);
      c.quadraticCurveTo(hx + 76, hy - 20, hx + 96, hy - 60);
      c.fill();
      c.stroke();
    }
  };

  const draw = (s = {}) => {
    c.setTransform(res, 0, 0, res, 0, 0);
    c.clearRect(0, 0, W, H);
    c.save();
    c.translate(CX, FEET);
    c.rotate(rad(s.lean || 0));
    c.scale(1 / (1 + (s.squash || 0)), 1 + (s.squash || 0));
    c.translate(-CX, -FEET);

    // legs: thin ink sticks with a little foot
    const st = s.stance ?? 0;
    const sw = s.walk != null ? Math.sin(s.walk) : 0;
    for (const sd of [-1, 1]) {
      const fx = CX + sd * (34 + st) + sw * sd * 26, fy = 736 - Math.max(0, sd * sw) * 30;
      stroke([[CX + sd * 30, 560], [fx, fy]], 11);
      stroke([[fx, fy], [fx + (s.face || 1) * 22, fy + 2]], 13);
    }
    // body
    bodyPath();
    c.fillStyle = L.coat;
    c.fill();
    c.save();
    c.clip();
    c.globalAlpha = 0.16;
    c.fillStyle = L.dark;
    for (let x = CX - 120; x < CX + 120; x += 22) c.fillRect(x, 300, 8, 300);
    c.globalAlpha = 1;
    if (L.apron) {
      c.fillStyle = L.apron;
      c.beginPath();
      c.roundRect(CX - 56, 388, 112, 200, 16);
      c.fill();
      c.lineWidth = 6;
      c.strokeStyle = INK;
      c.stroke();
    }
    if (L.vest) {
      c.fillStyle = L.vest;
      c.beginPath();
      c.moveTo(CX - 34, 322);
      c.lineTo(CX + 34, 322);
      c.lineTo(CX + 30, 560);
      c.lineTo(CX - 30, 560);
      c.closePath();
      c.fill();
      c.lineWidth = 6;
      c.strokeStyle = INK;
      c.stroke();
    }
    if (L.trim) {
      c.fillStyle = L.trim;
      c.fillRect(CX - 26, 318, 12, 260);
      c.fillRect(CX + 14, 318, 12, 260);
    }
    if (L.tie) {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(CX - 30, 318);
      c.lineTo(CX + 30, 318);
      c.lineTo(CX, 400);
      c.closePath();
      c.fill();
      c.fillStyle = L.tie;
      c.beginPath();
      c.moveTo(CX - 9, 324);
      c.lineTo(CX + 9, 324);
      c.lineTo(CX + 13, 392);
      c.lineTo(CX, 410);
      c.lineTo(CX - 13, 392);
      c.closePath();
      c.fill();
      c.lineWidth = 5;
      c.strokeStyle = INK;
      c.stroke();
    }
    if (L.hoodie) {
      c.lineWidth = 6;
      c.strokeStyle = INK;
      c.beginPath();
      c.roundRect(CX - 46, 470, 92, 56, 12);
      c.stroke();
      stroke([[CX - 14, 326], [CX - 18, 392]], 5);
      stroke([[CX + 14, 326], [CX + 18, 392]], 5);
    }
    if (L.buttons) for (let i = 0; i < 4; i++) blob(CX + (L.vest ? 0 : 40), 380 + i * 42, 7, 7, L.buttons, 4);
    c.restore();
    bodyPath();
    c.lineWidth = 11;
    c.strokeStyle = INK;
    c.stroke();
    if (L.cravat) {
      c.fillStyle = '#ffffff';
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(CX - 26, 316);
      c.lineTo(CX + 26, 316);
      c.lineTo(CX + 12, 360);
      c.lineTo(CX, 372);
      c.lineTo(CX - 12, 360);
      c.closePath();
      c.fill();
      c.stroke();
    }

    const aL = s.armL || [14, 6], aR = s.armR || [14, 6];
    arm(-1, aL[0], aL[1], s.propL);
    if (!s.shh) arm(1, aR[0], aR[1], s.propR);

    // head (tilts around the neck)
    const hx = CX + (s.lookX || 0) * 6, hy = 196 + (s.headY || 0);
    c.save();
    c.translate(CX, 318);
    c.rotate(rad(s.tilt || 0));
    c.translate(-CX, -318);
    if (L.hairStyle === 'franklin') {
      for (const sd of [-1, 1]) blob(hx + sd * 104, hy + 52, 40, 78, L.hair, 8, sd * -0.15);
    }
    if (L.hairStyle === 'long') blob(hx, hy + 34, 142, 150, L.hair, 9);
    blob(hx, hy, 122, 118, HEAD, 12);
    if (L.hairStyle === 'short' || L.hairStyle === 'bun' || L.hairStyle === 'long') {
      c.save();
      c.beginPath();
      c.ellipse(hx, hy, 122, 118, 0, 0, Math.PI * 2);
      c.clip();
      c.fillStyle = L.hair;
      c.beginPath();
      c.moveTo(hx - 130, hy - 130);
      c.lineTo(hx + 130, hy - 130);
      c.lineTo(hx + 130, hy - 30);
      c.quadraticCurveTo(hx + 60, hy - 70, hx - 10, hy - 50);
      c.quadraticCurveTo(hx - 80, hy - 40, hx - 130, hy - 20);
      c.closePath();
      c.fill();
      c.restore();
      blob(hx, hy, 122, 118, null, 12);
      if (L.hairStyle === 'bun') blob(hx + 10, hy - 128, 34, 30, L.hair, 9);
    }
    if (L.hairStyle === 'franklin') {
      // bald dome with a thin grey fringe over the ears
      for (const sd of [-1, 1]) blob(hx + sd * 112, hy - 10, 18, 40, L.hair, 7);
    }
    if (L.hairStyle === 'wig') {
      c.save();
      c.beginPath();
      c.ellipse(hx, hy, 122, 118, 0, 0, Math.PI * 2);
      c.clip();
      c.fillStyle = L.hair;
      c.fillRect(hx - 130, hy - 130, 260, 62);
      c.restore();
      blob(hx, hy, 122, 118, null, 12);
      for (const sd of [-1, 1]) {
        blob(hx + sd * 122, hy - 6, 26, 22, L.hair, 7);
        blob(hx + sd * 124, hy + 36, 26, 22, L.hair, 7);
      }
      stroke([[hx - 70, hy - 76], [hx + 70, hy - 76]], 5, '#c9c2b4');
    }
    if (L.beard) {
      c.save();
      c.beginPath();
      c.ellipse(hx, hy, 122, 118, 0, 0, Math.PI * 2);
      c.clip();
      c.fillStyle = L.beard;
      c.beginPath();
      c.moveTo(hx - 130, hy + 4);
      c.lineTo(hx - 100, hy + 4);
      c.quadraticCurveTo(hx - 84, hy + 92, hx, hy + 96);
      c.quadraticCurveTo(hx + 84, hy + 92, hx + 100, hy + 4);
      c.lineTo(hx + 130, hy + 4);
      c.lineTo(hx + 130, hy + 130);
      c.lineTo(hx - 130, hy + 130);
      c.closePath();
      c.fill();
      c.restore();
      blob(hx, hy, 122, 118, null, 12);
    }
    face(s, hx, hy);
    if (L.mustache || L.beard) {
      const mc = L.mustache || L.beard, my = hy + 46 + (s.lookY || 0) * 4, mx = hx + (s.lookX || 0) * 8;
      c.fillStyle = mc;
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(mx - 44, my + 10);
      c.quadraticCurveTo(mx - 24, my - 12, mx, my - 2);
      c.quadraticCurveTo(mx + 24, my - 12, mx + 44, my + 10);
      c.quadraticCurveTo(mx, my + 4, mx - 44, my + 10);
      c.closePath();
      c.fill();
      c.stroke();
    }
    if (L.hat) hatOn(hx, hy);
    if (s.shh) {
      // finger on the lips, drawn over the face
      const fx = hx + (s.lookX || 0) * 8 + 6, fy = hy + 54;
      stroke([[CX + 64, 362], [fx + 46, fy + 96], [fx + 4, fy + 70]], 11);
      stroke([[fx + 4, fy + 70], [fx, fy - 28]], 15);
      stroke([[fx + 4, fy + 70], [fx, fy - 28]], 7, HEAD);
      blob(fx + 6, fy + 72, 14, 14, INK, 0);
    }
    c.restore();
    c.restore();
    tex.needsUpdate = true;
  };

  draw();
  return {mesh, draw, canvas: cv};
}
