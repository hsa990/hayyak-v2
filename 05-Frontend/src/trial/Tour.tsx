// The guided-trial overlay. Mounted once in App.tsx; it shows only while a trial is running on #/call or #/agent.
// It listens to the product's own events and points at the element of the current step (data-tour anchors).
// Guided mode shows the step card; "explore freely" hides it but still records what really happened.
import { useEffect, useRef, useState } from 'react'
import { useOpsLang } from '../ops/opsLang'
import { Icon } from '../ivr/Shell'
import { I } from '../ivr/icons'
import { TRIALS, readTrial, saveTrial, type Snap, type Step, type TrialState, trialScenario } from './steps'
import './trial.css'

type Box = { top: number; left: number; width: number; height: number }

export default function Tour({ route }: { route: string }) {
  const ui = useOpsLang()
  const [t, setT] = useState<TrialState | null>(readTrial)
  const snap = useRef<Snap>({})
  const [box, setBox] = useState<Box | null>(null)
  const [vw, setVw] = useState(window.innerWidth)
  const cardRef = useRef<HTMLDivElement>(null)
  const [cardH, setCardH] = useState(180)

  useEffect(() => {
    // Same-tab saves fire hayyak:trial; another window (the agent studio opened beside the call) fires storage
    const re = () => setT(readTrial())
    const onStorage = (e: StorageEvent) => { if (e.key === 'hayyak.trial') re() }
    window.addEventListener('hayyak:trial', re)
    window.addEventListener('storage', onStorage)
    return () => { window.removeEventListener('hayyak:trial', re); window.removeEventListener('storage', onStorage) }
  }, [])

  // Advance on real product events only
  useEffect(() => {
    if (!t || t.finishedAt) return
    const def = TRIALS[t.id]
    const check = () => {
      let cur = readTrial()
      if (!cur || cur.finishedAt) return
      let moved = false
      while (cur.step < def.steps.length && def.steps[cur.step].done(snap.current)) {
        const s: Step = def.steps[cur.step]
        cur = { ...cur, step: cur.step + 1, log: [...cur.log, { at: Date.now(), text: s.log }] }
        moved = true
      }
      if (!moved) return
      if (cur.step >= def.steps.length) cur = { ...cur, finishedAt: Date.now(), finishedOn: def.steps[def.steps.length - 1].route }
      saveTrial(cur)
    }
    const onCall = (e: Event) => {
      const d = (e as CustomEvent).detail as Snap['call']
      if (!d || d.scenario !== trialScenario(t).scenario) return // another scenario picked by hand: not this trial
      snap.current = { ...snap.current, call: d }
      const cur = readTrial()
      if (d.caseId && cur && cur.caseRef !== d.caseId) saveTrial({ ...cur, caseRef: d.caseId })
      check()
    }
    const onAgent = (e: Event) => {
      const d = (e as CustomEvent).detail as Snap['agent']
      const cur = readTrial()
      if (!d || !cur?.caseRef || d.caseRef !== cur.caseRef) return // an older transfer in the queue
      snap.current = { ...snap.current, agent: d }
      if (d.ticketId && cur.ticketId !== d.ticketId) saveTrial({ ...cur, ticketId: d.ticketId })
      check()
    }
    window.addEventListener('hayyak:call', onCall)
    window.addEventListener('hayyak:agent', onAgent)
    return () => { window.removeEventListener('hayyak:call', onCall); window.removeEventListener('hayyak:agent', onAgent) }
  }, [t?.id, t?.finishedAt]) // eslint-disable-line react-hooks/exhaustive-deps

  const def = t ? TRIALS[t.id] : null
  const step = t && def && !t.finishedAt ? def.steps[t.step] : undefined
  const here = !!step && step.route === route

  // Follow the target element as panels scroll and resize
  useEffect(() => {
    if (!here || t?.mode !== 'guided' || !step) { setBox(null); return }
    const find = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`)
      const r = el?.getBoundingClientRect()
      setVw(window.innerWidth)
      if (cardRef.current) setCardH(cardRef.current.offsetHeight)
      setBox(r && r.width > 0 && r.height > 0 ? { top: r.top, left: r.left, width: r.width, height: r.height } : null)
    }
    find()
    const id = window.setInterval(find, 250)
    window.addEventListener('resize', find)
    return () => { window.clearInterval(id); window.removeEventListener('resize', find) }
  }, [here, t?.mode, step?.target]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!t || !def || (route !== 'call' && route !== 'agent')) return null
  if (t.finishedAt) {
    if (t.finishedOn !== route || Date.now() - t.finishedAt > 5 * 60e3) return null
    // Leave the result on screen; the visitor opens the summary when ready
    return (
      <div className="tr-card tr-card--dock tr-card--done" dir={ui === 'ar' ? 'rtl' : 'ltr'} role="dialog" aria-live="polite" aria-label={ui === 'ar' ? 'اكتملت التجربة' : 'Trial complete'}>
        <p className="tr-k">{ui === 'ar' ? `اكتمل السيناريو ${t.id}` : `Scenario ${t.id} complete`}</p>
        <h3>{t.log[t.log.length - 1]?.text[ui]}</h3>
        <p>{ui === 'ar' ? `${t.log.length} خطوات حدثت فعلًا في هذه التجربة.` : `${t.log.length} steps really happened in this run.`}</p>
        <div className="tr-acts">
          <button type="button" className="tr-btn tr-btn--ghost" onClick={() => saveTrial(null)}>{ui === 'ar' ? 'إغلاق' : 'Close'}</button>
          <a className="tr-btn tr-btn--go" href="#/trial/done">{ui === 'ar' ? 'اعرض الملخص' : 'View summary'}</a>
        </div>
      </div>
    )
  }
  const total = def.steps.length
  const exit = () => saveTrial(null)
  const restart = () => { saveTrial({ ...t, step: 0, log: [], caseRef: undefined, ticketId: undefined, startedAt: Date.now() }); window.location.hash = `/call?scenario=${trialScenario(t).scenario}`; window.location.reload() }
  const mode = (m: TrialState['mode']) => saveTrial({ ...t, mode: m })

  const bar = (
    <div className="tr-pill" dir={ui === 'ar' ? 'rtl' : 'ltr'} role="status">
      <b>{ui === 'ar' ? 'التجربة' : 'Trial'} {t.id}</b>
      <span className="tr-prog" aria-label={`${t.step}/${total}`}>{def.steps.map((_, i) => <i key={i} className={i < t.step ? 'is-done' : i === t.step ? 'is-now' : ''} />)}</span>
      <span className="tr-count">{Math.min(t.step + 1, total)}/{total}</span>
      {t.mode === 'free'
        ? <button type="button" onClick={() => mode('guided')}>{ui === 'ar' ? 'أظهر الدليل' : 'Show guide'}</button>
        : <button type="button" onClick={() => mode('free')}>{ui === 'ar' ? 'استكشف بحرية' : 'Explore freely'}</button>}
      <button type="button" onClick={restart} title={ui === 'ar' ? 'أعد البدء' : 'Restart'} aria-label={ui === 'ar' ? 'أعد البدء' : 'Restart'}><Icon d={I.refresh} /></button>
      <button type="button" onClick={exit} title={ui === 'ar' ? 'أنهِ التجربة' : 'Exit trial'} aria-label={ui === 'ar' ? 'أنهِ التجربة' : 'Exit trial'}><Icon d={I.x} /></button>
    </div>
  )

  if (t.mode === 'free' || !step) return bar

  if (!here) {
    // The step lives on the other screen (e.g. the agent studio): offer the way there
    return (
      <>
        {bar}
        <div className="tr-card tr-card--dock" dir={ui === 'ar' ? 'rtl' : 'ltr'} role="dialog" aria-label={step.title[ui]}>
          <p className="tr-k">{ui === 'ar' ? `الخطوة ${t.step + 1} من ${total}` : `Step ${t.step + 1} of ${total}`}</p>
          <h3>{step.title[ui]}</h3>
          <p>{step.body[ui]}</p>
          <div className="tr-acts">{step.route === 'agent' && vw >= 1024 && <a className="tr-alt" href="#/agent" target="_blank" rel="noopener">{ui === 'ar' ? 'أو في نافذة جديدة (يبقى المتصل مفتوحًا)' : 'or in a new window (keeps the caller open)'}</a>}<a className="tr-btn tr-btn--go" href={`#/${step.route}`}>{step.route === 'agent' ? (ui === 'ar' ? 'افتح استوديو الموظف' : 'Open Human Agent Studio') : (ui === 'ar' ? 'عُد إلى المكالمة' : 'Back to the call')}</a></div>
        </div>
      </>
    )
  }

  // Card placement: under the target if there is room, else above; docked at the bottom on phones or with no target
  const W = Math.min(340, vw - 24)
  const dock = !box || vw < 760
  let style: React.CSSProperties = {}
  if (!dock && box) {
    const below = box.top + box.height + 12
    const top = below + cardH < window.innerHeight - 8 ? below : Math.max(8, box.top - cardH - 12)
    const left = Math.min(Math.max(12, box.left + box.width / 2 - W / 2), vw - W - 12)
    style = { top, left, width: W }
  }
  const prevDone = t.step > 0

  return (
    <>
      {bar}
      {box && <div className="tr-ring" style={{ top: box.top - 6, left: box.left - 6, width: box.width + 12, height: box.height + 12 }} aria-hidden />}
      <div ref={cardRef} className={`tr-card${dock ? ' tr-card--dock' : ''}`} style={style} dir={ui === 'ar' ? 'rtl' : 'ltr'} role="dialog" aria-live="polite" aria-label={step.title[ui]}>
        <p className="tr-k">{ui === 'ar' ? `الخطوة ${t.step + 1} من ${total}` : `Step ${t.step + 1} of ${total}`}</p>
        <h3>{step.title[ui]}</h3>
        <p>{step.body[ui]}</p>
        <div className="tr-acts">
          {prevDone && <span className="tr-done"><Icon d={I.check} /> {t.log[t.log.length - 1]?.text[ui]}</span>}
          {step.go && snap.current.call?.outcome === 'handoff'
            ? <a className="tr-btn tr-btn--go" href={step.go.href}>{step.go.label[ui]}</a>
            : <span className="tr-wait">{ui === 'ar' ? 'بانتظار خطوتك…' : 'Waiting for you…'}</span>}
        </div>
      </div>
    </>
  )
}
