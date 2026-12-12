import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { toast } from 'sonner'
import { X } from 'lucide-react'
import { useStore, type ReviewUndo } from '../lib/store'
import { useDocumentTitle, useStreak } from '../lib/hooks'
import { CHOICE_META, gapFor, isDue, shuffle } from '../lib/scheduler'
import { stackStrength } from '../lib/strength'
import { longGap } from '../lib/time'
import { haptic } from '../lib/haptics'
import { CHOICES, type Choice } from '../lib/types'
import { Flashcard, cardMotion, dirFor, type FileDir } from '../components/Flashcard'
import { ChoiceBar } from '../components/ChoiceBar'
import { Button, ButtonLink } from '../components/Button'
import { StrengthRing } from '../components/StrengthRing'
import { BrandIcon } from '../components/BrandIcon'

const REQUEUE_AFTER = 3 // a forgotten card comes back after a few others, in this session

const feedback = (c: Choice, intervalDays: number) => {
  const gap = gapFor({ intervalDays }, c)
  if (c === 'forgot') return "Back in 1 min. That's how it sticks."
  if (c === 'nailed') return `Locked in. See you in ${longGap(gap)}.`
  if (c === 'retire') return 'Retired. You can bring it back from the stack.'
  return `Back in ${longGap(gap)}.`
}

interface Step {
  queueIndex: number
  undo: ReviewUndo
  requeued: boolean
  choice: Choice
}

export function Review() {
  // a new location (e.g. "Keep going") starts a fresh session without reloading the page
  const { key } = useLocation()
  return <Session key={key} />
}

