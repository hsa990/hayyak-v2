// "Before you travel": the visitor sets up their Saudi line at home, on home Wi-Fi, in their own language.
// Nothing here asks for a passport, visa or fingerprint: registration stays with the operator on arrival.
import { useEffect, useState } from 'react'
import { api } from '../../shared/api'
import type { Plan } from '../../shared/types'
import { APP_TEXT, fill } from './appText'
import type { Persona } from './personas'
import { PRE_TEXT, recommend, type Airport, type Phone, type Trip } from './preArrivalText'
import { markPreArrival } from './preArrivalStore'
import './app.css'

const ICON: Record<string, string> = {
  plane: 'M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z',
  sim: 'M7 3h7l5 5v13H7zM10 12h4v5h-4z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
  check: 'M20 6 9 17l-5-5',
  users: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M22 19v-1a3 3 0 0 0-3-2.87M16 4.13a3 3 0 0 1 0 5.74',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2',
  store: 'M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6',
  shield: 'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4',
  arrow: 'M9 6l6 6-6 6',
  phone: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2M11 18h2',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v5M12 8h.01',
}
const Ico = ({ name, size = 20 }: { name: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={ICON[name]} />
  </svg>
)

function Choice<T extends string | number>({ value, options, label, onChange }: { value: T; options: T[]; label: (o: T) => string; onChange: (o: T) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button key={String(o)} type="button" role="radio" aria-checked={o === value} className={o === value ? 'seg-btn seg-on' : 'seg-btn'} onClick={() => onChange(o)}>
          {label(o)}
        </button>
      ))}
    </div>
  )
}

