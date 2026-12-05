# 05 · Frontend

One Vite app with four tabs. **Owner: Hisham (frontend lead)**, except the presenter panel (Khalid).

## A. Setup & app shell — Hisham
- [ ] Vite + React + TypeScript project in this folder (`npm create vite@latest . -- --template react-ts`)
- [ ] `index.html`: `lang="ar" dir="rtl"`, fonts: Noto Kufi Arabic (titles), IBM Plex Sans Arabic (text)
- [ ] App shell with tabs: **العرض المزدوج** (split) · **لوحة المستضيف** · **الزائر** · **تحكم العرض**
- [ ] Header: Hayyak wordmark + "No Visitor Left Offline"
- [ ] Split view = visitor phone (≈400px) beside the host dashboard — **this is the judges' screen**

### Run
`cd 05-Frontend && npm install && npm run dev` → http://localhost:5173

### Done when
- [ ] All four tabs render; split view shows both pages side by side


## B. Shared code (`src/shared/`) — all, via PR
### api client
- [ ] Base URL from `VITE_API_URL` (default `http://localhost:8000`), demo group `alnoor`
- [ ] Typed functions for every endpoint in `02-Architecture/API_CONTRACTS.md`
- [ ] Types: `LineStatus`, `HostLine`, `Summary`, `Alert`, `ChatReply`
- [ ] Arabic status labels: يعمل · رصيد منخفض · غير مفعّل · موقوف · دون موافقة
- [ ] Polling hook: refresh every 2 seconds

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
- [ ] Status badges use the status colors above, always with a text label (color-blind friendly); grey for no consent
- [ ] Logo: from `08-Brand/final/`; until then, the word "حيّاك" in Noto Kufi Arabic


## C. Host dashboard (`src/pages/host/`) — Hisham
The campaign supervisor's view of all 200 guest lines. Arabic, RTL.

### Layout (top to bottom)
- [ ] Title "لوحة المستضيف" + group name
- [ ] **6 KPI cards**: total · active · low balance · not activated · suspended · no consent
  - clicking a card filters the table
- [ ] **Alerts box** (red edge): each alert = status badge, name, number, and **"شحن 30 ريال"** button for low balance
- [ ] **Table**: flag + name · number · status badge · balance · data (GB) · action
  - search box (name or number)
  - no-consent rows show "—" for balance and data
- [ ] Auto-refresh every 2 seconds (so demo events appear live)
- [ ] Error banner if the backend is down

### Done when
- [ ] Zeroing Aslam's balance shows an alert; tapping top-up turns his row green
- [ ] Looks clean at 1440px wide in split view


## D. Visitor chat (`src/pages/visitor/`) — Hisham (talks to Obai's `/agent/chat`)
A WhatsApp-style phone that talks to `POST /agent/chat`.

### Build
- [ ] Phone frame (~380×680), green header "Hayyak · حيّاك" with persona name and number
- [ ] Persona switcher above the phone: Siti 🇮🇩 · Aslam 🇵🇰 · Budi 🇮🇩 (switching starts a new session)
- [ ] Bubbles: visitor (light green) vs Hayyak (white); text direction auto per message
- [ ] Under each Hayyak reply: **Arabic translation** in smaller grey text
- [ ] Tiny debug line under replies (language · diagnosis · action) — helps the judges see the AI reasoning
- [ ] "Try" button with the persona's sample message when the chat is empty
- [ ] Input + send; typing indicator while waiting

### Sample messages
- Siti: `Kartu SIM saya tidak bisa dipakai` → later `Sudah`
- Aslam: `میرا بیلنس ختم ہو گیا ہے` → then `جی`
- Budi: `internet tidak jalan`

### Done when
- [ ] All three sample flows work in split view


## E. Presenter panel (`src/pages/demo/`) — Khalid
One button per story event, used by whoever drives the demo.

- [ ] "إعادة ضبط العرض" → `POST /demo/reset`
- [ ] "سيتي: المشغل أكمل التسجيل" → activate 0590000001
- [ ] "أسلم: نفد الرصيد" → balance_zero 0590000002
- [ ] "بودي: إيقاف الخط" → suspend 0590000003 (tests human handoff)
- [ ] Small log of what was triggered (✓ / ✗)

### Done when
- [ ] Every button works and its effect shows on the dashboard within 2 seconds
