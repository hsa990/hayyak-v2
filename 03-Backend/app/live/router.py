"""/live: services for the live human call (level 2). Today: turn translation."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from . import translate as tr

router = APIRouter(prefix="/live", tags=["live human call"])


class TranslateIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    source: str
    target: str


@router.get("/translate/status")
def translate_status():
    return tr.status()


@router.post("/translate")
def translate(body: TranslateIn):
    try:
        return tr.translate(body.text, body.source, body.target)
    except ValueError as e:
        raise HTTPException(422, str(e))
    except tr.Unavailable as e:
        # 503: the frontend falls back to prepared lines / the original text, and shows why
        raise HTTPException(503, f"translation unavailable: {e}")
