"""Compacts results/attention.json into results/attention-heatmap.json, the data of the demo in the article.
Run: python compact.py [ru|en]; en reads attention_en.json and writes attention-heatmap-en.json.

Weights are integers 0..1000 (thousandths), lower triangle only
(a token doesn't see the future, so the upper half of the matrix is zeros).
featured is the head where the last token looks hardest at something other than the first token.
"""
import json
import sys
EN = len(sys.argv) > 1 and sys.argv[1] == "en"
d = json.load(open("results/attention_en.json" if EN else "results/attention.json"))
tri = lambda m: [[round(v * 1000) for v in row[: i + 1]] for i, row in enumerate(m)]
out = {k: d[k] for k in ("model", "num_layers", "full_layers", "num_heads", "num_kv_heads", "head_dim")}
out["phrases"] = []
for p in d["phrases"]:
    best = max(((max(h[-1][1:-1]), L["layer"], hi) for L in p["layers"] for hi, h in enumerate(L["heads"])))
    out["phrases"].append({
        "text": p["text"], "tokens": p["tokens"], "next": p["next"],
        "featured": {"layer": best[1], "head": best[2]},
        "layers": [{"layer": L["layer"], "mean": tri(L["mean"]), "heads": [tri(h) for h in L["heads"]]} for L in p["layers"]],
    })
    print(p["text"][:25], out["phrases"][-1]["featured"])
json.dump(out, open("results/attention-heatmap-en.json" if EN else "results/attention-heatmap.json", "w"), ensure_ascii=False, separators=(",", ":"))
