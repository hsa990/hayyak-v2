"""The one in-memory store. Loaded from 06-Demo/data/seed_lines.json (fallback: app/fallback_seed.py).

Only the operator simulator (app/operator_mock/service.py) may call update_line().
Everything returned is a copy, so callers can't change the store by accident.

Demo sessions (ported from the judging build, #27): every judge who scans the QR code gets an
isolated copy of the fictional story, so nobody disturbs anyone else. "main" is the team's
presentation session, and the only one when running locally. The middleware in main.py binds
a session to each request; every function below reads and writes the bound session.

Besides lines and events, each session keeps what Khalid's agent needs: chat memory, the shared
conversation per line, proactive inbox, hand-off tickets, the live activity feed, pending agent
offers, idempotency keys and the counters behind /value/summary.
"""
from __future__ import annotations

import contextvars
import copy
import json
import logging
import os
import secrets
import threading
import time
from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Callable, Optional

from . import config
from .errors import LineNotFound
from .fallback_seed import build_seed

log = logging.getLogger("hayyak.store")

_lock = threading.RLock()
_reset_hooks: list = []
seed_source = "none"
_rev = 0                   # increases on every change; breaks timestamp ties

COUNTRY_BY_NATIONALITY = {
    "indonesia": "ID", "pakistan": "PK", "india": "IN", "bangladesh": "BD",
    "egypt": "EG", "turkey": "TR", "nigeria": "NG", "malaysia": "MY",
}

# ---------- demo sessions ----------
MAIN = "main"
SESSION_TTL = int(os.getenv("HAYYAK_SESSION_TTL", str(6 * 3600)))   # idle seconds before a session expires
MAX_SESSIONS = int(os.getenv("HAYYAK_MAX_SESSIONS", "300"))
_current = contextvars.ContextVar("hayyak_session", default=MAIN)
_sessions: dict = {}       # session id -> {"state": {...}, "epoch": int, "seen": ts}


def _st() -> dict:
    return _sessions[_current.get()]["state"]


class _Scoped:
    """Dict-like view of the bound session's state. The agent reads `store._state["sessions"]`."""

    def __getitem__(self, k):
        return _st()[k]

    def __setitem__(self, k, v):
        _st()[k] = v

    def get(self, k, default=None):
        return _st().get(k, default)

    def setdefault(self, k, default=None):
        return _st().setdefault(k, default)


_state = _Scoped()


def _new_slot() -> dict:
    return {"state": {}, "epoch": 0, "seen": time.time()}


def _expire(now: float) -> None:
    for sid in [s for s, v in _sessions.items() if s != MAIN and now - v["seen"] > SESSION_TTL]:
        del _sessions[sid]
    while len(_sessions) > MAX_SESSIONS:          # the oldest idle session goes first, never "main"
        oldest = min((s for s in _sessions if s != MAIN), key=lambda s: _sessions[s]["seen"])
        del _sessions[oldest]


def new_session() -> str:
    """Create an isolated demo session with the fictional story. Returns its opaque id."""
    with _lock:
        sid = "s_" + secrets.token_urlsafe(18)
        _sessions[sid] = _new_slot()
    token = _current.set(sid)
    try:
        reset()
    finally:
        _current.reset(token)
    with _lock:
        _expire(time.time())
    return sid


def has_session(sid: str) -> bool:
    with _lock:
        v = _sessions.get(sid)
        if not v:
            return False
        if sid != MAIN and time.time() - v["seen"] > SESSION_TTL:
            del _sessions[sid]
            return False
        return True


def bind(sid: str):
    """Bind the current request to a session (call has_session first). Returns a token for unbind()."""
    with _lock:
        _sessions[sid]["seen"] = time.time()
    return _current.set(sid)


def unbind(token) -> None:
    _current.reset(token)


def current_session() -> str:
    return _current.get()


def session_count() -> int:
    return len(_sessions)


def epoch() -> int:
    """Bumps on every reset, so every screen (laptop, phone) knows to start a fresh chat."""
    return _sessions[_current.get()]["epoch"]


# ---------- time ----------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


def _clock() -> str:
    """Short local time for chat bubbles and feeds (the frontend reads HH:MM:SS or ISO)."""
    return datetime.now().strftime("%H:%M:%S")


# ---------- seed ----------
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
    line.setdefault("visitor_name_ar", "")
    line.setdefault("prearrival", False)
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


