"""Agent paths the project report asks for (sections 3, 5 and 14), offline, no key:
eSIM diagnosis, hand-off after two failed tries, money disputes to a person, one-word stop sharing."""
import os

import pytest
from fastapi.testclient import TestClient

os.environ["HAYYAK_LLM"] = "off"
from app.main import app  # noqa: E402

c = TestClient(app)
ASLAM, AGUS, ZAINAB = "0590000002", "0590000005", "0590000008"


@pytest.fixture(autouse=True)
def fresh():
    c.post("/demo/reset")


def say(msisdn, text, sid="r"):
    r = c.post("/agent/chat", json={"session_id": sid, "msisdn": msisdn, "message": text})
    assert r.status_code == 200, r.text
    return r.json()


def test_esim_supported_phone_gets_lock_and_qr_checks():
    r = say(AGUS, "eSIM saya tidak bisa aktif")
    assert (r["language"], r["diagnosis"]) == ("id", "esim_check")
    assert "*#06#" in r["reply"] and r["reply_ar"]
    r = say(AGUS, "ya")
    assert r["diagnosis"] == "esim_supported" and "QR" in r["reply"]
    assert c.get(f"/operator/lines/{AGUS}").json()["balance_sar"] == 25      # nothing bought or changed


def test_esim_unsupported_phone_gets_physical_sim_route():
    say(ZAINAB, "میری eSIM کام نہیں کر رہی")
    r = say(ZAINAB, "نہیں")
    assert (r["language"], r["diagnosis"]) == ("ur", "esim_unsupported")
    assert r["actions"][0]["type"] == "nearest_outlet" and not r["handoff"]


def test_two_failed_tries_hand_off_with_a_ticket():
    assert say(AGUS, "I have no internet")["diagnosis"] == "apn"
    assert say(AGUS, "still no internet")["diagnosis"] == "apn"
    r = say(AGUS, "internet still not working")
    assert r["diagnosis"] == "escalated" and r["handoff"] and r["ticket_id"]
    t = next(t for t in c.get("/host/tickets").json() if t["id"] == r["ticket_id"])
    assert t["reason"] == "escalated" and "مرتين" in t["summary_ar"]


def test_money_dispute_goes_to_a_person_and_moves_no_money():
    r = say(ASLAM, "They charged me twice, I want a refund")
    assert r["diagnosis"] == "billing_handoff" and r["handoff"] and r["ticket_id"]
    assert not [a for a in r["actions"] if a["type"] in ("topup", "offer_topup")]
    assert c.get(f"/operator/lines/{ASLAM}").json()["balance_sar"] == 15


def test_one_word_stops_sharing_and_host_loses_balance():
    def host_view():
        masked = AGUS[:4] + "••••" + AGUS[-2:]          # the host sees a masked number once consent is off
        return next(l for l in c.get("/host/groups/alnoor/lines").json() if l["msisdn"] in (AGUS, masked)
                    and l["visitor_name"] == "Agus Setiawan")
    assert host_view().get("balance_sar") is not None
    r = say(AGUS, "إيقاف")
    assert r["diagnosis"] == "sharing_stopped" and r["actions"][0]["type"] == "consent_off"
    v = host_view()
    assert v["status"] == "no_consent" and v.get("balance_sar") is None
    assert any(e["type"] == "consent:agent" and e["msisdn"] == AGUS for e in c.get("/demo/events").json())


def test_holiday_greeting_is_not_an_esim_problem():
    assert say(AGUS, "Eid mubarak")["diagnosis"] != "esim_check"
