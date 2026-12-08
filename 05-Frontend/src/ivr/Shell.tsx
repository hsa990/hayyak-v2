// The HAYYAK IVR product frame: one header (wordmark, product nav, environment, language) and footer
// for the pages Hisham's session owns. #/call, #/agent and #/results are Riyadh's screens: the nav links to them.
import { useEffect, useState, type ReactNode } from 'react'
import { Waves } from '../site/Art'
import { setOpsLang, useOpsLang, type OpsLang } from '../ops/opsLang'
import './ivr.css'
import './public.css'

export type L = { ar: string; en: string }
export const tx = (o: L, l: OpsLang) => o[l]
export { useOpsLang as useLang }

export type NavId = 'overview' | 'call' | 'agent' | 'operations' | 'tickets' | 'integrate' | 'impact'
export const NAV: { id: NavId; href: string; label: L }[] = [
  { id: 'overview', href: '#/', label: { ar: 'نظرة عامة', en: 'Overview' } },
  { id: 'call', href: '#/call', label: { ar: 'جرّب مكالمة', en: 'Experience a call' } },
  { id: 'agent', href: '#/agent', label: { ar: 'مكتب الموظف', en: 'Human agent desk' } },
  { id: 'operations', href: '#/results', label: { ar: 'العمليات', en: 'Operations' } },
  { id: 'tickets', href: '#/tickets', label: { ar: 'التذاكر', en: 'Tickets' } },
  { id: 'integrate', href: '#/integrate', label: { ar: 'التكامل', en: 'Integrations' } },
  { id: 'impact', href: '#/impact', label: { ar: 'الأثر والعائد', en: 'Impact & ROI' } },
]

export function Icon({ d, title }: { d: string; title?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden={!title} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      <path d={d} />
    </svg>
  )
}
export const ICON = {
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
  check: 'M20 6 9 17l-5-5',
  layers: 'M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  play: 'M6 4l14 8-14 8z',
  pause: 'M7 4h3v16H7zM14 4h3v16h-3z',
}

// Public pages (#/, #/trial, #/watch, #/qr) share this top bar. Section links stay inside the hash router:
// #/?s=how scrolls the homepage to id="how".
const PUBLIC_NAV: { id: string; href: string; label: L }[] = [
  { id: 'product', href: '#/?s=product', label: { ar: 'المنتج', en: 'Product' } },
  { id: 'how', href: '#/?s=how', label: { ar: 'كيف يعمل', en: 'How it works' } },
  { id: 'integrate', href: '#/integrate', label: { ar: 'التكامل', en: 'Integrations' } },
  { id: 'impact', href: '#/impact', label: { ar: 'الأثر التجاري', en: 'Business impact' } },
]

export default function Shell({ active, title, children }: { active: NavId | 'trial' | 'watch' | 'qr'; title: L; children: ReactNode }) {
  const lang = useOpsLang()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.title = `${lang === 'ar' ? 'حيّاك' : 'HAYYAK'} · ${title[lang]}`
  }, [lang, title])
  useEffect(() => {
    const close = () => setOpen(false)
    window.addEventListener('hashchange', close)
    return () => window.removeEventListener('hashchange', close)
  }, [])
  const other: OpsLang = lang === 'ar' ? 'en' : 'ar'
  return (
    <div className="ivr" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <a className="ivr-skip" href="#ivr-main" onClick={(e) => { e.preventDefault(); document.getElementById('ivr-main')?.focus() }}>
        {lang === 'ar' ? 'تخطَّ إلى المحتوى' : 'Skip to content'}
      </a>
      <header className={`pb-head${open ? ' is-open' : ''}`}>
        <div className="pb-row">
          <a className="pb-brand" href="#/" aria-label="HAYYAK by SYNTRA">
            <Waves />
            <span className="pb-word">حيّاك</span>
            <span className="pb-by" lang="en" dir="ltr">by SYNTRA</span>
          </a>
          <nav className="pb-nav" aria-label={lang === 'ar' ? 'الموقع' : 'Site'}>
            {PUBLIC_NAV.map((n) => (
              <a key={n.id} href={n.href} aria-current={n.id === active ? 'page' : undefined}>{n.label[lang]}</a>
            ))}
          </nav>
          <div className="pb-tools">
            <button type="button" className="pb-lang" onClick={() => setOpsLang(other)} lang={other} aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}>
              <Icon d={ICON.globe} />{other === 'en' ? 'EN' : 'عربي'}
            </button>
            <a className="pb-btn pb-btn--ghost" href="#/watch" aria-current={active === 'watch' ? 'page' : undefined}><Icon d={ICON.play} />{lang === 'ar' ? 'شاهد العرض' : 'Watch demo'}</a>
            <a className="pb-btn pb-btn--gold" href="#/trial" aria-current={active === 'trial' ? 'page' : undefined}>{lang === 'ar' ? 'ابدأ التجربة' : 'Start trial'}</a>
            <button type="button" className="pb-menu" aria-expanded={open} aria-label={lang === 'ar' ? 'القائمة' : 'Menu'} onClick={() => setOpen((o) => !o)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d={open ? 'M6 6l12 12M18 6 6 18' : 'M4 7h16M4 12h16M4 17h16'} /></svg>
            </button>
          </div>
        </div>
      </header>
      <main id="ivr-main" tabIndex={-1} style={{ outline: 'none' }}>{children}</main>
      <footer className="ivr-foot">
        <div className="ivr-wrap ivr-wrap--wide ivr-foot-row">
          <span>
            {lang === 'ar'
              ? 'حيّاك من SYNTRA · نموذج أولي لتيليثون 2026 · كل البيانات وهمية والمشغّل محاكى · لا شراكة مع أي مشغّل'
              : 'HAYYAK by SYNTRA · Telethon 2026 prototype · all data is fictional, the operator is simulated · no operator partnership implied'}
          </span>
          <nav aria-label={lang === 'ar' ? 'روابط' : 'Links'}>
            <a href="#/call">{lang === 'ar' ? 'مساحة التشغيل' : 'Operator workspace'}</a>
            <a href="#/qr">{lang === 'ar' ? 'رموز QR' : 'QR codes'}</a>
            <a href="#/visitors">{lang === 'ar' ? 'الإصدار الأول' : 'Version 1'}</a>
            <a href="credits.html">{lang === 'ar' ? 'المصادر والشعارات' : 'Credits & logos'}</a>
          </nav>
        </div>
      </footer>
    </div>
  )
}
