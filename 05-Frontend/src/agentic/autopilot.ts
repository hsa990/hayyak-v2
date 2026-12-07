// HAYYAK autopilot: the agent works the alert queue on its own, around the clock.
// For every alert it detects, diagnoses, explains why with the line's real numbers, and takes the next step it is
// allowed to take. The limits are the product rules, enforced here and on the server:
//  - money moves only on the visitor's own "yes": the agent raises a top-up request, the visitor confirms or declines;
//  - a visitor's "no" is final: the agent never asks again on its own;
//  - suspensions and fraud checks are the operator's call: the agent hands off to a person, it never lifts them;
//  - registration (passport, border number) happens with the operator: HAYYAK guides, it never collects them.
// One shared engine per browser tab: the dashboard panels subscribe; nothing runs when no panel is open.
import { api, ApiError, type TopupOffer } from '../shared/api'
import type { Alert } from '../shared/types'

/** The standard top-up the agent proposes: the same 20 SAR as 04-Agent (diagnosis.OFFER_SAR), from the operator catalogue */
export const OFFER_SAR = 20
const TICK_MS = 3000
const MAX_ASKS = 2 // a request that expired unanswered is raised once more, then left to the host
const RECENT_MS = 30 * 60000

export type CaseState = 'awaiting_visitor' | 'needs_human' | 'guided' | 'watching' | 'resolved' | 'declined' | 'blocked'
export interface LogLine { at: number; text: string }
export interface AgentCase {
  key: string
  msisdn: string
  name: string
  kind: Alert['kind']
  state: CaseState
  why: string
  next: string
  evidence: { label: string; value: string; money?: boolean }[]
  offer?: TopupOffer
  asks: number
  ticket?: string
  openedAt: number
  resolvedAt?: number
  resolvedBy?: string
  log: LogLine[]
}
export interface Snapshot {
  on: boolean
  running: boolean
  lastRun: number | null
  error: string | null
  cases: AgentCase[]
  stats: { open: number; awaiting: number; human: number; resolved: number; requests: number; medianMin: number | null }
}

const KEY_ON = 'hayyak.autopilot'
const readOn = () => { try { return localStorage.getItem(KEY_ON) !== 'off' } catch { return true } }

let on = readOn()
let lastRun: number | null = null
let error: string | null = null
let timer: number | null = null
let busy = false
let requests = 0
const cases = new Map<string, AgentCase>()
const subs = new Set<() => void>()
let snap: Snapshot = build()

function build(): Snapshot {
  const all = [...cases.values()].sort((a, b) => order(a) - order(b) || b.openedAt - a.openedAt)
  const open = all.filter((c) => c.state !== 'resolved')
  const done = all.filter((c) => c.state === 'resolved' && c.resolvedAt)
  const mins = done.map((c) => (c.resolvedAt! - c.openedAt) / 60000).sort((a, b) => a - b)
  return {
    on, running: timer !== null, lastRun, error,
    cases: [...open, ...done.slice(0, 8)],
    stats: {
      open: open.length,
      awaiting: open.filter((c) => c.state === 'awaiting_visitor').length,
      human: open.filter((c) => c.state === 'needs_human').length,
      resolved: done.length,
      requests,
      medianMin: mins.length ? mins[Math.floor(mins.length / 2)] : null,
    },
  }
}
function order(c: AgentCase) {
  return { needs_human: 0, awaiting_visitor: 1, blocked: 2, declined: 3, watching: 4, guided: 5, resolved: 9 }[c.state]
}
function emit() { snap = build(); subs.forEach((f) => f()) }
function note(c: AgentCase, text: string) { c.log = [{ at: Date.now(), text }, ...c.log].slice(0, 12) }

const sar = (n: number | null) => (n === null ? '—' : `${n} ريال`)

