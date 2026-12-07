// TODO: remove when Obai ships the backend and Khalid ships /agent/chat.
// Fake, in-browser stand-in that follows 02-Architecture/API_CONTRACTS.md so the screens can be built now.
// All names and numbers are fictional. Switch off with VITE_USE_MOCK=false.
import type { Api, TopupOffer } from '../shared/api'
import { ApiError } from '../shared/api'
import type {
  Plan,
  AgentMessage, Alert, Channel, ChatReply, DemoEvent, HostLine, HostStatus, Language, LineStatus, OperatorLine, Summary,
} from '../shared/types'

interface MockLine {
  id: string
  language: Language
  msisdn: string
  visitor_name: string
  country: string
  status: LineStatus
  consent: boolean
  balance_sar: number
  data_mb_left: number
  plan: string
  updated_at: string
}

const FIRST: Record<string, string[]> = {
  ID: ['Siti', 'Budi', 'Dewi', 'Agus', 'Rina', 'Hendra', 'Nur', 'Wahyu'],
  PK: ['Muhammad', 'Ayesha', 'Bilal', 'Fatima', 'Imran', 'Sana'],
  IN: ['Abdul', 'Zainab', 'Faisal', 'Rukhsar', 'Irfan'],
  EG: ['Ahmed', 'Mona', 'Khaled', 'Heba'],
  BD: ['Rahim', 'Nasrin', 'Karim', 'Shirin'],
  TR: ['Mehmet', 'Elif', 'Yusuf', 'Zeynep'],
}
const LAST: Record<string, string[]> = {
  ID: ['Rahayu', 'Santoso', 'Lestari', 'Pratama', 'Wijaya'],
  PK: ['Aslam', 'Khan', 'Qureshi', 'Malik'],
  IN: ['Rahman', 'Sheikh', 'Ansari'],
  EG: ['Hassan', 'Mostafa', 'Ibrahim'],
  BD: ['Hossain', 'Akter', 'Uddin'],
  TR: ['Yılmaz', 'Demir', 'Kaya'],
}
const COUNTRIES = ['ID', 'ID', 'ID', 'PK', 'PK', 'IN', 'EG', 'BD', 'TR']
const LANG_OF: Record<string, Language> = { ID: 'id', PK: 'ur', IN: 'ur', EG: 'ar', BD: 'en', TR: 'en' }
// Same fictional catalogue as the backend's GET /operator/plans
const CATALOGUE: Plan[] = [
  { id: 'umrah10', name: 'Umrah 10 days', name_ar: 'عمرة 10 أيام', days: 10, data_gb: 10, price_sar: 50 },
  { id: 'umrah15', name: 'Umrah 15 days', name_ar: 'عمرة 15 يوماً', days: 15, data_gb: 20, price_sar: 80 },
  { id: 'umrah21', name: 'Umrah 21 days', name_ar: 'عمرة 21 يوماً', days: 21, data_gb: 30, price_sar: 110 },
]
const PLANS = CATALOGUE.map((p) => p.name)

// Small deterministic random so every reset gives the same 200 lines
function rng(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    return seed / 0x7fffffff
  }
}
const now = () => new Date().toISOString()

function seedLines(): MockLine[] {
  const r = rng(42)
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const lines: MockLine[] = [
    { id: 'L001', language: 'id', msisdn: '0590000001', visitor_name: 'Siti Rahayu', country: 'ID', status: 'not_activated', consent: true, balance_sar: 0, data_mb_left: 0, plan: 'Umrah 15 days', updated_at: now() },
    { id: 'L002', language: 'ur', msisdn: '0590000002', visitor_name: 'Muhammad Aslam', country: 'PK', status: 'active', consent: true, balance_sar: 15, data_mb_left: 2700, plan: 'Umrah 15 days', updated_at: now() },
    { id: 'L003', language: 'id', msisdn: '0590000003', visitor_name: 'Budi Santoso', country: 'ID', status: 'active', consent: true, balance_sar: 35, data_mb_left: 6300, plan: 'Umrah 15 days', updated_at: now() },
  ]
  for (let i = 4; i <= 200; i++) {
    const c = pick(COUNTRIES)
    const x = r()
    const status: LineStatus = x < 0.9 ? 'active' : x < 0.95 ? 'low_balance' : x < 0.98 ? 'not_activated' : 'suspended'
    const balance = status === 'active' ? 20 + Math.floor(r() * 80) : status === 'low_balance' ? Math.floor(r() * 5) : 0
    lines.push({
      id: `L${String(i).padStart(3, '0')}`,
      language: LANG_OF[c] ?? 'en',
      msisdn: `0590${String(i).padStart(6, '0')}`,
      visitor_name: `${pick(FIRST[c])} ${pick(LAST[c])}`,
      country: c,
      status,
      consent: r() > 0.08,
      balance_sar: balance,
      data_mb_left: status === 'active' ? Math.floor(r() * 15000) : status === 'low_balance' ? Math.floor(r() * 300) : 0,
      plan: pick(PLANS),
      // older than the personas, so live demo events always sort to the top of the alerts
      updated_at: new Date(Date.now() - (60 + Math.floor(r() * 180)) * 60_000).toISOString(),
    })
  }
  return lines
}

