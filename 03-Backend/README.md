# 03 · Backend — owner: Obai (backend lead)

> The frontend (Hisham) consumes this API exactly as written in `02-Architecture/API_CONTRACTS.md`. Agree on any change with Hisham first.

API server, shared data store, operator simulator and host API.

## A. Setup
- [x] `requirements.txt`: fastapi, uvicorn, httpx, pytest (+ anthropic, optional), pinned
- [x] `app/main.py`: FastAPI app, CORS open for `localhost` / `127.0.0.1` on any port (Vite 5173, 5174, Next.js 3000), include the routers
- [x] `GET /health` → `{ "ok": true, "lines": 200, "seed": ..., "llm": false }`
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

**For Khalid's agent:** the agent is a separate service and talks to the backend over HTTP only (it never imports `03-Backend`). Read lines with `GET /operator/lines/{msisdn}` and prices with `GET /operator/plans`. Top up with `POST /operator/lines/{msisdn}/topup` and body `{"amount_sar": 20, "source": "agent", "channel": "whatsapp"|"sms"|"app"}` (`activate` takes the same optional `source` and `channel`), so the event log shows who did it and on which channel. Both fields are optional; without them the event says `operator`.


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
- [x] Connect Khalid's agent over HTTP (`app/agent_proxy.py`). The agent runs as its own service (default `http://127.0.0.1:8001`). `POST /agent/chat` on 8000 forwards the body (`session_id`, `msisdn`, `message`, `channel`) to the agent's `POST /api/chat`. The reply keeps the contract shape, and `line` is always re-read from the simulator. If the agent is off (about 0.3 s to notice), slower than 15 s, errors, or sends no `reply`, the visitor gets `app/agent_stub.py`'s answer (`"stub": true`, diagnosis `unknown`). A crashed model never takes the dashboard down. `/demo/reset` and `POST /agent/sessions/reset` also call the agent's `POST /api/sessions/reset` (best effort). `/health` shows `"agent": "real"` when something answers at the agent URL, else `"stub"`.
  - Settings in the root `.env` (all optional): `AGENT_URL`, `AGENT_CHAT_PATH` (default `/api/chat`), `AGENT_RESET_PATH` (default `/api/sessions/reset`), `AGENT_TIMEOUT_S` (default 15).
  - Field names are mapped in one place, `to_contract()` in `app/agent_proxy.py`. Until Khalid's `api/API.md` is in the repo, the agent should answer with the contract's field names; extra fields pass through.
  - Run for the demo: the agent on 8001 (Khalid's instructions), then the backend on 8000 as above.
- [x] `app/privacy.py`: `mask_for_llm(text, names)` hides numbers, e-mails and names before anything goes to an LLM (Hayyak report). Khalid: call it in `llm.py`.
- [x] `POST /agent/chat` accepts an optional `channel` (`whatsapp` · `sms` · `app`, default `app`): the agent works in these 3 channels.
- [x] Include the demo control router (yours, spec in `06-Demo/README.md` §B) in `app/main.py`
