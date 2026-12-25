// ── Local calendar dates ──────────────────────────────────────────────────
// Dates in this app are plain local days ("YYYY-MM-DD").
// Never build them with toISOString(): it converts to UTC, and in Egypt local
// midnight is still the previous day in UTC, so every date came out one day early.

/** Local calendar day of a Date, as YYYY-MM-DD. */
export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Today as YYYY-MM-DD (local). */
export function todayISO(): string {
  return toISODate(new Date())
}

/** Add n days to a YYYY-MM-DD date. */
export function shiftDate(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return toISODate(d)
}
