import { motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router'
import { Plus, Upload } from 'lucide-react'
import { Button } from './Button'
import { DemoDeck } from './DemoDeck'
import { Reveal } from './Reveal'
import { BrandIcon, type BrandIconName } from './BrandIcon'
import { useSplashDone } from '../lib/hooks'

const CHOICES = [
  { label: 'forgot', time: '1 min', cls: 'bg-forgot text-white', body: "Didn't know it. Back this session." },
  { label: 'shaky', time: '6 min', cls: 'bg-shaky text-ink', body: 'Half knew it. One more go soon.' },
  { label: 'almost', time: '10 min', cls: 'bg-almost text-ink', body: 'Knew it, slowly. A short gap.' },
  { label: 'nailed it', time: '5d, growing', cls: 'bg-nailed text-ink', body: 'Instant. The gap grows each time.' },
  { label: 'retire', time: 'never', cls: 'bg-retire text-ink ring-1 ring-ink/25 ring-inset', body: 'Done with it. Bring it back anytime.' },
]

const PERKS: { icon: BrandIconName; text: string }[] = [
  { icon: 'streak', text: 'Daily streak, one free freeze a week' },
  { icon: 'share', text: 'Share a stack with a link' },
  { icon: 'import', text: 'Paste a list, CSV or backup' },
  { icon: 'export', text: 'Export everything, anytime' },
]

/** what someone with no stacks sees at `/`: the pitch, a live demo, and the way in, all in the app */
export function Welcome({ onCreate, onSamples }: { onCreate: () => void; onSamples: () => void }) {
  const ready = useSplashDone()
  const reduce = useReducedMotion()
  const enter = (delay: number) => ({
    initial: reduce ? { opacity: 0 } : { opacity: 0, y: 22 },
    animate: ready ? { opacity: 1, y: 0 } : undefined,
    transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] as const },
  })

  return (
    <div className="space-y-16 sm:space-y-24">
      <section className="grid items-center gap-10 pt-2 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pt-8">
        <div>
          <motion.p {...enter(0.05)} className="mb-5 inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 font-mono text-xs font-medium text-muted">
            <span className="size-2 rounded-full bg-forgot" aria-hidden="true" /> spaced repetition, minus the spreadsheet vibes
          </motion.p>
          <motion.h1 {...enter(0.12)} className="font-display text-[clamp(2.7rem,7.6vw,4.8rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-balance">
            See it again, right before you{' '}
            <span className={`hl ${ready ? 'hl-anim' : 'bg-none'}`} style={{ ['--hl-delay' as string]: '650ms' }}>
              forget
            </span>
            .
          </motion.h1>
          <motion.p {...enter(0.22)} className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            Make a stack, write question and answer cards, recall each answer, then pick when the card comes back. You write the cards. remember keeps the schedule.
          </motion.p>
          <motion.div {...enter(0.3)} className="mt-8 flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={onCreate} icon={<Plus className="size-5" strokeWidth={2.6} />}>
              New stack
            </Button>
            <Button size="lg" variant="secondary" onClick={onSamples}>
              Try two sample stacks
            </Button>
          </motion.div>
          <motion.div {...enter(0.38)} className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <Link to="/import" className="inline-flex items-center gap-1.5 font-bold text-accent-text hover:underline">
              <Upload className="size-4" /> Import a list, CSV or backup
            </Link>
            <span className="text-muted">Free. No account needed. Cards stay in your browser.</span>
          </motion.div>
        </div>
        <motion.div {...enter(0.3)} className="mx-auto w-full max-w-[520px]">
          <DemoDeck onStart={onCreate} />
        </motion.div>
      </section>

      <section aria-labelledby="choices-h">
        <Reveal>
          <p className="font-mono text-xs font-medium text-muted">after every flip</p>
          <h2 id="choices-h" className="mt-2 max-w-2xl font-display text-[clamp(1.8rem,4.4vw,2.6rem)] leading-[1.05] font-extrabold tracking-tight">
            Five honest choices. The schedule follows.
          </h2>
        </Reveal>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {CHOICES.map((c, i) => (
            <Reveal key={c.label} delay={i * 0.06}>
              <li className="h-full rounded-[18px] bg-card p-5 card-edge">
                <span className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ${c.cls}`}>{c.label}</span>
                <p className="mt-3 font-mono text-xs font-medium text-muted">{c.time}</p>
                <p className="mt-1.5 text-[15px] leading-snug">{c.body}</p>
              </li>
            </Reveal>
          ))}
        </ul>
      </section>

      <section aria-label="Also in remember" className="grid gap-4 border-t border-line pt-10 sm:grid-cols-2 lg:grid-cols-4">
        {PERKS.map((p) => (
          <p key={p.text} className="flex items-center gap-3 text-[15px] font-semibold">
            <BrandIcon name={p.icon} className="size-7 shrink-0 text-accent-text" /> {p.text}
          </p>
        ))}
        <p className="text-sm text-muted sm:col-span-2 lg:col-span-4">
          No AI, no ads, no account needed.{' '}
          <Link to="/privacy" className="font-bold text-accent-text hover:underline">
            How your data is handled
          </Link>
        </p>
      </section>
    </div>
  )
}
