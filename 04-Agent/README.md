# 04 · Agent — owner: Khalid

`POST /agent/chat` — contract in `02-Architecture/API_CONTRACTS.md` §3.
Pipeline: **detect language → detect intent → read line from operator mock → diagnose → reply (+ Arabic translation) → optional action**.

## 1. Language detection
- [ ] Support: Indonesian (`id`), Urdu (`ur`), English (`en`), Arabic (`ar`)
- [ ] Urdu vs Arabic: Urdu-only letters such as ے ں ٹ ڈ ڑ ھ ہ
- [ ] Indonesian: common words (saya, tidak, bisa, kartu, pulsa, habis…)
- [ ] Short replies ("ya", "جی", "ok") keep the visitor's previous language

## 2. Intents
`greeting · sim_not_working · no_internet · balance · plan · yes · no · other`
- [ ] Keyword rules per language first; optional LLM only when rules return `other`

## 3. Diagnosis tree (5 faults)
- [ ] line `not_activated` → **registration_pending**: go to the operator counter with your passport (+ action `nearest_outlet`)
- [ ] line `suspended` → **suspended**: hand off to a human agent (`handoff: true`)
- [ ] balance < 5 → **balance_offer**: offer a 20 SAR top-up, wait for "yes"
- [ ] visitor says yes → call operator top-up → **topup_done**
- [ ] active + balance OK + internet problem → **apn**: mobile data on, airplane mode on/off, restart
- [ ] after registration_pending, if the line became active → **activated_ok**
- [ ] plan question → **plan** recommendation

## 4. Replies
- [ ] A template per diagnosis in id / ur / en / ar
- [ ] Every response includes `reply_ar` (Arabic translation for the judges)
- [ ] Keep session memory per `session_id` (language, last diagnosis, pending top-up)

## Safety rules
- Never invent prices; never act without explicit yes; never ask for passport photos or biometrics.

## Language quality loop
- Yasser tests every language with real sentences and logs results in `06-Demo/LANGUAGE_QA.md`.
- Yasser also reviews the reply texts per language. Weak or wrong replies come to you as Issues; fix them before adding new languages.

## Done when
- [ ] Siti (Indonesian) → registration guidance; after activation → congratulations
- [ ] Aslam (Urdu) → top-up offer → "جی" → balance updated
- [ ] Works with no LLM key


## Where the code lives
- `04-Agent/agent/`: `language.py`, `intents.py`, `diagnosis.py`, `templates.py`, `llm.py`, `router.py`
- The backend imports `agent.router` and mounts it (Obai mounts it in `03-Backend/app/main.py` and supports the optional LLM integration).
- Read and change lines **only** through the operator simulator functions from `03-Backend`.
