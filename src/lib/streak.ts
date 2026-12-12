import { addDays, dayKey, weekKey } from './time'

export interface StreakInfo {
  current: number
  longest: number
  reviewedToday: boolean
  /** day keys covered by a freeze in the current run */
  frozen: string[]
  freezeAvailable: boolean
}

/**
 * A streak counts days with at least one review. One freeze per ISO week covers a single missed day
 * (never two in a row). Today doesn't break the streak until it's over.
 */
export function computeStreak(days: Set<string>, today = dayKey()): StreakInfo {
  const reviewedToday = days.has(today)
  const runEndingAt = (end: string) => {
    let count = 0
    const frozen: string[] = []
    const usedWeeks = new Set<string>()
    let d = end
    for (;;) {
      if (days.has(d)) {
        count++
        d = addDays(d, -1)
        continue
      }
      const prev = addDays(d, -1)
      const wk = weekKey(d)
      if (count > 0 && days.has(prev) && !usedWeeks.has(wk)) {
        usedWeeks.add(wk)
        frozen.push(d)
        d = prev
        continue
      }
      break
    }
    return { count, frozen }
  }
  const start = reviewedToday ? today : addDays(today, -1)
  const { count, frozen } = days.has(start) || reviewedToday ? runEndingAt(start) : { count: 0, frozen: [] as string[] }

  let longest = 0
  for (const d of days) {
    if (!days.has(addDays(d, 1))) longest = Math.max(longest, runEndingAt(d).count)
  }
  longest = Math.max(longest, count)
  const thisWeek = weekKey(today)
  return { current: count, longest, reviewedToday, frozen, freezeAvailable: !frozen.some((f) => weekKey(f) === thisWeek) }
}
