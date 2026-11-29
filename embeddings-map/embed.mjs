// Computes article embeddings from results/articles.json.
// Run: node embed.mjs e5 | node embed.mjs gemma
// Output: results/<model>.f32, N float32 vectors in a row, already normalized (length 1).
import { readFileSync, writeFileSync } from 'node:fs';
import { pipeline, AutoTokenizer, AutoModel, env } from '@huggingface/transformers';

env.cacheDir = '.cache';

export const MODELS = {
  e5: {
    id: 'Xenova/multilingual-e5-small',
    dtype: 'q8',
    // e5 was trained with prefixes: "passage: " for documents, "query: " for queries
    doc: (t) => `passage: ${t}`,
    query: (t) => `query: ${t}`,
  },
  gemma: {
    id: 'onnx-community/embeddinggemma-300m-ONNX',
    dtype: 'q4',
    // prefixes from the model card on Hugging Face
    doc: (t) => `title: none | text: ${t}`,
    query: (t) => `task: search result | query: ${t}`,
  },
};

export async function loadEmbedder(name) {
  const cfg = MODELS[name];
  if (name === 'e5') {
    const extractor = await pipeline('feature-extraction', cfg.id, { dtype: cfg.dtype });
    return async (texts) => {
      const out = await extractor(texts, { pooling: 'mean', normalize: true });
      return out.tolist();
    };
  }
  const tokenizer = await AutoTokenizer.from_pretrained(cfg.id);
  const model = await AutoModel.from_pretrained(cfg.id, { dtype: cfg.dtype });
  return async (texts) => {
    const inputs = await tokenizer(texts, { padding: true, truncation: true, max_length: 512 });
    const { sentence_embedding } = await model(inputs);
    return sentence_embedding.tolist();
  };
}

export const docText = (a) => [a.title, a.description, a.text].filter(Boolean).join('. ');

if (import.meta.url === `file://${process.argv[1]}`) {
  const name = process.argv[2];
  if (!MODELS[name]) throw new Error(`model: ${Object.keys(MODELS).join(' | ')}`);
  const { articles } = JSON.parse(readFileSync('results/articles.json', 'utf8'));
  const embed = await loadEmbedder(name);
  const BATCH = 8;
  const vectors = [];
  const t0 = Date.now();
  for (let i = 0; i < articles.length; i += BATCH) {
    const batch = articles.slice(i, i + BATCH).map((a) => MODELS[name].doc(docText(a)));
    vectors.push(...(await embed(batch)));
    if ((i / BATCH) % 20 === 0) console.log(`${name}: ${i + batch.length}/${articles.length}`);
  }
  const dim = vectors[0].length;
  const flat = new Float32Array(vectors.length * dim);
  vectors.forEach((v, i) => flat.set(v, i * dim));
  writeFileSync(`results/${name}.f32`, Buffer.from(flat.buffer));
  console.log(`${name}: ${vectors.length}×${dim}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
