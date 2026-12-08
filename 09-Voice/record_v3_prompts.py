"""Records the call screen's fixed prompts once with ElevenLabs v3, so the demo plays them with no key,
no credits and no internet.

    python 09-Voice/record_v3_prompts.py --langs ar ur hi id --key-file path/to/key.txt
    (or set ELEVENLABS_API_KEY instead of --key-file)

Writes 05-Frontend/public/voice/v3/<lang>/<prompt>.mp3 and manifest.json (the exact text of every clip).
A clip that already exists is skipped, so a re-run only pays for new or changed prompts.
Stops before the run spends more than --budget credits. Standard library only (plus node for the prompt list).
Free-plan audio is non-commercial and must credit ElevenLabs.
"""
import argparse, hashlib, json, os, re, subprocess, sys, time
import urllib.error, urllib.request

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "05-Frontend", "public", "voice", "v3")
VOICE_ID = "JBFqnCBsd6RMkjVDRZzb"  # ElevenLabs' standard "George" voice (free plan: standard voices only)
MODEL = "eleven_v3"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--langs", nargs="+", default=["ar", "ur", "hi", "id"])
    ap.add_argument("--key-file")
    ap.add_argument("--budget", type=int, default=7000, help="most credits this run may spend")
    a = ap.parse_args()
    key = os.environ.get("ELEVENLABS_API_KEY", "")
    if a.key_file:
        key = re.search(r"sk_[A-Za-z0-9]+", open(a.key_file, encoding="utf-8-sig").read()).group(0)
    if not key:
        sys.exit("No key: set ELEVENLABS_API_KEY or pass --key-file")

    prompts = json.loads(subprocess.run(["node", os.path.join(HERE, "extract_prompts.mjs")],
                                        capture_output=True, text=True, encoding="utf-8", check=True).stdout)
    man_path = os.path.join(OUT, "manifest.json")
    manifest = json.load(open(man_path, encoding="utf-8")) if os.path.exists(man_path) else {}
    spent = 0
    for lang in a.langs:
        os.makedirs(os.path.join(OUT, lang), exist_ok=True)
        for pkey, text in prompts[lang].items():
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
                          "note": "Recorded by 09-Voice/record_v3_prompts.py. Free-plan audio: non-commercial, credit ElevenLabs."}
    json.dump(manifest, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"manifest saved, {spent} credits spent this run")


if __name__ == "__main__":
    main()