let lines = seedLines()
let events: DemoEvent[] = []
type Snap = DemoEvent['before']
const snap = (l: MockLine): Snap => ({ status: l.status, balance_sar: l.balance_sar, data_mb_left: l.data_mb_left })
const sessions = new Map<string, { lastDiagnosis?: string }>()
// Proactive messages Hayyak sent first, and lines with an open top-up offer from such a message
let outbox: AgentMessage[] = []
const pendingOffer = new Set<string>()

const delay = <T,>(v: T) => new Promise<T>((res) => setTimeout(() => res(v), 120))
const find = (msisdn: string) => {
  const l = lines.find((x) => x.msisdn === msisdn)
  if (!l) throw new ApiError(404, 'line not found')
  return l
}
const log = (l: MockLine, type: DemoEvent['type'], source: DemoEvent['source'], before: Snap) => {
  events = [{ at: now(), msisdn: l.msisdn, type, source, channel: null, before, after: snap(l) }, ...events].slice(0, 50)
}
const toOperator = (l: MockLine): OperatorLine => ({
  msisdn: l.msisdn, status: l.status, balance_sar: l.balance_sar, data_mb_left: l.data_mb_left, plan: l.plan, updated_at: l.updated_at,
})
const hostStatus = (l: MockLine): HostStatus => (l.consent ? l.status : 'no_consent')
const mask = (m: string) => `${m.slice(0, 4)}••••${m.slice(-2)}`
const toHost = (l: MockLine): HostLine => ({
  id: l.id, msisdn: l.consent ? l.msisdn : mask(l.msisdn), visitor_name: l.visitor_name, country: l.country, status: hostStatus(l), consent: l.consent,
  balance_sar: l.consent ? l.balance_sar : null, data_mb_left: l.consent ? l.data_mb_left : null, plan: l.plan, updated_at: l.updated_at,
  phone_off: null,
})

function topup(msisdn: string, amount: number, source: DemoEvent['source'] = 'operator'): OperatorLine {
  const l = find(msisdn)
  const before = snap(l)
  if (amount <= 0 || amount > 500) throw new ApiError(422, 'amount_sar must be 0–500')
  if (l.status === 'not_activated' || l.status === 'suspended') throw new ApiError(409, `line is ${l.status}`)
  l.balance_sar += amount
  l.data_mb_left += amount * 100
  l.status = 'active'
  l.updated_at = now()
  pendingOffer.delete(msisdn) // a top-up from any channel answers an open offer
  log(l, 'topup', source, before)
  return toOperator(l)
}

const ALERT_AR: Partial<Record<LineStatus, string>> = {
  low_balance: 'الرصيد منخفض أو نفد',
  not_activated: 'الشريحة لم تُفعّل بعد: التسجيل غير مكتمل',
  suspended: 'الخط موقوف',
}

