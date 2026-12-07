// Ops Center copy in Arabic and English. The autopilot writes its case notes in Arabic; enText() renders the
// known ones in English by pattern, and anything unmatched is shown as written (marked lang="ar").
import type { Alert } from '../shared/types'
import type { CaseState } from '../agentic/autopilot'
import { OFFER_SAR } from '../agentic/autopilot'
import type { OpsLang } from './opsLang'

type Kind = Alert['kind']

const T = {
  ar: {
    issue: { low_balance: 'نفاد الرصيد أو قربه', not_activated: 'الشريحة لم تُفعّل', suspended: 'خط موقوف', active: 'يعمل', phone_off: 'الجوال مغلق منذ مدة' } as Record<Kind, string>,
    state: { new: 'جديدة', watching: 'الوكيل يعمل', guided: 'بانتظار تسجيل الزائر', awaiting_visitor: 'بانتظار الموافقة', needs_human: 'مع موظف', declined: 'رفض الزائر', blocked: 'متوقفة', resolved: 'حُلّت' } as Record<CaseState | 'new', string>,
    health: 'صحة الاتصال', loading: 'جارٍ التحميل…', working: 'تعمل', pctLabel: (p: number) => `${p}% من الخطوط المرئية تعمل`,
    parts: { ok: 'يعمل', low: 'رصيد منخفض', act: 'بانتظار التفعيل', bad: 'موقوف', off: 'دون موافقة (مخفي)' },
    healthSrc: 'نسبة «تعمل» من الخطوط التي وافق أصحابها على المشاركة · مشغّل محاكى',
    trend: 'نشاط العمليات', trendPill: 'آخر ساعة · كل 10 دقائق', trendAria: 'عدد العمليات لكل 10 دقائق في آخر ساعة',
    trendEmpty: 'لا عمليات في آخر ساعة. كل شحن أو تفعيل يظهر هنا فور حدوثه.', trendNoArchive: 'النموذج لا يحفظ سجلاً تاريخياً، فلا نعرض اتجاهاً أسبوعياً.',
    steps: ['رُصدت المشكلة', 'جُمع سياق الخط', 'فُحصت الأهلية', 'أُعدّت التوصية', 'طُلبت الموافقة', 'نُفّذ بإذن', 'تحقّق من النتيجة'],
    noMoney: 'لا يحتاج مالاً: إرشاد أو تحويل', toHuman: 'حُوّلت لموظف مع ملخص', guided: 'أُرشد الزائر بلغته',
    topupBtn: 'شحن 30 ريالاً نيابةً عن الجهة', topupConfirm: 'تأكيد الشحن (محاكاة)', cancel: 'إلغاء',
    topupOk: 'تم: أضاف المشغّل المحاكى 30 ريالاً. تُحدَّث الحالة خلال ثوانٍ.', topup403: 'لا يمكن: الزائر لم يوافق على المشاركة.', topup409: 'لا يمكن: الخط غير مفعّل أو موقوف.', topupErr: 'تعذّر الشحن. لم يُخصم شيء.',
    caseAria: (r: string) => `الحالة ${r}`, close: 'إغلاق',
    tabs: { overview: 'نظرة عامة', activity: 'نشاط الوكيل', details: 'التفاصيل' },
    reco: 'توصية وكيل حيّاك', recoWait: 'يفحص الوكيل الخط الآن ويُعدّ الخطوة التالية خلال ثوانٍ.',
    askVisitor: 'الطلب للزائر', askValue: `${OFFER_SAR} ريال · بموافقته`, flow: 'مسار عمل الوكيل', now: 'الآن',
    gateAwait: `أُرسل طلب ${OFFER_SAR} ريالاً للزائر بلغته. لا يُنفَّذ شيء قبل «نعم» منه.`, gate: 'المال لا يتحرك إلا بموافقة الزائر أو الجهة المخوّلة.', resolved: 'حُلّت الحالة',
    noLog: 'لا نشاط مسجّل بعد. يبدأ الوكيل الحالة عند تشغيله.',
    d: { line: 'رقم الخط', op: 'المشغّل', camp: 'الحملة والمجموعة', campName: 'حملة النور', upd: 'آخر تحديث', why: 'السبب', data: 'البيانات', dataV: 'مشغّل محاكى · لا عملية مالية حقيقية' },
    morning: 'صباح الخير', evening: 'مساء الخير', helloSub: 'هذا ما يتولاه حيّاك لحملة النور الآن · بيانات مشغّل محاكاة',
    autoOn: 'الوكيل الآلي يعمل', autoOff: 'الوكيل الآلي متوقف', kpis: 'المؤشرات',
    kLines: 'خطوط الزوار', kConsent: (n: number) => `${n} بموافقة على المشاركة`, kOpen: 'حالات مفتوحة', kHuman: (n: number) => `${n} مع موظف`, kAgentFirst: 'يعالجها الوكيل أولاً',
    kAwait: 'بانتظار الموافقة', kAwaitSub: 'طلبات شحن عند الزوار', kResolved: 'حُلّت في الجلسة', kMedian: (m: string) => `الوسيط ${m} دقيقة`, kMeasured: 'تُقاس من فتح الحالة',
    cases: 'الحالات ذات الأولوية', filterAria: 'تصفية الحالات', filters: { all: 'الكل', approval: 'بانتظار الموافقة', progress: 'قيد المعالجة', resolved: 'حُلّت' },
    search: 'ابحث باسم الزائر أو رقم الحالة', searchAria: 'بحث في الحالات',
    th: ['رقم الحالة', 'المشكلة', 'الزائر / الحملة', 'المشغّل', 'الحالة', 'آخر تحديث'], open: 'فتح', none: 'لا حالات في هذا التصنيف.',
  },
  en: {
    issue: { low_balance: 'Low or empty balance', not_activated: 'SIM not activated', suspended: 'Line suspended', active: 'Working', phone_off: 'Phone off for a while' } as Record<Kind, string>,
    state: { new: 'New', watching: 'Agent working', guided: 'Waiting for visitor registration', awaiting_visitor: 'Awaiting approval', needs_human: 'With staff', declined: 'Visitor declined', blocked: 'Blocked', resolved: 'Resolved' } as Record<CaseState | 'new', string>,
    health: 'Connectivity Health', loading: 'Loading…', working: 'working', pctLabel: (p: number) => `${p}% of visible lines are working`,
    parts: { ok: 'Working', low: 'Low balance', act: 'Awaiting activation', bad: 'Suspended', off: 'No consent (hidden)' },
    healthSrc: '“Working” share of lines whose owners agreed to share · simulated operator',
    trend: 'Operations Activity', trendPill: 'Last hour · every 10 min', trendAria: 'Operations per 10 minutes in the last hour',
    trendEmpty: 'No operations in the last hour. Every top-up or activation appears here as it happens.', trendNoArchive: 'The prototype keeps no history, so no weekly trend is shown.',
    steps: ['Issue detected', 'Line context gathered', 'Eligibility checked', 'Recommendation prepared', 'Approval requested', 'Executed with consent', 'Outcome verified'],
    noMoney: 'No payment needed: guidance or hand-off', toHuman: 'Handed to staff with a summary', guided: 'Visitor guided in their language',
    topupBtn: 'Top up 30 SAR on behalf of the host', topupConfirm: 'Confirm top-up (simulation)', cancel: 'Cancel',
    topupOk: 'Done: the simulated operator added 30 SAR. Status updates in a few seconds.', topup403: 'Not possible: the visitor has not agreed to share.', topup409: 'Not possible: the line is not active or is suspended.', topupErr: 'Top-up failed. Nothing was charged.',
    caseAria: (r: string) => `Case ${r}`, close: 'Close',
    tabs: { overview: 'Overview', activity: 'Agent Activity', details: 'Details' },
    reco: 'HAYYAK Agent Recommendation', recoWait: 'The agent is checking the line and will prepare the next step in seconds.',
    askVisitor: 'Request to visitor', askValue: `${OFFER_SAR} SAR · with their consent`, flow: 'Agent Workflow', now: 'now',
    gateAwait: `A ${OFFER_SAR} SAR request was sent to the visitor in their language. Nothing runs before their “yes”.`, gate: 'Money only moves with the visitor’s or an authorised host’s approval.', resolved: 'Case resolved',
    noLog: 'No activity yet. The agent opens the case when it runs.',
    d: { line: 'Line number', op: 'Operator', camp: 'Campaign and group', campName: 'Al-Noor Campaign', upd: 'Last update', why: 'Reason', data: 'Data', dataV: 'Simulated operator · no real payment' },
    morning: 'Good morning', evening: 'Good evening', helloSub: 'Here is what HAYYAK is handling for Al-Noor Campaign now · simulated operator data',
    autoOn: 'Autopilot on', autoOff: 'Autopilot off', kpis: 'Key figures',
    kLines: 'Visitor lines', kConsent: (n: number) => `${n} agreed to share`, kOpen: 'Open cases', kHuman: (n: number) => `${n} with staff`, kAgentFirst: 'The agent handles them first',
    kAwait: 'Awaiting approval', kAwaitSub: 'Top-up requests with visitors', kResolved: 'Resolved this session', kMedian: (m: string) => `Median ${m} min`, kMeasured: 'Measured from case opening',
    cases: 'Priority Cases', filterAria: 'Filter cases', filters: { all: 'All', approval: 'Awaiting approval', progress: 'In progress', resolved: 'Resolved' },
    search: 'Search by visitor name or case ID', searchAria: 'Search cases',
    th: ['Case ID', 'Issue', 'Visitor / Campaign', 'Provider', 'Status', 'Last update'], open: 'Open', none: 'No cases in this view.',
  },
}
export type OcText = typeof T.ar
export const ocText = (l: OpsLang): OcText => T[l]

