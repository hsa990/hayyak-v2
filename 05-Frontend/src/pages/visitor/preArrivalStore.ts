// Lines set up in the "before you travel" flow during this demo, so the operator panel can show
// customers won before they reach an airport counter. In memory, per browser tab.
// TODO: replace with a backend event (e.g. "prearrival_setup") once the contract has one (Obai / Riyadh).
import { useSyncExternalStore } from 'react'

const ready = new Map<string, { sim: 'esim' | 'physical'; plan: string }>()
const listeners = new Set<() => void>()
let snapshot = 0

export function markPreArrival(msisdn: string, sim: 'esim' | 'physical', plan: string) {
  ready.set(msisdn, { sim, plan })
  snapshot = ready.size
  listeners.forEach((l) => l())
}

export function usePreArrivalCount(): number {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l) } },
    () => snapshot,
  )
}
