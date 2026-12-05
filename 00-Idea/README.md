# 00 · The Idea — حيّاك (Hayyak)

> **No Visitor Left Offline.**
> حيّاك.. جوالك يعمل من أول لحظة

Team SYNTRA · Telethon 2026 · Track: Facilitating Customer Service · Challenge 2.3 — SIM Support for Visitors

**Challenge question:** *How might we help visitors of any language get, activate, and manage a SIM easily, and resolve issues quickly throughout their stay?*

---

## Official submission (as entered in the hackathon form)

**Idea title:** Hayyak: No Visitor Left Offline
**Track:** Facilitating Customer Service

**Problem:** Every year, millions of pilgrims and tourists arrive in Saudi Arabia (19.5M pilgrims and Umrah performers and 29.3M international tourists in 2025). Many struggle to choose, activate and manage a local SIM. Support is mostly in Arabic or English, activation requires registration steps they don't understand, and when something fails they have no internet to ask for help. Elderly pilgrims and large Hajj/Umrah groups are hit hardest.

**SYNTRA Solution:** Hayyak is a multilingual AI support layer that works on top of telecom operators' systems. Visitors get help in their own language through WhatsApp or a toll-free voice call that needs no internet: compatibility checks, guided activation, diagnosis of common failures, and plan recommendations based on their itinerary. A host dashboard lets Hajj/Umrah campaigns and families buy SIMs for their guests and see each line's status (with the visitor's consent), so they can recharge or reach out before the visitor even complains. Operators get lower support costs and a new bulk-sales channel. No visitor is left offline.

---

## 1. The idea in one sentence
Hayyak is a **multilingual AI support layer** that works with telecom operators to help every visitor get connected and stay connected, in their own language, even when they have no internet, while giving their Hajj/Umrah group a live view of every guest's line.

---

## 2. The problem

### Scale
- **19.5M** foreign pilgrims and Umrah performers arrived in 2025 (18.03M Umrah + 1.5M Hajj)
- **29.3M** international tourists in 2025, average stay ~19 nights
- Visitors from **165+ nationalities**; top groups: Indonesia, Pakistan, India, Egypt, Bangladesh, Turkey
- Vision 2030 targets **30M Umrah performers** and **70M international visits**: the problem grows every year

### What the visitor faces
1. **Language barrier**: support is mostly Arabic or English; most pilgrims speak Indonesian, Urdu, Bengali, Turkish…
2. **Unclear activation**: a local SIM requires real-name registration with fingerprints; visitors don't understand the steps
3. **The no-internet trap**: when the SIM fails, the visitor has **no internet to ask for help**
4. **Running out mid-trip**: heavy usage (≈1.26 GB/day per user at Hajj 2025) drains balances fast
5. **Elderly pilgrims** suffer most; many don't use apps at all

### What the group (host) faces
- A campaign supervisor is responsible for hundreds of pilgrims but **cannot see whose line works**
- They find out only when a pilgrim complains, cannot be reached, or gets lost

### What the operator loses
- Assisted support is expensive (≈ $8 per live contact vs $0.10 self-service, Gartner)
- Frustrated visitors switch to international eSIMs, and the local operator loses the revenue

**In short:** millions of visitors land with phones that don't work, can't ask for help in their language or without internet, and the people responsible for them don't know.

---

## 3. Our solution

One AI engine, **two pillars**:

### Pillar 1 — Visitor
- Chat (WhatsApp-style) in the visitor's **own language**, detected automatically
- **Toll-free voice call** that works without internet (production; simulated in the MVP)
- Diagnoses the real cause by checking the line with the operator: not activated, no balance, data settings, suspended
- Fixes what it can (e.g. top-up) **only after the visitor's explicit yes**; guides the rest (nearest operator counter, operator app, Absher)
- Hands off to a human agent with a ready summary when needed

### Pillar 2 — Host (Hajj/Umrah groups, companies, families)
- Live dashboard of every guest line: active · low balance · not activated · suspended
- Automatic alerts ("balance is zero") and **one-tap top-up**
- Fix problems **before the pilgrim complains**
- Privacy first: visitors consent in their language; no consent → no balance or usage shown

### Hayyak's 6 key strengths (أقوى 6 نقاط تميز)
1. **End-to-end connectivity journey (حل متكامل):** not just selling a SIM. Hayyak covers the whole connectivity journey, from before travel until the visitor leaves the Kingdom.
2. **Ready before arrival (الاستعداد قبل الوصول):** the plan is prepared up to 15 days before the trip and activated on arrival. *One of the project's strongest differentiators.*
3. **Breaking the language barrier (حاجز اللغة):** support in many languages, especially for visitors who speak neither Arabic nor English.
4. **Support without internet (الدعم دون إنترنت):** a voice channel that needs no mobile data, as long as the phone can make calls.
5. **Group management (إدارة المجموعات):** a dashboard for campaigns and organizers to follow their visitors' connection status, with the visitors' consent.
6. **Proactive, not reactive (الاستباقية):** Hayyak doesn't wait for the visitor to hit a problem; it monitors connection status and helps detect and fix issues early.

### Comparison
| | Operator apps | International eSIM | **Hayyak** |
|---|---|---|---|
| Ready before arrival | limited | ✓ | **✓ (with a local number)** |
| Works without internet | ✗ | ✗ | **✓ voice** |
| Visitor's own language | limited | limited | **✓** |
| Proactive (fix before complaint) | ✗ | ✗ | **✓** |
| Group / host view | ✗ | ✗ | **✓** |
| Local number & local support | ✓ | ✗ | **✓ (via operator)** |

**Position:** a partner to the operator, not a competitor. It lowers support costs, wins visitors back from international eSIMs, and opens a bulk-sales channel.

### What Hayyak does NOT do
No biometrics · no identity verification · no passport storage · no SIM issuing. These stay with the operator.

### Business model
The visitor pays nothing. The **operator** pays 2–4 SAR per visitor line served; **groups** pay a dashboard subscription.

---

## 4. Target scope (hackathon MVP)

### We build and demo live
- [ ] Visitor chat in **Indonesian, Urdu, English** (+ Arabic) with an Arabic translation under every reply
- [ ] Diagnosis of **5 faults**: registration pending · zero/low balance · data settings · suspended line · plan choice
- [ ] Host dashboard for **200 fictional lines**: KPIs, alerts, search, one-tap top-up, consent rule
- [ ] Simulated operator API (status, balance, top-up, activation)
- [ ] Split screen for judges: visitor phone beside the host dashboard
- [ ] Presenter controls to trigger story events on cue

### Stretch (only if time remains)
- **Pre-arrival screen** (strength #2): visitor picks a plan before the trip; the dashboard shows it as "ready, activates on arrival"
- Voice call simulation · Bengali and Turkish · bulk SIM order screen

### Out of scope (roadmap in the pitch only)
- Real operator integration · real WhatsApp Business API · real payments · user accounts · USSD

### Success criteria
- The full live scenario runs **twice in a row without errors**
- Dashboard reflects any change within **2 seconds**
- Works with **no LLM key** and weak internet
- All data fictional

---

## 5. The demo story (summary)
Siti, 62, from Indonesia, lands in Jeddah with Al-Noor Umrah Group and her SIM doesn't work. She writes in Indonesian; Hayyak finds the cause (registration not finished) and guides her, while her supervisor already sees the alert. She registers at the counter, and her line turns green. Days later, Aslam from Pakistan runs out of balance; he asks in Urdu, says "yes", and is topped up. The supervisor fixes another guest before they notice.
**No visitor left offline.** Full script: [`06-Demo/DEMO_SCENARIO.md`](../06-Demo/DEMO_SCENARIO.md)

---

Next: [`00-Roles`](../00-Roles) → who does what.
