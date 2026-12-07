"""Ready replies per diagnosis — work fully offline.

Template languages (offline, reviewed): ar, en, id, ur, tr, hi.
Other languages (bn, ha, fa, fr, ms, ru, zh, de, es) are written by the Claude API from the English
template; without an API key they fall back to English.
Placeholders: {name} {balance} {data_gb} {plan} {amount}
"""

TEMPLATE_LANGS = ("ar", "en", "id", "ur", "tr", "hi")

T = {
    "greeting": {
        "en": "Welcome to Saudi Arabia, {name}! I'm Hayyak, your SIM assistant. Tell me what's wrong with your line and I'll help in your language.",
        "ar": "أهلاً بك في المملكة يا {name}! أنا حيّاك، مساعدك لشريحة الجوال. أخبرني بالمشكلة وسأساعدك بلغتك.",
        "id": "Selamat datang di Arab Saudi, {name}! Saya Hayyak, asisten kartu SIM Anda. Ceritakan masalahnya, saya bantu dalam bahasa Anda.",
        "ur": "سعودی عرب میں خوش آمدید، {name}! میں حیّاک ہوں، آپ کا سم اسسٹنٹ۔ اپنا مسئلہ بتائیں، میں آپ کی زبان میں مدد کروں گا۔",
        "tr": "Suudi Arabistan'a hoş geldiniz, {name}! Ben Hayyak, SIM kart asistanınızım. Sorununuzu yazın, size kendi dilinizde yardımcı olayım.",
        "hi": "सऊदी अरब में आपका स्वागत है, {name}! मैं हय्याक हूँ, आपका सिम सहायक। अपनी समस्या बताइए, मैं आपकी भाषा में मदद करूँगा।",
    },
    "registration_pending": {
        "en": "I checked your line: it is not active yet because registration isn't finished. Please go to the operator counter (at the airport or the nearest branch) with your passport. It takes about 5 minutes. I'll message you as soon as it's active.",
        "ar": "تحققت من خطك: لم يُفعّل بعد لأن التسجيل لم يكتمل. توجّه إلى منفذ المشغل في المطار أو أقرب فرع ومعك جواز السفر، ويستغرق ذلك نحو 5 دقائق. سأراسلك فور تفعيل الخط.",
        "id": "Saya sudah cek nomor Anda: belum aktif karena pendaftaran belum selesai. Silakan ke loket operator (di bandara atau cabang terdekat) dengan membawa paspor. Hanya sekitar 5 menit. Saya akan kabari begitu nomor Anda aktif.",
        "ur": "میں نے آپ کی لائن چیک کی ہے: یہ ابھی فعال نہیں ہوئی کیونکہ رجسٹریشن مکمل نہیں ہوئی۔ براہ کرم اپنا پاسپورٹ لے کر آپریٹر کے کاؤنٹر (ایئرپورٹ یا قریبی برانچ) پر جائیں، تقریباً 5 منٹ لگیں گے۔ لائن فعال ہوتے ہی میں آپ کو پیغام بھیجوں گا۔",
        "tr": "Hattınızı kontrol ettim: kayıt tamamlanmadığı için henüz aktif değil. Lütfen pasaportunuzla operatör gişesine (havalimanında veya en yakın şubede) gidin, yaklaşık 5 dakika sürer. Hattınız aktif olur olmaz size mesaj göndereceğim.",
        "hi": "मैंने आपकी लाइन जाँची: रजिस्ट्रेशन पूरा न होने के कारण यह अभी चालू नहीं है। कृपया अपना पासपोर्ट लेकर ऑपरेटर के काउंटर (एयरपोर्ट या नज़दीकी ब्रांच) पर जाइए, लगभग 5 मिनट लगेंगे। लाइन चालू होते ही मैं आपको संदेश भेजूँगा।",
    },
    "prearrival_ready": {
        "en": "Your line is already prepared, {name}. It will activate automatically when you land in Saudi Arabia. Keep your phone on after landing.",
        "ar": "خطك جاهز مسبقاً يا {name}، وسيُفعّل تلقائياً عند وصولك إلى المملكة. أبقِ جوالك مفتوحاً بعد الهبوط.",
        "id": "Nomor Anda sudah disiapkan, {name}. Nomor akan aktif otomatis saat Anda tiba di Arab Saudi. Biarkan ponsel menyala setelah mendarat.",
        "ur": "آپ کی لائن پہلے سے تیار ہے، {name}۔ سعودی عرب پہنچتے ہی یہ خود بخود فعال ہو جائے گی۔ لینڈنگ کے بعد فون آن رکھیں۔",
        "tr": "Hattınız önceden hazırlandı, {name}. Suudi Arabistan'a indiğinizde otomatik olarak aktif olacak. İnişten sonra telefonunuzu açık tutun.",
        "hi": "आपकी लाइन पहले से तैयार है, {name}। सऊदी अरब पहुँचते ही यह अपने आप चालू हो जाएगी। उतरने के बाद फ़ोन चालू रखें।",
    },
    "activated_ok": {
        "en": "Great news, {name}! Your line is now active ✅ Balance: {balance} SAR, data: {data_gb} GB. Welcome!",
        "ar": "أبشر يا {name}! خطك يعمل الآن ✅ الرصيد: {balance} ريال، والبيانات: {data_gb} جيجابايت. حيّاك الله!",
        "id": "Kabar baik, {name}! Nomor Anda sudah aktif ✅ Pulsa: {balance} SAR, kuota: {data_gb} GB. Selamat datang!",
        "ur": "خوشخبری، {name}! آپ کی لائن اب فعال ہے ✅ بیلنس: {balance} ریال، ڈیٹا: {data_gb} جی بی۔ خوش آمدید!",
        "tr": "Müjde, {name}! Hattınız artık aktif ✅ Bakiye: {balance} SAR, internet: {data_gb} GB. Hoş geldiniz!",
        "hi": "खुशखबरी, {name}! आपकी लाइन अब चालू है ✅ बैलेंस: {balance} रियाल, डेटा: {data_gb} GB। स्वागत है!",
    },
    "arrival_welcome": {
        "en": "Welcome to Saudi Arabia, {name}! ✈️ Your line activated automatically on landing ✅ Balance: {balance} SAR, data: {data_gb} GB. No counter, no queue.",
        "ar": "حيّاك في المملكة يا {name}! ✈️ فُعّل خطك تلقائياً عند الهبوط ✅ الرصيد: {balance} ريال، والبيانات: {data_gb} جيجابايت. بلا منفذ ولا طابور.",
        "id": "Selamat datang di Arab Saudi, {name}! ✈️ Nomor Anda aktif otomatis saat mendarat ✅ Pulsa: {balance} SAR, kuota: {data_gb} GB. Tanpa loket, tanpa antre.",
        "ur": "سعودی عرب میں خوش آمدید، {name}! ✈️ لینڈنگ پر آپ کی لائن خود بخود فعال ہو گئی ✅ بیلنس: {balance} ریال، ڈیٹا: {data_gb} جی بی۔ نہ کاؤنٹر، نہ قطار۔",
        "tr": "Suudi Arabistan'a hoş geldiniz, {name}! ✈️ Hattınız inişte otomatik olarak aktif oldu ✅ Bakiye: {balance} SAR, internet: {data_gb} GB. Gişe yok, kuyruk yok.",
        "hi": "सऊदी अरब में आपका स्वागत है, {name}! ✈️ उतरते ही आपकी लाइन अपने आप चालू हो गई ✅ बैलेंस: {balance} रियाल, डेटा: {data_gb} GB। न काउंटर, न कतार।",
    },
    "balance_offer": {
        "en": "Your balance has run out ({balance} SAR), so internet and calls stopped. Shall I add a {amount} SAR top-up to your line now? Reply yes or no.",
        "ar": "رصيدك نفد ({balance} ريال)، لذلك توقف الإنترنت والاتصال. هل أشحن خطك الآن بـ {amount} ريالاً؟ أجب بنعم أو لا.",
        "id": "Pulsa Anda habis ({balance} SAR), jadi internet dan telepon berhenti. Mau saya isi pulsa {amount} SAR sekarang? Jawab ya atau tidak.",
        "ur": "آپ کا بیلنس ختم ہو گیا ہے ({balance} ریال)، اس لیے انٹرنیٹ اور کالز بند ہو گئی ہیں۔ کیا میں ابھی آپ کی لائن میں {amount} ریال کا ری چارج کر دوں؟ جی یا نہیں میں جواب دیں۔",
        "tr": "Bakiyeniz bitti ({balance} SAR), bu yüzden internet ve aramalar durdu. Hattınıza şimdi {amount} SAR yükleyeyim mi? Evet veya hayır diye cevap verin.",
        "hi": "आपका बैलेंस खत्म हो गया है ({balance} रियाल), इसलिए इंटरनेट और कॉल बंद हो गए हैं। क्या मैं अभी आपकी लाइन में {amount} रियाल का रिचार्ज कर दूँ? हाँ या नहीं में जवाब दें।",
    },
    "low_balance_proactive": {
        "en": "Hello {name}, your balance just ran out, so your internet stopped. Shall I add a {amount} SAR top-up now? Reply yes or no.",
        "ar": "مرحباً {name}، نفد رصيدك للتو فتوقف الإنترنت. هل أشحن خطك الآن بـ {amount} ريالاً؟ أجب بنعم أو لا.",
        "id": "Halo {name}, pulsa Anda baru saja habis sehingga internet berhenti. Mau saya isi pulsa {amount} SAR sekarang? Jawab ya atau tidak.",
        "ur": "السلام علیکم {name}، آپ کا بیلنس ابھی ختم ہو گیا ہے اس لیے انٹرنیٹ بند ہو گیا ہے۔ کیا میں ابھی {amount} ریال کا ری چارج کر دوں؟ جی یا نہیں میں جواب دیں۔",
        "tr": "Merhaba {name}, bakiyeniz az önce bitti ve internetiniz durdu. Şimdi {amount} SAR yükleyeyim mi? Evet veya hayır diye cevap verin.",
        "hi": "अस्सलामु अलैकुम {name}, आपका बैलेंस अभी खत्म हो गया है, इसलिए इंटरनेट बंद हो गया है। क्या मैं अभी {amount} रियाल का रिचार्ज कर दूँ? हाँ या नहीं में जवाब दें।",
    },
    "balance_ok": {
        "en": "Your line is active. Balance: {balance} SAR, data left: {data_gb} GB.",
        "ar": "خطك يعمل. الرصيد: {balance} ريال، والبيانات المتبقية: {data_gb} جيجابايت.",
        "id": "Nomor Anda aktif. Pulsa: {balance} SAR, sisa kuota: {data_gb} GB.",
        "ur": "آپ کی لائن فعال ہے۔ بیلنس: {balance} ریال، باقی ڈیٹا: {data_gb} جی بی۔",
        "tr": "Hattınız aktif. Bakiye: {balance} SAR, kalan internet: {data_gb} GB.",
        "hi": "आपकी लाइन चालू है। बैलेंस: {balance} रियाल, बचा डेटा: {data_gb} GB।",
    },
    "topup_done": {
        "en": "Done ✅ {amount} SAR was added. New balance: {balance} SAR, data: {data_gb} GB. Your internet is back.",
        "ar": "تم ✅ أُضيف {amount} ريالاً. الرصيد الجديد: {balance} ريال، والبيانات: {data_gb} جيجابايت. عاد الإنترنت.",
        "id": "Selesai ✅ Pulsa {amount} SAR sudah masuk. Pulsa baru: {balance} SAR, kuota: {data_gb} GB. Internet Anda sudah kembali.",
        "ur": "ہو گیا ✅ {amount} ریال شامل کر دیے گئے۔ نیا بیلنس: {balance} ریال، ڈیٹا: {data_gb} جی بی۔ آپ کا انٹرنیٹ بحال ہو گیا ہے۔",
        "tr": "Tamam ✅ {amount} SAR yüklendi. Yeni bakiye: {balance} SAR, internet: {data_gb} GB. İnternetiniz geri geldi.",
        "hi": "हो गया ✅ {amount} रियाल जोड़ दिए गए। नया बैलेंस: {balance} रियाल, डेटा: {data_gb} GB। आपका इंटरनेट वापस आ गया है।",
    },
    "topup_failed": {
        "en": "I couldn't complete the top-up right now. I've passed your request to a customer service agent.",
        "ar": "تعذّر إتمام الشحن الآن، وحوّلت طلبك إلى موظف خدمة العملاء.",
        "id": "Isi pulsa belum berhasil saat ini. Permintaan Anda sudah saya teruskan ke petugas layanan pelanggan.",
        "ur": "ابھی ری چارج مکمل نہیں ہو سکا۔ میں نے آپ کی درخواست کسٹمر سروس کے نمائندے کو بھیج دی ہے۔",
        "tr": "Yükleme şu anda tamamlanamadı. Talebinizi müşteri hizmetleri temsilcisine ilettim.",
        "hi": "अभी रिचार्ज पूरा नहीं हो सका। मैंने आपका अनुरोध ग्राहक सेवा प्रतिनिधि को भेज दिया है।",
    },
    "apn": {
        "en": "Your line and balance are fine, so it's a phone setting. Please: 1) Turn on Mobile Data. 2) Choose the Saudi SIM for data. 3) Turn Airplane mode on, then off. 4) If it still doesn't work, restart the phone.",
        "ar": "خطك ورصيدك سليمان، فالمشكلة في إعدادات الجوال. اتبع الخطوات: 1) فعّل بيانات الجوال. 2) اختر الشريحة السعودية للبيانات. 3) شغّل وضع الطيران ثم أطفئه. 4) إن لم يعمل، أعد تشغيل الجوال.",
        "id": "Nomor dan pulsa Anda normal, jadi masalahnya di pengaturan ponsel. Silakan: 1) Nyalakan Data Seluler. 2) Pilih kartu SIM Saudi untuk data. 3) Nyalakan Mode Pesawat, lalu matikan. 4) Jika masih belum bisa, nyalakan ulang ponsel.",
        "ur": "آپ کی لائن اور بیلنس ٹھیک ہیں، مسئلہ فون کی سیٹنگ میں ہے۔ براہ کرم: 1) موبائل ڈیٹا آن کریں۔ 2) ڈیٹا کے لیے سعودی سم منتخب کریں۔ 3) ایئرپلین موڈ آن کر کے پھر بند کریں۔ 4) پھر بھی کام نہ کرے تو فون ری اسٹارٹ کریں۔",
        "tr": "Hattınız ve bakiyeniz sorunsuz, sorun telefon ayarlarında. Lütfen: 1) Mobil Veriyi açın. 2) Veri için Suudi SIM kartı seçin. 3) Uçak modunu açıp kapatın. 4) Hâlâ çalışmazsa telefonu yeniden başlatın.",
        "hi": "आपकी लाइन और बैलेंस ठीक हैं, समस्या फ़ोन की सेटिंग में है। कृपया: 1) मोबाइल डेटा चालू करें। 2) डेटा के लिए सऊदी सिम चुनें। 3) एयरप्लेन मोड चालू करके फिर बंद करें। 4) फिर भी न चले तो फ़ोन रीस्टार्ट करें।",
    },
    "suspended": {
        "en": "Your line is suspended by the operator's system, and only a customer service agent can fix this. I've sent your case to an agent with a full summary in Arabic, so you won't need to explain again. They will contact you shortly.",
        "ar": "خطك موقوف من نظام المشغل، ولا يحل ذلك إلا موظف خدمة العملاء. أرسلت حالتك إلى موظف مع ملخص كامل بالعربية، فلن تحتاج إلى إعادة الشرح، وسيتواصل معك قريباً.",
        "id": "Nomor Anda diblokir sementara oleh sistem operator, dan hanya petugas layanan pelanggan yang bisa memperbaikinya. Kasus Anda sudah saya kirim ke petugas lengkap dengan ringkasan dalam bahasa Arab, jadi Anda tidak perlu menjelaskan ulang. Mereka akan segera menghubungi Anda.",
        "ur": "آپ کی لائن آپریٹر کے سسٹم نے معطل کر دی ہے، اور اسے صرف کسٹمر سروس کا نمائندہ ٹھیک کر سکتا ہے۔ میں نے آپ کا کیس عربی خلاصے کے ساتھ نمائندے کو بھیج دیا ہے، آپ کو دوبارہ وضاحت نہیں کرنی پڑے گی۔ وہ جلد آپ سے رابطہ کریں گے۔",
        "tr": "Hattınız operatör sistemi tarafından askıya alındı ve bunu yalnızca bir müşteri hizmetleri temsilcisi çözebilir. Durumunuzu Arapça bir özetle temsilciye ilettim, tekrar anlatmanıza gerek yok. Kısa süre içinde sizinle iletişime geçecekler.",
        "hi": "आपकी लाइन ऑपरेटर के सिस्टम ने निलंबित कर दी है, और इसे केवल ग्राहक सेवा प्रतिनिधि ही ठीक कर सकता है। मैंने आपका मामला अरबी सारांश के साथ प्रतिनिधि को भेज दिया है, आपको दोबारा समझाना नहीं पड़ेगा। वे जल्द ही आपसे संपर्क करेंगे।",
    },
    "plan": {
        "en": "Your current package: {plan}. Balance: {balance} SAR. If you need more data, I can add 20, 30 or 50 SAR to your line.",
        "ar": "باقتك الحالية: {plan}. الرصيد: {balance} ريال. إن احتجت بيانات أكثر أستطيع شحن خطك بـ 20 أو 30 أو 50 ريالاً.",
        "id": "Paket Anda saat ini: {plan}. Pulsa: {balance} SAR. Jika butuh kuota lebih, saya bisa isi 20, 30, atau 50 SAR.",
        "ur": "آپ کا موجودہ پیکج: {plan}۔ بیلنس: {balance} ریال۔ مزید ڈیٹا چاہیے تو میں 20، 30 یا 50 ریال کا ری چارج کر سکتا ہوں۔",
        "tr": "Mevcut paketiniz: {plan}. Bakiye: {balance} SAR. Daha fazla internet gerekirse hattınıza 20, 30 veya 50 SAR yükleyebilirim.",
        "hi": "आपका मौजूदा पैकेज: {plan}। बैलेंस: {balance} रियाल। ज़्यादा डेटा चाहिए तो मैं 20, 30 या 50 रियाल का रिचार्ज कर सकता हूँ।",
    },
    "declined": {
        "en": "No problem. Tell me whenever you want to top up.",
        "ar": "لا مشكلة. أخبرني متى أردت الشحن.",
        "id": "Baik, tidak apa-apa. Kabari saya kapan saja jika ingin isi pulsa.",
        "ur": "کوئی بات نہیں۔ جب ری چارج کرنا ہو مجھے بتا دیں۔",
        "tr": "Sorun değil. Yükleme yapmak istediğinizde bana yazın.",
        "hi": "कोई बात नहीं। जब रिचार्ज करना हो, मुझे बता दीजिए।",
    },
    "thanks": {
        "en": "You're welcome! I'm here any time. Have a blessed trip 🤲",
        "ar": "العفو! أنا هنا في أي وقت. رحلة مباركة 🤲",
        "id": "Sama-sama! Saya siap membantu kapan saja. Semoga ibadah Anda lancar 🤲",
        "ur": "آپ کا بہت شکریہ! میں ہر وقت حاضر ہوں۔ آپ کا سفر مبارک ہو 🤲",
        "tr": "Rica ederim! Her zaman buradayım. Hayırlı yolculuklar 🤲",
        "hi": "आपका स्वागत है! मैं हर समय यहाँ हूँ। आपकी यात्रा मुबारक हो 🤲",
    },
    "unknown": {
        "en": "Sorry, I didn't fully understand. Is your problem: the SIM not working, no internet, or balance?",
        "ar": "عذراً، لم أفهم تماماً. هل المشكلة: الشريحة لا تعمل، أم لا يوجد إنترنت، أم الرصيد؟",
        "id": "Maaf, saya belum paham. Apakah masalahnya: kartu SIM tidak bisa dipakai, internet tidak jalan, atau pulsa?",
        "ur": "معذرت، میں پوری طرح سمجھ نہیں سکا۔ کیا مسئلہ یہ ہے: سم کام نہیں کر رہی، انٹرنیٹ نہیں چل رہا، یا بیلنس؟",
        "tr": "Özür dilerim, tam anlayamadım. Sorununuz şunlardan hangisi: SIM kart çalışmıyor, internet yok, yoksa bakiye mi?",
        "hi": "माफ़ कीजिए, मैं पूरी तरह समझ नहीं पाया। क्या समस्या यह है: सिम काम नहीं कर रहा, इंटरनेट नहीं चल रहा, या बैलेंस?",
    },
    "human": {
        "en": "I've sent your request to a customer service agent with a summary in Arabic. They will contact you shortly.",
        "ar": "أرسلت طلبك إلى موظف خدمة العملاء مع ملخص بالعربية، وسيتواصل معك قريباً.",
        "id": "Permintaan Anda sudah saya kirim ke petugas layanan pelanggan dengan ringkasan dalam bahasa Arab. Mereka akan segera menghubungi Anda.",
        "ur": "میں نے آپ کی درخواست عربی خلاصے کے ساتھ کسٹمر سروس کے نمائندے کو بھیج دی ہے۔ وہ جلد آپ سے رابطہ کریں گے۔",
        "tr": "Talebinizi Arapça bir özetle müşteri hizmetleri temsilcisine ilettim. Kısa süre içinde sizinle iletişime geçecekler.",
        "hi": "मैंने आपका अनुरोध अरबी सारांश के साथ ग्राहक सेवा प्रतिनिधि को भेज दिया है। वे जल्द ही आपसे संपर्क करेंगे।",
    },
}

