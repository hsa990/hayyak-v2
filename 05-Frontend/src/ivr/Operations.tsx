// #/operations: the Operations Center. Every number comes from the server (/cases/metrics, /cases/tickets) for this
// demo session; nothing is projected or invented. With no server it says "unavailable" instead of showing zeros.
// Riyadh's #/results stays as it was; this page is the operator's day-to-day view.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { LANG_NAME } from '../call/callScript'
import { PRIORITY_AR, STATUS_AR, cases, type Metrics, type Priority, type Ticket, type TicketStatus } from '../call/casesApi'
import AppShell, { Chip } from './AppShell'
import { Icon, tx, type L } from './Shell'
import { I } from './icons'
import { useOpsLang } from '../ops/opsLang'
import './ops.css'

const TITLE: L = { ar: 'مركز العمليات', en: 'Operations Center' }
const PRI_ORDER: Record<Priority, number> = { high: 0, medium: 1, normal: 2, low: 3 }
const PRI_EN: Record<Priority, string> = { high: 'High', medium: 'Medium', normal: 'Normal', low: 'Low' }
const STATUS_EN: Record<TicketStatus, string> = {
  open: 'Open', assigned: 'Assigned', in_progress: 'In progress', awaiting_customer: 'Awaiting customer',
  awaiting_technical: 'Awaiting technical', resolved: 'Resolved (verified)', closed: 'Closed', reopened: 'Reopened',
}
const OPEN: TicketStatus[] = ['open', 'assigned', 'in_progress', 'awaiting_customer', 'awaiting_technical', 'reopened']
const statusTone = (s: TicketStatus) => (s === 'resolved' || s === 'closed' ? 'ok' : s === 'reopened' ? 'bad' : s.startsWith('awaiting') ? 'warn' : 'info')

// Validated categorical slots (dataviz reference palette, light): identity of each resolution pathway
const PATH = [
  { k: 'ai', color: '#257de0', label: { ar: 'حلّ ذاتي مُتحقق منه', en: 'AI-verified resolution' } },
  { k: 'agent', color: '#f47230', label: { ar: 'موظف بمساعدة حيّاك', en: 'Agent with HAYYAK' } },
  { k: 'ticket', color: '#00b894', label: { ar: 'تذكرة حُلّت وتُحقق منها', en: 'Ticket resolved, verified' } },
  { k: 'open', color: '#f2a600', label: { ar: 'تذكرة ما زالت مفتوحة', en: 'Ticket still open' } },
] as const

function createdAt(t: Ticket) { return t.status_history[0]?.at ?? '' }
function slaLeft(t: Ticket): number | null {
  const c = Date.parse(createdAt(t)); if (!c || !t.sla_hours) return null
  return Math.round((c + t.sla_hours * 3600e3 - Date.now()) / 60e3)
}
const fmtMin = (m: number, ui: 'ar' | 'en') => {
  const a = Math.abs(m), h = Math.floor(a / 60), mm = a % 60
  const s = h ? `${h}${ui === 'ar' ? 'س' : 'h'} ${mm}${ui === 'ar' ? 'د' : 'm'}` : `${mm}${ui === 'ar' ? 'د' : 'm'}`
  return m < 0 ? (ui === 'ar' ? `متأخرة ${s}` : `${s} over`) : s
}
const time = (iso: string, ui: 'ar' | 'en') => { const d = new Date(iso); return isNaN(+d) ? '' : d.toLocaleTimeString(ui === 'ar' ? 'ar-SA' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) }

