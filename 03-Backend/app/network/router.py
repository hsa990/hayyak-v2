"""/netsim: simulated network-side diagnostics and the re-registration action (see service.py)."""
from fastapi import APIRouter
from pydantic import BaseModel

from . import service

router = APIRouter(prefix="/netsim", tags=["network (simulated)"])


class ReregisterIn(BaseModel):
    consent: bool = False  # the caller's explicit "yes", captured by the call


@router.get("/lines/{msisdn}")
def data_session(msisdn: str):
    return service.data_session(msisdn)


@router.post("/lines/{msisdn}/reregister")
def reregister(msisdn: str, body: ReregisterIn):
    return service.reregister(msisdn, body.consent)
