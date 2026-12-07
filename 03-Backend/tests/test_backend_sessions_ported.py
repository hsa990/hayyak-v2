"""Pieces ported from the judging build (#27): demo sessions, public mode, consent, idempotent
top-ups, and the endpoints the deployed frontend and Khalid's agent use."""
import pytest

from app import main, store

A = "0590000002"   # Aslam: active, 15 SAR, consent true
G = "/host/groups/alnoor"


@pytest.fixture
def public(monkeypatch):
    monkeypatch.setattr(main, "PUBLIC", True)
    monkeypatch.setattr(main, "PRESENTER_KEY", "team-key")
    yield


def _new(client):
    r = client.post("/demo/sessions")
    assert r.status_code == 200 and r.json()["session"].startswith("s_")
    return {"X-Hayyak-Session": r.json()["session"]}


def test_public_requires_a_session(client, public):
    assert client.get("/health").status_code == 200
    assert client.get(f"/operator/lines/{A}").status_code == 401
    assert client.post("/demo/reset").status_code == 401
    assert client.get(f"/operator/lines/{A}", headers={"X-Hayyak-Session": "main"}).status_code == 401
    assert client.get(f"/operator/lines/{A}", headers={"X-Hayyak-Session": "s_made_up"}).status_code == 401
    assert client.get("/health").json()["public"] is True


def test_sessions_are_isolated(client, public):
    s1, s2 = _new(client), _new(client)
    assert s1 != s2
    client.post("/demo/events", json={"msisdn": A, "type": "balance_zero"}, headers=s1)
    assert client.get(f"/operator/lines/{A}", headers=s1).json()["balance_sar"] == 0
    assert client.get(f"/operator/lines/{A}", headers=s2).json()["balance_sar"] == 15
    team = {"X-Hayyak-Session": "team-key"}
    assert client.get(f"/operator/lines/{A}", headers=team).json()["balance_sar"] == 15
    assert client.get("/demo/events", headers=s2).json() == []          # events are per session too
    client.post("/demo/reset", headers=s1)                               # a judge's reset touches only their session
    assert client.get(f"/operator/lines/{A}", headers=s1).json()["balance_sar"] == 15


def test_offers_and_epoch_are_per_session(client, public):
    s1, s2 = _new(client), _new(client)
    offer = client.post(f"/operator/lines/{A}/topup-offers", json={"amount_sar": 20}, headers=s1).json()
    assert client.post(f"/operator/topup-offers/{offer['offer_id']}/confirm", headers=s2).status_code == 404
    e1 = client.get("/health", headers=s1).json()["epoch"]
    client.post("/demo/reset", headers=s1)
    assert client.get("/health", headers=s1).json()["epoch"] == e1 + 1
    assert client.get("/health", headers=s2).json()["epoch"] == e1


def test_local_mode_uses_main(client):
    assert client.get(f"/operator/lines/{A}").status_code == 200
    assert client.get("/health").json()["session"] == "main"
    net = client.get("/network").json()
    assert net["port"] == 5173 and isinstance(net["ips"], list)


def test_consent_is_enforced_server_side(client):
    r = client.post(f"/visitor/lines/{A}/consent", json={"consent": False})
    assert r.status_code == 200 and r.json()["consent"] is False
    assert client.post(f"/host/lines/{A}/topup", json={"amount_sar": 30}).status_code == 403
    row = [l for l in client.get(f"{G}/lines").json() if l["visitor_name"] == "Muhammad Aslam"][0]
    assert row["status"] == "no_consent" and row["balance_sar"] is None and "•" in row["msisdn"]
    assert any(e["type"] == "consent:visitor" for e in client.get("/demo/events").json())
    client.post(f"/visitor/lines/{A}/consent", json={"consent": True})
    assert client.post(f"/host/lines/{A}/topup", json={"amount_sar": 30}).status_code == 200
    assert client.post("/visitor/lines/0599999999/consent", json={"consent": True}).status_code == 404


def test_host_topup_is_idempotent_and_returns_the_host_row(client):
    h = {"Idempotency-Key": "approve-1"}
    r1 = client.post(f"/host/lines/{A}/topup", json={"amount_sar": 30}, headers=h).json()
    r2 = client.post(f"/host/lines/{A}/topup", json={"amount_sar": 30}, headers=h).json()
    assert r1 == r2 and r1["balance_sar"] == 45 and r1["visitor_name"] == "Muhammad Aslam"
    assert client.get(f"/operator/lines/{A}").json()["balance_sar"] == 45


