// Builds the demo data (in the blog: public/data/doka-embeddings/, here: demo/ or DEMO_OUT):
//   map.json: titles, sections and coordinates of both maps;
//   e5.bin: e5 vectors in int8 for search in the browser.
// Run: node build-demo-data.mjs (after embed.mjs and analyze.mjs for e5 and gemma)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const OUT = process.env.DEMO_OUT ?? 'demo';
const { commit, articles } = JSON.parse(readFileSync('results/articles.json', 'utf8'));
const e5 = JSON.parse(readFileSync('results/e5-map.json', 'utf8'));
const gemma = JSON.parse(readFileSync('results/gemma-map.json', 'utf8'));

// UMAP lays out the map at a random angle each time and may mirror it.
// Rotate and mirror the Gemma map so it lies as close as possible to the e5 map
// (2D Procrustes alignment). The shape of the map does not change.
function align(src, dst) {
  const c = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  const [sx, sy] = c(src);
  const [dx, dy] = c(dst);
  const a = src.map(([x, y]) => [x - sx, y - sy]);
  const b = dst.map(([x, y]) => [x - dx, y - dy]);
  let best = null;
  for (const flip of [1, -1]) {
    const f = a.map(([x, y]) => [x, flip * y]);
    let num = 0;
    let den = 0;
    f.forEach(([x, y], i) => {
      num += x * b[i][1] - y * b[i][0];
      den += x * b[i][0] + y * b[i][1];
    });
    const t = Math.atan2(num, den);
    const r = f.map(([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]);
    const scale = Math.sqrt(b.reduce((s, p) => s + p[0] ** 2 + p[1] ** 2, 0) / r.reduce((s, p) => s + p[0] ** 2 + p[1] ** 2, 0));
    const pts = r.map(([x, y]) => [x * scale + dx, y * scale + dy]);
    const err = pts.reduce((s, p, i) => s + (p[0] - dst[i][0]) ** 2 + (p[1] - dst[i][1]) ** 2, 0);
    if (!best || err < best.err) best = { pts, err };
  }
  return best.pts;
}
const e5xy = e5.map((p) => [p.x, p.y]);
const gxy = align(gemma.map((p) => [p.x, p.y]), e5xy);
// Fit both maps into a shared 0..1 square.
const all = [...e5xy, ...gxy];
const [minX, maxX] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
const [minY, maxY] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
const span = Math.max(maxX - minX, maxY - minY);
const fit = ([x, y]) => [+((x - minX) / span).toFixed(4), +((y - minY) / span).toFixed(4)];

const items = articles.map((a, i) => ({
  id: a.id,
  t: a.title,
  d: a.description,
  e: fit(e5xy[i]),
  g: fit(gxy[i]),
}));

// e5 vectors to int8 with a scale per vector. 910 × 384 bytes ≈ 350 KB.
const raw = new Float32Array(readFileSync('results/e5.f32').buffer.slice(0));
const N = articles.length;
const D = raw.length / N;
const q = new Int8Array(N * D);
const scales = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const v = raw.subarray(i * D, (i + 1) * D);
  const m = Math.max(...v.map(Math.abs));
  scales[i] = m / 127;
  for (let k = 0; k < D; k++) q[i * D + k] = Math.round(v[k] / scales[i]);
}
// Check: how many of the 10 nearest neighbors match between float32 and int8.
const deq = (i) => Array.from(q.subarray(i * D, (i + 1) * D), (x) => x * scales[i]);
const top = (getVec) => {
  const vs = Array.from({ length: N }, (_, i) => getVec(i));
  return vs.map((v, i) =>
    vs.map((w, j) => [j, v.reduce((s, x, k) => s + x * w[k], 0)]).filter(([j]) => j !== i).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([j]) => j),
  );
};
const tf = top((i) => Array.from(raw.subarray(i * D, (i + 1) * D)));
const tq = top(deq);
const same = tf.reduce((s, list, i) => s + list.filter((j) => tq[i].includes(j)).length, 0) / (N * 10);

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/map.json`, JSON.stringify({ commit, dim: D, count: N, items }));
const bin = Buffer.concat([Buffer.from(q.buffer), Buffer.from(scales.buffer)]);
writeFileSync(`${OUT}/e5.bin`, bin);
const mapBytes = Buffer.byteLength(JSON.stringify({ commit, dim: D, count: N, items }));
console.log(`map.json ${(mapBytes / 1024).toFixed(0)} KiB, e5.bin ${(bin.length / 1024).toFixed(0)} KiB`);
console.log(`int8 keeps ${(same * 100).toFixed(1)}% of top-10 neighbors`);
