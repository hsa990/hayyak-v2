// #/impact  Executive impact model: every input is an editable, labelled assumption except the Gartner 2019 figures
// (global, cross-industry). Deterministic arithmetic, no achieved savings claimed. Demo-session counts come from
// /cases/metrics when the server is reachable and are shown as counts, never as rates.
import { useEffect, useMemo, useState } from 'react'
import { cases, type Metrics } from '../call/casesApi'
import { tx, useLang, type L } from './Shell'
import AppShell from './AppShell'

const USD_SAR = 3.75 // SAR peg
type Key = 'calls' | 'eligible' | 'resolve' | 'agentCost' | 'fee' | 'proc' | 'infra' | 'setup'
type Asm = { k: Key; label: L; min: number; max: number; step: number; unit: 'n' | '%' | 'sar' | 'sarK'; src: 'gartner' | 'assume' | 'model'; note: L }

const ASM: Asm[] = [
  { k: 'calls', label: { ar: 'مكالمات تصل إلى موظف شهريًا', en: 'Calls reaching a live agent / month' }, min: 10000, max: 1000000, step: 5000, unit: 'n', src: 'assume', note: { ar: 'مثال لمشغّل؛ استبدله برقمك', en: 'Example operator; replace with your own' } },
  { k: 'eligible', label: { ar: 'نسبة منها مؤهلة لحيّاك', en: 'Share of them eligible for HAYYAK' }, min: 5, max: 70, step: 1, unit: '%', src: 'assume', note: { ar: 'طلبات المرحلة 1: إنترنت، رصيد، شريحة', en: 'Phase 1 requests: internet, credit, SIM' } },
  { k: 'resolve', label: { ar: 'نسبة الحل المُتحقق منه بين المؤهلة', en: 'Verified resolution rate among eligible' }, min: 10, max: 90, step: 1, unit: '%', src: 'assume', note: { ar: 'تُقاس في التجربة؛ لا قياس فعلي بعد', en: 'To be measured in the pilot; not measured yet' } },
  { k: 'agentCost', label: { ar: 'تكلفة تواصل مع موظف', en: 'Cost per live-agent contact' }, min: 5, max: 60, step: 0.5, unit: 'sar', src: 'gartner', note: { ar: '‎$8.01 × 3.75 · Gartner 2019، عالمي لكل القطاعات', en: '$8.01 × 3.75 · Gartner 2019, global, cross-industry' } },
  { k: 'fee', label: { ar: 'رسوم حيّاك لكل مكالمة محلولة', en: 'HAYYAK fee per resolved call' }, min: 0.5, max: 15, step: 0.5, unit: 'sar', src: 'model', note: { ar: 'نموذج تسعير مقترح: الدفع لكل حل', en: 'Proposed pricing: pay per resolved call' } },
  { k: 'proc', label: { ar: 'تكلفة الذكاء والصوت والاتصال لكل مكالمة', en: 'AI, voice & telephony cost per handled call' }, min: 0.05, max: 3, step: 0.05, unit: 'sar', src: 'assume', note: { ar: 'تقدير؛ يختلف حسب المزوّد والمدة', en: 'Estimate; depends on provider and duration' } },
  { k: 'infra', label: { ar: 'البنية والصيانة شهريًا (ألف ريال)', en: 'Infrastructure & maintenance / month (k SAR)' }, min: 0, max: 500, step: 5, unit: 'sarK', src: 'assume', note: { ar: 'استضافة ومراقبة ودعم', en: 'Hosting, monitoring, support' } },
  { k: 'setup', label: { ar: 'التكامل لمرة واحدة (ألف ريال)', en: 'One-time integration (k SAR)' }, min: 0, max: 5000, step: 50, unit: 'sarK', src: 'assume', note: { ar: 'محوّلات وربط الهاتف والاختبار', en: 'Adapters, telephony link, testing' } },
]

type V = Record<Key, number>
const SCEN: { id: string; label: L; v: Partial<V> }[] = [
  { id: 'cons', label: { ar: 'متحفظ', en: 'Conservative' }, v: { eligible: 10, resolve: 30, proc: 1, fee: 4, infra: 80, setup: 1500 } },
  { id: 'base', label: { ar: 'أساسي', en: 'Base' }, v: { eligible: 20, resolve: 45, proc: 0.6, fee: 3, infra: 60, setup: 900 } },
  { id: 'alt', label: { ar: 'بديل', en: 'Alternative' }, v: { eligible: 35, resolve: 60, proc: 0.5, fee: 3, infra: 60, setup: 900 } },
]
const DEFAULTS: V = { calls: 100000, eligible: 20, resolve: 45, agentCost: Math.round(8.01 * USD_SAR * 2) / 2, fee: 3, proc: 0.6, infra: 60, setup: 900 }

