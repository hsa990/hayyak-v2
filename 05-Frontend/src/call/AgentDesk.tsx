// #/agent: what a human agent sees when HAYYAK transfers a call. Arabic RTL (the agent's language), English option.
// It reads the hand-off record the call simulation saved (same browser; another tab updates live) and re-reads the
// line from the operator simulator, so the agent starts from the caller's story, not "How can I help you?".
// All data is simulated. TODO: read voice hand-offs from the backend once they are stored as tickets (Obai/Khalid).
import { useEffect, useReducer, useState } from 'react'
import { api } from '../shared/api'
import type { OperatorLine } from '../shared/types'
import { Waves } from '../site/Art'
import { setOpsLang, useOpsLang, type OpsLang } from '../ops/opsLang'
import { LANG_NAME, RTL_LANGS } from './callScript'
import { readHandoff, type HandoffRecord } from './handoff'
import './call.css'
import './agent.css'

const T = {
  title: { ar: 'مكتب الموظف · تحويل من حيّاك', en: 'Agent desk · transfer from HAYYAK' },
  label: { ar: 'محاكاة · بيانات محاكاة · الصوت غير مبني', en: 'Simulation · simulated data · voice not built' },
  none: { ar: 'لا تحويلات بعد', en: 'No transfers yet' },
  noneHint: { ar: 'شغّل مكالمة «غير واضح مرتين» في محاكاة المكالمة، أو اضغط 0 في أي مكالمة.', en: 'Run the "Unclear twice" call in the call simulation, or press 0 in any call.' },
  toCall: { ar: 'افتح محاكاة المكالمة', en: 'Open the call simulation' },
  incoming: { ar: 'تحويل وارد من حيّاك', en: 'Incoming transfer from HAYYAK' },
  accept: { ar: 'استلام المكالمة', en: 'Accept the call' },
  connected: { ar: 'متصل بالعميل', en: 'Connected to the caller' },
  closed: { ar: 'أُغلقت الحالة', en: 'Case closed' },
  queue: { ar: 'الطابور', en: 'Queue' },
  inQueue: { ar: 'في الطابور منذ', en: 'Waiting for' },
  waited: { ar: 'انتظر في الطابور', en: 'Waited' },
  withHayyak: { ar: 'مع حيّاك', en: 'With HAYYAK' },
  sec: { ar: 'ث', en: 's' },
  before: { ar: 'من دون حيّاك: يبدأ الموظف بـ«كيف أقدر أخدمك؟» ويعيد العميل قصته.', en: 'Without HAYYAK: the agent starts with "How can I help you?" and the caller repeats the story.' },
  after: { ar: 'مع حيّاك: القصة أمامك قبل أن تقول «مرحبًا».', en: 'With HAYYAK: the story is on your screen before you say hello.' },
  summary: { ar: 'ملخص حيّاك', en: "HAYYAK's summary" },
  summaryNote: { ar: 'مُعدّ آليًا من المكالمة · راجعه قبل أي إجراء', en: 'Generated from the call, in Arabic (the agent language) · check before acting' },
  words: { ar: 'كلمات المتصل الأصلية', en: "The caller's original words" },
  tried: { ar: 'ما جرّبه حيّاك', en: 'What HAYYAK already tried' },
  next: { ar: 'الخطوة المقترحة', en: 'Suggested next step' },
  line: { ar: 'حالة الخط', en: 'Line status' },
  atTransfer: { ar: 'عند التحويل', en: 'At transfer' },
  now: { ar: 'الآن (من المشغّل)', en: 'Now (from the operator)' },
  refresh: { ar: 'تحديث', en: 'Refresh' },
  balance: { ar: 'الرصيد', en: 'Balance' },
  data: { ar: 'البيانات', en: 'Data' },
  plan: { ar: 'الباقة', en: 'Package' },
  status: { ar: 'الحالة', en: 'Status' },
  outage: { ar: 'الأعطال', en: 'Outages' },
  lang: { ar: 'لغة المتصل', en: "Caller's language" },
  prefer: { ar: 'يُفضّل موظف يتحدث', en: 'Prefer an agent who speaks' },
  reason: { ar: 'سبب الاتصال', en: 'Reason for the call' },
  privacy: { ar: 'لا جواز ولا جنسية ولا بصمة: رمز اللغة وحالة الخط والمشكلة فقط.', en: 'No passport, nationality or biometrics: only a language code, the line status and the problem.' },
  close: { ar: 'إغلاق الحالة: حُلّت', en: 'Close the case: resolved' },
  newCall: { ar: 'مكالمة جديدة في المحاكاة', en: 'New call in the simulation' },
  fallback: { ar: 'بيانات بديلة (الخادم لم يكن متاحًا أثناء المكالمة)', en: 'Fallback data (server was unreachable during the call)' },
}
const tx = (o: { ar: string; en: string }, l: OpsLang) => o[l]
const STATUS: Record<string, { ar: string; en: string; tone: 'ok' | 'warn' | 'bad' }> = {
  active: { ar: 'نشط', en: 'Active', tone: 'ok' },
  low_balance: { ar: 'رصيد منخفض', en: 'Low balance', tone: 'warn' },
  not_activated: { ar: 'غير مفعّل', en: 'Not activated', tone: 'warn' },
  suspended: { ar: 'موقوف', en: 'Suspended', tone: 'bad' },
}
const gb = (mb: number | null) => (mb === null ? '—' : (mb / 1024).toFixed(1))
type Stage = 'incoming' | 'connected' | 'closed'

