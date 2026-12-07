"""The agent pipeline: guard → language → intent → real line status → diagnosis → action → reply (+ Arabic).

Rules first. The local model (llm.py, Ollama on the demo laptop, no cloud API) is asked ONLY when the keyword rules
return "other", and then it only picks the intent. The diagnosis comes from the operator's real line status, the reply
from a template (translated by the model for the 9 languages without one), and the engine, never the model, executes
actions under server-side rules. Money moves only on a "yes" that the keyword rules saw.
Without Ollama (Railway, or the laptop with it off) the rules answer everything. Lines change ONLY through the
operator simulator.
"""

# Intents that move money or change consent. They count only when the keyword rules detected them.
RULES_ONLY = {"yes", "no", "done", "stop_sharing"}
from app import store
from app.operator_mock import service as op

from . import diagnosis as dx
from . import guard, intents, language, llm
from .templates import TEMPLATE_LANGS, render, render_ar, render_en

HANDLED = {"registration_pending", "prearrival_ready", "activated_ok", "balance_offer", "balance_ok", "topup_done",
           "apn", "plan", "declined", "thanks", "greeting", "package_check", "about", "general",
           "esim_check", "esim_supported", "esim_unsupported", "sharing_stopped"}
# A new start after these: the troubleshooting counter (dx.TRIES) goes back to zero
SETTLED = {"topup_done", "activated_ok", "balance_ok", "thanks", "escalated", "human", "billing_handoff", "esim_unsupported",
           "suspended", "registration_pending"}
GENERAL_EN = "Answer the visitor's question or small talk freely and kindly from the Hayyak facts; then offer help with their line."


def _projected(line, diagnosis, amount):
    """Line as it will look after the action (so a pre-written reply quotes the right numbers)."""
    if diagnosis == "topup_done":
        bal = line["balance_sar"] + amount
        return dict(line, balance_sar=bal, data_mb_left=line["data_mb_left"] + amount * op.MB_PER_SAR,
                    status="low_balance" if bal < op.LOW_BALANCE else "active")
    return line


def _line_facts(line):
    return {"first_name": line["visitor_name"].split()[0], "status": line["status"], "balance_sar": line["balance_sar"],
            "data_gb_left": round(line["data_mb_left"] / 1024, 1), "package": line.get("plan"),
            "prepared_before_arrival": bool(line.get("prearrival"))}


def _candidates(line, mem, offer):
    out = {}
    for it in intents.INTENTS + ["general"]:
        d, _, _ = dx.decide(it, line, mem, offer)
        amt = offer or dx.OFFER_SAR
        out[it] = {"diagnosis": d, "say_en": GENERAL_EN if d == "general" else render_en(d, _projected(line, d, amt), amt)}
    return out


