import { lazy, Suspense, useEffect, useState } from 'react'
import SplitPage from './pages/split/SplitPage'
import DemoPage from './pages/demo/DemoPage'
import HostPage from './pages/host/HostPage'
import VisitorPage from './pages/visitor/VisitorPage'
import Site, { type SitePage } from './site/Site'
import { Waves } from './site/Art'
import Ops, { type OpsSection } from './ops/Ops'
import { USE_MOCK } from './shared/api'
import Gateway from './gateway/Gateway'
import Chrome, { switchTo } from './gateway/Chrome'
import ErrorBoundary from './ErrorBoundary'
import { JudgeBoard } from './gateway/TryOnPhone'
import PhoneQR from './gateway/PhoneQR'
import CallSim from './call/CallSim'
import AgentDesk from './call/AgentDesk'
import Results from './call/Results'
import IvrHome from './ivr/Home'
import IvrTickets from './ivr/Tickets'
import IvrIntegrate from './ivr/Integrate'
import IvrImpact from './ivr/Impact'
import Watch, { QrPage } from './ivr/Watch'
import Trial from './trial/Trial'
import Operations from './ivr/Operations'
import Tour from './trial/Tour'
import './App.css'

// The map engine (~1 MB) loads only when someone opens #/geo
const GeoIntel = lazy(() => import('./geo/GeoIntel'))

// Three experiences on one backend, chosen by the URL hash (no router dependency):
//   #/            v2: operator-facing IVR homepage (the judges' QR code lands here)
//   #/tickets     v2: ticket workspace on /cases · #/integrate architecture · #/impact ROI model
//   #/visitors    v1 experience gateway (ported from the riyadh build), kept for the earlier experiences
//   #/visitor     visitor website (#/prepare, #/here, #/help, #/circle)
//   #/call        v2: IVR call simulation (voice not built, simulated data)
//   #/agent       v2: agent desk, the hand-off HAYYAK passes on a transfer
//   #/results     v2: verified resolutions vs. transfers and tickets (server counts)
//   #/trial       guided trial (A/B/C) over #/call and #/agent; #/trial/done is its summary
//   #/watch       demo video (src/config/media.ts) · #/qr the two QR cards · #/operations the Operations Center (#/results kept)
//   #/geo         HAYYAK Geo Intelligence: the campaign operations map (lazy)
//   #/ops/...     provider workspace; #/guardian, #/host, #/provider open it in that role
//   #/demo/...    the judges' split screen and its tabs (kept as it was)
// "Switch experience" (gateway/Chrome.tsx) floats over every experience.
type DemoTab = 'split' | 'host' | 'visitor' | 'presenter'
type Route =
  | { app: 'home' }
  | { app: 'gateway' }
  | { app: 'tickets' }
  | { app: 'integrate' }
  | { app: 'impact' }
  | { app: 'site'; page: SitePage }
  | { app: 'ops'; section: OpsSection }
  | { app: 'demo'; tab: DemoTab }
  | { app: 'geo' }
  | { app: 'board' }
  | { app: 'call' }
  | { app: 'agent' }
  | { app: 'results' }
  | { app: 'trial'; done: boolean }
  | { app: 'operations' }
  | { app: 'watch' }
  | { app: 'qr' }

// The v2 IVR product pages have their own navigation: the v1 "Switch experience" overlay stays off them
const IVR_APPS: Route['app'][] = ['board', 'call', 'agent', 'results', 'home', 'tickets', 'integrate', 'impact', 'trial', 'watch', 'qr', 'operations']
const SITE_PAGES: SitePage[] = ['home', 'prepare', 'here', 'help', 'circle']
const DEMO_TABS: DemoTab[] = ['split', 'host', 'visitor', 'presenter']
// Old bookmarks from before the split (#split, #host, #visitor, #demo) still open the demo screens
const LEGACY: Record<string, DemoTab> = { split: 'split', host: 'host', visitor: 'visitor', demo: 'presenter' }
const SHORTCUTS = { guardian: 'guardian', host: 'host', provider: 'provider' } as const

