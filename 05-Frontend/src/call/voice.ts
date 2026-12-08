// Voice for the call simulation, on the browser's own speech engines (Web Speech API).
// Text-to-speech: speechSynthesis, using the voices installed in the browser/OS (Edge ships natural ur-PK and id-ID voices).
// Speech-to-text: SpeechRecognition (Chrome/Edge). It sends audio to the browser vendor's cloud, so it needs internet;
// the subtitle flow and the keypad keep working without it. Nothing here stores audio.
//
// Voice engines (Obai, voice owner). Pick one in the small "Voice" box on #/call and #/agent (localStorage 'hayyak.voice.engine'):
//   v3        = ElevenLabs v3 recordings of the fixed prompts, served from public/voice/v3 (no key, no credits, no internet).
//               Recorded: every fixed prompt in each call language, plus the demo's number prompts. A line with no recording (the caller's
//               own words, agent replies, other balance figures) goes to live ElevenLabs v3 on
//               http://127.0.0.1:5186 if that server runs (same voice, costs credits, cached), else OmniVoice, else the browser.
//   omnivoice = OmniVoice on http://127.0.0.1:5182 (local and offline, one setting per Arabic dialect; weights are non-commercial)
//   browser   = speechSynthesis below (needs no server)
// Servers, the recorder and how to run them: 09-Voice/README.md. The v3 clips were recorded on a paid ElevenLabs plan.
import type { CallLang } from './callScript'
import { API_URL, USE_MOCK, newDemoSession } from '../shared/api'

export const BCP47: Record<CallLang, string> = { ar: 'ar-SA', en: 'en-US', ur: 'ur-PK', id: 'id-ID', hi: 'hi-IN', bn: 'bn-BD' }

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
  // Offline, a cloud voice (Google's in Chrome) starts and then says nothing: use voices on the device only
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  let best: SpeechSynthesisVoice | null = null
  let top = 0
  for (const v of voices) { if (offline && !v.localService) continue; const s = score(v); if (s > top) { top = s; best = v } }
  return best
}

/** Whether this browser can speak the language at all (Chrome and Safari have no Urdu voice; Edge does) */
// With the recorded or OmniVoice engine every call language has a voice; the browser voice depends on the browser
export const hasVoice = (lang: CallLang) => engine !== 'browser' || (!!synth && !!pickVoice(lang))

/** Re-render when the browser finishes loading its voices (they arrive late in Chrome) */
export function onVoices(fn: () => void): () => void {
  if (!synth) return () => {}
  synth.addEventListener?.('voiceschanged', fn)
  return () => synth.removeEventListener?.('voiceschanged', fn)
}

