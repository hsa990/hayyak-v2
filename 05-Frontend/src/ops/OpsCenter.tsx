// Provider Operations Center: the overview an operator opens first. Every figure comes from the backend (summary,
// alerts, events) or from the autopilot's own case records; nothing is invented. Where there is no history yet
// (the prototype keeps no daily archive), the chart says so instead of drawing a made-up trend.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { api, ApiError } from '../shared/api'
import { usePolling } from '../shared/usePolling'
import type { Alert, DemoEvent, Summary } from '../shared/types'
import { autopilot, OFFER_SAR, type AgentCase, type CaseState } from '../agentic/autopilot'
import { GROUPS, FACILITIES, type ProviderId } from '../geo/geoData'
import { ProviderMark } from '../ui/ProviderMark'
import { Ico } from '../site/Art'
import { Icon } from '../ui/Icon'
import { ago } from '../pages/host/format'

type Role = 'operator' | 'host' | 'guardian' | 'agent'
type Filter = 'all' | 'approval' | 'progress' | 'resolved'

const ISSUE: Record<Alert['kind'], string> = { low_balance: 'نفاد الرصيد أو قربه', not_activated: 'الشريحة لم تُفعّل', suspended: 'خط موقوف', active: 'يعمل', phone_off: 'الجوال مغلق منذ مدة' }
const STATE: Record<CaseState | 'new', { ar: string; tone: string }> = {
  new: { ar: 'جديدة', tone: 'info' },
  watching: { ar: 'الوكيل يعمل', tone: 'agent' },
  guided: { ar: 'بانتظار تسجيل الزائر', tone: 'info' },
  awaiting_visitor: { ar: 'بانتظار الموافقة', tone: 'warn' },
  needs_human: { ar: 'مع موظف', tone: 'info' },
  declined: { ar: 'رفض الزائر', tone: 'off' },
  blocked: { ar: 'متوقفة', tone: 'bad' },
  resolved: { ar: 'حُلّت', tone: 'ok' },
}
const lineNo = (id: string) => Number(String(id).replace(/\D/g, '')) || 0
const groupFor = (id: string) => GROUPS.find((g) => lineNo(id) >= g.from && lineNo(id) <= g.to) ?? null
const caseRef = (id: string) => `HYK-${String(lineNo(id)).padStart(3, '0')}`
const hhmm = (t: number | string) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

interface Row { key: string; id: string; kind: Alert['kind']; name: string; msisdn: string; state: CaseState | 'new'; updated: number; c?: AgentCase }

function useAutopilot() {
  return useSyncExternalStore(autopilot.subscribe, autopilot.get)
}

function rowsFrom(alerts: Alert[], cases: AgentCase[]): Row[] {
  const byKey = new Map(cases.map((c) => [c.key, c]))
  const open: Row[] = alerts.map((a) => {
    const c = byKey.get(a.id)
    return { key: a.id, id: a.id, kind: a.kind, name: a.visitor_name, msisdn: a.msisdn, state: c?.state ?? 'new', updated: Math.max(new Date(a.updated_at).getTime(), c?.log[0]?.at ?? 0), c }
  })
  const seen = new Set(open.map((r) => r.key))
  const done: Row[] = cases.filter((c) => c.state === 'resolved' && !seen.has(c.key))
    .map((c) => ({ key: c.key, id: c.key, kind: c.kind, name: c.name, msisdn: c.msisdn, state: c.state, updated: c.resolvedAt ?? c.openedAt, c }))
  return [...open, ...done]
}

const inFilter = (r: Row, f: Filter) =>
  f === 'all' ? true : f === 'approval' ? r.state === 'awaiting_visitor' : f === 'resolved' ? r.state === 'resolved' : r.state !== 'awaiting_visitor' && r.state !== 'resolved'

