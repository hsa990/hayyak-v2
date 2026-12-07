from typing import Literal, Optional

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel

from .. import store
from . import service

router = APIRouter(prefix="/operator", tags=["operator"])

Channel = Literal["whatsapp", "sms", "app"]
OfferStatus = Literal["pending", "done", "declined", "replaced", "expired"]


class OfferBody(BaseModel):
    amount_sar: float
    source: Literal["agent", "operator"] = "agent"
    channel: Optional[Channel] = None


class ConfirmBody(BaseModel):
    channel: Optional[Channel] = None   # where the visitor said yes, if not the offer's channel


def _offer_404(offer_id: str):
    return HTTPException(status_code=404, detail=f"Unknown offer {offer_id}")


class TopupBody(BaseModel):
    amount_sar: float


class BulkOrderBody(BaseModel):
    group_id: str
    count: int
    plan: str


@router.get("/lines/{msisdn}")
def get_line(msisdn: str):
    return service.operator_view(service.get_line(msisdn))


@router.post("/lines/{msisdn}/topup")
def topup(msisdn: str, body: TopupBody, idempotency_key: Optional[str] = Header(None)):
    """Direct top-up. Send an Idempotency-Key: the same key again returns the first result and charges nothing."""
    key = f"operator:{msisdn}:{idempotency_key}" if idempotency_key else None
    done = store.idempotent(key)
    if done:
        return done
    out = service.topup(msisdn, body.amount_sar, source="operator")
    store.remember(key, out)
    return out


@router.post("/lines/{msisdn}/activate")
def activate(msisdn: str):
    return service.activate(msisdn, source="operator")


@router.post("/sims/bulk-order")
def bulk_order(body: BulkOrderBody):
    return service.bulk_order(body.group_id, body.count, body.plan)


@router.post("/lines/{msisdn}/topup-offers")
def create_offer(msisdn: str, body: OfferBody):
    """Pending top-up: nothing is charged until the visitor confirms it."""
    return service.create_offer(msisdn, body.amount_sar, source=body.source, channel=body.channel)


@router.get("/lines/{msisdn}/topup-offers")
def list_offers(msisdn: str, status: Optional[OfferStatus] = None):
    return service.list_offers(msisdn, status)


@router.post("/topup-offers/{offer_id}/confirm")
def confirm_offer(offer_id: str, body: Optional[ConfirmBody] = None):
    """The visitor said yes. Runs the top-up once; a repeat confirm returns the same result."""
    try:
        return service.confirm_offer(offer_id, channel=(body.channel if body else None))
    except service.OfferNotFound:
        raise _offer_404(offer_id)


@router.post("/topup-offers/{offer_id}/decline")
def decline_offer(offer_id: str):
    try:
        return service.decline_offer(offer_id)
    except service.OfferNotFound:
        raise _offer_404(offer_id)


@router.get("/plans")
def plans():
    """Fictional package catalogue; the only source of prices."""
    return service.plans()
