"""Operator value panel: what Hayyak saved the operator in this demo session (ported from #27).

Cost per human contact: 15 SAR (conservative Saudi estimate: ~37 SAR/hour agent wage x 2 full cost
/ 5 calls an hour; Gartner puts live contacts at 30-50 SAR). Hayyak fee: 3 SAR per visitor line.
"""
from fastapi import APIRouter

from .. import store

router = APIRouter(prefix="/value", tags=["operator value"])

COST_PER_CONTACT_SAR = 15
FEE_PER_LINE_SAR = 3


@router.get("/summary")
def summary():
    m = store.metrics()
    avoided = m["resolved"] + m["proactive"]   # solved without a human + problems caught before a call
    return {
        "conversations": m["conversations"], "resolved_by_hayyak": m["resolved"], "handoffs": m["handoffs"],
        "proactive_messages": m["proactive"], "topups": m["topups"], "llm_calls": m["llm_calls"],
        "blocked": m["blocked"], "contacts_avoided": avoided, "saved_sar": avoided * COST_PER_CONTACT_SAR,
        "cost_per_contact_sar": COST_PER_CONTACT_SAR, "fee_per_line_sar": FEE_PER_LINE_SAR,
        "break_even": "1 contact avoided per 5 visitors",
    }