function Donut({ s }: { s: Summary | null }) {
  const parts = s ? [
    { k: 'ok', ar: 'يعمل', n: s.counts.active, c: '#1f6b52' },
    { k: 'low', ar: 'رصيد منخفض', n: s.counts.low_balance, c: '#d59a3a' },
    { k: 'act', ar: 'بانتظار التفعيل', n: s.counts.not_activated, c: '#8fa79c' },
    { k: 'bad', ar: 'موقوف', n: s.counts.suspended, c: '#c4524a' },
    { k: 'off', ar: 'دون موافقة (مخفي)', n: s.counts.no_consent, c: '#d9d3c7' },
  ] : []
  const total = s?.total ?? 0
  const visible = total - (s?.counts.no_consent ?? 0)
  const pct = visible ? Math.round((100 * (s?.counts.active ?? 0)) / visible) : 0
  const R = 52, C = 2 * Math.PI * R
  let acc = 0
  return (
    <section className="oc-card oc-health" aria-labelledby="oc-health">
      <h2 id="oc-health">صحة الاتصال</h2>
      {!s ? <p className="oc-muted">جارٍ التحميل…</p> : (
        <div className="oc-health-body">
          <svg viewBox="0 0 140 140" className="oc-donut" role="img" aria-label={`${pct}% من الخطوط المرئية تعمل`}>
            <circle cx="70" cy="70" r={R} fill="none" stroke="#ece6da" strokeWidth="16" />
            {parts.filter((p) => p.n > 0).map((p) => {
              const len = (p.n / total) * C
              const el = <circle key={p.k} cx="70" cy="70" r={R} fill="none" stroke={p.c} strokeWidth="16" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 70 70)" />
              acc += len
              return el
            })}
            <text x="70" y="70" textAnchor="middle" className="oc-donut-n">{pct}%</text>
            <text x="70" y="90" textAnchor="middle" className="oc-donut-l">تعمل</text>
          </svg>
          <ul className="oc-legend">
            {parts.map((p) => (
              <li key={p.k}><span className="oc-dot" style={{ background: p.c }} />{p.ar}<b dir="ltr">{p.n} <small>({total ? Math.round((100 * p.n) / total) : 0}%)</small></b></li>
            ))}
          </ul>
        </div>
      )}
      <p className="oc-src">نسبة «تعمل» من الخطوط التي وافق أصحابها على المشاركة · مشغّل محاكى</p>
    </section>
  )
}

/** Operations per 10 minutes in this session, from the event log. No archive, so no invented week-long trend. */
function Trend({ events }: { events: DemoEvent[] }) {
  const B = 6, W = 10 * 60_000
  const now = Date.now()
  const buckets = Array.from({ length: B }, (_, i) => {
    const end = now - (B - 1 - i) * W
    return { end, n: events.filter((e) => { const t = new Date(e.at).getTime(); return t > end - W && t <= end }).length }
  })
  const max = Math.max(2, ...buckets.map((b) => b.n))
  const pts = buckets.map((b, i) => [20 + (i * 360) / (B - 1), 130 - (b.n / max) * 110] as const)
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ')
  const any = buckets.some((b) => b.n > 0)
  return (
    <section className="oc-card oc-trend" aria-labelledby="oc-trend">
      <header className="oc-card-head"><h2 id="oc-trend">نشاط العمليات</h2><span className="oc-pill">آخر ساعة · كل 10 دقائق</span></header>
      {!any ? (
        <div className="oc-empty"><Ico name="signal" size={22} /><p>لا عمليات في آخر ساعة. كل شحن أو تفعيل يظهر هنا فور حدوثه.<br /><small>النموذج لا يحفظ سجلاً تاريخياً، فلا نعرض اتجاهاً أسبوعياً.</small></p></div>
      ) : (
        <svg viewBox="0 0 400 160" className="oc-line" role="img" aria-label="عدد العمليات لكل 10 دقائق في آخر ساعة">
          {[0, 0.5, 1].map((g) => <line key={g} x1="20" x2="380" y1={130 - g * 110} y2={130 - g * 110} className="oc-grid" />)}
          <path d={`${path} L380,130 L20,130 Z`} className="oc-area" />
          <path d={path} className="oc-stroke" />
          {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="4.5" className="oc-pt"><title>{buckets[i].n}</title></circle>)}
          {buckets.map((b, i) => <text key={i} x={pts[i][0]} y="152" textAnchor="middle" className="oc-axis">{hhmm(b.end)}</text>)}
        </svg>
      )}
    </section>
  )
}

const STEPS = ['رُصدت المشكلة', 'جُمع سياق الخط', 'فُحصت الأهلية', 'أُعدّت التوصية', 'طُلبت الموافقة', 'نُفّذ بإذن', 'تحقّق من النتيجة'] as const

