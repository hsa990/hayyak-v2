# Team decisions: HAYYAK by SYNTRA (v2, IVR pivot)

> **Owner:** Riyadh (product owner). Recorded 8 Dec 2026, early morning (Riyadh time), before judging.
> **Every Claude session reads this file first.** Where it disagrees with older docs (`00-Idea/README.md`,
> `01-Requirements`, `06-Demo/DEMO_SCENARIO.md`, the visitor-SIM / Hajj-group story), **this file wins**.
> Change a decision only through Riyadh.

## Decided

1. **Product:** "HAYYAK by SYNTRA". An add-on that **replaces only the IVR layer** of a telecom operator.
   The operator keeps its telephony, systems and agents. We do not change operator systems.
2. **Differentiator:** serve the customer **in their own language** (Arabic, English, Urdu, Indonesian),
   and **"Never start over"**: the customer never repeats their issue, not to the AI, not to the agent, not on a ticket.
3. **Language:** the customer profile (registered language / nationality) is **only a first guess** for the greeting.
   HAYYAK then **detects the language from what the customer actually says and switches automatically**.
   There is no "press 9": the switch comes from the customer's speech.
4. **Three levels of resolution** (escalation never ends the conversation):
   - **Level 1, AI voice agent:** understands the issue, checks the line, runs only **predefined authorized actions**
     **after the customer's explicit consent**, then **verifies the outcome** with the operator before calling it resolved.
   - **Level 2, live human agent:** hand-off with the full context (original words, confirmed language, Arabic summary,
     history, diagnostics done, actions tried, escalation reason, next step). **Two-way voice translation is
     turn-based (one speaker at a time), not simultaneous.** An AI copilot assists the agent; the agent decides.
   - **Level 3, intelligent ticket:** created through the **backend** (not a frontend-only list), with **priority**
     and **duplicate prevention**, a status lifecycle, and **follow-up messages to the customer in their language**.
5. **Follow-up messages** (SMS / WhatsApp) are **simulated and labelled "simulated"**. No real gateway exists.
6. **Operations dashboard is built last.** A transferred call or a created ticket is **never** counted as a resolution.
7. **Demo scenario:** **internet outage / internet not working**.
8. **Pricing idea:** the operator **pays per resolved call** (resolved and verified).
9. **Honesty rules for code, UI and pitch:**
   - Voice runs **in the browser** (Web Speech). It is **not** SIP telephony; never present it as a phone network integration.
   - No claim of real SMS/WhatsApp delivery, real operator integration, or simultaneous translation.
   - Operator systems (CRM, network incidents, SIM actions) are **mocked**; label simulated data as simulated.
   - Only languages approved in `06-Demo/LANGUAGE_QA.md` may be claimed in the pitch.
10. **Scope:** no new features outside this flow until the demo path works end to end, twice in a row.
11. **Voice only, no keypad** (Riyadh, 8 Dec): the caller never presses a number. Consent to an action is a spoken
    yes / no, kept word for word as the consent record. A request for a person, in the caller's own words, gets **one**
    offer to fix it first, then a transfer.
12. **The AI tries first; a repeat call goes to a person:** HAYYAK resolves most calls itself and tells the caller what
    it did. If the same number calls again about the same problem soon after (24 h in the demo), HAYYAK verifies once
    more and transfers to an agent with the earlier call's steps attached.
13. **Call languages:** Arabic, English, Urdu, Indonesian, Hindi (claim in the pitch only what LANGUAGE_QA.md approves).

## Ownership (Riyadh, 8 Dec)

| Area | Owner |
|---|---|
| Product decisions, this file | Riyadh |
| Backend (`03-Backend`: cases/tickets, `/live/translate`, `/netsim`) | Riyadh |
| Frontend (`05-Frontend`: call screen, agent desk, results page) | Hisham |
| Voice (text-to-speech, speech recognition; likely ElevenLabs) | Obai |

Hand-off notes for the new owners: `00-Idea/HANDOFF.md`.

## Open (Riyadh to decide)

- ~~(a) Translation engine~~ **done:** Claude through `POST /live/translate` (key in `ANTHROPIC_API_KEY`), with prepared lines and Chrome's translator as fallback.
- ~~(b) Ticket backend~~ **done:** separate `/cases` module on `feat/riyadh-tickets-backend` (PR #5).
- **(c) Whisper (offline speech recognition):** proposed to **defer**; browser speech recognition works for now.
- **Voice engine (Obai decides):** OmniVoice or ElevenLabs. Until then, demo from Microsoft Edge with internet (its Natural voices).
  A server-voice suggestion is described in `HANDOFF.md`.

## Where the work is

- Frontend (Hisham): `#/call`, `#/agent`, `#/results` on `claude/project-thread-wk0xgx`, PR #7 (base `feat/hisham-agent-desk`).
- Backend (Riyadh): `feat/riyadh-tickets-backend`, PR #5. The frontend needs it running for tickets, translation and network checks.
- Agent (`04-Agent`) issues found in testing: issue #11.