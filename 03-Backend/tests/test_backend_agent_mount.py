"""Agent mount (D10) and the privacy helper. Runs against the stub until 04-Agent exists."""
import pytest

ASLAM = "0590000002"


def test_health_says_which_agent_is_mounted(client):
    assert client.get("/health").json()["agent"] in ("04-Agent", "stub")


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
