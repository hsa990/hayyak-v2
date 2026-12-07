// Visitor phone. The Hayyak app is the main channel when the visitor has internet;
// WhatsApp and SMS (no data) are the fallbacks. All three talk to POST /agent/chat.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { api } from '../../shared/api'
import { LANGUAGE_LABEL, STATUS_LABEL_AR } from '../../shared/labels'
import type { Channel, ChatReply, Diagnosis } from '../../shared/types'
import { usePolling } from '../../shared/usePolling'
import { APP_TEXT, fill } from './appText'
import { SCENES } from './scenes'
import { PERSONA_LIST, type Persona } from './personas'
import CallView from './CallView'
import PreArrival from './PreArrival'
import VisitorApp, { type AppTab } from './VisitorApp'
import './visitor.css'
import ApprovalRequest from '../../agentic/ApprovalRequest'

type Msg = { at: string } & (
  | { from: 'visitor'; text: string }
  | { from: 'hayyak'; reply: ChatReply; proactive?: boolean; id?: string; sentAt?: string }
  | { from: 'error'; text: string }
)

const clock = (d = new Date()) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

// Khalid's agent (#32) adds more kinds than the contract's Diagnosis; unknown ones still show their raw name
const DIAGNOSIS_AR: Record<Diagnosis, string> & Record<string, string> = {
  low_balance_proactive: 'رسالة استباقية: نفد الرصيد',
  billing_handoff: 'تحويل الفوترة لموظف',
  escalated: 'تحويل لموظف',
  human: 'طلب موظف',
  esim_check: 'فحص دعم eSIM',
  esim_supported: 'eSIM مدعومة',
  esim_unsupported: 'eSIM غير مدعومة',
  package_check: 'مراجعة الباقة',
  prearrival_ready: 'جاهز قبل الوصول',
  sharing_stopped: 'أوقف المشاركة',
  stop_sharing: 'إيقاف المشاركة',
  thanks: 'شكر',
  about: 'عن حيّاك',
  general: 'سؤال عام',
  greeting: 'ترحيب',
  registration_pending: 'التسجيل غير مكتمل',
  activated_ok: 'تم التفعيل',
  balance_offer: 'عرض شحن الرصيد',
  balance_ok: 'الرصيد كافٍ',
  topup_done: 'تم الشحن',
  apn: 'إعدادات البيانات',
  suspended: 'الخط موقوف',
  plan: 'اختيار الباقة',
  declined: 'رفض الزائر',
  unknown: 'غير واضح',
}

const ACTION_AR: Record<string, string> = {
  nearest_outlet: 'أقرب منفذ',
  topup: 'شحن',
  handoff: 'تحويل لموظف',
}

/** What the visitor uses: the app, WhatsApp, SMS without data, or a free call to 900 */
type UiChannel = Channel | 'call'

const newSession = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `s-${Date.now()}-${Math.random()}`

