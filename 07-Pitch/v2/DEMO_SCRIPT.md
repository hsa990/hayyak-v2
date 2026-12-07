# Live demo script: HAYYAK by SYNTRA

> Slide 7 of the deck ("اعرضوا مشروعكم الآن"). **About 3 minutes** inside the 6-minute pitch.
> Follows `00-Idea/DECISIONS.md` (on `docs/riyadh-decisions`): internet outage, three levels, one case.
> Steps marked **[TO CONFIRM]** depend on Riyadh's build (`#/call` with language detection and voice, `#/agent`
> with turn-based translation, tickets backend). Rehearse them on the demo laptop and fix the wording to match the screen.

## Roles
| Who | Does |
|---|---|
| **Speaker** (Riyadh) | Narrates to the judges, in Arabic |
| **Caller** (a teammate) | Speaks the customer's lines into the laptop mic (or types them, see fallbacks) |
| **Agent** (another teammate) | Plays the Arabic-speaking employee on `#/agent` |
| **Driver** | Clicks, watches the clock, switches to the fallback if anything stalls for 5 seconds |

## Before the judges walk in (checklist)
- [ ] `main` (or the agreed demo branch) running on the demo laptop; `#/call` and `#/agent` open in two windows, side by side.
- [ ] Demo data reset (presenter panel or `POST /demo/reset`).
- [ ] Mic permission granted in the browser; test one sentence.
- [ ] Voice check: does the laptop have a voice for the caller's language? `DECISIONS.md` says the demo laptop has **only Arabic and English voices**. If Urdu/Indonesian are still missing, use the subtitles (the screen shows the text) and say so.
- [ ] Translation: is the translation key/engine on? If not, the prepared lines are the fallback, and the screen must label them.
- [ ] Backup video open in a tab.
- [ ] Phone timer at 3:00.

## The flow (Indonesian caller, internet outage)
Caller persona: fictional Indonesian customer, line from the demo data. **All data is simulated.**
The Urdu version uses the same steps (lines at the end).

| # | Time | On screen | Spoken |
|---|---|---|---|
| 1 | 0:00 | `#/call`, phone ringing | **Speaker:** "هذا عميل إندونيسي، الإنترنت عنده مقطوع، يتصل بخدمة العملاء. بدل قائمة "اضغط 1، اضغط 2"، يرد عليه حيّاك." |
| 2 | 0:10 | Call connects. The caller card fills **before hello**: registered language, line status, an outage on the caller's area **[TO CONFIRM wording]** | **Speaker:** "قبل أن يتكلم، حيّاك قرأ من بيانات المشغّل: لغته المسجّلة، حالة خطه، وأن هناك عطلًا في منطقته. هذا سياق المتصل، وليس تخمينًا." |
| 3 | 0:25 | HAYYAK greets (first guess from the profile) | **Caller (Indonesian):** "Internet saya mati sejak pagi, sudah restart HP tapi tetap tidak bisa." |
| 4 | 0:35 | Language detected from the sentence, confirmed on screen; HAYYAK repeats the issue back | **Speaker:** "اكتشف لغته من كلامه هو، لا من جنسيته، وأكّد المشكلة قبل أن يفعل أي شيء." |
| 5 | 0:45 | HAYYAK offers one **predefined, authorized** action and asks for consent **[TO CONFIRM which action, e.g. resend the data settings]** | **Caller:** "Ya, boleh." |
| 6 | 0:55 | Action runs on the operator simulator → HAYYAK **re-checks the line** → still no internet (the outage) → marked **unresolved** | **Speaker:** "نفّذ إجراءً مصرّحًا به بعد موافقته الصريحة، ثم تحقّق من النتيجة عند المشغّل. لم تُحل، فلا يدّعي أنها حُلّت." |
| 7 | 1:10 | Hand-off: `#/agent` shows the incoming case: Arabic summary, the caller's original words, language, what was tried, why it escalated | **Speaker:** "تحويل لموظف عربي، ومعه القصة كاملة. العميل لن يعيد شيئًا." |
| 8 | 1:25 | Agent accepts; **turn-based translation**: caller speaks → original + Arabic on the agent's screen | **Caller:** "Kapan internet saya kembali normal?" |
| 9 | 1:40 | Agent replies in Arabic → translated to Indonesian for the caller (voice if available, text otherwise) | **Agent (Arabic):** "فيه عطل في منطقتك والفريق يشتغل عليه. بفتح لك بلاغ وبنبلغك أول ما يرجع." |
| 10 | 1:55 | Agent creates the **ticket** (through the backend): priority and team filled in; a second create for the same case is refused as a duplicate **[TO CONFIRM if shown]** | **Speaker:** "التذكرة تُنشأ من الخادم، بأولوية، ولا تتكرر لنفس الحالة." |
| 11 | 2:10 | Follow-up message to the customer **in Indonesian**, labelled **"simulated"** (no SMS/WhatsApp gateway) | **Speaker:** "والمتابعة تصله بلغته. في النموذج الأولي هذه الرسالة محاكاة، لأنه لا توجد بوابة رسائل حقيقية." |
| 12 | 2:25 | Ops numbers (if built): verified resolutions vs transfers vs open tickets | **Speaker:** "ولوحتنا لا تحسب التحويل أو التذكرة حلًّا. الحل هو ما تحقّقنا منه فقط." |
| 13 | 2:40 | Back to the slides | **Speaker:** "فهم، نفّذ، ترجم، حلّ، ولا يبدأ العميل من جديد." |

