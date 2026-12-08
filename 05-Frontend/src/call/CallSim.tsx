// #/call: HAYYAK v2 call simulation, the wow screen.
// Left: the caller's phone (no keypad: everything is spoken). Centre: the call as subtitles (caller's language + Arabic).
// Consent is a spoken yes / no, kept word for word; a request for a person gets one offer to fix it first, then a
// transfer; a repeat call about the same problem after an AI fix is verified and goes straight to a person.
// Right: the caller card filling in, layer 1 (cache) → 2 (live checks with a time limit) → 3 (background).
// Voice is NOT built: this is a labelled simulation. Line data, top-up offers and intent come from the
// operator simulator and the agent (/operator/lines, /operator/topup-offers, /agent/chat) through the one API client;
// the outage source, the cache layer and the background checks are simulated here and marked TODO.
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, type TopupOffer } from '../shared/api'
import type { ChatReply, OperatorLine } from '../shared/types'
import { OFFER_SAR } from '../agentic/autopilot'
import { Waves } from '../site/Art'
import { useOpsLang, type OpsLang } from '../ops/opsLang'
import {
  CHECK_LIMIT_MS, LANG_NAME, PROMPTS, RTL_LANGS, SCENARIOS, detectCallLang, fill, isCallLang,
  type CallLang, type Intent, type PromptKey, type Scenario, type ScenarioId, type Utterance,
} from './callScript'
import { addTurn, endSession, loadSession, onSession, openSession, setCaption, type LiveSession } from './live'
import { CALLER_HUMAN_LINES, SOURCE_LABEL, translate } from './translate'
import { warmSession } from './session'
import { hasVoice, lastListenError, listen, listenLive, onVoices, speak, speakCaller, stopListening, stopSpeaking, sttSupported, ttsSupported, wantsAgent, yesNo, type LiveListen } from './voice'
import { sounds } from './tones'
import { maskMsisdn, saveHandoff, type HandoffRecord } from './handoff'
import { cases } from './casesApi'
import AppShell, { Chip } from '../ivr/AppShell'
import { Icon } from '../ivr/Shell'
import { I } from '../ivr/icons'
import { DEMO_ONLY, PROVIDERS } from '../ivr/providers'
import './cx.css'

// confirm: "is it X?" · consent: "may I do X?" · offer: "shall I try before the agent?" · repeat: "same problem as before?"
type Phase = 'idle' | 'ringing' | 'lookup' | 'listen' | 'thinking' | 'confirm' | 'consent' | 'offer' | 'repeat' | 'acting' | 'human' | 'ended'
/** One earlier call from this number, kept so a repeat call about the same problem is recognised */
interface PastCall { msisdn: string; at: number; intent: Intent | null; outcome: 'ai_resolved' | 'handoff'; caseRef: string; steps: string[] }
const HISTORY_KEY = 'hayyak.call.history'
const REPEAT_WINDOW_MS = 24 * 60 * 60 * 1000
function pastCalls(): PastCall[] { try { return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as PastCall[] } catch { return [] } }
function rememberCall(p: PastCall) { try { localStorage.setItem(HISTORY_KEY, JSON.stringify([...pastCalls(), p].slice(-50))) } catch { /* ignore */ } }
/** The latest call from this number in the window that HAYYAK closed as resolved */
function lastResolved(msisdn: string): PastCall | null {
  const now = Date.now()
  return pastCalls().filter((p) => p.msisdn === msisdn && now - p.at < REPEAT_WINDOW_MS).reverse().find((p) => p.outcome === 'ai_resolved') ?? null
}
type Who = 'hayyak' | 'caller' | 'agent' | 'system'
interface Turn {
  id: number
  who: Who
  text: string
  lang?: CallLang
  ar?: string
  en?: string // system notes and caller gloss in English
  src?: { ar: string; en: string }
  at?: number // when it happened (ms), for the timestamps on screen
}
type RowState = 'wait' | 'ok' | 'warn' | 'bad' | 'skip'
interface Row { id: string; label: { ar: string; en: string }; value?: { ar: string; en: string }; state: RowState; ms?: number; src: { ar: string; en: string } }
interface Outcome { kind: 'resolved' | 'handoff'; ar: string; en: string; verify?: { ar: string; en: string } }
// The controlled workflow shown on screen, written only from real runtime events in this file
export type StepId = 'understand' | 'retrieve' | 'diagnose' | 'authorize' | 'execute' | 'verify'
export type StepState = 'active' | 'done' | 'fail' | 'skip'
export interface FlowStep { state: StepState; ar: string; en: string; at: number }

interface Call {
  id: number
  sc: Scenario
  phase: Phase
  lang: CallLang
  turns: Turn[]
  l1: Row[]
  l2: Row[]
  l3: Row[]
  greetMs: number | null
  line: OperatorLine | null
  lineSource: 'operator' | 'fallback'
  outageSeen: boolean | null // null = check skipped
  likely: Intent | null
  understood: Intent | null
  unclear: number
  offer: TopupOffer | null
  lastPrompt: { key: PromptKey; vars: Record<string, string | number> }[]
  tried: string[] // Arabic, for the agent
  outcome: Outcome | null
  started: number
  session: string
  caseId: string | null // set at hand-off: the live human call and the ticket share it
  seenAgent: number // agent turns already shown on the caller's side
  seenSms: number // ticket follow-ups already shown
  humanLine: number
  agentAsked: boolean // the caller asked for a person once: the next ask is honoured at once
  repeatOf: PastCall | null // an earlier AI-resolved call from this number
  flow: Partial<Record<StepId, FlowStep>>
  detected: CallLang | null // language detected from the caller's own words (agent or local rules)
}

const T = {
  title: { ar: 'محاكاة مكالمة', en: 'Call simulation' },
  label: { ar: 'محاكاة مكالمة داخل الموقع · ليست اتصالًا هاتفيًا (SIP) · بيانات محاكاة', en: 'Call simulation in the website · not phone telephony (SIP) · simulated data' },
  pick: { ar: 'اختر متصلًا (شخصيات خيالية)', en: 'Pick a caller (fictional personas)' },
  start: { ar: 'ابدأ المكالمة', en: 'Start the call' },
  restart: { ar: 'مكالمة جديدة', en: 'New call' },
  hang: { ar: 'إنهاء', en: 'Hang up' },
  speak: { ar: 'المتصل يتكلم', en: 'Caller speaks' },
  conv: { ar: 'المكالمة (ترجمة نصية)', en: 'The call (subtitles)' },
  card: { ar: 'بطاقة المتصل', en: 'Caller card' },
  l1: { ar: 'الطبقة 1 · بطاقة جاهزة (ذاكرة مؤقتة)', en: 'Layer 1 · ready-made card (cache)' },
  l2: { ar: 'الطبقة 2 · فحوص حيّة متوازية', en: 'Layer 2 · live parallel checks' },
  l3: { ar: 'الطبقة 3 · فحوص في الخلفية أثناء المكالمة', en: 'Layer 3 · background checks during the call' },
  likely: { ar: 'عرف السبب قبل أن يتكلم المتصل', en: 'Knew why before the caller spoke' },
  greetAt: { ar: 'الترحيب بعد', en: 'Greeting after' },
  limit: { ar: `حد كل فحص ${CHECK_LIMIT_MS} م.ث`, en: `${CHECK_LIMIT_MS} ms limit per check` },
  unreviewed: { ar: 'نصوص الأردية والإندونيسية والبنغالية لم يراجعها متحدثون أصليون بعد', en: 'Urdu, Indonesian and Bengali text not yet reviewed by native speakers' },
  idleHint: { ar: 'اختر متصلًا ثم اضغط «ابدأ المكالمة». لا أرقام: المتصل يتكلم فقط، والموافقة «نعم» أو «لا» بصوته، وطلب الموظف بكلامه.', en: 'Pick a caller, then press "Start the call". No keys: the caller only talks; consent is a spoken yes or no, and asking for a person is said in their own words.' },
  care: { ar: 'خدمة العملاء', en: 'Customer care' },
  incoming: { ar: 'جارٍ الاتصال…', en: 'Calling…' },
  hayyak: { ar: 'حيّاك', en: 'HAYYAK' },
  caller: { ar: 'المتصل', en: 'Caller' },
  outcome: { ar: 'النتيجة', en: 'Outcome' },
  toAgent: { ar: 'افتح مكتب الموظف', en: 'Open the agent desk' },
  src: { ar: 'مصدر البيانات', en: 'Data source' },
  srcMock: { ar: 'مشغّل محاكى داخل المتصفح', en: 'In-browser simulated operator' },
  srcApi: { ar: 'خادم حيّاك · مشغّل محاكى', en: 'HAYYAK server · simulated operator' },
  sayIt: { ar: 'المتصل يقول', en: 'Caller says' },
  scripted: { ar: 'جملة مكتوبة بدل المايك', en: 'scripted line instead of the mic' },
  noRepeat: { ar: 'لن يُعيد المتصل قصته', en: 'The caller never repeats' },
}
const tx = (o: { ar: string; en: string }, l: OpsLang) => o[l]
const SRC = {
  cache: { ar: 'ذاكرة مؤقتة · محاكاة', en: 'cache · simulated' },
  line: { ar: 'GET /operator/lines', en: 'GET /operator/lines' },
  net: { ar: 'فحص الشبكة · محاكاة', en: 'network check · simulated' },
  lineFb: { ar: 'بديل محلي (الخادم غير متاح)', en: 'local fallback (server unreachable)' },
  outage: { ar: 'مصدر الأعطال · محاكاة', en: 'outage source · simulated' },
  bg: { ar: 'خلفية · محاكاة', en: 'background · simulated' },
  prompt: { ar: 'رسالة مسجّلة مسبقًا', en: 'pre-recorded prompt' },
  mic: { ar: 'من المايك · تعرّف على الكلام', en: 'microphone · speech recognition' },
}

// Spoken answers for the scripted buttons (the same words the mic understands through yesNo / wantsAgent)
const YES: Record<CallLang, string> = { ar: 'نعم', en: 'Yes', ur: 'جی ہاں', id: 'Ya', hi: 'हाँ', bn: 'হ্যাঁ' }
const NO: Record<CallLang, string> = { ar: 'لا', en: 'No', ur: 'نہیں', id: 'Tidak', hi: 'नहीं', bn: 'না' }
const ASK_AGENT: Record<CallLang, string> = { ar: 'أبي أكلم موظف', en: 'I want to talk to a person', ur: 'میں کسی نمائندے سے بات کرنا چاہتا ہوں', id: 'Saya mau bicara dengan petugas', hi: 'मुझे किसी एजेंट से बात करनी है', bn: 'আমি একজন প্রতিনিধির সাথে কথা বলতে চাই' }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const LANG_KEY = (m: string) => `hayyak.call.lang.${m}`
const VOICE_KEY = 'hayyak.call.voice'
const gb = (mb: number) => (mb / 1024).toFixed(1)

function rememberedLang(sc: Scenario): CallLang {
  try { const v = localStorage.getItem(LANG_KEY(sc.msisdn)); if (v && v in LANG_NAME) return v as CallLang } catch { /* ignore */ }
  return sc.lang
}

/** Run a check with a time limit; a slow source is skipped and never delays the greeting */
async function timed<V>(p: Promise<V>, limit = CHECK_LIMIT_MS): Promise<{ v?: V; ms: number; err?: unknown; skipped?: boolean }> {
  const t0 = performance.now()
  let timer = 0
  const out = await Promise.race([
    p.then((v) => ({ v }), (err) => ({ err })),
    new Promise<{ skipped: true }>((r) => { timer = window.setTimeout(() => r({ skipped: true }), limit) }),
  ])
  window.clearTimeout(timer)
  return { ...out, ms: Math.round(performance.now() - t0) }
}

/** The agent's diagnosis, mapped to the IVR's three needs */
function intentOf(d: ChatReply['diagnosis'] | undefined): Intent | null {
  if (d === 'balance_offer' || d === 'balance_ok' || d === 'topup_done') return 'balance'
  if (d === 'registration_pending' || d === 'activated_ok') return 'sim'
  if (d === 'apn') return 'internet'
  return null
}

function newCall(sc: Scenario, id: number): Call {
  return {
    id, sc, phase: 'idle', lang: rememberedLang(sc), turns: [], l1: [], l2: [], l3: [], greetMs: null,
    line: null, lineSource: 'operator', outageSeen: null, likely: null, understood: null, unclear: 0, offer: null,
    lastPrompt: [], tried: [], outcome: null, started: 0, session: `call-${sc.id}-${Date.now()}`, caseId: null, seenAgent: 0, seenSms: 0, humanLine: 0,
    agentAsked: false, repeatOf: null, flow: {}, detected: null,
  }
}

