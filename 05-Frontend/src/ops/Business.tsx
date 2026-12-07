// The operator's business case, on screen: who pays, what it saves, and when it pays back.
// Every figure is the team's own (00-Idea/Hayyak-Report-SYNTRA.pdf, same as the pitch deck) or Gartner's, and labelled:
// the 0.3 contacts avoided per line is the report's key assumption, to be measured in the pilot. The calculator only
// multiplies those inputs; it predicts nothing on its own.
import { useState } from 'react'

const FEE = 3          // SAR per visitor line, operator pays (report: 2–4 SAR, 3 base)
const LIVE = 30        // SAR per human contact: Gartner 2019, USD 8.01 at 3.75
const SELF = 0.4       // SAR per self-service contact: Gartner 2019, USD 0.10 at 3.75
const AVOID = 0.3      // human contacts avoided per line: report §11, the key assumption

const n = (v: number) => Math.round(v).toLocaleString('en')

export default function Business() {
  const [lines, setLines] = useState(100_000)
  const [avoid, setAvoid] = useState(AVOID)
  const fees = lines * FEE
  const saved = lines * avoid * (LIVE - SELF)
  const roi = fees ? saved / fees : 0
  const breakEven = FEE / (LIVE - SELF) // contacts per line
  return (
    <div className="biz">
      <section className="ops-panel biz-model" aria-labelledby="biz-who">
        <h2 id="biz-who">من يدفع، ولماذا يتبنّاه المشغّل</h2>
        <ol className="biz-flow">
          <li><b>المشغّل يدفع</b><span>{FEE} ريال لكل خط زائر (النطاق 2–4 ريال)</span></li>
          <li><b>حيّاك يحل قبل الاتصال</b><span>تشخيص وطلب موافقة وإرشاد بلغة الزائر، دون موظف</span></li>
          <li><b>المشغّل يوفّر</b><span>كل تواصل بشري يُتجنّب ≈ {LIVE} ريال، مقابل {SELF} للخدمة الذاتية</span></li>
          <li><b>الجهات المستضيفة</b><span>اشتراك الحملة 6,000 ريال سنوياً للوحة المستضيف</span></li>
        </ol>
        <p className="biz-break">
          نقطة التعادل: تواصل بشري واحد يُتجنّب لكل <b>{Math.round(1 / breakEven)}</b> خطوط. افتراض الخطة: {AVOID} لكل خط، أي نحو <b>{(AVOID * (LIVE - SELF) / FEE).toFixed(1)}×</b> عائد على الرسم.
        </p>
      </section>

      <section className="ops-panel biz-calc" aria-labelledby="biz-calc">
        <h2 id="biz-calc">احسبها لشبكتك</h2>
        <label className="biz-input">
          <span>خطوط الزوار في السنة</span>
          <input type="range" min={10_000} max={2_000_000} step={10_000} value={lines} onChange={(e) => setLines(Number(e.target.value))} />
          <output dir="ltr">{n(lines)}</output>
        </label>
        <label className="biz-input">
          <span>تواصل بشري يُتجنّب لكل خط</span>
          <input type="range" min={0.05} max={0.6} step={0.05} value={avoid} onChange={(e) => setAvoid(Number(e.target.value))} />
          <output dir="ltr">{avoid.toFixed(2)}</output>
        </label>
        <dl className="biz-out">
          <div><dt>رسوم حيّاك</dt><dd dir="ltr">{n(fees)} <small>SAR</small></dd></div>
          <div><dt>تكلفة دعم تُتجنّب</dt><dd dir="ltr">{n(saved)} <small>SAR</small></dd></div>
          <div className={saved - fees >= 0 ? 'biz-pos' : 'biz-neg'}><dt>الصافي للمشغّل</dt><dd dir="ltr">{n(saved - fees)} <small>SAR</small></dd></div>
          <div><dt>العائد</dt><dd dir="ltr">{roi.toFixed(1)}×</dd></div>
        </dl>
        <p className="biz-src">
          المصادر: تكلفة التواصل من استطلاع Gartner لقادة خدمة العملاء 2019 (8.01 دولار مباشر، 0.10 ذاتي، بسعر 3.75). الرسم و{AVOID} تواصل لكل خط من ملف المشروع؛
          الرقم الأخير افتراض يُقاس في التجربة الميدانية مع المشغّل. الحاسبة تضرب المدخلات فقط ولا تتنبأ.
        </p>
      </section>

      <section className="ops-panel biz-scale" aria-labelledby="biz-scale">
        <h2 id="biz-scale">كيف يتوسع</h2>
        <ul>
          <li><b>ثلاثة مستويات تكامل،</b> أولها لا يحتاج أي تكامل مع المشغّل: لوحة الجهة المستضيفة ومحادثة الزائر تعملان من اليوم الأول.</li>
          <li><b>أي مشغّل:</b> النموذج لا يرتبط بشبكة واحدة؛ الحملة التجريبية على الخريطة تجمع خطوط stc وموبايلي وزين وفيرجن (بيانات محاكاة).</li>
          <li><b>أي زائر:</b> سياح ومعتمرون وحجاج من أكثر من 165 جنسية، بلغتهم.</li>
        </ul>
      </section>
    </div>
  )
}
