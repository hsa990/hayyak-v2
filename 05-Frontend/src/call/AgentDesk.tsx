// #/agent: the human agent's workspace (level 2). Arabic RTL (the agent's language), English option.
// Three areas: the queue of transfers · the live call with original + translated transcript · context and copilot.
// The live call is turn-based: the caller speaks (their language) → Arabic text + Arabic voice for the agent;
// the agent answers in Arabic (mic, typing or a quick reply) → translated to the caller's language and spoken there.
// Browser-only: the "call" is a link between two browser windows (live.ts), not SIP telephony. Data is simulated.
import { useEffect, useReducer, useRef, useState } from 'react'
import { API_URL, api, sessionHeaders } from '../shared/api'
import type { OperatorLine } from '../shared/types'
import { Waves } from '../site/Art'
import { useOpsLang, type OpsLang } from '../ops/opsLang'
import { LANG_NAME, RTL_LANGS, type CallLang } from './callScript'
import { readHandoff, readHandoffs, type HandoffRecord } from './handoff'
import { addTurn, endSession, loadSession, onSession, openSession, setCaption, setState, type LiveSession, type LiveTurn } from './live'
import { DEPARTMENTS, NEXT_STATUS, PRIORITY_AR, STATUS_AR, cases, type Priority, type Ticket, type TicketInput } from './casesApi'
import { AGENT_QUICK, SOURCE_LABEL, browserPairState, browserTranslatorPresent, translate, warmUp } from './translate'
import { lastListenError, listen, listenLive, speak, stopListening, stopSpeaking, sttSupported, ttsSupported, type LiveListen } from './voice'
import AppShell, { Chip } from '../ivr/AppShell'
import { Icon } from '../ivr/Shell'
import { I } from '../ivr/icons'
import { DEMO_ONLY, PROVIDERS } from '../ivr/providers'
import './as.css'

/** Arabic hour count with the right noun form: ساعة واحدة · ساعتين · 4 ساعات · 24 ساعة */
const hoursAr = (n: number) => (n === 1 ? 'ساعة واحدة' : n === 2 ? 'ساعتين' : n >= 3 && n <= 10 ? `${n} ساعات` : `${n} ساعة`)

const T = {
  title: { ar: 'مساحة الموظف · مكالمة محوّلة من حيّاك', en: 'Agent workspace · call transferred by HAYYAK' },
  label: { ar: 'صوت وترجمة بالتناوب داخل الموقع · ليس اتصالًا هاتفيًا (SIP) · بيانات محاكاة', en: 'Voice and turn-based translation in the website · not SIP telephony · simulated data' },
  none: { ar: 'لا تحويلات بعد', en: 'No transfers yet' },
  noneHint: { ar: 'شغّل مكالمة في محاكاة المكالمة: «الهندية» أو «الإندونيسية» تصل لموظف، أو قل «أبي أكلم موظف».', en: 'Run a call in the call simulation: the Hindi or Indonesian call reaches an agent, or say "I want to talk to a person".' },
  toCall: { ar: 'افتح محاكاة المكالمة', en: 'Open the call simulation' },
  queue: { ar: 'طابور التحويلات', en: 'Transfer queue' },
  incoming: { ar: 'تحويل وارد من حيّاك', en: 'Incoming transfer from HAYYAK' },
  accept: { ar: 'استلام المكالمة', en: 'Accept the call' },
  connected: { ar: 'متصل بالعميل', en: 'Connected to the caller' },
  ended: { ar: 'انتهت المكالمة', en: 'Call ended' },
  conv: { ar: 'المحادثة الحية', en: 'Live conversation' },
  original: { ar: 'الأصل', en: 'Original' },
  caller: { ar: 'العميل', en: 'Caller' },
  agent: { ar: 'أنت', en: 'You' },
  type: { ar: 'اكتب ردك بالعربية…', en: 'Type your reply in Arabic…' },
  send: { ar: 'ترجم وأرسل', en: 'Translate & send' },
  mic: { ar: 'تكلّم بالعربية', en: 'Speak (Arabic)' },
  listening: { ar: 'أستمع… اضغط للإيقاف', en: 'Listening… tap to stop' },
  quick: { ar: 'ردود جاهزة (مترجمة مسبقًا)', en: 'Quick replies (pre-translated)' },
  trStatus: { ar: 'الترجمة', en: 'Translation' },
  hearAr: { ar: 'اسمع كلام العميل بالعربية', en: 'Hear the caller in Arabic' },
  summary: { ar: 'ملخص حيّاك', en: "HAYYAK's summary" },
  summaryNote: { ar: 'مُعدّ آليًا من المكالمة · راجعه قبل أي إجراء', en: 'Generated from the call · check before acting' },
  words: { ar: 'كلمات العميل الأصلية', en: "The caller's original words" },
  history: { ar: 'المحادثة مع حيّاك قبل التحويل', en: 'Conversation with HAYYAK before the transfer' },
  diag: { ar: 'فحوص أُنجزت', en: 'Diagnostics done' },
  tried: { ar: 'ما جرّبه حيّاك', en: 'What HAYYAK already tried' },
  why: { ar: 'سبب التحويل', en: 'Escalation reason' },
  next: { ar: 'الخطوة المقترحة', en: 'Suggested next step' },
  copilot: { ar: 'مساعد الموظف (Copilot)', en: 'Agent copilot' },
  copilotNote: { ar: 'اقتراحات فقط: القرار لك، وأي إجراء على الخط يحتاج صلاحية وموافقة العميل.', en: 'Suggestions only: you decide; any action on the line needs permission and the caller\'s consent.' },
  line: { ar: 'حالة الخط', en: 'Line status' },
  atTransfer: { ar: 'عند التحويل', en: 'At transfer' },
  now: { ar: 'الآن (من المشغّل)', en: 'Now (operator)' },
  runDiag: { ar: 'تشغيل فحص الخط', en: 'Run line diagnostic' },
  askAuth: { ar: 'طلب موافقة العميل', en: 'Request consent' },
  resolve: { ar: 'تحقق ثم أغلق: حُلّت', en: 'Verify, then resolve' },
  ticket: { ar: 'إنشاء تذكرة', en: 'Create ticket' },
  specialist: { ar: 'تحويل لمختص / مترجم', en: 'Transfer to specialist / interpreter' },
  lang: { ar: 'لغة العميل', en: "Caller's language" },
  langHow: { profile: { ar: 'من الملف', en: 'from profile' }, detected: { ar: 'اكتُشفت من كلامه', en: 'detected from speech' }, caller_choice: { ar: 'اختارها العميل', en: 'chosen by caller' } },
  privacy: { ar: 'لا جواز ولا جنسية ولا بصمة: رمز اللغة وحالة الخط والمشكلة فقط.', en: 'No passport, nationality or biometrics: only a language code, the line status and the problem.' },
  sec: { ar: 'ث', en: 's' },
}
const tx = (o: { ar: string; en: string }, l: OpsLang) => o[l]
const STATUS: Record<string, { ar: string; en: string; tone: 'ok' | 'warn' | 'bad' }> = {
  active: { ar: 'نشط', en: 'Active', tone: 'ok' },
  low_balance: { ar: 'رصيد منخفض', en: 'Low balance', tone: 'warn' },
  not_activated: { ar: 'غير مفعّل', en: 'Not activated', tone: 'warn' },
  suspended: { ar: 'موقوف', en: 'Suspended', tone: 'bad' },
}
const gb = (mb: number | null | undefined) => (mb == null ? '—' : (mb / 1024).toFixed(1))
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
const dirOf = (l: CallLang) => (RTL_LANGS.includes(l) ? 'rtl' : 'ltr')

