// Shapes from 02-Architecture/API_CONTRACTS.md. Change the contract first, then this file.

export type LineStatus = 'active' | 'low_balance' | 'not_activated' | 'suspended'
/** The host view adds no_consent for lines whose visitor did not consent */
export type HostStatus = LineStatus | 'no_consent'

export const GROUP_ID = 'alnoor'

export const PERSONAS = {
  siti: '0590000001',
  aslam: '0590000002',
  budi: '0590000003',
} as const

/** GET /operator/lines/{msisdn} */
/** GET /operator/plans: the operator's catalogue, the only source of prices */
export interface Plan {
  id: string
  name: string
  name_ar: string
  days: number
  data_gb: number
  price_sar: number
}

export interface OperatorLine {
  msisdn: string
  status: LineStatus
  balance_sar: number
  data_mb_left: number
  plan: string
  updated_at: string
}

/** Phone-off signal on a host line: null = seen in the last 3 h, "note" = 3–6 h, "alert" = over 6 h */
export type PhoneOff = null | 'note' | 'alert'

/**
 * One row of GET /host/groups/{group_id}/lines (API_CONTRACTS.md §2 "Shapes in detail").
 * No consent: status "no_consent", msisdn masked (0590••••07), balance/data/last_seen/phone_off null.
 */
export interface HostLine {
  id: string // stable row id (L001…); use it as the React key, masked numbers can repeat
  msisdn: string
  visitor_name: string
  country: string // ISO 3166 alpha-2, e.g. "ID", used for the flag
  status: HostStatus
  consent: boolean
  balance_sar: number | null
  data_mb_left: number | null
  plan: string
  updated_at: string
  nationality?: string
  language?: string
  last_seen_at?: string | null
  phone_off?: PhoneOff
}

/** GET /host/groups/{group_id}/summary */
export interface Summary {
  group: string // the group id
  total: number
  counts: Record<HostStatus, number> // a no-consent line counts only in no_consent
  group_name?: string
  group_name_en?: string
  phone_off_6h?: number
}

/** GET /host/groups/{group_id}/alerts */
export interface Alert {
  id: string // e.g. "L001-not_activated"; one line can have two alerts
  kind: LineStatus | 'phone_off'
  msisdn: string
  visitor_name: string
  status: HostStatus
  message_ar: string
  balance_sar: number | null
  updated_at: string
}

export type Diagnosis =
  | 'greeting'
  | 'registration_pending'
  | 'activated_ok'
  | 'balance_offer'
  | 'balance_ok'
  | 'topup_done'
  | 'apn'
  | 'suspended'
  | 'plan'
  | 'declined'
  | 'unknown'

export type Language = 'id' | 'ur' | 'en' | 'ar'
export type Channel = 'whatsapp' | 'sms' | 'app'

/** POST /agent/chat request */
export interface ChatRequest {
  session_id: string
  msisdn: string
  message: string
  channel?: Channel // default app
}

/** POST /agent/chat response */
export interface ChatReply {
  reply: string
  reply_ar: string
  language: Language
  intent: string
  diagnosis: Diagnosis
  engine: 'rules' | 'llm'
  actions: { type: string; [key: string]: unknown }[]
  handoff: boolean
  line: { status: LineStatus; balance_sar: number; data_mb_left: number }
}

/** GET /demo/events item */
export interface DemoEvent {
  at: string
  msisdn: string
  type: 'topup' | 'activate' | 'balance_zero' | 'suspend'
  source: 'agent' | 'host' | 'operator' | 'demo'
  channel: string | null
  before: { status: LineStatus; balance_sar: number; data_mb_left: number }
  after: { status: LineStatus; balance_sar: number; data_mb_left: number }
}

export type DemoEventType = 'balance_zero' | 'activate' | 'suspend'

/**
 * PROPOSED, not in API_CONTRACTS.md yet: GET /agent/messages?msisdn=&since=
 * Messages Hayyak sends first (proactive), e.g. a top-up offer when the balance hits zero
 * or a welcome when the operator activates the line. Same reply fields as /agent/chat.
 * After a proactive balance_offer, a "yes" in /agent/chat for that msisdn must trigger the top-up.
 */
export interface AgentMessage extends ChatReply {
  id: string
  at: string
  msisdn: string
  trigger: 'balance_zero' | 'activate' | 'suspend' | 'low_balance'
  channel: Channel
}
