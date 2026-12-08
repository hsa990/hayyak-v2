// #/agent: the human agent's workspace (level 2). Arabic RTL (the agent's language), English option.
// Three areas: the queue of transfers · the live call with original + translated transcript · context and copilot.
// The live call is turn-based: the caller speaks (their language) → Arabic text + Arabic voice for the agent;
// the agent answers in Arabic (mic, typing or a quick reply) → translated to the caller's language and spoken there.
// Browser-only: the "call" is a link between two browser windows (live.ts), not SIP telephony. Data is simulated.
import { useEffect, useReducer, useRef, useState } from 'react'
import { API_URL, api } from '../shared/api'
import type { OperatorLine } from '../shared/types'
import { Waves } from '../site/Art'
import { setOpsLang, useOpsLang, type OpsLang } from '../ops/opsLang'
import { LANG_NAME, RTL_LANGS, type CallLang } from './callScript'
import { readHandoff, readHandoffs, type HandoffRecord } from './handoff'
import { addTurn, endSession, loadSession, onSession, openSession, setCaption, setState, type LiveSession, type LiveTurn } from './live'
import { DEPARTMENTS, NEXT_STATUS, PRIORITY_AR, STATUS_AR, cases, type Priority, type Ticket, type TicketInput } from './casesApi'
import { AGENT_QUICK, SOURCE_LABEL, browserPairState, browserTranslatorPresent, translate, warmUp } from './translate'
import { hasVoice, lastListenError, listen, listenLive, speak, stopListening, stopSpeaking, sttSupported, ttsSupported, type LiveListen } from './voice'
import './call.css'
import './agent.css'

