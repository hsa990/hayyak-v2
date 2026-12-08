// #/integrate  How HAYYAK sits on top of an operator's existing systems. Each block says honestly what exists:
// built in this prototype, simulated (our operator simulator), or proposed for production.
import { useState } from 'react'
import { tx, useLang, type L } from './Shell'
import AppShell from './AppShell'

type Cap = 'built' | 'sim' | 'proposed'
type Node = { id: string; name: L; cap: Cap; capL: L; core?: boolean; role: L; method: L; now: L; prod: L; sec: L }

const CAP_L: Record<Cap, L> = {
  built: { ar: 'مبني ومُختبر', en: 'Built & tested' },
  sim: { ar: 'تكامل محاكى', en: 'Simulated integration' },
  proposed: { ar: 'مقترح للإنتاج', en: 'Proposed for production' },
}

const TELEPHONY: Node[] = [
  { id: 'ivr', name: { ar: 'الهاتف والرد الآلي الحالي', en: 'Existing telephony & IVR' }, cap: 'proposed', capL: CAP_L.proposed,
    role: { ar: 'يستقبل المكالمة كما اليوم، ثم يمرّرها لحيّاك بدل شجرة القوائم.', en: 'Receives the call as today, then routes it to HAYYAK instead of the menu tree.' },
    method: { ar: 'تحويل SIP أو نقطة دخول في منصة الاتصال الحالية؛ لا استبدال للمقسم.', en: 'SIP transfer or an entry point in the current contact platform; the switch is not replaced.' },
    now: { ar: 'غير موصول. في النموذج تبدأ المكالمة في المتصفح (#/call).', en: 'Not connected. In the prototype the call starts in the browser (#/call).' },
    prod: { ar: 'ربط SIP/RTP، أرقام اختبار، توجيه تدريجي لنسبة من المكالمات.', en: 'SIP/RTP trunk, test numbers, gradual routing of a share of calls.' },
    sec: { ar: 'تشفير الصوت أثناء النقل، وعدم تسجيل المكالمات دون سياسة المشغّل.', en: 'Encrypted media in transit; no call recording outside the operator\'s policy.' } },
  { id: 'queue', name: { ar: 'طابور الموظفين', en: 'Human agent queue' }, cap: 'proposed', capL: CAP_L.proposed,
    role: { ar: 'يستقبل المكالمات المحوّلة مع ملخصها.', en: 'Receives transferred calls with their summary.' },
    method: { ar: 'تكامل مع موزع المكالمات (ACD) لدى المشغّل ونافذة الموظف.', en: 'Integration with the operator\'s ACD and agent desktop.' },
    now: { ar: 'التسليم يعمل بين نافذتين في نفس المتصفح (#/agent)، ليس عبر طابور حقيقي.', en: 'Handoff works between two windows of the same browser (#/agent), not through a real queue.' },
    prod: { ar: 'ربط بالطابور، حالة توفر الموظفين، نقل السياق بمعرّف المكالمة.', en: 'Queue link, agent availability, context passed by call id.' },
    sec: { ar: 'يرى الموظف ما يلزم للحالة فقط.', en: 'Agents see only what the case needs.' } },
]

