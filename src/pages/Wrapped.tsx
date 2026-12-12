import { useMemo } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useStore } from '../lib/store'
import { useCardsByStack, useDocumentTitle } from '../lib/hooks'
import { computeStreak } from '../lib/streak'
import { stackStrength } from '../lib/strength'
import { dayKey } from '../lib/time'
import { Wordmark } from '../components/Logo'
import { ButtonLink } from '../components/Button'

export function Wrapped() {
  useDocumentTitle('Wrapped')
  const reduce = useReducedMotion()
  const log = useStore((s) => s.log)
  const stacks = useStore((s) => s.stacks)
  const cards = useStore((s) => s.cards)
  const byStack = useCardsByStack()
  const year = new Date().getFullYear()

  const stats = useMemo(() => {
    const start = new Date(year, 0, 1).getTime()
    const entries = log.filter((l) => l.t >= start)
    const lockedIn = new Set(entries.filter((l) => l.k === 'nailed').map((l) => l.c)).size
    const days = new Set(entries.map((l) => dayKey(l.t)))
    const longest = computeStreak(days).longest
    const strongest = Object.values(stacks)
      .map((s) => ({ name: s.name, strength: stackStrength(byStack[s.id] ?? []) , n: byStack[s.id]?.length ?? 0 }))
      .filter((s) => s.n >= 3)
      .sort((a, b) => b.strength - a.strength)[0]
    const forgotCounts = new Map<string, number>()
    for (const l of entries) if (l.k === 'forgot') forgotCounts.set(l.c, (forgotCounts.get(l.c) ?? 0) + 1)
    const [mostId, mostN] = [...forgotCounts.entries()].sort((a, b) => b[1] - a[1])[0] ?? []
    return { reviews: entries.length, lockedIn, longest, days: days.size, strongest, most: mostId && cards[mostId] ? { q: cards[mostId].question, n: mostN! } : null }
  }, [log, stacks, cards, byStack, year])

  const tiles = [
    { k: 'cards locked in', v: stats.lockedIn.toLocaleString(), cls: 'bg-nailed text-ink' },
    { k: 'reviews', v: stats.reviews.toLocaleString(), cls: 'bg-white text-ink' },
    { k: 'longest streak', v: `${stats.longest}d`, cls: 'bg-almost text-ink' },
    { k: 'days you showed up', v: `${stats.days}`, cls: 'bg-shaky text-ink' },
  ]

  return (
    <div className="mx-auto max-w-xl">
      <motion.article
        initial={reduce ? { opacity: 0 } : { opacity: 0, rotate: -3, y: 30, scale: 0.96 }}
        animate={{ opacity: 1, rotate: -1, y: 0, scale: 1 }}
        transition={{ duration: 0.7, ease: [0.34, 1.56, 0.64, 1] }}
        className="relative overflow-hidden rounded-[28px] bg-night p-7 text-[#f1f3ff] shadow-[0_6px_0_#000] sm:p-9"
        aria-label={`Your ${year} Wrapped`}
      >
        <div className="flex items-center justify-between">
          <Wordmark className="h-7 text-white" />
          <span className="font-mono text-xs text-white/60">{year} wrapped</span>
        </div>
        <h1 className="mt-10 font-display text-[clamp(2.4rem,9vw,3.6rem)] leading-[0.98] font-extrabold tracking-[-0.03em]">
          {stats.reviews === 0 ? (
            <>Your year starts with one card.</>
          ) : (
            <>
              <span className="hl">{stats.lockedIn.toLocaleString()} cards</span> locked in.
            </>
          )}
        </h1>
        <div className="mt-8 grid grid-cols-2 gap-3">
          {tiles.map((t, i) => (
            <motion.div key={t.k} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.08, duration: 0.5, ease: [0.34, 1.56, 0.64, 1] }} className={`rounded-[18px] p-4 ${t.cls}`}>
              <p className="font-mono text-3xl font-medium tracking-tight">{t.v}</p>
              <p className="mt-1 text-sm font-bold">{t.k}</p>
            </motion.div>
          ))}
        </div>
        {stats.strongest && (
          <p className="mt-6 text-white/80">
            Strongest stack: <b className="text-white">{stats.strongest.name}</b> at <span className="font-mono text-white">{stats.strongest.strength}</span>.
          </p>
        )}
        {stats.most && (
          <p className="mt-2 text-white/80">
            Most-forgotten card: <b className="text-white">"{stats.most.q}"</b>, {stats.most.n} times. Forgetting is how the schedule learns.
          </p>
        )}
        <p className="mt-8 font-mono text-[11px] text-white/50">remember.praneeth-rdy.com</p>
      </motion.article>
      <p className="mt-6 text-center text-sm text-muted">Made to screenshot.</p>
      <div className="mt-4 flex justify-center">
        <ButtonLink to="/app" variant="secondary">
          Back home
        </ButtonLink>
      </div>
    </div>
  )
}
