// Provider workspace: the operations app for operators, host organisations, personal guardians and support.
// Arabic, RTL. Same backend as the visitor site. Role views filter in the UI only: the server must enforce
// the same rules (consent: false never returns balance) before this is more than a prototype.
import { useEffect, useState } from 'react'
import { api, ApiError, USE_MOCK } from '../shared/api'
import { usePolling } from '../shared/usePolling'
import { StatusBadge } from '../shared/StatusBadge'
import { STATUS_LABEL_AR, flag } from '../shared/labels'
import type { Alert, DemoEvent, HostLine, HostStatus } from '../shared/types'
import HostPage from '../pages/host/HostPage'
import { ImpactPanel } from '../pages/host/ImpactPanel'
import { ago, gb, sar } from '../pages/host/format'
import { PERSONA_LIST } from '../pages/visitor/personas'
import { Ico, Waves } from '../site/Art'
import AutopilotPanel from '../agentic/AutopilotPanel'
import Business from './Business'
import OpsCenter from './OpsCenter'
import { useOpsLang, setOpsLang } from './opsLang'
import './opsCenter.css'
import './ops.css'

export type OpsSection = 'business' | 'overview' | 'visitors' | 'connectivity' | 'alerts' | 'cases' | 'orgs' | 'transactions' | 'analytics' | 'audit' | 'guardian'
type Role = 'operator' | 'host' | 'guardian' | 'agent'

const SECTIONS: { id: OpsSection; label: string; en: string; icon: string }[] = [
  { id: 'overview', label: 'نظرة عامة', en: 'Overview', icon: 'signal' },
  { id: 'business', label: 'نموذج العمل', en: 'Business model', icon: 'wallet' },
  { id: 'visitors', label: 'الزوار', en: 'Visitors', icon: 'host' },
  { id: 'connectivity', label: 'الاتصال', en: 'Connectivity', icon: 'wifi' },
  { id: 'alerts', label: 'التنبيهات', en: 'Alerts', icon: 'bell' },
  { id: 'cases', label: 'حالات الدعم', en: 'Support cases', icon: 'help' },
  { id: 'orgs', label: 'الجهات المستضيفة', en: 'Host organisations', icon: 'desk' },
  { id: 'transactions', label: 'العمليات', en: 'Transactions', icon: 'wallet' },
  { id: 'analytics', label: 'التحليلات', en: 'Analytics', icon: 'sim' },
  { id: 'audit', label: 'الصلاحيات والتدقيق', en: 'Access & audit', icon: 'lock' },
  { id: 'guardian', label: 'الزائر الذي أساعده', en: 'The visitor I help', icon: 'guardian' },
]

const ROLES: { id: Role; label: string; sub: string; en: string; enSub: string; sections: OpsSection[] }[] = [
  { id: 'operator', label: 'المشغّل', sub: 'كل الجهات والخطوط', en: 'Operator', enSub: 'All organisations and lines', sections: ['overview', 'business', 'visitors', 'connectivity', 'alerts', 'cases', 'orgs', 'transactions', 'analytics', 'audit'] },
  { id: 'host', label: 'جهة مستضيفة', sub: 'حملة النور للعمرة فقط', en: 'Host organisation', enSub: 'Al-Noor Umrah Campaign only', sections: ['overview', 'visitors', 'alerts', 'transactions'] },
  { id: 'guardian', label: 'مرافق شخصي', sub: 'زائر واحد وافق على المساعدة', en: 'Personal guardian', enSub: 'One visitor who agreed to help', sections: ['guardian'] },
  { id: 'agent', label: 'موظف دعم', sub: 'الحالات وحالة الخطوط، دون أرصدة', en: 'Support agent', enSub: 'Cases and line status, no balances', sections: ['cases', 'alerts', 'connectivity'] },
]