T["guard"] = {
    "en": "I can only help with your SIM card and phone line. What's wrong with your line?",
    "ar": "أستطيع مساعدتك فقط في شريحة جوالك وخطك. ما المشكلة في خطك؟",
    "id": "Saya hanya bisa membantu soal kartu SIM dan nomor Anda. Ada masalah apa dengan nomor Anda?",
    "ur": "میں صرف آپ کی سم اور لائن کے بارے میں مدد کر سکتا ہوں۔ آپ کی لائن میں کیا مسئلہ ہے؟",
    "tr": "Yalnızca SIM kartınız ve hattınızla ilgili yardımcı olabilirim. Hattınızda ne sorun var?",
    "hi": "मैं केवल आपके सिम और लाइन के बारे में मदद कर सकता हूँ। आपकी लाइन में क्या समस्या है?",
}
T["rate_limited"] = {
    "en": "You're sending messages very fast. Please wait a minute, then try again.",
    "ar": "رسائلك سريعة جداً. انتظر دقيقة ثم حاول مرة أخرى.",
    "id": "Pesan Anda terlalu cepat. Mohon tunggu satu menit, lalu coba lagi.",
    "ur": "آپ بہت تیزی سے پیغامات بھیج رہے ہیں۔ براہ کرم ایک منٹ انتظار کریں، پھر دوبارہ کوشش کریں۔",
    "tr": "Çok hızlı mesaj gönderiyorsunuz. Lütfen bir dakika bekleyip tekrar deneyin.",
    "hi": "आप बहुत तेज़ी से संदेश भेज रहे हैं। कृपया एक मिनट रुककर फिर कोशिश करें।",
}
T["package_check"] = {
    "en": "I checked your package with the operator: {plan} is active, with {balance} SAR balance and {data_gb} GB data left. If it still doesn't work: 1) Turn on Mobile Data. 2) Choose the Saudi SIM for data. 3) Turn Airplane mode on, then off.",
    "ar": "تحققت من باقتك لدى المشغل: {plan} فعّالة، والرصيد {balance} ريال، والبيانات المتبقية {data_gb} جيجابايت. إن لم تعمل بعد: 1) فعّل بيانات الجوال. 2) اختر الشريحة السعودية للبيانات. 3) شغّل وضع الطيران ثم أطفئه.",
    "id": "Saya sudah cek paket Anda di operator: {plan} aktif, pulsa {balance} SAR dan sisa kuota {data_gb} GB. Jika masih belum bisa: 1) Nyalakan Data Seluler. 2) Pilih kartu SIM Saudi untuk data. 3) Nyalakan Mode Pesawat, lalu matikan.",
    "ur": "میں نے آپریٹر سے آپ کا پیکج چیک کیا: {plan} فعال ہے، بیلنس {balance} ریال اور باقی ڈیٹا {data_gb} جی بی ہے۔ اگر پھر بھی کام نہ کرے: 1) موبائل ڈیٹا آن کریں۔ 2) ڈیٹا کے لیے سعودی سم منتخب کریں۔ 3) ایئرپلین موڈ آن کر کے پھر بند کریں۔",
    "tr": "Paketinizi operatörden kontrol ettim: {plan} aktif, bakiye {balance} SAR ve kalan internet {data_gb} GB. Hâlâ çalışmıyorsa: 1) Mobil Veriyi açın. 2) Veri için Suudi SIM kartı seçin. 3) Uçak modunu açıp kapatın.",
    "hi": "मैंने ऑपरेटर से आपका पैकेज जाँचा: {plan} चालू है, बैलेंस {balance} रियाल और बचा डेटा {data_gb} GB है। फिर भी न चले तो: 1) मोबाइल डेटा चालू करें। 2) डेटा के लिए सऊदी सिम चुनें। 3) एयरप्लेन मोड चालू करके फिर बंद करें।",
}
T["about"] = {
    "en": "I'm Hayyak, your SIM assistant. I speak 15 languages: Arabic, English, Urdu, Indonesian, Turkish, Hindi, Bengali, Hausa, Persian, French, Malay, Russian, Chinese, German and Spanish. I can check your line, guide activation, fix settings, top up after your OK, and connect you to a human agent.",
    "ar": "أنا حيّاك، المساعد الرسمي لشرائح الجوال للزوار. أتحدث 15 لغة: العربية والإنجليزية والأردية والإندونيسية والتركية والهندية والبنغالية والهوسا والفارسية والفرنسية والملايوية والروسية والصينية والألمانية والإسبانية. يسعدني التحقق من خطكم، وإرشادكم للتفعيل، وضبط الإعدادات، والشحن بموافقتكم، وتحويلكم إلى موظف عند الحاجة.",
    "id": "Saya Hayyak, asisten kartu SIM Anda. Saya bisa 15 bahasa: Arab, Inggris, Urdu, Indonesia, Turki, Hindi, Bengali, Hausa, Persia, Prancis, Melayu, Rusia, Mandarin, Jerman, dan Spanyol. Saya bisa cek nomor Anda, memandu aktivasi, memperbaiki pengaturan, isi pulsa dengan persetujuan Anda, dan menghubungkan ke petugas.",
    "ur": "میں حیّاک ہوں، آپ کا سم اسسٹنٹ۔ میں 15 زبانیں بولتا ہوں: عربی، انگریزی، اردو، انڈونیشیائی، ترکی، ہندی، بنگالی، ہاؤسا، فارسی، فرانسیسی، ملے، روسی، چینی، جرمن اور ہسپانوی۔ میں آپ کی لائن چیک کرتا ہوں، ایکٹیویشن میں رہنمائی کرتا ہوں، سیٹنگز ٹھیک کرتا ہوں، آپ کی اجازت سے ری چارج کرتا ہوں، اور ضرورت ہو تو نمائندے سے ملاتا ہوں۔",
    "tr": "Ben Hayyak, SIM kart asistanınızım. 15 dil konuşuyorum: Arapça, İngilizce, Urduca, Endonezce, Türkçe, Hintçe, Bengalce, Hausaca, Farsça, Fransızca, Malayca, Rusça, Çince, Almanca ve İspanyolca. Hattınızı kontrol eder, aktivasyonda yol gösterir, ayarları düzeltir, onayınızla yükleme yapar ve gerekirse sizi bir temsilciye bağlarım.",
    "hi": "मैं हय्याक हूँ, आपका सिम सहायक। मैं 15 भाषाएँ बोलता हूँ: अरबी, अंग्रेज़ी, उर्दू, इंडोनेशियाई, तुर्की, हिंदी, बंगाली, हौसा, फ़ारसी, फ़्रेंच, मलय, रूसी, चीनी, जर्मन और स्पेनिश। मैं आपकी लाइन जाँचता हूँ, एक्टिवेशन में मदद करता हूँ, सेटिंग ठीक करता हूँ, आपकी अनुमति से रिचार्ज करता हूँ, और ज़रूरत हो तो प्रतिनिधि से जोड़ता हूँ।",
}

