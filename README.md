# How a model works inside

Scripts and measurements behind a blog series on [blog.alena.rocks](https://blog.alena.rocks). One folder per article. Every number in the articles comes from these scripts, so you can re-run them.

| Folder | Article |
| --- | --- |
| [`token-tax`](token-tax) | [Is English really the cheapest language for prompts?](https://blog.alena.rocks/en/token-tax/) The language tax in tokens and the cost of typos. |
| [`embeddings-map`](embeddings-map) | [A map of meaning: how a model guesses what you're asking](https://blog.alena.rocks/en/embeddings-map/) A meaning map of 910 Doka articles. |
| [`context-memory`](context-memory) | [A model remembers nothing: context, attention and cache](https://blog.alena.rocks/en/context-memory/) Attention weights of a small open model and what rereading the conversation costs. |

The author's personal data (prompts, chat history) is not in the repository. Scripts that use it read it from a local `private/` folder.

## License

Code: MIT. Results in `token-tax/results/` are derived from [FLORES-200](https://github.com/openlanguagedata/flores) (CC BY-SA 4.0) and keep that license. Results in `embeddings-map/results/` contain addresses and titles of [Doka](https://doka.guide) articles and keep its license (CC BY-NC-SA 4.0).

---

# Как модель устроена внутри

Скрипты и результаты замеров для серии статей в блоге [blog.alena.rocks](https://blog.alena.rocks). Каждая папка относится к одной статье. Цифры в статьях посчитаны этими скриптами, их можно перепроверить.

| Папка | Статья |
| --- | --- |
| [`token-tax`](token-tax) | [Правда ли, что русский текст дороже английского?](https://blog.alena.rocks/token-tax/) Налог на язык в токенах и цена опечаток. |
| [`embeddings-map`](embeddings-map) | [Карта смыслов: как модель угадывает, о чём вы спрашиваете](https://blog.alena.rocks/embeddings-map/) Карта смыслов 910 статей Доки. |
| [`context-memory`](context-memory) | [Модель ничего не помнит: контекст, внимание и кэш](https://blog.alena.rocks/context-memory/) Веса внимания маленькой открытой модели и цена перечитывания разговора. |

Личные данные автора (промпты, история разговоров) в репозиторий не входят. Скрипты, которые с ними работают, читают их из локальной папки `private/`.

## Лицензия

Код распространяется по MIT. Результаты в `token-tax/results/` получены из [FLORES-200](https://github.com/openlanguagedata/flores) (CC BY-SA 4.0) и сохраняют эту лицензию. Результаты в `embeddings-map/results/` содержат адреса и заголовки статей [Доки](https://doka.guide) и распространяются на её условиях (CC BY-NC-SA 4.0).
