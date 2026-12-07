// The presenter's script, one card per beat of 06-Demo/DEMO_SCENARIO.md.
// Numbers come from the contract (PERSONAS); the sample messages match the visitor page's "try" chips
// and the agent's tests (04-Agent/tests), so what the presenter pastes is what was tested.
import { PERSONAS } from '../../shared/types'
import type { DemoEventType, DemoEvent } from '../../shared/types'

export interface DemoStep {
  /** Row(s) of the scenario table this card covers */
  rows: string
  title: string
  /** The persona on screen; none when the beat is about any other guest */
  persona?: { name: string; flag: string; msisdn: string }
  /** The story event the presenter fires; none when the beat is typed or tapped elsewhere */
  event?: { type: DemoEventType; label: string }
  /** What the visitor types, in order (copy buttons) */
  messages: string[]
  /** What the judges should see, so the presenter knows the beat landed */
  expect: string
}

const SITI = { name: 'سيتي رحايو', flag: '🇮🇩', msisdn: PERSONAS.siti }
const ASLAM = { name: 'محمد أسلم', flag: '🇵🇰', msisdn: PERSONAS.aslam }
const BUDI = { name: 'بودي سانتوسو', flag: '🇮🇩', msisdn: PERSONAS.budi }

export const STEPS: DemoStep[] = [
  {
    rows: '1–3',
    title: 'شريحة سيتي لا تعمل',
    persona: SITI,
    messages: ['Kartu SIM saya tidak bisa dipakai'],
    expect: 'رد بالإندونيسية مع ترجمة عربية، وتنبيه "غير مفعّل" في لوحة المستضيف.',
  },
  {
    rows: '4',
    title: 'سيتي أكملت التسجيل',
    persona: SITI,
    event: { type: 'activate', label: 'سيتي: المشغّل أكمل التسجيل' },
    messages: ['Sudah'],
    expect: 'الخط يصير أخضر، وحيّاك يهنّئها بالإندونيسية.',
  },
  {
    rows: '5',
    title: 'رصيد أسلم نفد',
    persona: ASLAM,
    event: { type: 'balance_zero', label: 'أسلم: نفد الرصيد' },
    messages: ['میرا بیلنس ختم ہو گیا ہے', 'جی'],
    expect: 'تنبيه رصيد في اللوحة، وحيّاك يعرض شحن 30 ريال. بعد "جی" يُشحن مرة واحدة فقط.',
  },
  {
    rows: '6',
    title: 'المستضيف يشحن لضيف آخر',
    messages: [],
    expect: 'من لوحة المستضيف: زر "شحن" على أي تنبيه رصيد، والخط يصير أخضر.',
  },
  {
    rows: 'احتياطي',
    title: 'إنترنت بودي لا يعمل، ثم إيقاف الخط',
    persona: BUDI,
    event: { type: 'suspend', label: 'بودي: إيقاف الخط' },
    messages: ['internet tidak jalan'],
    expect: 'قبل الإيقاف: خطوات إعدادات الجوال. بعده: حيّاك يحوّله إلى موظف.',
  },
]

export const EVENT_LABEL: Record<DemoEvent['type'], string> = {
  topup: 'شحن',
  activate: 'تفعيل',
  balance_zero: 'تصفير الرصيد',
  suspend: 'إيقاف',
}

export const SOURCE_LABEL: Record<DemoEvent['source'], string> = {
  agent: 'حيّاك',
  host: 'المستضيف',
  operator: 'المشغّل',
  demo: 'العرض',
}
