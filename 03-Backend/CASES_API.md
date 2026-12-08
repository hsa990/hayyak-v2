# HAYYAK v2 backend: cases, calls, live translation, network checks

Owner: Riyadh (backend). Branch `feat/riyadh-tickets-backend` (PR #5). All state lives in the demo session
(`X-Hayyak-Session` header); `POST /demo/reset` clears it. Network data and SMS are **simulated** and say so.

## Calls (repeat-call detection) — `/cases/calls`

| Call | Use |
|---|---|
| `POST /cases/calls` `{case_ref, msisdn, language, intent, outcome, verified, steps[], consents[], repeat_of?}` | At the end of every call. `outcome`: `ai_resolved` (only after re-reading the line) · `handoff` · `abandoned`. `consents[]`: `{action, answer, words, language, at?}` with the caller's **exact words**. One record per `case_ref`. |
| `GET /cases/calls?msisdn=` | That number's calls, newest first. |
| `GET /cases/calls/repeat?msisdn=&intent=&window_hours=24` | At call start (or once the problem is known). `{repeat, previous, open_ticket}`: `repeat` is true when HAYYAK closed the **same problem** for this number as resolved within the window. Then: verify, transfer, and pass `repeat_of = previous.case_ref` to the ticket. |

## Tickets — `/cases/tickets`

- `POST /cases/tickets/preview` → the proposed ticket (priority, department, SLA, follow-up) for the agent to review. Stores nothing.
- `POST /cases/tickets` `{…, edits, by}` → `{ticket, created, duplicate}`. One open ticket per `case_ref` (duplicate prevention).
- Optional `repeat_of`: links the earlier call (`previous_call` in the ticket) and sets **high** priority, technical investigation.
- `GET /cases/tickets`, `GET /cases/tickets/{id}`, `POST /cases/tickets/{id}/status` `{status, note}`. `resolved` re-reads the line
  from the operator first (409 if it can't). Each status sends a simulated follow-up in the customer's language.
- `GET /cases/lifecycle`: statuses, transitions, priority rules.

## Outcomes and metrics — `/cases/outcomes`, `/cases/metrics`

- `POST /cases/outcomes` `{case_ref, kind, translated}`; `kind`: `ai_verified`, `agent_resolved`, `transferred`, `ticket_created`, `abandoned`.
- `GET /cases/metrics`: verified resolutions apart from transfers and tickets, plus `repeat_calls_after_ai_fix`
  (AI fixes that did not hold). A transfer or a ticket is never counted as a resolution.

## Live translation — `/live`

- `POST /live/translate` `{text, source, target}` (ar, en, ur, id, hi) → `{text, engine, ms}`. Claude, key from `ANTHROPIC_API_KEY`.
  `503` when no key or the service fails: the frontend falls back and shows it.

## Network checks (simulated) — `/netsim`

- `GET /netsim/lines/{msisdn}` → `{data_session: up|down, last_reregistration, simulated: true}`.
- `POST /netsim/lines/{msisdn}/reregister` `{consent: true, words, language}` → `403` without consent; the response keeps the
  consent record. Success is never assumed: read the data session again.
- Demo lines: 0590000012 (Hindi), 0590000013 (Arabic) recover after re-registration; 0590000010 (Indonesian),
  0590000019 (English) keep a persistent fault.
