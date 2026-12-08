"""Level 3: intelligent tickets for calls the AI and the human agent could not close on the spot.

One ticket per unresolved case (the hand-off id is the shared case reference), a status lifecycle,
priority from configurable operator rules, and follow-up messages in the customer's confirmed language.
Follow-ups are recorded here as *simulated* SMS: no SMS/WhatsApp gateway exists.
State lives in the bound demo session (store._state), so demo sessions stay isolated and reset clears it.
"""
from datetime import datetime, timezone
from itertools import count
from typing import Optional

from app import store
from app.errors import OperatorError
from app.operator_mock import service as op

STATUSES = ["open", "assigned", "in_progress", "awaiting_customer", "awaiting_technical", "resolved", "closed", "reopened"]
OPEN_STATUSES = {"open", "assigned", "in_progress", "awaiting_customer", "awaiting_technical", "reopened"}
TRANSITIONS = {
    "open": {"assigned", "in_progress", "awaiting_technical", "awaiting_customer", "resolved", "closed"},
    "assigned": {"in_progress", "awaiting_customer", "awaiting_technical", "resolved"},
    "in_progress": {"awaiting_customer", "awaiting_technical", "resolved"},
    "awaiting_customer": {"in_progress", "awaiting_technical", "resolved"},
    "awaiting_technical": {"in_progress", "awaiting_customer", "resolved"},
    "resolved": {"closed", "reopened"},
    "closed": {"reopened"},
    "reopened": {"assigned", "in_progress", "awaiting_customer", "awaiting_technical", "resolved"},
}
LANGS = {"ar", "en", "ur", "id", "hi"}

# Operator rules for priority and department (configurable: an operator would load its own table).
# First matching rule wins. `when` keys: intent, outage (bool), line_status, repeat (bool), reason_has (Arabic substring).
PRIORITY_RULES = [
    {"when": {"repeat": True}, "priority": "high", "department": "technical_investigation",
     "reason_ar": "اتصال متكرر: رجعت المشكلة نفسها بعد حلّ سابق من حيّاك"},
    {"when": {"line_status": "suspended"}, "priority": "high", "department": "account_services",
     "reason_ar": "الخط موقوف: الخدمة متوقفة كليًا"},
    {"when": {"intent": "internet", "outage": False}, "priority": "high", "department": "technical_investigation",
     "reason_ar": "لا خدمة بيانات ولا عطل معروف في المنطقة، والإجراءات المصرّح بها لم تحل المشكلة"},
    {"when": {"intent": "internet", "outage": True}, "priority": "medium", "department": "network_operations",
     "reason_ar": "مرتبط بعطل معروف في المنطقة؛ يُتابَع مع الإصلاح"},
    {"when": {"intent": "sim"}, "priority": "medium", "department": "sim_activation",
     "reason_ar": "الشريحة غير مفعّلة؛ تحتاج إكمال التسجيل لدى المشغّل"},
    {"when": {"intent": "balance"}, "priority": "low", "department": "billing",
     "reason_ar": "مسألة رصيد/فوترة دون انقطاع كامل"},
    {"when": {}, "priority": "normal", "department": "general_support", "reason_ar": "لا قاعدة محددة؛ أولوية عادية"},
]
DEPARTMENT_AR = {
    "technical_investigation": "التحقيق الفني", "network_operations": "عمليات الشبكة", "account_services": "خدمات الحسابات",
    "sim_activation": "تفعيل الشرائح", "billing": "الفوترة والرصيد", "general_support": "الدعم العام",
}
SLA_HOURS = {"high": 4, "medium": 24, "normal": 48, "low": 72}

