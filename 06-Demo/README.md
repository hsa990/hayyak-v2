# 06 · Demo — owner: Khalid (scenario: Riyadh · language QA: Yasser · demo control endpoints: Obai)

Everything that makes the live demo reliable: data, script, controls, tests, backup.

## A. Demo data (`data/`)
Fictional data only. No real names linked to real numbers; numbers use the fake `0590…` range.

### Output: `06-Demo/data/seed_lines.json`
```
{ "group": {"id": "alnoor", "name": "حملة النور للعمرة", "name_en": "Al-Noor Umrah Group"},
  "lines": [ {msisdn, visitor_name, nationality, language, status, balance_sar,
              data_mb_left, group_id, consent, plan, note}, ... ] }
```

### Requirements
- [ ] Exactly **200 lines** in group `alnoor`
- [ ] The 3 personas first, with fixed numbers (see `06-Demo/DEMO_SCENARIO.md`)
  - Siti `0590000001` not_activated, 0 SAR · Aslam `0590000002` active, 15 SAR · Budi `0590000003` active, 35 SAR
- [ ] Nationality mix (approx.): Indonesia 34% · Pakistan 26% · India 16% · Bangladesh 10% · Egypt 8% · Turkey 6%
- [ ] Status mix: ~190 active · 3 low balance · 2 not activated · 1 suspended (plus personas)
- [ ] Balance consistent with status (low balance < 5 SAR)
- [ ] ~6% of lines with `consent: false`
- [ ] Persona names not reused for other lines (avoid confusion on screen)
- [ ] A small generator script so the file can be regenerated identically (fixed random seed)


## B. Demo control endpoints — built by Obai in `03-Backend`, spec owned by Khalid
Let the presenter trigger story events on cue. Contract: `02-Architecture/API_CONTRACTS.md` §4.

- [ ] `POST /demo/reset` → reload seed data and clear chat sessions
- [ ] `POST /demo/events` `{msisdn, type}` with types:
  - `balance_zero` → balance 0, status `low_balance`
  - `activate` → status `active` with a starter balance
  - `suspend` → status `suspended`
- [ ] `GET /demo/events` → recent changes (handy for debugging during the demo)

### Done when
- [ ] Each event is visible on the dashboard within 2 seconds


## C. Tests (`tests/`)
End-to-end tests that mirror the live demo. Run before every merge: `python -m pytest -q` from the repo root.

### Test cases
- [ ] **Siti**: Indonesian message → language `id`, diagnosis `registration_pending`; dashboard has her alert; after activate → `activated_ok`
- [ ] **Aslam**: balance_zero → Urdu message → `balance_offer` → "جی" → `topup_done`, balance 20 SAR
- [ ] **Host top-up**: zero Aslam, top up 30 SAR from host API → status `active`
- [ ] **Budi**: "internet tidak jalan" → `apn`
- [ ] **Privacy**: no-consent lines never include balance
- [ ] **Summary**: counts add up to 200
- [ ] **Reset**: after `/demo/reset` everything returns to the seed state

### Manual checklist (before judging)
- [ ] Full scenario twice in a row in split view, no errors
- [ ] Works with Wi-Fi off for the LLM (rules only)


## C2. Language QA
Yasser tests every language in [`LANGUAGE_QA.md`](LANGUAGE_QA.md). Use the ✅ languages in the scenario and the tests.

## D. Live scenario — Riyadh
Riyadh writes and maintains [`DEMO_SCENARIO.md`](DEMO_SCENARIO.md) and runs the full scenario after each merge (acceptance testing). Khalid's automated tests mirror it.

## E. Backup video
Owner: **Yasser** (Khalid drives the demo during the recording).
- [ ] Rough recording at the end of session 2 (Dec 7)
- [ ] Final recording on Dec 8 morning, full scenario, under 3 minutes, saved on the demo laptop desktop