const T = {
  title: { ar: 'مساحة الموظف · مكالمة محوّلة من حيّاك', en: 'Agent workspace · call transferred by HAYYAK' },
  label: { ar: 'صوت وترجمة داخل المتصفح بالتناوب · ليس اتصالًا هاتفيًا (SIP) · بيانات محاكاة', en: 'Browser voice and turn-based translation · not SIP telephony · simulated data' },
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
  useEffect(() => { fetch(`${API_URL}/live/translate/status`).then((r) => r.json()).then(setSrv).catch(() => setSrv(null)) }, [])
  const [notes, setNotes] = useState<{ ar: string; en: string; tone?: 'ok' | 'warn' }[]>([])
  const listening = useRef<null | (() => void)>(null)
  const spoken = useRef(new Set<string>())
  const convRef = useRef<HTMLDivElement>(null)
  const liveMic = useRef<LiveListen | null>(null) // hands-free Arabic replies: each finished sentence is sent
  const [agentCap, setAgentCap] = useState('')
  const [, tick] = useReducer((x: number) => x + 1, 0)
  // Level 3: the ticket lives on the server (/cases); this is only the agent's view of it
  const [proposal, setProposal] = useState<Ticket | null>(null)
  const [edits, setEdits] = useState<TicketEdits | null>(null)
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [tkBusy, setTkBusy] = useState(false)
  const [tkErr, setTkErr] = useState('')

  useEffect(() => {
    document.documentElement.lang = ui
    document.documentElement.dir = ui === 'ar' ? 'rtl' : 'ltr'
    document.title = ui === 'ar' ? 'حيّاك · مساحة الموظف' : 'HAYYAK · Agent workspace'
  }, [ui])

  // New transfers (this tab or another) and live call updates
  useEffect(() => {
    const reload = () => { const r = readHandoff(); setRec(r); setQueue(readHandoffs()); setLive(r ? loadSession(r.id) : null); setLineNow({}); setNotes([]) }
    const onStorage = (e: StorageEvent) => { if (e.key === 'hayyak.handoff.latest') reload() }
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

  const head = (
    <header className="cs-head">
      <a className="cs-brand" href="#/" aria-label="HAYYAK"><Waves className="cs-waves" /><span className="cs-word">حيّاك</span></a>
      <div className="cs-head-title">
        <h1>{tx(T.title, ui)}</h1>
        <span className="cs-sim" role="note">{tx(T.label, ui)}</span>
      </div>
      <div className="cs-head-tools">
        <a className="cs-lang" href="#/call" target="_blank" rel="noreferrer">#/call</a>
        <button type="button" className="cs-lang" onClick={() => setOpsLang(ui === 'ar' ? 'en' : 'ar')}>{ui === 'ar' ? 'English' : 'العربية'}</button>
      </div>
    </header>
  )

  if (!rec) {
    return (
      <div className="cs ad" dir={ui === 'ar' ? 'rtl' : 'ltr'} lang={ui}>
        {head}
        <main className="ad-empty">
          <h2>{tx(T.none, ui)}</h2>
          <p>{tx(T.noneHint, ui)}</p>
          <a className="cs-btn cs-btn-go" href="#/call">{tx(T.toCall, ui)}</a>
        </main>
      </div>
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
    : srv?.engine ? { ar: `جمل جاهزة ← Claude عبر الخادم (${srv.model})${browserTranslatorPresent() ? ' ← مترجم المتصفح احتياطًا' : ''}`, en: `prepared lines → Claude via server (${srv.model})${browserTranslatorPresent() ? ' → browser translator as backup' : ''}` }
      : browserTranslatorPresent() ? { ar: `جمل جاهزة + مترجم المتصفح (الخادم بلا مفتاح ترجمة)${pair ? ` (${pair})` : ''}`, en: `prepared + browser translator (server has no translation key)${pair ? ` (${pair})` : ''}` }
      : { ar: 'جمل جاهزة فقط (لا محرك ترجمة متاح)', en: 'prepared lines only (no translation engine available)' }

  return (
    <div className="cs ad" dir={ui === 'ar' ? 'rtl' : 'ltr'} lang={ui}>
      {head}

      <section className={`ad-banner is-${state === 'waiting' ? 'incoming' : state === 'connected' ? 'connected' : 'closed'}`} aria-live="polite">
        <div className="ad-banner-main">
          <span className="ad-banner-k">{state === 'waiting' ? tx(T.incoming, ui) : state === 'connected' ? tx(T.connected, ui) : tx(T.ended, ui)}</span>
          <b>{ui === 'ar' ? rec.queueAr : rec.queueEn} · {rec.reasonAr}</b>
          <span className="ad-meta">
            <span dir="ltr">{rec.msisdn}</span>
            <span>{tx(T.lang, ui)}: {L[ui]} ({tx(T.langHow[rec.langHow ?? 'profile'], ui)})</span>
            <span>{ui === 'ar' ? 'انتظر' : 'Waited'}: <span dir="ltr">{mmss(waited)}</span></span>
            <span dir="ltr">{rec.id}</span>
          </span>
        </div>
        {state === 'waiting' && <button type="button" className="cs-btn ad-accept" onClick={accept}>📞 {tx(T.accept, ui)}</button>}
        {state !== 'waiting' && <span className="ad-timer" dir="ltr">{mmss(talk)}</span>}
      </section>

      <main className="aw-grid">
        {/* 1 · queue */}
        <aside className="aw-queue ad-card">
          <h2>{tx(T.queue, ui)}</h2>
          <ul>
            {queue.map((q) => {
              const s = loadSession(q.id)
              return (
                <li key={q.id}>
                  <button type="button" className={q.id === rec.id ? 'is-on' : ''} onClick={() => pick(q)}>
                    <b>{q.reasonAr}</b>
                    <small>{LANG_NAME[q.language][ui]} · <span dir="ltr">{q.msisdn}</span></small>
                    <span className={`ad-pill t-${s?.state === 'connected' ? 'ok' : s?.state === 'ended' ? 'warn' : 'bad'}`}>{s?.state === 'connected' ? tx({ ar: 'جارية', en: 'live' }, ui) : s?.state === 'ended' ? tx({ ar: 'انتهت', en: 'ended' }, ui) : tx({ ar: 'تنتظر', en: 'waiting' }, ui)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>

        {/* 2 · live conversation */}
        <section className="aw-conv ad-card">
          <div className="ad-card-head">
            <h2>{tx(T.conv, ui)} <em>· {L.native} ⇄ العربية</em></h2>
            {ttsSupported() && <label className="aw-toggle"><input type="checkbox" checked={hearAr} onChange={(e) => setHearAr(e.target.checked)} /> {tx(T.hearAr, ui)}</label>}
            {ttsSupported() && hearAr && !hasVoice('ar') && <small className="ad-muted">{tx({ ar: 'لا صوت عربي في هذا المتصفح: افتح في Edge', en: 'No Arabic voice in this browser: open in Edge' }, ui)}</small>}
          </div>
          <p className="aw-trstatus">{tx(T.trStatus, ui)}: {tx(trEngine, ui)}</p>
          <div className="aw-turns" ref={convRef}>
            {(rec.history ?? []).length > 0 && <div className="aw-sep">{tx(T.history, ui)}</div>}
            {(rec.history ?? []).map((h, i) => (
              <div key={`h${i}`} className={`aw-turn is-old is-${h.who}`}>
                <span className="aw-who">{h.who === 'caller' ? tx(T.caller, ui) : 'حيّاك'}</span>
                <p dir={dirOf(h.lang)} lang={h.lang}>{h.text}</p>
                {h.ar && h.lang !== 'ar' && <p className="aw-tr" dir="rtl" lang="ar">{h.ar}</p>}
              </div>
            ))}
            {live && live.turns.length > 0 && <div className="aw-sep">{tx({ ar: 'المكالمة مع الموظف', en: 'Call with the agent' }, ui)}</div>}
            {live?.turns.map((t) => t.from === 'system' ? (
              <div key={t.id} className="cs-turn is-system">{t.text}</div>
            ) : (
              <div key={t.id} className={`aw-turn is-${t.from}`}>
                <span className="aw-who">{t.from === 'caller' ? tx(T.caller, ui) : tx(T.agent, ui)}{t.via === 'mic' ? ' · 🎤' : t.via === 'quick' ? ' · ⚡' : ''}</span>
                {t.from === 'caller' ? (
                  <>
                    <p className="aw-main" dir="rtl" lang="ar">{t.lang === 'ar' ? t.text : t.tr?.source !== 'failed' ? t.tr?.text : '—'}</p>
                    {t.lang !== 'ar' && <p className="aw-orig" dir={dirOf(t.lang)} lang={t.lang}><i>{tx(T.original, ui)} · {LANG_NAME[t.lang][ui]}:</i> {t.text}</p>}
                  </>
                ) : (
                  <>
                    <p className="aw-main" dir="rtl" lang="ar">{t.text}</p>
                    {t.tr && <p className="aw-orig" dir={dirOf(t.tr.lang)} lang={t.tr.lang}><i>→ {LANG_NAME[t.tr.lang][ui]}:</i> {t.tr.source === 'failed' ? tx({ ar: 'فشلت الترجمة؛ أُرسل الأصل', en: 'translation failed; original sent' }, ui) : t.tr.text}</p>}
                  </>
                )}
                {t.tr && <small className={`aw-src is-${t.tr.source}`}>{tx(SOURCE_LABEL[t.tr.source], ui)} · <span dir="ltr">{t.tr.ms} ms</span>{t.latencyMs != null && <> · ⏱ {tx({ ar: 'من نهاية الجملة', en: 'from end of sentence' }, ui)} <span dir="ltr">{(t.latencyMs / 1000).toFixed(1)} s</span></>}</small>}
              </div>
            ))}
            {live?.caption && live.state === 'connected' && (
              <div className={`aw-turn aw-cap is-${live.caption.from}`} aria-live="polite">
                <span className="aw-who">🔴 {live.caption.from === 'caller' ? tx({ ar: `العميل يتكلم الآن · ${LANG_NAME[live.caption.lang].ar}`, en: `Caller speaking now · ${LANG_NAME[live.caption.lang].en}` }, ui) : tx({ ar: 'أنت تتكلم الآن', en: 'You are speaking' }, ui)}</span>
                <p dir={dirOf(live.caption.lang)} lang={live.caption.lang}>{live.caption.text}</p>
                {live.caption.from === 'caller' && live.caption.lang !== 'ar' && <small className="ad-muted">{live.caption.final ? tx({ ar: '⏳ انتهت الجملة · جارٍ ترجمتها للعربية…', en: '⏳ Sentence ended · translating to Arabic…' }, ui) : tx({ ar: 'الترجمة العربية تظهر عند نهاية الجملة', en: 'The Arabic translation appears when the sentence ends' }, ui)}</small>}
              </div>
            )}
            {notes.map((n, i) => <div key={`n${i}`} className={`cs-turn is-system${n.tone === 'warn' ? ' is-warn' : ''}`}>{tx(n, ui)}</div>)}
          </div>

          {connected && (
            <div className="aw-compose">
              <div className="aw-quick" aria-label={tx(T.quick, ui)}>
                {AGENT_QUICK.map((q) => <button key={q.label} type="button" disabled={busy} onClick={() => void sendAgent(q.ar, 'quick')}>⚡ {q.label}</button>)}
              </div>
              <div className="aw-row">
                {sttSupported() && <button type="button" className={`cs-btn cs-btn-speak cs-btn-live${liveMic.current ? ' is-on' : ''}`} onClick={toggleLiveMic} aria-describedby="aw-live-hint">{liveMic.current ? tx({ ar: '⏹ إيقاف الرد الفوري', en: '⏹ Stop live reply' }, ui) : `🔴 ${tx({ ar: 'رد صوتي فوري', en: 'Live voice reply' }, ui)}`}</button>}
                {sttSupported() && !liveMic.current && <button type="button" className={`cs-btn cs-btn-speak${listening.current ? ' is-on' : ''}`} onClick={() => void mic()}>{listening.current ? `⏹ ${tx(T.listening, ui)}` : `🎤 ${tx(T.mic, ui)}`}</button>}
                <input dir="rtl" lang="ar" value={liveMic.current ? agentCap : draft} readOnly={!!liveMic.current} placeholder={liveMic.current ? tx({ ar: 'أستمع… تكلّم بالعربية', en: 'Listening… speak Arabic' }, ui) : tx(T.type, ui)} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void sendAgent(draft, 'typed') }} />
                <button type="button" className="cs-btn cs-btn-go" disabled={busy || !draft.trim()} onClick={() => void sendAgent(draft, 'typed')}>{busy ? '…' : tx(T.send, ui)}</button>
              </div>
              <small id="aw-live-hint" className="ad-muted">{tx({ ar: 'الرد الصوتي الفوري: كل جملة عربية تُترجم وتُرسل للعميل تلقائيًا عند انتهائها.', en: 'Live voice reply: each Arabic sentence is translated and sent to the caller when it ends.' }, ui)}</small>
            </div>
          )}
          {state === 'waiting' && <p className="ad-muted">{tx({ ar: 'اضغط «استلام المكالمة» لبدء المحادثة. القصة كاملة أمامك قبل أن تقول «مرحبًا».', en: 'Press "Accept the call" to start. The whole story is on screen before you say hello.' }, ui)}</p>}
        </section>

        {/* 3 · context, copilot, tools */}
        <aside className="aw-side">
          <section className="ad-card ad-summary">
            <h2>{tx(T.summary, ui)}</h2>
            <p className="ad-summary-text" dir="rtl" lang="ar">{rec.summaryAr}</p>
            <small>{tx(T.summaryNote, ui)}</small>
          </section>

          <section className="ad-card aw-copilot">
            <h2>🤖 {tx(T.copilot, ui)}</h2>
            <ul>{tips.map((t, i) => <li key={i} className={t.done ? 'is-done' : ''}>{tx(t, ui)}</li>)}</ul>
            <small className="ad-muted">{tx(T.copilotNote, ui)}</small>
            <div className="aw-actions">
              <button type="button" className="ad-link" onClick={() => void runDiag()} disabled={lineNow.busy}>🔎 {tx(T.runDiag, ui)}</button>
              <button type="button" className="ad-link" onClick={requestConsent} disabled={!connected}>✋ {tx(T.askAuth, ui)}</button>
              <button type="button" className="ad-link" onClick={specialist} disabled={!live || state === 'ended'}>🧑‍💼 {tx(T.specialist, ui)}</button>
              <button type="button" className="ad-link" onClick={() => void reviewTicket()} disabled={tkBusy || !!proposal || !!(ticket && !['resolved', 'closed'].includes(ticket.status))}>🎫 {tx(T.ticket, ui)}</button>
              <button type="button" className="cs-btn cs-btn-go" onClick={() => void resolveCase()} disabled={!connected}>✓ {tx(T.resolve, ui)}</button>
            </div>
          </section>

          {(proposal || ticket || tkErr) && (
            <section className="ad-card aw-ticket" aria-live="polite">
              <h2>🎫 {proposal ? tx({ ar: 'راجع التذكرة قبل الإرسال', en: 'Review the ticket before submitting' }, ui) : tx({ ar: 'التذكرة', en: 'Ticket' }, ui)}</h2>
              {tkErr && <p className="aw-tk-err">{tx({ ar: 'خادم التذاكر: ', en: 'Ticket server: ' }, ui)}<span dir="ltr">{tkErr}</span></p>}

              {proposal && edits && (
                <div className="aw-tk-form">
                  {proposal.duplicate_of && <p className="aw-tk-err">{tx({ ar: `توجد تذكرة مفتوحة لهذه الحالة (${proposal.duplicate_of}): الإرسال يعيدها ولا ينشئ نسخة.`, en: `An open ticket exists for this case (${proposal.duplicate_of}): submitting returns it, no copy is made.` }, ui)}</p>}
                  <p className="ad-muted" dir="rtl" lang="ar">{tx({ ar: 'اقتراح حيّاك حسب قواعد المشغّل: ', en: "HAYYAK's proposal from the operator's rules: " }, ui)}{proposal.priority_reason_ar}</p>
                  <label>{tx({ ar: 'الأولوية', en: 'Priority' }, ui)}
                    <select value={edits.priority} onChange={(e) => setEdits({ ...edits, priority: e.target.value as Priority })}>
                      {(Object.keys(PRIORITY_AR) as Priority[]).map((p) => <option key={p} value={p}>{ui === 'ar' ? PRIORITY_AR[p] : p}</option>)}
                    </select>
                  </label>
                  <label>{tx({ ar: 'القسم', en: 'Department' }, ui)}
                    <select value={edits.department} onChange={(e) => setEdits({ ...edits, department: e.target.value })}>
                      {Object.entries(DEPARTMENTS).map(([k, v]) => <option key={k} value={k}>{ui === 'ar' ? v : k}</option>)}
                    </select>
                  </label>
                  <label>{tx({ ar: 'الملخص (عربي)', en: 'Summary (Arabic)' }, ui)}
                    <textarea dir="rtl" lang="ar" rows={3} value={edits.summary_ar} onChange={(e) => setEdits({ ...edits, summary_ar: e.target.value })} />
                  </label>
                  <label>{tx({ ar: 'لماذا لم تُحل', en: 'Why it is unresolved' }, ui)}
                    <textarea dir="rtl" lang="ar" rows={2} value={edits.unresolved_reason_ar} onChange={(e) => setEdits({ ...edits, unresolved_reason_ar: e.target.value })} />
                  </label>
                  <label>{tx({ ar: 'الخطوات التالية', en: 'Next steps' }, ui)}
                    <textarea dir="rtl" lang="ar" rows={2} value={edits.next_steps_ar} onChange={(e) => setEdits({ ...edits, next_steps_ar: e.target.value })} />
                  </label>
                  <p className="ad-muted">{tx({ ar: `يُرفق تلقائيًا: لغة العميل (${LANG_NAME[proposal.language].ar})، المحادثة، الفحوص (${proposal.diagnostics.length})، ما جُرّب (${proposal.actions_tried.length})، نتيجة فحص الخط. متابعة خلال ${proposal.follow_up.first_update_within_hours} ساعة بلغة العميل (محاكاة).`, en: `Attached automatically: caller language (${LANG_NAME[proposal.language].en}), conversation, diagnostics (${proposal.diagnostics.length}), actions tried (${proposal.actions_tried.length}), line check. First update within ${proposal.follow_up.first_update_within_hours} h in the caller's language (simulated).` }, ui)}</p>
                  <div className="aw-actions">
                    <button type="button" className="cs-btn cs-btn-go" disabled={tkBusy} onClick={() => void submitTicket()}>{tkBusy ? '…' : tx({ ar: 'إرسال التذكرة', en: 'Submit ticket' }, ui)}</button>
                    <button type="button" className="ad-link" disabled={tkBusy} onClick={() => { setProposal(null); setEdits(null) }}>{tx({ ar: 'إلغاء', en: 'Cancel' }, ui)}</button>
                  </div>
                </div>
              )}

              {ticket && !proposal && (
                <div className="aw-tk-view">
                  <p className="aw-tk-head">
                    <b dir="ltr">{ticket.id}</b>
                    <span className={`ad-pill t-${ticket.status === 'resolved' || ticket.status === 'closed' ? 'ok' : 'warn'}`}>{ui === 'ar' ? STATUS_AR[ticket.status] : ticket.status}</span>
                    <span>{ui === 'ar' ? `${ticket.department_ar} · أولوية ${PRIORITY_AR[ticket.priority]} · خلال ${ticket.sla_hours} ساعة` : `${ticket.department} · ${ticket.priority} · ${ticket.sla_hours} h`}</span>
                  </p>
                  <p dir="rtl" lang="ar">{ticket.summary_ar}</p>
                  {ticket.edited_by_agent && ticket.edited_by_agent.length > 0 && <small className="ad-muted">{tx({ ar: 'عدّل الموظف: ', en: 'Edited by the agent: ' }, ui)}{ticket.edited_by_agent.join(', ')}</small>}
                  {ticket.resolution?.verified && <p className="aw-tk-ok">{tx({ ar: `تحقق المشغّل: الخط ${STATUS[ticket.resolution.line.status]?.ar ?? ticket.resolution.line.status}`, en: `Operator verified: line ${ticket.resolution.line.status}` }, ui)}</p>}
                  <div className="aw-actions">
                    {NEXT_STATUS[ticket.status].map((s) => (
                      <button key={s} type="button" className={s === 'resolved' ? 'cs-btn cs-btn-go' : 'ad-link'} disabled={tkBusy} onClick={() => void moveTicket(s)}>
                        → {ui === 'ar' ? STATUS_AR[s] : s}
                      </button>
                    ))}
                  </div>
                  <h3>{tx({ ar: 'رسائل المتابعة للعميل', en: 'Follow-ups to the caller' }, ui)} <em>· {tx({ ar: 'محاكاة، لا بوابة SMS/واتساب', en: 'simulated, no SMS/WhatsApp gateway' }, ui)}</em></h3>
                  <ol className="aw-tk-msgs">
                    {ticket.messages.map((m, i) => (
                      <li key={i}>
                        <p dir={dirOf(m.language)} lang={m.language}>{m.text}</p>
                        {m.language !== 'ar' && <p className="aw-tr" dir="rtl" lang="ar">{m.text_ar}</p>}
                      </li>
                    ))}
                  </ol>
                  <h3>{tx({ ar: 'سجل الحالة', en: 'Status history' }, ui)}</h3>
                  <ol className="aw-tk-hist">{ticket.status_history.map((h, i) => <li key={i}><span dir="ltr">{new Date(h.at).toLocaleTimeString()}</span> · {ui === 'ar' ? STATUS_AR[h.status] : h.status}{h.note ? ` · ${h.note}` : ''}</li>)}</ol>
                </div>
              )}
            </section>
          )}

          <section className="ad-card">
            <h2>{tx(T.why, ui)}</h2>
            <p className="ad-big" dir="rtl" lang="ar">{rec.escalationAr ?? '—'}</p>
            <h2 style={{ marginTop: 10 }}>{tx(T.next, ui)}</h2>
            <p dir="rtl" lang="ar">{rec.nextAr}</p>
          </section>

          <section className="ad-card">
            <div className="ad-card-head">
              <h2>{tx(T.line, ui)}</h2>
              <button type="button" className="ad-link" onClick={() => void refresh()} disabled={lineNow.busy}>↻</button>
            </div>
            <table className="ad-table">
              <thead><tr><th /><th>{tx(T.atTransfer, ui)}</th><th>{tx(T.now, ui)}</th></tr></thead>
              <tbody>
                <tr><th>{ui === 'ar' ? 'الحالة' : 'Status'}</th><td><span className={`ad-pill t-${st?.tone ?? 'warn'}`}>{st ? st[ui] : rec.line.status}</span></td><td>{nowSt ? <span className={`ad-pill t-${nowSt.tone}`}>{nowSt[ui]}</span> : lineNow.err ? '—' : '…'}</td></tr>
                <tr><th>{ui === 'ar' ? 'الرصيد' : 'Balance'}</th><td dir="ltr">{rec.line.balance_sar ?? '—'} SAR</td><td dir="ltr">{lineNow.line ? `${lineNow.line.balance_sar} SAR` : '…'}</td></tr>
                <tr><th>{ui === 'ar' ? 'البيانات' : 'Data'}</th><td dir="ltr">{gb(rec.line.data_mb_left)} GB</td><td dir="ltr">{lineNow.line ? `${gb(lineNow.line.data_mb_left)} GB` : '…'}</td></tr>
              </tbody>
            </table>
            <p dir="rtl" lang="ar" className="ad-muted">{rec.outageAr}</p>
          </section>

          <section className="ad-card">
            <h2>{tx(T.diag, ui)}</h2>
            <ul className="aw-diag" dir="rtl" lang="ar">{(rec.diagnostics ?? []).map((d, i) => <li key={i} className={`st-${d.state}`}>{d.ar}</li>)}</ul>
            <h2 style={{ marginTop: 10 }}>{tx(T.tried, ui)}</h2>
            <ol className="ad-tried" dir="rtl" lang="ar">{rec.triedAr.map((t, i) => <li key={i}>{t}</li>)}</ol>
          </section>

          <section className="ad-card">
            <h2>{tx(T.words, ui)} <em>· {L[ui]}</em></h2>
            <ol className="ad-words">
              {rec.words.map((w, i) => (
                <li key={i}>
                  <p className="ad-orig" dir={dirOf(w.lang)} lang={w.lang}>«{w.text}»</p>
                  {w.ar && w.lang !== 'ar' && <p className="ad-tr" dir="rtl" lang="ar">{w.ar}</p>}
                </li>
              ))}
            </ol>
          </section>

          <p className="cs-privacy">{tx(T.privacy, ui)}</p>
        </aside>
      </main>
    </div>
  )
}