const CORE: Node[] = [
  { id: 'voice', core: true, name: { ar: 'بوابة الصوت', en: 'Voice gateway' }, cap: 'built', capL: { ar: 'مبني · صوت ElevenLabs', en: 'Built · ElevenLabs voice' },
    role: { ar: 'تحويل الكلام إلى نص والرد صوتيًا بلغة المتصل.', en: 'Speech to text, and spoken replies in the caller\'s language.' },
    method: { ar: 'محرك كلام قابل للاستبدال خلف واجهة واحدة.', en: 'A replaceable speech engine behind one interface.' },
    now: { ar: 'جمل مسجّلة وصوت ElevenLabs الحي عبر الخادم (OmniVoice احتياطًا)، والتعرّف على الكلام في المتصفح أو على الخادم، مع إدخال مكتوب.', en: 'Recorded lines and live ElevenLabs voice through the server (OmniVoice as fallback), speech recognition in the browser or on the server, plus typed input.' },
    prod: { ar: 'محرك كلام بجودة الهاتف (8kHz) ولهجات المنطقة، واختبار كل لغة بجمل حقيقية.', en: 'Telephony-grade (8 kHz) speech engine, regional accents, every language tested with real sentences.' },
    sec: { ar: 'لا بصمة صوتية ولا تحقق هوية بالصوت.', en: 'No voiceprints, no voice identity verification.' } },
  { id: 'lang', core: true, name: { ar: 'اكتشاف اللغة واللغة المفضلة', en: 'Language detection & preferred language' }, cap: 'built', capL: CAP_L.built,
    role: { ar: 'يحدد لغة المتصل ويتكيف إن غيّرها، ويترجم للفريق بالعربية.', en: 'Identifies the caller\'s language, adapts if it changes, and translates for the team into Arabic.' },
    method: { ar: 'قواعد على النص ولغة الملف، والترجمة عبر الخادم مع بدائل جاهزة.', en: 'Rules on the text and the profile language; translation through the server with prepared fallbacks.' },
    now: { ar: 'العربية والإنجليزية والأردية والإندونيسية.', en: 'Arabic, English, Urdu and Indonesian.' },
    prod: { ar: 'إضافة لغة فقط بعد اختبارها بجمل حقيقية.', en: 'A language is added only after it is tested with real sentences.' },
    sec: { ar: 'مفاتيح الذكاء الاصطناعي على الخادم فقط.', en: 'AI keys stay on the server only.' } },
  { id: 'orch', core: true, name: { ar: 'تنسيق ذكاء اصطناعي محكوم', en: 'Controlled AI orchestration' }, cap: 'built', capL: CAP_L.built,
    role: { ar: 'يقرر الخطوة التالية من قائمة أدوات مسموحة فقط.', en: 'Decides the next step from an allow-list of tools only.' },
    method: { ar: 'سير عمل بقواعد لكل طلب؛ النموذج اللغوي يصوغ النص الحر فقط ولا يخترع أسعارًا.', en: 'Rule-based workflow per request; the language model only phrases free text and never invents prices.' },
    now: { ar: 'يعمل دون إنترنت ودون مفتاح نموذج لغوي.', en: 'Runs with no internet and no LLM key.' },
    prod: { ar: 'سير عمل قابل للإعداد لكل مشغّل، ومراجعة لكل أداة قبل تفعيلها.', en: 'Configurable workflows per operator; each tool reviewed before it is enabled.' },
    sec: { ar: 'لا إجراء دون «نعم» صريحة من المتصل، وكل إجراء مسجّل.', en: 'No action without the caller\'s explicit yes; every action is logged.' } },
  { id: 'ctx', core: true, name: { ar: 'سياق المتصل', en: 'Caller context' }, cap: 'built', capL: { ar: 'مبني · بيانات محاكاة', en: 'Built · simulated data' },
    role: { ar: 'يقرأ حالة الخط والرصيد والأعطال المعروفة أثناء الكلام.', en: 'Reads line status, credit and known outages while the caller talks.' },
    method: { ar: 'استعلامات قراءة فقط عبر طبقة التكامل.', en: 'Read-only queries through the integration layer.' },
    now: { ar: 'من محاكي المشغّل، برقم المتصل.', en: 'From the operator simulator, by the caller\'s number.' },
    prod: { ar: 'واجهات المشغّل الفعلية، بأقل البيانات اللازمة.', en: 'The operator\'s real APIs, with the minimum data needed.' },
    sec: { ar: 'لا رصيد يظهر دون موافقة؛ وفق نظام حماية البيانات الشخصية.', en: 'No balance shown without consent; aligned with the PDPL.' } },
  { id: 'verify', core: true, name: { ar: 'التحقق من النتيجة', en: 'Outcome verification' }, cap: 'built', capL: CAP_L.built,
    role: { ar: 'بعد أي إجراء يعيد قراءة الخط؛ لا يُحتسب حلًّا دون ذلك.', en: 'After any action it re-reads the line; nothing counts as resolved without that.' },
    method: { ar: 'نفس استعلامات السياق بعد الإجراء.', en: 'The same context queries after the action.' },
    now: { ar: 'مطبق على الإجراءات والتذاكر في الخادم.', en: 'Enforced for actions and tickets on the server.' },
    prod: { ar: 'نفس القاعدة مع أنظمة المشغّل الفعلية.', en: 'The same rule against the operator\'s real systems.' },
    sec: { ar: 'سجل تدقيق لكل حل.', en: 'An audit trail for every resolution.' } },
  { id: 'desk', core: true, name: { ar: 'مساحة الموظف مع الترجمة الحية', en: 'AI-assisted agent workspace' }, cap: 'built', capL: { ar: 'مبني · بالتناوب', en: 'Built · turn-based' },
    role: { ar: 'يستلم الموظف الحالة كاملة ويتحدث بالعربية مع المتصل بلغته.', en: 'The agent receives the whole case and talks in Arabic with the caller in their language.' },
    method: { ar: 'نافذة ويب تعمل بجانب أدوات الموظف الحالية.', en: 'A web panel next to the agent\'s current tools.' },
    now: { ar: 'ترجمة بالتناوب بين نافذتين في نفس المتصفح.', en: 'Turn-based translation between two windows of the same browser.' },
    prod: { ar: 'ربط بالمكالمة الفعلية عبر منصة الاتصال.', en: 'Bound to the real call through the contact platform.' },
    sec: { ar: 'الترجمة على الخادم، دون حفظ الصوت.', en: 'Translation on the server; audio is not stored.' } },
  { id: 'tickets', core: true, name: { ar: 'التذاكر والمتابعة', en: 'Ticketing & follow-up' }, cap: 'built', capL: { ar: 'مبني · الرسائل محاكاة', en: 'Built · messages simulated' },
    role: { ar: 'تذكرة مكتملة تلقائيًا بالأولوية والقسم، وتحديثات بلغة العميل.', en: 'A pre-filled ticket with priority and department; updates in the customer\'s language.' },
    method: { ar: 'تذاكر حيّاك تُزامن مع نظام تذاكر المشغّل.', en: 'HAYYAK tickets synchronised with the operator\'s ticketing system.' },
    now: { ar: 'تذاكر حقيقية على خادم النموذج (#/tickets)؛ الرسائل لا تُرسل فعليًا.', en: 'Real tickets on the prototype server (#/tickets); messages are not actually sent.' },
    prod: { ar: 'مزامنة ثنائية مع نظام المشغّل وبوابة الرسائل.', en: 'Two-way sync with the operator\'s system and messaging gateway.' },
    sec: { ar: 'منع التكرار وسجل لكل تغيير حالة.', en: 'Duplicate prevention and a log of every status change.' } },
]

