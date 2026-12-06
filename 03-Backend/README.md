# 03 · Backend — owner: Obai (backend lead)

> The frontend (Hisham) consumes this API exactly as written in `02-Architecture/API_CONTRACTS.md`. Agree on any change with Hisham first.

API server, shared data store, operator simulator and host API.

## A. Setup
- [x] `requirements.txt`: fastapi, uvicorn, httpx, pytest (+ anthropic, optional), pinned
- [x] `app/main.py`: FastAPI app, CORS open for `localhost` / `127.0.0.1` on any port (Vite 5173, 5174, Next.js 3000), include the routers
- [x] `GET /health` → `{ "ok": true, "lines": 200, "seed": ..., "agent": "real"|"stub", "llm": false, "llm_ms": null, "llm_url": ..., ... }`
- [x] `app/store.py`: in-memory store loaded from `06-Demo/data/seed_lines.json`
  - functions: `reset()`, `all_lines()`, `get_line(msisdn)`, `update_line(msisdn, **changes)`, `events()`
  - every update stamps `updated_at` and logs an event (keep the last 50)
  - thread-safe enough for a demo (a simple lock)

### Run
`python -m pip install -r 03-Backend/requirements.txt`, then `cd 03-Backend && uvicorn app.main:app --reload --host 127.0.0.1 --port 8000` → API docs at `/docs`

### Done when
- [x] Server starts, `/health` works, store holds 200 lines after startup

> Until Khalid ships `06-Demo/data/seed_lines.json`, the store uses a stand-in generator in `app/fallback_seed.py` (200 fictional lines, fixed seed). His file wins as soon as it exists.


## B. Operator simulator (`app/operator_mock/`)
Simulates the telecom operator's B2B API. **The only module allowed to change a line.**
In production it is replaced by a client for the partner operator. Contract: `02-Architecture/API_CONTRACTS.md` §1.

### Endpoints
- [x] `GET /operator/lines/{msisdn}` → status, balance, data, plan, updated_at (404 if unknown)
- [x] `POST /operator/lines/{msisdn}/topup` `{amount_sar}`
  - amount 0–500; refuse with 409 if the line is `not_activated` or `suspended`
  - add balance and data (rule of thumb: 1 SAR ≈ 180 MB)
  - recompute status: balance < 5 SAR → `low_balance`, else `active`
- [x] `POST /operator/lines/{msisdn}/activate` → `not_activated` becomes `active` with a starter balance
  - this simulates the operator finishing registration; biometrics never happen in Hayyak
- [x] `POST /operator/sims/bulk-order` `{group_id, count, plan}` → returns an order id (no real effect, stretch)

### Done when
- [x] Top-up on Aslam changes his balance and status, visible from both agent and host
- [x] Wrong cases return clear 404/409 errors (bad amount: 422)
- [x] `GET /operator/plans`: fictional package catalogue, the only source of prices (Hayyak report pages 5 and 7)

**For Khalid's agent:** import the functions, don't call HTTP: `from app.operator_mock.service import get_line, topup, activate, plans, LineNotFound, InvalidLineState`. **The agent never calls `topup()` itself.** It creates a pending offer, and the money moves only when the visitor confirms:
- [x] `create_offer(msisdn, amount_sar, source="agent", channel=...)` → `{offer_id, msisdn, amount_sar, status: "pending", source, channel, created_at, expires_at, confirmed_at}`. One open offer per line (a new one replaces it), expires after 10 minutes. 409 if the line is not activated or suspended.
- [x] `confirm_offer(offer_id, channel=...)` → `{offer, line}`. Call it only after the visitor's explicit yes: the app's button, or a chat "yes" that the agent detects with code rules, never the LLM. A second confirm returns the same result and charges nothing. Declined, replaced or expired: 409 (`OfferClosed`). Unknown id: `OfferNotFound`.
- [x] `decline_offer(offer_id)`, `list_offers(msisdn, status=None)`. `/demo/reset` forgets every offer.
- HTTP for the frontend: `POST /operator/lines/{msisdn}/topup-offers` `{amount_sar, source?, channel?}` · `GET /operator/lines/{msisdn}/topup-offers?status=pending` · `POST /operator/topup-offers/{offer_id}/confirm` `{channel?}` · `POST /operator/topup-offers/{offer_id}/decline` (404 unknown offer).
- In the chat reply, put the offer in `actions`: `[{"type": "topup_offer", "offer_id": "OF-…", "amount_sar": 30}]` so the app can show the confirm button.
- The host's top-up (`POST /host/lines/{msisdn}/topup`) doesn't use offers: there the host is the person confirming.