def _fresh_metrics() -> dict:
    return {"conversations": set(), "resolved": set(), "handoffs": 0, "proactive": 0,
            "topups": 0, "llm_calls": 0, "messages": 0, "blocked": 0}


def reset() -> None:
    """Reload the seed into the bound session, clear everything else, then run the reset hooks (D9)."""
    data = _load_seed()
    loaded_at = datetime.now(timezone.utc)
    lines = [_normalise(raw, i, loaded_at) for i, raw in enumerate(data.get("lines", []))]
    _check(lines)
    with _lock:
        slot = _sessions.setdefault(_current.get(), _new_slot())
        slot["epoch"] += 1
        state = slot["state"]
        state.clear()
        state.update({
            "group": dict(data.get("group") or {"id": config.GROUP_ID, "name": "", "name_en": ""}),
            "lines": {line["msisdn"]: line for line in lines},
            "events": deque(maxlen=config.EVENTS_KEEP),
            "sessions": {},      # agent chat memory: session_id -> dict
            "inbox": {},         # msisdn -> proactive messages
            "transcripts": {},   # msisdn -> shared conversation (phone and laptop show the same chat)
            "activity": [],      # live feed for the host and operator screens
            "offers": {},        # agent offers: msisdn -> amount, waits for the visitor's keyword yes
            "topup_offers": {},  # API offers (app button): offer_id -> offer
            "tickets": [],       # human hand-off tickets
            "idempotency": {},   # Idempotency-Key -> first result, so a retried top-up never charges twice
            "metrics": _fresh_metrics(),
        })
    for hook in list(_reset_hooks):
        try:
            hook()
        except Exception:  # one broken hook must not stop the reset
            log.exception("Reset hook %r failed", hook)


def register_reset_hook(fn: Callable[[], None]) -> None:
    """Runs after every reset, inside the session being reset."""
    if fn not in _reset_hooks:
        _reset_hooks.append(fn)


# ---------- lines ----------
def group() -> dict:
    with _lock:
        return dict(_st()["group"])


def all_lines() -> list:
    with _lock:
        return [copy.deepcopy(line) for line in _st()["lines"].values()]


def get_line(msisdn: str) -> dict:
    with _lock:
        line = _st()["lines"].get(str(msisdn))
        if line is None:
            raise LineNotFound(msisdn)
        return copy.deepcopy(line)


def _event(msisdn: str, event_type: str, *, source: str = "", channel: Optional[str] = None,
           before: Optional[dict] = None, after: Optional[dict] = None, detail: str = "", ok: bool = True) -> None:
    _st()["events"].appendleft({
        "at": now_iso(), "ts": time.time(), "msisdn": str(msisdn), "type": event_type,
        "source": source, "channel": channel, "before": before, "after": after, "detail": detail, "ok": ok,
    })


def update_line(msisdn: str, *, event_type: str, source: str, channel: Optional[str] = None,
                **changes) -> dict:
    """Apply changes, stamp updated_at and log one event. Only the operator simulator calls this."""
    global _rev
    with _lock:
        line = _st()["lines"].get(str(msisdn))
        if line is None:
            raise LineNotFound(msisdn)
        _rev += 1
        line["rev"] = _rev
        watched = ("status", "balance_sar", "data_mb_left")
        before = {k: line.get(k) for k in watched}
        line.update(changes)
        line["updated_at"] = now_iso()
        after = {k: line.get(k) for k in watched}
        detail = f"{before['status']} → {after['status']}"
        if before["balance_sar"] != after["balance_sar"]:
            detail += f" · {before['balance_sar']:g} → {after['balance_sar']:g} SAR"
        _event(line["msisdn"], event_type, source=source, channel=channel, before=before, after=after, detail=detail)
        return copy.deepcopy(line)


def log_event(msisdn: str, event_type: str, detail: str = "", ok: bool = True, source: str = "") -> None:
    """An event that changes no balance, e.g. a demo event the simulator refused (ok=False)."""
    with _lock:
        _event(msisdn, event_type, source=source, detail=detail, ok=ok)


def events() -> list:
    """Newest first, at most EVENTS_KEEP. Doubles as the audit log (report page 7)."""
    with _lock:
        return [copy.deepcopy(e) for e in _st()["events"]]


