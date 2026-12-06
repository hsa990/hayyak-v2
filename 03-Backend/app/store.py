"""The one in-memory store. Loaded from 06-Demo/data/seed_lines.json (fallback: app/fallback_seed.py).

Only the operator simulator (app/operator_mock/service.py) may call update_line().
Everything returned is a copy, so callers can't change the store by accident.
"""
from __future__ import annotations

import copy
import json
import logging
import threading
from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Callable, Optional

from . import config
from .fallback_seed import build_seed

log = logging.getLogger("hayyak.store")

_lock = threading.RLock()
_group: dict = {}
_lines: dict = {}          # msisdn -> line dict, in seed order
_events: deque = deque(maxlen=config.EVENTS_KEEP)
_reset_hooks: list = []
seed_source = "none"
_rev = 0                   # increases on every change; breaks timestamp ties

COUNTRY_BY_NATIONALITY = {
    "indonesia": "ID", "pakistan": "PK", "india": "IN", "bangladesh": "BD",
    "egypt": "EG", "turkey": "TR", "nigeria": "NG", "malaysia": "MY",
}


class LineNotFound(Exception):
    pass


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


def _load_seed() -> dict:
    global seed_source
    if config.SEED_PATH.exists():
        with open(config.SEED_PATH, encoding="utf-8") as f:
            data = json.load(f)
        seed_source = "06-Demo/data/seed_lines.json"
    else:
        data = build_seed()
        seed_source = "fallback (app/fallback_seed.py)"
        log.warning("Seed file %s not found, using the fallback seed", config.SEED_PATH)
    return data


def _normalise(raw: dict, index: int, loaded_at: datetime) -> dict:
    line = dict(raw)
    line["msisdn"] = str(line["msisdn"])                     # D3: always a string
    line.setdefault("id", f"L{index + 1:03d}")              # stable row id (masked numbers can repeat)
    nat = str(line.get("nationality", ""))
    line.setdefault("country", COUNTRY_BY_NATIONALITY.get(nat.lower(), nat[:2].upper() if len(nat) == 2 else ""))
    line.setdefault("group_id", config.GROUP_ID)
    line.setdefault("consent", True)
    line.setdefault("plan", "")
    line.setdefault("device_model", "")
    line.setdefault("device_locked", False)
    line["balance_sar"] = round(float(line.get("balance_sar", 0)), 2)   # D4
    line["data_mb_left"] = int(line.get("data_mb_left", 0))
    hours = float(line.pop("hours_since_seen", 0) or 0)
    line.setdefault("last_seen_at", (loaded_at - timedelta(hours=hours)).isoformat(timespec="milliseconds"))
    line["updated_at"] = loaded_at.isoformat(timespec="milliseconds")
    line["rev"] = 0
    return line


def _check(lines: list) -> None:
    """Warn (don't crash) if the seed breaks the rules in 06-Demo/README.md."""
    allowed = {"active", "low_balance", "not_activated", "suspended"}
    seen = set()
    for line in lines:
        if line["msisdn"] in seen:
            log.warning("Duplicate msisdn in seed: %s", line["msisdn"])
        seen.add(line["msisdn"])
        if line.get("status") not in allowed:
            log.warning("Unknown status %r for %s", line.get("status"), line["msisdn"])
    if len(lines) != 200:
        log.warning("Seed has %d lines, expected 200", len(lines))


def reset() -> None:
    """Reload the seed, clear events, then run every registered reset hook (D9)."""
    global _group
    data = _load_seed()
    loaded_at = datetime.now(timezone.utc)
    lines = [_normalise(raw, i, loaded_at) for i, raw in enumerate(data.get("lines", []))]
    _check(lines)
    with _lock:
        _group = dict(data.get("group") or {"id": config.GROUP_ID, "name": "", "name_en": ""})
        _lines.clear()
        for line in lines:
            _lines[line["msisdn"]] = line
        _events.clear()
    for hook in list(_reset_hooks):
        try:
            hook()
        except Exception:  # one broken hook must not stop the reset
            log.exception("Reset hook %r failed", hook)


def register_reset_hook(fn: Callable[[], None]) -> None:
    """The agent registers its 'clear chat sessions' function here; /demo/reset calls it."""
    if fn not in _reset_hooks:
        _reset_hooks.append(fn)


def group() -> dict:
    with _lock:
        return dict(_group)


def all_lines() -> list:
    with _lock:
        return [copy.deepcopy(line) for line in _lines.values()]


def get_line(msisdn: str) -> dict:
    with _lock:
        line = _lines.get(str(msisdn))
        if line is None:
            raise LineNotFound(msisdn)
        return copy.deepcopy(line)


def update_line(msisdn: str, *, event_type: str, source: str, channel: Optional[str] = None,
                **changes) -> dict:
    """Apply changes, stamp updated_at and log one event. Only the operator simulator calls this."""
    global _rev
    with _lock:
        line = _lines.get(str(msisdn))
        if line is None:
            raise LineNotFound(msisdn)
        _rev += 1
        line["rev"] = _rev
        watched = ("status", "balance_sar", "data_mb_left")
        before = {k: line.get(k) for k in watched}
        line.update(changes)
        stamp = now_iso()
        line["updated_at"] = stamp
        after = {k: line.get(k) for k in watched}
        _events.appendleft({
            "at": stamp, "msisdn": line["msisdn"], "type": event_type,
            "source": source, "channel": channel, "before": before, "after": after,
        })
        return copy.deepcopy(line)


def events() -> list:
    """Newest first, at most EVENTS_KEEP. Doubles as the audit log (report page 7)."""
    with _lock:
        return [copy.deepcopy(e) for e in _events]
