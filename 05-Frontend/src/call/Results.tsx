// #/results: what HAYYAK actually resolved, from the server's counts (/cases/metrics). Read-only.
// Rule: only verified resolutions count as resolved. A transfer or a ticket is never a resolution.
import { useEffect, useState } from 'react'
import { Waves } from '../site/Art'
import { setOpsLang, useOpsLang, type OpsLang } from '../ops/opsLang'
import { LANG_NAME } from './callScript'
import { PRIORITY_AR, STATUS_AR, cases, type Metrics, type Ticket } from './casesApi'
import './call.css'
import './agent.css'

type L = { ar: string; en: string }
const tx = (o: L, l: OpsLang) => o[l]

const RESOLVED: { k: keyof Metrics; label: L; hint: L }[] = [
  { k: 'ai_verified_resolutions', label: { ar: 'حلّها حيّاك وحده', en: 'Resolved by HAYYAK alone' }, hint: { ar: 'إجراء بموافقة العميل ثم تحقق من المشغّل', en: 'Action on the caller\'s yes, then verified with the operator' } },
  { k: 'agent_resolutions_with_ai', label: { ar: 'حلّها موظف بمساعدة حيّاك', en: 'Resolved by an agent with HAYYAK' }, hint: { ar: 'أغلقها الموظف بعد إعادة قراءة الخط', en: 'Closed by the agent after re-reading the line' } },
  { k: 'verified_ticket_resolutions', label: { ar: 'تذاكر حُلّت بتحقق', en: 'Tickets resolved and verified' }, hint: { ar: 'لا تُغلق دون إعادة فحص الخط', en: 'Never closed without re-checking the line' } },
]
const NOT_RESOLVED: { k: keyof Metrics; label: L; hint: L }[] = [
  { k: 'transferred_to_agent', label: { ar: 'حُوّلت لموظف', en: 'Transferred to an agent' }, hint: { ar: 'بكامل السياق؛ التحويل ليس حلًّا', en: 'With full context; a transfer is not a resolution' } },
  { k: 'live_translation_calls', label: { ar: 'مكالمات بترجمة حية', en: 'Calls with live translation' }, hint: { ar: 'موظف عربي ⇄ عميل بلغته، بالتناوب', en: 'Arabic agent ⇄ caller in their language, turn by turn' } },
  { k: 'escalated_tickets', label: { ar: 'تذاكر مُصعّدة', en: 'Escalated tickets' }, hint: { ar: 'فتح التذكرة ليس حلًّا', en: 'Opening a ticket is not a resolution' } },
  { k: 'unresolved_open_tickets', label: { ar: 'ما زالت مفتوحة', en: 'Still open' }, hint: { ar: 'بانتظار الفني أو العميل', en: 'Waiting on a technician or the caller' } },
]

