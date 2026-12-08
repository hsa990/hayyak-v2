"""Records the call screen's fixed prompts once with ElevenLabs v3, so the demo plays them with no key,
no credits and no internet.

    python 09-Voice/record_v3_prompts.py --langs ar ur hi id --key-file path/to/key.txt
    (or set ELEVENLABS_API_KEY instead of --key-file)

Writes 05-Frontend/public/voice/v3/<lang>/<prompt>.mp3 and manifest.json (the exact text of every clip).
A clip that already exists is skipped, so a re-run only pays for new or changed prompts.
Stops before the run spends more than --budget credits. Standard library only (plus node for the prompt list).
Recorded on a paid ElevenLabs plan, so the clips may be used commercially.
"""
import argparse, hashlib, json, os, re, subprocess, sys, time
import urllib.error, urllib.request

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "05-Frontend", "public", "voice", "v3")
VOICE_ID = "JBFqnCBsd6RMkjVDRZzb"  # ElevenLabs' standard "George" voice
MODEL = "eleven_v3"
# Prompts with numbers: only the values the demo really uses are recorded (others are spoken live).
# Outage time from the outage callers in callScript.ts; the zero-balance caller gets OFFER_SAR = 20 (agentic/autopilot.ts).
ETA = {"id": "pukul 18.00", "ur": "شام 6 بجے", "hi": "शाम 6 बजे", "bn": "সন্ধ্যা ৬টা", "en": "6 PM", "ar": "السادسة مساءً"}
VARIANTS = {
    "outage_answer": lambda lang: [{"eta": ETA[lang]}],
    "balance_offer": lambda lang: [{"bal": 0, "amt": 20}],
    "balance_done": lambda lang: [{"amt": 20, "bal": 20}],
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--langs", nargs="+", default=["ar", "en", "ur", "hi", "id", "bn"])
    ap.add_argument("--key-file")
    ap.add_argument("--budget", type=int, default=7000, help="most credits this run may spend")
    ap.add_argument("--with-numbers", action="store_true", help="record the number prompts (VARIANTS) instead")
    a = ap.parse_args()
    key = os.environ.get("ELEVENLABS_API_KEY", "")
    if a.key_file:
        key = re.search(r"sk_[A-Za-z0-9]+", open(a.key_file, encoding="utf-8-sig").read()).group(0)
    if not key:
        sys.exit("No key: set ELEVENLABS_API_KEY or pass --key-file")

    cmd = ["node", os.path.join(HERE, "extract_prompts.mjs")] + (["--with-numbers"] if a.with_numbers else [])
    prompts = json.loads(subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", check=True).stdout)
    if a.with_numbers:  # fill each template with the demo's real values; the key gets a short tag per value set
        filled = {}
        for lang, byKey in prompts.items():
            for pkey, tpl in byKey.items():
                for vals in VARIANTS.get(pkey, lambda _l: [])(lang):
                    text = re.sub(r"\{(\w+)\}", lambda m: str(vals[m.group(1)]), tpl)
                    tag = hashlib.sha1(json.dumps(vals, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:6]
                    filled.setdefault(lang, {})[f"{pkey}__{tag}"] = text
        prompts = filled
    man_path = os.path.join(OUT, "manifest.json")
    manifest = json.load(open(man_path, encoding="utf-8")) if os.path.exists(man_path) else {}
    spent = 0
    for lang in a.langs:
        os.makedirs(os.path.join(OUT, lang), exist_ok=True)
        for pkey, text in prompts.get(lang, {}).items():
            path = os.path.join(OUT, lang, pkey + ".mp3")
            digest = hashlib.sha1(text.encode()).hexdigest()[:10]
            old = manifest.get(lang, {}).get(pkey)
            if os.path.exists(path) and old and old["sha"] == digest:
                continue  # already recorded with this exact text
            guess = int(len(text) * 0.85) + 5  # v3 has charged about 0.8 credits per character
            if spent + guess > a.budget:
                print(f"stopping: the next clip would pass the budget ({spent} spent of {a.budget})")
                return save(manifest, man_path, spent)
            body = json.dumps({"text": text, "model_id": MODEL, "language_code": lang}).encode()
            req = urllib.request.Request(
                f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE_ID}?output_format=mp3_44100_64",
                body, {"xi-api-key": key, "Content-Type": "application/json"})
            try:
                r = urllib.request.urlopen(req, timeout=120)
            except urllib.error.HTTPError as ex:
                print(f"{lang}/{pkey}: ElevenLabs {ex.code} {ex.read()[:200]!r}")
                return save(manifest, man_path, spent)
            open(path, "wb").write(r.read())
            cost = int(r.headers.get("character-cost") or len(text))
            spent += cost
            manifest.setdefault(lang, {})[pkey] = {"text": text, "sha": digest, "file": f"{lang}/{pkey}.mp3"}
            print(f"{lang}/{pkey}: {cost} credits (run total {spent})", flush=True)
            time.sleep(0.3)
    save(manifest, man_path, spent)


def save(manifest, path, spent):
    manifest["_about"] = {"model": MODEL, "voice": "George (ElevenLabs standard voice)",
                          "note": "Recorded by 09-Voice/record_v3_prompts.py on a paid ElevenLabs plan."}
    json.dump(manifest, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"manifest saved, {spent} credits spent this run")


if __name__ == "__main__":
    main()
