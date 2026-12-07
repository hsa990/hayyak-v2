// Pre-arrival concierge: questions on one side, a live journey summary on the other (stacked on phones).
// No passport, visa or fingerprint is ever asked for. Plans come from the operator API (simulated here).
import { useEffect, useState } from 'react'
import { api } from '../shared/api'
import type { Plan } from '../shared/types'
import { PERSONA_LIST } from '../pages/visitor/personas'
import { recommend } from '../pages/visitor/preArrivalText'
import { markPreArrival } from '../pages/visitor/preArrivalStore'
import { Ico } from './Art'
import { PageHead } from './Help'
import type { SiteCtx } from './Site'
import { fill } from './siteText'
import { PROVIDER_NAME, type Provider, type TripPlan } from './siteStore'

function Seg<T extends string | number>({ label, value, options, text, onChange, disabled }: {
  label: string; value: T | null; options: T[]; text: (o: T) => string; onChange: (o: T) => void; disabled?: (o: T) => boolean
}) {
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="s-seg">
        {options.map((o) => (
          <label key={String(o)} className={o === value ? 'seg-opt seg-opt-on' : 'seg-opt'} aria-disabled={disabled?.(o) || undefined}>
            <input type="radio" name={label} checked={o === value} disabled={disabled?.(o)} onChange={() => onChange(o)} />
            {text(o)}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default function Prepare({ ctx }: { ctx: SiteCtx }) {
  const p = ctx.t.prepare
  const { trip, setTrip, lang } = ctx
  const [step, setStep] = useState(trip.done ? 5 : 0)
  const [plans, setPlans] = useState<Plan[]>([])
  useEffect(() => { api.getPlans().then(setPlans).catch(() => setPlans([])) }, [])

  const set = (patch: Partial<TripPlan>) => setTrip({ ...trip, ...patch, done: patch.done ?? false })
  const rec = recommend(plans, trip.stay)
  const plan = plans.find((x) => x.id === (trip.planId ?? rec?.id))
  const planName = (x: Plan) => (lang === 'ar' ? x.name_ar : x.name)
  const noEsim = trip.phone === 'a12'
  const last = p.steps.length - 1

  const finish = () => {
    const persona = PERSONA_LIST.find((x) => x.id === ctx.personaId) ?? PERSONA_LIST[0]
    if (plan) markPreArrival(persona.msisdn, trip.sim ?? 'physical', plan.name)
    setTrip({ ...trip, planId: plan?.id ?? null, done: true })
  }

  const summary: [string, string | null][] = [
    [p.sumTrip, `${p.trips[trip.trip]} · ${p.cities[trip.city]} · ${fill(p.days, { n: trip.stay })}`],
    [p.sumPhone, trip.phone ? p.phones[trip.phone] : null],
    [p.sumSim, trip.sim ? (trip.sim === 'esim' ? p.esim : p.physical) : null],
    [p.sumProvider, trip.provider ? (trip.provider === 'none' ? p.noPreference : PROVIDER_NAME[trip.provider]) : null],
    [p.sumPlan, plan && step >= 3 ? `${planName(plan)} · ${p.simulated}` : null],
    [p.sumCircle, step >= 4 ? [trip.group && p.circleGroup, trip.family && p.circleFamily].filter(Boolean).join(' · ') || '—' : null],
  ]

  return (
    <div className="s-page">
      <PageHead photo="jeddah" kicker={p.kicker} title={p.title} sub={p.sub} />
      <div className="page-body concierge">
        <section className="concierge-main" aria-labelledby="prep-step">
          <ol className="stepper" aria-label={p.kicker}>
            {p.steps.map((s, i) => (
              <li key={s} className={i === step ? 's-on' : i < step ? 's-done' : ''}>
                <button type="button" onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
                  <span className="stepper-n">{i < step ? <Ico name="check" size={14} /> : i + 1}</span>
                  <span className="stepper-label">{s}</span>
                </button>
              </li>
            ))}
          </ol>

          <h2 id="prep-step" className="step-title">{p.steps[step]}</h2>

          {step === 0 && (
            <div className="fields">
              <Seg label={p.trip} value={trip.trip} options={['umrah', 'hajj', 'visit'] as TripPlan['trip'][]} text={(o) => p.trips[o]} onChange={(o) => set({ trip: o })} />
              <Seg label={p.arrive} value={trip.city} options={['JED', 'MED', 'RUH'] as TripPlan['city'][]} text={(o) => p.cities[o]} onChange={(o) => set({ city: o })} />
              <Seg label={p.stay} value={trip.stay} options={[7, 10, 15, 21, 30]} text={(o) => fill(p.days, { n: o })} onChange={(o) => set({ stay: o })} />
            </div>
          )}

          {step === 1 && (
            <div className="fields">
              <Seg label={p.phone} value={trip.phone} options={['iphone', 'a12', 'unsure'] as NonNullable<TripPlan['phone']>[]} text={(o) => p.phones[o]}
                onChange={(o) => set({ phone: o, sim: o === 'a12' ? 'physical' : trip.sim ?? (o === 'iphone' ? 'esim' : null) })} />
              {trip.phone && (
                <p className={noEsim ? 'callout callout-warn' : 'callout'}>
                  <Ico name={noEsim ? 'sim' : trip.phone === 'unsure' ? 'help' : 'check'} size={18} />
                  {trip.phone === 'iphone' ? p.phoneOk : trip.phone === 'a12' ? p.phoneNo : p.phoneUnsure}
                </p>
              )}
              <Seg label={p.simKind} value={trip.sim} options={['esim', 'physical'] as NonNullable<TripPlan['sim']>[]} text={(o) => (o === 'esim' ? p.esim : p.physical)}
                disabled={(o) => o === 'esim' && noEsim} onChange={(o) => set({ sim: o })} />
            </div>
          )}

          {step === 2 && (
            <fieldset className="field">
              <legend>{p.needs}</legend>
              <div className="checks">
                {(Object.keys(p.needList) as (keyof typeof p.needList)[]).map((k) => (
                  <label key={k} className={trip.needs.includes(k) ? 'check check-on' : 'check'}>
                    <input type="checkbox" checked={trip.needs.includes(k)}
                      onChange={() => set({ needs: trip.needs.includes(k) ? trip.needs.filter((x) => x !== k) : [...trip.needs, k] })} />
                    <span>{p.needList[k]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {step === 3 && (
            <div className="fields">
              <Seg label={p.provider} value={trip.provider} options={['stc', 'mobily', 'zain', 'none'] as Provider[]}
                text={(o) => (o === 'none' ? p.noPreference : PROVIDER_NAME[o])} onChange={(o) => set({ provider: o })} />
              <p className="fine">{p.providerNote}</p>
              <fieldset className="field">
                <legend>{p.plan} <span className="tag">{p.simulated}</span></legend>
                <div className="plans">
                  {plans.map((x) => {
                    const on = x.id === plan?.id
                    return (
                      <label key={x.id} className={on ? 'plan plan-on' : 'plan'}>
                        <input type="radio" name="plan" checked={on} onChange={() => set({ planId: x.id })} />
                        <span className="plan-name">{planName(x)}</span>
                        <span className="plan-meta">{fill(p.planDays, { n: x.days })} · {fill(p.planData, { n: x.data_gb })}</span>
                        <span className="plan-price" dir="ltr">SAR {x.price_sar}</span>
                        {x.id === rec?.id && <span className="plan-rec">{fill(p.recommended, { n: trip.stay })}</span>}
                      </label>
                    )
                  })}
                </div>
                <p className="fine">{p.planNote}</p>
              </fieldset>
              <div className="req">
                <h3>{p.req}</h3>
                <ul>{p.reqList.map((r) => <li key={r}>{r}</li>)}</ul>
              </div>
            </div>
          )}

          {step === 4 && (
            <fieldset className="field">
              <legend>{p.circle}</legend>
              <div className="checks checks-col">
                <label className={trip.group ? 'check check-on' : 'check'}>
                  <input type="checkbox" checked={trip.group} onChange={() => set({ group: !trip.group })} />
                  <span><b>{p.circleGroup}</b><small>{p.circleGroupSub}</small></span>
                </label>
                <label className={trip.family ? 'check check-on' : 'check'}>
                  <input type="checkbox" checked={trip.family} onChange={() => set({ family: !trip.family })} />
                  <span><b>{p.circleFamily}</b><small>{p.circleFamilySub}</small></span>
                </label>
              </div>
              <a className="text-link" href="#/circle">{ctx.t.nav.circle}<Ico name="arrow" size={16} /></a>
            </fieldset>
          )}

          {step === 5 && (
            <div className="fields">
              <div className="keep-card">
                <h3>{p.offline}</h3>
                <ol>{p.offlineList.map((r) => <li key={r}>{r}</li>)}</ol>
              </div>
              {trip.done && (
                <div className="ready" role="status">
                  <Ico name="check" size={22} />
                  <div>
                    <b>{p.ready}</b>
                    <span>{p.readySub}</span>
                  </div>
                  <a className="s-btn" href="#/here">{p.goPass}</a>
                </div>
              )}
            </div>
          )}

          <div className="step-nav">
            {step > 0 && <button type="button" className="s-btn btn-quiet" onClick={() => setStep(step - 1)}>{p.back}</button>}
            {step < last && <button type="button" className="s-btn" onClick={() => setStep(step + 1)}>{p.next}</button>}
            {step === last && !trip.done && <button type="button" className="s-btn" onClick={finish}>{p.finish}</button>}
          </div>
        </section>

        <aside className="s-summary" aria-label={p.summary}>
          <h2>{p.summary}</h2>
          <dl>
            {summary.map(([k, v]) => (
              <div key={k} className={v ? 's-sum-row' : 's-sum-row sum-empty'}>
                <dt>{k}</dt>
                <dd>{v ?? p.notYet}</dd>
              </div>
            ))}
          </dl>
          <div className="sum-ticket" aria-hidden>
            <span>{p.cities[trip.city]}</span>
            <Ico name="plane" size={18} />
            <span>{fill(p.days, { n: trip.stay })}</span>
          </div>
        </aside>
      </div>
    </div>
  )
}
