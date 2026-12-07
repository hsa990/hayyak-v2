"""A plain page to talk to the agent.

    python 06-Demo/chat/serve.py            # http://127.0.0.1:8020
    python 06-Demo/chat/serve.py --rules    # rules only, no local model

It runs the real backend app (same agent, same store, same guardrails) and adds one page at "/".
main.py is not touched: the page is mounted here, on top of the app.
"""
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path[:0] = [str(ROOT / "03-Backend"), str(ROOT / "04-Agent")]
if "--rules" in sys.argv:
    os.environ["HAYYAK_LLM"] = "off"

import uvicorn  # noqa: E402
from fastapi.responses import HTMLResponse  # noqa: E402

from app.main import app  # noqa: E402


@app.get("/", include_in_schema=False)
def page():
    return HTMLResponse((HERE / "index.html").read_text(encoding="utf-8"))


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=int(os.getenv("PORT", "8020")))
