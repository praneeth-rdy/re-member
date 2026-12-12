import { motion, useReducedMotion } from 'motion/react'
import { CHOICE_META, gapLabel } from '../lib/scheduler'
import { CHOICES, type Card, type Choice } from '../lib/types'

/** the five honest options; word and time always shown, text on the review colours is ink */
export function ChoiceBar({ card, onChoose, disabled }: { card: Pick<Card, 'intervalDays'>; onChoose: (c: Choice) => void; disabled?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <div className="grid grid-cols-5 gap-2 sm:gap-3" role="group" aria-label="When should this card come back?">
      {CHOICES.map((c, i) => {
        const meta = CHOICE_META[c]
        return (
          <motion.button
            key={c}
            type="button"
            disabled={disabled}
            onClick={() => onChoose(c)}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduce ? 0 : 0.05 * i, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            title={`${meta.hint} (key ${meta.key})`}
            aria-keyshortcuts={meta.key}
            className={`tap group relative flex min-h-[60px] flex-col items-center justify-center rounded-[14px] px-1 text-ink shadow-[0_3px_0_var(--rm-edge)] ring-2 ring-inset ring-ink hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_1px_0_var(--rm-edge)] disabled:opacity-50 dark:ring-black/60 ${meta.color}`}
          >
            <span className="text-[13px] leading-tight font-bold sm:text-[15px]">{meta.label}</span>
            <span className="font-mono text-[10px] font-medium opacity-80 sm:text-[11px]">{gapLabel(card, c)}</span>
            <kbd className="absolute top-1 right-1.5 hidden font-mono text-[9px] opacity-50 sm:block">{meta.key}</kbd>
          </motion.button>
        )
      })}
    </div>
  )
}