function workflow(r: Row): { label: string; done: boolean; now: boolean; at?: string; na?: boolean }[] {
  const c = r.c
  const opened = c ? hhmm(c.openedAt) : undefined
  const money = r.kind === 'low_balance'
  const asked = !!c?.offer || c?.state === 'awaiting_visitor' || c?.state === 'declined'
  const executed = c?.state === 'resolved' && !!c.offer && c.offer.status === 'done'
  const resolved = c?.state === 'resolved'
  return STEPS.map((label, i) => {
    if (i <= 3) return { label, done: !!c, now: !c && i === 0, at: opened }
    if (i === 4) return money ? { label, done: asked, now: !asked && !!c, at: c?.offer ? hhmm(c.offer.created_at) : undefined } : { label: 'لا يحتاج مالاً: إرشاد أو تحويل', done: !!c, now: false, na: true }
    if (i === 5) return money ? { label, done: executed, now: c?.state === 'awaiting_visitor', at: c?.offer?.confirmed_at ? hhmm(c.offer.confirmed_at) : undefined } : { label: c?.state === 'needs_human' ? 'حُوّلت لموظف مع ملخص' : 'أُرشد الزائر بلغته', done: !!c && c.state !== 'watching', now: c?.state === 'watching', na: false }
    return { label, done: resolved, now: false, at: c?.resolvedAt ? hhmm(c.resolvedAt) : undefined }
  })
}

function TopupNow({ msisdn, onDone }: { msisdn: string; onDone: () => void }) {
  const [armed, setArmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => { if (!armed) return; const t = window.setTimeout(() => setArmed(false), 6000); return () => window.clearTimeout(t) }, [armed])
  const run = async () => {
    setBusy(true); setMsg(null)
    try { await api.hostTopup(msisdn, 30); setMsg('تم: أضاف المشغّل المحاكى 30 ريالاً. تُحدَّث الحالة خلال ثوانٍ.'); setArmed(false); onDone() }
    catch (e) { const s = e instanceof ApiError ? e.status : 0; setMsg(s === 403 ? 'لا يمكن: الزائر لم يوافق على المشاركة.' : s === 409 ? 'لا يمكن: الخط غير مفعّل أو موقوف.' : 'تعذّر الشحن. لم يُخصم شيء.') }
    finally { setBusy(false) }
  }
  return (
    <div className="oc-actions">
      {!armed
        ? <button type="button" className="oc-btn oc-btn-solid" onClick={() => setArmed(true)}><Ico name="check" size={18} />شحن 30 ريالاً نيابةً عن الجهة</button>
        : <><button type="button" className="oc-btn oc-btn-solid" disabled={busy} onClick={run}>{busy ? '…' : 'تأكيد الشحن (محاكاة)'}</button><button type="button" className="oc-btn" onClick={() => setArmed(false)}>إلغاء</button></>}
      {msg && <p className="oc-note" role="status">{msg}</p>}
    </div>
  )
}