const SYSTEMS: Node[] = [
  { id: 'crm', name: { ar: 'إدارة العملاء (CRM)', en: 'CRM' }, cap: 'sim', capL: CAP_L.sim,
    role: { ar: 'ملف العميل ولغته المفضلة وتواصله السابق.', en: 'Customer profile, preferred language, previous contacts.' },
    method: { ar: 'محوّل REST للقراءة.', en: 'Read-only REST adapter.' }, now: { ar: 'بيانات وهمية في محاكي المشغّل.', en: 'Fictional data in the operator simulator.' },
    prod: { ar: 'محوّل لكل مشغّل.', en: 'One adapter per operator.' }, sec: { ar: 'أقل قدر من البيانات الشخصية.', en: 'Minimum personal data.' } },
  { id: 'billing', name: { ar: 'الفوترة والرصيد', en: 'Billing & credit' }, cap: 'sim', capL: CAP_L.sim,
    role: { ar: 'الرصيد والباقة، والشحن بموافقة العميل.', en: 'Credit and plan; top-ups on the customer\'s yes.' },
    method: { ar: 'محوّل للقراءة والإجراءات المصرّح بها.', en: 'Adapter for reads and authorised actions.' }, now: { ar: 'محاكي المشغّل (/operator).', en: 'Operator simulator (/operator).' },
    prod: { ar: 'واجهة المشغّل مع حدود للمبالغ.', en: 'The operator\'s API with amount limits.' }, sec: { ar: 'لا أسعار مخترعة؛ الأسعار من المشغّل فقط.', en: 'No invented prices; prices come from the operator only.' } },
  { id: 'net', name: { ar: 'حوادث الشبكة', en: 'Network incidents' }, cap: 'sim', capL: CAP_L.sim,
    role: { ar: 'الأعطال المعروفة وحالة جلسة البيانات وإعادة التسجيل.', en: 'Known outages, data-session state and re-registration.' },
    method: { ar: 'محوّل لأنظمة إدارة الشبكة.', en: 'Adapter to network management systems.' }, now: { ar: 'محاكاة (/netsim).', en: 'Simulated (/netsim).' },
    prod: { ar: 'تغذية الأعطال حسب الموقع.', en: 'Outage feed by location.' }, sec: { ar: 'قراءة فقط، عدا إجراءات مصرّح بها.', en: 'Read-only except authorised actions.' } },
  { id: 'sim', name: { ar: 'الشرائح والتفعيل', en: 'SIM & activation' }, cap: 'sim', capL: CAP_L.sim,
    role: { ar: 'حالة التسجيل والتفعيل.', en: 'Registration and activation state.' },
    method: { ar: 'محوّل للقراءة.', en: 'Read adapter.' }, now: { ar: 'محاكي المشغّل.', en: 'Operator simulator.' },
    prod: { ar: 'واجهة المشغّل.', en: 'The operator\'s API.' }, sec: { ar: 'لا يجمع حيّاك بصمات ولا جوازات ولا يتحقق من الهوية.', en: 'HAYYAK never collects biometrics or passports, and never verifies identity.' } },
  { id: 'kb', name: { ar: 'قاعدة المعرفة', en: 'Knowledge base' }, cap: 'proposed', capL: CAP_L.proposed,
    role: { ar: 'إجابات معتمدة من المشغّل.', en: 'Operator-approved answers.' },
    method: { ar: 'استرجاع من محتوى معتمد فقط.', en: 'Retrieval from approved content only.' }, now: { ar: 'نصوص جاهزة في سيناريوهات العرض.', en: 'Prepared lines in the demo scenarios.' },
    prod: { ar: 'فهرسة محتوى المشغّل ومراجعته.', en: 'Index and review the operator\'s content.' }, sec: { ar: 'لا إجابة خارج المحتوى المعتمد.', en: 'No answers outside approved content.' } },
  { id: 'msg', name: { ar: 'بوابات الرسائل', en: 'Messaging gateways' }, cap: 'proposed', capL: CAP_L.proposed,
    role: { ar: 'رسائل المتابعة بلغة العميل.', en: 'Follow-up messages in the customer\'s language.' },
    method: { ar: 'SMS أو واتساب عبر بوابة المشغّل.', en: 'SMS or WhatsApp through the operator\'s gateway.' }, now: { ar: 'تُصاغ الرسائل وتُعرض كمحاكاة؛ لا يُرسل شيء.', en: 'Messages are drafted and shown as simulated; nothing is sent.' },
    prod: { ar: 'ربط البوابة وتقارير التسليم.', en: 'Gateway link and delivery reports.' }, sec: { ar: 'موافقة العميل على قناة التواصل.', en: 'Customer consent for the channel.' } },
]

