"""Tests named after contract rules (02-Architecture/API_CONTRACTS.md section 1, 03-Backend/README.md B)."""
SITI, ASLAM, BUDI = "0590000001", "0590000002", "0590000003"


def test_health_reports_200_lines(client):
    body = client.get("/health").json()
    assert body["ok"] is True
    assert body["lines"] == 200


def test_get_line_has_contract_fields(client):
    line = client.get(f"/operator/lines/{ASLAM}").json()
    assert set(line) == {"msisdn", "status", "balance_sar", "data_mb_left", "plan", "updated_at"}
    assert line["msisdn"] == ASLAM and isinstance(line["msisdn"], str)
    assert line["status"] == "active" and line["balance_sar"] == 15


def test_unknown_line_is_404(client):
    r = client.get("/operator/lines/0599999999")
    assert r.status_code == 404 and "detail" in r.json()


def test_personas_start_in_scenario_state(client):
    assert client.get(f"/operator/lines/{SITI}").json()["status"] == "not_activated"
    assert client.get(f"/operator/lines/{BUDI}").json()["balance_sar"] == 35


def test_topup_adds_balance_and_data_at_180_mb_per_sar(client):
    before = client.get(f"/operator/lines/{ASLAM}").json()
    after = client.post(f"/operator/lines/{ASLAM}/topup", json={"amount_sar": 20}).json()
    assert after["balance_sar"] == before["balance_sar"] + 20
    assert after["data_mb_left"] == before["data_mb_left"] + 20 * 180
    assert after["status"] == "active"


def test_topup_refused_when_not_activated_is_409(client):
    assert client.post(f"/operator/lines/{SITI}/topup", json={"amount_sar": 20}).status_code == 409


def test_topup_amount_limits_are_422(client):
    assert client.post(f"/operator/lines/{ASLAM}/topup", json={"amount_sar": 0}).status_code == 422
    assert client.post(f"/operator/lines/{ASLAM}/topup", json={"amount_sar": 501}).status_code == 422
    assert client.post(f"/operator/lines/{ASLAM}/topup", json={"amount_sar": "abc"}).status_code == 422


def test_low_balance_rule_under_5_sar(client):
    from app.operator_mock import service

    service.set_balance_zero(ASLAM)
    assert client.get(f"/operator/lines/{ASLAM}").json()["status"] == "low_balance"
    line = client.post(f"/operator/lines/{ASLAM}/topup", json={"amount_sar": 4}).json()
    assert line["status"] == "low_balance"
    line = client.post(f"/operator/lines/{ASLAM}/topup", json={"amount_sar": 1}).json()
    assert line["status"] == "active"


def test_activate_gives_starter_balance_and_is_idempotent(client):
    line = client.post(f"/operator/lines/{SITI}/activate").json()
    assert line["status"] == "active" and line["balance_sar"] == 20 and line["data_mb_left"] == 3600
    again = client.post(f"/operator/lines/{SITI}/activate").json()
    assert again["balance_sar"] == 20


def test_suspended_line_cannot_activate_or_top_up(client):
    from app.operator_mock import service

    service.suspend(BUDI)
    assert client.post(f"/operator/lines/{BUDI}/activate").status_code == 409
    assert client.post(f"/operator/lines/{BUDI}/topup", json={"amount_sar": 10}).status_code == 409


def test_every_change_logs_one_event(client):
    from app import store

    client.post(f"/operator/lines/{ASLAM}/topup", json={"amount_sar": 10})
    ev = store.events()[0]
    assert ev["type"] == "topup" and ev["msisdn"] == ASLAM
    assert ev["before"]["balance_sar"] == 15 and ev["after"]["balance_sar"] == 25


def test_store_returns_copies(client):
    from app import store

    line = store.get_line(ASLAM)
    line["balance_sar"] = 999
    assert store.get_line(ASLAM)["balance_sar"] == 15


def test_reset_restores_seed_and_runs_hooks(client):
    from app import store

    calls = []
    store.register_reset_hook(lambda: calls.append(1))
    client.post(f"/operator/lines/{ASLAM}/topup", json={"amount_sar": 10})
    store.reset()
    assert store.get_line(ASLAM)["balance_sar"] == 15 and calls == [1]
    assert store.events() == []


def test_plans_catalogue_has_prices(client):
    plans = client.get("/operator/plans").json()
    assert plans and all("price_sar" in p for p in plans)


def test_bulk_order_returns_order_id(client):
    body = client.post("/operator/sims/bulk-order", json={"group_id": "alnoor", "count": 10, "plan": "umrah15"}).json()
    assert body["order_id"].startswith("ORD-") and body["status"] == "received"
