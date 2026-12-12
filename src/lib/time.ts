export const MIN = 60_000
export const HOUR = 60 * MIN
export const DAY = 24 * HOUR

/** local calendar day, YYYY-MM-DD */
export function dayKey(t: number | Date = Date.now()): string {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}

/** ISO week id (e.g. 2026-W50) for a day key; one streak freeze per week */
export function weekKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  const day = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / DAY + 1) / 7)
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

/** short times, as the brand writes them: 1 min, 6 min, 5d */
export function shortGap(ms: number): string {
  if (ms < HOUR) return `${Math.max(1, Math.round(ms / MIN))} min`
  if (ms < DAY) return `${Math.round(ms / HOUR)} h`
  return `${Math.round(ms / DAY)}d`
}

export function longGap(ms: number): string {
  if (ms < HOUR) {
    const n = Math.max(1, Math.round(ms / MIN))
    return `${n} ${n === 1 ? 'minute' : 'minutes'}`
  }
  if (ms < DAY) {
    const n = Math.round(ms / HOUR)
    return `${n} ${n === 1 ? 'hour' : 'hours'}`
  }
  const n = Math.round(ms / DAY)
  return `${n} ${n === 1 ? 'day' : 'days'}`
}

/** "now", "in 6 min", "in 5d", "tomorrow" */
export function dueLabel(due: number, now = Date.now()): string {
  if (due <= now) return 'due now'
  const diff = due - now
  if (diff < DAY && dayKey(due) === dayKey(now)) return `in ${shortGap(diff)}`
  if (dayKey(due) === addDays(dayKey(now), 1)) return 'tomorrow'
  return `in ${shortGap(diff)}`
}
