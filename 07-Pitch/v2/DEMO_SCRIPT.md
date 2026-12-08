# Live demo script: HAYYAK by SYNTRA

> Slide 7 of the deck ("اعرضوا مشروعكم الآن"). **About 3 minutes** inside the 6-minute pitch.
> Matches Riyadh's build (PR #7, `claude/project-thread-wk0xgx`) and the backend in PR #5 (`/cases`, `/netsim`,
> `/live/translate`): the **"No internet → act → verify → agent → ticket"** call in `#/call`, then `#/agent`, then `#/tickets` and `#/results`. It opens on the operator homepage `#/`.
> Needs PR #5 and PR #7 merged and the backend running. Rehearse twice on the demo laptop.

## Roles
| Who | Does |
|---|---|
| **Speaker** (Riyadh) | Narrates to the judges, in Arabic |
| **Caller** (a teammate) | Speaks the customer's lines into the mic on `#/call` (or uses the scripted-line button) |
| **Agent** (another teammate) | The Arabic-speaking employee on `#/agent` |
| **Driver** | Clicks, watches the clock, switches to a fallback if anything stalls for 5 seconds |

## Before the judges walk in (checklist)
- [ ] Backend running (`03-Backend`, with PR #5) and the frontend in real-API mode (`VITE_USE_MOCK=false`).
- [ ] Demo reset (`POST /demo/reset`), so the demo number's data session starts **down** again.
- [ ] Windows in **the same browser**: `#/` (homepage, on screen when the demo starts), `#/call`, `#/agent`, `#/tickets`, `#/results`. The live call between caller and agent is a link between browser windows, not a phone line.
- [ ] On `#/call`, pick the scenario **"الإنترنت لا يعمل ← إجراء ← تحقق ← موظف ← تذكرة"**. If a saved language from a rehearsal shows, use "reset to SIM language".
- [ ] Mic permission granted; test one sentence. Chrome/Edge speech recognition **needs internet**.
- [ ] Voices: the call speaks only if the laptop has a voice for the language. `DECISIONS.md` says the demo laptop has **only Arabic and English**. Fix it (Windows language packs with speech, or Edge online voices) or rely on the subtitles.
- [ ] Translation: check `GET /live/translate/status`. With no key or no internet, the agent desk falls back to prepared lines, then the browser's on-device translator, and labels each source on screen.
- [ ] Backup video open in a tab. Phone timer at 3:00.

## The flow
Caller: fictional Indonesian customer, demo number `0590000010`, line active with credit (simulated).
**All data is simulated.** The Indonesian lines are the build's own scripted lines; none are native-reviewed yet.

| # | Time | On screen | Spoken |
|---|---|---|---|
| 0 | 0:00 | `#/` homepage (what the judges' QR opens): headline and "IVR vs HAYYAK" → click **Experience a call** | **Speaker:** "هذه صفحة المشغّل: نستبدل التجربة، لا البنية. لنجرّب مكالمة." |
| 1 | 0:05 | `#/call`: start the call | **Speaker:** "هذا عميل إندونيسي، الإنترنت عنده لا يعمل، يتصل بخدمة العملاء. بدل قائمة "اضغط 1، اضغط 2"، يرد عليه حيّاك." |
| 2 | 0:10 | The caller card fills **before hello**: balance, data, activation, suspension, and **"No outage on the cell"** | **Speaker:** "قبل أن يتكلم، قرأ حيّاك خطه من المشغّل: الرصيد موجود، الخط فعّال، ولا عطل في منطقته. هذا سياق المتصل." |
| 3 | 0:20 | Greeting; caller speaks (mic, or the scripted-line button) | **Caller:** "Internet saya tidak jalan sejak pagi, padahal pulsa masih ada." |
| 4 | 0:30 | Language detected from the sentence; HAYYAK confirms what it understood → press **1** | **Speaker:** "اكتشف لغته من كلامه، لا من جنسيته، وتأكّد من المشكلة قبل أن يفعل شيئًا." |
| 5 | 0:40 | Data-session check (`/netsim`): **Down**. HAYYAK offers a free **re-registration** of the line: 1 yes, 2 no | **Caller:** "Iya." *(or press 1)* |
| 6 | 0:50 | Re-registration runs (simulated) → HAYYAK **re-checks**: **still down** → "needs a technical investigation" → hands over | **Speaker:** "نفّذ إجراءً مصرّحًا به بعد موافقته الصريحة، ثم أعاد الفحص. ما زال مقطوعًا، فلا يدّعي أنه حلّها، ويحوّل." |
| 7 | 1:05 | `#/agent`: the case arrives: Arabic summary, the caller's original words, language, what was tried, why it escalated → **Accept** | **Speaker:** "الموظف عربي، والقصة كاملة أمامه. العميل لن يعيد شيئًا." |
| 8 | 1:15 | Agent: quick reply **"ترحيب دون إعادة"** → the caller sees it in Indonesian; the agent sees the source label (prepared / Claude / browser) | **Agent:** "أهلًا، معك موظف خدمة العملاء. اطّلعت على مشكلتك، فلا داعي لإعادتها." |
| 9 | 1:30 | Caller replies (mic or the scripted line) → the agent sees the original **and** the Arabic | **Caller:** "Sudah saya restart, tapi internet masih tidak jalan." |
| 10 | 1:45 | Agent: quick reply **"فتح بلاغ فني"**, then **create ticket**: the draft is editable; priority **high**, department **technical investigation**, filled by the operator's rules. Submitting again returns the same ticket (no duplicate) | **Speaker:** "التذكرة تُنشأ من الخادم، بأولوية عالية لأن الخط سليم والعطل أعمق، ولا تتكرر لنفس الحالة." |
| 11 | 2:05 | The follow-up message in **Indonesian** appears on the caller's screen, labelled **simulated** (no SMS/WhatsApp gateway) | **Speaker:** "والمتابعة تصله بلغته. في النموذج الأولي هذه الرسالة محاكاة، لأنه لا توجد بوابة رسائل." |
| 11b | 2:15 | `#/tickets`: the new ticket at the top → open it: timeline, priority, department, follow-up marked simulated | **Speaker:** "وهذه مساحة التذاكر عند المشغّل: الحالة والسجل والمتابعة في مكان واحد." |
| 12 | 2:25 | `#/results`: verified resolutions apart from **transfers** and **tickets** | **Speaker:** "ولوحتنا لا تحسب التحويل أو التذكرة حلًّا. الحل هو ما تحقّقنا منه فقط." |
| 13 | 2:45 | Back to the slides | **Speaker:** "فهم، نفّذ، ترجم، حلّ، ولا يبدأ العميل من جديد." |

**Saying yes:** say a single word ("Iya", "Ya") or press 1. Until PR #7's yes/no fix lands, a yes followed by a
comma ("Ya, boleh") is not recognised and the call asks for 1 or 2 instead. That's safe, but it costs time on stage.

### What the speaker must not say
- "Simultaneous translation" or "real-time interpreter": it is **turn-based**.
- "Connected to stc / Mobily / Zain" or "real network data": operator systems and network checks are **mocked**.
- "Sent by SMS/WhatsApp": follow-up is **simulated**.
- "Works over the phone network": voice runs **in the browser** (Web Speech), not SIP.
- Any language count, or "tested in N languages": no language is ✅ in `06-Demo/LANGUAGE_QA.md` yet.
- Any number other than the Gartner 2019 figures (global, cross-industry).

## Fallbacks (decide in 5 seconds, say it out loud, keep going)

| What fails | Do this | Say |
|---|---|---|
| **Mic / speech recognition** (no internet, permission, noise) | Use the scripted-line button on `#/call`, and keys 1 / 2 / 0 | "التعرّف على الصوت في المتصفح يحتاج إنترنت؛ نكمل بالنص، والمنطق نفسه." |
| **No voice for Indonesian** (text-to-speech) | Read the subtitles; the agent side stays Arabic | "الصوت الإندونيسي غير مثبت على هذا الجهاز؛ النص على الشاشة." |
| **Translation server down** (no key, no internet) | Stay on the agent's quick replies and the caller's scripted lines: they use prepared translations, labelled on screen | "الترجمة الآلية متوقفة الآن؛ هذه ترجمات جاهزة، ومعلّمة كذلك." |
| **Whole internet down** | Backend and screens run locally. Use scripted lines, keys and quick replies. Only speech recognition and machine translation stop | "النظام الأساسي يعمل دون إنترنت." |
| **Backend down** | The screens say "server unreachable". Restart the backend once; if it fails, play the backup video | "نعرض لكم التسجيل لنفس الرحلة." |
| **App crashes / blank screen** | Reload once; then the backup video from step 1 | — |
| **Running over time** | Skip step 11b (tickets), then step 12 (results), and say the line in step 13 | — |

## Urdu variant (if Urdu is the demo language)
The build's Urdu caller lines (unreviewed until Yasser marks Urdu ✅):
- After the hand-off: "میں نے فون دوبارہ چلایا، لیکن انٹرنیٹ اب بھی نہیں چل رہا۔"
- Closing: "ٹھیک ہے، شکریہ۔ مجھے اطلاع دے دیجیے گا۔"
For a yes, say "جی" or "ہاں", or press 1.

## Note: the demo ends on "0 resolved"
This scenario is built to end in a handover and a ticket, so `#/results` shows **0 verified resolutions, 1 transfer, 1 ticket**. That proves the point (a transfer is not a resolution), so say it plainly at step 12. If you want a verified resolution on the board too, run a resolving scenario once before the judges arrive (after the reset). **[Not rehearsed yet: try it in the dry run before relying on it.]**
