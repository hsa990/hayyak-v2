# حيّاك · HAYYAK

**A voice layer for the operator's call line, so every visitor gets served in their own language.**
Team SYNTRA · Telethon 2026 · Challenge 2.3 (SIM Support for Visitors)

**Live demo:** https://hayyak-syntra.netlify.app · demo video at [`#/watch`](https://hayyak-syntra.netlify.app/#/watch)

## The problem

Saudi Arabia hosts visitors from more than 165 countries, but operator call centers serve in Arabic and English. A pilgrim whose SIM won't work calls the support line and gets an IVR menu they can't understand. They hang up, call again, or queue at a branch.

## What HAYYAK does

HAYYAK sits in front of the operator's existing IVR. It doesn't replace the call center.

1. The caller talks in their own language. HAYYAK detects the language and runs the IVR flow in it (Arabic, English, Urdu, Indonesian, Hindi and Bengali in the demo).
2. Line facts come from the operator, not from guessing. HAYYAK reads the caller's line by caller ID: status, balance, outages in their area. It confirms what it heard with the caller instead of assuming.
3. Simple cases close on the call. Activation steps, balance, data settings, a known outage. Nothing is charged until the caller says yes.
4. Everything else goes to a human agent. The agent gets a short case summary in Arabic plus a live translation, so any agent can serve any caller. The agent answers; the AI only interprets.

It rolls out as one IVR branch for callers who don't pick Arabic or English, so the operator changes nothing else.

## Try it

| Page | What you see |
|---|---|
| [`#/`](https://hayyak-syntra.netlify.app/#/) | The operator-facing homepage |
| [`#/call`](https://hayyak-syntra.netlify.app/#/call) | A caller's IVR call, spoken in their language |
| [`#/agent`](https://hayyak-syntra.netlify.app/#/agent) | The agent desk that receives a transfer |
| [`#/trial`](https://hayyak-syntra.netlify.app/#/trial) | Guided trial over the call and the agent desk |
| [`#/tickets`](https://hayyak-syntra.netlify.app/#/tickets) | Ticket workspace |
| [`#/impact`](https://hayyak-syntra.netlify.app/#/impact) | ROI model for the operator |
| [`#/geo`](https://hayyak-syntra.netlify.app/#/geo) | Campaign operations map |

## Repository

| Folder | What's in it |
|---|---|
| [`03-Backend`](03-Backend) | FastAPI server: calls, cases, operator mock, voice relay. Deployed on Railway |
| [`04-Agent`](04-Agent) | The language and intent agent (local model through Ollama, rule-based fallback) |
| [`05-Frontend`](05-Frontend) | Vite + React + TypeScript site. Deployed on Netlify |
| [`06-Demo`](06-Demo) | Demo data (200 fictional lines), demo scenario, language QA, tests |
| [`08-Brand`](08-Brand) | Colors, fonts, brand book draft |
| [`09-Voice`](09-Voice) | Voice servers (ElevenLabs, local OmniVoice), recorder, live-voice script |
| [`00-Idea`](00-Idea) · [`02-Architecture`](02-Architecture) | Team report (source of the business figures) · API contract |

## Run it locally

Backend:

```bash
python -m pip install -r 03-Backend/requirements.txt
cd 03-Backend && uvicorn app.main:app --reload --host 127.0.0.1 --port 8000   # API docs at /docs
```

Frontend:

```bash
cd 05-Frontend && npm install && npm run dev    # http://localhost:5173
```

Tests, from the repo root:

```bash
python -m pytest -q
```

The call screen speaks with pre-recorded prompts out of the box. For live voices see [`09-Voice/README.md`](09-Voice/README.md).

## Honest status

This is a hackathon prototype. Operator data is simulated: the lines, balances and outages come from `06-Demo/data/seed_lines.json`, and no real operator system is connected. Urdu, Indonesian, Hindi and Bengali text hasn't been reviewed by native speakers yet.

## Team SYNTRA

| | Role |
|---|---|
| Riyadh | Product and backend |
| Hisham | Frontend and deployment |
| Obai | Voice |
| Khalid | AI agent |
| Yasser | Pitch, brand and language QA |
