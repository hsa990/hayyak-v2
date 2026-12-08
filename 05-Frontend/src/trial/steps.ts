// Guided trial: three short scenarios over the real call simulator and agent studio.
// Every step completes only on an event the product itself emits (hayyak:call from CallSim, hayyak:agent from
// AgentDesk). Nothing here advances on a timer or fakes progress.
import type { L } from '../ivr/Shell'

export type TrialId = 'A' | 'B' | 'C'
export type TrialMode = 'guided' | 'free'

export interface CallDetail {
  scenario: string
  phase: string
  flow: Partial<Record<'understand' | 'retrieve' | 'diagnose' | 'authorize' | 'execute' | 'verify', { state: string }>>
  outcome: string | null
  verified: boolean
  caseId: string | null
  agentLive: boolean
  lang: string
}
export interface AgentDetail {
  caseRef: string | null
  accepted: boolean
  agentTurns: number
  reviewing: boolean
  ticketId: string | null
  ticketStatus: string | null
}
export interface Snap { call?: CallDetail; agent?: AgentDetail }

export interface Step {
  route: 'call' | 'agent'
  target: string
  title: L
  body: L
  /** What the summary records once the step really happened */
  log: L
  done: (s: Snap) => boolean
  /** A step that moves the visitor to another screen offers a button instead of waiting */
  go?: { href: string; label: L }
}

const st = (s: Snap, k: keyof CallDetail['flow']) => s.call?.flow?.[k]?.state

const START: Step = {
  route: 'call', target: 'start',
  title: { ar: 'ابدأ المكالمة', en: 'Start the call' },
  body: { ar: 'اضغط «ابدأ المكالمة». يسحب حيّاك سياق الخط من المشغّل (محاكى) قبل أن يتكلم المتصل.', en: 'Press “Start call”. HAYYAK pulls the line context from the operator (simulated) before the caller speaks.' },
  log: { ar: 'بدأت المكالمة وسُحب سياق الخط', en: 'Call started and line context retrieved' },
  done: (s) => !!s.call && s.call.phase !== 'idle' && st(s, 'retrieve') === 'done',
}
const SPEAK: Step = {
  route: 'call', target: 'speak',
  title: { ar: 'تكلّم بلسان المتصل', en: 'Speak as the caller' },
  body: { ar: 'اضغط جملة المتصل الجاهزة (أو استخدم الميكروفون). يتعرّف حيّاك على اللغة والمشكلة.', en: 'Tap the caller’s scripted line (or use the mic). HAYYAK detects the language and the issue.' },
  log: { ar: 'فهم حيّاك لغة المتصل ومشكلته', en: 'HAYYAK understood the caller’s language and issue' },
  done: (s) => st(s, 'understand') === 'done',
}
const CONFIRM: Step = {
  route: 'call', target: 'speak',
  title: { ar: 'أكّد ما فهمه حيّاك', en: 'Confirm what HAYYAK understood' },
  body: { ar: 'أجب بنعم: قلها في المايك أو اضغط إجابة «نعم». بعدها يفحص حيّاك الخط والشبكة عند المشغّل.', en: 'Answer yes: say it into the mic or tap the “yes” answer. HAYYAK then checks the line and network with the operator.' },
  log: { ar: 'تم التشخيص من بيانات المشغّل', en: 'Diagnosed from operator data' },
  done: (s) => st(s, 'diagnose') === 'done',
}
const CONSENT: Step = {
  route: 'call', target: 'consent',
  title: { ar: 'وافق على الإجراء', en: 'Approve the action' },
  body: { ar: 'لا يُنفَّذ شيء دون «نعم» صريحة من المتصل. قل «نعم» في المايك أو اضغط إجابة الموافقة.', en: 'Nothing runs without the caller’s explicit yes. Say “yes” into the mic or tap the yes answer.' },
  log: { ar: 'نُفّذ الإجراء بعد موافقة صريحة', en: 'Action executed after an explicit yes' },
  done: (s) => ['done', 'fail'].includes(st(s, 'execute') ?? ''),
}
const VERIFY: Step = {
  route: 'call', target: 'outcome',
  title: { ar: 'تحقق، لا افتراض', en: 'Verified, not assumed' },
  body: { ar: 'يعيد حيّاك قراءة الخط من المشغّل قبل أن يقول «تم». النتيجة هنا من الخادم.', en: 'HAYYAK re-reads the line from the operator before saying “done”. The result here comes from the server.' },
  log: { ar: 'تحقق المشغّل من الحل', en: 'Resolution verified with the operator' },
  done: (s) => !!s.call?.verified,
}
const HANDOFF: Step = {
  route: 'call', target: 'outcome',
  title: { ar: 'التحقق فشل، فيُحوَّل لموظف', en: 'Verification failed, so it hands over' },
  body: { ar: 'لم يدّعِ حيّاك الحل. حوّل المكالمة لموظف مع ملخص كامل، فلا يعيد المتصل شيئًا.', en: 'HAYYAK did not claim a fix. It handed the call to an agent with a full summary, so the caller repeats nothing.' },
  log: { ar: 'فشل التحقق فلم يُدَّعَ الحل، وحُوّلت لموظف مع الملخص', en: 'Verification failed, no fix claimed: handed to an agent with the summary' },
  done: (s) => s.call?.outcome === 'handoff',
}
const TO_AGENT: Step = {
  route: 'agent', target: 'accept',
  title: { ar: 'أنت الموظف الآن: استلم المكالمة', en: 'You are the agent now: accept the call' },
  body: { ar: 'الملخص والتشخيص والإجراءات المجربة جاهزة. اضغط «استلام المكالمة».', en: 'Summary, diagnosis and tried actions are ready. Press “Accept call”.' },
  log: { ar: 'استلم الموظف المكالمة بالسياق كاملًا', en: 'Agent accepted the call with full context' },
  done: (s) => !!s.agent?.accepted,
}
const REPLY: Step = {
  route: 'agent', target: 'compose',
  title: { ar: 'ردّ بالعربية', en: 'Reply in Arabic' },
  body: { ar: 'اختر ردًا جاهزًا أو اكتب. يصل للمتصل بلغته، وترى الترجمة ومصدرها.', en: 'Pick a quick reply or type one. The caller gets it in their language; you see the translation and its source.' },
  log: { ar: 'أرسل الموظف ردًا مترجمًا', en: 'Agent sent a translated reply' },
  done: (s) => (s.agent?.agentTurns ?? 0) > 0,
}
const TICKET: Step = {
  route: 'agent', target: 'create-ticket',
  title: { ar: 'افتح تذكرة', en: 'Open a ticket' },
  body: { ar: 'المشكلة تحتاج فريقًا فنيًا. اضغط «إنشاء تذكرة»: يقترح حيّاك الأولوية والقسم وأنت تراجع.', en: 'This needs a technical team. Press “Create ticket”: HAYYAK proposes priority and team, you review.' },
  log: { ar: 'اقترح حيّاك تذكرة للمراجعة', en: 'HAYYAK proposed a ticket for review' },
  done: (s) => !!s.agent?.reviewing || !!s.agent?.ticketId,
}
const SUBMIT: Step = {
  route: 'agent', target: 'ticket',
  title: { ar: 'راجع وأرسل', en: 'Review and submit' },
  body: { ar: 'عدّل ما تريد ثم «إرسال التذكرة». تُحفظ على الخادم بنفس رقم الحالة، ويُبلَّغ المتصل (رسالة محاكاة).', en: 'Edit anything, then “Submit ticket”. It is saved on the server under the same case reference; the caller is notified (simulated SMS).' },
  log: { ar: 'أُنشئت التذكرة على الخادم', en: 'Ticket created on the server' },
  done: (s) => !!s.agent?.ticketId,
}

