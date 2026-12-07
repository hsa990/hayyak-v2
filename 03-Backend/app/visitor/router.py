"""Visitor-owned settings (ported from #27). Today: sharing line status with the host group.

The visitor can stop sharing at any time; the host API then hides balance and usage and refuses
top-ups (403). Every change is logged as a `consent:visitor` event for the audit trail.
"""
from fastapi import APIRouter
from pydantic import BaseModel

from .. import store

router = APIRouter(prefix="/visitor", tags=["visitor"])


class ConsentBody(BaseModel):
    consent: bool


@router.post("/lines/{msisdn}/consent")
def set_consent(msisdn: str, body: ConsentBody):
    line = store.set_consent(msisdn, body.consent, source="visitor")   # 404 if unknown
    return {"msisdn": line["msisdn"], "consent": line["consent"], "updated_at": line["updated_at"]}
