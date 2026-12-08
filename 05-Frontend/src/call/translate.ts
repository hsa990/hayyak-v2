// Turn-based translation between the caller (ar / en / ur / id / hi / bn) and the Arabic-speaking agent.
// Order: same language → the phrase bank (fixed demo lines, translated in advance) → the browser's on-device
// Translator API (Chrome 138+, no key, no server) → fail honestly. Every result says where it came from.
// Urdu, Indonesian and Bengali bank lines are NOT yet reviewed by native speakers (06-Demo/LANGUAGE_QA.md).
import type { CallLang } from './callScript'
import { API_URL, newDemoSession, sessionHeaders } from '../shared/api'

export type TrSource = 'same' | 'bank' | 'claude' | 'browser' | 'failed'
export interface Translation { text: string; lang: CallLang; source: TrSource; ms: number; error?: string }

type Row = Record<CallLang, string>

/** What the caller says after the transfer (the "speak" button in the human phase) */
export const CALLER_HUMAN_LINES: Row[] = [
  {
    ar: 'أعدت تشغيل الجوال، لكن الإنترنت ما زال لا يعمل.',
    en: "I restarted my phone, but the internet still isn't working.",
    ur: 'میں نے فون دوبارہ چلایا، لیکن انٹرنیٹ اب بھی نہیں چل رہا۔',
    id: 'Sudah saya restart, tapi internet masih tidak jalan.',
    hi: 'मैंने फ़ोन दोबारा चालू किया, लेकिन इंटरनेट अब भी नहीं चल रहा।',
    bn: 'আমি ফোনটা আবার চালু করেছি, কিন্তু ইন্টারনেট এখনও চলছে না।',
  },
  {
    ar: 'حسنًا، شكرًا. أرجو أن تبلغوني.',
    en: 'Okay, thank you. Please keep me posted.',
    ur: 'ٹھیک ہے، شکریہ۔ مجھے اطلاع دے دیجیے گا۔',
    id: 'Baik, terima kasih. Tolong kabari saya.',
    hi: 'ठीक है, धन्यवाद। कृपया मुझे बताते रहिए।',
    bn: 'ঠিক আছে, ধন্যবাদ। দয়া করে আমাকে জানাতে থাকবেন।',
  },
]

/** The agent's quick replies (Arabic), with fixed translations */
export const AGENT_QUICK: (Row & { label: string })[] = [
  {
    label: 'ترحيب دون إعادة',
    ar: 'أهلًا، معك موظف خدمة العملاء. اطّلعت على مشكلتك، فلا داعي لإعادتها.',
    en: "Hello, this is customer service. I've read your issue, so you don't need to repeat it.",
    ur: 'السلام علیکم، میں کسٹمر سروس سے بات کر رہا ہوں۔ میں نے آپ کا مسئلہ دیکھ لیا ہے، آپ کو دوبارہ بتانے کی ضرورت نہیں۔',
    id: 'Halo, saya petugas layanan pelanggan. Saya sudah membaca masalah Anda, jadi Anda tidak perlu mengulanginya.',
    hi: 'नमस्ते, मैं ग्राहक सेवा से बोल रहा हूँ। मैंने आपकी समस्या पढ़ ली है, आपको दोबारा बताने की ज़रूरत नहीं।',
    bn: 'আসসালামু আলাইকুম, আমি গ্রাহক সেবা থেকে বলছি। আমি আপনার সমস্যাটা পড়েছি, আপনাকে আবার বলতে হবে না।',
  },
  {
    label: 'هل أعاد التشغيل؟',
    ar: 'هل أعدت تشغيل الجوال بعد وصول الإعدادات؟',
    en: 'Did you restart your phone after the settings arrived?',
    ur: 'کیا آپ نے سیٹنگز ملنے کے بعد فون دوبارہ چلایا؟',
    id: 'Apakah Anda sudah menyalakan ulang ponsel setelah pengaturan diterima?',
    hi: 'क्या सेटिंग्स मिलने के बाद आपने फ़ोन दोबारा चालू किया?',
    bn: 'সেটিংস পাওয়ার পর আপনি কি ফোনটা আবার চালু করেছিলেন?',
  },
  {
    label: 'إعادة تسجيل الخط',
    ar: 'سأعيد تسجيل خطك في الشبكة الآن، انتظر لحظة من فضلك.',
    en: "I'm re-registering your line on the network now, please wait a moment.",
    ur: 'میں ابھی آپ کی لائن کو نیٹ ورک پر دوبارہ رجسٹر کر رہا ہوں، براہ کرم ایک لمحہ انتظار کریں۔',
    id: 'Saya akan mendaftarkan ulang nomor Anda ke jaringan sekarang, mohon tunggu sebentar.',
    hi: 'मैं अभी आपकी लाइन को नेटवर्क पर दोबारा रजिस्टर कर रहा हूँ, कृपया एक पल रुकिए।',
    bn: 'আমি এখন নেটওয়ার্কে আপনার লাইন আবার নিবন্ধন করছি, দয়া করে একটু অপেক্ষা করুন।',
  },
  {
    label: 'فتح بلاغ فني',
    ar: 'سأفتح لك بلاغًا لدى الفريق الفني، وسنرسل لك التحديثات بلغتك.',
    en: "I'm opening a report with the technical team, and we'll send you updates in your language.",
    ur: 'میں تکنیکی ٹیم کے لیے شکایت درج کر رہا ہوں، اور ہم آپ کو آپ کی زبان میں اپ ڈیٹس بھیجیں گے۔',
    id: 'Saya akan membuat laporan untuk tim teknis, dan kami akan mengirim kabar terbaru dalam bahasa Anda.',
    hi: 'मैं तकनीकी टीम के लिए शिकायत दर्ज कर रहा हूँ, और हम आपको आपकी भाषा में अपडेट भेजेंगे।',
    bn: 'আমি কারিগরি দলের জন্য একটি অভিযোগ খুলছি, আর আমরা আপনার ভাষায় আপনাকে আপডেট পাঠাব।',
  },
  {
    label: 'شكر وختام',
    ar: 'شكرًا لصبرك. هل هناك شيء آخر أساعدك فيه؟',
    en: 'Thank you for your patience. Is there anything else I can help with?',
    ur: 'آپ کے صبر کا شکریہ۔ کیا میں کسی اور چیز میں مدد کر سکتا ہوں؟',
    id: 'Terima kasih atas kesabaran Anda. Ada lagi yang bisa saya bantu?',
    hi: 'आपके धैर्य के लिए धन्यवाद। क्या मैं किसी और चीज़ में मदद कर सकता हूँ?',
    bn: 'ধৈর্য ধরার জন্য ধন্যবাদ। আর কোনো কিছুতে কি সাহায্য করতে পারি?',
  },
]

