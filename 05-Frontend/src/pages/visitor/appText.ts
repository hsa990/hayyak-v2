// Visitor app copy, in the visitor's own language. The host UI stays Arabic; the visitor never has to read it.
// TODO: Yasser to review these strings in 06-Demo/LANGUAGE_QA.md before we show them on stage.
import type { LineStatus } from '../../shared/types'

export type AppLang = 'id' | 'ur' | 'en'

type Text = {
  dir: 'ltr' | 'rtl'
  hello: string
  tabs: { home: string; chat: string; help: string }
  status: Record<LineStatus | 'no_balance', string>
  statusSub: Record<LineStatus | 'no_balance', string>
  balance: string
  data: string
  plan: string
  updated: string
  next: string
  steps: [string, string, string]
  privacy: string
  showStaff: string
  lowTitle: string
  lowBody: string
  topupBtn: string
  sheetTitle: string
  sheetBody: string
  sheetYes: string
  sheetNo: string
  done: string
  failed: string
  okTitle: string
  okBody: string
  suspendedBody: string
  talk: string
  quick: string
  qChat: string
  qInternet: string
  qTopup: string
  qOffline: string
  internetMsg: string
  chatSub: string
  placeholder: string
  helpTitle: string
  helpSub: string
  smsTitle: string
  smsBody: string
  smsBtn: string
  staffTitle: string
  staffSub: string
  now: string
}

