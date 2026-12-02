// Feed cards: one 1080×1350 image per post, drawn from a manifest entry.
// Pure: the same post always gives the same picture. Characters come from
// sims/franklin/stick.js, drawn as plain 2D canvases (no three.js).
import {createChar} from '../sims/franklin/stick.js';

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
};

window.renderCard = async (p) => {
  await document.fonts.ready;
  const card = document.getElementById('card');
  card.className = `card ${p.format} theme-${p.theme || 'cream'}`;
  card.innerHTML = templates[p.format](p) + (p.source ? `<div class="src">Source: ${esc(p.source)}</div>` : '');
  if (p.char) card.appendChild(character(p.char));
  const h = card.querySelector('.headline');
  if (h) fit(h, p.big ? 92 : 104, 54);
  const big = card.querySelector('.big');
  if (big) fit(big, 150, 70);
  const b = card.querySelector('.body');
  if (b) fit(b, 58, 32);
  card.querySelectorAll('.otext').forEach((el) => fit(el, 84, 36));
  card.querySelectorAll('.ptext').forEach((el) => fit(el, 70, 32));
  return true;
};
