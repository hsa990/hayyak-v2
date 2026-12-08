# 05 · Frontend

One Vite app with four tabs. **Owner: Hisham (frontend lead)**, except the presenter panel (Khalid).

## A. Setup & app shell — Hisham
- [x] Vite + React + TypeScript project in this folder (`npm create vite@latest . -- --template react-ts`)
- [x] `index.html`: `lang="ar" dir="rtl"`, fonts: Noto Kufi Arabic (titles), IBM Plex Sans Arabic (text)
- [x] App shell with tabs: **العرض المزدوج** (split) · **لوحة المستضيف** · **الزائر** · **تحكم العرض**
- [x] Header: Hayyak wordmark + "No Visitor Left Offline"
- [x] Split view = visitor phone (≈400px) beside the host dashboard — **this is the judges' screen**

### Run
`cd 05-Frontend && npm install && npm run dev` → http://localhost:5173

Until the backend is ready the app uses fake data from `src/mock/` (gold "بيانات تجريبية" pill in the header).
To use Obai's backend: copy `.env.example` to `.env` and set `VITE_USE_MOCK=false`.

### Done when
- [x] All four tabs render; split view shows both pages side by side


## B. Shared code (`src/shared/`) — all, via PR
### api client
- [x] Base URL from `VITE_API_URL` (default `http://localhost:8000`), demo group `alnoor`
- [x] Typed functions for every endpoint in `02-Architecture/API_CONTRACTS.md`
- [x] Types: `LineStatus`, `HostLine`, `Summary`, `Alert`, `ChatReply`
- [x] Arabic status labels: يعمل · رصيد منخفض · غير مفعّل · موقوف · دون موافقة
- [x] Polling hook: refresh every 2 seconds

### theme
Identity tokens — source of truth is `08-Brand/README.md` (logo files from `08-Brand/final/` only):
| Token | Value | Use |
|---|---|---|
| ink | `#0B2E1E` | header, dark text |
| green | `#006C35` | primary buttons, "active" |
| gold | `#C9A227` | accents, active tab |
| sand | `#F7F1E6` | page background |
| line | `#E4DCCB` | borders |
| status-active | `#1F7A4D` | يعمل |
| status-low | `#F2B33D` | رصيد منخفض |
| status-inactive | `#C2410C` | غير مفعّل |
| status-suspended | `#9F1D1D` | موقوف |
| status-off | `#5E6470` | الجوال مغلق |
- [x] Status badges use the status colors above, always with a text label (color-blind friendly); grey for no consent
- [x] Logo: from `08-Brand/final/`; until then, the word "حيّاك" in Noto Kufi Arabic


## C. Host dashboard (`src/pages/host/`) — Hisham
The campaign supervisor's view of all 200 guest lines. Arabic, RTL.

### Layout (top to bottom)
- [x] Title "لوحة المستضيف" + group name
- [x] **6 KPI cards**: total · active · low balance · not activated · suspended · no consent
  - clicking a card filters the table
- [x] **Alerts box** (red edge): each alert = status badge, name, number, and **"شحن 30 ريال"** button for low balance
- [x] **Table**: flag + name · number · status badge · balance · data (GB) · action
  - search box (name or number)
  - no-consent rows show "—" for balance and data
- [x] Auto-refresh every 2 seconds (so demo events appear live)
- [x] Error banner if the backend is down

### Done when
- [x] Zeroing Aslam's balance shows an alert; tapping top-up turns his row green
- [x] Looks clean at 1440px wide in split view


## D. Visitor chat (`src/pages/visitor/`) — Hisham (talks to Obai's `/agent/chat`)
A WhatsApp-style phone that talks to `POST /agent/chat`.

### Build
- [x] Phone frame (~380×680), green header "Hayyak · حيّاك" with persona name and number
- [x] Persona switcher above the phone: Siti 🇮🇩 · Aslam 🇵🇰 · Budi 🇮🇩 (switching starts a new session)
- [x] Bubbles: visitor (light green) vs Hayyak (white); text direction auto per message
- [x] Under each Hayyak reply: **Arabic translation** in smaller grey text
- [x] Tiny debug line under replies (language · diagnosis · action) — helps the judges see the AI reasoning
- [x] "Try" button with the persona's sample message when the chat is empty
- [x] Input + send; typing indicator while waiting

### Sample messages
- Siti: `Kartu SIM saya tidak bisa dipakai` → later `Sudah`
- Aslam: `میرا بیلنس ختم ہو گیا ہے` → then `جی`
- Budi: `internet tidak jalan`

