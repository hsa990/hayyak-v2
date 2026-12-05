# 00 · Roles

## Team SYNTRA
| Member | Role | Owns |
|---|---|---|
| **Riyadh Barnawi** | Team Leader · Product & Architecture | Scope, priorities & final decisions · requirements & architecture docs · `CLAUDE.md` · approves the pitch and presents it · PR reviews |
| **Hisham Albaiti** | Frontend Lead · Integration | The whole frontend (`05-Frontend`): setup, app shell, host dashboard, visitor chat, pre-arrival screen (stretch) · frontend dependencies · **merges to `main`** |
| **Obai Merdad** | Backend Lead · AI | The whole backend (`03-Backend`) + AI agent (`04-Agent`): store, operator simulator, host API, agent, languages, voice (stretch) · backend dependencies |
| **Khalid Baroud** | QA · Live Demo · Brand | Demo data, scenario, demo controls, tests, backup video (`06-Demo`) · presenter panel · final logo & brand files (`08-Brand`) |
| **Yasser** | Pitch · Language QA · Evidence | Pitch slides & design (`07-Pitch`) · language quality testing (`06-Demo/LANGUAGE_QA.md`) · real-world evidence (`07-Pitch/EVIDENCE.md`) |

## Folder ownership
Edit only what you own. Anything else goes through a Pull Request reviewed by its owner.

| Path | Owner |
|---|---|
| `00-Idea`, `00-Roles`, `01-Requirements`, `02-Architecture`, `CLAUDE.md` | Riyadh |
| `03-Backend`, `04-Agent` | Obai |
| `05-Frontend` (all, except the presenter panel) | Hisham |
| `05-Frontend/src/pages/demo` (presenter panel) | Khalid |
| `06-Demo`, `08-Brand` | Khalid |
| `06-Demo/LANGUAGE_QA.md` | Yasser |
| `07-Pitch` | Yasser (content approved by Riyadh) |
| **Shared**: `02-Architecture/API_CONTRACTS.md`, `05-Frontend/src/shared/`, `03-Backend/app/main.py` | PR + Riyadh approval |

## How the work connects
- **Obai ↔ Hisham**: the API contract is the line between backend and frontend. Agree on it in the first 30 minutes of session 1.
- **Yasser → Obai**: language test results (weak replies, wrong language) go to Obai as Issues.
- **Khalid → everyone**: bugs found in the scenario go to the owner as Issues.
- **Yasser ↔ Riyadh**: Yasser builds the slides and evidence; Riyadh owns the story and presents.

## Decision rules
- **Product / scope / priority** → Riyadh decides.
- **Technical disagreement** → Obai (backend) and Hisham (frontend) settle it within 10 minutes; if stuck, Riyadh decides.
- **Merging** → Hisham merges to `main` after one review.
- **New feature mid-build** → only if it serves a row in `06-Demo/DEMO_SCENARIO.md`; otherwise it goes to stretch goals.
- **What we announce on stage** (languages, numbers) → only what Yasser and Khalid have tested.

## Daily rhythm (each session)
- 4:00 PM — 10-minute stand-up: done / doing / blocked
- Every ~90 min — quick sync, merge what works
- 9:00 PM — final merge of the session; `main` must run the demo

## Stage roles on judging day (Riyadh assigns)
- Speaker: **Riyadh** · Slides: **Yasser** · Demo driver: ______ · Technical Q&A: **Obai** (backend/AI), **Hisham** (frontend)

## Session plan — who does what, when

### Before Session 1 (Dec 5–6)
- [ ] **Riyadh**: invite everyone to the repo; confirm roles; approve `06-Demo/DEMO_SCENARIO.md`
- [ ] **All**: Claude Code working on your laptop; clone the repo; read `CLAUDE.md`
- [ ] **Obai**: backend project runs locally (empty app + `/health`); LLM API key tested (optional)
- [ ] **Hisham**: frontend project runs locally (empty app with the four tabs)
- [ ] **Khalid**: seed data spec + personas; scenario written with exact sentences
- [ ] **Yasser**: pitch outline (8 slides); list of test sentences per language

### Session 1 — Sun Dec 6, 4:00–9:30 PM
| Time | Obai (backend + AI) | Hisham (frontend) | Khalid | Yasser | Riyadh |
|---|---|---|---|---|---|
| 4:00 | Stand-up (all) — Obai + Hisham lock the API contract | | | | |
| 4:30 | Store + operator simulator | App shell + shared API client & theme | Seed data file | Slides 1–4 (problem, numbers, solution) | Review contract, unblock |
| 6:00 | Host API + agent: language & intents | Host dashboard (KPIs, table) | Demo control endpoints | Evidence: contact a campaign / visitors | Review PRs, scope calls |
| 8:00 | Agent: diagnosis + replies, `/agent/chat` | Visitor chat screen (phone frame) | First end-to-end tests | Language tests on the first agent build | Pitch story review |
| 9:00 | **First merge to main** (all) | | | | |

**Done when:** the chat answers Siti correctly, and the dashboard lists 200 lines.

### Session 2 — Mon Dec 7, 4:00–9:30 PM
| Time | Obai | Hisham | Khalid | Yasser | Riyadh |
|---|---|---|---|---|---|
| 4:00 | Stand-up (all) | | | | |
| 4:10 | More languages + fixes from Yasser's tests | Alerts + top-up, live refresh | Presenter panel | Slides 5–8 + design polish | Judge Q&A drill |
| 6:30 | Stretch (voice) only if core is stable | Split view, translations under replies, polish | Full scenario test, bug list | Final language test report → what we announce | Dry run prep |
| 8:00 | Integration + fixes (all) | | | Screenshots for slides | Dry run #1 |
| 9:00 | **Feature freeze. Final merge.** | | Rough backup video | | |

**Done when:** the full scenario runs twice in a row without errors.

### Tue Dec 8 — before 4:00 PM
- [ ] **Yasser**: final slides (with real screenshots and evidence)
- [ ] **Khalid**: final backup video of the full demo
- [ ] **Riyadh**: assign stage roles; final story
- [ ] **All**: two timed rehearsals; one teammate plays a tough judge (`07-Pitch/JUDGE_QA.md`)
- [ ] Laptop charged, demo reset, backup video on the desktop

### Stretch goals (only after the scenario is stable)
- [ ] Pre-arrival plan screen — Hisham (UI) + Obai (endpoint)
- [ ] Voice call simulation — Obai
- [ ] More languages (each one tested by Yasser) — Obai
- [ ] Bulk SIM order — Obai + Hisham
