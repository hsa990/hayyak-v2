# Pitch script in English: HAYYAK by SYNTRA

> The whole 6-minute talk, slide by slide, in English, with a few Arabic touches for the room.
> Same structure as `PITCH_SCRIPT_SA.md`. It follows the deck (`HAYYAK-by-SYNTRA-pitch.pptx`) and the click-by-click flow in `DEMO_SCRIPT.md`. For Q&A, answer from the **Detail** bullets in `JUDGE_QA.md`.
>
> **Rules kept:**
> - The only numbers are Gartner 2019 (global, cross-industry).
> - Operator systems are simulated.
> - Translation is turn-based.
> - No partner names.

## Timing
| Part | Time | Running total |
|---|---|---|
| Slide 1: opening | 0:20 | 0:20 |
| Slide 2: problem | 0:40 | 1:00 |
| Slide 3: how it works | 0:40 | 1:40 |
| Slide 4: impact | 0:25 | 2:05 |
| Slide 5: business | 0:25 | 2:30 |
| Slide 6: live demo | 3:00 | 5:30 |
| Slide 7: close | 0:15 | 5:45 |

That leaves 15 seconds of buffer. Lines in **[brackets]** are stage directions; don't read them aloud.

---

## Slide 1: opening (0:20)
**[One Arabic line first, then switch to English and stay there.]**

> "السلام عليكم، وحيّاكم.
>
> Quick question. Who here has called customer service and heard: *'For Arabic, press 1. For English, press 2'*?"
>
> **[Pause 2 seconds. Let the hands go up.]**
>
> "All of us. And we speak both.
> We're team SYNTRA, and this is **HAYYAK**. It's how we say *welcome*. We replace the menu experience, not the operator's systems."

## Slide 2: problem (0:40)
> "Picture it. Your internet's been down since this morning. You call. Press 1. Press 3. Hold.
> Then an agent finally picks up: *'Hi, how can I help?'* And you tell the whole story again.
>
> Now do that in a language **you don't speak**."
>
> **[Point at 9%.]**
>
> "According to Gartner 2019, and this is a global, cross-industry figure, only **9%** of customers fully resolve their issue through self-service."
>
> **[Point at $8.01.]**
>
> "Everyone else ends up with an agent, at about **8 dollars** a contact, versus about **10 cents** for self-service.
> So the problem isn't that self-service is expensive. **The problem is that it doesn't resolve.**"

## Slide 3: how it works (0:40)
> "HAYYAK doesn't replace the infrastructure. It sits **on top of** the operator's existing IVR.
>
> Before the caller says hello, it already knows their line: credit, and any outage nearby.
> The caller speaks their own language, and HAYYAK detects it **from what they say, not where they're from**.
> It only runs actions the operator has **pre-approved**, only after an explicit *yes*, and then it **verifies** the result.
>
> Not fixed? It hands over to an Arabic-speaking agent with the full story, and turn-based translation."
>
> **[Point at the risk box.]**
>
> "And before you ask about hallucinations: the AI never invents an action or a price. **Rules decide.** When in doubt, a human takes over."

## Slide 4: impact (0:25)
> "We won't give you a made-up savings number.
> We have one rule: **nothing counts as resolved unless we verified it.** A transfer is not a resolution. A ticket is not a resolution.
> In the pilot we measure three things: verified resolutions, repeat calls, and time to resolve."

## Slide 5: business (0:25)
> "Our customer is the operator, and the buyer is customer experience and the contact center.
> We start small: one routing rule, one slice of calls, internet outages.
> And the operator **pays only for calls that were resolved and verified.** Not resolved? Not paid.
> Each new operator needs a small adapter, not a rebuild.
>
> But enough talking. **Let us show you.**"

---

## Slide 6: live demo (3:00)
**[Switch to the browser. The driver clicks; the speaker talks. The clicks and fallbacks are in `DEMO_SCRIPT.md`.]**

