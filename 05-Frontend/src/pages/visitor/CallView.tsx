// Simulated call to 900 (a proposed short number): the visitor talks in their own language, with no mobile data.
// The demo has no speech-to-text: the presenter "speaks" the persona's sample line (or types one),
// and Hayyak's reply is read aloud when the browser has a voice for that language.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { ChatReply } from '../../shared/types'
import { APP_TEXT } from './appText'
import { CALL_TEXT, GREET_AR } from './callText'
import type { Persona } from './personas'
import './call.css'

export type CallMsg =
  | { from: 'visitor'; text: string }
  | { from: 'hayyak'; reply: ChatReply; proactive?: boolean }
  | { from: 'error'; text: string }

type Phase = 'idle' | 'ringing' | 'live' | 'ended'

const ICON: Record<string, string> = {
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M5 11a7 7 0 0 0 14 0M12 18v3',
  micOff: 'M9 9v3a3 3 0 0 0 5.1 2.1M15 9.3V6a3 3 0 0 0-5.7-1.3M5 11a7 7 0 0 0 11.5 5.4M19 11a7 7 0 0 1-.6 2.8M12 18v3M3 3l18 18',
  speaker: 'M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13',
  keypad: 'M6 5h.01M12 5h.01M18 5h.01M6 11h.01M12 11h.01M18 11h.01M6 17h.01M12 17h.01M18 17h.01',
}
const Ico = ({ name, size = 22 }: { name: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={ICON[name]} />
  </svg>
)

const FLOW_AR = ['اتصل', 'تكلّم بلغته', 'فهم حيّاك', 'أكّد بصوته', 'تم']
const DONE = new Set(['topup_done', 'activated_ok', 'apn', 'balance_ok', 'registration_pending', 'suspended'])

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

function speak(text: string, lang: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang))
  if (!voice) return // no voice for this language on this machine: show the caption only
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.lang = voice.lang
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(u)
}

