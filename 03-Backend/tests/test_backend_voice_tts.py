"""Live voice endpoint (app/voice_tts.py): never reaches ElevenLabs from the tests."""
import pytest

from app import voice_tts


@pytest.fixture
def calls(monkeypatch):
    seen = []

    def fake(text, lang, voice="male"):
        seen.append((text, lang, voice))
        return b"ID3fake-mp3", int(len(text) * 0.8)

    monkeypatch.setattr(voice_tts, "_call_elevenlabs", fake)
    monkeypatch.setenv("ELEVENLABS_API_KEY", "test-key")
    voice_tts.reset()
    yield seen
    voice_tts.reset()


def test_off_without_a_key(client, monkeypatch):
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    assert client.get("/voice/health").json()["enabled"] is False
    assert client.post("/voice/tts", json={"text": "hello", "lang": "en"}).status_code == 503


def test_speaks_and_caches(client, calls):
    r = client.post("/voice/tts", json={"text": "Thanks for calling.", "lang": "en"})
    assert r.status_code == 200 and r.headers["content-type"] == "audio/mpeg" and r.headers["x-cached"] == "0"
    again = client.post("/voice/tts", json={"text": "Thanks for calling.", "lang": "en"})
    assert again.headers["x-cached"] == "1" and len(calls) == 1  # the repeat cost nothing


def test_refuses_long_lines_and_unknown_languages(client, calls):
    assert client.post("/voice/tts", json={"text": "x" * 301, "lang": "en"}).status_code == 413
    assert client.post("/voice/tts", json={"text": "hola", "lang": "es"}).status_code == 422
    assert calls == []


def test_session_cap(client, calls, monkeypatch):
    monkeypatch.setattr(voice_tts, "SESSION_BUDGET", 50)
    assert client.post("/voice/tts", json={"text": "a" * 40, "lang": "en"}).status_code == 200
    assert client.post("/voice/tts", json={"text": "b" * 40, "lang": "en"}).status_code == 503
    assert len(calls) == 1


def test_server_cap(client, calls, monkeypatch):
    monkeypatch.setattr(voice_tts, "BUDGET", 30)
    assert client.post("/voice/tts", json={"text": "c" * 40, "lang": "en"}).status_code == 503
    assert calls == []


def test_caller_voice_is_cached_apart(client, calls):
    client.post("/voice/tts", json={"text": "Hi", "lang": "en"})
    client.post("/voice/tts", json={"text": "Hi", "lang": "en", "voice": "female"})
    assert [c[2] for c in calls] == ["male", "female"]
