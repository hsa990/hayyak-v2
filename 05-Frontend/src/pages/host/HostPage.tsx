// Host dashboard: the campaign supervisor's live view of every guest line.
import { useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../../shared/api'
import { usePolling } from '../../shared/usePolling'
import { STATUS_LABEL_AR, flag } from '../../shared/labels'
import { StatusBadge } from '../../shared/StatusBadge'
import type { Alert, HostStatus } from '../../shared/types'
import { useChangedRows } from './useChangedRows'
import { ago, gb, sar } from './format'
import { ActivityFeed } from './ActivityFeed'
import { ImpactPanel } from './ImpactPanel'
import { Icon } from '../../ui/Icon'
import './host.css'
import { AutopilotStrip } from '../../agentic/AutopilotPanel'

const TOPUP_SAR = 30
const KPI_ORDER: HostStatus[] = ['active', 'low_balance', 'not_activated', 'suspended', 'no_consent']

function useTopup(onDone: () => void, nameOf: (m: string) => string) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const timer = useRef<number>()
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const topup = async (msisdn: string) => {
    setBusy(msisdn)
    setError(null)
    try {
      const line = await api.hostTopup(msisdn, TOPUP_SAR)
      setToast(`تم شحن ${TOPUP_SAR} ريال لـ ${nameOf(msisdn)} · الرصيد الآن ${line.balance_sar} ريال`)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setToast(null), 3500)
      onDone()
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0
      setError(
        status === 403 ? 'لا يمكن الشحن: الزائر لم يمنح الموافقة'
        : status === 409 ? 'لا يمكن الشحن: الخط غير مفعّل أو موقوف'
        : 'تعذّر الشحن، حاول مرة أخرى',
      )
    } finally {
      setBusy(null)
    }
  }
  return { topup, busy, error, toast }
}