const TOPUP = 30
const TYPE_AR: Record<DemoEvent['type'], string> = { topup: 'شحن', activate: 'تفعيل', balance_zero: 'نفاد الرصيد', suspend: 'إيقاف' }
const SOURCE_AR: Record<DemoEvent['source'], string> = { agent: 'حيّاك (الوكيل الذكي)', host: 'الجهة المستضيفة', operator: 'الزائر عبر المشغّل', demo: 'محاكاة العرض' }
const KIND_AR: Record<Alert['kind'], string> = { low_balance: 'رصيد منخفض', not_activated: 'لم يُفعّل', suspended: 'خط موقوف', active: 'يعمل', phone_off: 'الجوال مغلق' }
const mask = (m: string) => (m.includes('•') ? m : `${m.slice(0, 4)}••••${m.slice(-2)}`)
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** Two-step top-up: first click arms, second confirms. Goes through the operator simulator via the host API. */
function TopupButton({ msisdn, onDone }: { msisdn: string; onDone: () => void }) {
  const [armed, setArmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    if (!armed) return
    const id = window.setTimeout(() => setArmed(false), 5000)
    return () => window.clearTimeout(id)
  }, [armed])
  const run = async () => {
    setBusy(true); setErr(null)
    try {
      await api.hostTopup(msisdn, TOPUP)
      setArmed(false)
      onDone()
    } catch (e) {
      const s = e instanceof ApiError ? e.status : 0
      setErr(s === 403 ? 'دون موافقة الزائر' : s === 409 ? 'الخط غير مفعّل أو موقوف' : 'تعذّر الشحن')
    } finally {
      setBusy(false)
    }
  }
  if (!armed) return <span className="ops-act"><button className="ops-btn" onClick={() => setArmed(true)}>شحن {TOPUP} ريال</button>{err && <small className="ops-err">{err}</small>}</span>
  return (
    <span className="ops-act">
      <button className="ops-btn ops-btn-solid" disabled={busy} onClick={run}>{busy ? '…' : `تأكيد ${TOPUP} ريال`}</button>
      <button className="ops-btn ops-btn-ghost" onClick={() => setArmed(false)}>إلغاء</button>
    </span>
  )
}

function AlertQueue({ alerts, role, refresh, limit }: { alerts: Alert[]; role: Role; refresh: () => void; limit?: number }) {
  const shown = limit ? alerts.slice(0, limit) : alerts
  if (alerts.length === 0) return <p className="ops-empty"><Ico name="check" size={18} />لا شيء يحتاج إجراء الآن.</p>
  return (
    <ol className="queue">
      {shown.map((a) => (
        <li key={a.id} className={`queue-item queue-${a.kind}`}>
          <span className="queue-kind">{KIND_AR[a.kind]}</span>
          <span className="queue-who">
            <b><bdi>{a.visitor_name}</bdi></b>
            <small dir="ltr">{role === 'agent' ? mask(a.msisdn) : a.msisdn}</small>
          </span>
          <span className="queue-msg">{a.message_ar}</span>
          <span className="queue-when">{ago(a.updated_at)}</span>
          <span className="queue-act">
            {a.kind === 'low_balance' && role !== 'agent' && <TopupButton msisdn={a.msisdn} onDone={refresh} />}
            {a.kind === 'not_activated' && <span className="ops-hint">الوكيل يرشد الزائر لإكمال التسجيل لدى المشغّل</span>}
            {(a.kind === 'suspended' || a.kind === 'phone_off') && <span className="ops-hint">يحتاج تواصلاً مباشراً</span>}
          </span>
        </li>
      ))}
    </ol>
  )
}

