"""Host API (contract section 2) and demo controls (section 4)."""
SITI, ASLAM, BUDI = "0590000001", "0590000002", "0590000003"
G = "/host/groups/alnoor"


def _no_consent_msisdn():
    from app import store

    return next(l["msisdn"] for l in store.all_lines() if not l["consent"])


def test_summary_counts_add_up_to_200(client):
    s = client.get(f"{G}/summary").json()
    assert s["group"] == "alnoor" and s["total"] == 200
    assert sum(s["counts"].values()) == 200
    assert set(s["counts"]) >= {"active", "low_balance", "not_activated", "suspended", "no_consent"}


def test_unknown_group_is_404(client):
    assert client.get("/host/groups/nope/summary").status_code == 404


def test_lines_match_frontend_hostline_shape(client):
    rows = client.get(f"{G}/lines").json()
    assert len(rows) == 200
    need = {"msisdn", "visitor_name", "country", "status", "consent", "balance_sar", "data_mb_left", "plan", "updated_at"}
    assert all(need <= set(r) for r in rows)
    assert len({r["id"] for r in rows}) == 200


def test_lines_sorted_problem_first(client):
    order = {"not_activated": 0, "suspended": 1, "low_balance": 2, "no_consent": 3, "active": 4}
    ranks = [order[r["status"]] for r in client.get(f"{G}/lines").json()]
    assert ranks == sorted(ranks)


def test_filter_and_search(client):
    rows = client.get(f"{G}/lines", params={"status": "not_activated"}).json()
    assert rows and all(r["status"] == "not_activated" for r in rows)
    assert client.get(f"{G}/lines", params={"q": "siti"}).json()[0]["msisdn"] == SITI
    assert client.get(f"{G}/lines", params={"q": ASLAM}).json()[0]["visitor_name"] == "Muhammad Aslam"


def test_privacy_no_consent_never_shows_balance_or_number(client):
    rows = [r for r in client.get(f"{G}/lines").json() if not r["consent"]]
    assert rows
    for r in rows:
        assert r["status"] == "no_consent" and r["balance_sar"] is None and r["data_mb_left"] is None
        assert "••••" in r["msisdn"] and r["last_seen_at"] is None


def test_search_cannot_find_masked_number(client):
    hidden = _no_consent_msisdn()
    assert client.get(f"{G}/lines", params={"q": hidden}).json() == []


def test_no_consent_lines_never_alert(client):
    hidden = _no_consent_msisdn()
    assert all(a["msisdn"] != hidden for a in client.get(f"{G}/alerts").json())


def test_host_topup_without_consent_is_403(client):
    assert client.post(f"/host/lines/{_no_consent_msisdn()}/topup", json={"amount_sar": 10}).status_code == 403


def test_siti_alert_has_arabic_message(client):
    alert = next(a for a in client.get(f"{G}/alerts").json() if a["msisdn"] == SITI)
    assert alert["status"] == "not_activated" and "غير مفعّل" in alert["message_ar"]


def test_balance_zero_makes_aslam_alert_appear(client):
    r = client.post("/demo/events", json={"msisdn": ASLAM, "type": "balance_zero"}).json()
    assert r["ok"] and r["line"]["status"] == "low_balance" and r["event"]["type"] == "balance_zero"
    alerts = client.get(f"{G}/alerts").json()
    assert alerts[0]["msisdn"] == ASLAM and "الرصيد منخفض" in alerts[0]["message_ar"]


def test_host_topup_30_makes_aslam_active(client):
    client.post("/demo/events", json={"msisdn": ASLAM, "type": "balance_zero"})
    line = client.post(f"/host/lines/{ASLAM}/topup", json={"amount_sar": 30}).json()
    assert line["status"] == "active" and line["balance_sar"] == 30
    assert all(a["msisdn"] != ASLAM for a in client.get(f"{G}/alerts").json())
    assert client.get("/demo/events").json()[0]["source"] == "host"


def test_activate_event_turns_siti_green(client):
    r = client.post("/demo/events", json={"msisdn": SITI, "type": "activate"}).json()
    assert r["line"]["status"] == "active"
    assert all(a["msisdn"] != SITI for a in client.get(f"{G}/alerts").json())


def test_suspend_event_and_bad_type(client):
    assert client.post("/demo/events", json={"msisdn": BUDI, "type": "suspend"}).json()["line"]["status"] == "suspended"
    assert client.post("/demo/events", json={"msisdn": BUDI, "type": "explode"}).status_code == 422


def test_reset_returns_everything_to_seed(client):
    client.post("/demo/events", json={"msisdn": ASLAM, "type": "balance_zero"})
    assert client.post("/demo/reset").json()["ok"] is True
    assert client.get(f"/operator/lines/{ASLAM}").json()["balance_sar"] == 15
    assert client.get("/demo/events").json() == []


def test_phone_off_levels(client):
    from datetime import datetime, timedelta, timezone

    from app.host.service import phone_off_level

    now = datetime.now(timezone.utc)
    seen = lambda h: {"last_seen_at": (now - timedelta(hours=h)).isoformat()}
    assert phone_off_level(seen(1), now) is None
    assert phone_off_level(seen(4), now) == "note"
    assert phone_off_level(seen(7), now) == "alert"
    s = client.get(f"{G}/summary").json()
    assert s["phone_off_6h"] >= 1
