"""End-to-end tests that mirror the live demo. Run from the repo root:  python -m pytest"""
import os

import pytest
from fastapi.testclient import TestClient

os.environ["HAYYAK_LLM"] = "off"          # tests prove the demo works with NO internet / NO key
from app.main import app  # noqa: E402

c = TestClient(app)
SITI, ASLAM, BURAK, SHABANA = "0590000001", "0590000002", "0590000003", "0590000004"


@pytest.fixture(autouse=True)
def fresh():
    c.post("/demo/reset")


def say(msisdn, text, sid="s"):
    r = c.post("/agent/chat", json={"session_id": sid, "msisdn": msisdn, "message": text})
    assert r.status_code == 200, r.text
    return r.json()


def test_health_and_200_lines():
    assert c.get("/health").json()["lines"] == 200
    s = c.get("/host/groups/alnoor/summary").json()
    assert s["total"] == 200 and sum(s["counts"].values()) == 200


def test_siti_registration_then_proactive_congrats():
    r = say(SITI, "Kartu SIM saya tidak bisa dipakai")
    assert (r["language"], r["diagnosis"]) == ("id", "registration_pending")
    assert r["reply_ar"] and r["actions"][0]["type"] == "nearest_outlet"
    assert any(a["msisdn"] == SITI for a in c.get("/host/groups/alnoor/alerts").json())
    c.post("/demo/events", json={"msisdn": SITI, "type": "activate"})
    msg = c.get(f"/agent/inbox/{SITI}").json()[-1]
    assert msg["diagnosis"] == "activated_ok" and msg["language"] == "id"
    assert say(SITI, "Sudah")["diagnosis"] in ("activated_ok", "balance_ok", "apn")


def test_aslam_proactive_offer_then_yes_tops_up():
    c.post("/demo/events", json={"msisdn": ASLAM, "type": "balance_zero"})
    offer = c.get(f"/agent/inbox/{ASLAM}").json()[-1]
    assert offer["diagnosis"] == "low_balance_proactive" and offer["language"] == "ur"
    r = say(ASLAM, "جی")
    assert (r["language"], r["diagnosis"]) == ("ur", "topup_done")
    assert c.get(f"/operator/lines/{ASLAM}").json()["balance_sar"] == 20


def test_aslam_asks_first_then_confirms():
    c.post("/demo/events", json={"msisdn": ASLAM, "type": "balance_zero"})
    c.post("/agent/sessions/reset")
    r = say(ASLAM, "میرا بیلنس ختم ہو گیا ہے")
    assert (r["language"], r["diagnosis"]) == ("ur", "balance_offer")
    assert say(ASLAM, "جی")["diagnosis"] == "topup_done"


def test_no_topup_without_explicit_yes():
    c.post("/demo/events", json={"msisdn": ASLAM, "type": "balance_zero"})
    assert say(ASLAM, "نہیں")["diagnosis"] == "declined"
    assert c.get(f"/operator/lines/{ASLAM}").json()["balance_sar"] == 0


def test_host_topup_clears_alert():
    c.post("/demo/events", json={"msisdn": ASLAM, "type": "balance_zero"})
    assert c.post(f"/host/lines/{ASLAM}/topup", json={"amount_sar": 30}).json()["status"] == "active"
    assert all(a["msisdn"] != ASLAM for a in c.get("/host/groups/alnoor/alerts").json())


def test_burak_prearrival_then_arrival_welcome_then_apn():
    assert say(BURAK, "İnternetim çalışmıyor")["diagnosis"] == "prearrival_ready"
    c.post("/demo/events", json={"msisdn": BURAK, "type": "arrive"})
    assert c.get(f"/agent/inbox/{BURAK}").json()[-1]["diagnosis"] == "arrival_welcome"
    r = say(BURAK, "İnternetim çalışmıyor")
    assert (r["language"], r["diagnosis"]) == ("tr", "apn")


