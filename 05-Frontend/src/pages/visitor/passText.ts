// Copy for the connectivity pass and the recovery flow, in the visitor's language.
// TODO: Yasser to check the Indonesian and Urdu lines in 06-Demo/LANGUAGE_QA.md.
import type { AppLang } from './appText'

type PassText = {
  dataLeft: string
  of: string
  validFor: string
  restored: string
  track: [string, string, string]
  help: string
  sheetNote: string
  retry: string
  noLine: string
  group: string
  supportedBy: string
  stop: string
  stopTitle: string
  stopBody: string
  stopYes: string
  stopped: string
  resume: string
  hostTopped: string
  notAvailable: string
}

export const PASS_TEXT: Record<AppLang, PassText> = {
  id: {
    dataLeft: 'Kuota tersisa',
    of: 'dari {n} GB',
    validFor: 'Berlaku {n} hari lagi',
    restored: 'Tersambung kembali. Saldo sekarang {b} SAR.',
    track: ['Terdeteksi', 'Persetujuan Anda', 'Pulih'],
    help: 'Bantuan',
    sheetNote: 'Diproses oleh operator. Tidak ada yang berubah sebelum Anda setuju.',
    retry: 'Coba lagi',
    noLine: 'Memuat saluran Anda…',
    group: 'Grup Umrah Al-Noor',
    supportedBy: 'Didampingi {g} · hanya melihat status saluran',
    stop: 'Hentikan',
    stopTitle: 'Hentikan pendampingan {g}?',
    stopBody: '{g} tidak akan lagi melihat status saluran Anda. Layanan Anda tetap berjalan seperti biasa.',
    stopYes: 'Ya, hentikan',
    stopped: 'Pendampingan {g} dihentikan. Anda bisa mengaktifkannya lagi kapan saja.',
    resume: 'Aktifkan lagi',
    hostTopped: '{g} mengisi ulang {a} SAR untuk Anda.',
    notAvailable: 'Belum tersedia di server demo.',
  },
  ur: {
    dataLeft: 'باقی ڈیٹا',
    of: '{n} GB میں سے',
    validFor: 'مزید {n} دن کارآمد',
    restored: 'دوبارہ منسلک۔ اب بیلنس {b} SAR ہے۔',
    track: ['مسئلہ ملا', 'آپ کی منظوری', 'بحال'],
    help: 'مدد',
    sheetNote: 'یہ کارروائی آپریٹر کرتا ہے۔ آپ کی منظوری کے بغیر کچھ نہیں بدلے گا۔',
    retry: 'دوبارہ کوشش کریں',
    noLine: 'آپ کی لائن لوڈ ہو رہی ہے…',
    group: 'النور عمرہ گروپ',
    supportedBy: '{g} آپ کی مدد کرتا ہے · صرف لائن کی حالت دیکھتا ہے',
    stop: 'روکیں',
    stopTitle: '{g} کی مدد روکیں؟',
    stopBody: '{g} آپ کی لائن کی حالت مزید نہیں دیکھ سکے گا۔ آپ کی سروس پہلے کی طرح چلتی رہے گی۔',
    stopYes: 'جی، روکیں',
    stopped: '{g} کی مدد روک دی گئی۔ آپ کسی بھی وقت دوبارہ شروع کر سکتے ہیں۔',
    resume: 'دوبارہ شروع کریں',
    hostTopped: '{g} نے آپ کے لیے {a} SAR کا ری چارج کیا۔',
    notAvailable: 'ڈیمو سرور پر ابھی دستیاب نہیں۔',
  },
  en: {
    dataLeft: 'Data left',
    of: 'of {n} GB',
    validFor: 'Valid {n} more days',
    restored: 'Reconnected. Balance is now {b} SAR.',
    track: ['Detected', 'Your approval', 'Restored'],
    help: 'Help',
    sheetNote: 'Processed by the operator. Nothing changes until you agree.',
    retry: 'Try again',
    noLine: 'Loading your line…',
    group: 'Al-Noor Umrah Group',
    supportedBy: 'Supported by {g} · sees line status only',
    stop: 'Stop',
    stopTitle: 'Stop support from {g}?',
    stopBody: '{g} will no longer see your line status. Your service keeps working as before.',
    stopYes: 'Yes, stop',
    stopped: 'Support from {g} is stopped. You can turn it back on any time.',
    resume: 'Turn back on',
    hostTopped: '{g} topped up {a} SAR for you.',
    notAvailable: 'Not available on the demo server yet.',
  },
}
