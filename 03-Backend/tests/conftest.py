"""Makes `app` importable when pytest runs from the repo root, and gives each test a fresh store."""
import sys
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))


@pytest.fixture()
def client():
    from fastapi.testclient import TestClient

    from app import store
    from app.main import app

    store.reset()
    with TestClient(app) as c:
        yield c
    store.reset()
