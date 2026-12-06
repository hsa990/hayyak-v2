"""Operator simulator: the ONLY module allowed to change a line (architecture rule 2).

Khalid's agent and the host API call these functions; the routers only translate HTTP.
In production this is replaced by a client for the partner operator's B2B API.
"""
from __future__ import annotations

import uuid
from typing import Optional

from .. import config, store
from ..store import LineNotFound  # re-exported for callers

__all__ = [
    "LineNotFound", "InvalidLineState", "InvalidAmount", "get_line", "topup", "activate",
    "set_balance_zero", "suspend", "bulk_order", "plans",
]


class InvalidLineState(Exception):
    """The line is in a state that doesn't allow this action (HTTP 409)."""


class InvalidAmount(ValueError):
    """Top-up amount outside 0-TOPUP_MAX_SAR (HTTP 422)."""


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


def _status_for_balance(balance: float) -> str:
    return "low_balance" if balance < config.LOW_BALANCE_SAR else "active"


def get_line(msisdn: str) -> dict:
    return operator_view(store.get_line(msisdn))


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
    return operator_view(updated)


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


def suspend(msisdn: str, *, source: str = "demo") -> dict:
    line = store.get_line(msisdn)
    if line["status"] == "suspended":
        return operator_view(line)
    updated = store.update_line(msisdn, event_type="suspend", source=source, status="suspended")
    return operator_view(updated)


def bulk_order(group_id: str, count: int, plan: str) -> dict:
    """Stretch: records nothing, returns a fictional order id."""
    if count < 1 or count > 1000:
        raise InvalidAmount("count must be between 1 and 1000")
    return {"order_id": f"ORD-{uuid.uuid4().hex[:8].upper()}", "status": "received",
            "group_id": group_id, "count": count, "plan": plan}


def plans() -> list:
    return [dict(p) for p in PLANS]
