import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Plus, Sparkles, Upload } from 'lucide-react'
import { useStore } from '../lib/store'
import { useCardsByStack, useDocumentTitle, useNow, useStreak } from '../lib/hooks'
import { isDue } from '../lib/scheduler'
import { stackStrength } from '../lib/strength'
import { dueLabel } from '../lib/time'
import { Button, ButtonLink } from '../components/Button'
import { StrengthRing } from '../components/StrengthRing'
import { BrandIcon } from '../components/BrandIcon'
import { ReCard } from '../components/Logo'
import { NewStackDialog } from '../components/NewStackDialog'
import { Dialog } from '../components/Dialog'

export function Home() {
  useDocumentTitle('Home')
  const navigate = useNavigate()
  const now = useNow()
  const reduce = useReducedMotion()
  const stacks = useStore((s) => s.stacks)
  const loadSamples = useStore((s) => s.loadSamples)
  const byStack = useCardsByStack()
  const streak = useStreak()
  const [creating, setCreating] = useState(false)
  const [mixing, setMixing] = useState(false)

  const list = useMemo(
    () =>
      Object.values(stacks)
        .map((s) => {
          const cards = byStack[s.id] ?? []
          return { stack: s, cards, due: cards.filter((c) => isDue(c, now)).length, strength: stackStrength(cards, now) }
        })
        .sort((a, b) => b.due - a.due || b.stack.updatedAt - a.stack.updatedAt),
    [stacks, byStack, now],
  )
  const totalDue = list.reduce((n, s) => n + s.due, 0)
  const totalCards = list.reduce((n, s) => n + s.cards.length, 0)
  const nextDue = useMemo(() => {
    const upcoming = list.flatMap((s) => s.cards).filter((c) => !c.retired && c.due > now)
    return upcoming.length ? Math.min(...upcoming.map((c) => c.due)) : null
  }, [list, now])

  if (list.length === 0) {
    return (
      <>
        <Onboarding
          onCreate={() => setCreating(true)}
          onSamples={() => {
            const ids = loadSamples()
            navigate(`/app/stacks/${ids[0]}`)
          }}
        />
        <NewStackDialog open={creating} onClose={() => setCreating(false)} />
      </>
    )
  }

  return (
    <div>
      {/* due today: one clear number, one button */}
      <section className="relative overflow-hidden rounded-[28px] bg-surface p-6 sm:p-10">
        <div className="relative z-10 grid gap-8 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <p className="font-mono text-xs font-medium text-muted">due today</p>
            {totalDue > 0 ? (
              <h1 className="mt-2 font-display text-[clamp(2.6rem,9vw,4.6rem)] leading-[0.95] font-extrabold tracking-[-0.035em]">
                <motion.span key={totalDue} initial={reduce ? false : { y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="hl inline-block font-mono tracking-[-0.06em]">
                  {totalDue}
                </motion.span>{' '}
                {totalDue === 1 ? 'card' : 'cards'} due.
              </h1>
            ) : (
              <h1 className="mt-2 font-display text-[clamp(2.4rem,8vw,4rem)] leading-[0.95] font-extrabold tracking-[-0.035em]">
                All caught up.
                <span className="mt-3 block text-xl font-bold tracking-tight text-muted sm:text-2xl">{nextDue ? `Next card ${dueLabel(nextDue, now)}.` : 'See you tomorrow.'}</span>
              </h1>
            )}
            <p className="mt-4 text-muted">
              {totalDue > 0 ? (
                <>
                  About <span className="font-mono text-fg">{Math.max(1, Math.round((totalDue * 8) / 60))} min</span> across {list.filter((s) => s.due).length} {list.filter((s) => s.due).length === 1 ? 'stack' : 'stacks'}. Shuffled, as always.
                </>
              ) : (
                <>A small win. Go live your life.</>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {totalDue > 0 ? (
              <>
                <ButtonLink to="/app/review" size="lg" className="max-sm:flex-1">
                  Start review <ArrowRight className="size-5" />
                </ButtonLink>
                {totalDue > 10 && (
                  <ButtonLink to="/app/review?limit=10" size="lg" variant="highlight" className="max-sm:flex-1">
                    Quick 10
                  </ButtonLink>
                )}
              </>
            ) : (
              <ButtonLink to="/app/review?ahead=1&limit=10" size="lg" variant="secondary">
                Practice ahead
              </ButtonLink>
            )}
          </div>
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute -top-6 -right-10 hidden rotate-12 opacity-90 sm:block">
          <ReCard className="h-36" />
        </div>
      </section>

      {/* stats strip */}
      <section className="mt-4 grid grid-cols-3 gap-3" aria-label="Your numbers">
        <Stat label="streak" value={`${streak.current}`} unit={streak.current === 1 ? 'day' : 'days'} icon="streak" hint={streak.freezeAvailable ? 'freeze ready this week' : 'freeze used this week'} />
        <Stat label="cards" value={`${totalCards}`} unit={`in ${list.length} ${list.length === 1 ? 'stack' : 'stacks'}`} icon="card" />
        <Stat label="strength" value={`${stackStrength(list.flatMap((s) => s.cards), now)}`} unit="of 100" icon="strength" />
      </section>

      {/* stacks */}
      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-display text-2xl font-extrabold tracking-tight">Your stacks</h2>
          {list.length > 1 && (
            <Button variant="secondary" size="sm" onClick={() => setMixing(true)} icon={<BrandIcon name="mix" className="size-[18px]" />}>
              Mix
            </Button>
          )}
          <Button size="sm" onClick={() => setCreating(true)} icon={<Plus className="size-4" strokeWidth={2.6} />}>
            New stack
          </Button>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {list.map(({ stack, cards, due, strength }, i) => (
            <motion.li key={stack.id} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.42, ease: [0.22, 1, 0.36, 1] }}>
              <Link to={`/app/stacks/${stack.id}`} className="tap group flex items-center gap-4 rounded-[20px] bg-card p-4 pr-5 ring-2 ring-line ring-inset paper hover:ring-fg/25">
                <StrengthRing value={strength} size={52} stroke={6} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-lg font-bold">{stack.name}</p>
                  <p className="text-sm text-muted">
                    <span className="font-mono">{cards.length}</span> {cards.length === 1 ? 'card' : 'cards'} · strength <span className="font-mono">{strength}</span>
                  </p>
                </div>
                {due > 0 ? (
                  <span className="rounded-full bg-nailed px-2.5 py-1 font-mono text-xs font-medium text-ink">{due} due</span>
                ) : (
                  <span className="font-mono text-xs text-muted">{cards.length ? 'caught up' : 'empty'}</span>
                )}
              </Link>
            </motion.li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-bold text-accent-text">
          <Link to="/app/import" className="inline-flex items-center gap-1.5 hover:underline">
            <Upload className="size-4" /> Import cards
          </Link>
          <Link to="/app/wrapped" className="inline-flex items-center gap-1.5 hover:underline">
            <Sparkles className="size-4" /> Your {new Date().getFullYear()} Wrapped
          </Link>
        </div>
      </section>

      <NewStackDialog open={creating} onClose={() => setCreating(false)} />
      <MixDialog open={mixing} onClose={() => setMixing(false)} stacks={list.map((s) => ({ id: s.stack.id, name: s.stack.name, due: s.due }))} />
    </div>
  )
}

function Stat({ label, value, unit, icon, hint }: { label: string; value: string; unit: string; icon: 'streak' | 'card' | 'strength'; hint?: string }) {
  return (
    <div className="rounded-[20px] bg-card p-4 ring-2 ring-line ring-inset" title={hint}>
      <div className="flex items-center gap-2 text-muted">
        <BrandIcon name={icon} className="size-[18px]" />
        <span className="font-mono text-[11px] font-medium">{label}</span>
      </div>
      <p className="mt-2 font-mono text-2xl font-medium tracking-tight sm:text-3xl">{value}</p>
      <p className="truncate text-xs text-muted">{unit}</p>
    </div>
  )
}

function MixDialog({ open, onClose, stacks }: { open: boolean; onClose: () => void; stacks: { id: string; name: string; due: number }[] }) {
  const navigate = useNavigate()
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const toggle = (id: string) => setPicked((p) => (p.has(id) ? new Set([...p].filter((x) => x !== id)) : new Set([...p, id])))
  const due = stacks.filter((s) => picked.has(s.id)).reduce((n, s) => n + s.due, 0)
  return (
    <Dialog open={open} onClose={onClose} title="Mix stacks">
      <p className="-mt-2 mb-4 text-muted">Mixing topics helps more than one at a time. Pick two or more.</p>
      <ul className="grid gap-2">
        {stacks.map((s) => (
          <li key={s.id}>
            <label className={`tap flex cursor-pointer items-center gap-3 rounded-[14px] p-3 ring-2 ring-inset ${picked.has(s.id) ? 'bg-surface ring-ballpoint' : 'ring-line'}`}>
              <input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s.id)} className="size-5 accent-[#2340D9]" />
              <span className="flex-1 font-bold">{s.name}</span>
              <span className="font-mono text-xs text-muted">{s.due} due</span>
            </label>
          </li>
        ))}
      </ul>
      <Button
        className="mt-5 w-full"
        size="lg"
        disabled={picked.size < 2}
        onClick={() => navigate(`/app/review?stacks=${[...picked].join(',')}${due === 0 ? '&ahead=1&limit=10' : ''}`)}
      >
        {picked.size < 2 ? 'Pick at least two' : due > 0 ? `Mix ${due} due cards` : 'Practice ahead'}
      </Button>
    </Dialog>
  )
}

function Onboarding({ onCreate, onSamples }: { onCreate: () => void; onSamples: () => void }) {
  const reduce = useReducedMotion()
  return (
    <section className="ruled relative overflow-hidden rounded-[28px] bg-card px-6 py-12 ring-2 ring-line ring-inset [--margin-x:22px] sm:px-14 sm:py-16 sm:[--margin-x:40px]">
      <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="relative max-w-xl pl-4">
        <p className="font-mono text-xs font-medium text-muted">welcome to remember</p>
        <h1 className="mt-3 font-display text-[clamp(2.2rem,7vw,3.6rem)] leading-[0.98] font-extrabold tracking-[-0.03em]">
          Make your first <span className="hl">stack</span>.
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-muted">A stack is a topic. Add a few question and answer cards and remember brings each one back right before you'd forget it.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button size="lg" onClick={onCreate} icon={<Plus className="size-5" strokeWidth={2.6} />}>
            New stack
          </Button>
          <Button size="lg" variant="secondary" onClick={onSamples}>
            Try two sample stacks
          </Button>
        </div>
        <Link to="/app/import" className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-accent-text hover:underline">
          <Upload className="size-4" /> Or import a list, a CSV or a backup
        </Link>
      </motion.div>
    </section>
  )
}
