"""Agent mount (D10), the LLM health check and the privacy helper. Runs against the stub until 04-Agent exists."""
import sys

import httpx
import pytest

ASLAM = "0590000002"


def test_health_says_which_agent_is_mounted(client):
    assert client.get("/health").json()["agent"] in ("real", "stub")


def _fresh_import_slot(monkeypatch):
    """Let a test import its own 'agent' package without the real one getting in the way."""
    for name in [m for m in sys.modules if m == "agent" or m.startswith("agent.")]:
        monkeypatch.delitem(sys.modules, name)


def test_mounts_agent_router_when_it_imports(tmp_path, monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from app.main import mount_agent

    pkg = tmp_path / "agent"
    pkg.mkdir()
    (pkg / "__init__.py").write_text("")
    (pkg / "router.py").write_text(
        "from fastapi import APIRouter\n"
        "router = APIRouter(prefix='/agent')\n"
        "@router.post('/chat')\n"
        "def chat():\n"
        "    return {'reply': 'from the real agent'}\n")
    _fresh_import_slot(monkeypatch)
    monkeypatch.setattr(sys, "path", list(sys.path))
    app = FastAPI()
    assert mount_agent(app, tmp_path) == "real"
    assert TestClient(app).post("/agent/chat").json() == {"reply": "from the real agent"}


def test_broken_agent_falls_back_to_stub(tmp_path, monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from app.main import mount_agent

    pkg = tmp_path / "agent"
    pkg.mkdir()
    (pkg / "__init__.py").write_text("")
    (pkg / "router.py").write_text("raise RuntimeError('bug in the agent')\n")
    _fresh_import_slot(monkeypatch)
    monkeypatch.setattr(sys, "path", list(sys.path))
    app = FastAPI()
    assert mount_agent(app, tmp_path) == "stub"
    r = TestClient(app).post("/agent/chat", json={"session_id": "s", "msisdn": ASLAM, "message": "hi"})
    assert r.status_code == 200 and r.json()["stub"] is True


def test_health_reports_llm_down(client):
    health = client.get("/health").json()
    assert health["llm_reachable"] is False and health["llm_ms"] is None
    assert health["llm_url"] == "http://127.0.0.1:11434" and health["llm_error"] == "ConnectError"
    assert isinstance(health["llm"], dict) and "enabled" in health["llm"]   # the agent's own status


def test_health_reports_llm_up_with_latency(client):
    from app import llm_health

    seen = []

    def ollama(request):
        seen.append(request.url.path)
        return httpx.Response(200, json={"version": "0.13.0"})

    llm_health._transport = httpx.MockTransport(ollama)
    llm_health.clear_cache()
    health = client.get("/health").json()
    assert seen == ["/api/version"]
    assert health["llm_reachable"] is True and isinstance(health["llm_ms"], int) and health["llm_version"] == "0.13.0"
    client.get("/health")
    assert len(seen) == 1                               # cached: /health polling doesn't hammer the LLM


def test_llm_url_comes_from_env(monkeypatch):
    import importlib

    from app import config

    monkeypatch.setenv("HAYYAK_LLM_BASE_URL", "http://192.168.8.20:11434/")
    try:
        assert importlib.reload(config).LLM_BASE_URL == "http://192.168.8.20:11434"
    finally:
        monkeypatch.delenv("HAYYAK_LLM_BASE_URL")
        importlib.reload(config)


def test_chat_answers_in_contract_shape(client):
    r = client.post("/agent/chat", json={"session_id": "t1", "msisdn": ASLAM, "message": "hello"})
    assert r.status_code == 200
    body = r.json()
    need = {"reply", "reply_ar", "language", "intent", "diagnosis", "engine", "actions", "handoff", "line"}
    assert need <= set(body)
    assert body["line"]["status"] == "active"


def test_chat_accepts_channel_and_defaults_to_app(client):
    from app.main import AGENT_SOURCE

    if AGENT_SOURCE != "stub":
        pytest.skip("channel echo is a stub detail")
    base = {"session_id": "t2", "msisdn": ASLAM, "message": "Kartu SIM saya tidak bisa"}
    assert client.post("/agent/chat", json=base).json()["channel"] == "app"
    assert client.post("/agent/chat", json={**base, "channel": "sms"}).json()["channel"] == "sms"


def test_stub_language_detection():
    from app.agent_stub import detect_language

    assert detect_language("Kartu SIM saya tidak bisa dipakai") == "id"
    assert detect_language("میرا بیلنس ختم ہو گیا") == "ur"
    assert detect_language("الشريحة لا تعمل") == "ar"
    assert detect_language("my sim does not work") == "en"


def test_sessions_reset_exists(client):
    assert client.post("/agent/sessions/reset").status_code == 200


def test_mask_for_llm_hides_numbers_emails_and_names():
    from app.privacy import mask_for_llm

    out = mask_for_llm("I am Muhammad Aslam, call 0590000002 or +966 55 123 4567, mail a.b@x.com",
                       names=["Muhammad Aslam"])
    assert "0590000002" not in out and "4567" not in out and "a.b@x.com" not in out
    assert "Aslam" not in out and "[number]" in out and "[name]" in out
