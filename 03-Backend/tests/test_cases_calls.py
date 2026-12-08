"""Call log on the server: spoken consents kept word for word, repeat calls recognised, repeat tickets linked."""
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.cases import service
from app.main import app

client = TestClient(app)
MSISDN = "0590000002"  # in the fallback seed too


def _call(ref, outcome="ai_resolved", intent="internet", **kw):
    body = {"case_ref": ref, "msisdn": MSISDN, "language": "hi", "intent": intent, "outcome": outcome, "verified": True,
            "steps": ["re-registered on the caller's yes", "data session up after the action"],
            "consents": [{"action": "network_reregister", "answer": "yes", "words": "हाँ", "language": "hi"}], **kw}
    r = client.post("/cases/calls", json=body)
    assert r.status_code == 200, r.text
    return r.json()


def test_call_is_logged_with_consent_words():
    client.post("/demo/reset")
    rec = _call("call-1")
    assert rec["consents"][0]["words"] == "हाँ" and rec["outcome"] == "ai_resolved"
    assert [c["case_ref"] for c in client.get("/cases/calls", params={"msisdn": MSISDN}).json()] == ["call-1"]
    _call("call-1", outcome="handoff")  # same case_ref: one record, last write wins
    assert len(client.get("/cases/calls", params={"msisdn": MSISDN}).json()) == 1


def test_unknown_outcome_rejected():
    client.post("/demo/reset")
    r = client.post("/cases/calls", json={"case_ref": "x", "msisdn": MSISDN, "outcome": "solved"})
    assert r.status_code == 422


def test_repeat_after_ai_fix_same_problem_only():
    client.post("/demo/reset")
    assert client.get("/cases/calls/repeat", params={"msisdn": MSISDN}).json()["repeat"] is False
    _call("call-1")
    r = client.get("/cases/calls/repeat", params={"msisdn": MSISDN, "intent": "internet"}).json()
    assert r["repeat"] is True and r["previous"]["case_ref"] == "call-1" and r["previous"]["consents"][0]["words"] == "हाँ"
    assert client.get("/cases/calls/repeat", params={"msisdn": MSISDN, "intent": "balance"}).json()["repeat"] is False


def test_handoff_is_not_a_fix_and_old_calls_expire():
    client.post("/demo/reset")
    _call("call-h", outcome="handoff")
    assert client.get("/cases/calls/repeat", params={"msisdn": MSISDN}).json()["repeat"] is False
    _call("call-old")
    old = (datetime.now(timezone.utc) - timedelta(hours=30)).isoformat(timespec="seconds")
    service.call_by_ref("call-old")["at"] = old
    assert client.get("/cases/calls/repeat", params={"msisdn": MSISDN}).json()["repeat"] is False


def test_repeat_ticket_is_linked_and_high_priority():
    client.post("/demo/reset")
    _call("call-1")
    p = client.post("/cases/tickets/preview", json={"case_ref": "H-2", "msisdn": MSISDN, "language": "hi", "intent": "balance",
                                                    "repeat_of": "call-1"}).json()
    assert p["priority"] == "high" and p["department"] == "technical_investigation"
    assert p["repeat_of"] == "call-1" and p["previous_call"]["steps"]


def test_repeat_metric_counts_fixes_that_did_not_hold():
    client.post("/demo/reset")
    _call("call-1")
    assert client.get("/cases/metrics").json()["repeat_calls_after_ai_fix"] == 0
    _call("call-2", outcome="handoff", repeat_of="call-1")
    assert client.get("/cases/metrics").json()["repeat_calls_after_ai_fix"] == 1


def test_reregister_keeps_the_consent_words():
    client.post("/demo/reset")
    r = client.post(f"/netsim/lines/{MSISDN}/reregister", json={"consent": True, "words": "हाँ", "language": "hi"})
    assert r.status_code == 200 and r.json()["consent"]["words"] == "हाँ"
    assert client.post(f"/netsim/lines/{MSISDN}/reregister", json={"words": "हाँ"}).status_code == 403