interface Tip { ar: string; en: string; done?: boolean }

/** Everything the hand-off already knows, sent to the server so the ticket starts complete ("never start over") */
function ticketInput(rec: HandoffRecord, line: OperatorLine | undefined): TicketInput {
  return {
    case_ref: rec.id,
    msisdn: rec.msisdnRaw,
    language: rec.language,
    intent: rec.intent ?? null,
    outage: rec.outageAr.startsWith('عطل'),
    original_issue: rec.words.map((w) => w.text).join(' / '),
    summary_ar: rec.summaryAr,
    history: rec.history ?? [],
    diagnostics: rec.diagnostics ?? [],
    actions_tried: rec.triedAr,
    tool_results: line ? [{ tool: 'GET /operator/lines', status: line.status, balance_sar: line.balance_sar, data_mb_left: line.data_mb_left }] : [],
    unresolved_reason_ar: rec.escalationAr ?? rec.reasonAr,
    next_steps_ar: rec.nextAr,
  }
}
type TicketEdits = { priority: Priority; department: string; summary_ar: string; next_steps_ar: string; unresolved_reason_ar: string }

/** Copilot: rule-based suggestions from what HAYYAK already knows (no model, works offline) */
function copilotTips(rec: HandoffRecord, line: OperatorLine | undefined): Tip[] {
  const d = (rec.diagnostics ?? []).map((x) => x.ar).join(' ')
  const tips: Tip[] = []
  tips.push({ ar: 'لا تسأل العميل عن مشكلته من جديد: الملخص وكلماته الأصلية أمامك.', en: "Don't ask the caller to repeat: the summary and their own words are on screen." })
  if (rec.intent === 'internet' || /إنترنت|البيانات/.test(rec.reasonAr)) {
    tips.push({ ar: 'الرصيد والتفعيل والإعدادات فُحصت سلفًا؛ لا تعد فحصها.', en: 'Balance, activation and settings are already checked; skip them.', done: /الرصيد|التفعيل/.test(d) })
    if (rec.outageAr.startsWith('عطل')) tips.push({ ar: 'يوجد عطل في منطقته: أعطه موعد الإصلاح ولا تعرض أي شراء.', en: 'There is an outage near them: give the fix time, offer nothing for sale.' })
    else if (rec.triedAr.some((t) => t.startsWith('أُعيد تسجيل الخط'))) tips.push({ ar: 'حيّاك أعاد تسجيل الخط بموافقة العميل ثم تحقق: ما زالت جلسة البيانات مقطوعة. لا تكرر الإجراء.', en: 'HAYYAK already re-registered the line on the caller\'s yes and verified: data session still down. Do not repeat it.', done: true })
    else tips.push({ ar: 'لا عطل في خليته: جرّب إعادة تسجيل الخط في الشبكة (إجراء مصرّح، بموافقة العميل) ثم تحقق.', en: 'No outage on the cell: try a network re-registration (authorized, with consent), then verify.' })
    tips.push({ ar: 'إن لم تُحل بعد التحقق: افتح تذكرة «تحقيق فني» بأولوية عالية، وستصله التحديثات بلغته.', en: 'If still unresolved after verifying: open a "technical investigation" ticket, high priority; updates go out in their language.' })
  } else if (rec.intent === 'balance') {
    tips.push({ ar: 'الشحن يحتاج «نعم» صريحة من العميل قبل التنفيذ، ثم أعد قراءة الرصيد.', en: 'A top-up needs an explicit "yes" first; re-read the balance after.' })
  } else if (rec.intent === 'sim') {
    tips.push({ ar: 'التسجيل والتحقق من الهوية لدى المشغّل فقط؛ أرشده لأقرب فرع.', en: 'Registration and ID checks stay with the operator; guide them to the nearest outlet.' })
  } else {
    tips.push({ ar: 'السبب غير واضح: اسأل سؤالًا واحدًا محددًا عن «الرسالة» التي ذكرها.', en: 'Reason unclear: ask one specific question about the "message" they mentioned.' })
  }
  if (line?.status === 'suspended') tips.push({ ar: 'الخط موقوف: القرار للمشغّل، لا تعِد بإعادة التشغيل.', en: 'Line suspended: the operator decides; promise nothing.' })
  return tips
}