function Session() {
  useDocumentTitle('Review')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const reduce = useReducedMotion() ?? false
  const stacks = useStore((s) => s.stacks)
  const cards = useStore((s) => s.cards)
  const review = useStore((s) => s.review)
  const undoReview = useStore((s) => s.undoReview)

  // the session's queue is fixed when it starts: due cards from the chosen stacks, shuffled
  const [queue, setQueue] = useState<string[]>(() => {
    const ids = params.get('stacks')?.split(',').filter(Boolean)
    const limit = Number(params.get('limit')) || Infinity
    const ahead = params.get('ahead') === '1'
    const now = Date.now()
    const pool = Object.values(useStore.getState().cards).filter((c) => (!ids || ids.includes(c.stackId)) && !c.retired)
    let picked = pool.filter((c) => isDue(c, now))
    if (picked.length === 0 && ahead) picked = [...pool].sort((a, b) => a.due - b.due).slice(0, Math.min(limit, 20))
    return shuffle(picked)
      .slice(0, limit)
      .map((c) => c.id)
  })
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [dir, setDir] = useState<FileDir>('none')
  const [history, setHistory] = useState<Step[]>([])
  const [announce, setAnnounce] = useState('')
  const sessionStacks = useMemo(() => [...new Set(queue.map((id) => cards[id]?.stackId).filter(Boolean))], [queue, cards])

  const cardId = queue[index]
  const card = cardId ? cards[cardId] : undefined
  const done = index >= queue.length

  const choose = useCallback(
    (c: Choice) => {
      if (!card || !flipped) return
      const undo = review(card.id, c)
      if (!undo) return
      haptic(c === 'nailed' ? [12, 40, 18] : 10)
      const requeued = c === 'forgot'
      if (requeued) setQueue((q) => [...q.slice(0, index + 1 + REQUEUE_AFTER), card.id, ...q.slice(index + 1 + REQUEUE_AFTER)])
      setHistory((h) => [...h, { queueIndex: index, undo, requeued, choice: c }])
      setDir(dirFor(c))
      setFlipped(false)
      setIndex((i) => i + 1)
      const msg = feedback(c, card.intervalDays)
      setAnnounce(msg)
      toast(msg, { id: 'review', duration: 2600, action: { label: 'undo', onClick: () => undoRef.current() } })
    },
    [card, flipped, index, review],
  )

  const undo = useCallback(() => {
    const last = history[history.length - 1]
    if (!last) return
    undoReview(last.undo)
    if (last.requeued) {
      setQueue((q) => {
        const at = q.indexOf(last.undo.card.id, last.queueIndex + 1)
        return at === -1 ? q : [...q.slice(0, at), ...q.slice(at + 1)]
      })
    }
    setHistory((h) => h.slice(0, -1))
    setDir('none')
    setIndex(last.queueIndex)
    setFlipped(true)
    toast.dismiss('review')
    setAnnounce('Undone.')
  }, [history, undoReview])
  const undoRef = useRef(undo)
  undoRef.current = undo

  // keys: space flips, 1 to 5 choose, z or cmd+z undoes, esc leaves
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('input,textarea,select')) return
      if (e.key === ' ') {
        if (done) return
        e.preventDefault()
        if (!flipped) {
          setFlipped(true)
          if (card) setAnnounce(`Answer: ${card.answer}`)
        }
      } else if (/^[1-5]$/.test(e.key) && flipped) {
        choose(CHOICES[Number(e.key) - 1])
      } else if (e.key === 'z') {
        undo()
      } else if (e.key === 'Escape') {
        navigate('/app')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [flipped, card, choose, undo, done, navigate])

  const title = sessionStacks.length === 1 ? (stacks[sessionStacks[0]!]?.name ?? 'Review') : sessionStacks.length > 1 ? 'Mix' : 'Review'
  const progress = queue.length ? Math.min(1, index / queue.length) : 0

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="mx-auto flex w-full max-w-3xl items-center gap-4 px-4 pt-4 sm:px-6 sm:pt-6">
        <Link to="/app" className="tap grid size-11 place-items-center rounded-full ring-2 ring-line ring-inset hover:ring-fg/30" aria-label="End session">
          <X className="size-5" />
        </Link>
        <div className="flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate font-display font-bold">{title}</p>
            <p className="font-mono text-xs text-muted">
              {Math.min(index + (done ? 0 : 1), queue.length)} of {queue.length}
            </p>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={index} aria-label="Session progress">
            <motion.div className="h-full rounded-full bg-ballpoint" initial={false} animate={{ width: `${progress * 100}%` }} transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }} />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col sm:justify-center px-4 pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-12">
        <p className="sr-only" aria-live="assertive">
          {announce}
        </p>
        {queue.length === 0 ? (
          <Empty />
        ) : done ? (
          <Done history={history} stackIds={sessionStacks} onUndo={history.length ? undo : undefined} />
        ) : (
          <>
            <div className="relative mx-auto w-full max-w-[600px]">
              <AnimatePresence initial={false} custom={{ dir, reduce }}>
                {card && (
                  <motion.div key={`${card.id}-${index}`} custom={reduce} variants={cardMotion} initial="initial" animate="animate" exit="exit" className="relative z-10 [&:not(:last-child)]:pointer-events-none [&:not(:last-child)]:absolute [&:not(:last-child)]:inset-x-0 [&:not(:last-child)]:top-0">
                    <Flashcard
                      meta={`${stacks[card.stackId]?.name ?? ''} · card ${index + 1} of ${queue.length}`}
                      question={card.question}
                      answer={card.answer}
                      flipped={flipped}
                      onFlip={() => {
                        setFlipped((f) => !f)
                        if (!flipped) setAnnounce(`Answer: ${card.answer}`)
                      }}
                      onSwipe={choose}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="mx-auto mt-auto w-full max-w-[600px] pt-8 sm:mt-0 sm:pb-16">
              <AnimatePresence mode="wait" initial={false}>
                {flipped && card ? (
                  <motion.div key="choices" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
                    <ChoiceBar card={card} onChoose={choose} />
                  </motion.div>
                ) : (
                  <motion.div key="flip" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
                    <Button data-card size="lg" variant="ink" className="h-[60px] w-full text-base" onClick={() => setFlipped(true)} icon={<BrandIcon name="flip" className="size-5" />}>
                      Flip <kbd className="ml-1 hidden rounded bg-bg/15 px-1.5 py-0.5 font-mono text-[11px] sm:inline">space</kbd>
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
              <p className="mt-3 text-center text-xs text-muted">
                {flipped ? (
                  <>
                    Keys <span className="font-mono">1</span>–<span className="font-mono">5</span> choose · <span className="font-mono">z</span> undo
                  </>
                ) : (
                  'Recall it first. The flip only checks you.'
                )}
              </p>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function Empty() {
  return (
    <div className="m-auto max-w-sm text-center">
      <BrandIcon name="nailed-it" className="mx-auto size-14" />
      <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight">All caught up.</h1>
      <p className="mt-2 text-muted">Nothing is due here right now. See you tomorrow.</p>
      <ButtonLink to="/app" size="lg" className="mt-8">
        Back home
      </ButtonLink>
    </div>
  )
}

function Done({ history, stackIds, onUndo }: { history: Step[]; stackIds: string[]; onUndo?: () => void }) {
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const location = useLocation()
  const cards = useStore((s) => s.cards)
  const streak = useStreak()
  const strength = stackStrength(
    Object.values(cards).filter((c) => stackIds.includes(c.stackId)),
    Date.now(),
  )
  const counts = CHOICES.map((c) => ({ c, n: history.filter((h) => h.choice === c).length }))
  const nailed = counts.find((x) => x.c === 'nailed')!.n
  const anyDueLeft = Object.values(cards).some((c) => stackIds.includes(c.stackId) && isDue(c))

  return (
    <motion.div initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.34, 1.56, 0.64, 1] }} className="m-auto w-full max-w-md text-center">
      <p className="font-mono text-xs font-medium text-muted">session done</p>
      <h1 className="mt-2 font-display text-[clamp(2.2rem,8vw,3.4rem)] leading-[1] font-extrabold tracking-[-0.03em]">
        {nailed === history.length && history.length > 2 ? (
          <>
            Clean <span className="hl">sweep</span>.
          </>
        ) : (
          <>
            That's how it <span className="hl">sticks</span>.
          </>
        )}
      </h1>

      <div className="mt-8 flex items-center justify-center gap-8">
        <div className="flex flex-col items-center gap-2">
          <StrengthRing value={strength} size={96} stroke={10} />
          <span className="font-mono text-[11px] text-muted">strength</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <motion.div
            initial={reduce ? false : { scale: 0.4, rotate: -20, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ delay: 0.35, duration: 0.7, ease: [0.34, 1.56, 0.64, 1] }}
            className="grid size-24 place-items-center rounded-full bg-nailed ring-2 ring-ink ring-inset"
          >
            <div className="text-center text-ink">
              <BrandIcon name="streak" className="mx-auto size-7" />
              <Counter to={streak.current} />
            </div>
          </motion.div>
          <span className="font-mono text-[11px] text-muted">{streak.current === 1 ? 'day streak' : 'days in a row'}</span>
        </div>
      </div>

      <ul className="mt-8 grid grid-cols-5 gap-2" aria-label="Your choices">
        {counts.map(({ c, n }) => (
          <li key={c} className={`rounded-[12px] py-2 text-ink ring-2 ring-ink ring-inset dark:ring-black/60 ${CHOICE_META[c].color}`}>
            <p className="font-mono text-lg font-medium">{n}</p>
            <p className="text-[11px] font-bold">{c === 'nailed' ? 'nailed it' : c}</p>
          </li>
        ))}
      </ul>
      {streak.current >= 2 && <p className="mt-6 text-muted">{streak.current} days in a row. Your brain is compounding.</p>}

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink to="/app" size="lg">
          Back home
        </ButtonLink>
        {anyDueLeft && (
          <Button size="lg" variant="secondary" onClick={() => navigate(location.pathname + location.search, { replace: true })}>
            Keep going
          </Button>
        )}
        {onUndo && (
          <Button size="lg" variant="ghost" onClick={onUndo}>
            Undo last
          </Button>
        )}
      </div>
    </motion.div>
  )
}

function Counter({ to }: { to: number }) {
  const reduce = useReducedMotion()
  const [n, setN] = useState(reduce ? to : Math.max(0, to - 1))
  useEffect(() => {
    if (reduce) return setN(to)
    const t = setTimeout(() => setN(to), 650)
    return () => clearTimeout(t)
  }, [to, reduce])
  return (
    <span className="relative block h-7 overflow-hidden font-mono text-xl leading-7 font-medium">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={n} className="block" initial={{ y: 24 }} animate={{ y: 0 }} exit={{ y: -24 }} transition={{ duration: 0.5, ease: [0.34, 1.56, 0.64, 1] }}>
          {n}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
