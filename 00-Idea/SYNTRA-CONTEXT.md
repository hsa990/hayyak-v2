# SYNTRA · AI voice front door for telecom support: project context (v2)

> **Status:** proposed revision of Riyadh's "Project Context – SYNTRA | AI Voice Agents", merged with the v2 IVR decisions.
> Riyadh (product owner) approves this file via PR. Anything not yet checked is marked **[TO CONFIRM]**.
> Telethon 2026 · Track: Facilitating Customer Service · Judging Tue 8 Dec 2026.

---

## 0. What changed from the first draft (and why)

| # | First draft said | Now | Why |
|---|---|---|---|
| 1 | "Speaks naturally", a conversation | **"Just say it, in one sentence."** HAYYAK confirms ("You said the internet is down, right? Press 1") | Realistic and testable; avoids promising a free-talking voice robot we have not built |
| 2 | Verify listed, but not shown | **Every resolution ends with a re-read from the operator** ("Verified: balance 20 SAR, line active") | Judges and the brief ask: never claim resolved without verification |
| 3 | General telecom support | **Lead with outages and faults**, then zero balance, then the hand-off | The track explicitly emphasises outages and repeated explanations |
| 4 | "Identifies the customer's language" as a strength | **Context is the wow: "Before you speak, it knows why you're calling."** Language comes second | Multi-language alone is not unique (the brief says so) |
| 5 | "Customer DB" in the architecture | **We read the operator's systems through its API gateway; we keep no customer database** | Add-on, not aggregator; minimal data |
| 6 | Vendor named for voice (a US realtime API) | **Vendor-neutral speech layer, in-Kingdom hosting [TO CONFIRM vendor]** | Data residency for telecom data; voice is not built yet anyway |
| 7 | Cost figures not defined | **No IVR cost figure anywhere.** Pilot measures our own baseline | No reliable public figure exists; do not invent one |

## 1. One-liner

**English:** Nobody likes the IVR. We replace the *experience*, not the operator's systems: no menus, it knows why you're calling before you speak, it fixes what it can from the operator's real data with your explicit "yes", verifies the fix, or hands you to an agent who already knows your story.

**Arabic:** لا أحد يحب الرد الآلي. نستبدل التجربة لا أنظمة المشغّل: بلا قوائم، يعرف سبب اتصالك قبل أن تتكلم، ويعالج ما يمكن من بيانات المشغّل الحقيقية بموافقتك الصريحة ثم يتحقق من الحل، أو يحوّلك لموظف يعرف قصتك مسبقًا.

**Close:** "The best support call is the one that never has to happen."

## 2. The problem (track focus: outages and faults)

- During an outage thousands of customers call about the same thing, navigate the same menus, wait, and explain the same problem, often more than once.
- Menus add steps and don't know who is calling or what is already known about their line.
- Hand-offs lose context: the customer repeats themselves to the agent.
- Repetitive, data-answerable calls (outage ETA, balance, activation, settings) occupy agents who should handle complex cases.

The problem is not "no AI". It is **no context and no memory** in the front door of support.

## 3. The product: a controlled workflow, not a free agent

```
Call arrives → Look up the line (before hello) → Greet in the caller's language with the likely reason
→ Caller says one sentence → Confirm (press 1) → Answer from real data OR act with explicit consent
→ Verify with the operator → Resolve, or hand off with full context
```

Six pillars:

1. **Knows you before hello.** At call start the operator lookup returns language code, package, balance, line status and any outage on the caller's cell; HAYYAK predicts the likely reason.
2. **Your language.** Greets in the language from the SIM registration. "Press 9 for another language"; the choice is remembered. Nationality is not language, so a switch is always offered.
3. **Say it in one sentence.** No menus. HAYYAK confirms what it understood before acting.
4. **Answers from real data.** Outage ETA, balance, activation state, settings: from operator systems. Common answers are pre-recorded per language.
5. **Acts with consent, then verifies.** Top-up, a fitting data pack, activation steps, settings by SMS. **Nothing involving money happens without an explicit "yes".** No offers during an outage. After acting, it re-reads the line to verify.
6. **Smart hand-off.** Unsure twice → keypad → agent. "0" works at any time. The agent receives the right queue, the caller's original words, an Arabic summary, the line status and what was already tried.

