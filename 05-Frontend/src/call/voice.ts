// Voice for the call simulation, on the browser's own speech engines (Web Speech API).
// Text-to-speech: speechSynthesis, using the voices installed in the browser/OS (Edge ships natural ur-PK and id-ID voices).
// Speech-to-text: SpeechRecognition (Chrome/Edge). It sends audio to the browser vendor's cloud, so it needs internet;
// the subtitle flow and the scripted answer buttons keep working without it. Nothing here stores audio.
import type { CallLang } from './callScript'

export const BCP47: Record<CallLang, string> = { ar: 'ar-SA', en: 'en-US', ur: 'ur-PK', id: 'id-ID', hi: 'hi-IN' }

// ---------- text-to-speech ----------
let voices: SpeechSynthesisVoice[] = []
const synth: SpeechSynthesis | null = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
function loadVoices() { if (synth) voices = synth.getVoices() }
if (synth) { loadVoices(); synth.addEventListener?.('voiceschanged', loadVoices) }

export const ttsSupported = () => !!synth

/** Best installed voice for a language: exact locale first, natural/online voices preferred */
export function pickVoice(lang: CallLang): SpeechSynthesisVoice | null {
  if (!voices.length) loadVoices()
  const want = BCP47[lang].toLowerCase()
  const score = (v: SpeechSynthesisVoice) => {
    const l = v.lang.toLowerCase().replace('_', '-')
    let s = l === want ? 100 : l.startsWith(lang + '-') || l === lang ? 60 : 0
    if (!s) return 0
    if (/natural|neural|online/i.test(v.name)) s += 20
    if (/google/i.test(v.name)) s += 10
    return s
  }
  let best: SpeechSynthesisVoice | null = null
  let top = 0
  for (const v of voices) { const s = score(v); if (s > top) { top = s; best = v } }
  return best
}

/** Speak one prompt. Resolves when it ends (or at once if there is no voice for the language). */
export function speak(text: string, lang: CallLang): Promise<boolean> {
  return new Promise((resolve) => {
    if (!synth || !text) return resolve(false)
    const v = pickVoice(lang)
    if (!v) return resolve(false)
    const u = new SpeechSynthesisUtterance(text)
    u.voice = v
    u.lang = v.lang
    u.rate = 0.95
    const done = (ok: boolean) => { window.clearTimeout(guard); resolve(ok) }
    // Some engines never fire onend: don't let the call hang on it
    const guard = window.setTimeout(() => done(true), Math.min(30000, 2500 + text.length * 120))
    u.onend = () => done(true)
    u.onerror = () => done(false)
    synth.speak(u) // queued after anything already speaking
  })
}

export function stopSpeaking() { try { synth?.cancel() } catch { /* ignore */ } }
export const speaking = () => !!synth?.speaking

