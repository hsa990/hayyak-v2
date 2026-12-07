// The autopilot, seen from the dashboard: what the agent found, why, what it did, and what waits on whom.
import { useSyncExternalStore } from 'react'
import { autopilot, OFFER_SAR, type AgentCase, type CaseState } from './autopilot'
import './agentic.css'

const STATE_AR: Record<CaseState, string> = {
  awaiting_visitor: 'بانتظار موافقة الزائر',
  needs_human: 'محوّلة لموظف',
  guided: 'بانتظار تسجيل الزائر',
  watching: 'تحت المتابعة',
  resolved: 'حُلّت',
  declined: 'رفض الزائر',
  blocked: 'تعيد المحاولة',
}
const KIND_AR: Record<AgentCase['kind'], string> = {
  low_balance: 'رصيد منخفض', not_activated: 'لم يُفعّل', suspended: 'خط موقوف', active: 'يعمل', phone_off: 'الجوال مغلق',
}
const clock = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

export function useAutopilot() {
  return useSyncExternalStore(autopilot.subscribe, autopilot.get)
}

/** hideMoney: the support-staff view never shows balances */
export default function AutopilotPanel({ hideMoney = false, canToggle = true, limit }: { hideMoney?: boolean; canToggle?: boolean; limit?: number }) {
  const s = useAutopilot()
  const shown = limit ? s.cases.slice(0, limit) : s.cases
  return (
    <section className="ap ops-panel ops-span" aria-labelledby="ap-title">
      <header className="ap-head">
        <div>
          <h2 id="ap-title">
            <span className={s.on ? (s.error ? 'ap-pulse is-warn' : 'ap-pulse') : 'ap-pulse is-off'} aria-hidden />
            الوكيل الآلي
          </h2>
          <p className="ap-status" role="status">
            {!s.on ? 'متوقف: التنبيهات تنتظر إجراءً يدوياً.'
              : s.error ? 'تعذّر الوصول للخادم. يعيد الوكيل المحاولة تلقائياً، ولا يتخذ أي إجراء حتى يعود الاتصال.'
                : `يعمل تلقائياً: يرصد ويشخّص ويتصرف كل 3 ثوانٍ${s.lastRun ? ` · آخر فحص ${clock(s.lastRun)}` : ''}`}
          </p>
        </div>
        {canToggle && (
          <label className="ap-toggle">
            <input type="checkbox" checked={s.on} onChange={(e) => autopilot.setOn(e.target.checked)} />
            <span>{s.on ? 'تشغيل تلقائي' : 'متوقف'}</span>
          </label>
        )}
      </header>

      <dl className="ap-stats">
        <div><dt>حالات مفتوحة</dt><dd>{s.stats.open}</dd></div>
        <div><dt>بانتظار الزائر</dt><dd>{s.stats.awaiting}</dd></div>
        <div><dt>محوّلة لموظف</dt><dd>{s.stats.human}</dd></div>
        <div><dt>حُلّت</dt><dd>{s.stats.resolved}{s.stats.medianMin !== null && <small> · {s.stats.medianMin < 1 ? 'أقل من دقيقة' : `${Math.round(s.stats.medianMin)} د`}</small>}</dd></div>
      </dl>

      <p className="ap-rules">
        حدود الوكيل: لا يشحن إلا بعد «نعم» من الزائر ({OFFER_SAR} ريالاً من كتالوج المشغّل) · يحترم الرفض ولا يكرر السؤال · لا يرفع إيقافاً · لا يجمع جوازاً أو بصمة.
      </p>

      {shown.length === 0 ? (
        <p className="ops-empty">{s.on ? 'لا شيء يحتاج تدخلاً الآن. الوكيل يراقب.' : 'شغّل الوكيل ليعمل على التنبيهات.'}</p>
      ) : (
        <ol className="ap-list">
          {shown.map((c) => (
            <li key={c.key} className={`ap-case ap-${c.state}`}>
              <details>
                <summary>
                  <span className="ap-kind">{KIND_AR[c.kind]}</span>
                  <b className="ap-who"><bdi>{c.name}</bdi></b>
                  <span className="ap-state">{STATE_AR[c.state]}{c.ticket ? ` · ${c.ticket}` : ''}</span>
                  <span className="ap-why">{c.state === 'resolved' ? (c.resolvedBy ?? '') : hideMoney ? c.why.replace(/\d+(\.\d+)? ريال/g, '•••') : c.why}</span>
                  <span className="ap-more">لماذا؟</span>
                </summary>
                <div className="ap-detail">
                  <p><b>الخطوة التالية:</b> {c.next}</p>
                  <dl className="ap-evidence">
                    {c.evidence.filter((e) => !(hideMoney && e.money)).map((e) => (
                      <div key={e.label}><dt>{e.label}</dt><dd>{e.value}</dd></div>
                    ))}
                  </dl>
                  <ol className="ap-log" aria-label="ما فعله الوكيل">
                    {c.log.map((l, i) => <li key={i}><time dir="ltr">{clock(l.at)}</time> {hideMoney ? l.text.replace(/\d+(\.\d+)? ريال(اً)?/g, '•••') : l.text}</li>)}
                  </ol>
                </div>
              </details>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** One line for screens with no room for the panel (host dashboard, split demo): live status + the latest action */
export function AutopilotStrip() {
  const s = useAutopilot()
  const last = s.cases.flatMap((c) => c.log.map((l) => ({ ...l, name: c.name }))).sort((a, b) => b.at - a.at)[0]
  return (
    <a className="ap-strip" href="#/ops/alerts" aria-label="الوكيل الآلي: افتح التفاصيل">
      <span className={s.on ? (s.error ? 'ap-pulse is-warn' : 'ap-pulse') : 'ap-pulse is-off'} aria-hidden />
      <b>الوكيل الآلي</b>
      <span>{s.on ? `${s.stats.open} حالات · ${s.stats.awaiting} بانتظار موافقة الزائر · ${s.stats.human} لموظف · ${s.stats.resolved} حُلّت` : 'متوقف'}</span>
      {s.on && last && <span className="ap-strip-last"><time dir="ltr">{clock(last.at)}</time> <bdi>{last.name}</bdi>: {last.text}</span>}
    </a>
  )
}
