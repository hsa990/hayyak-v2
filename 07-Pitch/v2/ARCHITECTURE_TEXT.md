# Architecture image: updated text

> For whoever regenerates `HAYYAK-Technical-Architecture.jpg` (Yasser / Riyadh). Keep the layout, colours and logos
> of the current image; change **only the text and the arrows** listed here. Changes from the current image are in **bold**.

## Header
- Title: `HAYYAK | Technical Architecture`
- Subtitle: `Replace the experience. Not the infrastructure.`
- Logos: HAYYAK (left), SYNTRA (right), as now.

## Inbound Channels (left column)
1. `Existing operator IVR / SIP`
2. `Browser voice demo` **`(Web Speech)`**: the demo uses the browser's speech recognition and voices, not WebRTC. **Change "(WebRTC)" to "(Web Speech)".**

## Voice AI Gateway
- `Voice AI Gateway` · `STT / NLU / TTS` (unchanged)

## HAYYAK Intelligence Layer · Python / FastAPI (centre; now 5 tiles)
1. **`Caller context`** · `Cache + live checks`: **renamed from "Predictive caller context".**
2. **NEW: `Language detection & preferred language`** · `Profile language is a first guess; switches to the language the caller speaks`
3. `Agentic orchestration` · `Intent, diagnosis, tool selection`
4. `Policy & consent` · **`Authorized actions only, explicit approval`**. Suggest dropping "Authentication": HAYYAK does no identity verification; sensitive actions stay with the operator's own checks.
5. `Outcome verification` · `Confirm resolution and update status`

## Unified operator adapter (unchanged)
`Unified operator adapter` · `REST APIs • Events • Webhooks`

## Operator Systems (right column, unchanged)
`CRM & customer profile` · `Billing & packages` · `Network incident API` · `SIM & service actions` · `Knowledge base`

## Bottom row: escalation path (new arrows: handoff → ticket → follow-up)
Draw these three as one chain, left to right, from the Intelligence Layer:

1. `Human agent handoff` · `Original issue + Arabic summary + attempted actions` **`+ turn-based translation`**
2. **arrow →** **NEW: `Intelligent ticket`** · `Priority, no duplicates, status lifecycle`
3. **arrow →** **NEW: `Follow-up in the customer's language`** · `In-app now; SMS / WhatsApp simulated in prototype`

## Zero-Call Care (keep the box, mark it Phase 2)
- **`Zero-Call Care · Phase 2`**
- `Proactive multilingual notifications via SMS / WhatsApp`
- Keep the arrow from `Operator events (outages, balance, activation, etc.)`, **drawn dashed** to show it is not built.

## Operations & Impact dashboard (bottom bar)
`Operations & Impact dashboard` · `Resolution • Escalation • Cost • Audit`
Optional small text: **`Only verified fixes count as resolved`**

## Footer
`Proposed production architecture | Operator integration simulated in prototype | Live voice and SIP subject to verification`
(unchanged; it already separates built from roadmap)

## One-paragraph caption (for the slide notes or the README)
Calls reach HAYYAK from the operator's existing IVR over SIP (roadmap) or from a browser voice demo (today). HAYYAK
reads the caller's context, detects the language the caller actually speaks, understands the issue, and runs only
pre-authorized actions after an explicit yes, then verifies the outcome in the operator's systems through one adapter.
If it is not resolved, the case moves to a human agent with the full story and turn-based translation, then to a
ticket with follow-up in the customer's language. The caller never starts over. Proactive notifications are Phase 2.
