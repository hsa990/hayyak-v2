// #/call: HAYYAK v2 call simulation, the wow screen.
// Left: the caller's phone (keypad 1 · 9 · 0). Centre: the call as subtitles (caller's language + Arabic).
// Right: the caller card filling in, layer 1 (cache) → 2 (live checks with a time limit) → 3 (background).
// Voice is NOT built: this is a labelled simulation. Line data, top-up offers and intent come from the
// operator simulator and the agent (/operator/lines, /operator/topup-offers, /agent/chat) through the one API client;
// the outage source, the cache layer and the background checks are simulated here and marked TODO.
import { useEffect, useReducer, useRef } from 'react'
import { api, ApiError, USE_MOCK, type TopupOffer } from '../shared/api'
import type { ChatReply, OperatorLine } from '../shared/types'
import { OFFER_SAR } from '../agentic/autopilot'
import { Waves } from '../site/Art'
import { setOpsLang, useOpsLang, type OpsLang } from '../ops/opsLang'
import {
  CHECK_LIMIT_MS, LANG_NAME, PROMPTS, RTL_LANGS, SCENARIOS, detectCallLang, fill, isCallLang,
  type CallLang, type Intent, type PromptKey, type Scenario, type ScenarioId, type Utterance,
} from './callScript'
import { addTurn, endSession, loadSession, onSession, openSession, setCaption, type LiveSession } from './live'
import { CALLER_HUMAN_LINES, SOURCE_LABEL, translate } from './translate'
import { hasVoice, lastListenError, listen, listenLive, pickVoice, speak, stopListening, stopSpeaking, sttSupported, ttsSupported, yesNo, type LiveListen } from './voice'
import { maskMsisdn, saveHandoff, type HandoffRecord } from './handoff'
import { cases } from './casesApi'
import './call.css'

type Phase = 'idle' | 'ringing' | 'lookup' | 'listen' | 'thinking' | 'confirm' | 'consent' | 'acting' | 'keypad' | 'human' | 'ended'
type Who = 'hayyak' | 'caller' | 'agent' | 'system'
interface Turn {
  id: number
  who: Who
  text: string
  lang?: CallLang
  ar?: string
  en?: string // system notes and caller gloss in English
  src?: { ar: string; en: string }
  key?: string // a key the caller pressed
}
type RowState = 'wait' | 'ok' | 'warn' | 'bad' | 'skip'
interface Row { id: string; label: { ar: string; en: string }; value?: { ar: string; en: string }; state: RowState; ms?: number; src: { ar: string; en: string } }
interface Outcome { kind: 'resolved' | 'handoff'; ar: string; en: string; verify?: { ar: string; en: string } }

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
  expect: string[]
  session: string
  caseId: string | null // set at hand-off: the live human call and the ticket share it
  seenAgent: number // agent turns already shown on the caller's side
  seenSms: number // ticket follow-ups already shown
  humanLine: number
}