export default function HostPage() {
  const [filter, setFilter] = useState<HostStatus | null>(null)
  const [query, setQuery] = useState('')

  const summary = usePolling(() => api.getSummary())
  const alerts = usePolling(() => api.getAlerts())
  const lines = usePolling(() => api.getLines({ status: filter ?? undefined, q: query || undefined }), [filter, query])

  const changedLines = useChangedRows(lines.data, (r) => `${r.status}|${r.balance_sar}`)

  // Names for the activity feed and toasts, remembered across filters
  const names = useRef(new Map<string, string>()).current
  lines.data?.forEach((l) => names.set(l.msisdn, l.visitor_name))
  alerts.data?.forEach((a) => names.set(a.msisdn, a.visitor_name))

  const refreshAll = () => { summary.refresh(); alerts.refresh(); lines.refresh() }
  const { topup, busy, error: topupError, toast } = useTopup(refreshAll, (m) => names.get(m) ?? m)

  const backendDown = summary.error || alerts.error || lines.error
  const s = summary.data
  const connected = s ? Math.round((100 * s.counts.active) / Math.max(1, s.total - s.counts.no_consent)) : null

  return (
    <section className="page host">
      <header className="host-head">
        <div>
          <h2>لوحة المستضيف</h2>
          {s && <span className="host-meta">{s.group_name ?? s.group} · {s.total} زائر · <span className="host-src">بيانات تجريبية</span></span>}
        </div>
        <div className="host-health" title="نسبة الخطوط العاملة من الخطوط الموافِقة">
          <strong>{connected === null ? '—' : `${connected}%`}</strong>
          <span>متصلون الآن</span>
        </div>
      </header>
      <AutopilotStrip />

      {backendDown && <div className="error-banner" role="alert">تعذّر الاتصال بالخادم. نعيد المحاولة تلقائياً…</div>}
      {topupError && <div className="error-banner" role="alert">{topupError}</div>}

      {/* Status filters: counts in one quiet row; a click filters the table */}
      <div className="filters" role="group" aria-label="تصفية الخطوط حسب الحالة">
        <button className={filter === null ? 'filter filter-on' : 'filter'} onClick={() => setFilter(null)} aria-pressed={filter === null}>
          الكل <b>{s?.total ?? '—'}</b>
        </button>
        {KPI_ORDER.map((st) => (
          <button
            key={st}
            className={`filter filter-${st} ${filter === st ? 'filter-on' : ''}`}
            onClick={() => setFilter(filter === st ? null : st)}
            aria-pressed={filter === st}
          >
            <span className="filter-dot" aria-hidden />{STATUS_LABEL_AR[st]} <b>{s?.counts[st] ?? '—'}</b>
          </button>
        ))}
      </div>

      <div className="host-grid">
        <AlertsBox alerts={alerts.data} busy={busy} onTopup={topup} />
        <ActivityFeed names={names} />
      </div>

      <div className="table-card">
        <div className="table-tools">
          <h3>الخطوط{filter && <span className="muted"> · {STATUS_LABEL_AR[filter]}</span>}</h3>
          <input
            className="search"
            type="search"
            placeholder="ابحث بالاسم أو الرقم"
            aria-label="ابحث بالاسم أو الرقم"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="table-scroll">
          <table className="lines">
            <thead>
              <tr>
                <th>الزائر</th>
                <th>الرقم</th>
                <th>الحالة</th>
                <th>الرصيد</th>
                <th>البيانات</th>
                <th aria-label="إجراء" />
              </tr>
            </thead>
            <tbody>
              {lines.data?.map((l) => (
                <tr key={l.id} className={changedLines.has(l.id) ? 'row-flash' : undefined}>
                  <td>
                    <span className="person">
                      <span className="person-flag" aria-hidden>{flag(l.country)}</span>
                      <bdi>{l.visitor_name}</bdi>
                    </span>
                  </td>
                  <td className="num">{l.msisdn}</td>
                  <td className="status-cell">
                    <StatusBadge status={l.status} />
                    {l.phone_off && <PhoneOffBadge soft={l.phone_off === 'note'} />}
                  </td>
                  <td className="amount">{sar(l.balance_sar)}</td>
                  <td className="num">{gb(l.data_mb_left)}</td>
                  <td className="action-cell">
                    {l.status === 'low_balance' && (
                      <TopupButton busy={busy === l.msisdn} onConfirm={() => topup(l.msisdn)} />
                    )}
                  </td>
                </tr>
              ))}
              {lines.data?.length === 0 && (
                <tr><td colSpan={6} className="empty">لا توجد خطوط مطابقة</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ImpactPanel />

      {toast && (
        <div className="toast" role="status">
          <Icon name="check" size={18} /> {toast}
        </div>
      )}
    </section>
  )
}

/** Top-up needs a second, explicit click: the host confirms the amount before the operator acts */
function TopupButton({ busy, onConfirm }: { busy: boolean; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const id = window.setTimeout(() => setArmed(false), 5000)
    return () => window.clearTimeout(id)
  }, [armed])
  if (busy) return <button className="btn-topup" disabled>جارٍ الشحن…</button>
  if (!armed) return <button className="btn-topup" onClick={() => setArmed(true)}>شحن {TOPUP_SAR} ريال</button>
  return (
    <span className="topup-confirm">
      <button className="btn-topup btn-topup-go" onClick={() => { setArmed(false); onConfirm() }}>تأكيد {TOPUP_SAR} ريال</button>
      <button className="btn-cancel" onClick={() => setArmed(false)}>إلغاء</button>
    </span>
  )
}

function AlertsBox({ alerts, busy, onTopup }: { alerts: Alert[] | null; busy: string | null; onTopup: (m: string) => void }) {
  const changed = useChangedRows(alerts, (a) => `${a.status}|${a.balance_sar}`, true)
  const [all, setAll] = useState(false)
  const SHOWN = 6
  const list = all ? alerts : alerts?.slice(0, SHOWN)

  return (
    <div className="alerts">
      <div className="alerts-head">
        <h3>تحتاج إجراء <span className="alerts-count">{alerts?.length ?? 0}</span></h3>
        <span className="muted">الأحدث أولاً</span>
      </div>
      {alerts && alerts.length === 0 && (
        <p className="alerts-clear"><Icon name="check" /> كل الخطوط تعمل، لا شيء يحتاج تدخلك</p>
      )}
      <ul>
        {list?.map((a) => (
          <li key={a.id} className={changed.has(a.id) ? 'row-flash' : undefined}>
            <div className="alert-who">
              <strong><bdi>{a.visitor_name}</bdi></strong>
              <span className="alert-msg">{a.message_ar}</span>
            </div>
            {a.kind === 'phone_off' ? <PhoneOffBadge /> : <StatusBadge status={a.status} />}
            <span className="alert-time">{ago(a.updated_at)}</span>
            <span className="alert-act">
              {a.kind === 'low_balance' && <TopupButton busy={busy === a.msisdn} onConfirm={() => onTopup(a.msisdn)} />}
            </span>
          </li>
        ))}
      </ul>
      {alerts && alerts.length > SHOWN && (
        <button className="alerts-more" onClick={() => setAll(!all)}>{all ? 'عرض أقل' : `عرض الكل (${alerts.length})`}</button>
      )}
    </div>
  )
}

/** Phone not seen on the network: grey "الجوال مغلق" (3–6 h is a softer note, over 6 h an alert) */
function PhoneOffBadge({ soft = false }: { soft?: boolean }) {
  return <span className={`badge badge-phone_off${soft ? ' badge-soft' : ''}`}>الجوال مغلق</span>
}
