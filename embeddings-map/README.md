# Measurements for "[A map of meaning: how a model guesses what you're asking](https://blog.alena.rocks/en/embeddings-map/)"

Series "How a model works inside", part 2. Every number in the article comes from here. The detailed write-up with tables is in [`FINDINGS.md`](FINDINGS.md) (in Russian). Русская версия ниже.

## Setup

```bash
./run.sh
```

`run.sh` does everything:

- installs `@huggingface/transformers@4.3.2` and `umap-js@1.4.0` into `node_modules/` (~470 MB);
- makes a sparse clone of [doka-guide/content](https://github.com/doka-guide/content) into `data/doka/` (~14 MB, only `*/*/index.md`);
- downloads two models into `.cache/` (~340 MB).

Needs Node 20+. No API keys or paid APIs: the models run on the CPU. A full run takes about 6 minutes on a MacBook.

`node_modules/`, `data/`, `.cache/`, `demo/`, article texts and float32 vectors are not committed.

## Scripts

| Script | What it does | Output |
| --- | --- | --- |
| `prepare.mjs` | Clones Doka and takes 910 articles from css, html, js, a11y, tools, recipes. Text: title + description + first 1,500 characters without code | `results/articles.json` |
| `embed.mjs <e5\|gemma>` | Article vectors: multilingual-e5-small (384 numbers) or EmbeddingGemma-300m (768) | `results/<model>.f32` |
| `analyze.mjs <e5\|gemma>` | 10 nearest neighbors, overlap with the `related` field, cosine spread, articles in another section, UMAP map | `results/<model>-report.json`, `results/<model>-map.json` |
| `experiments.mjs <e5\|gemma>` | Search by meaning versus word search, word arithmetic | `results/<model>-experiments.json`, `.txt` |
| `build-demo-data.mjs` | Data for the demo in the article: coordinates of both maps, e5 vectors in int8 | `demo/map.json`, `demo/e5.bin` (folder set by `DEMO_OUT`) |

Queries, the arithmetic vocabulary and `results/*-experiments.txt` are in Russian, like the articles.

## Method and caveats

- **Models**: `Xenova/multilingual-e5-small` (q8) and `onnx-community/embeddinggemma-300m-ONNX` (q4) through transformers.js. Papers: e5 [arXiv:2402.05672](https://arxiv.org/abs/2402.05672), EmbeddingGemma [arXiv:2509.20354](https://arxiv.org/abs/2509.20354).
- **Prefixes**: articles are encoded as documents (`passage: ` for e5, `title: none | text: ` for Gemma), queries as queries. For maps and neighbors the model cards recommend symmetric prefixes. With those, the neighbor numbers might shift.
- **Similarity**: cosine of normalized vectors. Numbers from different models can't be compared: with e5 any two articles score 0.73–0.98, with Gemma 0.10–0.95.
- **Map**: UMAP, 15 neighbors, `minDist` 0.1, seed 42. The Gemma map is rotated and mirrored to lie on the e5 map (Procrustes alignment). UMAP paper: [arXiv:1802.03426](https://arxiv.org/abs/1802.03426).
- **Article in another section**: 7 or more of its 10 neighbors come from another section. Counted in the model's space, not on the map.
- **Chance level**: same-section neighbors under random choice, 23.4% (from section sizes); related articles among 10 random ones, 10 / 909 = 1.1%.
- **Word search** is naive: matching the first 5 letters of words of 3+ letters in the title and description.
- **Tips section**: BM25 (k1 = 1.2, b = 0.75) on the same 5-letter stems and the RRF hybrid (k = 60) were computed with a one-off script in the demo's browser console, on the int8 vectors. That script isn't here; the ranks are in `FINDINGS.md`.
- **Word arithmetic**: a vocabulary of 58 words, words are encoded as queries. Two variants: with and without the input words among candidates. The trick: Mikolov et al., 2013, [N13-1090](https://aclanthology.org/N13-1090/); the critique: Nissim et al., [arXiv:1905.09866](https://arxiv.org/abs/1905.09866).
- The ranks of target articles (28, 47, 83 and so on) and the 82% share of the token table in e5's weights are not printed by the scripts. `FINDINGS.md` explains how they were obtained.
- Doka commit at measurement time: `e0dce45`. With a newer commit the numbers will shift a little.

---

# Замеры для статьи «[Карта смыслов: как модель угадывает, о чём вы спрашиваете](https://blog.alena.rocks/embeddings-map/)»

Серия «Как модель устроена внутри», часть 2. Все цифры статьи посчитаны здесь. Подробный разбор с таблицами лежит в [`FINDINGS.md`](FINDINGS.md).

## Подготовка

```bash
./run.sh
```

`run.sh` делает всё сам:

- ставит `@huggingface/transformers@4.3.2` и `umap-js@1.4.0` в `node_modules/` (~470 МБ);
- делает sparse-клон [doka-guide/content](https://github.com/doka-guide/content) в `data/doka/` (~14 МБ, только `*/*/index.md`);
- скачивает две модели в `.cache/` (~340 МБ).

Нужен Node 20+. Ключи и платные API не нужны, модели работают на процессоре. Полный прогон на MacBook занимает около 6 минут.

`node_modules/`, `data/`, `.cache/`, `demo/`, тексты статей и векторы float32 не коммитятся.

## Скрипты

| Скрипт | Что делает | Результат |
| --- | --- | --- |
| `prepare.mjs` | Клонирует Доку, берёт 910 статей из css, html, js, a11y, tools, recipes. Текст: заголовок + описание + первые 1500 символов без кода | `results/articles.json` |
| `embed.mjs <e5\|gemma>` | Векторы статей: multilingual-e5-small (384 числа) или EmbeddingGemma-300m (768) | `results/<модель>.f32` |
| `analyze.mjs <e5\|gemma>` | 10 ближайших соседей, совпадение с полем `related`, разброс косинусов, статьи в чужом разделе, карта UMAP | `results/<модель>-report.json`, `results/<модель>-map.json` |
| `experiments.mjs <e5\|gemma>` | Поиск по смыслу против поиска по словам, арифметика слов | `results/<модель>-experiments.json`, `.txt` |
| `build-demo-data.mjs` | Данные для демо в статье: координаты обеих карт, векторы e5 в int8 | `demo/map.json`, `demo/e5.bin` (папку меняет `DEMO_OUT`) |

## Метод и оговорки

- **Модели**: `Xenova/multilingual-e5-small` (q8) и `onnx-community/embeddinggemma-300m-ONNX` (q4) через transformers.js. Статьи о моделях: e5 [arXiv:2402.05672](https://arxiv.org/abs/2402.05672), EmbeddingGemma [arXiv:2509.20354](https://arxiv.org/abs/2509.20354).
- **Префиксы**: статьи закодированы как документы (`passage: ` у e5, `title: none | text: ` у Gemma), запросы как запросы. Для карты и соседей карточки моделей советуют симметричные префиксы. С ними цифры соседства могли бы сдвинуться.
- **Близость**: косинус нормированных векторов. Числа разных моделей сравнивать нельзя. У e5 любые две статьи похожи на 0,73–0,98, у Gemma на 0,10–0,95.
- **Карта**: UMAP, 15 соседей, `minDist` 0,1, зерно 42. Карта Gemma повёрнута и отражена, чтобы лечь на карту e5 (прокрустово выравнивание). Статья UMAP: [arXiv:1802.03426](https://arxiv.org/abs/1802.03426).
- **Статья в чужом разделе**: 7 и больше из 10 её соседей из другого раздела. Считается в пространстве модели, а не на карте.
- **Случайный уровень**: соседи из того же раздела при случайном выборе 23,4% (по размерам разделов), связанные статьи среди 10 случайных 10 / 909 = 1,1%.
- **Поиск по словам** наивный: совпадение первых 5 букв у слов от 3 букв в заголовке и описании.
- **Раздел советов**: BM25 (k1 = 1,2, b = 0,75) на тех же основах из 5 букв и гибрид через RRF (k = 60) я считала разовым скриптом в консоли браузера на демо, на векторах int8. Этого скрипта здесь нет, места записаны в `FINDINGS.md`.
- **Арифметика слов**: словарь из 58 слов, слова кодируются как запросы. Два варианта: входные слова среди кандидатов и без них. Приём: Mikolov et al., 2013, [N13-1090](https://aclanthology.org/N13-1090/). Критика: Nissim et al., [arXiv:1905.09866](https://arxiv.org/abs/1905.09866).
- Места нужных статей в выдаче (28, 47, 83 и т. п.) и долю 82% таблицы токенов в весах e5 скрипты не печатают. Как они получены, написано в `FINDINGS.md`.
- Коммит Доки на момент замера: `e0dce45`. С новым коммитом цифры немного сдвинутся.
