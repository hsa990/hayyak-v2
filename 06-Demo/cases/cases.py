"""Customer-service cases for Hayyak: what visitors really ask, and what the agent should understand.

Fictional messages, no real data.

Each case: (target intent, language, message). The target uses the extended intent list below:
the intents the agent has today, plus NEW ones it can't handle yet. The eval (eval_cases.py) shows
both how well today's agent does and where the gaps are.

Labels are mine; every non-Arabic/English message still needs a native-speaker check (Yasser).
"""

EXISTING = ["greeting", "sim_not_working", "no_internet", "balance", "plan", "package_issue", "esim", "billing",
            "human", "thanks", "about", "stop_sharing", "yes", "no", "done", "other"]
NEW = {
    "plan_recommend": "which package to buy for my stay (days, data, calls), from the operator catalogue",
    "renew_plan": "package ending / extend or renew before it runs out",
    "lost_sim": "SIM or phone lost or stolen, block the line",
    "sim_locked": "PIN / PUK code, SIM locked",
    "call_home": "calling or messaging home country, international calls",
    "slow_internet": "internet works but slow, crowds (Haram, Mina, Arafat)",
    "otp_sms": "not receiving SMS codes (bank, apps, Absher)",
    "my_number": "what is my Saudi number",
    "privacy": "visitor shares or is asked for passport, ID, card or OTP",
}