// ---------- voice engines: recorded v3 clips and the local OmniVoice server ----------
export type VoiceEngine = 'v3' | 'omnivoice' | 'browser'
export type ArabicDialect = 'ars' | 'acw' | 'afb' | 'arb' | 'arz' | 'apc'
const ENGINE_KEY = 'hayyak.voice.engine'
const DIALECT_KEY = 'hayyak.voice.dialect'
const OMNI = 'http://127.0.0.1:5182'
const ELEVEN = 'http://127.0.0.1:5186' // live ElevenLabs: the key stays in that server (09-Voice/eleven_server.py)
// Voice link: on another device (a visitor's phone or a kiosk screen) the servers above are not there. The demo
// laptop opens a Cloudflare tunnel to 09-Voice/voice_gateway.py and gives its https link here, either in the Voice box
// or once in the address: ...?voice=https://xyz.trycloudflare.com#/call. The caller's words go to that address, so
// only a Cloudflare quick-tunnel link is accepted, and it is kept for this tab only (sessionStorage), never for good.
const LINK_KEY = 'hayyak.voice.link'
const TUNNEL = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/
const cleanLink = (l: string) => { const v = l.trim().replace(/\/+$/, ''); return TUNNEL.test(v) ? v : '' }
let voiceLink = ''
try {
  const fromUrl = new URLSearchParams(location.search).get('voice')
  if (fromUrl !== null) {
    const ok = cleanLink(fromUrl)
    if (ok) sessionStorage.setItem(LINK_KEY, ok)
    history.replaceState(null, '', location.pathname + location.hash) // keep the address clean
  }
  voiceLink = cleanLink(sessionStorage.getItem(LINK_KEY) || '')
} catch { /* no storage: no link */ }
/** Set (or clear with '') the voice link. Anything but a Cloudflare tunnel address is refused. */
export function setVoiceLink(l: string) {
  voiceLink = cleanLink(l)
  try { if (voiceLink) sessionStorage.setItem(LINK_KEY, voiceLink); else sessionStorage.removeItem(LINK_KEY) } catch { /* ignore */ }
}
// The laptop-only addresses are tried only on a page opened on this computer: on a public device they don't exist,
// and newer Chrome would ask the visitor for "local network" access.
const localPage = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
const elevenUrl = () => (voiceLink ? voiceLink + '/eleven' : localPage ? ELEVEN : '')
const omniUrl = () => (voiceLink ? voiceLink + '/omni' : localPage ? OMNI : '')
// Any device: the team backend speaks lines with no recording (03-Backend/app/voice_tts.py, key on the server).
// On the public site it needs the visitor's demo session, which the shared API client keeps in localStorage.
const backendVoice = !USE_MOCK
const storedSession = () => { try { return localStorage.getItem('hayyak.demoSession') } catch { return null } }
let sessionAsked: Promise<void> | null = null
/** The visitor's demo session header. With none yet (voice used before any API call), the shared client opens one. */
async function sessionHeader(): Promise<Record<string, string>> {
  if (!storedSession()) { sessionAsked ??= newDemoSession().catch(() => {}); await sessionAsked }
  const s = storedSession()
  return s ? { 'X-Hayyak-Session': s } : {}
}
async function backendVoiceOn(): Promise<boolean> {
  if (!backendVoice) return false
  try {
    const r = await fetch(API_URL + '/voice/health', { headers: await sessionHeader(), signal: AbortSignal.timeout(4000) })
    return r.ok && !!(await r.json()).enabled
  } catch { return false }
}
const quick = (url: string) => fetch(url, { signal: AbortSignal.timeout(4000) }).then((r) => r.ok).catch(() => false)
const CLIPS = `${import.meta.env.BASE_URL}voice/v3/`
const stored = <T extends string>(k: string, d: T): T => { try { return (localStorage.getItem(k) as T) || d } catch { return d } }
let engine: VoiceEngine = stored<VoiceEngine>(ENGINE_KEY, 'v3')
let dialect: ArabicDialect = stored<ArabicDialect>(DIALECT_KEY, 'ars')
export const voiceEngine = () => engine
export function setVoiceEngine(e: VoiceEngine) { engine = e; try { localStorage.setItem(ENGINE_KEY, e) } catch { /* ignore */ } }
export function setArabicDialect(d: ArabicDialect) { dialect = d; try { localStorage.setItem(DIALECT_KEY, d) } catch { /* ignore */ } }

// manifest.json: { lang: { promptKey: { text, file } } }, written by 09-Voice/record_v3_prompts.py
type Manifest = Record<string, Record<string, { text: string; file: string }>>
let manifest: Manifest | null = null
const manifestReady: Promise<void> = typeof fetch === 'undefined' ? Promise.resolve()
  : fetch(CLIPS + 'manifest.json').then((r) => (r.ok ? r.json() : null)).then((m) => { manifest = m }).catch(() => { manifest = null })

/**
 * The recorded clips that make up `text`. CallSim joins several prompts with a space before speaking, so the text is
 * matched piece by piece (longest prompt first). null if any piece has no recording (e.g. a prompt with a number in it).
 */