export const APP_TEXT: Record<AppLang, Text> = {
  id: {
    dir: 'ltr',
    hello: "Assalamu'alaikum, {name}",
    tabs: { home: 'Beranda', chat: 'Tanya Hayyak', help: 'Tanpa internet' },
    status: { active: 'Aktif', low_balance: 'Saldo menipis', no_balance: 'Saldo habis', not_activated: 'Belum aktif', suspended: 'Ditangguhkan' },
    statusSub: {
      active: 'Anda terhubung. Panggilan dan internet berjalan.',
      low_balance: 'Saldo Anda hampir habis.',
      no_balance: 'Saldo Anda habis. Internet akan berhenti.',
      not_activated: 'Kartu SIM Anda perlu didaftarkan dulu.',
      suspended: 'Saluran Anda ditangguhkan. Hayyak akan membantu.',
    },
    balance: 'Saldo',
    data: 'Kuota data',
    plan: 'Paket',
    updated: 'Diperbarui langsung',
    next: 'Langkah berikutnya',
    steps: ['Kartu SIM diterima', 'Daftar di konter operator (bawa paspor)', 'Saluran aktif'],
    privacy: 'Hayyak tidak pernah meminta data paspor atau sidik jari Anda.',
    showStaff: 'Tunjukkan ke petugas',
    lowTitle: 'Isi ulang agar tetap terhubung',
    lowBody: 'Tambah 30 SAR. Hayyak hanya bertindak setelah Anda setuju.',
    topupBtn: 'Isi ulang 30 SAR',
    sheetTitle: 'Isi ulang 30 SAR?',
    sheetBody: 'Ke nomor {msisdn}. Saldo baru: {b} SAR.',
    sheetYes: 'Ya, isi ulang',
    sheetNo: 'Batal',
    done: 'Berhasil! Saldo sekarang {b} SAR',
    failed: 'Gagal. Coba lagi.',
    okTitle: 'Semua beres',
    okBody: 'Hayyak memantau saluran Anda dan memberi tahu sebelum ada masalah.',
    suspendedBody: 'Hayyak sudah meneruskan masalah Anda ke petugas operator.',
    talk: 'Tanya Hayyak',
    quick: 'Bantuan cepat',
    qChat: 'Tanya Hayyak',
    qInternet: 'Internet mati',
    qTopup: 'Isi ulang',
    qOffline: 'Tanpa internet',
    internetMsg: 'internet tidak jalan',
    chatSub: 'Membalas dalam bahasa Anda',
    placeholder: 'Tulis pesan…',
    helpTitle: 'Tidak ada internet?',
    helpSub: 'Hayyak tetap bisa membantu.',
    smsTitle: 'Kirim SMS ke 900',
    smsBody: 'Gratis, tanpa kuota data. Tulis masalah Anda dalam bahasa apa pun.',
    smsBtn: 'Buka SMS',
    staffTitle: 'Tunjukkan ke petugas',
    staffSub: 'Hayyak menulis masalah Anda dalam bahasa Arab untuk petugas.',
    now: 'sekarang',
  },
  ur: {
    dir: 'rtl',
    hello: 'السلام علیکم، {name}',
    tabs: { home: 'ہوم', chat: 'حیّاک سے پوچھیں', help: 'انٹرنیٹ کے بغیر' },
    status: { active: 'فعال', low_balance: 'بیلنس کم ہے', no_balance: 'بیلنس ختم', not_activated: 'ابھی فعال نہیں', suspended: 'معطل' },
    statusSub: {
      active: 'آپ کا کنکشن ٹھیک ہے۔ کالز اور انٹرنیٹ چل رہے ہیں۔',
      low_balance: 'آپ کا بیلنس کم ہو رہا ہے۔',
      no_balance: 'آپ کا بیلنس ختم ہو گیا ہے۔ انٹرنیٹ بند ہو جائے گا۔',
      not_activated: 'آپ کی سم کو پہلے رجسٹر کروانا ہوگا۔',
      suspended: 'آپ کی لائن معطل ہے۔ حیّاک مدد کرے گا۔',
    },
    balance: 'بیلنس',
    data: 'ڈیٹا',
    plan: 'پیکج',
    updated: 'براہ راست اپ ڈیٹ',
    next: 'اگلا قدم',
    steps: ['سم کارڈ مل گیا', 'آپریٹر کاؤنٹر پر رجسٹریشن (پاسپورٹ ساتھ رکھیں)', 'لائن فعال'],
    privacy: 'حیّاک کبھی آپ کا پاسپورٹ یا فنگر پرنٹ نہیں مانگتا۔',
    showStaff: 'عملے کو دکھائیں',
    lowTitle: 'رابطے میں رہنے کے لیے ری چارج کریں',
    lowBody: '30 ریال شامل کریں۔ حیّاک آپ کی اجازت کے بغیر کچھ نہیں کرتا۔',
    topupBtn: '30 ریال ری چارج',
    sheetTitle: '30 ریال ری چارج کریں؟',
    sheetBody: 'نمبر {msisdn} پر۔ نیا بیلنس: {b} ریال۔',
    sheetYes: 'جی، ری چارج کریں',
    sheetNo: 'منسوخ',
    done: 'ہو گیا! اب بیلنس {b} ریال ہے',
    failed: 'نہیں ہو سکا۔ دوبارہ کوشش کریں۔',
    okTitle: 'سب ٹھیک ہے',
    okBody: 'حیّاک آپ کی لائن پر نظر رکھتا ہے اور مسئلہ ہونے سے پہلے بتا دے گا۔',
    suspendedBody: 'حیّاک نے آپ کا مسئلہ آپریٹر کے عملے کو بھیج دیا ہے۔',
    talk: 'حیّاک سے پوچھیں',
    quick: 'فوری مدد',
    qChat: 'حیّاک سے پوچھیں',
    qInternet: 'انٹرنیٹ بند ہے',
    qTopup: 'ری چارج',
    qOffline: 'انٹرنیٹ کے بغیر',
    internetMsg: 'میرا انٹرنیٹ نہیں چل رہا',
    chatSub: 'آپ کی زبان میں جواب',
    placeholder: 'پیغام لکھیں…',
    helpTitle: 'انٹرنیٹ نہیں ہے؟',
    helpSub: 'حیّاک پھر بھی مدد کر سکتا ہے۔',
    smsTitle: '900 پر SMS بھیجیں',
    smsBody: 'مفت، ڈیٹا کے بغیر۔ اپنا مسئلہ کسی بھی زبان میں لکھیں۔',
    smsBtn: 'SMS کھولیں',
    staffTitle: 'عملے کو دکھائیں',
    staffSub: 'حیّاک نے آپ کا مسئلہ عملے کے لیے عربی میں لکھ دیا ہے۔',
    now: 'ابھی',
  },
  en: {
    dir: 'ltr',
    hello: 'Welcome, {name}',
    tabs: { home: 'Home', chat: 'Ask Hayyak', help: 'No internet' },
    status: { active: 'Active', low_balance: 'Low balance', no_balance: 'No balance', not_activated: 'Not active yet', suspended: 'Suspended' },
    statusSub: {
      active: "You're connected. Calls and internet work.",
      low_balance: 'Your balance is running low.',
      no_balance: 'Your balance is used up. Internet will stop.',
      not_activated: 'Your SIM needs to be registered first.',
      suspended: 'Your line is suspended. Hayyak will help.',
    },
    balance: 'Balance',
    data: 'Data',
    plan: 'Plan',
    updated: 'Live',
    next: 'Next step',
    steps: ['SIM received', 'Register at the operator counter (bring your passport)', 'Line active'],
    privacy: 'Hayyak never asks for your passport details or fingerprints.',
    showStaff: 'Show to staff',
    lowTitle: 'Top up to stay connected',
    lowBody: 'Add 30 SAR. Hayyak only acts after you say yes.',
    topupBtn: 'Top up 30 SAR',
    sheetTitle: 'Top up 30 SAR?',
    sheetBody: 'To {msisdn}. New balance: {b} SAR.',
    sheetYes: 'Yes, top up',
    sheetNo: 'Cancel',
    done: 'Done! Balance is now {b} SAR',
    failed: "Couldn't top up. Try again.",
    okTitle: 'All good',
    okBody: 'Hayyak watches your line and tells you before anything goes wrong.',
    suspendedBody: 'Hayyak has passed your case to the operator staff.',
    talk: 'Ask Hayyak',
    quick: 'Quick help',
    qChat: 'Ask Hayyak',
    qInternet: 'No internet',
    qTopup: 'Top up',
    qOffline: 'Without data',
    internetMsg: 'my internet is not working',
    chatSub: 'Replies in your language',
    placeholder: 'Type a message…',
    helpTitle: 'No internet?',
    helpSub: 'Hayyak can still help.',
    smsTitle: 'Text 900',
    smsBody: 'Free, no data needed. Describe the problem in any language.',
    smsBtn: 'Open SMS',
    staffTitle: 'Show to staff',
    staffSub: 'Hayyak wrote your problem in Arabic for the staff.',
    now: 'now',
  },
}

/** The Arabic card a visitor shows to counter staff: generated from the live line status */
export function staffNote(status: LineStatus, balance: number, msisdn: string, language: string): string {
  const body: Record<LineStatus, string> = {
    not_activated: 'هذه الشريحة لم تُفعَّل بعد، وأحتاج إلى إكمال تسجيلها.',
    low_balance: balance <= 0 ? 'نفد رصيد هذا الخط، وأحتاج إلى شحنه.' : 'رصيد هذا الخط منخفض، وأحتاج إلى شحنه.',
    suspended: 'هذا الخط موقوف، وأحتاج إلى المساعدة في إعادة تشغيله.',
    active: 'أحتاج إلى مساعدة في هذا الخط.',
  }
  return `مرحباً، رقمي ${msisdn}.\n${body[status]}\nلغتي: ${language}. شكراً لك.`
}

export const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))
