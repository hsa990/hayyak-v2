// #/tickets  Ticket workspace on the HAYYAK server's shared ticket store (/cases, via Riyadh's casesApi client).
// Read + status moves only. Tickets are created from the agent desk (#/agent); a ticket is never a resolution,
// and "resolved" is only accepted by the server after it re-reads the line from the (simulated) operator.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { LANG_NAME, type CallLang } from '../call/callScript'
import { DEPARTMENTS, NEXT_STATUS, PRIORITY_AR, STATUS_AR, cases, type Priority, type Ticket, type TicketStatus } from '../call/casesApi'
import { tx, useLang, type L } from './Shell'
import AppShell from './AppShell'

const STATUS_EN: Record<TicketStatus, string> = {
  open: 'Open', assigned: 'Assigned', in_progress: 'In progress', awaiting_customer: 'Awaiting customer',
  awaiting_technical: 'Awaiting technical investigation', resolved: 'Resolved (verified)', closed: 'Closed', reopened: 'Reopened',
}
const PRIORITY_EN: Record<Priority, string> = { high: 'High', medium: 'Medium', normal: 'Normal', low: 'Low' }
const DEPT_EN: Record<string, string> = {
  technical_investigation: 'Technical investigation', network_operations: 'Network operations', account_services: 'Account services',
  sim_activation: 'SIM activation', billing: 'Billing & credit', general_support: 'General support',
}
const BY: Record<string, L> = {
  agent: { ar: 'موظف', en: 'Agent' }, ai: { ar: 'حيّاك', en: 'HAYYAK' }, system: { ar: 'النظام', en: 'System' }, hayyak: { ar: 'حيّاك', en: 'HAYYAK' },
}
const OPEN: TicketStatus[] = ['open', 'assigned', 'in_progress', 'awaiting_customer', 'awaiting_technical', 'reopened']

type T = Ticket & { created_at?: string; updated_at?: string }
const created = (t: T) => t.created_at ?? t.status_history[0]?.at ?? ''
const updated = (t: T) => t.updated_at ?? t.status_history[t.status_history.length - 1]?.at ?? created(t)

