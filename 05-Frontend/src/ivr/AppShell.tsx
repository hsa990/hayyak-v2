// The HAYYAK operator workspace frame: a compact forest sidebar (collapses to icons on small laptops, becomes a
// drawer on phones) around every operational page: call, agent studio, tickets, operations, integration, impact.
// The public pages (#/, #/trial, #/watch, #/qr) use the public top bar in Shell.tsx instead.
import { useEffect, useState, type ReactNode } from 'react'
import { Waves } from '../site/Art'
import { setOpsLang, useOpsLang, type OpsLang } from '../ops/opsLang'
import { Icon, type L } from './Shell'
import { I } from './icons'
import './app.css'

export type AppNav = 'overview' | 'call' | 'agent' | 'tickets' | 'operations' | 'integrate' | 'impact'
const NAV: { id: AppNav; href: string; icon: string; label: L }[] = [
  { id: 'overview', href: '#/', icon: I.home, label: { ar: 'نظرة عامة', en: 'Overview' } },
  { id: 'call', href: '#/call', icon: I.phone, label: { ar: 'التجربة الحيّة', en: 'Live Experience' } },
  { id: 'agent', href: '#/agent', icon: I.headset, label: { ar: 'استوديو الموظف', en: 'Human Agent Studio' } },
  { id: 'tickets', href: '#/tickets', icon: I.ticket, label: { ar: 'التذاكر', en: 'Tickets' } },
  { id: 'operations', href: '#/operations', icon: I.chart, label: { ar: 'العمليات', en: 'Operations' } },
  { id: 'integrate', href: '#/integrate', icon: I.plug, label: { ar: 'التكامل', en: 'Integrations' } },
  { id: 'impact', href: '#/impact', icon: I.trend, label: { ar: 'الأثر والعائد', en: 'Impact & ROI' } },
]

export function useDocLang(title: L) {
  const lang = useOpsLang()
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.title = `${lang === 'ar' ? 'حيّاك' : 'HAYYAK'} · ${title[lang]}`
  }, [lang, title])
  return lang
}

export default function AppShell({ active, title, sub, actions, workspace, legacy, children }: {
  active: AppNav
  title: L
  sub?: L
  actions?: ReactNode
  /** Full-height workspace (call, agent): the page itself never scrolls, its panels do */
  workspace?: boolean
  /** Page content written for the old top-nav frame (ivr.css): keep its tokens and type scale */
  legacy?: boolean
  children: ReactNode
}) {
  const lang = useDocLang(title)
  const other: OpsLang = lang === 'ar' ? 'en' : 'ar'
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const close = () => setOpen(false)
    window.addEventListener('hashchange', close)
    return () => window.removeEventListener('hashchange', close)
  }, [])
  return (
    <div className={`ap${workspace ? ' ap--ws' : ''}${legacy ? ' ap--legacy' : ''}${open ? ' is-open' : ''}`} dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <a className="ap-skip" href="#ap-main" onClick={(e) => { e.preventDefault(); document.getElementById('ap-main')?.focus() }}>
        {lang === 'ar' ? 'تخطَّ إلى المحتوى' : 'Skip to content'}
      </a>
      <aside className="ap-side" aria-label={lang === 'ar' ? 'التنقل' : 'Navigation'}>
        <a className="ap-brand" href="#/" aria-label="HAYYAK by SYNTRA">
          <Waves />
          <span className="ap-brand-t">
            <b>حيّاك</b>
            <small lang="en" dir="ltr">HAYYAK by SYNTRA</small>
          </span>
        </a>
        <nav className="ap-nav">
          {NAV.map((n) => (
            <a key={n.id} href={n.href} aria-current={n.id === active ? 'page' : undefined} title={n.label[lang]}>
              <Icon d={n.icon} />
              <span>{n.label[lang]}</span>
            </a>
          ))}
        </nav>
        <div className="ap-side-foot">
          <a className="ap-trial" href="#/trial" title={lang === 'ar' ? 'التجربة الموجّهة' : 'Guided trial'}>
            <Icon d={I.compass} />
            <span>{lang === 'ar' ? 'التجربة الموجّهة' : 'Guided trial'}</span>
          </a>
          <div className="ap-env" role="note" title={lang === 'ar' ? 'بيانات وهمية · المشغّل محاكى · لا اتصال حقيقي بأي مشغّل' : 'Fictional data · simulated operator · no live operator connection'}>
            <i aria-hidden />
            <span>{lang === 'ar' ? 'بيئة عرض · مشغّل محاكى' : 'Demo · simulated operator'}</span>
          </div>
          <button type="button" className="ap-lang" onClick={() => setOpsLang(other)} lang={other} aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}>
            <Icon d={I.globe} />
            <span>{other === 'en' ? 'English' : 'العربية'}</span>
          </button>
        </div>
      </aside>
      <button type="button" className="ap-scrim" aria-label={lang === 'ar' ? 'إغلاق القائمة' : 'Close menu'} onClick={() => setOpen(false)} tabIndex={open ? 0 : -1} />
      <div className="ap-body">
        <header className="ap-top">
          <button type="button" className="ap-menu" aria-label={lang === 'ar' ? 'القائمة' : 'Menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <Icon d={I.menu} />
          </button>
          <div className="ap-title">
            <h1>{title[lang]}</h1>
            {sub && <p>{sub[lang]}</p>}
          </div>
          {actions && <div className="ap-actions">{actions}</div>}
        </header>
        <main id="ap-main" className="ap-main" tabIndex={-1}>{legacy ? <div className="ivr ivr--in-app">{children}</div> : children}</main>
      </div>
    </div>
  )
}

/** A small semantic status chip */
export function Chip({ tone = 'off', children }: { tone?: 'ok' | 'warn' | 'bad' | 'info' | 'off' | 'live'; children: ReactNode }) {
  return <span className={`ap-chip ap-chip--${tone}`}>{children}</span>
}