const STATUS_TEXT: Record<string, { ar: string; en: string }> = {
  active: { ar: 'نشط', en: 'active' },
  low_balance: { ar: 'رصيد منخفض', en: 'low balance' },
  not_activated: { ar: 'غير مفعّل', en: 'not activated' },
  suspended: { ar: 'موقوف', en: 'suspended' },
}
const REASON: Record<Intent, { ar: string; en: string }> = {
  internet: { ar: 'الإنترنت لا يعمل', en: 'Internet not working' },
  balance: { ar: 'الرصيد انتهى', en: 'Balance ran out' },
  sim: { ar: 'الشريحة غير مفعّلة', en: 'SIM not activated' },
}

export default function CallSim() {
  const ui = useOpsLang()
  const [, render] = useReducer((x: number) => x + 1, 0)
  const ids = useRef(0)
  const c = useRef<Call>(newCall(SCENARIOS[0], 0))
  const convRef = useRef<HTMLDivElement>(null)
  // Voice: HAYYAK's prompts spoken aloud + the caller's mic. Off falls back to subtitles only.
  const voiceOn = useRef<boolean>((() => { try { return localStorage.getItem(VOICE_KEY) !== 'off' } catch { return true } })() && ttsSupported())
  const noVoiceWarned = useRef(new Set<CallLang>())
  const listening = useRef<null | (() => void)>(null)
  const cur = c.current
  const [prov, setProv] = useState<string>(() => { try { return localStorage.getItem('hayyak.provider') || 'stc' } catch { return 'stc' } })
  const pickProv = (id: string) => { setProv(id); try { localStorage.setItem('hayyak.provider', id) } catch { /* ignore */ } }
  const [mtab, setMtab] = useState<'call' | 'conv' | 'ctx'>('call')
  const [ctab, setCtab] = useState<'conv' | 'tools'>('conv')
  const [showAr, setShowAr] = useState(true)
  const [speaking, setSpeaking] = useState(false)
  const ringStop = useRef<null | (() => void)>(null)
  const [, voicesLoaded] = useReducer((n: number) => n + 1, 0)
  useEffect(() => { void warmSession() }, []) // start the demo session now, so the first call's line check is one round trip
  useEffect(() => onVoices(voicesLoaded), [])
  useEffect(() => { const t = setInterval(() => setSpeaking(typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking), 300); return () => clearInterval(t) }, [])
  // The guided trial (#/trial) follows the call through this event: real phases and workflow steps only
  useEffect(() => { window.dispatchEvent(new CustomEvent('hayyak:call', { detail: { scenario: cur.sc.id, phase: cur.phase, flow: cur.flow, outcome: cur.outcome?.kind ?? null, verified: cur.flow.verify?.state === 'done', caseId: cur.caseId, agentLive: live2.current?.state === 'connected', lang: cur.lang } })) })
  // The trial can pick the scenario: #/call?scenario=zero_balance
  useEffect(() => { const m = /[?&]scenario=([a-z_]+)/.exec(window.location.hash); if (m && SCENARIOS.some((x) => x.id === m[1]) && c.current.phase === 'idle') pickScenario(m[1] as ScenarioId) }, [])

  useEffect(() => {
    document.documentElement.lang = ui
    document.documentElement.dir = ui === 'ar' ? 'rtl' : 'ltr'
    document.title = ui === 'ar' ? 'حيّاك · تجربة المكالمة' : 'HAYYAK · Call Experience'
  }, [ui])
  useEffect(() => { convRef.current?.scrollTo({ top: convRef.current.scrollHeight, behavior: 'smooth' }) }, [cur.turns.length])

  // ---------- small helpers that mutate the current call and re-render ----------
  const live = (id: number) => c.current.id === id && c.current.phase !== 'ended'
  const set = (patch: Partial<Call>) => { Object.assign(c.current, patch); render() }
  let tid = cur.turns.length
  const push = (t: Omit<Turn, 'id'>) => { c.current.turns = [...c.current.turns, { ...t, id: ++tid + Math.random(), at: Date.now() }]; render() }
  const step = (id: StepId, state: StepState, ar: string, en: string) => { c.current.flow = { ...c.current.flow, [id]: { state, ar, en, at: Date.now() } }; render() }
  const note = (ar: string, en: string) => push({ who: 'system', text: '', ar, en })
  const say = (keys: { key: PromptKey; vars?: Record<string, string | number> }[], remember = true) => {
    const lang = c.current.lang
    const text = keys.map((k) => fill(PROMPTS[k.key][lang], k.vars)).join(' ')
    const ar = keys.map((k) => fill(PROMPTS[k.key].ar, k.vars)).join(' ')
    if (remember) c.current.lastPrompt = keys.map((k) => ({ key: k.key, vars: k.vars ?? {} }))
    push({ who: 'hayyak', text, lang, ar: lang === 'ar' ? undefined : ar, src: SRC.prompt })
    if (voiceOn.current) {
      void speak(text, lang).then((ok) => {
        if (!ok && !noVoiceWarned.current.has(lang)) {
          noVoiceWarned.current.add(lang)
          note(`لا يوجد صوت ${LANG_NAME[lang].ar} مثبّت في هذا المتصفح: الترجمة النصية فقط (جرّب Edge)`, `No ${LANG_NAME[lang].en} voice installed in this browser: subtitles only (try Edge)`)
        }
      })
    }
  }
  const row = (layer: 'l1' | 'l2' | 'l3', r: Row) => {
    const list = c.current[layer]
    const i = list.findIndex((x) => x.id === r.id)
    c.current[layer] = i < 0 ? [...list, r] : list.map((x) => (x.id === r.id ? r : x))
    render()
  }

  // ---------- the call ----------
  function pickScenario(id: ScenarioId) {
    const sc = SCENARIOS.find((s) => s.id === id)!
    silence()
    c.current = newCall(sc, ++ids.current)
    render()
  }

  function silence() {
    ringStop.current?.(); ringStop.current = null
    stopSpeaking()
    listening.current?.(); listening.current = null
    stopListening()
  }

  function toggleVoice() {
    voiceOn.current = !voiceOn.current
    try { localStorage.setItem(VOICE_KEY, voiceOn.current ? 'on' : 'off') } catch { /* ignore */ }
    if (!voiceOn.current) stopSpeaking()
    render()
  }

  /**
   * The caller speaks into the mic. Recognition runs in the call's current language; the transcript then goes
   * through the same agent + language detection as the scripted line. In confirm / consent steps a spoken
   * yes / no works like pressing 1 / 2.
   */
  async function micTurn() {
    const call = c.current
    const id = call.id
    if (listening.current) { listening.current(); return } // second tap: stop listening now
    const h = listen(call.lang)
    listening.current = h.stop
    render()
    const heard = await h.done
    listening.current = null
    render()
    if (!live(id)) return
    if (!heard) {
      const err = lastListenError()
      note(`لم يُلتقط كلام${err ? ` (${err})` : ''}: جرّب مرة أخرى أو استخدم الجملة المكتوبة`, `Nothing heard${err ? ` (${err})` : ''}: try again or use the scripted line`)
      return
    }
    return callerSays(heard.text, 'mic')
  }

  /**
   * Everything the caller says goes through here, from the mic or from a scripted button: there are no keys.
   * A request for a person is caught in any phase; otherwise the phase decides what the words mean.
   */
  async function callerSays(text: string, via: 'mic' | 'script') {
    const call = c.current
    const phase = call.phase
    if (phase === 'human') return callerToAgent(text, via)
    if (!['listen', 'confirm', 'consent', 'offer', 'repeat'].includes(phase)) return
    // A tapped (scripted) answer is heard in the caller's own voice; the reply queues after it
    if (via === 'script' && phase !== 'listen' && voiceOn.current) void speakCaller(text, call.lang)
    if (wantsAgent(text)) return agentRequest(text, via)
    if (phase === 'listen') return callerSpeaks(via === 'mic' ? text : undefined)
    const src = via === 'mic' ? SRC.mic : { ar: T.scripted.ar, en: T.scripted.en }
    // A tapped answer is in the call's language: short words like "Ya" would be misread as English
    const lang = (via === 'mic' ? detectCallLang(text) : null) ?? call.lang
    const yn = yesNo(text)
    // A full sentence instead of yes / no while confirming: treat it as the caller describing the problem again
    if (!yn && (phase === 'confirm' || phase === 'repeat' || phase === 'offer') && text.trim().split(/\s+/).length > 3) {
      set({ phase: 'listen', understood: null })
      return callerSpeaks(via === 'mic' ? text : undefined)
    }
    push({ who: 'caller', text, lang, src })
    if (!yn) { say([{ key: 'yesno_again' }], false); return }
    if (phase === 'confirm') {
      if (yn === 'yes' && call.understood) return resolve(call.understood)
      say([{ key: 'reprompt' }]); return set({ phase: 'listen', understood: null })
    }
    if (phase === 'consent') return consent(yn === 'yes', text)
    if (phase === 'offer') {
      if (yn === 'no') return handoff('caller asked for an agent')
      c.current.tried.push('طلب موظفًا، ثم وافق أن يحاول حيّاك الحل أولًا')
      const intent = call.understood ?? call.likely
      if (intent) return resolve(intent)
      say([{ key: 'greet_open' }]); return set({ phase: 'listen' })
    }
    if (phase === 'repeat') {
      if (yn === 'yes') return repeatEscalate()
      set({ repeatOf: null }); say([{ key: 'reprompt' }]); return set({ phase: 'listen' })
    }
  }

  /**
   * The caller asks for a person in their own words. HAYYAK offers once to fix it first (most calls end there);
   * a second ask, a "no", or an ask after an action was already offered goes straight to a person.
   */
  function agentRequest(text: string, via: 'mic' | 'script') {
    const call = c.current
    push({ who: 'caller', text, lang: (via === 'mic' ? detectCallLang(text) : null) ?? call.lang, src: via === 'mic' ? SRC.mic : { ar: T.scripted.ar, en: T.scripted.en } })
    const canTry = !call.agentAsked && !call.repeatOf && call.phase !== 'consent' && call.phase !== 'offer'
    if (!canTry) return handoff('caller asked for an agent')
    set({ agentAsked: true, phase: 'offer' })
    note('طلب المتصل موظفًا: يعرض حيّاك الحل مرة واحدة، وإن رفض يُحوَّل فورًا', 'The caller asked for a person: HAYYAK offers to fix it once; a no transfers at once')
    say([{ key: 'agent_try' }])
  }

  /** Same number, same problem, after HAYYAK closed it as fixed: verify once more, then a person takes over */
  async function repeatEscalate() {
    const call = c.current
    const id = call.id
    const prev = call.repeatOf!
    set({ phase: 'acting', understood: prev.intent ?? call.likely })
    c.current.tried.push(`اتصال متكرر: أكد المتصل أن المشكلة نفسها رجعت بعد حلّ سابق (${prev.caseRef})`)
    if (prev.intent === 'internet') {
      const t0 = performance.now()
      const ds = await cases.dataSession(call.sc.msisdn).catch(() => null)
      if (!live(id)) return
      if (ds) {
        const down = ds.data_session === 'down'
        row('l2', { id: 'session', label: { ar: 'جلسة البيانات (فحص الاتصال المتكرر)', en: 'Data session (repeat-call check)' }, value: down ? { ar: 'مقطوعة', en: 'Down' } : { ar: 'تبدو تعمل من جهة الشبكة', en: 'Looks up from the network side' }, state: down ? 'bad' : 'warn', ms: Math.round(performance.now() - t0), src: SRC.net })
        c.current.tried.push(down ? 'تحقق: جلسة البيانات مقطوعة مرة أخرى' : 'تحقق: الشبكة تُظهر الجلسة تعمل، والمتصل يقول إنها لا تعمل: تعارض يحتاج مختصًا')
        if (ds.last_reregistration) c.current.tried.push(`آخر إعادة تسجيل على الخادم: ${ds.last_reregistration}`)
      } else {
        c.current.tried.push('فحص جلسة البيانات غير متاح الآن')
      }
    }
    say([{ key: 'repeat_handoff' }], false)
    await sleep(600)
    return handoff('repeat call')
  }

  /** The caller's detected language survives between calls; the presenter can clear it for a fresh demo */
  function forgetLang() {
    try { localStorage.removeItem(LANG_KEY(c.current.sc.msisdn)) } catch { /* ignore */ }
    pickScenario(c.current.sc.id)
  }

  async function start() {
    const sc = c.current.sc
    const call = newCall(sc, ++ids.current)
    c.current = call
    const id = call.id
    set({ phase: 'ringing', started: Date.now() })
    ringStop.current?.()
    ringStop.current = voiceOn.current ? sounds.ring() : null
    if (sc.setup === 'balance_zero') {
      // Scenario setup, the same as the presenter's "balance hits zero" event in the operator simulator
      try { await api.demoEvent(sc.msisdn, 'balance_zero') } catch { /* offline: the fallback line already has 0 */ }
    }
    await sleep(1500)
    ringStop.current?.(); ringStop.current = null
    if (!live(id)) return
    if (voiceOn.current) sounds.connect()
    set({ phase: 'lookup' })
    step('retrieve', 'active', 'قراءة سياق المتصل من المشغّل', 'Reading caller context from the operator')
    const t0 = performance.now()

    // Layer 1: the ready-made card from the event-fed cache. TODO: operator CRM / event stream (simulated here)
    await sleep(15)
    const l1ms = Math.round(performance.now() - t0)
    const lang = c.current.lang
    row('l1', { id: 'lang', label: { ar: 'اللغة (من تسجيل الشريحة)', en: 'Language (SIM registration)' }, value: { ar: `${LANG_NAME[lang].ar} · ${lang}`, en: `${LANG_NAME[lang].en} · ${lang}` }, state: 'ok', ms: l1ms, src: SRC.cache })
    row('l1', { id: 'plan', label: { ar: 'الباقة', en: 'Package' }, value: sc.cache.plan, state: 'ok', ms: l1ms, src: SRC.cache })
    row('l1', { id: 'recent', label: { ar: 'آخر التواصلات', en: 'Recent contacts' }, value: sc.cache.recent, state: 'ok', ms: l1ms, src: SRC.cache })
    row('l1', { id: 'known', label: { ar: 'مشكلات معروفة', en: 'Known problems' }, value: sc.cache.known, state: sc.id === 'unclear' ? 'ok' : 'warn', ms: l1ms, src: SRC.cache })

    // Layer 2: live checks in parallel, each with a time limit
    for (const r of ['balance', 'data', 'activation', 'suspension', 'outage']) {
      row('l2', { id: r, label: L2_LABEL[r], state: 'wait', src: r === 'outage' ? SRC.outage : SRC.line })
    }
    const outageCheck = new Promise<boolean>((res) => setTimeout(() => res(!!sc.outage), sc.outageCheckMs)) // TODO: Obai, outage source
    const [lineR, outR] = await Promise.all([timed(api.getLine(sc.msisdn)), timed(outageCheck)])
    if (!live(id)) return
    let line: OperatorLine
    let src = SRC.line
    if (lineR.v) {
      line = lineR.v
    } else {
      line = { msisdn: sc.msisdn, ...sc.fallbackLine, updated_at: new Date().toISOString() }
      src = SRC.lineFb
      c.current.lineSource = 'fallback'
    }
    const ms = lineR.ms
    const zero = line.balance_sar <= 0
    row('l2', { id: 'balance', label: L2_LABEL.balance, value: { ar: `${line.balance_sar} ريال`, en: `${line.balance_sar} SAR` }, state: zero ? 'bad' : 'ok', ms, src })
    row('l2', { id: 'data', label: L2_LABEL.data, value: { ar: `${gb(line.data_mb_left)} جيجابايت`, en: `${gb(line.data_mb_left)} GB` }, state: line.data_mb_left <= 0 ? 'warn' : 'ok', ms, src })
    row('l2', { id: 'activation', label: L2_LABEL.activation, value: line.status === 'not_activated' ? { ar: 'غير مفعّل', en: 'not activated' } : { ar: 'مفعّل', en: 'activated' }, state: line.status === 'not_activated' ? 'bad' : 'ok', ms, src })
    row('l2', { id: 'suspension', label: L2_LABEL.suspension, value: line.status === 'suspended' ? { ar: 'موقوف', en: 'suspended' } : { ar: 'غير موقوف', en: 'not suspended' }, state: line.status === 'suspended' ? 'bad' : 'ok', ms, src })
    let outageSeen: boolean | null = null
    if (outR.skipped) {
      row('l2', { id: 'outage', label: L2_LABEL.outage, value: { ar: `تم التخطّي: أبطأ من ${CHECK_LIMIT_MS} م.ث`, en: `skipped: slower than ${CHECK_LIMIT_MS} ms` }, state: 'skip', ms: outR.ms, src: SRC.outage })
    } else {
      outageSeen = !!outR.v
      row('l2', { id: 'outage', label: L2_LABEL.outage, value: sc.outage ? { ar: `عطل: ${sc.outage.area.ar}`, en: `Outage: ${sc.outage.area.en}` } : { ar: 'لا عطل في خليته', en: 'No outage on the cell' }, state: sc.outage ? 'bad' : 'ok', ms: outR.ms, src: SRC.outage })
    }
    const likely: Intent | null = outageSeen ? 'internet' : line.status === 'not_activated' ? 'sim' : zero ? 'balance' : null
    const greetMs = Math.round(performance.now() - t0)
    set({ line, outageSeen, likely, greetMs, phase: 'listen' })
    step('retrieve', c.current.lineSource === 'fallback' ? 'fail' : 'done', c.current.lineSource === 'fallback' ? 'الخادم غير متاح: بيانات بديلة محلية' : `GET /operator/lines · ${ms} م.ث · فحص قراءة فقط`, c.current.lineSource === 'fallback' ? 'Server unreachable: local fallback data' : `GET /operator/lines · ${ms} ms · read-only check`)
    step('understand', 'active', 'بانتظار كلام المتصل', 'Waiting for the caller')
    if (lineR.err) note('تعذّر الوصول للخادم: تُستخدم بيانات بديلة محلية للعرض', 'Server unreachable: using local fallback data for the demo')

    // A repeat call: the same number, after HAYYAK closed an internet problem as fixed in the last 24 hours
    const prev = lastResolved(sc.msisdn)
    if (prev && prev.intent === 'internet') {
      const mins = Math.max(1, Math.round((Date.now() - prev.at) / 60000))
      row('l1', { id: 'repeat', label: { ar: 'اتصال سابق', en: 'Earlier call' }, value: { ar: `قبل ${mins} دقيقة · ${REASON.internet.ar} · حلّه حيّاك (${prev.caseRef})`, en: `${mins} min ago · ${REASON.internet.en} · fixed by HAYYAK (${prev.caseRef})` }, state: 'warn', ms: l1ms, src: { ar: 'سجل المكالمات · هذا المتصفح', en: 'call log · this browser' } })
      note(`اتصال متكرر محتمل: نفس الرقم اتصل قبل ${mins} دقيقة وأُغلقت المشكلة كمحلولة. إن أكد أنها نفس المشكلة يُحوَّل لموظف مع السجل`,
        `Possible repeat call: this number called ${mins} min ago and the problem was closed as fixed. If the caller confirms it is the same, a person takes over with the history`)
      set({ repeatOf: prev, phase: 'repeat' })
      say([{ key: 'repeat_seen' }])
    } else {
      // Greeting in the caller's language, with the likely reason
      const g: PromptKey = likely === 'internet' ? 'greet_outage' : likely === 'balance' ? 'greet_balance' : likely === 'sim' ? 'greet_sim' : 'greet_open'
      say([{ key: g }])
    }

    // Layer 3: background checks while the call goes on. TODO: operator data-session / settings / payments sources
    void background(id, line)
  }

  async function background(id: number, line: OperatorLine) {
    const sc = c.current.sc
    const items: [string, { ar: string; en: string }, { ar: string; en: string }, RowState, number][] = [
      ['session', { ar: 'جلسة البيانات', en: 'Data session' },
        line.status === 'not_activated' ? { ar: 'لا جلسة: الشريحة غير مسجّلة', en: 'None: SIM not registered' }
          : sc.outage ? { ar: 'انقطعت 06:40 مع العطل', en: 'Dropped 06:40 with the outage' }
            : line.balance_sar <= 0 ? { ar: 'أُغلقت عند نفاد الرصيد', en: 'Closed when the balance ran out' }
              : { ar: 'نشطة', en: 'Active' },
        line.status === 'not_activated' || sc.outage || line.balance_sar <= 0 ? 'warn' : 'ok', 900],
      ['settings', { ar: 'إعدادات الإنترنت (APN)', en: 'Internet settings (APN)' }, { ar: 'سليمة', en: 'Correct' }, 'ok', 1500],
      ['payments', { ar: 'محاولات شحن فاشلة', en: 'Failed top-ups' },
        sc.id.startsWith('zero_balance') ? { ar: '1 أمس (البطاقة رُفضت)', en: '1 yesterday (card declined)' } : { ar: 'لا يوجد', en: 'None' },
        sc.id.startsWith('zero_balance') ? 'warn' : 'ok', 2200],
    ]
    for (const [rid, label] of items) row('l3', { id: rid, label, state: 'wait', src: SRC.bg })
    const t0 = performance.now()
    for (const [rid, label, value, state, at] of items) {
      await sleep(Math.max(0, at - (performance.now() - t0)))
      if (c.current.id !== id) return
      row('l3', { id: rid, label, value, state, ms: Math.round(performance.now() - t0), src: SRC.bg })
    }
  }

  /** The caller's sentence: the scripted line, or (mic) what speech recognition heard */
  async function callerSpeaks(heard?: string) {
    const call = c.current
    const id = call.id
    const mic = heard !== undefined
    const u: Utterance = mic
      ? { text: heard, ar: '', en: '', lang: detectCallLang(heard) ?? call.lang }
      : call.sc.says[Math.min(call.unclear, call.sc.says.length - 1)]
    const spoken = u.lang ?? call.sc.lang
    push({ who: 'caller', text: u.text, lang: spoken, ar: u.ar || undefined, en: u.en || undefined, src: mic ? SRC.mic : undefined })
    if (!mic && voiceOn.current) void speakCaller(u.text, spoken) // the scripted sentence, in the caller's voice
    set({ phase: 'thinking' })
    const r = await timed(api.chat({ session_id: call.session, msisdn: call.sc.msisdn, message: u.text }), 6000)
    if (!live(id)) return
    const got = intentOf(r.v?.diagnosis)
    autoSwitch(r.v?.language, u.text)
    // The agent reads the sentence. The scripted sentence carries a known need; if the agent disagrees or is
    // unreachable, the screen says so instead of hiding it.
    let understood: Intent | null
    if (mic) {
      // Live speech: no script to fall back on; the agent's reading is the answer
      understood = r.v ? got : null
      note(r.v ? `فهم الوكيل (مايك): ${r.v.intent} · ${r.v.diagnosis} · لغة ${r.v.language} · ${r.ms} م.ث` : 'تعذّر الوصول للوكيل',
        r.v ? `Agent understood (mic): ${r.v.intent} · ${r.v.diagnosis} · language ${r.v.language} · ${r.ms} ms` : 'Agent unreachable')
    } else if (r.v && got && got === call.sc.expect) {
      understood = got
      note(`فهم الوكيل: ${r.v.intent} · ${r.v.diagnosis} · لغة ${r.v.language} · ${r.v.engine === 'llm' ? 'نموذج لغوي' : 'قواعد'} · ${r.ms} م.ث`,
        `Agent understood: ${r.v.intent} · ${r.v.diagnosis} · language ${r.v.language} · ${r.v.engine} engine · ${r.ms} ms`)
    } else {
      understood = call.sc.expect
      const why = r.v ? `${r.v.diagnosis}` : (r.err instanceof ApiError ? r.err.message : 'offline')
      note(understood ? `سيناريو مكتوب: الوكيل أعاد «${why}»، والعرض يتبع النص المكتوب` : `لم يتضح الطلب (الوكيل: ${why})`,
        understood ? `Scripted: the agent returned "${why}"; the demo follows the script` : `Request unclear (agent: ${why})`)
    }
    if (!understood) {
      const n = call.unclear + 1
      c.current.tried = [...c.current.tried, n === 1 ? 'طلب إعادة الجملة مرة واحدة' : 'لم يتضح الطلب مرة ثانية؛ يُحوَّل لموظف بدل قائمة الأرقام']
      set({ unclear: n })
      if (n < 2) { say([{ key: 'reprompt' }]); set({ phase: 'listen' }) } else { handoff('unclear twice') }
      return
    }
    set({ understood })
    step('understand', 'done', `فُهم الطلب: ${REASON[understood].ar}${r.v ? ` · ${r.v.engine === 'llm' ? 'نموذج لغوي' : 'قواعد'}` : ''}`, `Understood: ${REASON[understood].en}${r.v ? ` · ${r.v.engine} engine` : ''}`)
    // Same problem as an earlier call HAYYAK closed as fixed (the caller described it instead of answering yes)
    if (call.repeatOf && call.repeatOf.intent === understood) return repeatEscalate()
    say([{ key: understood === 'internet' ? 'confirm_internet' : understood === 'balance' ? 'confirm_balance' : 'confirm_sim' }])
    set({ phase: 'confirm' })
  }

  async function resolve(intent: Intent) {
    const call = c.current
    const id = call.id
    const line = call.line!
    set({ understood: intent, phase: 'acting' })
    if (!c.current.flow.understand || c.current.flow.understand.state !== 'done') step('understand', 'done', `فُهم الطلب: ${REASON[intent].ar}`, `Understood: ${REASON[intent].en}`)
    step('diagnose', 'active', 'تشخيص بالقواعد والفحوص', 'Diagnosing with rules and checks')
    await sleep(500)
    if (!live(id)) return
    if (intent === 'internet') {
      if (call.outageSeen) {
        step('diagnose', 'done', 'قاعدة: عطل معروف في خلية المتصل، لا إجراء مدفوع', 'Rule: known outage on the caller\'s cell, no paid action')
        say([{ key: 'outage_answer', vars: { eta: call.sc.outage!.eta[c.current.lang] } }])
        note('لم يُعرض أي شراء: يوجد عطل في خلية المتصل', 'No offer made: there is an outage on the caller\'s cell')
        c.current.tried.push('أبلغ المتصل بالعطل وموعد الإصلاح')
        // TODO: SMS gateway (operator) — "service restored" text is registered, simulated here
        return finish({ kind: 'resolved', ar: 'حُلّت دون موظف: أُبلغ بالعطل وموعد الإصلاح', en: 'Resolved without an agent: told about the outage and the fix time' },
          { ar: `تحقق: رسالة «عادت الخدمة» مسجّلة لهذا الرقم عند الإصلاح (محاكاة) · الموعد ${call.sc.outage!.etaAr}`, en: `Verified: a "service restored" SMS is registered for this number (simulated) · ETA ${call.sc.outage!.eta.en}` })
      }
      // No outage: look at the data session itself before deciding (simulated network tools, /netsim)
      const t0 = performance.now()
      const ds = await cases.dataSession(call.sc.msisdn).catch(() => null)
      if (!live(id)) return
      if (ds) {
        row('l2', { id: 'session', label: { ar: 'جلسة البيانات', en: 'Data session' }, value: ds.data_session === 'down' ? { ar: 'مقطوعة', en: 'Down' } : { ar: 'تعمل', en: 'Up' }, state: ds.data_session === 'down' ? 'bad' : 'ok', ms: Math.round(performance.now() - t0), src: SRC.net })
        c.current.tried.push(`فُحصت جلسة البيانات: ${ds.data_session === 'down' ? 'مقطوعة' : 'تعمل'}`)
        step('diagnose', 'done', `GET /netsim · جلسة البيانات ${ds.data_session === 'down' ? 'مقطوعة' : 'تعمل'}`, `GET /netsim · data session ${ds.data_session}`)
        if (ds.data_session === 'down') {
          step('authorize', 'active', 'إعادة تسجيل الخط: بانتظار «نعم» صريحة', 'Re-registration: waiting for an explicit yes')
          say([{ key: 'rereg_offer' }])
          note('إجراء مصرّح: إعادة تسجيل الخط في الشبكة. لن يُنفّذ إلا بـ«نعم» صريحة من المتصل', 'Authorized action: network re-registration. It runs only on the caller\'s explicit yes')
          return set({ phase: 'consent' })
        }
      } else {
        note('فحص جلسة البيانات غير متاح الآن: يُكمل بإرسال الإعدادات', 'Data-session check unavailable: continuing with the settings')
      }
      say([{ key: 'internet_settings' }])
      note('أُرسلت إعدادات الإنترنت برسالة نصية (محاكاة)', 'Internet settings sent by SMS (simulated)')
      return finish({ kind: 'resolved', ar: 'حُلّت دون موظف: أُرسلت الإعدادات', en: 'Resolved without an agent: settings sent' })
    }
    if (intent === 'balance') {
      if (line.balance_sar > 1) {
        step('diagnose', 'done', `الرصيد ${line.balance_sar} ريال: لا إجراء مطلوب`, `Balance ${line.balance_sar} SAR: no action needed`)
        say([{ key: 'balance_ok', vars: { bal: line.balance_sar, gb: gb(line.data_mb_left) } }])
        return finish({ kind: 'resolved', ar: 'حُلّت دون موظف: قُرئ الرصيد', en: 'Resolved without an agent: balance read out' })
      }
      // A pending top-up request; nothing is charged until the caller's own "yes"
      let offer: TopupOffer | null = null
      try { offer = await api.createTopupOffer(call.sc.msisdn, OFFER_SAR) } catch (e) {
        note(`تعذّر إنشاء طلب الشحن (${(e as Error).message}): يُحوَّل لموظف`, `Could not create the top-up request (${(e as Error).message}): handing off`)
        return handoff('top-up request failed')
      }
      if (!live(id)) return
      set({ offer })
      step('diagnose', 'done', `الرصيد ${line.balance_sar} ريال · عرض شحن مؤهل ${offer.offer_id}`, `Balance ${line.balance_sar} SAR · eligible top-up ${offer.offer_id}`)
      step('authorize', 'active', `شحن ${OFFER_SAR} ريال: بانتظار «نعم» صريحة`, `${OFFER_SAR} SAR top-up: waiting for an explicit yes`)
      note(`طلب شحن ${OFFER_SAR} ريال مُعلّق بانتظار موافقة المتصل · ${offer.offer_id}`, `Top-up request ${OFFER_SAR} SAR pending the caller's yes · ${offer.offer_id}`)
      say([{ key: 'balance_offer', vars: { bal: line.balance_sar, amt: OFFER_SAR } }])
      return set({ phase: 'consent' })
    }
    // SIM
    if (line.status === 'not_activated') {
      say([{ key: 'sim_answer' }])
      return set({ phase: 'consent' })
    }
    if (line.status === 'suspended') { // suspensions are the operator's call: a person decides
      return handoff('line suspended')
    }
    say([{ key: 'sim_ok' }])
    return finish({ kind: 'resolved', ar: 'حُلّت دون موظف', en: 'Resolved without an agent' })
  }

  /** The caller's spoken yes / no to an action. The exact words are the consent record (call log + ticket). */
  async function consent(yes: boolean, words: string) {
    const call = c.current
    const id = call.id
    set({ phase: 'acting' })
    const action = call.understood === 'balance' ? `شحن ${OFFER_SAR} ريال` : call.understood === 'internet' ? 'إعادة تسجيل الخط في الشبكة' : 'إرسال خطوات التسجيل'
    const stamp = new Date().toLocaleTimeString('en-GB')
    note(`${yes ? 'موافقة صوتية' : 'رفض صوتي'} على «${action}»: «${words}» · ${stamp}`, `Spoken ${yes ? 'consent' : 'refusal'} to "${action}": "${words}" · ${stamp}`)
    c.current.tried.push(`${yes ? 'موافقة' : 'رفض'} المتصل بصوته على ${action}: «${words}» (${stamp})`)
    step('authorize', yes ? 'done' : 'fail', yes ? `وافق المتصل بصوته: «${words}»` : `رفض المتصل بصوته: «${words}» · لا تنفيذ`, yes ? `Caller said yes: "${words}"` : `Caller said no: "${words}" · nothing runs`)
    if (yes) step('execute', 'active', 'تنفيذ الإجراء المصرّح به', 'Running the authorized action')
    if (call.understood === 'balance' && call.offer) {
      if (!yes) {
        try { await api.declineTopupOffer(call.offer.offer_id) } catch { /* expires on its own */ }
        note('رفض المتصل: أُلغي الطلب ولم يُخصم شيء', 'Caller said no: request cancelled, nothing charged')
        c.current.tried.push('عرض شحن 20 ريال ورفضه المتصل')
        say([{ key: 'declined' }])
        return finish({ kind: 'resolved', ar: 'رفض المتصل العرض: لم يُخصم شيء', en: 'Caller declined: nothing charged' })
      }
      try {
        const done = await api.confirmTopupOffer(call.offer.offer_id)
        if (!live(id)) return
        step('execute', 'done', `POST /operator/topup-offers/${call.offer.offer_id}/confirm`, `POST /operator/topup-offers/${call.offer.offer_id}/confirm`)
        step('verify', 'active', 'إعادة قراءة الخط من المشغّل', 'Re-reading the line from the operator')
        note(`نفّذ المشغّل الشحن بموافقة المتصل · POST /operator/topup-offers/${call.offer.offer_id}/confirm`, `Operator ran the top-up on the caller's yes · POST /operator/topup-offers/${call.offer.offer_id}/confirm`)
        // Verify: read the line again from the operator, never assume
        const again = await api.getLine(call.sc.msisdn).catch(() => done.line)
        if (!live(id)) return
        set({ line: again })
        row('l2', { id: 'balance', label: L2_LABEL.balance, value: { ar: `${again.balance_sar} ريال`, en: `${again.balance_sar} SAR` }, state: 'ok', src: SRC.line })
        row('l2', { id: 'data', label: L2_LABEL.data, value: { ar: `${gb(again.data_mb_left)} جيجابايت`, en: `${gb(again.data_mb_left)} GB` }, state: again.data_mb_left > 0 ? 'ok' : 'warn', src: SRC.line })
        step('verify', again.balance_sar > 0 ? 'done' : 'fail', `تحقق: الرصيد ${again.balance_sar} ريال`, `Verified: balance ${again.balance_sar} SAR`)
        say([{ key: 'balance_done', vars: { amt: OFFER_SAR, bal: again.balance_sar } }])
        c.current.tried.push(`شحن ${OFFER_SAR} ريال بموافقة المتصل`)
        void cases.outcome(call.session, 'ai_verified')
        return finish({ kind: 'resolved', ar: `حُلّت دون موظف: شحن ${OFFER_SAR} ريال بموافقة صريحة`, en: `Resolved without an agent: ${OFFER_SAR} SAR top-up on an explicit yes` },
          { ar: `تحقق من المشغّل: الرصيد ${again.balance_sar} ريال · الخط ${STATUS_TEXT[again.status]?.ar ?? again.status}`, en: `Verified with the operator: balance ${again.balance_sar} SAR · line ${STATUS_TEXT[again.status]?.en ?? again.status}` })
      } catch (e) {
        note(`لم يكتمل الشحن (${(e as Error).message}): يُحوَّل لموظف`, `Top-up did not complete (${(e as Error).message}): handing off`)
        return handoff('top-up failed')
      }
    }
    if (call.understood === 'internet') {
      if (!yes) {
        c.current.tried.push('رفض المتصل إعادة تسجيل الخط')
        say([{ key: 'rereg_declined' }])
        return handoff('caller declined the repair')
      }
      try {
        await cases.reregister(call.sc.msisdn)
        if (!live(id)) return
        c.current.tried.push('أُعيد تسجيل الخط في الشبكة بموافقة المتصل')
        step('execute', 'done', 'POST /netsim/lines/…/reregister (محاكاة)', 'POST /netsim/lines/…/reregister (simulated)')
        step('verify', 'active', 'إعادة فحص جلسة البيانات', 'Re-checking the data session')
        note('نُفّذت إعادة التسجيل بموافقة المتصل · POST /netsim/lines/…/reregister (محاكاة)', 'Re-registration done on the caller\'s yes · POST /netsim/lines/…/reregister (simulated)')
        say([{ key: 'rereg_check' }])
        await sleep(1500)
        if (!live(id)) return
        // Verify: read the data session again, never assume the action worked
        const t0 = performance.now()
        const after = await cases.dataSession(call.sc.msisdn)
        if (!live(id)) return
        const up = after.data_session === 'up'
        step('verify', up ? 'done' : 'fail', up ? 'تحقق: جلسة البيانات تعمل' : 'تحقق: ما زالت مقطوعة، لا يُدّعى الحل', up ? 'Verified: data session up' : 'Checked: still down, no fix claimed')
        row('l2', { id: 'session', label: { ar: 'جلسة البيانات (بعد الإجراء)', en: 'Data session (after the action)' }, value: up ? { ar: 'تعمل', en: 'Up' } : { ar: 'ما زالت مقطوعة', en: 'Still down' }, state: up ? 'ok' : 'bad', ms: Math.round(performance.now() - t0), src: SRC.net })
        c.current.tried.push(`تحقق بعد الإجراء: جلسة البيانات ${up ? 'عادت تعمل' : 'ما زالت مقطوعة'}`)
        if (up) {
          say([{ key: 'rereg_fixed' }])
          void cases.outcome(call.session, 'ai_verified')
          return finish({ kind: 'resolved', ar: 'حُلّت دون موظف: إعادة تسجيل بموافقة، ثم تحقق', en: 'Resolved without an agent: re-registered on a yes, then verified' },
            { ar: 'تحقق: جلسة البيانات تعمل بعد الإجراء (فحص الشبكة · محاكاة)', en: 'Verified: data session up after the action (network check · simulated)' })
        }
        say([{ key: 'rereg_failed' }])
        await sleep(600)
        return handoff('unresolved after verify')
      } catch (e) {
        note(`تعذّر الإجراء أو التحقق (${(e as Error).message}): يُحوَّل لموظف`, `Action or check failed (${(e as Error).message}): handing off`)
        return handoff('repair failed')
      }
    }
    // SIM: registration steps by SMS. TODO: operator SMS gateway (simulated)
    if (!yes) { say([{ key: 'bye' }]); return finish({ kind: 'resolved', ar: 'أنهى المتصل المكالمة', en: 'Caller ended the call' }) }
    note('أُرسلت خطوات التسجيل وأقرب فرع برسالة نصية (محاكاة)', 'Registration steps and nearest outlet sent by SMS (simulated)')
    const again = await api.getLine(call.sc.msisdn).catch(() => call.line!)
    if (!live(id)) return
    step('execute', 'done', 'خطوات التسجيل برسالة نصية (محاكاة)', 'Registration steps by SMS (simulated)')
    step('verify', 'done', `تحقق من المشغّل: الخط ${STATUS_TEXT[again.status]?.ar ?? again.status}`, `Checked with the operator: line ${STATUS_TEXT[again.status]?.en ?? again.status}`)
    say([{ key: 'sim_done' }])
    c.current.tried.push('أرسل خطوات التسجيل برسالة نصية')
    return finish({ kind: 'resolved', ar: 'حُلّت دون موظف: إرشاد بالخطوات', en: 'Resolved without an agent: guided with the steps' },
      { ar: `تحقق من المشغّل: الخط ما زال ${STATUS_TEXT[again.status]?.ar ?? again.status}؛ يكتمل بعد التسجيل لدى الفرع`, en: `Verified with the operator: line still ${STATUS_TEXT[again.status]?.en ?? again.status}; it completes after registration at the outlet` })
  }

  async function finish(o: Outcome, verify?: Outcome['verify']) {
    const id = c.current.id
    const call = c.current
    // Logged so a second call about the same problem is recognised as a repeat (see lastResolved)
    if (o.kind === 'resolved' && call.understood) rememberCall({ msisdn: call.sc.msisdn, at: Date.now(), intent: call.understood, outcome: 'ai_resolved', caseRef: call.session, steps: [...call.tried] })
    const f = c.current.flow
    for (const k of ['authorize', 'execute'] as StepId[]) if (!f[k]) step(k, 'skip', 'غير مطلوب في هذه الحالة', 'Not needed here')
    if (verify && f.verify?.state !== 'done' && f.verify?.state !== 'fail') step('verify', 'done', verify.ar, verify.en)
    else if (!f.verify) step('verify', 'skip', 'لا إجراء للتحقق منه', 'Nothing to verify')
    await sleep(900)
    if (!live(id)) return
    if (voiceOn.current && verify && o.kind === 'resolved') sounds.success()
    say([{ key: 'bye' }], false)
    set({ phase: 'ended', outcome: { ...o, verify } })
  }

  function handoff(reason: string) {
    const call = c.current
    if (call.phase === 'ended') return
    for (const [k, v] of Object.entries(call.flow) as [StepId, FlowStep][]) if (v.state === 'active') step(k, 'skip', 'توقف عند التحويل لموظف', 'Stopped at the hand-off')
    if (reason !== 'repeat call') say([{ key: 'handoff' }], false) // repeat_handoff already said it
    const line = call.line
    const words = call.turns.filter((t) => t.who === 'caller' && t.text).map((t) => ({ text: t.text, ar: t.ar ?? '', lang: t.lang ?? call.lang }))
    const langAr = LANG_NAME[call.lang].ar
    const reasonAr = call.understood ? REASON[call.understood].ar : call.likely ? `${REASON[call.likely].ar} (متوقّع من بطاقة المتصل)` : 'غير واضح'
    const outageAr = call.outageSeen === null ? 'تم تخطّي فحص الأعطال (مصدر بطيء)' : call.outageSeen ? `عطل في منطقته: ${call.sc.outage?.area.ar}` : 'لا عطل في خليته'
    const queue = call.understood === 'internet' ? ['الدعم الفني', 'Technical support'] : call.understood === 'balance' ? ['الفوترة والرصيد', 'Billing and balance'] : call.understood === 'sim' ? ['تفعيل الشرائح', 'SIM activation'] : ['الدعم العام', 'General support']
    const ESC: Record<string, string> = {
      'caller asked for an agent': 'طلب المتصل موظفًا بكلامه',
      'unresolved after verify': 'لم تُحل المشكلة بعد الإجراء والتحقق',
      'repeat call': 'اتصال متكرر بنفس المشكلة بعد حلّ سابق من حيّاك',
      'unclear twice': 'لم يتضح الطلب بعد محاولتين',
    }
    const escAr = ESC[reason] ?? `تحويل: ${reason}`
    const prev = call.repeatOf
    const tried = [...call.tried, escAr]
    if (prev) tried.unshift(...prev.steps.map((s) => `المكالمة السابقة (${prev.caseRef}): ${s}`))
    const next = reason === 'repeat call'
      ? 'المتصل عاد بنفس المشكلة بعد أن أغلقها حيّاك كمحلولة: لا تكرر خطوات المكالمة السابقة. تحقق من الخلية والملف الشبكي للخط، وافتح تذكرة «تحقيق فني» مرتبطة بالمكالمة السابقة إن لم تُحل الآن.'
      : reason === 'unresolved after verify'
      ? 'أُعيد تسجيل الخط وما زالت جلسة البيانات مقطوعة: لا تكرر الإجراء. افحص الخلية والملف الشبكي، وإن لم تُحل فافتح تذكرة «تحقيق فني».'
      : call.understood
      ? `أكمل طلب «${reasonAr}» مباشرة دون سؤال المتصل عن مشكلته من جديد.`
      : call.sc.id !== 'unclear' ? `ابدأ من السبب المتوقّع (${reasonAr}) واسأله سؤالًا واحدًا للتأكيد، دون أن يعيد قصته. يُفضّل موظف يتحدث ${langAr} إن توفر.`
      : `اسأله عن الرسالة التي وصلته الأسبوع الماضي، وراجع الرسائل والاشتراكات الأخيرة على الخط. يُفضّل موظف يتحدث ${langAr} إن توفر.`
    const lineAr = line ? `الخط ${STATUS_TEXT[line.status]?.ar ?? line.status}، الرصيد ${line.balance_sar} ريال، البيانات ${gb(line.data_mb_left)} جيجابايت` : 'بيانات الخط غير متاحة'
    const summary = [
      `متصل يتحدث ${langAr}.`,
      call.understood ? `سبب الاتصال: ${reasonAr}.` : call.sc.id === 'unclear' && call.unclear >= 2 ? `لم يتضح سبب الاتصال بعد محاولتين؛ ذكر رسالة وصلته الأسبوع الماضي وأن أخاه أخبره بشيء.` : `طلب موظفًا قبل أن يشرح مشكلته؛ السبب المتوقّع: ${reasonAr}.`,
      `${lineAr}. ${outageAr}.`,
      reason === 'unresolved after verify' ? 'أعاد حيّاك تسجيل الخط بموافقته ثم تحقق: جلسة البيانات ما زالت مقطوعة.' : '',
      prev ? `اتصال متكرر: اتصل قبل ${Math.max(1, Math.round((Date.now() - prev.at) / 60000))} دقيقة بنفس المشكلة، وأغلقها حيّاك كمحلولة بعد: ${prev.steps.filter((s) => !s.startsWith('موافقة') && !s.startsWith('رفض')).slice(-2).join('، ')}. رجعت المشكلة.` : '',
      call.sc.id === 'unclear' ? 'اتصل مرتين هذا الأسبوع وانتهت المكالمتان في القائمة.' : '',
      'لن يحتاج لإعادة قصته.',
    ].filter(Boolean).join(' ')
    const rec: HandoffRecord = {
      id: `H-${Date.now().toString(36).toUpperCase()}`,
      at: new Date().toISOString(),
      msisdn: maskMsisdn(call.sc.msisdn),
      msisdnRaw: call.sc.msisdn,
      language: call.lang,
      languageAr: langAr,
      queueAr: queue[0], queueEn: queue[1],
      reasonAr,
      words,
      line: line ? { status: line.status, balance_sar: line.balance_sar, data_mb_left: line.data_mb_left, plan: line.plan, source: call.lineSource } : { status: 'unknown', balance_sar: null, data_mb_left: null, plan: '', source: 'fallback' },
      outageAr,
      triedAr: tried,
      nextAr: next,
      summaryAr: summary,
      durationSec: Math.round((Date.now() - call.started) / 1000),
      intent: call.understood,
      profileLang: call.sc.lang,
      langHow: call.lang === call.sc.lang ? 'profile' : (call.tried.some((t) => t.startsWith('تحوّلت اللغة تلقائيًا')) ? 'detected' : 'caller_choice'),
      escalationAr: escAr,
      history: call.turns.filter((t) => t.who !== 'system' && t.text).map((t) => ({ who: t.who === 'caller' ? 'caller' : 'hayyak', text: t.text, ar: t.ar ?? (t.lang === 'ar' ? t.text : ''), lang: t.lang ?? call.lang })),
      diagnostics: [...call.l2, ...call.l3].filter((r) => r.value).map((r) => ({ ar: `${r.label.ar}: ${r.value!.ar}`, state: r.state })),
    }
    saveHandoff(rec)
    void cases.outcome(rec.id, 'transferred') // counted when HAYYAK transfers, even if no agent picks up (same case = counted once)
    rememberCall({ msisdn: call.sc.msisdn, at: Date.now(), intent: call.understood, outcome: 'handoff', caseRef: rec.id, steps: tried })
    note(`حُوّل إلى طابور «${queue[0]}» مع الملخص العربي وكلمات المتصل وحالة الخط · ${rec.id}`, `Transferred to the "${queue[1]}" queue with the Arabic summary, the caller's words and the line status · ${rec.id}`)
    openSession(rec.id, call.lang)
    note(call.lang === 'ar' ? 'بانتظار موظف… المكالمة لا تُقطع. المتصل يتحدث العربية: لا حاجة للترجمة' : 'بانتظار موظف… المكالمة لا تُقطع، وسيُترجم الحديث بينكما', call.lang === 'ar' ? 'Waiting for an agent… the call stays open. The caller speaks Arabic: no translation needed' : 'Waiting for an agent… the call stays open; the conversation will be translated')
    set({ phase: 'human', caseId: rec.id, seenAgent: 0, seenSms: 0, humanLine: 0, outcome: { kind: 'handoff', ar: `حُوّل لموظف · طابور ${queue[0]}`, en: `Handed to an agent · ${queue[1]} queue`, verify: { ar: T.noRepeat.ar, en: T.noRepeat.en } } })
  }

  // ---------- live human call (level 2): turn-based translation through the shared case ----------
  const live2 = useRef<LiveSession | null>(null)
  // Live mode (like a phone's live translate): the caller just talks; each finished sentence is translated and sent
  const liveMic = useRef<LiveListen | null>(null)
  const liveCap = useRef('')
  const pending = useRef(0) // sentences being translated
  const noVoiceSaid = useRef(new Set<string>())
  function toggleLiveMic() {
    const call = c.current
    if (liveMic.current) { liveMic.current.stop(); liveMic.current = null; liveCap.current = ''; if (call.caseId) setCaption(call.caseId, 'caller', '', call.lang); render(); return }
    if (!call.caseId) return
    stopSpeaking()
    const lang = call.lang
    liveMic.current = listenLive(lang, {
      onInterim: (text) => {
        if (!text && pending.current > 0) return // keep the finished sentence on screen until its translation is sent
        liveCap.current = text; if (c.current.caseId) setCaption(c.current.caseId, 'caller', text, lang); render()
      },
      onFinal: (text, at) => {
        pending.current++
        liveCap.current = text; if (c.current.caseId) setCaption(c.current.caseId, 'caller', text, lang, true); render()
        void callerToAgent(text, 'mic', at).finally(() => { pending.current--; if (!pending.current) { liveCap.current = ''; render() } })
      },
      onError: (err) => { if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'unsupported') { liveMic.current = null; note(`المايك غير متاح (${err}): استخدم الأزرار`, `Microphone unavailable (${err}): use the buttons`); render() } },
    })
    note('الترجمة الفورية تعمل: تكلّم بشكل طبيعي، وكل جملة تُترجم للموظف عند انتهائها', 'Live translation on: speak normally; each sentence goes to the agent, translated, when it ends')
    if (voiceOn.current && !hasVoice(lang) && !noVoiceSaid.current.has(lang)) {
      noVoiceSaid.current.add(lang)
      note(`لا يوجد صوت ${LANG_NAME[lang].ar} في هذا المتصفح: ردود الموظف ستظهر نصًا. للصوت الطبيعي افتح الصفحة في Microsoft Edge`, `No ${LANG_NAME[lang].en} voice in this browser: the agent's replies will show as text. For a natural voice, open this page in Microsoft Edge`)
    }
    render()
  }
  useEffect(() => onSession((s) => {
    const call = c.current
    if (!call.caseId || s.caseId !== call.caseId) return
    const prev = live2.current
    live2.current = s
    if (s.state === 'connected' && prev?.state !== 'connected') { if (voiceOn.current) sounds.agent(); note('الموظف استلم المكالمة', 'An agent accepted the call') }
    const agentTurns = s.turns.filter((t) => t.from === 'agent')
    for (const t of agentTurns.slice(call.seenAgent)) {
      if (t.tr && t.tr.source !== 'failed') {
        push({ who: 'agent', text: t.tr.text, lang: t.tr.lang, ar: t.text, src: { ar: `مترجم · ${SOURCE_LABEL[t.tr.source].ar}`, en: `translated · ${SOURCE_LABEL[t.tr.source].en}` } })
        if (voiceOn.current) {
          const lm = liveMic.current
          lm?.pause() // don't let the caller's mic hear the translated reply
          void speak(t.tr.text, t.tr.lang).then((ok) => {
            lm?.resume()
            if (!ok && !noVoiceSaid.current.has(t.tr!.lang)) {
              noVoiceSaid.current.add(t.tr!.lang)
              note(`لا يوجد صوت ${LANG_NAME[t.tr!.lang].ar} في هذا المتصفح: الرد يظهر نصًا فقط. للصوت الطبيعي افتح الصفحة في Microsoft Edge`, `No ${LANG_NAME[t.tr!.lang].en} voice in this browser: the reply is shown as text only. For a natural voice, open this page in Microsoft Edge`)
            }
          })
        }
      } else {
        push({ who: 'agent', text: t.text, lang: 'ar', src: { ar: 'نص الموظف الأصلي (الترجمة فشلت)', en: "agent's original text (translation failed)" } })
        note('تعذّرت ترجمة رد الموظف: يُعرض النص الأصلي، وعُرض على المتصل مترجم بشري', "Agent reply could not be translated: original text shown, a human interpreter offered")
      }
    }
    call.seenAgent = agentTurns.length
    // Ticket follow-ups in the caller's language (simulated delivery: no SMS/WhatsApp gateway is connected)
    const smsTurns = s.turns.filter((t) => t.sms)
    for (const t of smsTurns.slice(call.seenSms)) {
      const m = t.sms!
      push({ who: 'hayyak', text: `✉️ ${m.text}`, lang: m.lang, ar: m.lang === 'ar' ? undefined : m.ar, src: { ar: `رسالة متابعة للتذكرة ${m.ticketId} · محاكاة، لم تُرسل SMS`, en: `ticket ${m.ticketId} follow-up · simulated, no SMS sent` } })
    }
    call.seenSms = smsTurns.length
    if (s.state === 'ended' && call.phase === 'human') {
      liveMic.current?.stop(); liveMic.current = null; liveCap.current = ''
      silence()
      if (voiceOn.current) sounds.hangup()
      set({ phase: 'ended' })
    }
    render()
  }))

  /** The caller talks to the human agent: original words go across with an Arabic translation */
  async function callerToAgent(text: string, via: 'mic' | 'script', endAt?: number) {
    const call = c.current
    if (!call.caseId) return
    const lang = (via === 'mic' ? detectCallLang(text) : null) ?? call.lang
    const tr = await translate(text, lang, 'ar')
    push({ who: 'caller', text, lang, ar: tr.source !== 'failed' && lang !== 'ar' ? tr.text : undefined, src: via === 'mic' ? SRC.mic : undefined })
    if (tr.source === 'failed') note(`تعذّرت الترجمة (${tr.error}): يُرسل النص الأصلي للموظف`, `Translation failed (${tr.error}): original text sent to the agent`)
    const s = loadSession(call.caseId) ?? live2.current
    if (s) live2.current = addTurn(s, { from: 'caller', text, lang, tr: lang === 'ar' ? undefined : tr, via, latencyMs: endAt ? Math.round(performance.now() - endAt) : undefined })
    if (via === 'script') set({ humanLine: Math.min(call.humanLine + 1, CALLER_HUMAN_LINES.length - 1) })
  }

  /**
   * The profile language is only a first guess. When the caller's own words are in another of the call
   * languages, switch to it at once (no key press) and remember it for this number.
   * Source: the agent's detection (/agent/chat → language); offline, the same rules run in the browser.
   */
  function autoSwitch(agentLang: string | undefined, text: string) {
    const call = c.current
    // The agent's detector (04-Agent) has no Hindi or Bengali yet: their scripts are unambiguous, so they win locally
    const local = detectCallLang(text)
    const viaAgent = local !== 'hi' && local !== 'bn' && isCallLang(agentLang)
    const heard = viaAgent ? agentLang : local
    if (heard) c.current.detected = heard
    if (!heard || heard === call.lang) return
    const from = call.lang
    try { localStorage.setItem(LANG_KEY(call.sc.msisdn), heard) } catch { /* ignore */ }
    set({ lang: heard })
    row('l1', { id: 'lang', label: { ar: 'اللغة (اكتُشفت من كلام المتصل، محفوظة)', en: 'Language (detected from the caller, saved)' }, value: { ar: `${LANG_NAME[heard].ar} · ${heard}`, en: `${LANG_NAME[heard].en} · ${heard}` }, state: 'ok', src: viaAgent ? { ar: 'كشف اللغة · الوكيل', en: 'language detection · agent' } : { ar: 'كشف اللغة · محلي', en: 'language detection · local' } })
    note(`اكتُشفت لغة المتصل: ${LANG_NAME[heard].ar} (الملف توقّع ${LANG_NAME[from].ar}) ← تحوّلت المكالمة تلقائيًا`,
      `Caller's language detected: ${LANG_NAME[heard].en} (profile guessed ${LANG_NAME[from].en}) → call switched automatically`)
    c.current.tried.push(`تحوّلت اللغة تلقائيًا من ${LANG_NAME[from].ar} إلى ${LANG_NAME[heard].ar}`)
  }

  function hangUp() {
    liveMic.current?.stop(); liveMic.current = null; liveCap.current = ''
    silence()
    if (voiceOn.current) sounds.hangup()
    const cid = c.current.caseId
    const s = cid ? loadSession(cid) : null
    if (s && s.state !== 'ended') { const n = addTurn(s, { from: 'system', text: 'أنهى المتصل المكالمة', lang: 'ar' }); live2.current = n; live2.current = endSession(n, 'caller_hung_up') }
    set({ phase: 'ended', outcome: c.current.outcome ?? { kind: 'resolved', ar: 'أنهى المتصل المكالمة', en: 'Caller hung up' } }) }

  // ---------- view ----------
  const sc = cur.sc
  const active = !['idle', 'ended'].includes(cur.phase)
  const callerDir = (l?: CallLang) => (l && RTL_LANGS.includes(l) ? 'rtl' : 'ltr')
  const provider = PROVIDERS.find((p) => p.id === prov) ?? PROVIDERS[0]
  const sysTurns = cur.turns.filter((t) => t.who === 'system')
  const scripted = sc.says[Math.min(cur.unclear, sc.says.length - 1)]
  const agentLive = live2.current?.state === 'connected'
  const canMic = sttSupported() && ['listen', 'confirm', 'consent', 'offer', 'repeat', 'human'].includes(cur.phase) && (cur.phase !== 'human' || agentLive)
  const canAsk = ['listen', 'confirm', 'consent', 'offer', 'repeat'].includes(cur.phase) // "I want a person" in the caller's words
  const hhmm = (t?: number) => (t ? new Date(t).toLocaleTimeString(ui === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '')
  const lineRow = (id: string) => cur.l2.find((r) => r.id === id)
  const retrieving = cur.phase === 'lookup'
  const detectedLang = cur.detected
  const confirmedLang = cur.understood ? cur.lang : null

  return (
    <AppShell
      active="call"
      workspace
      title={{ ar: 'تجربة المكالمة', en: 'Call Experience' }}
      sub={{ ar: 'وكيل صوتي يفهم السياق ويتصرف بإجراءات مصرّح بها ويتحقق منها', en: 'A context-aware voice agent that acts only through authorized, verified tools' }}
      actions={
        <>
          <select className="ap-select" aria-label={tx({ ar: 'السيناريو', en: 'Scenario' }, ui)} value={sc.id} disabled={active} onChange={(e) => pickScenario(e.target.value as ScenarioId)}>
            {SCENARIOS.map((s) => <option key={s.id} value={s.id}>{tx(s.title, ui)} · {LANG_NAME[s.lang][ui]}</option>)}
          </select>
          <select className="ap-select cx-prov-sel" aria-label={tx({ ar: 'المشغّل (محاكى)', en: 'Operator (simulated)' }, ui)} value={provider.id} onChange={(e) => pickProv(e.target.value)}>
            {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name} · {tx({ ar: 'للعرض', en: 'demo' }, ui)}</option>)}
          </select>
          <Chip tone={cur.phase === 'idle' ? 'off' : cur.phase === 'ended' ? (cur.outcome?.kind === 'handoff' ? 'info' : 'ok') : 'live'}>{tx(PHASE[cur.phase], ui)}</Chip>
        </>
      }
    >
      <div className="cx" data-phase={cur.phase}>
        <div className="cx-mtabs" role="tablist" aria-label={tx({ ar: 'أقسام المكالمة', en: 'Call sections' }, ui)}>
          {(['call', 'conv', 'ctx'] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mtab === m} onClick={() => setMtab(m)}>
              {tx(m === 'call' ? { ar: 'المكالمة', en: 'Call' } : m === 'conv' ? { ar: 'المحادثة', en: 'Conversation' } : { ar: 'سياق المتصل', en: 'Context' }, ui)}
            </button>
          ))}
        </div>

        <div className="cx-grid" data-m={mtab}>
          {/* ---------- the call (customer side) ---------- */}
          <section className="cx-call" data-tour="call-panel" aria-label={tx({ ar: 'المكالمة', en: 'The call' }, ui)}>
            <div className="cx-call-top">
              {provider.logo
                ? <span className="cx-prov"><img src={provider.logo} alt={provider.name} /></span>
                : <span className="cx-prov cx-prov--name">{provider.name}</span>}
              <span className="cx-sim">{tx(DEMO_ONLY, ui)}</span>
            </div>
            <div className={`cx-avatar${cur.phase === 'ringing' ? ' is-ringing' : ''}${active ? ' is-live' : ''}`}>
              <Icon d={I.user} />
            </div>
            <div className="cx-who-big">{tx({ ar: 'متصل (شخصية خيالية)', en: 'Fictional caller' }, ui)}</div>
            <div className="cx-num" dir="ltr">{maskMsisdn(sc.msisdn)}</div>
            <div className="cx-state">
              <span className={`cx-dot${active ? ' is-live' : ''}`} aria-hidden />
              <span>{tx(PHASE[cur.phase], ui)}</span>
              {active && cur.phase !== 'ringing' && <b className="num"><Clock since={cur.started} /></b>}
            </div>
            <div className="cx-langpill" title={tx({ ar: 'لغة المكالمة الحالية', en: 'Current call language' }, ui)}>
              <Icon d={I.globe} /> {LANG_NAME[cur.lang].native}
            </div>

            <div className="cx-audio">
              <MicMeter on={!!listening.current} />
              <span className="cx-audio-l">
                {listening.current
                  ? tx({ ar: 'المايك يعمل · مستوى الصوت الحقيقي', en: 'Mic live · real input level' }, ui)
                  : speaking
                    ? tx({ ar: 'حيّاك يتكلم', en: 'HAYYAK speaking' }, ui)
                    : tx({ ar: 'المايك متوقف', en: 'Mic idle' }, ui)}
              </span>
            </div>

            {cur.phase === 'idle' ? (
              <div className="cx-start">
                <button type="button" className="cx-go" data-tour="start" onClick={() => void start()}>
                  <Icon d={I.phone} /> {tx(T.start, ui)}
                </button>
                {voiceOn.current && !hasVoice(cur.lang) && (
                  <p className="cx-novoice" role="note">
                    {tx({
                      ar: `هذا المتصفح لا يملك صوتًا باللغة ${LANG_NAME[cur.lang].ar}: ستسمع نغمات المكالمة وتقرأ كلام حيّاك مكتوبًا. لتسمعه منطوقًا باللغة ${LANG_NAME[cur.lang].ar} افتح الصفحة في Microsoft Edge.`,
                      en: `This browser has no ${LANG_NAME[cur.lang].en} voice: you will hear the call tones and read HAYYAK's words as subtitles. For spoken ${LANG_NAME[cur.lang].en}, open this page in Microsoft Edge.`,
                    }, ui)}
                  </p>
                )}
                {cur.lang !== sc.lang && (
                  <p className="cx-saved">
                    {tx({ ar: 'لغة محفوظة من مكالمة سابقة', en: 'Saved from an earlier call' }, ui)}: <b>{LANG_NAME[cur.lang][ui]}</b>{' '}
                    <button type="button" onClick={forgetLang}>{tx({ ar: 'إعادة لغة الشريحة', en: 'Reset' }, ui)}</button>
                  </p>
                )}
              </div>
            ) : (
              <div className="cx-ctrls" role="group" aria-label={tx({ ar: 'أدوات المكالمة', en: 'Call controls' }, ui)}>
                <CtrlBtn icon={listening.current ? I.micOff : I.mic} label={listening.current ? tx({ ar: 'إيقاف', en: 'Stop' }, ui) : tx({ ar: 'المايك', en: 'Mic' }, ui)} on={!!listening.current} disabled={!canMic} why={!sttSupported() ? tx({ ar: 'المتصفح لا يدعم التعرّف على الكلام', en: 'This browser has no speech recognition' }, ui) : undefined} onClick={() => void micTurn()} />
                <CtrlBtn icon={voiceOn.current ? I.vol : I.volOff} label={tx({ ar: 'الصوت', en: 'Speaker' }, ui)} on={voiceOn.current} disabled={!ttsSupported()} onClick={toggleVoice} />
                <CtrlBtn icon={I.headset} label={tx({ ar: 'طلب موظف', en: 'Ask for a person' }, ui)} disabled={!canAsk} onClick={() => void callerSays(ASK_AGENT[cur.lang], 'script')} tour="human" />
                {active
                  ? <CtrlBtn icon={I.phoneOff} label={tx({ ar: 'إنهاء', en: 'End' }, ui)} danger onClick={hangUp} />
                  : <CtrlBtn icon={I.refresh} label={tx({ ar: 'مكالمة جديدة', en: 'New call' }, ui)} onClick={() => pickScenario(sc.id)} />}
              </div>
            )}
            {liveMic.current && (
              <p className="cx-live-cap" dir={callerDir(cur.lang)} lang={cur.lang}>{liveCap.current || tx({ ar: 'أستمع…', en: 'Listening…' }, ui)}</p>
            )}
            <p className="cx-call-note">{tx({ ar: 'مكالمة داخل الموقع، وليست اتصالًا هاتفيًا (SIP)', en: 'A call in the website, not phone telephony (SIP)' }, ui)}</p>
          </section>

          {/* ---------- workflow + conversation ---------- */}
          <section className="cx-center">
            <ol className="cx-flow" data-tour="workflow" aria-label={tx({ ar: 'مسار العمل المضبوط', en: 'Controlled workflow' }, ui)}>
              {STEPS.map((s, i) => {
                const f = cur.flow[s.id]
                return (
                  <li key={s.id} className={`is-${f?.state ?? 'idle'}`} title={f ? tx(f, ui) : tx(s.kind, ui)}>
                    <span className="cx-flow-n">{f?.state === 'done' ? <Icon d={I.check} /> : f?.state === 'fail' ? <Icon d={I.x} /> : i + 1}</span>
                    <span className="cx-flow-t">
                      <b>{tx(s.label, ui)}</b>
                      <small>{f ? tx(f, ui) : tx(s.kind, ui)}</small>
                    </span>
                  </li>
                )
              })}
            </ol>

            <div className="ap-panel cx-conv">
              <div className="cx-tabs" role="tablist">
                <button type="button" role="tab" aria-selected={ctab === 'conv'} onClick={() => setCtab('conv')}>{tx({ ar: 'المحادثة', en: 'Conversation' }, ui)}</button>
                <button type="button" role="tab" aria-selected={ctab === 'tools'} onClick={() => setCtab('tools')} data-tour="evidence">
                  {tx({ ar: 'الأدوات والأدلة', en: 'Tools & Evidence' }, ui)} <span className="cx-count num">{sysTurns.length + cur.l2.length + cur.l3.length}</span>
                </button>
                <span className="cx-tabs-sp" />
                {cur.lang !== 'ar' && (
                  <label className="cx-trtoggle">
                    <input type="checkbox" checked={showAr} onChange={(e) => setShowAr(e.target.checked)} />
                    {tx({ ar: 'الترجمة العربية', en: 'Arabic translation' }, ui)}
                  </label>
                )}
              </div>

              {ctab === 'conv' ? (
                <div className="cx-turns" ref={convRef} aria-live="polite">
                  {cur.turns.length === 0 && (
                    <div className="cx-empty">
                      <Icon d={I.phone} />
                      <p>{tx({ ar: 'اختر سيناريو ثم ابدأ المكالمة. المتصل يتكلم بلغته، وحيّاك يقرأ سياق خطه قبل أن يرد.', en: 'Pick a scenario and start the call. The caller speaks their own language; HAYYAK reads their line before it answers.' }, ui)}</p>
                    </div>
                  )}
                  {cur.turns.map((t) => t.who === 'system' ? (
                    <div key={t.id} className="cx-ev"><i aria-hidden /><span>{ui === 'ar' ? t.ar : t.en}</span><time className="num">{hhmm(t.at)}</time></div>
                  ) : (
                    <div key={t.id} className={`cx-turn is-${t.who}`}>
                      <span className="cx-turn-av" aria-hidden>{t.who === 'hayyak' ? <Waves /> : t.who === 'agent' ? <Icon d={I.headset} /> : <Icon d={I.user} />}</span>
                      <div className="cx-turn-b">
                        <div className="cx-turn-h">
                          <b>{t.who === 'hayyak' ? tx(T.hayyak, ui) : t.who === 'agent' ? tx({ ar: 'الموظف', en: 'Agent' }, ui) : tx(T.caller, ui)}</b>
                          {t.lang && <span>{LANG_NAME[t.lang][ui]}</span>}
                          {t.src && <span className="cx-src">{tx(t.src, ui)}</span>}
                          <time className="num">{hhmm(t.at)}</time>
                        </div>
                        <p className="cx-say" dir={callerDir(t.lang)} lang={t.lang}>{t.text}</p>
                        {showAr && t.ar && <p className="cx-tr" dir="rtl" lang="ar">{t.ar}</p>}
                        {t.who === 'caller' && ui === 'en' && t.en && <p className="cx-tr" dir="ltr">{t.en}</p>}
                      </div>
                    </div>
                  ))}
                  {cur.phase === 'thinking' && <div className="cx-ev cx-dots" aria-label="…"><span /><span /><span /></div>}
                  {cur.outcome && <OutcomeCard call={cur} ui={ui} />}
                </div>
              ) : (
                <div className="cx-tools">
                  <p className="cx-tools-note">{tx({ ar: 'أحداث الأدوات الفعلية ونتائجها. لا يُعرض تفكير النموذج الداخلي.', en: 'Actual tool events and their results. No private model reasoning is shown.' }, ui)}</p>
                  <Layer title={tx(T.l1, ui)} rows={cur.l1} ui={ui} />
                  <Layer title={tx(T.l2, ui)} rows={cur.l2} ui={ui} />
                  <Layer title={tx(T.l3, ui)} rows={cur.l3} ui={ui} />
                  <div className="cx-layer">
                    <h3>{tx({ ar: 'سجل الأحداث', en: 'Event log' }, ui)}</h3>
                    {sysTurns.length === 0 ? <p className="cx-wait">—</p> : (
                      <ul className="cx-log">{sysTurns.map((t) => <li key={t.id}><time className="num">{hhmm(t.at)}</time><span>{ui === 'ar' ? t.ar : t.en}</span></li>)}</ul>
                    )}
                  </div>
                </div>
              )}

              <div className="cx-foot" data-tour="speak">
                {cur.phase === 'listen' && (
                  <button type="button" className="cx-say-btn" onClick={() => void callerSpeaks()}>
                    <Icon d={I.user} />
                    <span>{tx(T.speak, ui)}</span>
                    <q dir={callerDir(scripted.lang ?? sc.lang)}>{scripted.text}</q>
                  </button>
                )}
                {['confirm', 'consent', 'offer', 'repeat'].includes(cur.phase) && (
                  <div className={`cx-ask${cur.phase === 'consent' || cur.phase === 'offer' ? ' cx-ask--auth' : ''}`} data-tour="consent">
                    {(cur.phase === 'consent' || cur.phase === 'offer') && <Icon d={I.shield} />}
                    <span>{tx(cur.phase === 'confirm' || cur.phase === 'repeat'
                      ? { ar: 'حيّاك يتأكد مما فهمه: أجب بصوتك أو اضغط الجواب', en: 'HAYYAK checks what it understood: answer by voice or tap the answer' }
                      : { ar: 'طلب تفويض: لا يُنفّذ أي إجراء إلا بموافقة المتصل الصريحة بصوته', en: "Authorization request: nothing runs without the caller's spoken yes" }, ui)}</span>
                    <button type="button" className="ap-btn ap-btn--primary ap-btn--sm" onClick={() => void callerSays(YES[cur.lang], 'script')}><span lang={cur.lang} dir={callerDir(cur.lang)}>«{YES[cur.lang]}»</span></button>
                    <button type="button" className="ap-btn ap-btn--sm" onClick={() => void callerSays(NO[cur.lang], 'script')}><span lang={cur.lang} dir={callerDir(cur.lang)}>«{NO[cur.lang]}»</span></button>
                  </div>
                )}
                {cur.phase === 'human' && (agentLive
                  ? (
                    <button type="button" className="cx-say-btn" onClick={() => void callerToAgent(CALLER_HUMAN_LINES[cur.humanLine][cur.lang], 'script')}>
                      <Icon d={I.user} />
                      <span>{tx(T.speak, ui)}</span>
                      <q dir={callerDir(cur.lang)}>{CALLER_HUMAN_LINES[cur.humanLine][cur.lang]}</q>
                    </button>
                  ) : (
                    <p className="cx-wait-agent">
                      <span className="cx-dot is-live" aria-hidden />
                      {tx({ ar: 'بانتظار موظف. افتح استوديو الموظف في نافذة أخرى من نفس المتصفح.', en: 'Waiting for an agent. Open the Agent Studio in another window of this browser.' }, ui)}
                      <a className="ap-btn ap-btn--sm" href="#/agent" target="_blank" rel="noreferrer"><Icon d={I.headset} /> {tx({ ar: 'استوديو الموظف', en: 'Agent Studio' }, ui)}</a>
                    </p>
                  ))}
                {sttSupported() && cur.phase === 'human' && agentLive && (
                  <button type="button" className={`ap-btn ap-btn--sm${liveMic.current ? ' ap-btn--primary' : ''}`} onClick={toggleLiveMic}>
                    {liveMic.current ? tx({ ar: 'إيقاف الترجمة الفورية', en: 'Stop live translation' }, ui) : `${tx({ ar: 'ترجمة فورية مستمرة', en: 'Live translation (hands-free)' }, ui)} · ${LANG_NAME[cur.lang].native}`}
                  </button>
                )}
                {cur.phase === 'ended' && cur.outcome?.kind === 'handoff' && (
                  <a className="ap-btn ap-btn--primary ap-btn--sm" href="#/agent"><Icon d={I.headset} /> {tx(T.toAgent, ui)}</a>
                )}
                <p className="cx-fine">{tx(T.unreviewed, ui)}</p>
              </div>
            </div>
          </section>

          {/* ---------- caller context ---------- */}
          <aside className="ap-panel cx-ctx" data-tour="context" aria-label={tx({ ar: 'سياق المتصل', en: 'Caller context' }, ui)}>
            <div className="ap-panel-h">
              <h2>{tx({ ar: 'سياق المتصل', en: 'Caller Context' }, ui)}</h2>
              <Chip tone={retrieving ? 'live' : cur.greetMs !== null ? (cur.lineSource === 'fallback' ? 'warn' : 'ok') : 'off'}>
                {retrieving ? tx({ ar: 'جارٍ الاسترجاع', en: 'Retrieving' }, ui) : cur.greetMs !== null ? (cur.lineSource === 'fallback' ? tx({ ar: 'بديل محلي', en: 'Local fallback' }, ui) : tx({ ar: 'متاح', en: 'Available' }, ui)) : tx({ ar: 'قبل المكالمة', en: 'Before the call' }, ui)}
              </Chip>
            </div>
            <p className="cx-ctx-tag">{tx({ ar: 'ذكاء سياق المتصل: استرجاع وقواعد، وليس تنبؤًا بالتعلم الآلي', en: 'Context-Aware Caller Intelligence: retrieval and rules, not predictive ML' }, ui)}</p>
            <dl className="cx-dl">
              <div className="cx-dl-h">{tx({ ar: 'العميل', en: 'Customer' }, ui)}</div>
              <Kv k={tx({ ar: 'المتصل', en: 'Caller' }, ui)} v={<><span dir="ltr">{maskMsisdn(sc.msisdn)}</span> · {tx({ ar: 'خيالي', en: 'fictional' }, ui)}</>} />
              <Kv k={tx({ ar: 'المشغّل', en: 'Provider' }, ui)} v={<>{provider.name} <small>({tx({ ar: 'محاكى، للعرض فقط', en: 'simulated, demo only' }, ui)})</small></>} />
              <div className="cx-dl-h">{tx({ ar: 'اللغة', en: 'Language' }, ui)}</div>
              <Kv k={tx({ ar: 'المفضّلة (ملف الشريحة)', en: 'Preferred (SIM profile)' }, ui)} v={LANG_NAME[sc.lang][ui]} />
              <Kv k={tx({ ar: 'المكتشفة من كلامه', en: 'Detected from speech' }, ui)} v={detectedLang ? LANG_NAME[detectedLang][ui] : '—'} tone={detectedLang && detectedLang !== sc.lang ? 'warn' : undefined} />
              <Kv k={tx({ ar: 'المؤكّدة', en: 'Confirmed' }, ui)} v={confirmedLang ? LANG_NAME[confirmedLang][ui] : '—'} tone={confirmedLang ? 'ok' : undefined} />
              <div className="cx-dl-h">{tx({ ar: 'الخط', en: 'Line' }, ui)}</div>
              <Kv k={tx({ ar: 'الحالة', en: 'Status' }, ui)} v={cur.line ? tx(STATUS_TEXT[cur.line.status] ?? { ar: cur.line.status, en: cur.line.status }, ui) : retrieving ? '…' : '—'} tone={cur.line ? (cur.line.status === 'active' ? 'ok' : 'bad') : undefined} />
              <Kv k={tx({ ar: 'الباقة', en: 'Package' }, ui)} v={cur.greetMs !== null ? tx(sc.cache.plan, ui) : '—'} />
              <Kv k={tx({ ar: 'الرصيد', en: 'Balance' }, ui)} v={lineRow('balance')?.value ? tx(lineRow('balance')!.value!, ui) : '—'} tone={lineRow('balance')?.state === 'bad' ? 'bad' : undefined} />
              <Kv k={tx({ ar: 'البيانات المتبقية', en: 'Data left' }, ui)} v={lineRow('data')?.value ? tx(lineRow('data')!.value!, ui) : '—'} />
              <Kv k={tx({ ar: 'جلسة البيانات', en: 'Data session' }, ui)} v={lineRow('session')?.value ? tx(lineRow('session')!.value!, ui) : '—'} tone={lineRow('session')?.state === 'bad' ? 'bad' : lineRow('session')?.state === 'ok' ? 'ok' : undefined} />
              <Kv k={tx({ ar: 'عطل معروف', en: 'Known incident' }, ui)} v={lineRow('outage')?.value ? tx(lineRow('outage')!.value!, ui) : '—'} tone={lineRow('outage')?.state === 'bad' ? 'bad' : undefined} />
              <div className="cx-dl-h">{tx({ ar: 'سبب الاتصال', en: 'Reason for calling' }, ui)}</div>
              <Kv k={tx({ ar: 'مقترح (قبل أن يتكلم)', en: 'Suggested (before speaking)' }, ui)} v={cur.greetMs === null ? '—' : cur.likely ? <>{tx(REASON[cur.likely], ui)} <small>· {tx({ ar: 'اقتراح', en: 'suggestion' }, ui)}</small></> : tx({ ar: 'لا سبب واضح', en: 'No clear reason' }, ui)} />
              <Kv k={tx({ ar: 'المشكلة المؤكّدة', en: 'Confirmed issue' }, ui)} v={cur.understood ? tx(REASON[cur.understood], ui) : '—'} tone={cur.understood ? 'ok' : undefined} />
            </dl>
            {cur.greetMs !== null && (
              <p className="cx-ctx-foot num">{tx(T.greetAt, ui)} <span dir="ltr">{cur.greetMs} ms</span> · {tx(T.limit, ui)}</p>
            )}
            <p className="cx-privacy">{tx({ ar: 'حيّاك لا يستلم الجواز ولا الجنسية: رمز اللغة وحالة الخط والمشكلة فقط.', en: 'HAYYAK never receives passports or nationality: only a language code, the line status and the problem.' }, ui)}</p>
          </aside>
        </div>
      </div>
    </AppShell>
  )
}

