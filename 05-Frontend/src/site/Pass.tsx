// The connectivity pass: the visitor's line, read live from the operator API. Every state comes from
// the line itself (no hardcoded success). Problems open the recovery chapter in place.
import { useEffect, useState } from 'react'
import { api } from '../shared/api'
import type { LineStatus, Plan } from '../shared/types'
import { usePolling } from '../shared/usePolling'
import { PERSONA_LIST, type Persona } from '../pages/visitor/personas'
import { Contours, Ico, StarLattice } from './Art'
import { PageHead } from './Help'
import type { SiteCtx } from './Site'
import { fill } from './siteText'
import { PROVIDER_NAME } from './siteStore'
import ApprovalRequest from '../agentic/ApprovalRequest'

const SIM_OP: Record<string, string> = { en: 'Simulated operator', ar: 'مشغّل محاكى', ur: 'فرضی آپریٹر', id: 'Operator simulasi' }

type PassKey = LineStatus | 'no_balance'
const TONE: Record<PassKey, 'ok' | 'warn' | 'bad'> = { active: 'ok', low_balance: 'warn', no_balance: 'bad', not_activated: 'warn', suspended: 'bad' }

/** Whether the host group can see this visitor's line (consent), read from the host API */
export function useConsent(persona: Persona) {
  const { data, refresh } = usePolling(() => api.getLines({ q: persona.name }), [persona.id])
  const row = data?.find((l) => l.visitor_name === persona.name)
  return { consent: row ? row.consent : null, refresh }
}

export function PersonaPick({ ctx }: { ctx: SiteCtx }) {
  return (
    <label className="persona-pick">
      <span>{ctx.t.pass.demoVisitor}</span>
      <select value={ctx.personaId} onChange={(e) => ctx.setPersonaId(e.target.value)}>
        {PERSONA_LIST.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.msisdn}</option>)}
      </select>
    </label>
  )
}

