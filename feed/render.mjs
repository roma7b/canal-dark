// Render a weekly batch of feed posts to 1080×1350 PNGs.
//
//   node feed/render.mjs feed/batches/<id>            validate, render every post, write posts.md
//   node feed/render.mjs feed/batches/<id> --dry      validate only (nothing rendered, nothing written)
//   node feed/render.mjs feed/batches/<id> --only a,b render only these post ids
//
// Every entry is validated before anything is rendered; one bad entry stops the run.
// Rendered posts move to status "exported" and their topic keys go to feed/history.jsonl.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as esbuild from 'esbuild';
import {chromium} from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const argv = process.argv.slice(2);
const dir = path.resolve(argv[0] || '');
const dry = argv.includes('--dry');
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
if (!fs.existsSync(path.join(dir, 'manifest.json'))) {
  console.error('usage: node feed/render.mjs feed/batches/<id> [--dry] [--only id1,id2]');
  process.exit(1);
}
const config = JSON.parse(fs.readFileSync(path.join(HERE, 'config.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const histFile = path.join(HERE, 'history.jsonl');
const history = fs.existsSync(histFile) ? fs.readFileSync(histFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];

// ------------------------------------------------------------------ validate everything first
const US_NAMES = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/us-atlas/states-albers-10m.json'), 'utf8')).objects.states.geometries.map((g) => g.properties.name));
const L = config.limits;
const plain = (s) => String(s || '').replace(/\*/g, '');
const errors = [], warnings = [];
const ids = new Set(), keys = new Set();
for (const p of manifest.posts) {
  const at = `${p.id || '?'}:`;
  const need = (cond, msg) => cond || errors.push(`${at} ${msg}`);
  need(p.id && !ids.has(p.id), 'missing or duplicate id');
  ids.add(p.id);
  need(!(config.disabledFormats || {})[p.format], `format "${p.format}" is disabled: ${(config.disabledFormats || {})[p.format]}`);
  need(config.formats[p.format] || (config.disabledFormats || {})[p.format], `unknown format "${p.format}"`);
  need(config.themes.includes(p.theme), `unknown theme "${p.theme}"`);
  need(config.pillars[p.pillar], `unknown pillar "${p.pillar}"`);
  need(p.slot && !Number.isNaN(Date.parse(p.slot)), 'slot must be an ISO date-time with offset');
  need(p.topic && !keys.has(p.topic), 'missing or duplicate topic key');
  keys.add(p.topic);
  const seen = history.find((h) => h.topic === p.topic && h.batch !== manifest.id);
  need(!seen, `topic "${p.topic}" already used in batch ${seen && seen.batch}`);
  const cap = String(p.caption || '');
  need(cap.length >= L.captionMin && cap.length <= L.captionMax, `caption must be ${L.captionMin}-${L.captionMax} chars (has ${cap.length})`);
  need(!cap.includes('?'), 'caption must not ask a question');
  need(!String(p.comment || '').includes('?'), 'comment must not ask a question');
  if (p.tag) need(p.tag.length <= L.tag, `tag over ${L.tag} chars`);
  if (p.format === 'fact') {
    need(p.headline && plain(p.headline).length <= L.headline, `headline missing or over ${L.headline} chars`);
    if (p.body) need(plain(p.body).length <= L.body, `body over ${L.body} chars`);
    if (p.big) need(p.big.length <= L.big, `big number over ${L.big} chars`);
  }
  if (p.format === 'myth') for (const k of ['myth', 'fact']) need(p[k] && plain(p[k]).length <= L.mythFact, `${k} missing or over ${L.mythFact} chars`);
  if (p.format === 'opinion') {
    need(p.statement && plain(p.statement).length <= L.statement, `statement missing or over ${L.statement} chars`);
    if (p.body) need(plain(p.body).length <= L.body, `body over ${L.body} chars`);
  }
  if (p.format === 'map') {
    need(p.headline && plain(p.headline).length <= L.headline, `headline missing or over ${L.headline} chars`);
    need(p.states && Object.keys(p.states).length > 0, 'map needs states');
    for (const [st, key] of Object.entries(p.states || {})) {
      need(US_NAMES.has(st), `unknown state "${st}"`);
      need(p.legend && p.legend[key], `state "${st}" uses legend key "${key}" that is not in legend`);
    }
    if (p.note) need(plain(p.note).length <= L.note, `note over ${L.note} chars`);
  }
  if (p.format !== 'opinion' || /\d/.test(plain(p.body))) need(Array.isArray(p.sources) && p.sources.length > 0, 'posts with facts need at least one source');
  const text = [p.headline, p.statement, p.note, p.body, p.a, p.b, p.myth, p.fact, p.caption].filter(Boolean).join(' ').toLowerCase();
  for (const bad of config.noGo) need(!text.includes(bad), `contains no-go phrase "${bad}"`);
}
for (const w of warnings) console.warn('warn', w);
if (errors.length) {
  for (const e of errors) console.error('error', e);
  console.error(`${errors.length} error(s): nothing rendered`);
  process.exit(1);
}
console.log(`${manifest.posts.length} posts valid`);
if (dry) process.exit(0);

// ------------------------------------------------------------------ render
const inter = fs.readFileSync(path.join(ROOT, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).toString('base64');
const bundle = await esbuild.build({entryPoints: [path.join(HERE, 'card.js')], bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'warning'});
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'Inter';font-weight:100 900;font-style:normal;font-display:block;src:url(data:font/woff2;base64,${inter}) format('woff2');}
${fs.readFileSync(path.join(HERE, 'card.css'), 'utf8')}
</style></head><body><div id="card" class="card"></div><script>${bundle.outputFiles[0].text}</script></body></html>`;
const browser = await chromium.launch({executablePath: process.env.CHROMIUM || undefined});
const page = await browser.newPage({viewport: {width: 1080, height: 1350}, deviceScaleFactor: 1});
await page.setContent(html);
await page.evaluate(() => document.fonts.load('900 40px Inter'));
const outDir = path.join(dir, 'images');
fs.mkdirSync(outDir, {recursive: true});
const today = new Date().toISOString().slice(0, 10);
for (const p of manifest.posts) {
  if (only && !only.includes(p.id)) continue;
  await page.evaluate((post) => window.renderCard(post), p);
  const file = `${p.id}.png`;
  await page.locator('#card').screenshot({path: path.join(outDir, file)});
  p.image = `images/${file}`;
  if (p.status === 'draft' || !p.status) p.status = 'exported';
  if (!history.some((h) => h.topic === p.topic)) {
    const h = {topic: p.topic, batch: manifest.id, id: p.id, pillar: p.pillar, format: p.format, date: today};
    history.push(h);
    fs.appendFileSync(histFile, JSON.stringify(h) + '\n');
  }
  console.log(`  ${p.id}  ${p.format.padEnd(5)} ${p.topic}`);
}
await browser.close();
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

// ------------------------------------------------------------------ posting list (manual scheduling)
const fmt = (iso, tz) => new Intl.DateTimeFormat('en-GB', {timeZone: tz, weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}).format(new Date(iso));
const md = [`# Batch ${manifest.id}: ${manifest.posts.length} posts`, '', `Schedule each image with its caption at the time below (New York / Brasília).`, ''];
for (const p of [...manifest.posts].sort((a, b) => Date.parse(a.slot) - Date.parse(b.slot))) {
  md.push(`## ${p.id} · ${fmt(p.slot, 'America/New_York')} NY · ${fmt(p.slot, 'America/Sao_Paulo')} BRT`, '', `![${p.id}](${p.image})`, '', '```', p.caption, '```', '');
  if (p.sources && p.sources.length) md.push(`Sources: ${p.sources.join('; ')}`, '');
}
fs.writeFileSync(path.join(dir, 'posts.md'), md.join('\n'));
console.log(`→ ${path.relative(ROOT, outDir)} and ${path.relative(ROOT, path.join(dir, 'posts.md'))}`);
