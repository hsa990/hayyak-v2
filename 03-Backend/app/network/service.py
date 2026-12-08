"""Simulated network-side checks and one authorized repair action, for the "internet not working" call.

An operator's real network tools (HLR/HSS registration, packet-data sessions) are NOT connected: this module
stands in for them, says so in every answer, and changes no balance. The action needs the caller's explicit
consent, and success is never assumed: the caller of this API re-reads the data session afterwards.

Demo rule: re-registration fixes the data session, except on numbers listed in PERSISTENT_FAULTS, where the fault
is deeper (it needs a technical investigation). That is how the demo shows "acted, verified, still unresolved".
"""
from datetime import datetime, timezone
from typing import Optional

from app import store
from app.errors import OperatorError
from app.operator_mock import service as op

# Fictional demo numbers whose data fault survives a re-registration (06-Demo/data/seed_lines.json)
PERSISTENT_FAULTS = {"0590000010", "0590000019"}
# Numbers whose data session starts down (the complaint is real); a re-registration may fix it
DATA_DOWN = {"0590000010", "0590000011", "0590000012", "0590000013", "0590000019"}

NOTE = "simulated: no operator network tools (HLR/HSS, packet core) are connected"


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _bucket() -> dict:
    return store._state.setdefault("network", {"reregistered": {}})


def data_session(msisdn: str) -> dict:
    op.get_line(msisdn)  # unknown number -> the operator's own 404
    rereg = _bucket()["reregistered"].get(msisdn)
    down = msisdn in DATA_DOWN and (rereg is None or msisdn in PERSISTENT_FAULTS)
    return {
        "msisdn": msisdn,
        "registered": True,
        "data_session": "down" if down else "up",
        "last_reregistration": rereg,
        "checked_at": _now(),
        "simulated": True,
        "note": NOTE,
    }


def reregister(msisdn: str, consent: bool, words: Optional[str] = None, language: Optional[str] = None) -> dict:
    """Authorized action: re-register the line on the network. Runs only on the caller's explicit yes."""
    if not consent:
        raise OperatorError("re-registration needs the caller's explicit consent", 403)
    op.get_line(msisdn)
    at = _now()
    _bucket()["reregistered"][msisdn] = at
    record = {"answer": "yes", "words": (words or "").strip() or None, "language": language, "at": at}
    store.log_event(msisdn, "network_reregister",
                    f"re-registration on the caller's yes (simulated) · consent: {record['words'] or 'not recorded'}", source="network")
    # No outcome here on purpose: the caller must re-read the data session to know whether it worked
    return {"msisdn": msisdn, "action": "reregister", "done": True, "at": at, "consent": record,
            "verify_with": f"GET /netsim/lines/{msisdn}",
            "simulated": True, "note": NOTE}
