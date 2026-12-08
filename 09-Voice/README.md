# 09-Voice: how HAYYAK sounds

Owner: **Obai** (voice, per `00-Idea/DECISIONS.md`). The call screen speaks through one file,
`05-Frontend/src/call/voice.ts`. This folder holds the voice servers and the recorder.

## The three voices

| Voice | What it is | Needs |
|---|---|---|
| **ElevenLabs v3 (recorded)**, the default | The fixed call prompts, recorded once with ElevenLabs v3 and saved in `05-Frontend/public/voice/v3/`. Arabic, Urdu, Hindi, Indonesian. | Nothing: no key, no credits, no internet |
| **OmniVoice (local)** | A voice model on the demo laptop, with a setting per Arabic dialect (Najdi, Hijazi, Gulf, Standard, Egyptian, Levantine) | `omni_server.py` running, an NVIDIA GPU (about 2.3 GB) |
| **Browser** | The browser's own voices (best in Edge) | Nothing |

Pick one in the small **Voice** box at the bottom left of `#/call` and `#/agent`.

With **v3** chosen, a line that has no recording goes to OmniVoice if its server is running, otherwise to the browser
voice. That covers English, the four prompts with a number in them (balance, top-up amount, outage time) and the
agent's free replies. Nothing goes silent: if a server is off, the browser voice speaks.

## Test it

```bash
cd 05-Frontend && npm install && npm run dev      # http://localhost:5173/#/call
```

The recorded v3 voice works straight away. For OmniVoice, start its server first (below).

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
python 09-Voice/record_v3_prompts.py --langs ar ur hi id --budget 2000
```

The first recording of all four languages cost about 6,900 credits on the free plan (10,000 a month).
English was left out to fit; it is about 1,750 more.

## Licences (say this in the pitch if asked)

- **ElevenLabs free plan:** non-commercial, and ElevenLabs must be credited (the Voice box shows "Voice: ElevenLabs").
  Selling HAYYAK with ElevenLabs needs a paid plan.
- **OmniVoice:** the code is Apache 2.0, but the model weights are CC-BY-NC (non-commercial).
- **ZONOS3-Mini** (tested, not wired in): Apache 2.0, fine for commercial use. Runs locally on Windows too.
- Voice runs in the browser and on the demo laptop. It is not phone-network (SIP) telephony.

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

Speed per sentence: OmniVoice about 1 s, ZONOS3 about 2 s, ElevenLabs v3 about 2 s, ElevenLabs Flash 0.7 s to first sound.
The recorded v3 clips play at once.