const fmt = (n: number, ui: 'ar' | 'en', d = 0) => n.toLocaleString(ui === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US', { maximumFractionDigits: d, minimumFractionDigits: d })
const sar = (n: number, ui: 'ar' | 'en') => {
  const a = Math.abs(n)
  const s = a >= 1e6 ? `${fmt(a / 1e6, ui, 2)}${ui === 'ar' ? ' مليون' : 'M'}` : a >= 1e4 ? `${fmt(a / 1e3, ui, 0)}${ui === 'ar' ? ' ألف' : 'k'}` : fmt(a, ui, 0)
  return `${n < 0 ? '−' : ''}${s} ${ui === 'ar' ? 'ر.س' : 'SAR'}`
}

export default function Impact() {
  const ui = useLang()
  const [v, setV] = useState<V>(DEFAULTS)
  const [scen, setScen] = useState('base')
  const [m, setM] = useState<Metrics | null>(null)
  useEffect(() => { cases.metrics().then(setM).catch(() => setM(null)) }, [])

  const r = useMemo(() => {
    const handled = v.calls * v.eligible / 100
    const resolved = handled * v.resolve / 100
    const remaining = v.calls - resolved
    const today = v.calls * v.agentCost
    const remainingCost = remaining * v.agentCost
    const fees = resolved * v.fee
    const proc = handled * v.proc
    const infra = v.infra * 1000
    const withH = remainingCost + fees + proc + infra
    const net = today - withH
    const breakEven = net > 0 ? (v.setup * 1000) / net : Infinity
    return { handled, resolved, remaining, today, remainingCost, fees, proc, infra, withH, net, breakEven, year: net * 12 - v.setup * 1000 }
  }, [v])

  const set = (k: Key, n: number) => { setV((o) => ({ ...o, [k]: n })); setScen('') }
  const pick = (id: string) => { const s = SCEN.find((x) => x.id === id)!; setV((o) => ({ ...o, ...s.v })); setScen(id) }
  const show = (a: Asm) => a.unit === '%' ? `${v[a.k]}%` : a.unit === 'sar' ? `${fmt(v[a.k], ui, v[a.k] < 1 ? 2 : 1)} ${ui === 'ar' ? 'ر.س' : 'SAR'}` : a.unit === 'sarK' ? `${fmt(v[a.k], ui)}k` : fmt(v[a.k], ui)
  const max = Math.max(r.today, r.withH) || 1
  const SEG = [
    { k: 'remainingCost', c: 'var(--forest-2)', l: { ar: 'موظفون (المكالمات المتبقية)', en: 'Agents (remaining calls)' } },
    { k: 'fees', c: 'var(--gold)', l: { ar: 'رسوم حيّاك', en: 'HAYYAK fees' } },
    { k: 'proc', c: 'var(--sand)', l: { ar: 'ذكاء وصوت واتصال', en: 'AI, voice, telephony' } },
    { k: 'infra', c: '#8a9a93', l: { ar: 'بنية وصيانة', en: 'Infrastructure & maintenance' } },
  ] as const

  return (
    <AppShell active="impact" title={{ ar: 'الأثر والعائد', en: 'Impact & ROI' }} legacy>
      <div className="ws ivr-wrap ivr-wrap--wide">
        <div className="ws-head">
          <div>
            <h1>{tx({ ar: 'الأثر والعائد', en: 'Impact & ROI' }, ui)}</h1>
            <p>{tx({ ar: 'نموذج إسقاط بافتراضات قابلة للتعديل. ليس وفورات محققة. الرقم الخارجي الوحيد: Gartner 2019 (عالمي لكل القطاعات).', en: 'A projection with editable assumptions. Not achieved savings. The only external figure: Gartner 2019 (global, cross-industry).' }, ui)}</p>
          </div>
          <div className="scen" role="group" aria-label={tx({ ar: 'سيناريو', en: 'Scenario' }, ui)}>
            {SCEN.map((s) => <button key={s.id} type="button" aria-pressed={scen === s.id} onClick={() => pick(s.id)}>{tx(s.label, ui)}</button>)}
          </div>
        </div>

        <div className="roi">
          <section className="ws-card asm" aria-labelledby="asm-h">
            <h2 id="asm-h">{tx({ ar: 'الافتراضات', en: 'Assumptions' }, ui)}</h2>
            {ASM.map((a) => (
              <div className="asm-row" key={a.k}>
                <label htmlFor={`a-${a.k}`}>{tx(a.label, ui)}<output htmlFor={`a-${a.k}`}>{show(a)}</output></label>
                <input id={`a-${a.k}`} type="range" min={a.min} max={a.max} step={a.step} value={v[a.k]} onChange={(e) => set(a.k, Number(e.target.value))} />
                <span className="asm-src">
                  <span className={`iv-cap ${a.src === 'gartner' ? 'iv-cap--built' : a.src === 'model' ? 'iv-cap--proposed' : 'iv-cap--sim'}`}>
                    {a.src === 'gartner' ? tx({ ar: 'مصدر', en: 'Source' }, ui) : a.src === 'model' ? tx({ ar: 'مقترح', en: 'Proposed' }, ui) : tx({ ar: 'افتراض', en: 'Assumption' }, ui)}
                  </span>
                  {tx(a.note, ui)}
                </span>
              </div>
            ))}
          </section>

          <div style={{ display: 'grid', gap: 20 }}>
            <section className="ws-card out" aria-live="polite" aria-label={tx({ ar: 'النتائج', en: 'Results' }, ui)}>
              <div className="out-big">
                <div><span>{tx({ ar: 'صافي شهري متوقع', en: 'Projected net per month' }, ui)}</span><b className={r.net < 0 ? 'neg' : undefined}>{sar(r.net, ui)}</b></div>
                <div><span>{tx({ ar: 'استرداد التكامل', en: 'Integration break-even' }, ui)}</span><b>{Number.isFinite(r.breakEven) ? `${fmt(r.breakEven, ui, 1)} ${tx({ ar: 'شهر', en: 'months' }, ui)}` : tx({ ar: 'لا يسترد', en: 'Never' }, ui)}</b></div>
                <div><span>{tx({ ar: 'السنة الأولى بعد التكامل', en: 'Year one after integration' }, ui)}</span><b className={r.year < 0 ? 'neg' : undefined}>{sar(r.year, ui)}</b></div>
              </div>

              <div className="iv-bars" role="img" aria-label={tx({ ar: 'مقارنة التكلفة الشهرية', en: 'Monthly cost comparison' }, ui)}>
                <div className="iv-bar">
                  <span>{tx({ ar: 'اليوم: موظفون فقط', en: 'Today: agents only' }, ui)}</span>
                  <div className="iv-bar-track"><i style={{ width: `${(r.today / max) * 100}%`, background: 'var(--line-strong)' }} /></div>
                  <b>{sar(r.today, ui)}</b>
                </div>
                <div className="iv-bar">
                  <span>{tx({ ar: 'مع حيّاك', en: 'With HAYYAK' }, ui)}</span>
                  <div className="iv-bar-track">{SEG.map((s) => <i key={s.k} style={{ width: `${(r[s.k] / max) * 100}%`, background: s.c }} />)}</div>
                  <b>{sar(r.withH, ui)}</b>
                </div>
              </div>
              <div className="legend">{SEG.map((s) => <span key={s.k}><i style={{ background: s.c }} />{tx(s.l, ui)}</span>)}</div>

              <div className="tbl-wrap">
                <table className="tbl cost-tbl">
                  <thead><tr><th>{tx({ ar: 'البند الشهري', en: 'Monthly line' }, ui)}</th><th>{tx({ ar: 'الحساب', en: 'Calculation' }, ui)}</th><th>{tx({ ar: 'المبلغ', en: 'Amount' }, ui)}</th></tr></thead>
                  <tbody>
                    <tr><td>{tx({ ar: 'مكالمات يعالجها حيّاك أولًا', en: 'Calls HAYYAK handles first' }, ui)}</td><td className="t-sub">{tx({ ar: 'مكالمات الموظفين × المؤهلة', en: 'agent calls × eligible' }, ui)}</td><td>{fmt(r.handled, ui)}</td></tr>
                    <tr><td>{tx({ ar: 'مكالمات محلولة بتحقق', en: 'Calls resolved & verified' }, ui)}</td><td className="t-sub">{tx({ ar: 'المعالجة × نسبة الحل', en: 'handled × resolution rate' }, ui)}</td><td>{fmt(r.resolved, ui)}</td></tr>
                    <tr><td>{tx({ ar: 'مكالمات تبقى للموظفين', en: 'Calls still for agents' }, ui)}</td><td className="t-sub">{tx({ ar: 'بسياق كامل وترجمة', en: 'with full context and translation' }, ui)}</td><td>{fmt(r.remaining, ui)}</td></tr>
                    <tr><td>{tx({ ar: 'تكلفة الموظفين المتبقية', en: 'Remaining agent cost' }, ui)}</td><td className="t-sub">{tx({ ar: 'المتبقية × تكلفة التواصل', en: 'remaining × cost per contact' }, ui)}</td><td>{sar(r.remainingCost, ui)}</td></tr>
                    <tr><td>{tx({ ar: 'رسوم حيّاك', en: 'HAYYAK fees' }, ui)}</td><td className="t-sub">{tx({ ar: 'المحلولة × الرسوم', en: 'resolved × fee' }, ui)}</td><td>{sar(r.fees, ui)}</td></tr>
                    <tr><td>{tx({ ar: 'ذكاء وصوت واتصال', en: 'AI, voice & telephony' }, ui)}</td><td className="t-sub">{tx({ ar: 'المعالجة × التكلفة', en: 'handled × cost' }, ui)}</td><td>{sar(r.proc, ui)}</td></tr>
                    <tr><td>{tx({ ar: 'بنية وصيانة', en: 'Infrastructure & maintenance' }, ui)}</td><td className="t-sub">{tx({ ar: 'ثابت', en: 'fixed' }, ui)}</td><td>{sar(r.infra, ui)}</td></tr>
                  </tbody>
                  <tfoot><tr><td colSpan={2}>{tx({ ar: 'الإجمالي مع حيّاك', en: 'Total with HAYYAK' }, ui)}</td><td>{sar(r.withH, ui)}</td></tr></tfoot>
                </table>
              </div>
              <p className="src" style={{ margin: 0 }}>{tx({ ar: 'تُحتسب الوفورات فقط من المكالمات المحلولة بتحقق؛ التحويل والتذكرة لا يُحتسبان. الأرقام إسقاطات لا نتائج.', en: 'Savings count only verified resolutions; transfers and tickets are not counted. Figures are projections, not results.' }, ui)}</p>
            </section>

            <section className="ws-card" style={{ padding: 20 }} aria-labelledby="meas-h">
              <h2 id="meas-h" style={{ fontSize: 15, margin: '0 0 4px' }}>{tx({ ar: 'ما قيس في هذا العرض', en: 'Measured in this demo' }, ui)}</h2>
              <p className="t-sub" style={{ margin: '0 0 12px' }}>{tx({ ar: 'أعداد مكالمات العرض من الخادم (/cases/metrics). عيّنة صغيرة: لا تُستخدم كنسب.', en: 'Demo-call counts from the server (/cases/metrics). A tiny sample: not used as rates.' }, ui)}</p>
              {m ? (
                <div className="iv-kpis" style={{ margin: 0 }}>
                  <div className="iv-kpi"><span>{tx({ ar: 'حلّها حيّاك وحده', en: 'Resolved by HAYYAK alone' }, ui)}</span><b>{m.ai_verified_resolutions}</b></div>
                  <div className="iv-kpi"><span>{tx({ ar: 'حلّها موظف بمساعدة حيّاك', en: 'Agent-resolved with HAYYAK' }, ui)}</span><b>{m.agent_resolutions_with_ai}</b></div>
                  <div className="iv-kpi"><span>{tx({ ar: 'حُوّلت لموظف', en: 'Transferred' }, ui)}</span><b>{m.transferred_to_agent}</b></div>
                  <div className="iv-kpi"><span>{tx({ ar: 'تذاكر', en: 'Tickets' }, ui)}</span><b>{m.escalated_tickets}</b></div>
                </div>
              ) : (
                <p className="t-sub" style={{ margin: 0 }}>{tx({ ar: 'الخادم غير متاح الآن؛ لا أرقام مقيسة تُعرض.', en: 'Server not reachable right now; no measured numbers shown.' }, ui)}</p>
              )}
              <a className="ivr-link" href="#/results" style={{ display: 'inline-block', marginTop: 12 }}>{tx({ ar: 'مسار الحل الكامل في العمليات ←', en: 'Full resolution pathway in Operations →' }, ui)}</a>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
