// "Before you travel" setup copy, in the visitor's language.
// TODO: Yasser to review in 06-Demo/LANGUAGE_QA.md.
import type { AppLang } from './appText'
import type { Plan } from '../../shared/types'

export type Trip = 'umrah' | 'hajj' | 'visit'
export type Airport = 'JED' | 'MED' | 'RUH'
/** Figure 7 of the team report: check the phone before suggesting an eSIM */
export type Phone = 'iphone' | 'a12' | 'unsure'

type Text = {
  welcomeTitle: string
  welcomeSub: string
  points: [string, string, string]
  start: string
  arrived: string
  next: string
  back: string
  tripTitle: string
  tripType: string
  trips: Record<Trip, string>
  stay: string
  days: string
  airport: string
  airports: Record<Airport, string>
  group: string
  groupName: string
  consent: string
  consentSub: string
  simTitle: string
  simSub: string
  esim: string
  esimSub: string
  physical: string
  physicalSub: string
  planTitle: string
  recommended: string
  priceNote: string
  confirm: string
  readyTitle: string
  readySub: string
  rowPlan: string
  rowSim: string
  rowGroup: string
  groupSees: string
  groupPrivate: string
  installEsim: string
  esimInstalled: string
  pickup: string
  whenLand: string
  landSteps: [string, string, string]
  landed: string
  stepOf: string
  phoneTitle: string
  phones: Record<Phone, string>
  phoneOk: string
  phoneNo: string
  phoneUnsure: string
  esimOff: string
  groupDesk: string
}

