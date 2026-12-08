// Demo chrome shown over every experience: "Switch experience" and the guided demo.
// The guided demo never fakes progress: each step is ticked only when the backend state shows it happened.
// Ported from the riyadh build onto the platform's own API client and demo story (06-Demo/DEMO_SCENARIO.md).
import { useEffect, useState } from 'react'
import { api, hasDemoSession, newDemoSession } from '../shared/api'
import { usePoll } from './usePoll'
import { Ico } from '../site/Art'
import { isRtl, type SiteLang } from '../site/siteText'
import { G } from './text'
import '../site/site.css'
import './gateway.css'

export type Experience = 'gateway' | 'visitor' | 'provider' | 'guardian' | 'host' | 'geo'
const ASLAM = '0590000002'
const ROLE_OF: Partial<Record<Experience, string>> = { provider: 'operator', guardian: 'guardian', host: 'host' }
const HASH_OF: Record<Experience, string> = { gateway: '#/visitors', visitor: '#/visitor', provider: '#/ops/overview', guardian: '#/ops/guardian', host: '#/ops/overview', geo: '#/geo' }

function readLang(): SiteLang {
  try { const v = JSON.parse(localStorage.getItem('hayyak.lang') || '"en"'); return v in G ? v : 'en' } catch { return 'en' }
}
function setStored(key: string, value: string) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* private mode */ }
}

/** Go to an experience; the provider workspace's role view is set on the way */
export function switchTo(x: Experience, hash?: string) {
  const role = ROLE_OF[x]
  if (role) try { localStorage.setItem('hayyak.role', role) } catch { /* private mode */ }
  window.location.hash = hash ?? HASH_OF[x]
  window.dispatchEvent(new Event('hayyak:route'))
}
export function openGuide() {
  try { localStorage.setItem('hayyak.guide', '1') } catch { /* ignore */ }
  window.dispatchEvent(new Event('hayyak:guide'))
}

function Guide({ lang, onClose }: { lang: SiteLang; onClose: () => void }) {
  const t = G[lang].steps
  const events = usePoll(() => api.getDemoEvents(), 2000)
  const line = usePoll(() => api.getLine(ASLAM), 2000)
  const host = usePoll(() => api.getLines(), 2500)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)

  // Events are newest first: a top-up counts only if it came after the balance ran out
  const ev = events.data ?? []
  const bz = ev.findIndex((e) => e.msisdn === ASLAM && e.type === 'balance_zero')
  const top = bz > 0 ? ev.slice(0, bz).find((e) => e.msisdn === ASLAM && e.type === 'topup') : undefined
  const hostRow = (host.data ?? []).find((l) => l.msisdn === ASLAM)
  const done = [
    bz >= 0,
    !!top,
    !!top && !!hostRow?.consent && hostRow.status === 'active',
    !!top && (line.data?.balance_sar ?? 0) > 0,
  ]
  const current = done.findIndex((d) => !d)
  const offline = !!events.error && !events.data

  const act = async (i: number) => {
    setErr(false)
    if (i === 0) {
      setBusy(true)
      try { await api.demoEvent(ASLAM, 'balance_zero'); await events.refresh() } catch { setErr(true) } finally { setBusy(false) }
    } else if (i === 1) {
      setStored('hayyak.demoVisitor', ASLAM)         // the demo visitor screen opens on this visitor
      window.location.hash = '#/demo/visitor'
    } else if (i === 2) switchTo('host')
    else switchTo('provider', '#/ops/transactions')
  }

  return (
    <aside className="guide" aria-labelledby="guide-title">
      <header className="guide-head">
        <h2 id="guide-title">{t.title}</h2>
        <button type="button" className="guide-x" onClick={onClose} aria-label={t.close}><Ico name="x" size={18} /></button>
      </header>
      <p className="guide-live"><span className={offline ? 'gw-dot' : 'gw-dot gw-dot-on'} />{offline ? t.offline : t.live}</p>
      <ol className="guide-steps">
        {t.s.map((s, i) => (
          <li key={s.title} className={done[i] ? 'g-done' : i === current ? 'g-on' : ''} aria-current={i === current ? 'step' : undefined}>
            <span className="g-n">{done[i] ? <Ico name="check" size={14} /> : i + 1}</span>
            <div>
              <b>{s.title}</b>
              <p>{s.body}</p>
              {i === 2 && top && <p className="g-ev" dir="ltr">{top.at} · {top.type} · {top.source} · {top.before.balance_sar} → {top.after.balance_sar} SAR</p>}
              {i === 3 && done[3] && (
                <>
                  <p className="g-ok">{t.verified.replace('{b}', String(line.data?.balance_sar))}</p>
                  <p className="g-warn">{t.notVerified}</p>
                </>
              )}
              {i === current && <button type="button" className="s-btn g-act" disabled={busy} onClick={() => act(i)}>{busy ? '…' : s.act}</button>}
              {done[i] && i === 3 && <button type="button" className="s-btn btn-quiet g-act" onClick={() => act(3)}>{s.act}</button>}
            </div>
          </li>
        ))}
      </ol>
      {err && <p className="g-err" role="alert">{t.offline}</p>}
    </aside>
  )
}