function clipsFor(text: string, lang: CallLang): string[] | null {
  const byKey = manifest?.[lang]
  if (!byKey) return null
  const all = Object.values(byKey).sort((a, b) => b.text.length - a.text.length)
  const files: string[] = []
  let i = 0
  const t = text.trim()
  while (i < t.length) {
    const hit = all.find((c) => t.startsWith(c.text, i))
    if (!hit) return null
    files.push(CLIPS + hit.file)
    i += hit.text.length
    while (t[i] === ' ') i++
  }
  return files.length ? files : null
}

let audio: HTMLAudioElement | null = null
let stopToken = 0
/** Play one audio URL. true when it ends, false on an error; stopSpeaking() counts as ended */
function playUrl(url: string): Promise<boolean> {
  const a = new Audio(url)
  audio = a
  return new Promise<boolean>((resolve) => {
    const done = (ok: boolean) => { if (audio === a) audio = null; resolve(ok) }
    a.onended = () => done(true)
    a.onpause = () => done(true)
    a.onerror = () => done(false)
    a.play().catch(() => done(false))
  })
}

// Lines are queued: each waits for the one before it to finish. Only stopSpeaking() (hang-up, barge-in, mic, sound
// off) cuts in: it bumps stopToken, which ends the current line and drops every queued one.
let queue: Promise<unknown> = Promise.resolve()
function enqueue(job: (token: number) => Promise<boolean>): Promise<boolean> {
  const token = stopToken
  const run = queue.then(() => (token === stopToken ? job(token) : false))
  queue = run.catch(() => false)
  return run
}

/** Play fetched audio unless the line was stopped while it was loading */
async function playBlob(blob: Blob, token: number): Promise<boolean> {
  if (token !== stopToken) return true
  const url = URL.createObjectURL(blob)
  const ok = await playUrl(url)
  URL.revokeObjectURL(url)
  return ok
}

async function speakClips(files: string[], token: number): Promise<boolean> {
  for (const f of files) {
    if (token !== stopToken) return true // stopped part-way
    if (!(await playUrl(f))) return false
  }
  return true
}

/** One line from live ElevenLabs v3 (same voice as the recordings). false if the server is off or fails. */
async function speakEleven(text: string, lang: CallLang, token: number, voice: 'male' | 'female' = 'male'): Promise<boolean> {
  const tries: [string, RequestInit][] = []
  const json = { 'Content-Type': 'application/json' }
  if (elevenUrl()) tries.push([elevenUrl() + '/tts', { method: 'POST', headers: json, body: JSON.stringify({ text, lang, voice, model: 'v3' }) }])
  if (backendVoice) tries.push([API_URL + '/voice/tts', { method: 'POST', headers: { ...json, ...(await sessionHeader()) }, body: JSON.stringify({ text, lang, voice }) }])
  for (const [url, init] of tries) {
    try {
      let r = await fetch(url, { ...init, signal: AbortSignal.timeout(30000) })
      if (r.status === 401 && url.startsWith(API_URL)) { // saved session expired (server restarted): open a new one, once
        sessionAsked = null
        await newDemoSession().catch(() => {})
        r = await fetch(url, { ...init, headers: { ...json, ...(await sessionHeader()) }, signal: AbortSignal.timeout(30000) })
      }
      if (!r.ok) throw new Error(`${r.status}: ${(await r.text()).slice(0, 120)}`)
      return await playBlob(await r.blob(), token)
    } catch (e) {
      console.warn('[voice] live ElevenLabs unavailable at', url, e)
    }
  }
  return false
}

/** One line from the local OmniVoice server. false if the server is off or fails (the caller falls back). */
async function speakOmni(text: string, lang: CallLang, token: number, voice: 'male' | 'female' = 'male'): Promise<boolean> {
  if (!omniUrl()) return false
  try {
    const r = await fetch(omniUrl() + '/tts', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      // OmniVoice takes a dialect code for Arabic
      body: JSON.stringify({ text, lang: lang === 'ar' ? dialect : lang, voice }),
      signal: AbortSignal.timeout(30000),
    })
    if (!r.ok) throw new Error(`OmniVoice ${r.status}`)
    return await playBlob(await r.blob(), token)
  } catch (e) {
    console.warn('[voice] OmniVoice unavailable, falling back:', e)
    return false
  }
}

