// Extract US states from us-atlas (U.S. Census, public domain) with their flags from
// us-state-flags (ISC) into the same JSON shape as extract-countries.mjs:
//   node scripts/extract-states.mjs <out.json> Alaska=ak Texas=tx ...
import fs from 'node:fs';
import {feature} from 'topojson-client';

const [out, ...specs] = process.argv.slice(2);
const atlas = JSON.parse(fs.readFileSync('node_modules/us-atlas/states-10m.json', 'utf8'));
const feats = feature(atlas, atlas.objects.states).features;
const simplify = (pts, tol) => {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    let md = 0, mi = -1;
    const [x1, y1] = pts[a], [x2, y2] = pts[b];
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) {
      const d = L < 1e-6 ? Math.hypot(pts[i][0] - x1, pts[i][1] - y1) : Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L;
      if (d > md) (md = d), (mi = i);
    }
    if (md > tol) {
      keep[mi] = 1;
      st.push([a, mi], [mi, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
};
const res = {};
for (const spec of specs) {
  const [name, code] = spec.split('=');
  const f = feats.find((x) => x.properties.name === name);
  if (!f) throw new Error(`no ${name}`);
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const rings = polys
    .map((p) => {
      const s = simplify(p[0], 0.01);
      return (s.length >= 4 ? s : p[0]).map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]);
    })
    .filter((r) => r.length >= 4);
  const js = fs.readFileSync(`node_modules/us-state-flags/src/components/flags/Flag${code.toUpperCase()}.js`, 'utf8');
  const vb = js.match(/viewBox: '([^']+)'/)[1];
  const inner = js.match(/__html: `([\s\S]*?)`/)[1];
  // the traced California flag mangles its lettering: paint it over with real text
  const fix = code === 'ca' ? (() => {
    const [, , w, h] = vb.split(/\s+/).map(Number);
    return `<rect x="${w * 0.12}" y="${h * 0.66}" width="${w * 0.76}" height="${h * 0.15}" fill="#ffffff"/><text x="${w / 2}" y="${h * 0.765}" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="${h * 0.082}" fill="#5c2e1a" letter-spacing="${w * 0.004}">CALIFORNIA REPUBLIC</text>`;
  })() : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="none" width="600" height="400">${inner}${fix}</svg>`;
  res[code] = {name, flag: code, rings, svg};
  console.log(name, rings.length, 'rings', rings.reduce((s, x) => s + x.length, 0), 'pts', (svg.length / 1024).toFixed(0), 'KB svg');
}
fs.writeFileSync(out, JSON.stringify(res));
console.log(out, (fs.statSync(out).size / 1024).toFixed(0), 'KB');