export default function AgentDesk() {
  const ui = useOpsLang()
  const [rec, setRec] = useState<HandoffRecord | null>(readHandoff)
  const [stage, setStage] = useState<Stage>('incoming')
  const [acceptedAt, setAcceptedAt] = useState<number | null>(null)
  const [live, setLive] = useState<{ line?: OperatorLine; ms?: number; err?: boolean; busy?: boolean }>({})
  const [, tick] = useReducer((x: number) => x + 1, 0)

  useEffect(() => {
    document.documentElement.lang = ui
    document.documentElement.dir = ui === 'ar' ? 'rtl' : 'ltr'
    document.title = ui === 'ar' ? 'حيّاك · مكتب الموظف' : 'HAYYAK · Agent desk'
  }, [ui])

  // A new transfer (this tab or another tab) replaces the current one and rings again
  useEffect(() => {
    const reload = () => { setRec(readHandoff()); setStage('incoming'); setAcceptedAt(null); setLive({}) }
    const onStorage = (e: StorageEvent) => { if (e.key === 'hayyak.handoff.latest') reload() }
    window.addEventListener('hayyak:handoff', reload)
    window.addEventListener('storage', onStorage)
    const t = window.setInterval(tick, 1000)
    return () => { window.removeEventListener('hayyak:handoff', reload); window.removeEventListener('storage', onStorage); window.clearInterval(t) }
  }, [])

  async function refresh() {
    if (!rec?.msisdnRaw) return
    setLive((l) => ({ ...l, busy: true }))
    const t0 = performance.now()
    try {
      const line = await api.getLine(rec.msisdnRaw)
      setLive({ line, ms: Math.round(performance.now() - t0) })
    } catch {
      setLive({ err: true })
    }
  }
  useEffect(() => { void refresh() }, [rec?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const head = (
    <header className="cs-head">
      <a className="cs-brand" href="#/" aria-label="HAYYAK"><Waves className="cs-waves" /><span className="cs-word">حيّاك</span></a>
      <div className="cs-head-title">
        <h1>{tx(T.title, ui)}</h1>
        <span className="cs-sim" role="note">{tx(T.label, ui)} <span className="cs-sim-2">· {ui === 'ar' ? T.label.en : T.label.ar}</span></span>
      </div>
      <div className="cs-head-tools">
        <a className="cs-lang" href="#/call">{tx(T.newCall, ui)}</a>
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

  const waited = Math.max(0, Math.round(((acceptedAt ?? Date.now()) - new Date(rec.at).getTime()) / 1000))
  const talk = acceptedAt ? Math.max(0, Math.round((Date.now() - acceptedAt) / 1000)) : 0
  const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  const st = STATUS[rec.line.status]
  const nowLine = live.line
  const nowSt = nowLine ? STATUS[nowLine.status] : undefined
  const langName = LANG_NAME[rec.language]

  return (
    <div className="cs ad" dir={ui === 'ar' ? 'rtl' : 'ltr'} lang={ui}>
      {head}

      <section className={`ad-banner is-${stage}`} aria-live="polite">
        <div className="ad-banner-main">
          <span className="ad-banner-k">{stage === 'incoming' ? tx(T.incoming, ui) : stage === 'connected' ? tx(T.connected, ui) : tx(T.closed, ui)}</span>
          <b>{ui === 'ar' ? rec.queueAr : rec.queueEn}</b>
          <span className="ad-meta">
            <span dir="ltr">{rec.msisdn}</span>
            <span>{tx(T.lang, ui)}: {langName[ui]}</span>
            <span>{tx(T.withHayyak, ui)}: <bdi>{rec.durationSec}</bdi> {tx(T.sec, ui)}</span>
            <span>{tx(stage === 'incoming' ? T.inQueue : T.waited, ui)}: <span dir="ltr">{mmss(waited)}</span></span>
            <span dir="ltr">{rec.id}</span>
          </span>
        </div>
        {stage === 'incoming' && <button type="button" className="cs-btn ad-accept" onClick={() => { setStage('connected'); setAcceptedAt(Date.now()) }}>📞 {tx(T.accept, ui)}</button>}
        {stage === 'connected' && <span className="ad-timer" dir="ltr">{mmss(talk)}</span>}
      </section>

      <p className="ad-compare">
        <span className="ad-before">{tx(T.before, ui)}</span>
        <span className="ad-after">{tx(T.after, ui)}</span>
      </p>

      <main className="ad-grid">
        <div className="ad-main">
          <section className="ad-card ad-summary">
            <h2>{tx(T.summary, ui)}</h2>
            <p className="ad-summary-text" dir="rtl" lang="ar">{rec.summaryAr}</p>
            <small>{tx(T.summaryNote, ui)}</small>
          </section>

          <section className="ad-card">
            <h2>{tx(T.words, ui)} <em>· {langName[ui]}</em></h2>
            {rec.words.length === 0 ? <p className="ad-muted">—</p> : (
              <ol className="ad-words">
                {rec.words.map((w, i) => (
                  <li key={i}>
                    <p className="ad-orig" dir={RTL_LANGS.includes(w.lang) ? 'rtl' : 'ltr'} lang={w.lang}>«{w.text}»</p>
                    {w.ar && w.lang !== 'ar' && <p className="ad-tr" dir="rtl" lang="ar">{w.ar}</p>}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="ad-card">
            <h2>{tx(T.tried, ui)}</h2>
            <ol className="ad-tried" dir="rtl" lang="ar">
              {rec.triedAr.map((t, i) => <li key={i}>{t}</li>)}
            </ol>
          </section>

          <section className="ad-card ad-next">
            <h2>{tx(T.next, ui)}</h2>
            <p dir="rtl" lang="ar">{rec.nextAr}</p>
            {stage === 'connected' && <button type="button" className="cs-btn cs-btn-go" onClick={() => setStage('closed')}>{tx(T.close, ui)}</button>}
          </section>
        </div>

        <aside className="ad-side">
          <section className="ad-card">
            <h2>{tx(T.reason, ui)}</h2>
            <p className="ad-big" dir="rtl" lang="ar">{rec.reasonAr}</p>
          </section>

          <section className="ad-card">
            <div className="ad-card-head">
              <h2>{tx(T.line, ui)}</h2>
              <button type="button" className="ad-link" onClick={() => void refresh()} disabled={live.busy}>{tx(T.refresh, ui)}</button>
            </div>
            <table className="ad-table">
              <thead><tr><th /><th>{tx(T.atTransfer, ui)}</th><th>{tx(T.now, ui)}</th></tr></thead>
              <tbody>
                <tr><th>{tx(T.status, ui)}</th><td><span className={`ad-pill t-${st?.tone ?? 'warn'}`}>{st ? st[ui] : rec.line.status}</span></td><td>{nowSt ? <span className={`ad-pill t-${nowSt.tone}`}>{nowSt[ui]}</span> : live.err ? '—' : '…'}</td></tr>
                <tr><th>{tx(T.balance, ui)}</th><td dir="ltr">{rec.line.balance_sar ?? '—'} SAR</td><td dir="ltr">{nowLine ? `${nowLine.balance_sar} SAR` : '…'}</td></tr>
                <tr><th>{tx(T.data, ui)}</th><td dir="ltr">{gb(rec.line.data_mb_left)} GB</td><td dir="ltr">{nowLine ? `${gb(nowLine.data_mb_left)} GB` : '…'}</td></tr>
                <tr><th>{tx(T.plan, ui)}</th><td colSpan={2}>{nowLine?.plan ?? rec.line.plan}</td></tr>
              </tbody>
            </table>
            <small className="ad-muted">{live.ms !== undefined ? <>GET /operator/lines · <span dir="ltr">{live.ms} ms</span></> : live.err ? '—' : ''}{rec.line.source === 'fallback' && <> · {tx(T.fallback, ui)}</>}</small>
          </section>

          <section className="ad-card">
            <h2>{tx(T.outage, ui)}</h2>
            <p dir="rtl" lang="ar">{rec.outageAr}</p>
          </section>

          <section className="ad-card">
            <h2>{tx(T.lang, ui)}</h2>
            <p><b>{langName[ui]}</b> <span className="ad-muted">· {langName.native} · <span dir="ltr">{rec.language}</span></span></p>
            <p className="ad-muted">{tx(T.prefer, ui)} {langName[ui]}</p>
          </section>

          <p className="cs-privacy">{tx(T.privacy, ui)}</p>
        </aside>
      </main>
    </div>
  )
}