/** Speak one prompt after anything already speaking. Resolves when it ends (or at once if there is no voice). */
export function speak(text: string, lang: CallLang): Promise<boolean> {
  if (!text) return Promise.resolve(false)
  return enqueue(async (token) => {
    if (engine === 'v3') {
      await manifestReady
      const files = clipsFor(text, lang)
      if (files && (await speakClips(files, token))) return true
      if (await speakEleven(text, lang, token)) return true
    }
    if (engine !== 'browser' && (await speakOmni(text, lang, token))) return true
    return token === stopToken ? speakBrowser(text, lang) : true
  })
}

/**
 * The caller's scripted sentence, in a different voice (a woman's) so it never sounds like HAYYAK. Live only:
 * ElevenLabs (link, laptop or team backend), then OmniVoice, then the browser voice. Repeats are cached on the server.
 */
export function speakCaller(text: string, lang: CallLang): Promise<boolean> {
  if (!text) return Promise.resolve(false)
  return enqueue(async (token) => {
    if (engine === 'v3' && (await speakEleven(text, lang, token, 'female'))) return true
    if (engine !== 'browser' && (await speakOmni(text, lang, token, 'female'))) return true
    return token === stopToken ? speakBrowser(text, lang) : true
  })
}

function speakBrowser(text: string, lang: CallLang): Promise<boolean> {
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

export function stopSpeaking() {
  stopToken++
  try { synth?.cancel() } catch { /* ignore */ }
  try { audio?.pause() } catch { /* ignore */ }
}
export const speaking = () => !!synth?.speaking || !!(audio && !audio.paused)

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

let lastError = ''
/** The last recognition error ('not-allowed', 'network', 'no-speech', …), for an honest note on screen */
export const lastListenError = () => lastError

// ---------- spoken yes / no (confirm and consent steps) ----------
const YES = /^(yes|yeah|yep|sure|ok|okay|correct|right|ya|iya|betul|benar|ha+n?|جی|جی ہاں|ہاں|ہاں جی|نعم|ايوه|إيوه|أيوه|اي|ايه|اكيد|أكيد|صح|تمام|ٹھیک|हाँ|हां|जी|जी हाँ|हाँ जी|ठीक है|सही|হ্যাঁ|হ্যা|হাঁ|জি|জি হ্যাঁ|ঠিক আছে|আচ্ছা|অবশ্যই)(?=\s|$|[।,])/i
const NO = /^(no|nope|nah|tidak|nggak|gak|bukan|nahi|nahin|نہیں|جی نہیں|لا|لأ|لاء|مو|ما ابي|नहीं|नही|जी नहीं|ना|না|জি না|নাহ)(?=\s|$|[।,])/i
// ---------- "I want a person" (replaces "press 0") ----------
const AGENT = new RegExp([
  '\\b(agent|human|a person|real person|representative|customer service)\\b',
  'موظف|إنسان|انسان|خدمة العملاء|احد يكلمني|أحد يكلمني',
  'نمائندہ|نمائندے|ایجنٹ|انسان سے|کسی بندے',
  '\\b(petugas|manusia|bicara dengan orang)\\b',
  'एजेंट|इंसान|व्यक्ति|प्रतिनिधि|किसी से बात',
  'এজেন্ট|প্রতিনিধি|মানুষের সাথে|কারো সাথে কথা',
].join('|'), 'i')
/** The caller asks, in their own words, to speak to a person */
export const wantsAgent = (text: string) => AGENT.test(text)

/** 'yes' | 'no' | null from a short spoken answer, in any of the call languages */
export function yesNo(text: string): 'yes' | 'no' | null {
  const t = text.trim().replace(/[.!؟?,،।]+$/g, '')
  if (NO.test(t)) return 'no'
  if (YES.test(t)) return 'yes'
  return null
}

// ---------- voice picker (testing aid) ----------
// A small fixed box on #/call and #/agent to switch the engine while testing. Plain DOM, so no screen file changes;
// Hisham can move it into the call UI later.
const DIALECTS: [ArabicDialect, string][] = [['ars', 'نجدي'], ['acw', 'حجازي'], ['afb', 'خليجي'], ['arb', 'فصحى'], ['arz', 'مصري'], ['apc', 'شامي']]
function mountPicker() {
  document.getElementById('hayyak-voice-picker')?.remove() // hot reload in dev would add a second box
  const box = document.createElement('div')
  box.id = 'hayyak-voice-picker'
  box.dir = 'ltr'
  box.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9999;background:#fff;border:1px solid #cfd8d3;border-radius:10px;' +
    'padding:8px 10px;font:12px "Segoe UI",sans-serif;color:#1d2a24;box-shadow:0 4px 14px rgba(0,0,0,.12);display:none;gap:6px;' +
    'align-items:center;flex-wrap:wrap;max-width:440px'
  box.innerHTML = '<b style="color:#1e5b3f">Voice</b>' +
    '<select data-k="engine"><option value="v3">ElevenLabs v3 (recorded)</option><option value="omnivoice">OmniVoice (local)</option>' +
    '<option value="browser">Browser</option></select>' +
    '<select data-k="dialect" title="Arabic dialect for OmniVoice">' + DIALECTS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('') + '</select>' +
    '<input data-k="link" placeholder="voice link (other device)" title="https link from 09-Voice/start_live_voice.ps1. Empty = this computer" style="width:190px;font:11px monospace">' +
    '<span data-k="state" style="color:#5d6b64"></span>'
  const sel = (k: string) => box.querySelector(`[data-k="${k}"]`) as HTMLSelectElement
  const state = box.querySelector('[data-k="state"]') as HTMLSpanElement
  sel('engine').value = engine
  sel('dialect').value = dialect
  const link = box.querySelector('[data-k="link"]') as HTMLInputElement
  link.value = voiceLink
  link.onchange = () => { setVoiceLink(link.value); link.value = voiceLink; void check() }
  const check = async () => {
    sel('dialect').style.display = engine === 'browser' ? 'none' : ''
    if (engine === 'browser') { state.textContent = ''; return }
    await manifestReady
    const [omni, live] = await Promise.all([
      omniUrl() ? quick(omniUrl() + '/health') : false,
      engine === 'v3' ? (elevenUrl() ? quick(elevenUrl() + '/health') : Promise.resolve(false)).then((on) => on || backendVoiceOn()) : false,
    ])
    const rest = live ? 'live ElevenLabs' : omni ? 'OmniVoice' : 'browser voice'
    const via = voiceLink ? ' (via link)' : ''
    state.textContent = (engine === 'v3'
      ? `recorded: ${Object.keys(manifest ?? {}).filter((k) => k[0] !== '_').join(' ') || 'none'} · other lines: ${rest}`
      : omni ? '● OmniVoice on' : '● OmniVoice off: browser voice is used') + via
    state.style.color = engine === 'omnivoice' && !omni ? '#a33' : '#5d6b64'
  }
  sel('engine').onchange = () => { setVoiceEngine(sel('engine').value as VoiceEngine); void check() }
  sel('dialect').onchange = () => setArabicDialect(sel('dialect').value as ArabicDialect)
  // A testing aid: shown only on a page opened on this computer or with a voice link, never to public visitors
  const route = () => { const on = (localPage || !!voiceLink) && /^#\/(call|agent)/.test(location.hash); box.style.display = on ? 'flex' : 'none'; if (on) void check() }
  window.addEventListener('hashchange', route)
  document.body.appendChild(box)
  route()
}
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountPicker)
  else mountPicker()
}
