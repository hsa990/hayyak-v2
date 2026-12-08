// Level 3 client: tickets, their lifecycle and the outcome counts, on the HAYYAK server (/cases, 03-Backend/app/cases).
// Always the real server: tickets are never kept only in the browser. If the server is down, the call says so.
import { API_URL, newDemoSession, sessionHeaders } from '../shared/api'
import type { CallLang } from './callScript'

export type TicketStatus = 'open' | 'assigned' | 'in_progress' | 'awaiting_customer' | 'awaiting_technical' | 'resolved' | 'closed' | 'reopened'
export type Priority = 'high' | 'medium' | 'normal' | 'low'

export interface FollowUp { kind: string; at: string; channel: string; language: CallLang; text: string; text_ar: string; delivered: boolean; note: string }
export interface Ticket {
  id: string
  case_ref: string
  msisdn: string
  language: CallLang
  status: TicketStatus
  priority: Priority
  priority_reason_ar: string
  department: string
  department_ar: string
  sla_hours: number
  summary_ar: string
  next_steps_ar: string
  unresolved_reason_ar: string
  original_issue: string
  actions_tried: string[]
  diagnostics: unknown[]
  history: unknown[]
  status_history: { status: TicketStatus; at: string; by: string; note: string }[]
  messages: FollowUp[]
  resolution: null | { verified: boolean; verified_at: string; line: { status: string; balance_sar: number }; note: string }
  edited_by_agent?: string[]
  follow_up: { required: boolean; channel: string; language: CallLang; first_update_within_hours: number }
  duplicate_of?: string | null
}
export interface TicketInput {
  case_ref: string
  msisdn: string
  language: CallLang
  intent?: string | null
  outage?: boolean
  original_issue?: string
  summary_ar?: string
  history?: unknown[]
  diagnostics?: unknown[]
  actions_tried?: string[]
  tool_results?: unknown[]
  unresolved_reason_ar?: string
  next_steps_ar?: string
}
export interface Metrics {
  ai_verified_resolutions: number
  agent_resolutions_with_ai: number
  live_translation_calls: number
  transferred_to_agent: number
  escalated_tickets: number
  unresolved_open_tickets: number
  verified_ticket_resolutions: number
}

export const STATUS_AR: Record<TicketStatus, string> = {
  open: 'مفتوحة', assigned: 'مُسندة', in_progress: 'قيد العمل', awaiting_customer: 'بانتظار العميل',
  awaiting_technical: 'بانتظار التحقيق الفني', resolved: 'حُلّت (مُتحقق منها)', closed: 'مغلقة', reopened: 'أُعيد فتحها',
}
export const PRIORITY_AR: Record<Priority, string> = { high: 'عالية', medium: 'متوسطة', normal: 'عادية', low: 'منخفضة' }
export const DEPARTMENTS: Record<string, string> = {
  technical_investigation: 'التحقيق الفني', network_operations: 'عمليات الشبكة', account_services: 'خدمات الحسابات',
  sim_activation: 'تفعيل الشرائح', billing: 'الفوترة والرصيد', general_support: 'الدعم العام',
}
export const NEXT_STATUS: Record<TicketStatus, TicketStatus[]> = {
  open: ['assigned', 'awaiting_technical', 'awaiting_customer', 'resolved'],
  assigned: ['in_progress', 'awaiting_technical', 'awaiting_customer', 'resolved'],
  in_progress: ['awaiting_technical', 'awaiting_customer', 'resolved'],
  awaiting_customer: ['in_progress', 'awaiting_technical', 'resolved'],
  awaiting_technical: ['in_progress', 'awaiting_customer', 'resolved'],
  resolved: ['closed', 'reopened'],
  closed: ['reopened'],
  reopened: ['assigned', 'in_progress', 'awaiting_technical', 'resolved'],
}

async function call<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 10000)
  try {
    const r = await fetch(`${API_URL}${path}`, {
      method, signal: ctl.signal,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(await sessionHeaders()) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (r.status === 401 && retry) { // no session yet, or the server restarted: open a fresh one and try once more
      clearTimeout(timer)
      await newDemoSession().catch(() => {})
      return call<T>(method, path, body, false)
    }
    if (!r.ok) { let d = r.statusText; try { d = (await r.json()).detail ?? d } catch { /* not JSON */ } throw new Error(`${r.status} ${d}`) }
    return (await r.json()) as T
  } catch (e) {
    const m = (e as Error).name === 'AbortError' ? 'server timeout' : (e as Error).message === 'Failed to fetch' ? 'server unreachable' : (e as Error).message
    throw new Error(m)
  } finally { clearTimeout(timer) }
}

export const cases = {
  preview: (b: TicketInput) => call<Ticket>('POST', '/cases/tickets/preview', b),
  create: (b: TicketInput, edits: Partial<Pick<Ticket, 'priority' | 'department' | 'summary_ar' | 'next_steps_ar' | 'unresolved_reason_ar'>>) =>
    call<{ ticket: Ticket; created: boolean; duplicate: boolean }>('POST', '/cases/tickets', { ...b, edits, by: 'agent' }),
  get: (id: string) => call<Ticket>('GET', `/cases/tickets/${encodeURIComponent(id)}`),
  list: () => call<Ticket[]>('GET', '/cases/tickets'),
  setStatus: (id: string, status: TicketStatus, note = '') => call<Ticket>('POST', `/cases/tickets/${encodeURIComponent(id)}/status`, { status, note, by: 'agent' }),
  outcome: (case_ref: string, kind: 'ai_verified' | 'agent_resolved' | 'transferred' | 'ticket_created' | 'abandoned', translated = false) =>
    call('POST', '/cases/outcomes', { case_ref, kind, translated }).catch(() => null), // counting never blocks the call
  metrics: () => call<Metrics>('GET', '/cases/metrics'),
  // Simulated network checks and the re-registration action (03-Backend/app/network, /netsim)
  dataSession: (msisdn: string) => call<{ data_session: 'up' | 'down'; registered: boolean; last_reregistration: string | null; simulated: boolean }>('GET', `/netsim/lines/${encodeURIComponent(msisdn)}`),
  reregister: (msisdn: string) => call<{ done: boolean; at: string }>('POST', `/netsim/lines/${encodeURIComponent(msisdn)}/reregister`, { consent: true }),
  inbox: (msisdn: string) => call<{ id: string; text: string; text_ar?: string; ticket_id?: string; simulated?: boolean; kind?: string; at?: string }[]>('GET', `/agent/inbox/${encodeURIComponent(msisdn)}`),
}