export default function VisitorPage() {
  // The guided demo (gateway/Chrome.tsx) can pick who the screen opens on; read once, then forgotten
  const [persona, setPersona] = useState<Persona>(() => {
    try {
      const msisdn = JSON.parse(localStorage.getItem('hayyak.demoVisitor') || 'null')
      return PERSONA_LIST.find((p) => p.msisdn === msisdn) ?? PERSONA_LIST[0]
    } catch { return PERSONA_LIST[0] }
  })
  useEffect(() => { try { localStorage.removeItem('hayyak.demoVisitor') } catch { /* private mode */ } }, [])
  const [channel, setChannel] = useState<UiChannel>('app')
  const [appTab, setAppTab] = useState<AppTab>('home')
  // Before travel the visitor sets everything up in the app at home; after arrival they use the app or WhatsApp
  const [journey, setJourney] = useState<'before' | 'after'>('after')
  const [session, setSession] = useState(newSession)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [draft, setDraft] = useState('')
  const [waiting, setWaiting] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, waiting])

  const switchPersona = (p: Persona) => {
    setPersona(p)
    setSession(newSession()) // switching starts a new session
    setMsgs([])
    setDraft('')
    setAppTab('home')
  }

  const switchJourney = (j: 'before' | 'after') => {
    setJourney(j)
    if (j === 'before') setChannel('app')
    setAppTab('home')
  }

  // The visitor's own line, so the phone shows airport Wi-Fi while the SIM has no service yet
  const { data: lineData } = usePolling(() => api.getLine(persona.msisdn), [persona.msisdn])
  const noService = lineData?.msisdn === persona.msisdn && (lineData.status === 'not_activated' || lineData.status === 'suspended')

  const switchChannel = (c: UiChannel) => {
    setChannel(c)
    setAppTab('home')
    setSession(newSession())
    setMsgs([])
  }

  // Messages Hayyak sends first (top-up offer, welcome on arrival). Shown like chat history.
  const { data: pushed } = usePolling(() => api.getAgentMessages(persona.msisdn), [persona.msisdn])
  useEffect(() => {
    if (!pushed?.length) return
    setMsgs((m) => {
      const seen = new Set(m.map((x) => (x.from === 'hayyak' ? x.id : undefined)))
      const fresh = pushed.filter((p) => !seen.has(p.id))
      if (!fresh.length) return m
      return [
        ...m,
        ...fresh.map((p) => ({ from: 'hayyak' as const, reply: p, proactive: true, id: p.id, sentAt: p.at, at: clock(new Date(p.at)) })),
      ]
    })
  }, [pushed])

  const send = async (text: string) => {
    const message = text.trim()
    if (!message || waiting) return
    setDraft('')
    setMsgs((m) => [...m, { from: 'visitor', text: message, at: clock() }])
    setWaiting(true)
    try {
      // A call needs short spoken answers like SMS. TODO: propose "voice" as a channel in API_CONTRACTS.md (see #8)
      const reply = await api.chat({ session_id: session, msisdn: persona.msisdn, message, channel: channel === 'call' ? 'sms' : channel })
      setMsgs((m) => [...m, { from: 'hayyak', reply, at: clock() }])
    } catch {
      setMsgs((m) => [...m, { from: 'error', text: 'تعذّر الوصول إلى حيّاك. حاول مرة أخرى.', at: clock() }])
    } finally {
      setWaiting(false)
    }
  }

  const lastPushed = [...msgs].reverse().find((m) => m.from === 'hayyak' && m.proactive)
  const pushedForApp =
    lastPushed?.from === 'hayyak' && lastPushed.id && lastPushed.sentAt
      ? { id: lastPushed.id, text: lastPushed.reply.reply, sentAt: lastPushed.sentAt }
      : null

  const sent = msgs.filter((m) => m.from === 'visitor').length
  const last = msgs[msgs.length - 1]
  // After Hayyak offers a top-up on its own, the natural next step is the visitor's "yes"
  const nextSample =
    channel !== 'call' && last?.from === 'hayyak' && last.proactive && last.reply.diagnosis === 'balance_offer'
      ? persona.samples[persona.samples.length - 1]
      : persona.samples[sent]

  const appText = APP_TEXT[persona.lang]
  const thread = (
    <ChatThread
      msgs={msgs}
      waiting={waiting}
      bodyRef={bodyRef}
      hint={
        channel === 'app' ? (
          <div className="chat-hint" dir={appText.dir}>
            <strong>{fill(appText.hello, { name: persona.name.split(' ')[persona.id === 'aslam' ? 1 : 0] })}</strong>
            <span>{appText.chatSub}</span>
          </div>
        ) : (
          <div className="chat-hint">
            <strong>حيّاك يفهم لغتك</strong>
            <span>Bahasa · اردو · English · العربية</span>
            <span className="muted">اكتب بأي لغة، أو جرّب رسالة الزائر بالأسفل</span>
          </div>
        )
      }
      nextSample={nextSample}
      send={send}
      draft={draft}
      setDraft={setDraft}
      placeholder={channel === 'sms' ? 'رسالة نصية…' : channel === 'app' ? appText.placeholder : 'اكتب رسالة…'}
      approval={<ApprovalRequest msisdn={persona.msisdn} lang={persona.lang} compact />}
    />
  )

  const scene = SCENES[persona.id][journey]

  return (
    <section className={`page page-visitor mood-${scene.mood}`}>
      <div className="personas" role="tablist" aria-label="الزائر">
        {PERSONA_LIST.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={p.id === persona.id}
            className={p.id === persona.id ? 'persona persona-active' : 'persona'}
            onClick={() => switchPersona(p)}
          >
            <span aria-hidden>{p.flag}</span> {p.name.split(' ')[p.id === 'aslam' ? 1 : 0]}
          </button>
        ))}
      </div>

      <div className="scene" aria-live="polite">
        <div className="scene-top">
          <span className="scene-place"><span className="scene-pin" aria-hidden />{scene.place}</span>
          <span className="scene-clock" dir="ltr">{scene.clock}</span>
        </div>
        <span className="scene-when">{scene.when}</span>
        <p className="scene-situation">{scene.situation}</p>
      </div>

      <div className="journey channels" role="tablist" aria-label="رحلة الزائر">
        <button role="tab" aria-selected={journey === 'before'} className={journey === 'before' ? 'channel channel-active' : 'channel'} onClick={() => switchJourney('before')}>
          قبل السفر
        </button>
        <button role="tab" aria-selected={journey === 'after'} className={journey === 'after' ? 'channel channel-active' : 'channel'} onClick={() => switchJourney('after')}>
          بعد الوصول
        </button>
      </div>

      {journey === 'after' && (
      <div className="channels" role="tablist" aria-label="القناة">
        <button role="tab" aria-selected={channel === 'app'} className={channel === 'app' ? 'channel channel-active channel-app' : 'channel'} onClick={() => switchChannel('app')}>
          التطبيق
        </button>
        <button role="tab" aria-selected={channel === 'whatsapp'} className={channel === 'whatsapp' ? 'channel channel-active' : 'channel'} onClick={() => switchChannel('whatsapp')}>
          واتساب
        </button>
        <button role="tab" aria-selected={channel === 'sms'} className={channel === 'sms' ? 'channel channel-active channel-sms' : 'channel'} onClick={() => switchChannel('sms')}>
          SMS · بلا إنترنت
        </button>
        <button role="tab" aria-selected={channel === 'call'} className={channel === 'call' ? 'channel channel-active channel-call' : 'channel'} onClick={() => switchChannel('call')}>
          اتصال 900
        </button>
      </div>
      )}

      {journey === 'before' ? (
        <div className="phone phone-app">
          <PreArrival key={persona.id} clock={scene.clock} persona={persona} onLanded={() => switchJourney('after')} />
        </div>
      ) : channel === 'call' ? (
        <div className="phone phone-call">
          <CallView
            key={persona.id}
            clock={scene.clock}
            persona={persona}
            msgs={msgs}
            waiting={waiting}
            nextSample={nextSample}
            send={send}
            noData={channel === 'call'}
            renderReply={(reply, i) => <HayyakBubble key={i} reply={reply} at="" />}
            onReset={() => { setSession(newSession()); setMsgs([]) }}
          />
        </div>
      ) : channel === 'app' ? (
        <div className="phone phone-app">
          <VisitorApp
            key={persona.id}
            clock={scene.clock}
            persona={persona}
            pushed={pushedForApp}
            tab={appTab}
            onTab={setAppTab}
            onAsk={send}
            onOpenSms={() => switchChannel('sms')}
            onOpenCall={() => switchChannel('call')}
            chat={thread}
          />
        </div>
      ) : (
        <div className={channel === 'sms' ? 'phone phone-sms' : 'phone'}>
          <div className="phone-status" dir="ltr">
            <span>{scene.clock}</span>
            <span className="notch" />
            <span>{channel === 'sms' ? '●●○○ No Data ▮' : noService ? '○○○○ Airport Wi‑Fi ▮' : '●●●● 5G ▮'}</span>
          </div>
          {channel === 'sms' ? (
            <div className="sms-head">
              <span className="wa-avatar" aria-hidden>ح</span>
              <strong>Hayyak · 900</strong>
              <span className="sms-sub">رسالة نصية · تعمل دون باقة بيانات · محاكاة</span>
            </div>
          ) : (
            <div className="phone-head">
              <span className="wa-avatar" aria-hidden>ح</span>
              <div className="wa-title">
                <strong>Hayyak · حيّاك</strong>
                <span className="wa-sub">محاكاة واتساب · يرد بلغتك</span>
              </div>
              <span className="wa-persona" dir="ltr">{persona.flag} {persona.msisdn}</span>
            </div>
          )}
          {thread}
        </div>
      )}
    </section>
  )
}

