"""Every number or path that could change lives here, so a change is one line."""
import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BACKEND_DIR.parent
SEED_PATH = REPO_ROOT / "06-Demo" / "data" / "seed_lines.json"
AGENT_DIR = REPO_ROOT / "04-Agent"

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
OFFER_TTL_MINUTES = 10       # a pending top-up offer expires after this
EVENTS_KEEP = 50

# Phone-off alerts (report page 8): under 3 h nothing, 3-6 h a quiet note, over 6 h an alert
PHONE_OFF_NOTE_HOURS = 3
PHONE_OFF_ALERT_HOURS = 6

CHANNELS = ("whatsapp", "sms", "app")
DEFAULT_CHANNEL = "app"

# The LLM server (Ollama) used by Khalid's agent. It may run on a second machine with a GPU,
# so its address is never hardcoded anywhere else. The backend only checks it for /health;
# it never runs a model, reads Ollama's files or calls nvidia-smi.
LLM_BASE_URL = (os.getenv("HAYYAK_LLM_BASE_URL") or "http://localhost:11434").rstrip("/")
LLM_CHECK_PATH = "/api/version"
LLM_CONNECT_TIMEOUT_S = 0.3   # Windows waits ~1 s on a refused localhost connect without a cap
LLM_CHECK_TIMEOUT_S = 1.0
LLM_CHECK_CACHE_S = 3.0       # /health may be polled; don't ping the LLM more than this often

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY") or None
LLM_MODEL = os.getenv("HAYYAK_LLM_MODEL") or "claude-opus-5-5"

CORS_ORIGIN_REGEX = r"^http://(localhost|127\.0\.0\.1)(:\d+)?$"
