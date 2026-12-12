import { motion, useMotionValue, useReducedMotion, useTransform, type PanInfo, type Variants } from 'motion/react'
import type { Choice } from '../lib/types'

export type FileDir = 'left' | 'right' | 'down' | 'none'
export const dirFor = (c: Choice): FileDir => (c === 'retire' ? 'down' : c === 'nailed' || c === 'almost' ? 'right' : 'left')

const FLIP = { duration: 0.6, ease: [0.34, 1.56, 0.64, 1] as const }

/** framer variants for a card being dealt in and filed away in the direction of the choice */
export const cardMotion: Variants = {
  initial: (reduce: boolean) => (reduce ? { opacity: 0 } : { opacity: 0, y: 26, scale: 0.95, rotate: -1.5 }),
  animate: { opacity: 1, y: 0, x: 0, scale: 1, rotate: 0, transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const } },
  exit: ({ dir, reduce }: { dir: FileDir; reduce: boolean }) =>
    reduce || dir === 'none'
      ? { opacity: 0, transition: { duration: 0.12 } }
      : {
          x: dir === 'right' ? '115%' : dir === 'left' ? '-115%' : 0,
          y: dir === 'down' ? '90%' : -10,
          rotate: dir === 'right' ? 14 : dir === 'left' ? -14 : 4,
          opacity: 0,
          transition: { duration: 0.32, ease: [0.5, 0, 0.75, 0] as const },
        },
}

interface Props {
  meta: string
  question: string
  answer: string
  flipped: boolean
  onFlip: () => void
  /** swipe right for nailed it, left for forgot (only once flipped) */
  onSwipe?: (c: Choice) => void
  hint?: string
  className?: string
}

export function Flashcard({ meta, question, answer, flipped, onFlip, onSwipe, hint = 'Say it in your head, then tap to flip', className = '' }: Props) {
  const reduce = useReducedMotion() ?? false
  const x = useMotionValue(0)
  const tilt = useTransform(x, [-200, 0, 200], [-10, 0, 10])
  const goodOpacity = useTransform(x, [30, 120], [0, 1])
  const missOpacity = useTransform(x, [-120, -30], [1, 0])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (!onSwipe) return
    if (info.offset.x > 110 || info.velocity.x > 600) onSwipe('nailed')
    else if (info.offset.x < -110 || info.velocity.x < -600) onSwipe('forgot')
  }

  const face = 'absolute inset-0 overflow-hidden rounded-[22px] bg-card card-edge [backface-visibility:hidden] [-webkit-backface-visibility:hidden]'

  return (
    <motion.div
      className={`relative w-full select-none ${className}`}
      style={{ x, rotate: tilt, touchAction: flipped && onSwipe ? 'pan-y' : 'manipulation' }}
      drag={flipped && onSwipe ? 'x' : false}
      dragSnapToOrigin
      dragElastic={0.6}
      onDragEnd={onDragEnd}
    >
      {/* the stack behind: a ballpoint card peeking out, tilted like the logo */}
      <div aria-hidden="true" className="absolute inset-0 translate-x-1.5 -translate-y-1.5 rotate-[2.2deg] rounded-[22px] bg-ballpoint shadow-[0_4px_0_var(--rm-edge)]" />
      <div className="relative aspect-[1.55/1] w-full [perspective:1400px] max-sm:aspect-[1/1.08]">
        <button
          type="button"
          onClick={onFlip}
          aria-label={flipped ? `Answer: ${answer}. Tap to see the question again.` : `Question: ${question}. Press space to flip.`}
          className="absolute inset-0 rounded-[22px] text-left outline-offset-4"
        >
          <motion.div
            className="relative size-full [transform-style:preserve-3d]"
            animate={reduce ? {} : { rotateY: flipped ? 180 : 0 }}
            transition={FLIP}
            initial={false}
          >
            {/* front: the question */}
            <div className={face}>
              <CardPaper meta={meta} />
              <div className="relative flex h-full flex-col pt-14 pr-6 pb-5 pl-[52px] sm:pl-[68px]">
                <p className="my-auto font-display text-[clamp(1.35rem,3.6vw,1.9rem)] leading-[1.2] font-bold text-balance">{question}</p>
                {reduce && flipped && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-auto rounded-xl bg-nailed/40 px-3 py-2 font-display text-xl font-bold text-fg">
                    {answer}
                  </motion.p>
                )}
                <p className="text-[13px] font-semibold text-muted">{reduce && flipped ? 'Now pick when it comes back' : hint}</p>
              </div>
            </div>
            {/* back: the answer */}
            {!reduce && (
              <div className={face} style={{ transform: 'rotateY(180deg)' }}>
                <CardPaper meta={meta} back />
                <div className="relative flex h-full flex-col pt-14 pr-6 pb-5 pl-[52px] sm:pl-[68px]">
                  <p className="line-clamp-2 text-sm font-semibold text-muted">{question}</p>
                  <p className="my-auto font-display text-[clamp(1.35rem,3.6vw,1.9rem)] leading-[1.2] font-bold text-balance">{answer}</p>
                  <p className="text-[13px] font-semibold text-muted">{onSwipe ? 'Pick one below, or swipe: right nailed it, left forgot' : 'Now pick when it comes back'}</p>
                </div>
              </div>
            )}
          </motion.div>
        </button>
        {onSwipe && flipped && !reduce && (
          <>
            <motion.span style={{ opacity: goodOpacity }} className="pointer-events-none absolute top-5 right-5 rotate-6 rounded-lg bg-nailed px-3 py-1 font-display font-extrabold text-ink ring-2 ring-ink">
              nailed it
            </motion.span>
            <motion.span style={{ opacity: missOpacity }} className="pointer-events-none absolute top-5 left-14 -rotate-6 rounded-lg bg-forgot px-3 py-1 font-display font-extrabold text-ink ring-2 ring-ink">
              forgot
            </motion.span>
          </>
        )}
      </div>
    </motion.div>
  )
}

function CardPaper({ meta, back }: { meta: string; back?: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute inset-x-0 top-[38px] h-[2px] bg-almost/70" />
      <div className="absolute inset-0 [background:repeating-linear-gradient(to_bottom,transparent_0,transparent_35px,var(--rm-rule)_35px,var(--rm-rule)_36px)] [background-position:0_38px]" />
      <div className="absolute inset-y-0 left-9 w-[2px] bg-forgot/70 sm:left-12" />
      <p className="absolute top-3 left-[52px] font-mono text-[11px] font-medium tracking-tight text-muted sm:left-[68px]">
        {meta}
        {back ? ' · answer' : ''}
      </p>
    </div>
  )
}