function HayyakBubble({ reply, at, proactive }: { reply: ChatReply; at: string; proactive?: boolean }) {
  const showTranslation = reply.language !== 'ar' && reply.reply_ar
  return (
    <div className={proactive ? 'bubble bubble-hayyak bubble-proactive' : 'bubble bubble-hayyak'}>
      {proactive && <span className="proactive-tag">حيّاك بادر بالرسالة · قبل أن يسأل الزائر</span>}
      <div dir="auto">{reply.reply}</div>
      {showTranslation && <div className="translation" dir="rtl">{reply.reply_ar}</div>}
      {/* The AI's reasoning, so judges see it checked the real line instead of guessing */}
      <span className="meta" dir="ltr">{at}</span>
      <div className="reasoning" dir="rtl">
        <span className="reasoning-label">كيف فكّر حيّاك</span>
        <span className="chip">{LANGUAGE_LABEL[reply.language] ?? reply.language}</span>
        <span className="chip">الخط: {STATUS_LABEL_AR[reply.line.status]}</span>
        <span className="chip">{DIAGNOSIS_AR[reply.diagnosis] ?? reply.diagnosis}</span>
        {reply.actions.map((a, i) => (
          <span key={i} className="chip chip-action">{ACTION_AR[a.type] ?? a.type}</span>
        ))}
        {reply.handoff && <span className="chip chip-action">موظف</span>}
      </div>
    </div>
  )
}

