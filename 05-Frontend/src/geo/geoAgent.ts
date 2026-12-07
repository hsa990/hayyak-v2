// HAYYAK Geo Intelligence assistant: turns a manager's question into STRUCTURED map commands.
//
// It is a rules-based planner that runs in the page (no LLM, works offline). It can only emit the commands
// below, every command is validated against the allowlists in geoData.ts, and it never moves money: a top-up
// stays a separate two-step confirmation in the detail panel, checked by the server (consent, line state).
// Every number in an answer is computed from backend records fetched for that question.
import { FACILITIES, GROUPS, PRESETS, PROVIDERS, REAL_PLACES, facilityById, matchCount, providerName, KIND_AR,
  type Filters, type Model, type ProviderId } from './geoData'

export type LayerId = 'areas' | 'facilities' | 'density' | 'assist' | 'landmarks' | 'resolved'

export type GeoCommand =
  | { type: 'focus_location'; target: string }
  | { type: 'fit_campaign_bounds' }
  | { type: 'set_provider_filter'; provider: Filters['provider'] }
  | { type: 'set_connectivity_filter'; kind: Filters['kind'] }
  | { type: 'toggle_operational_layer'; layer: LayerId; on: boolean }
  | { type: 'highlight_facilities'; ids: string[] }
  | { type: 'open_location_details'; facility: string }
  | { type: 'clear_highlight' }

const LAYERS: LayerId[] = ['areas', 'facilities', 'density', 'assist', 'landmarks', 'resolved']
const KINDS: Filters['kind'][] = ['all', 'attention', 'activation', 'low', 'suspended']
const TARGETS = new Set([...PRESETS.map((p) => p.id), ...FACILITIES.map((f) => f.id), ...REAL_PLACES.map((p) => p.id)])

/** Rejects anything outside the allowlists. The map executes only commands that pass. */
export function validate(c: GeoCommand): boolean {
  switch (c.type) {
    case 'focus_location': return TARGETS.has(c.target)
    case 'fit_campaign_bounds': case 'clear_highlight': return true
    case 'set_provider_filter': return c.provider === 'all' || PROVIDERS.some((p) => p.id === c.provider)
    case 'set_connectivity_filter': return KINDS.includes(c.kind)
    case 'toggle_operational_layer': return LAYERS.includes(c.layer) && typeof c.on === 'boolean'
    case 'highlight_facilities': return Array.isArray(c.ids) && c.ids.length <= FACILITIES.length && c.ids.every((id) => !!facilityById(id))
    case 'open_location_details': return !!facilityById(c.facility)
    default: return false
  }
}

export const describe = (c: GeoCommand): string => {
  switch (c.type) {
    case 'focus_location': return `focus_location(${c.target})`
    case 'fit_campaign_bounds': return 'fit_campaign_bounds()'
    case 'set_provider_filter': return `set_provider_filter(${c.provider})`
    case 'set_connectivity_filter': return `set_connectivity_filter(${c.kind})`
    case 'toggle_operational_layer': return `toggle_operational_layer(${c.layer}, ${c.on ? 'on' : 'off'})`
    case 'highlight_facilities': return `highlight_facilities(${c.ids.length})`
    case 'open_location_details': return `open_location_details(${c.facility})`
    case 'clear_highlight': return 'clear_highlight()'
  }
}

// ---------- understanding the question (Arabic and English) ----------
type City = 'makkah' | 'madinah' | 'jeddah' | 'holy'
const CITY_WORDS: [City, RegExp][] = [
  ['makkah', /makk?ah|mecca|مكة|مكه/i],
  ['madinah', /madin|medina|المدينة|المدينه/i],
  ['jeddah', /jedd?ah|jidd|جدة|جده|airport|مطار/i],
  ['holy', /holy sites|mina|arafat|muzdalif|المشاعر|منى|عرفات|مزدلفة/i],
]
const PROVIDER_WORDS: [ProviderId, RegExp][] = [
  ['stc', /\bstc\b|اس تي سي/i], ['mobily', /mobily|موبايلي/i], ['zain', /zain|زين/i],
  ['virgin', /virgin|فيرجن/i], ['lebara', /lebara|ليبارا/i], ['salam', /salam|سلام موبايل/i],
]
const KIND_WORDS: [Filters['kind'], RegExp][] = [
  ['activation', /activat|registr|تفعيل|مفعل|التسجيل/i],
  ['low', /low|data|exhaust|balance|top.?up|رصيد|بيانات|نفاد|نفد|شحن/i],
  ['suspended', /suspend|blocked|موقوف|إيقاف الخط|ايقاف الخط/i],
  ['attention', /assist|help|attention|urgent|issue|problem|unresolved|exception|مساعدة|عاجل|تحتاج|مشاكل|مشكلة|استثناء/i],
]