const PHASE: Record<Phase, { ar: string; en: string }> = {
  idle: { ar: 'جاهز', en: 'Ready' },
  ringing: { ar: 'يرنّ', en: 'Ringing' },
  lookup: { ar: 'يقرأ سياق المتصل', en: 'Checking account' },
  listen: { ar: 'يستمع', en: 'Listening' },
  thinking: { ar: 'يكتشف اللغة ويفهم', en: 'Detecting language' },
  confirm: { ar: 'يتأكد من الطلب', en: 'Confirming the issue' },
  consent: { ar: 'بانتظار الموافقة', en: 'Awaiting consent' },
  offer: { ar: 'يعرض الشحن', en: 'Offering a top-up' },
  repeat: { ar: 'يتأكد هل عادت المشكلة', en: 'Checking a repeat problem' },
  acting: { ar: 'ينفّذ ويتحقق', en: 'Executing · verifying' },
  human: { ar: 'مع موظف', en: 'Human connected' },
  ended: { ar: 'انتهت', en: 'Ended' },
}

const STEPS: { id: StepId; label: { ar: string; en: string }; kind: { ar: string; en: string } }[] = [
  { id: 'understand', label: { ar: 'فهم', en: 'Understand' }, kind: { ar: 'تفسير الذكاء الاصطناعي', en: 'AI interpretation' } },
  { id: 'retrieve', label: { ar: 'استرجاع', en: 'Retrieve' }, kind: { ar: 'فحص قراءة فقط', en: 'Read-only check' } },
  { id: 'diagnose', label: { ar: 'تشخيص', en: 'Diagnose' }, kind: { ar: 'قواعد العمل', en: 'Business rules' } },
  { id: 'authorize', label: { ar: 'تفويض', en: 'Authorize' }, kind: { ar: 'موافقة المتصل', en: 'Customer authorization' } },
  { id: 'execute', label: { ar: 'تنفيذ', en: 'Execute' }, kind: { ar: 'إجراء محمي', en: 'Protected action' } },
  { id: 'verify', label: { ar: 'تحقق', en: 'Verify' }, kind: { ar: 'التحقق من النتيجة', en: 'Verification' } },
]

