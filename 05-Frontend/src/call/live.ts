// The live human call between the caller screen (#/call) and the agent workspace (#/agent).
// Browser-only link: a BroadcastChannel between tabs/windows of the same browser, plus localStorage so a reload
// keeps the conversation. This stands in for the operator's contact-centre audio path (SIP), which is NOT built.
import type { CallLang } from './callScript'
import type { TrSource } from './translate'

export interface LiveTurn {
  id: string
  at: string
  from: 'caller' | 'agent' | 'system'
  text: string // original words
  lang: CallLang
  tr?: { text: string; lang: CallLang; source: TrSource; ms: number; error?: string }
  via?: 'mic' | 'typed' | 'quick' | 'script'
  /** A ticket follow-up from the server (/cases), mirrored to the caller's screen. Simulated: no SMS/WhatsApp gateway. */
  sms?: { ticketId: string; kind: string; text: string; lang: CallLang; ar: string }
  /** Live mode: ms from the end of the sentence (final recognition) to the translated turn being sent */
  latencyMs?: number
}

export type LiveState = 'waiting' | 'connected' | 'ended'

export interface LiveSession {
  caseId: string // the hand-off id, shared by the call, the agent and the ticket
  state: LiveState
  callerLang: CallLang
  turns: LiveTurn[]
  acceptedAt?: string
  endedAt?: string
  endReason?: string
  /** Live captions: what someone is saying right now, before the sentence ends (not translated yet) */
  caption?: { from: 'caller' | 'agent'; text: string; lang: CallLang; final?: boolean } | null
}

export type LiveMsg =
  | { kind: 'session'; s: LiveSession } // full state after every change (simple, and late tabs catch up)

const CH = 'hayyak.live'
const KEY = (id: string) => `hayyak.live.${id}`
const chan: BroadcastChannel | null = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CH) : null

export function loadSession(caseId: string): LiveSession | null {
  try { const v = localStorage.getItem(KEY(caseId)); return v ? (JSON.parse(v) as LiveSession) : null } catch { return null }
}

export function saveSession(s: LiveSession) {
  try { localStorage.setItem(KEY(s.caseId), JSON.stringify(s)) } catch { /* private mode */ }
  chan?.postMessage({ kind: 'session', s } satisfies LiveMsg)
  window.dispatchEvent(new CustomEvent('hayyak:live', { detail: s }))
}

export function openSession(caseId: string, callerLang: CallLang): LiveSession {
  const s: LiveSession = loadSession(caseId) ?? { caseId, state: 'waiting', callerLang, turns: [] }
  saveSession(s)
  return s
}

export function addTurn(s0: LiveSession, t: Omit<LiveTurn, 'id' | 'at'>): LiveSession {
  const s = loadSession(s0.caseId) ?? s0 // both screens write: always start from the latest copy
  const next: LiveSession = { ...s, caption: t.from === s.caption?.from ? null : s.caption, turns: [...s.turns, { ...t, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString() }] }
  saveSession(next)
  return next
}

/** Subscribe to changes of one case (other tab via the channel, same tab via a window event) */
export function onSession(cb: (s: LiveSession) => void): () => void {
  const fromChan = (e: MessageEvent<LiveMsg>) => { if (e.data?.kind === 'session') cb(e.data.s) }
  const fromWin = (e: Event) => cb((e as CustomEvent<LiveSession>).detail)
  chan?.addEventListener('message', fromChan)
  window.addEventListener('hayyak:live', fromWin)
  return () => { chan?.removeEventListener('message', fromChan); window.removeEventListener('hayyak:live', fromWin) }
}

/** Live caption update (many per second while someone speaks); empty text clears it */
export function setCaption(caseId: string, from: 'caller' | 'agent', text: string, lang: CallLang, final = false) {
  const s = loadSession(caseId)
  if (!s) return
  const caption = text ? { from, text, lang, final } : null
  if (!caption && !s.caption) return
  if (caption && s.caption && s.caption.text === text && s.caption.from === from && !!s.caption.final === final) return
  saveSession({ ...s, caption })
}

export function setState(s0: LiveSession, state: LiveState): LiveSession {
  const s = loadSession(s0.caseId) ?? s0
  const next: LiveSession = { ...s, state, acceptedAt: state === 'connected' ? new Date().toISOString() : s.acceptedAt }
  saveSession(next)
  return next
}

export function endSession(s0: LiveSession, reason: string): LiveSession {
  const s = loadSession(s0.caseId) ?? s0
  const next: LiveSession = { ...s, state: 'ended', endedAt: new Date().toISOString(), endReason: reason }
  saveSession(next)
  return next
}
