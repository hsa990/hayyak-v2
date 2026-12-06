"""Top-up offers: the agent offers, the visitor confirms, and nothing is charged twice."""
from datetime import datetime, timedelta, timezone

ASLAM = "0590000002"   # active, 15 SAR
SITI = "0590000001"    # not activated


def _offer(client, msisdn=ASLAM, amount=30, **extra):
    return client.post(f"/operator/lines/{msisdn}/topup-offers", json={"amount_sar": amount, **extra})


def _balance(client, msisdn=ASLAM):
    return client.get(f"/operator/lines/{msisdn}").json()["balance_sar"]


def test_offer_charges_nothing_until_confirmed(client):
    r = _offer(client, channel="whatsapp")
    assert r.status_code == 200
    offer = r.json()
    assert offer["status"] == "pending" and offer["amount_sar"] == 30 and offer["source"] == "agent"
    assert offer["offer_id"].startswith("OF-") and offer["expires_at"] > offer["created_at"]
    assert _balance(client) == 15
    assert client.get("/demo/events").json() == []


def test_confirm_tops_up_once(client):
    offer_id = _offer(client, channel="whatsapp").json()["offer_id"]
    first = client.post(f"/operator/topup-offers/{offer_id}/confirm")
    assert first.status_code == 200
    assert first.json()["offer"]["status"] == "done" and first.json()["line"]["balance_sar"] == 45
    second = client.post(f"/operator/topup-offers/{offer_id}/confirm")   # double tap / repeated "yes"
    assert second.status_code == 200 and second.json()["line"]["balance_sar"] == 45
    assert _balance(client) == 45
    events = client.get("/demo/events").json()
    assert len(events) == 1
    assert events[0]["type"] == "topup" and events[0]["source"] == "agent" and events[0]["channel"] == "whatsapp"


def test_confirm_records_where_the_visitor_said_yes(client):
    offer_id = _offer(client, channel="whatsapp").json()["offer_id"]
    client.post(f"/operator/topup-offers/{offer_id}/confirm", json={"channel": "app"})
    assert client.get("/demo/events").json()[0]["channel"] == "app"


def test_declined_offer_cannot_be_confirmed(client):
    offer_id = _offer(client).json()["offer_id"]
    assert client.post(f"/operator/topup-offers/{offer_id}/decline").json()["status"] == "declined"
    r = client.post(f"/operator/topup-offers/{offer_id}/confirm")
    assert r.status_code == 409 and _balance(client) == 15


def test_done_offer_cannot_be_declined(client):
    offer_id = _offer(client).json()["offer_id"]
    client.post(f"/operator/topup-offers/{offer_id}/confirm")
    assert client.post(f"/operator/topup-offers/{offer_id}/decline").status_code == 409


def test_new_offer_replaces_the_open_one(client):
    old = _offer(client, amount=20).json()["offer_id"]
    new = _offer(client, amount=30).json()["offer_id"]
    assert client.post(f"/operator/topup-offers/{old}/confirm").status_code == 409
    pending = client.get(f"/operator/lines/{ASLAM}/topup-offers?status=pending").json()
    assert [o["offer_id"] for o in pending] == [new]
    assert client.post(f"/operator/topup-offers/{new}/confirm").json()["line"]["balance_sar"] == 45


def test_expired_offer_cannot_be_confirmed(client):
    from app.operator_mock import service

    offer_id = _offer(client).json()["offer_id"]
    service._offers[offer_id]["expires_at"] = (datetime.now(timezone.utc) - timedelta(seconds=1)).isoformat()
    r = client.post(f"/operator/topup-offers/{offer_id}/confirm")
    assert r.status_code == 409 and "expired" in r.json()["detail"] and _balance(client) == 15


def test_offer_refused_for_lines_that_cannot_top_up(client):
    assert _offer(client, msisdn=SITI).status_code == 409
    assert _offer(client, msisdn="0599999999").status_code == 404
    assert _offer(client, amount=0).status_code == 422
    assert _offer(client, amount=501).status_code == 422
    assert _offer(client, channel="telegram").status_code == 422


def test_line_suspended_after_offer_blocks_confirm(client):
    offer_id = _offer(client).json()["offer_id"]
    client.post("/demo/events", json={"msisdn": ASLAM, "type": "suspend"})
    assert client.post(f"/operator/topup-offers/{offer_id}/confirm").status_code == 409
    assert client.get(f"/operator/lines/{ASLAM}/topup-offers?status=pending").json()[0]["offer_id"] == offer_id


def test_unknown_offer_is_404(client):
    assert client.post("/operator/topup-offers/OF-NOPE/confirm").status_code == 404
    assert client.post("/operator/topup-offers/OF-NOPE/decline").status_code == 404


def test_demo_reset_forgets_offers(client):
    offer_id = _offer(client).json()["offer_id"]
    client.post("/demo/reset")
    assert client.post(f"/operator/topup-offers/{offer_id}/confirm").status_code == 404
    assert client.get(f"/operator/lines/{ASLAM}/topup-offers").json() == []


def test_aslam_scenario_row_5(client):
    """Balance hits zero, the agent offers 30 SAR, Aslam says yes, the line is green again."""
    client.post("/demo/events", json={"msisdn": ASLAM, "type": "balance_zero"})
    offer_id = _offer(client, channel="whatsapp").json()["offer_id"]
    line = client.post(f"/operator/topup-offers/{offer_id}/confirm").json()["line"]
    assert line["status"] == "active" and line["balance_sar"] == 30