function EventTable({ events, role }: { events: DemoEvent[]; role: Role }) {
  if (events.length === 0) return <p className="ops-empty">لا عمليات في هذه الجلسة بعد. تظهر هنا كل عملية شحن أو تفعيل مع مصدرها.</p>
  return (
    <div className="ops-table-wrap">
      <table className="ops-table">
        <thead><tr><th>الوقت</th><th>الخط</th><th>العملية</th><th>المصدر</th><th>الحالة</th>{role !== 'agent' && <th>الرصيد</th>}</tr></thead>
        <tbody>
          {events.map((e) => (
            <tr key={`${e.at}-${e.msisdn}-${e.type}`}>
              <td dir="ltr">{time(e.at)}</td>
              <td dir="ltr">{role === 'agent' ? mask(e.msisdn) : e.msisdn}</td>
              <td>{TYPE_AR[e.type]}</td>
              <td>{SOURCE_AR[e.source]}</td>
              <td><StatusBadge status={e.before.status} /> ← <StatusBadge status={e.after.status} /></td>
              {role !== 'agent' && <td dir="ltr">{e.before.balance_sar} → {e.after.balance_sar} SAR</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Connectivity() {
  const { data: s } = usePolling(() => api.getSummary())
  const order: HostStatus[] = ['active', 'low_balance', 'not_activated', 'suspended', 'no_consent']
  return (
    <section className="ops-panel">
      <header className="ops-panel-head"><h2>توزيع حالة الخطوط</h2><span className="ops-tag">بيانات مشغّل محاكاة</span></header>
      {!s && <p className="ops-empty">جارٍ التحميل…</p>}
      {s && (
        <ul className="bars">
          {order.map((k) => {
            const n = s.counts[k]
            const pct = s.total ? (100 * n) / s.total : 0
            return (
              <li key={k}>
                <span className="bar-label">{STATUS_LABEL_AR[k]}</span>
                <span className="bar-track"><span className={`bar-fill bar-${k}`} style={{ width: `${pct}%` }} /></span>
                <b>{n}</b>
              </li>
            )
          })}
        </ul>
      )}
      <p className="ops-fine">«دون موافقة» تعني أن الزائر لم يشارك حالة خطه. خدمته لا تتأثر، ولا يظهر رصيده.</p>
    </section>
  )
}

function Cases() {
  const { data } = usePolling(() => api.getAlerts())
  const cases = (data ?? []).filter((a) => a.kind === 'suspended' || a.kind === 'phone_off' || a.kind === 'not_activated')
  return (
    <section className="ops-panel">
      <header className="ops-panel-head"><h2>حالات الدعم المفتوحة <span className="count">{cases.length}</span></h2><span className="ops-tag">مشتقة من التنبيهات</span></header>
      <p className="ops-fine">نقطة «الحالات» غير موجودة في الواجهة البرمجية بعد. هنا كل تنبيه يحتاج إنساناً: خط موقوف، أو جوال مغلق، أو تفعيل متعثّر.</p>
      <AlertQueue alerts={cases} role="agent" refresh={() => undefined} />
    </section>
  )
}

function Orgs() {
  const { data: s } = usePolling(() => api.getSummary())
  return (
    <section className="ops-panel">
      <header className="ops-panel-head"><h2>الجهات المستضيفة</h2></header>
      <div className="ops-table-wrap">
        <table className="ops-table">
          <thead><tr><th>الجهة</th><th>الخطوط</th><th>بموافقة</th><th>تحتاج إجراء</th><th>صلاحياتها</th></tr></thead>
          <tbody>
            {s && (
              <tr>
                <td><b>{s.group_name ?? s.group}</b><br /><small dir="ltr">{s.group_name_en}</small></td>
                <td>{s.total}</td>
                <td>{s.total - s.counts.no_consent}</td>
                <td>{s.counts.low_balance + s.counts.not_activated + s.counts.suspended}</td>
                <td>حالة الخط · الرصيد بموافقة · الشحن</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="ops-fine">جهة واحدة في هذا النموذج. إضافة جهات جديدة تحتاج نقطة في الخادم.</p>
    </section>
  )
}

function Analytics() {
  const { data: s } = usePolling(() => api.getSummary())
  return (
    <div className="ops-grid">
      <section className="ops-panel ops-span">
        <header className="ops-panel-head"><h2>ثلاثة أنواع من الأرقام، لا نخلطها</h2></header>
        <dl className="legend3">
          <div><dt><span className="lg lg-measured" />مُقاس</dt><dd>محسوب من أحداث هذه الجلسة (الشحن والتفعيل ومصدرها).</dd></div>
          <div><dt><span className="lg lg-sim" />محاكى</dt><dd>بيانات المشغّل المحاكى: {s ? `${s.total} خطاً وهمياً` : '…'}. ليست بيانات عملاء.</dd></div>
          <div><dt><span className="lg lg-target" />مستهدف</dt><dd>افتراضات التجربة الميدانية من ملف المشروع، تُعدَّل بعد قياس خط الأساس مع المشغّل.</dd></div>
        </dl>
      </section>
      <div className="ops-span"><ImpactPanel /></div>
    </div>
  )
}

const MATRIX: [string, string, string, string, string][] = [
  ['حالة الخط (يعمل/موقوف…)', 'نعم', 'بموافقة', 'بموافقة', 'نعم'],
  ['الرصيد والبيانات', 'نعم', 'بموافقة', 'بموافقة وإذن', 'لا'],
  ['شحن الخط', 'نعم', 'بموافقة', 'بإذن الزائر', 'لا'],
  ['رقم الجوال كاملاً', 'نعم', 'بموافقة', 'نعم (زائره فقط)', 'مُقنّع'],
  ['الموقع', 'لا', 'لا', 'لا', 'لا'],
  ['المحادثات والرسائل', 'لا', 'لا', 'لا', 'نص الحالة فقط'],
  ['الجواز أو الهوية', 'لا يُجمع', 'لا يُجمع', 'لا يُجمع', 'لا يُجمع'],
]

function Audit({ role }: { role: Role }) {
  const { data } = usePolling(() => api.getDemoEvents())
  return (
    <div className="ops-grid">
      <section className="ops-panel ops-span">
        <header className="ops-panel-head"><h2>من يرى ماذا</h2><span className="ops-tag">يجب فرضها في الخادم</span></header>
        <div className="ops-table-wrap">
          <table className="ops-table matrix">
            <thead><tr><th>البيان</th><th>المشغّل</th><th>جهة مستضيفة</th><th>مرافق شخصي</th><th>موظف دعم</th></tr></thead>
            <tbody>{MATRIX.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className={c.startsWith('لا') ? 'no' : ''}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p className="ops-fine">الواجهة تطبّق هذه القواعد في العرض. الخادم يُخفي الرصيد لمن لم يوافق، وبقية القواعد مطلوبة في الخادم قبل الإطلاق.</p>
      </section>
      <section className="ops-panel ops-span">
        <header className="ops-panel-head"><h2>سجل التدقيق</h2></header>
        <EventTable events={data ?? []} role={role} />
      </section>
    </div>
  )
}

/** A personal guardian sees one visitor only, and only what that visitor allowed */
function Guardian() {
  const persona = PERSONA_LIST.find((p) => p.id === 'budi') ?? PERSONA_LIST[0]
  const lines = usePolling(() => api.getLines({ q: persona.name }))
  const events = usePolling(() => api.getDemoEvents())
  const row: HostLine | undefined = lines.data?.find((l) => l.visitor_name === persona.name)
  const mine = (events.data ?? []).filter((e) => e.msisdn === persona.msisdn)
  return (
    <div className="ops-grid">
      <section className="ops-panel ops-span guardian-card">
        <header className="ops-panel-head">
          <h2>{row ? `${flag(row.country)} ${row.visitor_name}` : persona.name}</h2>
          {row && <StatusBadge status={row.status} />}
        </header>
        {!row && <p className="ops-empty">جارٍ التحميل…</p>}
        {row && !row.consent && <p className="ops-empty"><Ico name="eyeoff" size={18} />أوقف الزائر المشاركة. لا ترى خطه الآن، وخدمته لم تتغيّر.</p>}
        {row && row.consent && (
          <dl className="guardian-facts">
            <div><dt>الرصيد</dt><dd>{sar(row.balance_sar)}</dd></div>
            <div><dt>البيانات</dt><dd dir="ltr">{gb(row.data_mb_left)}</dd></div>
            <div><dt>الباقة</dt><dd>{row.plan}</dd></div>
            <div><dt>آخر تحديث</dt><dd>{ago(row.updated_at)}</dd></div>
          </dl>
        )}
        {row && row.consent && (row.status === 'active' || row.status === 'low_balance') && (
          <div className="guardian-act"><TopupButton msisdn={row.msisdn} onDone={() => { lines.refresh(); events.refresh() }} /><small>يصل الزائر إشعار بلغته عند كل شحن.</small></div>
        )}
        <p className="ops-fine">لا موقع، ولا رسائل، ولا بيانات شخصية. تنتهي هذه الصلاحية بانتهاء الرحلة.</p>
      </section>
      <section className="ops-panel ops-span">
        <header className="ops-panel-head"><h2>ما حدث على خطه</h2></header>
        <EventTable events={row?.consent ? mine : []} role="host" />
      </section>
    </div>
  )
}

export default function Ops({ section }: { section: OpsSection }) {
  const [role, setRole] = useState<Role>(() => {
    try { return (window.localStorage.getItem('hayyak.role') as Role) || 'operator' } catch { return 'operator' }
  })
  const r = ROLES.find((x) => x.id === role) ?? ROLES[0]
  const allowed = r.sections
  const current: OpsSection = allowed.includes(section) ? section : allowed[0]
  const lang = useOpsLang()
  const en = lang === 'en'
  const L = (x: { label: string; en: string }) => (en ? x.en : x.label)
  const alerts = usePolling(() => api.getAlerts())
  // Honest connection state: after a failed poll the screens keep the last data they had, and say so
  const offline = !USE_MOCK && alerts.error !== null

  useEffect(() => {
    try { window.localStorage.setItem('hayyak.role', role) } catch { /* ignore */ }
  }, [role])
  useEffect(() => {
    document.documentElement.lang = lang; document.documentElement.dir = en ? 'ltr' : 'rtl'
    const sec = SECTIONS.find((s) => s.id === current)
    document.title = `${en ? 'HAYYAK' : 'حيّاك'} · ${sec ? L(sec) : ''}`
  }, [current, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={en ? "ops is-en" : "ops"} dir={en ? "ltr" : "rtl"} lang={lang}>
      <aside className="ops-side">
        <a className="ops-brand" href="#/ops">
          <Waves />
          <span><b>حيّاك</b><small lang="en" dir="ltr">HAYYAK</small></span>
        </a>
        <label className="ops-role">
          <span>{en ? 'Organisation and role' : 'الجهة والدور'}</span>
          <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((x) => <option key={x.id} value={x.id}>{L(x)}</option>)}
          </select>
          <small>{en ? r.enSub : r.sub}</small>
        </label>
        <nav className="ops-nav" aria-label={en ? "Sections" : "الأقسام"}>
          {SECTIONS.filter((s) => allowed.includes(s.id)).map((s) => (
            <a key={s.id} href={`#/ops/${s.id}`} aria-current={current === s.id ? 'page' : undefined}>
              <Ico name={s.icon} size={18} />
              <span>{L(s)}</span>
              {s.id === 'alerts' && (alerts.data?.length ?? 0) > 0 && <span className="nav-count">{alerts.data?.length}</span>}
            </a>
          ))}
        </nav>
        <div className="ops-side-foot">
          <span className={offline ? 'ops-env is-off' : 'ops-env'}><span className="ops-dot" />{en ? (USE_MOCK ? 'Sample data · simulated operator' : offline ? 'Server unavailable · retrying' : 'Connected · simulated operator') : USE_MOCK ? 'بيانات تجريبية · مشغّل محاكى' : offline ? 'الخادم غير متاح · نعيد المحاولة' : 'متصل بالخادم · مشغّل محاكى'}</span>
          <a href="#/geo">{en ? 'Campaign intelligence (map)' : 'الذكاء الجغرافي (الخريطة)'}</a>
          <a href="#/visitor">{en ? 'Visitor site' : 'موقع الزائر'}</a>
          <a href="#/demo">{en ? 'Presenter screen' : 'شاشة العرض'}</a>
        </div>
      </aside>
      <main className="ops-main">
        <header className="ops-top">
          <div className="ops-top-title">
            <h1>{current === 'overview' ? (en ? 'Provider Operations Center' : 'مركز عمليات المشغّل') : (() => { const sec = SECTIONS.find((s) => s.id === current); return sec ? L(sec) : '' })()}</h1>
            <p>{en ? 'AI-powered connectivity care for visitors, pilgrims and campaigns' : 'رعاية اتصال الزوار والمعتمرين والحملات بوكيل ذكي'}</p>
          </div>
          <a className="ops-top-bell" href="#/ops/alerts" aria-label={`${en ? 'Alerts' : 'التنبيهات'}: ${alerts.data?.length ?? 0}`}><Ico name="bell" size={20} />{(alerts.data?.length ?? 0) > 0 && <span />}</a>
          <button type="button" className="ops-top-lang" onClick={() => setOpsLang(en ? 'ar' : 'en')} lang={en ? 'ar' : 'en'} aria-label={en ? 'التبديل إلى العربية' : 'Switch to English'}><Ico name="globe" size={16} />{en ? 'العربية' : 'English'}</button>
          <span className="ops-top-me" title={L(r)}><Ico name="guardian" size={20} /><small>{L(r)}</small></span>
        </header>
        {offline && (
          <p className="ops-offline" role="status">{en ? 'Cannot reach the server. Showing the last data received; retrying every two seconds.' : 'تعذّر الوصول إلى الخادم. نعرض آخر بيانات وصلت، ونعيد المحاولة تلقائياً كل ثانيتين.'}</p>
        )}
        {current === 'overview' && <OpsCenter role={role} />}
        {current !== 'overview' && en && <p className="ops-ar-note">This section is available in Arabic only for now.</p>}
        <div className="ops-ar" dir="rtl" lang="ar">
        {current === 'visitors' && <div className="ops-embed"><HostPage /></div>}
        {current === 'connectivity' && <Connectivity />}
        {current === 'alerts' && <AutopilotPanel hideMoney={role === 'agent'} canToggle={role === 'operator' || role === 'host'} />}
        {current === 'alerts' && (
          <section className="ops-panel">
            <AlertQueue alerts={alerts.data ?? []} role={role} refresh={alerts.refresh} />
          </section>
        )}
        {current === 'cases' && <Cases />}
        {current === 'orgs' && <Orgs />}
        {current === 'transactions' && (
          <section className="ops-panel"><TransactionsBody role={role} /></section>
        )}
        {current === 'analytics' && <Analytics />}
        {current === 'business' && <Business />}
        {current === 'audit' && <Audit role={role} />}
        {current === 'guardian' && <Guardian />}
        </div>
      </main>
    </div>
  )
}

function TransactionsBody({ role }: { role: Role }) {
  const { data } = usePolling(() => api.getDemoEvents())
  return <EventTable events={data ?? []} role={role} />
}
