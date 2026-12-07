// The visitor website: an editorial, chaptered site for pilgrims and visitors. No sign-in.
// Routes (hash): #/visitor home (#/ is the experience gateway) · #/prepare · #/here · #/help · #/circle
import { useEffect, useState } from 'react'
import { PERSONA_LIST } from '../pages/visitor/personas'
import { ArchScene, Contours, Ico, StarLattice, Waves } from './Art'
import { SITE_LANGS, SITE_TEXT, isRtl, type SiteLang, type SiteText } from './siteText'
import { EMPTY_TRIP, guessLang, useStored, type TripPlan } from './siteStore'
import Help from './Help'
import Prepare from './Prepare'
import Pass from './Pass'
import Circle from './Circle'
import './site.css'

export type SitePage = 'home' | 'prepare' | 'here' | 'help' | 'circle'
export const go = (p: SitePage) => { window.location.hash = p === 'home' ? '/visitor' : `/${p}` }

export interface SiteCtx {
  lang: SiteLang
  t: SiteText
  personaId: string
  setPersonaId: (id: string) => void
  trip: TripPlan
  setTrip: (t: TripPlan) => void
}

function Home({ t }: { t: SiteText }) {
  const h = t.home
  const paths: { id: SitePage; icon: string; text: [string, string] }[] = [
    { id: 'prepare', icon: 'plane', text: h.paths.prepare },
    { id: 'here', icon: 'pin', text: h.paths.here },
    { id: 'help', icon: 'help', text: h.paths.help },
  ]
  const chapterLink: (SitePage | null)[] = [null, 'prepare', 'here', 'here', 'circle', 'help', null]
  return (
    <>
      <section className="hero">
        <Contours className="hero-contours" lines={10} />
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="kicker">{h.kicker}</p>
            <h1 className="display">{h.title}</h1>
            <p className="lede">{h.sub}</p>
            <ul className="paths" aria-label={h.title}>
              {paths.map((p, i) => (
                <li key={p.id}>
                  <a className={`path path-${p.id}`} href={`#/${p.id}`}>
                    <span className="path-num" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
                    <span className="path-icon"><Ico name={p.icon} size={22} /></span>
                    <span className="path-text">
                      <span className="path-title">{p.text[0]}</span>
                      <span className="path-sub">{p.text[1]}</span>
                    </span>
                    <Ico name="arrow" className="path-arrow" />
                  </a>
                </li>
              ))}
            </ul>
            <p className="nosign"><Ico name="lock" size={16} />{h.noSignIn}</p>
          </div>
          <div className="hero-art">
            <ArchScene className="arch" />
          </div>
        </div>
      </section>

      <section className="story" aria-labelledby="story-title">
        <div className="story-head">
          <p className="kicker">{h.storyKicker}</p>
          <h2 id="story-title" className="s-section-title">{h.storyTitle}</h2>
        </div>
        <ol className="chapters">
          {h.chapters.map((c, i) => {
            const link = chapterLink[i]
            return (
              <li key={c.title} className="chapter">
                <span className="chapter-num" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
                <div className="chapter-body">
                  <h3>{c.title}</h3>
                  <p>{c.body}</p>
                  {link && c.cta && (
                    <a className="text-link" href={`#/${link}`}>{c.cta}<Ico name="arrow" size={16} /></a>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="promise" aria-labelledby="promise-title">
        <StarLattice className="promise-lattice" id="promise-lattice" />
        <div className="promise-inner">
          <h2 id="promise-title" className="s-section-title">{h.promiseTitle}</h2>
          <dl className="promises">
            {h.promises.map(([k, v]) => (
              <div key={k} className="promise-item">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  )
}

export default function Site({ page }: { page: SitePage }) {
  const [lang, setLang] = useStored<SiteLang>('hayyak.lang', guessLang())
  const [personaId, setPersonaId] = useStored<string>('hayyak.persona', PERSONA_LIST[0].id)
  const [trip, setTrip] = useStored<TripPlan>('hayyak.trip', EMPTY_TRIP)
  const [menu, setMenu] = useState(false)
  const t = SITE_TEXT[lang] ?? SITE_TEXT.en
  const dir = isRtl(lang) ? 'rtl' : 'ltr'

  useEffect(() => { setMenu(false); window.scrollTo({ top: 0 }) }, [page])
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
    document.title = `HAYYAK · ${t.nav[page]}`
  }, [lang, page, t, dir])

  const ctx: SiteCtx = { lang, t, personaId, setPersonaId, trip, setTrip }
  const nav: SitePage[] = ['prepare', 'here', 'help', 'circle']

  return (
    <div className="site" dir={dir} lang={lang}>
      <a className="skip" href="#site-main" onClick={(e) => { e.preventDefault(); document.getElementById('site-main')?.focus() }}>{t.skip}</a>
      <header className="site-head">
        <a className="site-brand" href="#/visitor" aria-label="HAYYAK">
          <Waves />
          <span className="site-word">حيّاك</span>
          <span className="site-latin" lang="en">HAYYAK</span>
        </a>
        <nav className={menu ? 'site-nav site-nav-open' : 'site-nav'} aria-label="HAYYAK">
          {nav.map((p) => (
            <a key={p} href={`#/${p}`} aria-current={page === p ? 'page' : undefined}>{t.nav[p]}</a>
          ))}
        </nav>
        <label className="lang-pick">
          <Ico name="globe" size={18} />
          <span className="sr-only">Language / اللغة</span>
          <select value={lang} onChange={(e) => setLang(e.target.value as SiteLang)}>
            {SITE_LANGS.map((l) => <option key={l.id} value={l.id} lang={l.id}>{l.label}</option>)}
          </select>
        </label>
        <button type="button" className="menu-btn" aria-expanded={menu} onClick={() => setMenu(!menu)}>
          <Ico name="menu" /><span className="sr-only">Menu</span>
        </button>
      </header>

      <main id="site-main" tabIndex={-1} className={`site-main site-${page}`}>
        {page === 'home' && <Home t={t} />}
        {page === 'help' && <Help ctx={ctx} />}
        {page === 'prepare' && <Prepare ctx={ctx} />}
        {page === 'here' && <Pass ctx={ctx} />}
        {page === 'circle' && <Circle ctx={ctx} />}
      </main>

      <footer className="site-foot">
        <div className="foot-brand"><Waves /><span className="site-word">حيّاك</span></div>
        <p>{t.footer}</p>
        <nav className="foot-links" aria-label="More">
          <a href="#/ops">Provider workspace · مساحة المشغّل</a>
          <a href="#/demo">Demo screen · شاشة العرض</a>
        </nav>
      </footer>
    </div>
  )
}