function Kv({ k, v, tone }: { k: string; v: ReactNode; tone?: 'ok' | 'warn' | 'bad' }) {
  return (
    <div className={`cx-kv${tone ? ` is-${tone}` : ''}`}>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  )
}

function CtrlBtn({ icon, label, onClick, on, disabled, danger, why, tour }: { icon: string; label: string; onClick: () => void; on?: boolean; disabled?: boolean; danger?: boolean; why?: string; tour?: string }) {
  return (
    <button type="button" className={`cx-ctrl${on ? ' is-on' : ''}${danger ? ' is-danger' : ''}`} onClick={onClick} disabled={disabled} aria-pressed={on} title={why ?? label} data-tour={tour}>
      <span className="cx-ctrl-i"><Icon d={icon} /></span>
      <span className="cx-ctrl-l">{label}</span>
    </button>
  )
}

function OutcomeCard({ call, ui }: { call: Call; ui: OpsLang }) {
  const o = call.outcome!
  const verified = call.flow.verify?.state === 'done'
  const last = call.tried.length ? call.tried[call.tried.length - 1] : null
  return (
    <div className={`cx-outcome is-${o.kind}${verified ? ' is-verified' : ''}`} data-tour="outcome">
      <div className="cx-outcome-h">
        <Icon d={o.kind === 'handoff' ? I.headset : verified ? I.shield : I.check} />
        <b>{tx(o, ui)}</b>
        <Chip tone={o.kind === 'handoff' ? 'info' : verified ? 'ok' : 'off'}>
          {o.kind === 'handoff' ? tx({ ar: 'ليس حلًّا بعد', en: 'Not a resolution yet' }, ui) : verified ? tx({ ar: 'متحقَّق منه', en: 'Verified' }, ui) : tx({ ar: 'دون إجراء للتحقق', en: 'No action to verify' }, ui)}
        </Chip>
      </div>
      <dl>
        <div><dt>{tx({ ar: 'المشكلة', en: 'Issue' }, ui)}</dt><dd>{call.understood ? tx(REASON[call.understood], ui) : '—'}</dd></div>
        {last && <div><dt>{tx({ ar: 'آخر إجراء', en: 'Last action' }, ui)}</dt><dd dir="rtl" lang="ar">{last}</dd></div>}
        {o.verify && <div><dt>{o.kind === 'handoff' ? tx({ ar: 'للموظف', en: 'For the agent' }, ui) : tx({ ar: 'نتيجة الخادم', en: 'Backend result' }, ui)}</dt><dd>{tx(o.verify, ui)}</dd></div>}
      </dl>
    </div>
  )
}