### Done when
- [x] All three sample flows work in split view


## E. Presenter panel (`src/pages/demo/`) — Khalid
One button per story event, used by whoever drives the demo.

- [x] "إعادة ضبط العرض" → `POST /demo/reset` (needs a second tap within 4 s)
- [x] "سيتي: المشغل أكمل التسجيل" → activate 0590000001
- [x] "أسلم: نفد الرصيد" → balance_zero 0590000002
- [x] "بودي: إيقاف الخط" → suspend 0590000003 (tests human handoff)
- [x] Small log of what was triggered (✓ / ✗), plus the operator log from `GET /demo/events` (who changed a line, through which channel)
- [x] One card per scenario row with the persona's live line state and the visitor's messages ready to copy
- [ ] Hisham: show `<DemoPage />` from `src/pages/demo/DemoPage.tsx` in place of `DemoPlaceholder` in `App.tsx`

### Done when
- [x] Every button works and its effect shows on the dashboard within 2 seconds (tested on fake data and on the backend with #23 + #24)

## E. Visitor app (`src/pages/visitor/VisitorApp.tsx`) — Hisham
A third channel beside WhatsApp and SMS: the same agent plus a live view of the visitor's own line, all in the visitor's language.
- [x] Home: live line card (colour follows the real status), balance, data, plan, and the next step for that status
- [x] Not activated: 3-step registration guide; Hayyak never asks for passport details or fingerprints
- [x] Top-up only through a confirmation sheet (the visitor's explicit yes), via the operator simulator
- [x] Hayyak writes first: notification banner + unread badge from `GET /agent/messages` (proposed, see #8)
- [x] No-internet tab: SMS 900, and an Arabic "show to staff" card generated from the line status
- [ ] Yasser: review the Indonesian and Urdu strings in `appText.ts`

## F. Before you travel (`src/pages/visitor/PreArrival.tsx`) — Hisham
Stretch goal "pre-arrival screen". Journey switch above the phone: **قبل السفر** (set up at home) · **بعد الوصول** (app or WhatsApp on airport Wi-Fi).
- [x] Welcome → trip (type, stay, airport, group + consent switch) → eSIM or physical SIM → plan with a recommendation for the stay → ready
- [x] No prices and no passport, visa or fingerprint fields: the operator confirms prices and does registration on arrival
- [x] "I've landed" opens the live line screen; WhatsApp on arrival shows airport Wi-Fi while the SIM has no service
- [ ] Obai: plans endpoint (the list in `preArrivalText.ts` is a stub) and a host status for "ready, activates on arrival"

## G. Call 900 (`src/pages/visitor/CallView.tsx`) — Hisham (UI); voice agent: Khalid · stretch goal owner: Riyadh
The report's figure 8: the visitor calls a free number, speaks their language with no data, Hayyak understands, the visitor confirms by voice, done.
- [x] "اتصال 900" in the channel switch and a call card in the app's no-internet tab
- [x] Ringing → in-call screen with timer, captions in the visitor's language + Arabic, reasoning chips, and the 5-step flow lit as the call goes
- [x] Replies read aloud when the browser has a voice for that language; no speech-to-text in the demo (the presenter "speaks" the sample line or types one)
- [ ] Khalid: real voice agent; add `"voice"` to the chat channel in the contract (the call sends `"sms"` for short answers until then)


## H. v2 IVR product pages (`src/ivr/`) — Hisham
The operator-facing product for HAYYAK by SYNTRA. `#/call`, `#/agent` and `#/results` belong to Riyadh (`src/call/`); these pages link to them and read their `casesApi` client, never edit it.
- [x] `#/` operator homepage (the QR lands here): hero, illustrative replay of the `no_data` call (lines from `callScript.ts`), IVR vs HAYYAK, resolution journey, providers (no partnership implied), integration and impact teasers
- [x] `#/tickets` ticket workspace on `/cases` (search; status, priority, department and language filters; drawer with timeline, follow-ups marked simulated, status moves)
- [x] `#/integrate` interactive architecture: built / simulated / proposed per block, Phase 1–3 adoption
- [x] `#/impact` ROI projection: editable labelled assumptions, scenarios, cost breakdown, break-even; only Gartner 2019 as an external figure
- [x] The v1 gateway moved to `#/visitors`; `#/ops`, `#/geo`, `#/demo` unchanged and linked from the footer
- [ ] Provider filter on tickets: needs a provider field on tickets (Obai, `/cases`)
