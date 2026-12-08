// #/  The operator-facing homepage (the judges' QR code lands here).
// Hero = the product itself: an illustrative replay of the real no_data demo call (lines taken from callScript.ts),
// marked as illustrative. Every capability carries its honest status: built, simulated or proposed.
import { useEffect, useRef, useState } from 'react'
import { PROMPTS, SCENARIOS } from '../call/callScript'
import Shell, { ICON, Icon, tx, useLang, type L } from './Shell'
import { DEMO_ONLY, PROVIDERS } from './providers'
import { STORY_VIDEO } from '../config/media'

const STORY_LEN = STORY_VIDEO.duration
import { StoryVideo, VideoSlot } from './Watch'
import './home.css'

const SC = SCENARIOS.find((s) => s.id === 'no_data')!
const SAYS = SC.says[0]
/** The n-th sentence of a script line (the preview shows the key sentence only) */
const sentence = (s: string, n: number) => { const p = s.split(/(?<=[.؟?])\s+/); return p[n] ?? s }

type Step = { key: string; label: L }
const STEPS: Step[] = [
  { key: 'ring', label: { ar: 'مكالمة واردة', en: 'Incoming call' } },
  { key: 'lang', label: { ar: 'اكتشاف اللغة', en: 'Language' } },
  { key: 'ctx', label: { ar: 'سياق المتصل', en: 'Caller context' } },
  { key: 'offer', label: { ar: 'إجراء بموافقة', en: 'Action on consent' } },
  { key: 'verify', label: { ar: 'تحقق', en: 'Verify' } },
  { key: 'hand', label: { ar: 'تسليم بالسياق', en: 'Handoff' } },
]

