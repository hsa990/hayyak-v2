# Hand-off notes (8 Dec 2026)

New ownership (see `DECISIONS.md`): **Hisham, frontend**. **Obai, voice**. **Riyadh, backend**.
Everything below was built in Riyadh's session. Run it with the backend from `feat/riyadh-tickets-backend` (PR #5) on
`127.0.0.1:8000` and the frontend from `claude/project-thread-wk0xgx` (PR #7) on `localhost:5173`.

## For Hisham: frontend (PR #7)

All in `05-Frontend/src/call/`:

| What | Where |
|---|---|
| Call screen `#/call`: voice only, no keypad. Everything the caller says goes through `callerSays()`; the phase decides what it means | `CallSim.tsx` |
| Spoken consent, kept word for word in the call log and the ticket's "actions tried" | `consent()` in `CallSim.tsx` |
| "I want a person": one offer to fix first, then a transfer (`wantsAgent()` regex, 5 languages) | `agentRequest()` in `CallSim.tsx`, `voice.ts` |
| Repeat calls: same number + same problem within 24 h after an AI fix → verify → agent, with the earlier call's steps | `lastResolved()`, `repeatEscalate()` in `CallSim.tsx`. History in localStorage `hayyak.call.history` (demo browser only) |
| Callers and prompts in ar / en / ur / id / hi (Arabic and English first in the list) | `callScript.ts` |
| Agent desk `#/agent`: hand-off context, copilot, live captions, ticket review | `AgentDesk.tsx` |
| Live link between the two windows (BroadcastChannel + localStorage, **not** SIP) | `live.ts` |
| Translation tiers: same language → phrase bank → `/live/translate` (Claude) → Chrome translator → shown as failed | `translate.ts` |
| Tickets client (`/cases`), results page `#/results` | `casesApi.ts`, `Results.tsx` |

**To do (Hisham):** move repeat-call detection from browser storage to the server. At call end `POST /cases/calls`,
at call start `GET /cases/calls/repeat`, and pass `repeat_of` to the ticket. See `03-Backend/CASES_API.md` (PR #5).

Known gaps: the `04-Agent` agent sometimes misreads the intent and tags Arabic as Persian (issue #11). The call
falls back to the scripted line and says so on screen.

## For Obai: voice

Obai decides the voice engine (OmniVoice or ElevenLabs). What follows is a **suggestion only**: it is not pushed, and it lives on Riyadh's laptop in the local branches `voice-suggestion-backend` and `voice-suggestion-frontend`. Ask Riyadh if you want it.

- **Browser voice in PR #7** (`05-Frontend/src/call/voice.ts`): `pickVoice()` prefers natural/online voices. The suggestion
  makes Natural voices always win, plays them at normal speed, and shows the voice in use next to the 🔊 button.
  Speech recognition is the browser's (`listen()`, `listenLive()`); it needs internet.
- **Server voice behind a key (suggestion)** (`03-Backend/app/live/tts.py`, routes in `app/live/router.py`):
  - `GET /live/tts/status` returns `{engine, languages}`; `engine: null` = off.
  - `POST /live/tts {text, lang}` returns `audio/mpeg`; `503` makes the frontend use the browser voice instead.
  - ElevenLabs: set `ELEVENLABS_API_KEY` (optional `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL`, default
    `eleven_multilingual_v2`). **Urdu is not in that model's language list**, so Urdu stays on the Edge voice.
  - Azure Speech neural voices (covers all 5 languages): `AZURE_SPEECH_KEY` + `AZURE_SPEECH_REGION`.
    `HAYYAK_TTS=azure|elevenlabs` chooses one when both keys are set.
  - Keys are read from the environment only (never commit them). Restart the backend after setting one.
  - Standard library only (no new package). Tests: `03-Backend/tests/test_live_tts.py`.
- Not done: choosing the ElevenLabs voice, measuring latency with a real key, and streaming audio
  (today the whole sentence is fetched, then played).