// ---- very small scripted agent, only enough for the three demo personas ----
const REPLIES: Record<string, Record<Language, string> & { ar_tr: string }> = {
  registration_pending: {
    id: 'Kartu SIM Anda belum aktif karena pendaftaran belum selesai. Silakan kunjungi konter operator terdekat di bandara. Pengawas grup Anda sudah diberi tahu.',
    ur: 'آپ کی سم ابھی فعال نہیں ہے کیونکہ رجسٹریشن مکمل نہیں ہوئی۔ براہ کرم قریبی آپریٹر کاؤنٹر پر جائیں۔',
    en: 'Your SIM is not active yet because registration is not finished. Please visit the nearest operator counter.',
    ar: 'شريحتك غير مفعّلة لأن التسجيل لم يكتمل. يرجى زيارة أقرب منفذ للمشغل.',
    ar_tr: 'شريحتك غير مفعّلة لأن التسجيل لم يكتمل. يرجى زيارة أقرب منفذ للمشغل في المطار. تم إبلاغ مشرف مجموعتك.',
  },
  activated_ok: {
    id: 'Selamat datang di Arab Saudi! Kartu SIM Anda sudah aktif: saldo {b} riyal. Selamat menunaikan ibadah umrah.',
    ur: 'سعودی عرب میں خوش آمدید! آپ کی سم فعال ہو گئی ہے: بیلنس {b} ریال۔',
    en: 'Welcome to Saudi Arabia! Your SIM is now active, balance {b} SAR.',
    ar: 'أهلاً بك في المملكة! شريحتك مفعّلة الآن، رصيدك {b} ريال.',
    ar_tr: 'أهلاً بك في المملكة! شريحتك مفعّلة الآن، رصيدك {b} ريال. عمرة مقبولة.',
  },
  balance_offer: {
    id: 'Saldo Anda habis. Mau saya isi ulang 30 riyal? Jawab "ya".',
    ur: 'آپ کا بیلنس ختم ہو گیا ہے۔ کیا میں 30 ریال کا ری چارج کر دوں؟ "جی" لکھیں۔',
    en: 'Your balance is used up. Shall I top up 30 SAR? Reply "yes".',
    ar: 'نفد رصيدك. هل أشحن لك 30 ريالاً؟ اكتب "نعم".',
    ar_tr: 'نفد رصيدك. هل أشحن لك 30 ريالاً؟ اكتب "نعم".',
  },
  topup_done: {
    id: 'Selesai! 30 riyal sudah ditambahkan. Saldo Anda sekarang {b} riyal.',
    ur: 'ہو گیا! 30 ریال شامل کر دیے گئے۔ آپ کا بیلنس اب {b} ریال ہے۔',
    en: 'Done! 30 SAR added. Your balance is now {b} SAR.',
    ar: 'تم! أُضيف 30 ريالاً. رصيدك الآن {b} ريال.',
    ar_tr: 'تم! أُضيف 30 ريالاً. رصيدك الآن {b} ريال.',
  },
  balance_ok: {
    id: 'Saldo Anda {b} riyal. Semuanya baik.',
    ur: 'آپ کا بیلنس {b} ریال ہے۔ سب ٹھیک ہے۔',
    en: 'Your balance is {b} SAR. All good.',
    ar: 'رصيدك {b} ريال. كل شيء على ما يرام.',
    ar_tr: 'رصيدك {b} ريال. كل شيء على ما يرام.',
  },
  apn: {
    id: 'Nomor Anda aktif dan ada saldo. Coba: Pengaturan → Seluler → Data seluler AKTIF, lalu nyalakan ulang ponsel.',
    ur: 'آپ کی لائن فعال ہے۔ سیٹنگز ← موبائل ڈیٹا آن کریں، پھر فون دوبارہ شروع کریں۔',
    en: 'Your line is active with balance. Try: Settings → Mobile data ON, then restart the phone.',
    ar: 'خطك يعمل وفيه رصيد. جرّب: الإعدادات ← بيانات الجوال تشغيل، ثم أعد تشغيل الجوال.',
    ar_tr: 'خطك يعمل وفيه رصيد. جرّب: الإعدادات ← بيانات الجوال تشغيل، ثم أعد تشغيل الجوال.',
  },
  suspended: {
    id: 'Nomor Anda ditangguhkan. Saya menghubungkan Anda dengan petugas manusia.',
    ur: 'آپ کی لائن معطل ہے۔ میں آپ کو انسانی نمائندے سے ملا رہا ہوں۔',
    en: 'Your line is suspended. I am connecting you to a human agent.',
    ar: 'خطك موقوف. سأحوّلك إلى موظف.',
    ar_tr: 'خطك موقوف. سأحوّلك إلى موظف خدمة العملاء مع ملخص المشكلة.',
  },
  greeting: {
    id: 'Halo! Saya Hayyak. Ada yang bisa saya bantu dengan kartu SIM Anda?',
    ur: 'السلام علیکم! میں حیّاک ہوں۔ سم کے بارے میں کیا مدد کروں؟',
    en: 'Hello! I am Hayyak. How can I help with your SIM?',
    ar: 'أهلاً! أنا حيّاك. كيف أساعدك في شريحتك؟',
    ar_tr: 'أهلاً! أنا حيّاك. كيف أساعدك في شريحتك؟',
  },
}

function detectLanguage(text: string): Language {
  if (/[ٹڈڑںھہےیگپچژ]/.test(text)) return 'ur'
  if (/[؀-ۿ]/.test(text)) return 'ar'
  if (/\b(saya|tidak|kartu|sudah|ya|bisa|jalan|saldo|internet tidak)\b/i.test(text)) return 'id'
  return 'en'
}
// No \b here: it only knows ASCII letters, so it never matches after Arabic-script words like جی
const YES = /^(ya|iya|yes|ok|جی|ہاں|نعم|اي)(?=$|[\s.!،,])/i

