"""One door to both voice servers, so another device (a visitor's phone on the Netlify site) can reach them
through a single Cloudflare tunnel link.

Run:  python 09-Voice/voice_gateway.py     (standard library only; start_live_voice.ps1 does it for you)
Listens on http://127.0.0.1:5190 and forwards:
    /eleven/...  -> live ElevenLabs server  http://127.0.0.1:5186
    /omni/...    -> OmniVoice server        http://127.0.0.1:5182
    /ollama/...  -> local model (Ollama)    http://127.0.0.1:11434   (the team backend reaches it through the relay)
GET /health -> {"ok": true, "eleven": true|false, "omni": true|false}

The page sends the voice link it was given (Voice box, or ?voice=<link> in the address) and voice.ts adds
/eleven or /omni. The ElevenLabs key never leaves eleven_server.py; the credit cap lives there too.
"""
import json, sys
import urllib.error, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.stdout.reconfigure(encoding="utf-8")
PORT = 5190
ROUTES = {"/eleven": "http://127.0.0.1:5186", "/omni": "http://127.0.0.1:5182",
          "/ollama": "http://127.0.0.1:11434"}  # the local model, for the team backend's agent (relay)
PASS_HEADERS = ("Content-Type", "X-Cached", "X-Used")


def alive(base):
    try:
        return urllib.request.urlopen(base + "/health", timeout=3).status == 200
    except Exception:
        return False


class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Expose-Headers", "X-Cached, X-Used")

    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()

    def _forward(self, method):
        path = self.path.split("?")[0]
        if path in ("/", "/health"):
            body = json.dumps({"ok": True, "eleven": alive(ROUTES["/eleven"]), "omni": alive(ROUTES["/omni"])}).encode()
            self.send_response(200); self._cors(); self.send_header("Content-Type", "application/json"); self.end_headers()
            return self.wfile.write(body)
        prefix = next((p for p in ROUTES if path == p or path.startswith(p + "/")), None)
        if not prefix:
            self.send_response(404); self._cors(); self.end_headers(); return
        data = self.rfile.read(int(self.headers.get("Content-Length", 0))) if method == "POST" else None
        req = urllib.request.Request(ROUTES[prefix] + self.path[len(prefix):] or "/", data, method=method,
                                     headers={"Content-Type": self.headers.get("Content-Type", "application/json")})
        try:
            r = urllib.request.urlopen(req, timeout=120)
            status, headers, body = r.status, r.headers, r.read()
        except urllib.error.HTTPError as ex:
            status, headers, body = ex.code, ex.headers, ex.read()
        except Exception as ex:  # that voice server is not running
            status, headers, body = 502, {}, f"voice server off: {ex}".encode()
        self.send_response(status); self._cors()
        for h in PASS_HEADERS:
            if headers.get(h):
                self.send_header(h, headers.get(h))
        self.end_headers()
        self.wfile.write(body)
        print(f"{method} {path} -> {status}", flush=True)

    def do_GET(self):
        self._forward("GET")

    def do_POST(self):
        self._forward("POST")

    def log_message(self, *a):
        pass


print(f"Voice gateway on http://127.0.0.1:{PORT} (/eleven -> 5186, /omni -> 5182)", flush=True)
ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