# Follow-up messages in the customer's language (+ Arabic for the agent). Urdu/Indonesian not yet reviewed
# by native speakers (06-Demo/LANGUAGE_QA.md).
FOLLOW_UPS = {
    "created": {
        "ar": "حيّاك: سجّلنا بلاغك رقم {id}. لن تحتاج إلى إعادة شرح مشكلتك، وسنرسل لك التحديثات هنا.",
        "en": "HAYYAK: we've logged your case {id}. You won't need to explain it again; we'll send updates here.",
        "ur": "حیّاک: آپ کی شکایت نمبر {id} درج ہو گئی ہے۔ آپ کو دوبارہ بتانے کی ضرورت نہیں، ہم یہیں اپ ڈیٹ بھیجیں گے۔",
        "id": "HAYYAK: laporan Anda {id} sudah kami catat. Anda tidak perlu menjelaskan lagi; kabar terbaru akan kami kirim di sini.",
        "hi": "HAYYAK: आपकी शिकायत {id} दर्ज हो गई है। आपको दोबारा बताने की ज़रूरत नहीं, हम यहीं अपडेट भेजेंगे।",
    },
    "investigation": {
        "ar": "حيّاك: بدأ الفريق الفني فحص بلاغك {id}.",
        "en": "HAYYAK: our technical team has started investigating case {id}.",
        "ur": "حیّاک: تکنیکی ٹیم نے آپ کی شکایت {id} کی جانچ شروع کر دی ہے۔",
        "id": "HAYYAK: tim teknis kami mulai memeriksa laporan {id}.",
        "hi": "HAYYAK: तकनीकी टीम ने आपकी शिकायत {id} की जाँच शुरू कर दी है।",
    },
    "info_required": {
        "ar": "حيّاك: نحتاج معلومة إضافية لبلاغك {id}. سنتصل بك، أو اتصل بنا وسنكمل من حيث توقفنا.",
        "en": "HAYYAK: we need one more detail for case {id}. We'll call you, or call us and we'll pick up where we left off.",
        "ur": "حیّاک: آپ کی شکایت {id} کے لیے ہمیں ایک اور معلومات چاہیے۔ ہم آپ کو کال کریں گے، یا آپ کال کریں، ہم وہیں سے آگے بڑھیں گے۔",
        "id": "HAYYAK: kami butuh satu informasi lagi untuk laporan {id}. Kami akan menelepon Anda, atau hubungi kami dan kami lanjutkan dari sana.",
        "hi": "HAYYAK: आपकी शिकायत {id} के लिए हमें एक और जानकारी चाहिए। हम आपको कॉल करेंगे, या आप कॉल करें, हम वहीं से आगे बढ़ेंगे।",
    },
    "resolved": {
        "ar": "حيّاك: تم حل بلاغك {id} وتحققنا من خطك. هل عادت الخدمة؟ ردّ بـ«نعم» أو «لا».",
        "en": "HAYYAK: case {id} is resolved and we've checked your line. Is the service back? Reply YES or NO.",
        "ur": "حیّاک: آپ کی شکایت {id} حل ہو گئی ہے اور ہم نے آپ کی لائن چیک کر لی ہے۔ کیا سروس بحال ہو گئی؟ ہاں یا نہیں میں جواب دیں۔",
        "id": "HAYYAK: laporan {id} sudah selesai dan nomor Anda sudah kami periksa. Apakah layanan sudah normal? Balas YA atau TIDAK.",
        "hi": "HAYYAK: आपकी शिकायत {id} हल हो गई है और हमने आपकी लाइन जाँच ली है। क्या सेवा वापस आ गई? हाँ या नहीं में जवाब दें।",
    },
}
STATUS_FOLLOW_UP = {"in_progress": "investigation", "awaiting_technical": "investigation", "awaiting_customer": "info_required", "resolved": "resolved"}

_ids = count(101)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _bucket() -> dict:
    b = store._state.setdefault("cases", {"tickets": {}, "outcomes": []})
    b.setdefault("calls", [])
    return b


def _match(when: dict, facts: dict) -> bool:
    for k, v in when.items():
        if k == "reason_has":
            if v not in (facts.get("reason_ar") or ""):
                return False
        elif facts.get(k) != v:
            return False
    return True


def classify(facts: dict) -> dict:
    """Priority + department from the operator rules. facts: intent, outage, line_status, reason_ar."""
    for i, rule in enumerate(PRIORITY_RULES):
        if _match(rule["when"], facts):
            return {"priority": rule["priority"], "department": rule["department"],
                    "department_ar": DEPARTMENT_AR[rule["department"]], "priority_reason_ar": rule["reason_ar"],
                    "rule": i, "sla_hours": SLA_HOURS[rule["priority"]]}
    raise AssertionError("the catch-all rule always matches")


def _line_facts(msisdn: str) -> Optional[dict]:
    try:
        return op.get_line(msisdn)
    except OperatorError:
        return None