export default function CallView(props: {
  persona: Persona
  msgs: CallMsg[]
  waiting: boolean
  nextSample?: string
  send: (text: string) => void
  renderReply: (reply: ChatReply, i: number) => ReactNode
  onReset: () => void
  noData: boolean
  clock?: string
}) {
  const { persona, msgs, waiting, nextSample, send, renderReply, onReset, noData, clock = '9:41' } = props
  const t = CALL_TEXT[persona.lang]
  const dir = APP_TEXT[persona.lang].dir
  const [phase, setPhase] = useState<Phase>('idle')
  const [secs, setSecs] = useState(0)
  const [muted, setMuted] = useState(false)
  const [speakerOn, setSpeakerOn] = useState(true)
  const [typed, setTyped] = useState('')
  const bodyRef = useRef<HTMLDivElement>(null)
  const spoken = useRef(0)

  const lines = msgs.filter((m) => !(m.from === 'hayyak' && m.proactive))
  const replies = lines.filter((m): m is Extract<CallMsg, { from: 'hayyak' }> => m.from === 'hayyak')
  const last = replies[replies.length - 1]?.reply

  useEffect(() => {
    if (phase !== 'ringing') return
    const id = window.setTimeout(() => setPhase('live'), 1400)
    return () => window.clearTimeout(id)
  }, [phase])

  useEffect(() => {
    if (phase !== 'live') return
    if (speakerOn) speak(t.greet, persona.lang)
    const id = window.setInterval(() => setSecs((s) => s + 1), 1000)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  // Read each new reply aloud
  useEffect(() => {
    if (replies.length > spoken.current && last && speakerOn && phase === 'live') speak(last.reply, last.language)
    spoken.current = replies.length
  }, [replies.length, last, speakerOn, phase])

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' })
  }, [lines.length, waiting])

  useEffect(() => () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel() }, [])

  const end = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setPhase('ended')
    window.setTimeout(() => { setPhase('idle'); setSecs(0); onReset() }, 1600)
  }

  // Figure 8 steps, lit as the call goes
  const spokeCount = lines.filter((m) => m.from === 'visitor').length
  const offered = replies.some((r) => r.reply.diagnosis === 'balance_offer')
  const flow = [
    phase === 'live' || phase === 'ended',
    spokeCount > 0,
    replies.length > 0,
    (offered && spokeCount > 1) || (!!last && DONE.has(last.diagnosis)),
    !!last && DONE.has(last.diagnosis),
  ]

  return (
    <div className={`call call-phase-${phase}`} dir={dir} lang={persona.lang}>
      <div className="phone-status call-status" dir="ltr">
        <span>{clock}</span>
        <span className="notch" />
        <span>{noData ? '●●○○ No Data ▮' : '●●●● 5G ▮'}</span>
      </div>

      {phase === 'idle' ? (
        <div className="call-idle">
          <span className="call-orb"><Ico name="phone" size={32} /></span>
          <h1>{t.idleTitle}</h1>
          <p>{t.idleSub}</p>
          <button className="call-start" onClick={() => { setPhase('ringing'); setSecs(0) }}>
            <Ico name="phone" size={22} />{t.call}
          </button>
          <small>{t.printed}</small>
        </div>
      ) : (
        <>
          <div className="call-top">
            <span className="call-avatar">ح</span>
            <strong>Hayyak · 900</strong>
            <span className="call-sub">
              {phase === 'ringing' ? t.ringing : phase === 'ended' ? `${t.ended} · ${mmss(secs)}` : <>{t.free} · <span dir="ltr">{mmss(secs)}</span></>}
            </span>
          </div>

          <ol className="call-flow" dir="rtl" lang="ar" aria-label="مسار المكالمة">
            {FLOW_AR.map((s, i) => (
              <li key={s} className={flow[i] ? 'on' : ''}><span>{i + 1}</span>{s}</li>
            ))}
          </ol>

          <div className="call-body" ref={bodyRef}>
            {phase !== 'ringing' && (
              <div className="cap cap-hayyak">
                <div dir="auto">{t.greet}</div>
                <div className="cap-ar" dir="rtl">{GREET_AR}</div>
              </div>
            )}
            {lines.map((m, i) =>
              m.from === 'visitor' ? (
                <div key={i} className="cap cap-visitor">
                  <span className="cap-who">{t.you}</span>
                  <div dir="auto">«{m.text}»</div>
                </div>
              ) : m.from === 'error' ? (
                <div key={i} className="cap cap-error">{m.text}</div>
              ) : (
                <div key={i} className="cap-reply">{renderReply(m.reply, i)}</div>
              ),
            )}
            {/* No fake waveform: say plainly who is talking */}
            {waiting && <div className="call-state" role="status">{t.responding}</div>}
          </div>

          {phase === 'live' && (
            <div className="call-speak">
              <button className="mic" disabled={!nextSample || waiting || muted} onClick={() => nextSample && send(nextSample)} aria-label={t.listening}>
                <Ico name={muted ? 'micOff' : 'mic'} size={26} />
              </button>
              <div className="mic-hint">
                {nextSample ? <>جرّب: <span dir="auto">«{nextSample}»</span></> : <span className="muted">اكتب ما يقوله المتصل</span>}
              </div>
              <form className="call-type" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { send(typed); setTyped('') } }}>
                <input dir="auto" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="ما يقوله المتصل…" aria-label="ما يقوله المتصل" disabled={muted} />
              </form>
            </div>
          )}

          <div className="call-controls">
            <button className={muted ? 'ctl ctl-on' : 'ctl'} onClick={() => setMuted((m) => !m)} disabled={phase !== 'live'}><Ico name="micOff" /><span>{t.mute}</span></button>
            <button className="ctl ctl-end" onClick={end} disabled={phase === 'ended'} aria-label={t.end}><span className="flip-phone"><Ico name="phone" size={26} /></span></button>
            <button className={speakerOn ? 'ctl ctl-on' : 'ctl'} onClick={() => setSpeakerOn((s) => !s)} disabled={phase !== 'live'}><Ico name="speaker" /><span>{t.speaker}</span></button>
          </div>
        </>
      )}
    </div>
  )
}
