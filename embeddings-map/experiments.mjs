// Experiments for the article: search without shared words and meaning arithmetic.
// Run: node experiments.mjs e5 | node experiments.mjs gemma
// Output: results/<model>-experiments.json
import { readFileSync, writeFileSync } from 'node:fs';
import { loadEmbedder, MODELS } from './embed.mjs';

const name = process.argv[2];
const cfg = MODELS[name];
const { articles } = JSON.parse(readFileSync('results/articles.json', 'utf8'));
const raw = new Float32Array(readFileSync(`results/${name}.f32`).buffer.slice(0));
const D = raw.length / articles.length;
const embed = await loadEmbedder(name);
const dot = (a, b) => a.reduce((s, x, k) => s + x * b[k], 0);
const norm = (v) => {
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
};

// 1. Search: queries that share no words with the title of the target article.
const QUERIES = [
  'разложить карточки ровными рядами и колонками',
  'подождать ответ сервера и не заморозить страницу',
  'шапка не уезжает при прокрутке',
  'запомнить настройки пользователя, чтобы не пропали после перезагрузки',
  'как незрячий человек узнает, что нарисовано на картинке',
  'откатить последние изменения в репозитории',
  'center a div horizontally and vertically',
  'кнопка дрожит, когда на неё наводишь мышку',
];
// Same as the demo: match the first 5 letters of a word, so that Russian word forms still match.
const words = (s) => new Set((s.toLowerCase().match(/[a-zа-яё0-9]{3,}/g) ?? []).map((w) => w.slice(0, 5)));
const search = [];
for (const query of QUERIES) {
  const [qv] = await embed([cfg.query(query)]);
  const scored = articles.map((a, i) => [i, dot(qv, raw.subarray(i * D, (i + 1) * D))]).sort((a, b) => b[1] - a[1]);
  // Naive word search for comparison: how many query words appear in the title and description.
  const qw = words(query);
  const lexical = articles
    .map((a, i) => [i, [...words(`${a.title} ${a.description}`)].filter((w) => qw.has(w)).length])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([i, n]) => `${articles[i].id} (${n} сл.)`);
  search.push({
    query,
    semantic: scored.slice(0, 5).map(([i, s]) => `${articles[i].id} — ${articles[i].title} (${s.toFixed(3)})`),
    lexical,
  });
}

// 2. Meaning arithmetic on single words.
// Candidates come from a small vocabulary. Two variants of the answer:
// honest (input words are candidates too) and "as in word2vec papers" (input words excluded).
const VOCAB = [
  'король', 'королева', 'мужчина', 'женщина', 'принц', 'принцесса', 'царь', 'царица', 'монарх', 'трон',
  'мальчик', 'девочка', 'отец', 'мать', 'брат', 'сестра', 'муж', 'жена', 'человек', 'корона',
  'Париж', 'Франция', 'Рим', 'Италия', 'Берлин', 'Германия', 'Мадрид', 'Испания', 'Лондон', 'Англия', 'Москва', 'Россия',
  'margin', 'padding', 'border', 'снаружи', 'внутри', 'отступ', 'рамка',
  'flexbox', 'grid', 'строка', 'сетка', 'колонка', 'одномерный', 'двумерный',
  'врач', 'медсестра', 'программист', 'программистка', 'учитель', 'учительница', 'инженер',
  'щенок', 'собака', 'котёнок', 'кошка', 'кот',
];
const EQUATIONS = [
  ['король', 'мужчина', 'женщина', 'королева'],
  ['принц', 'мальчик', 'девочка', 'принцесса'],
  ['Париж', 'Франция', 'Италия', 'Рим'],
  ['Берлин', 'Германия', 'Испания', 'Мадрид'],
  ['щенок', 'собака', 'кошка', 'котёнок'],
  ['margin', 'снаружи', 'внутри', 'padding'],
  ['flexbox', 'одномерный', 'двумерный', 'grid'],
  ['врач', 'мужчина', 'женщина', null],
  ['программист', 'мужчина', 'женщина', null],
];
// Single words are queries without context, so they are encoded as queries.
const vocabVec = new Map();
for (let i = 0; i < VOCAB.length; i += 16) {
  const batch = VOCAB.slice(i, i + 16);
  (await embed(batch.map((w) => cfg.query(w)))).forEach((v, k) => vocabVec.set(batch[k], v));
}
const arithmetic = EQUATIONS.map(([a, b, c, expected]) => {
  const target = norm(vocabVec.get(a).map((x, k) => x - vocabVec.get(b)[k] + vocabVec.get(c)[k]));
  const ranked = VOCAB.map((w) => [w, dot(target, vocabVec.get(w))]).sort((x, y) => y[1] - x[1]);
  const fmt = (list) => list.slice(0, 4).map(([w, s]) => `${w} ${s.toFixed(3)}`);
  return {
    equation: `${a} − ${b} + ${c}`,
    expected,
    honest: fmt(ranked),
    inputsExcluded: fmt(ranked.filter(([w]) => ![a, b, c].includes(w))),
  };
});

writeFileSync(`results/${name}-experiments.json`, JSON.stringify({ model: name, search, arithmetic }, null, 1));
for (const s of search) console.log(`\n«${s.query}»\n  смысл: ${s.semantic.slice(0, 3).join('\n         ')}\n  слова: ${s.lexical.join(', ') || '—'}`);
for (const a of arithmetic) console.log(`\n${a.equation} (ждём ${a.expected ?? '?'})\n  честно: ${a.honest.join(', ')}\n  без входных: ${a.inputsExcluded.join(', ')}`);
