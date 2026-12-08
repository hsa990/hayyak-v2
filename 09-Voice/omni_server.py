"""Local OmniVoice speech server for the HAYYAK call screen (05-Frontend/src/call/voice.ts).

Run: 09-Voice/.venv-omni/Scripts/python.exe 09-Voice/omni_server.py   (setup steps: 09-Voice/README.md)
Listens on http://127.0.0.1:5182 (this computer only).

GET  /health  -> {"ok": true, "dialects": {...}}
POST /tts     {"text": "...", "lang": "ars", "voice": "male" | "female" | "clone"}  -> audio/wav

lang is an OmniVoice language code: ars Najdi, acw Hijazi, afb Gulf, arb Standard Arabic, etc.
Licence note: OmniVoice weights are CC-BY-NC (non-commercial). Fine for testing, not for selling.
"""
import io, json, os, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

os.environ["USE_HUB_KERNELS"] = "NO"  # hub kernels need Triton, which has no Windows build
sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))

import soundfile as sf  # noqa: E402
import torch  # noqa: E402
from omnivoice import OmniVoice  # noqa: E402

DIALECTS = {  # what the mock shows -> OmniVoice code
    "ars": "Najdi (Riyadh, central)", "acw": "Hijazi (Jeddah, Makkah)", "afb": "Gulf (Eastern Province)",
    "arb": "Standard Arabic (fusha)", "arz": "Egyptian", "apc": "Levantine", "apd": "Sudanese",
    "ur": "Urdu", "id": "Indonesian", "hi": "Hindi", "en": "English",
}
REF = {"ars": ("ar", "هلا والله، معك حيّاك. شيّكت على خطك وما فيه أي عطل في منطقتك، بس باقي لك شوي من الباقة."),
       "ur": ("ur", "السلام علیکم، میں حیاک سے بات کر رہی ہوں۔ میں نے آپ کی لائن چیک کی ہے، آپ کے علاقے میں کوئی خرابی نہیں ہے۔"),
       "id": ("id", "Halo, saya dari HAYYAK. Saya sudah memeriksa nomor Anda, dan tidak ada gangguan jaringan di area Anda saat ini.")}

print("loading OmniVoice...")
model = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map="cuda:0", dtype=torch.float16)
lock = threading.Lock()
print(f"ready, GPU memory {torch.cuda.memory_allocated() / 1e9:.1f} GB")


def synth(text, lang, voice):
    kw = {}
    if voice == "clone":
        key = lang if lang in REF else ("ars" if lang in ("acw", "afb", "arb", "arz", "apc", "apd") else None)
        if key:
            stem, ref_text = REF[key]
            ref = os.path.join(HERE, "ref", f"{stem}_ref.wav")
            if os.path.exists(ref):  # the clips are not in the repo; without one, a designed voice is used
                kw = {"ref_audio": ref, "ref_text": ref_text}
    if not kw:
        kw = {"instruct": "female, young adult" if voice == "female" else "male, middle-aged"}
    with lock:
        audio = model.generate(text=text, language=lang, **kw)
    buf = io.BytesIO()
    sf.write(buf, audio[0], 24000, format="WAV")
    return buf.getvalue()


class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()

    def do_GET(self):
        body = json.dumps({"ok": True, "dialects": DIALECTS}, ensure_ascii=False).encode()
        self.send_response(200); self._cors(); self.send_header("Content-Type", "application/json"); self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        try:
            req = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
            t = time.time()
            wav = synth(req["text"], req.get("lang", "ars"), req.get("voice", "male"))
            print(f"{req.get('lang')} {req.get('voice')} {time.time() - t:.1f}s: {req['text'][:60]}")
            self.send_response(200); self._cors(); self.send_header("Content-Type", "audio/wav"); self.end_headers()
            self.wfile.write(wav)
        except Exception as ex:
            self.send_response(500); self._cors(); self.end_headers(); self.wfile.write(str(ex).encode())

    def log_message(self, *a):
        pass


ThreadingHTTPServer(("127.0.0.1", 5182), H).serve_forever()
