"""Laptop relay (OmniVoice + local model), server speech-to-text and the shared room. Nothing leaves the test."""
import pytest

from app import live_board, voice_tts

LINK = "https://quiet-river-test.trycloudflare.com"


@pytest.fixture(autouse=True)
def clean(monkeypatch):
    monkeypatch.setenv("VOICE_RELAY_SECRET", "s3cret")
    voice_tts.reset()
    live_board.reset()
    yield
    voice_tts.reset()
    live_board.reset()


def announce(client, link=LINK, secret="s3cret"):
    return client.post("/voice/relay", json={"link": link}, headers={"X-Voice-Secret": secret})


def test_relay_needs_the_secret_and_a_tunnel_link(client):
    assert announce(client, secret="nope").status_code == 403
    assert announce(client, link="https://evil.example.com").status_code == 422
    assert client.get("/voice/health").json()["omni"] is False
    assert announce(client).status_code == 200
    assert client.get("/voice/health").json()["omni"] is True
    assert announce(client, link="").status_code == 200  # laptop closing: off at once
    assert client.get("/voice/health").json()["omni"] is False


def test_relay_goes_stale(client, monkeypatch):
    announce(client)
    monkeypatch.setattr(voice_tts, "RELAY_FRESH", -1)
    assert client.get("/voice/health").json()["omni"] is False
    assert client.post("/voice/omni", json={"text": "hi", "lang": "en"}).status_code == 503


def test_omni_is_relayed_and_cached(client, monkeypatch):
    seen = []
    monkeypatch.setattr(voice_tts, "_call_omni", lambda link, text, lang, voice: seen.append((link, lang, voice)) or (b"RIFF", "audio/wav"))
    assert client.post("/voice/omni", json={"text": "hi", "lang": "en"}).status_code == 503  # laptop not connected
    announce(client)
    r = client.post("/voice/omni", json={"text": "مرحبا", "lang": "ars", "voice": "female"})
    assert r.status_code == 200 and r.content == b"RIFF"
    client.post("/voice/omni", json={"text": "مرحبا", "lang": "ars", "voice": "female"})
    assert seen == [(LINK, "ars", "female")]


def test_relay_points_the_agent_model_at_the_laptop(client):
    llm = pytest.importorskip("agent.llm")
    own = llm.BASE_URL
    announce(client)
    assert llm.BASE_URL == LINK + "/ollama"
    announce(client, link="")
    assert llm.BASE_URL == own


def test_stt(client, monkeypatch):
    monkeypatch.setenv("ELEVENLABS_API_KEY", "test-key")
    got = []
    monkeypatch.setattr(voice_tts, "_call_scribe", lambda audio, ctype, lang: got.append((audio, ctype, lang)) or {"text": " نعم ", "language_code": "ara"})
    r = client.post("/voice/stt?lang=ar", content=b"webm-bytes", headers={"Content-Type": "audio/webm"})
    assert r.json() == {"text": "نعم", "lang": "ar", "detected": False}
    assert got == [(b"webm-bytes", "audio/webm", "ara")]  # Scribe takes the 3-letter code
    assert client.post("/voice/stt", content=b"").status_code == 422


def test_stt_off_without_key_and_capped(client, monkeypatch):
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    assert client.post("/voice/stt", content=b"x").status_code == 503
    monkeypatch.setenv("ELEVENLABS_API_KEY", "test-key")
    monkeypatch.setattr(voice_tts, "_call_scribe", lambda *a: {"text": "ok"})
    monkeypatch.setattr(voice_tts, "STT_SESSION_MAX", 1)
    assert client.post("/voice/stt", content=b"x").status_code == 200
    assert client.post("/voice/stt", content=b"x").status_code == 503


def test_board_round_trip(client):
    s = {"caseId": "H1", "state": "waiting", "callerLang": "ur", "turns": []}
    assert client.put("/board/ABC123", json={"items": {"hayyak.live.H1": s}}).status_code == 200
    got = client.get("/board/ABC123?since=0").json()
    assert got["items"] == {"hayyak.live.H1": s}
    assert client.get(f"/board/ABC123?since={got['rev']}").json()["items"] == {}  # nothing new
    assert client.get("/board/OTHER1").json()["items"] == {}                     # rooms are apart


def test_board_refuses_other_keys_and_bad_rooms(client):
    assert client.put("/board/ABC123", json={"items": {"hayyak.demoSession": "x"}}).status_code == 422
    assert client.put("/board/a!", json={"items": {"hayyak.handoff.latest": {}}}).status_code in (404, 422)
    assert client.put("/board/ABC123", json={"items": {"hayyak.handoff.latest": "x" * 100_000}}).status_code == 413
