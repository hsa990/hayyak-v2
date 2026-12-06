"""Hayyak backend entry point. Shared file: changes go through a PR with Riyadh's approval.

Run from 03-Backend:  uvicorn app.main:app --reload --host 127.0.0.1 --port 8000   (docs at /docs)
"""
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import agent_proxy, config, store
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




# D10: Khalid's agent is a separate service at AGENT_URL (HTTP only). /agent/chat forwards to it
# and answers with app/agent_stub.py whenever it is down or slow, so the demo always works.
app.include_router(agent_proxy.router)


@app.get("/health")
def health():
    return {"ok": True, "lines": len(store.all_lines()), "seed": store.seed_source,
            "agent": "real" if agent_proxy.agent_reachable() else "stub",
            "agent_url": config.AGENT_URL, "llm": config.ANTHROPIC_API_KEY is not None}