function CasePanel({ r, role, onClose, refresh }: { r: Row; role: Role; onClose: () => void; refresh: () => void }) {
  const [tab, setTab] = useState<'overview' | 'activity' | 'details'>('overview')
  const g = groupFor(r.id)
  const fac = g ? FACILITIES.find((f) => f.id === g.facility) : undefined
  const st = STATE[r.state]
  const c = r.c
  const steps = workflow(r)
  const hide = role === 'agent'
  return (
    <aside className="oc-case" aria-label={`الحالة ${caseRef(r.id)}`}>
      <header className="oc-case-head">
        {g && <span className="oc-case-prov"><ProviderMark id={g.provider} size={16} /></span>}
        <b dir="ltr">{caseRef(r.id)}</b>
        <span className={`oc-chip oc-${st.tone}`}>{st.ar}</span>
        <button type="button" className="oc-x" onClick={onClose} aria-label="إغلاق"><Ico name="x" size={18} /></button>
      </header>
      <h3>{ISSUE[r.kind]}</h3>
      <p className="oc-case-who"><Ico name="host" size={16} /><bdi>{r.name}</bdi>{g && <> · {g.ar}{fac ? ` · ${fac.ar}` : ''}</>}</p>
      <nav className="oc-tabs" role="tablist">
        {([['overview', 'نظرة عامة'], ['activity', 'نشاط الوكيل'], ['details', 'التفاصيل']] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>
        ))}
      </nav>
      {tab === 'overview' && (
        <>
          <div className="oc-reco">
            <b><Icon name="sparkle" size={18} />توصية وكيل حيّاك</b>
            <p>{c?.next ?? 'يفحص الوكيل الخط الآن ويُعدّ الخطوة التالية خلال ثوانٍ.'}</p>
          </div>
          {c && (
            <dl className="oc-facts">
              {c.evidence.slice(1).filter((e) => !(hide && e.money)).slice(0, 2).map((e) => <div key={e.label}><dt>{e.label}</dt><dd>{e.value}</dd></div>)}
              {r.kind === 'low_balance' && !hide && <div><dt>الطلب للزائر</dt><dd>{OFFER_SAR} ريال · بموافقته</dd></div>}
            </dl>
          )}
          <h4>مسار عمل الوكيل</h4>
          <ol className="oc-flow">
            {steps.map((s, i) => (
              <li key={i} className={s.done ? 'is-done' : s.now ? 'is-now' : ''}>
                <span className="oc-flow-dot">{s.done && <Ico name="check" size={13} />}</span>
                <span>{s.label}</span>
                <time dir="ltr">{s.done ? s.at ?? '' : s.now ? 'الآن' : ''}</time>
              </li>
            ))}
          </ol>
          {r.kind === 'low_balance' && r.state !== 'resolved' && !hide && (
            <>
              <p className="oc-gate"><Ico name="lock" size={16} />{r.state === 'awaiting_visitor' ? `أُرسل طلب ${OFFER_SAR} ريالاً للزائر بلغته. لا يُنفَّذ شيء قبل «نعم» منه.` : 'المال لا يتحرك إلا بموافقة الزائر أو الجهة المخوّلة.'}</p>
              {(role === 'operator' || role === 'host') && <TopupNow msisdn={r.msisdn} onDone={() => { refresh(); autopilot.runNow() }} />}
            </>
          )}
          {r.state === 'resolved' && <p className="oc-done"><Ico name="check" size={16} />{c?.resolvedBy ?? 'حُلّت الحالة'}</p>}
        </>
      )}
      {tab === 'activity' && (
        c && c.log.length ? (
          <ol className="oc-log">{c.log.map((l, i) => <li key={i}><time dir="ltr">{hhmm(l.at)}</time><span>{l.text}</span></li>)}</ol>
        ) : <p className="oc-muted">لا نشاط مسجّل بعد. يبدأ الوكيل الحالة عند تشغيله.</p>
      )}
      {tab === 'details' && (
        <dl className="oc-details">
          <div><dt>رقم الخط</dt><dd dir="ltr">{hide ? `${r.msisdn.slice(0, 4)}••••${r.msisdn.slice(-2)}` : r.msisdn}</dd></div>
          <div><dt>المشغّل</dt><dd>{g ? <ProviderMark id={g.provider} /> : '—'}</dd></div>
          <div><dt>الحملة والمجموعة</dt><dd>حملة النور · {g?.ar ?? '—'}</dd></div>
          <div><dt>آخر تحديث</dt><dd>{ago(new Date(r.updated).toISOString())}</dd></div>
          <div><dt>السبب</dt><dd>{c?.why ?? '—'}</dd></div>
          <div><dt>البيانات</dt><dd>مشغّل محاكى · لا عملية مالية حقيقية</dd></div>
        </dl>
      )}
    </aside>
  )
}

