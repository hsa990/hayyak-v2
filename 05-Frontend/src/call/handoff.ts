// The hand-off record HAYYAK passes to the human agent when it transfers a call.
// The call simulation (#/call) writes it; the agent desk (#/agent) reads it, so the caller never repeats.
// Kept in this browser only (localStorage). All data is simulated.
// TODO: when Obai's backend stores voice hand-offs, POST it there (today /host/tickets only holds chat hand-offs).
import type { CallLang } from './callScript'

export interface HandoffRecord {
  id: string
  at: string
  msisdn: string // fictional, masked for display
  msisdnRaw: string // operator side only: the agent desk re-reads the line live
  language: CallLang
  languageAr: string
  queueAr: string
  queueEn: string
  reasonAr: string
  words: { text: string; ar: string; lang: CallLang }[]
  line: { status: string; balance_sar: number | null; data_mb_left: number | null; plan: string; source: 'operator' | 'fallback' }
  outageAr: string
  triedAr: string[]
  nextAr: string
  summaryAr: string
  durationSec: number
}

const KEY = 'hayyak.handoff.latest'

export function saveHandoff(r: HandoffRecord) {
  try { localStorage.setItem(KEY, JSON.stringify(r)) } catch { /* private mode */ }
  window.dispatchEvent(new Event('hayyak:handoff'))
}
export function readHandoff(): HandoffRecord | null {
  try { const v = localStorage.getItem(KEY); return v ? (JSON.parse(v) as HandoffRecord) : null } catch { return null }
}
export const maskMsisdn = (m: string) => `${m.slice(0, 4)}••••${m.slice(-2)}`
