"""How long the model takes to read a context (prefill), depending on its length.

Run: HF_HOME=models .venv/bin/python prefill_time.py
Also computes the KV cache size per token from the model config. Output: results/prefill_time.json.
"""
import json, time, platform
import torch
from transformers import AutoModelForCausalLM

MODEL = "Qwen/Qwen3.5-0.8B"
dev = "mps" if torch.backends.mps.is_available() else "cpu"
model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float16 if dev == "mps" else torch.float32).to(dev).eval()
cfg = getattr(model.config, "text_config", model.config)
full = sum(t == "full_attention" for t in cfg.layer_types)
hd = getattr(cfg, "head_dim", cfg.hidden_size // cfg.num_attention_heads)
kv_bytes = 2 * full * cfg.num_key_value_heads * hd * 2  # K and V, bf16/fp16 = 2 bytes
kv_if_all_full = 2 * cfg.num_hidden_layers * cfg.num_key_value_heads * hd * 2

def sync():
    if dev == "mps": torch.mps.synchronize()

rows = []
for n in [512, 1024, 2048, 4096, 8192, 16384]:
    ids = torch.randint(1000, 50000, (1, n), device=dev)
    with torch.no_grad():
        model(ids[:, :64]); sync()
        best = 1e9
        for _ in range(3):
            t = time.perf_counter(); model(ids); sync(); best = min(best, time.perf_counter() - t)
    rows.append({"tokens": n, "seconds": round(best, 3)})
    print(rows[-1], flush=True)

res = {"model": MODEL, "device": dev, "machine": platform.machine(), "torch": torch.__version__,
       "full_attention_layers": full, "num_layers": cfg.num_hidden_layers, "kv_heads": cfg.num_key_value_heads,
       "head_dim": hd, "kv_cache_bytes_per_token": kv_bytes, "kv_cache_bytes_per_token_if_all_layers_full": kv_if_all_full,
       "prefill": rows}
json.dump(res, open("results/prefill_time.json", "w"), indent=1)
print(json.dumps({k: v for k, v in res.items() if k != "prefill"}))
