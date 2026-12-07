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
# 127.0.0.1, not localhost: on Windows localhost tries IPv6 first and cost ~1 s per connection (#24).
LLM_BASE_URL = (os.getenv("HAYYAK_LLM_BASE_URL") or "http://127.0.0.1:11434").rstrip("/")
LLM_CHECK_PATH = "/api/version"
LLM_CONNECT_TIMEOUT_S = 0.3   # don't let a missing Ollama slow /health down
LLM_CHECK_TIMEOUT_S = 1.0
LLM_CHECK_CACHE_S = 3.0       # /health may be polled; don't ping the LLM more than this often

CORS_ORIGIN_REGEX = r"^http://(localhost|127\.0\.0\.1)(:\d+)?$"
# Extra allowed origins, comma separated (e.g. a hosted frontend). Netlify proxies /api, so it needs none.
ALLOWED_ORIGINS = [o.strip() for o in os.getenv("HAYYAK_ALLOWED_ORIGINS", "").split(",") if o.strip()]

# Public judging deployment (ported from #27): every request must carry a demo session
# (header X-Hayyak-Session). Locally (default) requests without one use the team's "main" session.
PUBLIC = os.getenv("HAYYAK_PUBLIC", "0") == "1"
PRESENTER_KEY = os.getenv("HAYYAK_PRESENTER_KEY", "")   # opens "main" on the public server; never in a QR code
DEV_SERVER_PORT = 5173                                    # /network tells phones on the Wi-Fi where the site is
