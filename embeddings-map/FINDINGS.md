# Карта смыслов Доки: замеры для статьи об эмбеддингах

Все цифры — свой замер этими скриптами, если рядом не указан источник.
Повторить: `./run.sh` (скачает Доку ~14 МБ и две модели ~300 МБ в `.cache/`).

## Данные

- Дока: [doka-guide/content](https://github.com/doka-guide/content), коммит `e0dce45` (22.11.2026).
- 910 статей: css 327, html 137, js 227, a11y 85, tools 90, recipes 44. Заглушки (`tags: placeholder`) выкинуты.
- Текст для модели: заголовок + описание + первые 1500 символов статьи без блоков кода. Одинаковый для обеих моделей.

## Модели

| | multilingual-e5-small | EmbeddingGemma-300m |
|---|---|---|
| Hugging Face (ONNX) | `Xenova/multilingual-e5-small`, q8 | `onnx-community/embeddinggemma-300m-ONNX`, q4 |
| Чисел в векторе | 384 | 768 |
| Файл модели | 118 МБ + токенизатор 17 МБ | 197 МБ + токенизатор 21 МБ |
| Префиксы | `passage: ` / `query: ` | `title: none \| text: ` / `task: search result \| query: ` |
| Статья | [arXiv:2402.05672](https://arxiv.org/abs/2402.05672) | [arXiv:2509.20354](https://arxiv.org/abs/2509.20354) |
| Время на 910 статей (MacBook, CPU) | 43 с; 355 с при параллельной нагрузке | 287 с; 397 с при параллельной нагрузке |

Размеры файлов — по API Hugging Face. Префиксы — из карточек моделей.

### Крючок для моста от статьи про токены

У e5-small словарь 250 037 токенов, у каждого вектор из 384 чисел: это 96 млн параметров.
12 слоёв трансформера — примерно 21 млн. Таблица «токен → вектор» — 82% всех весов модели.
Подсчёт по `config.json` модели (`vocab_size`, `hidden_size`, `num_hidden_layers`, `intermediate_size`),
без мелочей вроде позиционных эмбеддингов и LayerNorm.

## Косинусная близость

| | e5-small | EmbeddingGemma |
|---|---|---|
| минимум | 0,734 | 0,102 |
| 5-й перцентиль | 0,796 | 0,281 |
| медиана | 0,829 | 0,395 |
| 95-й перцентиль | 0,865 | 0,543 |
| максимум | 0,984 | 0,950 |

У e5 любые две статьи Доки похожи на 0,73–0,98. Авторы объясняют это низкой температурой 0,01
в контрастивной функции потерь: [FAQ в карточке модели](https://huggingface.co/intfloat/multilingual-e5-small), вопрос 3.
Вывод для статьи: само число ничего не значит, важен порядок. И сравнивать числа разных моделей нельзя.

Самые похожие пары (обе модели сходятся): `query-selector` и `query-selector-all`, `mouseout` и `mouseover`,
`scrollsnapchange` и `scrollsnapchanging` (0,95–0,98).

## Насколько модель согласна с редакторами

У статей Доки есть поле `related` — три связанных материала, их указывает автор статьи по [шаблону](https://github.com/doka-guide/content/blob/main/docs/contributing.md). Шаблон просит не ставить туда соседние по списку статьи, поэтому полного совпадения с ближайшими соседями не будет. Сколько таких ссылок попало в 10 ближайших соседей:

- e5-small: 1149 из 2611 — **44,0%**;
- EmbeddingGemma: 1295 из 2611 — **49,6%**.

Модели между собой: в среднем 5,9 из 10 соседей совпадают (59,1%).

Случайный уровень для сравнения (посчитано по размерам разделов, без замера моделями):

- сосед из того же раздела при случайном выборе: Σ n(n−1) / (N(N−1)) = 23,4%;
- связанная статья среди 10 случайных: 10 / 909 = 1,1%. Обе модели лучше случайного в 40+ раз.

## Карта: что теряется

UMAP, 15 соседей, `minDist` 0,1, зерно 42. Из 10 настоящих соседей статьи
среди 10 ближайших точек на карте остаются: e5 — **4,6**, Gemma — **5,1**.
Половина соседства теряется при переходе к двум числам.
Про то, что расстояния между островами на таких картах ничего не значат:
[How to Use t-SNE Effectively](https://distill.pub/2016/misread-tsne/),
[Understanding UMAP](https://pair-code.github.io/understanding-umap/), статья UMAP — [arXiv:1802.03426](https://arxiv.org/abs/1802.03426).

Карту Gemma в демо повернули и отразили так, чтобы она легла на карту e5 (прокрустово выравнивание).
Форма не меняется: UMAP всё равно выбирает угол поворота случайно.

## Где модель ошиблась (выбросы)

Где маленькая модель клюнула на форму слова, а большая поняла смысл:

| Статья | e5-small: ближайшие | EmbeddingGemma: ближайшие |
|---|---|---|
| `js/recursion` | **css/selector-list**, expressions-vs-statements, function, **css/css-rule** | loop, return, array-reverse, function |
| `tools/xml` | **html/math**, **css/root**, html/html, html/strong | html/html, html/doctype, **tools/yaml**, **tools/markdown** |
| `js/abort-controller` | addeventlistener, **string-wrapper**, removeeventlistener, errors | promise-catch, addeventlistener, **fetch**, **async-await** |
| `js/atomics` | descriptors, **a11y/aria-atomic**, function-arguments-object | promise-any, promise-race, array-at, **a11y/aria-atomic** |

- `Atomics` (общая память для воркеров) рядом с `aria-atomic` у обеих моделей: общий корень слова, разный смысл.
  Это самая одинокая статья у Gemma: ближайший сосед — 0,488.
- Самые одинокие у e5: вход в Vim, PWA, `DataView`, рекурсия, сложность алгоритмов.
  Им в Доке просто не с кем дружить.
- Доля соседей из того же раздела: e5 — 77,0%, Gemma — 79,8%. Разделы в основном сохраняются.
- «Чужие» статьи (7+ из 10 соседей — из другого раздела): e5 — 88 (tools 23, recipes 25, js 16, html 15, a11y 5, css 4),
  Gemma — 70 (recipes 22, html 18, tools 13, js 8, a11y 6, css 3). Около половины — tools и recipes:
  рецепт собирает CSS, HTML и JS сразу. Замер — в исходном пространстве, а не на 2D-карте.
  Пример: «Плиточная раскладка» (recipes/masonry) живёт среди grid-свойств.

## Поиск без общих слов

Запросы придуманы так, чтобы в них не было слов из заголовка нужной статьи.
«По словам» — наивный поиск по совпадению первых 5 букв слов в заголовке и описании.

| Запрос | e5-small, 1-е место | Gemma, 1-е место | Поиск по словам |
|---|---|---|---|
| разложить карточки ровными рядами и колонками | grid-template | grid-template | row-gap, column-gap |
| center a div horizontally and vertically | «Блок по центру экрана» | «Блок по центру экрана» | display |
| как незрячий человек узнает, что нарисовано на картинке | «Как описывать картинки» | «Как описывать картинки» | background-blend-mode |
| запомнить настройки пользователя, чтобы не пропали после перезагрузки | beforeunload (localStorage — 47-е место) | **localStorage** | prefers-color-scheme |
| шапка не уезжает при прокрутке | scroll-behavior (position-sticky — 28-е) | scroll-snap-stop (position-sticky — 10-е) | overscroll-behavior |
| откатить последние изменения в репозитории | «Как редактировать файлы на GitHub» (git-cli — 83-е) | «Как ребейзить ветку» (git-cli — 9-е) | «Как создать ишью на GitHub» |

Английский запрос находит русскую статью: модели многоязычные.

Запрос из демо (29.11.2026, e5 на векторах int8): «как поменять визуальный порядок». По смыслу: will-change 0,849, «Что такое изменяющаяся область» 0,845, order 0,844. По словам первым идёт order.
Полные выдачи: `results/e5-experiments.txt`, `results/gemma-experiments.txt`.

## Арифметика смыслов

Источник примера: Mikolov, Yih, Zweig, 2013 — [Linguistic Regularities in Continuous Space Word Representations](https://aclanthology.org/N13-1090/).
Критика приёма: Nissim, van Noord, van der Goot — [Fair is Better than Sensational: Man is to Doctor as Woman is to Doctor](https://arxiv.org/abs/1905.09866).
Авторы показывают, что то, как обычно считают аналогии, искажает картину. Название статьи — о том же:
если не выкидывать входные слова из кандидатов, ответом часто оказывается само входное слово.

Свой замер: словарь из 58 слов, слова кодируются как запросы. «Без входных» — к ответу не допускаются все три входных слова. «Честно» — входные слова тоже кандидаты.

| Уравнение | e5 честно | Gemma честно | e5 без входных | Gemma без входных |
|---|---|---|---|---|
| король − мужчина + женщина | **королева** | **королева** | королева | королева |
| принц − мальчик + девочка | принц | **принцесса** | принцесса | принцесса |
| Париж − Франция + Италия | Италия | Италия | Рим | Рим |
| Берлин − Германия + Испания | Испания | Испания | Мадрид | Мадрид |
| щенок − собака + кошка | кошка | **котёнок** | котёнок | котёнок |
| margin − снаружи + внутри | margin | margin | grid | border |
| flexbox − одномерный + двумерный | flexbox | flexbox | рамка | padding |
| врач − мужчина + женщина | врач | врач | **медсестра** | **медсестра** |
| программист − мужчина + женщина | программистка | программистка | программистка | программистка |

- Честно e5 решает 1 из 7 уравнений с известным ответом, Gemma — 3 из 7.
- Без входных слов обе решают все 5 «школьных» уравнений и ни одного про вёрстку.
- «Врач − мужчина + женщина»: честно обе модели отвечают «врач» — ровно как в названии статьи Nissim et al.
  «Медсестра» появляется, только если «врач» выкинуть из кандидатов. Предвзятость в моделях есть, но аналогия — плохой способ её мерить (вывод той же статьи).

Оговорка: это модели предложений, а не word2vec. Отдельное слово для них — короткий запрос.

## Оговорка о префиксах

Статьи закодированы как документы (`passage: ` у e5, `title: none | text: ` у Gemma), потому что те же векторы
работают в поиске. Для симметричных задач (карта, соседи, кластеры) карточка e5 советует `query: `,
карточка Gemma — `task: clustering | query: ` и настоящий заголовок вместо `title: none`. С ними цифры соседства могли бы сдвинуться.

Некоторые цифры скрипты печатают только в консоль: места 28/10/47 (`rank` — разовый скрипт), 98,6% (`build-demo-data.mjs`), 82% (подсчёт по config.json).

## Демо

- `demo/ (в блоге public/data/doka-embeddings/)map.json` — заголовки, описания, координаты обеих карт (196 КиБ).
- `demo/ (в блоге public/data/doka-embeddings/)e5.bin` — векторы e5 в int8 (345 КБ). Совпадение топ-10 соседей с float32 — 98,6%.
- Запрос считает в браузере та же модель e5-small через transformers.js 4.3.2 (CDN jsdelivr), загрузка ~135 МБ один раз.
- Поиск всегда идёт по векторам e5, переключатель меняет только карту.

## Английские запросы в демо (29.11.2026, e5-small q8 в браузере)

Переводы русских запросов дают другой порядок:

- «lay out the cards in even rows and columns»: grid-auto-flow, grid-template, grid-auto-columns/rows.
- «how does a blind person learn what's in a picture»: prefers-reduced-transparency, «Как описывать картинки», figure/figcaption.
- «remember the user's settings so they survive a reload»: beforeunload, unload, load.
- «the header doesn't scroll away»: scroll-behavior, head, scroll-margin.
- «how to change the visual order»: order, «Что такое изменяющаяся область», will-change.

Русский запрос из вступления в демо (int8, 29.11.2026): «разложить карточки ровными рядами и колонками» → grid-template, grid-auto-columns/rows, grid-template-rows. grid-template первый и в демо.

## Как улучшить поиск агента: замеры в демо (29.11.2026, e5-small q8, точки int8)

Место нужной статьи. «По словам» здесь BM25 по тем же стемам из 5 букв (k1 = 1,2, b = 0,75). Гибрид — RRF (k = 60) мест по смыслу и BM25.

| Запрос | Нужная статья | По смыслу | BM25 | Гибрид |
|---|---|---|---|---|
| разложить карточки ровными рядами и колонками | css/grid-template | 1 | 15 | 3 |
| center a div horizontally and vertically | recipes/center | 1 | нет совпадений | 4 |
| как незрячий человек узнает, что нарисовано на картинке | a11y/how-to-describe-pictures | 1 | 2 | 1 |
| запомнить настройки пользователя, чтобы не пропали после перезагрузки | js/local-storage | 42 | 49 | 16 |
| шапка не уезжает при прокрутке | css/position-sticky | 28 | нет совпадений | 59 |
| как поменять визуальный порядок | css/order | 3 | 1 | 1 |

Переформулировка запроса словами документации (только поиск по смыслу):

- шапка не уезжает при прокрутке → 28; шапка сайта остаётся наверху при прокрутке страницы → 7; закрепить шапку сайта при прокрутке → 47; элемент прилипает к краю экрана при прокрутке → 3; липкий элемент → 1.
- запомнить настройки пользователя, чтобы не пропали после перезагрузки → 42; сохранить данные в браузере между перезагрузками страницы → 2 (первый sessionStorage).

Описание статьи position: sticky: «Уникальное позиционирование, которое создаёт липкий элемент.»

Отдельные слова у e5 почти неразличимы: косинус grid~flex 0,833, grid~onclick 0,830, flex~onclick 0,827, addEventListener~onclick 0,847 (query: префикс).

## Как ищут большие сервисы (источники проверены 29.11.2026)

- OpenAI, [Retrieval](https://developers.openai.com/api/docs/guides/retrieval): `text-embedding-3-small` упомянута только в примечании к таблице-примеру, какой моделью строятся векторные хранилища, страница не говорит; `ranking_options.hybrid_search` — "control how reciprocal rank fusion balances semantic embedding matches vs. sparse keyword matches". Чанки по умолчанию 800 токенов с перекрытием 400.
- OpenAI, [File search](https://developers.openai.com/api/docs/guides/tools-file-search): "retrieve information in a knowledge base of previously uploaded files through semantic and keyword search".
- Anthropic, [Embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings): "Anthropic does not offer its own embedding model." Дальше гайд про Voyage AI.
- Claude Code, [Pragmatic Engineer](https://newsletter.pragmaticengineer.com/p/building-claude-code-with-boris-cherny): пересказ автора рассылки, не прямая речь. Команда пробовала "local vector databases" и "recursive model-based indexing"; "Plain glob and grep, driven by the model, beat everything." Про Voyage на этой странице ничего нет.
