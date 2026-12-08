"""Keyword intent rules per language. The local model (llm.py) is asked only when these rules return 'other'.

yes / no / done / stop_sharing come ONLY from these rules (they move money or change consent).
"done" ("sudah", "ہو گیا") means "I did it", not "yes": it used to be in the yes list, so "sudah" charged a
pending top-up (found on #27). It now leads where the old "yes" led, except that it never confirms an offer.
"""
import re

INTENTS = ["greeting", "esim", "billing", "stop_sharing", "sim_not_working", "no_internet", "package_issue", "balance", "plan", "about", "yes", "no", "human", "thanks", "done", "other"]

KW = {
    # eSIM problems get their own diagnosis tree (support check, carrier lock, one-time QR code)
    "esim": ["esim", "e-sim", "اي سيم", "إي سيم", "ايسيم", "الشريحة الإلكترونية", "الشريحة الالكترونية", "شريحة إلكترونية",
             "شريحة الكترونية", "باركود", "رمز qr", "كود qr", "ای سم", "ای سیم", "qr code", "qr kod", "kode qr"],
    # Money disputes always go to a person (report §5: refunds, unexpected charges, bill disputes)
    "billing": ["استرداد", "استرجاع", "رجعوا فلوسي", "ارجاع المبلغ", "إرجاع المبلغ", "انخصم", "خصموا", "خصم من رصيدي", "فاتورة",
                "اعتراض على", "refund", "overcharged", "charged me", "charged twice", "deducted", "money back", "billing", "dispute",
                "pengembalian dana", "uang kembali", "dipotong", "tagihan", "ریفنڈ", "پیسے کٹ", "کٹ گئے", "پیسے واپس",
                "iade", "param kesildi", "fazla ücret", "fatura", "रिफंड", "पैसे कट", "पैसे वापस"],
    # One word stops sharing line status with the group (report §14: consent can be withdrawn any time)
    "stop_sharing": ["إيقاف المشاركة", "ايقاف المشاركة", "أوقف المشاركة", "اوقف المشاركة", "stop sharing", "berhenti berbagi",
                     "شیئرنگ بند", "paylaşımı durdur", "शेयर करना बंद"],
    "package_issue": ["دفعت", "اشتريت باقة", "اشتركت في باقة", "شريت باقة", "paid", "bought a package", "bought a plan", "purchased",
                      "sudah bayar", "beli paket", "membeli paket", "پیسے دیے", "پیکج خریدا", "پیکیج لیا", "ödedim", "satın aldım",
                      "paket aldım", "पैसे दिए", "पैकेज लिया", "पैकेज खरीदा", "j'ai payé", "habe bezahlt", "pagué", "заплатил", "买了套餐", "付了钱"],
    "about": ["حياك", "حيّاك", "hayyak", "تطبيق", "التطبيق", "خدمات", "خدماتكم", "what is this app", "what is this", "your services",
              "aplikasi apa", "layanan", "ایپ", "سروس", "uygulama", "hizmet", "ऐप", "सेवाएं", "كم لغة", "اي لغة", "أي لغة", "وش لغات", "لغات", "من أنت", "مين انت", "وش انت", "how many languages", "which languages",
              "what languages", "who are you", "what can you do", "berapa bahasa", "bahasa apa", "siapa kamu", "kitni zabanen",
              "کتنی زبانیں", "کون سی زبان", "آپ کون", "kaç dil", "hangi dil", "kimsin", "कितनी भाषा", "कौन सी भाषा", "आप कौन",
              "combien de langues", "wie viele sprachen", "cuántos idiomas", "сколько языков", "几种语言", "چند زبان"],
    "yes": ["نعم", "ايه", "إيه", "اي", "أكيد", "تمام", "موافق", "جی", "جي", "ہاں", "ہاں جی", "بله", "آره", "ya", "iya", "boleh",
            "yes", "ok", "okay", "sure", "evet", "tamam", "olur", "हाँ", "हां", "जी", "ठीक है", "হ্যাঁ", "eh", "oui",
            "ja", "sí", "si", "да", "是", "好", "yup", "yeah"],
    "no": ["لا", "لأ", "نہیں", "نه", "خیر", "tidak", "nggak", "gak", "tak", "no", "nope", "hayır", "istemiyorum",
           "नहीं", "না", "a'a", "non", "nein", "нет", "不", "belum"],
    # Short "I did it" after a step (Siti back from the counter). Checked only in short messages, like yes/no,
    # so "میرا بیلنس ختم ہو گیا ہے" stays "balance".
    "done": ["sudah", "udah", "selesai", "done", "finished", "ہو گیا", "ہوگیا"],
    "human": ["موظف", "انسان", "بشري", "كلم احد", "نمائندہ", "agent", "human", "petugas", "orang", "temsilci", "insan",
              "प्रतिनिधि", "इंसान", "real person", "a person", "representative", "customer service", "someone real",
              "خدمة العملاء", "کسی بندے", "کسٹمر سروس", "किसी से बात", "মানুষ", "প্রতিনিধি", "কাস্টমার সার্ভিস"],
    "thanks": ["شكرا", "شكراً", "مشكور", "يعطيك العافية", "شکریہ", "جزاک اللہ", "terima kasih", "makasih", "thank", "thanks",
               "teşekkür", "sağol", "धन्यवाद", "शुक्रिया", "merci", "danke", "gracias", "спасибо", "谢谢", "মধন্যবাদ", "ধন্যবাদ", "na gode", "مرسی"],
    "greeting": ["السلام", "مرحبا", "هلا", "اهلا", "assalam", "salam", "halo", "hello", "hi ", "merhaba", "selam",
                 "नमस्ते", "सलाम", "bonjour", "hallo", "hola", "привет", "你好", "sannu", "سلام"],
    "balance": ["رصيد", "الرصيد", "شحن", "اشحن", "خلص", "نفد", "بیلنس", "بیلینس", "ری چارج", "ختم", "پیسے", "pulsa", "isi ulang",
                "kredit", "balance", "credit", "top up", "topup", "recharge", "bakiye", "kontör", "yükle", "bitti", "बैलेंस",
                "रिचार्ज", "खत्म", "ব্যালেন্স", "রিচার্জ", "crédit", "guthaben", "saldo", "баланс", "余额", "充值", "kudi", "شارژ"],
    "no_internet": ["انترنت", "إنترنت", "الإنترنت", "النت", "نت ", "بيانات", "انٹرنیٹ", "نیٹ", "ڈیٹا", "internet", "data",
                    "kuota", "sinyal", "wifi", "veri", "इंटरनेट", "नेट", "डेटा", "ইন্টারনেট", "интернет", "上网", "网络",
                    "intanet", "اینترنت", "won't load", "wont load", "not loading", "doesn't load", "doesnt load", "no signal"],
    "plan": ["باقة", "باقه", "باقات", "عرض", "پیکج", "پیکیج", "paket", "package", "plan", "bundle", "tarife", "पैकेज",
             "प्लान", "forfait", "tarif", "paquete", "тариф", "套餐", "بسته"],
    "sim_not_working": ["الشريحة", "شريحة", "الشريحه", "الخط", "ما تشتغل", "ما يشتغل", "لا تعمل", "سم", "سِم", "لائن",
                        "کام نہیں", "kartu", "sim", "tidak bisa", "nomor", "tidak aktif", "hat", "hattım", "çalışmıyor",
                        "सिम", "लाइन", "काम नहीं", "নেটওয়ার্ক", "সিম", "carte", "puce", "karte", "tarjeta", "сим", "卡",
                        "katin", "layin", "سیم", "کار نمی"],
}