const ALL = [...TELEPHONY, ...CORE, ...SYSTEMS]

const PHASES: { n: L; t: L; d: L }[] = [
  { n: { ar: 'المرحلة 1', en: 'Phase 1' }, t: { ar: 'تجربة محكومة', en: 'Controlled pilot' }, d: { ar: 'طلبات مختارة (الإنترنت، الرصيد، الشريحة) ولغات معتمدة، على نسبة صغيرة من المكالمات.', en: 'Selected requests (internet, credit, SIM) and approved languages, on a small share of calls.' } },
  { n: { ar: 'المرحلة 2', en: 'Phase 2' }, t: { ar: 'توسع بالأدلة', en: 'Expand on evidence' }, d: { ar: 'طلبات ولغات أكثر بقدر جودة الحلول المُتحقق منها ونتائج التشغيل، وإضافة الرعاية الاستباقية.', en: 'More requests and languages as verified-resolution quality and operating results allow; add proactive care.' } },
  { n: { ar: 'المرحلة 3', en: 'Phase 3' }, t: { ar: 'واجهة خدمة العملاء', en: 'The customer-service front door' }, d: { ar: 'حيّاك نقطة الدخول الصوتية الأساسية، مع بقاء البنية الحالية للمشغّل.', en: 'HAYYAK becomes the main voice front door, with the operator\'s infrastructure unchanged.' } },
]

const SCALE: L[] = [
  { ar: 'محوّل لكل مشغّل', en: 'One adapter per operator' },
  { ar: 'سير عمل قابل للإعداد', en: 'Configurable service workflows' },
  { ar: 'لغات تُضاف بعد اختبارها', en: 'Languages added once tested' },
  { ar: 'مزوّد ذكاء اصطناعي قابل للاستبدال', en: 'Replaceable AI providers' },
  { ar: 'عزل بيانات كل مشغّل', en: 'Tenant isolation per operator' },
]

function NodeBtn({ n, sel, onSel }: { n: Node; sel: boolean; onSel: () => void }) {
  const ui = useLang()
  return (
    <button type="button" className={n.core ? 'node node--core' : 'node'} aria-pressed={sel} onClick={onSel}>
      <b>{tx(n.name, ui)}</b>
      <span className={`iv-cap iv-cap--${n.cap}`}>{tx(n.capL, ui)}</span>
    </button>
  )
}

const ARROW = <div className="arch-arrow" aria-hidden><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M2 8h11M9 4l4 4-4 4" /></svg></div>

