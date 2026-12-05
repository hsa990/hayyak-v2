# 00 · Roles

## Team SYNTRA
| Member | Role | Owns |
|---|---|---|
| **Riyadh Barnawi** | Team Leader · Product Owner | Final product & scope decisions · writes and approves the demo scenario (`06-Demo/DEMO_SCENARIO.md`) · runs the full scenario after each merge (acceptance testing) · requirements & architecture docs · `CLAUDE.md` · approves the pitch, presents · voice call (stretch) |
| **Hisham Albaiti** | Frontend Lead · Integration | The whole frontend (`05-Frontend`): setup, app shell, split view, host dashboard, visitor chat · frontend dependencies · **merges to `main`** |
| **Obai Merdad** | Backend Lead · Tech decisions | The backend (`03-Backend`): store, operator simulator, host API, demo control endpoints · supports the agent's LLM integration · backend dependencies · **first call on day-to-day technical questions** |
| **Khalid Baroud** | AI Agent · Demo tooling | The AI agent (`04-Agent`): language, intents, diagnosis, replies, languages · demo data & personas, automated end-to-end tests, presenter panel (`06-Demo`, `05-Frontend/src/pages/demo`) · drives the live demo |
| **Yasser** | Pitch · Brand · Language QA · Evidence | Pitch slides & design and story draft (`07-Pitch`) · final logo & brand files (`08-Brand`) · language quality testing and reply text review (`06-Demo/LANGUAGE_QA.md`) · real-world evidence · backup video |

## Folder ownership
Edit only what you own. Anything else goes through a Pull Request reviewed by its owner.

| Path | Owner |
|---|---|
| `00-Idea`, `00-Roles`, `01-Requirements`, `02-Architecture`, `CLAUDE.md`, `06-Demo/DEMO_SCENARIO.md` | Riyadh |
| `04-Agent` | Khalid |
| `03-Backend` | Obai |
| `05-Frontend` (all, except the presenter panel) | Hisham |
| `05-Frontend/src/pages/demo` (presenter panel), `06-Demo` (data, tests) | Khalid |
| `07-Pitch`, `08-Brand`, `06-Demo/LANGUAGE_QA.md` | Yasser |
| **Shared**: `02-Architecture/API_CONTRACTS.md`, `05-Frontend/src/shared/`, `03-Backend/app/main.py` | PR + Riyadh approval |

## How the work connects
- **Obai ↔ Hisham**: the API contract is the line between backend and frontend. Lock it in the first 30 minutes of session 1.
- **Khalid ↔ Obai**: the agent reads and changes lines **only** through Obai's operator simulator. Obai mounts the agent router in `main.py` and helps with the LLM integration.
- **Khalid ↔ Hisham**: the visitor chat screen calls the agent's `/agent/chat` exactly as in the contract.
- **Yasser → Khalid**: language test results and corrected reply texts go to Khalid as Issues.
- **Riyadh → everyone**: bugs found while running the full scenario go to their owner as Issues.

## Decision rules
- **Product / scope / priority** → Riyadh decides.
- **Day-to-day technical questions** → Obai answers first.
- **Technical disagreement** → Obai and Hisham settle it within 10 minutes; if stuck, Riyadh decides.
- **Merging** → Hisham merges to `main` after one review.
- **New feature mid-build** → only if it serves a row in `06-Demo/DEMO_SCENARIO.md`.
- **What we announce on stage** (languages, numbers) → only what Yasser and Khalid have tested.

## Daily rhythm (each session)
- 4:00 PM — 10-minute stand-up: done / doing / blocked (Riyadh runs it)
- Every ~90 min — quick sync, merge what works
- 9:00 PM — final merge of the session; `main` must run the demo

## Stage roles on judging day
- Speaker: **Riyadh** · Slides: **Yasser** · Demo driver: **Khalid** · Technical Q&A: **Khalid** (AI), **Obai** (backend), **Hisham** (frontend)

## Session plan — who does what, when

### Before Session 1 (Dec 5–6)
- [ ] **Riyadh**: invite everyone; confirm roles; write and lock `06-Demo/DEMO_SCENARIO.md` with exact sentences
- [ ] **All**: Claude Code working; clone the repo; read `CLAUDE.md`
- [ ] **Obai**: backend runs locally (empty app + `/health`)
- [ ] **Hisham**: frontend runs locally (empty app with the four tabs)
- [ ] **Khalid**: seed data spec + personas; agent plan (languages, 5 faults)
- [ ] **Yasser**: pitch outline (8 slides); test sentences per language

### Session 1 — Sun Dec 6, 4:00–9:30 PM
| Time | Khalid (agent) | Obai (backend) | Hisham (frontend) | Riyadh | Yasser |
|---|---|---|---|---|---|
| 4:00 | Stand-up (all) — Obai + Hisham lock the API contract | | | | |
| 4:30 | Seed data + language detection & intents | Store + operator simulator | App shell + shared API client & theme | Review contract, unblock | Slides 1–4 |
| 6:00 | Diagnosis tree (5 faults) | Host API + demo control endpoints | Host dashboard (KPIs, table) | Review PRs, scope calls | Reply texts per language (review) |
| 8:00 | Replies + `/agent/chat` + first e2e tests | Mount agent, LLM support | Visitor chat screen | **Run the scenario end to end** | Language tests on first build |
| 9:00 | **First merge to main** (all) | | | | |

**Done when:** the chat answers Siti correctly, and the dashboard lists 200 lines.

### Session 2 — Mon Dec 7, 4:00–9:30 PM
| Time | Khalid | Obai | Hisham | Riyadh | Yasser |
|---|---|---|---|---|---|
| 4:00 | Stand-up (all) | | | | |
| 4:10 | More languages + fixes from Yasser · presenter panel | Backend fixes, edge cases | Alerts + top-up, live refresh | Full scenario run, bug list | Slides 5–8 + design · final logo |
| 6:30 | Agent polish, e2e tests green | Support integration | Split view, translations, polish | Re-run after fixes; voice (stretch) | Final language report → what we announce |
| 8:00 | Integration + fixes (all) · dry run #1 | | | | Screenshots for slides |
| 9:00 | **Feature freeze. Final merge.** | | | | Rough backup video |

**Done when:** the full scenario runs twice in a row without errors.

### Tue Dec 8 — before 4:00 PM
- [ ] **Yasser**: final slides with real screenshots and evidence; final backup video
- [ ] **Riyadh**: approve the deck; final story; stage roles
- [ ] **All**: two timed rehearsals; one teammate plays a tough judge (`07-Pitch/JUDGE_QA.md`)
- [ ] Laptop charged, demo reset, backup video on the desktop

### Stretch goals (only after the scenario is stable)
- [ ] Pre-arrival plan screen — Hisham (UI) + Obai (endpoint)
- [ ] Voice call simulation — Riyadh (UI) + Khalid (agent)
- [ ] More languages (each one tested by Yasser) — Khalid
- [ ] Bulk SIM order — Obai + Hisham