export default function Results() {
  const ui = useOpsLang()
  const [m, setM] = useState<Metrics | null>(null)
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [err, setErr] = useState('')

  useEffect(() => {
    document.documentElement.lang = ui
    document.documentElement.dir = ui === 'ar' ? 'rtl' : 'ltr'
    document.title = ui === 'ar' ? 'حيّاك · النتائج' : 'HAYYAK · Results'
  }, [ui])

  useEffect(() => {
    let off = false
    const load = () => Promise.all([cases.metrics(), cases.list()])
      .then(([mm, tt]) => { if (!off) { setM(mm); setTickets([...tt].reverse()); setErr('') } })
      .catch((e) => { if (!off) setErr((e as Error).message) })
    void load()
    const t = window.setInterval(load, 3000)
    return () => { off = true; window.clearInterval(t) }
  }, [])

  const resolved = m ? m.ai_verified_resolutions + m.agent_resolutions_with_ai + m.verified_ticket_resolutions : 0

  return (
    <div className="cs ad" dir={ui === 'ar' ? 'rtl' : 'ltr'} lang={ui}>
      <header className="cs-head">
        <a className="cs-brand" href="#/" aria-label="HAYYAK"><Waves className="cs-waves" /><span className="cs-word">حيّاك</span></a>
        <div className="cs-head-title">
          <h1>{tx({ ar: 'النتائج · ما حُلّ فعلًا', en: 'Results · what was actually resolved' }, ui)}</h1>
          <span className="cs-sim" role="note">{tx({ ar: 'من خادم حيّاك (/cases/metrics) · مكالمات العرض فقط · بيانات محاكاة', en: 'From the HAYYAK server (/cases/metrics) · demo calls only · simulated data' }, ui)}</span>
        </div>
        <div className="cs-head-tools">
          <a className="cs-lang" href="#/call" target="_blank" rel="noreferrer">#/call</a>
          <a className="cs-lang" href="#/agent" target="_blank" rel="noreferrer">#/agent</a>
          <button type="button" className="cs-lang" onClick={() => setOpsLang(ui === 'ar' ? 'en' : 'ar')}>{ui === 'ar' ? 'English' : 'العربية'}</button>
        </div>
      </header>

      <main className="rs">
        {err && <p className="aw-tk-err">{tx({ ar: 'تعذّر الوصول لخادم حيّاك: ', en: 'HAYYAK server unreachable: ' }, ui)}<span dir="ltr">{err}</span></p>}

        <section className="rs-hero ad-card">
          <span className="rs-big" dir="ltr">{m ? resolved : '…'}</span>
          <div>
            <h2>{tx({ ar: 'حلول مُتحقق منها', en: 'Verified resolutions' }, ui)}</h2>
            <p>{tx({ ar: 'تُحسب المكالمة محلولة فقط بعد التحقق من المشغّل. التحويل لموظف أو فتح تذكرة لا يُحسب حلًّا أبدًا.', en: 'A call counts as resolved only after operator verification. A transfer or a ticket never counts as a resolution.' }, ui)}</p>
          </div>
        </section>

        <h2 className="rs-h">{tx({ ar: 'محلولة (مُتحقق منها)', en: 'Resolved (verified)' }, ui)}</h2>
        <div className="rs-grid">
          {RESOLVED.map((r) => (
            <div key={r.k} className="ad-card rs-tile is-ok">
              <b dir="ltr">{m ? String(m[r.k]) : '…'}</b><span>{tx(r.label, ui)}</span><small>{tx(r.hint, ui)}</small>
            </div>
          ))}
        </div>

        <h2 className="rs-h">{tx({ ar: 'ليست حلولًا', en: 'Not resolutions' }, ui)}</h2>
        <div className="rs-grid">
          {NOT_RESOLVED.map((r) => (
            <div key={r.k} className="ad-card rs-tile">
              <b dir="ltr">{m ? String(m[r.k]) : '…'}</b><span>{tx(r.label, ui)}</span><small>{tx(r.hint, ui)}</small>
            </div>
          ))}
        </div>

        <h2 className="rs-h">{tx({ ar: 'التذاكر', en: 'Tickets' }, ui)}</h2>
        <section className="ad-card">
          {tickets.length === 0 ? <p className="ad-muted">{tx({ ar: 'لا تذاكر بعد.', en: 'No tickets yet.' }, ui)}</p> : (
            <table className="ad-table rs-table">
              <thead><tr>
                <th>{tx({ ar: 'التذكرة', en: 'Ticket' }, ui)}</th><th>{tx({ ar: 'الحالة', en: 'Status' }, ui)}</th>
                <th>{tx({ ar: 'الأولوية', en: 'Priority' }, ui)}</th><th>{tx({ ar: 'القسم', en: 'Department' }, ui)}</th>
                <th>{tx({ ar: 'لغة العميل', en: 'Caller language' }, ui)}</th><th>{tx({ ar: 'تحقق', en: 'Verified' }, ui)}</th>
              </tr></thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id}>
                    <td dir="ltr">{t.id}</td>
                    <td>{ui === 'ar' ? STATUS_AR[t.status] : t.status}</td>
                    <td>{ui === 'ar' ? PRIORITY_AR[t.priority] : t.priority}</td>
                    <td>{ui === 'ar' ? t.department_ar : t.department}</td>
                    <td>{LANG_NAME[t.language]?.[ui] ?? t.language}</td>
                    <td>{t.resolution?.verified ? '✓' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </div>
  )
}
