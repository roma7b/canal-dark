// Build the posting board for a batch: one page with every post, its time (New York and
// Brasília), the image and one-tap copy for the caption and the pinned comment.
//
//   node feed/board.mjs feed/batches/<id> [title]   → feed/batches/<id>/board.html (images/ beside it)
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2] || '');
const TITLE = process.argv[3] || 'Posts da semana';
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const posts = [...manifest.posts].sort((a, b) => Date.parse(a.slot) - Date.parse(b.slot));
const part = (iso, tz, o) => new Intl.DateTimeFormat('pt-BR', {timeZone: tz, ...o}).format(new Date(iso));
const FORMAT = {fact: 'Fato', wyr: 'Would you rather', myth: 'Mito × fato', opinion: 'Opinião', map: 'Mapa'};
const data = posts.map((p) => ({
  id: p.id,
  day: part(p.slot, 'America/Sao_Paulo', {weekday: 'long', day: '2-digit', month: 'long'}),
  brt: part(p.slot, 'America/Sao_Paulo', {hour: '2-digit', minute: '2-digit'}),
  ny: part(p.slot, 'America/New_York', {hour: '2-digit', minute: '2-digit'}),
  img: p.image,
  format: FORMAT[p.format] || p.format,
  caption: p.caption,
  comment: p.comment || '',
  commentWhen: p.commentWhen || '',
  sources: (p.sources || []).join(' · '),
}));
const first = data[0], last = data[data.length - 1];