const T = {
  title: { ar: 'محاكاة مكالمة', en: 'Call simulation' },
  label: { ar: 'محاكاة مكالمة · صوت المتصفح وليس اتصالًا هاتفيًا (SIP) · بيانات محاكاة', en: 'Call simulation · browser voice, not phone telephony (SIP) · simulated data' },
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
  unreviewed: { ar: 'نصوص الأردية والإندونيسية لم يراجعها متحدثون أصليون بعد', en: 'Urdu and Indonesian text not yet reviewed by native speakers' },
  idleHint: { ar: 'اختر متصلًا ثم اضغط «ابدأ المكالمة». المفاتيح: 1 تأكيد · 9 لغة · 0 موظف.', en: 'Pick a caller, then press "Start the call". Keys: 1 confirm · 9 language · 0 agent.' },
  care: { ar: 'خدمة العملاء', en: 'Customer care' },
  incoming: { ar: 'جارٍ الاتصال…', en: 'Calling…' },
  hayyak: { ar: 'حيّاك', en: 'HAYYAK' },
  caller: { ar: 'المتصل', en: 'Caller' },
  outcome: { ar: 'النتيجة', en: 'Outcome' },
  toAgent: { ar: 'افتح مكتب الموظف', en: 'Open the agent desk' },
  src: { ar: 'مصدر البيانات', en: 'Data source' },
  srcMock: { ar: 'مشغّل محاكى داخل المتصفح', en: 'In-browser simulated operator' },
  srcApi: { ar: 'خادم حيّاك · مشغّل محاكى', en: 'HAYYAK server · simulated operator' },
  press: { ar: 'اضغط', en: 'Press' },
  pressed: { ar: 'ضغط المتصل', en: 'Caller pressed' },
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

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']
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
    lastPrompt: [], tried: [], outcome: null, started: 0, expect: [], session: `call-${sc.id}-${Date.now()}`, caseId: null, seenAgent: 0, seenSms: 0, humanLine: 0,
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
  const skipKey = useRef(false) // a spoken yes/no drives the keypad logic without showing a key press
  const cur = c.current

  useEffect(() => {
    document.documentElement.lang = ui
    document.documentElement.dir = ui === 'ar' ? 'rtl' : 'ltr'
    document.title = ui === 'ar' ? 'حيّاك · محاكاة مكالمة' : 'HAYYAK · Call simulation'
  }, [ui])
  useEffect(() => { convRef.current?.scrollTo({ top: convRef.current.scrollHeight, behavior: 'smooth' }) }, [cur.turns.length])

  // ---------- small helpers that mutate the current call and re-render ----------
  const live = (id: number) => c.current.id === id && c.current.phase !== 'ended'
  const set = (patch: Partial<Call>) => { Object.assign(c.current, patch); render() }
  let tid = cur.turns.length
  const push = (t: Omit<Turn, 'id'>) => { if (t.key && skipKey.current) return; c.current.turns = [...c.current.turns, { ...t, id: ++tid + Math.random() }]; render() }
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
    const phase = c.current.phase
    if (phase === 'human') return callerToAgent(heard.text, 'mic')
    if (phase === 'listen') return callerSpeaks(heard.text)
    if (phase === 'keypad') return callerSpeaks(heard.text)
    const yn = yesNo(heard.text)
    push({ who: 'caller', text: heard.text, lang: detectCallLang(heard.text) ?? call.lang, src: SRC.mic })
    if (yn) { skipKey.current = true; try { press(yn === 'yes' ? '1' : '2') } finally { skipKey.current = false } }
    else note('لم يتضح إن كان «نعم» أو «لا»: اضغط 1 أو 2', 'Not clear if that was yes or no: press 1 or 2')
  }

  /** The caller's saved language (press 9) survives between calls; the presenter can clear it for a fresh demo */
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
    if (sc.setup === 'balance_zero') {
      // Scenario setup, the same as the presenter's "balance hits zero" event in the operator simulator
      try { await api.demoEvent(sc.msisdn, 'balance_zero') } catch { /* offline: the fallback line already has 0 */ }
    }
    await sleep(1500)
    if (!live(id)) return
    set({ phase: 'lookup' })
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
    set({ line, outageSeen, likely, greetMs, phase: 'listen', expect: ['9', '0'] })
    if (lineR.err) note('تعذّر الوصول للخادم: تُستخدم بيانات بديلة محلية للعرض', 'Server unreachable: using local fallback data for the demo')

    // Greeting in the caller's language, with the likely reason
    const g: PromptKey = likely === 'internet' ? 'greet_outage' : likely === 'balance' ? 'greet_balance' : likely === 'sim' ? 'greet_sim' : 'greet_open'
    say([{ key: g }, { key: 'greet_tail' }])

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
        sc.id === 'zero_balance' ? { ar: '1 أمس (البطاقة رُفضت)', en: '1 yesterday (card declined)' } : { ar: 'لا يوجد', en: 'None' },
        sc.id === 'zero_balance' ? 'warn' : 'ok', 2200],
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
    set({ phase: 'thinking', expect: [] })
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
      c.current.tried = [...c.current.tried, n === 1 ? 'طلب إعادة الجملة مرة واحدة' : 'لم يتضح الطلب مرة ثانية؛ عُرضت لوحة الأرقام']
      set({ unclear: n })
      if (n < 2) { say([{ key: 'reprompt' }]); set({ phase: 'listen', expect: ['9', '0'] }) } else { say([{ key: 'keypad' }]); set({ phase: 'keypad', expect: ['1', '2', '3', '0'] }) }
      return
    }
    set({ understood })
    say([{ key: understood === 'internet' ? 'confirm_internet' : understood === 'balance' ? 'confirm_balance' : 'confirm_sim' }])
    set({ phase: 'confirm', expect: ['1', '9', '0'] })
  }

  async function resolve(intent: Intent) {
    const call = c.current
    const id = call.id
    const line = call.line!
    set({ understood: intent, phase: 'acting', expect: [] })
    await sleep(500)
    if (!live(id)) return
    if (intent === 'internet') {
      if (call.outageSeen) {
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
        if (ds.data_session === 'down') {
          say([{ key: 'rereg_offer' }])
          note('إجراء مصرّح: إعادة تسجيل الخط في الشبكة. لن يُنفّذ إلا بـ«نعم» صريحة من المتصل', 'Authorized action: network re-registration. It runs only on the caller\'s explicit yes')
          return set({ phase: 'consent', expect: ['1', '2', '0'] })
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
      note(`طلب شحن ${OFFER_SAR} ريال مُعلّق بانتظار موافقة المتصل · ${offer.offer_id}`, `Top-up request ${OFFER_SAR} SAR pending the caller's yes · ${offer.offer_id}`)
      say([{ key: 'balance_offer', vars: { bal: line.balance_sar, amt: OFFER_SAR } }])
      return set({ phase: 'consent', expect: ['1', '2', '0'] })
    }
    // SIM
    if (line.status === 'not_activated') {
      say([{ key: 'sim_answer' }])
      return set({ phase: 'consent', expect: ['1', '2', '0'] })
    }
    if (line.status === 'suspended') { // suspensions are the operator's call: a person decides
      return handoff('line suspended')
    }
    say([{ key: 'sim_ok' }])
    return finish({ kind: 'resolved', ar: 'حُلّت دون موظف', en: 'Resolved without an agent' })
  }

  async function consent(yes: boolean) {
    const call = c.current
    const id = call.id
    set({ phase: 'acting', expect: [] })
    push({ who: 'caller', text: '', key: yes ? '1' : '2' })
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
        note(`نفّذ المشغّل الشحن بموافقة المتصل · POST /operator/topup-offers/${call.offer.offer_id}/confirm`, `Operator ran the top-up on the caller's yes · POST /operator/topup-offers/${call.offer.offer_id}/confirm`)
        // Verify: read the line again from the operator, never assume
        const again = await api.getLine(call.sc.msisdn).catch(() => done.line)
        if (!live(id)) return
        set({ line: again })
        row('l2', { id: 'balance', label: L2_LABEL.balance, value: { ar: `${again.balance_sar} ريال`, en: `${again.balance_sar} SAR` }, state: 'ok', src: SRC.line })
        row('l2', { id: 'data', label: L2_LABEL.data, value: { ar: `${gb(again.data_mb_left)} جيجابايت`, en: `${gb(again.data_mb_left)} GB` }, state: again.data_mb_left > 0 ? 'ok' : 'warn', src: SRC.line })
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
        note('نُفّذت إعادة التسجيل بموافقة المتصل · POST /netsim/lines/…/reregister (محاكاة)', 'Re-registration done on the caller\'s yes · POST /netsim/lines/…/reregister (simulated)')
        say([{ key: 'rereg_check' }])
        await sleep(1500)
        if (!live(id)) return
        // Verify: read the data session again, never assume the action worked
        const t0 = performance.now()
        const after = await cases.dataSession(call.sc.msisdn)
        if (!live(id)) return
        const up = after.data_session === 'up'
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
    say([{ key: 'sim_done' }])
    c.current.tried.push('أرسل خطوات التسجيل برسالة نصية')
    return finish({ kind: 'resolved', ar: 'حُلّت دون موظف: إرشاد بالخطوات', en: 'Resolved without an agent: guided with the steps' },
      { ar: `تحقق من المشغّل: الخط ما زال ${STATUS_TEXT[again.status]?.ar ?? again.status}؛ يكتمل بعد التسجيل لدى الفرع`, en: `Verified with the operator: line still ${STATUS_TEXT[again.status]?.en ?? again.status}; it completes after registration at the outlet` })
  }

  async function finish(o: Outcome, verify?: Outcome['verify']) {
    const id = c.current.id
    await sleep(900)
    if (!live(id)) return
    say([{ key: 'bye' }], false)
    set({ phase: 'ended', outcome: { ...o, verify }, expect: [] })
  }

  function handoff(reason: string) {
    const call = c.current
    if (call.phase === 'ended') return
    say([{ key: 'handoff' }], false)
    const line = call.line
    const words = call.turns.filter((t) => t.who === 'caller' && t.text).map((t) => ({ text: t.text, ar: t.ar ?? '', lang: t.lang ?? call.lang }))
    const langAr = LANG_NAME[call.lang].ar
    const reasonAr = call.understood ? REASON[call.understood].ar : call.likely ? `${REASON[call.likely].ar} (متوقّع من بطاقة المتصل)` : 'غير واضح'
    const outageAr = call.outageSeen === null ? 'تم تخطّي فحص الأعطال (مصدر بطيء)' : call.outageSeen ? `عطل في منطقته: ${call.sc.outage?.area.ar}` : 'لا عطل في خليته'
    const queue = call.understood === 'internet' ? ['الدعم الفني', 'Technical support'] : call.understood === 'balance' ? ['الفوترة والرصيد', 'Billing and balance'] : call.understood === 'sim' ? ['تفعيل الشرائح', 'SIM activation'] : ['الدعم العام', 'General support']
    const tried = [...call.tried, reason === 'caller pressed 0' ? 'طلب المتصل موظفًا بالضغط على 0' : `تحويل: ${reason}`]
    const next = reason === 'unresolved after verify'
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
      escalationAr: reason === 'caller pressed 0' ? 'طلب المتصل موظفًا' : reason === 'unresolved after verify' ? 'لم تُحل المشكلة بعد الإجراء والتحقق' : `تحويل: ${reason}`,
      history: call.turns.filter((t) => t.who !== 'system' && (t.text || t.key)).map((t) => ({ who: t.who === 'caller' ? 'caller' : 'hayyak', text: t.text || `ضغط ${t.key}`, ar: t.ar ?? (t.lang === 'ar' ? t.text : ''), lang: t.lang ?? call.lang })),
      diagnostics: [...call.l2, ...call.l3].filter((r) => r.value).map((r) => ({ ar: `${r.label.ar}: ${r.value!.ar}`, state: r.state })),
    }
    saveHandoff(rec)
    note(`حُوّل إلى طابور «${queue[0]}» مع الملخص العربي وكلمات المتصل وحالة الخط · ${rec.id}`, `Transferred to the "${queue[1]}" queue with the Arabic summary, the caller's words and the line status · ${rec.id}`)
    openSession(rec.id, call.lang)
    note('بانتظار موظف… المكالمة لا تُقطع، وسيُترجم الحديث بينكما بالتناوب', 'Waiting for an agent… the call stays open; the conversation will be translated turn by turn')
    set({ phase: 'human', caseId: rec.id, seenAgent: 0, seenSms: 0, humanLine: 0, expect: [], outcome: { kind: 'handoff', ar: `حُوّل لموظف · طابور ${queue[0]}`, en: `Handed to an agent · ${queue[1]} queue`, verify: { ar: T.noRepeat.ar, en: T.noRepeat.en } } })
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
    if (s.state === 'connected' && prev?.state !== 'connected') note('الموظف استلم المكالمة', 'An agent accepted the call')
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
      set({ phase: 'ended', expect: [] })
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
    // The agent's detector (04-Agent) has no Hindi yet: Devanagari script is unambiguous, so it wins locally
    const local = detectCallLang(text)
    const viaAgent = local !== 'hi' && isCallLang(agentLang)
    const heard = viaAgent ? agentLang : local
    if (!heard || heard === call.lang) return
    const from = call.lang
    try { localStorage.setItem(LANG_KEY(call.sc.msisdn), heard) } catch { /* ignore */ }
    set({ lang: heard })
    row('l1', { id: 'lang', label: { ar: 'اللغة (اكتُشفت من كلام المتصل، محفوظة)', en: 'Language (detected from the caller, saved)' }, value: { ar: `${LANG_NAME[heard].ar} · ${heard}`, en: `${LANG_NAME[heard].en} · ${heard}` }, state: 'ok', src: viaAgent ? { ar: 'كشف اللغة · الوكيل', en: 'language detection · agent' } : { ar: 'كشف اللغة · محلي', en: 'language detection · local' } })
    note(`اكتُشفت لغة المتصل: ${LANG_NAME[heard].ar} (الملف توقّع ${LANG_NAME[from].ar}) ← تحوّلت المكالمة تلقائيًا`,
      `Caller's language detected: ${LANG_NAME[heard].en} (profile guessed ${LANG_NAME[from].en}) → call switched automatically`)
    c.current.tried.push(`تحوّلت اللغة تلقائيًا من ${LANG_NAME[from].ar} إلى ${LANG_NAME[heard].ar}`)
  }

  function switchLang() {
    const call = c.current
    const order: CallLang[] = [...new Set<CallLang>([call.sc.lang, 'ar', 'en'])]
    const next = order[(order.indexOf(call.lang) + 1) % order.length]
    try { localStorage.setItem(LANG_KEY(call.sc.msisdn), next) } catch { /* ignore */ }
    set({ lang: next })
    row('l1', { id: 'lang', label: { ar: 'اللغة (اختيار المتصل، محفوظ)', en: 'Language (caller choice, saved)' }, value: { ar: `${LANG_NAME[next].ar} · ${next}`, en: `${LANG_NAME[next].en} · ${next}` }, state: 'ok', src: { ar: 'اختيار المتصل', en: 'caller choice' } })
    const last = call.lastPrompt
    say([{ key: 'lang_switched' }], false)
    if (last.length) say(last)
  }

  function press(k: string) {
    const call = c.current
    if (call.phase === 'idle' || call.phase === 'ended' || call.phase === 'ringing' || call.phase === 'human') return
    if (k === '0') { push({ who: 'caller', text: '', key: '0' }); return handoff('caller pressed 0') }
    if (k === '9' && ['listen', 'confirm', 'consent', 'keypad'].includes(call.phase)) { push({ who: 'caller', text: '', key: '9' }); return switchLang() }
    if (call.phase === 'confirm' && k === '1' && call.understood) { push({ who: 'caller', text: '', key: '1' }); void resolve(call.understood); return }
    if (call.phase === 'confirm' && k === '2') { push({ who: 'caller', text: '', key: '2' }); say([{ key: 'reprompt' }]); set({ phase: 'listen', understood: null, expect: ['9', '0'] }); return }
    if (call.phase === 'consent' && (k === '1' || k === '2')) { void consent(k === '1'); return }
    if (call.phase === 'keypad' && ['1', '2', '3'].includes(k)) {
      push({ who: 'caller', text: '', key: k })
      c.current.tried.push(`اختار من لوحة الأرقام: ${k}`)
      void resolve(k === '1' ? 'balance' : k === '2' ? 'internet' : 'sim')
    }
  }

  // Physical keyboard works too: 0–9
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { const el = e.target instanceof HTMLElement ? e.target : null
      if (/^[0-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !el?.closest('input,textarea,select')) press(e.key) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function hangUp() {
    liveMic.current?.stop(); liveMic.current = null; liveCap.current = ''
    silence()
    const cid = c.current.caseId
    const s = cid ? loadSession(cid) : null
    if (s && s.state !== 'ended') { const n = addTurn(s, { from: 'system', text: 'أنهى المتصل المكالمة', lang: 'ar' }); live2.current = n; live2.current = endSession(n, 'caller_hung_up') }
    set({ phase: 'ended', expect: [], outcome: c.current.outcome ?? { kind: 'resolved', ar: 'أنهى المتصل المكالمة', en: 'Caller hung up' } }) }

  // ---------- view ----------
  const sc = cur.sc
  const active = !['idle', 'ended'].includes(cur.phase)
  const callerDir = (l?: CallLang) => (l && RTL_LANGS.includes(l) ? 'rtl' : 'ltr')

  return (
    <div className="cs" dir={ui === 'ar' ? 'rtl' : 'ltr'} lang={ui}>
      <header className="cs-head">
        <a className="cs-brand" href="#/" aria-label="HAYYAK">
          <Waves className="cs-waves" />
          <span className="cs-word">حيّاك</span>
        </a>
        <div className="cs-head-title">
          <h1>{tx(T.title, ui)}</h1>
          <span className="cs-sim" role="note">{tx(T.label, ui)} <span className="cs-sim-2" lang={ui === 'ar' ? 'en' : 'ar'}>· {ui === 'ar' ? T.label.en : T.label.ar}</span></span>
        </div>
        <div className="cs-head-tools">
          <span className="cs-src">{tx(T.src, ui)}: {tx(USE_MOCK ? T.srcMock : T.srcApi, ui)}</span>
          {ttsSupported() && <button type="button" className="cs-lang" aria-pressed={voiceOn.current} onClick={toggleVoice} title={pickVoice(cur.lang)?.name ?? ''}>{voiceOn.current ? '🔊' : '🔇'} {tx(voiceOn.current ? { ar: 'الصوت يعمل', en: 'Voice on' } : { ar: 'الصوت متوقف', en: 'Voice off' }, ui)}</button>}
          <button type="button" className="cs-lang" onClick={() => setOpsLang(ui === 'ar' ? 'en' : 'ar')}>{ui === 'ar' ? 'English' : 'العربية'}</button>
        </div>
      </header>

      <nav className="cs-pick" aria-label={tx(T.pick, ui)}>
        <span className="cs-pick-label">{tx(T.pick, ui)}</span>
        <div className="cs-pick-row">
          {SCENARIOS.map((s, i) => (
            <button key={s.id} type="button" className={`cs-chip${s.id === sc.id ? ' is-on' : ''}`} aria-pressed={s.id === sc.id} disabled={active} onClick={() => pickScenario(s.id)}>
              <b>{i + 1}. {tx(s.title, ui)}</b>
              <small>{LANG_NAME[s.lang][ui]} · {tx(s.hint, ui)}</small>
            </button>
          ))}
        </div>
        {cur.phase === 'idle' && cur.lang !== sc.lang && (
          <p className="cs-saved">
            {tx({ ar: 'لغة محفوظة من مكالمة سابقة', en: 'Language saved from an earlier call' }, ui)}: <b>{LANG_NAME[cur.lang][ui]}</b>
            <button type="button" onClick={forgetLang}>{tx({ ar: 'إعادة لغة الشريحة', en: 'Reset to SIM language' }, ui)}</button>
          </p>
        )}
      </nav>

      <main className="cs-grid" dir="ltr">
        {/* Phone: the caller's side */}
        <section className="cs-phone-wrap" aria-label="Caller phone">
          <div className={`cs-phone ph-${cur.phase}`} dir={ui === 'ar' ? 'rtl' : 'ltr'}>
            <div className="cs-phone-notch" />
            <div className="cs-phone-sim">{tx(T.label, ui)}</div>
            <div className="cs-phone-top">
              <div className={`cs-avatar${cur.phase === 'ringing' ? ' is-ringing' : ''}`}><Waves className="cs-waves" /></div>
              <div className="cs-callee">{tx(T.care, ui)}</div>
              <div className="cs-callstate">
                {cur.phase === 'idle' ? '—' : cur.phase === 'ringing' ? tx(T.incoming, ui) : cur.phase === 'ended' ? (cur.outcome?.kind === 'handoff' ? tx(T.toAgent, ui) : '✓') : <Clock since={cur.started} />}
              </div>
            </div>
            <div className="cs-keypad" role="group" aria-label="Keypad" dir="ltr">
              {KEYS.map((k) => {
                const live = active && (k === '0' || k === '9' || cur.expect.includes(k))
                return (
                  <button key={k} type="button" className={`cs-key${cur.expect.includes(k) && k !== '9' && k !== '0' ? ' is-hint' : ''}${k === '0' ? ' is-zero' : ''}`} disabled={!live} onClick={() => press(k)}>
                    <span>{k}</span>
                    <small>{k === '1' ? tx({ ar: 'تأكيد', en: 'yes' }, ui) : k === '9' ? tx({ ar: 'لغة', en: 'lang' }, ui) : k === '0' ? tx({ ar: 'موظف', en: 'agent' }, ui) : k === '2' ? tx({ ar: 'لا', en: 'no' }, ui) : ' '}</small>
                  </button>
                )
              })}
            </div>
            <div className="cs-phone-actions">
              {cur.phase === 'idle' && <button type="button" className="cs-btn cs-btn-go" onClick={() => void start()}>{tx(T.start, ui)}</button>}
              {active && <button type="button" className="cs-btn cs-btn-end" onClick={hangUp}>{tx(T.hang, ui)}</button>}
              {cur.phase === 'ended' && <button type="button" className="cs-btn cs-btn-go" onClick={() => pickScenario(sc.id)}>{tx(T.restart, ui)}</button>}
            </div>
          </div>
        </section>

        {/* Conversation as subtitles */}
        <section className="cs-conv" aria-label={tx(T.conv, ui)} dir={ui === 'ar' ? 'rtl' : 'ltr'}>
          <div className="cs-panel-head">
            <h2>{tx(T.conv, ui)}</h2>
            <span className="cs-lang-now">{LANG_NAME[cur.lang].native}{cur.lang !== 'ar' && ' + العربية'}</span>
          </div>
          <div className="cs-turns" ref={convRef} aria-live="polite">
            {cur.turns.length === 0 && <p className="cs-empty">{tx(T.idleHint, ui)}</p>}
            {cur.turns.map((t) => t.who === 'system' ? (
              <div key={t.id} className="cs-turn is-system">{ui === 'ar' ? t.ar : t.en}</div>
            ) : t.key ? (
              <div key={t.id} className="cs-turn is-key"><span>{tx(T.pressed, ui)}</span> <kbd>{t.key}</kbd></div>
            ) : (
              <div key={t.id} className={`cs-turn is-${t.who}`}>
                <div className="cs-who">{t.who === 'hayyak' ? tx(T.hayyak, ui) : t.who === 'agent' ? tx({ ar: 'الموظف', en: 'Agent' }, ui) : tx(T.caller, ui)}{t.lang && <em> · {LANG_NAME[t.lang][ui]}</em>}{t.src && <i>{tx(t.src, ui)}</i>}</div>
                <p className="cs-say" dir={callerDir(t.lang)} lang={t.lang}>{t.text}</p>
                {t.ar && <p className="cs-ar" dir="rtl" lang="ar">{t.ar}</p>}
                {t.who === 'caller' && ui === 'en' && t.en && <p className="cs-gloss">{t.en}</p>}
              </div>
            ))}
            {cur.phase === 'thinking' && <div className="cs-turn is-system cs-dots" aria-label="…"><span /><span /><span /></div>}
          </div>
          <div className="cs-conv-foot">
            {cur.phase === 'listen' && (
              <button type="button" className="cs-btn cs-btn-speak" onClick={() => void callerSpeaks()}>
                🎙 {tx(T.speak, ui)}: <span dir={callerDir(sc.says[Math.min(cur.unclear, sc.says.length - 1)].lang ?? sc.lang)}>«{sc.says[Math.min(cur.unclear, sc.says.length - 1)].text}»</span>
              </button>
            )}
            {cur.phase === 'human' && (
              live2.current?.state === 'connected'
                ? <button type="button" className="cs-btn cs-btn-speak" onClick={() => void callerToAgent(CALLER_HUMAN_LINES[cur.humanLine][cur.lang], 'script')}>
                    🎙 {tx(T.speak, ui)}: <span dir={callerDir(cur.lang)}>«{CALLER_HUMAN_LINES[cur.humanLine][cur.lang]}»</span>
                  </button>
                : <p className="cs-hint">{tx({ ar: 'بانتظار موظف… افتح مكتب الموظف في نافذة أخرى', en: 'Waiting for an agent… open the agent desk in another window' }, ui)} <a href="#/agent" target="_blank" rel="noreferrer">#/agent</a></p>
            )}
            {sttSupported() && cur.phase === 'human' && live2.current?.state === 'connected' && (
              <button type="button" className={`cs-btn cs-btn-speak cs-btn-live${liveMic.current ? ' is-on' : ''}`} onClick={toggleLiveMic}>
                {liveMic.current ? tx({ ar: '⏹ إيقاف الترجمة الفورية', en: '⏹ Stop live translation' }, ui) : `🔴 ${tx({ ar: 'ترجمة فورية مستمرة', en: 'Live translation (hands-free)' }, ui)} · ${LANG_NAME[cur.lang].native}`}
              </button>
            )}
            {liveMic.current && <p className="cs-live-cap" dir={callerDir(cur.lang)} lang={cur.lang}>{liveCap.current || tx({ ar: 'أستمع…', en: 'Listening…' }, ui)}</p>}
            {sttSupported() && !liveMic.current && ['listen', 'confirm', 'consent', 'keypad', 'human'].includes(cur.phase) && (cur.phase !== 'human' || live2.current?.state === 'connected') && (
              <button type="button" className={`cs-btn cs-btn-speak cs-btn-mic${listening.current ? ' is-on' : ''}`} onClick={() => void micTurn()}>
                {listening.current ? tx({ ar: '⏹ أستمع… اضغط للإيقاف', en: '⏹ Listening… tap to stop' }, ui) : `🎤 ${tx({ ar: 'تكلّم بالمايك', en: 'Speak into the mic' }, ui)} · ${LANG_NAME[cur.lang].native}`}
              </button>
            )}
            {['confirm', 'consent', 'keypad'].includes(cur.phase) && (
              <p className="cs-hint">{tx(T.press, ui)} {cur.expect.filter((k) => k !== '9').map((k) => <kbd key={k}>{k}</kbd>)}</p>
            )}
            <p className="cs-unreviewed">{tx(T.unreviewed, ui)}</p>
          </div>
        </section>

        {/* Caller card */}
        <section className="cs-card" aria-label={tx(T.card, ui)} dir={ui === 'ar' ? 'rtl' : 'ltr'}>
          <div className="cs-panel-head">
            <h2>{tx(T.card, ui)}</h2>
            <span className="cs-num" dir="ltr">{maskMsisdn(sc.msisdn)}</span>
          </div>
          {cur.likely !== undefined && cur.greetMs !== null && (
            <div className={`cs-likely${cur.likely ? '' : ' is-none'}`}>
              <span>{tx(T.likely, ui)}</span>
              <b>{cur.likely ? tx(REASON[cur.likely], ui) : tx({ ar: 'لا سبب واضح', en: 'No clear reason' }, ui)}</b>
              <small>{tx(T.greetAt, ui)} <span dir="ltr">{cur.greetMs} ms</span> · {tx(T.limit, ui)}</small>
            </div>
          )}
          <Layer title={tx(T.l1, ui)} rows={cur.l1} ui={ui} />
          <Layer title={tx(T.l2, ui)} rows={cur.l2} ui={ui} />
          <Layer title={tx(T.l3, ui)} rows={cur.l3} ui={ui} />
          {cur.outcome && (
            <div className={`cs-outcome is-${cur.outcome.kind}`}>
              <span>{tx(T.outcome, ui)}</span>
              <b>{tx(cur.outcome, ui)}</b>
              {cur.outcome.verify && <small>{tx(cur.outcome.verify, ui)}</small>}
              {cur.outcome.kind === 'handoff' && <a className="cs-btn cs-btn-go" href="#/agent">{tx(T.toAgent, ui)} →</a>}
            </div>
          )}
          <p className="cs-privacy">{tx({ ar: 'حيّاك لا يستلم الجواز ولا الجنسية: رمز اللغة وحالة الخط والمشكلة فقط.', en: 'HAYYAK never receives passports or nationality: only a language code, the line status and the problem.' }, ui)}</p>
        </section>
      </main>
    </div>
  )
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
