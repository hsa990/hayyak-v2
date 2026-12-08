"""Live voice for the call screen on any device (Obai, voice owner).

The site plays recorded clips for the fixed prompts (05-Frontend/public/voice/v3). A line with no recording (what a
caller says in their own words, an agent reply) comes here and is spoken by ElevenLabs v3, the same voice as the clips.
The key lives only in this server's environment (ELEVENLABS_API_KEY on Railway), never in the page or in Git.

GET  /voice/health -> {"enabled": bool, "spent": int, "budget": int}
POST /voice/tts    {"text": "...", "lang": "ar", "voice": "male" | "female"}  -> audio/mpeg   (503 when off or over the cap; the page falls back)

Credit guards: at most VOICE_MAX_CHARS characters a line, VOICE_SESSION_BUDGET credits per demo session and
ELEVEN_BUDGET credits per server start. On the public server the demo-session middleware already refuses callers
without a session, so a stranger can't reach this. Repeated lines come from a small in-memory cache and cost nothing.
Standard library only (no new package).
"""
import hashlib
import json
import logging
import os
import threading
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
BUDGET = int(os.getenv("ELEVEN_BUDGET", "20000"))
SESSION_BUDGET = int(os.getenv("VOICE_SESSION_BUDGET", "1500"))
CACHE_SIZE = 300

_lock = threading.Lock()
_spent = 0
_by_session: dict[str, int] = {}
_cache: "OrderedDict[str, bytes]" = OrderedDict()


def _key() -> str:
    return os.getenv("ELEVENLABS_API_KEY", "").strip()


def reset() -> None:
    """For tests: forget spending and the cache."""
    global _spent
    with _lock:
        _spent = 0
        _by_session.clear()
        _cache.clear()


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


@router.get("/health")
def health():
    return {"enabled": bool(_key()), "spent": _spent, "budget": BUDGET}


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
