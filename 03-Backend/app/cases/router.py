"""/cases: tickets (level 3), their lifecycle and customer follow-ups, outcome counts for the dashboard, and the
call log that recognises repeat calls."""
from typing import Any, List, Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

from . import service

router = APIRouter(prefix="/cases", tags=["cases and tickets"])


class TicketIn(BaseModel):
    case_ref: str = Field(min_length=1, max_length=64)
    msisdn: str
    language: str = "ar"
    intent: Optional[str] = None
    outage: bool = False
    original_issue: str = ""
    summary_ar: str = ""
    history: List[Any] = []
    diagnostics: List[Any] = []
    actions_tried: List[str] = []
    tool_results: List[Any] = []
    unresolved_reason_ar: str = ""
    next_steps_ar: str = ""
    repeat_of: Optional[str] = None  # case_ref of the earlier call HAYYAK closed as fixed (repeat call)


class CreateIn(TicketIn):
    edits: dict = {}   # the agent's reviewed changes: priority, department, summary_ar, next_steps_ar, unresolved_reason_ar
    by: str = "agent"


class StatusIn(BaseModel):
    status: str
    note: str = ""
    by: str = "agent"


class OutcomeIn(BaseModel):
    case_ref: str
    kind: str
    translated: bool = False


@router.post("/tickets/preview")
def preview(body: TicketIn):
    """The proposed ticket (priority, department, follow-up) for the agent to review. Stores nothing."""
    return service.proposal(body.model_dump())


@router.post("/tickets")
def create(body: CreateIn):
    data = body.model_dump()
    edits, by = data.pop("edits"), data.pop("by")
    t, created = service.create(data, edits, by)
    return {"ticket": t, "created": created, "duplicate": not created}


@router.get("/tickets")
def tickets(status: Optional[str] = None):
    return service.list_tickets(status)


@router.get("/tickets/{tid}")
def ticket(tid: str):
    return service.get(tid)


@router.post("/tickets/{tid}/status")
def status(tid: str, body: StatusIn):
    return service.set_status(tid, body.status, body.note, body.by)


@router.get("/lifecycle")
def lifecycle():
    return {"statuses": service.STATUSES, "transitions": {k: sorted(v) for k, v in service.TRANSITIONS.items()},
            "priority_rules": service.PRIORITY_RULES, "departments": service.DEPARTMENT_AR}


@router.post("/outcomes")
def outcome(body: OutcomeIn):
    return service.record_outcome(body.case_ref, body.kind, body.translated)


@router.get("/metrics")
def metrics():
    return service.metrics()


class ConsentIn(BaseModel):
    action: str                      # e.g. "network_reregister", "topup_20"
    answer: str                      # "yes" | "no"
    words: str = Field(max_length=300)  # the caller's exact words: the consent record
    language: str = "ar"
    at: Optional[str] = None


class CallIn(BaseModel):
    case_ref: str = Field(min_length=1, max_length=64)
    msisdn: str
    language: str = "ar"
    intent: Optional[str] = None
    outcome: str                     # ai_resolved | handoff | abandoned
    verified: bool = False           # ai_resolved only after re-reading the line
    repeat_of: Optional[str] = None  # case_ref of the earlier AI-closed call when this one is a repeat
    steps: List[str] = []
    consents: List[ConsentIn] = []


@router.post("/calls")
def log_call(body: CallIn):
    """Log a finished call (one record per case_ref). Feeds the repeat-call check."""
    return service.record_call(body.model_dump())


@router.get("/calls")
def calls(msisdn: str):
    return service.calls_for(msisdn)


@router.get("/calls/repeat")
def repeat(msisdn: str, intent: Optional[str] = None, window_hours: float = service.REPEAT_WINDOW_HOURS):
    """At call start: did HAYYAK close the same problem for this number recently? Then verify and go to a person."""
    return service.repeat_check(msisdn, intent, window_hours)