// The Hayyak visitor app: the same agent as WhatsApp and SMS, plus a live view of the visitor's own line.
// Everything here is in the visitor's language; the host never sees this screen.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { api } from '../../shared/api'
import type { LineStatus, Plan } from '../../shared/types'
import { usePolling } from '../../shared/usePolling'
import { DEPART_TEXT } from './departText'
import { APP_TEXT, fill, staffNote, type AppLang } from './appText'
import { CALL_TEXT } from './callText'
import { PASS_TEXT } from './passText'
import type { Persona } from './personas'
import './app.css'

export type AppTab = 'home' | 'chat' | 'help'

/** A Hayyak message that arrived without the visitor asking (from GET /agent/messages) */
export interface PushedMessage {
  id: string
  text: string
  sentAt: string
}

const LANGUAGE_AR: Record<AppLang, string> = { id: 'الإندونيسية', ur: 'الأردية', en: 'الإنجليزية' }

const ICON: Record<string, string> = {
  home: 'M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12',
  wifi: 'M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01',
  wifiOff: 'M2 8.8a15 15 0 0 1 4.2-2.8M10.7 5.1A15 15 0 0 1 22 8.8M5 12.5a10 10 0 0 1 5-2.7M16.2 11a10 10 0 0 1 2.8 1.5M8.5 16a5 5 0 0 1 7 0M12 19.5h.01M3 3l18 18',
  plus: 'M12 5v14M5 12h14',
  sms: 'M4 5h16v11H8l-4 4zM8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01',
  check: 'M20 6 9 17l-5-5',
  shield: 'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4',
  card: 'M3 6h18v12H3zM7 10h.01M11 10h6M7 14h10',
  sim: 'M7 3h7l5 5v13H7zM10 12h4v5h-4z',
  bars: 'M5 20v-4M10 20v-8M15 20V8M20 20V4',
  wallet: 'M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM3 7l3-4h11v4M16 14h.01',
  pause: 'M9 5v14M15 5v14',
  arrow: 'M9 6l6 6-6 6',
  plane: 'M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
}

function Ico({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICON[name]} />
    </svg>
  )
}

const TONE: Record<LineStatus, string> = { active: 'ok', low_balance: 'low', not_activated: 'inactive', suspended: 'suspended' }
/** Semantic tone of the pass: ok, needs attention, or failure */
const PASS_TONE: Record<LineStatus | 'no_balance', 'ok' | 'warn' | 'bad'> = { active: 'ok', low_balance: 'warn', no_balance: 'bad', not_activated: 'warn', suspended: 'bad' }

const gb = (mb: number) => (mb <= 0 ? '0' : (mb / 1024).toFixed(1))