const WHY_EN: Record<Kind, string> = {
  low_balance: 'Balance is low or empty; data and calls will stop soon.',
  not_activated: 'The SIM is not activated: registration with the operator is not complete.',
  suspended: 'The line is suspended by the operator. Lifting it is the operator’s decision alone.',
  phone_off: 'The phone has not been seen on the network for a long time.',
  active: 'The line is working.',
}
const NEXT_EN: Record<Kind, string> = {
  low_balance: `The agent sends the visitor a ${OFFER_SAR} SAR top-up request in their language; it runs only with their yes.`,
  not_activated: 'The agent guides the visitor to finish registration with the operator (store or operator app). HAYYAK does not collect this data.',
  suspended: 'The agent hands the case to customer service with a summary; the visitor stays in touch through HAYYAK.',
  phone_off: 'The agent alerts the host organisation or guardian to check on the visitor directly.',
  active: 'The agent keeps watching.',
}
export const whyEn = (k: Kind) => WHY_EN[k]
export function nextEn(k: Kind, next: string) {
  if (next.startsWith('لم يرد الزائر')) return 'The visitor did not answer two requests. The host organisation should contact them.'
  return NEXT_EN[k]
}
const LABEL_EN: Record<string, string> = { 'حالة الخط': 'Line status', 'الرصيد': 'Balance', 'آخر تحديث': 'Last update' }
export const labelEn = (l: string) => LABEL_EN[l] ?? l
const RESOLVED_EN: Record<string, string> = { 'بعد موافقة الزائر على الشحن': 'After the visitor approved the top-up', 'فُعّلت الشريحة': 'SIM activated', 'عاد الخط للعمل': 'Line working again' }
export const resolvedEn = (s?: string) => (s ? RESOLVED_EN[s] ?? s : 'Case resolved')