| # | Screen | What's said |
|---|---|---|
| 0 | `#/` homepage → **Experience a call** | **Speaker:** "This is the operator's homepage. Everything you'll see uses fictional data, and the operator systems are simulated. Let's make a call." |
| 1 | `#/call`: start the call | **Speaker:** "This is an Indonesian customer. Their internet is down, and they're calling customer service. Instead of 'press 1'… HAYYAK answers." |
| 2 | The caller card fills before hello | **Speaker:** "Look: before they say a word, HAYYAK has read their line. Credit is there, the line is active, no outage in their area." |
| 3 | The caller speaks | **Caller:** "Internet saya tidak jalan sejak pagi, padahal pulsa masih ada." |
| 4 | Language detected → press **1** | **Speaker:** "It detected their language from that one sentence. And before doing anything, it confirms it understood the problem." |
| 5 | Check: **Down** → re-registration offer | **Caller:** "Iya." · **Speaker:** "Notice: it acts only after the customer says yes." |
| 6 | Re-check: **still down** → hand over | **[Pause 2 seconds. This is the most important moment.]** **Speaker:** "It ran the fix, then checked again. Still down. So it does **not** say 'resolved'. **That's the difference: it never claims a fix it can't verify.** It hands over." |
| 7 | `#/agent`: the case arrives → **Accept** | **Speaker:** "The agent speaks Arabic and sees everything: an Arabic summary, the caller's own words, what was tried, and why it escalated. The customer repeats nothing." |
| 8 | Quick reply **"ترحيب دون إعادة"** | **[Pause 2 seconds. Let the judges see the caller's screen.]** **Speaker:** "The agent writes in Arabic… **and the customer receives it in Indonesian.**" |
| 9 | The caller replies | **Caller:** "Sudah saya restart, tapi internet masih tidak jalan." · **Speaker:** "And the agent sees their original words with the Arabic translation. Turn by turn." |
| 10 | **"فتح بلاغ فني"** → create ticket | **Speaker:** "The ticket fills itself: high priority, technical investigation, because the line is fine and the fault is deeper. Submit it again? Same ticket. No duplicates." |
| 11 | Follow-up in Indonesian, labelled simulated | **Speaker:** "The follow-up reaches them in their language. In the prototype this is simulated: there's no messaging gateway." |
| 11b | `#/tickets`: open the new ticket | **Speaker:** "And this is the operator's ticket workspace: status, history and follow-ups in one place." |
| 12 | `#/results` | **Speaker:** "Finally, the operator's dashboard. Look: **zero resolutions.** What happened was a transfer and a ticket, and we don't count those. **We don't dress up the numbers.**" |
| 13 | Back to the slides | Go straight to the close. |

**Over time?** Skip 11b, then 12, and go straight to the close.

### Fallback lines (pick one in 5 seconds, say it, and keep going)
| What fails | Say |
|---|---|
| Mic or speech recognition | "Speech recognition in the browser needs internet, so we'll continue in text. Same logic." |
| No Indonesian voice | "The Indonesian voice isn't installed on this laptop. The text is on screen." |
| Translation server | "Machine translation is offline right now. These are prepared translations, and they're labelled as such." |
| The whole internet | "The core system runs without internet." |
| Backend or crash | "Let us show you a recording of the same journey." |

---

## Slide 7: close (0:15)
> "A caller who spoke their own language, never got stuck in a menu, and never told their story twice.
> An operator that changed no systems, and pays only for verified resolutions.
>
> That's **HAYYAK.**
> **Understand. Act. Translate. Resolve. Never start over.**
>
> Thank you. شكرًا. We'd love your questions."

---

## Delivery
- **Slow down.** Non-native listeners need a calm pace, and the three pauses are the wow moments:
  - after the opening question
  - after "still down"
  - when the Indonesian appears on the caller's screen
- **Short sentences.** The script is written in them on purpose; don't join them up.
- Look at the judges, not the screen. The driver watches the screen.
- If a judge asks in Arabic, answering in Arabic is fine. Then carry on in English.
- Rehearse twice with a timer. If you pass 5:45, cut 11b first.

## Never say
- "Simultaneous" or "real-time interpreter": it is turn-based.
- "Connected to stc / Mobily / Zain" or "our partners": operator systems are simulated and there are no partnerships.
- "Sent by SMS / WhatsApp": follow-ups are simulated.
- "Runs on the phone network": voice runs in the browser, not SIP.
- Any language count ("works in N languages"), or any number other than Gartner 2019.