def set_consent(msisdn: str, consent: bool, source: str = "visitor") -> dict:
    """The visitor shares (or stops sharing) line status with their group. Logged for the audit trail."""
    global _rev
    with _lock:
        line = _st()["lines"].get(str(msisdn))
        if line is None:
            raise LineNotFound(msisdn)
        _rev += 1
        line["rev"] = _rev
        line["consent"] = bool(consent)
        line["updated_at"] = now_iso()
        _event(line["msisdn"], f"consent:{source}", source=source, detail="on" if consent else "off")
        return copy.deepcopy(line)


# ---------- idempotent actions ----------
def idempotent(key: Optional[str]):
    with _lock:
        return copy.deepcopy(_st()["idempotency"].get(key)) if key else None


def remember(key: Optional[str], result) -> None:
    if not key:
        return
    with _lock:
        d = _st()["idempotency"]
        d[key] = copy.deepcopy(result)
        while len(d) > 200:
            d.pop(next(iter(d)))


# ---------- agent chat memory ----------
def session(session_id: str) -> dict:
    """The agent's memory for one chat. Returned live (not a copy): the agent updates it in place."""
    with _lock:
        return _st()["sessions"].setdefault(session_id, {"history": [], "language": None,
                                                         "last_diagnosis": None, "pending_topup": None})


def clear_sessions() -> None:
    with _lock:
        for k in ("sessions", "inbox", "offers", "transcripts"):
            _st()[k].clear()


# ---------- proactive inbox (Hayyak writes to the visitor first) ----------
def push_inbox(msisdn: str, message: dict) -> dict:
    with _lock:
        box = _st()["inbox"].setdefault(msisdn, [])
        message = dict(message, id=f"{msisdn}-{len(box) + 1}-{int(time.time() * 1000)}", at=_clock())
        box.append(message)
        _st()["metrics"]["proactive"] += 1
        return copy.deepcopy(message)


def inbox(msisdn: str) -> list:
    with _lock:
        return copy.deepcopy(_st()["inbox"].get(msisdn, []))


# ---------- shared conversation per line ----------
def add_message(msisdn: str, who: str, text: str, reply=None) -> None:
    with _lock:
        conv = _st()["transcripts"].setdefault(msisdn, [])
        conv.append({"id": f"{msisdn}-{len(conv) + 1}", "who": who, "text": text, "r": reply, "at": _clock()})
        del conv[:-60]


def conversation(msisdn: str) -> list:
    with _lock:
        return copy.deepcopy(_st()["transcripts"].get(msisdn, []))


# ---------- live activity feed ----------
def log_activity(item: dict) -> None:
    with _lock:
        _st()["activity"].insert(0, dict(item, at=_clock(), ts=time.time()))
        del _st()["activity"][40:]


def activity() -> list:
    with _lock:
        return copy.deepcopy(_st()["activity"])


# ---------- the agent's pending offers (never a top-up without the visitor's yes) ----------
def set_offer(msisdn: str, amount) -> None:
    with _lock:
        _st()["offers"][msisdn] = amount


def get_offer(msisdn: str):
    with _lock:
        return _st()["offers"].get(msisdn)


def pop_offer(msisdn: str):
    with _lock:
        return _st()["offers"].pop(msisdn, None)


def topup_offers() -> dict:
    """The API offers dict of the bound session. Only the operator simulator uses it (under its lock)."""
    return _st()["topup_offers"]


# ---------- human hand-off ----------
def add_ticket(ticket: dict) -> dict:
    with _lock:
        t = _st()["tickets"]
        ticket = dict(ticket, id=f"T-{1000 + len(t) + 1}", at=_clock(), state="open")
        t.insert(0, ticket)
        _st()["metrics"]["handoffs"] += 1
        return copy.deepcopy(ticket)


def tickets() -> list:
    with _lock:
        return copy.deepcopy(_st()["tickets"])


# ---------- counters for the operator value panel ----------
def metric_conversation(session_id: str, resolved: bool = False) -> None:
    with _lock:
        m = _st()["metrics"]
        m["conversations"].add(session_id)
        m["messages"] += 1
        if resolved:
            m["resolved"].add(session_id)


def metric_inc(key: str, n: int = 1) -> None:
    with _lock:
        m = _st()["metrics"]
        m[key] = m.get(key, 0) + n


def metrics() -> dict:
    with _lock:
        return {k: (len(v) if isinstance(v, set) else v) for k, v in _st()["metrics"].items()}


_sessions[MAIN] = _new_slot()
reset()   # "main" is usable as soon as the module loads
