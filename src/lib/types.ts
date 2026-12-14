export const CHOICES = ['forgot', 'shaky', 'almost', 'nailed', 'retire'] as const
export type Choice = (typeof CHOICES)[number]

export interface Stack {
  id: string
  name: string
  createdAt: number
  updatedAt: number
}

export interface Card {
  id: string
  stackId: string
  question: string
  answer: string
  createdAt: number
  /** last local change (ms since epoch); sync keeps the newer copy */
  updatedAt: number
  /** when the card is next due (ms since epoch); 0 for a new card */
  due: number
  /** the current "nailed it" gap in days, 0 until the first nailed it */
  intervalDays: number
  retired: boolean
  /** most recent choices, newest last (kept short: it feeds memory strength) */
  recent: { at: number; choice: Choice }[]
  reviews: number
  lapses: number
}

/** one review, kept compact for streaks and Wrapped */
export interface LogEntry {
  t: number
  c: string
  s: string
  k: Choice
}

export type ThemePref = 'system' | 'light' | 'dark'

export interface Settings {
  theme: ThemePref
  haptics: boolean
  sessionSize: number
}
