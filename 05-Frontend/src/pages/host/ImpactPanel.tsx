// What Hayyak is worth to the operator, measured live from this session's events (GET /demo/events),
// next to the pilot targets from the team's project file. Targets are assumptions, labelled as such.
import { api } from '../../shared/api'
import type { DemoEvent } from '../../shared/types'
import { usePolling } from '../../shared/usePolling'
import { Icon } from '../../ui/Icon'
import { usePreArrivalCount } from '../visitor/preArrivalStore'

// Pilot targets: project file (Hayyak-Report), "measurement" and "roadmap" sections.
// The file says these are initial assumptions, adjusted after a baseline with the partner operator.
const TARGETS = [
  { value: '−30%', label: 'اتصالات مُحوَّلة لمركز الخدمة' },
  { value: '< 10 د', label: 'من أول رسالة حتى الحل' },
  { value: '50%', label: 'حل ذاتي دون موظف' },
  { value: '+15', label: 'نقطة تفعيل من أول محاولة' },
  { value: '4.3/5', label: 'رضا الزائر بعد الحل' },
]

// Cost estimate for the pitch: Gartner's 2019 poll of service leaders put a live contact at about USD 8.01
// and a self-service one at about USD 0.10, i.e. roughly SAR 30 vs SAR 0.40 at 3.75. An estimate, labelled so.
const SAR_LIVE = 30
const SAR_SELF = 0.4

const PROBLEMS: DemoEvent['type'][] = ['balance_zero', 'suspend']

/** For each problem, the first fix on the same line after it: how long the guest was stuck */
function fixTimes(events: DemoEvent[]): number[] {
  const asc = [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  const out: number[] = []
  asc.forEach((e, i) => {
    if (!PROBLEMS.includes(e.type)) return
    const fix = asc.slice(i + 1).find((f) => f.msisdn === e.msisdn && (f.type === 'topup' || f.type === 'activate'))
    if (fix) out.push((Date.parse(fix.at) - Date.parse(e.at)) / 1000)
  })
  return out
}

function duration(sec: number): string {
  if (sec < 60) return `${Math.max(1, Math.round(sec))} ث`
  return `${Math.round(sec / 60)} د`
}

export function ImpactPanel() {
  const { data } = usePolling(() => api.getDemoEvents())
  const events = data ?? []
  const fixes = events.filter((e) => e.type === 'topup' || e.type === 'activate')
  // Self-service: fixed by Hayyak's agent, or by the visitor in the Hayyak app (operator call, no staff)
  const byHayyak = fixes.filter((e) => e.source === 'agent' || e.source === 'operator').length
  const byHost = fixes.filter((e) => e.source === 'host').length
  const self = byHayyak + byHost > 0 ? Math.round((100 * byHayyak) / (byHayyak + byHost)) : null
  const times = fixTimes(events)
  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null
  const activations = events.filter((e) => e.type === 'activate').length
  const preArrival = usePreArrivalCount()

  const live = [
    { icon: 'bot', value: String(byHayyak), label: 'حلّها حيّاك دون موظف', sub: 'اتصالات لم تصل لمركز الخدمة' },
    { icon: 'sparkle', value: self === null ? '—' : `${self}%`, label: 'نسبة الحل الذاتي', sub: `حيّاك ${byHayyak} · المشرف ${byHost}` },
    { icon: 'bolt', value: avg === null ? '—' : duration(avg), label: 'متوسط زمن الحل', sub: 'من ظهور المشكلة حتى إصلاحها' },
    { icon: 'sim', value: String(activations), label: 'تفعيلات اكتملت', sub: 'بإرشاد بلغة الزائر' },
    { icon: 'users', value: String(preArrival), label: 'عملاء جُهّزوا قبل الوصول', sub: 'اختاروا الباقة من بلدهم قبل كاونتر المطار' },
  ]
  const saved = byHayyak * (SAR_LIVE - SAR_SELF)

  return (
    <section className="impact" aria-label="أثر حيّاك للمشغّل">
      <div className="impact-head">
        <div>
          <h3>أثر حيّاك للمشغّل</h3>
          <span>مُقاس مباشرة من أحداث هذا العرض</span>
        </div>
        <span className="impact-live"><span className="dot" />مباشر</span>
      </div>
      <div className="impact-live-grid">
        {live.map((k) => (
          <div key={k.label} className="impact-kpi">
            <span className="impact-icon"><Icon name={k.icon} size={16} /></span>
            <span className="impact-value">{k.value}</span>
            <span className="impact-label">{k.label}</span>
            <span className="impact-sub">{k.sub}</span>
          </div>
        ))}
        <div className="impact-kpi impact-saved">
          <span className="impact-icon"><Icon name="wallet" size={16} /></span>
          <span className="impact-value">≈ {saved.toLocaleString('en', { maximumFractionDigits: 1 })} <small>ريال</small></span>
          <span className="impact-label">وفّرها المشغّل تقديرياً</span>
          <span className="impact-sub">{byHayyak} × ({SAR_LIVE} ريال لموظف − {SAR_SELF} للخدمة الذاتية)</span>
        </div>
      </div>
      <p className="impact-src">تقدير التكلفة: استطلاع Gartner لقادة خدمة العملاء 2019 (8.01 دولار للتواصل المباشر مقابل 0.10 للخدمة الذاتية)، محوّلة بسعر 3.75.</p>
      <div className="impact-targets">
        <span className="targets-title">مستهدفات التجربة الميدانية <small>(افتراضات أولية من ملف المشروع، تُعدَّل بعد قياس خط الأساس مع المشغّل)</small></span>
        <ul>
          {TARGETS.map((t) => (
            <li key={t.label}><b dir="ltr">{t.value}</b><span>{t.label}</span></li>
          ))}
        </ul>
      </div>
    </section>
  )
}
