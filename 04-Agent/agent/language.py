"""Offline language detection for the 15 Hayyak languages (no internet, no model needed).

Script first (Devanagari, Bengali, Cyrillic, CJK, Arabic-script family), then keyword scoring for Latin scripts.
Short replies such as "ya", "جی", "ok" keep the visitor's previous language.
"""
import re

LANGS = {
    "ar": "العربية", "ur": "الأردية", "id": "الإندونيسية", "tr": "التركية", "hi": "الهندية", "en": "الإنجليزية",
    "bn": "البنغالية", "ha": "الهوسا", "fa": "الفارسية", "fr": "الفرنسية", "ms": "الملايوية",
    "ru": "الروسية", "zh": "الصينية", "de": "الألمانية", "es": "الإسبانية",
}
NATIVE = {
    "ar": "العربية", "ur": "اردو", "id": "Bahasa Indonesia", "tr": "Türkçe", "hi": "हिन्दी", "en": "English",
    "bn": "বাংলা", "ha": "Hausa", "fa": "فارسی", "fr": "Français", "ms": "Bahasa Melayu",
    "ru": "Русский", "zh": "中文", "de": "Deutsch", "es": "Español",
}

URDU_ONLY = set("ےںٹڈڑھہۓۃ")
PERSIAN_LETTERS = set("پچژگ")
URDU_WORDS = {"میرا", "میری", "ہے", "نہیں", "کام", "جی", "بیلنس", "انٹرنیٹ", "ہو", "گیا", "کر", "رہا", "رہی", "سم", "کیا"}
PERSIAN_WORDS = {"است", "نمی", "کند", "من", "سیم", "کارت", "اینترنت", "ندارم", "بله", "خیر", "شارژ", "تمام", "شده", "چطور"}

LATIN_KEYWORDS = {
    "id": "saya tidak bisa kartu pulsa habis internet jalan sudah ya tolong nomor kuota bagaimana belum aktif dipakai mau isi terima kasih selamat paket kenapa",
    "ms": "saya tak boleh kad talian kredit sudah ya tolong nombor bagaimana belum aktif nak tambah terima kasih kenapa tidak berfungsi",
    "tr": "benim hattım çalışmıyor internet bakiye evet hayır yok sim kart lütfen teşekkür ederim merhaba nasıl paket bitti yükle",
    "en": "my sim is not working the internet no balance yes please help phone card credit data hello thanks what how top up package plan",
    "fr": "ma carte ne fonctionne pas internet crédit oui non merci bonjour mon téléphone puce aide forfait",
    "de": "meine karte funktioniert nicht internet guthaben ja nein danke hallo mein handy hilfe tarif",
    "es": "mi tarjeta no funciona internet saldo sí no gracias hola mi teléfono ayuda plan",
    "ha": "ina katin waya ba yana aiki kudi na eh a'a don allah sannu yaya intanet layin wayata baya",
}
SPECIAL = {"tr": set("ğşıİĞŞ"), "de": set("äßÄ"), "es": set("ñ¿¡"), "fr": set("éèêàçù")}
YES_NO = {"ya", "iya", "yes", "ok", "okay", "evet", "hayır", "tidak", "no", "nein", "ja", "oui", "non", "si", "sí",
          "eh", "jee", "ji", "haan", "han", "sudah", "belum", "da", "net", "tamam", "nggak", "gak", "tak", "boleh"}


def _script(text):
    if re.search(r"[ऀ-ॿ]", text):
        return "hi"
    if re.search(r"[ঀ-৿]", text):
        return "bn"
    if re.search(r"[Ѐ-ӿ]", text):
        return "ru"
    if re.search(r"[一-鿿]", text):
        return "zh"
    if re.search(r"[؀-ۿ]", text):
        return "arabic"
    return "latin"


def _arabic_family(text):
    chars, words = set(text), set(re.findall(r"[؀-ۿ]+", text))
    if chars & URDU_ONLY or len(words & URDU_WORDS) >= 1 and words & {"ہے", "میرا", "میری", "نہیں", "جی", "رہا", "رہی", "گیا"}:
        return "ur"
    if words & PERSIAN_WORDS and not chars & URDU_ONLY:
        return "fa"
    if chars & PERSIAN_LETTERS and not words & {"الشريحة", "شريحة", "رصيد", "الإنترنت", "نعم"}:
        return "fa"
    return "ar"


def detect(text, previous=None):
    """Return (language_code, confident: bool)."""
    t = (text or "").strip()
    if not t:
        return previous or "en", False
    sc = _script(t)
    if sc == "arabic":
        lang = _arabic_family(t)
        if previous == "ur" and lang == "ar" and len(t.split()) <= 2:
            return "ur", True          # "جی" / "ٹھیک" style short replies
        if previous == "fa" and lang == "ar" and len(t.split()) <= 2:
            return "fa", True
        return lang, True
    if sc != "latin":
        return sc, True
    words = re.findall(r"[a-zA-ZÀ-ÿğşıİĞŞçÇöÖüÜ']+", t.replace("İ", "i").lower())
    if previous and len(words) <= 2 and all(w in YES_NO for w in words):
        return previous, True
    scores = {}
    for lang, kw in LATIN_KEYWORDS.items():
        vocab = set(kw.split())
        scores[lang] = sum(1 for w in words if w in vocab)
    for lang, chars in SPECIAL.items():
        if set(t) & chars:
            scores[lang] = scores.get(lang, 0) + 2
    # Malay vs Indonesian: Malay-only markers
    if {"tak", "kad", "talian", "nak", "boleh", "nombor"} & set(words):
        scores["ms"] += 2
    if {"tidak", "bisa", "kartu", "pulsa", "kuota", "nggak", "gak"} & set(words):
        scores["id"] += 2
    best = max(scores, key=scores.get)
    if scores[best] == 0:
        return previous or "en", False
    return best, scores[best] >= 2 or len(words) <= 3