def chat(session_id, msisdn, message):
    mem = store.session(session_id)
    mem["msisdn"] = msisdn
    line = op.get_line(msisdn)
    offer = store.get_offer(msisdn)
    message = guard.sanitize(message)

    lang, confident = language.detect(message, mem.get("language") or line.get("language"))
    rules_intent = intents.detect(message)
    intent, engine, llm_out, security = rules_intent, "rules", None, None

    # ---- 1. guardrails before anything reaches the model ----
    if guard.rate_limited(f"{store.current_session()}:{msisdn}"):   # per demo session: judges never throttle each other
        return _finish(session_id, msisdn, message, mem, lang, intent, "rate_limited", [], False, "guard", line,
                       security="rate_limit")
    if guard.is_injection(message):
        store.metric_inc("blocked")
        return _finish(session_id, msisdn, message, mem, lang, "other", "guard", [], False, "guard", line,
                       security="prompt_injection")

    # ---- 2. understand: rules first; the local model only for what the rules can't read ----
    if rules_intent == "other" and llm.enabled():
        llm_out = llm.converse(message, mem["history"], _candidates(line, mem, offer), _line_facts(line), offer, lang)
        store.metric_inc("llm_calls")
        if llm_out:
            engine, intent, lang = "llm", llm_out["intent"], llm_out["language"]
            act = llm_out.get("action")
            if act == "handoff":
                intent = "human"
            elif act == "decline_topup" and offer:
                intent = "no"
            # Server-side rule: a model's "yes" (or a confirm_topup action) never moves money. The old rule accepted
            # it on any message of 6 words or fewer, so "what is this?" could charge a pending offer (found on #27).
            if intent in RULES_ONLY and intent != rules_intent:
                intent = "balance" if offer else "other"

    diagnosis, actions, handoff = dx.decide(intent, line, mem, offer)

    # Claude may propose an offer (whitelisted amounts, only on a working line, never twice in a row)
    if engine == "llm" and llm_out.get("action") == "offer_topup" and not offer and diagnosis not in ("topup_done", "suspended") \
            and line["status"] in ("active", "low_balance"):
        amt = llm_out.get("amount") if llm_out.get("amount") in dx.TOPUP_AMOUNTS else dx.OFFER_SAR
        diagnosis, actions = "balance_offer", [{"type": "offer_topup", "amount_sar": amt}]

    # ---- 3. act (the engine acts, never the model) ----
    for a in actions:
        if a["type"] == "topup":
            store.pop_offer(msisdn)
            try:
                op.topup(msisdn, a["amount_sar"], source="agent:visitor-confirmed")
            except op.OperatorError:
                diagnosis, handoff = "topup_failed", True
        elif a["type"] == "offer_topup":
            store.set_offer(msisdn, a["amount_sar"])
        elif a["type"] == "consent_off":
            store.set_consent(msisdn, False, source="agent")
    if diagnosis == "declined":
        store.pop_offer(msisdn)

    line = op.get_line(msisdn)
    amount = next((a["amount_sar"] for a in actions if a.get("amount_sar")), dx.OFFER_SAR)
    ticket = None
    if handoff:
        summary = dx.handoff_summary(line, language.LANGS.get(lang, lang), intent, diagnosis,
                                     (llm_out or {}).get("visitor_text_ar"))
        ticket = store.add_ticket({"msisdn": msisdn, "visitor_name": line["visitor_name"],
                                   "visitor_name_ar": line.get("visitor_name_ar"), "language": lang,
                                   "reason": diagnosis, "visitor_message": message, "summary_ar": summary})

    # ---- 4. reply ----
    exact_numbers = diagnosis in ("topup_done", "topup_failed") and lang in TEMPLATE_LANGS
    if engine == "llm" and llm_out.get("reply") and not exact_numbers:
        reply, reply_ar = llm_out["reply"], llm_out.get("reply_ar") or render_ar(diagnosis, line, amount)
    else:
        reply, used = render(diagnosis, lang, line, amount)
        if used != lang and lang not in TEMPLATE_LANGS:
            translated = llm.translate(reply, lang)
            if translated:
                reply, engine = translated, "llm"
        reply_ar = render_ar(diagnosis, line, amount)

    return _finish(session_id, msisdn, message, mem, lang, intent, diagnosis, actions, handoff, engine, line,
                   reply=reply, reply_ar=reply_ar, ticket=ticket, visitor_ar=(llm_out or {}).get("visitor_text_ar"))


def _finish(session_id, msisdn, message, mem, lang, intent, diagnosis, actions, handoff, engine, line,
            reply=None, reply_ar=None, ticket=None, security=None, visitor_ar=None):
    if reply is None:
        reply, _ = render(diagnosis, lang, line)
        reply_ar = render_ar(diagnosis, line)
    mem["language"] = lang
    if diagnosis not in ("guard", "rate_limited"):
        mem["last_diagnosis"] = diagnosis
    if diagnosis in dx.TRIES:
        mem["tries"] = mem.get("tries", 0) + 1
    elif diagnosis in SETTLED:
        mem["tries"] = 0
    mem["history"] += [{"role": "visitor", "text": message}, {"role": "hayyak", "text": reply}]
    del mem["history"][:-16]
    store.metric_conversation(session_id, resolved=diagnosis in HANDLED)
    store.log_activity({"msisdn": msisdn, "visitor_name": line["visitor_name"],
                        "visitor_name_ar": line.get("visitor_name_ar"), "nationality": line.get("nationality"),
                        "language": lang, "language_name_ar": language.LANGS.get(lang, lang), "message": message,
                        "reply_ar": reply_ar, "diagnosis": diagnosis, "engine": engine, "handoff": handoff,
                        "proactive": False, "status": line["status"], "security": security})
    result = {
        "reply": reply, "reply_ar": reply_ar, "language": lang,
        "language_name": language.NATIVE.get(lang, lang), "language_name_ar": language.LANGS.get(lang, lang),
        "intent": intent, "diagnosis": diagnosis, "engine": engine, "actions": actions, "handoff": handoff,
        "ticket_id": ticket["id"] if ticket else None, "security": security, "visitor_text_ar": visitor_ar,
        "line": {k: line[k] for k in ("status", "balance_sar", "data_mb_left")},
    }
    store.add_message(msisdn, "me", message)
    store.add_message(msisdn, "bot", reply, result)
    return result