function CallPreview() {
  const ui = useLang()
  const [i, setI] = useState(0)
  const [play, setPlay] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const timer = useRef<number>()
  useEffect(() => {
    if (!play) return
    timer.current = window.setTimeout(() => setI((n) => (n + 1) % STEPS.length), i === STEPS.length - 1 ? 5200 : 2600)
    return () => window.clearTimeout(timer.current)
  }, [i, play])
  const go = (n: number) => { setPlay(false); setI(n) }
  const secs = [4, 9, 14, 27, 39, 52][i]

  return (
    <figure className="pv-fig" style={{ margin: 0 }} aria-label={tx({ ar: 'معاينة توضيحية لمكالمة', en: 'Illustrative call preview' }, ui)}>
      <div className="pv">
        <div className="pv-top">
          <span className={i === 0 ? 'pv-dot is-wait' : 'pv-dot'} aria-hidden />
          <div>
            <b>{i === 0 ? tx({ ar: 'مكالمة واردة…', en: 'Incoming call…' }, ui) : tx({ ar: 'حيّاك على الخط', en: 'HAYYAK on the line' }, ui)}</b>
            <div className="pv-sub"><span dir="ltr">+966 59 ••• 0010</span> · {tx({ ar: 'مسبق الدفع', en: 'Prepaid' }, ui)}</div>
          </div>
          <span className="pv-time" aria-hidden>00:{String(secs).padStart(2, '0')}</span>
        </div>
        <div className="pv-body" aria-live="polite">
          <div className="pv-talk">
            <p className="pv-h">{tx({ ar: 'المحادثة', en: 'Conversation' }, ui)}</p>
            <div className="pv-msgs">
            {i === 0 && (
              <div className="pv-msg pv-msg--ai">
                <span className="pv-who">HAYYAK</span>
                {tx({ ar: 'لا قوائم ولا «اضغط 1». المتصل يتكلم بلغته.', en: 'No menus, no "press 1". The caller just speaks.' }, ui)}
              </div>
            )}
            {i >= 1 && (
              <div className="pv-msg pv-msg--caller" lang="id" dir="ltr">
                <span className="pv-who">{tx({ ar: 'المتصل', en: 'Caller' }, ui)}</span>
                {SAYS.text}
                <small lang={ui} dir={ui === 'ar' ? 'rtl' : 'ltr'}>{ui === 'ar' ? SAYS.ar : SAYS.en}</small>
              </div>
            )}
            {i >= 1 && i < 3 && (
              <span className="pv-lang">
                <Icon d={ICON.globe} /> {tx({ ar: 'اللغة: الإندونيسية · يرد حيّاك بها', en: 'Language: Indonesian · HAYYAK replies in it' }, ui)}
              </span>
            )}
            {i >= 3 && (
              <div className="pv-msg pv-msg--ai" lang="id" dir="ltr">
                <span className="pv-who">HAYYAK</span>
                {sentence(PROMPTS.rereg_offer.id, 1)}
                <small lang={ui} dir={ui === 'ar' ? 'rtl' : 'ltr'}>{sentence(PROMPTS.rereg_offer[ui], 1)}</small>
              </div>
            )}
            {i >= 3 && (
              <div className="pv-msg pv-msg--caller" lang="id" dir="ltr">
                <span className="pv-who">{tx({ ar: 'المتصل', en: 'Caller' }, ui)}</span>Iya.
              </div>
            )}
            {i >= 4 && (
              <div className="pv-msg pv-msg--ai" lang="id" dir="ltr">
                <span className="pv-who">HAYYAK</span>
                {PROMPTS.rereg_failed.id}
                <small lang={ui} dir={ui === 'ar' ? 'rtl' : 'ltr'}>{ui === 'ar' ? PROMPTS.rereg_failed.ar : PROMPTS.rereg_failed.en}</small>
              </div>
            )}
            </div>
          </div>
          <div className="pv-ctx">
            <p className="pv-h">{tx({ ar: 'سياق المتصل', en: 'Caller context' }, ui)}</p>
            {i < 2 && <div className="pv-fact"><i className="f-pend">…</i><span>{tx({ ar: 'يقرأ حيّاك الخط من المشغّل أثناء الكلام', en: 'HAYYAK reads the line from the operator while the caller talks' }, ui)}</span></div>}
            {i >= 2 && (
              <>
                <div className="pv-fact"><i className="f-ok">✓</i><span>{tx({ ar: 'الخط فعّال والرصيد متوفر', en: 'Line active, credit available' }, ui)}<small>{tx(SC.cache.plan, ui)}</small></span></div>
                <div className="pv-fact"><i className="f-ok">✓</i><span>{tx(SC.cache.known, ui)}</span></div>
                <div className="pv-fact"><i className="f-bad">✕</i><span>{tx({ ar: 'جلسة البيانات مقطوعة', en: 'Data session is down' }, ui)}</span></div>
              </>
            )}
            {i >= 3 && i < 5 && (
              <div className="pv-action">
                <b>{tx({ ar: 'إعادة تسجيل الخط في الشبكة', en: 'Re-register the line on the network' }, ui)}</b>
                <span className="t-sub">{tx({ ar: 'أداة مصرّح بها · بعد «نعم» من المتصل', en: 'Authorised tool · only after the caller\'s yes' }, ui)}</span>
                <div className="pv-state" style={{ color: i === 3 ? 'var(--text-2)' : 'var(--bad)' }}>
                  {i === 3 ? tx({ ar: 'بانتظار الموافقة…', en: 'Waiting for consent…' }, ui) : tx({ ar: 'نُفّذ · إعادة الفحص: ما زال مقطوعًا', en: 'Done · re-check: still down' }, ui)}
                </div>
              </div>
            )}
            {i === 5 && (
              <div className="pv-action">
                <b>{tx({ ar: 'تحويل لموظف بكامل السياق', en: 'Handed to an agent with full context' }, ui)}</b>
                <span className="t-sub">{tx({ ar: 'ترجمة حية بالتناوب · ثم تذكرة أولوية عالية · التحقيق الفني', en: 'Turn-by-turn live translation · then a high-priority ticket · technical investigation' }, ui)}</span>
                <div className="pv-state" style={{ color: 'var(--warn)' }}>{tx({ ar: 'لا يُحتسب حلًّا حتى يُتحقق منه', en: 'Not counted as resolved until verified' }, ui)}</div>
              </div>
            )}
          </div>
        </div>
        <div className="pv-foot">
          <button type="button" className="pv-play" onClick={() => setPlay((p) => !p)} aria-label={play ? tx({ ar: 'إيقاف مؤقت', en: 'Pause' }, ui) : tx({ ar: 'تشغيل', en: 'Play' }, ui)}>
            <Icon d={play ? ICON.pause : ICON.play} />
          </button>
          <div className="pv-steps" role="list">
            {STEPS.map((s, n) => (
              <button key={s.key} type="button" role="listitem" aria-current={n === i ? 'step' : undefined} className={n < i ? 'pv-done' : undefined} onClick={() => go(n)}>
                {tx(s.label, ui)}
              </button>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="pv-note">
        <span className="iv-cap iv-cap--illus">{tx({ ar: 'معاينة توضيحية · من سيناريو العرض «لا إنترنت»', en: 'Illustrative preview · from the "no internet" demo scenario' }, ui)}</span>
        <a className="ivr-link" href="#/call">{tx({ ar: 'شغّل المكالمة الحقيقية ←', en: 'Run the real call →' }, ui)}</a>
      </figcaption>
    </figure>
  )
}

const IVR_OLD: { t: L; s: L }[] = [
  { t: { ar: 'قائمة طويلة بلغة واحدة أو اثنتين', en: 'A long menu in one or two languages' }, s: { ar: '«للعربية اضغط 1، للإنجليزية اضغط 2…»', en: '"For Arabic press 1, for English press 2…"' } },
  { t: { ar: 'المتصل يخمّن الفرع الصحيح', en: 'The caller guesses the right branch' }, s: { ar: 'ثم يعيد الشرح عند كل تحويل', en: 'then repeats the story at every transfer' } },
  { t: { ar: 'لا يعرف شيئًا عن خطه', en: 'Knows nothing about the line' }, s: { ar: 'الرصيد والعطل يُسألان يدويًا', en: 'Balance and outages are asked by hand' } },
  { t: { ar: 'ينتهي بالانتظار لموظف', en: 'Ends in a queue for an agent' }, s: { ar: 'الموظف يبدأ من الصفر', en: 'who starts from zero' } },
]
const IVR_NEW: { t: L; s: L }[] = [
  { t: { ar: 'يتكلم المتصل بلغته', en: 'The caller speaks their language' }, s: { ar: 'يكتشفها حيّاك ويرد بها، مع ترجمة عربية للفريق', en: 'HAYYAK detects it and replies in it, with Arabic for the team' } },
  { t: { ar: 'يقرأ سياق الخط أثناء الكلام', en: 'Reads the line\'s context while they talk' }, s: { ar: 'الحالة، الرصيد، الأعطال المعروفة', en: 'status, credit, known outages' } },
  { t: { ar: 'ينفّذ إجراءات مصرّحًا بها فقط', en: 'Runs authorised actions only' }, s: { ar: 'بعد «نعم» صريحة، ثم يتحقق من النتيجة', en: 'after an explicit yes, then verifies the result' } },
  { t: { ar: 'يسلّم الموظف كل شيء', en: 'Hands the agent everything' }, s: { ar: 'ملخص وتشخيص وترجمة حية: لا إعادة', en: 'summary, diagnostics, live translation: no repeating' } },
]

const JOURNEY: { n: string; href: string; t: L; d: L; cap: 'built' | 'sim'; capL: L }[] = [
  { n: '01', href: '#/call', t: { ar: 'وكيل صوتي ذكي', en: 'AI voice agent' }, d: { ar: 'يفهم المشكلة بلغة المتصل، يقرأ السياق، ويحل المؤهَّل منها بإجراء مصرّح به.', en: 'Understands the issue in the caller\'s language, reads context and resolves eligible requests with an authorised action.' }, cap: 'built', capL: { ar: 'مبني · صوت المتصفح', en: 'Built · browser voice' } },
  { n: '02', href: '#/agent', t: { ar: 'موظف مع ترجمة حية', en: 'Human agent with live translation' }, d: { ar: 'يستلم الموظف الحالة كاملة ويتحدث بالعربية؛ المتصل يسمع لغته.', en: 'The agent receives the whole case and speaks Arabic; the caller hears their own language.' }, cap: 'built', capL: { ar: 'مبني · بالتناوب', en: 'Built · turn-based' } },
  { n: '03', href: '#/tickets', t: { ar: 'تذكرة ذكية ومتابعة', en: 'Intelligent ticket & follow-up' }, d: { ar: 'تُملأ التذكرة تلقائيًا بالأولوية والقسم، وتصل التحديثات بلغة العميل.', en: 'The ticket fills itself with priority and department; updates go out in the customer\'s language.' }, cap: 'sim', capL: { ar: 'مبني · الرسائل محاكاة', en: 'Built · messages simulated' } },
  { n: '04', href: '#/results', t: { ar: 'حل مُتحقق منه', en: 'Verified resolution' }, d: { ar: 'لا يُغلق شيء قبل إعادة قراءة الخط من المشغّل. التحويل والتذكرة ليسا حلًّا.', en: 'Nothing closes until the line is re-read from the operator. A transfer or a ticket is not a resolution.' }, cap: 'built', capL: { ar: 'مبني', en: 'Built' } },
]

const CAPS: { k: string; icon: string; t: L; d: L; pts: L[] }[] = [
  { k: 'understand', icon: ICON.globe, t: { ar: 'يفهم', en: 'Understand' },
    d: { ar: 'يكتشف لغة المتصل ومشكلته، ويقرأ سياق خطه من المشغّل قبل أن يسأل.', en: 'Detects the caller’s language and issue, and reads their line context from the operator before asking.' },
    pts: [{ ar: 'لغة مكتشفة ثم مؤكَّدة', en: 'Language detected, then confirmed' }, { ar: 'الحالة والرصيد والأعطال المعروفة', en: 'Status, credit and known outages' }] },
  { k: 'act', icon: ICON.shield, t: { ar: 'ينفّذ', en: 'Act' },
    d: { ar: 'يستخدم أدوات مصرّحًا بها فقط، بعد «نعم» صريحة، ثم يتحقق من النتيجة عند المشغّل.', en: 'Uses authorised tools only, after an explicit yes, then verifies the result with the operator.' },
    pts: [{ ar: 'لا إجراء دون موافقة', en: 'No action without consent' }, { ar: 'لا «تم» دون تحقق', en: 'No “done” without verification' }] },
  { k: 'continue', icon: ICON.layers, t: { ar: 'يُكمل', en: 'Continue' },
    d: { ar: 'حين يلزم إنسان، يستلم الموظف الحالة كاملة بترجمة حية، وتستمر التذكرة بنفس رقم الحالة.', en: 'When a person is needed, the agent gets the whole case with live translation, and the ticket keeps the same case reference.' },
    pts: [{ ar: 'المتصل لا يعيد شيئًا', en: 'The caller repeats nothing' }, { ar: 'تذكرة ومتابعة بلغة العميل', en: 'Ticket and follow-up in the caller’s language' }] },
]

export default function Home() {
  const ui = useLang()
  // #/?s=how scrolls to that section (the public nav's in-page links)
  useEffect(() => {
    const go = () => { const m = /[?&]s=([a-z]+)/.exec(window.location.hash); if (m) window.setTimeout(() => document.getElementById(m[1])?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60) }
    go()
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [])
  return (
    <Shell active="overview" title={{ ar: 'استبدل التجربة لا البنية', en: 'Replace the experience. Not the infrastructure.' }}>
      <section className="iv-hero hm-hero" id="top">
        <div className="ivr-wrap ivr-wrap--wide hero-grid">
          <div>
            <p className="hero-kicker">{tx({ ar: 'طبقة خدمة عملاء صوتية فوق الرد الآلي الحالي', en: 'An AI voice layer over the operator\'s existing IVR' }, ui)}</p>
            <h1>
              {ui === 'ar' ? <>استبدل التجربة.{' '}<span>لا البنية التحتية.</span></> : <>Replace the experience.{' '}<span>Not the infrastructure.</span></>}
            </h1>
            <p className="hero-lede">
              {tx({
                ar: 'وكلاء صوتيون يفهمون سياق المتصل ولغته، يحلّون الطلبات المؤهلة بإجراءات مصرّح بها ويتحققون منها، ويسلّمون الموظف الحالة كاملة حين يلزم.',
                en: 'Context-aware, multilingual AI voice agents that resolve eligible requests with authorised, verified actions, and hand human teams the whole case when they are needed.',
              }, ui)}
            </p>
            <div className="hero-ctas">
              <a className="ivr-btn hm-btn-gold" href="#/trial"><Icon d={ICON.phone} />{tx({ ar: 'ابدأ التجربة', en: 'Start trial' }, ui)}</a>
              <a className="ivr-btn hm-btn-line" href="#/watch"><Icon d={ICON.play} />{tx({ ar: 'شاهد العرض', en: 'Watch demo' }, ui)}</a>
              <a className="hm-textlink" href="#/call">{tx({ ar: 'افتح مساحة التشغيل', en: 'Open the operator workspace' }, ui)}</a>
            </div>
            <ul className="hero-meta">
              <li><Icon d={ICON.globe} />{tx({ ar: 'العربية · English · اردو · Indonesia · हिन्दी · বাংলা', en: 'Arabic · English · Urdu · Indonesian · Hindi · Bengali' }, ui)}</li>
              <li><Icon d={ICON.shield} />{tx({ ar: 'لا إجراء دون موافقة صريحة', en: 'No action without explicit consent' }, ui)}</li>
              <li><Icon d={ICON.check} />{tx({ ar: 'كل حل يُتحقق منه', en: 'Every resolution verified' }, ui)}</li>
            </ul>
          </div>
          <CallPreview />
        </div>
      </section>

      <section className="hm-strip" aria-labelledby="h-prov">
        <div className="ivr-wrap ivr-wrap--wide">
          <p className="prov-demo"><span>{tx(DEMO_ONLY, ui)}</span></p>
          <h2 id="h-prov" className="hm-strip-h">{tx({ ar: 'مصمم لمنظومة الاتصالات السعودية.', en: 'Designed for the Saudi telecommunications ecosystem.' }, ui)}</h2>
          <div className="prov" role="list">
            {PROVIDERS.map((p) => (
              <div className="prov-cell" role="listitem" key={p.id}>
                {p.logo ? <img src={p.logo} alt={p.name} loading="lazy" /> : <span className="prov-name" style={{ color: p.color }} lang="en">{p.name}</span>}
              </div>
            ))}
          </div>
          <p className="prov-note">{tx({ ar: 'الشعارات معروضة للتوضيح فقط وتعود لأصحابها. لا توجد شراكة أو موافقة أو تكامل مع أي من هذه الشركات، وكل اتصال بالمشغّل في هذا النموذج محاكاة.', en: 'Logos are shown for illustration only and belong to their owners. HAYYAK has no partnership, endorsement or integration with any of these operators; every operator connection in this prototype is simulated.' }, ui)}</p>
        </div>
      </section>

      <section className="sec hm-story" aria-labelledby="h-story" id="story">
        <div className="ivr-wrap ivr-wrap--wide hm-story-grid">
          <div className="hm-story-text">
            <p className="sec-eyebrow hm-story-eyebrow">{tx({ ar: 'لماذا بنينا حيّاك', en: 'Why we built HAYYAK' }, ui)}</p>
            <h2 id="h-story">{tx({ ar: 'خلف كل مكالمة إنسان.', en: 'Behind every call is a person.' }, ui)}</h2>
            <p className="hm-story-lede">{tx({
              ar: 'استمع لتجربة عميل حقيقي مع خدمة العملاء التقليدية في الاتصالات، واكتشف لماذا تهم سهولة الوصول باللغة.',
              en: 'Hear a real customer\'s experience with traditional telecommunications support and discover why language accessibility matters.',
            }, ui)}</p>
            <ul className="hm-story-meta">
              <li><Icon d={ICON.play} /><span dir="ltr">{STORY_LEN}</span></li>
              <li><Icon d={ICON.globe} />{tx({ ar: 'بصوته الأصلي · بالعربية', en: 'His own voice · English subtitles' }, ui)}</li>
            </ul>
            <div className="hero-ctas">
              <a className="ivr-btn hm-btn-gold" href="#/watch"><Icon d={ICON.play} />{tx({ ar: 'شاهد عرض المنتج', en: 'Watch Product Demo' }, ui)}</a>
              <a className="ivr-btn hm-btn-line" href="#/trial"><Icon d={ICON.phone} />{tx({ ar: 'ابدأ التجربة الموجّهة', en: 'Start Guided Trial' }, ui)}</a>
            </div>
            <p className="hm-story-note">{tx({
              ar: 'مقابلة حقيقية بصوت صاحبها. المشاهد التي تعرض حيّاك داخل الفيديو تصوير توضيحي للفكرة، وليست تسجيلًا من المنتج.',
              en: 'A real interview in the customer\'s own voice. The scenes showing HAYYAK inside the video are an illustrative concept, not a product recording.',
            }, ui)}</p>
          </div>
          <StoryVideo />
        </div>
      </section>

      <section className="sec sec--white" aria-labelledby="h-vs" id="product">
        <div className="ivr-wrap ivr-wrap--wide">
          <div className="sec-head">
            <p className="sec-eyebrow">{tx({ ar: 'المشكلة', en: 'The problem' }, ui)}</p>
            <h2 id="h-vs">{tx({ ar: 'الرد الآلي التقليدي يجعل المتصل يعمل بدلًا منه', en: 'Traditional IVR makes the caller do the work' }, ui)}</h2>
            <p className="sec-lede">{tx({ ar: 'نفس المكالمة، مرتين.', en: 'The same call, twice.' }, ui)}</p>
          </div>
          <div className="vs">
            <div className="vs-col vs-col--old">
              <h3>{tx({ ar: 'رد آلي بالقوائم', en: 'Menu-based IVR' }, ui)}</h3>
              <p>{tx({ ar: 'مصمم حول هيكل المشغّل', en: 'Designed around the operator\'s org chart' }, ui)}</p>
              <ol className="vs-list">
                {IVR_OLD.map((r, n) => <li key={n}><span className="vs-ix" aria-hidden>{n + 1}</span><div><b>{tx(r.t, ui)}</b><span>{tx(r.s, ui)}</span></div></li>)}
              </ol>
            </div>
            <div className="vs-col vs-col--new">
              <h3>{tx({ ar: 'حيّاك', en: 'HAYYAK' }, ui)}</h3>
              <p>{tx({ ar: 'مصمم حول ما يحتاجه المتصل', en: 'Designed around what the caller needs' }, ui)}</p>
              <ol className="vs-list">
                {IVR_NEW.map((r, n) => <li key={n}><span className="vs-ix" aria-hidden>{n + 1}</span><div><b>{tx(r.t, ui)}</b><span>{tx(r.s, ui)}</span></div></li>)}
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section className="sec hm-caps" aria-labelledby="h-caps">
        <div className="ivr-wrap ivr-wrap--wide">
          <div className="sec-head">
            <p className="sec-eyebrow">{tx({ ar: 'ما يفعله حيّاك', en: 'What HAYYAK does' }, ui)}</p>
            <h2 id="h-caps">{tx({ ar: 'يفهم. ينفّذ. يُكمل.', en: 'Understand. Act. Continue.' }, ui)}</h2>
          </div>
          <div className="hm-cap-grid">
            {CAPS.map((c) => (
              <article key={c.k} className="hm-cap">
                <span className="hm-cap-i" aria-hidden><Icon d={c.icon} /></span>
                <h3>{tx(c.t, ui)}</h3>
                <p>{tx(c.d, ui)}</p>
                <ul>{c.pts.map((p, n) => <li key={n}><Icon d={ICON.check} />{tx(p, ui)}</li>)}</ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="sec" aria-labelledby="h-jr" id="how">
        <div className="ivr-wrap ivr-wrap--wide">
          <div className="sec-head">
            <p className="sec-eyebrow">{tx({ ar: 'رحلة حل واحدة', en: 'One resolution journey' }, ui)}</p>
            <h2 id="h-jr">{tx({ ar: 'من أول كلمة إلى حل مُتحقق منه، دون أن يبدأ أحد من جديد', en: 'From the first word to a verified resolution. Nobody starts over.' }, ui)}</h2>
          </div>
          <div className="iv-journey">
            {JOURNEY.map((j) => (
              <a key={j.n} className="jr" href={j.href}>
                <span className="jr-n">{j.n}</span>
                <h3>{tx(j.t, ui)}</h3>
                <p>{tx(j.d, ui)}</p>
                <div className="jr-foot">
                  <span className={`iv-cap iv-cap--${j.cap}`}>{tx(j.capL, ui)}</span>
                  <span className="jr-go" aria-hidden>{ui === 'ar' ? '←' : '→'}</span>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>


      <section className="sec" aria-label={tx({ ar: 'التكامل والأثر', en: 'Integration and impact' }, ui)}>
        <div className="ivr-wrap ivr-wrap--wide duo">
          <div className="panel">
            <p className="sec-eyebrow" style={{ margin: 0 }}>{tx({ ar: 'التكامل', en: 'Integration' }, ui)}</p>
            <h3>{tx({ ar: 'يبقى المشغّل على بنيته الحالية', en: 'The operator keeps its infrastructure' }, ui)}</h3>
            <p>{tx({ ar: 'يدخل حيّاك بين الهاتف والأنظمة القائمة، ويصل إليها عبر محوّلات محكومة.', en: 'HAYYAK sits between telephony and existing systems, reaching them through controlled adapters.' }, ui)}</p>
            <div className="flow">
              <span>{tx({ ar: 'الهاتف / IVR', en: 'Telephony / IVR' }, ui)}</span><em aria-hidden>{ui === 'ar' ? '←' : '→'}</em>
              <span className="is-us">{tx({ ar: 'حيّاك', en: 'HAYYAK' }, ui)}</span><em aria-hidden>{ui === 'ar' ? '←' : '→'}</em>
              <span>{tx({ ar: 'العملاء · الفوترة · الشبكة · الشرائح', en: 'CRM · Billing · Network · SIM' }, ui)}</span>
            </div>
            <a className="ivr-link" href="#/integrate">{tx({ ar: 'استكشف البنية والمراحل ←', en: 'Explore the architecture and phases →' }, ui)}</a>
          </div>
          <div className="panel">
            <p className="sec-eyebrow" style={{ margin: 0 }}>{tx({ ar: 'الأثر', en: 'Impact' }, ui)}</p>
            <h3>{tx({ ar: 'الفجوة التي نستهدفها', en: 'The gap we target' }, ui)}</h3>
            <div className="stat-row">
              <div className="stat"><b dir="ltr">$8.01</b><span>{tx({ ar: 'تواصل مع موظف', en: 'per live-agent contact' }, ui)}</span></div>
              <div className="stat"><b dir="ltr">$0.10</b><span>{tx({ ar: 'خدمة ذاتية', en: 'per self-service contact' }, ui)}</span></div>
              <div className="stat"><b dir="ltr">9%</b><span>{tx({ ar: 'يحلّون بالخدمة الذاتية كليًا', en: 'fully resolve via self-service' }, ui)}</span></div>
            </div>
            <p className="src">{tx({ ar: 'Gartner 2019 · أرقام عالمية لكل القطاعات، ليست سعودية ولا خاصة بالاتصالات.', en: 'Gartner 2019 · global, cross-industry figures; not Saudi or telecom-specific.' }, ui)}</p>
            <a className="ivr-link" href="#/impact">{tx({ ar: 'احسب الأثر بافتراضاتك ←', en: 'Model the impact with your assumptions →' }, ui)}</a>
          </div>
        </div>
      </section>
      <section className="sec sec--white hm-video" aria-labelledby="h-video" id="watch">
        <div className="ivr-wrap ivr-wrap--wide">
          <div className="sec-head hm-center">
            <p className="sec-eyebrow">{tx({ ar: 'العرض', en: 'Demo' }, ui)}</p>
            <h2 id="h-video">{tx({ ar: 'شاهد حيّاك أثناء العمل.', en: 'See HAYYAK in action.' }, ui)}</h2>
          </div>
          <div className="hm-video-frame"><VideoSlot /></div>
        </div>
      </section>

      <section className="hm-final" aria-labelledby="h-final">
        <div className="ivr-wrap ivr-wrap--wide hm-final-in">
          <h2 id="h-final">{tx({ ar: 'كل اللغات. محادثة واحدة.', en: 'Every language. One conversation.' }, ui)}</h2>
          <p>{tx({ ar: 'جرّب المكالمة بنفسك في دقيقتين، من جوالك أو من هنا.', en: 'Try the call yourself in about two minutes, from your phone or right here.' }, ui)}</p>
          <div className="hero-ctas hm-center-row">
            <a className="ivr-btn hm-btn-gold" href="#/trial">{tx({ ar: 'ابدأ التجربة', en: 'Start trial' }, ui)}</a>
            <a className="ivr-btn hm-btn-line" href="#/watch">{tx({ ar: 'شاهد العرض', en: 'Watch demo' }, ui)}</a>
          </div>
        </div>
      </section>
    </Shell>
  )
}
