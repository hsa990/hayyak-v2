"""Live voice for the call screen on any device (Obai, voice owner).

The site plays recorded clips for the fixed prompts (05-Frontend/public/voice/v3). A line with no recording (what a
caller says in their own words, an agent reply) comes here and is spoken by ElevenLabs v3, the same voice as the clips.
The key lives only in this server's environment (ELEVENLABS_API_KEY on Railway), never in the page or in Git.

GET  /voice/health    -> {"enabled": bool, "spent": int, "budget": int, "omni": bool, "stt": bool}
POST /voice/tts       {"text": "...", "lang": "ar", "voice": "male" | "female"}  -> audio/mpeg   (503 when off or over the cap; the page falls back)
POST /voice/stt?lang= raw audio body (webm/ogg/mp4/wav)  -> {"text": "...", "lang": "ar"}
    Speech-to-text for browsers that have no speech recognition of their own (Firefox, some phones). ElevenLabs Scribe.
POST /voice/omni      same body as /tts -> audio from OmniVoice on the demo laptop, relayed (503 when the laptop is off)
POST /voice/relay     {"link": "https://xyz.trycloudflare.com"}  header X-Voice-Secret: <VOICE_RELAY_SECRET>
    The demo laptop (09-Voice/start_live_voice.ps1) announces its tunnel every minute. Through it this server reaches
    OmniVoice (/omni) and the laptop's local model (/ollama, used by 04-Agent/agent/llm.py), so both work for any
    visitor on any device while the laptop is on. Stale after RELAY_FRESH seconds: then everything falls back as before.

Credit guards: at most VOICE_MAX_CHARS characters a line, VOICE_SESSION_BUDGET credits per demo session and
ELEVEN_BUDGET credits per server start. On the public server the demo-session middleware already refuses callers
without a session, so a stranger can't reach this. Repeated lines come from a small in-memory cache and cost nothing.
Standard library only (no new package).
"""
import hashlib
import hmac
import json
import logging
import os
import re
import threading
import time
import uuid
import urllib.error
import urllib.request
from collections import OrderedDict

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel

log = logging.getLogger("hayyak.voice")
router = APIRouter(prefix="/voice", tags=["voice"])

VOICES = {"male": "JBFqnCBsd6RMkjVDRZzb",    # ElevenLabs' standard "George": HAYYAK, the voice of the recordings
          "female": "EXAVITQu4vr4xnSDxMaL"}  # standard "Sarah": the caller's scripted lines
MODEL = "eleven_v3"
LANGS = {"ar", "en", "ur", "id", "hi", "bn"}
MAX_CHARS = int(os.getenv("VOICE_MAX_CHARS", "300"))
BUDGET = int(os.getenv("ELEVEN_BUDGET", "40000"))
SESSION_BUDGET = int(os.getenv("VOICE_SESSION_BUDGET", "1500"))
CACHE_SIZE = 300
STT_MODEL = "scribe_v2"  # v1 wrote Urdu in Hindi letters; v2 keeps the Urdu script
STT_MAX_BYTES = 2_000_000                                        # about a minute of compressed speech
STT_SESSION_MAX = int(os.getenv("VOICE_STT_SESSION_MAX", "120"))  # sentences per demo session
RELAY_FRESH = 150                                                # the laptop re-announces every 60 s
TUNNEL = re.compile(r"^https://[a-z0-9-]+\.trycloudflare\.com$")
DIALECTS = {"ars", "acw", "afb", "arb", "arz", "apc"}            # OmniVoice takes an Arabic dialect code

_lock = threading.Lock()
_spent = 0
_by_session: dict[str, int] = {}
_cache: "OrderedDict[str, bytes]" = OrderedDict()
_stt_by_session: dict[str, int] = {}
_relay = {"link": "", "at": 0.0}


def _key() -> str:
    return os.getenv("ELEVENLABS_API_KEY", "").strip()


def reset() -> None:
    """For tests: forget spending and the cache."""
    global _spent
    with _lock:
        _spent = 0
        _by_session.clear()
        _cache.clear()
        _stt_by_session.clear()
        _relay.update(link="", at=0.0)
    _point_agent_model("")


