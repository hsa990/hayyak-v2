from typing import Optional

from fastapi import APIRouter, Header
from pydantic import BaseModel

from .. import store
from . import service

router = APIRouter(prefix="/host", tags=["host"])


class TopupBody(BaseModel):
    amount_sar: float = 30


@router.get("/groups/{group_id}/summary")
def summary(group_id: str):
    return service.summary(group_id)


@router.get("/groups/{group_id}/lines")
def lines(group_id: str, status: Optional[str] = None, q: Optional[str] = None):
    return service.lines(group_id, status=status, q=q)


@router.get("/groups/{group_id}/alerts")
def alerts(group_id: str):
    return service.alerts(group_id)


@router.post("/lines/{msisdn}/topup")
def topup(msisdn: str, body: TopupBody, idempotency_key: Optional[str] = Header(None)):
    """Returns the updated host row. 403 without the visitor's consent."""
    return service.host_topup(msisdn, body.amount_sar, idempotency_key)


@router.get("/tickets")
def tickets():
    """Hand-off tickets for customer-service staff, each with an Arabic summary. Newest first."""
    return store.tickets()


@router.get("/activity")
def activity():
    """Live feed: every visitor message and every proactive message, newest first."""
    return store.activity()
