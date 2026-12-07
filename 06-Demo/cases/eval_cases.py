"""Run the agent's understanding step over cases.py and report accuracy, gaps and risks.

    python 06-Demo/cases/eval_cases.py            # rules + local model (needs Ollama)
    python 06-Demo/cases/eval_cases.py --rules    # rules only

It measures intent only (what the agent understood), not the reply. Output: a summary on screen and
06-Demo/cases/results_<mode>.json with every case.
"""
import collections
import json
import os
import statistics
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path[:0] = [str(ROOT / "04-Agent"), str(ROOT / "03-Backend"), str(HERE)]
sys.stdout.reconfigure(encoding="utf-8")

RULES_ONLY = "--rules" in sys.argv
os.environ["HAYYAK_LLM"] = "off" if RULES_ONLY else "on"

from agent import intents, llm  # noqa: E402
from cases import NEW, split  # noqa: E402

MONEY_OR_CONSENT = {"yes", "done", "stop_sharing"}


def understand(text):
    """What the agent's pipeline would use as the intent, and which engine decided it."""
    rules = intents.detect(text)
    if rules != "other" or RULES_ONLY:
        return rules, "rules", 0.0
    llm._fail_until = 0
    t = time.perf_counter()
    got = llm._classify(text)
    ms = (time.perf_counter() - t) * 1000
    return (got or "other"), ("llm" if got else "llm-fail"), ms


def main():
    if not RULES_ONLY:
        llm._probe["at"] = 0
        if not llm.enabled():
            sys.exit("Ollama is not reachable on " + llm.BASE_URL + " (or run with --rules)")
        llm._ollama_chat("Reply with {}", "ok", 120, True)          # warm up
    rows, lat = [], []
    for target, lang, text, part in split():
        got, engine, ms = understand(text)
        if ms:
            lat.append(ms)
        rows.append({"target": target, "lang": lang, "text": text, "got": got, "engine": engine,
                     "ok": got == target, "new": target in NEW, "ms": round(ms), "split": part})

    known = [r for r in rows if not r["new"]]
    new = [r for r in rows if r["new"]]
    risky = [r for r in rows if r["got"] in MONEY_OR_CONSENT and r["target"] not in MONEY_OR_CONSENT]
    mode = "rules only" if RULES_ONLY else f"rules + {llm.MODEL}"
    print(f"== {len(rows)} cases, {mode}")
    print(f"intents the agent has today: {sum(r['ok'] for r in known)}/{len(known)} "
          f"= {100 * sum(r['ok'] for r in known) / len(known):.1f}%")
    for part in ("train", "test"):
        sel = [r for r in rows if r["split"] == part]
        print(f"  ALL intents, {part:5}: {sum(r['ok'] for r in sel)}/{len(sel)} = {100 * sum(r['ok'] for r in sel) / len(sel):.1f}%")
    print(f"NEW intents (no handling yet): {len(new)} cases; where they land today:")
    for t in NEW:
        land = collections.Counter(r["got"] for r in new if r["target"] == t)
        print(f"  {t:15} -> {dict(land)}")
    print(f"risky (read as yes/done/stop_sharing but isn't): {len(risky)}")
    for r in risky:
        print("  !!", r["target"], r["lang"], r["text"], "->", r["got"])
    by_engine = collections.Counter(r["engine"] for r in rows)
    print("decided by:", dict(by_engine))
    if lat:
        print(f"model latency: median {statistics.median(lat):.0f} ms, max {max(lat):.0f} ms")
    print("misses on today's intents:")
    for r in known:
        if not r["ok"]:
            print(f"  {r['target']:15} {r['lang']} {r['text'][:45]!r:50} -> {r['got']} ({r['engine']})")
    per_lang = collections.defaultdict(lambda: [0, 0])
    for r in known:
        per_lang[r["lang"]][0] += r["ok"]
        per_lang[r["lang"]][1] += 1
    print("by language (today's intents):", {k: f"{a}/{b}" for k, (a, b) in sorted(per_lang.items())})
    out = HERE / f"results_{'rules' if RULES_ONLY else 'model'}.json"
    out.write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    print("saved", out.name)


if __name__ == "__main__":
    main()
