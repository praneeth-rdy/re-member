import { describe, expect, it } from 'vitest'
import { computeStreak } from '../src/lib/streak'

describe('streak', () => {
  it('counts consecutive days ending today or yesterday', () => {
    expect(computeStreak(new Set(['2026-12-10', '2026-12-11', '2026-12-12']), '2026-12-12').current).toBe(3)
    const y = computeStreak(new Set(['2026-12-10', '2026-12-11']), '2026-12-12')
    expect(y.current).toBe(2)
    expect(y.reviewedToday).toBe(false)
  })
  it('breaks after a missed day that is not today', () => {
    expect(computeStreak(new Set(['2026-12-09']), '2026-12-12').current).toBe(0)
  })
  it('a weekly freeze covers one missed day, never two in a row', () => {
    // Mon 7, Tue 8, (Wed 9 missed), Thu 10, Fri 11
    const one = computeStreak(new Set(['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-11']), '2026-12-11')
    expect(one.current).toBe(4)
    expect(one.frozen).toEqual(['2026-12-09'])
    expect(one.freezeAvailable).toBe(false)
    const two = computeStreak(new Set(['2026-12-07', '2026-12-10', '2026-12-11']), '2026-12-11')
    expect(two.current).toBe(2)
  })
  it('only one freeze per ISO week', () => {
    // Mon 7, (Tue 8), Wed 9, (Thu 10), Fri 11: both gaps in the same week
    expect(computeStreak(new Set(['2026-12-07', '2026-12-09', '2026-12-11']), '2026-12-11').current).toBe(2)
  })
  it('reports the longest run', () => {
    expect(computeStreak(new Set(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-12-12']), '2026-12-12').longest).toBe(4)
  })
})
