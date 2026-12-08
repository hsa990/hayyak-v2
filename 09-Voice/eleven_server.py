"""Live ElevenLabs voice for the HAYYAK call screen: speaks the lines that have no recording (the caller's own words, agent replies).

Run:  set ELEVENLABS_API_KEY=sk_...   then   python 09-Voice/eleven_server.py   (standard library only)
Listens on http://127.0.0.1:5186 (this computer only). The key comes from ELEVENLABS_API_KEY or 09-Voice/elevenlabs_key.txt
(gitignored) and never reaches the page.

GET  /health  -> {"ok": true, "used": <characters sent this month by this server>}
POST /tts     {"text": "...", "lang": "ar", "voice": "male" | "female", "model": "flash" | "v3"}  -> audio/mpeg

flash = eleven_flash_v2_5: fast (first sound in under a second), half the credits, no Urdu.
v3 = eleven_v3: more expressive, covers Urdu, about 2 seconds a sentence.

Credit cap: one run of this server spends at most ELEVEN_BUDGET credits (default 5000), then refuses new lines
(cached lines still play). Restart it to get a fresh cap. This protects the balance if the voice link leaks.

Every result is saved in 09-Voice/cache/ (gitignored), keyed by text + voice + model: asking again costs nothing.
Online only: the text leaves this computer. Same voice (George) and model (v3) as the recordings, so it sounds the same.
"""
import hashlib, json, os, re, sys, threading, time
import urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")
USAGE = os.path.join(CACHE, "usage.json")
os.makedirs(CACHE, exist_ok=True)
KEY = os.environ.get("ELEVENLABS_API_KEY", "").strip()
if not KEY and os.path.exists(os.path.join(HERE, "elevenlabs_key.txt")):
    KEY = re.search(r"sk_[A-Za-z0-9]+", open(os.path.join(HERE, "elevenlabs_key.txt"), encoding="utf-8-sig").read()).group(0)
if not KEY:
    sys.exit("No ElevenLabs key: set ELEVENLABS_API_KEY or put it in 09-Voice/elevenlabs_key.txt")
VOICES = {"male": "JBFqnCBsd6RMkjVDRZzb", "female": "EXAVITQu4vr4xnSDxMaL"}  # ElevenLabs' standard George and Sarah
MODELS = {"v3": "eleven_v3", "flash": "eleven_flash_v2_5"}
MAX_CHARS = 400  # one request may not eat the month's credits by accident
BUDGET = int(os.environ.get("ELEVEN_BUDGET", "5000"))  # most credits this run may spend
spent = 0  # credits spent since this server started
lock = threading.Lock()


def usage():
    return json.load(open(USAGE)) if os.path.exists(USAGE) else {"chars": 0, "requests": 0}


def synth(text, lang, voice, model="v3"):
    global spent
    model = MODELS.get(model, MODELS["v3"])
    if model == MODELS["flash"] and lang == "ur":  # checked here so a refusal never reaches the API
        raise ValueError("Flash has no Urdu. Pick v3 for Urdu.")
    text = text.strip()
    if len(text) > MAX_CHARS:
        raise ValueError(f"text is {len(text)} characters; the limit here is {MAX_CHARS} to save credits")
    key = hashlib.sha1(f"{model}|{voice}|{lang}|{text}".encode()).hexdigest()[:16]
    path = os.path.join(CACHE, key + ".mp3")
    if os.path.exists(path):
        return open(path, "rb").read(), True
    if spent + len(text) > BUDGET:  # checked before calling ElevenLabs, so the cap is never passed by much
        raise ValueError(f"credit cap reached ({spent} of {BUDGET} this run); restart the server or raise ELEVEN_BUDGET")
    body = json.dumps({"text": text, "model_id": model, "language_code": lang}).encode()
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{VOICES.get(voice, VOICES['male'])}?output_format=mp3_44100_128",
        body, {"xi-api-key": KEY, "Content-Type": "application/json"})
    try:
        r = urllib.request.urlopen(req, timeout=90)
    except urllib.error.HTTPError as ex:
        raise ValueError(f"ElevenLabs {ex.code}: {ex.read()[:200].decode(errors='replace')}")
    audio = r.read()
    cost = int(r.headers.get("character-cost") or len(text))
    open(path, "wb").write(audio)
    with lock:
        spent += cost
        u = usage(); u["chars"] += cost; u["requests"] += 1
        json.dump(u, open(USAGE, "w"))
    print(f"{model} {lang} {voice} cost {cost}, this run {spent}/{BUDGET}: {text[:50]}", flush=True)
    return audio, False


class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Expose-Headers", "X-Cached, X-Used")

    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()

    def do_GET(self):
        self.send_response(200); self._cors(); self.send_header("Content-Type", "application/json"); self.end_headers()
        self.wfile.write(json.dumps({"ok": True, "used": usage()["chars"], "spent_this_run": spent, "budget": BUDGET}).encode())

    def do_POST(self):
        try:
            req = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
            audio, cached = synth(req["text"], req.get("lang", "ar"), req.get("voice", "male"), req.get("model", "v3"))
            self.send_response(200); self._cors()
            self.send_header("Content-Type", "audio/mpeg")
            self.send_header("X-Cached", "1" if cached else "0")
            self.send_header("X-Used", str(usage()["chars"]))
            self.end_headers()
            self.wfile.write(audio)
        except Exception as ex:
            print("refused:", ex, flush=True)
            self.send_response(500); self._cors(); self.end_headers(); self.wfile.write(str(ex).encode())

    def log_message(self, *a):
        pass


print(f"ElevenLabs server on http://127.0.0.1:5186 (credit cap this run: {BUDGET})", flush=True)
ThreadingHTTPServer(("127.0.0.1", 5186), H).serve_forever()