export default function OpsCenter({ role }: { role: Role }) {
  const summary = usePolling(() => api.getSummary())
  const alerts = usePolling(() => api.getAlerts())
  const events = usePolling(() => api.getDemoEvents())
  const ap = useAutopilot()
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [closed, setClosed] = useState(false)
  const open = (k: string) => { setSel(k); setClosed(false) }
  const rows = useMemo(() => rowsFrom(alerts.data ?? [], ap.cases), [alerts.data, ap.cases])
  const shown = rows.filter((r) => inFilter(r, filter) && (!q || r.name.toLowerCase().includes(q.toLowerCase()) || r.msisdn.includes(q) || caseRef(r.id).toLowerCase().includes(q.toLowerCase())))
  const picked = rows.find((r) => r.key === sel) ?? null
  const s = summary.data
  const refresh = () => { alerts.refresh(); summary.refresh(); events.refresh() }
  const count = (f: Filter) => rows.filter((r) => inFilter(r, f)).length
  const hour = new Date().getHours()
  const hello = hour < 12 ? 'صباح الخير' : 'مساء الخير'
  // Open the most urgent case by default, so the demo starts with the workspace already in view
  useEffect(() => {
    if (closed || (sel && rows.some((r) => r.key === sel))) return
    const first = rows.find((r) => r.state === 'awaiting_visitor') ?? rows.find((r) => r.kind === 'low_balance') ?? rows[0]
    if (first) setSel(first.key)
  }, [rows, sel, closed])

  return (
    <div className={picked ? 'oc has-case' : 'oc'}>
      <div className="oc-main">
        <div className="oc-hello">
          <div><h2>{hello}</h2><p>هذا ما يتولاه حيّاك لحملة النور الآن · بيانات مشغّل محاكاة</p></div>
          <button type="button" className={ap.on ? 'oc-auto is-on' : 'oc-auto'} onClick={() => autopilot.setOn(!ap.on)} aria-pressed={ap.on} disabled={!(role === 'operator' || role === 'host')}>
            <span className="oc-auto-dot" />{ap.on ? 'الوكيل الآلي يعمل' : 'الوكيل الآلي متوقف'}
          </button>
        </div>
        <section className="oc-kpis" aria-label="المؤشرات">
          <div className="oc-kpi"><span><Ico name="signal" size={20} />خطوط الزوار</span><b>{s?.total ?? '—'}</b><small>{s ? `${s.total - s.counts.no_consent} بموافقة على المشاركة` : ''}</small></div>
          <div className="oc-kpi"><span><Ico name="help" size={20} />حالات مفتوحة</span><b>{alerts.data?.length ?? '—'}</b><small>{ap.stats.human ? `${ap.stats.human} مع موظف` : 'يعالجها الوكيل أولاً'}</small></div>
          <div className="oc-kpi oc-kpi-warn"><span><Ico name="wallet" size={20} />بانتظار الموافقة</span><b>{ap.stats.awaiting}</b><small>طلبات شحن عند الزوار</small></div>
          <div className="oc-kpi"><span><Ico name="check" size={20} />حُلّت في الجلسة</span><b>{ap.stats.resolved}</b><small>{ap.stats.medianMin !== null ? `الوسيط ${ap.stats.medianMin.toFixed(1)} دقيقة` : 'تُقاس من فتح الحالة'}</small></div>
        </section>
        <div className="oc-row">
          <Donut s={s} />
          <Trend events={events.data ?? []} />
        </div>
        <section className="oc-card oc-cases" aria-labelledby="oc-cases">
          <header className="oc-card-head">
            <h2 id="oc-cases">الحالات ذات الأولوية</h2>
            <div className="oc-seg" role="tablist" aria-label="تصفية الحالات">
              {([['all', 'الكل'], ['approval', 'بانتظار الموافقة'], ['progress', 'قيد المعالجة'], ['resolved', 'حُلّت']] as const).map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}>{l} ({count(k)})</button>
              ))}
            </div>
          </header>
          <label className="oc-search"><Ico name="help" size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم الزائر أو رقم الحالة" aria-label="بحث في الحالات" /></label>
          <div className="oc-table-wrap">
            <table className="oc-table">
              <thead><tr><th>رقم الحالة</th><th>المشكلة</th><th>الزائر / الحملة</th><th>المشغّل</th><th>الحالة</th><th>آخر تحديث</th><th aria-label="فتح" /></tr></thead>
              <tbody>
                {shown.map((r) => {
                  const g = groupFor(r.id)
                  const st = STATE[r.state]
                  return (
                    <tr key={r.key} className={r.key === sel ? 'is-sel' : ''} onClick={() => open(r.key)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(r.key) } }} aria-selected={r.key === sel}>
                      <td dir="ltr" className="oc-ref">{caseRef(r.id)}</td>
                      <td>{ISSUE[r.kind]}</td>
                      <td><bdi>{r.name}</bdi><small>{g ? ` · ${g.ar}` : ''}</small></td>
                      <td>{g ? <ProviderMark id={g.provider as ProviderId} /> : '—'}</td>
                      <td><span className={`oc-chip oc-${st.tone}`}>{st.ar}</span></td>
                      <td className="oc-when">{ago(new Date(r.updated).toISOString())}</td>
                      <td className="oc-go"><Ico name="arrow" size={16} /></td>
                    </tr>
                  )
                })}
                {shown.length === 0 && <tr><td colSpan={7} className="oc-muted">لا حالات في هذا التصنيف.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      {picked && <CasePanel key={picked.key} r={picked} role={role} onClose={() => { setSel(null); setClosed(true) }} refresh={refresh} />}
    </div>
  )
}
