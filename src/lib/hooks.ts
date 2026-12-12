import { useEffect, useMemo, useState } from 'react'
import { useStore } from './store'
import { splashIsDone, whenSplashDone } from './splash'
import { computeStreak } from './streak'
import { dayKey } from './time'
import { isDue } from './scheduler'
import type { Card } from './types'

/** true once the logo-build splash has fully left the screen */
export function useSplashDone() {
  const [done, setDone] = useState(splashIsDone())
  useEffect(() => {
    if (!done) whenSplashDone().then(() => setDone(true))
  }, [done])
  return done
}

/** a clock that ticks every 30s so due counts move on their own */
export function useNow(every = 30_000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(t)
  }, [every])
  return now
}

export function useStreak() {
  const log = useStore((s) => s.log)
  return useMemo(() => computeStreak(new Set(log.map((l) => dayKey(l.t)))), [log])
}

export function useCardsByStack() {
  const cards = useStore((s) => s.cards)
  return useMemo(() => {
    const m: Record<string, Card[]> = {}
    for (const c of Object.values(cards)) (m[c.stackId] ??= []).push(c)
    for (const list of Object.values(m)) list.sort((a, b) => a.createdAt - b.createdAt)
    return m
  }, [cards])
}

export function useDueCount(stackIds?: string[], now = Date.now()) {
  const cards = useStore((s) => s.cards)
  return useMemo(() => {
    const ids = stackIds ? new Set(stackIds) : null
    return Object.values(cards).filter((c) => (!ids || ids.has(c.stackId)) && isDue(c, now)).length
  }, [cards, stackIds, now])
}

export function useTheme() {
  const theme = useStore((s) => s.settings.theme)
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
    }
    apply()
    try {
      localStorage.setItem('remember:theme', theme)
    } catch {
      /* private mode */
    }
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · remember` : 'remember · flashcards that come back right before you forget'
  }, [title])
}
