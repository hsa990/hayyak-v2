# 01 · Requirements

## Challenge
Telethon 2026 · Challenge 2.3 — *How might we help visitors of any language get, activate, and manage a SIM easily, and resolve issues quickly throughout their stay?*

## Problem (one paragraph)
Millions of pilgrims and tourists arrive every year (19.5M foreign pilgrims and Umrah performers and 29.3M international tourists in 2025). Many cannot activate or manage a local SIM: support speaks Arabic or English, registration steps are unclear, and when the SIM fails they have **no internet to ask for help**. Hajj/Umrah groups responsible for hundreds of pilgrims cannot see whose line works until someone complains or gets lost.

## Solution
**Hayyak**: one AI engine, two pillars.
1. **Visitor** — chat in the visitor's own language that diagnoses SIM problems and fixes them (with the visitor's explicit yes).
2. **Host** — a dashboard for groups: every guest line's status, alerts, one-tap top-up.

## Languages
Hayyak supports **15 languages in 3 groups** (shared · Hajj & Umrah · tourism), chosen from Ministry of Hajj & Umrah and Ministry of Tourism data: [`Hayyak-Languages-Plan.pdf`](Hayyak-Languages-Plan.pdf).
Live demo languages: **Indonesian, Urdu, Turkish, Hindi** (+ Arabic), offline. Only ✅ languages in `06-Demo/LANGUAGE_QA.md` are announced.

## MVP scope (must have for the demo)
- [ ] Visitor chat in **Indonesian, Urdu, English** (+ Arabic), with an Arabic translation under each reply
- [ ] Diagnosis of **5 faults**: registration pending · zero/low balance · data settings · suspended line · plan choice
- [ ] Host dashboard for **200 fictional lines**: KPIs, alerts, table, search, top-up button
- [ ] Simulated operator API (status, top-up, activation)
- [ ] Split view: visitor phone beside the dashboard
- [ ] Presenter controls to trigger story events
- [ ] Privacy: lines without visitor consent hide balance and usage
- [ ] Works with **no LLM key** and survives weak internet

## Stretch (only after the scenario is stable)
- Pre-arrival screen (plan chosen before the trip, activates on arrival) · Voice call simulation · more languages (Bengali, Turkish) · bulk SIM order screen

## Out of scope (mention in the pitch as roadmap only)
- Real operator integration · real WhatsApp Business API · real payments · user accounts/login · USSD

## Non-functional (see Quality principles in `02-Architecture`)
- **Quality over quantity:** every announced language is tested with real sentences (at least 2 per language) before judging
- **Offline-first:** the core demo (Indonesian, Urdu, English, Arabic) works with no internet and no LLM key; fonts and assets bundled locally
- **Accuracy:** answers rely on the line's real status, never guesses
- **Reliability:** demo runs end to end twice in a row without errors; dashboard reflects any change within 2 seconds
- **Simple to use:** clear screens, large text, no explanation needed
- All data fictional; no real personal data anywhere

## Timeline
| When | Milestone |
|---|---|
| Dec 5 (tonight) | Repo ready, everyone runs an empty app, scenario drafted |
| Dec 6, 9:00 PM | First merge: chat answers Siti, dashboard lists 200 lines |
| Dec 7, 9:00 PM | **Feature freeze**: full scenario works |
| Dec 8, before 4 PM | Backup video, final slides, two rehearsals |
