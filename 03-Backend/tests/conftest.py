"""Makes `app` importable when pytest runs from the repo root, and gives each test a fresh store."""
import sys
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))


def _llm_down(request):
    import httpx

    raise httpx.ConnectError("connection refused", request=request)


@pytest.fixture(autouse=True)
def no_real_llm():
    """Never reach a real Ollama from the tests; default to 'LLM is down'."""
    import httpx

    from app import llm_health

    llm_health._transport = httpx.MockTransport(_llm_down)
    llm_health.clear_cache()
    yield
    llm_health._transport = None
    llm_health.clear_cache()


@pytest.fixture()
def client():
    from fastapi.testclient import TestClient

    from app import store
    from app.main import app

    store.reset()
    with TestClient(app) as c:
        yield c
    store.reset()
