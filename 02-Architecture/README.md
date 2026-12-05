# 02 · Architecture

Everything technical the whole team must agree on. Also the guide for every Claude Code session.

## Stack (agreed; changes need Riyadh)
| Layer | Choice |
|---|---|
| Backend | Python 3.9+ · FastAPI · in-memory store (no database) |
| Agent | Python module in `04-Agent`, imported by the backend; rules first, optional LLM via env var |
| Frontend | React 18 · TypeScript · Vite · plain CSS with brand tokens |
| Data | Fictional JSON seed in `06-Demo` |
| Tests | pytest, end-to-end against the API |

## System design
```
 Visitor chat (05-Frontend/visitor)          Host dashboard (05-Frontend/host)
          │ POST /agent/chat                         │ GET /host/... · POST top-up
          ▼                                          ▼
   ┌───────────────┐                        ┌───────────────┐
   │ Agent (04)    │                        │ Host API (03) │
   │ lang → intent │                        │ consent filter│
   │ → diagnosis   │                        └───────┬───────┘
   └──────┬────────┘                                │
          ▼                                         ▼
   ┌───────────────────────────────────────────────────────┐
   │ Operator simulator (03) — the ONLY place that changes │
   │ a line: status, balance, activation                   │
   └───────────────────────────┬───────────────────────────┘
                               ▼
              In-memory store ← seed data (06-Demo)
                               ▲
              Demo controls (06): reset · trigger events
```

## Quality principles (أولوياتنا في البناء)
These come before adding more features or more languages.

| Principle | What it means in practice |
|---|---|
| **Quality over quantity** (الجودة أهم من العدد) | Every language and feature we announce is tested end to end. A language not tested with real sentences is not announced. |
| **Accuracy** (الدقة) | Diagnosis is based on the line's real status from the operator simulator, never a guess. No invented prices or numbers. |
| **Works without internet** (بدون إنترنت) | The demo never depends on the internet: rules and ready replies cover the core languages; the LLM only improves free text. Fonts and assets bundled locally. |
| **Reliability** (الاعتمادية) | The full scenario runs twice in a row without errors; one-click reset; backup video ready; no crash if the LLM or network fails. |
| **Simple design and use** (سهولة التصميم والاستخدام) | One clear action per screen; large readable text; Arabic RTL for hosts; a visitor or a supervisor understands it without explanation. |

## Design principles
1. **One source of truth**: the store. Agent and dashboard read the same line, so a top-up in chat clears the dashboard alert instantly.
2. **AI decides, tools act**: the agent chooses a diagnosis; only the operator simulator changes a line.
3. **Refresh by polling** every 2 seconds (no websockets).
4. **Offline-safe**: the demo works on rules alone; the LLM only helps with free text.
5. **Privacy by design**: no consent → no balance or usage for the host.
6. **Never** collect biometrics, verify identity, or store passports — not in code, not in UI copy.

## API
Full request/response shapes: [`API_CONTRACTS.md`](API_CONTRACTS.md). Change a shape → update the contract in the same PR.

## Repository layout (when filled)
```
03-Backend/   app/main.py · app/store.py · app/operator_mock/ · app/host/ · requirements.txt
04-Agent/     agent/ (language, intents, diagnosis, templates, llm, router)
05-Frontend/  Vite app: src/shared/ · src/pages/host/ · src/pages/visitor/ · src/pages/demo/
06-Demo/      data/seed_lines.json · seed script · tests/ · DEMO_SCENARIO.md
```

## Coding rules
- Small, working changes; run tests before every PR.
- Host UI in Arabic (RTL). Visitor replies in the visitor's language + Arabic translation.
- No secrets in Git: keys go in `.env` (see `.env.example`).
- AI never invents prices and never acts without the visitor's explicit "yes".

## Git workflow
- Branches: `feat/<name>`, `fix/<name>`, `test/<name>`
- Commits: short imperative English (`Add top-up button to alerts`)
- Flow: branch → test → PR (template auto-fills) → one review within 15 min → Hisham merges
- Merge to `main` at least once per session; `main` is always demo-ready.

## Instructions for Claude Code sessions
- Ask which teammate owns the session, then work only inside their folders (see `00-Roles`).
- Read the `README.md` of the folder before writing code; tick checklist items you complete.
- Follow `API_CONTRACTS.md` exactly; propose changes instead of silently changing shapes.

## Run (once filled)
```bash
cd 03-Backend && pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000
cd 05-Frontend && npm install && npm run dev        # http://localhost:5173
python -m pytest -q                                  # from repo root
```