/** Real microphone level while the mic is listening (Web Audio analyser). Nothing moves when it is off. */
function MicMeter({ on }: { on: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!on || !navigator.mediaDevices?.getUserMedia) return
    let stop = false
    let raf = 0
    let ctx: AudioContext | null = null
    let stream: MediaStream | null = null
    navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => {
      if (stop) { s.getTracks().forEach((t) => t.stop()); return }
      stream = s
      ctx = new AudioContext()
      const an = ctx.createAnalyser()
      an.fftSize = 64
      ctx.createMediaStreamSource(s).connect(an)
      const buf = new Uint8Array(an.frequencyBinCount)
      const loop = () => {
        an.getByteFrequencyData(buf)
        const bars = ref.current?.children
        if (bars) for (let i = 0; i < bars.length; i++) (bars[i] as HTMLElement).style.transform = `scaleY(${0.1 + (buf[2 + i] / 255) * 0.9})`
        raf = requestAnimationFrame(loop)
      }
      loop()
    }).catch(() => { /* permission refused: the meter stays flat */ })
    return () => {
      stop = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
      void ctx?.close()
      const bars = ref.current?.children
      if (bars) for (let i = 0; i < bars.length; i++) (bars[i] as HTMLElement).style.transform = ''
    }
  }, [on])
  return <div className={`cx-meter${on ? ' is-on' : ''}`} ref={ref} aria-hidden>{Array.from({ length: 18 }, (_, i) => <i key={i} />)}</div>
}