function when(iso: string, ui: 'ar' | 'en') {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(ui === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}
const mask = (msisdn: string) => (msisdn.length > 4 ? `${msisdn.slice(0, 3)} ••• ${msisdn.slice(-4)}` : msisdn)
const langName = (l: string, ui: 'ar' | 'en') => (LANG_NAME as Record<string, { ar: string; en: string }>)[l]?.[ui] ?? l
const dept = (t: Ticket, ui: 'ar' | 'en') => (ui === 'ar' ? t.department_ar || DEPARTMENTS[t.department] : DEPT_EN[t.department]) ?? t.department
const stLabel = (s: TicketStatus, ui: 'ar' | 'en') => (ui === 'ar' ? STATUS_AR : STATUS_EN)[s] ?? s

/** Delivery state of a follow-up: the backend marks simulated messages; nothing here claims a real SMS was sent */
function delivery(f: Ticket['messages'][number], ui: 'ar' | 'en') {
  const simulated = /simulated/.test(f.channel) || !f.delivered
  if (simulated) return { cls: 'iv-cap--sim', text: tx({ ar: 'محاكاة · لم تُرسل فعليًا', en: 'Simulated · not actually sent' }, ui) }
  return { cls: 'iv-cap--built', text: tx({ ar: 'سُلّمت', en: 'Delivered' }, ui) }
}

function Drawer({ t, onClose, onChange }: { t: T; onClose: () => void; onChange: (t: T) => void }) {
  const ui = useLang()
  const [busy, setBusy] = useState<TicketStatus | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  const move = async (s: TicketStatus) => {
    setBusy(s); setErr('')
    try { onChange(await cases.setStatus(t.id, s, '')) } catch (e) { setErr((e as Error).message) } finally { setBusy(null) }
  }

  // One timeline from what the server recorded: AI call → actions → ticket → status moves → follow-ups → verified outcome
  const events = useMemo(() => {
    const ev: { at: string; cls?: string; title: string; note?: string }[] = []
    if (t.original_issue) ev.push({ at: '', cls: 'tl--sys', title: tx({ ar: 'المكالمة مع حيّاك', en: 'Call with HAYYAK' }, ui), note: t.original_issue })
    t.actions_tried.forEach((a) => ev.push({ at: '', cls: 'tl--sys', title: tx({ ar: 'إجراء جُرّب', en: 'Action tried' }, ui), note: a }))
    t.status_history.forEach((h, n) => ev.push({
      at: h.at, cls: h.status === 'resolved' ? 'tl--ok' : undefined,
      title: n === 0 ? tx({ ar: 'أُنشئت التذكرة', en: 'Ticket created' }, ui) + ` · ${stLabel(h.status, ui)}` : stLabel(h.status, ui),
      note: [BY[h.by] ? tx(BY[h.by], ui) : h.by, h.note].filter(Boolean).join(' · '),
    }))
    t.messages.forEach((m) => ev.push({ at: m.at, cls: 'tl--sys', title: tx({ ar: 'تحديث للعميل', en: 'Update to the customer' }, ui) + ` · ${langName(m.language, ui)}`, note: delivery(m, ui).text }))
    if (t.resolution?.verified) ev.push({ at: t.resolution.verified_at, cls: 'tl--ok', title: tx({ ar: 'تحقق من الخط لدى المشغّل', en: 'Line verified with the operator' }, ui), note: `${t.resolution.line.status}` })
    return ev.sort((a, b) => (a.at && b.at ? a.at.localeCompare(b.at) : 0))
  }, [t, ui])

  return (
    <>
      <div className="drawer-scrim" onClick={onClose} aria-hidden />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="dr-h">
        <div className="drawer-head">
          <div>
            <h2 id="dr-h" dir="ltr" style={{ textAlign: 'start' }}>{t.id}</h2>
            <p>{tx({ ar: 'مرجع الحالة', en: 'Case' }, ui)} <span dir="ltr">{t.case_ref}</span> · <span dir="ltr">{mask(t.msisdn)}</span></p>
          </div>
          <button type="button" className="drawer-x" onClick={onClose} aria-label={tx({ ar: 'إغلاق', en: 'Close' }, ui)} autoFocus>×</button>
        </div>
        <div className="drawer-body">
          <dl className="dl">
            <dt>{tx({ ar: 'الحالة', en: 'Status' }, ui)}</dt><dd><span className={`st st--${t.status}`}>{stLabel(t.status, ui)}</span></dd>
            <dt>{tx({ ar: 'الأولوية', en: 'Priority' }, ui)}</dt><dd><span className={`pri pri--${t.priority}`}>{(ui === 'ar' ? PRIORITY_AR : PRIORITY_EN)[t.priority]}</span> <span className="t-sub">· SLA {t.sla_hours}h</span></dd>
            <dt>{tx({ ar: 'القسم', en: 'Department' }, ui)}</dt><dd>{dept(t, ui)}</dd>
            <dt>{tx({ ar: 'لغة العميل', en: 'Customer language' }, ui)}</dt><dd>{langName(t.language, ui)}</dd>
            {t.duplicate_of && <><dt>{tx({ ar: 'مكرر', en: 'Duplicate of' }, ui)}</dt><dd dir="ltr" style={{ textAlign: 'start' }}>{t.duplicate_of}</dd></>}
          </dl>
          {t.priority_reason_ar && <div className="blk"><h3>{tx({ ar: 'سبب الأولوية (قاعدة)', en: 'Why this priority (rule)' }, ui)}</h3><p lang="ar" dir="rtl">{t.priority_reason_ar}</p></div>}
          {t.original_issue && <div className="blk"><h3>{tx({ ar: 'كلام العميل الأصلي', en: 'Customer\'s own words' }, ui)}</h3><p className="quote" lang={t.language} dir={t.language === 'ar' || t.language === 'ur' ? 'rtl' : 'ltr'}>{t.original_issue}</p></div>}
          {t.summary_ar && <div className="blk"><h3>{tx({ ar: 'الملخص بالعربية', en: 'Arabic summary' }, ui)}</h3><p lang="ar" dir="rtl">{t.summary_ar}</p></div>}
          {t.unresolved_reason_ar && <div className="blk"><h3>{tx({ ar: 'لماذا لم تُحل بعد', en: 'Why it is not resolved yet' }, ui)}</h3><p lang="ar" dir="rtl">{t.unresolved_reason_ar}</p></div>}
          {t.next_steps_ar && <div className="blk"><h3>{tx({ ar: 'الخطوة التالية', en: 'Next step' }, ui)}</h3><p lang="ar" dir="rtl">{t.next_steps_ar}</p></div>}

          <div className="blk">
            <h3>{tx({ ar: 'المسار الزمني', en: 'Timeline' }, ui)}</h3>
            <ol className="tl">
              {events.map((e, n) => (
                <li key={n} className={e.cls}>
                  <b>{e.title}</b> {e.at && <span className="tl-at">· {when(e.at, ui)}</span>}
                  {e.note && <small dir="auto">{e.note}</small>}
                </li>
              ))}
            </ol>
          </div>

          {t.messages.length > 0 && (
            <div className="blk">
              <h3>{tx({ ar: 'المتابعة بلغة العميل', en: 'Follow-up in the customer\'s language' }, ui)}</h3>
              {t.messages.map((m, n) => {
                const d = delivery(m, ui)
                return (
                  <div className="fu" key={n}>
                    <div className="fu-meta"><span className={`iv-cap ${d.cls}`}>{d.text}</span><span>{langName(m.language, ui)}</span><span>{when(m.at, ui)}</span></div>
                    <div lang={m.language} dir={m.language === 'ar' || m.language === 'ur' ? 'rtl' : 'ltr'}>{m.text}</div>
                    {m.language !== 'ar' && <small className="t-sub" lang="ar" dir="rtl" style={{ display: 'block' }}>{m.text_ar}</small>}
                  </div>
                )
              })}
            </div>
          )}

          <div className="blk">
            <h3>{tx({ ar: 'نقل الحالة', en: 'Move status' }, ui)}</h3>
            <div className="moves">
              {NEXT_STATUS[t.status].map((s) => (
                <button key={s} type="button" disabled={!!busy} onClick={() => void move(s)}>
                  {busy === s ? '…' : stLabel(s, ui)}
                </button>
              ))}
            </div>
            <p className="t-sub" style={{ marginTop: 8 }}>{tx({ ar: '«حُلّت» لا تُقبل إلا بعد أن يعيد الخادم قراءة الخط من المشغّل (المحاكى).', en: '"Resolved" is accepted only after the server re-reads the line from the (simulated) operator.' }, ui)}</p>
            {err && <p className="ws-banner ws-banner--err" style={{ marginTop: 8 }} role="alert">{err}</p>}
          </div>
        </div>
      </aside>
    </>
  )
}

export default function Tickets() {
  const ui = useLang()
  const [rows, setRows] = useState<T[] | null>(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [fs, setFs] = useState<'' | 'open_all' | TicketStatus>('')
  const [fp, setFp] = useState<'' | Priority>('')
  const [fd, setFd] = useState('')
  const [fl, setFl] = useState<'' | CallLang>('')
  const [sel, setSel] = useState<string | null>(null)

  const load = useCallback(() => cases.list()
    .then((r) => { setRows(r as T[]); setErr('') })
    .catch((e) => setErr((e as Error).message)), [])
  useEffect(() => {
    void load()
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') void load() }, 4000)
    return () => window.clearInterval(id)
  }, [load])

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (rows ?? [])
      .filter((t) => !fs || (fs === 'open_all' ? OPEN.includes(t.status) : t.status === fs))
      .filter((t) => !fp || t.priority === fp)
      .filter((t) => !fd || t.department === fd)
      .filter((t) => !fl || t.language === fl)
      .filter((t) => !s || [t.id, t.case_ref, t.msisdn, t.summary_ar, t.original_issue].some((v) => String(v ?? '').toLowerCase().includes(s)))
      .sort((a, b) => updated(b).localeCompare(updated(a)))
  }, [rows, q, fs, fp, fd, fl])

  const all = rows ?? []
  const open = all.filter((t) => OPEN.includes(t.status)).length
  const high = all.filter((t) => t.priority === 'high' && OPEN.includes(t.status)).length
  const verified = all.filter((t) => (t.status === 'resolved' || t.status === 'closed') && t.resolution?.verified).length
  const current = all.find((t) => t.id === sel) ?? null
  const langs = Array.from(new Set(all.map((t) => t.language)))

  return (
    <AppShell active="tickets" title={{ ar: 'التذاكر', en: 'Tickets' }} legacy>
      <div className="ws ivr-wrap ivr-wrap--wide">
        <div className="ws-head">
          <div>
            <h1>{tx({ ar: 'التذاكر', en: 'Tickets' }, ui)}</h1>
            <p>{tx({ ar: 'المستوى الأخير بعد الوكيل الصوتي والموظف. فتح تذكرة ليس حلًّا؛ تُحتسب محلولة فقط بعد التحقق من الخط.', en: 'The last level after the voice agent and the human agent. Opening a ticket is not a resolution; it counts only once the line is verified.' }, ui)}</p>
          </div>
          <span className="iv-cap iv-cap--built">{tx({ ar: 'مبني · من خادم حيّاك (/cases)', en: 'Built · from the HAYYAK server (/cases)' }, ui)}</span>
        </div>

        {err && (
          <div className="ws-banner ws-banner--err" role="alert">
            <div><b>{tx({ ar: 'تعذّر الوصول إلى خادم التذاكر', en: 'Can\'t reach the ticket server' }, ui)}</b>
              {tx({ ar: 'التذاكر تُحفظ على الخادم فقط، لا في المتصفح. شغّل الخادم ثم أعد المحاولة.', en: 'Tickets live on the server only, never in the browser. Start the server and try again.' }, ui)} <span dir="ltr">({err})</span></div>
            <button type="button" className="ivr-btn ivr-btn--ghost ivr-btn--sm" onClick={() => void load()} style={{ marginInlineStart: 'auto' }}>{tx({ ar: 'إعادة المحاولة', en: 'Retry' }, ui)}</button>
          </div>
        )}

        <div className="iv-kpis" aria-label={tx({ ar: 'ملخص', en: 'Summary' }, ui)}>
          <div className="iv-kpi"><span>{tx({ ar: 'كل التذاكر', en: 'All tickets' }, ui)}</span><b>{rows ? all.length : '—'}</b></div>
          <div className="iv-kpi"><span>{tx({ ar: 'مفتوحة', en: 'Open' }, ui)}</span><b>{rows ? open : '—'}</b></div>
          <div className="iv-kpi"><span>{tx({ ar: 'عالية الأولوية ومفتوحة', en: 'High priority, open' }, ui)}</span><b>{rows ? high : '—'}</b></div>
          <div className="iv-kpi"><span>{tx({ ar: 'حُلّت بتحقق', en: 'Resolved & verified' }, ui)}</span><b>{rows ? verified : '—'}</b></div>
        </div>

        <div className="ws-card">
          <div className="flt" role="search">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx({ ar: 'بحث برقم التذكرة أو الحالة أو الملخص', en: 'Search ticket, case or summary' }, ui)} aria-label={tx({ ar: 'بحث', en: 'Search' }, ui)} />
            <select value={fs} onChange={(e) => setFs(e.target.value as typeof fs)} aria-label={tx({ ar: 'الحالة', en: 'Status' }, ui)}>
              <option value="">{tx({ ar: 'كل الحالات', en: 'All statuses' }, ui)}</option>
              <option value="open_all">{tx({ ar: 'المفتوحة فقط', en: 'Open only' }, ui)}</option>
              {(Object.keys(STATUS_AR) as TicketStatus[]).map((s) => <option key={s} value={s}>{stLabel(s, ui)}</option>)}
            </select>
            <select value={fp} onChange={(e) => setFp(e.target.value as typeof fp)} aria-label={tx({ ar: 'الأولوية', en: 'Priority' }, ui)}>
              <option value="">{tx({ ar: 'كل الأولويات', en: 'All priorities' }, ui)}</option>
              {(['high', 'medium', 'normal', 'low'] as Priority[]).map((p) => <option key={p} value={p}>{(ui === 'ar' ? PRIORITY_AR : PRIORITY_EN)[p]}</option>)}
            </select>
            <select value={fd} onChange={(e) => setFd(e.target.value)} aria-label={tx({ ar: 'القسم', en: 'Department' }, ui)}>
              <option value="">{tx({ ar: 'كل الأقسام', en: 'All departments' }, ui)}</option>
              {Object.keys(DEPARTMENTS).map((d) => <option key={d} value={d}>{ui === 'ar' ? DEPARTMENTS[d] : DEPT_EN[d]}</option>)}
            </select>
            <select value={fl} onChange={(e) => setFl(e.target.value as typeof fl)} aria-label={tx({ ar: 'اللغة', en: 'Language' }, ui)}>
              <option value="">{tx({ ar: 'كل اللغات', en: 'All languages' }, ui)}</option>
              {(langs.length ? langs : (['id', 'ur', 'en', 'ar'] as CallLang[])).map((l) => <option key={l} value={l}>{langName(l, ui)}</option>)}
            </select>
            <span className="flt-count" aria-live="polite">{rows ? `${list.length} / ${all.length}` : ''}</span>
          </div>

          {rows === null && !err && <div className="iv-empty" role="status">{tx({ ar: 'جارٍ تحميل التذاكر…', en: 'Loading tickets…' }, ui)}</div>}
          {rows !== null && all.length === 0 && (
            <div className="iv-empty">
              <b>{tx({ ar: 'لا تذاكر بعد', en: 'No tickets yet' }, ui)}</b>
              {tx({ ar: 'تُنشأ التذكرة من مكتب الموظف حين لا يُحل الطلب. جرّب سيناريو «لا إنترنت» في ', en: 'A ticket is opened from the agent desk when a request can\'t be resolved. Try the "no internet" scenario in ' }, ui)}
              <a className="ivr-link" href="#/call">#/call</a>.
            </div>
          )}
          {rows !== null && all.length > 0 && list.length === 0 && <div className="iv-empty"><b>{tx({ ar: 'لا نتائج', en: 'No matches' }, ui)}</b>{tx({ ar: 'غيّر البحث أو المرشحات.', en: 'Change the search or filters.' }, ui)}</div>}
          {list.length > 0 && (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>{tx({ ar: 'التذكرة', en: 'Ticket' }, ui)}</th>
                    <th>{tx({ ar: 'المشكلة', en: 'Issue' }, ui)}</th>
                    <th>{tx({ ar: 'اللغة', en: 'Language' }, ui)}</th>
                    <th>{tx({ ar: 'الأولوية', en: 'Priority' }, ui)}</th>
                    <th>{tx({ ar: 'القسم', en: 'Department' }, ui)}</th>
                    <th>{tx({ ar: 'الحالة', en: 'Status' }, ui)}</th>
                    <th>{tx({ ar: 'أُنشئت', en: 'Created' }, ui)}</th>
                    <th>{tx({ ar: 'آخر تحديث', en: 'Last update' }, ui)}</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((t) => (
                    <tr key={t.id} aria-selected={t.id === sel} tabIndex={0} onClick={() => setSel(t.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(t.id) } }}>
                      <td><div className="t-id" dir="ltr" style={{ textAlign: 'start' }}>{t.id}</div><div className="t-sub" dir="ltr" style={{ textAlign: 'start' }}>{mask(t.msisdn)}</div></td>
                      <td className="t-sum"><div lang="ar" dir="rtl">{t.summary_ar || t.original_issue || '—'}</div></td>
                      <td>{langName(t.language, ui)}</td>
                      <td><span className={`pri pri--${t.priority}`}>{(ui === 'ar' ? PRIORITY_AR : PRIORITY_EN)[t.priority]}</span></td>
                      <td>{dept(t, ui)}</td>
                      <td><span className={`st st--${t.status}`}>{stLabel(t.status, ui)}</span></td>
                      <td className="iv-num">{when(created(t), ui)}</td>
                      <td className="iv-num">{when(updated(t), ui)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <p className="t-sub" style={{ marginTop: 12 }}>{tx({ ar: 'بيانات وهمية لمكالمات العرض فقط. لا يوجد ربط حقيقي بأنظمة تذاكر أي مشغّل.', en: 'Fictional data from demo calls only. No live connection to any operator\'s ticketing system.' }, ui)}</p>
      </div>
      {current && <Drawer t={current} onClose={() => setSel(null)} onChange={(nt) => setRows((r) => (r ?? []).map((x) => (x.id === nt.id ? nt : x)))} />}
    </AppShell>
  )
}