## C. Host API (`app/host/`)
Serves the campaign supervisor's dashboard. Contract: `02-Architecture/API_CONTRACTS.md` §2. Demo group id: `alnoor`.

### Endpoints
- [x] `GET /host/groups/{group_id}/summary` → total + counts per status (+ `no_consent`)
- [x] `GET /host/groups/{group_id}/lines?status=&q=`
  - filter by status, search by name or number
  - sort: not_activated → suspended → low_balance → no_consent → active
- [x] `GET /host/groups/{group_id}/alerts` → lines needing action (low balance, not activated, suspended), newest first, Arabic message
- [x] `POST /host/lines/{msisdn}/topup` → forwards to the operator mock; 403 without consent

### Privacy rule (must have)
- [x] Lines with `consent: false`: status shown as `no_consent`, number masked (e.g. `0590••••07`), **no balance or usage**

### Done when
- [x] Summary counts add up to 200
- [x] Zeroing Aslam's balance makes an alert appear within one refresh

**Extras (additive, from the Hayyak report):** each host line also has `id`, `nationality`, `language`, `last_seen_at` and `phone_off` (`null` · `"note"` 3-6 h · `"alert"` over 6 h). The summary adds `group_name`, `group_name_en` and `phone_off_6h`. Alerts add `id` and `kind` (a phone off over 6 h is an alert of kind `phone_off`). `phone_off` is not a status value yet, so the frontend's status labels don't break.


## D. Wiring
- [x] Include the agent router from `04-Agent` (Khalid): `main.py` mounts `04-Agent/agent/router.py` when it imports cleanly; otherwise it logs why and mounts `app/agent_stub.py` (same response shape, diagnosis `unknown`), so the demo always starts. `/health` shows which one is live (`"agent": "real"` or `"stub"`). Decided with Khalid on 6 Dec: the agent is mounted in this process (no separate service on 8001). Khalid: export `router` (prefix `/agent`) from `04-Agent/agent/router.py`, keep the package name `agent`, and register your "clear sessions" function with `store.register_reset_hook(fn)`.
- [x] LLM server address: `HAYYAK_LLM_BASE_URL` in the root `.env` (default `http://localhost:11434`), read in `app/config.py` only. Ollama may run on a second machine with a GPU; nothing else hardcodes `localhost:11434`. The backend never runs a model, never reads Ollama's files and never runs `nvidia-smi` (the demo GPU is shared with the model). Khalid's agent reads the same variable and sets its own timeout on every LLM call.
- [x] `/health` checks the LLM: it calls `GET {HAYYAK_LLM_BASE_URL}/api/version` (0.3 s connect, 1 s total, cached 3 s) and returns `llm` (reachable), `llm_ms`, `llm_url`, `llm_version` and `llm_error`.
- [x] `app/privacy.py`: `mask_for_llm(text, names)` hides numbers, e-mails and names before anything goes to an LLM (Hayyak report). Khalid: call it in `llm.py`.
- [x] `POST /agent/chat` accepts an optional `channel` (`whatsapp` · `sms` · `app`, default `app`): the agent works in these 3 channels.
- [x] Include the demo control router (yours, spec in `06-Demo/README.md` §B) in `app/main.py`
