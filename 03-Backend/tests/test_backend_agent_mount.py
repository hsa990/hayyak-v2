"""Agent proxy (D10, HTTP only) and the privacy helper. The agent service is mocked with httpx."""
import json

import httpx
import pytest

ASLAM = "0590000002"
CHAT = {"session_id": "t1", "msisdn": ASLAM, "message": "hello"}
NEED = {"reply", "reply_ar", "language", "intent", "diagnosis", "engine", "actions", "handoff", "line"}


def _set_agent(handler):
    from app import agent_proxy

    agent_proxy._transport = httpx.MockTransport(handler)


def test_agent_down_falls_back_to_stub(client):
    r = client.post("/agent/chat", json=CHAT)
    assert r.status_code == 200
    body = r.json()
    assert NEED <= set(body) and body["stub"] is True
    assert body["line"]["status"] == "active"
    assert client.get("/health").json()["agent"] == "stub"


def test_chat_is_forwarded_with_channel(client):
    seen = {}

    def agent(request):
        seen["path"] = request.url.path
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, json={
            "reply": "آپ کا بیلنس 15 ریال ہے", "reply_ar": "رصيدك 15 ريالاً", "language": "ur",
            "intent": "balance", "diagnosis": "balance_ok", "engine": "llm", "actions": [],
            "handoff": False, "confidence": 0.9})

    _set_agent(agent)
    body = client.post("/agent/chat", json={**CHAT, "channel": "sms"}).json()
    assert seen["path"] == "/api/chat"
    assert seen["body"] == {**CHAT, "channel": "sms"}
    assert body["stub"] is False and body["diagnosis"] == "balance_ok" and body["channel"] == "sms"
    assert body["confidence"] == 0.9                    # extra agent fields pass through
    assert body["line"] == {"status": "active", "balance_sar": 15, "data_mb_left": body["line"]["data_mb_left"]}


def test_channel_defaults_to_app(client):
    seen = {}

    def agent(request):
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, json={"reply": "ok"})

    _set_agent(agent)
    body = client.post("/agent/chat", json=CHAT).json()
    assert seen["body"]["channel"] == "app" and body["channel"] == "app"
    assert NEED <= set(body)                            # missing contract fields get safe defaults


def test_line_comes_from_simulator_after_agent_topup(client):
    """The agent tops up over HTTP before replying; the reply shows the fresh line, not the agent's copy."""
    from app.operator_mock import service

    def agent(request):
        service.topup(ASLAM, 20, source="agent", channel="whatsapp")
        return httpx.Response(200, json={"reply": "done", "diagnosis": "topup_done",
                                         "line": {"status": "low_balance", "balance_sar": 0}})

    _set_agent(agent)
    body = client.post("/agent/chat", json=CHAT).json()
    assert body["line"]["balance_sar"] == 35 and body["line"]["status"] == "active"


def test_operator_topup_records_agent_source_and_channel(client):
    r = client.post(f"/operator/lines/{ASLAM}/topup",
                    json={"amount_sar": 20, "source": "agent", "channel": "whatsapp"})
    assert r.status_code == 200 and r.json()["balance_sar"] == 35
    event = client.get("/demo/events").json()[0]
    assert event["source"] == "agent" and event["channel"] == "whatsapp"
    assert client.post(f"/operator/lines/{ASLAM}/topup", json={"amount_sar": 5}).status_code == 200
    assert client.get("/demo/events").json()[0]["source"] == "operator"   # old body still works


@pytest.mark.parametrize("response", [
    httpx.Response(500, json={"detail": "boom"}),
    httpx.Response(200, content=b"not json"),
    httpx.Response(200, json={"answer": "no reply field"}),
    httpx.Response(200, json={"reply": "   "}),
])
def test_bad_agent_answers_fall_back_to_stub(client, response):
    _set_agent(lambda request: response)
    body = client.post("/agent/chat", json=CHAT).json()
    assert body["stub"] is True and NEED <= set(body)


def test_slow_agent_falls_back_to_stub(client):
    def agent(request):
        raise httpx.ReadTimeout("too slow", request=request)

    _set_agent(agent)
    assert client.post("/agent/chat", json=CHAT).json()["stub"] is True


def test_health_reports_real_agent_when_reachable(client):
    _set_agent(lambda request: httpx.Response(200, json={"ok": True}))
    health = client.get("/health").json()
    assert health["agent"] == "real" and health["agent_url"].startswith("http")


def test_demo_reset_clears_agent_sessions(client):
    calls = []

    def agent(request):
        calls.append(request.url.path)
        return httpx.Response(200, json={"ok": True})

    _set_agent(agent)
    assert client.post("/demo/reset").status_code == 200
    assert "/api/sessions/reset" in calls
    assert client.post("/agent/sessions/reset").json() == {"ok": True, "agent": True}


def test_sessions_reset_works_with_agent_down(client):
    assert client.post("/agent/sessions/reset").json() == {"ok": True, "agent": False}


def test_operator_rejects_unknown_source(client):
    r = client.post(f"/operator/lines/{ASLAM}/topup", json={"amount_sar": 5, "source": "host"})
    assert r.status_code == 422


def test_stub_language_detection():
    from app.agent_stub import detect_language

    assert detect_language("Kartu SIM saya tidak bisa dipakai") == "id"
    assert detect_language("میرا بیلنس ختم ہو گیا") == "ur"
    assert detect_language("الشريحة لا تعمل") == "ar"
    assert detect_language("my sim does not work") == "en"


def test_mask_for_llm_hides_numbers_emails_and_names():
    from app.privacy import mask_for_llm

    out = mask_for_llm("I am Muhammad Aslam, call 0590000002 or +966 55 123 4567, mail a.b@x.com",
                       names=["Muhammad Aslam"])
    assert "0590000002" not in out and "4567" not in out and "a.b@x.com" not in out
    assert "Aslam" not in out and "[number]" in out and "[name]" in out
