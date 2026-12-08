// The one API client for the whole frontend. Every endpoint in 02-Architecture/API_CONTRACTS.md.
import type {
  AgentMessage, Alert, Plan, ChatReply, ChatRequest, DemoEvent, DemoEventType, HostLine, HostStatus, OperatorLine, Summary,
} from './types'
import { GROUP_ID } from './types'
import { mockApi } from '../mock/mockApi'

export const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
// TODO: set VITE_USE_MOCK=false when Obai's backend is running (default is the fake data for now)
export const USE_MOCK: boolean = (import.meta.env.VITE_USE_MOCK ?? 'true') !== 'false'

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

// ---------- demo session (ported from the riyadh build) ----------
// On the public site every judge who scans the QR gets an isolated copy of the story (server-issued id,
// kept in this browser). Locally the server runs without sessions and nothing changes.
// The team opens its own presentation session once with ?presenter=<key>; the key never goes in the QR code.
const SESSION_KEY = 'hayyak.demoSession'
let sessionPromise: Promise<string | null> | null = null

function storedSession(): string | null {
  try { return localStorage.getItem(SESSION_KEY) } catch { return null }
}
function saveSession(id: string | null) {
  try { if (id) localStorage.setItem(SESSION_KEY, id); else localStorage.removeItem(SESSION_KEY) } catch { /* private mode */ }
}
;(() => { // presenter link: #/...?presenter=KEY or ?presenter=KEY; removed from the address bar right away
  const m = (location.search + location.hash).match(/[?&]presenter=([^&#]+)/)
  if (!m) return
  saveSession(decodeURIComponent(m[1]))
  const search = location.search.replace(/[?&]presenter=[^&#]+/, '').replace(/^&/, '?')
  history.replaceState(null, '', location.pathname + (search === '?' ? '' : search) + location.hash.replace(/[?&]presenter=[^&#]+/, ''))
})()

async function ensureSession(): Promise<string | null> {
  if (USE_MOCK) return null
  const have = storedSession()
  if (have) return have
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const h = await fetch(`${API_URL}/health`).then((r) => r.json()).catch(() => null)
      if (!h?.public) return null // local server: everyone shares the "main" story
      const s = await fetch(`${API_URL}/demo/sessions`, { method: 'POST' }).then((r) => r.json())
      saveSession(s.session)
      return s.session as string
    })().finally(() => { sessionPromise = null })
  }
  return sessionPromise
}
/** Start a brand-new isolated demo ("Start over" on the public site) */
export async function newDemoSession(): Promise<void> { saveSession(null); await ensureSession() }
/** The demo-session header for screens that call the server with their own fetch (tickets, translation, shared room).
 *  Opens a session first if this browser has none yet, so a page opened directly still reaches the public server. */
export async function sessionHeaders(): Promise<Record<string, string>> {
  const s = storedSession() ?? (await ensureSession().catch(() => null))
  return s ? { 'X-Hayyak-Session': s } : {}
}
/** A judge's own isolated session (the team's presenter key is not one) */
export const hasDemoSession = () => !!storedSession()?.startsWith('s_')

const TIMEOUT_MS = 12000

async function http<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
  const sid = await ensureSession().catch(() => null)
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS)
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (sid) headers['X-Hayyak-Session'] = sid
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctl.signal,
    })
  } catch (e) {
    clearTimeout(timer)
    if (retry && method === 'GET') return http<T>(method, path, body, false) // one retry for reads
    throw new ApiError(0, (e as Error).name === 'AbortError' ? 'timeout' : 'network')
  }
  clearTimeout(timer)
  if (!res.ok) {
    let detail = res.statusText
    try { detail = (await res.json()).detail ?? detail } catch { /* not JSON */ }
    if (res.status === 401 && /session/.test(String(detail)) && retry) { // expired: start a fresh demo session once
      saveSession(null)
      return http<T>(method, path, body, false)
    }
    throw new ApiError(res.status, String(detail))
  }
  return res.json() as Promise<T>
}

let noAgentMessages = false
/** The agent stamps inbox messages with the server's time of day (HH:MM:SS, no zone): the screen polls every
 *  2 s, so the browser's own clock is closer to when it arrived than a guessed zone */
const toIso = (at: string) => (/^\d{1,2}:\d{2}(:\d{2})?$/.test(at) ? new Date().toISOString() : at)

/** A top-up request HAYYAK raises for a visitor. Only the visitor's own yes (confirm) runs it; it expires after 10 min. */
export interface TopupOffer {
  offer_id: string
  msisdn: string
  amount_sar: number
  status: 'pending' | 'done' | 'declined' | 'expired' | 'replaced'
  source: string
  channel: string | null
  created_at: string
  expires_at: string
  confirmed_at: string | null
}

