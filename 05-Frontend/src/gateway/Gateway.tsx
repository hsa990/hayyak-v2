// The QR-code landing page: brand, purpose and the three experiences, readable in seconds on a phone.
// The provider preview shows this demo session's real numbers (open alerts, top-ups HAYYAK made, active lines).
import { useEffect } from 'react'
import { api } from '../shared/api'
import { usePoll } from './usePoll'
import { ArchScene, Contours, Ico, StarLattice, Waves } from '../site/Art'
import { SITE_LANGS, isRtl, type SiteLang } from '../site/siteText'
import { guessLang, useStored } from '../site/siteStore'
import { openGuide, switchTo } from './Chrome'
import { G, type GText } from './text'
import { TryOnPhone } from './TryOnPhone'
import '../site/site.css'
import './gateway.css'

function ProviderPreview({ t }: { t: GText }) {
  const alerts = usePoll(() => api.getAlerts(), 4000)
  const events = usePoll(() => api.getDemoEvents(), 4000)
  const summary = usePoll(() => api.getSummary(), 4000)
  const live = alerts.data !== null && events.data !== null && summary.data !== null
  const byAgent = events.data?.filter((e) => e.type === 'topup' && e.source.startsWith('agent')).length
  return (
    <dl className="gw-metrics" aria-label={t.provider.live}>
      <div><dt>{t.provider.alerts}</dt><dd>{alerts.data?.length ?? '—'}</dd></div>
      <div><dt>{t.provider.resolved}</dt><dd>{byAgent ?? '—'}</dd></div>
      <div><dt>{t.provider.handoffs}</dt><dd>{summary.data?.counts.active ?? '—'}</dd></div>
      <p className="gw-live"><span className={live ? 'gw-dot gw-dot-on' : 'gw-dot'} />{live ? t.provider.live : t.provider.connecting}</p>
    </dl>
  )
}

export default function Gateway() {
  const [lang, setLang] = useStored<SiteLang>('hayyak.lang', guessLang())
  const t = G[lang] ?? G.en
  const dir = isRtl(lang) ? 'rtl' : 'ltr'
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
    document.title = 'HAYYAK · حيّاك'
  }, [lang, dir])

  return (
    <div className="site gw" dir={dir} lang={lang}>
      <header className="gw-top">
        <a className="site-brand" href="#/" aria-label="HAYYAK">
          <Waves />
          <span className="site-word">حيّاك</span>
          <span className="site-latin" lang="en">HAYYAK</span>
        </a>
        <p className="gw-event" lang="en">SYNTRA · Telethon 2026 · Track 2 · 2.3</p>
        <label className="lang-pick">
          <Ico name="globe" size={18} />
          <span className="sr-only">Language / اللغة</span>
          <select value={lang} onChange={(e) => setLang(e.target.value as SiteLang)}>
            {SITE_LANGS.map((l) => <option key={l.id} value={l.id} lang={l.id}>{l.label}</option>)}
          </select>
        </label>
      </header>

      <main className="gw-main" id="site-main">
        <section className="gw-intro">
          <Contours className="gw-contours" lines={8} />
          <p className="kicker">{t.kicker}</p>
          <h1 className="gw-title">{t.title}</h1>
          <p className="gw-sub">{t.sub}</p>
          <figure className="gw-photo">
            <img src="/img/makkah-tower.webp" alt="" fetchPriority="high" />
            <figcaption><a href="/credits.html" lang="en" dir="ltr">Photo: Richard Mortel, CC BY 2.0</a></figcaption>
          </figure>
        </section>

        <TryOnPhone t={t} />

        <a className="gw-geo" href="#/geo">
          <span className="gw-geo-ico"><Ico name="globe" size={28} /></span>
          <span className="gw-geo-text">
            <span className="gw-role"><Ico name="pin" size={16} />{t.geo.role}</span>
            <b>{t.geo.title}</b>
            <small>{t.geo.body}</small>
          </span>
          <span className="s-btn gw-geo-cta">{t.geo.cta}<Ico name="arrow" size={16} /></span>
        </a>

        <div className="gw-grid">
          <article className="gw-card gw-visitor">
            <StarLattice className="gw-lattice" id="gw-lattice" />
            <ArchScene className="gw-arch" />
            <div className="gw-card-body">
              <p className="gw-role"><Ico name="plane" size={18} />{t.visitor.role}</p>
              <h2>{t.visitor.title}</h2>
              <p>{t.visitor.body}</p>
              <ul className="gw-paths">
                {t.visitor.paths.map(([label, href, icon]) => (
                  <li key={href}><a href={href}><Ico name={icon} size={18} /><span>{label}</span><Ico name="arrow" size={16} className="gw-arrow" /></a></li>
                ))}
              </ul>
              <p className="gw-note"><Ico name="check" size={16} />{t.visitor.noReg}</p>
            </div>
          </article>

          <article className="gw-card gw-provider">
            <div className="gw-card-body">
              <p className="gw-role"><Ico name="signal" size={18} />{t.provider.role}</p>
              <h2>{t.provider.title}</h2>
              <p>{t.provider.body}</p>
              <ProviderPreview t={t} />
              <button type="button" className="s-btn gw-cta" onClick={() => switchTo('provider')}>{t.provider.cta}<Ico name="arrow" size={16} /></button>
            </div>
          </article>

          <article className="gw-card gw-care">
            <div className="gw-card-body">
              <p className="gw-role"><Ico name="guardian" size={18} />{t.care.role}</p>
              <h2>{t.care.title}</h2>
              <p>{t.care.body}</p>
              <div className="gw-care-actions">
                <button type="button" className="gw-care-btn" onClick={() => switchTo('guardian')}>
                  <Ico name="guardian" size={20} /><span><b>{t.care.guardian[0]}</b><small>{t.care.guardian[1]}</small></span>
                </button>
                <button type="button" className="gw-care-btn" onClick={() => switchTo('host')}>
                  <Ico name="host" size={20} /><span><b>{t.care.host[0]}</b><small>{t.care.host[1]}</small></span>
                </button>
              </div>
              <p className="gw-note"><Ico name="lock" size={16} />{t.care.consent}</p>
            </div>
          </article>
        </div>

        <section className="gw-guide">
          <div>
            <h2>{t.guide.title}</h2>
            <p>{t.guide.body}</p>
          </div>
          <button type="button" className="s-btn" onClick={openGuide}>{t.guide.cta}</button>
        </section>
      </main>

      <footer className="gw-foot">
        <p><Ico name="lock" size={14} />{t.foot}</p>
      </footer>
    </div>
  )
}
