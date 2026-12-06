"""Token usage in your own Claude Code sessions: how much input comes from the cache
and how big the first request of a session is.

Run: python session_usage.py [--until 2026-12-06] [--days 30] [--root ~/.claude/projects]
Reads the `usage` field of Claude Code transcripts (*.jsonl) and prints aggregates only:
no prompts, paths or project names. Writes results/session_usage.json.

Counted per request (one assistant message id): input, cache reads and cache writes.
Request size = input + cache_read + cache_creation. Only requests inside the window count.
"""
import argparse, datetime as dt, glob, json, os, statistics

ap = argparse.ArgumentParser()
ap.add_argument("--until", default=dt.date.today().isoformat())
ap.add_argument("--days", type=int, default=30)
ap.add_argument("--root", default=os.path.expanduser("~/.claude/projects"))
args = ap.parse_args()
end = dt.datetime.fromisoformat(args.until).replace(tzinfo=dt.timezone.utc)
start = end - dt.timedelta(days=args.days)


def requests(path):
    """Yields (timestamp, size, cache_read) for each request in a transcript, in file order."""
    seen = set()
    for line in open(path, errors="ignore"):
        if '"usage"' not in line:
            continue
        try:
            d = json.loads(line)
        except ValueError:
            continue
        m = d.get("message") or {}
        u, mid, ts = m.get("usage"), m.get("id"), d.get("timestamp")
        if not u or not ts or mid in seen:
            continue
        seen.add(mid)
        read = u.get("cache_read_input_tokens", 0)
        size = u.get("input_tokens", 0) + read + u.get("cache_creation_input_tokens", 0)
        yield dt.datetime.fromisoformat(ts.replace("Z", "+00:00")), size, read


def summary(pattern):
    sessions, total, read, firsts = 0, 0, 0, []
    for path in glob.glob(os.path.join(args.root, pattern)):
        reqs = list(requests(path))
        inside = [r for r in reqs if start <= r[0] < end]
        if not inside:
            continue
        sessions += 1
        total += sum(r[1] for r in inside)
        read += sum(r[2] for r in inside)
        if start <= reqs[0][0] < end:  # the session started inside the window
            firsts.append(reqs[0][1])
    return {
        "sessions": sessions,
        "input_tokens": total,
        "cache_read_share": round(read / total, 4) if total else None,
        "first_request_median": round(statistics.median(firsts)) if firsts else None,
        "sessions_started_in_window": len(firsts),
    }


res = {
    "window": [start.date().isoformat(), end.date().isoformat()],
    "main": summary("*/*.jsonl"),
    "subagents": summary("*/*/subagents/*.jsonl"),
}
print(json.dumps(res, indent=1))
os.makedirs("results", exist_ok=True)
json.dump(res, open("results/session_usage.json", "w"), indent=1)
