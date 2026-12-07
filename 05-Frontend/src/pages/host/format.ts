export const sar = (v: number | null) => (v === null ? '—' : `${v} ر.س`)
export const gb = (mb: number | null) => (mb === null ? '—' : `${(mb / 1024).toFixed(1)} GB`)

/** "قبل 3 د" style relative time, Arabic */
export function ago(iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'الآن'
  const m = Math.round(s / 60)
  if (m < 60) return `قبل ${m} د`
  return `قبل ${Math.round(m / 60)} س`
}