### What the speaker must not say
- "Simultaneous translation" or "real-time interpreter": it is **turn-based**.
- "Connected to stc / Mobily / Zain" or "real network data": operator systems are **mocked**.
- "Sent by SMS/WhatsApp": follow-up is **simulated**.
- "Works over the phone network": voice runs **in the browser** (Web Speech), not SIP.
- Any language count, or "tested in N languages": no language is ✅ in `06-Demo/LANGUAGE_QA.md` yet.
- Any number other than the Gartner 2019 figures (global, cross-industry).

## Fallbacks (decide in 5 seconds, say it out loud, keep going)

| What fails | Do this | Say |
|---|---|---|
| **Mic / speech recognition** (no internet, Chrome refuses, noisy room) | Type the caller's line into the text box (or use the prepared-line buttons) **[TO CONFIRM the screen has them]** | "الصوت في المتصفح يحتاج إنترنت؛ نكمل بالنص، والمنطق نفسه." |
| **No voice for Urdu/Indonesian** (text-to-speech) | Read the subtitles; the agent side stays Arabic | "الصوت الإندونيسي غير مثبت على هذا الجهاز؛ النص على الشاشة." |
| **Translation engine down** (no key, no internet) | Use the prepared translations for the demo lines, which the screen labels as prepared | "الترجمة الحية متوقفة الآن؛ هذه ترجمات جاهزة للعرض، ومعلّمة كذلك." |
| **Whole internet down** | The core flow runs offline (rules engine + operator simulator). Use typed lines + prepared translations | "النظام الأساسي يعمل دون إنترنت." |
| **App crashes / blank screen** | Reload once. If it fails again, play the backup video from step 1 | "نعرض لكم التسجيل لنفس الرحلة." |
| **Running over time** | Skip step 12 (ops) and say the line in step 13 | — |

## Urdu version (same steps)
Lines are **unreviewed**: get a native speaker to check them before using them on stage (`LANGUAGE_QA.md`).

| Step | Caller (Urdu) |
|---|---|
| 3 | "صبح سے میرا انٹرنیٹ بند ہے، فون ری اسٹارٹ کیا پھر بھی نہیں چل رہا۔" |
| 5 | "جی ہاں، ٹھیک ہے۔" |
| 8 | "میرا انٹرنیٹ کب ٹھیک ہوگا؟" |

The Indonesian lines above are also **unreviewed** until Yasser marks Indonesian ✅.