export default function Integrate() {
  const ui = useLang()
  const [sel, setSel] = useState('orch')
  const n = ALL.find((x) => x.id === sel)!
  return (
    <AppShell active="integrate" title={{ ar: 'التكامل', en: 'Integrations' }} legacy>
      <div className="ws ivr-wrap ivr-wrap--wide">
        <div className="ws-head">
          <div>
            <h1>{tx({ ar: 'يتكامل مع ما لدى المشغّل، ولا يستبدله', en: 'Integrates with what the operator has. Replaces nothing.' }, ui)}</h1>
            <p>{tx({ ar: 'اختر أي جزء لترى مسؤوليته، وطريقة التكامل المقترحة، وحالته في النموذج، ومتطلبات الإنتاج والأمان.', en: 'Select any block to see its responsibility, proposed integration method, prototype status, production requirements and security.' }, ui)}</p>
          </div>
        </div>
        <div className="arch-legend">
          {(['built', 'sim', 'proposed'] as Cap[]).map((c) => <span key={c} className={`iv-cap iv-cap--${c}`}>{tx(CAP_L[c], ui)}</span>)}
        </div>
        <div className="int-grid">
          <div className="iv-arch">
            <div className="arch-col">
              <h3>{tx({ ar: 'المشغّل اليوم', en: 'Operator today' }, ui)}</h3>
              {TELEPHONY.map((x) => <NodeBtn key={x.id} n={x} sel={sel === x.id} onSel={() => setSel(x.id)} />)}
            </div>
            {ARROW}
            <div className="arch-col">
              <h3>{tx({ ar: 'حيّاك', en: 'HAYYAK' }, ui)}</h3>
              {CORE.map((x) => <NodeBtn key={x.id} n={x} sel={sel === x.id} onSel={() => setSel(x.id)} />)}
            </div>
            {ARROW}
            <div className="arch-col">
              <h3>{tx({ ar: 'طبقة التكامل ← أنظمة المشغّل', en: 'Integration layer → operator systems' }, ui)}</h3>
              {SYSTEMS.map((x) => <NodeBtn key={x.id} n={x} sel={sel === x.id} onSel={() => setSel(x.id)} />)}
            </div>
          </div>
          <div className="int-sticky">
            <section className="ws-card detail" aria-live="polite" aria-labelledby="node-h">
              <span className={`iv-cap iv-cap--${n.cap}`} style={{ justifySelf: 'start' }}>{tx(n.capL, ui)}</span>
              <h2 id="node-h">{tx(n.name, ui)}</h2>
              <dl>
                <dt>{tx({ ar: 'المسؤولية', en: 'Responsibility' }, ui)}</dt><dd>{tx(n.role, ui)}</dd>
                <dt>{tx({ ar: 'طريقة التكامل', en: 'Integration method' }, ui)}</dt><dd>{tx(n.method, ui)}</dd>
                <dt>{tx({ ar: 'في النموذج الآن', en: 'In the prototype now' }, ui)}</dt><dd>{tx(n.now, ui)}</dd>
                <dt>{tx({ ar: 'للإنتاج', en: 'For production' }, ui)}</dt><dd>{tx(n.prod, ui)}</dd>
                <dt>{tx({ ar: 'الأمان والخصوصية', en: 'Security & privacy' }, ui)}</dt><dd>{tx(n.sec, ui)}</dd>
              </dl>
            </section>
          </div>
        </div>

        <h2 style={{ fontSize: 22, margin: '40px 0 0', color: 'var(--forest-deep)' }}>{tx({ ar: 'خطة التبني لدى المشغّل', en: 'Operator adoption' }, ui)}</h2>
        <div className="phases">
          {PHASES.map((p, i) => (
            <div className="phase" key={i}>
              <span className="phase-n">{tx(p.n, ui)}</span>
              <h3>{tx(p.t, ui)}</h3>
              <p>{tx(p.d, ui)}</p>
            </div>
          ))}
        </div>
        <div className="ws-card" style={{ marginTop: 16, padding: '14px 16px', display: 'flex', flexWrap: 'wrap', gap: '8px 20px', alignItems: 'center', fontSize: 14 }}>
          <b>{tx({ ar: 'كيف يتوسع', en: 'How it scales' }, ui)}</b>
          {SCALE.map((s, i) => <span key={i} style={{ color: 'var(--text-2)' }}>{tx(s, ui)}</span>)}
        </div>
      </div>
    </AppShell>
  )
}