export const PRE_TEXT: Record<AppLang, Text> = {
  id: {
    welcomeTitle: 'Tiba, langsung terhubung.',
    welcomeSub: 'Atur kartu SIM Saudi Anda sekarang. Begitu mendarat, langsung online.',
    points: ['Pilih paket sebelum terbang', 'Aktif otomatis saat mendarat', 'Bantuan dalam bahasa Anda'],
    start: 'Mulai',
    arrived: 'Saya sudah tiba',
    next: 'Lanjut',
    back: 'Kembali',
    tripTitle: 'Perjalanan Anda',
    tripType: 'Jenis perjalanan',
    trips: { umrah: 'Umrah', hajj: 'Haji', visit: 'Kunjungan' },
    stay: 'Lama tinggal',
    days: '{n} hari',
    airport: 'Bandara kedatangan',
    airports: { JED: 'Jeddah', MED: 'Madinah', RUH: 'Riyadh' },
    group: 'Grup Anda',
    groupName: 'Al-Noor Umrah Group',
    consent: 'Bagikan status saluran ke pembimbing grup',
    consentSub: 'Hanya status, saldo, dan kuota. Bisa dimatikan kapan saja.',
    simTitle: 'Jenis kartu SIM',
    simSub: 'Pilih yang paling mudah untuk Anda.',
    esim: 'eSIM',
    esimSub: 'Pasang sekarang, aktif saat mendarat. Tanpa antre.',
    physical: 'Kartu SIM fisik',
    physicalSub: 'Ambil di konter operator di bandara.',
    planTitle: 'Pilih paket',
    recommended: 'Disarankan untuk {n} hari Anda',
    priceNote: 'Harga dari katalog operator. Belum ada pembayaran sekarang.',
    confirm: 'Siapkan paket ini',
    readyTitle: 'Semua siap!',
    readySub: 'Paket Anda aktif otomatis saat Anda mendarat di {airport}.',
    rowPlan: 'Paket',
    rowSim: 'Kartu SIM',
    rowGroup: 'Pembimbing grup',
    groupSees: 'Melihat: siap, aktif saat tiba',
    groupPrivate: 'Tidak dibagikan',
    installEsim: 'Pasang eSIM',
    esimInstalled: 'eSIM terpasang',
    pickup: 'Ambil di konter operator, {airport}',
    whenLand: 'Saat mendarat',
    landSteps: [
      'Nyalakan ponsel. Hayyak akan menyapa Anda.',
      'Selesaikan pendaftaran di konter atau aplikasi operator.',
      'Tanpa internet? Kirim SMS ke 900, gratis.',
    ],
    landed: 'Saya sudah mendarat',
    stepOf: 'Langkah {n} dari 3',
    phoneTitle: 'Ponsel Anda',
    phones: { iphone: 'iPhone XS atau lebih baru', a12: 'Samsung Galaxy A12', unsure: 'Lainnya / tidak tahu' },
    phoneOk: 'Ponsel Anda mendukung eSIM.',
    phoneNo: 'Ponsel ini tidak mendukung eSIM. Grup Anda sudah menyiapkan kartu SIM untuk Anda.',
    phoneUnsure: 'Tekan *#06# di ponsel. Jika muncul nomor EID, ponsel Anda biasanya mendukung eSIM.',
    esimOff: 'Tidak didukung ponsel ini',
    groupDesk: 'Ambil di meja grup, {airport}',
  },
  ur: {
    welcomeTitle: 'پہنچتے ہی منسلک۔',
    welcomeSub: 'ابھی اپنی سعودی سم ترتیب دیں۔ اترتے ہی آن لائن ہوں۔',
    points: ['سفر سے پہلے پیکج منتخب کریں', 'اترتے ہی خود بخود فعال', 'آپ کی زبان میں مدد'],
    start: 'شروع کریں',
    arrived: 'میں پہنچ چکا ہوں',
    next: 'آگے',
    back: 'واپس',
    tripTitle: 'آپ کا سفر',
    tripType: 'سفر کی قسم',
    trips: { umrah: 'عمرہ', hajj: 'حج', visit: 'سیاحت' },
    stay: 'قیام کی مدت',
    days: '{n} دن',
    airport: 'آمد کا ہوائی اڈہ',
    airports: { JED: 'جدہ', MED: 'مدینہ', RUH: 'ریاض' },
    group: 'آپ کا گروپ',
    groupName: 'Al-Noor Umrah Group',
    consent: 'گروپ لیڈر کو لائن کی حالت دکھائیں',
    consentSub: 'صرف حالت، بیلنس اور ڈیٹا۔ کبھی بھی بند کر سکتے ہیں۔',
    simTitle: 'سم کی قسم',
    simSub: 'جو آپ کے لیے آسان ہو وہ منتخب کریں۔',
    esim: 'eSIM',
    esimSub: 'ابھی انسٹال کریں، اترتے ہی فعال۔ کوئی قطار نہیں۔',
    physical: 'عام سم کارڈ',
    physicalSub: 'ہوائی اڈے پر آپریٹر کاؤنٹر سے لیں۔',
    planTitle: 'پیکج منتخب کریں',
    recommended: 'آپ کے {n} دن کے لیے تجویز کردہ',
    priceNote: 'قیمتیں آپریٹر کی فہرست سے۔ ابھی کوئی ادائیگی نہیں۔',
    confirm: 'یہ پیکج تیار کریں',
    readyTitle: 'سب تیار ہے!',
    readySub: '{airport} میں اترتے ہی آپ کا پیکج خود بخود فعال ہو جائے گا۔',
    rowPlan: 'پیکج',
    rowSim: 'سم',
    rowGroup: 'گروپ لیڈر',
    groupSees: 'دیکھے گا: تیار، آمد پر فعال',
    groupPrivate: 'شیئر نہیں',
    installEsim: 'eSIM انسٹال کریں',
    esimInstalled: 'eSIM انسٹال ہو گئی',
    pickup: 'آپریٹر کاؤنٹر سے لیں، {airport}',
    whenLand: 'اترنے کے بعد',
    landSteps: [
      'فون آن کریں۔ حیّاک آپ کو خوش آمدید کہے گا۔',
      'کاؤنٹر یا آپریٹر ایپ پر رجسٹریشن مکمل کریں۔',
      'انٹرنیٹ نہیں؟ 900 پر مفت SMS کریں۔',
    ],
    landed: 'میں پہنچ گیا ہوں',
    stepOf: 'مرحلہ {n} از 3',
    phoneTitle: 'آپ کا فون',
    phones: { iphone: 'iPhone XS یا نیا', a12: 'Samsung Galaxy A12', unsure: 'کوئی اور / معلوم نہیں' },
    phoneOk: 'آپ کا فون eSIM سپورٹ کرتا ہے۔',
    phoneNo: 'یہ فون eSIM سپورٹ نہیں کرتا۔ آپ کے گروپ نے آپ کے لیے سم تیار کر رکھی ہے۔',
    phoneUnsure: 'فون پر *#06# ڈائل کریں۔ اگر EID نمبر نظر آئے تو عموماً آپ کا فون eSIM سپورٹ کرتا ہے۔',
    esimOff: 'اس فون پر دستیاب نہیں',
    groupDesk: 'گروپ ڈیسک سے لیں، {airport}',
  },
  en: {
    welcomeTitle: 'Arrive connected.',
    welcomeSub: 'Set up your Saudi SIM now. Be online the moment you land.',
    points: ['Pick your plan before the flight', 'Turns on by itself when you land', 'Help in your language'],
    start: 'Start',
    arrived: "I've already arrived",
    next: 'Next',
    back: 'Back',
    tripTitle: 'Your trip',
    tripType: 'Trip type',
    trips: { umrah: 'Umrah', hajj: 'Hajj', visit: 'Visit' },
    stay: 'Length of stay',
    days: '{n} days',
    airport: 'Arrival airport',
    airports: { JED: 'Jeddah', MED: 'Madinah', RUH: 'Riyadh' },
    group: 'Your group',
    groupName: 'Al-Noor Umrah Group',
    consent: 'Share my line status with my group leader',
    consentSub: 'Status, balance and data only. Turn off anytime.',
    simTitle: 'SIM type',
    simSub: 'Pick what is easiest for you.',
    esim: 'eSIM',
    esimSub: 'Install now, active when you land. No queue.',
    physical: 'Physical SIM',
    physicalSub: 'Pick it up at the operator counter at the airport.',
    planTitle: 'Choose a plan',
    recommended: 'Recommended for your {n} days',
    priceNote: "Prices from the operator's catalogue. No payment now.",
    confirm: 'Get this plan ready',
    readyTitle: "You're all set!",
    readySub: 'Your plan turns on by itself when you land in {airport}.',
    rowPlan: 'Plan',
    rowSim: 'SIM',
    rowGroup: 'Group leader',
    groupSees: 'Sees: ready, activates on arrival',
    groupPrivate: 'Not shared',
    installEsim: 'Install eSIM',
    esimInstalled: 'eSIM installed',
    pickup: 'Collect at the operator counter, {airport}',
    whenLand: 'When you land',
    landSteps: [
      'Turn on your phone. Hayyak will say hello.',
      "Finish registration at the counter or in the operator's app.",
      'No internet? Text 900, free.',
    ],
    landed: "I've landed",
    stepOf: 'Step {n} of 3',
    phoneTitle: 'Your phone',
    phones: { iphone: 'iPhone XS or newer', a12: 'Samsung Galaxy A12', unsure: 'Other / not sure' },
    phoneOk: 'Your phone supports eSIM.',
    phoneNo: "This phone doesn't support eSIM. Your group has a SIM card ready for you.",
    phoneUnsure: 'Dial *#06# on your phone. If an EID number shows, your phone usually supports eSIM.',
    esimOff: 'Not supported on this phone',
    groupDesk: 'Collect at the group desk, {airport}',
  },
}

/** Smallest plan that covers the whole stay (plans come from GET /operator/plans) */
export const recommend = (plans: Plan[], stay: number): Plan | undefined =>
  [...plans].sort((a, b) => a.days - b.days).find((p) => p.days >= stay) ?? plans[plans.length - 1]