export default function Pass({ ctx }: { ctx: SiteCtx }) {
  const t = ctx.t.pass
  const persona = PERSONA_LIST.find((p) => p.id === ctx.personaId) ?? PERSONA_LIST[0]
  const { data: line, error, refresh } = usePolling(() => api.getLine(persona.msisdn), [persona.msisdn])
  const { consent } = useConsent(persona)
  const [plans, setPlans] = useState<Plan[]>([])
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [restored, setRestored] = useState(false)
  useEffect(() => { api.getPlans().then(setPlans).catch(() => setPlans([])) }, [])
  useEffect(() => { setConfirm(false); setFailed(false); setRestored(false) }, [persona.id])
  useEffect(() => {
    if (!restored) return
    const id = window.setTimeout(() => setRestored(false), 8000)
    return () => window.clearTimeout(id)
  }, [restored])

  const status: LineStatus | null = line?.status ?? null
  const key: PassKey | null = status === null ? null : status === 'low_balance' && (line?.balance_sar ?? 0) <= 0 ? 'no_balance' : status
  const tone = key ? TONE[key] : 'ok'
  const plan = plans.find((p) => p.name === line?.plan)
  const allowanceMb = plan ? plan.data_gb * 1024 : null
  const pct = line && allowanceMb ? Math.max(0, Math.min(100, (100 * line.data_mb_left) / allowanceMb)) : 0
  const provider = ctx.trip.provider && ctx.trip.provider !== 'none' ? PROVIDER_NAME[ctx.trip.provider] : null
  const problem = key !== null && key !== 'active'
  const canTopup = key === 'low_balance' || key === 'no_balance' || key === 'active'

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setFailed(false)
    try {
      await fn()
      await refresh()
      setConfirm(false)
      setRestored(true)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  // The recovery track: where the visitor is in "problem → approval → connected again"
  const stage = restored ? 3 : problem ? 1 : 0 // steps completed

  return (
    <div className="s-page">
      <PageHead photo="makkah-aerial" kicker={t.kicker} title={t.title} />
      <div className="page-body pass-page">
        <div className="pass-tools">
          <PersonaPick ctx={ctx} />
          <span className="sim-tag"><span className="s-dot" />{t.simulated}</span>
        </div>

        {error && <p className="callout callout-warn" role="status"><Ico name="wifi" size={18} />{t.offlineErr}</p>}

        {!line && !error && <p className="loading">{t.loading}</p>}

        {line && key && (
          <article className={`ticket ticket-${tone}`} aria-labelledby="pass-status">
            <StarLattice className="ticket-lattice" id="ticket-lattice" />
            <Contours className="ticket-contours" lines={5} />
            <header className="ticket-head">
              <div className="ticket-provider">
                <span className="provider-mark" aria-hidden>{provider ? provider.slice(0, 1).toUpperCase() : 'S'}</span>
                <span>
                  <small>{t.provider}</small>
                  <b>{provider ? `${provider} · ${ctx.t.prepare.simulated}` : SIM_OP[ctx.lang]}</b>
                </span>
              </div>
              <span className="ticket-num" dir="ltr">{persona.msisdn}</span>
            </header>

            <div className="ticket-status">
              <span className={`status-dot status-${tone}`} aria-hidden />
              <div>
                <h2 id="pass-status">{t.status[key][0]}</h2>
                <p>{t.status[key][1]}</p>
              </div>
            </div>

            <dl className="ticket-grid">
              <div className="ticket-cell ticket-wide">
                <dt>{t.dataLeft}</dt>
                <dd>
                  <span className="big" dir="ltr">{(line.data_mb_left / 1024).toFixed(1)} GB</span>
                  {plan && <span className="s-muted">{fill(t.of, { n: plan.data_gb })}</span>}
                  <span className="s-meter" aria-hidden><span style={{ width: `${pct}%` }} /></span>
                </dd>
              </div>
              <div className="ticket-cell"><dt>{t.balance}</dt><dd dir="ltr">{line.balance_sar} SAR</dd></div>
              <div className="ticket-cell"><dt>{t.plan}</dt><dd>{line.plan}</dd></div>
              <div className="ticket-cell">
                <dt>{t.valid}</dt>
                <dd>{persona.planDaysLeft ? fill(t.validDays, { n: persona.planDaysLeft }) : plan ? fill(ctx.t.prepare.planDays, { n: plan.days }) : '—'}</dd>
              </div>
              <div className="ticket-cell"><dt>{t.activation}</dt><dd>{status === 'not_activated' ? t.notActivated : t.activated}</dd></div>
            </dl>

            <div className="ticket-tear" aria-hidden />

            <footer className="ticket-next">
              <span className="ticket-next-label">{t.next}</span>
              <ApprovalRequest msisdn={persona.msisdn} lang={ctx.lang} onDone={refresh} />
              {restored && <p className="ok-line" role="status"><Ico name="check" size={18} />{t.restored}</p>}
              {!restored && !confirm && (
                <div className="ticket-actions">
                  {canTopup && key !== 'active' && <button className="s-btn" onClick={() => setConfirm(true)}>{t.topup}</button>}
                  {key === 'active' && <button className="s-btn btn-quiet" onClick={() => setConfirm(true)}>{t.topup}</button>}
                  {key === 'not_activated' && <button className="s-btn" disabled={busy} onClick={() => run(() => api.activate(persona.msisdn))}>{busy ? t.working : t.activate}</button>}
                  {problem && <a className="s-btn btn-quiet" href="#/help">{t.getHelp}</a>}
                </div>
              )}
              {confirm && (
                <div className="confirm" role="group" aria-labelledby="confirm-title">
                  <b id="confirm-title">{t.confirmTitle}</b>
                  <span>{t.confirmBody}</span>
                  <div className="ticket-actions">
                    <button className="s-btn" disabled={busy} onClick={() => run(() => api.operatorTopup(persona.msisdn, 30))}>{busy ? t.working : t.yes}</button>
                    <button className="s-btn btn-quiet" disabled={busy} onClick={() => { setConfirm(false); setFailed(false) }}>{t.no}</button>
                  </div>
                </div>
              )}
              {failed && <p className="err-line" role="alert">{t.failed}</p>}
            </footer>

            <a className="ticket-circle" href="#/circle">
              <Ico name={consent ? 'guardian' : 'eyeoff'} size={18} />
              <span>{consent === null ? '' : consent ? fill(t.circleLine, { g: ctx.t.circle.memberGroup }) : t.circleOff}</span>
              <span className="text-link">{t.manage}<Ico name="arrow" size={14} /></span>
            </a>
          </article>
        )}

        {(problem || stage === 3) && (
          <section className="recover" aria-labelledby="recover-title">
            <h2 id="recover-title" className="s-section-title">{t.recoverTitle}</h2>
            <p className="lede">{t.recoverSub}</p>
            <ol className="s-track">
              {t.track.map((s, i) => (
                <li key={s} className={i < stage ? 's-done' : i === stage ? 's-on' : ''}>
                  <span className="track-n">{i < stage ? <Ico name="check" size={14} /> : i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  )
}