export type Intent = 'filter' | 'prioritize' | 'compare' | 'assist_points' | 'explain' | 'approvals' | 'reset' | 'overview' | 'unknown'

export interface Plan {
  intent: Intent
  cities: City[]
  provider: ProviderId | null
  kind: Filters['kind'] | null
}

export function understand(text: string): Plan {
  const t = text.trim()
  const cities = CITY_WORDS.filter(([, re]) => re.test(t)).map(([c]) => c)
  const provider = PROVIDER_WORDS.find(([, re]) => re.test(t))?.[0] ?? null
  const kind = KIND_WORDS.find(([, re]) => re.test(t))?.[0] ?? null
  let intent: Intent = 'unknown'
  if (/reset|clear|show all|كل شيء|إعادة|اعادة|امسح/i.test(t)) intent = 'reset'
  else if (/compar|vs\.?|versus|قارن|مقارنة/i.test(t)) intent = 'compare'
  else if (/priorit|most|which group|first|أولوية|اولوية|الأكثر|الاكثر|أي مجموعة|اي مجموعة|أي حافلة/i.test(t)) intent = 'prioritize'
  else if (/assistance point|help point|store|نقاط المساعدة|نقطة مساعدة|فرع|متجر/i.test(t)) intent = 'assist_points'
  else if (/why|explain|لماذا|ليش|اشرح/i.test(t)) intent = 'explain'
  else if (/approv|consent|guardian|موافق|المرافق/i.test(t)) intent = 'approvals'
  else if (kind || provider || cities.length) intent = 'filter'
  else if (/overview|summary|status|ملخص|الوضع|نظرة/i.test(t)) intent = 'overview'
  return { intent, cities, provider, kind }
}

const CITY_AR: Record<City, string> = { makkah: 'مكة المكرمة', madinah: 'المدينة المنورة', jeddah: 'جدة', holy: 'المشاعر' }
const CITY_PRESET: Record<City, string> = { makkah: 'makkah', madinah: 'madinah', jeddah: 'jeddah', holy: 'holy' }

const facilitiesIn = (c: City) => FACILITIES.filter((f) => (c === 'holy' ? false : f.city === c))

export interface Answer { text: string; commands: GeoCommand[] }