def _call_elevenlabs(text: str, lang: str, voice: str = "male") -> tuple[bytes, int]:
    """One line from ElevenLabs. Returns (mp3, credits charged). Tests replace this."""
    body = json.dumps({"text": text, "model_id": MODEL, "language_code": lang}).encode()
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{VOICES.get(voice, VOICES['male'])}?output_format=mp3_44100_64",
        body, {"xi-api-key": _key(), "Content-Type": "application/json"})
    try:
        r = urllib.request.urlopen(req, timeout=60)
    except urllib.error.HTTPError as ex:
        raise HTTPException(502, f"ElevenLabs {ex.code}") from ex
    except Exception as ex:  # no internet on the server
        raise HTTPException(502, f"ElevenLabs unreachable: {type(ex).__name__}") from ex
    return r.read(), int(r.headers.get("character-cost") or len(text))


class TtsBody(BaseModel):
    text: str
    lang: str = "ar"
    voice: str = "male"


def relay_link() -> str:
    """The laptop's tunnel while it keeps announcing it, else ''."""
    return _relay["link"] if _relay["link"] and time.time() - _relay["at"] < RELAY_FRESH else ""


@router.get("/health")
def health():
    return {"enabled": bool(_key()), "spent": _spent, "budget": BUDGET, "omni": bool(relay_link()), "stt": bool(_key())}


@router.post("/tts")
def tts(body: TtsBody, request: Request):
    global _spent
    text = body.text.strip()
    if not _key():
        raise HTTPException(503, "live voice is off (no ELEVENLABS_API_KEY on the server)")
    if not text or body.lang not in LANGS:
        raise HTTPException(422, "need text and a call language")
    if len(text) > MAX_CHARS:
        raise HTTPException(413, f"line is {len(text)} characters; the limit is {MAX_CHARS}")
    voice = body.voice if body.voice in VOICES else "male"
    key = hashlib.sha1(f"{voice}|{body.lang}|{text}".encode()).hexdigest()
    with _lock:
        hit = _cache.get(key)
        if hit is not None:
            _cache.move_to_end(key)
            return Response(hit, media_type="audio/mpeg", headers={"X-Cached": "1"})
    sid = request.headers.get("x-hayyak-session", "") or "local"
    with _lock:  # checked before spending, using the length as the estimate (v3 charges about 0.8 per character)
        if _spent + len(text) > BUDGET:
            raise HTTPException(503, "live voice credit cap reached for this server run")
        if _by_session.get(sid, 0) + len(text) > SESSION_BUDGET:
            raise HTTPException(503, "live voice limit reached for this demo session")
    audio, cost = _call_elevenlabs(text, body.lang, voice)
    with _lock:
        _spent += cost
        _by_session[sid] = _by_session.get(sid, 0) + cost
        _cache[key] = audio
        while len(_cache) > CACHE_SIZE:
            _cache.popitem(last=False)
    log.info("voice %s cost %s (run %s/%s): %s", body.lang, cost, _spent, BUDGET, text[:40])
    return Response(audio, media_type="audio/mpeg", headers={"X-Cached": "0"})


# ---------- laptop relay: OmniVoice and the local model for every visitor ----------
class RelayBody(BaseModel):
    link: str


def _point_agent_model(link: str) -> None:
    """Send 04-Agent's model calls to the laptop's Ollama through the tunnel ('' = back to its own setting)."""
    try:
        from agent import llm
    except Exception:  # agent not mounted (stub): nothing to point
        return
    if not hasattr(llm, "_own_base"):
        llm._own_base = llm.BASE_URL
    llm.BASE_URL = f"{link}/ollama" if link else llm._own_base
    llm.PROBE_TIMEOUT = 4.0 if link else 1.0   # a round trip to the laptop takes longer than to localhost
    llm._probe["at"] = 0.0                     # re-check now


@router.post("/relay")
def relay(body: RelayBody, request: Request):
    secret = os.getenv("VOICE_RELAY_SECRET", "")
    if not secret or not hmac.compare_digest(request.headers.get("x-voice-secret", ""), secret):
        raise HTTPException(403, "wrong or missing relay secret")
    link = body.link.strip().rstrip("/")
    if link and not TUNNEL.match(link):
        raise HTTPException(422, "only a Cloudflare quick-tunnel link is accepted")
    changed = link != _relay["link"] or not relay_link()
    with _lock:
        _relay.update(link=link, at=time.time() if link else 0.0)
    if changed:
        _point_agent_model(link)
        log.info("voice relay %s", "on" if link else "off")
    return {"ok": True, "omni": bool(link)}


