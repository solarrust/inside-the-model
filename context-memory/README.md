# Measurements for "[A model remembers nothing: context, attention and cache](https://blog.alena.rocks/en/context-memory/)"

Series "How a model works inside", part 3. Every own measurement in the article comes from here. Русская версия ниже.

## Setup

```bash
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python torch transformers accelerate
HF_HOME=models .venv/bin/python attention.py      # Russian phrases
HF_HOME=models .venv/bin/python attention.py en   # English phrases
.venv/bin/python compact.py && .venv/bin/python compact.py en
HF_HOME=models .venv/bin/python prefill_time.py
python session_usage.py --until 2026-12-06        # your own Claude Code sessions
```

The model [Qwen3.5-0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B) (Apache 2.0, ~1.75 GB) downloads into `models/`. No API keys or paid APIs. The article used transformers 5.24 and PyTorch 2.15 on a MacBook with an M1 Pro.

## Scripts

| Script | What it does | Output |
| --- | --- | --- |
| `attention.py [ru\|en]` | Runs five short phrases through Qwen3.5-0.8B and saves the attention weights after softmax for every head of the 6 layers with regular attention, plus the top 5 next tokens | `results/attention.json`, `results/attention_en.json` |
| `compact.py [ru\|en]` | Data for the attention demo: weights as integers 0..1000, lower triangle only, and the most telling head for each phrase | `results/attention-heatmap.json`, `results/attention-heatmap-en.json` |
| `prefill_time.py` | Time to read a context of 512–8,192 tokens and the KV cache size per token from the model config | `results/prefill_time.json` |
| `session_usage.py` | Reads the `usage` field of your Claude Code transcripts in `~/.claude/projects` and prints aggregates only: share of input read from the cache, median size of the first request, for main conversations and subagents | `results/session_usage.json` |

`session_usage.py` never prints or saves prompts, paths or project names. `results/session_usage.json` holds the author's aggregates for the 30 days up to December 6, 2026.

---

# Замеры к статье «[Модель ничего не помнит: контекст, внимание и кэш](https://blog.alena.rocks/context-memory/)»

Серия «Как модель устроена внутри», часть 3. Все собственные замеры статьи посчитаны здесь.

## Запуск

Команды те же, что выше. Модель [Qwen3.5-0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B) (Apache 2.0, около 1,75 ГБ) скачивается в `models/`. Ключи API и платные сервисы не нужны. Для статьи я запускала transformers 5.24 и PyTorch 2.15 на MacBook с M1 Pro.

## Скрипты

| Скрипт | Что делает | Результат |
| --- | --- | --- |
| `attention.py [ru\|en]` | Прогоняет пять коротких фраз через Qwen3.5-0.8B и сохраняет веса внимания после softmax для всех голов шести слоёв с обычным вниманием, плюс топ-5 следующих токенов | `results/attention.json`, `results/attention_en.json` |
| `compact.py [ru\|en]` | Данные для демки внимания: веса целыми числами 0..1000, только нижний треугольник, и самая показательная голова для каждой фразы | `results/attention-heatmap.json`, `results/attention-heatmap-en.json` |
| `prefill_time.py` | Время чтения контекста на 512–8 192 токена и размер KV-кэша на токен из настроек модели | `results/prefill_time.json` |
| `session_usage.py` | Читает поле `usage` в транскриптах Claude Code из `~/.claude/projects` и выводит только сводные цифры: долю входа из кэша и медиану первого запроса, отдельно для основных разговоров и сабагентов | `results/session_usage.json` |

`session_usage.py` не выводит и не сохраняет промпты, пути и названия проектов. В `results/session_usage.json` лежат мои сводные цифры за 30 дней до 6 декабря 2026 года.
