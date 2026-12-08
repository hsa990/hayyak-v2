# Judge Q&A: HAYYAK by SYNTRA (v2, IVR add-on)

> Replaces the visitor-SIM answers in `../JUDGE_QA.md` for the v2 pitch. Every answer **under 30 seconds**:
> the first sentence answers, the rest is detail if asked.
> **Numbers rule:** the only figure we use is Gartner 2019 (global, cross-industry): about **$0.10** per self-service
> contact vs **$8.01** per live-agent contact, and only **9%** of customers fully resolve through self-service.
> Always say "global, all industries", never "Saudi telecom".
> Items marked **[TO CONFIRM]** must be checked before they are said as fact.

## Who answers
| Topic | Answers |
|---|---|
| Problem, business model, pricing, roadmap | Riyadh |
| AI, language detection, voice, translation | Riyadh (owns agent/voice now) · Khalid |
| Backend, tickets, integration with operator systems | Obai |
| Screens, agent desk, dashboard | Hisham |
| Languages tested, brand | Yasser |

## Built vs simulated vs roadmap (say this when in doubt)
| | |
|---|---|
| **Built and tested** | Call screen and agent desk; line lookup and consented action with verification on the operator **simulator**; ticket life cycle and duplicate prevention in the backend; rules engine that runs **offline** **[TO CONFIRM each against the final demo build]** |
| **Simulated** | Operator systems (CRM, billing, network incidents, SIM actions); follow-up SMS/WhatsApp; the phone line (voice runs in the **browser**, not SIP) |
| **Roadmap** | SIP integration with the operator's IVR; real operator APIs through an adapter; in-Kingdom hosted speech and language models; proactive outage notifications (**Phase 2**) |

---

## 1. Privacy and PDPL

**Q: How do you handle personal data under Saudi PDPL?**
> نجمع أقل ما يمكن: رقم الخط، لغته، حالة الخط، والمشكلة. لا جوازات، ولا بصمات، ولا تحقق هوية من طرفنا. البيانات تبقى عند المشغّل، ونحن نقرأ ما نحتاجه وقت المكالمة فقط، وكل إجراء له سجل تدقيق. وقبل أي تجربة أولية نراجع الامتثال مع مسؤول حماية البيانات عند المشغّل.

Detail if asked:
- The operator stays in control of its customers' data; HAYYAK is an add-on that processes it for the call. **[TO CONFIRM the exact PDPL roles with a legal reviewer; do not quote article numbers]**
- Hosting inside the Kingdom for production. Obai's voice plan uses open, self-hostable models (speech-to-text, language model, text-to-speech), which allows in-Kingdom hosting. **[TO CONFIRM the hosting provider]**
- **Be honest if asked about the prototype:** when a translation key is configured, the prototype's live translation calls an external cloud model. Production would use an in-Kingdom or operator-approved engine.
- Consent: no action on the line (and nothing involving money) without the caller's explicit "yes".
- Sensitive actions (SIM swap, ownership change) stay with the operator's own verification. We do not do identity verification.

**Q: Do you record calls?**
> في النموذج الأولي لا نسجّل الصوت؛ نحفظ نص المحادثة وملخّصها داخل الحالة حتى لا يعيد العميل قصته. في الإنتاج، سياسة التسجيل والاحتفاظ يحددها المشغّل وفق أنظمته. **[TO CONFIRM against the demo build]**

## 2. Hallucination and control

**Q: What stops the AI from making things up or doing something wrong?**
> حيّاك ليس وكيلًا حرًّا؛ هو سير عمل مقيّد. لا ينفّذ إلا إجراءات محددة مسبقًا يوافق عليها المشغّل، وبعد موافقة صريحة من العميل، ثم يتحقق من النتيجة في نظام المشغّل قبل أن يقول "تم". الأسعار والمعلومات تأتي من بيانات المشغّل، لا من النموذج. وإذا لم يفهم مرتين، يحوّل لموظف.

Detail:
- Every answer about the line comes from operator data (simulated here), not from the model's memory.
- Verification: after acting, HAYYAK re-reads the line. If it is not fixed, it says so and escalates.
- The agent copilot only **suggests**; the human agent decides.
- In translation, the agent sees the caller's **original words** next to the translation, so a bad translation is visible.
- The core flow runs on a rules engine with **no model at all**; the model only improves free-text understanding and translation.

**Q: What if the translation is wrong?**
> الترجمة دورًا بدور، والموظف يرى النص الأصلي مع الترجمة. وإذا تعطلت الترجمة يبقى النص الأصلي، ويُعرض على الموظف الكتابة أو مترجم بشري، ولا تنقطع المكالمة.

## 3. Cost

**Q: How much does it cost the operator?**
> المشغّل يدفع لكل مكالمة محلولة ومتحقَّق منها فقط؛ التحويل للموظف والتذكرة لا يُدفع عنهما. السعر النهائي نحدده في التجربة الأولية بعد قياس تكلفتنا الفعلية: الاتصال، وتحويل الكلام لنص، والنموذج، وتحويل النص لكلام، والتكامل.

