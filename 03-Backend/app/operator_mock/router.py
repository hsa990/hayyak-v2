from fastapi import APIRouter
from pydantic import BaseModel

from . import service

router = APIRouter(prefix="/operator", tags=["operator"])


class TopupBody(BaseModel):
    amount_sar: float


class BulkOrderBody(BaseModel):
    group_id: str
    count: int
    plan: str


@router.get("/lines/{msisdn}")
def get_line(msisdn: str):
    return service.get_line(msisdn)


@router.post("/lines/{msisdn}/topup")
def topup(msisdn: str, body: TopupBody):
    return service.topup(msisdn, body.amount_sar, source="operator")


@router.post("/lines/{msisdn}/activate")
def activate(msisdn: str):
    return service.activate(msisdn, source="operator")


@router.post("/sims/bulk-order")
def bulk_order(body: BulkOrderBody):
    return service.bulk_order(body.group_id, body.count, body.plan)


@router.get("/plans")
def plans():
    """Fictional package catalogue; the only source of prices."""
    return service.plans()