// ---------- speech-to-text ----------
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRec = any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const RecCtor: (new () => AnyRec) | null = typeof window !== 'undefined' ? ((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition ?? null) : null

export const sttSupported = () => !!RecCtor

export interface Heard { text: string; confidence: number }

let current: AnyRec | null = null

/** Listen once in the given language. Resolves with the transcript, or null (silence, no permission, no internet). */
export function listen(lang: CallLang, maxMs = 9000): { done: Promise<Heard | null>; stop: () => void } {
  if (!RecCtor) return { done: Promise.resolve(null), stop: () => {} }
  stopListening()
  stopSpeaking() // never listen to ourselves
  const rec: AnyRec = new RecCtor()
  current = rec
  rec.lang = BCP47[lang]
  rec.interimResults = false
  rec.maxAlternatives = 1
  rec.continuous = false
  const done = new Promise<Heard | null>((resolve) => {
    let out: Heard | null = null
    const timer = window.setTimeout(() => { try { rec.stop() } catch { /* ignore */ } }, maxMs)
    rec.onresult = (e: AnyRec) => {
      const r = e.results?.[0]?.[0]
      if (r?.transcript) out = { text: String(r.transcript).trim(), confidence: Number(r.confidence ?? 0) }
    }
    rec.onerror = (e: AnyRec) => { lastError = String(e?.error ?? 'error') }
    rec.onend = () => { window.clearTimeout(timer); if (current === rec) current = null; resolve(out) }
    lastError = ''
    try { rec.start() } catch { window.clearTimeout(timer); resolve(null) }
  })
  return { done, stop: () => { try { rec.stop() } catch { /* ignore */ } } }
}

export function stopListening() { try { current?.abort() } catch { /* ignore */ } current = null }

export interface LiveListen { stop: () => void; pause: () => void; resume: () => void; active: () => boolean }
/**
 * Continuous listening with live captions (like a phone's live-translate mode):
 * onInterim gets the words while the person is still speaking, onFinal gets each finished sentence.
 * The browser ends a session after a silence, so it restarts on its own until stop().
 * pause()/resume() keep it from hearing our own text-to-speech.
 */
export function listenLive(lang: CallLang, h: { onInterim: (text: string) => void; onFinal: (text: string, at: number) => void; onError?: (err: string) => void }): LiveListen {
  if (!RecCtor) { h.onError?.('unsupported'); return { stop: () => {}, pause: () => {}, resume: () => {}, active: () => false } }
  let on = true
  let paused = false
  let rec: AnyRec | null = null
  let fails = 0
  const start = () => {
    if (!on || paused) return
    stopListening()
    rec = new RecCtor()
    current = rec
    rec.lang = BCP47[lang]
    rec.interimResults = true
    rec.continuous = true
    rec.maxAlternatives = 1
    rec.onresult = (e: AnyRec) => {
      fails = 0
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        const text = String(r[0]?.transcript ?? '').trim()
        if (!text) continue
        if (r.isFinal) h.onFinal(text, performance.now())
        else interim += (interim ? ' ' : '') + text
      }
      h.onInterim(interim)
    }
    rec.onerror = (e: AnyRec) => {
      lastError = String(e?.error ?? 'error')
      if (lastError === 'not-allowed' || lastError === 'service-not-allowed') { on = false; h.onError?.(lastError) }
      else if (lastError !== 'no-speech' && lastError !== 'aborted') { fails++; h.onError?.(lastError) }
    }
    rec.onend = () => {
      if (current === rec) current = null
      h.onInterim('')
      // restart after the browser's own silence timeout; back off if it keeps failing (e.g. no internet)
      if (on && !paused) window.setTimeout(start, fails > 2 ? 3000 : 150)
    }
    try { rec.start() } catch { window.setTimeout(start, 500) }
  }
  start()
  return {
    stop: () => { on = false; try { rec?.abort() } catch { /* ignore */ } h.onInterim('') },
    pause: () => { paused = true; try { rec?.abort() } catch { /* ignore */ } h.onInterim('') },
    resume: () => { if (paused) { paused = false; start() } },
    active: () => on,
  }
}

/** Whether this browser has a voice for the language (Edge ships natural hi-IN, ur-PK and id-ID voices) */
export const hasVoice = (lang: CallLang) => !!pickVoice(lang)

let lastError = ''
/** The last recognition error ('not-allowed', 'network', 'no-speech', …), for an honest note on screen */
export const lastListenError = () => lastError

// ---------- spoken yes / no (confirm and consent steps) ----------
const YES = /^(yes|yeah|yep|sure|ok|okay|correct|right|ya|iya|betul|benar|ha+n?|جی|جی ہاں|ہاں|ہاں جی|نعم|ايوه|إيوه|أيوه|اي|ايه|اكيد|أكيد|صح|تمام|ٹھیک|हाँ|हां|जी|जी हाँ|हाँ जी|ठीक है|सही)(?=\s|$|[।,])/i
const NO = /^(no|nope|nah|tidak|nggak|gak|bukan|nahi|nahin|نہیں|جی نہیں|لا|لأ|لاء|مو|ما ابي|नहीं|नही|जी नहीं|ना)(?=\s|$|[।,])/i
// ---------- "I want a person" (replaces "press 0") ----------
const AGENT = new RegExp([
  '\\b(agent|human|a person|real person|representative|customer service)\\b',
  'موظف|إنسان|انسان|خدمة العملاء|احد يكلمني|أحد يكلمني',
  'نمائندہ|نمائندے|ایجنٹ|انسان سے|کسی بندے',
  '\\b(petugas|manusia|bicara dengan orang)\\b',
  'एजेंट|इंसान|व्यक्ति|प्रतिनिधि|किसी से बात',
].join('|'), 'i')
/** The caller asks, in their own words, to speak to a person */
export const wantsAgent = (text: string) => AGENT.test(text)

/** 'yes' | 'no' | null from a short spoken answer, in any of the four call languages */
export function yesNo(text: string): 'yes' | 'no' | null {
  const t = text.trim().replace(/[.!؟?,،।]+$/g, '')
  if (NO.test(t)) return 'no'
  if (YES.test(t)) return 'yes'
  return null
}
