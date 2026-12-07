"""Demo controls (contract section 4, spec in 06-Demo/README.md B). Presenter panel: Khalid.

Every event goes through the operator simulator, never the store directly (D7). After an event,
Khalid's agent may write to the visitor first (proactive message), if the real agent is mounted.
Everything acts on the caller's own demo session only.
"""
import importlib
import logging
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from .. import store
from ..errors import OperatorError
from ..operator_mock import service as operator

log = logging.getLogger("hayyak.demo")
router = APIRouter(prefix="/demo", tags=["demo"])


class EventBody(BaseModel):
    msisdn: str
    type: Literal["balance_zero", "activate", "arrive", "suspend", "resume"]


def _agent(name: str):
    """A module of the mounted 04-Agent, or None when the stub runs (the demo still works)."""
    try:
        return importlib.import_module(f"agent.{name}")
    except Exception:  # no agent, or a broken one: never block a demo event
        return None


def _proactive(msisdn: str, kind: str) -> None:
    engine = _agent("engine")
    if engine is None or not hasattr(engine, "proactive"):
        return
    try:
        engine.proactive(msisdn, kind)
    except Exception:
        log.exception("Proactive message %s for %s failed", kind, msisdn)


@router.post("/sessions")
def new_session():
    """A fresh, isolated copy of the fictional story for one judge (no account, no personal data)."""
    return {"session": store.new_session(), "ttl_seconds": store.SESSION_TTL}


@router.post("/reset")
def reset():
    """Reload the seed in the caller's session and run the reset hooks. Other sessions are untouched."""
    store.reset()
    if store.current_session() == store.MAIN:
        guard = _agent("guard")
        if guard is not None and hasattr(guard, "reset"):
            guard.reset()
    return {"ok": True, "lines": len(store.all_lines()), "epoch": store.epoch()}


@router.post("/events")
def trigger(body: EventBody):
    msisdn = body.msisdn
    try:
        before = operator.get_line(msisdn)
        if body.type == "balance_zero":
            line = operator.set_balance_zero(msisdn, source="demo")
            _proactive(msisdn, "low_balance_proactive")
        elif body.type in ("activate", "arrive"):
            line = operator.activate(msisdn, source="demo")
            _proactive(msisdn, "arrival_welcome" if before.get("prearrival") else "activated_ok")
        elif body.type == "suspend":
            line = operator.suspend(msisdn, source="demo")
        else:
            line = operator.resume(msisdn, source="demo")
    except OperatorError as exc:
        if exc.code != 404:
            store.log_event(msisdn, body.type, exc.message, ok=False, source="demo")
        raise
    recent = store.events()
    event = recent[0] if recent and recent[0]["msisdn"] == msisdn else None
    return {"ok": True, "line": line, "event": event}


@router.get("/events")
def recent_events():
    """Last 50 events, newest first: {at, ts, msisdn, type, source, channel, before, after, detail, ok}."""
    return store.events()
