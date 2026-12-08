"""A shared room for the live call across devices (Obai).

The call screen (#/call) and the agent studio (#/agent) keep the hand-off and the live conversation in the
browser (05-Frontend/src/call/handoff.ts, live.ts). On one device the two tabs already talk. When the caller is on
a phone and the agent on a laptop, both pages join the same room code and 05-Frontend/src/call/remote.ts copies
those few browser entries through here, so each side sees the other's words.

PUT /board/{room}            {"items": {"hayyak.live.<case>": {...}, "hayyak.handoff.latest": {...}, ...}}
GET /board/{room}?since=rev  -> {"rev": int, "items": {key: value changed after `since`}}

Only rooms someone joined on purpose exist: a page with no room code never sends anything here. Everything is in
memory, simulated data only, and a room is forgotten ROOM_TTL seconds after its last write. Standard library only.
"""
import json
import re
import threading
import time

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(prefix="/board", tags=["board"])

ROOM = re.compile(r"^[A-Za-z0-9]{4,16}$")
KEY = re.compile(r"^hayyak\.(handoff\.latest|handoff\.list|live\.[A-Za-z0-9_-]{1,48})$")
MAX_VALUE = 96_000    # bytes of JSON per entry (a long live call is ~20 KB)
MAX_KEYS = 40         # entries per room
MAX_ROOMS = 500
ROOM_TTL = 3 * 3600

_lock = threading.Lock()
_rev = 0
_rooms: dict[str, dict] = {}   # room -> {"at": last write, "items": {key: (rev, value)}}


def reset() -> None:
    """For tests."""
    global _rev
    with _lock:
        _rev = 0
        _rooms.clear()


def _sweep(now: float) -> None:
    for r in [r for r, v in _rooms.items() if now - v["at"] > ROOM_TTL]:
        del _rooms[r]


class PutBody(BaseModel):
    items: dict


@router.put("/{room}")
def put(room: str, body: PutBody):
    global _rev
    if not ROOM.match(room):
        raise HTTPException(422, "bad room code")
    if not body.items or len(body.items) > MAX_KEYS:
        raise HTTPException(422, "send 1 to 40 entries")
    for k, v in body.items.items():
        if not KEY.match(k):
            raise HTTPException(422, f"entry not allowed: {k[:40]}")
        if len(json.dumps(v)) > MAX_VALUE:
            raise HTTPException(413, f"entry too large: {k}")
    now = time.time()
    with _lock:
        _sweep(now)
        if room not in _rooms and len(_rooms) >= MAX_ROOMS:
            raise HTTPException(503, "too many rooms open; try again later")
        r = _rooms.setdefault(room, {"at": now, "items": {}})
        if len(set(r["items"]) | set(body.items)) > MAX_KEYS:
            raise HTTPException(413, "room is full")
        for k, v in body.items.items():
            _rev += 1
            r["items"][k] = (_rev, v)
        r["at"] = now
        return {"rev": _rev}


@router.get("/{room}")
def get(room: str, since: int = 0):
    if not ROOM.match(room):
        raise HTTPException(422, "bad room code")
    with _lock:
        r = _rooms.get(room)
        if not r:
            return {"rev": _rev, "items": {}}
        return {"rev": _rev, "items": {k: v for k, (rev, v) in r["items"].items() if rev > since}}