export default function PreArrival({ persona, onLanded, clock = '9:41' }: { persona: Persona; onLanded: () => void; clock?: string }) {
  const t = PRE_TEXT[persona.lang]
  const dir = APP_TEXT[persona.lang].dir
  const [step, setStep] = useState(0)
  const [trip, setTrip] = useState<Trip>('umrah')
  const [stay, setStay] = useState(15)
  const [plans, setPlans] = useState<Plan[]>([])
  const [airport, setAirport] = useState<Airport>('JED')
  const [consent, setConsent] = useState(true)
  const [phone, setPhone] = useState<Phone>(persona.id === 'siti' ? 'a12' : 'iphone')
  const [sim, setSim] = useState<'esim' | 'physical'>(persona.id === 'siti' ? 'physical' : 'esim')
  const noEsim = phone === 'a12'
  const pickPhone = (p: Phone) => { setPhone(p); if (p === 'a12') setSim('physical') }
  const [planId, setPlanId] = useState<string | null>(null)
  const [installed, setInstalled] = useState(false)

  useEffect(() => { api.getPlans().then(setPlans).catch(() => setPlans([])) }, [])
  const rec = recommend(plans, stay)
  const plan = plans.find((p) => p.id === (planId ?? rec?.id))
  const airportName = t.airports[airport]

  return (
    <div className="app pre" dir={dir} lang={persona.lang}>
      <div className="phone-status app-status" dir="ltr">
        <span>{clock}</span>
        <span className="notch" />
        <span>Home Wi‑Fi ▮</span>
      </div>

      <div className="app-screen">
        {step === 0 && (
          <div className="pre-welcome">
            <div className="pre-art" aria-hidden>
              <span className="pre-orbit" />
              <span className="pre-plane"><Ico name="plane" size={26} /></span>
              <span className="pre-sim"><Ico name="sim" size={34} /></span>
            </div>
            <span className="brand pre-brand"><span className="brand-mark">ح</span><span className="brand-name">Hayyak</span></span>
            <h1 className="pre-title">{t.welcomeTitle}</h1>
            <p className="pre-sub">{t.welcomeSub}</p>
            <ul className="pre-points">
              {t.points.map((p, i) => (
                <li key={i}><span className="pt-icon"><Ico name={['plane', 'sim', 'globe'][i]} size={16} /></span>{p}</li>
              ))}
            </ul>
            <p className="privacy"><Ico name="shield" size={16} />{APP_TEXT[persona.lang].privacy}</p>
          </div>
        )}

        {step > 0 && step < 4 && (
          <div className="pre-step">
            <div className="pre-progress" aria-label={fill(t.stepOf, { n: step })}>
              {[1, 2, 3].map((n) => <span key={n} className={n <= step ? 'bar bar-on' : 'bar'} />)}
            </div>
            <span className="pre-count">{fill(t.stepOf, { n: step })}</span>

            {step === 1 && (
              <>
                <h1 className="pre-h">{t.tripTitle}</h1>
                <label className="field-label">{t.tripType}</label>
                <Choice value={trip} options={['umrah', 'hajj', 'visit'] as Trip[]} label={(o) => t.trips[o]} onChange={setTrip} />
                <label className="field-label">{t.stay}</label>
                <Choice value={stay} options={[10, 15, 21]} label={(o) => fill(t.days, { n: o })} onChange={(n) => { setStay(n); setPlanId(null) }} />
                <label className="field-label">{t.airport}</label>
                <Choice value={airport} options={['JED', 'MED', 'RUH'] as Airport[]} label={(o) => t.airports[o]} onChange={setAirport} />
                <div className="group-card">
                  <span className="q-icon q-green"><Ico name="users" /></span>
                  <div className="group-text">
                    <span className="field-label">{t.group}</span>
                    <strong dir="ltr">{t.groupName}</strong>
                  </div>
                </div>
                <label className="consent">
                  <span>
                    <strong>{t.consent}</strong>
                    <small>{t.consentSub}</small>
                  </span>
                  <input type="checkbox" role="switch" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                  <span className="switch" aria-hidden />
                </label>
              </>
            )}

            {step === 2 && (
              <>
                <h1 className="pre-h">{t.simTitle}</h1>
                <label className="field-label"><Ico name="phone" size={14} /> {t.phoneTitle}</label>
                <Choice value={phone} options={['iphone', 'a12', 'unsure'] as Phone[]} label={(o) => t.phones[o]} onChange={pickPhone} />
                <p className={`phone-check phone-${phone}`} role="status">
                  <Ico name={phone === 'iphone' ? 'check' : phone === 'a12' ? 'users' : 'info'} size={16} />
                  {phone === 'iphone' ? t.phoneOk : phone === 'a12' ? t.phoneNo : t.phoneUnsure}
                </p>
                {(['esim', 'physical'] as const).map((k) => {
                  const off = k === 'esim' && noEsim
                  return (
                    <button key={k} type="button" disabled={off} className={sim === k ? 'opt opt-on' : off ? 'opt opt-off' : 'opt'} onClick={() => setSim(k)} aria-pressed={sim === k}>
                      <span className="q-icon q-green"><Ico name={k === 'esim' ? 'qr' : 'store'} /></span>
                      <span className="opt-text">
                        <strong>{k === 'esim' ? t.esim : t.physical}</strong>
                        <small>{off ? t.esimOff : k === 'esim' ? t.esimSub : noEsim ? fill(t.groupDesk, { airport: airportName }) : t.physicalSub}</small>
                      </span>
                      <span className="radio" aria-hidden />
                    </button>
                  )
                })}
              </>
            )}

            {step === 3 && (
              <>
                <h1 className="pre-h">{t.planTitle}</h1>
                {plans.map((p) => (
                  <button key={p.id} type="button" className={plan?.id === p.id ? 'opt plan opt-on' : 'opt plan'} onClick={() => setPlanId(p.id)} aria-pressed={plan?.id === p.id}>
                    <span className="plan-gb" dir="ltr"><b>{p.data_gb}</b>GB</span>
                    <span className="opt-text">
                      <strong dir="ltr">{p.name}</strong>
                      <small>{fill(t.days, { n: p.days })} · <span dir="ltr">{p.price_sar} SAR</span></small>
                      {p.id === rec?.id && <span className="rec"><Ico name="check" size={12} />{fill(t.recommended, { n: stay })}</span>}
                    </span>
                    <span className="radio" aria-hidden />
                  </button>
                ))}
                <p className="pre-note">{t.priceNote}</p>
              </>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="pre-ready">
            <span className="ready-badge"><Ico name="check" size={34} /></span>
            <h1 className="pre-title">{t.readyTitle}</h1>
            <p className="pre-sub">{fill(t.readySub, { airport: airportName })}</p>

            <div className="summary">
              <div className="sum-row"><span>{t.rowPlan}</span><strong dir="ltr">{plan ? `${plan.name} · ${plan.data_gb} GB · ${plan.price_sar} SAR` : '—'}</strong></div>
              <div className="sum-row">
                <span>{t.rowSim}</span>
                <strong>{sim === 'esim' ? (installed ? `✓ ${t.esimInstalled}` : t.esim) : fill(noEsim ? t.groupDesk : t.pickup, { airport: airportName })}</strong>
              </div>
              <div className="sum-row"><span>{t.rowGroup}</span><strong>{consent ? t.groupSees : t.groupPrivate}</strong></div>
              {sim === 'esim' && !installed && (
                <button className="btn btn-dark btn-block" onClick={() => setInstalled(true)}><Ico name="qr" size={18} />{t.installEsim}</button>
              )}
            </div>

            <h3 className="section-title">{t.whenLand}</h3>
            <ol className="land">
              {t.landSteps.map((s, i) => <li key={i}><span className="land-n">{i + 1}</span>{s}</li>)}
            </ol>
          </div>
        )}
      </div>

      <div className="pre-actions">
        {step === 0 && (
          <>
            <button className="btn btn-primary btn-block" onClick={() => setStep(1)}>{t.start}<span className="flip"><Ico name="arrow" size={16} /></span></button>
            <button className="btn btn-ghost btn-block" onClick={onLanded}>{t.arrived}</button>
          </>
        )}
        {step > 0 && step < 4 && (
          <div className="pre-nav">
            <button className="btn btn-ghost" onClick={() => setStep(step - 1)}>{t.back}</button>
            <button className="btn btn-primary" onClick={() => { if (step === 3 && plan) markPreArrival(persona.msisdn, sim, plan.name); setStep(step + 1) }}>{step === 3 ? t.confirm : t.next}</button>
          </div>
        )}
        {step === 4 && (
          <button className="btn btn-primary btn-block" onClick={onLanded}><Ico name="plane" size={18} />{t.landed}</button>
        )}
      </div>
    </div>
  )
}
