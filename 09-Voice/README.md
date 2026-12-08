# 09-Voice: how HAYYAK sounds

Owner: **Obai** (voice, per `00-Idea/DECISIONS.md`). The call screen speaks through one file,
`05-Frontend/src/call/voice.ts`. This folder holds the voice servers and the recorder.

## The voices

| Voice | What it is | Needs |
|---|---|---|
| **ElevenLabs v3 (recorded)**, the default | Every fixed call prompt, recorded once with ElevenLabs v3 and saved in `05-Frontend/public/voice/v3/`. Every language the call screen offers (Arabic, English, Urdu, Indonesian here; Hindi and Bengali in PR #12). Also the number prompts with the demo's real values (outage at 6 PM, the 20 SAR top-up). | Nothing: no key, no credits, no internet |
| **ElevenLabs v3 (live)** | The same voice for any line that has no recording: what the caller says in their own words, the agent's free replies, other balance figures | `eleven_server.py` running with the key. Costs credits for each new line |
| **OmniVoice (local)** | A voice model on the demo laptop, with a setting per Arabic dialect (Najdi, Hijazi, Gulf, Standard, Egyptian, Levantine). Speaks all six languages | `omni_server.py` running, an NVIDIA GPU (about 2.3 GB) |
| **Browser** | The browser's own voices (best in Edge) | Nothing |

Pick one in the small **Voice** box at the bottom left of `#/call` and `#/agent`.

With **v3** chosen, each line goes down this list until one works: the recording, then live ElevenLabs, then
OmniVoice, then the browser voice. If a server is off, the next one speaks, so a line never goes silent.

## Test it

```bash
cd 05-Frontend && npm install && npm run dev      # http://localhost:5173/#/call
```

The recorded voice works straight away. For the live voice or OmniVoice, start their servers first (below).

## Live voice on any device (team backend)

The public site needs nothing on this laptop for live ElevenLabs: the team backend on Railway speaks the lines that have
no recording (`03-Backend/app/voice_tts.py`, reached through the site's `/api`). Anyone who opens the site gets it.

- Turn it on by adding `ELEVENLABS_API_KEY` to the Railway service's variables. Without it the endpoint is off and the
  page uses the browser voice for those lines.
- Guards: 300 characters a line, 1,500 credits per visitor session (`VOICE_SESSION_BUDGET`), 20,000 credits per server
  start (`ELEVEN_BUDGET`). Only visitors with a demo session from the site can call it. Repeats come from a cache.
- For a hard ceiling across restarts, give Railway its own ElevenLabs key with a credit limit set in the ElevenLabs
  dashboard.
- The caller's scripted sentence can be spoken too, in a woman's voice (`speakCaller` in `voice.ts`).
- OmniVoice can't run there (it needs an NVIDIA GPU). For OmniVoice on another device, use the voice link below.

## Live ElevenLabs server (this laptop)

The key stays on the demo laptop, inside this server. The browser never sees it.

```bash
set ELEVENLABS_API_KEY=sk_...        # or put the key in 09-Voice/elevenlabs_key.txt (git ignores it)
python 09-Voice/eleven_server.py      # http://127.0.0.1:5186, standard library only
```

- A line is paid for only the first time. The server keeps every clip in `09-Voice/cache/`, so a repeat costs nothing.
- v3 charges about 0.8 credits per character (Bengali about 0.5). A typical reply of 80 characters is about 65 credits.
- `GET /health` shows the credits this run has spent. The log prints each line and its cost.
- Lines longer than 400 characters are refused, to stop one long text from using up the balance.

## Live voices on another device

The Netlify site plays the recordings on any device. For live ElevenLabs and OmniVoice there too, the demo laptop
runs the servers and opens a free Cloudflare tunnel to them:

```powershell
winget install Cloudflare.cloudflared                                     # once
powershell -ExecutionPolicy Bypass -File 09-Voice\start_live_voice.ps1   # each demo
```

It starts live ElevenLabs, OmniVoice (if set up), `voice_gateway.py` (one door to both, port 5190) and the tunnel,
then prints an address like `https://hayyak-syntra.netlify.app/?voice=https://xyz.trycloudflare.com#/call` and copies
it to the clipboard. Open that on the other device once: the link is saved there, and the Voice box says "(via link)".
The link can also be pasted into the Voice box by hand. Clear the box to go back to this computer's servers.

- The tunnel link changes every time the script starts, so open the new address after a restart.
- Credit cap: 5,000 ElevenLabs credits per run (about 75 live replies), then new lines fall back to OmniVoice or the
  browser. Change it with `-Budget 10000`.
- The laptop needs internet and must stay on. Keep the script window open; Ctrl+C stops everything.
- Logs: `09-Voice/cache/*.log`.

## OmniVoice server (optional)

```bash
cd 09-Voice
python -m venv .venv-omni
.venv-omni/Scripts/pip install torch==2.8.0 --index-url https://download.pytorch.org/whl/cu128
.venv-omni/Scripts/pip install omnivoice soundfile
.venv-omni/Scripts/python omni_server.py          # http://127.0.0.1:5182, first start downloads the model
```

On Windows, `omni_server.py` turns off the Triton kernels itself (`USE_HUB_KERNELS=NO`).

## Re-recording the v3 prompts

Only needed when a prompt's text in `callScript.ts` changes. A clip whose text is unchanged is skipped, so a re-run
only pays for what changed.

```bash
set ELEVENLABS_API_KEY=sk_...        # or: --key-file path/to/key.txt (never commit it)
python 09-Voice/record_v3_prompts.py --budget 2000                  # the fixed prompts, all six languages
python 09-Voice/record_v3_prompts.py --with-numbers --budget 1000   # the number prompts with the demo's values
```

What the recordings cost: about 6,900 credits for the first four languages, about 2,700 for English, Bengali and the
number prompts, and 1,600 to match the reworded prompts of the new call screen.

## Licences (say this in the pitch if asked)

- **ElevenLabs:** the clips were recorded on a paid plan, which allows commercial use.
- **OmniVoice:** the code is Apache 2.0, but the model weights are CC-BY-NC (non-commercial).
- **ZONOS3-Mini** (tested, not wired in): Apache 2.0, fine for commercial use. Runs locally on Windows too.
- Voice runs in the browser and on the demo laptop. It is not phone-network (SIP) telephony.
- The Urdu, Indonesian and Bengali prompt text has not been checked by native speakers yet.

## Test results

Same 5 replies per dialect, scored by how many characters Whisper got wrong (lower is clearer). This measures clear
words, not accent.

| | Browser | OmniVoice | ZONOS3 | ElevenLabs v3 | ElevenLabs Flash |
|---|---|---|---|---|---|
| Najdi | 5% | 5% | 1% | 6% | 9% |
| Hijazi | 3% | 11% | 3% | 6% | 8% |
| Gulf | 8% | 2% | 0% | 7% | 6% |
| Egyptian | 12% | 9% | 8% | 8% | 29% |
| Urdu | 1% | 4% | 4% | 1% | no Urdu |
| Indonesian | 4% | 4% | 4% | 4% | 19% |

Bengali was checked with Whisper (forced to Bengali): both the v3 clips and OmniVoice came back as the
right sentence.

Speed per sentence: OmniVoice about 1 s, ZONOS3 about 2 s, ElevenLabs v3 about 2 to 3 s live, ElevenLabs Flash 0.7 s
to first sound. The recorded clips play at once.
