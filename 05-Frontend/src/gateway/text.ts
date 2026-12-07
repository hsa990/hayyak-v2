// Copy for the experience gateway, the switcher and the guided demo, in the site's four languages.
import type { SiteLang } from '../site/siteText'

export interface GText {
  kicker: string; title: string; sub: string
  visitor: { role: string; title: string; body: string; paths: [string, string, string][]; noReg: string }
  provider: { role: string; title: string; body: string; cta: string; alerts: string; resolved: string; handoffs: string; live: string; connecting: string }
  geo: { role: string; title: string; body: string; cta: string }
  qr: { title: string; sub: string; video: string; videoSub: string; app: string; appSub: string; scan: string; watch: string; board: string }
  care: { role: string; title: string; body: string; guardian: [string, string]; host: [string, string]; consent: string }
  guide: { title: string; body: string; cta: string }
  foot: string
  sw: { label: string; gateway: string; visitor: string; provider: string; guardian: string; host: string; geo: string; guide: string; restart: string; restartAsk: string; session: string; local: string }
  steps: {
    title: string; close: string; live: string; next: string; done: string; offline: string
    s: { title: string; body: string; act: string }[]
    verified: string; notVerified: string
  }
}

export const G: Record<SiteLang, GText> = {
  en: {
    kicker: 'Connectivity care for every visitor',
    title: 'Every journey deserves a connection.',
    sub: 'HAYYAK keeps tourists and Hajj and Umrah pilgrims connected in Saudi Arabia: in their language, before they land, and when something breaks.',
    visitor: {
      role: 'Visitor · Tourist · Pilgrim', title: 'Your journey begins here.',
      body: 'Prepare before you fly, activate when you land, and get back online in your own language.',
      paths: [['Prepare for my trip', '#/prepare', 'plane'], ["I'm already in Saudi Arabia", '#/here', 'pin'], ['I need help connecting', '#/help', 'help'], ['Continue my demo journey', '#/demo/visitor', 'sms']],
      noReg: 'No registration needed before you travel.',
    },
    provider: {
      role: 'Service provider', title: 'Intelligence that keeps every visitor connected.',
      body: 'The Agentic Operations Center: live alerts, what the agent did, who approved it, and verified outcomes.',
      cta: 'Open the operations center', alerts: 'Open alerts', resolved: 'Top-ups by HAYYAK', handoffs: 'Lines active',
      live: 'Live from your demo session', connecting: 'Connecting…',
    },
    geo: { role: 'Operations map', title: 'Geo intelligence', body: 'A live satellite map of the campaign: where each group stays, which lines need help, and an assistant that moves the map for you. Simulated demo data.', cta: 'Open the map' },
    qr: { title: 'Try it on your phone', sub: 'Scan with your phone camera. Each phone gets its own private demo.', video: 'Watch the idea', videoSub: 'Short video · 46 seconds', app: 'Try HAYYAK yourself', appSub: 'Write to the agent in any language', scan: 'Scan with your camera', watch: 'Play the video', board: 'Full-screen board' },
    care: {
      role: 'Guardian · Host', title: 'Stay connected to those who depend on you.',
      body: 'Family members and campaign supervisors see what a visitor chose to share, and can help with one tap.',
      guardian: ['Personal guardian', 'A family member or companion'], host: ['Hajj or Umrah campaign', 'Or any travel group host'],
      consent: 'Only with the visitor’s consent. Never location, messages or personal data.',
    },
    guide: { title: 'Guided demo · 4 steps', body: 'A balance runs out, HAYYAK steps in, a guardian approves, and every screen shows the verified result. All on the live system.', cta: 'Start the guided demo' },
    foot: 'Synthetic demo. Every visitor, number and balance is fictional, and the mobile operator is simulated. HAYYAK is not affiliated with any operator.',
    sw: { label: 'Switch experience', gateway: 'Start screen', visitor: 'Visitor', provider: 'Service provider', guardian: 'Personal guardian', host: 'Organizational host', geo: 'Geo intelligence map', guide: 'Guided demo', restart: 'Start a fresh demo', restartAsk: 'Start a fresh demo? Your current progress in this demo will be cleared.', session: 'Your private demo session', local: 'Local demo' },
    steps: {
      title: 'Guided demo', close: 'Close', live: 'Each step is checked against the live system.', next: 'Do this step', done: 'Done', offline: 'Cannot reach the server. Steps will update when it is back.',
      s: [
        { title: 'A balance runs out', body: 'Muhammad Aslam, an Umrah pilgrim from Pakistan, runs out of balance. The simulated operator records it.', act: 'Trigger the event' },
        { title: 'HAYYAK steps in, in Urdu', body: 'In Aslam’s chat, tap the first suggested message. HAYYAK offers a top-up and charges only after he replies “جی” (yes).', act: 'Open Aslam’s chat' },
        { title: 'His campaign host sees it', body: 'Aslam shares his line with his Umrah campaign. The host dashboard shows his line active again.', act: 'Open the host view' },
        { title: 'Verified everywhere', body: 'The operator confirms the new balance. The operations center shows the same transaction.', act: 'Open the operations center' },
      ],
      verified: 'Balance verified by the operator: {b} SAR.',
      notVerified: 'Network connection is not verified by HAYYAK: Aslam confirms his data works.',
    },
  },
  ar: {
    kicker: 'رعاية الاتصال لكل زائر',
    title: 'لكل رحلةٍ اتصالٌ يليق بها.',
    sub: 'حيّاك يُبقي السيّاح والحجاج والمعتمرين متصلين في المملكة: بلغتهم، قبل وصولهم، وحين يتعطّل شيء.',
    visitor: {
      role: 'زائر · سائح · حاج ومعتمر', title: 'رحلتك تبدأ من هنا.',
      body: 'استعد قبل السفر، فعّل خطك عند الوصول، وعُد متصلاً بلغتك.',
      paths: [['أستعد لرحلتي', '#/prepare', 'plane'], ['أنا في السعودية الآن', '#/here', 'pin'], ['أحتاج مساعدة في الاتصال', '#/help', 'help'], ['أكمل رحلتي التجريبية', '#/demo/visitor', 'sms']],
      noReg: 'لا يلزم التسجيل قبل السفر.',
    },
    provider: {
      role: 'مقدّم الخدمة', title: 'ذكاءٌ يُبقي كل زائر متصلاً.',
      body: 'مركز العمليات الذكي: تنبيهات حيّة، وما فعله الوكيل، ومن وافق، والنتائج المتحقَّق منها.',
      cta: 'افتح مركز العمليات', alerts: 'تنبيهات مفتوحة', resolved: 'شحن عبر حيّاك', handoffs: 'خطوط نشطة',
      live: 'مباشرة من جلستك التجريبية', connecting: 'جارٍ الاتصال…',
    },
    geo: { role: 'خريطة العمليات', title: 'الذكاء الجغرافي', body: 'خريطة أقمار صناعية حية للحملة: أين تقيم كل مجموعة، وأي الخطوط تحتاج مساعدة، ومساعد يحرّك الخريطة لك. بيانات تجريبية محاكاة.', cta: 'افتح الخريطة' },
    qr: { title: 'جرّبه على جوالك', sub: 'امسح الرمز بكاميرا الجوال. كل جوال يحصل على نسخة تجريبية خاصة به.', video: 'شاهد الفكرة', videoSub: 'فيديو قصير · 46 ثانية', app: 'جرّب حيّاك بنفسك', appSub: 'اكتب للوكيل بأي لغة', scan: 'امسح الرمز بكاميرا الجوال', watch: 'شغّل الفيديو', board: 'لوحة بملء الشاشة' },
    care: {
      role: 'مرافق · جهة مستضيفة', title: 'ابقَ قريباً ممن يعتمدون عليك.',
      body: 'يرى أفراد العائلة ومشرفو الحملات ما اختار الزائر مشاركته، ويساعدون بضغطة واحدة.',
      guardian: ['مرافق شخصي', 'فرد من العائلة أو رفيق سفر'], host: ['حملة حج أو عمرة', 'أو أي جهة تستضيف مجموعة'],
      consent: 'بموافقة الزائر فقط. لا موقع، ولا رسائل، ولا بيانات شخصية.',
    },
    guide: { title: 'عرض موجّه · 4 خطوات', body: 'ينفد رصيد زائر، يتدخل حيّاك، يوافق المرافق، وتظهر النتيجة المتحقَّق منها في كل الشاشات. كله على النظام الحي.', cta: 'ابدأ العرض الموجّه' },
    foot: 'عرض تجريبي ببيانات مصطنعة. كل الزوار والأرقام والأرصدة خيالية، والمشغّل محاكى. حيّاك غير تابع لأي مشغّل.',
    sw: { label: 'تبديل التجربة', gateway: 'شاشة البداية', visitor: 'الزائر', provider: 'مقدّم الخدمة', guardian: 'مرافق شخصي', host: 'جهة مستضيفة', geo: 'الخريطة والذكاء الجغرافي', guide: 'العرض الموجّه', restart: 'ابدأ عرضاً جديداً', restartAsk: 'بدء عرض جديد؟ سيُمسح تقدّمك في هذا العرض.', session: 'جلستك التجريبية الخاصة', local: 'عرض محلي' },
    steps: {
      title: 'العرض الموجّه', close: 'إغلاق', live: 'كل خطوة تُتحقق من النظام الحي.', next: 'نفّذ هذه الخطوة', done: 'تمت', offline: 'تعذّر الوصول للخادم. ستتحدث الخطوات عند عودته.',
      s: [
        { title: 'ينفد الرصيد', body: 'محمد أسلم، معتمر من باكستان، نفد رصيده. يسجّل المشغّل المحاكى الحدث.', act: 'أطلق الحدث' },
        { title: 'حيّاك يتدخل بالأردية', body: 'في محادثة أسلم اضغط الرسالة المقترحة الأولى. يعرض حيّاك الشحن ولا يخصم إلا بعد أن يرد «جی» (نعم).', act: 'افتح محادثة أسلم' },
        { title: 'مستضيف الحملة يرى ذلك', body: 'أسلم يشارك خطه مع حملة العمرة. لوحة المستضيف تُظهر خطه نشطاً من جديد.', act: 'افتح لوحة المستضيف' },
        { title: 'متحقَّق منه في كل مكان', body: 'يؤكد المشغّل الرصيد الجديد، ويعرض مركز العمليات العملية نفسها.', act: 'افتح مركز العمليات' },
      ],
      verified: 'الرصيد متحقَّق منه لدى المشغّل: {b} ريال.',
      notVerified: 'الاتصال بالشبكة لا يتحقق منه حيّاك: يؤكد أسلم أن بياناته تعمل.',
    },
  },
  ur: {
    kicker: 'ہر مہمان کے لیے کنیکٹیویٹی کی دیکھ بھال',
    title: 'ہر سفر ایک کنکشن کا حق دار ہے۔',
    sub: 'حیّاک سعودی عرب میں سیاحوں، حاجیوں اور معتمرین کو جوڑے رکھتا ہے: ان کی زبان میں، پہنچنے سے پہلے، اور جب کچھ خراب ہو۔',
    visitor: {
      role: 'مہمان · سیاح · زائر', title: 'آپ کا سفر یہاں سے شروع ہوتا ہے۔',
      body: 'سفر سے پہلے تیاری کریں، پہنچ کر لائن فعال کریں، اور اپنی زبان میں دوبارہ آن لائن ہوں۔',
      paths: [['اپنے سفر کی تیاری', '#/prepare', 'plane'], ['میں سعودی عرب میں ہوں', '#/here', 'pin'], ['مجھے کنکشن میں مدد چاہیے', '#/help', 'help'], ['اپنا ڈیمو سفر جاری رکھیں', '#/demo/visitor', 'sms']],
      noReg: 'سفر سے پہلے رجسٹریشن ضروری نہیں۔',
    },
    provider: {
      role: 'سروس فراہم کنندہ', title: 'ذہانت جو ہر مہمان کو جوڑے رکھے۔',
      body: 'ایجنٹک آپریشنز سینٹر: لائیو الرٹس، ایجنٹ نے کیا کیا، کس نے منظوری دی، اور تصدیق شدہ نتائج۔',
      cta: 'آپریشنز سینٹر کھولیں', alerts: 'کھلے الرٹس', resolved: 'حیّاک کے ری چارج', handoffs: 'فعال لائنیں',
      live: 'آپ کے ڈیمو سیشن سے لائیو', connecting: 'جڑ رہا ہے…',
    },
    geo: { role: 'آپریشنز نقشہ', title: 'جغرافیائی معلومات', body: 'قافلے کا لائیو سیٹلائٹ نقشہ: ہر گروپ کہاں ٹھہرا ہے، کن لائنوں کو مدد چاہیے، اور ایک معاون جو نقشہ آپ کے لیے چلاتا ہے۔ نقلی ڈیمو ڈیٹا۔', cta: 'نقشہ کھولیں' },
    qr: { title: 'اپنے فون پر آزمائیں', sub: 'فون کے کیمرے سے اسکین کریں۔ ہر فون کو اپنا الگ ڈیمو ملتا ہے۔', video: 'آئیڈیا دیکھیں', videoSub: 'مختصر ویڈیو · 46 سیکنڈ', app: 'حیّاک خود آزمائیں', appSub: 'کسی بھی زبان میں ایجنٹ کو لکھیں', scan: 'کیمرے سے اسکین کریں', watch: 'ویڈیو چلائیں', board: 'پوری اسکرین بورڈ' },
    care: {
      role: 'سرپرست · میزبان', title: 'ان سے جڑے رہیں جو آپ پر بھروسہ کرتے ہیں۔',
      body: 'گھر والے اور قافلے کے نگران وہی دیکھتے ہیں جو مہمان نے شیئر کیا، اور ایک ٹیپ سے مدد کرتے ہیں۔',
      guardian: ['ذاتی سرپرست', 'گھر کا فرد یا ہمسفر'], host: ['حج یا عمرہ قافلہ', 'یا کوئی بھی سفری گروپ'],
      consent: 'صرف مہمان کی رضامندی سے۔ نہ مقام، نہ پیغامات، نہ ذاتی ڈیٹا۔',
    },
    guide: { title: 'رہنمائی والا ڈیمو · 4 مراحل', body: 'بیلنس ختم ہوتا ہے، حیّاک مدد کو آتا ہے، سرپرست منظوری دیتا ہے، اور ہر اسکرین تصدیق شدہ نتیجہ دکھاتی ہے۔ سب لائیو سسٹم پر۔', cta: 'رہنمائی والا ڈیمو شروع کریں' },
    foot: 'مصنوعی ڈیمو۔ تمام مہمان، نمبر اور بیلنس فرضی ہیں، اور موبائل آپریٹر نقلی ہے۔ حیّاک کسی آپریٹر سے وابستہ نہیں۔',
    sw: { label: 'تجربہ بدلیں', gateway: 'شروع کی اسکرین', visitor: 'مہمان', provider: 'سروس فراہم کنندہ', guardian: 'ذاتی سرپرست', host: 'میزبان ادارہ', geo: 'جغرافیائی نقشہ', guide: 'رہنمائی والا ڈیمو', restart: 'نیا ڈیمو شروع کریں', restartAsk: 'نیا ڈیمو شروع کریں؟ اس ڈیمو کی پیش رفت مٹ جائے گی۔', session: 'آپ کا نجی ڈیمو سیشن', local: 'مقامی ڈیمو' },
    steps: {
      title: 'رہنمائی والا ڈیمو', close: 'بند کریں', live: 'ہر مرحلہ لائیو سسٹم سے جانچا جاتا ہے۔', next: 'یہ مرحلہ کریں', done: 'ہو گیا', offline: 'سرور تک رسائی نہیں۔ واپس آنے پر مراحل اپ ڈیٹ ہوں گے۔',
      s: [
        { title: 'بیلنس ختم ہوتا ہے', body: 'پاکستان سے معتمر محمد اسلم کا بیلنس ختم ہو جاتا ہے۔ نقلی آپریٹر اسے ریکارڈ کرتا ہے۔', act: 'واقعہ شروع کریں' },
        { title: 'حیّاک اردو میں مدد کو آتا ہے', body: 'اسلم کی گفتگو میں پہلا تجویز کردہ پیغام دبائیں۔ حیّاک ری چارج کی پیشکش کرتا ہے اور «جی» کہنے کے بعد ہی رقم لیتا ہے۔', act: 'اسلم کی گفتگو کھولیں' },
        { title: 'گروپ کا میزبان دیکھتا ہے', body: 'اسلم اپنی لائن اپنے عمرہ گروپ سے شیئر کرتے ہیں۔ میزبان کے ڈیش بورڈ پر ان کی لائن دوبارہ فعال دکھائی دیتی ہے۔', act: 'میزبان کا صفحہ کھولیں' },
        { title: 'ہر جگہ تصدیق شدہ', body: 'آپریٹر نئے بیلنس کی تصدیق کرتا ہے۔ آپریشنز سینٹر وہی ٹرانزیکشن دکھاتا ہے۔', act: 'آپریشنز سینٹر کھولیں' },
      ],
      verified: 'آپریٹر سے تصدیق شدہ بیلنس: {b} SAR۔',
      notVerified: 'نیٹ ورک کنکشن کی تصدیق حیّاک نہیں کرتا: اسلم تصدیق کرتے ہیں کہ ڈیٹا چل رہا ہے۔',
    },
  },
  id: {
    kicker: 'Layanan konektivitas untuk setiap pengunjung',
    title: 'Setiap perjalanan layak terhubung.',
    sub: 'HAYYAK menjaga wisatawan serta jemaah haji dan umrah tetap terhubung di Arab Saudi: dalam bahasa mereka, sebelum tiba, dan saat ada masalah.',
    visitor: {
      role: 'Pengunjung · Wisatawan · Jemaah', title: 'Perjalanan Anda dimulai di sini.',
      body: 'Bersiap sebelum terbang, aktifkan saat mendarat, dan kembali online dalam bahasa Anda.',
      paths: [['Persiapan perjalanan', '#/prepare', 'plane'], ['Saya sudah di Arab Saudi', '#/here', 'pin'], ['Saya butuh bantuan koneksi', '#/help', 'help'], ['Lanjutkan perjalanan demo', '#/demo/visitor', 'sms']],
      noReg: 'Tidak perlu mendaftar sebelum berangkat.',
    },
    provider: {
      role: 'Penyedia layanan', title: 'Kecerdasan yang menjaga setiap pengunjung tetap terhubung.',
      body: 'Pusat Operasi Agentik: peringatan langsung, apa yang dilakukan agen, siapa yang menyetujui, dan hasil yang terverifikasi.',
      cta: 'Buka pusat operasi', alerts: 'Peringatan terbuka', resolved: 'Isi ulang oleh HAYYAK', handoffs: 'Nomor aktif',
      live: 'Langsung dari sesi demo Anda', connecting: 'Menghubungkan…',
    },
    geo: { role: 'Peta operasional', title: 'Intelijen geografis', body: 'Peta satelit langsung untuk rombongan: di mana setiap grup menginap, nomor mana yang butuh bantuan, dan asisten yang menggerakkan peta untuk Anda. Data demo simulasi.', cta: 'Buka peta' },
    qr: { title: 'Coba di ponsel Anda', sub: 'Pindai dengan kamera ponsel. Setiap ponsel mendapat demo pribadinya sendiri.', video: 'Tonton idenya', videoSub: 'Video singkat · 46 detik', app: 'Coba HAYYAK sendiri', appSub: 'Tulis ke agen dalam bahasa apa pun', scan: 'Pindai dengan kamera', watch: 'Putar video', board: 'Papan layar penuh' },
    care: {
      role: 'Pendamping · Penyelenggara', title: 'Tetap dekat dengan mereka yang bergantung pada Anda.',
      body: 'Keluarga dan pembimbing rombongan melihat apa yang dibagikan pengunjung, dan bisa membantu dengan satu ketukan.',
      guardian: ['Pendamping pribadi', 'Anggota keluarga atau teman perjalanan'], host: ['Rombongan haji atau umrah', 'Atau penyelenggara grup perjalanan'],
      consent: 'Hanya dengan persetujuan pengunjung. Tanpa lokasi, pesan, atau data pribadi.',
    },
    guide: { title: 'Demo terpandu · 4 langkah', body: 'Saldo habis, HAYYAK turun tangan, pendamping menyetujui, dan setiap layar menampilkan hasil terverifikasi. Semua di sistem langsung.', cta: 'Mulai demo terpandu' },
    foot: 'Demo sintetis. Semua pengunjung, nomor, dan saldo fiktif, dan operator seluler disimulasikan. HAYYAK tidak berafiliasi dengan operator mana pun.',
    sw: { label: 'Ganti pengalaman', gateway: 'Layar awal', visitor: 'Pengunjung', provider: 'Penyedia layanan', guardian: 'Pendamping pribadi', host: 'Penyelenggara grup', geo: 'Peta intelijen geografis', guide: 'Demo terpandu', restart: 'Mulai demo baru', restartAsk: 'Mulai demo baru? Kemajuan demo ini akan dihapus.', session: 'Sesi demo pribadi Anda', local: 'Demo lokal' },
    steps: {
      title: 'Demo terpandu', close: 'Tutup', live: 'Setiap langkah diperiksa terhadap sistem langsung.', next: 'Lakukan langkah ini', done: 'Selesai', offline: 'Server tidak terjangkau. Langkah akan diperbarui saat tersambung.',
      s: [
        { title: 'Saldo habis', body: 'Muhammad Aslam, jemaah umrah dari Pakistan, kehabisan saldo. Operator simulasi mencatatnya.', act: 'Picu kejadian' },
        { title: 'HAYYAK turun tangan, dalam bahasa Urdu', body: 'Di obrolan Aslam, ketuk pesan saran pertama. HAYYAK menawarkan isi ulang dan baru menagih setelah ia menjawab “جی” (ya).', act: 'Buka obrolan Aslam' },
        { title: 'Host rombongannya melihatnya', body: 'Aslam membagikan status nomornya ke rombongan umrahnya. Dasbor host menampilkan nomornya aktif kembali.', act: 'Buka tampilan host' },
        { title: 'Terverifikasi di mana-mana', body: 'Operator mengonfirmasi saldo baru. Pusat operasi menampilkan transaksi yang sama.', act: 'Buka pusat operasi' },
      ],
      verified: 'Saldo terverifikasi oleh operator: {b} SAR.',
      notVerified: 'Koneksi jaringan tidak diverifikasi HAYYAK: Aslam memastikan datanya berjalan.',
    },
  },
}
