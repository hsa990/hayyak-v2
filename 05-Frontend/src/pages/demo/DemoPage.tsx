// Presenter panel ("تحكم العرض"), used by whoever drives the live demo. Owner: Khalid.
//
// How it works:
// - Every button goes through the one API client (src/shared/api.ts): api.demoEvent / api.demoReset.
//   The same calls hit the fake data (VITE_USE_MOCK) or Obai's backend, so the panel works on both.
// - The three persona lines are polled every 2 s with the shared usePolling hook, and refreshed right
//   after each button, so the presenter sees the effect before the judges' screen does.
// - The operator log (GET /demo/events) shows who changed a line and through which channel.
//   It is the proof that a top-up happened once and only after the visitor's yes (source "agent").
// - Reset needs a second tap within 4 s, so a slip of the mouse can't wipe the story mid-demo.
// - No animations or timers beyond the 2 s poll: the screen shares the GPU with the model (Issue #21).
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, USE_MOCK } from '../../shared/api'
import { PERSONAS } from '../../shared/types'
import type { DemoEventType, OperatorLine } from '../../shared/types'
import { StatusBadge } from '../../shared/StatusBadge'
import { usePolling } from '../../shared/usePolling'
import { EVENT_LABEL, SOURCE_LABEL, STEPS } from './steps'
import './demo.css'

interface LogEntry {
  id: number
  at: Date
  label: string
  ok: boolean
  detail?: string
}

const MSISDNS = Object.values(PERSONAS)
const RESET_CONFIRM_MS = 4000
const time = (d: Date) => d.toLocaleTimeString('en-GB', { hour12: false })

/** Clipboard API needs a secure context; on a LAN address fall back to a hidden textarea. */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return
  } catch { /* fall through */ }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  document.execCommand('copy')
  ta.remove()
}

function LineState({ line }: { line?: OperatorLine }) {
  if (!line) return <span className="demo-muted">…</span>
  return (
    <span className="demo-line">
      <StatusBadge status={line.status} />
      <span dir="ltr">{line.balance_sar} SAR</span>
    </span>
  )
}