def _call_omni(link: str, text: str, lang: str, voice: str) -> tuple[bytes, str]:
    """One line from OmniVoice on the laptop, through its tunnel. Tests replace this."""
    req = urllib.request.Request(f"{link}/omni/tts", json.dumps({"text": text, "lang": lang, "voice": voice}).encode(),
                                 {"Content-Type": "application/json"})
    try:
        r = urllib.request.urlopen(req, timeout=60)
    except Exception as ex:
        raise HTTPException(502, f"OmniVoice on the laptop unreachable: {type(ex).__name__}") from ex
    return r.read(), r.headers.get("Content-Type", "audio/wav")


@router.post("/omni")
def omni(body: TtsBody):
    link = relay_link()
    if not link:
        raise HTTPException(503, "OmniVoice is off (the demo laptop is not connected)")
    text = body.text.strip()
    if not text or (body.lang not in LANGS and body.lang not in DIALECTS):
        raise HTTPException(422, "need text and a call language")
    if len(text) > MAX_CHARS:
        raise HTTPException(413, f"line is {len(text)} characters; the limit is {MAX_CHARS}")
    voice = body.voice if body.voice in VOICES else "male"
    key = hashlib.sha1(f"omni|{voice}|{body.lang}|{text}".encode()).hexdigest()
    with _lock:
        hit = _cache.get(key)
    if hit is not None:
        return Response(hit, media_type="audio/wav", headers={"X-Cached": "1"})
    audio, ctype = _call_omni(link, text, body.lang, voice)
    with _lock:
        _cache[key] = audio
        while len(_cache) > CACHE_SIZE:
            _cache.popitem(last=False)
    return Response(audio, media_type=ctype, headers={"X-Cached": "0"})


from starlette.concurrency import run_in_threadpool  # noqa: E402  (the ElevenLabs call blocks; keep it off the event loop)


# ---------- speech-to-text for browsers without their own ----------
SCRIBE_LANG = {"ara": "ar", "eng": "en", "urd": "ur", "ind": "id", "hin": "hi", "ben": "bn"}
TO_SCRIBE = {v: k for k, v in SCRIBE_LANG.items()}


def _call_scribe(audio: bytes, ctype: str, lang: str) -> dict:
    """ElevenLabs Scribe. Returns its JSON ({"text", "language_code", ...}). Tests replace this."""
    boundary = uuid.uuid4().hex
    ext = {"audio/ogg": "ogg", "audio/mp4": "m4a", "audio/wav": "wav", "audio/mpeg": "mp3"}.get(ctype.split(";")[0].strip(), "webm")
    fields = [("model_id", STT_MODEL)] + ([("language_code", lang)] if lang else [])
    body = b"".join(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in fields)
    body += (f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="speech.{ext}"\r\n'
             f"Content-Type: {ctype}\r\n\r\n").encode() + audio + f"\r\n--{boundary}--\r\n".encode()
    req = urllib.request.Request("https://api.elevenlabs.io/v1/speech-to-text", body,
                                 {"xi-api-key": _key(), "Content-Type": f"multipart/form-data; boundary={boundary}"})
    try:
        return json.loads(urllib.request.urlopen(req, timeout=60).read())
    except urllib.error.HTTPError as ex:
        if ex.code in (400, 422):   # not audio Scribe can read (noise, a cut file): the caller can just say it again
            raise HTTPException(422, "could not read the recording, please say it again") from ex
        raise HTTPException(502, f"ElevenLabs STT {ex.code}") from ex
    except Exception as ex:
        raise HTTPException(502, f"ElevenLabs STT unreachable: {type(ex).__name__}") from ex


@router.post("/stt")
async def stt(request: Request, lang: str = ""):
    if not _key():
        raise HTTPException(503, "speech-to-text is off (no ELEVENLABS_API_KEY on the server)")
    audio = await request.body()
    if not audio:
        raise HTTPException(422, "no audio")
    if len(audio) > STT_MAX_BYTES:
        raise HTTPException(413, "recording too long")
    sid = request.headers.get("x-hayyak-session", "") or "local"
    with _lock:
        if _stt_by_session.get(sid, 0) >= STT_SESSION_MAX:
            raise HTTPException(503, "speech-to-text limit reached for this demo session")
        _stt_by_session[sid] = _stt_by_session.get(sid, 0) + 1
    out = await run_in_threadpool(_call_scribe, audio, request.headers.get("content-type", "audio/webm"), TO_SCRIBE.get(lang, ""))
    code = str(out.get("language_code") or "")
    # With a hint, Scribe writes the sentence in that language: "lang" is then the hint, not a detection.
    return {"text": (out.get("text") or "").strip(), "lang": SCRIBE_LANG.get(code, code[:2]), "detected": lang not in TO_SCRIBE}
