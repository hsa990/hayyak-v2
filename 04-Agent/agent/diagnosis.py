"""Diagnosis tree — decided ONLY from the line's real status (operator simulator) + intent + session memory.

The AI never decides a diagnosis on its own and never invents prices or numbers.
"""
LOW_BALANCE = 5
OFFER_SAR = 20

DIAGNOSES = ["greeting", "registration_pending", "prearrival_ready", "activated_ok", "balance_offer", "balance_ok",
             "topup_done", "topup_failed", "apn", "suspended", "plan", "declined", "thanks", "unknown", "human",
             "package_check", "about", "general", "guard", "rate_limited",
             "esim_check", "esim_supported", "esim_unsupported", "escalated", "billing_handoff", "sharing_stopped"]
TOPUP_AMOUNTS = (20, 30, 50)

PROBLEM = {"sim_not_working", "no_internet", "balance", "package_issue", "esim", "other"}
# Troubleshooting answers. After two of them the visitor still has the problem, so a person takes over (report §5).
TRIES = {"apn", "package_check", "esim_supported", "unknown"}
MAX_TRIES = 2


def decide(intent, line, mem, offer=None):
    """Return (diagnosis, actions, handoff). `offer` = pending top-up amount for this line, if any."""
    d, actions, handoff = _decide(intent, line, mem, offer)
    if d in TRIES and mem.get("tries", 0) >= MAX_TRIES:
        return "escalated", [{"type": "handoff"}], True
    return d, actions, handoff


def _decide(intent, line, mem, offer):
    status, bal = line["status"], line["balance_sar"]

    if intent == "human":
        return "human", [{"type": "handoff"}], True
    if intent == "billing":
        return "billing_handoff", [{"type": "handoff"}], True
    if intent == "stop_sharing":
        return "sharing_stopped", [{"type": "consent_off"}], False
    if offer and intent == "yes":
        return "topup_done", [{"type": "topup", "amount_sar": offer}], False
    if offer and intent == "no":
        return "declined", [], False
    if intent == "done":
        intent = "yes"     # from here on, "done" follows the old "yes" path; it can't confirm an offer (handled above)
    if intent == "about":
        return "about", [], False
    if intent == "general":
        return "general", [], False

    LINE_PROBLEM = PROBLEM - {"other"}
    if status == "suspended" and intent in LINE_PROBLEM | {"yes", "plan"}:
        return "suspended", [{"type": "handoff"}], True

    if status == "not_activated":
        if line.get("prearrival"):
            return "prearrival_ready", [], False
        if intent in LINE_PROBLEM | {"yes", "plan"}:
            return "registration_pending", [{"type": "nearest_outlet"}], False

    if mem.get("last_diagnosis") in ("registration_pending", "prearrival_ready") and status in ("active", "low_balance") \
            and intent in PROBLEM | {"yes", "greeting"}:
        return "activated_ok", [], False

    # eSIM tree: 1) does the phone support eSIM (EID on *#06#)? 2) yes: carrier lock + one-time QR; no: physical SIM
    if mem.get("last_diagnosis") == "esim_check" and intent in ("yes", "no"):
        if intent == "yes":
            return "esim_supported", [{"type": "settings_steps"}], False
        return "esim_unsupported", [{"type": "nearest_outlet"}], False
    if intent == "esim" and status in ("active", "low_balance"):
        return "esim_check", [{"type": "esim_check"}], False

    if intent == "greeting":
        return "greeting", [], False
    if intent == "thanks":
        return "thanks", [], False
    if intent == "plan":
        return "plan", [], False

    if status in ("active", "low_balance") and bal < LOW_BALANCE and intent in LINE_PROBLEM | {"yes"}:
        return "balance_offer", [{"type": "offer_topup", "amount_sar": OFFER_SAR}], False
    if intent == "package_issue" and status == "active":
        return "package_check", [{"type": "settings_steps"}], False
    if intent == "balance" or (intent == "yes" and status == "active"):
        return "balance_ok", [], False
    if intent in ("no_internet", "sim_not_working") and status == "active":
        return "apn", [{"type": "settings_steps"}], False
    if intent == "other":
        return "about", [], False          # a general question: introduce Hayyak instead of guessing a fault
    return "unknown", [], False


# ---------- Arabic handoff summary for the human agent ----------
COUNTRY_AR = {"ID": "إندونيسيا", "PK": "باكستان", "IN": "الهند", "BD": "بنغلاديش", "EG": "مصر", "TR": "تركيا"}
STATUS_AR = {"active": "يعمل", "low_balance": "رصيد منخفض", "not_activated": "غير مفعّل", "suspended": "موقوف"}
ISSUE_AR = {"esim": "شريحة eSIM لا تعمل", "billing": "اعتراض على مبلغ أو طلب استرداد", "sim_not_working": "الشريحة لا تعمل", "no_internet": "انقطاع الإنترنت", "package_issue": "دفع باقة ولم تعمل",
            "balance": "استفسار عن الرصيد أو الشحن", "plan": "استفسار عن الباقة", "human": "طلب التحدث مع موظف",
            "other": "استفسار عام عن الخط"}
NEEDED_AR = {"escalated": "جرّب الزائر خطوات الحل مرتين ولم تنجح. يلزم تشخيص بشري للخط والجهاز ثم التواصل معه.",
             "billing_handoff": "مراجعة المبلغ المعترض عليه في نظام الفوترة لدى المشغل والرد على الزائر. حيّاك لا يعدّل المبالغ ولا يسترد.", "suspended": "مراجعة سبب إيقاف الخط من نظام المشغل وإعادة تفعيله إن أمكن، ثم التواصل مع الزائر.",
             "human": "التواصل مع الزائر ومتابعة طلبه.",
             "topup_failed": "إتمام عملية الشحن يدوياً والتواصل مع الزائر."}


def handoff_summary(line, language_name_ar, intent, diagnosis, visitor_text_ar=None):
    name = line.get("visitor_name_ar") or line.get("visitor_name")
    issue = visitor_text_ar or ISSUE_AR.get(intent, ISSUE_AR["other"])
    return (f"الزائر: {name} ({COUNTRY_AR.get(line.get('nationality'), line.get('nationality'))}، "
            f"العمر {line.get('age', '—')})، لغته: {language_name_ar}.\n"
            f"المشكلة: {issue}.\n"
            f"حالة الخط من نظام المشغل: {STATUS_AR.get(line['status'], line['status'])}، "
            f"الرصيد {line['balance_sar']} ريال، الباقة: {line.get('plan', '—')}.\n"
            f"ما فعله حيّاك: تحقق من حالة الخط، وأبلغ الزائر بلغته أن موظفاً سيتواصل قريباً.\n"
            f"المطلوب: {NEEDED_AR.get(diagnosis, NEEDED_AR['human'])}")
