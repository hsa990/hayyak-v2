"""Simulated network checks: the repair needs consent, and success is read back, never assumed."""
import pytest

from app.network import service

DEEP, PLAIN = "0590000002", "0590000003"  # numbers present in the tests' fallback seed


@pytest.fixture(autouse=True)
def _faults(monkeypatch):
    monkeypatch.setattr(service, "PERSISTENT_FAULTS", {DEEP})
    monkeypatch.setattr(service, "DATA_DOWN", {DEEP, PLAIN})


def test_reregister_needs_consent(client):
    r = client.post(f"/netsim/lines/{DEEP}/reregister", json={"consent": False})
    assert r.status_code == 403
    assert client.get(f"/netsim/lines/{DEEP}").json()["last_reregistration"] is None


def test_persistent_fault_stays_down_after_reregister(client):
    assert client.get(f"/netsim/lines/{DEEP}").json()["data_session"] == "down"
    done = client.post(f"/netsim/lines/{DEEP}/reregister", json={"consent": True}).json()
    assert done["done"] and done["simulated"]
    after = client.get(f"/netsim/lines/{DEEP}").json()
    assert after["data_session"] == "down" and after["last_reregistration"]


def test_ordinary_fault_is_fixed_by_reregister(client):
    assert client.get(f"/netsim/lines/{PLAIN}").json()["data_session"] == "down"
    client.post(f"/netsim/lines/{PLAIN}/reregister", json={"consent": True})
    assert client.get(f"/netsim/lines/{PLAIN}").json()["data_session"] == "up"


def test_unknown_number_is_404(client):
    assert client.get("/netsim/lines/0599999999").status_code == 404
