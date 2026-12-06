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
- [ ] Top-up on Aslam changes his balance and status, visible from both agent and host
- [x] Wrong cases return clear 404/409 errors (bad amount: 422)
- [x] `GET /operator/plans`: fictional package catalogue, the only source of prices (Hayyak report pages 5 and 7)

**For Khalid's agent:** import the functions, don't call HTTP: `from app.operator_mock.service import get_line, topup, activate, plans, LineNotFound, InvalidLineState`. Pass `source="agent"` and `channel="whatsapp"|"sms"|"app"` to `topup()` so the event log shows where it came from.


## C. Host API (`app/host/`)
Serves the campaign supervisor's dashboard. Contract: `02-Architecture/API_CONTRACTS.md` §2. Demo group id: `alnoor`.

### Endpoints
- [ ] `GET /host/groups/{group_id}/summary` → total + counts per status (+ `no_consent`)
- [ ] `GET /host/groups/{group_id}/lines?status=&q=`
  - filter by status, search by name or number
  - sort: not_activated → suspended → low_balance → no_consent → active
- [ ] `GET /host/groups/{group_id}/alerts` → lines needing action (low balance, not activated, suspended), newest first, Arabic message
- [ ] `POST /host/lines/{msisdn}/topup` → forwards to the operator mock; 403 without consent

### Privacy rule (must have)
- [ ] Lines with `consent: false`: status shown as `no_consent`, number masked (e.g. `0590••••07`), **no balance or usage**

### Done when
- [ ] Summary counts add up to 200
- [ ] Zeroing Aslam's balance makes an alert appear within one refresh


## D. Wiring
- [ ] Include the agent router from `04-Agent` (Khalid) and the demo control router (yours, spec in `06-Demo/README.md` §B) in `app/main.py`
