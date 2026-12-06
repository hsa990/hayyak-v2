"""Every number or path that could change lives here, so a change is one line."""
import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BACKEND_DIR.parent
SEED_PATH = REPO_ROOT / "06-Demo" / "data" / "seed_lines.json"

try:  # the root .env is optional; the demo runs without it
    from dotenv import load_dotenv

    load_dotenv(REPO_ROOT / ".env")
except ImportError:  # python-dotenv not installed
    pass

GROUP_ID = "alnoor"

LOW_BALANCE_SAR = 5          # balance under this -> low_balance
MB_PER_SAR = 180             # rule of thumb: 1 SAR is about 180 MB
STARTER_BALANCE_SAR = 20     # balance given when the operator finishes registration
STARTER_DATA_MB = STARTER_BALANCE_SAR * MB_PER_SAR
TOPUP_MAX_SAR = 500
EVENTS_KEEP = 50

# Phone-off alerts (report page 8): under 3 h nothing, 3-6 h a quiet note, over 6 h an alert
PHONE_OFF_NOTE_HOURS = 3
PHONE_OFF_ALERT_HOURS = 6

CHANNELS = ("whatsapp", "sms", "app")
DEFAULT_CHANNEL = "app"

# Khalid's agent runs as its own service (HTTP only; neither side imports the other).
# /agent/chat on 8000 forwards to it and falls back to app/agent_stub.py when it is down or slow.
AGENT_URL = (os.getenv("AGENT_URL") or "http://127.0.0.1:8001").rstrip("/")
AGENT_CHAT_PATH = os.getenv("AGENT_CHAT_PATH") or "/api/chat"
AGENT_RESET_PATH = os.getenv("AGENT_RESET_PATH") or "/api/sessions/reset"
# Agent not running -> fall back fast. Windows retries a refused localhost connect for ~1 s,
# so without this cap every chat, /health and /demo/reset would wait that long.
AGENT_CONNECT_TIMEOUT_S = 0.3
AGENT_READ_TIMEOUT_S = float(os.getenv("AGENT_TIMEOUT_S") or 15)  # local model reply; never stall the demo longer

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY") or None
LLM_MODEL = os.getenv("HAYYAK_LLM_MODEL") or "claude-opus-5-5"

CORS_ORIGIN_REGEX = r"^http://(localhost|127\.0\.0\.1)(:\d+)?$"
