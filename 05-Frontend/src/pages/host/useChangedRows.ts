import { useEffect, useRef, useState } from 'react'

const FLASH_MS = 2500

/**
 * Returns the row ids whose status or balance changed since the last poll, for FLASH_MS.
 * This is what makes a top-up in the chat visibly light up the dashboard row.
 */
export function useChangedRows<T extends { id: string }>(
  rows: T[] | null,
  key: (r: T) => string,
  flashNew = false, // also flash rows that just appeared (used by the alerts box)
) {
  const prev = useRef<Map<string, string> | null>(null)
  const [changed, setChanged] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!rows) return
    const next = new Map(rows.map((r) => [r.id, key(r)]))
    const old = prev.current
    prev.current = next
    if (!old) return // first load: nothing flashes
    const hits = rows
      .filter((r) => (old.has(r.id) ? old.get(r.id) !== next.get(r.id) : flashNew))
      .map((r) => r.id)
    if (hits.length === 0) return
    setChanged((s) => new Set([...s, ...hits]))
    const id = window.setTimeout(() => {
      setChanged((s) => {
        const n = new Set(s)
        hits.forEach((h) => n.delete(h))
        return n
      })
    }, FLASH_MS)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows])

  return changed
}
