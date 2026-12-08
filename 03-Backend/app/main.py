"""Hayyak backend entry point. Shared file: changes go through a PR with Riyadh's approval.

Run from 03-Backend:  uvicorn app.main:app --reload --host 127.0.0.1 --port 8000   (docs at /docs)
"""
import json
import logging
import socket
import sys

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import config, llm_health, store
from .cases import router as cases_router
from .demo import router as demo_router
from .errors import OperatorError
from .host import router as host_router
from .live import router as live_router
from .network import router as network_router
from .operator_mock import router as operator_router
from .value import router as value_router
from .visitor import router as visitor_router
from . import live_board, voice_tts  # live voice, and the shared room for a call across devices (Obai)

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

# Read at request time, so tests can switch them.
PUBLIC = config.PUBLIC
PRESENTER_KEY = config.PRESENTER_KEY
OPEN_PATHS = {"/health", "/demo/sessions"}   # the only paths a public caller may use without a session


class DemoSessionMiddleware:
    """Binds each request to one isolated demo session (header X-Hayyak-Session). Ported from #27.

    Public server: no session or an unknown one -> 401; the presenter key opens "main", and "main"
    by name is refused. Locally: no header means the team's "main" session, exactly as before.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope.get("method") == "OPTIONS":
            return await self.app(scope, receive, send)
        sid = dict(scope["headers"]).get(b"x-hayyak-session", b"").decode("latin-1").strip()
        path = scope.get("path", "")
        if sid and PRESENTER_KEY and sid == PRESENTER_KEY:
            sid = store.MAIN
        elif sid == store.MAIN and PUBLIC:
            return await _deny(send, "demo session required")
        elif sid and not store.has_session(sid):
            return await _deny(send, "demo session expired")
        elif not sid:
            if PUBLIC and path not in OPEN_PATHS:
                return await _deny(send, "demo session required")
            sid = store.MAIN
        token = store.bind(sid)
        try:
            await self.app(scope, receive, send)
        finally:
            store.unbind(token)


async def _deny(send, detail: str):
    body = json.dumps({"detail": detail}).encode()
    await send({"type": "http.response.start", "status": 401,
                "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]})
    await send({"type": "http.response.body", "body": body})


app = FastAPI(title="Hayyak API", version="0.2.0",
              docs_url=None if PUBLIC else "/docs", redoc_url=None, openapi_url=None if PUBLIC else "/openapi.json")

app.add_middleware(DemoSessionMiddleware)
app.add_middleware(               # added last = runs first, so 401 answers still carry CORS headers
    CORSMiddleware,
    allow_origin_regex=config.CORS_ORIGIN_REGEX,   # D12: localhost / 127.0.0.1 on any port
    allow_origins=config.ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(OperatorError)
def _operator_error(_: Request, exc: OperatorError):
    """404 unknown line/group/offer, 403 no consent, 409 wrong line state, 422 bad amount."""
    return JSONResponse(status_code=exc.code, content={"detail": exc.message})


store.reset()

for r in (operator_router, host_router, demo_router, value_router, visitor_router, voice_tts, live_board, cases_router, live_router, network_router):
    app.include_router(r.router)


def mount_agent(target: FastAPI, agent_dir=None) -> str:
    """D10: mount Khalid's 04-Agent router if it imports; otherwise the stub, so the demo still starts.

    The agent runs inside this process and calls the LLM (Ollama) over HTTP at HAYYAK_LLM_BASE_URL,
    so a crashed or out-of-memory model can't take the backend down. Returns "real" or "stub".
    """
    log = logging.getLogger("hayyak.main")
    agent_dir = str(agent_dir or config.AGENT_DIR)
    if agent_dir not in sys.path:
        sys.path.insert(0, agent_dir)
    try:
        from agent.router import router as agent_router  # 04-Agent/agent/router.py
    except Exception as exc:  # missing folder or a bug in the agent: never take the demo down
        log.warning("04-Agent not mounted (%s: %s); using app/agent_stub.py", type(exc).__name__, exc)
        from .agent_stub import router as stub_router

        target.include_router(stub_router)
        return "stub"
    target.include_router(agent_router)
    return "real"


AGENT_SOURCE = mount_agent(app)


def _agent_llm_status() -> dict:
    """The agent's own view of its model ({enabled, model, last_error, provider, url}), or a stand-in."""
    if AGENT_SOURCE == "real":
        try:
            from agent import llm

            return dict(llm.status())
        except Exception:
            pass
    return {"enabled": False, "model": None, "last_error": None, "provider": None, "url": config.LLM_BASE_URL}


@app.get("/health")
def health():
    """`llm` is the agent's status; `llm_reachable`/`llm_ms` are the backend's own check of Ollama."""
    probe = llm_health.status()
    return {"ok": True, "lines": len(store.all_lines()), "seed": store.seed_source, "agent": AGENT_SOURCE,
            "llm": _agent_llm_status(), "llm_reachable": probe["reachable"], "llm_ms": probe["ms"],
            "llm_url": probe["url"], "llm_version": probe["version"], "llm_error": probe["error"],
            "epoch": store.epoch(), "public": PUBLIC,
            "session": "main" if store.current_session() == store.MAIN else "demo"}


@app.get("/network")
def network():
    """LAN addresses of this laptop, so a phone on the same Wi-Fi can open the visitor app (QR code).

    Empty on the public server: it never reveals its addresses.
    """
    if PUBLIC:
        return {"ips": [], "port": config.DEV_SERVER_PORT}
    ips = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))    # sends nothing; only picks the outgoing interface
        ips.append(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.append(info[4][0])
    except OSError:
        pass
    private = [ip for ip in dict.fromkeys(ips) if ip.startswith(("192.168.", "10.", "172."))]
    return {"ips": private, "port": config.DEV_SERVER_PORT}