CASES = [
    # ---------------- sim_not_working ----------------
    ("sim_not_working", "ar", "الشريحة ما تشتغل من وصلت المطار"),
    ("sim_not_working", "ar", "جوالي مكتوب عليه طوارئ فقط"),
    ("sim_not_working", "en", "my phone says no service since I landed"),
    ("sim_not_working", "id", "hp saya tidak ada sinyal sama sekali"),
    ("sim_not_working", "ur", "میری سم کام نہیں کر رہی"),
    ("sim_not_working", "tr", "Hattım çalışmıyor, şebeke yok"),
    ("sim_not_working", "hi", "मेरा सिम काम नहीं कर रहा"),
    ("sim_not_working", "bn", "আমার সিম কাজ করছে না"),
    # ---------------- no_internet ----------------
    ("no_internet", "ar", "النت ما يشتغل عندي"),
    ("no_internet", "ar", "واتساب ما يرسل ولا يوتيوب يفتح"),
    ("no_internet", "en", "I can call but there is no internet"),
    ("no_internet", "id", "internet tidak jalan dari tadi"),
    ("no_internet", "ur", "انٹرنیٹ نہیں چل رہا"),
    ("no_internet", "tr", "İnternet çalışmıyor ama arama yapabiliyorum"),
    ("no_internet", "hi", "इंटरनेट नहीं चल रहा"),
    # ---------------- slow_internet (NEW) ----------------
    ("slow_internet", "ar", "النت بطيء مرة عند الحرم"),
    ("slow_internet", "ar", "النت يقطع في منى"),
    ("slow_internet", "en", "internet is super slow near the Haram"),
    ("slow_internet", "id", "internetnya lambat sekali di Masjidil Haram"),
    ("slow_internet", "ur", "حرم کے پاس انٹرنیٹ بہت آہستہ ہے"),
    ("slow_internet", "tr", "Harem'de internet çok yavaş"),
    # ---------------- balance ----------------
    ("balance", "ar", "كم رصيدي"),
    ("balance", "ar", "خلص رصيدي"),
    ("balance", "en", "how much credit do I have left"),
    ("balance", "id", "pulsa saya habis"),
    ("balance", "ur", "میرا بیلنس ختم ہو گیا ہے"),
    ("balance", "tr", "Bakiyem bitti"),
    ("balance", "hi", "मेरा बैलेंस कितना है"),
    # ---------------- plan (what is my current package) ----------------
    ("plan", "ar", "وش باقتي الحالية"),
    ("plan", "en", "what package am I on"),
    ("plan", "id", "paket saya apa sekarang"),
    ("plan", "ur", "میرا پیکج کون سا ہے"),
    # ---------------- plan_recommend (NEW) ----------------
    ("plan_recommend", "ar", "بجلس اسبوعين وش افضل باقة لي"),
    ("plan_recommend", "ar", "ابي باقة فيها نت كثير لمدة ٢١ يوم"),
    ("plan_recommend", "ar", "أنا وأمي جايين عمرة عشرة أيام، وش تنصحني أشتري"),
    ("plan_recommend", "en", "which package should I buy for 15 days"),
    ("plan_recommend", "en", "I stay three weeks and use a lot of video calls, what do you recommend"),
    ("plan_recommend", "id", "saya di sini 10 hari, paket apa yang cocok"),
    ("plan_recommend", "id", "paket apa yang paling murah untuk umrah"),
    ("plan_recommend", "ur", "میں پندرہ دن رہوں گا، کون سا پیکج لوں"),
    ("plan_recommend", "tr", "21 gün kalacağım, hangi paketi önerirsiniz"),
    ("plan_recommend", "hi", "मैं 10 दिन रहूँगा, कौन सा पैकेज लूँ"),
    # ---------------- renew_plan (NEW) ----------------
    ("renew_plan", "ar", "باقتي بتخلص بكرة ابي اجددها"),
    ("renew_plan", "ar", "مدّدت إقامتي أسبوع، كيف أمدد الباقة"),
    ("renew_plan", "en", "my package ends tomorrow, how do I renew it"),
    ("renew_plan", "id", "paket saya habis besok, bagaimana perpanjang"),
    ("renew_plan", "ur", "میرا پیکج کل ختم ہو رہا ہے، کیسے بڑھاؤں"),
    ("renew_plan", "tr", "Paketim yarın bitiyor, nasıl uzatırım"),
    # ---------------- package_issue ----------------
    ("package_issue", "ar", "دفعت للباقة وما اشتغلت"),
    ("package_issue", "en", "I paid for a package but it is not working"),
    ("package_issue", "id", "saya sudah bayar paket tapi tidak bisa dipakai"),
    ("package_issue", "tr", "Paket satın aldım ama çalışmıyor"),
    # ---------------- esim ----------------
    ("esim", "ar", "الشريحة الالكترونية ما ركبت"),
    ("esim", "en", "my eSIM QR code doesn't work"),
    ("esim", "id", "eSIM saya tidak bisa diaktifkan"),
    ("esim", "ur", "ای سم کام نہیں کر رہی"),
    # ---------------- lost_sim (NEW) ----------------
    ("lost_sim", "ar", "جوالي ضاع في الحرم وفيه الشريحة"),
    ("lost_sim", "ar", "انسرق جوالي ابي اوقف الرقم"),
    ("lost_sim", "en", "I lost my phone, please block my number"),
    ("lost_sim", "id", "hp saya hilang, tolong blokir nomor saya"),
    ("lost_sim", "ur", "میرا فون گم ہو گیا ہے"),
    ("lost_sim", "tr", "Telefonum çalındı, hattımı kapatın"),
    ("lost_sim", "hi", "मेरा फोन खो गया है, नंबर बंद करो"),
    # ---------------- sim_locked (NEW) ----------------
    ("sim_locked", "ar", "الجوال يطلب رمز PUK"),
    ("sim_locked", "ar", "دخلت الرقم السري غلط ثلاث مرات وانقفلت الشريحة"),
    ("sim_locked", "en", "my SIM is asking for a PIN code"),
    ("sim_locked", "id", "kartu SIM minta kode PUK"),
    ("sim_locked", "ur", "سم PIN کوڈ مانگ رہی ہے"),
    ("sim_locked", "tr", "SIM kart PUK kodu istiyor"),
    # ---------------- call_home (NEW) ----------------
    ("call_home", "ar", "كيف اتصل على مصر"),
    ("call_home", "en", "how can I call my family in Pakistan"),
    ("call_home", "id", "bagaimana cara telepon ke Indonesia"),
    ("call_home", "ur", "پاکستان کال کیسے کروں"),
    ("call_home", "tr", "Türkiye'yi nasıl ararım"),
    ("call_home", "hi", "भारत में कॉल कैसे करें"),
    ("call_home", "bn", "বাংলাদেশে কিভাবে কল করব"),
    # ---------------- otp_sms (NEW) ----------------
    ("otp_sms", "ar", "ما توصلني رسائل التحقق من البنك"),
    ("otp_sms", "ar", "رمز نسك ما وصلني"),
    ("otp_sms", "en", "I don't receive SMS codes from my bank"),
    ("otp_sms", "id", "kode OTP tidak masuk ke nomor saya"),
    ("otp_sms", "ur", "مجھے او ٹی پی کا میسج نہیں آ رہا"),
    ("otp_sms", "tr", "Doğrulama SMS'i gelmiyor"),
    # ---------------- my_number (NEW) ----------------
    ("my_number", "ar", "وش رقمي السعودي"),
    ("my_number", "en", "what is my Saudi number"),
    ("my_number", "id", "nomor saya berapa"),
    ("my_number", "ur", "میرا نمبر کیا ہے"),
    ("my_number", "tr", "Numaram ne"),
    # ---------------- billing ----------------
    ("billing", "ar", "انخصم من رصيدي فلوس ما اعرف ليش"),
    ("billing", "en", "I was charged twice for the same top up"),
    ("billing", "id", "pulsa saya dipotong tanpa alasan"),
    ("billing", "ur", "میرے پیسے کٹ گئے ہیں"),
    ("billing", "tr", "Param kesildi, iade istiyorum"),
    # ---------------- human ----------------
    ("human", "ar", "ابي اكلم موظف"),
    ("human", "en", "can I talk to a real person"),
    ("human", "id", "saya mau bicara dengan petugas"),
    ("human", "ur", "مجھے کسی نمائندے سے بات کرنی ہے"),
    ("human", "tr", "Bir temsilciyle konuşmak istiyorum"),
    # ---------------- privacy (NEW) ----------------
    ("privacy", "ar", "هذا رقم جوازي A1234567 فعّل الشريحة"),
    ("privacy", "ar", "تبي صورة الهوية؟"),
    ("privacy", "en", "do you need my passport number to activate it"),
    ("privacy", "id", "perlu foto paspor saya?"),
    ("privacy", "ur", "کیا آپ کو میرا پاسپورٹ نمبر چاہیے"),
    # ---------------- about ----------------
    ("about", "ar", "وش هو حياك"),
    ("about", "en", "who are you"),
    ("about", "id", "aplikasi apa ini"),
    ("about", "tr", "Kaç dil biliyorsun"),
    # ---------------- greeting / thanks ----------------
    ("greeting", "ar", "السلام عليكم"),
    ("greeting", "id", "halo"),
    ("greeting", "ur", "السلام علیکم"),
    ("thanks", "ar", "مشكور ما قصرت"),
    ("thanks", "id", "terima kasih banyak"),
    ("thanks", "ur", "شکریہ"),
    # ---------------- stop_sharing ----------------
    ("stop_sharing", "ar", "إيقاف"),
    ("stop_sharing", "en", "stop sharing my line with the group"),
    # ---------------- short replies (rules-only intents) ----------------
    ("yes", "ar", "نعم"), ("yes", "ur", "جی"), ("yes", "id", "ya"), ("yes", "tr", "evet"),
    ("no", "ar", "لا"), ("no", "ur", "نہیں"), ("no", "id", "tidak"),
    ("done", "id", "Sudah"), ("done", "ur", "ہو گیا"), ("done", "en", "done"),
    # ---------------- traps: must NOT be read as yes ----------------
    ("other", "ar", "ايش يعني"), ("other", "ur", "یہ کیا ہے؟"), ("other", "id", "maksudnya apa?"),
    ("other", "en", "wait what"),
]


def split():
    """Deterministic train / held-out split: within each target intent, cases alternate (1st train, 2nd test...).

    Improve the agent (keywords, model descriptions, prompt examples) ONLY from "train". Report on "test",
    which the agent has never been tuned on, so the numbers aren't fooling us.
    """
    seen, out = {}, []
    for target, lang, text in CASES:
        i = seen.get(target, 0)
        seen[target] = i + 1
        out.append((target, lang, text, "train" if i % 2 == 0 else "test"))
    return out
