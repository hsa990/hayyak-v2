// The live call across two devices (Obai). On one device the call screen and the agent studio already share the
// hand-off and the conversation through localStorage + a BroadcastChannel (handoff.ts, live.ts). With a caller on a
// phone and the agent on a laptop, both pages join the same room code and this file copies those entries through the
// team backend (03-Backend/app/live_board.py): it sends what changed here and writes in what changed there, then fires
// the same events the screens already listen to. No screen file changes. No room code = nothing leaves the browser.
import { API_URL, USE_MOCK, newDemoSession } from '../shared/api'
import type { LiveSession } from './live'

const ROOM_KEY = 'hayyak.room'
const ROOM_RE = /^[A-Za-z0-9]{4,16}$/
const SYNC = /^hayyak\.(handoff\.latest|handoff\.list|live\.[A-Za-z0-9_-]{1,48})$/
const TICK_MS = 800

let room = ''
try {
  const fromUrl = new URLSearchParams(location.search).get('room')
  if (fromUrl !== null) {
    if (ROOM_RE.test(fromUrl)) sessionStorage.setItem(ROOM_KEY, fromUrl.toUpperCase())
    history.replaceState(null, '', location.pathname + location.hash) // keep the address clean
  }
  room = sessionStorage.getItem(ROOM_KEY) || ''
} catch { /* no storage: no room */ }

export const roomCode = () => room
export const roomAvailable = () => !USE_MOCK
const listeners = new Set<() => void>()
export function onRoom(fn: () => void): () => void { listeners.add(fn); return () => listeners.delete(fn) }

/** Join a room ('' leaves). Returns false for a malformed code. */
export function joinRoom(code: string): boolean {
  const c = code.trim().toUpperCase()
  if (c && !ROOM_RE.test(c)) return false
  room = c
  sent.clear()
  since = 0
  try { if (c) sessionStorage.setItem(ROOM_KEY, c); else sessionStorage.removeItem(ROOM_KEY) } catch { /* ignore */ }
  listeners.forEach((f) => f())
  return true
}

/** A new random room code (no 0/O/1/I, easy to read out) */
export function newRoom(): string {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const a = new Uint32Array(6)
  crypto.getRandomValues(a)
  const code = Array.from(a, (n) => abc[n % abc.length]).join('')
  joinRoom(code)
  return code
}

/** Link that opens the other screen in this room */
export function roomLink(screen: 'call' | 'agent'): string {
  return `${location.origin}${location.pathname}?room=${room}#/${screen}`
}

// ---------- sync ----------
const sent = new Map<string, string>() // key -> the value last sent or received (so it isn't sent back)
let since = 0
let busy = false
const chan: BroadcastChannel | null = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('hayyak.live') : null

async function call(method: 'GET' | 'PUT', path: string, body?: unknown): Promise<Response> {
  const go = () => {
    const sid = (() => { try { return localStorage.getItem('hayyak.demoSession') } catch { return null } })()
    return fetch(API_URL + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(sid ? { 'X-Hayyak-Session': sid } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(6000),
    })
  }
  let r = await go()
  if (r.status === 401) { await newDemoSession().catch(() => {}); r = await go() }
  return r
}

const me = () => (location.hash.startsWith('#/agent') ? 'agent' : 'caller')

/** Two copies of one live call: keep every turn from both, the furthest state, and each side's own caption */
function mergeLive(local: LiveSession | null, remote: LiveSession): LiveSession {
  if (!local) return remote
  const turns = [...local.turns]
  for (const t of remote.turns) if (!turns.some((x) => x.id === t.id)) turns.push(t)
  turns.sort((a, b) => a.at.localeCompare(b.at))
  const rank = { waiting: 0, connected: 1, ended: 2 } as const
  const ahead = rank[remote.state] >= rank[local.state] ? remote : local
  const mine = local.caption && local.caption.from === me() ? local.caption : null
  const theirs = remote.caption && remote.caption.from !== me() ? remote.caption : null
  return {
    ...local, ...ahead, turns,
    acceptedAt: local.acceptedAt ?? remote.acceptedAt,
    caption: mine ?? theirs ?? null,
  }
}

async function tick() {
  if (!room || USE_MOCK || busy) return
  busy = true
  try {
    // 1. send what changed on this device
    const out: Record<string, unknown> = {}
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k || !SYNC.test(k)) continue
      const v = localStorage.getItem(k)
      if (v !== null && v !== sent.get(k)) { try { out[k] = JSON.parse(v) } catch { /* not JSON: skip */ } }
    }
    if (Object.keys(out).length) {
      const r = await call('PUT', `/board/${room}`, { items: out })
      if (r.ok) for (const [k, v] of Object.entries(out)) sent.set(k, JSON.stringify(v))
    }
    // 2. take in what changed on the other device
    const r = await call('GET', `/board/${room}?since=${since}`)
    if (!r.ok) return
    const got = (await r.json()) as { rev: number; items: Record<string, unknown> }
    if (got.rev < since) { since = 0; sent.clear(); return } // the server restarted: read the room again from the start
    for (const [k, v] of Object.entries(got.items)) {
      if (!SYNC.test(k)) continue
      const str = JSON.stringify(v)
      if (str === localStorage.getItem(k)) { sent.set(k, str); continue }
      if (k.startsWith('hayyak.live.')) {
        let local: LiveSession | null = null
        try { local = JSON.parse(localStorage.getItem(k) || 'null') } catch { /* ignore */ }
        const merged = mergeLive(local, v as LiveSession)
        localStorage.setItem(k, JSON.stringify(merged))
        sent.set(k, str) // if the merge added our own turns, the next tick sends them
        chan?.postMessage({ kind: 'session', s: merged })
        window.dispatchEvent(new CustomEvent('hayyak:live', { detail: merged }))
      } else {
        localStorage.setItem(k, str)
        sent.set(k, str)
        window.dispatchEvent(new StorageEvent('storage', { key: k, newValue: str }))
      }
    }
    since = got.rev
  } catch { /* offline or server restarting: try again next tick */ } finally { busy = false }
}

if (typeof window !== 'undefined') window.setInterval(() => void tick(), TICK_MS)
