# 00 · Roles

## Team SYNTRA
| Member | Role | Owns |
|---|---|---|
| **Riyadh Barnawi** | Team Leader · Product & Business | Scope and priorities, requirements, architecture docs, pitch, final say on product decisions |
| **Hisham Albaiti** | Full-Stack · Host Dashboard & Integration | Backend (`03-Backend`), host dashboard screen, frontend setup, **merges to `main`** |
| **Obai Merdad** | Full-Stack · AI & Visitor Channels | AI agent (`04-Agent`), visitor chat screen, languages, voice (stretch) |
| **Khalid Baroud** | QA · Live Demo · Brand | Demo data, scenario, demo controls, tests, backup video (`06-Demo`), final logo & brand files (`08-Brand`) |

## Folder ownership
Edit only what you own. Anything else goes through a Pull Request reviewed by its owner.

| Path | Owner |
|---|---|
| `00-Roles`, `01-Requirements`, `02-Architecture`, `07-Pitch` | Riyadh |
| `03-Backend` | Hisham |
| `04-Agent` | Obai |
| `05-Frontend/host` · `05-Frontend/visitor` · `05-Frontend/demo-panel` | Hisham · Obai · Khalid |
| `05-Frontend/shared`, `02-Architecture/API_CONTRACTS.md` | **Shared**: PR + Riyadh approval |
| `06-Demo`, `08-Brand` | Khalid |

## Decision rules
- **Product / scope / priority** → Riyadh decides.
- **Technical disagreement** → Hisham and Obai settle it within 10 minutes; if stuck, Riyadh decides.
- **Merging** → Hisham merges to `main` after one review.
- **New feature mid-build** → only if it serves a row in `06-Demo/DEMO_SCENARIO.md`; otherwise it goes to stretch goals.

## Daily rhythm (each session)
- 4:00 PM — 10-minute stand-up: done / doing / blocked
- Every ~90 min — quick sync, merge what works
- 9:00 PM — final merge of the session; `main` must run the demo

## Stage roles on judging day (Riyadh assigns)
- Speaker(s): ______  · Demo driver: ______ · Technical Q&A: ______

## Session plan — who does what, when

Tick items as you finish them. Detailed specs live in each folder's `README.md`.

### Before Session 1 (tonight, Dec 5)
- [ ] **Riyadh**: create private GitHub repo `hayyak-platform`, push this skeleton, invite the team
- [ ] **Riyadh**: confirm stack + ownership in the group chat; approve `06-Demo/DEMO_SCENARIO.md` draft
- [ ] **All**: Claude Code working on your laptop; clone the repo; read `02-Architecture`
- [ ] **Hisham**: backend + frontend project setup runs locally (empty app, health check)
- [ ] **Obai**: LLM API key tested (optional); list sample visitor messages in Indonesian and Urdu
- [ ] **Khalid**: draft seed data spec + personas (`06-Demo`); write the scenario with real names

### Session 1 — Sun Dec 6, 4:00–9:30 PM
| Time | Hisham | Obai | Khalid | Riyadh |
|---|---|---|---|---|
| 4:00 | 10-min stand-up (all) | | | |
| 4:10 | Store + operator mock | Language detection + intents | Seed data file | Lock scenario, start pitch outline |
| 6:00 | Host API (summary, lines, alerts) | Diagnosis tree + templates | Demo control endpoints | Review PRs, pitch slides 1–4 |
| 8:00 | Host dashboard screen (KPIs, table) | `/agent/chat` endpoint | First end-to-end tests | Pitch slides 5–8 |
| 9:00 | **First merge to main** (all) | | | |

**Done when:** chat endpoint answers Siti's message correctly, and the dashboard lists 200 lines.

### Session 2 — Mon Dec 7, 4:00–9:30 PM
| Time | Hisham | Obai | Khalid | Riyadh |
|---|---|---|---|---|
| 4:00 | Stand-up (all) | | | |
| 4:10 | Alerts + top-up button, live refresh | Visitor chat screen (phone frame) | Presenter control panel | Pitch script + timing |
| 6:30 | Split view (phone + dashboard) | Arabic translation under replies, polish | Full scenario test, bug list | Judge Q&A sheet |
| 8:00 | Integration + fixes (all) | | | Dry run #1 |
| 9:00 | **Feature freeze. Final merge.** | | Record rough backup video | |

**Done when:** the full scenario in `06-Demo/DEMO_SCENARIO.md` runs twice in a row without errors.

### Tue Dec 8 — before 4:00 PM
- [ ] **Khalid**: record the final backup video of the full demo
- [ ] **Riyadh**: final slides; assign who speaks, who drives the demo, who answers tech questions
- [ ] **All**: two timed rehearsals, one teammate plays a tough judge
- [ ] Laptop charged, demo reset, backup video on the desktop

### Stretch goals (only after the scenario is stable)
- [ ] Voice call simulation (browser speech) — Obai
- [ ] More languages (Bengali, Turkish) — Obai
- [ ] Bulk SIM order screen — Hisham