def proposal(body: dict) -> dict:
    """The ticket HAYYAK proposes, for the agent to review and edit before submitting (nothing is stored)."""
    lang = body.get("language") if body.get("language") in LANGS else "ar"
    line = _line_facts(body["msisdn"])
    repeat_of = body.get("repeat_of") or None
    facts = {"intent": body.get("intent"), "outage": bool(body.get("outage")), "repeat": bool(repeat_of),
             "line_status": (line or {}).get("status"), "reason_ar": body.get("unresolved_reason_ar")}
    cls = classify(facts)
    existing = find_open(body["case_ref"])
    return {
        "case_ref": body["case_ref"], "msisdn": body["msisdn"], "language": lang,
        "original_issue": body.get("original_issue", ""), "summary_ar": body.get("summary_ar", ""),
        "history": body.get("history", []), "diagnostics": body.get("diagnostics", []),
        "actions_tried": body.get("actions_tried", []), "tool_results": body.get("tool_results", []),
        "unresolved_reason_ar": body.get("unresolved_reason_ar", ""), "next_steps_ar": body.get("next_steps_ar", ""),
        "intent": body.get("intent"), "outage": bool(body.get("outage")),
        "line_at_proposal": line, **cls,
        "follow_up": {"required": True, "channel": "sms_simulated", "language": lang,
                      "first_update_within_hours": min(cls["sla_hours"], 24)},
        "duplicate_of": existing["id"] if existing else None,
        "repeat_of": repeat_of,
        "previous_call": call_by_ref(repeat_of) if repeat_of else None,
    }


def find_open(case_ref: str) -> Optional[dict]:
    for t in _bucket()["tickets"].values():
        if t["case_ref"] == case_ref and t["status"] in OPEN_STATUSES:
            return t
    return None


def _follow_up(t: dict, kind: str) -> dict:
    lang = t["language"]
    msg = {"kind": kind, "at": _now(), "channel": "sms_simulated", "language": lang,
           "text": FOLLOW_UPS[kind][lang].format(id=t["id"]), "text_ar": FOLLOW_UPS[kind]["ar"].format(id=t["id"]),
           "delivered": False, "note": "simulated: no SMS/WhatsApp gateway is connected"}
    t["messages"].append(msg)
    # The caller's phone in the demo reads the same inbox the visitor chat uses
    store.push_inbox(t["msisdn"], {"from": "hayyak", "text": msg["text"], "text_ar": msg["text_ar"],
                                   "kind": f"ticket_{kind}", "ticket_id": t["id"], "simulated": True})
    return msg


def create(body: dict, edits: Optional[dict] = None, by: str = "agent") -> tuple:
    """Create the ticket, or return the open one for the same case (duplicate prevention). -> (ticket, created)"""
    existing = find_open(body["case_ref"])
    if existing:
        return existing, False
    p = proposal(body)
    p.pop("duplicate_of", None)
    allowed = {"priority", "department", "summary_ar", "next_steps_ar", "unresolved_reason_ar"}
    for k, v in (edits or {}).items():
        if k in allowed and v:
            if k == "priority" and v not in SLA_HOURS:
                raise OperatorError(f"unknown priority {v}", 422)
            if k == "department" and v not in DEPARTMENT_AR:
                raise OperatorError(f"unknown department {v}", 422)
            p[k] = v
    p["department_ar"] = DEPARTMENT_AR[p["department"]]
    p["sla_hours"] = SLA_HOURS[p["priority"]]
    p["edited_by_agent"] = sorted(k for k in (edits or {}) if k in allowed and (edits or {})[k])
    tid = f"T-{next(_ids)}"
    now = _now()
    t = {**p, "id": tid, "status": "open", "created_at": now, "updated_at": now, "created_by": by,
         "status_history": [{"status": "open", "at": now, "by": by, "note": "created from the hand-off"}],
         "messages": [], "resolution": None}
    _bucket()["tickets"][tid] = t
    _follow_up(t, "created")
    store.log_event(t["msisdn"], "ticket_created", f"{tid} · {t['department']} · {t['priority']}", source="cases")
    return t, True


def get(tid: str) -> dict:
    t = _bucket()["tickets"].get(tid)
    if not t:
        raise OperatorError(f"ticket {tid} not found", 404)
    return t


def list_tickets(status: Optional[str] = None) -> list:
    out = list(_bucket()["tickets"].values())
    if status:
        out = [t for t in out if t["status"] == status]
    return sorted(out, key=lambda t: t["created_at"], reverse=True)


def set_status(tid: str, status: str, note: str = "", by: str = "agent") -> dict:
    t = get(tid)
    if status not in STATUSES:
        raise OperatorError(f"unknown status {status}", 422)
    if status not in TRANSITIONS[t["status"]]:
        raise OperatorError(f"cannot go from {t['status']} to {status}", 409)
    if status == "resolved":
        # Never call it resolved without re-reading the line from the operator
        line = _line_facts(t["msisdn"])
        if not line:
            raise OperatorError("cannot verify the line with the operator", 409)
        t["resolution"] = {"verified": True, "verified_at": _now(), "line": line, "note": note}
    now = _now()
    t["status"] = status
    t["updated_at"] = now
    t["status_history"].append({"status": status, "at": now, "by": by, "note": note})
    kind = STATUS_FOLLOW_UP.get(status)
    if kind:
        _follow_up(t, kind)
    store.log_event(t["msisdn"], "ticket_status", f"{tid} → {status}", source="cases")
    return t


