// Call sounds made with Web Audio: ringback, keypad (DTMF), connect, agent joined, hang-up.
// Generated in the browser, so they play with no internet, no files and no installed voice.
// Browsers only allow audio after a tap or key press: unlockAudio() is wired to the first one.

let ctx: AudioContext | null = null
function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const C: typeof AudioContext | undefined = window.AudioContext ?? (window as any).webkitAudioContext
    if (!C) return null
    try { ctx = new C() } catch { return null }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
  return ctx
}

/** One or more sine tones together, with a short fade so nothing clicks */
function tone(freqs: number[], start: number, dur: number, gain = 0.12) {
  const a = ac()
  if (!a) return
  const t0 = a.currentTime + start
  const g = a.createGain()
  g.gain.setValueAtTime(0, t0)
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012)
  g.gain.setValueAtTime(gain, t0 + Math.max(0.012, dur - 0.03))
  g.gain.linearRampToValueAtTime(0, t0 + dur)
  g.connect(a.destination)
  for (const f of freqs) {
    const o = a.createOscillator()
    o.type = 'sine'
    o.frequency.value = f
    o.connect(g)
    o.start(t0)
    o.stop(t0 + dur + 0.02)
  }
}

const DTMF: Record<string, [number, number]> = {
  '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
  '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
  '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
  '*': [941, 1209], '0': [941, 1336], '#': [941, 1477],
}

export const sounds = {
  /** Keypad press */
  key(k: string) { const f = DTMF[k]; if (f) tone(f, 0, 0.14, 0.09) },
  /** Ringback while the line connects (425 Hz, the tone used on Saudi networks); returns stop */
  ring(): () => void {
    let off = false
    const once = () => { if (!off) { tone([425], 0, 1.0, 0.1) } }
    once()
    const t = window.setInterval(once, 2500)
    return () => { off = true; window.clearInterval(t) }
  },
  /** The line picked up */
  connect() { tone([660], 0, 0.11, 0.1); tone([880], 0.13, 0.16, 0.1) },
  /** A human agent joined the call */
  agent() { tone([523.25], 0, 0.12, 0.1); tone([659.25], 0.14, 0.12, 0.1); tone([783.99], 0.28, 0.22, 0.1) },
  /** Done: action verified */
  success() { tone([783.99], 0, 0.12, 0.09); tone([1046.5], 0.14, 0.24, 0.09) },
  /** Call ended */
  hangup() { for (let i = 0; i < 3; i++) tone([425], i * 0.32, 0.18, 0.1) },
}

let unlocked = false
/** Call from inside a tap/key handler: wakes the audio context (and speech on iOS) for the rest of the visit */
export function unlockAudio() {
  if (unlocked) return
  unlocked = true
  const a = ac()
  if (a) {
    // a silent blip, which iOS needs before it plays anything later
    const b = a.createBuffer(1, 1, 22050)
    const s = a.createBufferSource()
    s.buffer = b
    s.connect(a.destination)
    s.start(0)
  }
  // iOS Safari drops speech that a tap did not start; elsewhere an empty utterance only gets in the queue
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  try {
    if (ios && 'speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(' ')
      u.volume = 0
      window.speechSynthesis.speak(u)
    }
  } catch { /* no speech engine */ }
}

if (typeof window !== 'undefined') {
  const first = () => { unlockAudio(); window.removeEventListener('pointerdown', first, true); window.removeEventListener('keydown', first, true) }
  window.addEventListener('pointerdown', first, true)
  window.addEventListener('keydown', first, true)
}