T["general_welcome"] = {
    "en": "Welcome to Saudi Arabia. I am Hayyak, your multilingual assistant for SIM cards and connectivity. How may I assist you today?",
    "ar": "حيّاكم الله في المملكة العربية السعودية. أنا حيّاك، مساعدكم متعدد اللغات لشرائح الجوال والاتصال. كيف يمكنني خدمتكم اليوم؟",
    "id": "Selamat datang di Arab Saudi. Saya Hayyak, asisten multibahasa Anda untuk kartu SIM dan koneksi. Ada yang bisa saya bantu hari ini?",
    "ur": "سعودی عرب میں خوش آمدید۔ میں حیّاک ہوں، سم کارڈ اور کنیکٹیویٹی کے لیے آپ کا کثیر لسانی معاون۔ آج میں آپ کی کیا خدمت کر سکتا ہوں؟",
    "tr": "Suudi Arabistan'a hoş geldiniz. Ben Hayyak, SIM kart ve bağlantı konusunda çok dilli asistanınızım. Bugün size nasıl yardımcı olabilirim?",
    "hi": "सऊदी अरब में आपका स्वागत है। मैं हय्याक हूँ, सिम कार्ड और कनेक्टिविटी के लिए आपका बहुभाषी सहायक। आज मैं आपकी क्या सेवा कर सकता हूँ?",
}
T["general_need_line"] = {
    "en": "To check your line precisely, please open the chat for your number (choose your name on the first screen). I will then read your line's status directly from the operator and assist you.",
    "ar": "لأتحقق من خطكم بدقة، تفضلوا بفتح محادثة رقمكم (باختيار اسمكم من الشاشة الأولى)، وسأقرأ حالة الخط مباشرة من المشغل وأساعدكم.",
    "id": "Untuk memeriksa nomor Anda dengan tepat, silakan buka obrolan untuk nomor Anda (pilih nama Anda di layar pertama). Saya akan membaca status nomor Anda langsung dari operator dan membantu Anda.",
    "ur": "آپ کی لائن درست طور پر چیک کرنے کے لیے براہ کرم اپنے نمبر کی چیٹ کھولیں (پہلی اسکرین پر اپنا نام منتخب کریں)۔ پھر میں آپریٹر سے آپ کی لائن کی صورتحال براہ راست دیکھ کر مدد کروں گا۔",
    "tr": "Hattınızı doğru şekilde kontrol edebilmem için lütfen numaranıza ait sohbeti açın (ilk ekranda adınızı seçin). Ardından hattınızın durumunu doğrudan operatörden okuyup size yardımcı olacağım.",
    "hi": "आपकी लाइन ठीक से जाँचने के लिए कृपया अपने नंबर की चैट खोलें (पहली स्क्रीन पर अपना नाम चुनें)। फिर मैं ऑपरेटर से आपकी लाइन की स्थिति सीधे देखकर आपकी मदद करूँगा।",
}