export default function Operations() {
  const [m, setM] = useState<Metrics | null>(null)
  const [list, setList] = useState<Ticket[] | null>(null)
  const [err, setErr] = useState(false)
  const [at, setAt] = useState<number | null>(null)
  const [open, setOpen] = useState<Ticket | null>(null)
  const [busy, setBusy] = useState(false)
  const ui = useOpsLang()

  const load = useCallback(async () => {
    setBusy(true)
    try {
      const [mm, ll] = await Promise.all([cases.metrics(), cases.list()])
      setM(mm); setList(ll); setErr(false); setAt(Date.now())
      setOpen((o) => (o ? ll.find((t) => t.id === o.id) ?? null : null))
    } catch { setErr(true) } finally { setBusy(false) }
  }, [])
  useEffect(() => { void load(); const id = window.setInterval(() => void load(), 6000); return () => window.clearInterval(id) }, [load])

  return (
    <AppShell active="operations" title={TITLE} sub={{ ar: 'أرقام هذه الجلسة من الخادم · المشغّل محاكى', en: 'This session’s numbers from the server · simulated operator' }}
      actions={<>
        {err ? <Chip tone="bad">{ui === 'ar' ? 'الخادم غير متاح' : 'Server unavailable'}</Chip> : at ? <Chip tone="live">{ui === 'ar' ? 'مباشر من الخادم' : 'Live from server'}</Chip> : null}
        <button type="button" className="ap-btn ap-btn--sm" onClick={() => void load()} disabled={busy}><Icon d={I.refresh} /><span className="op-hide-sm">{ui === 'ar' ? 'تحديث' : 'Refresh'}</span></button>
      </>}>
      <Body m={m} list={list} err={err} at={at} onOpen={setOpen} />
      {open && <Drawer t={open} onClose={() => setOpen(null)} />}
    </AppShell>
  )
}