const html = `<title>${TITLE}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;700;900&display=swap" rel="stylesheet">
<style>
/* VOICE work tool, the brand of the posts themselves
   IDEA a printed weekly posting schedule pinned next to the phone
   PICTURE the schedule itself: big hanging times, each post's card image beside its caption
   COLOUR yellow #ffd23f band, ink #1d1b2e, cream #f6ecd8 ground; night ink ground
   TYPE Inter 900 display + Inter 500/700 text
   LAYOUT laptop: time column | image | caption and actions; phone: time over image and actions */
:root{color-scheme:light dark;--bg:light-dark(#f6ecd8,#15131f);--ink:light-dark(#1d1b2e,#f4efe4);--card:light-dark(#fffaf0,#211e30);--line:light-dark(#1d1b2e,#4a4560);--soft:light-dark(#5a5468,#b9b2c8);--yel:#ffd23f;--ok:light-dark(#2f7a3f,#6fd08a)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{background:var(--bg);color:var(--ink);font:16px/1.5 Inter,system-ui,sans-serif;overflow-x:clip;margin:0}
.band{padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px))}
header.band{background:var(--yel);color:#1d1b2e;margin-top:calc(-1*env(safe-area-inset-top,0px));padding-top:calc(env(safe-area-inset-top,0px) + 28px);padding-bottom:24px;border-bottom:6px solid #1d1b2e}
.wrap{max-width:1100px;margin:0 auto}
h1{font:900 clamp(32px,6vw,48px)/1.05 Inter,sans-serif;letter-spacing:-.02em;margin:0}
.sub{margin:8px 0 0;font-weight:500}
.prog{display:flex;align-items:center;gap:12px;margin-top:16px;font-weight:700}
.bar{flex:1;max-width:360px;height:14px;border:3px solid #1d1b2e;border-radius:10px;background:#fffaf0;overflow:hidden}
.bar i{display:block;height:100%;background:#1d1b2e;width:0;transition:width .3s}
main.band{padding-block:28px 56px}
h2{font:900 22px/1.2 Inter,sans-serif;margin:30px 0 12px;text-transform:none}
h2:first-child{margin-top:0}
.post{display:grid;grid-template-columns:110px 220px minmax(0,1fr);gap:20px;align-items:start;background:var(--card);border:3px solid var(--line);border-radius:18px;padding:18px;margin-bottom:16px;box-shadow:6px 6px 0 var(--line)}
.post.done{opacity:.55}
.time b{display:block;font:900 40px/1 Inter,sans-serif;letter-spacing:-.02em;white-space:nowrap}
.time span{display:block;color:var(--soft);font-size:14px;margin-top:4px;white-space:nowrap}
.thumb img{display:block;width:100%;border-radius:10px;border:2px solid var(--line)}
.thumb a{display:block}
.thumb small{display:block;color:var(--soft);font-size:13px;margin-top:6px}
.meta{font-size:13px;font-weight:700;color:var(--soft);margin:0 0 6px}
.cap{font:700 20px/1.35 Inter,sans-serif;margin:0 0 10px;overflow-wrap:anywhere}
.com{margin:0 0 10px;color:var(--soft);font-size:15px;overflow-wrap:anywhere}
.row{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}
button{font:700 15px Inter,sans-serif;min-height:44px;padding:0 16px;border-radius:12px;border:3px solid var(--line);background:var(--yel);color:#1d1b2e;cursor:pointer}
button.alt{background:var(--card);color:var(--ink)}
button:focus-visible{outline:3px solid var(--ok);outline-offset:2px}
button.ok{background:var(--ok);color:#fff;border-color:var(--ok)}
label.chk{display:inline-flex;align-items:center;gap:8px;font-weight:700;min-height:44px;cursor:pointer}
label.chk input{width:22px;height:22px;accent-color:#1d1b2e}
.src{font-size:13px;color:var(--soft);margin:4px 0 0}
.how{font-size:15px;color:var(--soft);max-width:70ch}
@media(max-width:720px){.post{grid-template-columns:150px minmax(0,1fr)}.thumb{grid-column:1;grid-row:1}.time{grid-column:2;grid-row:1}.body{grid-column:1/-1;grid-row:2}}
@media(max-width:420px){.post{grid-template-columns:130px minmax(0,1fr);gap:14px}.time b{font-size:34px}}
</style>
<header class="band"><div class="wrap">
<h1>${TITLE}</h1>
<p class="sub">${data.length} posts · ${first.day} a ${last.day} · horários de Brasília, com Nova York ao lado</p>
<div class="prog"><div class="bar"><i id="bar"></i></div><span id="count">0 de ${data.length} agendados</span></div>
</div></header>
<main class="band"><div class="wrap">
<p class="how">Para cada post: toque na imagem e salve, copie a legenda, agende no Facebook no horário indicado e marque "Agendado". O comentário é para fixar depois de publicar.</p>
<div id="list"></div>
</div></main>
<script>
{
const POSTS = ${JSON.stringify(data)};
const KEY = 'board-${manifest.id}';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
let done = {};
try { done = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { done = {}; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {} };
const list = document.getElementById('list');
let html = '', day = '';
for (const p of POSTS) {
  if (p.day !== day) { day = p.day; html += '<h2>' + esc(day.charAt(0).toUpperCase() + day.slice(1)) + '</h2>'; }
  html += '<article class="post' + (done[p.id] ? ' done' : '') + '" id="' + esc(p.id) + '">'
    + '<div class="time"><b>' + esc(p.brt) + '</b><span>Brasília</span><span>' + esc(p.ny) + ' Nova York</span></div>'
    + '<div class="thumb"><a href="' + esc(p.img) + '"><img src="' + esc(p.img) + '" alt="Imagem do post ' + esc(p.id) + '" loading="lazy"></a><small>Toque para abrir e salvar</small></div>'
    + '<div class="body"><p class="meta">' + esc(p.id.toUpperCase()) + ' · ' + esc(p.format) + '</p>'
    + '<p class="cap">' + esc(p.caption) + '</p>'
    + '<div class="row"><button data-copy="cap" data-id="' + esc(p.id) + '">Copiar legenda</button>'
    + (p.comment ? '<button class="alt" data-copy="com" data-id="' + esc(p.id) + '">Copiar comentário</button>' : '') + '</div>'
    + (p.comment ? '<p class="com">' + (p.commentWhen ? esc(p.commentWhen) + ': ' : 'Comentário para fixar: ') + esc(p.comment) + '</p>' : '')
    + '<label class="chk"><input type="checkbox" data-done="' + esc(p.id) + '"' + (done[p.id] ? ' checked' : '') + '> Agendado</label>'
    + (p.sources ? '<p class="src">Fontes: ' + esc(p.sources) + '</p>' : '') + '</div></article>';
}
list.innerHTML = html;
const count = () => {
  const n = POSTS.filter((p) => done[p.id]).length;
  document.getElementById('count').textContent = n + ' de ' + POSTS.length + ' agendados';
  document.getElementById('bar').style.width = (100 * n / POSTS.length) + '%';
};
count();
const copy = async (text, btn) => {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    t.remove();
  }
  const was = btn.textContent;
  btn.textContent = ok ? 'Copiado ✓' : 'Não deu: selecione o texto';
  btn.classList.toggle('ok', ok);
  setTimeout(() => { btn.textContent = was; btn.classList.remove('ok'); }, 1600);
};
list.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-copy]');
  if (!b) return;
  const p = POSTS.find((x) => x.id === b.dataset.id);
  copy(b.dataset.copy === 'cap' ? p.caption : p.comment, b);
});
list.addEventListener('change', (e) => {
  const c = e.target.closest('input[data-done]');
  if (!c) return;
  done[c.dataset.done] = c.checked;
  save();
  c.closest('.post').classList.toggle('done', c.checked);
  count();
});
}
</script>
`;
fs.writeFileSync(path.join(dir, 'board.html'), html);
console.log(`→ ${path.join(path.relative(process.cwd(), dir), 'board.html')} (${data.length} posts)`);
