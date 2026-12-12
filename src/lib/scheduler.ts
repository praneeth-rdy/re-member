import type { Card, Choice } from './types'
import { DAY, MIN } from './time'

/** brand book starting values */
export const NAILED_FIRST_DAYS = 5
export const NAILED_GROWTH = 2.5
const SHORT: Record<'forgot' | 'shaky' | 'almost', number> = { forgot: 1 * MIN, shaky: 6 * MIN, almost: 10 * MIN }

export const CHOICE_META: Record<Choice, { label: string; key: string; color: string; hint: string }> = {
  forgot: { label: 'forgot', key: '1', color: 'bg-forgot', hint: "Didn't know it. It comes back this session." },
  shaky: { label: 'shaky', key: '2', color: 'bg-shaky', hint: 'Half knew it. One more go soon.' },
  almost: { label: 'almost', key: '3', color: 'bg-almost', hint: 'Knew it, slowly. A short gap, then again.' },
  nailed: { label: 'nailed it', key: '4', color: 'bg-nailed', hint: 'Knew it instantly. The gap grows each time.' },
  retire: { label: 'retire', key: '5', color: 'bg-retire', hint: 'Done with it. You can bring it back.' },
}

/** the next "nailed it" gap in days: 5, 12, 30, 75 ... */
export function nextNailedDays(intervalDays: number): number {
  return intervalDays <= 0 ? NAILED_FIRST_DAYS : Math.floor(intervalDays * NAILED_GROWTH)
}

/** how long until the card comes back for a choice, in ms (Infinity for retire) */
export function gapFor(card: Pick<Card, 'intervalDays'>, choice: Choice): number {
  if (choice === 'retire') return Infinity
  if (choice === 'nailed') return nextNailedDays(card.intervalDays) * DAY
  return SHORT[choice]
}

export function gapLabel(card: Pick<Card, 'intervalDays'>, choice: Choice): string {
  if (choice === 'retire') return 'never'
  if (choice === 'nailed') return `${nextNailedDays(card.intervalDays)} days`
  return `${SHORT[choice] / MIN} min`
}

const RECENT_KEEP = 8

/** apply a choice. Any choice but nailed it resets the growth to its short time. */
export function schedule(card: Card, choice: Choice, now = Date.now()): Card {
  const recent = [...card.recent, { at: now, choice }].slice(-RECENT_KEEP)
  const base = { ...card, recent, reviews: card.reviews + 1 }
  if (choice === 'retire') return { ...base, retired: true }
  if (choice === 'nailed') {
    const days = nextNailedDays(card.intervalDays)
    return { ...base, retired: false, intervalDays: days, due: now + days * DAY }
  }
  return {
    ...base,
    retired: false,
    intervalDays: 0,
    due: now + SHORT[choice],
    lapses: card.lapses + (choice === 'forgot' ? 1 : 0),
  }
}

export function isDue(card: Card, now = Date.now()): boolean {
  return !card.retired && card.due <= now
}

export function shuffle<T>(items: T[], rand = Math.random): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