/** Build the answer and the map commands from the freshly fetched model. Pure: no side effects. */
export function respond(p: Plan, m: Model, selected: string | null): Answer {
  const kind: Filters['kind'] = p.kind ?? 'attention'
  const scope = p.cities.length ? p.cities.flatMap(facilitiesIn) : FACILITIES
  const cmds: GeoCommand[] = []
  const prov = p.provider ? ` لشريحة ${providerName(p.provider)}` : ''

  if (p.intent === 'reset') {
    return { text: 'أعدت كل المرشحات وأظهرت الحملة كاملة.', commands: [
      { type: 'set_provider_filter', provider: 'all' }, { type: 'set_connectivity_filter', kind: 'all' },
      { type: 'clear_highlight' }, { type: 'fit_campaign_bounds' }] }
  }

  if (p.intent === 'compare') {
    const [a, b] = p.cities.length >= 2 ? p.cities : ['makkah', 'madinah'] as City[]
    const sum = (c: City) => facilitiesIn(c).reduce((acc, f) => {
      const s = m.byFacility.get(f.id)!
      return { total: acc.total + s.total, att: acc.att + s.attention, hidden: acc.hidden + s.hidden }
    }, { total: 0, att: 0, hidden: 0 })
    const A = sum(a), B = sum(b)
    const pct = (x: { total: number; att: number; hidden: number }) => x.total - x.hidden ? Math.round((100 * x.att) / (x.total - x.hidden)) : 0
    cmds.push({ type: 'highlight_facilities', ids: [...facilitiesIn(a), ...facilitiesIn(b)].map((f) => f.id) },
      { type: 'set_connectivity_filter', kind: 'attention' }, { type: 'fit_campaign_bounds' })
    return { commands: cmds, text:
      `${CITY_AR[a]}: ${A.total} خطاً مخصصاً، ${A.att} يحتاج مساعدة (${pct(A)}٪ من الخطوط الظاهرة)، ${A.hidden} دون موافقة.\n` +
      `${CITY_AR[b]}: ${B.total} خطاً مخصصاً، ${B.att} يحتاج مساعدة (${pct(B)}٪)، ${B.hidden} دون موافقة.\n` +
      'المقارنة لحالة الخطوط المسجلة فقط، وليست قياساً لجودة الشبكة في المدينتين.' }
  }

  if (p.intent === 'prioritize') {
    const ranked = GROUPS.filter((g) => scope.some((f) => f.id === g.facility))
      .map((g) => ({ g, s: m.byGroup.get(g.id)! })).filter((x) => matchCount(x.s, kind) > 0)
      .sort((x, y) => (y.s.suspended * 3 + y.s.activation * 2 + y.s.low + y.s.tickets * 2) - (x.s.suspended * 3 + x.s.activation * 2 + x.s.low + x.s.tickets * 2))
    if (!ranked.length) return { text: `لا توجد مجموعة تحتاج مساعدة${prov} الآن حسب سجلات الخطوط.`, commands: [{ type: 'clear_highlight' }] }
    const top = ranked[0]
    const f = facilityById(top.g.facility)!
    cmds.push({ type: 'set_connectivity_filter', kind }, { type: 'highlight_facilities', ids: [f.id] },
      { type: 'focus_location', target: f.id }, { type: 'open_location_details', facility: f.id })
    const s = top.s
    return { commands: cmds, text:
      `الأولوية: ${top.g.ar} (${f.ar}) — ${s.attention} خطوط تحتاج مساعدة: ${s.suspended} موقوف، ${s.activation} بانتظار التفعيل، ${s.low} رصيد منخفض، و${s.tickets} حالة دعم مفتوحة.\n` +
      'الترتيب: الخط الموقوف أولاً لأنه يحتاج موظفاً، ثم التفعيل، ثم الرصيد. فتحت تفاصيل المنشأة لتراجع الحالات.' }
  }

  if (p.intent === 'assist_points') {
    const target = p.cities[0] ? CITY_PRESET[p.cities[0]] : 'makkah'
    return { text: 'أظهرت نقاط المساعدة التجريبية. هي مواقع للعرض وليست متاجر موثّقة للمشغّلين.',
      commands: [{ type: 'toggle_operational_layer', layer: 'assist', on: true }, { type: 'focus_location', target }] }
  }

  if (p.intent === 'approvals') {
    const hidden = m.all.hidden
    return { commands: [{ type: 'set_connectivity_filter', kind: 'all' }, { type: 'fit_campaign_bounds' }], text:
      `الخادم لا يوفّر بعد قائمة بالموافقات المعلّقة لكل الخطوط، لذلك لا أعرضها على الخريطة. ما أعرفه: ${hidden} خطاً لم يوافق أصحابها على مشاركة الحالة، فتظهر للحملة دون رصيد أو حالة.` }
  }

  if (p.intent === 'explain') {
    const fid = selected ?? scope[0]?.id
    const f = fid ? facilityById(fid) : undefined
    if (!f) return { text: 'اختر منشأة على الخريطة أولاً.', commands: [] }
    const s = m.byFacility.get(f.id)!
    const parts = [s.activation && `${s.activation} بانتظار التفعيل (التسجيل لدى المشغّل لم يكتمل)`, s.low && `${s.low} رصيد منخفض`,
      s.suspended && `${s.suspended} موقوف من نظام المشغّل`, s.tickets && `${s.tickets} حالة دعم مفتوحة`].filter(Boolean)
    return { commands: [{ type: 'highlight_facilities', ids: [f.id] }, { type: 'open_location_details', facility: f.id }], text:
      parts.length ? `${f.ar} تحتاج انتباهاً لأن لديها ${parts.join('، ')}. هذه حالات حسابات خطوط، ولا تدل على انقطاع الشبكة في المكان؛ السبب الفني لكل خط يظهر في حالته.`
        : `${f.ar} لا تحتاج تدخلاً الآن: كل الخطوط الظاهرة تعمل.` }
  }

  if (p.intent === 'filter') {
    const ids = scope.filter((f) => matchCount(m.byFacility.get(f.id)!, kind) > 0).map((f) => f.id)
    if (p.provider) cmds.push({ type: 'set_provider_filter', provider: p.provider })
    cmds.push({ type: 'set_connectivity_filter', kind })
    cmds.push(ids.length ? { type: 'highlight_facilities', ids } : { type: 'clear_highlight' })
    if (p.cities[0]) cmds.push({ type: 'focus_location', target: CITY_PRESET[p.cities[0]] })
    else if (ids.length === 1) cmds.push({ type: 'focus_location', target: ids[0] })
    else cmds.push({ type: 'fit_campaign_bounds' })
    const n = scope.reduce((a, f) => a + matchCount(m.byFacility.get(f.id)!, kind), 0)
    const where = p.cities.length ? ` في ${p.cities.map((c) => CITY_AR[c]).join(' و')}` : ''
    const label = kind === 'attention' || kind === 'all' ? 'تحتاج مساعدة' : `حالتها «${KIND_AR[kind]}»`
    if (p.cities[0] === 'holy') {
      return { commands: cmds, text: 'لا توجد منشآت للحملة مخصصة في المشاعر حالياً، فلا أعرض خطوطاً هناك. نقلت الكاميرا إلى المشاعر.' }
    }
    return { commands: cmds, text: ids.length
      ? `${n} خطاً${prov} ${label}${where}، في ${ids.length} ${ids.length === 1 ? 'منشأة' : 'منشآت'}: ${ids.map((id) => facilityById(id)!.ar).join('، ')}. ميّزتها على الخريطة.`
      : `لا توجد خطوط${prov} ${label}${where} الآن.` }
  }

  // overview / unknown
  const a = m.all
  return { commands: [{ type: 'clear_highlight' }, { type: 'fit_campaign_bounds' }], text:
    (p.intent === 'unknown' ? 'لم أفهم الطلب بدقة، فهذه نظرة عامة. جرّب: «أظهر المجموعات التي تحتاج مساعدة في مكة» أو «أي مجموعة أولاً؟».\n' : '') +
    `الحملة: ${a.total} خطاً في ${FACILITIES.length} منشآت. ${a.ok} يعمل، ${a.activation} بانتظار التفعيل، ${a.low} رصيد منخفض، ${a.suspended} موقوف، ${a.hidden} دون موافقة، و${a.tickets} حالة دعم مفتوحة.` }
}

export const SUGGESTIONS: { ar: string; en: string }[] = [
  { ar: 'أظهر المجموعات التي تحتاج مساعدة في مكة', en: 'Show groups needing assistance in Makkah' },
  { ar: 'أي مجموعة نبدأ بها؟', en: 'Which group should we prioritize?' },
  { ar: 'حالات التفعيل لشرائح موبايلي في جدة', en: 'Mobily activation cases in Jeddah' },
  { ar: 'قارن بين مكة والمدينة', en: 'Compare Makkah and Madinah' },
  { ar: 'أين نقاط المساعدة؟', en: 'Show nearby assistance points' },
  { ar: 'لماذا تحتاج هذه المنشأة انتباهاً؟', en: 'Why does this location need attention?' },
]
