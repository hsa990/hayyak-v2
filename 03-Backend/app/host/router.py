from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

from . import service

router = APIRouter(prefix="/host", tags=["host"])


class TopupBody(BaseModel):
    amount_sar: float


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
def topup(msisdn: str, body: TopupBody):
    return service.host_topup(msisdn, body.amount_sar)
