"""Stand-in /agent/chat so the frontend can talk to the real backend before the agent exists.

TODO: replace when Khalid ships 04-Agent/agent/router.py. main.py mounts his router when it
imports cleanly and falls back to this one otherwise (D10). This stub does NOT diagnose
anything: it detects the language roughly, reads the line, and answers with diagnosis "unknown".
"""
from __future__ import annotations

import re
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

from . import config
from .operator_mock import service as operator

router = APIRouter(prefix="/agent", tags=["agent (stub)"])

URDU_ONLY = re.compile("[ےںٹڈڑھہ]")
ARABIC = re.compile("[؀-ۿ]")
INDONESIAN = {"saya", "tidak", "bisa", "kartu", "pulsa", "habis", "internet", "jalan", "sudah", "ya"}

REPLIES = {
    "id": "Maaf, asisten sedang disiapkan. Silakan coba lagi sebentar.",
    "ur": "معذرت، اسسٹنٹ ابھی تیار ہو رہا ہے۔ تھوڑی دیر بعد دوبارہ کوشش کریں۔",
    "en": "Sorry, the assistant is being set up. Please try again shortly.",
    "ar": "عذراً، المساعد قيد التجهيز. حاول مرة أخرى بعد قليل.",
}
REPLY_AR = REPLIES["ar"]


class ChatBody(BaseModel):
    session_id: str
    msisdn: str
    message: str
    channel: Optional[str] = config.DEFAULT_CHANNEL   # "whatsapp" | "sms" | "app"


def detect_language(text: str) -> str:
    if URDU_ONLY.search(text):
        return "ur"
    if ARABIC.search(text):
        return "ar"
    words = set(re.findall(r"[a-z]+", text.lower()))
    return "id" if words & INDONESIAN else "en"


@router.post("/chat")
def chat(body: ChatBody):
    lang = detect_language(body.message)
    try:
        line = operator.get_line(body.msisdn)
        line_info = {k: line[k] for k in ("status", "balance_sar", "data_mb_left")}
    except operator.LineNotFound:
        line_info = None
    return {
        "reply": REPLIES[lang], "reply_ar": REPLY_AR, "language": lang, "intent": "other",
        "diagnosis": "unknown", "engine": "rules", "actions": [], "handoff": False,
        "line": line_info, "channel": body.channel or config.DEFAULT_CHANNEL, "stub": True,
    }


@router.post("/sessions/reset")
def reset_sessions():
    return {"ok": True, "stub": True}