function readRoute(): Route {
  if (/[?&]board\b/.test(window.location.search)) return { app: 'board' } // Riyadh's old link: <site>/?board
  const raw = window.location.hash.replace(/^#/, '')
  if (raw in LEGACY) return { app: 'demo', tab: LEGACY[raw] }
  const [head, sub] = raw.replace(/\?.*$/, '').replace(/^\//, '').split('/')
  if (head === '') return { app: 'home' }
  if (head === 'visitors' || head === 'gateway') return { app: 'gateway' }
  if (head === 'tickets') return { app: 'tickets' }
  if (head === 'integrate' || head === 'integrations') return { app: 'integrate' }
  if (head === 'impact' || head === 'roi') return { app: 'impact' }
  if (head === 'visitor' || head === 'home') return { app: 'site', page: 'home' }
  if (head === 'geo' || head === 'map') return { app: 'geo' }
  if (head === 'board') return { app: 'board' }
  if (head === 'call') return { app: 'call' }
  if (head === 'agent') return { app: 'agent' }
  if (head === 'results') return { app: 'results' }
  if (head === 'operations') return { app: 'operations' }
  if (head === 'trial') return { app: 'trial', done: sub === 'done' }
  if (head === 'watch') return { app: 'watch' }
  if (head === 'qr') return { app: 'qr' }
  if (head === 'ops') return { app: 'ops', section: (sub || 'overview') as OpsSection }
  if (head === 'demo') return { app: 'demo', tab: DEMO_TABS.includes(sub as DemoTab) ? (sub as DemoTab) : 'split' }
  if (SITE_PAGES.includes(head as SitePage)) return { app: 'site', page: head as SitePage } // v1 visitor pages, kept
  return { app: 'home' } // any other address: the v2 homepage, not the old visitor site
}

const TABS: { id: DemoTab; label: string }[] = [
  { id: 'split', label: 'العرض المزدوج' },
  { id: 'host', label: 'لوحة المستضيف' },
  { id: 'visitor', label: 'الزائر' },
  { id: 'presenter', label: 'تحكم العرض' },
]

function DemoShell({ tab }: { tab: DemoTab }) {
  const [qr, setQr] = useState(false)
  useEffect(() => { document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl'; document.title = 'حيّاك · شاشة العرض' }, [])
  return (
    <div className="app" dir="rtl" lang="ar">
      <header className="app-header">
        <a className="brand" href="#/" style={{ textDecoration: 'none' }}>
          <Waves />
          <div className="brand-text">
            <span className="wordmark">حيّاك</span>
            <span className="tagline" lang="en" dir="ltr">No Visitor Left Offline</span>
          </div>
        </a>
        <nav className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={tab === t.id ? 'tab tab-active' : 'tab'}
              onClick={() => { window.location.hash = `/demo/${t.id}` }}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="header-status">
          <button type="button" className="qr-btn" onClick={() => setQr(true)}>📱 افتح على الجوال</button>
          {/* Honest about what judges are looking at: fictional data, operator side simulated */}
          <span className="env" title={USE_MOCK ? 'VITE_USE_MOCK=true' : 'API'}>
            <span className="env-dot" aria-hidden />
            {USE_MOCK ? 'بيانات تجريبية · مشغّل محاكى' : 'متصل بالخادم · مشغّل محاكى'}
          </span>
        </div>
      </header>
      <main className="app-main">
        {tab === 'split' && <SplitPage />}
        {tab === 'host' && <HostPage />}
        {tab === 'visitor' && <VisitorPage />}
        {tab === 'presenter' && <DemoPage />}
      </main>
      {qr && <PhoneQR onClose={() => setQr(false)} />}
    </div>
  )
}

export default function App() {
  const [route, setRoute] = useState<Route>(readRoute)

  const [roleKey, setRoleKey] = useState(0)

  useEffect(() => {
    const onHash = () => {
      const head = window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]
      if (head in SHORTCUTS && window.location.hash.startsWith('#/')) { switchTo(SHORTCUTS[head as keyof typeof SHORTCUTS]); return }
      setRoute(readRoute())
    }
    const onSwitch = () => { onHash(); setRoleKey((k) => k + 1) } // the workspace re-reads its role view after "Switch experience"
    onHash()
    window.addEventListener('hashchange', onHash)
    window.addEventListener('hayyak:route', onSwitch)
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('hayyak:route', onSwitch) }
  }, [])
  useEffect(() => { window.scrollTo({ top: 0 }) }, [route])

  return (
    <>
      <ErrorBoundary key={route.app}>
      {route.app === 'home' && <IvrHome />}
      {route.app === 'tickets' && <IvrTickets />}
      {route.app === 'integrate' && <IvrIntegrate />}
      {route.app === 'impact' && <IvrImpact />}
      {route.app === 'gateway' && <Gateway />}
      {route.app === 'site' && <Site page={route.page} />}
      {route.app === 'ops' && <Ops key={roleKey} section={route.section} />}
      {route.app === 'demo' && <DemoShell tab={route.tab} />}
      {route.app === 'board' && <JudgeBoard />}
      {route.app === 'call' && <CallSim />}
      {route.app === 'agent' && <AgentDesk />}
      {route.app === 'results' && <Results />}
      {route.app === 'trial' && <Trial done={route.done} />}
      {route.app === 'operations' && <Operations />}
      {route.app === 'watch' && <Watch />}
      {route.app === 'qr' && <QrPage />}
      {route.app === 'geo' && (
        <Suspense fallback={<div className="geo-loading" role="status">جارٍ تحميل الخريطة…</div>}>
          <GeoIntel />
        </Suspense>
      )}
      </ErrorBoundary>
      {!IVR_APPS.includes(route.app) && <Chrome />}
      <Tour route={route.app} />
    </>
  )
}