Detail:
- Reference point (global, all industries, Gartner 2019): about $8.01 per live-agent contact vs about $0.10 per self-service contact, but only 9% fully resolve through self-service. Our job is to raise the share that is really resolved, and verify it.
- **Do not** give a per-call price or a measured savings figure: we have not measured our own cost yet.
- If they push on return: open `#/impact`. It is a payback **projection**, not a measurement. Every input (call volume, eligible share, resolution rate, fee, our cost, setup) is a labelled assumption the operator edits, and only verified resolutions count as savings. The only sourced number in it is Gartner 2019's $8.01 per live-agent contact (global, cross-industry).
> إن سُئلتم عن العائد: "هذا نموذج استرداد، لا قياس. كل رقم فيه افتراض معلن يعدّله المشغّل بأرقامه، والمصدر الوحيد Gartner 2019. والتوفير يُحسب من الحل المتحقَّق منه فقط."

**Q: What does it cost you to run?**
> لم نقِس تكلفة التشغيل في الإنتاج بعد، ولن نخمّن رقمًا. مكوّناتها معروفة (الاتصال، الكلام، النموذج، التكامل)، ونقيسها في التجربة الأولية قبل تحديد السعر.

## 4. Integration with operator systems

**Q: Do you replace our IVR or call center?**
> لا. حيّاك إضافة فوق الرد الآلي الحالي (IVR / SIP). المشغّل يبقي شبكته وأنظمته وموظفيه. نبدأ بقاعدة توجيه واحدة ترسل شريحة من المكالمات، مثل أعطال الإنترنت، إلى حيّاك.

Detail:
- **Inbound:** the operator's IVR / contact-centre platform transfers the call to HAYYAK over SIP with the call context. **[Roadmap: not built; the demo voice runs in the browser]**
- **Operator systems:** one adapter per operator to CRM, billing, network incidents and SIM actions (REST APIs and events). TM Forum Open APIs where the operator has them. **[TO CONFIRM per operator]** In the prototype, our operator simulator plays that role.
- **Hand-off:** into the operator's existing agent queue, with the case attached (summary, original words, what was tried).
- **Tickets:** in production, into the operator's own ticketing system. In the prototype, our backend's ticket module.

**Q: How long would integration take?**
> يعتمد على واجهات المشغّل. نبدأ بتجربة أولية محدودة: قاعدة توجيه واحدة، ومحوّل لأنظمة القراءة الأساسية. لا نعطي مدة قبل الاطلاع على أنظمة المشغّل. **[TO CONFIRM; do not promise weeks]**

## 5. Difference from global vendors

**Q: Big vendors already sell AI voice bots. Why you?**
> لا ندّعي أن الذكاء الاصطناعي أو اللغات وحدها تميزنا. ميزتنا مجموعة أشياء معًا ومصممة للاتصالات: سياق المتصل من بيانات المشغّل قبل أن يتكلم، وإجراءات بموافقة ثم تحقق من النتيجة، وعميل بلغته مع موظف عربي بترجمة دورًا بدور، وحالة واحدة تنتقل من الذكاء الاصطناعي إلى الموظف إلى التذكرة دون أن يعيد العميل قصته، وتسعير على الحل المتحقَّق منه فقط، وإمكانية الاستضافة داخل المملكة.

Detail:
- Global contact-centre platforms and regional Arabic voice bots exist. **[TO CONFIRM named competitors' capabilities before naming any]** Do not claim they "can't" do something.
- Our focus: expatriate customers who don't speak Arabic or English well, served by Arabic-speaking agents, which is a Saudi-specific need.

## 6. Pay per resolved call

**Q: Why should we pay per resolved call?**
> لأنك تدفع مقابل النتيجة فقط. التحويل والتذكرة لا يُحتسبان، والحل يُحسب فقط بعد التحقق من نظامك أنت. هذا يجعل المخاطرة علينا لا عليك، ويجعل الرقم قابلًا للتدقيق.

**Q: Who decides what "resolved" means?**
> يُتفق عليه مع المشغّل قبل التجربة الأولية: مثلًا، تحقّقنا من حالة الخط بعد الإجراء، ولم يتصل العميل بنفس المشكلة خلال مدة متفق عليها. **[TO CONFIRM the repeat-call window with the operator]**

**Q: Doesn't that push you to avoid hand-offs?**
> لا، لأن التحويل لا يُخصم منا ولا يُحسب علينا حلًّا كاذبًا: التحقق من نظام المشغّل يمنع أن نسمّي مكالمة غير محلولة "محلولة". وعند الشك مرتين يحوّل حيّاك للموظف دائمًا.

## 7. Other likely questions

**Q: Which languages work?**
> في العرض: العربية والإنجليزية والأردية والإندونيسية. لا نعلن لغة إلا بعد اختبارها بجمل حقيقية ومراجعة متحدث أصلي. **(Say only the languages marked ✅ in `06-Demo/LANGUAGE_QA.md`; today none are.)**

**Q: Is the translation simultaneous?**
> لا، دورًا بدور: يتكلم طرف، ثم تظهر الترجمة وتُقرأ، ثم يرد الطرف الآخر. هذا أدق وأسهل للتحقق في مكالمات الخدمة.

**Q: Does it work without internet?**
> المسار الأساسي يعمل دون إنترنت ودون مفتاح نموذج: محرك القواعد ومحاكي المشغّل. التعرّف على الكلام في المتصفح والترجمة الحية يحتاجان اتصالًا في النموذج الحالي.

**Q: What about proactive outage messages?**
> المرحلة الثانية: نفس المحرك يرسل للعميل بلغته قبل أن يتصل. غير مبني في النموذج الحالي.
