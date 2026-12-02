// Feed cards: one 1080×1350 image per post, drawn from a manifest entry.
// Pure: the same post always gives the same picture. Characters come from
// sims/franklin/stick.js, drawn as plain 2D canvases (no three.js). US maps come
// from us-atlas (Census, already projected to Albers USA, 975×610 space).
import {createChar, INK} from '../sims/franklin/stick.js';
import {feature} from 'topojson-client';
import US from 'us-atlas/states-albers-10m.json';

const STATES = feature(US, US.objects.states).features;
const ABBR = {Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO', Connecticut: 'CT', Delaware: 'DE', 'District of Columbia': 'DC', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD', Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY'};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
/** *word* → highlighted word */
const rich = (s) => esc(s).replace(/\*([^*]+)\*/g, '<span class="hl">$1</span>');

/** shrink font-size until the element fits its box */
const fit = (el, start, min) => {
  let fs = start;
  el.style.fontSize = fs + 'px';
  while (fs > min && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
    fs -= 2;
    el.style.fontSize = fs + 'px';
  }
};

const character = (c) => {
  const ch = createChar(null, c.look || 'tourist');
  ch.draw({expr: c.expr || 'neutral', armL: c.armL || [20, 10], armR: c.armR || [20, 10], propR: c.propR || null, propL: c.propL || null, lookX: c.lookX ?? 0, lookY: c.lookY ?? 0, sweat: !!c.sweat, talk: c.talk || 0});
  ch.canvas.className = 'char ' + (c.side || 'right');
  return ch.canvas;
};

/** US map on a canvas: highlighted states by legend key, the rest in the base colour */
const usMap = (p, theme) => {
  const W = 960, H = 600, pad = 10;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  cv.className = 'map';
  const c = cv.getContext('2d');
  const [x0, y0, x1, y1] = US.bbox;
  const s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
  const ox = (W - s * (x1 - x0)) / 2 - s * x0, oy = (H - s * (y1 - y0)) / 2 - s * y0;
  const base = theme === 'cream' ? '#e6d8bb' : theme === 'red' ? '#e36a7c' : '#3a4685';
  const path = (f) => {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    c.beginPath();
    for (const poly of polys)
      for (const ring of poly) {
        ring.forEach(([x, y], i) => (i ? c.lineTo(ox + s * x, oy + s * y) : c.moveTo(ox + s * x, oy + s * y)));
        c.closePath();
      }
  };
  c.lineJoin = 'round';
  for (const f of STATES) {
    const key = p.states[f.properties.name];
    path(f);
    c.fillStyle = key ? p.legend[key].color : base;
    c.fill('evenodd');
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    c.stroke();
  }
  // labels on highlighted states that are big enough to hold one
  c.font = '900 22px Inter';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const f of STATES) {
    if (!p.states[f.properties.name]) continue;
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let best = null, bestA = 0;
    for (const poly of polys) {
      const r = poly[0];
      let a = 0, cx = 0, cy = 0;
      for (let i = 0; i < r.length - 1; i++) {
        const k = r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
        a += k;
        cx += (r[i][0] + r[i + 1][0]) * k;
        cy += (r[i][1] + r[i + 1][1]) * k;
      }
      if (Math.abs(a) > bestA) {
        bestA = Math.abs(a);
        best = [cx / (3 * a), cy / (3 * a)];
      }
    }
    if (!best || bestA * s * s < 2 * 1400) continue;
    const [lx, ly] = [ox + s * best[0], oy + s * best[1]];
    c.lineWidth = 6;
    c.strokeStyle = '#ffffff';
    c.strokeText(ABBR[f.properties.name] || '', lx, ly);
    c.fillStyle = INK;
    c.fillText(ABBR[f.properties.name] || '', lx, ly);
  }
  return cv;
};

const templates = {
  fact: (p) => `
    <div class="tag">${esc(p.tag || 'DID YOU KNOW?')}</div>
    <h1 class="headline">${rich(p.headline)}</h1>
    ${p.big ? `<div class="big">${esc(p.big)}</div>` : ''}
    ${p.body ? `<p class="body">${rich(p.body)}</p>` : ''}`,
  wyr: (p) => `
    <div class="tag">${esc(p.tag || 'WOULD YOU RATHER…')}</div>
    <div class="opts">
      <div class="opt a"><span class="letter">A</span><span class="otext"><span>${rich(p.a)}</span></span></div>
      <div class="or">OR</div>
      <div class="opt b"><span class="letter">B</span><span class="otext"><span>${rich(p.b)}</span></span></div>
    </div>
    <div class="cta">COMMENT <b>A</b> OR <b>B</b></div>`,
  myth: (p) => `
    <div class="tag">${esc(p.tag || 'MYTH VS FACT')}</div>
    <div class="panel mythp"><span class="stamp">MYTH</span><p class="ptext">${rich(p.myth)}</p></div>
    <div class="panel factp"><span class="stamp">FACT</span><p class="ptext">${rich(p.fact)}</p></div>`,
  opinion: (p) => `
    <div class="tag">${esc(p.tag || 'MONEY TRUTH')}</div>
    <h1 class="statement">${rich(p.statement)}</h1>
    <div class="rule"></div>
    ${p.body ? `<p class="body">${rich(p.body)}</p>` : ''}`,
  map: (p) => `
    <div class="tag">${esc(p.tag || 'USA')}</div>
    <h1 class="headline">${rich(p.headline)}</h1>
    <div class="mapbox"></div>
    <div class="legend">${Object.values(p.legend).map((l) => `<span class="key"><i style="background:${esc(l.color)}"></i>${esc(l.label)}</span>`).join('')}</div>
    ${p.note ? `<p class="note">${rich(p.note)}</p>` : ''}`,
};

window.renderCard = async (p) => {
  await document.fonts.ready;
  const card = document.getElementById('card');
  card.className = `card ${p.format} theme-${p.theme || 'cream'}`;
  card.innerHTML = templates[p.format](p) + (p.source ? `<div class="src">Source: ${esc(p.source)}</div>` : '');
  if (p.format === 'map') card.querySelector('.mapbox').appendChild(usMap(p, p.theme || 'cream'));
  if (p.char) card.appendChild(character(p.char));
  const h = card.querySelector('.headline');
  if (h) fit(h, p.format === 'map' ? 78 : p.big ? 92 : 104, 48);
  const st = card.querySelector('.statement');
  if (st) fit(st, 112, 56);
  const big = card.querySelector('.big');
  if (big) fit(big, 150, 70);
  const b = card.querySelector('.body');
  if (b) fit(b, 58, 32);
  const n = card.querySelector('.note');
  if (n) fit(n, 40, 26);
  card.querySelectorAll('.otext').forEach((el) => fit(el, 84, 36));
  card.querySelectorAll('.ptext').forEach((el) => fit(el, 70, 32));
  return true;
};
