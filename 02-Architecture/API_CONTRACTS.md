# API Contracts — Hayyak

Base URL: `http://localhost:8000`. JSON everywhere. Changing a shape = PR + update this file (shared file: Riyadh approves).
Line status values: `active` · `low_balance` · `not_activated` · `suspended` (host view adds `no_consent`).

## 1. Operator mock (owner: Obai)
Stands in for the partner operator's B2B API. Replaced by a real client after a partnership.

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/operator/lines/{msisdn}` | — | `{msisdn, status, balance_sar, data_mb_left, plan, updated_at}` |
| POST | `/operator/lines/{msisdn}/topup` | `{amount_sar}` (0–500) | same as above; 409 if not activated/suspended |
| POST | `/operator/lines/{msisdn}/activate` | — | same as above; simulates the operator finishing registration |
| POST | `/operator/sims/bulk-order` | `{group_id, count, plan}` | `{order_id, status, ...}` |

## 2. Host dashboard API (owner: Obai · screen: Hisham)
| Method | Path | Returns |
|---|---|---|
| GET | `/host/groups/{group_id}/summary` | `{group, total, counts: {active, low_balance, not_activated, suspended, no_consent}}` |
| GET | `/host/groups/{group_id}/lines?status=&q=` | list of host lines (no balance for `no_consent`) |
| GET | `/host/groups/{group_id}/alerts` | `[{msisdn, visitor_name, status, message_ar, balance_sar, updated_at}]` |
| POST | `/host/lines/{msisdn}/topup` | body `{amount_sar}`; 403 without consent |

Demo group id: `alnoor`.

## 3. Visitor agent (owner: Khalid · chat screen: Hisham)
`POST /agent/chat`
```json
{ "session_id": "uuid", "msisdn": "0590000001", "message": "Kartu SIM saya tidak bisa dipakai" }
```
Response:
```json
{
  "reply": "…in visitor language…", "reply_ar": "…Arabic translation…",
  "language": "id|ur|en|ar", "intent": "sim_not_working", "diagnosis": "registration_pending",
  "engine": "rules|llm", "actions": [{"type": "nearest_outlet"}], "handoff": false,
  "line": {"status": "not_activated", "balance_sar": 0, "data_mb_left": 0}
}
```
Diagnoses: `greeting, registration_pending, activated_ok, balance_offer, balance_ok, topup_done, apn, suspended, plan, declined, unknown`.
`POST /agent/sessions/reset` clears chat memory.

## 4. Demo controls (owner: Obai · presenter panel: Khalid)
| Method | Path | Body |
|---|---|---|
| POST | `/demo/reset` | — (reloads seed data, clears sessions) |
| POST | `/demo/events` | `{msisdn, type: balance_zero|activate|suspend}` |
| GET | `/demo/events` | last 50 state changes |

## Demo personas (stable ids)
| msisdn | Persona | Starting state | Used for |
|---|---|---|---|
| 0590000001 | Siti Rahayu 🇮🇩 | not_activated | registration guidance → activation |
| 0590000002 | Muhammad Aslam 🇵🇰 | active, 15 SAR | balance hits zero → top-up |
| 0590000003 | Budi Santoso 🇮🇩 | active, 35 SAR | no internet → APN steps |
