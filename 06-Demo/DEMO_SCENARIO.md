# Live Demo Scenario — owner: Riyadh · demo driver: Khalid

> Under 3 minutes. Screen: **العرض المزدوج** (visitor phone + host dashboard). Story buttons sit under the phone, or use the **تحكم العرض** tab from a second device.
> Before starting: press **↺ إعادة الضبط**. The scenario is covered by `06-Demo/tests/test_demo_flow.py` (27 tests).

## Personas (stable names and numbers)
| Number | Persona | Language | Starting state | Proves |
|---|---|---|---|---|
| 0590000001 | Siti Rahayu, 62 🇮🇩 | Indonesian | Not activated (registration unfinished) | Diagnosis from the real line status, in her language |
| 0590000002 | Muhammad Aslam, 48 🇵🇰 | Urdu | Active, 15 SAR | **Proactive**: Hayyak writes first; top-up only after an explicit "yes" |
| 0590000003 | Burak Şahin, 35 🇹🇷 | Turkish | Pre-arrival: prepared before travel | **Activation on landing**: no counter, no queue |
| 0590000004 | Shabana Begum, 57 🇮🇳 | Hindi | Suspended by the operator | **Human handoff** with an Arabic summary (shorter call) |
| 0590000009 | Rahima Khatun 🇧🇩 | any | Active | Any of the 15 languages via Claude |

Group: **حملة النور للعمرة** (Al-Noor Umrah Group), supervisor عبدالله الحربي, 200 lines.

## Script
| # | Beat | Action (copy-paste ready) | What judges see | Presenter says |
|---|---|---|---|---|
| 1 | Siti lands in Jeddah; SIM dead | Phone: Siti → tap `Kartu SIM saya tidak bisa dipakai` | Indonesian reply + Arabic translation; tag "قواعد بدون إنترنت"; diagnosis "تسجيل غير مكتمل" | "سيتي ما تتكلم عربي ولا عندها نت. حيّاك فهمها وشخّص المشكلة من نظام المشغل نفسه." |
| 2 | Supervisor already knows | — | Alert on the dashboard: "خط سيتي غير مفعّل" | "والمشرف عرف قبل ما تشتكي." |
| 3 | Operator finishes registration | Button **سيتي: اكتمل التسجيل** | Line turns green; proactive congratulations in Indonesian | "وحيّاك بلّغها بلغتها بدون ما تسأل." |
| 4 | Aslam's balance runs out | Button **أسلم: نفد الرصيد** → tap `جی` | Proactive Urdu offer → "جی" → balance 20 SAR, alert clears | "ما نشحن إلا بموافقة صريحة. وهذي مكالمة ما وصلت لمركز الاتصال." |
| 5 | Burak prepared before travel | Button **بوراك: هبط في جدة** | Blue "مُجهّز ✈️" → green; Turkish welcome | "جهّز خطه قبل ما يركب الطيارة. نزل، والجوال شغّال." |
| 6 | Shabana's line is suspended | Phone: Shabana → tap `मेरा सिम काम नहीं कर रहा है` | Hindi reply + ticket; tab **قيمة المشغل** shows the Arabic summary | "اللي يحتاج موظف، يوصله ملخص عربي جاهز. المكالمة أقصر." |
| 7 | Close on value | Tab **قيمة المشغل** | Live savings in SAR, break-even "مكالمة من كل 5 زوار" | "حيّاك.. جوالك يعمل من أول لحظة." |

Optional (if Claude key is set): Rahima → type any language, e.g. `Ma carte SIM ne fonctionne pas` → tag "Claude".

## Checklist
- [x] Every row covered by an automated test
- [x] One-click reset (button under the phone + presenter tab)
- [ ] Full run twice in a row on the demo laptop
- [ ] Run once with `HAYYAK_LLM=off` (no internet) — everything in rows 1–7 still works
- [ ] Backup video recorded (Yasser)