function Body({ m, list, err, at, onOpen }: { m: Metrics | null; list: Ticket[] | null; err: boolean; at: number | null; onOpen: (t: Ticket) => void }) {
  const ui = useUi()
  const sorted = useMemo(() => (list ?? []).slice().sort((a, b) => {
    const ao = OPEN.includes(a.status) ? 0 : 1, bo = OPEN.includes(b.status) ? 0 : 1
    return ao - bo || PRI_ORDER[a.priority] - PRI_ORDER[b.priority] || createdAt(b).localeCompare(createdAt(a))
  }), [list])
  const feed = useMemo(() => {
    const ev: { at: string; id: string; text: L; tone: 'ok' | 'warn' | 'info' | 'off' }[] = []
    for (const t of list ?? []) {
      t.status_history.forEach((h, n) => ev.push({ at: h.at, id: t.id, tone: h.status === 'resolved' ? 'ok' : n === 0 ? 'info' : 'off',
        text: n === 0 ? { ar: `فُتحت ${t.id} · ${PRIORITY_AR[t.priority]} · ${t.department_ar}`, en: `${t.id} opened · ${PRI_EN[t.priority]} · ${t.department.replace(/_/g, ' ')}` }
          : { ar: `${t.id} ← ${STATUS_AR[h.status]}`, en: `${t.id} → ${STATUS_EN[h.status]}` } }))
      t.messages.forEach((f) => ev.push({ at: f.at, id: t.id, tone: 'warn', text: { ar: `${t.id} · رسالة متابعة بلغة العميل (${f.channel.replace(/_?simulated/, '').toUpperCase()}، محاكاة)`, en: `${t.id} · follow-up in the caller’s language (${f.channel.replace(/_?simulated/, '').toUpperCase()}, simulated)` } }))
    }
    return ev.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 14)
  }, [list])

  const v = (n: number | undefined) => (m && !err ? n ?? 0 : null)
  const ticketOpen = list ? list.filter((t) => OPEN.includes(t.status)).length : null
  const overdue = list ? list.filter((t) => OPEN.includes(t.status) && (slaLeft(t) ?? 1) < 0).length : null
  const KPI: { k: string; v: number | null; label: L; hint: L; tone?: string }[] = [
    { k: 'ai', v: v(m?.ai_verified_resolutions), label: { ar: 'حلول ذاتية مُتحقق منها', en: 'AI-verified resolutions' }, hint: { ar: 'تحقق المشغّل بعد الإجراء', en: 'operator re-check after the action' } },
    { k: 'agent', v: v(m?.agent_resolutions_with_ai), label: { ar: 'حلول موظف بمساعدة حيّاك', en: 'Agent resolutions with AI' }, hint: { ar: 'بعد تحويل بالسياق', en: 'after a context handoff' } },
    { k: 'tr', v: v(m?.transferred_to_agent), label: { ar: 'تحويلات لموظف', en: 'Transferred to an agent' }, hint: { ar: 'ليست حلولًا بذاتها', en: 'not resolutions by themselves' } },
    { k: 'lt', v: v(m?.live_translation_calls), label: { ar: 'مكالمات بترجمة حية', en: 'Live-translation calls' }, hint: { ar: 'موظف عربي ↔ لغة المتصل', en: 'Arabic agent ↔ caller’s language' } },
    { k: 'tk', v: v(m?.escalated_tickets), label: { ar: 'تذاكر مُصعّدة', en: 'Escalated tickets' }, hint: { ar: 'منها مفتوحة الآن: ', en: 'open now: ' } },
    { k: 'sla', v: err ? null : overdue, label: { ar: 'تجاوزت مهلة الخدمة', en: 'Past SLA' }, hint: { ar: 'من التذاكر المفتوحة', en: 'of open tickets' }, tone: overdue ? 'bad' : undefined },
  ]

  const path = m && !err ? [m.ai_verified_resolutions, m.agent_resolutions_with_ai, m.verified_ticket_resolutions, m.unresolved_open_tickets] : null
  const total = path ? path.reduce((a, b) => a + b, 0) : 0

  return (
    <div className="op">
      {err && <div className="op-banner" role="alert"><Icon d={I.info} />{tx({ ar: 'تعذّر الوصول إلى الخادم. لا نعرض أرقامًا لا نملكها؛ أعد المحاولة بعد تشغيل الخادم.', en: 'The server cannot be reached. We show no numbers we do not have; retry once it is running.' }, ui)}</div>}

      <section className="op-kpis" aria-label={tx({ ar: 'المؤشرات', en: 'Key figures' }, ui)}>
        {KPI.map((k) => (
          <div key={k.k} className={`op-kpi${k.tone === 'bad' ? ' is-bad' : ''}`}>
            <span className="op-kpi-l">{tx(k.label, ui)}</span>
            <b className="op-kpi-v" data-num>{k.v === null ? '—' : k.v}</b>
            <span className="op-kpi-h">{k.v === null ? tx({ ar: 'غير متاح', en: 'unavailable' }, ui) : <>{tx(k.hint, ui)}{k.k === 'tk' && ticketOpen !== null ? ticketOpen : ''}</>}</span>
          </div>
        ))}
      </section>

      <div className="op-grid">
        <section className="ap-panel op-path" aria-labelledby="op-path-h">
          <div className="ap-panel-h"><h2 id="op-path-h">{tx({ ar: 'مسارات الحل', en: 'Resolution pathways' }, ui)}</h2><span className="ap-muted op-small">{tx({ ar: 'التحويل وحده لا يُحتسب حلًّا', en: 'A transfer alone is never counted as resolved' }, ui)}</span></div>
          <div className="op-pad">
            {!path ? <p className="ap-muted">{tx({ ar: 'غير متاح دون الخادم.', en: 'Unavailable without the server.' }, ui)}</p>
              : total === 0 ? <Empty ui={ui} />
                : <>
                  <div className="op-stack" role="img" aria-label={PATH.map((p, i) => `${tx(p.label, ui)}: ${path[i]}`).join(' · ')}>
                    {PATH.map((p, i) => path[i] > 0 && (
                      <span key={p.k} style={{ flexGrow: path[i], background: p.color }} title={`${tx(p.label, ui)}: ${path[i]} (${Math.round(path[i] / total * 100)}%)`} />
                    ))}
                  </div>
                  <table className="op-legend">
                    <tbody>
                      {PATH.map((p, i) => (
                        <tr key={p.k}>
                          <td><i style={{ background: p.color }} aria-hidden />{tx(p.label, ui)}</td>
                          <td data-num>{path[i]}</td>
                          <td data-num className="ap-muted">{Math.round(path[i] / total * 100)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>}
          </div>
        </section>

        <section className="ap-panel op-feed" aria-labelledby="op-feed-h">
          <div className="ap-panel-h"><h2 id="op-feed-h">{tx({ ar: 'النشاط', en: 'Activity' }, ui)}</h2>{at && <span className="ap-muted op-small" data-num>{time(new Date(at).toISOString(), ui)}</span>}</div>
          {feed.length === 0 ? <div className="op-pad"><p className="ap-muted">{tx({ ar: 'لا نشاط بعد في هذه الجلسة.', en: 'No activity yet in this session.' }, ui)}</p></div>
            : <ol className="op-ev">{feed.map((e, n) => <li key={n} className={`is-${e.tone}`}><time data-num>{time(e.at, ui)}</time><span>{tx(e.text, ui)}</span></li>)}</ol>}
        </section>
      </div>

      <section className="ap-panel op-table" aria-labelledby="op-t-h">
        <div className="ap-panel-h"><h2 id="op-t-h">{tx({ ar: 'التذاكر حسب الأولوية', en: 'Tickets by priority' }, ui)}</h2><a className="ap-btn ap-btn--sm ap-btn--ghost" href="#/tickets">{tx({ ar: 'كل التذاكر', en: 'All tickets' }, ui)}</a></div>
        {!list ? <div className="op-pad"><p className="ap-muted">{err ? tx({ ar: 'غير متاح.', en: 'Unavailable.' }, ui) : '…'}</p></div>
          : sorted.length === 0 ? <div className="op-pad"><Empty ui={ui} /></div>
            : <div className="op-scroll">
              <table className="op-tb">
                <thead><tr>
                  <th>{tx({ ar: 'التذكرة', en: 'Ticket' }, ui)}</th><th>{tx({ ar: 'المشكلة', en: 'Issue' }, ui)}</th><th>{tx({ ar: 'اللغة', en: 'Language' }, ui)}</th>
                  <th>{tx({ ar: 'الأولوية', en: 'Priority' }, ui)}</th><th className="op-hide-md">{tx({ ar: 'القسم', en: 'Team' }, ui)}</th><th>{tx({ ar: 'الحالة', en: 'Status' }, ui)}</th><th>{tx({ ar: 'المهلة', en: 'SLA' }, ui)}</th>
                </tr></thead>
                <tbody>
                  {sorted.map((t) => {
                    const left = OPEN.includes(t.status) ? slaLeft(t) : null
                    return (
                      <tr key={t.id} tabIndex={0} onClick={() => onOpen(t)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(t) } }}>
                        <td dir="ltr" className="op-id">{t.id}</td>
                        <td className="op-issue" dir="auto">{t.original_issue || t.summary_ar}</td>
                        <td>{LANG_NAME[t.language]?.[ui] ?? t.language}</td>
                        <td><span className={`op-pri op-pri--${t.priority}`}>{ui === 'ar' ? PRIORITY_AR[t.priority] : PRI_EN[t.priority]}</span></td>
                        <td className="op-hide-md">{ui === 'ar' ? t.department_ar : t.department.replace(/_/g, ' ')}</td>
                        <td><Chip tone={statusTone(t.status)}>{ui === 'ar' ? STATUS_AR[t.status] : STATUS_EN[t.status]}</Chip></td>
                        <td data-num className={left !== null && left < 0 ? 'op-late' : ''}>{left === null ? '—' : fmtMin(left, ui)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>}
      </section>
    </div>
  )
}

function Empty({ ui }: { ui: 'ar' | 'en' }) {
  return (
    <div className="op-empty">
      <p>{tx({ ar: 'لا مكالمات ولا تذاكر بعد في هذه الجلسة.', en: 'No calls or tickets yet in this session.' }, ui)}</p>
      <a className="ap-btn ap-btn--primary ap-btn--sm" href="#/trial">{tx({ ar: 'شغّل تجربة موجّهة', en: 'Run a guided trial' }, ui)}</a>
    </div>
  )
}

function Drawer({ t, onClose }: { t: Ticket; onClose: () => void }) {
  const ui = useUi()
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  return (
    <>
      <button type="button" className="op-scrim" aria-label={tx({ ar: 'إغلاق', en: 'Close' }, ui)} onClick={onClose} />
      <aside className="op-drawer" role="dialog" aria-modal="true" aria-labelledby="op-d-h" dir={ui === 'ar' ? 'rtl' : 'ltr'}>
        <header>
          <div><h2 id="op-d-h" dir="ltr">{t.id}</h2><span className="ap-muted op-small">{tx({ ar: 'الحالة', en: 'Case' }, ui)} <span dir="ltr">{t.case_ref}</span></span></div>
          <button type="button" className="ap-btn ap-btn--sm ap-btn--ghost" onClick={onClose} aria-label={tx({ ar: 'إغلاق', en: 'Close' }, ui)}><Icon d={I.x} /></button>
        </header>
        <div className="op-d-chips">
          <Chip tone={statusTone(t.status)}>{ui === 'ar' ? STATUS_AR[t.status] : STATUS_EN[t.status]}</Chip>
          <span className={`op-pri op-pri--${t.priority}`}>{ui === 'ar' ? PRIORITY_AR[t.priority] : PRI_EN[t.priority]}</span>
          <Chip tone="off">{LANG_NAME[t.language]?.[ui] ?? t.language}</Chip>
        </div>
        <dl className="op-d-kv">
          <dt>{tx({ ar: 'القسم', en: 'Team' }, ui)}</dt><dd>{t.department_ar}</dd>
          <dt>{tx({ ar: 'سبب الأولوية', en: 'Why this priority' }, ui)}</dt><dd>{t.priority_reason_ar}</dd>
          <dt>{tx({ ar: 'الملخص', en: 'Summary' }, ui)}</dt><dd>{t.summary_ar}</dd>
          <dt>{tx({ ar: 'لماذا لم تُحل', en: 'Why not resolved' }, ui)}</dt><dd>{t.unresolved_reason_ar || '—'}</dd>
          <dt>{tx({ ar: 'الخطوة التالية', en: 'Next step' }, ui)}</dt><dd>{t.next_steps_ar}</dd>
          {t.actions_tried.length > 0 && <><dt>{tx({ ar: 'جُرّب', en: 'Tried' }, ui)}</dt><dd>{t.actions_tried.join(' · ')}</dd></>}
        </dl>
        <h3>{tx({ ar: 'السجل', en: 'History' }, ui)}</h3>
        <ol className="op-ev">
          {t.status_history.map((h, n) => <li key={n} className={h.status === 'resolved' ? 'is-ok' : 'is-off'}><time data-num>{time(h.at, ui)}</time><span>{ui === 'ar' ? STATUS_AR[h.status] : STATUS_EN[h.status]}{h.note ? ` · ${h.note}` : ''}</span></li>)}
          {t.messages.map((f, n) => <li key={`m${n}`} className="is-warn"><time data-num>{time(f.at, ui)}</time><span>{f.text_ar}<small className="ap-muted"> · {tx({ ar: 'تسليم محاكاة', en: 'simulated delivery' }, ui)}</small></span></li>)}
        </ol>
        {t.resolution && <p className="op-res"><Icon d={I.check} />{t.resolution.note}</p>}
        <a className="ap-btn ap-btn--primary" href="#/tickets">{tx({ ar: 'افتح في مساحة التذاكر', en: 'Open in the ticket workspace' }, ui)}</a>
      </aside>
    </>
  )
}

function useUi() { return useOpsLang() }
