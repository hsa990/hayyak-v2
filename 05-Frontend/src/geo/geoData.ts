// HAYYAK Geo Intelligence: what goes on the map, and where each number comes from.
//
// Three kinds of data, kept apart on purpose:
//  1. REAL GEOGRAPHY: public coordinates of real places (holy sites, airports, cities).
//  2. DEMO CAMPAIGN CONFIG: where Al-Noor's facilities sit and which line belongs to which bus group,
//     and which operator's SIM batch each group received. The backend has no facility, group or operator field
//     yet (TODO: replace when Obai ships facility_id / operator on lines). Labeled "demo" everywhere on screen.
//  3. LIVE OPERATIONAL DATA: line status, consent, alerts, tickets and events from the backend, per session.
//
// The map never shows where a visitor is. A line is drawn at the facility its group is ASSIGNED to.
import type { Alert, DemoEvent, HostLine } from '../shared/types'

export type LngLat = [number, number]

// ---------- 1. Real geography ----------
export interface RealPlace {
  id: string
  kind: 'holy' | 'airport' | 'city'
  en: string
  ar: string
  at: LngLat
}

// Public coordinates (WGS84). Holy sites and airports at their commonly published reference points.
export const REAL_PLACES: RealPlace[] = [
  { id: 'haram', kind: 'holy', en: 'Masjid al-Haram', ar: 'المسجد الحرام', at: [39.8262, 21.4225] },
  { id: 'nabawi', kind: 'holy', en: "Al-Masjid an-Nabawi", ar: 'المسجد النبوي', at: [39.6111, 24.4672] },
  { id: 'mina', kind: 'holy', en: 'Mina', ar: 'منى', at: [39.8933, 21.4133] },
  { id: 'muzdalifah', kind: 'holy', en: 'Muzdalifah', ar: 'مزدلفة', at: [39.9333, 21.3833] },
  { id: 'arafat', kind: 'holy', en: 'Mount Arafat', ar: 'جبل عرفات', at: [39.9841, 21.3549] },
  { id: 'jed', kind: 'airport', en: 'King Abdulaziz Intl Airport (JED)', ar: 'مطار الملك عبدالعزيز الدولي', at: [39.1567, 21.6797] },
  { id: 'med', kind: 'airport', en: 'Prince Mohammad bin Abdulaziz Airport (MED)', ar: 'مطار الأمير محمد بن عبدالعزيز', at: [39.705, 24.5536] },
  { id: 'jeddah', kind: 'city', en: 'Jeddah', ar: 'جدة', at: [39.1728, 21.5433] },
]

// ---------- 2. Demo campaign config ----------
export type ProviderId = 'stc' | 'mobily' | 'zain' | 'virgin' | 'lebara' | 'salam'
// Names only: no logos are bundled (none are approved in 08-Brand/final). No partnership is implied.
export const PROVIDERS: { id: ProviderId; name: string; ar: string }[] = [
  { id: 'stc', name: 'stc', ar: 'stc' },
  { id: 'mobily', name: 'Mobily', ar: 'موبايلي' },
  { id: 'zain', name: 'Zain', ar: 'زين' },
  { id: 'virgin', name: 'Virgin Mobile', ar: 'فيرجن موبايل' },
  { id: 'lebara', name: 'Lebara', ar: 'ليبارا' },
  { id: 'salam', name: 'Salam Mobile', ar: 'سلام موبايل' },
]

export interface Facility {
  id: string
  kind: 'hotel' | 'arrival' | 'office'
  ar: string
  en: string
  area_ar: string
  city: 'makkah' | 'madinah' | 'jeddah'
  at: LngLat
}

// Demo facilities placed inside real districts. They are NOT real buildings.
export const FACILITIES: Facility[] = [
  { id: 'f-ajyad', kind: 'hotel', ar: 'سكن الحملة · أجياد', en: 'Campaign hotel · Ajyad', area_ar: 'أجياد، مكة المكرمة', city: 'makkah', at: [39.8271, 21.4168] },
  { id: 'f-aziziyah', kind: 'hotel', ar: 'سكن الحملة · العزيزية', en: 'Campaign housing · Al-Aziziyah', area_ar: 'العزيزية، مكة المكرمة', city: 'makkah', at: [39.8605, 21.4035] },
  { id: 'f-madinah', kind: 'hotel', ar: 'سكن الحملة · المنطقة المركزية', en: 'Campaign hotel · Central Madinah', area_ar: 'المنطقة المركزية، المدينة المنورة', city: 'madinah', at: [39.6079, 24.4706] },
  { id: 'f-jed', kind: 'arrival', ar: 'مكتب الاستقبال · مطار جدة', en: 'Arrival desk · JED', area_ar: 'صالة الوصول، مطار جدة', city: 'jeddah', at: [39.1585, 21.6772] },
]