const norm = (s: string) => s.trim().toLowerCase().replace(/[\s.!?؟،,۔]+/g, ' ').trim()
const BANK: Row[] = [...CALLER_HUMAN_LINES, ...AGENT_QUICK]

function fromBank(text: string, from: CallLang, to: CallLang): string | null {
  const n = norm(text)
  for (const r of BANK) if (norm(r[from]) === n) return r[to]
  return null
}

// ---------- HAYYAK server: /live/translate (03-Backend/app/live; any key stays on the server) ----------
async function viaServer(text: string, from: CallLang, to: CallLang): Promise<string> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 9000)
  try {
    const go = async () => fetch(`${API_URL}/live/translate`, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', ...(await sessionHeaders()) }, body: JSON.stringify({ text, source: from, target: to }) })
    let r = await go()
    if (r.status === 401) { await newDemoSession().catch(() => {}); r = await go() }
    if (!r.ok) { let d = r.statusText; try { d = (await r.json()).detail ?? d } catch { /* not JSON */ } throw new Error(String(d)) }
    return String((await r.json()).text)
  } catch (e) {
    throw new Error((e as Error).name === 'AbortError' ? 'server timeout' : (e as Error).message === 'Failed to fetch' ? 'server unreachable' : (e as Error).message)
  } finally { clearTimeout(timer) }
}

// ---------- browser on-device translator (Chrome Translator API) ----------
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const TranslatorApi: any = typeof self !== 'undefined' ? (self as any).Translator : undefined
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const cache = new Map<string, Promise<any>>()

export const browserTranslatorPresent = () => !!TranslatorApi

const withTimeout = <V,>(p: Promise<V>, ms: number, what: string) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error(`${what} timed out`)), ms))])

/** 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'absent' */
export async function browserPairState(from: CallLang, to: CallLang): Promise<string> {
  if (!TranslatorApi) return 'absent'
  try { return await withTimeout(TranslatorApi.availability({ sourceLanguage: from, targetLanguage: to }), 4000, 'availability') } catch { return 'unknown' }
}

async function viaBrowser(text: string, from: CallLang, to: CallLang): Promise<string> {
  if (!TranslatorApi) throw new Error('no on-device translator in this browser')
  const key = `${from}>${to}`
  if (!cache.has(key)) cache.set(key, TranslatorApi.create({ sourceLanguage: from, targetLanguage: to }))
  try {
    const tr = await withTimeout(cache.get(key)!, 6000, 'translator download')
    return String(await withTimeout(tr.translate(text), 8000, 'translation'))
  } catch (e) {
    cache.delete(key)
    throw e
  }
}

/** Prepare a language pair while the agent accepts the call (the model may need a one-time download) */
export function warmUp(from: CallLang, to: CallLang) {
  if (!TranslatorApi || from === to) return
  const key = `${from}>${to}`
  if (!cache.has(key)) cache.set(key, TranslatorApi.create({ sourceLanguage: from, targetLanguage: to }).catch((e: unknown) => { cache.delete(key); throw e }))
  cache.get(key)!.catch(() => { /* reported when used */ })
}

export async function translate(text: string, from: CallLang, to: CallLang): Promise<Translation> {
  const t0 = performance.now()
  const ms = () => Math.round(performance.now() - t0)
  if (from === to) return { text, lang: to, source: 'same', ms: 0 }
  let serverErr = ''
  const b = fromBank(text, from, to)
  if (b) return { text: b, lang: to, source: 'bank', ms: ms() }
  try {
    const out = await viaServer(text, from, to)
    return { text: out, lang: to, source: 'claude', ms: ms() }
  } catch (e) { serverErr = (e as Error).message }
  try {
    const out = await viaBrowser(text, from, to)
    return { text: out, lang: to, source: 'browser', ms: ms() }
  } catch (e) {
    return { text: '', lang: to, source: 'failed', ms: ms(), error: serverErr ? `server: ${serverErr}; browser: ${(e as Error).message}` : (e as Error).message }
  }
}

export const SOURCE_LABEL: Record<TrSource, { ar: string; en: string }> = {
  same: { ar: 'نفس اللغة', en: 'same language' },
  bank: { ar: 'ترجمة جاهزة (جملة عرض)', en: 'prepared translation (demo line)' },
  claude: { ar: 'ترجمة آلية عبر خادم حيّاك', en: 'machine translation via the HAYYAK server' },
  browser: { ar: 'مترجم المتصفح على الجهاز', en: 'on-device browser translator' },
  failed: { ar: 'فشلت الترجمة', en: 'translation failed' },
}