export default function AgentDesk() {
  const ui = useOpsLang()
  const [rec, setRec] = useState<HandoffRecord | null>(readHandoff)
  const [queue, setQueue] = useState<HandoffRecord[]>(readHandoffs)
  const [live, setLive] = useState<LiveSession | null>(() => { const r = readHandoff(); return r ? loadSession(r.id) : null })
  const [lineNow, setLineNow] = useState<{ line?: OperatorLine; ms?: number; err?: boolean; busy?: boolean }>({})
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [hearAr, setHearAr] = useState(true)
  const [pair, setPair] = useState<string>('')
  const [srv, setSrv] = useState<{ engine: string | null; model: string | null } | null>(null)
  useEffect(() => { void sessionHeaders().then((headers) => fetch(`${API_URL}/live/translate/status`, { headers })).then((r) => (r.ok ? r.json() : null)).then(setSrv).catch(() => setSrv(null)) }, [])
  const [notes, setNotes] = useState<{ ar: string; en: string; tone?: 'ok' | 'warn' }[]>([])
  const listening = useRef<null | (() => void)>(null)
  const spoken = useRef(new Set<string>())
  const convRef = useRef<HTMLDivElement>(null)
  const liveMic = useRef<LiveListen | null>(null) // hands-free Arabic replies: each finished sentence is sent
  const [agentCap, setAgentCap] = useState('')
  const [, tick] = useReducer((x: number) => x + 1, 0)
  // Level 3: the ticket lives on the server (/cases); this is only the agent's view of it
  const [proposal, setProposal] = useState<Ticket | null>(null)
  // Bring the review form into view when it opens: it sits at the top of the side column.
  useEffect(() => { if (proposal) document.querySelector('[data-tour="ticket"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [proposal])
  const [edits, setEdits] = useState<TicketEdits | null>(null)
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [tkBusy, setTkBusy] = useState(false)
  const [tkErr, setTkErr] = useState('')
  // Real agent-side state for the guided trial (#/trial listens; nothing here is simulated for it)
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('hayyak:agent', { detail: {
      caseRef: rec?.id ?? null, accepted: !!live?.acceptedAt,
      agentTurns: live?.turns.filter((t) => t.from === 'agent').length ?? 0,
      reviewing: !!proposal, ticketId: ticket?.id ?? null, ticketStatus: ticket?.status ?? null,
    } }))
  })
  const provId = (() => { try { return localStorage.getItem('hayyak.provider') || 'stc' } catch { return 'stc' } })()

  useEffect(() => {
    document.documentElement.lang = ui
    document.documentElement.dir = ui === 'ar' ? 'rtl' : 'ltr'
    document.title = ui === 'ar' ? 'حيّاك · استوديو الموظف' : 'HAYYAK · Human Agent Studio'
  }, [ui])

  // New transfers (this tab or another) and live call updates
  useEffect(() => {
    const reload = () => { const r = readHandoff(); setRec(r); setQueue(readHandoffs()); setLive(r ? loadSession(r.id) : null); setLineNow({}); setNotes([]) }
    // Both keys: the queue list can arrive after the latest record (another tab or the shared room), and the queue must follow it
    const onStorage = (e: StorageEvent) => { if (e.key === 'hayyak.handoff.latest') reload(); else if (e.key === 'hayyak.handoff.list') setQueue(readHandoffs()) }
    window.addEventListener('hayyak:handoff', reload)
    window.addEventListener('storage', onStorage)
    const off = onSession((s) => setLive((cur) => (cur && s.caseId !== cur.caseId ? cur : s)))
    const t = window.setInterval(tick, 1000)
    return () => { window.removeEventListener('hayyak:handoff', reload); window.removeEventListener('storage', onStorage); off(); window.clearInterval(t) }
  }, [])

  // Speak the caller's translated words in Arabic for the agent (once per turn)
  useEffect(() => {
    if (!live) return
    for (const t of live.turns) {
      if (spoken.current.has(t.id)) continue
      spoken.current.add(t.id)
      if (t.from === 'caller' && hearAr && ttsSupported()) {
        const ar = t.lang === 'ar' ? t.text : t.tr && t.tr.source !== 'failed' ? t.tr.text : ''
        if (ar) { const lm = liveMic.current; lm?.pause(); void speak(ar, 'ar').then(() => lm?.resume()) }
      }
    }
    convRef.current?.scrollTo({ top: convRef.current.scrollHeight, behavior: 'smooth' })
  }, [live, hearAr])

  async function refresh() {
    if (!rec?.msisdnRaw) return
    setLineNow((l) => ({ ...l, busy: true }))
    const t0 = performance.now()
    try { const line = await api.getLine(rec.msisdnRaw); setLineNow({ line, ms: Math.round(performance.now() - t0) }); return line } catch { setLineNow({ err: true }); return undefined }
  }
  useEffect(() => { void refresh() }, [rec?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // The case's ticket, if one was already opened (same case reference = same ticket)
  useEffect(() => {
    setProposal(null); setEdits(null); setTicket(null); setTkErr('')
    if (!rec) return
    let off = false
    cases.list().then((all) => { if (!off) setTicket([...all].reverse().find((t) => t.case_ref === rec.id) ?? null) }).catch(() => { /* server down: shown when the agent tries */ })
    return () => { off = true }
  }, [rec?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Mirror a server follow-up to the caller's screen (browser link; delivery itself is simulated) */
  function mirrorFollowUp(t: Ticket) {
    if (!rec) return
    const m = t.messages[t.messages.length - 1]
    const s = loadSession(rec.id) ?? live
    if (!m || !s) return
    setLive(addTurn(s, { from: 'system', text: `رسالة متابعة (محاكاة) · ${t.id}: ${m.text_ar}`, lang: 'ar', sms: { ticketId: t.id, kind: m.kind, text: m.text, lang: m.language, ar: m.text_ar } }))
  }

  async function reviewTicket() {
    if (!rec) return
    setTkBusy(true); setTkErr('')
    try {
      const p = await cases.preview(ticketInput(rec, lineNow.line))
      setProposal(p)
      setEdits({ priority: p.priority, department: p.department, summary_ar: p.summary_ar, next_steps_ar: p.next_steps_ar, unresolved_reason_ar: p.unresolved_reason_ar })
    } catch (e) { setTkErr((e as Error).message) } finally { setTkBusy(false) }
  }

  async function submitTicket() {
    if (!rec || !proposal || !edits) return
    setTkBusy(true); setTkErr('')
    // Send only what the agent actually changed, so the ticket records who decided what
    const changed = Object.fromEntries(Object.entries(edits).filter(([k, v]) => (proposal as unknown as Record<string, unknown>)[k] !== v))
    try {
      const r = await cases.create(ticketInput(rec, lineNow.line), changed)
      setTicket(r.ticket); setProposal(null); setEdits(null)
      if (r.created) {
        void cases.outcome(rec.id, 'ticket_created', rec.language !== 'ar')
        mirrorFollowUp(r.ticket)
        setNotes((n) => [...n, { ar: `فُتحت التذكرة ${r.ticket.id} · ${r.ticket.department_ar} · أولوية ${PRIORITY_AR[r.ticket.priority]}. رسالة المتابعة بلغة العميل مُحاكاة (لا بوابة SMS).`, en: `Ticket ${r.ticket.id} opened · ${r.ticket.department} · ${r.ticket.priority} priority. The follow-up in the caller's language is simulated (no SMS gateway).`, tone: 'ok' }])
      } else {
        setNotes((n) => [...n, { ar: `لم تُنشأ تذكرة جديدة: التذكرة ${r.ticket.id} مفتوحة لهذه الحالة نفسها.`, en: `No new ticket: ${r.ticket.id} is already open for this case.`, tone: 'warn' }])
      }
    } catch (e) { setTkErr((e as Error).message) } finally { setTkBusy(false) }
  }

  async function moveTicket(status: Ticket['status']) {
    if (!ticket) return
    setTkBusy(true); setTkErr('')
    try {
      const before = ticket.messages.length
      const t = await cases.setStatus(ticket.id, status)
      setTicket(t)
      if (t.messages.length > before) mirrorFollowUp(t)
      if (status === 'resolved') {
        const ok = t.resolution?.verified
        setNotes((n) => [...n, ok
          ? { ar: `التذكرة ${t.id} حُلّت بعد إعادة قراءة الخط من المشغّل (${STATUS[t.resolution!.line.status]?.ar ?? t.resolution!.line.status}).`, en: `${t.id} resolved after re-reading the line from the operator (${t.resolution!.line.status}).`, tone: 'ok' }
          : { ar: `التذكرة ${t.id} عُلّمت محلولة لكن لم يتحقق المشغّل؛ لن تُحسب حلًّا مُتحققًا.`, en: `${t.id} marked resolved but the operator could not verify it; it will not count as a verified resolution.`, tone: 'warn' }])
      }
    } catch (e) { setTkErr((e as Error).message) } finally { setTkBusy(false) }
  }

  function pick(r: HandoffRecord) {
    // Viewing another case from the queue
    setRec(r); setLive(loadSession(r.id)); setLineNow({}); setNotes([])
    spoken.current = new Set((loadSession(r.id)?.turns ?? []).map((t) => t.id))
  }

  function accept() {
    if (!rec) return
    const s = live ?? openSession(rec.id, rec.language)
    spoken.current = new Set(s.turns.map((t) => t.id))
    setLive(setState(s, 'connected'))
    void cases.outcome(rec.id, 'transferred', rec.language !== 'ar') // a transfer is counted, never as a resolution
    warmUp('ar', rec.language); warmUp(rec.language, 'ar')
    void browserPairState('ar', rec.language).then(setPair)
  }

  async function sendAgent(text: string, via: LiveTurn['via'], endAt?: number) {
    const s = live && rec ? loadSession(rec.id) ?? live : null
    if (!s || !rec || !text.trim() || s.state !== 'connected') return
    setBusy(true)
    const tr = await translate(text.trim(), 'ar', rec.language)
    setBusy(false)
    if (tr.source === 'failed') {
      setNotes((n) => [...n, { ar: `تعذّرت الترجمة (${tr.error}). أُرسل النص الأصلي، واقترح مترجمًا بشريًا أو ردًا جاهزًا.`, en: `Translation failed (${tr.error}). Original text sent; offer a human interpreter or use a quick reply.`, tone: 'warn' }])
    }
    setLive(addTurn(s, { from: 'agent', text: text.trim(), lang: 'ar', tr: rec.language === 'ar' ? undefined : tr, via, latencyMs: endAt ? Math.round(performance.now() - endAt) : undefined }))
    setDraft('')
  }

  async function mic() {
    if (listening.current) { listening.current(); return }
    stopSpeaking()
    const h = listen('ar')
    listening.current = h.stop
    tick()
    const heard = await h.done
    listening.current = null
    tick()
    if (!heard) { setNotes((n) => [...n, { ar: `لم يُلتقط كلام${lastListenError() ? ` (${lastListenError()})` : ''}`, en: `Nothing heard${lastListenError() ? ` (${lastListenError()})` : ''}`, tone: 'warn' }]); return }
    setDraft(heard.text) // the agent checks the transcript, then sends: a human decision
  }

  function toggleLiveMic() {
    if (liveMic.current) { liveMic.current.stop(); liveMic.current = null; setAgentCap(''); tick(); return }
    if (!rec) return
    stopSpeaking()
    const id = rec.id
    liveMic.current = listenLive('ar', {
      onInterim: (text) => { setAgentCap(text); setCaption(id, 'agent', text, 'ar') },
      onFinal: (text, at) => { setAgentCap(''); void sendAgent(text, 'mic', at) },
      onError: (err) => { if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'unsupported') { liveMic.current = null; setNotes((n) => [...n, { ar: `المايك غير متاح (${err})`, en: `Microphone unavailable (${err})`, tone: 'warn' }]); tick() } },
    })
    tick()
  }
  useEffect(() => () => liveMic.current?.stop(), [])
  useEffect(() => { if (live?.state === 'ended' && liveMic.current) { liveMic.current.stop(); liveMic.current = null; setAgentCap('') } }, [live?.state])

  async function runDiag() {
    const line = await refresh()
    if (!line) { setNotes((n) => [...n, { ar: 'تعذّر الوصول لأنظمة المشغّل', en: 'Operator systems unreachable', tone: 'warn' }]); return }
    setNotes((n) => [...n, { ar: `فحص الخط · GET /operator/lines: ${STATUS[line.status]?.ar ?? line.status}، الرصيد ${line.balance_sar} ريال، البيانات ${gb(line.data_mb_left)} جيجابايت`, en: `Line check · GET /operator/lines: ${STATUS[line.status]?.en ?? line.status}, balance ${line.balance_sar} SAR, data ${gb(line.data_mb_left)} GB`, tone: 'ok' }])
  }

  function requestConsent() {
    void sendAgent('هل توافق أن أعيد تسجيل خطك في الشبكة الآن؟ قل «نعم» للموافقة.', 'typed')
  }

  async function resolveCase() {
    if (!rec || !live) return
    const line = await refresh() // verify before closing: never assume
    if (!line) { setNotes((n) => [...n, { ar: 'لا يمكن الإغلاق دون تحقق من المشغّل', en: 'Cannot resolve without operator verification', tone: 'warn' }]); return }
    setNotes((n) => [...n, { ar: `تحقق قبل الإغلاق: الخط ${STATUS[line.status]?.ar ?? line.status}. أُغلقت المكالمة كـ«حُلّت بمساعدة موظف».`, en: `Verified before closing: line ${STATUS[line.status]?.en ?? line.status}. Closed as "resolved by an agent with AI help".`, tone: 'ok' }])
    stopListening(); stopSpeaking()
    setLive(endSession(addTurn(loadSession(rec.id) ?? live, { from: 'system', text: 'أغلق الموظف الحالة: حُلّت (تم التحقق من المشغّل)', lang: 'ar' }), 'resolved_by_agent'))
    void cases.outcome(rec.id, 'agent_resolved', rec.language !== 'ar')
  }

  function specialist() {
    if (!rec || !live) return
    setNotes((n) => [...n, { ar: `طُلب مختص يتحدث ${LANG_NAME[rec.language].ar}. المكالمة تبقى مفتوحة والسياق محفوظ (محاكاة).`, en: `A ${LANG_NAME[rec.language].en}-speaking specialist was requested. The call stays open with its context (simulated).` }])
    setLive(addTurn(loadSession(rec.id) ?? live, { from: 'system', text: `طلب الموظف مختصًا / مترجمًا يتحدث ${LANG_NAME[rec.language].ar}`, lang: 'ar' }))
  }

  const provider = PROVIDERS.find((p) => p.id === provId) ?? PROVIDERS[0]
  const studioTitle = { ar: 'استوديو الموظف', en: 'Human Agent Studio' }
  const studioSub = { ar: 'المكالمة تصل بقصتها كاملة، والحديث يُترجم دورًا بدور', en: 'The call arrives with its whole story; the conversation is translated turn by turn' }

  if (!rec) {
    return (
      <AppShell active="agent" workspace title={studioTitle} sub={studioSub}>
        <div className="as-empty ap-panel">
          <Icon d={I.headset} />
          <h2>{tx(T.none, ui)}</h2>
          <p>{tx({ ar: 'شغّل مكالمة في تجربة المكالمة. عندما يحوّلها حيّاك تصل هنا مع الملخص العربي وكلمات المتصل الأصلية.', en: 'Run a call in the Call Experience. When HAYYAK hands it over, it arrives here with the Arabic summary and the caller\'s own words.' }, ui)}</p>
          <a className="ap-btn ap-btn--primary" href="#/call"><Icon d={I.phone} /> {tx({ ar: 'افتح تجربة المكالمة', en: 'Open the Call Experience' }, ui)}</a>
        </div>
      </AppShell>
    )
  }

  const state = live?.state ?? 'waiting'
  const connected = state === 'connected'
  const acceptedAt = live?.acceptedAt ? new Date(live.acceptedAt).getTime() : null
  const waited = Math.max(0, Math.round(((acceptedAt ?? Date.now()) - new Date(rec.at).getTime()) / 1000))
  const talk = acceptedAt ? Math.max(0, Math.round(((live?.endedAt ? new Date(live.endedAt).getTime() : Date.now()) - acceptedAt) / 1000)) : 0
  const L = LANG_NAME[rec.language]
  const st = STATUS[rec.line.status]
  const nowSt = lineNow.line ? STATUS[lineNow.line.status] : undefined
  const tips = copilotTips(rec, lineNow.line)
  const trEngine = rec.language === 'ar' ? { ar: 'لا حاجة (العميل يتحدث العربية)', en: 'not needed (caller speaks Arabic)' }
    : srv?.engine ? { ar: `جمل جاهزة ← ترجمة آلية عبر الخادم${browserTranslatorPresent() ? ' ← مترجم المتصفح احتياطًا' : ''}`, en: `prepared lines → machine translation via server${browserTranslatorPresent() ? ' → browser backup' : ''}` }
      : browserTranslatorPresent() ? { ar: `جمل جاهزة + مترجم المتصفح${pair && pair !== 'unknown' ? ` (${pair})` : ''}`, en: `prepared + browser translator${pair && pair !== 'unknown' ? ` (${pair})` : ''}` }
      : { ar: 'جمل جاهزة فقط (لا محرك ترجمة متاح)', en: 'prepared lines only (no engine available)' }
  const trTone = rec.language === 'ar' ? 'off' : srv?.engine ? 'ok' : browserTranslatorPresent() ? 'info' : 'warn'
  const ticketOpen = !!(ticket && !['resolved', 'closed'].includes(ticket.status))
  const langHow = tx(T.langHow[rec.langHow ?? 'profile'], ui)

  return (
    <AppShell
      active="agent"
      workspace
      title={studioTitle}
      sub={studioSub}
      actions={
        <>
          <Chip tone={trTone as 'ok' | 'info' | 'warn' | 'off'}>{tx(T.trStatus, ui)}: {tx(trEngine, ui)}</Chip>
          <a className="ap-btn ap-btn--sm" href="#/call" target="_blank" rel="noreferrer"><Icon d={I.phone} /> {tx({ ar: 'نافذة المتصل', en: 'Caller window' }, ui)}</a>
        </>
      }
    >
      <div className="as">
        {/* ---------- 1 · queue ---------- */}
        <aside className="ap-panel as-queue" aria-label={tx(T.queue, ui)}>
          <div className="ap-panel-h"><h2>{tx({ ar: 'التحويلات الواردة', en: 'Incoming handoffs' }, ui)}</h2><span className="as-count num">{queue.length}</span></div>
          <ul>
            {queue.map((q) => {
              const s = loadSession(q.id)
              const tone = s?.state === 'connected' ? 'live' : s?.state === 'ended' ? 'off' : 'warn'
              return (
                <li key={q.id}>
                  <button type="button" className={q.id === rec.id ? 'is-on' : ''} onClick={() => pick(q)}>
                    <span className="as-q-top">
                      <b className="num" dir="ltr">{q.id}</b>
                      <Chip tone={tone}>{s?.state === 'connected' ? tx({ ar: 'جارية', en: 'Active' }, ui) : s?.state === 'ended' ? tx({ ar: 'انتهت', en: 'Ended' }, ui) : tx({ ar: 'تنتظر', en: 'Waiting' }, ui)}</Chip>
                    </span>
                    <span className="as-q-issue" dir="rtl" lang="ar">{q.reasonAr}</span>
                    <span className="as-q-meta">
                      {provider.logo ? <img src={provider.logo} alt={`${provider.name} (${tx(DEMO_ONLY, ui)})`} title={tx(DEMO_ONLY, ui)} /> : <em title={tx(DEMO_ONLY, ui)}>{provider.name}</em>}
                      <span>{LANG_NAME[q.language][ui]}</span>
                      <span>{ui === 'ar' ? q.queueAr : q.queueEn}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="as-q-note">{tx({ ar: 'تحويلات هذا المتصفح من تجربة المكالمة (بيانات خيالية)', en: 'Handoffs from the Call Experience in this browser (fictional data)' }, ui)}</p>
        </aside>

        {/* ---------- 2 · live conversation ---------- */}
        <section className="ap-panel as-conv">
          <div className="as-bar" data-tour="agent-bar">
            <div className="as-bar-who">
              <span className={`as-conn${state === 'waiting' ? ' is-wait' : connected ? ' is-live' : ''}`} aria-hidden />
              <div>
                <b>{state === 'waiting' ? tx(T.incoming, ui) : connected ? tx(T.connected, ui) : tx(T.ended, ui)}</b>
                <small><span dir="ltr">{rec.msisdn}</span> · {L.native} ⇄ العربية · {langHow}</small>
              </div>
            </div>
            <span className="as-timer num" dir="ltr" title={tx({ ar: 'مدة المكالمة', en: 'Call duration' }, ui)}>{state === 'waiting' ? `${ui === 'ar' ? 'انتظر' : 'waited'} ${mmss(waited)}` : mmss(talk)}</span>
            <div className="as-bar-tools">
              {ttsSupported() && (
                <button type="button" className={`as-ibtn${hearAr ? ' is-on' : ''}`} aria-pressed={hearAr} onClick={() => setHearAr(!hearAr)} title={tx(T.hearAr, ui)}><Icon d={hearAr ? I.vol : I.volOff} /></button>
              )}
              <button type="button" className="as-ibtn" onClick={specialist} disabled={!live || state === 'ended'} title={tx(T.specialist, ui)}><Icon d={I.arrow} /></button>
              {state === 'waiting' && (
                <button type="button" className="ap-btn ap-btn--primary as-accept" onClick={accept} data-tour="accept"><Icon d={I.phone} /> {tx(T.accept, ui)}</button>
              )}
            </div>
          </div>

          {state === 'waiting' && (
            <div className="as-incoming" aria-live="polite">
              <span className="as-incoming-k">{tx({ ar: 'وصلت مع المكالمة', en: 'Arrived with the call' }, ui)}</span>
              <p dir="rtl" lang="ar">{rec.summaryAr}</p>
            </div>
          )}

          <div className="as-turns" ref={convRef} aria-live="polite">
            {(rec.history ?? []).length > 0 && <div className="as-sep"><span>{tx(T.history, ui)}</span></div>}
            {(rec.history ?? []).map((h, i) => (
              <div key={`h${i}`} className={`as-turn is-old is-${h.who}`}>
                <span className="as-who">{h.who === 'caller' ? tx(T.caller, ui) : tx({ ar: 'حيّاك', en: 'HAYYAK' }, ui)}</span>
                <p dir={dirOf(h.lang)} lang={h.lang}>{h.text}</p>
                {h.ar && h.lang !== 'ar' && <p className="as-tr" dir="rtl" lang="ar">{h.ar}</p>}
              </div>
            ))}
            {live && live.turns.length > 0 && <div className="as-sep"><span>{tx({ ar: 'المكالمة مع الموظف', en: 'Call with the agent' }, ui)}</span></div>}
            {live?.turns.map((t) => t.from === 'system' ? (
              <div key={t.id} className="as-ev">{t.text}</div>
            ) : (
              <div key={t.id} className={`as-turn is-${t.from}`}>
                <span className="as-who">
                  {t.from === 'caller' ? tx(T.caller, ui) : tx(T.agent, ui)}
                  {t.via === 'mic' && <em> · {tx({ ar: 'مايك', en: 'mic' }, ui)}</em>}
                  {t.via === 'quick' && <em> · {tx({ ar: 'رد جاهز', en: 'quick reply' }, ui)}</em>}
                  <time className="num" dir="ltr">{new Date(t.at).toLocaleTimeString(ui === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>
                </span>
                {t.from === 'caller' ? (
                  <>
                    <p className="as-main" dir="rtl" lang="ar">{t.lang === 'ar' ? t.text : t.tr?.source !== 'failed' ? t.tr?.text : '—'}</p>
                    {t.lang !== 'ar' && <p className="as-orig" dir={dirOf(t.lang)} lang={t.lang}><i>{tx(T.original, ui)} · {LANG_NAME[t.lang][ui]}</i> {t.text}</p>}
                  </>
                ) : (
                  <>
                    <p className="as-main" dir="rtl" lang="ar">{t.text}</p>
                    {t.tr && <p className="as-orig" dir={dirOf(t.tr.lang)} lang={t.tr.lang}><i>→ {LANG_NAME[t.tr.lang][ui]}</i> {t.tr.source === 'failed' ? tx({ ar: 'فشلت الترجمة؛ أُرسل الأصل', en: 'translation failed; original sent' }, ui) : t.tr.text}</p>}
                  </>
                )}
                {t.tr && <small className={`as-src is-${t.tr.source}`}>{tx(SOURCE_LABEL[t.tr.source], ui)} · <span dir="ltr">{t.tr.ms} ms</span>{t.latencyMs != null && <> · ⏱ {tx({ ar: 'من نهاية الجملة', en: 'from end of sentence' }, ui)} <span dir="ltr">{(t.latencyMs / 1000).toFixed(1)} s</span></>}</small>}
              </div>
            ))}
            {live?.caption && live.state === 'connected' && (
              <div className={`as-ev as-cap is-${live.caption.from}`} aria-live="polite">
                <span className="aw-who">🔴 {live.caption.from === 'caller' ? tx({ ar: `العميل يتكلم الآن · ${LANG_NAME[live.caption.lang].ar}`, en: `Caller speaking now · ${LANG_NAME[live.caption.lang].en}` }, ui) : tx({ ar: 'أنت تتكلم الآن', en: 'You are speaking' }, ui)}</span>
                <p dir={dirOf(live.caption.lang)} lang={live.caption.lang}>{live.caption.text}</p>
                {live.caption.from === 'caller' && live.caption.lang !== 'ar' && <small className="ad-muted">{live.caption.final ? tx({ ar: '⏳ انتهت الجملة · جارٍ ترجمتها للعربية…', en: '⏳ Sentence ended · translating to Arabic…' }, ui) : tx({ ar: 'الترجمة العربية تظهر عند نهاية الجملة', en: 'The Arabic translation appears when the sentence ends' }, ui)}</small>}
              </div>
            )}
            {notes.map((n, i) => <div key={`n${i}`} className={`as-ev${n.tone === 'warn' ? ' is-warn' : n.tone === 'ok' ? ' is-ok' : ''}`}>{tx(n, ui)}</div>)}
          </div>

          {connected ? (
            <div className="as-compose" data-tour="compose">
              <div className="as-quick" aria-label={tx(T.quick, ui)}>
                {AGENT_QUICK.map((q) => <button key={q.label} type="button" disabled={busy} onClick={() => void sendAgent(q.ar, 'quick')}>{q.label}</button>)}
              </div>
              <div className="as-row">
                {sttSupported() && <button type="button" className={`ap-btn ap-btn--sm${liveMic.current ? ' is-on' : ''}`} onClick={toggleLiveMic} aria-describedby="aw-live-hint">{liveMic.current ? tx({ ar: '⏹ إيقاف الرد الفوري', en: '⏹ Stop live reply' }, ui) : `🔴 ${tx({ ar: 'رد صوتي فوري', en: 'Live voice reply' }, ui)}`}</button>}
                {sttSupported() && !liveMic.current && (
                  <button type="button" className={`as-ibtn as-mic${listening.current ? ' is-on' : ''}`} onClick={() => void mic()} title={listening.current ? tx(T.listening, ui) : tx(T.mic, ui)}>
                    <Icon d={listening.current ? I.micOff : I.mic} />
                  </button>
                )}
                <input dir="rtl" lang="ar" value={liveMic.current ? agentCap : draft} readOnly={!!liveMic.current} placeholder={liveMic.current ? tx({ ar: 'أستمع… تكلّم بالعربية', en: 'Listening… speak Arabic' }, ui) : tx(T.type, ui)} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void sendAgent(draft, 'typed') }} />
                <button type="button" className="ap-btn ap-btn--primary" disabled={busy || !draft.trim()} onClick={() => void sendAgent(draft, 'typed')}><Icon d={I.send} /> {busy ? '…' : tx(T.send, ui)}</button>
              </div>
              <small id="aw-live-hint" className="as-fine">{tx({ ar: 'الرد الصوتي الفوري: كل جملة عربية تُترجم وتُرسل للعميل تلقائيًا عند انتهائها.', en: 'Live voice reply: each Arabic sentence is translated and sent to the caller when it ends.' }, ui)}</small>
              <p className="as-fine">{tx({ ar: 'تكتب أو تتكلم بالعربية؛ يصل للعميل مترجمًا إلى لغته، ويُعرض المصدر تحت كل رد. المكالمة داخل الموقع، وليست اتصالًا هاتفيًا (SIP).', en: 'Type or speak Arabic; the caller receives it in their language, with the source shown under each reply. The call runs in the website, not SIP telephony.' }, ui)}</p>
            </div>
          ) : state === 'waiting' ? (
            <p className="as-fine as-pad">{tx({ ar: 'استلم المكالمة لبدء المحادثة. القصة كاملة أمامك قبل أن تقول «مرحبًا».', en: 'Accept the call to start. The whole story is on screen before you say hello.' }, ui)}</p>
          ) : null}
        </section>

        {/* ---------- 3 · AI-assisted context + tools ---------- */}
        <aside className="as-side">
          {(proposal || ticket || tkErr) && (
            <section className="ap-panel as-ticket" aria-live="polite" data-tour="ticket">
              <div className="ap-panel-h">
                <Icon d={I.ticket} />
                <h3>{proposal ? tx({ ar: 'راجع التذكرة قبل الإرسال', en: 'Review the ticket before submitting' }, ui) : tx({ ar: 'التذكرة', en: 'Ticket' }, ui)}</h3>
                {ticket && !proposal && <Chip tone={ticket.status === 'resolved' || ticket.status === 'closed' ? 'ok' : 'warn'}>{ui === 'ar' ? STATUS_AR[ticket.status] : ticket.status}</Chip>}
              </div>
              <div className="as-pad">
                {tkErr && <p className="as-err">{tx({ ar: 'خادم التذاكر: ', en: 'Ticket server: ' }, ui)}<span dir="ltr">{tkErr}</span></p>}
                {proposal && edits && (
                  <div className="as-form">
                    {proposal.duplicate_of && <p className="as-err">{tx({ ar: `توجد تذكرة مفتوحة لهذه الحالة (${proposal.duplicate_of}): الإرسال يعيدها ولا ينشئ نسخة.`, en: `An open ticket exists for this case (${proposal.duplicate_of}): submitting returns it, no copy is made.` }, ui)}</p>}
                    <p className="as-muted" dir="rtl" lang="ar">{tx({ ar: 'اقتراح حيّاك حسب قواعد المشغّل: ', en: "HAYYAK's proposal from the operator's rules: " }, ui)}{proposal.priority_reason_ar}</p>
                    <div className="as-form-2">
                      <label>{tx({ ar: 'الأولوية', en: 'Priority' }, ui)}
                        <select className="ap-select" value={edits.priority} onChange={(e) => setEdits({ ...edits, priority: e.target.value as Priority })}>
                          {(Object.keys(PRIORITY_AR) as Priority[]).map((p) => <option key={p} value={p}>{ui === 'ar' ? PRIORITY_AR[p] : p}</option>)}
                        </select>
                      </label>
                      <label>{tx({ ar: 'القسم', en: 'Department' }, ui)}
                        <select className="ap-select" value={edits.department} onChange={(e) => setEdits({ ...edits, department: e.target.value })}>
                          {Object.entries(DEPARTMENTS).map(([k, v]) => <option key={k} value={k}>{ui === 'ar' ? v : k}</option>)}
                        </select>
                      </label>
                    </div>
                    <label>{tx({ ar: 'الملخص (عربي)', en: 'Summary (Arabic)' }, ui)}
                      <textarea dir="rtl" lang="ar" rows={3} value={edits.summary_ar} onChange={(e) => setEdits({ ...edits, summary_ar: e.target.value })} />
                    </label>
                    <label>{tx({ ar: 'لماذا لم تُحل', en: 'Why it is unresolved' }, ui)}
                      <textarea dir="rtl" lang="ar" rows={2} value={edits.unresolved_reason_ar} onChange={(e) => setEdits({ ...edits, unresolved_reason_ar: e.target.value })} />
                    </label>
                    <label>{tx({ ar: 'الخطوات التالية', en: 'Next steps' }, ui)}
                      <textarea dir="rtl" lang="ar" rows={2} value={edits.next_steps_ar} onChange={(e) => setEdits({ ...edits, next_steps_ar: e.target.value })} />
                    </label>
                    <p className="as-muted">{tx({ ar: `يُرفق تلقائيًا: المرجع ${rec.id}، لغة العميل (${LANG_NAME[proposal.language].ar})، المحادثة، الفحوص (${proposal.diagnostics.length})، ما جُرّب (${proposal.actions_tried.length})، فحص الخط. متابعة خلال ${hoursAr(proposal.follow_up.first_update_within_hours)} بلغة العميل (محاكاة).`, en: `Attached automatically: case ${rec.id}, caller language (${LANG_NAME[proposal.language].en}), conversation, diagnostics (${proposal.diagnostics.length}), actions tried (${proposal.actions_tried.length}), line check. First update within ${proposal.follow_up.first_update_within_hours} h in the caller's language (simulated).` }, ui)}</p>
                    <div className="as-actions">
                      <button type="button" className="ap-btn ap-btn--primary" disabled={tkBusy} onClick={() => void submitTicket()}>{tkBusy ? '…' : tx({ ar: 'إرسال التذكرة', en: 'Submit ticket' }, ui)}</button>
                      <button type="button" className="ap-btn" disabled={tkBusy} onClick={() => { setProposal(null); setEdits(null) }}>{tx({ ar: 'إلغاء', en: 'Cancel' }, ui)}</button>
                    </div>
                  </div>
                )}
                {ticket && !proposal && (
                  <div className="as-tk">
                    <p className="as-tk-head"><b className="num" dir="ltr">{ticket.id}</b><span>{ui === 'ar' ? `${ticket.department_ar} · أولوية ${PRIORITY_AR[ticket.priority]} · خلال ${hoursAr(ticket.sla_hours)}` : `${ticket.department} · ${ticket.priority} · ${ticket.sla_hours} h`}</span></p>
                    <p className="as-muted">{tx({ ar: 'تذكرة مؤكّدة من الخادم. التذكرة ليست حلًّا.', en: 'Confirmed by the server. A ticket is not a resolution.' }, ui)}</p>
                    {ticket.resolution?.verified && <p className="as-ok">{tx({ ar: `تحقق المشغّل: الخط ${STATUS[ticket.resolution.line.status]?.ar ?? ticket.resolution.line.status}`, en: `Operator verified: line ${ticket.resolution.line.status}` }, ui)}</p>}
                    <div className="as-actions">
                      {NEXT_STATUS[ticket.status].map((s) => (
                        <button key={s} type="button" className={`ap-btn ap-btn--sm${s === 'resolved' ? ' ap-btn--primary' : ''}`} disabled={tkBusy} onClick={() => void moveTicket(s)}>→ {ui === 'ar' ? STATUS_AR[s] : s}</button>
                      ))}
                      <a className="ap-btn ap-btn--sm" href="#/tickets">{tx({ ar: 'مساحة التذاكر', en: 'Ticket workspace' }, ui)}</a>
                    </div>
                    <details className="as-det">
                      <summary>{tx({ ar: 'رسائل المتابعة (محاكاة)', en: 'Follow-ups (simulated)' }, ui)} · {ticket.messages.length}</summary>
                      <ol className="as-msgs">{ticket.messages.map((m, i) => <li key={i}><p dir={dirOf(m.language)} lang={m.language}>{m.text}</p>{m.language !== 'ar' && <p className="as-tr" dir="rtl" lang="ar">{m.text_ar}</p>}</li>)}</ol>
                    </details>
                  </div>
                )}
              </div>
            </section>
          )}

          <section className="ap-panel as-handoff" data-tour="handoff">
            <div className="ap-panel-h"><Waves /><h3>{tx({ ar: 'ملخص التحويل', en: 'Handoff summary' }, ui)}</h3><small className="as-muted">{tx({ ar: 'مُعدّ آليًا', en: 'auto-generated' }, ui)}</small></div>
            <div className="as-pad">
              <p className="as-summary" dir="rtl" lang="ar">{rec.summaryAr}</p>
              <div className="as-next">
                <span>{tx(T.next, ui)}</span>
                <p dir="rtl" lang="ar">{rec.nextAr}</p>
              </div>
              <dl className="as-dl">
                <div><dt>{tx(T.why, ui)}</dt><dd dir="rtl" lang="ar">{rec.escalationAr ?? '—'}</dd></div>
                <div><dt>{tx(T.lang, ui)}</dt><dd>{L[ui]} · {langHow}</dd></div>
                <div><dt>{tx({ ar: 'الطابور', en: 'Queue' }, ui)}</dt><dd>{ui === 'ar' ? rec.queueAr : rec.queueEn}</dd></div>
              </dl>
            </div>
          </section>

          <section className="ap-panel as-tools" data-tour="tools">
            <div className="ap-panel-h"><Icon d={I.shield} /><h3>{tx({ ar: 'أدوات الموظف المصرّح بها', en: 'Authorized employee tools' }, ui)}</h3></div>
            <div className="as-pad as-toolgrid">
              <button type="button" className="ap-btn ap-btn--sm" onClick={() => void runDiag()} disabled={lineNow.busy}><Icon d={I.refresh} /> {tx({ ar: 'تحديث السياق وفحص الخط', en: 'Refresh context & run diagnostic' }, ui)}</button>
              <button type="button" className="ap-btn ap-btn--sm" onClick={requestConsent} disabled={!connected}><Icon d={I.shield} /> {tx({ ar: 'طلب تفويض العميل', en: 'Request authorization' }, ui)}</button>
              <button type="button" className="ap-btn ap-btn--sm" onClick={() => void reviewTicket()} disabled={tkBusy || !!proposal || ticketOpen} data-tour="create-ticket"><Icon d={I.ticket} /> {tx(T.ticket, ui)}</button>
              <button type="button" className="ap-btn ap-btn--sm" onClick={specialist} disabled={!live || state === 'ended'}><Icon d={I.arrow} /> {tx({ ar: 'تحويل لمختص', en: 'Transfer to specialist' }, ui)}</button>
              <button type="button" className="ap-btn ap-btn--sm ap-btn--primary as-wide" onClick={() => void resolveCase()} disabled={!connected}><Icon d={I.check} /> {tx(T.resolve, ui)}</button>
              <p className="as-fine">{tx({ ar: 'تنفيذ إجراء على الخط يحتاج موافقة العميل؛ إعادة التسجيل نفّذها حيّاك سلفًا وتحقق منها.', en: 'Line actions need the caller\'s consent; HAYYAK already ran and verified the re-registration.' }, ui)}</p>
            </div>
          </section>

          <section className="ap-panel">
            <div className="ap-panel-h">
              <h3>{tx({ ar: 'سياق الحساب', en: 'Account context' }, ui)}</h3>
              <button type="button" className="as-ibtn as-ibtn--sm" onClick={() => void refresh()} disabled={lineNow.busy} title={tx({ ar: 'تحديث', en: 'Refresh' }, ui)}><Icon d={I.refresh} /></button>
            </div>
            <table className="as-table">
              <thead><tr><th /><th>{tx(T.atTransfer, ui)}</th><th>{tx(T.now, ui)}</th></tr></thead>
              <tbody>
                <tr><th>{ui === 'ar' ? 'الحالة' : 'Status'}</th><td><Chip tone={st?.tone ?? 'warn'}>{st ? st[ui] : rec.line.status}</Chip></td><td>{nowSt ? <Chip tone={nowSt.tone}>{nowSt[ui]}</Chip> : lineNow.err ? '—' : '…'}</td></tr>
                <tr><th>{ui === 'ar' ? 'الرصيد' : 'Balance'}</th><td className="num" dir="ltr">{rec.line.balance_sar ?? '—'} SAR</td><td className="num" dir="ltr">{lineNow.line ? `${lineNow.line.balance_sar} SAR` : '…'}</td></tr>
                <tr><th>{ui === 'ar' ? 'البيانات' : 'Data'}</th><td className="num" dir="ltr">{gb(rec.line.data_mb_left)} GB</td><td className="num" dir="ltr">{lineNow.line ? `${gb(lineNow.line.data_mb_left)} GB` : '…'}</td></tr>
              </tbody>
            </table>
            <p className="as-pad as-muted" dir="rtl" lang="ar">{rec.outageAr}</p>
          </section>

          <section className="ap-panel">
            <details className="as-det" open>
              <summary>{tx(T.diag, ui)} · {(rec.diagnostics ?? []).length} · {tx(T.tried, ui)} · {rec.triedAr.length}</summary>
              <ul className="as-diag" dir="rtl" lang="ar">{(rec.diagnostics ?? []).map((d, i) => <li key={i} className={`st-${d.state}`}>{d.ar}</li>)}</ul>
              <ol className="as-tried" dir="rtl" lang="ar">{rec.triedAr.map((t, i) => <li key={i}>{t}</li>)}</ol>
            </details>
            <details className="as-det">
              <summary>{tx(T.words, ui)} · {L[ui]}</summary>
              <ol className="as-words">{rec.words.map((w, i) => <li key={i}><p dir={dirOf(w.lang)} lang={w.lang}>«{w.text}»</p>{w.ar && w.lang !== 'ar' && <p className="as-tr" dir="rtl" lang="ar">{w.ar}</p>}</li>)}</ol>
            </details>
            <details className="as-det">
              <summary>{tx(T.copilot, ui)} · {tips.length}</summary>
              <ul className="as-tips">{tips.map((t, i) => <li key={i} className={t.done ? 'is-done' : ''}>{tx(t, ui)}</li>)}</ul>
              <p className="as-fine as-pad">{tx(T.copilotNote, ui)}</p>
            </details>
          </section>
          <p className="as-privacy">{tx(T.privacy, ui)}</p>
        </aside>
      </div>
    </AppShell>
  )
}
