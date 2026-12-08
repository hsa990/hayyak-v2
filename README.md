# حيّاك HAYYAK by SYNTRA

**Replace the experience. Not the infrastructure.**
An AI voice front door that replaces a telecom operator's menu-based IVR. The operator keeps its telephony, systems and agents.

*Understand. Act. Translate. Resolve. Never start over.*

Team SYNTRA · Telethon 2026 · all data is fictional and every operator system is simulated.

> **Read first:** [`00-Idea/DECISIONS.md`](00-Idea/DECISIONS.md). Where it disagrees with older docs (the visitor-SIM / Hajj-group story), it wins.
> Using Claude Code? It reads [`CLAUDE.md`](CLAUDE.md) automatically: the rules for the parallel sessions.

## What it does
The caller speaks in their own language. Today that means Arabic, English, Urdu or Indonesian, and only languages approved in [`06-Demo/LANGUAGE_QA.md`](06-Demo/LANGUAGE_QA.md) are claimed. HAYYAK detects the language and replies in it. The call can then be resolved at three levels:

1. **AI voice agent.** It reads the caller's line context (status, credit, known outages). It runs only predefined, authorised actions, and only after the caller's explicit yes. Then it **verifies the outcome** with the operator.
2. **Human agent with live translation.** The agent gets the whole case: original words, Arabic summary, diagnostics done, actions tried and the reason for escalation. They then talk to the caller with turn-based two-way translation.
3. **Intelligent ticket.** The backend creates it with priority, department and duplicate prevention. Follow-ups go to the customer in their language (simulated).

A transfer or a ticket is **never** counted as a resolution. Only a verified outcome is.

## Try it
| Route | Screen |
|---|---|
| `#/` | Operator homepage (the judges' QR lands here) |
| `#/call` | Experience a call (demo scenario: internet not working) |
| `#/agent` | Human agent desk with turn-based translation |
| `#/results` | Operations: verified resolutions apart from transfers and tickets |
| `#/tickets` | Ticket workspace |
| `#/integrate` | How it integrates with operator systems: built / simulated / proposed |
| `#/impact` | Impact & ROI projection with editable assumptions |
| `#/visitors`, `#/ops`, `#/geo`, `#/demo` | Earlier v1 experiences, kept |

## Built, simulated, proposed
- **Built and tested:** language detection and switching, controlled orchestration (rules decide; the LLM only phrases free text and translates), caller context, outcome verification, handoff, turn-based translation, tickets with a status lifecycle.
- **Simulated:** operator systems (CRM, billing, network incidents, SIM): `03-Backend` operator simulator and `/netsim`. SMS/WhatsApp follow-ups: drafted, never sent. Voice runs in the browser (Web Speech). It is **not** SIP telephony.
- **Proposed for production:** SIP/IVR integration, the operator's agent queue, knowledge base, messaging gateways.
- The core demo runs with **no internet and no LLM key**. A key only improves free text and translation, and it stays on the server.

## Run it locally
```bash
python -m pip install -r 03-Backend/requirements.txt
cd 03-Backend && uvicorn app.main:app --reload --host 127.0.0.1 --port 8000   # API docs at /docs
```
```bash
cd 05-Frontend && npm install && VITE_USE_MOCK=false npm run dev   # http://localhost:5173
```
Tests: `python -m pytest -q` from the repo root. Optional keys go in `.env` (see [`.env.example`](.env.example)). Never commit `.env`.

## Repository map
| Folder | What it covers | Owner |
|---|---|---|
| [`00-Idea`](00-Idea) | Idea and **DECISIONS.md** | Riyadh |
| [`00-Roles`](00-Roles) | Team, ownership, decision rules | Riyadh |
| [`01-Requirements`](01-Requirements) | Scope and requirements (v1; see DECISIONS.md) | Riyadh |
| [`02-Architecture`](02-Architecture) | Stack, system design, API contracts | Riyadh (shared) |
| [`03-Backend`](03-Backend) | FastAPI server, operator simulator, tickets (`/cases`), `/netsim`, translation | Obai |
| [`04-Agent`](04-Agent) | Agent logic | Khalid |
| [`05-Frontend`](05-Frontend) | React app. Call, agent desk and results (`src/call`): Riyadh. Product pages (`src/ivr`) and app shell: Hisham | Hisham · Riyadh |
| [`06-Demo`](06-Demo) | Demo data, tests, scenario, language QA | Khalid · Riyadh · Yasser |
| [`07-Pitch`](07-Pitch) | Deck, demo script, judge Q&A (`07-Pitch/v2`) | Yasser · Hisham |
| [`08-Brand`](08-Brand) | Logo, colours, fonts | Yasser |

## Numbers we use
Only Gartner 2019, a global, cross-industry figure: about **$0.10** per self-service contact vs **$8.01** per live-agent contact, and only **9%** of customers fully resolve through self-service. Everything else in `#/impact` is a labelled assumption.

## Key dates
- **Tue Dec 8**, from 4:00 PM: judging (presentation, live demo, Q&A)
- **Wed Dec 9**: closing ceremony