**Plus Zero-Call Care (one line in the pitch, not a second product):** the same engine texts customers first, in their language, about an outage in their area, zero balance or an unactivated SIM.

## 4. MVP for the hackathon: what is built vs simulated

| Piece | Status | Where |
|---|---|---|
| Call simulation screen (phone, subtitles, caller card in 3 layers, keypad 1/9/0) | **Built** | `#/call` (05-Frontend/src/call) |
| Line data, top-up offer → confirm on "yes", re-read to verify | **Built on the operator simulator** | `/operator/lines`, `/operator/topup-offers` |
| Intent from the caller's sentence | **Built (rules engine, offline)**; LLM optional | `/agent/chat` (04-Agent) |
| Hand-off record: Arabic summary, original words, status, tried, next step | **Built** (saved for the agent desk) | `#/call` → `#/agent` (next) |
| Agent desk screen | **Next (P2)** | `#/agent` |
| Ops KPIs reframed for the IVR | **Next (P3)** | `#/ops` |
| Outage source, cache layer, background checks | **Simulated, marked TODO** | — |
| Speech recognition, speech synthesis, telephony (SIP) | **Not built. Never present as working** | — |
| Real operator integration, real network data | **Not built** | — |
| Languages approved for the pitch | **None yet** (06-Demo/LANGUAGE_QA.md all ⏳); Urdu/Indonesian text labelled "unreviewed" | — |

The core demo runs with **no internet and no LLM key**.

## 5. Customer journeys in the demo (fictional callers)

1. **Outage in their area (Indonesian):** greeted with "We can see an outage near you, is that why you're calling?" → one sentence → confirm → fix time, no offer, "we'll text you when it's back" → verified.
2. **Zero balance (Urdu):** greeted with the likely reason → confirm → top-up offer → caller presses 1 → operator runs it → balance re-read → done.
3. **SIM not activated (Indonesian):** steps and nearest outlet by SMS on a yes → status re-read (still pending registration, honestly said).
4. **Unclear twice (Urdu):** reprompt once → keypad → caller presses 0 → agent gets the Arabic summary and the original words; the caller never repeats.

## 6. Architecture (corrected)

```mermaid
flowchart TD
  A[Caller on the phone] --> B[Operator IVR / contact-centre platform<br/>keeps telephony, queues, agents]
  B -- SIP + call context --> C[HAYYAK voice front door<br/>speech-to-text · understanding · pre-recorded prompts · text-to-speech<br/>vendor-neutral, in-Kingdom hosting TO CONFIRM]
  C --> D[HAYYAK orchestrator · controlled workflow<br/>caller card · consent gate · verify · audit log]
  D <-- REST via operator API gateway --> E[Operator systems<br/>line & balance · outages · orders/top-ups · tickets]
  D <-- events / webhooks --> F[Operator event stream<br/>outage opened/closed · balance zero · activation]
  D --> G[SMS gateway / WhatsApp Business]
  D -- hand-off: queue + Arabic summary + words + status --> H[Operator agent queue / agent desk]
  D --> I[Ops dashboard<br/>resolved without agent · transfers · repeat calls · Zero-Call Care]
```

- **Adapter:** one fixed internal interface plus a small adapter per operator. Our operator simulator plays that role today.
- **Operator APIs:** TM Forum Open APIs where available (e.g. TMF629 customer, TMF654 prepay balance, TMF620 catalogue, TMF622 ordering, TMF621 trouble ticket) **[TO CONFIRM per operator]**.
- **Security:** in-Kingdom hosting, private link, mutual TLS, least-privilege scopes, audit log of every action.
- **Privacy:** HAYYAK never receives passports or nationality, only a language code, the line status and the problem. Sensitive actions (SIM swap, ownership change) need a one-time code or the operator's own verification; a call from another number gets the normal flow with no private details. No biometrics.

## 7. Rollout

1. **Pilot:** one routing rule sends a slice of callers (e.g. one need, one language) to HAYYAK. Measure against the same period without it.
2. **Expand:** more needs, languages and channels.
3. **Full front door.**

## 8. KPIs for the pilot (measured, never assumed)

Aligned with the CST customer-experience measures (CSAT, NPS, effort, complaints per 100k) **[TO CONFIRM exact CST index definitions]**:

