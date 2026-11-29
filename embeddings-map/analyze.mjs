// Map and analysis of one model: neighbors, check against related, UMAP, outliers.
// Run: node analyze.mjs e5 | node analyze.mjs gemma
// Output: results/<model>-map.json (coordinates) and results/<model>-report.json (numbers).
import { readFileSync, writeFileSync } from 'node:fs';
import { UMAP } from 'umap-js';

const name = process.argv[2];
const { articles } = JSON.parse(readFileSync('results/articles.json', 'utf8'));
const raw = new Float32Array(readFileSync(`results/${name}.f32`).buffer.slice(0));
const N = articles.length;
const D = raw.length / N;
const vec = (i) => raw.subarray(i * D, (i + 1) * D);

// Vectors are normalized, so cosine = dot product.
const dot = (a, b) => {
  let s = 0;
  for (let k = 0; k < a.length; k++) s += a[k] * b[k];
  return s;
};
const sim = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => dot(vec(i), vec(j))));
const K = 10;
const neighbors = sim.map((row, i) =>
  row.map((s, j) => [j, s]).filter(([j]) => j !== i).sort((a, b) => b[1] - a[1]).slice(0, K),
);
const idx = new Map(articles.map((a, i) => [a.id, i]));

// 1. Check against the editors: how many articles from the related field are in the top 10 neighbors.
let relTotal = 0;
let relHit = 0;
for (let i = 0; i < N; i++) {
  const top = new Set(neighbors[i].map(([j]) => j));
  for (const r of articles[i].related) {
    if (!idx.has(r)) continue;
    relTotal++;
    if (top.has(idx.get(r))) relHit++;
  }
}

// 2. Spread of cosines: which values occur at all.
const all = [];
for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) all.push(sim[i][j]);
all.sort((a, b) => a - b);
const q = (p) => +all[Math.floor(p * (all.length - 1))].toFixed(3);

// 3. Outliers: articles whose neighbors mostly come from another section.
const strangers = [];
for (let i = 0; i < N; i++) {
  const other = neighbors[i].filter(([j]) => articles[j].section !== articles[i].section);
  if (other.length >= 7) {
    strangers.push({
      id: articles[i].id,
      title: articles[i].title,
      foreign: other.length,
      top3: neighbors[i].slice(0, 3).map(([j, s]) => `${articles[j].id} (${s.toFixed(3)})`),
    });
  }
}
// Loners: articles whose nearest neighbor is farthest away.
const lonely = neighbors
  .map((n, i) => ({ id: articles[i].id, title: articles[i].title, best: +n[0][1].toFixed(3), nearest: articles[n[0][0]].id }))
  .sort((a, b) => a.best - b.best)
  .slice(0, 10);
// Twins: the most similar pairs.
const twins = [];
for (let i = 0; i < N; i++) {
  const [j, s] = neighbors[i][0];
  if (i < j) twins.push({ a: articles[i].id, b: articles[j].id, sim: +s.toFixed(3) });
}
twins.sort((a, b) => b.sim - a.sim);

// 4. UMAP: 384 (or 768) numbers to 2. Fixed seed, so the map is reproducible.
let seed = 42;
const random = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const data = articles.map((_, i) => Array.from(vec(i)));
const umap = new UMAP({ nComponents: 2, nNeighbors: 15, minDist: 0.1, random });
const xy = umap.fit(data);

// 5. What gets lost: the share of the 10 real neighbors that stay among the 10 nearest dots on the map.
const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
let kept = 0;
const keptPer = [];
for (let i = 0; i < N; i++) {
  const mapTop = xy.map((p, j) => [j, d2(p, xy[i])]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, K);
  const mapSet = new Set(mapTop.map(([j]) => j));
  const k = neighbors[i].filter(([j]) => mapSet.has(j)).length;
  kept += k;
  keptPer.push({ id: articles[i].id, kept: k });
}

// Normalize coordinates to 0..1 for the demo.
const xs = xy.map((p) => p[0]);
const ys = xy.map((p) => p[1]);
const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
const map = articles.map((a, i) => ({
  id: a.id,
  x: +((xy[i][0] - minX) / (maxX - minX)).toFixed(4),
  y: +((xy[i][1] - minY) / (maxY - minY)).toFixed(4),
}));

const report = {
  model: name,
  dim: D,
  articles: N,
  relatedInTop10: { hit: relHit, total: relTotal, share: +(relHit / relTotal).toFixed(3) },
  cosine: { min: q(0), p5: q(0.05), median: q(0.5), p95: q(0.95), max: q(1) },
  mapKeepsNeighbors: +(kept / (N * K)).toFixed(3),
  worstOnMap: keptPer.sort((a, b) => a.kept - b.kept).slice(0, 10),
  strangers: strangers.sort((a, b) => b.foreign - a.foreign),
  lonely,
  twins: twins.slice(0, 10),
  neighbors: Object.fromEntries(articles.map((a, i) => [a.id, neighbors[i].map(([j]) => articles[j].id)])),
};
writeFileSync(`results/${name}-map.json`, JSON.stringify(map));
writeFileSync(`results/${name}-report.json`, JSON.stringify(report, null, 1));
const { neighbors: _, strangers: s, ...short } = report;
console.log(JSON.stringify({ ...short, strangersCount: s.length }, null, 1));
