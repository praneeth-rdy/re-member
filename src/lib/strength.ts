import type { Card, Choice } from './types'
import { DAY } from './time'

const SCORE: Record<Exclude<Choice, 'retire'>, number> = { forgot: 0, shaky: 0.35, almost: 0.65, nailed: 1 }

/**
 * Memory strength, 0 to 100, from the card's recent choices and its gap.
 * Recent choices count most (75 points); a long "nailed it" gap adds up to 25; an overdue card fades.
 */
export function cardStrength(card: Card, now = Date.now()): number {
  if (card.retired) return 100
  const scored = card.recent.filter((r) => r.choice !== 'retire')
  if (scored.length === 0) return 0
  let sum = 0
  let weights = 0
  scored
    .slice()
    .reverse()
    .forEach((r, i) => {
      const w = Math.pow(0.6, i)
      sum += SCORE[r.choice as Exclude<Choice, 'retire'>] * w
      weights += w
    })
  const recall = (sum / weights) * 75
  const gap = Math.min(25, (25 * Math.log(1 + card.intervalDays)) / Math.log(1 + 75))
  let s = recall + gap
  if (card.intervalDays > 0 && card.due < now) {
    const overdueDays = (now - card.due) / DAY
    s *= Math.max(0.5, 1 - overdueDays / (card.intervalDays * 2))
  }
  return Math.round(Math.max(0, Math.min(100, s)))
}

/** mean strength of a stack's cards; 0 for an empty stack */
export function stackStrength(cards: Card[], now = Date.now()): number {
  if (cards.length === 0) return 0
  return Math.round(cards.reduce((n, c) => n + cardStrength(c, now), 0) / cards.length)
}