- Calls resolved without an agent (and verified)
- Transfers to agents; repeat calls within 7 days on the same need
- Time to resolve; average handling time for transferred calls
- Complaints per 100k subscribers; CSAT after the call
- Zero-Call Care messages sent and calls avoided
- Cost per resolved request, including our AI, telephony and integration costs

All numbers in the demo are **simulated and labelled so**.

## 9. Business model

- B2B to operators (stc, Mobily, Zain, MVNOs). Add-on, plugs into what they run.
- **Pilot first**, then a performance-based fee: charge per call resolved and verified without an agent; hand-offs free or cheaper. Public reference for this pricing style: Intercom Fin charges per resolution and does not bill escalations **[TO CONFIRM current prices before quoting]**.
- Alternatives the operator may prefer: subscription with a usage band, or shared savings on independently verified savings.
- Pricing must cover telephony, speech, inference, integration, maintenance, security and support.

## 10. Numbers policy (read before making a slide)

- **No IVR operating-cost figure for Saudi operators exists in our sources. Do not invent one.** Do not present government procurement figures as telecom benchmarks.
- Market figures only from the sourced brief (pitch/HAYYAK-New-Idea-Brief.pdf), quoted with their source, e.g. operator mobile shares (Opensignal 2026), non-Saudi residents (2022 census), foreign tourists and Umrah performers (2024) **[TO CONFIRM each figure against the PDF page]**.
- Global benchmarks (e.g. Gartner assisted vs self-service contact cost) only as *global* benchmarks, with the source, never as KSA telecom numbers. Our own earlier "SAR 8–9 per contact" estimate is **withdrawn** unless it gets a source.
- Our own estimates are labelled "estimate".

## 11. Differentiation (honest)

Operators and contact-centre vendors can build voice bots (Maqsam is the closest Arabic/English phone bot; Wittify.ai, Arabic.AI, Infobip; operators' own AI) **[TO CONFIRM competitor capabilities]**. We do not claim AI or languages make us unique. Our edge, shown in the demo:

- **Context before hello** from telecom data (outage on the caller's cell, balance, activation).
- **Actions, not just answers**, gated by an explicit yes, then **verified**.
- **No offers during an outage.** Proactive Zero-Call Care.
- **Hand-off with the story**: Arabic summary, original words, what was tried.
- **Plugs in**: SIP + APIs + events; one routing rule for the pilot.

## 12. Demo script (about 3 minutes)

1. **Hook (15 s):** "Press 1, press 2, press 0 to reach a human, then repeat yourself. Nobody likes the IVR."
2. **Outage caller (40 s):** the card fills before hello → "Is it the outage near you?" → fix time, no offer, verified.
3. **Zero-balance caller (40 s):** one sentence → confirm → offer → "yes" → operator top-up → verified.
4. **Unclear caller (20 s):** unsure twice → keypad → 0.
5. **Agent desk (30 s):** the Arabic summary and original words are already on screen; the caller doesn't repeat.
6. **Ops (15 s):** resolved without an agent, Zero-Call Care. Simulated.
7. **Integrate (15 s):** "We replace the experience, not the infrastructure."
8. **Close:** "The best support call is the one that never has to happen."

## 13. Avoid

- Overpromising full automation or replacing agents.
- Claiming access to operator systems without integration.
- "Agentic AI" as a buzzword without a visible, consented, verified action.
- Invented costs or savings.
- Features outside the call story (the old visitor pages stay off the main nav).

## 14. Open decisions [TO CONFIRM with Riyadh]

- Product name on screen: **HAYYAK by SYNTRA** (current default) vs **SYNTRA**.
- Which languages Yasser can approve in LANGUAGE_QA.md before judging (Urdu, Indonesian first).
- Speech vendor shortlist with in-Kingdom hosting.

## Short description

**English:** We replace menu-based IVR with a contextual AI voice front door that knows why a customer is calling before they speak, resolves eligible requests from the operator's real data with explicit consent and verifies the result, or escalates to an agent with the full story. Operators keep their telephony, systems and agents.

**Arabic:** نستبدل أنظمة الرد الآلي القائمة على القوائم بواجهة صوتية ذكية تعرف سبب اتصال العميل قبل أن يتكلم، وتعالج الطلبات الممكنة من بيانات المشغّل الحقيقية بموافقة صريحة ثم تتحقق من النتيجة، أو تحوّل العميل لموظف مع القصة كاملة. ويحتفظ المشغّل بأنظمته وموظفيه.