export default function VisitorApp(props: {
  persona: Persona
  pushed: PushedMessage | null
  chat: ReactNode
  tab: AppTab
  onTab: (t: AppTab) => void
  onAsk: (text: string) => void
  onOpenSms: () => void
  onOpenCall: () => void
  /** Local time in the visitor's scene */
  clock?: string
}) {
  const { persona, pushed, chat, tab, onTab, onAsk, onOpenSms, onOpenCall, clock = '9:41' } = props
  const t = APP_TEXT[persona.lang]
  const pt = PASS_TEXT[persona.lang]
  const dt = DEPART_TEXT[persona.lang]
  const firstName = persona.id === 'aslam' ? persona.name.split(' ')[1] : persona.name.split(' ')[0]

  const { data, refresh } = usePolling(() => api.getLine(persona.msisdn), [persona.msisdn])
  const line = data?.msisdn === persona.msisdn ? data : null

  const [sheet, setSheet] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sheetError, setSheetError] = useState(false)
  const [restored, setRestored] = useState<number | null>(null)
  // Guardianship (report: the campaign, family or host company helps on the visitor's behalf, with consent)
  const [consent, setConsent] = useState(true)
  const [consentSheet, setConsentSheet] = useState(false)
  const [consentError, setConsentError] = useState(false)
  const [hostHelp, setHostHelp] = useState<number | null>(null)
  const seenEvents = useRef<string | null>(null)
  const [banner, setBanner] = useState<PushedMessage | null>(null)
  const [unread, setUnread] = useState(0)
  const seen = useRef(new Set<string>())
  const tabRef = useRef(tab)
  tabRef.current = tab

  // A fresh proactive message pops in like a phone notification; older ones only count as read history
  useEffect(() => {
    if (!pushed || seen.current.has(pushed.id)) return
    seen.current.add(pushed.id)
    if (Date.now() - Date.parse(pushed.sentAt) > 30_000) return
    if (tabRef.current !== 'chat') {
      setUnread((n) => n + 1)
      setBanner(pushed)
    }
  }, [pushed])

  useEffect(() => {
    if (!banner) return
    const id = window.setTimeout(() => setBanner(null), 7000)
    return () => window.clearTimeout(id)
  }, [banner])

  useEffect(() => {
    if (tab === 'chat') setUnread(0)
  }, [tab])

  // When the host tops up on the visitor's behalf, tell the visitor in their own language
  const events = usePolling(() => api.getDemoEvents(), [])
  useEffect(() => {
    if (!events.data) return
    const mine = events.data.find((e) => e.msisdn === persona.msisdn && e.type === 'topup')
    const key = mine ? `${mine.at}|${mine.source}` : ''
    if (seenEvents.current === null) { seenEvents.current = key; return } // ignore history on first load
    if (!mine || key === seenEvents.current) return
    seenEvents.current = key
    if (mine.source === 'host') setHostHelp(Math.round(mine.after.balance_sar - mine.before.balance_sar))
  }, [events.data, persona.msisdn])
  useEffect(() => {
    if (hostHelp === null) return
    const id = window.setTimeout(() => setHostHelp(null), 10000)
    return () => window.clearTimeout(id)
  }, [hostHelp])

  const changeConsent = async (next: boolean) => {
    setConsentError(false)
    try {
      await api.setConsent(persona.msisdn, next)
      setConsent(next)
      setConsentSheet(false)
    } catch {
      setConsentError(true)
    }
  }

  // The "restored" confirmation stays long enough to read, then the pass returns to its normal state
  useEffect(() => {
    if (restored === null) return
    const id = window.setTimeout(() => setRestored(null), 8000)
    return () => window.clearTimeout(id)
  }, [restored])

  const status: LineStatus = line?.status ?? 'active'
  const noBalance = status === 'low_balance' && (line?.balance_sar ?? 0) <= 0
  const statusKey = noBalance ? 'no_balance' : status
  const canTopup = status === 'active' || status === 'low_balance'
  // Plan allowance from the operator's catalogue, for the usage bar telecom self-care apps show
  const [plans, setPlans] = useState<Plan[]>([])
  useEffect(() => { api.getPlans().then(setPlans).catch(() => setPlans([])) }, [])
  const allowance = plans.find((p) => p.name === line?.plan)?.data_gb
  const usedPct = line && allowance ? Math.max(0, Math.min(100, (100 * line.data_mb_left) / (allowance * 1024))) : 0
  const departing = status === 'active' && persona.planDaysLeft !== undefined && persona.planDaysLeft <= 3

  const closeSheet = () => { setSheet(false); setSheetError(false) }

  // Only the operator changes the line, and only after the visitor's explicit yes in the sheet
  const topup = async () => {
    setBusy(true)
    setSheetError(false)
    try {
      const after = await api.operatorTopup(persona.msisdn, 30)
      setRestored(after.balance_sar)
      setSheet(false)
      refresh()
    } catch {
      setSheetError(true)
    } finally {
      setBusy(false)
    }
  }

  const openChat = () => onTab('chat')
  const ask = (text: string) => { onTab('chat'); onAsk(text) }

  return (
    <div className={`app tone-${TONE[status]}`} dir={t.dir} lang={persona.lang}>
      <div className="phone-status app-status" dir="ltr">
        <span>{clock}</span>
        <span className="notch" />
        {/* No SIM service yet: the visitor is on airport Wi-Fi */}
        <span>{status === 'not_activated' || status === 'suspended' ? '○○○○ Wi‑Fi ▮' : '●●●● 5G ▮'}</span>
      </div>
      {banner && (
        <button className="push" onClick={() => { setBanner(null); openChat() }}>
          <span className="push-icon" aria-hidden>ح</span>
          <span className="push-body">
            <span className="push-top"><strong>Hayyak</strong><span>{t.now}</span></span>
            <span className="push-text" dir="auto">{banner.text}</span>
          </span>
        </button>
      )}

      <div className={`app-screen app-${tab}`}>
        {tab === 'home' && (
          <div className="app-home">
            <header className="app-top">
              <div className="brand">
                <span className="brand-mark" aria-hidden>ح</span>
                <span className="brand-name">Hayyak</span>
              </div>
              <span className="app-num" dir="ltr">{persona.flag} {persona.msisdn}</span>
            </header>
            <h1 className="hello">{fill(t.hello, { name: firstName })}</h1>

            {/* The connectivity pass: one structure for every state.
                Is it working? How much is left? Until when? What is wrong? What next? */}
            <section className={`pass pass-${PASS_TONE[statusKey]}`} aria-live="polite">
              <div className="pass-head">
                <span className="pass-state"><span className="pass-dot" aria-hidden />{line ? t.status[statusKey] : pt.noLine}</span>
                <span className="pass-plan" dir="ltr">{line?.plan ?? ''}</span>
              </div>

              <div className="pass-data">
                <span className="pass-label">{pt.dataLeft}</span>
                <span className="pass-big" dir="ltr">{line ? gb(line.data_mb_left) : '–'}<small> GB</small></span>
                {line && allowance !== undefined && (
                  <>
                    <span className="meter" aria-hidden><span style={{ width: `${usedPct}%` }} /></span>
                    <span className="pass-of" dir="ltr">{fill(pt.of, { n: allowance })}</span>
                  </>
                )}
              </div>

              <dl className="pass-facts">
                <div><dt>{t.balance}</dt><dd dir="ltr">{line ? line.balance_sar : '–'} SAR</dd></div>
                {persona.planDaysLeft !== undefined && status === 'active'
                  ? <div><dt>{t.plan}</dt><dd>{fill(pt.validFor, { n: persona.planDaysLeft })}</dd></div>
                  : <div><dt>{t.plan}</dt><dd dir="ltr">{line?.plan ?? '–'}</dd></div>}
              </dl>

              {line && <p className="pass-note">{t.statusSub[statusKey]}</p>}

              {/* Recovery: detected → your approval → restored */}
              {line && (status === 'low_balance' || restored) && (
                <ol className="track" aria-label={pt.track.join(' → ')}>
                  {pt.track.map((label, i) => {
                    const step = restored ? 3 : sheet ? 2 : 1
                    return <li key={i} className={i < step ? 'track-done' : i === step ? 'track-now' : ''}><span aria-hidden />{label}</li>
                  })}
                </ol>
              )}

              {restored && (
                <p className="pass-restored" role="status"><Ico name="check" size={18} />{fill(pt.restored, { b: restored })}</p>
              )}

              {hostHelp !== null && (
                <p className="pass-restored" role="status"><Ico name="check" size={18} />{fill(pt.hostTopped, { g: pt.group, a: hostHelp })}</p>
              )}

              {line && !restored && status === 'not_activated' && (
                <>
                  <ol className="steps">
                    {t.steps.map((st, i) => (
                      <li key={i} className={i === 0 ? 'step done' : i === 1 ? 'step current' : 'step'}>
                        <span className="step-dot">{i === 0 ? <Ico name="check" size={14} /> : i + 1}</span>
                        <span>{st}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="privacy"><Ico name="shield" size={16} />{t.privacy}</p>
                  <button className="btn btn-primary btn-block" onClick={() => onTab('help')}>{t.showStaff}</button>
                </>
              )}
              {line && !restored && status === 'low_balance' && (
                <button className="btn btn-primary btn-block" onClick={() => setSheet(true)}>{t.topupBtn}</button>
              )}
              {line && !restored && status === 'suspended' && (
                <button className="btn btn-primary btn-block" onClick={openChat}>{t.talk}</button>
              )}
              {/* Who can help on my behalf, what they see, and how to stop it */}
              {line && (
                <div className={consent ? 'guard' : 'guard guard-off'}>
                  <Ico name="shield" size={16} />
                  <span>{consent ? fill(pt.supportedBy, { g: pt.group }) : fill(pt.stopped, { g: pt.group })}</span>
                  {consent
                    ? <button className="guard-btn" onClick={() => setConsentSheet(true)}>{pt.stop}</button>
                    : <button className="guard-btn" onClick={() => changeConsent(true)}>{pt.resume}</button>}
                </div>
              )}
              {!consentSheet && consentError && <p className="sheet-error" role="alert">{pt.notAvailable}</p>}
            </section>

            {line && departing && (
              <section className="depart" aria-live="polite">
                <div className="depart-head">
                  <span className="depart-icon"><Ico name="plane" /></span>
                  <div>
                    <h2>{fill(dt.title, { n: persona.planDaysLeft ?? 0 })}</h2>
                    <p>{fill(dt.body, { b: line.balance_sar })}</p>
                  </div>
                </div>
                <ul className="depart-tips">
                  {dt.tips.map((tip, i) => <li key={i}><Ico name="check" size={14} />{tip}</li>)}
                </ul>
                <div className="depart-actions">
                  <button className="btn btn-secondary" onClick={() => ask(dt.balanceMsg)}>{dt.checkBalance}</button>
                  <button className="btn btn-secondary" onClick={() => setSheet(true)}>{dt.addBalance}</button>
                </div>
              </section>
            )}

            <h3 className="section-title">{pt.help}</h3>
            <div className="rows">
              <button className="row" onClick={openChat}><Ico name="chat" /><span>{t.qChat}</span><span className="flip row-go"><Ico name="arrow" size={18} /></span></button>
              <button className="row" onClick={() => ask(t.internetMsg)}><Ico name="wifiOff" /><span>{t.qInternet}</span><span className="flip row-go"><Ico name="arrow" size={18} /></span></button>
              <button className="row" onClick={() => setSheet(true)} disabled={!canTopup}><Ico name="plus" /><span>{t.qTopup}</span><span className="flip row-go"><Ico name="arrow" size={18} /></span></button>
              <button className="row" onClick={() => onTab('help')}><Ico name="sms" /><span>{t.qOffline}</span><span className="flip row-go"><Ico name="arrow" size={18} /></span></button>
            </div>
          </div>
        )}

        {tab === 'chat' && (
          <div className="app-chat">
            <header className="app-chat-head">
              <span className="brand-mark" aria-hidden>ح</span>
              <div>
                <strong>Hayyak</strong>
                <span>{t.chatSub}</span>
              </div>
              <span className="online-dot" aria-hidden />
            </header>
            {chat}
          </div>
        )}

        {tab === 'help' && (
          <div className="app-help">
            <h1 className="hello">{t.helpTitle}</h1>
            <p className="help-sub">{t.helpSub}</p>

            <section className="help-card">
              <span className="q-icon q-ink"><Ico name="sms" /></span>
              <div>
                <h2>{t.smsTitle}</h2>
                <p>{t.smsBody}</p>
              </div>
              <button className="btn btn-dark" onClick={onOpenSms}>{t.smsBtn}<span className="flip"><Ico name="arrow" size={16} /></span></button>
            </section>

            <section className="help-card">
              <span className="q-icon q-green"><Ico name="phone" /></span>
              <div>
                <h2>{CALL_TEXT[persona.lang].idleTitle} · 900</h2>
                <p>{CALL_TEXT[persona.lang].idleSub}</p>
              </div>
              <button className="btn btn-primary" onClick={onOpenCall}>{CALL_TEXT[persona.lang].call}<span className="flip"><Ico name="arrow" size={16} /></span></button>
            </section>

            <section className="staff-card">
              <div className="staff-head">
                <Ico name="card" size={18} />
                <div>
                  <h2>{t.staffTitle}</h2>
                  <p>{t.staffSub}</p>
                </div>
              </div>
              <div className="staff-note" dir="rtl" lang="ar">
                <span className="staff-for">للموظف</span>
                {line ? staffNote(line.status, line.balance_sar, line.msisdn, LANGUAGE_AR[persona.lang]) : '…'}
              </div>
            </section>
          </div>
        )}
      </div>

      <nav className="tabbar" aria-label="Hayyak">
        {(['home', 'chat', 'help'] as AppTab[]).map((k) => (
          <button key={k} className={tab === k ? 'tab-btn tab-on' : 'tab-btn'} onClick={() => onTab(k)} aria-current={tab === k}>
            <span className="tab-icon">
              <Ico name={k === 'home' ? 'home' : k === 'chat' ? 'chat' : 'wifiOff'} size={22} />
              {k === 'chat' && unread > 0 && <span className="badge-dot">{unread}</span>}
            </span>
            {t.tabs[k]}
          </button>
        ))}
      </nav>

      {consentSheet && line && (
        <div className="sheet-wrap" onClick={() => setConsentSheet(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="consent-title" onClick={(e) => e.stopPropagation()}>
            <span className="grabber" />
            <h2 id="consent-title">{fill(pt.stopTitle, { g: pt.group })}</h2>
            <p>{fill(pt.stopBody, { g: pt.group })}</p>
            {consentError && <p className="sheet-error" role="alert">{pt.notAvailable}</p>}
            <button className="btn btn-primary btn-block" onClick={() => changeConsent(false)}>{pt.stopYes}</button>
            <button className="btn btn-ghost btn-block" onClick={() => { setConsentSheet(false); setConsentError(false) }}>{t.sheetNo}</button>
          </div>
        </div>
      )}

      {sheet && line && (
        <div className="sheet-wrap" onClick={() => !busy && closeSheet()}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" onClick={(e) => e.stopPropagation()}>
            <span className="grabber" />
            <h2 id="sheet-title">{t.sheetTitle}</h2>
            <p>{fill(t.sheetBody, { msisdn: line.msisdn, b: line.balance_sar + 30 })}</p>
            <p className="sheet-note">{pt.sheetNote}</p>
            {sheetError && <p className="sheet-error" role="alert">{t.failed}</p>}
            <button className="btn btn-primary btn-block" onClick={topup} disabled={busy}>{busy ? '…' : sheetError ? pt.retry : t.sheetYes}</button>
            <button className="btn btn-ghost btn-block" onClick={closeSheet} disabled={busy}>{t.sheetNo}</button>
          </div>
        </div>
      )}
    </div>
  )
}
