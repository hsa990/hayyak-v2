"""Makes `app` importable when pytest runs from the repo root, and gives each test a fresh store."""
import sys
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))


def _agent_down(request):
    import httpx

    raise httpx.ConnectError("connection refused", request=request)


@pytest.fixture(autouse=True)
def no_real_agent():
    """Never reach a real agent service on 8001 from the tests; default to 'agent is down'."""
    import httpx

    from app import agent_proxy

    agent_proxy._transport = httpx.MockTransport(_agent_down)
    yield
    agent_proxy._transport = None


@pytest.fixture()
def client():
    from fastapi.testclient import TestClient

    from app import store
    from app.main import app

    store.reset()
    with TestClient(app) as c:
        yield c
    store.reset()