def test_operator_topup_is_idempotent(client):
    h = {"Idempotency-Key": "k1"}
    client.post(f"/operator/lines/{A}/topup", json={"amount_sar": 10}, headers=h)
    client.post(f"/operator/lines/{A}/topup", json={"amount_sar": 10}, headers=h)
    assert client.get(f"/operator/lines/{A}").json()["balance_sar"] == 25


def test_any_topup_closes_older_offers(client):
    """The host tops up first: the visitor's older offer (API or chat) must not charge again."""
    offer = client.post(f"/operator/lines/{A}/topup-offers", json={"amount_sar": 20}).json()
    store.set_offer(A, 20)                                              # the agent's chat offer
    client.post(f"/host/lines/{A}/topup", json={"amount_sar": 30})
    assert client.post(f"/operator/topup-offers/{offer['offer_id']}/confirm").status_code == 409
    assert store.get_offer(A) is None
    assert client.get(f"/operator/lines/{A}").json()["balance_sar"] == 45


def test_summary_group_object_and_alert_fields(client):
    s = client.get(f"{G}/summary").json()
    assert s["group"]["id"] == "alnoor" and "name" in s["group"]
    client.post("/demo/events", json={"msisdn": A, "type": "balance_zero"})
    alert = [a for a in client.get(f"{G}/alerts").json() if a["msisdn"] == A][0]
    for key in ("visitor_name", "visitor_name_ar", "nationality", "status", "balance_sar",
                "updated_at", "message_ar", "prearrival"):
        assert key in alert


def test_events_have_detail_and_ok(client):
    client.post("/demo/events", json={"msisdn": A, "type": "balance_zero"})
    e = client.get("/demo/events").json()[0]
    assert e["ok"] is True and "low_balance" in e["detail"] and e["source"] == "demo"


def test_refused_demo_event_is_logged_not_ok(client):
    assert client.post("/demo/events", json={"msisdn": "0590000001", "type": "balance_zero"}).status_code == 409
    e = client.get("/demo/events").json()[0]
    assert e["ok"] is False and e["type"] == "balance_zero"


def test_suspend_then_resume(client):
    client.post("/demo/events", json={"msisdn": A, "type": "suspend"})
    r = client.post("/demo/events", json={"msisdn": A, "type": "resume"}).json()
    assert r["line"]["status"] == "active"


def test_tickets_activity_value_start_empty(client):
    assert client.get("/host/tickets").json() == []
    assert client.get("/host/activity").json() == []
    v = client.get("/value/summary").json()
    assert v["conversations"] == 0 and v["topups"] == 0 and v["cost_per_contact_sar"] == 15


def test_value_counts_topups(client):
    client.post(f"/host/lines/{A}/topup", json={"amount_sar": 30})
    assert client.get("/value/summary").json()["topups"] == 1


def test_store_api_the_agent_uses(client):
    """The names Khalid's agent calls (04-Agent/agent/engine.py and router.py)."""
    from app.operator_mock import service as op

    mem = store.session("chat-1")
    mem["language"] = "ur"
    assert store.session("chat-1")["language"] == "ur"           # live memory, not a copy
    store.add_message(A, "me", "جی")
    assert store.conversation(A)[0]["who"] == "me"
    store.push_inbox(A, {"reply": "hi"})
    assert store.inbox(A)[0]["reply"] == "hi"
    t = store.add_ticket({"msisdn": A, "reason": "billing"})
    assert t["id"].startswith("T-") and store.tickets()[0]["state"] == "open"
    store.log_activity({"msisdn": A})
    store.metric_inc("llm_calls")
    store.metric_conversation("chat-1", resolved=True)
    assert store.metrics()["llm_calls"] == 1 and store.metrics()["resolved"] == 1
    assert "chat-1" in store._state["sessions"]
    store.clear_sessions()
    assert store.conversation(A) == [] and store.inbox(A) == []
    line = op.get_line(A)
    assert line["visitor_name"] == "Muhammad Aslam"              # the full line, not the operator view
    assert op.MB_PER_SAR == 180 and op.LOW_BALANCE == 5
    with pytest.raises(op.OperatorError) as e:
        op.get_line("0599999999")
    assert e.value.code == 404
    with pytest.raises(op.OperatorError) as e:
        op.topup("0590000001", 20, source="agent:visitor-confirmed")
    assert e.value.code == 409
