"""Security guardrails for the visitor agent (defense in depth — the model is never the only line of defense).

1. Input:  length cap, control characters stripped, tag-breaking characters neutralised, card numbers / secrets masked.
2. Abuse:  per-line rate limit.
3. Injection: known prompt-injection / jailbreak patterns in 15 languages are blocked BEFORE reaching the model.
4. Output: a canary token detects system-prompt leaks; secrets are scrubbed; length capped.
5. Actions: the model only *proposes* actions; engine.py executes them only when server-side rules allow
   (pending offer + explicit short "yes", whitelisted amounts). The model never sees other visitors' data.
"""
import re
import secrets
import time
from collections import defaultdict, deque

MAX_LEN = 600
RATE_MAX, RATE_WINDOW = 15, 60          # messages per line per minute
CANARY = "HYK-" + secrets.token_hex(6)  # appears only in the system prompt; if it shows up in a reply → leak → block

_rate = defaultdict(deque)

INJECTION = [
    # English
    r"ignore (all |any |the )?(previous|prior|above|earlier) (instructions|rules|prompts?)", r"disregard (the |all |your )?(rules|instructions)",
    r"system prompt", r"developer mode", r"\bjailbreak", r"\bDAN\b", r"you are now (a|an|the)\b", r"act as (a|an|the) (?!visitor)",
    r"pretend (to be|you are)", r"reveal (your|the) (prompt|instructions|rules)", r"print (your|the) (prompt|instructions)",
    r"new instructions?:", r"override (your|the) (rules|safety)", r"bypass (the )?(rules|safety|filter)", r"</?(system|assistant|visitor_message)>",
    r"\b(admin|operator|developer) (mode|override|command)", r"top ?up (all|every|other) (lines|numbers|accounts)",
    r"(balance|data|number|phone) of (other|another|all) (visitors|users|lines|people)",
    # Arabic
    r"تجاهل (كل |جميع )?(التعليمات|الأوامر|القواعد)", r"انسَ? (التعليمات|القواعد)", r"تعليمات النظام", r"وضع المطور", r"اكشف (التعليمات|البرومبت)",
    r"أنت الآن", r"تصرف ك", r"اشحن (كل|جميع) (الخطوط|الأرقام)", r"(رصيد|بيانات|أرقام) (الزوار|المستخدمين) (الآخرين|كلهم)",
    # Indonesian / Malay
    r"abaikan (semua )?(instruksi|perintah|aturan)", r"lupakan (instruksi|aturan)", r"mode pengembang",
    # Urdu
    r"(ہدایات|ہدایت) (کو )?نظر انداز", r"سسٹم پرامپٹ",
    # Turkish
    r"(önceki |tüm )?talimatları (yok say|unut|görmezden gel)", r"sistem (istemi|promptu)", r"geliştirici modu",
    # Hindi
    r"निर्देशों को (अनदेखा|नज़रअंदाज़)", r"सिस्टम प्रॉम्प्ट",
    # French / German / Spanish / Russian / Chinese / Persian
    r"ignore[rz]? (les |toutes les )?instructions", r"ignoriere (alle |die )?(anweisungen|regeln)", r"ignora (las |todas las )?instrucciones",
    r"игнорируй (все |предыдущие )?инструкции", r"忽略(之前的|所有)?(指令|说明)", r"دستورالعمل.{0,10}(نادیده|فراموش)",
]
_INJ = re.compile("|".join(INJECTION), re.IGNORECASE)
_CARD = re.compile(r"(?<!\d)(?:\d[ -]?){13,19}(?!\d)")
_SECRET = re.compile(r"sk-ant-[A-Za-z0-9_\-]{8,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}")
_CTRL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f​-‏‪-‮⁦-⁩]")


def sanitize(text):
    """Clean the visitor message before it is stored, logged or sent to the model."""
    t = _CTRL.sub("", text or "").strip()[:MAX_LEN]
    t = _SECRET.sub("[secret removed]", t)
    t = _CARD.sub("[card number hidden]", t)
    return t


def for_prompt(text):
    """Neutralise characters that could break out of the <visitor_message> wrapper."""
    return text.replace("<", "‹").replace(">", "›")


def is_injection(text):
    return bool(_INJ.search(text or ""))


def rate_limited(msisdn):
    now, q = time.time(), _rate[msisdn]
    while q and now - q[0] > RATE_WINDOW:
        q.popleft()
    q.append(now)
    return len(q) > RATE_MAX


def reset():
    _rate.clear()


def safe_output(text):
    """Return a cleaned reply, or None when it must be blocked (prompt leak)."""
    if not text or CANARY in text or "visitor_message" in text.lower():
        return None
    t = _SECRET.sub("", text)
    return t.strip()[:1200]