const L2_LABEL: Record<string, { ar: string; en: string }> = {
  balance: { ar: 'الرصيد', en: 'Balance' },
  data: { ar: 'البيانات المتبقية', en: 'Data left' },
  activation: { ar: 'التفعيل', en: 'Activation' },
  suspension: { ar: 'الإيقاف', en: 'Suspension' },
  outage: { ar: 'عطل في خلية المتصل', en: "Outage on the caller's cell" },
}

function Layer({ title, rows, ui }: { title: string; rows: Row[]; ui: OpsLang }) {
  return (
    <div className={`cs-layer${rows.length ? '' : ' is-empty'}`}>
      <h3>{title}</h3>
      {rows.length === 0 ? <p className="cs-wait">—</p> : (
        <ul>
          {rows.map((r) => (
            <li key={r.id} className={`st-${r.state}`}>
              <span className="cs-dot" aria-hidden />
              <span className="cs-k">{tx(r.label, ui)}</span>
              <span className="cs-v">{r.value ? tx(r.value, ui) : '…'}</span>
              <span className="cs-ms" dir="ltr">{r.ms !== undefined ? `${r.ms} ms` : ''}</span>
              <span className="cs-s">{tx(r.src, ui)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Clock({ since }: { since: number }) {
  const [, tick] = useReducer((x: number) => x + 1, 0)
  useEffect(() => { const t = setInterval(tick, 1000); return () => clearInterval(t) }, [])
  const s = Math.max(0, Math.round((Date.now() - since) / 1000))
  return <span dir="ltr">{String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</span>
}