export interface Group {
  id: string
  ar: string
  en: string
  facility: string
  provider: ProviderId // which operator's SIM batch the campaign ordered for this group (demo config)
  from: number // first seed line number (L001 = 1), inclusive
  to: number
}

// Line ranges follow the seed: L001 (Siti, landed in Jeddah) and L003 (pre-arrival) are at the arrival desk.
export const GROUPS: Group[] = [
  { id: 'g-arrivals', ar: 'دفعة الوصول اليوم', en: 'Arriving today', facility: 'f-jed', provider: 'mobily', from: 1, to: 12 },
  { id: 'g-bus1', ar: 'الحافلة 1', en: 'Bus 1', facility: 'f-ajyad', provider: 'stc', from: 13, to: 62 },
  { id: 'g-bus2', ar: 'الحافلة 2', en: 'Bus 2', facility: 'f-ajyad', provider: 'zain', from: 63, to: 110 },
  { id: 'g-bus3', ar: 'الحافلة 3', en: 'Bus 3', facility: 'f-aziziyah', provider: 'virgin', from: 111, to: 150 },
  { id: 'g-bus4', ar: 'الحافلة 4', en: 'Bus 4', facility: 'f-madinah', provider: 'stc', from: 151, to: 200 },
]

export interface AssistPoint {
  id: string
  ar: string
  en: string
  provider: ProviderId | null
  at: LngLat
}

// Demo assistance points: where a visitor would go for registration help. Not verified store locations.
export const ASSIST_POINTS: AssistPoint[] = [
  { id: 'a-jed', ar: 'نقطة مساعدة · صالة الوصول', en: 'Assistance point · arrivals hall', provider: null, at: [39.1552, 21.6812] },
  { id: 'a-ajyad', ar: 'نقطة مساعدة · أجياد', en: 'Assistance point · Ajyad', provider: null, at: [39.8243, 21.4183] },
  { id: 'a-madinah', ar: 'نقطة مساعدة · المنطقة المركزية', en: 'Assistance point · Central Madinah', provider: null, at: [39.6122, 24.4695] },
]

// ---------- camera presets ----------
export interface Preset { id: string; ar: string; en: string; center?: LngLat; zoom?: number; pitch?: number; bearing?: number; bounds?: [LngLat, LngLat] }
export const PRESETS: Preset[] = [
  { id: 'ksa', ar: 'السعودية', en: 'Saudi Arabia', center: [44.6, 23.9], zoom: 4.3, pitch: 0, bearing: 0 },
  { id: 'west', ar: 'المنطقة الغربية', en: 'Western Region', center: [39.6, 22.9], zoom: 6.3, pitch: 20, bearing: 0 },
  { id: 'jeddah', ar: 'جدة', en: 'Jeddah', center: [39.17, 21.6], zoom: 10.6, pitch: 30, bearing: 0 },
  { id: 'makkah', ar: 'مكة المكرمة', en: 'Makkah', center: [39.836, 21.414], zoom: 13.2, pitch: 55, bearing: -20 },
  { id: 'madinah', ar: 'المدينة المنورة', en: 'Madinah', center: [39.6095, 24.469], zoom: 14.2, pitch: 50, bearing: 15 },
  { id: 'holy', ar: 'المشاعر', en: 'Holy Sites', bounds: [[39.815, 21.345], [39.995, 21.43]], pitch: 45, bearing: -30 },
  { id: 'campaign', ar: 'الحملة الحالية', en: 'Current campaign' },
]

// ---------- 3. Live data → map model ----------
export interface Ticket { id?: string; msisdn?: string; at?: string; state?: string; summary_ar?: string; [k: string]: unknown }

export type Kind = 'ok' | 'activation' | 'low' | 'suspended' | 'hidden'
export const KIND_AR: Record<Kind, string> = { ok: 'يعمل', activation: 'بانتظار التفعيل', low: 'رصيد منخفض', suspended: 'موقوف', hidden: 'دون موافقة (الحالة مخفية)' }

