# Pitch script in Saudi dialect: HAYYAK by SYNTRA

> The whole 6-minute talk, slide by slide, in natural Saudi Arabic. Technical and business terms stay in English (IVR, CRM, MVNO).
> Matches the deck (`HAYYAK-by-SYNTRA-pitch.pptx`), the click-by-click flow in `DEMO_SCRIPT.md`, and the answers in `JUDGE_QA.md`.
> **Rules kept:**
> - The only numbers are Gartner 2019 (global, cross-industry).
> - Operator systems are simulated.
> - Translation is turn-based.
> - No partner names.

## Timing
| Part | Time | Running total |
|---|---|---|
| Slide 1: opening | 0:20 | 0:20 |
| Slide 2: problem | 0:40 | 1:00 |
| Slide 3: how it works | 0:40 | 1:40 |
| Slide 4: impact | 0:25 | 2:05 |
| Slide 5: business | 0:25 | 2:30 |
| Slide 6: live demo | 3:00 | 5:30 |
| Slide 7: close | 0:15 | 5:45 |

That leaves 15 seconds of buffer. Lines in **[brackets]** are stage directions; don't read them aloud.

---

## Slide 1: opening (0:20)
**[Don't start with "السلام عليكم، نحن فريق…". Start straight with the question, then pause.]**

> "خلّوني أبدأ بسؤال: مين فيكم اتصل على خدمة العملاء وسمع: «للعربية اضغط واحد، للإنجليزية اضغط اثنين»؟"
>
> **[Pause 2 seconds. Let the hands go up.]**
>
> "كلنا… وحنا نتكلم عربي.
> إحنا فريق SYNTRA، ومشروعنا **حيّاك**: نشيل تجربة القوائم من الرد الآلي، وأنظمة المشغّل تبقى زي ما هي."

## Slide 2: problem (0:40)
> "تخيّلوا: النت فاصل من الصبح. تتصل. اضغط واحد… اضغط ثلاثة… انتظر.
> وبعد كل هذا يرد عليك موظف ويقول: «هلا، وش مشكلتك؟»… وتعيد القصة من أول.
>
> الحين تخيّلها وأنت **ما تتكلم عربي**."
>
> **[Point at 9%.]**
>
> "حسب Gartner 2019، وهو رقم عالمي لكل القطاعات: بس **9%** من العملاء يحلّون مشكلتهم كاملة بالخدمة الذاتية."
>
> **[Point at $8.01.]**
>
> "والباقي يوصلون للموظف. والتواصل مع موظف يكلّف تقريبًا **8 دولار**، مقابل **10 سنت** للخدمة الذاتية.
> يعني المشكلة مو إن الخدمة الذاتية غالية… **المشكلة إنها ما تحل.**"

## Slide 3: how it works (0:40)
> "حيّاك ما يغيّر البنية. يركب **فوق** الـIVR الموجود.
>
> قبل ما يقول العميل «ألو»، حيّاك يعرف وضع خطه من المشغّل: الرصيد، وهل فيه عطل في منطقته.
> العميل يتكلم بلغته، وحيّاك يعرف اللغة **من كلامه، مو من جنسيته**.
> بعدها ينفّذ إجراء **مصرّح فيه مسبقًا**، وبس بعد ما يقول العميل «إيه» صريحة. وبعد التنفيذ **يتأكد** من النتيجة.
>
> وإذا ما انحلّت؟ يحوّل لموظف عربي، والقصة كاملة قدامه، وبينهم ترجمة دور بدور."
>
> **[Point at the risk box.]**
>
> "وقبل ما تسألونا عن الهلوسة: الذكاء الاصطناعي هنا ما يخترع إجراء ولا سعر. **القواعد هي اللي تقرر**، وعند الشك يحوّل لموظف."

## Slide 4: impact (0:25)
> "ما راح نعطيكم رقم توفير من راسنا.
> عندنا قاعدة وحدة: **ما نحسب حل إلا اللي تحقّقنا منه.** التحويل للموظف مو حل، والتذكرة مو حل.
> وفي التجربة الأولية نقيس ثلاث أشياء: الحل المتحقَّق منه، تكرار الاتصال، ووقت الحل."

## Slide 5: business (0:25)
> "العميل عندنا هو المشغّل، والمشتري إدارة تجربة العملاء.
> نبدأ صغير: قاعدة توجيه وحدة، شريحة وحدة من المكالمات، وهي أعطال النت.
> والمشغّل **يدفع بس على المكالمة اللي انحلّت وتحقّقنا منها.** ما انحلّت؟ ما يدفع.
> وكل مشغّل جديد يحتاج محوّل صغير، مو إعادة بناء.
>
> وبدل الكلام… **خلّونا نوريكم.**"

---

## Slide 6: live demo (3:00)
**[Switch to the browser. The driver clicks; the speaker talks. The clicks and fallbacks are in `DEMO_SCRIPT.md`.]**

| # | Screen | What's said |
|---|---|---|
| 0 | `#/` homepage → **Experience a call** | **Speaker:** "هذي صفحة المشغّل. كل البيانات هنا وهمية، وأنظمة المشغّل محاكاة. يلا نجرب مكالمة." |
| 1 | `#/call`: start the call | **Speaker:** "هذا عميل إندونيسي، النت عنده فاصل، ويتصل على خدمة العملاء. بدل «اضغط واحد»… يرد عليه حيّاك." |
| 2 | The caller card fills before hello | **Speaker:** "شوفوا، قبل ما يتكلم: حيّاك قرأ خطه. الرصيد موجود، الخط شغّال، وما فيه عطل في منطقته." |
| 3 | The caller speaks | **Caller:** "Internet saya tidak jalan sejak pagi, padahal pulsa masih ada." |
| 4 | Language detected → press **1** | **Speaker:** "عرف لغته من الجملة نفسها. وقبل ما يسوي أي شي، تأكد إنه فاهم المشكلة صح." |
| 5 | Check: **Down** → re-registration offer | **Caller:** "Iya." · **Speaker:** "لاحظوا: ما سوّى شي إلا بعد ما العميل وافق." |
| 6 | Re-check: **still down** → hand over | **[Pause 2 seconds. This is the most important moment.]** **Speaker:** "نفّذ الإجراء، ورجع فحص. النت للحين فاصل… فما قال «تم الحل». **هنا الفرق: ما يدّعي إنه حلّها.** يحوّل." |
| 7 | `#/agent`: the case arrives → **Accept** | **Speaker:** "الموظف عربي، وكل شي قدامه: ملخص بالعربي، كلام العميل الأصلي، وش انفحص، وش انجرّب، وليش تحوّل. العميل ما راح يعيد ولا كلمة." |
| 8 | Quick reply **"ترحيب دون إعادة"** | **[Pause 2 seconds. Let the judges see the caller's screen.]** **Speaker:** "الموظف كتب بالعربي… **والعميل استلمها بالإندونيسي.**" |
| 9 | The caller replies | **Caller:** "Sudah saya restart, tapi internet masih tidak jalan." · **Speaker:** "والموظف يشوف كلامه الأصلي وترجمته بالعربي. ترجمة دور بدور." |
| 10 | **"فتح بلاغ فني"** → create ticket | **Speaker:** "النظام عبّى التذكرة: أولوية عالية، وقسم التحقيق الفني، لأن الخط سليم والعطل أعمق. ولو ضغطنا مرة ثانية؟ نفس التذكرة، ما تتكرر." |
| 11 | Follow-up in Indonesian, labelled simulated | **Speaker:** "والمتابعة توصله بلغته. في النموذج هذي محاكاة، ما عندنا بوابة رسائل." |
| 11b | `#/tickets`: open the new ticket | **Speaker:** "وهذي مساحة التذاكر عند المشغّل: الحالة، السجل، والمتابعة، كلها في مكان واحد." |
| 12 | `#/results` | **Speaker:** "وآخر شي، لوحة المشغّل. شوفوا: **صفر حلول.** لأن اللي صار تحويل وتذكرة، وهذي عندنا مو حلول. **إحنا ما نجمّل الأرقام.**" |
| 13 | Back to the slides | Go straight to the close. |

**Over time?** Skip 11b, then 12, and go straight to the close.

### Fallback lines (pick one in 5 seconds, say it, and keep going)
| What fails | Say |
|---|---|
| Mic or speech recognition | "التعرف على الصوت في المتصفح يبي نت، نكمل كتابة، والمنطق نفسه." |
| No Indonesian voice | "الصوت الإندونيسي مو مثبّت على هالجهاز، والنص قدامكم على الشاشة." |
| Translation server | "الترجمة الآلية واقفة الحين، وهذي ترجمات جاهزة ومكتوب عليها كذا." |
| The whole internet | "النظام الأساسي يشتغل بدون نت." |
| Backend or crash | "نعرض لكم تسجيل لنفس الرحلة." |

---

## Slide 7: close (0:15)
> "عميل تكلّم بلغته، ما علق في قوائم، وما أعاد قصته ولا مرة.
> ومشغّل ما غيّر ولا نظام، ويدفع بس على الحل اللي تحقّقنا منه.
>
> هذا **حيّاك.**
> **Understand. Act. Translate. Resolve. Never start over.**
>
> شكرًا… ونستقبل أسئلتكم."

---

## If a judge doesn't follow Arabic
Say the opening and closing lines in English; the rest of the demo shows on screen.
- Opening: "Who here has called customer service and heard 'press 1 for Arabic, press 2 for English'? Now imagine you don't speak either. We're SYNTRA, and this is HAYYAK: we replace the menu experience, not the operator's systems."
- Closing: "The caller spoke their own language, never got stuck in a menu, and never told their story twice. The operator changed no system and pays only for verified resolutions. Understand. Act. Translate. Resolve. Never start over."

## Delivery
- **Slow down.** The three pauses are the wow moments:
  - after the opening question
  - after "still down"
  - when the Indonesian appears on the caller's screen
- Look at the judges, not the screen. The driver watches the screen.
- Say IVR, CRM and MVNO in English as they are; don't translate them.
- Rehearse twice with a timer. If you pass 5:45, cut 11b first.

## Never say
- "ترجمة فورية" or "simultaneous": it is turn-based.
- "مربوط مع stc / موبايلي / زين" or "شركاؤنا": operator systems are simulated and there are no partnerships.
- "انرسلت SMS / واتساب": follow-ups are simulated.
- "يشتغل على شبكة الاتصالات": voice runs in the browser, not SIP.
- Any language count ("نشتغل بـ N لغات"), or any number other than Gartner 2019.
