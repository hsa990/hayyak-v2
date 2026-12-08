// The visitor's demo session, started as soon as a call or agent screen opens.
// On the public site the first API call has to create the session first (health + POST /demo/sessions), which made
// the first call's timed line check miss its 800 ms limit and fall back to local data. Warming it on page open means
// the call's own check is a single round trip. Any api.* call starts the session; the summary is a cheap read.
import { api } from '../shared/api'

let warm: Promise<unknown> | null = null

/** Start (once) the visitor's demo session and a warm connection to the HAYYAK server */
export function warmSession(): Promise<unknown> {
  if (!warm) warm = api.getSummary().catch(() => null)
  return warm
}

/** The session id the shared API client saved, for the call-side modules that use fetch directly */
export function sessionId(): string | null {
  try { return localStorage.getItem('hayyak.demoSession') } catch { return null }
}