/** Why, from the alert's own numbers; and what happens next. No guesses: only what the line shows. */
function explain(a: Alert): Pick<AgentCase, 'why' | 'next' | 'evidence'> {
  const evidence: AgentCase['evidence'] = [
    { label: 'حالة الخط', value: a.message_ar || a.status },
    { label: 'آخر تحديث', value: new Date(a.updated_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) },
  ]
  if (a.balance_sar !== null) evidence.splice(1, 0, { label: 'الرصيد', value: sar(a.balance_sar), money: true })
  switch (a.kind) {
    case 'low_balance':
      return {
        evidence,
        why: a.balance_sar === 0 ? 'نفد الرصيد: الإنترنت والمكالمات ستتوقف.' : `الرصيد ${sar(a.balance_sar)}، أقل من حد التنبيه؛ سينقطع الاتصال قريباً.`,
        next: `يرسل الوكيل للزائر طلب شحن ${OFFER_SAR} ريالاً بلغته، ولا يُنفَّذ إلا بموافقته.`,
      }
    case 'not_activated':
      return {
        evidence,
        why: 'الشريحة لم تُفعَّل: تسجيلها لدى المشغّل لم يكتمل بعد.',
        next: 'يرشد الوكيل الزائر لإكمال التسجيل لدى المشغّل (المنفذ أو تطبيق المشغّل) بجوازه ورقم الحدود. حيّاك لا يجمع هذه البيانات.',
      }
    case 'suspended':
      return {
        evidence,
        why: 'الخط موقوف لدى المشغّل. رفع الإيقاف قرار المشغّل وحده.',
        next: 'يحوّل الوكيل الحالة لموظف خدمة العملاء مع ملخص بالعربية، ويبقى الزائر على تواصل عبر حيّاك.',
      }
    case 'phone_off':
      return {
        evidence,
        why: 'الجوال لم يظهر على الشبكة منذ مدة طويلة.',
        next: 'ينبّه الوكيل الجهة المستضيفة أو المرافق للاطمئنان على الزائر مباشرة.',
      }
    default:
      return { evidence, why: a.message_ar, next: 'يتابع الوكيل الحالة.' }
  }
}

async function raise(c: AgentCase) {
  try {
    c.offer = await api.createTopupOffer(c.msisdn, OFFER_SAR)
    c.asks += 1
    requests += 1
    c.state = 'awaiting_visitor'
    note(c, `أرسل طلب موافقة على شحن ${OFFER_SAR} ريالاً (${c.offer.offer_id}). لا يُنفَّذ دون «نعم» من الزائر.`)
  } catch (e) {
    c.state = 'blocked'
    note(c, `تعذّر إرسال الطلب: ${e instanceof ApiError ? e.message : 'خطأ في الاتصال'}. يعيد الوكيل المحاولة.`)
  }
}

async function workLowBalance(c: AgentCase) {
  // Adopt what is already there (another screen, or the visitor's chat), so two dashboards never double-ask
  const list = await api.listTopupOffers(c.msisdn).catch(() => [] as TopupOffer[])
  const mine = c.offer ? list.find((o) => o.offer_id === c.offer!.offer_id) : undefined
  const pending = list.find((o) => o.status === 'pending')
  const latest = mine ?? pending ?? list.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0]
  // A pending request, or any answer in the last 30 min, still counts (a page reload never re-asks a visitor who said no)
  const born = latest ? Date.parse(latest.created_at) : 0
  const relevant = latest && (latest.status === 'pending' || born >= c.openedAt - 60000 ||
    (latest.status === 'declined' && born > Date.now() - RECENT_MS))
  if (latest && relevant) {
    const was = c.offer?.status
    c.offer = latest
    if (latest.status === 'pending') {
      if (c.state !== 'awaiting_visitor') { c.state = 'awaiting_visitor'; if (!was) note(c, `طلب شحن قائم (${latest.offer_id}) بانتظار الزائر.`) }
      return
    }
    if (latest.status === 'declined') {
      if (c.state !== 'declined') { c.state = 'declined'; note(c, 'رفض الزائر الطلب. لن يعيد الوكيل السؤال من تلقاء نفسه؛ القرار للزائر.') }
      c.next = 'احترم الوكيل رفض الزائر. يستطيع الزائر طلب الشحن متى شاء من حيّاك.'
      return
    }
    if (latest.status === 'done') { if (was !== 'done') note(c, `وافق الزائر؛ نفّذ المشغّل الشحن (${latest.amount_sar} ريال).`); return }
    if (latest.status === 'expired' && c.asks >= MAX_ASKS) {
      if (c.state !== 'needs_human') { c.state = 'needs_human'; c.next = 'لم يرد الزائر على طلبين. يُنصح بتواصل الجهة المستضيفة معه.'; note(c, 'انتهت مهلة الطلب الثاني دون رد؛ رُفعت الحالة للجهة المستضيفة.') }
      return
    }
  }
  if (c.asks < MAX_ASKS) await raise(c)
}