def proactive(msisdn, kind):
    """Hayyak messages the visitor first (arrival, activation, balance ran out)."""
    line = op.get_line(msisdn)
    lang = line.get("language", "en")
    amount = dx.OFFER_SAR
    if kind == "low_balance_proactive":
        store.set_offer(msisdn, amount)
    reply, used = render(kind, lang, line, amount)
    engine = "rules"
    if used != lang:
        tr = llm.translate(reply, lang)
        if tr:
            reply, engine = tr, "llm"
    msg = {"reply": reply, "reply_ar": render_ar(kind, line, amount), "language": lang,
           "language_name": language.NATIVE.get(lang, lang), "diagnosis": kind, "engine": engine,
           "proactive": True, "line": {k: line[k] for k in ("status", "balance_sar", "data_mb_left")}}
    store.push_inbox(msisdn, msg)
    store.add_message(msisdn, "bot", reply, msg)
    store.log_activity({"msisdn": msisdn, "visitor_name": line["visitor_name"],
                        "visitor_name_ar": line.get("visitor_name_ar"), "nationality": line.get("nationality"),
                        "language": lang, "language_name_ar": language.LANGS.get(lang, lang), "message": "",
                        "reply_ar": msg["reply_ar"], "diagnosis": kind, "engine": engine, "handoff": False,
                        "proactive": True, "status": line["status"], "security": None})
    for s in list(store._state["sessions"].values()):       # keep chat memory in sync
        if s.get("msisdn") == msisdn:
            s["last_diagnosis"] = kind
            s["history"].append({"role": "hayyak", "text": reply})
    return msg


# ---------------- general chat (no line) ----------------
GENERAL_ID = "general"
GENERAL_RULES = {"greeting": "general_welcome", "about": "about", "thanks": "thanks", "other": "about",
                 "sim_not_working": "general_need_line", "no_internet": "general_need_line", "balance": "general_need_line",
                 "package_issue": "general_need_line", "plan": "general_need_line", "human": "general_need_line",
                 "yes": "general_welcome", "no": "general_welcome"}


def ask(session_id, message):
    """Public chat: anyone asks Hayyak anything (in scope) in their language — formal, human-like, no line access."""
    mem = store.session(f"general:{session_id}")
    message = guard.sanitize(message)
    lang, _ = language.detect(message, mem.get("language"))
    intent, engine, security, out = intents.detect(message), "rules", None, None

    if guard.rate_limited(f"{store.current_session()}:general:{session_id}"):
        diagnosis, security = "rate_limited", "rate_limit"
    elif guard.is_injection(message):
        store.metric_inc("blocked")
        diagnosis, security, engine = "guard", "prompt_injection", "guard"
    else:
        diagnosis = GENERAL_RULES.get(intent, "about")
        if intent == "other" and llm.enabled():
            out = llm.converse_general(message, mem["history"], lang)
            store.metric_inc("llm_calls")
            if out:
                engine, lang = "llm", out["language"]
                # the local model only picks the intent; a model that writes replies would set "reply"
                diagnosis = "general" if out.get("reply") else GENERAL_RULES.get(out.get("intent"), "about")

    if out and out.get("reply"):
        reply, reply_ar = out["reply"], out.get("reply_ar") or ""
    else:
        reply, used = render(diagnosis, lang, None)
        if used != lang and lang not in TEMPLATE_LANGS:
            tr = llm.translate(reply, lang)
            if tr:
                reply, engine = tr, "llm"
        reply_ar = render_ar(diagnosis, None)

    mem["language"] = lang
    mem["history"] += [{"role": "visitor", "text": message}, {"role": "hayyak", "text": reply}]
    del mem["history"][:-20]
    result = {"reply": reply, "reply_ar": reply_ar, "language": lang, "language_name": language.NATIVE.get(lang, lang),
              "language_name_ar": language.LANGS.get(lang, lang), "intent": intent, "diagnosis": diagnosis,
              "engine": engine, "actions": [], "handoff": False, "security": security,
              "visitor_text_ar": (out or {}).get("visitor_text_ar"), "line": None}
    store.metric_conversation(f"general:{session_id}", resolved=diagnosis in ("general", "about", "general_welcome", "thanks"))
    store.add_message(GENERAL_ID, "me", message)
    store.add_message(GENERAL_ID, "bot", reply, result)
    store.log_activity({"msisdn": GENERAL_ID, "visitor_name": "General chat", "visitor_name_ar": "زائر · الشات العام",
                        "nationality": "", "language": lang, "language_name_ar": language.LANGS.get(lang, lang),
                        "message": message, "reply_ar": reply_ar, "diagnosis": diagnosis, "engine": engine,
                        "handoff": False, "proactive": False, "status": "active", "security": security})
    return result
