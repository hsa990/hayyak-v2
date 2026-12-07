from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app import store
from app.operator_mock import service as op

from . import engine, llm
from .language import LANGS, NATIVE
from .templates import TEMPLATE_LANGS

router = APIRouter(prefix="/agent", tags=["visitor agent"])
llm.warm_up_in_background()   # load the local model when the backend starts (no-op when HAYYAK_LLM=off or no Ollama)


class ChatIn(BaseModel):
    session_id: str
    msisdn: str
    message: str


@router.post("/chat")
def chat(body: ChatIn):
    if not body.message.strip():
        raise HTTPException(422, "empty message")
    try:
        return engine.chat(body.session_id, body.msisdn, body.message.strip()[:1000])
    except op.OperatorError as e:
        raise HTTPException(e.code, e.message)


class AskIn(BaseModel):
    session_id: str
    message: str


@router.post("/ask")
def ask(body: AskIn):
    """General chat: no line access, formal and human-like, same security guardrails."""
    if not body.message.strip():
        raise HTTPException(422, "empty message")
    return engine.ask(body.session_id, body.message.strip()[:1000])


@router.post("/sessions/reset")
def reset_sessions():
    store.clear_sessions()
    return {"ok": True}


@router.get("/inbox/{msisdn}")
def inbox(msisdn: str):
    """Proactive messages Hayyak sent to this visitor (the phone polls this)."""
    return store.inbox(msisdn)


@router.get("/conversation/{msisdn}")
def conversation(msisdn: str):
    """The visitor's chat, shared by every screen showing this line (iPhone + laptop mini phone)."""
    return store.conversation(msisdn)


@router.get("/status")
def status():
    return {"llm": llm.status(), "template_languages": list(TEMPLATE_LANGS),
            "languages": [{"code": c, "name_ar": n, "native": NATIVE[c], "offline": c in TEMPLATE_LANGS}
                          for c, n in LANGS.items()]}
