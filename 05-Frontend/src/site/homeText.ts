// Homepage additions for the approved reference: assistant panel, provider strip, four features. One language at a time.
import type { SiteLang } from './siteText'

export interface HomeExtra {
  cta: string
  assistant: string
  ask: string
  actions: [string, string, string]
  providers: string
  providersNote: string
  features: [string, string][]
}

export const HOME_EXTRA: Record<SiteLang, HomeExtra> = {
  en: {
    cta: 'Plan my journey',
    assistant: 'HAYYAK Assistant',
    ask: 'How can I help you today?',
    actions: ['Find a mobile plan', 'Activate my SIM or eSIM', 'Get connectivity support'],
    providers: 'Choose from Saudi providers',
    providersNote: 'Names for reference only. No partnership implied; operator data in this demo is simulated.',
    features: [
      ['Get connected quickly', 'SIM and eSIM options for your trip'],
      ['Recommendations that fit', 'Plans matched to your stay and needs'],
      ['Stay close to loved ones', 'Share status and get help when needed'],
      ['Safe and supported', 'Nothing is charged without your yes'],
    ],
  },
  ar: {
    cta: 'خطّط لرحلتي',
    assistant: 'مساعد حيّاك',
    ask: 'كيف أساعدك اليوم؟',
    actions: ['ابحث عن باقة جوال', 'فعّل شريحتي أو الشريحة الإلكترونية', 'احصل على دعم الاتصال'],
    providers: 'اختر من مشغّلي المملكة',
    providersNote: 'الأسماء للتعريف فقط ولا تعني شراكة؛ بيانات المشغّل في هذا العرض محاكاة.',
    features: [
      ['اتصال سريع', 'خيارات الشريحة والشريحة الإلكترونية لرحلتك'],
      ['توصيات تناسبك', 'باقات تناسب مدة إقامتك واحتياجك'],
      ['ابقَ قريباً من أحبتك', 'شارك حالة خطك واطلب المساعدة عند الحاجة'],
      ['آمن ومدعوم', 'لا يُخصم شيء دون موافقتك'],
    ],
  },
  ur: {
    cta: 'میرا سفر پلان کریں',
    assistant: 'حیّاک اسسٹنٹ',
    ask: 'آج میں آپ کی کیا مدد کروں؟',
    actions: ['موبائل پلان تلاش کریں', 'میری سم یا ای سم فعال کریں', 'کنکشن میں مدد لیں'],
    providers: 'سعودی آپریٹرز میں سے انتخاب کریں',
    providersNote: 'نام صرف حوالے کے لیے ہیں، کوئی شراکت نہیں؛ اس ڈیمو میں آپریٹر کا ڈیٹا فرضی ہے۔',
    features: [
      ['جلدی جڑیں', 'آپ کے سفر کے لیے سم اور ای سم کے اختیارات'],
      ['آپ کے مطابق تجاویز', 'آپ کے قیام اور ضرورت کے مطابق پلان'],
      ['اپنوں کے قریب رہیں', 'اسٹیٹس شیئر کریں اور ضرورت پر مدد لیں'],
      ['محفوظ اور مددگار', 'آپ کی اجازت کے بغیر کچھ نہیں کٹتا'],
    ],
  },
  id: {
    cta: 'Rencanakan perjalanan',
    assistant: 'Asisten HAYYAK',
    ask: 'Apa yang bisa saya bantu hari ini?',
    actions: ['Cari paket seluler', 'Aktifkan SIM atau eSIM saya', 'Bantuan koneksi'],
    providers: 'Pilih operator Saudi',
    providersNote: 'Nama hanya sebagai referensi, tanpa kemitraan; data operator di demo ini simulasi.',
    features: [
      ['Cepat terhubung', 'Pilihan SIM dan eSIM untuk perjalanan Anda'],
      ['Rekomendasi yang pas', 'Paket sesuai lama tinggal dan kebutuhan'],
      ['Dekat dengan keluarga', 'Bagikan status dan minta bantuan saat perlu'],
      ['Aman dan didukung', 'Tidak ada biaya tanpa persetujuan Anda'],
    ],
  },
}
