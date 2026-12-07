// "Before you fly home" reminder (stage 5 of the journey in the team report), in the visitor's language.
// TODO: Yasser to review in 06-Demo/LANGUAGE_QA.md.
import type { AppLang } from './appText'

export const DEPART_TEXT: Record<AppLang, {
  title: string
  body: string
  tips: [string, string]
  checkBalance: string
  balanceMsg: string
  addBalance: string
}> = {
  id: {
    title: 'Paket Anda berakhir dalam {n} hari',
    body: 'Saldo tersisa: {b} SAR. Gunakan sebelum paket berakhir.',
    tips: ['Tanya Hayyak kapan saja berapa sisa saldo dan kuota Anda.', 'Pakai eSIM? Aktifkan lagi nomor rumah Anda di Pengaturan sebelum terbang.'],
    checkBalance: 'Cek saldo saya',
    balanceMsg: 'Berapa saldo saya?',
    addBalance: 'Tinggal lebih lama',
  },
  ur: {
    title: 'آپ کا پیکج {n} دن میں ختم ہو گا',
    body: 'باقی بیلنس: {b} ریال۔ پیکج ختم ہونے سے پہلے استعمال کر لیں۔',
    tips: ['حیّاک سے کبھی بھی اپنا باقی بیلنس اور ڈیٹا پوچھیں۔', 'eSIM استعمال کر رہے ہیں؟ واپسی سے پہلے سیٹنگز میں اپنی گھر والی لائن دوبارہ آن کریں۔'],
    checkBalance: 'میرا بیلنس دیکھیں',
    balanceMsg: 'میرا بیلنس کتنا ہے؟',
    addBalance: 'مزید قیام',
  },
  en: {
    title: 'Your plan ends in {n} days',
    body: 'Balance left: {b} SAR. Use it before the plan ends.',
    tips: ['Ask Hayyak anytime how much balance and data you have left.', 'On eSIM? Switch your home line back on in Settings before you fly.'],
    checkBalance: 'Check my balance',
    balanceMsg: "What's my balance?",
    addBalance: 'Staying longer',
  },
}
