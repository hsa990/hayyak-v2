// Per-browser preferences for the visitor site: language, the demo visitor, and the trip summary.
// Only conveniences live here. Anything about the line itself comes from the API.
import { useEffect, useState } from 'react'
import type { SiteLang } from './siteText'

export type Provider = 'stc' | 'mobily' | 'zain' | 'none'
export const PROVIDER_NAME: Record<Provider, string> = { stc: 'stc', mobily: 'Mobily', zain: 'Zain', none: '' }

export interface TripPlan {
  trip: 'umrah' | 'hajj' | 'visit'
  city: 'JED' | 'MED' | 'RUH'
  stay: number
  phone: 'iphone' | 'a12' | 'unsure' | null
  sim: 'esim' | 'physical' | null
  needs: string[]
  provider: Provider | null
  planId: string | null
  group: boolean
  family: boolean
  done: boolean
}

export const EMPTY_TRIP: TripPlan = {
  trip: 'umrah', city: 'JED', stay: 15, phone: null, sim: null, needs: [], provider: null, planId: null, group: true, family: false, done: false,
}

function read<T>(key: string, fallback: T): T {
  try {
    const v = window.localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
function write(key: string, v: unknown) {
  try { window.localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode: keep it in memory */ }
}

/** useState that survives a reload in this browser */
export function useStored<T>(key: string, fallback: T) {
  const [v, setV] = useState<T>(() => read(key, fallback))
  useEffect(() => write(key, v), [key, v])
  return [v, setV] as const
}

export function guessLang(): SiteLang {
  const n = (navigator.language || 'en').slice(0, 2)
  return n === 'ar' || n === 'ur' || n === 'id' ? n : 'en'
}
