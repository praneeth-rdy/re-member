import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { RotateCcw } from 'lucide-react'
import { Flashcard, cardMotion, dirFor, type FileDir } from './Flashcard'
import { ChoiceBar } from './ChoiceBar'
import { Button } from './Button'
import { gapFor } from '../lib/scheduler'
import { longGap } from '../lib/time'
import type { Choice } from '../lib/types'

const DEMO: [string, string][] = [
  ['What is the powerhouse of the cell?', 'The mitochondria'],
  ['"to remember" in Spanish?', 'recordar'],
  ['Why does recalling beat rereading?', 'Pulling an answer from memory strengthens it more than seeing it again'],
  ['What does "nailed it" do to the gap?', 'Multiplies it by about 2.5: 5d, 12d, 30d, 75d'],
]

const say = (c: Choice) =>
  c === 'forgot' ? "Back in 1 min. That's how it sticks." : c === 'nailed' ? 'Locked in. See you in 5 days.' : c === 'retire' ? 'Retired. It leaves the queue.' : `Back in ${longGap(gapFor({ intervalDays: 0 }, c))}.`

/** the landing page's working flashcard: flip, then choose */
/** a live, self-contained review of four sample cards; `onStart` is the way out into a real stack */
export function DemoDeck({ onStart }: { onStart: () => void }) {
  const reduce = useReducedMotion() ?? false
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [dir, setDir] = useState<FileDir>('none')
  const [note, setNote] = useState('')
  const done = i >= DEMO.length

  const choose = useCallback(
    (c: Choice) => {
      if (!flipped) return
      setDir(dirFor(c))
      setNote(say(c))
      setFlipped(false)
      setI((n) => n + 1)
    },
    [flipped],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (done || t.closest?.('input,textarea,select,[contenteditable]')) return
      // only while the demo is on screen, so space still scrolls the rest of the page
      const box = document.querySelector('[data-demo]')?.getBoundingClientRect()
      if (!box || box.bottom < 80 || box.top > innerHeight - 80) return
      if (e.key === ' ' && !flipped) {
        e.preventDefault()
        setFlipped(true)
      }
      const n = Number(e.key)
      if (flipped && n >= 1 && n <= 5) choose((['forgot', 'shaky', 'almost', 'nailed', 'retire'] as Choice[])[n - 1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [flipped, choose, done])

  return (
    <div data-demo className="relative">
      <div className="relative">
        <AnimatePresence initial={false} custom={{ dir, reduce }}>
          {!done ? (
            <motion.div key={i} custom={reduce} variants={cardMotion} initial="initial" animate="animate" exit="exit" className="relative z-10">
              <Flashcard meta={`Sample stack · card ${i + 1} of ${DEMO.length}`} question={DEMO[i][0]} answer={DEMO[i][1]} flipped={flipped} onFlip={() => setFlipped((f) => !f)} onSwipe={choose} />
            </motion.div>
          ) : (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: [0.34, 1.56, 0.64, 1] }} className="relative">
              <div className="grid aspect-[1.55/1] place-items-center rounded-[22px] bg-card p-8 text-center card-edge max-sm:aspect-[1/1.08]">
                <div>
                  <p className="font-display text-3xl font-extrabold tracking-tight">That's the whole loop.</p>
                  <p className="mx-auto mt-2 max-w-xs text-muted">Recall, flip, choose. remember keeps the schedule.</p>
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <Button onClick={onStart}>Make your first stack</Button>
                    <button
                      className="tap inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold text-muted hover:bg-fg/6"
                      onClick={() => {
                        setDir('none')
                        setNote('')
                        setI(0)
                      }}
                    >
                      <RotateCcw className="size-4" /> Again
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="mt-5 min-h-[92px]">
        {!done && (
          <div className={`transition-opacity duration-300 ${flipped ? 'opacity-100' : 'pointer-events-none opacity-40'}`} aria-hidden={!flipped}>
            <ChoiceBar card={{ intervalDays: 0 }} onChoose={choose} disabled={!flipped} />
          </div>
        )}
        <p className="mt-3 h-5 text-center text-sm font-semibold text-muted" aria-live="polite">
          {note || (flipped ? 'Be honest. "forgot" is a normal choice.' : 'Try it: tap the card to flip, then choose.')}
        </p>
      </div>
    </div>
  )
}