/** English for the autopilot's known case notes; null when a note has no known pattern. */
export function logEn(text: string, kind: Kind): string | null {
  let m
  if ((m = text.match(/^أرسل طلب موافقة على شحن (\d+) ريالاً \(([^)]+)\)/))) return `Sent a ${m[1]} SAR top-up approval request (${m[2]}). Nothing runs without the visitor’s yes.`
  if (text.startsWith('تعذّر إرسال الطلب')) return 'Could not send the request. The agent will retry.'
  if ((m = text.match(/^طلب شحن قائم \(([^)]+)\)/))) return `Top-up request ${m[1]} is waiting for the visitor.`
  if (text.startsWith('رفض الزائر')) return 'The visitor declined. The agent will not ask again on its own; the decision is theirs.'
  if ((m = text.match(/^وافق الزائر؛ نفّذ المشغّل الشحن \((\d+)/))) return `The visitor agreed; the operator completed the top-up (${m[1]} SAR).`
  if (text.startsWith('انتهت مهلة')) return 'The second request timed out with no answer; escalated to the host organisation.'
  if ((m = text.match(/^تذكرة خدمة العملاء (\S+)/))) return `Customer service ticket ${m[1]} is open for this line.`
  if (text.startsWith('حُوّلت لموظف')) return 'Handed to staff: lifting a suspension is outside the agent’s authority.'
  if (text.startsWith('رصد الوكيل الحالة')) return `The agent detected the issue: ${WHY_EN[kind]}`
  if (text.startsWith('الخطوة عند الزائر')) return 'Next step is the visitor’s: finish registration with the operator. HAYYAK explains it in their language.'
  if ((m = text.match(/^حُلّت الحالة: (.+)\.$/))) return `Case resolved: ${resolvedEn(m[1])}.`
  return null
}
