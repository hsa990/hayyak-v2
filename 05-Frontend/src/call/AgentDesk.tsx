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
import { addTurn, endSession, loadSession, onSession, openSession, setState, type LiveSession, type LiveTurn } from './live'
import { AGENT_QUICK, SOURCE_LABEL, browserPairState, browserTranslatorPresent, translate, warmUp } from './translate'
import { lastListenError, listen, speak, stopListening, stopSpeaking, sttSupported, ttsSupported } from './voice'
import './call.css'
import './agent.css'

const T = {
  title: { ar: 'مساحة الموظف · مكالمة محوّلة من حيّاك', en: 'Agent workspace · call transferred by HAYYAK' },
  label: { ar: 'صوت وترجمة داخل المتصفح بالتناوب · ليس اتصالًا هاتفيًا (SIP) · بيانات محاكاة', en: 'Browser voice and turn-based translation · not SIP telephony · simulated data' },
  none: { ar: 'لا تحويلات بعد', en: 'No transfers yet' },
  noneHint: { ar: 'شغّل مكالمة في محاكاة المكالمة واضغط 0، أو مكالمة «غير واضح مرتين».', en: 'Run a call in the call simulation and press 0, or the "Unclear twice" call.' },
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

/** Copilot: rule-based suggestions from what HAYYAK already knows (no model, works offline) */
function copilotTips(rec: HandoffRecord, line: OperatorLine | undefined): Tip[] {
  const d = (rec.diagnostics ?? []).map((x) => x.ar).join(' ')
  const tips: Tip[] = []
  tips.push({ ar: 'لا تسأل العميل عن مشكلته من جديد: الملخص وكلماته الأصلية أمامك.', en: "Don't ask the caller to repeat: the summary and their own words are on screen." })
  if (rec.intent === 'internet' || /إنترنت|البيانات/.test(rec.reasonAr)) {
    tips.push({ ar: 'الرصيد والتفعيل والإعدادات فُحصت سلفًا؛ لا تعد فحصها.', en: 'Balance, activation and settings are already checked; skip them.', done: /الرصيد|التفعيل/.test(d) })
    if (/عطل:/.test(rec.outageAr)) tips.push({ ar: 'يوجد عطل في منطقته: أعطه موعد الإصلاح ولا تعرض أي شراء.', en: 'There is an outage near them: give the fix time, offer nothing for sale.' })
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
  const [, tick] = useReducer((x: number) => x + 1, 0)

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
        if (ar) void speak(ar, 'ar')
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
    warmUp('ar', rec.language); warmUp(rec.language, 'ar')
    void browserPairState('ar', rec.language).then(setPair)
  }

  async function sendAgent(text: string, via: LiveTurn['via']) {
    const s = live && rec ? loadSession(rec.id) ?? live : null
    if (!s || !rec || !text.trim() || s.state !== 'connected') return
    setBusy(true)
    const tr = await translate(text.trim(), 'ar', rec.language)
    setBusy(false)
    if (tr.source === 'failed') {
      setNotes((n) => [...n, { ar: `تعذّرت الترجمة (${tr.error}). أُرسل النص الأصلي، واقترح مترجمًا بشريًا أو ردًا جاهزًا.`, en: `Translation failed (${tr.error}). Original text sent; offer a human interpreter or use a quick reply.`, tone: 'warn' }])
    }
    setLive(addTurn(s, { from: 'agent', text: text.trim(), lang: 'ar', tr: rec.language === 'ar' ? undefined : tr, via }))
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
                {t.tr && <small className={`aw-src is-${t.tr.source}`}>{tx(SOURCE_LABEL[t.tr.source], ui)} · <span dir="ltr">{t.tr.ms} ms</span></small>}
              </div>
            ))}
            {notes.map((n, i) => <div key={`n${i}`} className={`cs-turn is-system${n.tone === 'warn' ? ' is-warn' : ''}`}>{tx(n, ui)}</div>)}
          </div>

          {connected && (
            <div className="aw-compose">
              <div className="aw-quick" aria-label={tx(T.quick, ui)}>
                {AGENT_QUICK.map((q) => <button key={q.label} type="button" disabled={busy} onClick={() => void sendAgent(q.ar, 'quick')}>⚡ {q.label}</button>)}
              </div>
              <div className="aw-row">
                {sttSupported() && <button type="button" className={`cs-btn cs-btn-speak${listening.current ? ' is-on' : ''}`} onClick={() => void mic()}>{listening.current ? `⏹ ${tx(T.listening, ui)}` : `🎤 ${tx(T.mic, ui)}`}</button>}
                <input dir="rtl" lang="ar" value={draft} placeholder={tx(T.type, ui)} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void sendAgent(draft, 'typed') }} />
                <button type="button" className="cs-btn cs-btn-go" disabled={busy || !draft.trim()} onClick={() => void sendAgent(draft, 'typed')}>{busy ? '…' : tx(T.send, ui)}</button>
              </div>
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
              <button type="button" className="ad-link" disabled title={tx({ ar: 'الخطوة التالية: تذاكر عبر الخادم', en: 'Next step: backend tickets' }, ui)}>🎫 {tx(T.ticket, ui)}</button>
              <button type="button" className="cs-btn cs-btn-go" onClick={() => void resolveCase()} disabled={!connected}>✓ {tx(T.resolve, ui)}</button>
            </div>
          </section>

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
