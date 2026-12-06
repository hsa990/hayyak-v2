"""/agent/chat on port 8000: forwards to Khalid's agent service over HTTP, with the stub as fallback.

The boundary is HTTP only: 04-Agent never imports 03-Backend and the backend never imports 04-Agent.
The agent reads and changes lines through /operator/... on 8000 (passing source "agent" and the channel).
If the agent is down, slow, errors or returns something unusable, the visitor gets the stub's reply,
so a crashed or out-of-memory model never takes the demo down.
"""
from __future__ import annotations

import logging
from typing import Optional

import httpx
from fastapi import APIRouter

from . import agent_stub, config, store
from .agent_stub import ChatBody
from .operator_mock import service as operator

log = logging.getLogger("hayyak.agent_proxy")
router = APIRouter(prefix="/agent", tags=["agent"])

# Tests swap this for httpx.MockTransport; None means real network calls.
_transport: Optional[httpx.BaseTransport] = None
_cached: Optional[tuple] = None   # (transport, client): building a client costs ~200 ms, so reuse one

CONTRACT_DEFAULTS = {
    "reply_ar": "", "language": "en", "intent": "other", "diagnosis": "unknown",
    "engine": "rules", "actions": [], "handoff": False,
}


def _client() -> httpx.Client:
    global _cached
    if _cached is None or _cached[0] is not _transport:
        _cached = (_transport, httpx.Client(base_url=config.AGENT_URL, transport=_transport))
    return _cached[1]


def _timeout(read_s: float) -> httpx.Timeout:
    return httpx.Timeout(read_s, connect=config.AGENT_CONNECT_TIMEOUT_S)


def _line_info(msisdn: str) -> Optional[dict]:
    """The simulator is the source of truth for the line, read after the agent may have topped it up."""
    try:
        line = operator.get_line(msisdn)
    except operator.LineNotFound:
        return None
    return {k: line[k] for k in ("status", "balance_sar", "data_mb_left")}


def to_contract(raw: dict, body: ChatBody) -> dict:
    """The one place that maps the agent's /api/chat reply onto the contract's /agent/chat reply.

    TODO: align field names with Khalid's api/API.md once it is in the repo. Until then the agent is
    expected to answer with the contract's field names; extra fields pass through untouched.
    """
    if not isinstance(raw, dict) or not isinstance(raw.get("reply"), str) or not raw["reply"].strip():
        raise ValueError("agent reply has no 'reply' text")
    out = {**CONTRACT_DEFAULTS, **raw}
    out["line"] = _line_info(body.msisdn)
    out["channel"] = body.channel or config.DEFAULT_CHANNEL
    out["stub"] = False
    return out


@router.post("/chat")
def chat(body: ChatBody):
    payload = body.model_dump()
    payload["channel"] = body.channel or config.DEFAULT_CHANNEL
    try:
        r = _client().post(config.AGENT_CHAT_PATH, json=payload,
                           timeout=_timeout(config.AGENT_READ_TIMEOUT_S))
        r.raise_for_status()
        return to_contract(r.json(), body)
    except Exception as exc:  # down, timeout, HTTP error, bad JSON, wrong shape: never fail the visitor
        log.warning("Agent at %s unusable (%s: %s); answering with the stub",
                    config.AGENT_URL, type(exc).__name__, exc)
        return agent_stub.chat(body)


def reset_agent_sessions() -> bool:
    """Ask the agent to clear its chat sessions. Best effort: False if it is not running."""
    try:
        _client().post(config.AGENT_RESET_PATH, timeout=_timeout(2.0)).raise_for_status()
        return True
    except Exception as exc:
        log.info("Agent session reset skipped (%s: %s)", type(exc).__name__, exc)
        return False


@router.post("/sessions/reset")
def reset_sessions():
    return {"ok": True, "agent": reset_agent_sessions()}


def agent_reachable() -> bool:
    """Quick check for /health: is anything answering at AGENT_URL?"""
    try:
        _client().get("/health", timeout=_timeout(0.5))
        return True
    except Exception:
        return False


store.register_reset_hook(reset_agent_sessions)   # /demo/reset also clears the agent's sessions (D9)