function chat(msisdn: string, session_id: string, message: string, channel: Channel = 'app'): ChatReply {
  const l = find(msisdn)
  const s = sessions.get(session_id) ?? {}
  const language = detectLanguage(message)
  let diagnosis: string
  let intent = 'sim_not_working'
  const actions: ChatReply['actions'] = []
  let handoff = false

  if (YES.test(message.trim()) && (s.lastDiagnosis === 'balance_offer' || pendingOffer.has(msisdn))) {
    pendingOffer.delete(msisdn)
    topup(msisdn, 30, 'agent')
    diagnosis = 'topup_done'; intent = 'confirm'
    actions.push({ type: 'topup', amount_sar: 30 })
  } else if (l.status === 'not_activated') {
    diagnosis = 'registration_pending'
    actions.push({ type: 'nearest_outlet' })
  } else if (l.status === 'suspended') {
    diagnosis = 'suspended'; handoff = true
    actions.push({ type: 'handoff' })
  } else if (l.balance_sar <= 0 || l.status === 'low_balance') {
    diagnosis = 'balance_offer'; intent = 'balance'
  } else if (s.lastDiagnosis === 'registration_pending') {
    diagnosis = 'activated_ok'
  } else if (/internet|data|نیٹ|انترنت/i.test(message)) {
    diagnosis = 'apn'; intent = 'no_internet'
  } else if (/saldo|balance|بیلنس|رصيد/i.test(message)) {
    diagnosis = 'balance_ok'; intent = 'balance'
  } else {
    diagnosis = 'greeting'; intent = 'greeting'
  }

  s.lastDiagnosis = diagnosis
  sessions.set(session_id, s)
  return render(l, diagnosis, language, intent, actions, handoff, channel)
}

// SMS replies are short plain text: keep whole sentences that fit in one 160-character SMS
function short(x: string, max = 160) {
  if (x.length <= max) return x
  const sentences = x.match(/[^.!؟?۔]+[.!؟?۔]?\s*/g) ?? [x]
  let out = ''
  for (const part of sentences) {
    if ((out + part).trim().length > max) break
    out += part
  }
  return (out || x.slice(0, max - 1) + '…').trim()
}

function render(
  l: MockLine, diagnosis: string, language: Language, intent: string,
  actions: ChatReply['actions'], handoff: boolean, channel: Channel,
): ChatReply {
  const t = REPLIES[diagnosis]
  const fill = (x: string) => {
    const v = x.replace('{b}', String(l.balance_sar))
    return channel === 'sms' ? short(v) : v
  }
  return {
    reply: fill(t[language]), reply_ar: fill(t.ar_tr), language, intent,
    diagnosis: diagnosis as ChatReply['diagnosis'], engine: 'rules', actions, handoff,
    line: { status: l.status, balance_sar: l.balance_sar, data_mb_left: l.data_mb_left },
  }
}

const PROACTIVE: Record<AgentMessage['trigger'], string> = {
  balance_zero: 'balance_offer',
  low_balance: 'balance_offer',
  activate: 'activated_ok',
  suspend: 'suspended',
}
function sendFirst(l: MockLine, trigger: AgentMessage['trigger']) {
  const diagnosis = PROACTIVE[trigger]
  if (diagnosis === 'balance_offer') pendingOffer.add(l.msisdn)
  const reply = render(l, diagnosis, l.language, 'proactive', [], trigger === 'suspend', 'whatsapp')
  outbox = [...outbox, { ...reply, id: `m${outbox.length + 1}`, at: now(), msisdn: l.msisdn, trigger, channel: 'whatsapp' as Channel }].slice(-100)
}

const offers = new Map<string, TopupOffer>()
function offerOf(id: string): TopupOffer {
  const o = offers.get(id)
  if (!o) throw new ApiError(404, `Unknown offer ${id}`)
  if (o.status === 'pending' && Date.parse(o.expires_at) < Date.now()) o.status = 'expired'
  return o
}

