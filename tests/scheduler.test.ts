import { describe, expect, it } from 'vitest'
import { gapLabel, nextNailedDays, schedule, isDue } from '../src/lib/scheduler'
import { cardStrength } from '../src/lib/strength'
import { DAY, MIN } from '../src/lib/time'
import type { Card } from '../src/lib/types'

const card = (patch: Partial<Card> = {}): Card => ({
  id: 'c', stackId: 's', question: 'q', answer: 'a', createdAt: 0, updatedAt: 0, due: 0, intervalDays: 0, retired: false, recent: [], reviews: 0, lapses: 0, ...patch,
})

describe('schedule', () => {
  it('uses the brand book gaps for the short choices', () => {
    expect(schedule(card(), 'forgot', 1000).due).toBe(1000 + 1 * MIN)
    expect(schedule(card(), 'shaky', 1000).due).toBe(1000 + 6 * MIN)
    expect(schedule(card(), 'almost', 1000).due).toBe(1000 + 10 * MIN)
  })
  it('grows nailed it 5d, 12d, 30d, 75d', () => {
    let c = card()
    const gaps: number[] = []
    for (let i = 0; i < 4; i++) {
      c = schedule(c, 'nailed', 0)
      gaps.push(c.intervalDays)
    }
    expect(gaps).toEqual([5, 12, 30, 75])
    expect(c.due).toBe(75 * DAY)
  })
  it('resets the growth on any other choice', () => {
    const c = schedule(schedule(card(), 'nailed', 0), 'shaky', 0)
    expect(c.intervalDays).toBe(0)
    expect(nextNailedDays(c.intervalDays)).toBe(5)
  })
  it('retires out of the queue', () => {
    const c = schedule(card(), 'retire', 0)
    expect(c.retired).toBe(true)
    expect(isDue(c, Infinity)).toBe(false)
    expect(gapLabel(c, 'retire')).toBe('never')
  })
  it('counts lapses and keeps recent choices short', () => {
    let c = card()
    for (let i = 0; i < 12; i++) c = schedule(c, 'forgot', i)
    expect(c.lapses).toBe(12)
    expect(c.recent.length).toBe(8)
  })
})

describe('strength', () => {
  it('is 0 for new cards and high after repeated nailed it', () => {
    expect(cardStrength(card())).toBe(0)
    let c = card()
    for (let i = 0; i < 4; i++) c = schedule(c, 'nailed', 0)
    expect(cardStrength(c, 0)).toBeGreaterThan(90)
  })
  it('fades when a card is overdue', () => {
    const c = schedule(card(), 'nailed', 0)
    expect(cardStrength(c, c.due + 5 * DAY)).toBeLessThan(cardStrength(c, 0))
  })
})