/** The conversation itself, shared by the Hayyak app, WhatsApp and SMS skins */
function ChatThread(p: {
  msgs: Msg[]
  waiting: boolean
  bodyRef: RefObject<HTMLDivElement>
  hint: ReactNode
  nextSample?: string
  send: (text: string) => void
  draft: string
  setDraft: (v: string) => void
  placeholder: string
  approval?: ReactNode
}) {
  return (
    <>
      <div className="phone-body chat" ref={p.bodyRef}>
        <div className="day-chip">اليوم</div>
        {p.msgs.length === 0 && p.hint}
        {p.msgs.map((m, i) =>
          m.from === 'visitor' ? (
            <div key={i} className="bubble bubble-visitor">
              <div dir="auto">{m.text}</div>
              <span className="meta" dir="ltr">{m.at} <span className="ticks">✓✓</span></span>
            </div>
          ) : m.from === 'error' ? (
            <div key={i} className="bubble bubble-error">{m.text}</div>
          ) : (
            <HayyakBubble key={m.id ?? i} reply={m.reply} at={m.at} proactive={m.proactive} />
          ),
        )}
        {p.approval}
        {p.waiting && (
          <div className="bubble bubble-hayyak typing" aria-label="حيّاك يكتب">
            <span /><span /><span />
          </div>
        )}
      </div>

      {p.nextSample && !p.waiting && (
        <button className="try" dir="auto" onClick={() => p.send(p.nextSample!)}>
          جرّب: <span dir="auto">{p.nextSample}</span>
        </button>
      )}

      <form className="composer" onSubmit={(e) => { e.preventDefault(); p.send(p.draft) }}>
        <input
          dir="auto"
          value={p.draft}
          onChange={(e) => p.setDraft(e.target.value)}
          placeholder={p.placeholder}
          aria-label="رسالة"
        />
        <button type="submit" disabled={!p.draft.trim() || p.waiting} aria-label="إرسال">➤</button>
      </form>
    </>
  )
}