const HANDOFF_GO: Step = { ...HANDOFF, go: { href: '#/agent', label: { ar: 'افتح استوديو الموظف', en: 'Open Human Agent Studio' } } }

/** One language a trial can be played in: the call scenario that speaks it */
export interface TrialVariant { scenario: string; lang: L }

export const TRIALS: Record<TrialId, { scenario: string; lang: L; title: L; hint: L; steps: Step[]; variants?: TrialVariant[] }> = {
  A: {
    scenario: 'zero_balance', lang: { ar: 'الأردية', en: 'Urdu' },
    title: { ar: 'حلّ ذاتي بموافقة', en: 'AI resolution with consent' },
    hint: { ar: 'رصيد صفر: شحن بعد «نعم» صريحة، ثم تحقق من المشغّل.', en: 'Zero balance: top-up after an explicit yes, then verified with the operator.' },
    steps: [START, SPEAK, CONFIRM, CONSENT, VERIFY],
    // The same top-up call with an Urdu, Arabic or English caller: the visitor picks before starting
    variants: [
      { scenario: 'zero_balance', lang: { ar: 'الأردية', en: 'Urdu' } },
      { scenario: 'zero_balance_ar', lang: { ar: 'العربية', en: 'Arabic' } },
      { scenario: 'zero_balance_en', lang: { ar: 'الإنجليزية', en: 'English' } },
    ],
  },
  B: {
    scenario: 'no_data', lang: { ar: 'الإندونيسية', en: 'Indonesian' },
    title: { ar: 'تحويل لموظف مع ترجمة', en: 'Human handoff with translation' },
    hint: { ar: 'الإنترنت لا يعمل: الإجراء لا يكفي، فيستلم موظف يتحدث العربية والمتصل يسمع لغته.', en: 'No data: the fix is not enough, so an Arabic-speaking agent takes over and the caller hears their language.' },
    steps: [START, SPEAK, CONFIRM, CONSENT, HANDOFF_GO, TO_AGENT, REPLY],
  },
  C: {
    scenario: 'no_data', lang: { ar: 'الإندونيسية', en: 'Indonesian' },
    title: { ar: 'تذكرة واستمرارية الحالة', en: 'Ticket and case continuity' },
    hint: { ar: 'نفس المكالمة تنتهي بتذكرة على الخادم تحمل رقم الحالة نفسه.', en: 'The same call ends in a server ticket that keeps the same case reference.' },
    steps: [START, SPEAK, CONFIRM, CONSENT, HANDOFF_GO, TO_AGENT, TICKET, SUBMIT],
  },
}

export interface TrialState {
  id: TrialId
  mode: TrialMode
  /** The call scenario picked for a trial with several languages (else the trial's own) */
  scenario?: string
  step: number
  startedAt: number
  log: { at: number; text: L }[]
  caseRef?: string
  ticketId?: string
  finishedAt?: number
  /** The screen the last step happened on: the completion card stays there only */
  finishedOn?: string
}

const KEY = 'hayyak.trial'
/** The call scenario and caller language this trial run uses */
export function trialScenario(t: Pick<TrialState, 'id' | 'scenario'>): TrialVariant {
  const d = TRIALS[t.id]
  return d.variants?.find((v) => v.scenario === t.scenario) ?? { scenario: d.scenario, lang: d.lang }
}
export function readTrial(): TrialState | null {
  try { const v = localStorage.getItem(KEY); return v ? JSON.parse(v) as TrialState : null } catch { return null }
}
export function saveTrial(t: TrialState | null) {
  try { if (t) localStorage.setItem(KEY, JSON.stringify(t)); else localStorage.removeItem(KEY) } catch { /* private mode */ }
  window.dispatchEvent(new Event('hayyak:trial'))
}