def _norm(text):
    return " " + re.sub(r"\s+", " ", (text or "").replace("İ", "i").lower()).strip() + " "


def _has(t, kw):
    if re.search(r"[a-z]", kw) and len(kw) <= 4:          # short Latin words: whole-word match
        return re.search(rf"(?<![a-zà-ÿğşı']){re.escape(kw.strip())}(?![a-zà-ÿğşı'])", t) is not None
    return kw in t


_CJK = re.compile(r"[㐀-鿿]")


def _whole(t, kw):
    """Whole-word match in any script (CJK has no spaces, so it keeps substring matching).

    Used for the short confirmations, where a substring match moves money: "اي" (yes) inside "ايش يعني"
    ("what do you mean?") charged a pending offer, and "لا" (no) inside "السلام" declined one.
    """
    kw = kw.strip()
    if _CJK.search(kw):
        return kw in t
    return re.search(rf"(?<!\w){re.escape(kw)}(?!\w)", t) is not None


STOP_WORDS = {"إيقاف", "ايقاف", "stop", "berhenti", "durdur", "روکیں", "रोकें"}


def detect(text):
    """Return the most likely intent from keywords (offline)."""
    t = _norm(text)
    words = t.split()
    if len(words) == 1 and words[0].strip(".!،") in STOP_WORDS:
        return "stop_sharing"
    # Short confirmations first ("جی", "ya", "evet")
    if len(words) <= 3:
        for intent in ("no", "yes", "done"):
            if any(_whole(t, k) for k in KW[intent]):
                if intent == "no" and len(words) > 1 and any(_has(t, k) for k in KW["sim_not_working"] + KW["no_internet"]):
                    break
                return intent
    for intent in ("human", "billing", "stop_sharing", "esim", "about", "package_issue", "balance", "no_internet", "sim_not_working", "plan", "thanks", "greeting"):
        if any(_has(t, k) for k in KW[intent]):
            # "internet" + "habis/ختم" → balance wins (internet stopped because balance ran out)
            return intent
    return "other"