const realApi = {
  // 1. Operator mock
  getLine: (msisdn: string) => http<OperatorLine>('GET', `/operator/lines/${msisdn}`),
  operatorTopup: (msisdn: string, amount_sar: number) =>
    http<OperatorLine>('POST', `/operator/lines/${msisdn}/topup`, { amount_sar }),
  activate: (msisdn: string) => http<OperatorLine>('POST', `/operator/lines/${msisdn}/activate`),
  getPlans: () => http<Plan[]>('GET', '/operator/plans'),
  // Top-up requests (operator simulator, Obai's /operator/*topup-offers): the agent asks, the visitor decides
  createTopupOffer: (msisdn: string, amount_sar: number) =>
    http<TopupOffer>('POST', `/operator/lines/${msisdn}/topup-offers`, { amount_sar, source: 'agent', channel: 'app' }),
  listTopupOffers: (msisdn: string) => http<TopupOffer[]>('GET', `/operator/lines/${msisdn}/topup-offers`),
  confirmTopupOffer: (offerId: string) =>
    http<{ offer: TopupOffer; line: OperatorLine }>('POST', `/operator/topup-offers/${offerId}/confirm`, { channel: 'app' }),
  declineTopupOffer: (offerId: string) => http<TopupOffer>('POST', `/operator/topup-offers/${offerId}/decline`),

  // PROPOSED, not in API_CONTRACTS.md yet (Issue for Obai): the visitor gives or withdraws consent.
  // Withdrawn = the host sees "no_consent" and no balance; the visitor's service never changes.
  setConsent: (msisdn: string, consent: boolean) =>
    http<{ msisdn: string; consent: boolean }>('POST', `/visitor/lines/${msisdn}/consent`, { consent }),

  // 2. Host dashboard
  getSummary: (groupId = GROUP_ID) => http<Summary>('GET', `/host/groups/${groupId}/summary`),
  getLines: (opts: { status?: HostStatus; q?: string } = {}, groupId = GROUP_ID) => {
    const params = new URLSearchParams()
    if (opts.status) params.set('status', opts.status)
    if (opts.q) params.set('q', opts.q)
    const qs = params.toString()
    return http<HostLine[]>('GET', `/host/groups/${groupId}/lines${qs ? `?${qs}` : ''}`)
  },
  getAlerts: (groupId = GROUP_ID) => http<Alert[]>('GET', `/host/groups/${groupId}/alerts`),
  // Hand-off tickets (#33): open cases for customer-service staff, newest first
  getTickets: () => http<{ id?: string; msisdn?: string; at?: string; state?: string; summary_ar?: string }[]>('GET', '/host/tickets'),
  hostTopup: (msisdn: string, amount_sar: number) =>
    http<OperatorLine>('POST', `/host/lines/${msisdn}/topup`, { amount_sar }),

  // 3. Visitor agent
  chat: (req: ChatRequest) => http<ChatReply>('POST', '/agent/chat', req),
  resetSessions: () => http<unknown>('POST', '/agent/sessions/reset'),
  // Proactive messages: Khalid's agent keeps them in GET /agent/inbox/{msisdn} (#32 on Obai's #33 backend).
  // Older backends had /agent/messages or nothing: a 404 there means "no messages".
  getAgentMessages: async (msisdn: string, since?: string): Promise<AgentMessage[]> => {
    if (noAgentMessages) return []
    try {
      const box = await http<(Omit<AgentMessage, 'msisdn' | 'channel' | 'trigger'> & { diagnosis: string })[]>(
        'GET', `/agent/inbox/${msisdn}`)
      return box
        .map((m) => ({
          ...m,
          actions: m.actions ?? [],
          handoff: m.handoff ?? false,
          intent: m.intent ?? 'proactive',
          msisdn,
          channel: 'app' as const,
          trigger: (String(m.diagnosis).includes('activ') || m.diagnosis === 'registration_pending' ? 'activate' : m.diagnosis === 'suspended' ? 'suspend' : 'balance_zero') as AgentMessage['trigger'],
          at: toIso(m.at),
        }))
        .filter((m) => !since || m.at > since)
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 405)) { noAgentMessages = true; return [] }
      throw e
    }
  },

  // 4. Demo controls
  demoReset: () => http<unknown>('POST', '/demo/reset'),
  demoEvent: (msisdn: string, type: DemoEventType) => http<unknown>('POST', '/demo/events', { msisdn, type }),
  // The backend may qualify the source (e.g. "agent:visitor-confirmed", "consent:visitor"): screens read the actor
  getDemoEvents: async () =>
    (await http<DemoEvent[]>('GET', '/demo/events')).map((e) => ({ ...e, source: String(e.source).split(':')[0] as DemoEvent['source'] })),
}

export type Api = typeof realApi

export const api: Api = USE_MOCK ? mockApi : realApi
