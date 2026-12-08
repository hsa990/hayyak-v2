// #/trial: pick a scenario and start a guided run on the real call simulator and agent studio.
// #/trial/done: the summary, built only from events that really happened in this run (see Tour.tsx).
import { useState } from 'react'
import Shell, { Icon, ICON, useLang, type L } from '../ivr/Shell'
import { DEMO_ONLY, PROVIDERS } from '../ivr/providers'
import { newDemoSession } from '../shared/api'
import { TRIALS, readTrial, saveTrial, trialScenario, type TrialId, type TrialMode } from './steps'
import './trial.css'

const TITLE: L = { ar: 'التجربة الموجّهة', en: 'Guided trial' }

export default function Trial({ done }: { done?: boolean }) {
  return <Shell active="trial" title={TITLE}>{done ? <Summary /> : <Entry />}</Shell>
}

function Entry() {
  const ui = useLang()
  const [id, setId] = useState<TrialId>('A')
  // Trial A can be played in Urdu, Arabic or English: the picked call scenario
  const [variant, setVariant] = useState<string | undefined>(undefined)
  const variants = TRIALS[id].variants
  const scenario = variants?.find((v) => v.scenario === variant)?.scenario ?? TRIALS[id].scenario
  const [mode, setMode] = useState<TrialMode>('guided')
  const [prov, setProv] = useState(() => { try { return localStorage.getItem('hayyak.provider') || 'stc' } catch { return 'stc' } })
  const [busy, setBusy] = useState(false)

  async function start() {
    setBusy(true)
    // A fresh server session when the deployment is public, so two visitors never share cases or tickets
    await newDemoSession().catch(() => { /* local or offline: the shared demo state is used */ })
    try { localStorage.setItem('hayyak.provider', prov) } catch { /* private mode */ }
    saveTrial({ id, mode, scenario, step: 0, startedAt: Date.now(), log: [] })
    window.location.hash = `/call?scenario=${scenario}`
  }

  return (
    <div className="tp">
      <span className="tp-eyebrow"><Icon d={ICON.play} />{ui === 'ar' ? 'جرّبه بنفسك · دقيقتان تقريبًا' : 'Try it yourself · about two minutes'}</span>
      <h1>{ui === 'ar' ? 'اتصل كزائر. وتابع حيّاك وهو يحل.' : 'Call as a visitor. Watch HAYYAK resolve it.'}</h1>
      <p className="tp-lead">
        {ui === 'ar'
          ? 'اختر سيناريو. أنت تلعب دور المتصل (ثم الموظف). كل خطوة تتقدّم فقط عندما يحدث الشيء فعلًا في المنتج: المشغّل محاكى والبيانات وهمية.'
          : 'Pick a scenario. You play the caller (and then the agent). Each step advances only when it really happens in the product: the operator is simulated and the data is fictional.'}
      </p>

      <div className="tp-grid" role="group" aria-label={ui === 'ar' ? 'السيناريو' : 'Scenario'}>
        {(Object.keys(TRIALS) as TrialId[]).map((k) => {
          const d = TRIALS[k]
          return (
            <button key={k} type="button" className="tp-sc" aria-pressed={id === k} onClick={() => { setId(k); setVariant(undefined) }}>
              <span className="tp-letter">{k}</span>
              <h3>{d.title[ui]}</h3>
              <p>{d.hint[ui]}</p>
              <span className="tp-meta">
                <span>{ui === 'ar' ? 'لغة المتصل: ' : 'Caller speaks '}{d.variants ? d.variants.map((v) => v.lang[ui]).join(' · ') : d.lang[ui]}</span>
                <span>{d.steps.length} {ui === 'ar' ? 'خطوات' : 'steps'}</span>
              </span>
            </button>
          )
        })}
      </div>

      {variants && (
        <div className="tp-langs" role="radiogroup" aria-label={ui === 'ar' ? 'لغة المتصل' : 'Caller language'}>
          <span>{ui === 'ar' ? `لغة المتصل في السيناريو ${id}:` : `Caller language for scenario ${id}:`}</span>
          {variants.map((v) => (
            <button key={v.scenario} type="button" role="radio" className="tp-lang" aria-checked={scenario === v.scenario} onClick={() => setVariant(v.scenario)}>{v.lang[ui]}</button>
          ))}
        </div>
      )}

      <div className="tp-opts">
        <div className="tp-box">
          <h4>{ui === 'ar' ? 'شعار المشغّل في المكالمة' : 'Operator shown in the call'}</h4>
          <p className="tp-demo">{DEMO_ONLY[ui]}. {ui === 'ar' ? 'المشغّل محاكى بالكامل.' : 'The operator is fully simulated.'}</p>
          <div className="tp-provs">
            {PROVIDERS.map((p) => (
              <button key={p.id} type="button" className="tp-prov" aria-pressed={prov === p.id} onClick={() => setProv(p.id)}>
                {p.logo ? <img src={p.logo} alt={p.name} /> : p.name}
              </button>
            ))}
          </div>
        </div>
        <div className="tp-box">
          <h4>{ui === 'ar' ? 'طريقة التجربة' : 'How to run it'}</h4>
          <div className="tp-modes">
            <label className="tp-mode">
              <input type="radio" name="mode" checked={mode === 'guided'} onChange={() => setMode('guided')} />
              <span><b>{ui === 'ar' ? 'موجّهة' : 'Guided'}</b><small>{ui === 'ar' ? 'بطاقة تشير إلى الخطوة التالية على الشاشة.' : 'A card points at the next step on screen.'}</small></span>
            </label>
            <label className="tp-mode">
              <input type="radio" name="mode" checked={mode === 'free'} onChange={() => setMode('free')} />
              <span><b>{ui === 'ar' ? 'استكشف بحرية' : 'Explore freely'}</b><small>{ui === 'ar' ? 'بلا بطاقات، مع شريط تقدّم وملخص في النهاية.' : 'No cards: a progress bar and a summary at the end.'}</small></span>
            </label>
          </div>
        </div>
      </div>

      <div className="tp-go">
        <button type="button" className="tp-start" onClick={() => void start()} disabled={busy}>
          <Icon d={ICON.phone} />{ui === 'ar' ? `ابدأ السيناريو ${id}` : `Start scenario ${id}`}
        </button>
        <span className="tp-note">{ui === 'ar' ? 'يعمل على الجوال أيضًا. الصوت اختياري: يمكنك الضغط بدل التحدث.' : 'Works on a phone too. Voice is optional: you can tap instead of speaking.'}</span>
      </div>
    </div>
  )
}

