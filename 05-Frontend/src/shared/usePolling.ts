import { useCallback, useEffect, useRef, useState } from 'react'

export const POLL_MS = 2000

/**
 * Calls `fetcher` now and every 2 seconds (02-Architecture: refresh by polling, no websockets).
 * Keeps the last good data when a call fails, and exposes the error for a banner.
 */
export function usePolling<T>(fetcher: () => Promise<T>, deps: unknown[] = [], intervalMs = POLL_MS) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  const refresh = useCallback(async () => {
    try {
      setData(await fetcherRef.current())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)))
    }
  }, [])

  useEffect(() => {
    refresh()
    const id = window.setInterval(refresh, intervalMs)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh, intervalMs, ...deps])

  return { data, error, refresh }
}
