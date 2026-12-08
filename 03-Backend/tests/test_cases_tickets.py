"""Level 3 tickets: proposal, duplicate prevention, lifecycle, verified resolution, follow-ups, metrics."""


def _body(client, **kw):
    msisdn = client.get("/host/groups/alnoor/lines").json()[0]["msisdn"]
    b = {"case_ref": "H-TEST1", "msisdn": msisdn, "language": "id", "intent": "internet", "outage": False,
         "original_issue": "Internet saya mati sejak pagi.", "summary_ar": "الإنترنت لا يعمل منذ الصباح.",
         "actions_tried": ["أُرسلت الإعدادات", "أُعيد تسجيل الخط"], "unresolved_reason_ar": "لا جلسة بيانات بعد التحقق"}
    b.update(kw)
    return b


def test_preview_gives_priority_and_department_and_stores_nothing(client):
    p = client.post("/cases/tickets/preview", json=_body(client)).json()
    assert p["priority"] == "high" and p["department"] == "technical_investigation"
    assert p["follow_up"]["language"] == "id" and p["follow_up"]["channel"] == "sms_simulated"
    assert client.get("/cases/tickets").json() == []


def test_outage_case_is_medium_network_operations(client):
    p = client.post("/cases/tickets/preview", json=_body(client, outage=True)).json()
    assert (p["priority"], p["department"]) == ("medium", "network_operations")


def test_create_is_deduplicated_per_case(client):
    a = client.post("/cases/tickets", json=_body(client)).json()
    b = client.post("/cases/tickets", json=_body(client)).json()
    assert a["created"] and not b["created"] and b["duplicate"]
    assert a["ticket"]["id"] == b["ticket"]["id"]
    assert len(client.get("/cases/tickets").json()) == 1


def test_agent_edits_are_applied_and_validated(client):
    t = client.post("/cases/tickets", json={**_body(client), "edits": {"priority": "medium", "next_steps_ar": "افحص البرج"}}).json()["ticket"]
    assert t["priority"] == "medium" and t["next_steps_ar"] == "افحص البرج" and "priority" in t["edited_by_agent"]
    bad = client.post("/cases/tickets", json={**_body(client, case_ref="H-OTHER"), "edits": {"priority": "urgent!"}})
    assert bad.status_code == 422


def test_lifecycle_follow_ups_in_customer_language_and_verified_resolution(client):
    t = client.post("/cases/tickets", json=_body(client)).json()["ticket"]
    assert t["messages"][0]["kind"] == "created" and t["messages"][0]["language"] == "id"
    assert t["messages"][0]["text"].startswith("HAYYAK:") and t["messages"][0]["delivered"] is False
    tid = t["id"]
    assert client.post(f"/cases/tickets/{tid}/status", json={"status": "closed_wrong"}).status_code == 422
    client.post(f"/cases/tickets/{tid}/status", json={"status": "awaiting_technical"})
    r = client.post(f"/cases/tickets/{tid}/status", json={"status": "resolved", "note": "cell reset"}).json()
    assert r["resolution"]["verified"] and r["resolution"]["line"]["msisdn"] == t["msisdn"]
    kinds = [m["kind"] for m in r["messages"]]
    assert kinds == ["created", "investigation", "resolved"]
    # the same follow-ups reach the caller's inbox, marked simulated
    inbox = client.get(f"/agent/inbox/{t['msisdn']}").json()
    assert any(m.get("ticket_id") == tid and m.get("simulated") for m in inbox)
    # a closed ticket cannot jump back to in_progress; it must be reopened
    client.post(f"/cases/tickets/{tid}/status", json={"status": "closed"})
    assert client.post(f"/cases/tickets/{tid}/status", json={"status": "in_progress"}).status_code == 409
    assert client.post(f"/cases/tickets/{tid}/status", json={"status": "reopened"}).json()["status"] == "reopened"
    # reopened is open again, so the same case does not get a second ticket
    assert client.post("/cases/tickets", json=_body(client)).json()["duplicate"]


def test_metrics_never_count_transfers_or_tickets_as_resolutions(client):
    client.post("/cases/outcomes", json={"case_ref": "C1", "kind": "ai_verified"})
    client.post("/cases/outcomes", json={"case_ref": "C2", "kind": "transferred", "translated": True})
    client.post("/cases/tickets", json=_body(client, case_ref="C2"))
    m = client.get("/cases/metrics").json()
    assert m["ai_verified_resolutions"] == 1 and m["transferred_to_agent"] == 1
    assert m["escalated_tickets"] == 1 and m["unresolved_open_tickets"] == 1
    assert m["verified_ticket_resolutions"] == 0 and m["live_translation_calls"] == 1


def test_live_translate_without_a_key_uses_the_free_translator(client, monkeypatch):
    from app.live import translate as tr

    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("ANTHROPIC_AUTH_TOKEN", raising=False)
    monkeypatch.setattr(tr, "_client", None)
    monkeypatch.setattr(tr, "_free", lambda text, s, t: (f"[{s}>{t}] {text}", "google"))
    r = client.post("/live/translate", json={"text": "مرحبا", "source": "ar", "target": "bn"})   # Bengali included
    assert r.status_code == 200 and r.json()["text"] == "[ar>bn] مرحبا" and r.json()["engine"] == "google"
    assert client.get("/live/translate/status").json()["engine"] == "free"


def test_live_translate_says_unavailable_when_every_translator_fails(client, monkeypatch):
    from app.live import translate as tr

    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("ANTHROPIC_AUTH_TOKEN", raising=False)
    monkeypatch.setattr(tr, "_client", None)

    def down(*_):
        raise tr.Unavailable("google: URLError; mymemory: URLError")

    monkeypatch.setattr(tr, "_free", down)
    r = client.post("/live/translate", json={"text": "?????", "source": "ar", "target": "id"})
    assert r.status_code == 503 and "unavailable" in r.json()["detail"]
    monkeypatch.setenv("HAYYAK_FREE_TRANSLATE", "off")
    assert client.get("/live/translate/status").json()["engine"] is None
    assert client.post("/live/translate", json={"text": "x", "source": "ar", "target": "fr"}).status_code == 422
    assert client.post("/live/translate", json={"text": "same", "source": "en", "target": "en"}).json()["engine"] == "same"

