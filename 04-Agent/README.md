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

## Model: local, no cloud API (team decision on #27)
- **Rules first.** Every scripted demo line is answered by keyword rules + templates in 3-6 ms, with no model and no internet.
- Local model, optional: `qwen3:14b` (no thinking) in Ollama on the demo laptop, at `HAYYAK_LLM_BASE_URL`
  (default `http://127.0.0.1:11434`; not `localhost`, which cost ~1 s per call on Windows). No key.
- It is asked **only when the rules return `other`**, and it only picks the intent. Replies come from templates with the
  operator's real numbers. For the 9 languages without a template it translates the English template (Hausa excluded, see below).
- Money moves only on a keyword "yes". yes / no / done / stop_sharing are rules-only: the model isn't offered them, and
  `engine.py` drops them if they don't match the rules. "sudah" is `done`, not consent.
- No Ollama (Railway, or the laptop with it off) → `enabled: false`, rules answer everything. A timeout or bad output → rules,
  and the model is skipped for 60 s. The model is loaded in the background when the backend starts.
- Settings: `HAYYAK_LLM` (`on`/`off`), `HAYYAK_LLM_BASE_URL`, `HAYYAK_AGENT_MODEL`, `HAYYAK_LLM_TIMEOUT` (6 s),
  `HAYYAK_LLM_TRANSLATE_TIMEOUT` (12 s), `HAYYAK_AGENT_KEEP_ALIVE` (`60m`).

Measured on the demo laptop (RTX 4080 Laptop, Ollama 0.40.21, flash attention + q8_0 KV cache):
| | Result |
|---|---|
| Intent on 27 free-text messages in 15 languages (my labels) | 25/27 = 92.6%; misses: a Hausa sentence, a passport question (both → `other`) |
| Intent latency | median 293 ms, max 466 ms |
| Translation of a template (8 languages) | median 1.6-2.6 s; "balance" was mistranslated as "equilibrium" until the prompt got a telecom glossary |
| Hausa translation | not real Hausa, one 12 s timeout → excluded (English template) |
| Demo script with the model on | all scripted lines on rules; "یہ کیا ہے؟" with an offer pending → `about`, nothing charged; "جی" charges once |

Translations still need a native check (Yasser) before a language is announced.

## Report coverage (Hayyak report §3, §5, §14)
- [x] eSIM tree: `esim_check` (dial *#06#, is there an EID?) → `esim_supported` (carrier lock, one-time QR) or `esim_unsupported` (regular SIM at the operator counter)
- [x] Hand-off after two failed troubleshooting answers → `escalated` with an Arabic summary ticket
- [x] Money disputes (refund, unexpected charge, bill) → `billing_handoff`; the agent never changes or refunds amounts
- [x] One word ("إيقاف" / "stop") → `sharing_stopped`: consent off through the store, logged as `consent:agent`
- [ ] Low language confidence → hand-off (not built; the rules engine falls back to the previous language)
- Tests: `06-Demo/tests/test_agent_report.py`