export const mockApi: Api = {
  createTopupOffer: async (msisdn, amount) => {
    const l = find(msisdn)
    if (l.status === 'not_activated' || l.status === 'suspended') throw new ApiError(409, `Line is ${l.status}`)
    for (const o of offers.values()) if (o.msisdn === msisdn && o.status === 'pending') o.status = 'replaced'
    const t = Date.now()
    const o: TopupOffer = { offer_id: `OF-${t.toString(16).toUpperCase().slice(-8)}`, msisdn, amount_sar: amount, status: 'pending', source: 'agent', channel: 'app',
      created_at: new Date(t).toISOString(), expires_at: new Date(t + 600_000).toISOString(), confirmed_at: null }
    offers.set(o.offer_id, o)
    return delay({ ...o })
  },
  listTopupOffers: async (msisdn) => delay([...offers.values()].filter((o) => o.msisdn === msisdn).map((o) => ({ ...offerOf(o.offer_id) }))),
  confirmTopupOffer: async (id) => {
    const o = offerOf(id)
    if (o.status === 'done') return delay({ offer: { ...o }, line: toOperator(find(o.msisdn)) })
    if (o.status !== 'pending') throw new ApiError(409, `Offer is ${o.status}`)
    const line = topup(o.msisdn, o.amount_sar, 'agent')
    o.status = 'done'; o.confirmed_at = now()
    return delay({ offer: { ...o }, line })
  },
  declineTopupOffer: async (id) => {
    const o = offerOf(id)
    if (o.status === 'pending') o.status = 'declined'
    return delay({ ...o })
  },
  getLine: async (msisdn) => delay(toOperator(find(msisdn))),
  getPlans: async () => delay(CATALOGUE.map((p) => ({ ...p }))),
  operatorTopup: async (msisdn, amount) => delay(topup(msisdn, amount)),
  activate: async (msisdn) => {
    const l = find(msisdn)
    const before = snap(l)
    l.status = 'active'; l.balance_sar = Math.max(l.balance_sar, 20); l.data_mb_left = Math.max(l.data_mb_left, 5000); l.updated_at = now()
    log(l, 'activate', 'operator', before)
    if (before.status === 'not_activated') sendFirst(l, 'activate')
    return delay(toOperator(l))
  },

  setConsent: async (msisdn, consent) => {
    const l = find(msisdn)
    l.consent = consent
    l.updated_at = now()
    return delay({ msisdn, consent })
  },

  getSummary: async () => {
    const counts: Summary['counts'] = { active: 0, low_balance: 0, not_activated: 0, suspended: 0, no_consent: 0 }
    lines.forEach((l) => counts[hostStatus(l)]++)
    return delay({ group: 'alnoor', group_name: 'حملة النور للعمرة', group_name_en: 'Al-Noor Umrah Group', total: lines.length, counts, phone_off_6h: 0 })
  },
  getLines: async ({ status, q } = {}) => {
    const needle = q?.trim().toLowerCase()
    return delay(
      lines
        .map(toHost)
        .filter((l) => !status || l.status === status)
        .filter((l) => !needle || l.visitor_name.toLowerCase().includes(needle) || l.msisdn.includes(needle)),
    )
  },
  getAlerts: async () =>
    delay(
      lines
        .filter((l) => l.consent && l.status !== 'active')
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .map<Alert>((l) => ({
          id: `${l.id}-${l.status}`, kind: l.status,
          msisdn: l.msisdn, visitor_name: l.visitor_name, status: l.status,
          message_ar: ALERT_AR[l.status] ?? '', balance_sar: l.balance_sar, updated_at: l.updated_at,
        })),
    ),
  hostTopup: async (msisdn, amount) => {
    if (!find(msisdn).consent) throw new ApiError(403, 'no consent')
    return delay(topup(msisdn, amount, 'host'))
  },

  chat: async ({ session_id, msisdn, message, channel }) => delay(chat(msisdn, session_id, message, channel)),
  getAgentMessages: async (msisdn, since) =>
    delay(outbox.filter((m) => m.msisdn === msisdn && (!since || m.at >= since))),
  resetSessions: async () => { sessions.clear(); return delay({ ok: true }) },

  demoReset: async () => {
    lines = seedLines(); events = []; sessions.clear(); outbox = []; pendingOffer.clear()
    return delay({ ok: true })
  },
  demoEvent: async (msisdn, type) => {
    const l = find(msisdn)
    const before = snap(l)
    if (type === 'balance_zero') { l.balance_sar = 0; l.data_mb_left = 0; l.status = 'low_balance' }
    if (type === 'activate') return mockApi.activate(msisdn)
    if (type === 'suspend') l.status = 'suspended'
    l.updated_at = now()
    log(l, type, 'demo', before)
    if (type === 'balance_zero' || type === 'suspend') sendFirst(l, type)
    return delay({ ok: true, line: toOperator(l) })
  },
  getDemoEvents: async () => delay(events),
  getTickets: async () => delay([]),
}

// Dev only: lets you trigger story events from the browser console until the presenter panel ships,
// e.g. __hayyakMock.demoEvent('0590000002', 'balance_zero')
if (import.meta.env.DEV) (window as unknown as { __hayyakMock: Api }).__hayyakMock = mockApi
