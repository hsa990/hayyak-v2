import type { HostStatus, Language } from './types'

export const STATUS_LABEL_AR: Record<HostStatus, string> = {
  active: 'يعمل',
  low_balance: 'رصيد منخفض',
  not_activated: 'غير مفعّل',
  suspended: 'موقوف',
  no_consent: 'دون موافقة',
}

export const LANGUAGE_LABEL: Record<Language, string> = {
  id: 'Bahasa Indonesia',
  ur: 'اردو',
  en: 'English',
  ar: 'العربية',
}

/** "ID" -> 🇮🇩 */
export function flag(country: string): string {
  return country
    .toUpperCase()
    .replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
}
