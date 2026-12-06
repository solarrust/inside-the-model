"""Attention weights of Qwen3.5-0.8B for the attention demo in the article.

Run: HF_HOME=models .venv/bin/python attention.py [ru|en]
Output: results/attention.json (ru) or results/attention_en.json (en). For each phrase: tokens,
the top 5 next tokens and the attention matrices of every layer with full (softmax) attention, per head.
"""
import json
import sys
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL = "Qwen/Qwen3.5-0.8B"
PHRASES_RU = [
    "Кошка не перешла дорогу, потому что она была слишком",
    "Столица Франции — Париж, а столица Италии —",
    "Ключ от сейфа лежит под ковром. Где лежит ключ? Под",
    "Мама мыла раму. Папа читал газету. Мама мыла",
    "Алёна пишет статьи про фронтенд, а теперь пишет про",
]
# The same five tricks for the English version: an ambiguous "it", an analogy,
# the answer right in the text, a repeat for the induction head, a phrase about the author
PHRASES_EN = [
    "The cat didn't cross the road because it was too",
    "The capital of France is Paris, and the capital of Italy is",
    "The key to the safe is under the rug. Where is the key? Under the",
    "Mary had a little lamb. Dad read the paper. Mary had a little",
    "Alena writes articles about frontend, and now she writes about",
]
LANG = sys.argv[1] if len(sys.argv) > 1 else "ru"
PHRASES = PHRASES_EN if LANG == "en" else PHRASES_RU
OUT = "results/attention_en.json" if LANG == "en" else "results/attention.json"

tok = AutoTokenizer.from_pretrained(MODEL)
model = AutoModelForCausalLM.from_pretrained(
    MODEL, dtype=torch.float32, attn_implementation="eager"
)
model.eval()
cfg = getattr(model.config, "text_config", model.config)
layer_types = cfg.layer_types
full_layers = [i for i, t in enumerate(layer_types) if t == "full_attention"]

out = {
    "model": MODEL,
    "num_layers": cfg.num_hidden_layers,
    "layer_types": layer_types,
    "full_layers": full_layers,
    "num_heads": cfg.num_attention_heads,
    "num_kv_heads": cfg.num_key_value_heads,
    "head_dim": getattr(cfg, "head_dim", cfg.hidden_size // cfg.num_attention_heads),
    "phrases": [],
}

for text in PHRASES:
    ids = tok(text, return_tensors="pt")
    with torch.no_grad():
        res = model(**ids, output_attentions=True)
    tokens = [tok.decode([t]) for t in ids["input_ids"][0]]
    probs = torch.softmax(res.logits[0, -1], dim=-1)
    top = torch.topk(probs, 5)
    attn = [a for a in res.attentions if a is not None]
    assert len(attn) == len(full_layers), (len(attn), full_layers)
    layers = []
    for li, a in zip(full_layers, attn):
        a = a[0]  # [heads, q, k]
        layers.append({
            "layer": li,
            "heads": [[[round(float(v), 4) for v in row] for row in h] for h in a],
            "mean": [[round(float(v), 4) for v in row] for row in a.mean(0)],
        })
    out["phrases"].append({
        "text": text,
        "tokens": tokens,
        "next": [{"token": tok.decode([i]), "p": round(float(p), 4)}
                 for p, i in zip(top.values, top.indices)],
        "layers": layers,
    })
    print(len(tokens), "tokens:", "|".join(tokens), "→", out["phrases"][-1]["next"][:3])

with open(OUT, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
