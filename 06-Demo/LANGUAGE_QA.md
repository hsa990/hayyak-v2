# Language QA — owner: Yasser

**Quality over quantity:** a language goes on the slides only when it is ✅ here.
Test against the running app (visitor chat). Send weak replies to Khalid (agent owner) as GitHub Issues (`language: <code>` in the title).

## How to test each language
1. At least **2 real sentences** per scenario case: SIM not working · zero balance · no internet · "yes" confirmation.
2. Check: the reply is in the **same language**, the **diagnosis** is right, the **Arabic translation** is correct.
3. If possible, a **native speaker** reviews the replies (note who, first name only).
4. Test once with **internet off** for the core languages.

## Status
| Language | Code | Sentences tested | Right language | Right diagnosis | Native review | Works offline | Status |
|---|---|---|---|---|---|---|---|
| Indonesian | id | | | | | | ⏳ |
| Urdu | ur | | | | | | ⏳ |
| English | en | | | | | | ⏳ |
| Arabic | ar | | | | | | ⏳ |
| Bengali | bn | | | | | | ⏳ |
| Turkish | tr | | | | | | ⏳ |

Legend: ⏳ not tested · ⚠️ issues sent to Khalid · ✅ approved for the pitch

## Test sentences
| Language | Case | Sentence | Expected diagnosis | Result |
|---|---|---|---|---|
| id | SIM not working | Kartu SIM saya tidak bisa dipakai | registration_pending | |
| ur | Zero balance | میرا بیلنس ختم ہو گیا ہے | balance_offer | |
| en | SIM not working | My SIM is not working | depends on line | |
| ar | SIM not working | الشريحة ما تشتغل | depends on line | |

## Issues sent
| Date | Language | Problem | Issue # | Fixed |
|---|---|---|---|---|