function workSuspended(c: AgentCase, tickets: { id?: string; msisdn?: string; state?: string }[]) {
  const t = tickets.find((x) => x.msisdn === c.msisdn && x.state !== 'closed')
  if (t?.id && c.ticket !== t.id) { c.ticket = t.id; note(c, `تذكرة خدمة العملاء ${t.id} مفتوحة لهذا الخط.`) }
  if (c.state !== 'needs_human') { c.state = 'needs_human'; note(c, 'حُوّلت لموظف: رفع الإيقاف ليس من صلاحيات الوكيل.') }
}

async function tick() {
  if (busy) return
  busy = true
  try {
    const [alerts, tickets] = await Promise.all([api.getAlerts(), api.getTickets().catch(() => [])])
    const seen = new Set<string>()
    for (const a of alerts) {
      if (a.status === 'no_consent') continue // no consent: the agent sees no balance and acts on nothing
      seen.add(a.id)
      let c = cases.get(a.id)
      const ex = explain(a)
      if (!c || c.state === 'resolved') {
        c = { key: a.id, msisdn: a.msisdn, name: a.visitor_name, kind: a.kind, state: 'watching', asks: 0, openedAt: Date.now(), log: [], ...ex }
        cases.set(a.id, c)
        note(c, `رصد الوكيل الحالة: ${ex.why}`)
      } else if (c.state !== 'declined') {
        Object.assign(c, { why: ex.why, evidence: ex.evidence, next: c.state === 'needs_human' && c.kind === 'low_balance' ? c.next : ex.next })
      } else {
        Object.assign(c, { why: ex.why, evidence: ex.evidence })
      }
      if (a.kind === 'low_balance') await workLowBalance(c)
      else if (a.kind === 'suspended') workSuspended(c, tickets)
      else if (a.kind === 'not_activated') { if (c.state !== 'guided') { c.state = 'guided'; note(c, 'الخطوة عند الزائر: إكمال التسجيل لدى المشغّل. يشرحها حيّاك بلغته حين يراسله أو يفتح بطاقته.') } }
      else c.state = 'watching'
    }
    for (const c of cases.values()) {
      if (c.state === 'resolved' || seen.has(c.key)) continue
      if (c.kind === 'low_balance' && c.offer && c.offer.status === 'pending') {
        const now = await api.listTopupOffers(c.msisdn).catch(() => [] as TopupOffer[])
        c.offer = now.find((o) => o.offer_id === c.offer!.offer_id) ?? c.offer
      }
      c.state = 'resolved'
      c.resolvedAt = Date.now()
      c.resolvedBy = c.offer?.status === 'done' ? 'بعد موافقة الزائر على الشحن' : c.kind === 'not_activated' ? 'فُعّلت الشريحة' : 'عاد الخط للعمل'
      note(c, `حُلّت الحالة: ${c.resolvedBy}.`)
    }
    error = null
  } catch (e) {
    error = e instanceof ApiError ? e.message : 'تعذّر الوصول إلى الخادم'
  } finally {
    lastRun = Date.now()
    busy = false
    emit()
  }
}

function start() {
  if (timer !== null || !on) return
  void tick()
  timer = window.setInterval(() => void tick(), TICK_MS)
}
function stop() {
  if (timer === null) return
  window.clearInterval(timer)
  timer = null
}

export const autopilot = {
  get: () => snap,
  subscribe(f: () => void) {
    subs.add(f)
    start()
    emit()
    return () => { subs.delete(f); if (subs.size === 0) stop() }
  },
  setOn(v: boolean) {
    on = v
    try { localStorage.setItem(KEY_ON, v ? 'on' : 'off') } catch { /* private mode */ }
    if (v && subs.size) start()
    else stop()
    emit()
  },
  runNow: () => void tick(),
}