export default function Chrome() {
  const [open, setOpen] = useState(false)
  const [guide, setGuide] = useState(() => { try { return localStorage.getItem('hayyak.guide') === '1' } catch { return false } })
  const [lang, setLang] = useState<SiteLang>(readLang)
  useEffect(() => {
    const onGuide = () => setGuide(true)
    const onRoute = () => { setOpen(false); setLang(readLang()) }
    window.addEventListener('hayyak:guide', onGuide)
    window.addEventListener('hashchange', onRoute)
    window.addEventListener('hayyak:route', onRoute)
    return () => { window.removeEventListener('hayyak:guide', onGuide); window.removeEventListener('hashchange', onRoute); window.removeEventListener('hayyak:route', onRoute) }
  }, [])
  const t = G[lang].sw
  const closeGuide = () => { setGuide(false); try { localStorage.removeItem('hayyak.guide') } catch { /* ignore */ } }
  const restart = async () => {
    if (!window.confirm(t.restartAsk)) return
    await newDemoSession()
    window.location.hash = '#/'
    window.location.reload()
  }
  const items: [Experience, string, string][] = [
    ['gateway', t.gateway, 'return'], ['visitor', t.visitor, 'plane'], ['provider', t.provider, 'signal'],
    ['guardian', t.guardian, 'guardian'], ['host', t.host, 'host'], ['geo', t.geo, 'pin'],
  ]
  return (
    <div className="chrome" dir={isRtl(lang) ? 'rtl' : 'ltr'} lang={lang}>
      {guide && <Guide lang={lang} onClose={closeGuide} />}
      <div className="sw">
        {open && (
          <div className="sw-menu" role="menu">
            {items.map(([x, label, icon]) => (
              <button key={x} type="button" role="menuitem" onClick={() => switchTo(x)}><Ico name={icon} size={18} />{label}</button>
            ))}
            <button type="button" role="menuitem" onClick={() => { setOpen(false); openGuide() }}><Ico name="check" size={18} />{t.guide}</button>
            <p className="sw-session"><Ico name="lock" size={14} />{hasDemoSession() ? t.session : t.local}</p>
            {hasDemoSession() && <button type="button" role="menuitem" className="sw-restart" onClick={restart}>{t.restart}</button>}
          </div>
        )}
        <button type="button" className="sw-btn" aria-expanded={open} aria-label={t.label} title={t.label} onClick={() => { setLang(readLang()); setOpen(!open) }}>
          <Ico name="menu" size={18} /><span className="sw-label">{t.label}</span>
        </button>
      </div>
    </div>
  )
}
