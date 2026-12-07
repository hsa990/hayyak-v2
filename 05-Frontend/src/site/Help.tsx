// Universal entry: "I need help connecting". No sign-in and no number needed to see the way back.
// The key split is no data (SMS and calls still work) versus no service (they do not: Wi-Fi, people, counters).
import { useState } from 'react'
import { Contours, Ico } from './Art'
import type { SiteCtx } from './Site'
import type { Channel, Situation } from './siteText'

const ROUTES: Record<Situation, { first: Channel[]; also: Channel[]; icon: string }> = {
  noData: { first: ['sms', 'voice'], also: ['wifi', 'host', 'guardian', 'desk'], icon: 'signal' },
  noService: { first: ['wifi', 'device', 'host'], also: ['guardian', 'desk'], icon: 'nosignal' },
  notActive: { first: ['desk', 'wifi'], also: ['host', 'device'], icon: 'sim' },
  noBalance: { first: ['guardian', 'host', 'sms'], also: ['wifi', 'desk'], icon: 'wallet' },
}
const ORDER: Situation[] = ['noData', 'noService', 'notActive', 'noBalance']

export function PageHead({ kicker, title, sub, photo = 'diriyah' }: { kicker: string; title: string; sub?: string; photo?: 'diriyah' | 'jeddah' | 'madinah' | 'makkah-aerial' }) {
  return (
    <header className="page-hero" style={{ ['--hero-img' as string]: `url('/img/${photo}.webp')` }}>
      <Contours className="page-contours" lines={6} />
      <div className="page-hero-inner">
        <p className="kicker">{kicker}</p>
        <h1 className="page-title">{title}</h1>
        {sub && <p className="lede">{sub}</p>}
      </div>
    </header>
  )
}

export default function Help({ ctx }: { ctx: SiteCtx }) {
  const h = ctx.t.help
  const [sit, setSit] = useState<Situation | null>(null)
  const route = sit ? ROUTES[sit] : null

  const card = (c: Channel, primary: boolean) => (
    <li key={c} className={primary ? 's-channel channel-first' : 's-channel'}>
      <span className="channel-icon"><Ico name={c} size={22} /></span>
      <span className="channel-text">
        <span className="channel-title">{h.channels[c][0]}</span>
        <span className="channel-sub">{h.channels[c][1]}</span>
      </span>
      {(c === 'host' || c === 'guardian') && <a className="text-link" href="#/circle">{ctx.t.nav.circle}<Ico name="arrow" size={16} /></a>}
      {c === 'desk' && <a className="text-link" href="#/here">{ctx.t.nav.here}<Ico name="arrow" size={16} /></a>}
    </li>
  )

  return (
    <div className="s-page">
      <PageHead kicker={h.kicker} title={h.title} sub={h.sub} />
      <div className="page-body help">
        <fieldset className="situations">
          <legend className="step-title">{h.question}</legend>
          {ORDER.map((s) => (
            <label key={s} className={sit === s ? 'situation situation-on' : 'situation'}>
              <input type="radio" name="situation" value={s} checked={sit === s} onChange={() => setSit(s)} />
              <span className="situation-icon"><Ico name={ROUTES[s].icon} size={24} /></span>
              <span className="situation-title">{h.situations[s][0]}</span>
              <span className="situation-sub">{h.situations[s][1]}</span>
            </label>
          ))}
        </fieldset>

        {route && (
          <section className="route" aria-live="polite">
            <h2 className="step-title">{h.tryFirst}</h2>
            <ul className="s-channels">{route.first.map((c) => card(c, true))}</ul>
            <h2 className="step-title step-title-quiet">{h.alsoWorks}</h2>
            <ul className="s-channels">{route.also.map((c) => card(c, false))}</ul>
            {(route.first.includes('sms') || route.also.includes('sms') || route.first.includes('voice')) && <p className="fine">{h.demoNumber}</p>}
          </section>
        )}

        <aside className="note">
          <Ico name="wifi" size={18} />
          <p>{h.offlineNote}</p>
        </aside>
      </div>
    </div>
  )
}
