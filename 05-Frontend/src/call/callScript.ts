// HAYYAK v2 call simulation: the fictional callers and HAYYAK's pre-recorded prompts.
// Voice is NOT built: every line here is shown as subtitles. All numbers, callers and outages are simulated.
// Prompts are pre-recorded per language in the product design, so they live here as fixed text.
// Urdu, Indonesian and Bengali text has not been reviewed by native speakers yet (06-Demo/LANGUAGE_QA.md: all ⏳).

export type CallLang = 'ur' | 'id' | 'hi' | 'bn' | 'en' | 'ar'
export type Intent = 'internet' | 'balance' | 'sim'
export type ScenarioId = 'no_data' | 'no_data_hi' | 'no_data_bn' | 'no_data_ar' | 'no_data_en' | 'outage_switch' | 'outage' | 'zero_balance' | 'zero_balance_ar' | 'zero_balance_en' | 'sim' | 'unclear'

export const LANG_NAME: Record<CallLang, { ar: string; en: string; native: string }> = {
  ur: { ar: 'الأردية', en: 'Urdu', native: 'اردو' },
  id: { ar: 'الإندونيسية', en: 'Indonesian', native: 'Bahasa Indonesia' },
  hi: { ar: 'الهندية', en: 'Hindi', native: 'हिन्दी' },
  bn: { ar: 'البنغالية', en: 'Bengali', native: 'বাংলা' },
  en: { ar: 'الإنجليزية', en: 'English', native: 'English' },
  ar: { ar: 'العربية', en: 'Arabic', native: 'العربية' },
}
export const RTL_LANGS: CallLang[] = ['ar', 'ur']

/** `lang` = the language the caller actually speaks; defaults to the profile language (scenario.lang) */
export interface Utterance { text: string; ar: string; en: string; lang?: CallLang }

const URDU_ONLY = /[ےںٹڈڑھہۓ]/
const ID_WORDS = new Set('saya tidak bisa kartu pulsa habis mati sejak pagi sudah tolong kuota belum aktif dipakai mau isi terima kasih kenapa jaringan sinyal'.split(' '))
/**
 * Offline fallback for the four call languages, used only when the agent (/agent/chat → language) is unreachable.
 * Mirrors the rules in 04-Agent/agent/language.py, cut down to ar / ur / id / en.
 */