function Summary() {
  const ui = useLang()
  const t = readTrial()
  if (!t || !t.finishedAt) {
    return (
      <div className="tp">
        <h1>{ui === 'ar' ? 'لا توجد تجربة مكتملة بعد' : 'No finished trial yet'}</h1>
        <p className="tp-lead">{ui === 'ar' ? 'الملخص يظهر بعد أن تكمل كل خطوات سيناريو.' : 'The summary appears once every step of a scenario has happened.'}</p>
        <div className="tp-links"><a className="tp-link tp-link--primary" href="#/trial">{ui === 'ar' ? 'ابدأ تجربة' : 'Start a trial'}</a></div>
      </div>
    )
  }
  const d = TRIALS[t.id]
  const secs = Math.round((t.finishedAt - t.startedAt) / 1000)
  const rel = (at: number) => { const s = Math.max(0, Math.round((at - t.startedAt) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
  const again = (k: TrialId) => { saveTrial(null); window.location.hash = '/trial'; void k }
  return (
    <div className="tp">
      <span className="tp-eyebrow"><Icon d={ICON.check} />{ui === 'ar' ? `اكتمل السيناريو ${t.id}` : `Scenario ${t.id} complete`}</span>
      <h1>{d.title[ui]}</h1>
      <p className="tp-lead">{ui === 'ar' ? 'هذا ما حدث فعلًا في هذه التجربة، بالترتيب ومن أحداث المنتج نفسه.' : 'This is what actually happened in this run, in order, from the product’s own events.'}</p>
      <div className="tp-sum">
        <section className="tp-box" aria-label={ui === 'ar' ? 'الخط الزمني' : 'Timeline'}>
          <ol className="tp-tl">
            {t.log.map((e, i) => (
              <li key={i}><span className="tp-dot"><Icon d={ICON.check} /></span><span>{e.text[ui]}</span><time>{rel(e.at)}</time></li>
            ))}
          </ol>
        </section>
        <section className="tp-box" aria-label={ui === 'ar' ? 'الحقائق' : 'Facts'}>
          <dl className="tp-facts">
            <div><dt>{ui === 'ar' ? 'المدة' : 'Duration'}</dt><dd>{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</dd></div>
            <div><dt>{ui === 'ar' ? 'لغة المتصل' : 'Caller language'}</dt><dd>{trialScenario(t).lang[ui]}</dd></div>
            {t.caseRef && <div><dt>{ui === 'ar' ? 'رقم الحالة' : 'Case reference'}</dt><dd dir="ltr">{t.caseRef}</dd></div>}
            {t.ticketId && <div><dt>{ui === 'ar' ? 'التذكرة' : 'Ticket'}</dt><dd dir="ltr">{t.ticketId}</dd></div>}
            <div><dt>{ui === 'ar' ? 'المشغّل' : 'Operator'}</dt><dd>{ui === 'ar' ? 'محاكى' : 'Simulated'}</dd></div>
          </dl>
          <div className="tp-links">
            {t.ticketId && <a className="tp-link tp-link--primary" href="#/tickets">{ui === 'ar' ? 'افتح التذكرة' : 'Open the ticket'}</a>}
            <a className={`tp-link${t.ticketId ? '' : ' tp-link--primary'}`} href="#/operations">{ui === 'ar' ? 'شاهدها في العمليات' : 'See it in Operations'}</a>
            <button type="button" className="tp-link" onClick={() => again(t.id)}>{ui === 'ar' ? 'جرّب سيناريو آخر' : 'Try another scenario'}</button>
          </div>
        </section>
      </div>
    </div>
  )
}
