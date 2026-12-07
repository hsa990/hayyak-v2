"""Host dashboard logic (contract section 2). Reads the store, changes lines only through the simulator.

Privacy (must have): a line without consent shows as `no_consent`, with a masked number and no
balance, usage or last-seen time. It never appears in alerts.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from .. import config, store
from ..errors import GroupNotFound, NoConsent  # noqa: F401  (re-exported for main.py and tests)
from ..operator_mock import service as operator


SORT_ORDER = {"not_activated": 0, "suspended": 1, "low_balance": 2, "no_consent": 3, "active": 4}

# Wording from the judging build (#27), which the provider workspace shows as is.
MESSAGES_AR = {
    "not_activated": "خط {name} غير مفعّل بعد. أرسل حيّاك خطوات التسجيل بلغة الزائر.",
    "prearrival": "خط {name} مُجهّز قبل الوصول، ويُفعّل تلقائياً عند الهبوط.",
    "low_balance": "رصيد {name} منخفض ({balance} ريال). اشحن الآن قبل أن ينقطع.",
    "suspended": "خط {name} موقوف من نظام المشغل. يحوّل حيّاك الحالة إلى موظف خدمة العملاء بملخص عربي.",
    "phone_off": "جوال {name} مطفأ منذ أكثر من {hours} ساعات.",
}


def _check_group(group_id: str) -> dict:
    g = store.group()
    if group_id != g.get("id", config.GROUP_ID):
        raise GroupNotFound(group_id)
    return g


def mask_msisdn(msisdn: str) -> str:
    """0590000007 -> 0590••••07"""
    return msisdn[:4] + "••••" + msisdn[-2:] if len(msisdn) > 6 else "••••"


def phone_off_level(line: dict, now: Optional[datetime] = None) -> Optional[str]:
    """Report page 8: under 3 h None, 3-6 h 'note', over 6 h 'alert'."""
    try:
        seen = datetime.fromisoformat(line["last_seen_at"])
    except (KeyError, TypeError, ValueError):
        return None
    hours = ((now or datetime.now(timezone.utc)) - seen).total_seconds() / 3600
    if hours > config.PHONE_OFF_ALERT_HOURS:
        return "alert"
    if hours >= config.PHONE_OFF_NOTE_HOURS:
        return "note"
    return None


def host_view(line: dict) -> dict:
    """One row of GET /host/groups/{id}/lines. Matches 05-Frontend/src/shared/types.ts HostLine, plus extras."""
    base = {
        "id": line["id"],
        "visitor_name": line.get("visitor_name", ""),
        "visitor_name_ar": line.get("visitor_name_ar", ""),
        "prearrival": bool(line.get("prearrival", False)),
        "country": line.get("country", ""),
        "nationality": line.get("nationality", ""),
        "language": line.get("language", ""),
        "plan": line.get("plan", ""),
        "updated_at": line["updated_at"],
    }
    if not line.get("consent", True):
        base.update({"msisdn": mask_msisdn(line["msisdn"]), "status": "no_consent", "consent": False,
                     "balance_sar": None, "data_mb_left": None, "last_seen_at": None, "phone_off": None})
        return base
    base.update({"msisdn": line["msisdn"], "status": line["status"], "consent": True,
                 "balance_sar": line["balance_sar"], "data_mb_left": line["data_mb_left"],
                 "last_seen_at": line.get("last_seen_at"), "phone_off": phone_off_level(line)})
    return base


def summary(group_id: str) -> dict:
    g = _check_group(group_id)
    counts = {k: 0 for k in ("active", "low_balance", "not_activated", "suspended", "no_consent")}
    phone_off = 0
    lines = store.all_lines()
    for line in lines:
        view = host_view(line)
        counts[view["status"]] = counts.get(view["status"], 0) + 1
        if view["phone_off"] == "alert":
            phone_off += 1
    # `group` is the whole group object (id, name, name_en, supervisor, city), as the frontend reads it.
    return {"group": g, "group_name": g.get("name", ""), "group_name_en": g.get("name_en", ""),
            "total": len(lines), "counts": counts, "phone_off_6h": phone_off}


def lines(group_id: str, status: Optional[str] = None, q: Optional[str] = None) -> list:
    _check_group(group_id)
    rows = [host_view(line) for line in store.all_lines()]
    if status:
        rows = [r for r in rows if r["status"] == status]
    if q:
        needle = q.strip().lower()
        # no-consent rows match by name only, so a search can't reveal a masked number
        rows = [r for r in rows if needle in r["visitor_name"].lower() or (needle and needle in r["visitor_name_ar"])
                or (r["consent"] and needle in r["msisdn"])]
    rows.sort(key=lambda r: SORT_ORDER.get(r["status"], 9))   # stable: seed order inside each status
    return rows


def alerts(group_id: str) -> list:
    """Lines needing action, newest first, Arabic message. Consented lines only (G9)."""
    _check_group(group_id)
    out = []
    for line in store.all_lines():
        if not line.get("consent", True):
            continue
        status = line["status"]
        name = line.get("visitor_name_ar") or line.get("visitor_name", "")
        common = {"msisdn": line["msisdn"], "visitor_name": line.get("visitor_name", ""),
                  "visitor_name_ar": line.get("visitor_name_ar", ""), "nationality": line.get("nationality", ""),
                  "prearrival": bool(line.get("prearrival", False)), "status": status,
                  "balance_sar": line["balance_sar"]}
        if status in ("not_activated", "low_balance", "suspended"):
            key = "prearrival" if status == "not_activated" and common["prearrival"] else status
            msg = MESSAGES_AR[key].format(name=name, balance=f"{line['balance_sar']:g}")
            out.append(dict(common, id=f"{line['id']}-{status}", kind=status, message_ar=msg,
                            updated_at=line["updated_at"], _rev=line.get("rev", 0)))
        if phone_off_level(line) == "alert":
            msg = MESSAGES_AR["phone_off"].format(name=name, hours=config.PHONE_OFF_ALERT_HOURS)
            out.append(dict(common, id=f"{line['id']}-phone_off", kind="phone_off", message_ar=msg,
                            updated_at=line.get("last_seen_at") or line["updated_at"], _rev=0))
    out.sort(key=lambda a: (a["updated_at"], a["_rev"]), reverse=True)
    for a in out:
        del a["_rev"]
    return out


def host_topup(msisdn: str, amount_sar: float, idempotency_key: Optional[str] = None) -> dict:
    """The host approves a top-up (the host is the one confirming). Returns the host row.

    Same Idempotency-Key again: the first result comes back and nothing is charged.
    """
    key = f"host:{msisdn}:{idempotency_key}" if idempotency_key else None
    done = store.idempotent(key)
    if done:
        return done
    line = store.get_line(msisdn)
    if not line.get("consent", True):
        raise NoConsent(msisdn)
    operator.topup(msisdn, amount_sar, source="host")
    out = host_view(store.get_line(msisdn))
    store.remember(key, out)
    return out
