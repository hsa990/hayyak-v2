"""Mask personal data before anything is sent to an LLM (Hayyak report pages 7 and 14).

Khalid's llm.py calls mask_for_llm(text) before each request. Masked: phone numbers
(Saudi 05..., +966, and any 9+ digit run), e-mail addresses, and the visitor's name when given.
"""
from __future__ import annotations

import re
from typing import Iterable, Optional

PHONE = re.compile(r"(?:\+?\d[\d\s-]{7,}\d)")
EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")


def mask_for_llm(text: str, names: Optional[Iterable[str]] = None) -> str:
    out = EMAIL.sub("[email]", text)
    out = PHONE.sub("[number]", out)
    for name in names or ():
        for part in str(name).split():
            if len(part) > 2:
                out = re.sub(rf"\b{re.escape(part)}\b", "[name]", out, flags=re.IGNORECASE)
    return out
