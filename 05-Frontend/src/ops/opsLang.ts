// Ops workspace language: Arabic (default, RTL) or English (LTR, as in the approved reference). Kept in localStorage.
import { useSyncExternalStore } from 'react'

export type OpsLang = 'ar' | 'en'
const KEY = 'hayyak.opsLang'
const subs = new Set<() => void>()
let cur: OpsLang = (() => { try { return window.localStorage.getItem(KEY) === 'en' ? 'en' : 'ar' } catch { return 'ar' } })()

export function setOpsLang(l: OpsLang) {
  cur = l
  try { window.localStorage.setItem(KEY, l) } catch { /* ignore */ }
  subs.forEach((f) => f())
}
export function useOpsLang(): OpsLang {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => cur)
}

export function agoIn(lang: OpsLang, iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  const m = Math.round(s / 60)
  if (lang === 'ar') return s < 60 ? 'الآن' : m < 60 ? `قبل ${m} د` : `قبل ${Math.round(m / 60)} س`
  return s < 60 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`
}
