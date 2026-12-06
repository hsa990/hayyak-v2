# Language QA — owner: Yasser

**Quality over quantity:** a language goes on the slides only when it is ✅ here.
Test against the running app (visitor chat). Send weak replies to Khalid (agent owner) as GitHub Issues (`language: <code>` in the title).

## How to test each language
1. At least **2 real sentences** per scenario case: SIM not working · zero balance · no internet · "yes" confirmation.
2. Check: the reply is in the **same language**, the **diagnosis** is right, the **Arabic translation** is correct.
3. If possible, a **native speaker** reviews the replies (note who, first name only); otherwise do a **back-translation** check with a second tool.
4. Test once with **internet off** for the core languages.

## Status
The 15 languages and why each was chosen: [`../01-Requirements/Hayyak-Languages-Plan.pdf`](../01-Requirements/Hayyak-Languages-Plan.pdf).
Test **group 1 first** (★ = live demo, must work offline), then group 2, then group 3.

| Group | Language | Code | Live demo | Sentences tested | Right language | Right diagnosis | Native / back-translation review | Works offline | Status |
|---|---|---|---|---|---|---|---|---|---|
| 1 · Shared | Arabic | ar | ★ | | | | | required | ⏳ |
| 1 · Shared | Urdu | ur | ★ | | | | | required | ⏳ |
| 1 · Shared | Indonesian | id | ★ | | | | | required | ⏳ |
| 1 · Shared | Turkish | tr | ★ | | | | | required | ⏳ |
| 1 · Shared | Hindi | hi | ★ | | | | | required | ⏳ |
| 1 · Shared | English | en |  | | | | | n/a | ⏳ |
| 2 · Hajj & Umrah | Bengali | bn |  | | | | | n/a | ⏳ |
| 2 · Hajj & Umrah | Hausa | ha |  | | | | | n/a | ⏳ |
| 2 · Hajj & Umrah | Persian | fa |  | | | | | n/a | ⏳ |
| 2 · Hajj & Umrah | French | fr |  | | | | | n/a | ⏳ |
| 2 · Hajj & Umrah | Malay | ms |  | | | | | n/a | ⏳ |
| 3 · Tourism | Russian | ru |  | | | | | n/a | ⏳ |
| 3 · Tourism | Chinese | zh |  | | | | | n/a | ⏳ |
| 3 · Tourism | German | de |  | | | | | n/a | ⏳ |
| 3 · Tourism | Spanish | es |  | | | | | n/a | ⏳ |

Legend: ⏳ not tested · ⚠️ issues sent to Khalid · ✅ approved for the pitch

## Test sentences
| Language | Case | Sentence | Expected diagnosis | Result |
|---|---|---|---|---|
| id | SIM not working | Kartu SIM saya tidak bisa dipakai | registration_pending | |
| ur | Zero balance | میرا بیلنس ختم ہو گیا ہے | balance_offer | |
| en | SIM not working | My SIM is not working | depends on line | |
| ar | SIM not working | الشريحة ما تشتغل | depends on line | |
| tr | No internet | İnternetim çalışmıyor | apn | |
| tr | Confirm | Evet | (confirms top-up) | |
| hi | Top-up confirmation (sent by system) | आपका 30 रियाल का रिचार्ज हो गया है। | topup_done | |

## Issues sent
| Date | Language | Problem | Issue # | Fixed |
|---|---|---|---|---|