export const lineNo = (l: HostLine) => Number(String(l.id).replace(/\D/g, '')) || 0
export const groupOf = (l: HostLine) => GROUPS.find((g) => lineNo(l) >= g.from && lineNo(l) <= g.to) ?? null

export function kindOf(l: HostLine): Kind {
  if (l.status === 'no_consent' || !l.consent) return 'hidden'
  if (l.status === 'not_activated') return 'activation'
  if (l.status === 'low_balance') return 'low'
  if (l.status === 'suspended') return 'suspended'
  return 'ok'
}

export interface Stats {
  total: number
  ok: number
  activation: number
  low: number
  suspended: number
  hidden: number
  attention: number // activation + low + suspended
  tickets: number
  resolved: number // top-ups and activations recorded in the last 30 minutes
  providers: Partial<Record<ProviderId, number>>
}

const emptyStats = (): Stats => ({ total: 0, ok: 0, activation: 0, low: 0, suspended: 0, hidden: 0, attention: 0, tickets: 0, resolved: 0, providers: {} })

export interface Filters { provider: ProviderId | 'all'; kind: 'all' | 'attention' | Exclude<Kind, 'ok' | 'hidden'> }

export interface Model {
  lines: HostLine[]
  byGroup: Map<string, Stats>
  byFacility: Map<string, Stats>
  linesByGroup: Map<string, HostLine[]>
  alerts: Alert[]
  tickets: Ticket[]
  events: DemoEvent[]
  all: Stats
}

export function buildModel(lines: HostLine[], alerts: Alert[], tickets: Ticket[], events: DemoEvent[], f: Filters): Model {
  const byGroup = new Map<string, Stats>(GROUPS.map((g) => [g.id, emptyStats()]))
  const byFacility = new Map<string, Stats>(FACILITIES.map((x) => [x.id, emptyStats()]))
  const linesByGroup = new Map<string, HostLine[]>(GROUPS.map((g) => [g.id, []]))
  const all = emptyStats()
  const groupByMsisdn = new Map<string, Group>()
  for (const l of lines) {
    const g = groupOf(l)
    if (!g) continue
    groupByMsisdn.set(l.msisdn, g)
    if (f.provider !== 'all' && g.provider !== f.provider) continue
    linesByGroup.get(g.id)!.push(l)
    const k = kindOf(l)
    for (const s of [byGroup.get(g.id)!, byFacility.get(g.facility)!, all]) {
      s.total++
      s[k]++
      if (k === 'activation' || k === 'low' || k === 'suspended') s.attention++
      s.providers[g.provider] = (s.providers[g.provider] ?? 0) + 1
    }
  }
  const recent = Date.now() - 30 * 60_000
  const bump = (msisdn: string | undefined, key: 'tickets' | 'resolved') => {
    const g = msisdn ? groupByMsisdn.get(msisdn) : undefined
    if (!g || (f.provider !== 'all' && g.provider !== f.provider)) return
    byGroup.get(g.id)![key]++; byFacility.get(g.facility)![key]++; all[key]++
  }
  for (const t of tickets) if (t.state !== 'closed') bump(t.msisdn, 'tickets')
  for (const e of events) if ((e.type === 'topup' || e.type === 'activate') && Date.parse(e.at) > recent) bump(e.msisdn, 'resolved')
  return { lines, byGroup, byFacility, linesByGroup, alerts, tickets, events, all }
}

/** How many lines of a facility match the current issue filter (drives marker emphasis and the density layer). */
export function matchCount(s: Stats, kind: Filters['kind']): number {
  if (kind === 'all' || kind === 'attention') return s.attention
  return s[kind]
}

export const facilityGroups = (fid: string) => GROUPS.filter((g) => g.facility === fid)
export const providerName = (id: ProviderId) => PROVIDERS.find((p) => p.id === id)!.name
export const facilityById = (id: string) => FACILITIES.find((f) => f.id === id)

/** A circle polygon (for "assigned area" fills). Radius in metres. */
export function circle(center: LngLat, radius: number, steps = 48): LngLat[] {
  const [lng, lat] = center
  const out: LngLat[] = []
  const dLat = radius / 111_320
  const dLng = radius / (111_320 * Math.cos((lat * Math.PI) / 180))
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2
    out.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)])
  }
  return out
}