# ---------- eSIM tree, escalation, money disputes, consent (report §3, §5, §14) ----------
T["esim_check"] = {
    "en": "Let's check if your phone supports eSIM. Open the phone dialer and type *#06#. Do you see a number labelled EID? Reply yes or no.",
    "ar": "لنتحقق أولاً هل يدعم جوالك شريحة eSIM. افتح لوحة الاتصال واكتب ‎*#06#‎. هل يظهر رقم بعنوان EID؟ أجب بنعم أو لا.",
    "id": "Mari cek apakah ponsel Anda mendukung eSIM. Buka aplikasi telepon dan ketik *#06#. Apakah muncul nomor berlabel EID? Jawab ya atau tidak.",
    "ur": "آئیے دیکھیں کہ آپ کا فون eSIM سپورٹ کرتا ہے یا نہیں۔ فون کا ڈائلر کھولیں اور ‎*#06#‎ لکھیں۔ کیا EID نام کا نمبر نظر آتا ہے؟ جی یا نہیں میں جواب دیں۔",
    "tr": "Telefonunuzun eSIM destekleyip desteklemediğine bakalım. Telefon tuş takımını açıp *#06# yazın. EID etiketli bir numara görüyor musunuz? Evet veya hayır diye cevap verin.",
    "hi": "आइए देखें कि आपका फ़ोन eSIM सपोर्ट करता है या नहीं। फ़ोन का डायलर खोलकर *#06# लिखें। क्या EID नाम का नंबर दिखता है? हाँ या नहीं में जवाब दें।",
}
T["esim_supported"] = {
    "en": "Good, your phone supports eSIM. Please check two things: 1) The phone must not be locked to a carrier in your country. On iPhone: Settings > General > About > Carrier Lock should say \"No SIM restrictions\". 2) An eSIM QR code usually works only once. If you already scanned it, don't delete the eSIM; the operator can issue a new code. Still not working? Tell me and I'll check again.",
    "ar": "ممتاز، جوالك يدعم eSIM. تحقق من أمرين: 1) ألا يكون الجوال مقفلاً على شركة اتصالات في بلدك. في آيفون: الإعدادات > عام > حول > قفل شركة الاتصالات، ويجب أن تظهر \"لا توجد قيود على SIM\". 2) رمز QR لشريحة eSIM يعمل غالباً مرة واحدة. إن مسحته من قبل فلا تحذف الشريحة، ويمكن للمشغل إصدار رمز جديد. ما زالت لا تعمل؟ أخبرني لأتحقق مرة أخرى.",
    "id": "Bagus, ponsel Anda mendukung eSIM. Mohon cek dua hal: 1) Ponsel tidak boleh terkunci ke operator di negara Anda. Di iPhone: Pengaturan > Umum > Mengenai > Kunci Operator harus tertulis \"Tidak ada pembatasan SIM\". 2) Kode QR eSIM biasanya hanya bisa dipakai sekali. Jika sudah pernah dipindai, jangan hapus eSIM-nya; operator bisa membuat kode baru. Masih belum bisa? Beri tahu saya, saya cek lagi.",
    "ur": "بہت اچھا، آپ کا فون eSIM سپورٹ کرتا ہے۔ دو چیزیں چیک کریں: 1) فون آپ کے ملک کی کسی کمپنی پر لاک نہ ہو۔ آئی فون میں: Settings > General > About > Carrier Lock میں \"No SIM restrictions\" لکھا ہونا چاہیے۔ 2) eSIM کا QR کوڈ عام طور پر صرف ایک بار کام کرتا ہے۔ اگر پہلے اسکین کر چکے ہیں تو eSIM ڈیلیٹ نہ کریں، آپریٹر نیا کوڈ دے سکتا ہے۔ پھر بھی کام نہیں کر رہی؟ مجھے بتائیں، میں دوبارہ چیک کروں گا۔",
    "tr": "Güzel, telefonunuz eSIM destekliyor. Lütfen iki şeyi kontrol edin: 1) Telefon ülkenizdeki bir operatöre kilitli olmamalı. iPhone'da: Ayarlar > Genel > Hakkında > Operatör Kilidi \"SIM kısıtlaması yok\" göstermeli. 2) eSIM QR kodu genellikle yalnızca bir kez çalışır. Daha önce okuttuysanız eSIM'i silmeyin; operatör yeni kod verebilir. Hâlâ çalışmıyor mu? Söyleyin, tekrar kontrol edeyim.",
    "hi": "बढ़िया, आपका फ़ोन eSIM सपोर्ट करता है। दो चीज़ें जाँचें: 1) फ़ोन आपके देश की किसी कंपनी पर लॉक न हो। iPhone में: Settings > General > About > Carrier Lock में \"No SIM restrictions\" लिखा होना चाहिए। 2) eSIM का QR कोड आमतौर पर एक ही बार काम करता है। अगर पहले स्कैन कर चुके हैं तो eSIM डिलीट न करें, ऑपरेटर नया कोड दे सकता है। फिर भी नहीं चला? मुझे बताइए, मैं दोबारा जाँचूँगा।",
}
T["esim_unsupported"] = {
    "en": "Your phone does not support eSIM, so an eSIM cannot work on it. A regular SIM card will: you can get one at the operator counter at the airport or the nearest branch. Bring your passport; registration takes a few minutes.",
    "ar": "جوالك لا يدعم eSIM، لذلك لن تعمل عليه شريحة إلكترونية. الشريحة العادية تعمل: يمكنك الحصول عليها من منفذ المشغل في المطار أو أقرب فرع. أحضر جواز سفرك، والتسجيل يستغرق دقائق.",
    "id": "Ponsel Anda tidak mendukung eSIM, jadi eSIM tidak bisa berfungsi. Kartu SIM biasa bisa: Anda bisa mendapatkannya di loket operator di bandara atau cabang terdekat. Bawa paspor; pendaftarannya hanya beberapa menit.",
    "ur": "آپ کا فون eSIM سپورٹ نہیں کرتا، اس لیے eSIM اس پر کام نہیں کرے گی۔ عام سم کام کرے گی: آپ اسے ایئرپورٹ پر آپریٹر کے کاؤنٹر یا قریبی برانچ سے لے سکتے ہیں۔ پاسپورٹ ساتھ رکھیں، رجسٹریشن میں چند منٹ لگتے ہیں۔",
    "tr": "Telefonunuz eSIM desteklemiyor, bu yüzden eSIM çalışmaz. Normal SIM kart çalışır: havalimanındaki operatör gişesinden veya en yakın şubeden alabilirsiniz. Pasaportunuzu getirin; kayıt birkaç dakika sürer.",
    "hi": "आपका फ़ोन eSIM सपोर्ट नहीं करता, इसलिए eSIM इस पर नहीं चलेगी। सामान्य सिम चलेगी: आप इसे एयरपोर्ट पर ऑपरेटर के काउंटर या नज़दीकी ब्रांच से ले सकते हैं। पासपोर्ट साथ लाएँ, रजिस्ट्रेशन में कुछ मिनट लगते हैं।",
}
T["escalated"] = {
    "en": "We tried twice and it still isn't working, so I've passed your case to a customer service agent with a summary in Arabic. You won't need to explain it again. They will contact you shortly.",
    "ar": "جرّبنا مرتين ولم تُحل المشكلة، لذلك حوّلت حالتك إلى موظف خدمة العملاء مع ملخص بالعربية، فلن تحتاج إلى شرحها من جديد. سيتواصل معك قريباً.",
    "id": "Kita sudah mencoba dua kali dan masih belum berhasil, jadi kasus Anda saya teruskan ke petugas layanan pelanggan dengan ringkasan dalam bahasa Arab. Anda tidak perlu menjelaskan ulang. Mereka akan segera menghubungi Anda.",
    "ur": "ہم نے دو بار کوشش کی لیکن مسئلہ حل نہیں ہوا، اس لیے میں نے آپ کا کیس عربی خلاصے کے ساتھ کسٹمر سروس کے نمائندے کو بھیج دیا ہے۔ آپ کو دوبارہ بتانا نہیں پڑے گا۔ وہ جلد آپ سے رابطہ کریں گے۔",
    "tr": "İki kez denedik ama hâlâ çalışmıyor, bu yüzden durumunuzu Arapça bir özetle müşteri hizmetleri temsilcisine ilettim. Tekrar anlatmanız gerekmeyecek. Kısa süre içinde sizinle iletişime geçecekler.",
    "hi": "हमने दो बार कोशिश की पर समस्या हल नहीं हुई, इसलिए मैंने आपका मामला अरबी सारांश के साथ ग्राहक सेवा प्रतिनिधि को भेज दिया है। आपको दोबारा बताना नहीं पड़ेगा। वे जल्द ही आपसे संपर्क करेंगे।",
}
T["billing_handoff"] = {
    "en": "Questions about charges and refunds are handled by a person, not by me. I've sent your case to a customer service agent with a summary in Arabic. They will contact you shortly.",
    "ar": "أسئلة المبالغ والاسترداد يتولاها موظف وليس أنا. أرسلت حالتك إلى موظف خدمة العملاء مع ملخص بالعربية، وسيتواصل معك قريباً.",
    "id": "Pertanyaan soal tagihan dan pengembalian dana ditangani oleh petugas, bukan saya. Kasus Anda sudah saya kirim ke petugas layanan pelanggan dengan ringkasan dalam bahasa Arab. Mereka akan segera menghubungi Anda.",
    "ur": "رقم کٹنے اور ریفنڈ کے سوالات میں نہیں بلکہ عملہ دیکھتا ہے۔ میں نے آپ کا کیس عربی خلاصے کے ساتھ کسٹمر سروس کے نمائندے کو بھیج دیا ہے۔ وہ جلد آپ سے رابطہ کریں گے۔",
    "tr": "Ücret ve iade soruları benim değil, bir temsilcinin işidir. Durumunuzu Arapça bir özetle müşteri hizmetleri temsilcisine ilettim. Kısa süre içinde sizinle iletişime geçecekler.",
    "hi": "शुल्क और रिफंड के सवाल मैं नहीं, कोई प्रतिनिधि देखता है। मैंने आपका मामला अरबी सारांश के साथ ग्राहक सेवा प्रतिनिधि को भेज दिया है। वे जल्द ही आपसे संपर्क करेंगे।",
}
T["sharing_stopped"] = {
    "en": "Done. Your group can no longer see your line status. All of Hayyak's help stays available to you, and you can turn sharing back on any time.",
    "ar": "تم. لم تعد مجموعتك ترى حالة خطك. تبقى كل خدمات حيّاك متاحة لك، ويمكنك إعادة المشاركة في أي وقت.",
    "id": "Selesai. Rombongan Anda tidak bisa lagi melihat status nomor Anda. Semua bantuan Hayyak tetap tersedia, dan Anda bisa mengaktifkan berbagi lagi kapan saja.",
    "ur": "ہو گیا۔ اب آپ کا گروپ آپ کی لائن کی صورتحال نہیں دیکھ سکتا۔ حیّاک کی ساری مدد آپ کے لیے دستیاب رہے گی، اور آپ کسی بھی وقت شیئرنگ دوبارہ آن کر سکتے ہیں۔",
    "tr": "Tamam. Grubunuz artık hattınızın durumunu göremiyor. Hayyak'ın tüm yardımı size açık kalır ve paylaşımı istediğiniz zaman yeniden açabilirsiniz.",
    "hi": "हो गया। अब आपका समूह आपकी लाइन की स्थिति नहीं देख सकता। हय्याक की सारी मदद आपके लिए उपलब्ध रहेगी, और आप कभी भी शेयरिंग फिर से चालू कर सकते हैं।",
}


def facts(line, amount=20):
    return {
        "balance": _num(line.get("balance_sar", 0)),
        "data_gb": f"{line.get('data_mb_left', 0) / 1024:.1f}",
        "plan": line.get("plan", ""),
        "amount": _num(amount),
    }


def _num(x):
    return int(x) if float(x).is_integer() else round(float(x), 1)


def render(diagnosis, lang, line, amount=20):
    """Return (text, used_language). Falls back to English for non-template languages."""
    table = T.get(diagnosis) or T["unknown"]
    use = lang if lang in table else "en"
    line = line or {"visitor_name": "", "balance_sar": 0, "data_mb_left": 0, "plan": ""}
    name = (line.get("visitor_name_ar") or line.get("visitor_name", "")) if use == "ar" else line.get("visitor_name", "")
    first = name.split()[0] if name else ""
    return table[use].format(name=first, **facts(line, amount)), use


def render_ar(diagnosis, line, amount=20):
    return render(diagnosis, "ar", line, amount)[0]


def render_en(diagnosis, line, amount=20):
    return render(diagnosis, "en", line, amount)[0]
