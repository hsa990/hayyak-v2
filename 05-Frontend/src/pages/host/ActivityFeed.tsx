// Live feed of what changed and who fixed it: Hayyak's AI, the supervisor, or the operator.
// Reads GET /demo/events (the audit log in API_CONTRACTS.md §4).
import { api } from '../../shared/api'
import { usePolling } from '../../shared/usePolling'
import { Icon } from '../../ui/Icon'
import type { DemoEvent } from '../../shared/types'
import { ago } from './format'

const ACTOR: Record<DemoEvent['source'], { label: string; icon: string; tone: string }> = {
  agent: { label: 'حيّاك (ذكاء اصطناعي)', icon: 'bot', tone: 'gold' },
  host: { label: 'المشرف', icon: 'user', tone: 'green' },
  operator: { label: 'المشغّل', icon: 'tower', tone: 'ink' },
  demo: { label: 'الشبكة', icon: 'tower', tone: 'muted' },
}

function describe(e: DemoEvent, raw: string): string {
  const name = `\u2068${raw}\u2069`   // isolate Latin names so "R." keeps its period at the end in Arabic text
  const added = Math.round((e.after?.balance_sar ?? 0) - (e.before?.balance_sar ?? 0))
  switch (e.type) {
    case 'topup':
      return e.source === 'agent'
        ? `شحن ${added} ريال لـ ${name} بعد موافقته في المحادثة`
        : `شحن ${added} ريال لـ ${name}`
    case 'activate':
      return `اكتمل تسجيل ${name}، الخط يعمل الآن`
    case 'balance_zero':
      return `نفد رصيد ${name}`
    case 'suspend':
      return `أُوقف خط ${name}`
    default:
      return `${e.type} · ${name}`
  }
}

export function ActivityFeed({ names }: { names: Map<string, string> }) {
  const { data } = usePolling(() => api.getDemoEvents())
  const events = data ?? []
  const autoResolved = events.filter((e) => e.source === 'agent').length

  return (
    <div className="feed">
      <div className="feed-head">
        <h3>آخر الأحداث</h3>
        <span className="feed-auto" title="مشاكل حلّها حيّاك دون تدخل بشري">
          <Icon name="sparkle" size={14} /> حُلّت تلقائياً: {autoResolved}
        </span>
      </div>
      {events.length === 0 && <p className="feed-empty">ستظهر هنا كل عملية شحن وتفعيل لحظة حدوثها</p>}
      <ol>
        {events.slice(0, 8).map((e, i) => {
          const a = ACTOR[e.source] ?? ACTOR.demo
          return (
            <li key={`${e.at}-${e.msisdn}-${i}`} className={i === 0 ? 'feed-new' : undefined}>
              <span className={`feed-icon tone-${a.tone}`}><Icon name={a.icon} size={16} /></span>
              <div className="feed-body">
                <span className="feed-text">{describe(e, names.get(e.msisdn) ?? e.msisdn)}</span>
                <span className="feed-meta">{a.label} · {ago(e.at)}</span>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