export default function DemoPage() {
  const lines = usePolling(async () => {
    const all = await Promise.all(MSISDNS.map((m) => api.getLine(m)))
    return Object.fromEntries(all.map((l) => [l.msisdn, l])) as Record<string, OperatorLine>
  })
  const events = usePolling(() => api.getDemoEvents())

  const [log, setLog] = useState<LogEntry[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [armed, setArmed] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const nextId = useRef(1)
  const disarm = useRef<number>()

  useEffect(() => () => window.clearTimeout(disarm.current), [])

  const run = useCallback(async (key: string, label: string, call: () => Promise<unknown>) => {
    if (busy) return
    setBusy(key)
    let entry: LogEntry
    try {
      await call()
      entry = { id: nextId.current++, at: new Date(), label, ok: true }
    } catch (e) {
      entry = { id: nextId.current++, at: new Date(), label, ok: false, detail: e instanceof Error ? e.message : String(e) }
    }
    setLog((l) => [entry, ...l].slice(0, 12))
    setBusy(null)
    lines.refresh()
    events.refresh()
  }, [busy, lines, events])

  const fire = (msisdn: string, type: DemoEventType, label: string) =>
    run(`${msisdn}-${type}`, label, () => api.demoEvent(msisdn, type))

  const onReset = () => {
    if (!armed) {
      setArmed(true)
      disarm.current = window.setTimeout(() => setArmed(false), RESET_CONFIRM_MS)
      return
    }
    window.clearTimeout(disarm.current)
    setArmed(false)
    run('reset', 'إعادة ضبط العرض', () => api.demoReset())
  }

  const onCopy = async (text: string) => {
    await copyText(text)
    setCopied(text)
    window.setTimeout(() => setCopied((c) => (c === text ? null : c)), 1500)
  }

  // Newest first, by time: don't rely on the order the fake data or the backend returns
  const recent = [...(events.data ?? [])].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8)

  return (
    <section className="page demo-page">
      <div className="demo-head">
        <div>
          <h2>تحكم العرض</h2>
          <p className="demo-muted">
            للمقدّم فقط. كل زر يغيّر خط الزائر عبر محاكي المشغّل، والأثر يظهر في الشاشة المزدوجة خلال ثانيتين.
            {USE_MOCK ? ' (بيانات تجريبية)' : ' (متصل بالخادم)'}
          </p>
        </div>
        <button
          className={armed ? 'demo-btn demo-btn-danger' : 'demo-btn demo-btn-quiet'}
          onClick={onReset}
          disabled={busy !== null}
        >
          {armed ? 'اضغط مرة ثانية للتأكيد' : 'إعادة ضبط العرض'}
        </button>
      </div>

      {lines.error && (
        <p className="demo-banner" role="alert">
          الخادم لا يرد: {lines.error.message}. الأزرار لن تعمل حتى يعود.
        </p>
      )}

      <ol className="demo-steps">
        {STEPS.map((s) => (
          <li key={s.rows + s.title} className="demo-step">
            <div className="demo-step-top">
              <span className="demo-row">{s.rows}</span>
              <h3>{s.title}</h3>
              {s.persona && (
                <>
                  <span className="demo-persona">
                    <span aria-hidden>{s.persona.flag}</span> {s.persona.name}
                    <span className="demo-muted" dir="ltr">{s.persona.msisdn}</span>
                  </span>
                  <LineState line={lines.data?.[s.persona.msisdn]} />
                </>
              )}
            </div>

            {s.messages.length > 0 && (
              <div className="demo-messages">
                <span className="demo-muted">يكتب الزائر:</span>
                {s.messages.map((m) => (
                  <button key={m} className="demo-chip" onClick={() => onCopy(m)} aria-label={`نسخ: ${m}`}>
                    <bdi>{m}</bdi>
                    <span className="demo-chip-hint">{copied === m ? 'نُسخ ✓' : 'نسخ'}</span>
                  </button>
                ))}
              </div>
            )}

            <p className="demo-expect">{s.expect}</p>

            {s.event && s.persona && (
              <button
                className="demo-btn demo-btn-go"
                onClick={() => fire(s.persona!.msisdn, s.event!.type, s.event!.label)}
                disabled={busy !== null}
              >
                {busy === `${s.persona.msisdn}-${s.event.type}` ? '…' : s.event.label}
              </button>
            )}
          </li>
        ))}
      </ol>

      <div className="demo-logs">
        <div className="demo-card">
          <h3>ما ضغطته</h3>
          {log.length === 0 ? (
            <p className="demo-muted">لا شيء بعد.</p>
          ) : (
            <ul className="demo-log">
              {log.map((e) => (
                <li key={e.id} className={e.ok ? 'demo-ok' : 'demo-fail'}>
                  <span aria-label={e.ok ? 'نجح' : 'فشل'}>{e.ok ? '✓' : '✗'}</span>
                  <span dir="ltr" className="demo-muted">{time(e.at)}</span>
                  <span>{e.label}</span>
                  {e.detail && <span className="demo-muted">{e.detail}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="demo-card">
          <h3>سجل المشغّل</h3>
          {recent.length === 0 ? (
            <p className="demo-muted">لا أحداث منذ آخر إعادة ضبط.</p>
          ) : (
            <ul className="demo-log">
              {recent.map((e, i) => (
                <li key={`${e.at}-${i}`}>
                  <span dir="ltr" className="demo-muted">{time(new Date(e.at))}</span>
                  <span>{EVENT_LABEL[e.type]}</span>
                  <span dir="ltr">{e.msisdn}</span>
                  <span className="demo-muted">
                    {SOURCE_LABEL[e.source]}{e.channel ? ` · ${e.channel}` : ''}
                  </span>
                  <span dir="ltr" className="demo-muted">{e.before.balance_sar} → {e.after.balance_sar} SAR</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