# ---------- outcomes for the operations dashboard ----------
OUTCOMES = {"ai_verified", "agent_resolved", "transferred", "ticket_created", "abandoned"}


def record_outcome(case_ref: str, kind: str, translated: bool = False) -> dict:
    if kind not in OUTCOMES:
        raise OperatorError(f"unknown outcome {kind}", 422)
    o = {"case_ref": case_ref, "kind": kind, "translated": bool(translated), "at": _now()}
    _bucket()["outcomes"].append(o)
    return o


def metrics() -> dict:
    """Only verified resolutions count as resolved. A transfer or a ticket is never a resolution."""
    outs = _bucket()["outcomes"]
    tickets = list(_bucket()["tickets"].values())
    by = lambda k: len({o["case_ref"] for o in outs if o["kind"] == k})  # noqa: E731
    return {
        "ai_verified_resolutions": by("ai_verified"),
        "agent_resolutions_with_ai": by("agent_resolved"),
        "live_translation_calls": len({o["case_ref"] for o in outs if o["translated"]}),
        "transferred_to_agent": by("transferred"),
        "escalated_tickets": len(tickets),
        "unresolved_open_tickets": sum(1 for t in tickets if t["status"] in OPEN_STATUSES),
        "verified_ticket_resolutions": sum(1 for t in tickets if t["status"] in {"resolved", "closed"} and (t["resolution"] or {}).get("verified")),
        # AI fixes that did not hold: the same problem came back (an honest check on ai_verified_resolutions)
        "repeat_calls_after_ai_fix": len({c["case_ref"] for c in _bucket()["calls"] if c.get("repeat_of")}),
        "note": "resolutions count only when verified with the operator; transfers and tickets are not resolutions",
    }


# ---------- call log: every call HAYYAK closed, so a repeat call is recognised on the server ----------
CALL_OUTCOMES = {"ai_resolved", "handoff", "abandoned"}
REPEAT_WINDOW_HOURS = 24


def record_call(body: dict) -> dict:
    """Log one finished call: what HAYYAK understood, what it did, and the caller's spoken consents, word for word."""
    if body.get("outcome") not in CALL_OUTCOMES:
        raise OperatorError(f"unknown call outcome {body.get('outcome')}", 422)
    lang = body.get("language") if body.get("language") in LANGS else "ar"
    rec = {"case_ref": body["case_ref"], "msisdn": body["msisdn"], "language": lang, "intent": body.get("intent"),
           "outcome": body["outcome"], "steps": list(body.get("steps") or []), "consents": list(body.get("consents") or []),
           "verified": bool(body.get("verified")), "repeat_of": body.get("repeat_of") or None, "at": _now()}
    calls = _bucket()["calls"]
    calls[:] = [c for c in calls if c["case_ref"] != rec["case_ref"]] + [rec]  # one record per call (last write wins)
    store.log_event(rec["msisdn"], "call_logged", f"{rec['case_ref']} · {rec['intent']} · {rec['outcome']}", source="cases")
    return rec


def calls_for(msisdn: str) -> list:
    return sorted((c for c in _bucket()["calls"] if c["msisdn"] == msisdn), key=lambda c: c["at"], reverse=True)


def call_by_ref(case_ref: str) -> Optional[dict]:
    return next((c for c in _bucket()["calls"] if c["case_ref"] == case_ref), None)


def repeat_check(msisdn: str, intent: Optional[str] = None, window_hours: float = REPEAT_WINDOW_HOURS) -> dict:
    """Is this a repeat call? Yes when the same number had a call HAYYAK closed as resolved (and verified) within the
    window, for the same problem when an intent is given. Also returns any open ticket for that number."""
    now = datetime.now(timezone.utc)
    prev = None
    for c in calls_for(msisdn):
        age_h = (now - datetime.fromisoformat(c["at"])).total_seconds() / 3600
        if age_h > window_hours:
            break
        if c["outcome"] == "ai_resolved" and (intent is None or c["intent"] == intent):
            prev = {**c, "minutes_ago": round(age_h * 60)}
            break
    open_t = next((t for t in list_tickets() if t["msisdn"] == msisdn and t["status"] in OPEN_STATUSES), None)
    return {"msisdn": msisdn, "intent": intent, "window_hours": window_hours, "repeat": prev is not None,
            "previous": prev, "open_ticket": open_t["id"] if open_t else None}