"""Is the LLM server reachable, and how fast? Used by /health only.

The agent talks to the LLM itself; the backend just reports its status, so problems show up
fast during the demo. The answer is cached for a few seconds because /health may be polled.
"""
from __future__ import annotations

import threading
import time
from typing import Optional

import httpx

from . import config

# Tests swap this for httpx.MockTransport; None means real network calls.
_transport: Optional[httpx.BaseTransport] = None
_lock = threading.Lock()
_cache: Optional[tuple] = None   # (checked_at monotonic, result dict)


def _probe() -> dict:
    started = time.perf_counter()
    timeout = httpx.Timeout(config.LLM_CHECK_TIMEOUT_S, connect=config.LLM_CONNECT_TIMEOUT_S)
    try:
        with httpx.Client(base_url=config.LLM_BASE_URL, timeout=timeout, transport=_transport) as client:
            r = client.get(config.LLM_CHECK_PATH)
        ms = int((time.perf_counter() - started) * 1000)
        version = None
        try:
            version = r.json().get("version")
        except Exception:
            pass
        return {"reachable": r.status_code == 200, "ms": ms, "version": version,
                "url": config.LLM_BASE_URL, "error": None if r.status_code == 200 else f"HTTP {r.status_code}"}
    except Exception as exc:
        return {"reachable": False, "ms": None, "version": None, "url": config.LLM_BASE_URL,
                "error": type(exc).__name__}


def status(force: bool = False) -> dict:
    global _cache
    with _lock:
        now = time.monotonic()
        if not force and _cache and now - _cache[0] < config.LLM_CHECK_CACHE_S:
            return dict(_cache[1])
        result = _probe()
        _cache = (now, result)
        return dict(result)


def clear_cache() -> None:
    global _cache
    with _lock:
        _cache = None