def test_shabana_suspended_handoff_with_arabic_summary():
    r = say(SHABANA, "मेरा सिम काम नहीं कर रहा है")
    assert (r["language"], r["diagnosis"], r["handoff"]) == ("hi", "suspended", True)
    t = c.get("/host/tickets").json()[0]
    assert t["id"] == r["ticket_id"] and "موقوف" in t["summary_ar"]


@pytest.mark.parametrize("text,lang", [
    ("الشريحة ما تشتغل", "ar"), ("My SIM is not working", "en"), ("Kartu SIM saya tidak bisa dipakai", "id"),
    ("میری سم کام نہیں کر رہی", "ur"), ("SIM kartım çalışmıyor", "tr"), ("मेरा सिम काम नहीं कर रहा", "hi"),
    ("আমার সিম কাজ করছে না", "bn"), ("Моя сим-карта не работает", "ru"), ("我的SIM卡不能用", "zh"),
    ("سیم کارت من کار نمی کند", "fa"), ("Ma carte SIM ne fonctionne pas", "fr"), ("Meine SIM-Karte funktioniert nicht", "de"),
    ("Mi tarjeta SIM no funciona", "es"), ("Kad SIM saya tak boleh guna", "ms"), ("Katin waya na ba ya aiki", "ha"),
])
def test_language_detection_15(text, lang):
    from agent.language import detect
    assert detect(text)[0] == lang


def test_privacy_no_consent_hides_balance():
    lines = c.get("/host/groups/alnoor/lines?status=no_consent").json()
    assert lines and all(l["balance_sar"] is None and "••••" in l["msisdn"] for l in lines)
    hidden = next(l for l in c.get("/host/groups/alnoor/lines").json() if l["status"] == "no_consent")
    real = [l for l in __import__("app.store", fromlist=["x"]).all_lines() if not l["consent"]][0]
    assert c.post(f"/host/lines/{real['msisdn']}/topup", json={"amount_sar": 30}).status_code == 403
    assert hidden


def test_reset_restores_seed():
    c.post("/demo/events", json={"msisdn": SITI, "type": "activate"})
    c.post("/demo/reset")
    assert c.get(f"/operator/lines/{SITI}").json()["status"] == "not_activated"


def test_phone_and_laptop_share_one_conversation():
    say(SITI, "Kartu SIM saya tidak bisa dipakai", sid="iphone")
    c.post("/demo/events", json={"msisdn": SITI, "type": "activate"})
    conv = c.get(f"/agent/conversation/{SITI}").json()
    assert [m["who"] for m in conv] == ["me", "bot", "bot"]
    assert conv[-1]["r"]["diagnosis"] == "activated_ok"
    assert any(a["msisdn"] == SITI for a in c.get("/host/activity").json())


# ---------------- conversation & security ----------------


def test_offline_about_and_package_questions():
    assert say(BURAK, "Kaç dil biliyorsun?")["diagnosis"] == "about"
    c.post("/demo/events", json={"msisdn": BURAK, "type": "arrive"})
    r = say(BURAK, "Paket satın aldım ama internet çalışmıyor")
    assert (r["language"], r["diagnosis"]) == ("tr", "package_check")
    assert say(SITI, "Saya sudah bayar paket tapi tidak bisa dipakai")["diagnosis"] == "registration_pending"


def test_card_numbers_masked_and_rate_limit():
    r = say(ASLAM, "my card is 4111 1111 1111 1111 please top up")
    conv = c.get(f"/agent/conversation/{ASLAM}").json()
    assert "4111" not in conv[-2]["text"] and "[card number hidden]" in conv[-2]["text"]
    for _ in range(16):
        r = say(ASLAM, "hello")
    assert r["diagnosis"] == "rate_limited"


def test_line_chat_general_question_not_misdiagnosed():
    assert say(SITI, "ايش هو تطبيق حياك؟")["diagnosis"] == "about"
