// Extract a few countries from world-atlas (Natural Earth, public domain) into a small JSON:
//   node scripts/extract-countries.mjs <out.json> <name>[@10m|@50m]=<flagcode> ...
// Output: {key: {name, flag, rings: [[[lon, lat], ...], ...], svg}}
import fs from 'node:fs';
import {feature} from 'topojson-client';

const [out, ...specs] = process.argv.slice(2);
const load = (res) => JSON.parse(fs.readFileSync(`node_modules/world-atlas/countries-${res}.json`, 'utf8'));
const atlas = {'10m': load('10m'), '50m': load('50m')};
const feats = {};
for (const res of ['10m', '50m']) feats[res] = feature(atlas[res], atlas[res].objects.countries).features;

// Douglas-Peucker in degrees
const simplify = (pts, tol) => {
  if (pts.length < 4 || tol <= 0) return pts;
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
  const [left, flag] = spec.split('=');
  const [name, r = '50m'] = left.split('@');
  const f = feats[r].find((x) => x.properties.name === name);
  if (!f) throw new Error(`no ${name} in ${r}`);
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const tol = r === '50m' ? 0.03 : 0.002;
  const rings = polys.map((p) => (simplify(p[0], tol).length >= 4 ? simplify(p[0], tol) : p[0]).map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)])).filter((p) => p.length >= 4);
  const svg = fs.readFileSync(`node_modules/flag-icons/flags/4x3/${flag}.svg`, 'utf8');
  res[flag] = {name, flag, rings, svg};
  console.log(name, r, rings.length, 'rings', rings.reduce((s, x) => s + x.length, 0), 'pts');
}
fs.writeFileSync(out, JSON.stringify(res));
console.log(out, (fs.statSync(out).size / 1024).toFixed(0), 'KB');
