"""Hayyak backend entry point. Shared file: changes go through a PR with Riyadh's approval.

Run from 03-Backend:  uvicorn app.main:app --reload --host 127.0.0.1 --port 8000   (docs at /docs)
"""
import logging
import sys

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import config, llm_health, store
from .demo import router as demo_router
from .host import router as host_router
from .host.service import GroupNotFound, NoConsent
from .operator_mock import router as operator_router
from .operator_mock.service import InvalidAmount, InvalidLineState, LineNotFound

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

app = FastAPI(title="Hayyak API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=config.CORS_ORIGIN_REGEX,   # D12: localhost / 127.0.0.1 on any port
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(LineNotFound)
def _not_found(_: Request, exc: LineNotFound):
    return JSONResponse(status_code=404, content={"detail": f"Unknown line {exc.args[0]}"})


@app.exception_handler(InvalidLineState)
def _bad_state(_: Request, exc: InvalidLineState):
    return JSONResponse(status_code=409, content={"detail": str(exc)})


@app.exception_handler(InvalidAmount)
def _bad_amount(_: Request, exc: InvalidAmount):
    return JSONResponse(status_code=422, content={"detail": str(exc)})


@app.exception_handler(GroupNotFound)
def _no_group(_: Request, exc: GroupNotFound):
    return JSONResponse(status_code=404, content={"detail": f"Unknown group {exc.args[0]}"})


@app.exception_handler(NoConsent)
def _no_consent(_: Request, exc: NoConsent):
    return JSONResponse(status_code=403, content={"detail": "This visitor has not given consent"})


store.reset()

app.include_router(operator_router.router)
app.include_router(host_router.router)
app.include_router(demo_router.router)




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


@app.get("/health")
def health():
    llm = llm_health.status()
    return {"ok": True, "lines": len(store.all_lines()), "seed": store.seed_source,
            "agent": AGENT_SOURCE, "llm": llm["reachable"], "llm_ms": llm["ms"],
            "llm_url": llm["url"], "llm_version": llm["version"], "llm_error": llm["error"]}
