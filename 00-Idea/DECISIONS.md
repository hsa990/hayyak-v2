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
   Pressing 9 to change language stays as a fallback.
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

## Open (Riyadh to decide)

- **(a) Translation engine** for Level 2: Chrome's built-in on-device translator (no key) with prepared translations
  for the demo lines as fallback, **or** an API key (Anthropic / OpenAI; recommended for Urdu and Indonesian quality).
- **(b) Ticket backend:** add a **new, separate tickets/cases module** in `03-Backend` (Obai's folder) without
  touching existing code, and tell Obai.
- **(c) Whisper (offline speech recognition):** proposed to **defer**; browser speech recognition works for now.
- **Voices:** the demo laptop has **no Urdu or Indonesian text-to-speech voice** (only Arabic and English).
  Fix before judging: install the Windows language packs with speech, or demo from Microsoft Edge with internet
  (Edge's online natural voices).

## Where the work is

- Call screen `#/call` and agent desk `#/agent`: Hisham's PRs #1, #3 (`feat/hisham-ivr-call`, `feat/hisham-agent-desk`).
- Project context v2: Hisham's PR #2 (`feat/hisham-syntra-context`).
- Language auto-detection, browser voice, live hand-off with turn-based translation: Riyadh's session,
  branch `claude/project-thread-wk0xgx` (built on top of `feat/hisham-agent-desk`; not pushed yet).