export function detectCallLang(text: string): CallLang | null {
  const t = text.trim()
  if (!t) return null
  if (/[ঀ-৿]/.test(t)) return 'bn' // Bengali letters first: Bengali also uses the Devanagari full stop "।"
  if (/[ऀ-ॿ]/.test(t)) return 'hi' // Devanagari
  if (/[؀-ۿ]/.test(t)) return URDU_ONLY.test(t) ? 'ur' : 'ar'
  const words = t.toLowerCase().match(/[a-z']+/g) ?? []
  if (!words.length) return null
  const id = words.filter((w) => ID_WORDS.has(w)).length
  return id >= 2 ? 'id' : 'en'
}
export const isCallLang = (l: unknown): l is CallLang => l === 'ar' || l === 'en' || l === 'ur' || l === 'id' || l === 'hi' || l === 'bn'

export interface Scenario {
  id: ScenarioId
  msisdn: string // fictional 0590… numbers from the demo seed
  lang: CallLang // layer 1: the language code from the SIM registration (cache)
  title: { ar: string; en: string }
  hint: { ar: string; en: string }
  /** Scenario setup the presenter would otherwise do by hand (the simulator sets the balance to 0) */
  setup?: 'balance_zero'
  /** What the caller says, in order: a second entry is used after "say it again" */
  says: Utterance[]
  /** The intent the scripted sentence is meant to carry (null = deliberately unclear) */
  expect: Intent | null
  /** Layer 1 (event-fed cache), simulated */
  cache: {
    plan: { ar: string; en: string }
    recent: { ar: string; en: string }
    known: { ar: string; en: string }
  }
  /** Outage on the caller's cell. TODO: the operator simulator has no outage source yet (Obai). */
  outage: null | { area: { ar: string; en: string }; eta: Record<CallLang, string>; etaAr: string; ms: number }
  /** How long the simulated outage check takes; over the time limit it is skipped */
  outageCheckMs: number
  /** Used only if the backend is unreachable (the demo must run offline) */
  fallbackLine: { status: 'active' | 'not_activated' | 'suspended' | 'low_balance'; balance_sar: number; data_mb_left: number; plan: string }
}

export const SCENARIOS: Scenario[] = [
  {
    // Arabic (Saudi) caller: no translation anywhere; HAYYAK fixes it, and a second call about the same problem
    // is recognised as a repeat and goes to a person
    id: 'no_data_ar',
    msisdn: '0590000013',
    lang: 'ar',
    title: { ar: 'عربي: الإنترنت لا يعمل ← يحلّه حيّاك', en: 'Arabic: no internet → HAYYAK fixes it' },
    hint: { ar: 'إعادة تسجيل بموافقته ثم تحقق. اتصل مرة ثانية بنفس المشكلة: يُحوَّل لموظف دون ترجمة', en: 'Re-register on a yes, then verify. Call again about it: a person takes over, no translation needed' },
    says: [{ text: 'الإنترنت عندي ما يشتغل من الصبح، وش السالفة؟', ar: '', en: "My internet hasn't worked since this morning, what's going on?" }],
    expect: 'internet',
    cache: {
      plan: { ar: 'باقة شهرية', en: 'Monthly plan' },
      recent: { ar: 'لا اتصالات خلال 30 يومًا', en: 'No contacts in 30 days' },
      known: { ar: 'لا عطل معروف على البرج الذي يخدمه', en: 'No known fault on the serving tower' },
    },
    outage: null,
    outageCheckMs: 120,
    fallbackLine: { status: 'active', balance_sar: 60, data_mb_left: 10800, plan: 'Monthly' },
  },
  {
    // English caller: HAYYAK acts and verifies, the fault stays, so an agent takes over with English → Arabic translation
    id: 'no_data_en',
    msisdn: '0590000019',
    lang: 'en',
    title: { ar: 'إنجليزي: الإنترنت لا يعمل ← موظف بترجمة', en: 'English: no internet → agent with translation' },
    hint: { ar: 'إعادة تسجيل ثم تحقق: ما زال مقطوعًا، فيُحوَّل لموظف بترجمة إنجليزي ↔ عربي', en: 'Re-register, verify: still down, so an agent takes over with English ↔ Arabic translation' },
    says: [{ text: "Hi, my internet hasn't worked since this morning.", ar: 'مرحبًا، الإنترنت عندي لا يعمل منذ الصباح.', en: "Hi, my internet hasn't worked since this morning." }],
    expect: 'internet',
    cache: {
      plan: { ar: 'باقة زائر 21 يومًا', en: 'Visitor 21-day plan' },
      recent: { ar: 'لا اتصالات خلال 30 يومًا', en: 'No contacts in 30 days' },
      known: { ar: 'لا عطل معروف على البرج الذي يخدمه', en: 'No known fault on the serving tower' },
    },
    outage: null,
    outageCheckMs: 120,
    fallbackLine: { status: 'active', balance_sar: 40, data_mb_left: 7200, plan: 'Umrah 21 days' },
  },
  {
    // The three levels in one call: the AI acts with consent, verifies, finds it still broken, and hands over
    // everything to an agent (live translation), who opens a ticket. The network checks are simulated (/netsim).
    id: 'no_data',
    msisdn: '0590000010',
    lang: 'id',
    title: { ar: 'الإنترنت لا يعمل ← إجراء ← تحقق ← موظف ← تذكرة', en: 'No internet → act → verify → agent → ticket' },
    hint: { ar: 'إعادة تسجيل الخط بموافقته، ثم تحقق: ما زال مقطوعًا فيُحوّل بكامل السياق', en: 'Re-register on a yes, verify: still down, so it hands over with the full context' },
    says: [{ text: 'Internet saya tidak jalan sejak pagi.', ar: 'الإنترنت عندي لا يعمل منذ الصباح.', en: "My internet hasn't worked since this morning." }],
    expect: 'internet',
    cache: {
      plan: { ar: 'باقة زائر 21 يومًا', en: 'Visitor 21-day plan' },
      recent: { ar: 'لا اتصالات خلال 30 يومًا', en: 'No contacts in 30 days' },
      known: { ar: 'لا عطل معروف على البرج الذي يخدمه', en: 'No known fault on the serving tower' },
    },
    outage: null,
    outageCheckMs: 130,
    fallbackLine: { status: 'active', balance_sar: 30, data_mb_left: 5400, plan: 'Umrah 21 days' },
  },
  {
    // Hindi: HAYYAK fixes it on the first call; a second call about the same problem is a repeat and goes to an agent
    id: 'no_data_hi',
    msisdn: '0590000012',
    lang: 'hi',
    title: { ar: 'هندي: يحلّه حيّاك · اتصل مرة ثانية لترى الاتصال المتكرر ← موظف بترجمة حية', en: 'Hindi: HAYYAK fixes it · call again to see the repeat call → agent with live translation' },
    hint: { ar: 'المكالمة الأولى تُحل بإعادة التسجيل. اتصل مرة ثانية: يُعرف أنه متكرر ويُحوَّل مع السجل', en: 'First call fixed by re-registration. Call again: recognised as a repeat, handed over with the history' },
    says: [{ text: 'सुबह से मेरा इंटरनेट नहीं चल रहा है।', ar: 'الإنترنت عندي لا يعمل منذ الصباح.', en: "My internet hasn't worked since this morning." }],
    expect: 'internet',
    cache: {
      plan: { ar: 'باقة زائر 21 يومًا', en: 'Visitor 21-day plan' },
      recent: { ar: 'لا اتصالات خلال 30 يومًا', en: 'No contacts in 30 days' },
      known: { ar: 'لا عطل معروف على البرج الذي يخدمه', en: 'No known fault on the serving tower' },
    },
    outage: null,
    outageCheckMs: 130,
    fallbackLine: { status: 'active', balance_sar: 40, data_mb_left: 7200, plan: 'Umrah 21 days' },
  },
  {
    // Bengali: same path as Hindi. HAYYAK fixes it on the first call; a repeat call about the same problem goes to an agent
    id: 'no_data_bn',
    msisdn: '0590000014',
    lang: 'bn',
    title: { ar: 'بنغالي: يحلّه حيّاك · اتصل مرة ثانية لترى الاتصال المتكرر ← موظف بترجمة حية', en: 'Bengali: HAYYAK fixes it · call again to see the repeat call → agent with live translation' },
    hint: { ar: 'المكالمة الأولى تُحل بإعادة التسجيل. اتصل مرة ثانية: يُعرف أنه متكرر ويُحوَّل مع السجل', en: 'First call fixed by re-registration. Call again: recognised as a repeat, handed over with the history' },
    says: [{ text: 'সকাল থেকে আমার ইন্টারনেট চলছে না।', ar: 'الإنترنت عندي لا يعمل منذ الصباح.', en: "My internet hasn't worked since this morning." }],
    expect: 'internet',
    cache: {
      plan: { ar: 'باقة زائر 21 يومًا', en: 'Visitor 21-day plan' },
      recent: { ar: 'لا اتصالات خلال 30 يومًا', en: 'No contacts in 30 days' },
      known: { ar: 'لا عطل معروف على البرج الذي يخدمه', en: 'No known fault on the serving tower' },
    },
    outage: null,
    outageCheckMs: 130,
    fallbackLine: { status: 'active', balance_sar: 60, data_mb_left: 10800, plan: 'Umrah 21 days' },
  },
  {
    // The headline demo: the profile says Urdu, the caller answers in English, HAYYAK switches on its own
    id: 'outage_switch',
    msisdn: '0590000011',
    lang: 'ur',
    title: { ar: 'عطل + لغة مختلفة عن الملف', en: 'Outage + a different language' },
    hint: { ar: 'الملف يقول أردية، المتصل يتكلم إنجليزي: يتحوّل تلقائيًا', en: 'Profile says Urdu, caller speaks English: switches on its own' },
    says: [{ text: 'My internet stopped working this morning.', ar: 'الإنترنت عندي توقف عن العمل هذا الصباح.', en: 'My internet stopped working this morning.', lang: 'en' }],
    expect: 'internet',
    cache: {
      plan: { ar: 'باقة زائر 21 يومًا', en: 'Visitor 21-day plan' },
      recent: { ar: 'لا اتصالات خلال 30 يومًا', en: 'No contacts in 30 days' },
      known: { ar: 'عطل مفتوح على البرج الذي يخدمه', en: 'Open fault on the tower serving the caller' },
    },
    outage: {
      area: { ar: 'العزيزية، مكة (محاكاة)', en: 'Al-Aziziyah, Makkah (simulated)' },
      eta: { id: 'pukul 18.00', ur: 'شام 6 بجے', hi: 'शाम 6 बजे', bn: 'সন্ধ্যা ৬টা', en: '6 PM', ar: 'السادسة مساءً' },
      etaAr: 'السادسة مساءً',
      ms: 140,
    },
    outageCheckMs: 140,
    fallbackLine: { status: 'active', balance_sar: 15, data_mb_left: 2700, plan: 'Umrah 21 days' },
  },
  {
    id: 'outage',
    msisdn: '0590000005',
    lang: 'id',
    title: { ar: 'عطل في منطقته', en: 'Outage in their area' },
    hint: { ar: 'لا عرض شراء أثناء العطل: موعد الإصلاح فقط', en: 'No offer during an outage: fix time only' },
    says: [{ text: 'Internet saya mati sejak pagi.', ar: 'الإنترنت عندي مقطوع منذ الصباح.', en: 'My internet has been down since this morning.' }],
    expect: 'internet',
    cache: {
      plan: { ar: 'باقة زائر 14 يومًا', en: 'Visitor 14-day plan' },
      recent: { ar: 'لا اتصالات خلال 30 يومًا', en: 'No contacts in 30 days' },
      known: { ar: 'عطل مفتوح على البرج الذي يخدمه', en: 'Open fault on the tower serving the caller' },
    },
    outage: {
      area: { ar: 'العزيزية، مكة (محاكاة)', en: 'Al-Aziziyah, Makkah (simulated)' },
      eta: { id: 'pukul 18.00', ur: 'شام 6 بجے', hi: 'शाम 6 बजे', bn: 'সন্ধ্যা ৬টা', en: '6 PM', ar: 'السادسة مساءً' },
      etaAr: 'السادسة مساءً',
      ms: 140,
    },
    outageCheckMs: 140,
    fallbackLine: { status: 'active', balance_sar: 25, data_mb_left: 4500, plan: 'Umrah 14 days' },
  },
  {
    id: 'zero_balance',
    msisdn: '0590000002',
    lang: 'ur',
    title: { ar: 'رصيد صفر', en: 'Zero balance' },
    hint: { ar: 'شحن بموافقة صريحة، ثم تحقق من المشغّل', en: 'Top-up on an explicit yes, then verified with the operator' },
    setup: 'balance_zero',
    says: [{ text: 'میرا بیلنس ختم ہو گیا ہے، کال نہیں ہو رہی۔', ar: 'رصيدي انتهى، ولا أستطيع الاتصال.', en: "My balance has run out, I can't make calls." }],
    expect: 'balance',
    cache: {
      plan: { ar: 'باقة زائر 14 يومًا', en: 'Visitor 14-day plan' },
      recent: { ar: 'رسالة "رصيد منخفض" أمس', en: '"Low balance" SMS yesterday' },
      known: { ar: 'الرصيد نفد قبل دقائق (حدث من المشغّل)', en: 'Balance ran out minutes ago (operator event)' },
    },
    outage: null,
    outageCheckMs: 120,
    fallbackLine: { status: 'low_balance', balance_sar: 0, data_mb_left: 0, plan: 'Umrah 14 days' },
  },
  {
    // The same top-up with consent, for an Arabic-speaking caller (guided trial A in Arabic)
    id: 'zero_balance_ar',
    msisdn: '0590000034',
    lang: 'ar',
    title: { ar: 'عربي: رصيد صفر ← شحن بموافقة', en: 'Arabic: zero balance → top-up with consent' },
    hint: { ar: 'شحن بموافقة صريحة، ثم تحقق من المشغّل', en: 'Top-up on an explicit yes, then verified with the operator' },
    setup: 'balance_zero',
    says: [{ text: 'رصيدي خلص وما أقدر أتصل، وش أسوي؟', ar: '', en: "My balance ran out and I can't make calls, what do I do?" }],
    expect: 'balance',
    cache: {
      plan: { ar: 'باقة زائر 10 أيام', en: 'Visitor 10-day plan' },
      recent: { ar: 'رسالة "رصيد منخفض" أمس', en: '"Low balance" SMS yesterday' },
      known: { ar: 'الرصيد نفد قبل دقائق (حدث من المشغّل)', en: 'Balance ran out minutes ago (operator event)' },
    },
    outage: null,
    outageCheckMs: 120,
    fallbackLine: { status: 'low_balance', balance_sar: 0, data_mb_left: 0, plan: 'Umrah 10 days' },
  },
  {
    // The same top-up with consent, for an English-speaking caller (guided trial A in English)
    id: 'zero_balance_en',
    msisdn: '0590000024',
    lang: 'en',
    title: { ar: 'إنجليزي: رصيد صفر ← شحن بموافقة', en: 'English: zero balance → top-up with consent' },
    hint: { ar: 'شحن بموافقة صريحة، ثم تحقق من المشغّل', en: 'Top-up on an explicit yes, then verified with the operator' },
    setup: 'balance_zero',
    says: [{ text: "My balance has run out and I can't make any calls.", ar: 'رصيدي انتهى ولا أستطيع إجراء أي مكالمة.', en: "My balance has run out and I can't make any calls." }],
    expect: 'balance',
    cache: {
      plan: { ar: 'باقة زائر 10 أيام', en: 'Visitor 10-day plan' },
      recent: { ar: 'رسالة "رصيد منخفض" أمس', en: '"Low balance" SMS yesterday' },
      known: { ar: 'الرصيد نفد قبل دقائق (حدث من المشغّل)', en: 'Balance ran out minutes ago (operator event)' },
    },
    outage: null,
    outageCheckMs: 120,
    fallbackLine: { status: 'low_balance', balance_sar: 0, data_mb_left: 0, plan: 'Umrah 10 days' },
  },
  {
    id: 'sim',
    msisdn: '0590000001',
    lang: 'id',
    title: { ar: 'الشريحة غير مفعّلة', en: 'SIM not activated' },
    hint: { ar: 'إرشاد بخطوات التسجيل برسالة نصية بعد الموافقة', en: 'Registration steps by SMS after a yes' },
    says: [{ text: 'Kartu SIM saya tidak bisa dipakai.', ar: 'شريحتي لا تعمل.', en: "My SIM card doesn't work." }],
    expect: 'sim',
    cache: {
      plan: { ar: 'باقة زائر 14 يومًا', en: 'Visitor 14-day plan' },
      recent: { ar: 'اشترى الشريحة قبل يومين', en: 'SIM bought 2 days ago' },
      known: { ar: 'التسجيل لدى المشغّل غير مكتمل', en: 'Registration with the operator not finished' },
    },
    outage: null,
    outageCheckMs: 110,
    fallbackLine: { status: 'not_activated', balance_sar: 0, data_mb_left: 0, plan: 'Umrah 14 days' },
  },
  {
    id: 'unclear',
    msisdn: '0590000008',
    lang: 'ur',
    title: { ar: 'غير واضح مرتين ← موظف', en: 'Unclear twice → agent' },
    hint: { ar: 'يطلب الإعادة مرة، ثم موظف لديه القصة كاملة', en: 'Asks once more, then an agent who already has the story' },
    says: [
      { text: 'وہ… پچھلے ہفتے والا… میسج آیا تھا نا…', ar: 'ذلك… الذي من الأسبوع الماضي… وصلتني رسالة…', en: 'That… the one from last week… a message came…' },
      { text: 'میرے بھائی نے کہا تھا… وہ والی چیز…', ar: 'أخي قال لي… ذلك الشيء…', en: 'My brother told me… that thing…' },
    ],
    expect: null,
    cache: {
      plan: { ar: 'باقة زائر 14 يومًا', en: 'Visitor 14-day plan' },
      recent: { ar: 'اتصل مرتين هذا الأسبوع، وانتهت المكالمتان في القائمة', en: 'Called twice this week; both calls ended in the menu' },
      known: { ar: 'لا مشكلة معروفة', en: 'No known problem' },
    },
    outage: null,
    outageCheckMs: 1200, // a slow source: skipped, it never delays the greeting
    fallbackLine: { status: 'active', balance_sar: 25, data_mb_left: 4500, plan: 'Umrah 14 days' },
  },
]

/** Live checks at call start give up after this; the greeting never waits longer */
export const CHECK_LIMIT_MS = 800

type P = Record<CallLang, string>
export type PromptKey =
  | 'greet_outage' | 'greet_balance' | 'greet_sim' | 'greet_open'
  | 'confirm_internet' | 'confirm_balance' | 'confirm_sim'
  | 'outage_answer' | 'internet_settings' | 'balance_offer' | 'balance_done' | 'balance_ok'
  | 'sim_answer' | 'sim_done' | 'sim_ok'
  | 'rereg_offer' | 'rereg_check' | 'rereg_fixed' | 'rereg_failed' | 'rereg_declined'
  | 'yesno_again' | 'agent_try' | 'repeat_seen' | 'repeat_handoff' | 'reprompt' | 'handoff' | 'declined' | 'bye' | 'lang_switched'

export const PROMPTS: Record<PromptKey, P> = {
  greet_outage: {
    en: "Hello. We can see a network outage near you. Is that why you're calling? Say it in one sentence.",
    ar: 'أهلًا بك. نرى عطلًا في الشبكة قريبًا منك. هل تتصل بسببه؟ قلها في جملة واحدة.',
    ur: 'السلام علیکم۔ آپ کے قریب نیٹ ورک میں خرابی ہے۔ کیا آپ اسی لیے کال کر رہے ہیں؟ ایک جملے میں بتائیں۔',
    id: 'Halo, selamat datang. Ada gangguan jaringan di dekat Anda. Apakah Anda menelepon karena itu? Sampaikan dalam satu kalimat.',
    hi: 'नमस्ते। आपके पास नेटवर्क में खराबी दिख रही है। क्या आप इसी वजह से कॉल कर रहे हैं? एक वाक्य में बताइए।',
    bn: 'আসসালামু আলাইকুম। আপনার কাছাকাছি নেটওয়ার্কে একটি সমস্যা দেখা যাচ্ছে। আপনি কি এই কারণেই ফোন করেছেন? এক বাক্যে বলুন।',
  },
  greet_balance: {
    en: "Hello. Your balance has run out. Is that why you're calling? Say it in one sentence.",
    ar: 'أهلًا بك. رصيدك انتهى. هل تتصل بسبب ذلك؟ قلها في جملة واحدة.',
    ur: 'السلام علیکم۔ آپ کا بیلنس ختم ہو گیا ہے۔ کیا آپ اسی لیے کال کر رہے ہیں؟ ایک جملے میں بتائیں۔',
    id: 'Halo, selamat datang. Pulsa Anda sudah habis. Apakah Anda menelepon karena itu? Sampaikan dalam satu kalimat.',
    hi: 'नमस्ते। आपका बैलेंस खत्म हो गया है। क्या आप इसी वजह से कॉल कर रहे हैं? एक वाक्य में बताइए।',
    bn: 'আসসালামু আলাইকুম। আপনার ব্যালেন্স শেষ হয়ে গেছে। আপনি কি এই কারণেই ফোন করেছেন? এক বাক্যে বলুন।',
  },
  greet_sim: {
    en: "Hello. Your SIM isn't activated yet. Is that why you're calling? Say it in one sentence.",
    ar: 'أهلًا بك. شريحتك لم تُفعَّل بعد. هل تتصل بسبب ذلك؟ قلها في جملة واحدة.',
    ur: 'السلام علیکم۔ آپ کی سم ابھی فعال نہیں ہوئی۔ کیا آپ اسی لیے کال کر رہے ہیں؟ ایک جملے میں بتائیں۔',
    id: 'Halo, selamat datang. Kartu SIM Anda belum aktif. Apakah Anda menelepon karena itu? Sampaikan dalam satu kalimat.',
    hi: 'नमस्ते। आपकी सिम अभी चालू नहीं हुई है। क्या आप इसी वजह से कॉल कर रहे हैं? एक वाक्य में बताइए।',
    bn: 'আসসালামু আলাইকুম। আপনার সিম এখনও চালু হয়নি। আপনি কি এই কারণেই ফোন করেছেন? এক বাক্যে বলুন।',
  },
  greet_open: {
    en: "Hello, welcome. Tell me in one short sentence why you're calling.",
    ar: 'أهلًا بك. أخبرني في جملة قصيرة واحدة عن سبب اتصالك.',
    ur: 'السلام علیکم، خوش آمدید۔ ایک مختصر جملے میں بتائیں کہ آپ کیوں کال کر رہے ہیں۔',
    id: 'Halo, selamat datang. Sampaikan dalam satu kalimat singkat alasan Anda menelepon.',
    hi: 'नमस्ते, स्वागत है। एक छोटे वाक्य में बताइए कि आप क्यों कॉल कर रहे हैं।',
    bn: 'আসসালামু আলাইকুম, স্বাগতম। ছোট এক বাক্যে বলুন, কেন ফোন করেছেন।',
  },
  confirm_internet: {
    en: 'You said the internet isn\'t working, is that right?',
    ar: 'قلت إن الإنترنت لا يعمل، صحيح؟',
    ur: 'آپ نے کہا کہ انٹرنیٹ نہیں چل رہا، ٹھیک ہے؟',
    id: 'Anda bilang internetnya tidak berfungsi, benar?',
    hi: 'आपने कहा कि इंटरनेट नहीं चल रहा, सही है?',
    bn: 'আপনি বলেছেন ইন্টারনেট কাজ করছে না, তাই তো?',
  },
  confirm_balance: {
    en: 'You said your balance has run out, is that right?',
    ar: 'قلت إن رصيدك انتهى، صحيح؟',
    ur: 'آپ نے کہا کہ آپ کا بیلنس ختم ہو گیا ہے، ٹھیک ہے؟',
    id: 'Anda bilang pulsa Anda habis, benar?',
    hi: 'आपने कहा कि आपका बैलेंस खत्म हो गया है, सही है?',
    bn: 'আপনি বলেছেন আপনার ব্যালেন্স শেষ হয়ে গেছে, তাই তো?',
  },
  confirm_sim: {
    en: 'You said your SIM isn\'t working, is that right?',
    ar: 'قلت إن الشريحة لا تعمل، صحيح؟',
    ur: 'آپ نے کہا کہ آپ کی سم کام نہیں کر رہی، ٹھیک ہے؟',
    id: 'Anda bilang kartu SIM Anda tidak bisa dipakai, benar?',
    hi: 'आपने कहा कि आपकी सिम काम नहीं कर रही, सही है?',
    bn: 'আপনি বলেছেন আপনার সিম কাজ করছে না, তাই তো?',
  },
  outage_answer: {
    en: "There is a network fault near you. The operator expects it fixed by {eta}. Your settings are fine and there's nothing to pay. We'll text you when it's back.",
    ar: 'يوجد عطل في الشبكة قرب موقعك. يتوقع المشغّل إصلاحه بحلول {eta}. إعداداتك سليمة ولا يلزمك دفع أي شيء. سنرسل لك رسالة عند عودة الخدمة.',
    ur: 'آپ کے قریب نیٹ ورک میں خرابی ہے۔ آپریٹر کے مطابق یہ {eta} تک ٹھیک ہو جائے گی۔ آپ کی سیٹنگز درست ہیں اور کچھ ادا نہیں کرنا۔ سروس بحال ہونے پر ہم آپ کو میسج کریں گے۔',
    id: 'Ada gangguan jaringan di dekat lokasi Anda. Operator memperkirakan selesai sebelum {eta}. Pengaturan Anda sudah benar dan tidak ada biaya. Kami akan mengirim SMS saat layanan kembali normal.',
    hi: 'आपके पास नेटवर्क में खराबी है। ऑपरेटर के अनुसार यह {eta} तक ठीक हो जाएगी। आपकी सेटिंग्स सही हैं और कुछ भी भुगतान नहीं करना है। सेवा वापस आने पर हम आपको SMS भेजेंगे।',
    bn: 'আপনার কাছাকাছি নেটওয়ার্কে একটি ত্রুটি আছে। অপারেটর আশা করছে {eta}র মধ্যে এটি ঠিক হবে। আপনার সেটিংস ঠিক আছে এবং কোনো টাকা দিতে হবে না। সংযোগ ফিরে এলে আমরা আপনাকে এসএমএস পাঠাব।',
  },
  internet_settings: {
    en: "Your line and the network near you are fine. I've sent the internet settings by SMS. Install them and restart your phone.",
    ar: 'خطك والشبكة قربك يعملان. أرسلت لك إعدادات الإنترنت برسالة نصية؛ ثبّتها ثم أعد تشغيل جوالك.',
    ur: 'آپ کی لائن اور قریبی نیٹ ورک ٹھیک ہیں۔ میں نے انٹرنیٹ سیٹنگز SMS پر بھیج دی ہیں۔ انہیں انسٹال کر کے فون دوبارہ چلائیں۔',
    id: 'Nomor Anda dan jaringan di sekitar Anda normal. Pengaturan internet sudah saya kirim lewat SMS. Pasang lalu nyalakan ulang ponsel Anda.',
    hi: 'आपकी लाइन और आपके पास का नेटवर्क ठीक हैं। मैंने इंटरनेट सेटिंग्स SMS से भेज दी हैं। उन्हें इंस्टॉल करके फ़ोन दोबारा चालू करें।',
    bn: 'আপনার লাইন এবং আপনার কাছের নেটওয়ার্ক ঠিক আছে। আমি এসএমএস-এ ইন্টারনেট সেটিংস পাঠিয়েছি। সেগুলো ইনস্টল করে ফোনটি আবার চালু করুন।',
  },
  balance_offer: {
    en: 'Your balance is {bal} riyals. I can add a {amt} riyal top-up now. Shall I go ahead? Please say yes or no.',
    ar: 'رصيدك {bal} ريال. يمكنني إضافة شحن بقيمة {amt} ريال الآن. هل أُكمل؟ قل نعم أو لا.',
    ur: 'آپ کا بیلنس {bal} ریال ہے۔ میں ابھی {amt} ریال کا ٹاپ اپ کر سکتا ہوں۔ کیا میں کر دوں؟ ہاں یا نہیں بولیں۔',
    id: 'Pulsa Anda {bal} riyal. Saya bisa menambahkan isi ulang {amt} riyal sekarang. Boleh saya lanjutkan? Silakan jawab ya atau tidak.',
    hi: 'आपका बैलेंस {bal} रियाल है। मैं अभी {amt} रियाल का टॉप-अप कर सकता हूँ। क्या मैं कर दूँ? हाँ या नहीं बोलिए।',
    bn: 'আপনার ব্যালেন্স {bal} রিয়াল। আমি এখনই {amt} রিয়াল টপ-আপ করে দিতে পারি। করে দেব? হ্যাঁ বা না বলুন।',
  },
  balance_done: {
    en: 'Done. {amt} riyals added. Your balance is now {bal} riyals.',
    ar: 'تم. أُضيف {amt} ريال، ورصيدك الآن {bal} ريال.',
    ur: 'ہو گیا۔ {amt} ریال شامل کر دیے گئے۔ اب آپ کا بیلنس {bal} ریال ہے۔',
    id: 'Selesai. {amt} riyal sudah ditambahkan. Pulsa Anda sekarang {bal} riyal.',
    hi: 'हो गया। {amt} रियाल जोड़ दिए गए। अब आपका बैलेंस {bal} रियाल है।',
    bn: 'হয়ে গেছে। {amt} রিয়াল যোগ করা হয়েছে। এখন আপনার ব্যালেন্স {bal} রিয়াল।',
  },
  balance_ok: {
    en: 'Your balance is {bal} riyals, with {gb} GB of data left.',
    ar: 'رصيدك {bal} ريال، والمتبقي من البيانات {gb} جيجابايت.',
    ur: 'آپ کا بیلنس {bal} ریال ہے اور {gb} جی بی ڈیٹا باقی ہے۔',
    id: 'Pulsa Anda {bal} riyal, dengan sisa data {gb} GB.',
    hi: 'आपका बैलेंस {bal} रियाल है, और {gb} GB डेटा बाकी है।',
    bn: 'আপনার ব্যালেন্স {bal} রিয়াল, আর {gb} জিবি ডেটা বাকি আছে।',
  },
  sim_answer: {
    en: 'Your SIM is waiting for registration to finish with the operator, so it can\'t connect yet. Shall I text you the steps and the nearest outlet? Please say yes or no.',
    ar: 'شريحتك بانتظار إكمال التسجيل لدى المشغّل، لذلك لا تتصل بالشبكة بعد. هل أرسل لك الخطوات وأقرب فرع برسالة نصية؟ قل نعم أو لا.',
    ur: 'آپ کی سم آپریٹر کے پاس رجسٹریشن مکمل ہونے کا انتظار کر رہی ہے، اس لیے ابھی کنیکٹ نہیں ہو رہی۔ کیا میں طریقہ اور قریبی دفتر SMS پر بھیج دوں؟ ہاں یا نہیں بولیں۔',
    id: 'Kartu SIM Anda menunggu pendaftaran selesai di operator, jadi belum bisa terhubung. Mau saya kirimkan langkah-langkahnya dan gerai terdekat lewat SMS? Silakan jawab ya atau tidak.',
    hi: 'आपकी सिम ऑपरेटर के पास रजिस्ट्रेशन पूरा होने का इंतज़ार कर रही है, इसलिए अभी कनेक्ट नहीं हो रही। क्या मैं तरीका और नज़दीकी आउटलेट SMS से भेज दूँ? हाँ या नहीं बोलिए।',
    bn: 'আপনার সিম অপারেটরের কাছে নিবন্ধন শেষ হওয়ার অপেক্ষায় আছে, তাই এখনও সংযোগ পাচ্ছে না। আমি কি আপনাকে ধাপগুলো আর সবচেয়ে কাছের দোকানের ঠিকানা এসএমএস করে দেব? হ্যাঁ বা না বলুন।',
  },
  sim_done: {
    en: 'Sent. Please check your messages. Your line will work once the registration is finished.',
    ar: 'تم الإرسال. تحقق من رسائلك. سيعمل خطك بعد إكمال التسجيل.',
    ur: 'بھیج دیا گیا۔ اپنے میسج دیکھیں۔ رجسٹریشن مکمل ہوتے ہی آپ کی لائن چل پڑے گی۔',
    id: 'Sudah terkirim. Silakan cek pesan Anda. Nomor Anda akan aktif setelah pendaftaran selesai.',
    hi: 'भेज दिया। कृपया अपने मैसेज देखें। रजिस्ट्रेशन पूरा होते ही आपकी लाइन चलने लगेगी।',
    bn: 'পাঠানো হয়েছে। দয়া করে আপনার মেসেজ দেখুন। নিবন্ধন শেষ হলেই আপনার লাইন কাজ করবে।',
  },
  sim_ok: {
    en: 'Your SIM is active and connected. If something is still wrong, just say you\'d like an agent.',
    ar: 'شريحتك مفعّلة ومتصلة بالشبكة. إن بقيت المشكلة، قل فقط إنك تريد موظفًا.',
    ur: 'آپ کی سم فعال ہے اور نیٹ ورک سے جڑی ہے۔ اگر مسئلہ باقی ہے تو بس کہیں کہ آپ نمائندے سے بات کرنا چاہتے ہیں۔',
    id: 'Kartu SIM Anda aktif dan terhubung. Jika masih ada masalah, cukup katakan Anda ingin bicara dengan petugas.',
    hi: 'आपकी सिम चालू है और नेटवर्क से जुड़ी है। अगर समस्या बनी रहे, तो बस कहिए कि आप एजेंट से बात करना चाहते हैं।',
    bn: 'আপনার সিম চালু আছে এবং সংযুক্ত। তবুও কোনো সমস্যা থাকলে বলুন যে আপনি একজন প্রতিনিধির সাথে কথা বলতে চান।',
  },
  rereg_offer: {
    en: 'Your balance and line are fine, and there is no outage near you, but your phone has no data connection. I can re-register your line on the network now. It\'s free and takes a few seconds. Shall I go ahead? Please say yes or no.',
    ar: 'رصيدك وخطك بحالة جيدة، ولا يوجد عطل قربك، لكن جوالك بلا اتصال بيانات. يمكنني إعادة تسجيل خطك في الشبكة الآن، مجانًا وخلال ثوانٍ. هل أُكمل؟ قل نعم أو لا.',
    ur: 'آپ کا بیلنس اور لائن ٹھیک ہیں اور آپ کے قریب کوئی خرابی نہیں، لیکن آپ کے فون کا ڈیٹا کنکشن بند ہے۔ میں ابھی آپ کی لائن نیٹ ورک پر دوبارہ رجسٹر کر سکتا ہوں۔ یہ مفت ہے اور چند سیکنڈ لگتے ہیں۔ کیا میں کر دوں؟ ہاں یا نہیں بولیں۔',
    id: 'Pulsa dan nomor Anda normal, dan tidak ada gangguan di dekat Anda, tetapi ponsel Anda tidak punya koneksi data. Saya bisa mendaftarkan ulang nomor Anda ke jaringan sekarang. Gratis dan hanya beberapa detik. Boleh saya lanjutkan? Silakan jawab ya atau tidak.',
    hi: 'आपका बैलेंस और लाइन ठीक हैं, और आपके पास कोई खराबी नहीं है, लेकिन आपके फ़ोन का डेटा कनेक्शन बंद है। मैं अभी आपकी लाइन को नेटवर्क पर दोबारा रजिस्टर कर सकता हूँ। यह मुफ़्त है और कुछ सेकंड लगते हैं। क्या मैं कर दूँ? हाँ या नहीं बोलिए।',
    bn: 'আপনার ব্যালেন্স আর লাইন ঠিক আছে, কাছাকাছি কোনো নেটওয়ার্ক সমস্যাও নেই, কিন্তু আপনার ফোনে ডেটা সংযোগ নেই। আমি এখনই নেটওয়ার্কে আপনার লাইন আবার নিবন্ধন করে দিতে পারি। এটা বিনামূল্যে, আর কয়েক সেকেন্ড লাগে। করে দেব? হ্যাঁ বা না বলুন।',
  },
  rereg_check: {
    en: "Done. Now I'm checking whether your data connection is back.",
    ar: 'تم. أتحقق الآن هل عاد اتصال البيانات.',
    ur: 'ہو گیا۔ اب میں دیکھ رہا ہوں کہ آپ کا ڈیٹا کنکشن بحال ہوا یا نہیں۔',
    id: 'Selesai. Sekarang saya periksa apakah koneksi data Anda sudah kembali.',
    hi: 'हो गया। अब मैं देख रहा हूँ कि आपका डेटा कनेक्शन वापस आया या नहीं।',
    bn: 'হয়ে গেছে। এখন দেখছি আপনার ডেটা সংযোগ ফিরে এসেছে কি না।',
  },
  rereg_fixed: {
    en: 'Your data connection is working again. If you still have trouble, restart your phone.',
    ar: 'عاد اتصال البيانات يعمل. إن بقيت مشكلة، أعد تشغيل جوالك.',
    ur: 'آپ کا ڈیٹا کنکشن دوبارہ چل رہا ہے۔ اگر پھر بھی مسئلہ ہو تو فون دوبارہ چلائیں۔',
    id: 'Koneksi data Anda sudah berfungsi lagi. Jika masih bermasalah, nyalakan ulang ponsel Anda.',
    hi: 'आपका डेटा कनेक्शन फिर से चल रहा है। अगर अब भी दिक्कत हो, तो फ़ोन दोबारा चालू करें।',
    bn: 'আপনার ডেটা সংযোগ আবার কাজ করছে। এখনও সমস্যা হলে ফোনটি আবার চালু করুন।',
  },
  rereg_failed: {
    en: 'I checked again and the data connection is still down, so this needs a technical investigation.',
    ar: 'تحققت مرة أخرى، واتصال البيانات ما زال مقطوعًا، لذا يحتاج الأمر إلى فحص فني.',
    ur: 'میں نے دوبارہ چیک کیا، ڈیٹا کنکشن اب بھی بند ہے، اس لیے اس کی تکنیکی جانچ ضروری ہے۔',
    id: 'Saya sudah periksa lagi dan koneksi data masih terputus, jadi ini perlu pemeriksaan teknis.',
    hi: 'मैंने दोबारा जाँच की, डेटा कनेक्शन अब भी बंद है, इसलिए इसकी तकनीकी जाँच ज़रूरी है।',
    bn: 'আমি আবার দেখেছি, ডেটা সংযোগ এখনও বন্ধ, তাই এর জন্য কারিগরি তদন্ত দরকার।',
  },
  rereg_declined: {
    en: "Okay, I won't change anything on your line.",
    ar: 'حسنًا، لن أغيّر شيئًا على خطك.',
    ur: 'ٹھیک ہے، میں آپ کی لائن میں کچھ تبدیل نہیں کروں گا۔',
    id: 'Baik, saya tidak akan mengubah apa pun pada nomor Anda.',
    hi: 'ठीक है, मैं आपकी लाइन में कुछ नहीं बदलूँगा।',
    bn: 'ঠিক আছে, আমি আপনার লাইনে কিছুই বদলাব না।',
  },
  yesno_again: {
    en: 'Sorry, was that a yes or a no?',
    ar: 'عذرًا، هل قصدت نعم أم لا؟',
    ur: 'معاف کیجیے، کیا آپ نے ہاں کہا یا نہیں؟',
    id: 'Maaf, maksud Anda ya atau tidak?',
    hi: 'माफ़ कीजिए, आपने हाँ कहा या नहीं?',
    bn: 'দুঃখিত, আপনি কি হ্যাঁ বললেন, নাকি না?',
  },
  reprompt: {
    en: "Sorry, I didn't catch that. Please say it again in one short sentence.",
    ar: 'عذرًا، لم أفهم. من فضلك قلها مرة أخرى في جملة قصيرة واحدة.',
    ur: 'معاف کیجیے، میں سمجھ نہیں سکا۔ براہ کرم ایک مختصر جملے میں دوبارہ بتائیں۔',
    id: 'Maaf, saya kurang menangkap. Silakan ulangi dalam satu kalimat singkat.',
    hi: 'माफ़ कीजिए, मैं समझ नहीं पाया। कृपया एक छोटे वाक्य में दोबारा बताइए।',
    bn: 'দুঃখিত, বুঝতে পারিনি। দয়া করে ছোট এক বাক্যে আবার বলুন।',
  },
  agent_try: {
    en: "I'll put you through to an agent if you want. But I can most likely fix this myself in under a minute. Shall I try first?",
    ar: 'سأحوّلك لموظف إن أردت، لكن غالبًا أستطيع حل المشكلة بنفسي في أقل من دقيقة. هل أجرّب أولًا؟',
    ur: 'اگر آپ چاہیں تو میں آپ کو نمائندے سے ملا دوں گا۔ لیکن غالباً میں یہ مسئلہ خود ایک منٹ سے کم میں حل کر سکتا ہوں۔ کیا پہلے میں کوشش کروں؟',
    id: 'Saya bisa menyambungkan Anda ke petugas jika Anda mau. Tapi kemungkinan besar saya bisa memperbaikinya sendiri dalam kurang dari satu menit. Boleh saya coba dulu?',
    hi: 'आप चाहें तो मैं आपको एजेंट से जोड़ दूँगा। लेकिन शायद मैं यह समस्या खुद एक मिनट से कम में ठीक कर सकता हूँ। क्या पहले मैं कोशिश करूँ?',
    bn: 'আপনি চাইলে আমি আপনাকে একজন প্রতিনিধির সাথে যুক্ত করে দেব। তবে খুব সম্ভবত আমি নিজেই এক মিনিটের মধ্যে এটা ঠিক করতে পারব। আগে আমি চেষ্টা করে দেখব?',
  },
  repeat_seen: {
    en: 'Welcome back. You called earlier about your internet, and I re-registered your line. Are you calling about the same problem?',
    ar: 'أهلًا بعودتك. اتصلت قبل قليل بخصوص الإنترنت، وأعدت تسجيل خطك في الشبكة. هل تتصل بخصوص المشكلة نفسها؟',
    ur: 'دوبارہ خوش آمدید۔ آپ نے کچھ دیر پہلے انٹرنیٹ کے بارے میں کال کی تھی اور میں نے آپ کی لائن دوبارہ رجسٹر کی تھی۔ کیا آپ اسی مسئلے کے بارے میں کال کر رہے ہیں؟',
    id: 'Selamat datang kembali. Tadi Anda menelepon soal internet, dan saya sudah mendaftarkan ulang nomor Anda. Apakah Anda menelepon soal masalah yang sama?',
    hi: 'फिर से स्वागत है। आपने कुछ देर पहले इंटरनेट के बारे में कॉल किया था, और मैंने आपकी लाइन दोबारा रजिस्टर की थी। क्या आप उसी समस्या के बारे में कॉल कर रहे हैं?',
    bn: 'আবার স্বাগতম। আপনি আগে ইন্টারনেটের ব্যাপারে ফোন করেছিলেন, আর আমি আপনার লাইন আবার নিবন্ধন করেছিলাম। আপনি কি একই সমস্যার জন্য ফোন করেছেন?',
  },
  repeat_handoff: {
    en: "The problem came back after my fix, so I'm putting you through to a specialist now, with everything I did. You won't need to explain again.",
    ar: 'رجعت المشكلة بعد الإصلاح، لذلك سأحوّلك الآن إلى مختص مع كل ما قمت به. لن تحتاج لإعادة الشرح.',
    ur: 'میرے حل کے بعد مسئلہ دوبارہ آ گیا ہے، اس لیے میں آپ کو ابھی ایک ماہر سے ملا رہا ہوں، اور جو کچھ میں نے کیا وہ سب ساتھ بھیج رہا ہوں۔ آپ کو دوبارہ بتانا نہیں پڑے گا۔',
    id: 'Masalahnya muncul lagi setelah perbaikan saya, jadi saya sambungkan Anda ke spesialis sekarang, beserta semua yang sudah saya lakukan. Anda tidak perlu menjelaskan lagi.',
    hi: 'मेरे ठीक करने के बाद समस्या फिर आ गई है, इसलिए मैं आपको अभी एक विशेषज्ञ से जोड़ रहा हूँ, और जो कुछ मैंने किया वह सब साथ भेज रहा हूँ। आपको दोबारा बताना नहीं पड़ेगा।',
    bn: 'আমি ঠিক করার পরও সমস্যাটা ফিরে এসেছে, তাই এখন আপনাকে একজন বিশেষজ্ঞের সাথে যুক্ত করছি, আমি যা যা করেছি সব সহ। আপনাকে আবার কিছু বোঝাতে হবে না।',
  },
  handoff: {
    en: "I'm connecting you to an agent now. They already have your details, so you won't need to repeat yourself.",
    ar: 'سأحوّلك الآن إلى موظف. لديه تفاصيلك، فلن تحتاج إلى إعادة ما قلته.',
    ur: 'میں آپ کو ابھی نمائندے سے ملا رہا ہوں۔ ان کے پاس آپ کی تفصیلات موجود ہیں، آپ کو دوبارہ بتانا نہیں پڑے گا۔',
    id: 'Saya sambungkan Anda ke petugas sekarang. Petugas sudah menerima detail Anda, jadi Anda tidak perlu mengulang.',
    hi: 'मैं आपको अभी एजेंट से जोड़ रहा हूँ। उनके पास आपकी जानकारी है, इसलिए आपको दोबारा बताना नहीं पड़ेगा।',
    bn: 'এখন আপনাকে একজন প্রতিনিধির সাথে যুক্ত করছি। আপনার তথ্য তাঁর কাছে আগেই আছে, তাই আপনাকে আবার বলতে হবে না।',
  },
  declined: {
    en: 'Okay, nothing was charged. If you\'d like, just ask for an agent.',
    ar: 'حسنًا، لم يُخصم شيء. إن أردت، اطلب التحدث مع موظف.',
    ur: 'ٹھیک ہے، کوئی رقم نہیں کٹی۔ اگر چاہیں تو نمائندے سے بات کرنے کا کہہ دیں۔',
    id: 'Baik, tidak ada biaya yang dipotong. Jika mau, minta saja bicara dengan petugas.',
    hi: 'ठीक है, कोई पैसा नहीं कटा। चाहें तो एजेंट से बात करने के लिए कह दीजिए।',
    bn: 'ঠিক আছে, কোনো টাকা কাটা হয়নি। চাইলে একজন প্রতিনিধির সাথে কথা বলতে চান বলুন।',
  },
  bye: {
    en: 'Thank you for calling. Goodbye.',
    ar: 'شكرًا لاتصالك. مع السلامة.',
    ur: 'کال کرنے کا شکریہ۔ خدا حافظ۔',
    id: 'Terima kasih sudah menelepon. Sampai jumpa.',
    hi: 'कॉल करने के लिए धन्यवाद। नमस्ते।',
    bn: 'ফোন করার জন্য ধন্যবাদ। আল্লাহ হাফেজ।',
  },
  lang_switched: {
    en: "Language changed. We'll remember it next time you call.",
    ar: 'تم تغيير اللغة، وسنتذكر اختيارك في المرة القادمة.',
    ur: 'زبان بدل دی گئی۔ اگلی بار کال کرنے پر ہم یہی یاد رکھیں گے۔',
    id: 'Bahasa sudah diganti. Kami akan mengingatnya untuk panggilan berikutnya.',
    hi: 'भाषा बदल दी गई है। अगली बार कॉल करने पर हम इसे याद रखेंगे।',
    bn: 'ভাষা বদলানো হয়েছে। পরের বার ফোন করলে আমরা এটা মনে রাখব।',
  },
}

export function fill(s: string, vars: Record<string, string | number> = {}) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`))
}
