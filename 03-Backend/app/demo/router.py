"""Demo controls (contract section 4, spec in 06-Demo/README.md B). Presenter panel: Khalid.

Every event goes through the operator simulator, never the store directly (D7).
"""
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from .. import store
from ..operator_mock import service as operator

router = APIRouter(prefix="/demo", tags=["demo"])


class EventBody(BaseModel):
    msisdn: str
    type: Literal["balance_zero", "activate", "suspend"]


@router.post("/reset")
def reset():
    """Reload the seed and run the reset hooks (the agent's hook clears chat sessions)."""
    store.reset()
    return {"ok": True, "lines": len(store.all_lines())}


@router.post("/events")
def trigger(body: EventBody):
    if body.type == "balance_zero":
        line = operator.set_balance_zero(body.msisdn, source="demo")
    elif body.type == "activate":
        line = operator.activate(body.msisdn, source="demo")
    else:
        line = operator.suspend(body.msisdn, source="demo")
    recent = store.events()
    event = recent[0] if recent and recent[0]["msisdn"] == body.msisdn else None
    return {"ok": True, "line": line, "event": event}


@router.get("/events")
def recent_events():
    """Last 50 state changes, newest first: {at, msisdn, type, source, channel, before, after}."""
    return store.events()
