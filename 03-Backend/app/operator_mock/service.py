"""Operator simulator: the ONLY module allowed to change a line (architecture rule 2).

Khalid's agent and the host API call these functions; the routers only translate HTTP.
In production this is replaced by a client for the partner operator's B2B API.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from .. import config, store
from ..errors import (  # re-exported: the agent catches op.OperatorError
    InvalidAmount, InvalidLineState, LineNotFound, OfferClosed, OfferNotFound, OperatorError,
)

__all__ = [
    "OperatorError", "LineNotFound", "InvalidLineState", "InvalidAmount", "MB_PER_SAR", "LOW_BALANCE",
    "operator_view", "public", "get_line", "topup", "activate", "set_balance_zero", "balance_zero",
    "suspend", "resume", "bulk_order", "plans",
    "OfferNotFound", "OfferClosed", "create_offer", "confirm_offer", "decline_offer", "list_offers",
]

# Names the agent reads (op.MB_PER_SAR, op.LOW_BALANCE); the values live in config.
MB_PER_SAR = config.MB_PER_SAR
LOW_BALANCE = config.LOW_BALANCE_SAR


# Fictional demo catalogue: the ONLY source of prices (report pages 5 and 7). The LLM never makes one up.
PLANS = [
    {"id": "umrah10", "name": "Umrah 10 days", "name_ar": "عمرة 10 أيام", "days": 10, "data_gb": 10, "price_sar": 50},
    {"id": "umrah15", "name": "Umrah 15 days", "name_ar": "عمرة 15 يوماً", "days": 15, "data_gb": 20, "price_sar": 80},
    {"id": "umrah21", "name": "Umrah 21 days", "name_ar": "عمرة 21 يوماً", "days": 21, "data_gb": 30, "price_sar": 110},
]


def operator_view(line: dict) -> dict:
    """Shape of GET /operator/lines/{msisdn} (contract section 1)."""
    return {
        "msisdn": line["msisdn"],
        "status": line["status"],
        "balance_sar": line["balance_sar"],
        "data_mb_left": line["data_mb_left"],
        "plan": line.get("plan", ""),
        "updated_at": line["updated_at"],
    }


public = operator_view   # the judging build's name for the same shape


def _status_for_balance(balance: float) -> str:
    return "low_balance" if balance < config.LOW_BALANCE_SAR else "active"


def get_line(msisdn: str) -> dict:
    """The full line (name, language, plan...) for the agent. The HTTP route returns operator_view()."""
    return store.get_line(msisdn)


def topup(msisdn: str, amount_sar: float, *, source: str = "operator", channel: Optional[str] = None) -> dict:
    """Add balance and data. 409 if the line is not activated or suspended."""
    try:
        amount = float(amount_sar)
    except (TypeError, ValueError):
        raise InvalidAmount("amount_sar must be a number")
    if not (0 < amount <= config.TOPUP_MAX_SAR):
        raise InvalidAmount(f"amount_sar must be more than 0 and at most {config.TOPUP_MAX_SAR}")
    line = store.get_line(msisdn)
    if line["status"] in ("not_activated", "suspended"):
        raise InvalidLineState(f"Line {msisdn} is {line['status']}; top-up is not possible")
    balance = round(line["balance_sar"] + amount, 2)
    data = line["data_mb_left"] + int(round(amount * config.MB_PER_SAR))
    updated = store.update_line(msisdn, event_type="topup", source=source, channel=channel,
                                balance_sar=balance, data_mb_left=data, status=_status_for_balance(balance))
    store.metric_inc("topups")
    _close_offers_after_topup(msisdn)
    return operator_view(updated)


def _close_offers_after_topup(msisdn: str) -> None:
    """Money just moved by some route: an older offer for this line must not charge a second time."""
    store.pop_offer(msisdn)                       # the agent's chat offer
    with store._lock:
        for offer in store.topup_offers().values():
            if offer["msisdn"] == msisdn and offer["status"] == "pending":
                offer["status"] = "replaced"


def activate(msisdn: str, *, source: str = "operator", channel: Optional[str] = None) -> dict:
    """The operator finishes registration: not_activated -> active with a starter balance.

    Already active or low balance: returned unchanged (idempotent, G10). Suspended: 409.
    Identity checks and biometrics happen at the operator, never in Hayyak.
    """
    line = store.get_line(msisdn)
    if line["status"] == "suspended":
        raise InvalidLineState(f"Line {msisdn} is suspended; a staff member must handle it")
    if line["status"] != "not_activated":
        return operator_view(line)
    updated = store.update_line(msisdn, event_type="activate", source=source, channel=channel,
                                status="active", balance_sar=float(config.STARTER_BALANCE_SAR),
                                data_mb_left=config.STARTER_DATA_MB)
    return operator_view(updated)


def set_balance_zero(msisdn: str, *, source: str = "demo") -> dict:
    """Demo event balance_zero: balance 0, data 0, status low_balance."""
    line = store.get_line(msisdn)
    if line["status"] in ("not_activated", "suspended"):
        raise InvalidLineState(f"Line {msisdn} is {line['status']}; balance_zero needs an active line")
    updated = store.update_line(msisdn, event_type="balance_zero", source=source,
                                balance_sar=0.0, data_mb_left=0, status="low_balance")
    return operator_view(updated)


balance_zero = set_balance_zero   # the judging build's name


def suspend(msisdn: str, *, source: str = "demo") -> dict:
    line = store.get_line(msisdn)
    if line["status"] == "suspended":
        return operator_view(line)
    updated = store.update_line(msisdn, event_type="suspend", source=source, status="suspended")
    return operator_view(updated)


def resume(msisdn: str, *, source: str = "demo") -> dict:
    """Undo a suspension: back to active or low_balance, depending on the balance."""
    line = store.get_line(msisdn)
    if line["status"] != "suspended":
        return operator_view(line)
    updated = store.update_line(msisdn, event_type="resume", source=source,
                                status=_status_for_balance(line["balance_sar"]))
    return operator_view(updated)


def bulk_order(group_id: str, count: int, plan: str) -> dict:
    """Stretch: records nothing, returns a fictional order id."""
    if count < 1 or count > 1000:
        raise InvalidAmount("count must be between 1 and 1000")
    return {"order_id": f"ORD-{uuid.uuid4().hex[:8].upper()}", "status": "received",
            "group_id": group_id, "count": count, "plan": plan}


def plans() -> list:
    return [dict(p) for p in PLANS]


# --- Top-up offers: the agent offers, the visitor confirms (report pages 6 and 9) -------------
# The agent never calls topup() itself. It creates a pending offer; the money moves only when the
# visitor confirms (the app's button, or a chat "yes" that the agent detects with code rules,
# never with the LLM). Confirming twice can't charge twice.

# Offers live in the bound demo session (store.topup_offers()), so a reset or a new judge starts clean.
_offers_lock = store._lock


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(t: datetime) -> str:
    return t.isoformat(timespec="milliseconds")


def _expire_if_due(offer: dict) -> None:
    if offer["status"] == "pending" and _now() >= datetime.fromisoformat(offer["expires_at"]):
        offer["status"] = "expired"


def create_offer(msisdn: str, amount_sar: float, *, source: str = "agent",
                 channel: Optional[str] = None) -> dict:
    """Pending top-up for a line. One open offer per line: a new one replaces the old one."""
    try:
        amount = round(float(amount_sar), 2)
    except (TypeError, ValueError):
        raise InvalidAmount("amount_sar must be a number")
    if not (0 < amount <= config.TOPUP_MAX_SAR):
        raise InvalidAmount(f"amount_sar must be more than 0 and at most {config.TOPUP_MAX_SAR}")
    line = store.get_line(msisdn)   # 404 if unknown
    if line["status"] in ("not_activated", "suspended"):
        raise InvalidLineState(f"Line {msisdn} is {line['status']}; a top-up can't be offered")
    now = _now()
    offer = {
        "offer_id": f"OF-{uuid.uuid4().hex[:8].upper()}", "msisdn": msisdn, "amount_sar": amount,
        "status": "pending", "source": source, "channel": channel,
        "created_at": _iso(now), "expires_at": _iso(now + timedelta(minutes=config.OFFER_TTL_MINUTES)),
        "confirmed_at": None,
    }
    with _offers_lock:
        _offers = store.topup_offers()
        for old in _offers.values():
            if old["msisdn"] == msisdn and old["status"] == "pending":
                old["status"] = "replaced"
        _offers[offer["offer_id"]] = offer
        return dict(offer)


def _get_offer(offer_id: str) -> dict:
    offer = store.topup_offers().get(offer_id)
    if offer is None:
        raise OfferNotFound(offer_id)
    _expire_if_due(offer)
    return offer


def confirm_offer(offer_id: str, *, channel: Optional[str] = None) -> dict:
    """The visitor said yes: run the top-up once. A repeat confirm returns the same result."""
    with _offers_lock:   # a double tap can't run two top-ups
        offer = _get_offer(offer_id)
        if offer["status"] == "done":
            return {"offer": dict(offer), "line": operator_view(store.get_line(offer["msisdn"]))}
        if offer["status"] != "pending":
            raise OfferClosed(f"Offer {offer_id} is {offer['status']}")
        line = topup(offer["msisdn"], offer["amount_sar"], source=offer["source"],
                     channel=channel or offer["channel"])   # 409 if the line can't be topped up now
        offer["status"] = "done"
        offer["confirmed_at"] = _iso(_now())
        return {"offer": dict(offer), "line": line}


def decline_offer(offer_id: str) -> dict:
    with _offers_lock:
        offer = _get_offer(offer_id)
        if offer["status"] == "done":
            raise OfferClosed(f"Offer {offer_id} is already done")
        if offer["status"] == "pending":
            offer["status"] = "declined"
        return dict(offer)


def list_offers(msisdn: str, status: Optional[str] = None) -> list:
    store.get_line(msisdn)   # 404 if unknown
    with _offers_lock:
        found = []
        for offer in store.topup_offers().values():
            _expire_if_due(offer)
            if offer["msisdn"] == msisdn and (status is None or offer["status"] == status):
                found.append(dict(offer))
    return sorted(found, key=lambda o: o["created_at"], reverse=True)

