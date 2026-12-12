import { motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { Wordmark, ReCard } from '../components/Logo'
import { BrandIcon, type BrandIconName } from '../components/BrandIcon'
import { ButtonLink } from '../components/Button'
import { DemoDeck } from '../components/DemoDeck'
import { Reveal } from '../components/Reveal'
import { useDocumentTitle, useSplashDone } from '../lib/hooks'
import { useStore } from '../lib/store'

const STEPS = [
  { n: '1', title: 'Make a stack', body: 'A stack is a topic: "Bio 101", "Spanish verbs", "Driving test".', tilt: '-rotate-2' },
  { n: '2', title: 'Add cards', body: 'A question on the front, the answer on the back. One at a time, or paste a whole list.', tilt: 'rotate-1' },
  { n: '3', title: 'Recall, then flip', body: 'Cards come shuffled. Answer in your head first; the flip only checks you.', tilt: '-rotate-1' },
  { n: '4', title: 'Choose when it returns', body: 'Five honest options, from "forgot" to "retire". The schedule follows.', tilt: 'rotate-2' },
]

const CHOICES = [
  { label: 'forgot', time: '1 min', cls: 'bg-forgot', body: "Didn't know it. It comes back this session." },
  { label: 'shaky', time: '6 min', cls: 'bg-shaky', body: 'Half knew it. One more go soon.' },
  { label: 'almost', time: '10 min', cls: 'bg-almost', body: 'Knew it, slowly. A short gap, then again.' },
  { label: 'nailed it', time: '5d, growing', cls: 'bg-nailed', body: 'Knew it instantly. The gap grows each time.' },
  { label: 'retire', time: 'never', cls: 'bg-retire', body: 'Done with it. You can bring it back.' },
]

const FEATURES: { icon: BrandIconName; title: string; body: string }[] = [
  { icon: 'due', title: 'Due today', body: 'One clear number, one button. Nothing due means a clear screen.' },
  { icon: 'mix', title: 'Shuffle and mix', body: 'Cards always come shuffled. Mix several stacks in one session.' },
  { icon: 'card', title: 'Quick 10', body: 'A ten-card session for the bus, the queue, the ad break.' },
  { icon: 'streak', title: 'Streaks with a freeze', body: 'Review once a day to keep it. One free freeze a week, because life happens.' },
  { icon: 'strength', title: 'Memory strength', body: 'Every card and stack gets a 0 to 100 score. A ring shows it at a glance.' },
  { icon: 'share', title: 'Share a stack', body: 'Send a link; a friend copies it into their own remember. Their progress stays theirs.' },
  { icon: 'import', title: 'Import anything', body: 'Paste "question :: answer", CSV, or a backup. It previews first and skips duplicates.' },
  { icon: 'export', title: 'Yours to keep', body: 'Export CSV or a full JSON backup any time. Open formats, no lock-in.' },
]

const STICKERS = ['no AI', 'no account', 'free', '5 plain choices', 'works on your phone', 'export anytime', 'recall before reveal', 'no ads between cards']

export function Landing() {
  useDocumentTitle('')
  const ready = useSplashDone()
  const reduce = useReducedMotion()
  const hasStacks = useStore((s) => Object.keys(s.stacks).length > 0)
  const enter = (delay: number) => ({
    initial: reduce ? { opacity: 0 } : { opacity: 0, y: 22 },
    animate: ready ? { opacity: 1, y: 0 } : undefined,
    transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] as const },
  })

  return (
    <div className="overflow-x-clip">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-transparent bg-bg/80 backdrop-blur-md">
        <motion.div {...enter(0)} className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5 sm:px-8">
          <Link to="/" aria-label="remember" className="tap rounded-lg">
            <Wordmark className="h-7" />
          </Link>
          <nav className="ml-auto hidden items-center gap-1 text-sm font-bold text-muted md:flex" aria-label="Sections">
            <a href="#how" className="rounded-full px-3 py-2 hover:text-fg">How it works</a>
            <a href="#choices" className="rounded-full px-3 py-2 hover:text-fg">The five choices</a>
            <a href="#features" className="rounded-full px-3 py-2 hover:text-fg">Features</a>
            <Link to="/privacy" className="rounded-full px-3 py-2 hover:text-fg">Privacy</Link>
          </nav>
          <ButtonLink to="/app" size="sm" className="ml-auto md:ml-2">
            {hasStacks ? 'Open my stacks' : 'Open the app'}
          </ButtonLink>
        </motion.div>
      </header>

      <main id="main">
        {/* hero: the page is an index card */}
        <section className="ruled relative [--margin-x:20px] sm:[--margin-x:44px]">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-16 sm:px-8 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pt-20 lg:pb-24">
            <div className="pl-3 sm:pl-6">
              <motion.p {...enter(0.05)} className="mb-5 inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 font-mono text-xs font-medium text-muted">
                <span className="size-2 rounded-full bg-forgot" aria-hidden="true" /> spaced repetition, minus the spreadsheet vibes
              </motion.p>
              <motion.h1 {...enter(0.12)} className="font-display text-[clamp(2.9rem,8.4vw,5.4rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-balance">
                See it again, right before you{' '}
                <span className={`hl ${ready ? 'hl-anim' : 'bg-none'}`} style={{ ['--hl-delay' as string]: '650ms' }}>
                  forget
                </span>
                .
              </motion.h1>
              <motion.p {...enter(0.22)} className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
                remember is a flashcard app for people who actually want things to stick. Make stacks, recall each answer, then pick when the card comes back. You write the cards. remember keeps the schedule.
              </motion.p>
              <motion.div {...enter(0.3)} className="mt-8 flex flex-wrap items-center gap-3">
                <ButtonLink to="/app" size="lg" icon={null}>
                  Start a stack <ArrowRight className="size-5" />
                </ButtonLink>
                <a href="#how" className="tap inline-flex h-14 items-center rounded-full px-6 font-bold ring-2 ring-fg/15 ring-inset hover:ring-fg/35">
                  How it works
                </a>
              </motion.div>
              <motion.p {...enter(0.38)} className="mt-6 text-sm text-muted">
                Free. No account. Your cards stay in your browser.
              </motion.p>
            </div>
            <motion.div {...enter(0.3)} className="mx-auto w-full max-w-[520px] pr-2">
              <DemoDeck />
            </motion.div>
          </div>
        </section>

        {/* sticker strip */}
        <section aria-label="In short" className="border-y-2 border-ink bg-nailed py-4 text-ink dark:border-black">
          <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
            <div className="flex shrink-0 animate-[marquee_38s_linear_infinite] gap-4 pr-4 motion-reduce:animate-none">
              {[...STICKERS, ...STICKERS].map((s, i) => (
                <span key={i} className={`inline-flex shrink-0 items-center gap-3 font-display text-xl font-extrabold tracking-tight whitespace-nowrap ${i % 2 ? 'rotate-1' : '-rotate-1'}`} aria-hidden={i >= STICKERS.length}>
                  {s} <span className="text-ballpoint">✦</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* how it works */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:px-8 sm:py-28">
          <Reveal>
            <p className="font-mono text-xs font-medium text-muted">how it works</p>
            <h2 className="mt-2 max-w-2xl font-display text-[clamp(2rem,5vw,3rem)] leading-[1.05] font-extrabold tracking-tight">A stack and three cards in a minute.</h2>
          </Reveal>
          <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.08} className={`${s.tilt} transition-transform duration-300 hover:rotate-0`}>
                <li className="relative h-full overflow-hidden rounded-[22px] bg-card p-6 pl-12 card-edge">
                  <span aria-hidden="true" className="absolute inset-y-0 left-7 w-[2px] bg-forgot/70" />
                  <span className="font-mono text-sm font-medium text-accent-text">0{s.n}</span>
                  <h3 className="mt-3 font-display text-xl font-bold">{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.body}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </section>

        {/* the five choices */}
        <section id="choices" className="scroll-mt-20 bg-surface py-20 sm:py-28">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
            <Reveal>
              <p className="font-mono text-xs font-medium text-muted">the five choices</p>
              <h2 className="mt-2 font-display text-[clamp(2rem,5vw,3rem)] leading-[1.05] font-extrabold tracking-tight">Five plain choices, not a hidden algorithm.</h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
                Pulling an answer from memory strengthens it more than rereading does, and reviews spread over time beat cramming. Every "nailed it" pushes the card further out. Any other choice brings it back soon.
              </p>
              <div className="mt-8 flex items-end gap-2 font-mono text-sm font-medium" aria-label="Nailed it gaps: 5 days, 12 days, 30 days, 75 days">
                {[5, 12, 30, 75].map((d, i) => (
                  <Reveal key={d} delay={0.15 + i * 0.1} y={10}>
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 rounded-t-lg bg-nailed ring-2 ring-ink ring-inset dark:ring-black/60" style={{ height: 18 + i * 26 }} />
                      <span>{d}d</span>
                    </div>
                  </Reveal>
                ))}
                <span className="mb-7 ml-2 text-muted">x2.5 each time</span>
              </div>
            </Reveal>
            <ul className="grid gap-3">
              {CHOICES.map((c, i) => (
                <Reveal key={c.label} delay={i * 0.07} y={12}>
                  <li className="flex items-center gap-4 rounded-[18px] bg-card p-3 pr-5 paper">
                    <span className={`grid h-14 w-28 shrink-0 place-items-center rounded-[14px] text-ink ring-2 ring-ink ring-inset dark:ring-black/60 ${c.cls}`}>
                      <span className="text-center leading-tight">
                        <span className="block font-bold">{c.label}</span>
                        <span className="block font-mono text-[11px]">{c.time}</span>
                      </span>
                    </span>
                    <span className="text-[15px] text-muted">{c.body}</span>
                  </li>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:px-8 sm:py-28">
          <Reveal>
            <p className="font-mono text-xs font-medium text-muted">features</p>
            <h2 className="mt-2 max-w-2xl font-display text-[clamp(2rem,5vw,3rem)] leading-[1.05] font-extrabold tracking-tight">Feels like a game you check daily, not homework.</h2>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 4) * 0.06}>
                <div className="group h-full rounded-[22px] bg-card p-6 ring-2 ring-line ring-inset transition-all duration-300 hover:-translate-y-1 hover:ring-fg/30">
                  <span className="grid size-12 place-items-center rounded-2xl bg-surface transition-transform duration-500 [transition-timing-function:cubic-bezier(.34,1.56,.64,1)] group-hover:-rotate-6">
                    <BrandIcon name={f.icon} className="size-7" />
                  </span>
                  <h3 className="mt-5 font-display text-lg font-bold">{f.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{f.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* privacy band */}
        <section className="px-5 sm:px-8">
          <Reveal className="mx-auto max-w-6xl">
            <div className="relative overflow-hidden rounded-[28px] bg-ink px-6 py-14 text-white sm:px-14 dark:bg-night-card">
              <div className="relative grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
                <div>
                  <h2 className="font-display text-[clamp(1.9rem,4.4vw,2.8rem)] leading-[1.05] font-extrabold tracking-tight">Your cards never leave your browser.</h2>
                  <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/75">
                    No account, no server, no AI reading your notes. Stacks, cards and progress are saved on this device. Back them up or move them with a JSON export whenever you like.
                  </p>
                  <Link to="/privacy" className="mt-6 inline-flex items-center gap-2 font-bold text-nailed hover:underline">
                    Read the privacy page <ArrowRight className="size-4" />
                  </Link>
                </div>
                <div className="flex justify-center lg:justify-end" aria-hidden="true">
                  <div className="relative h-40 w-56">
                    <div className="absolute inset-0 translate-x-4 -translate-y-3 rotate-6 rounded-2xl bg-nailed" />
                    <div className="absolute inset-0 translate-x-2 -translate-y-1.5 rotate-2 rounded-2xl bg-ballpoint" />
                    <div className="absolute inset-0 -rotate-3 rounded-2xl bg-white p-5 pl-10 text-ink">
                      <span className="absolute inset-y-0 left-6 w-[2px] bg-forgot" />
                      <p className="font-mono text-[10px] text-slate">localStorage · this device</p>
                      <p className="mt-3 font-display text-lg leading-tight font-bold">142 cards, 6 stacks, all yours.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* closing CTA */}
        <section className="mx-auto max-w-6xl px-5 py-24 text-center sm:px-8 sm:py-32">
          <Reveal>
            <ReCard className="mx-auto h-16 animate-[wiggle_4s_ease-in-out_infinite] motion-reduce:animate-none" />
            <h2 className="mx-auto mt-8 max-w-3xl font-display text-[clamp(2.2rem,6vw,4rem)] leading-[1] font-extrabold tracking-[-0.03em]">Ten cards a day beats a hundred on Sunday.</h2>
            <p className="mx-auto mt-5 max-w-md text-lg text-muted">Start with one stack. remember will tell you when to come back.</p>
            <div className="mt-9 flex justify-center">
              <ButtonLink to="/app" size="lg">
                Start a stack <ArrowRight className="size-5" />
              </ButtonLink>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-muted sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-4">
            <Wordmark className="h-6 text-fg" />
            <span>right before you forget.</span>
          </div>
          <nav className="flex flex-wrap items-center gap-5 sm:ml-auto" aria-label="Footer">
            <Link to="/app" className="hover:text-fg">App</Link>
            <Link to="/privacy" className="hover:text-fg">Privacy</Link>
            <a href="https://github.com/praneeth-rdy/re-member" className="inline-flex items-center gap-1.5 hover:text-fg" rel="noopener">
              Source (MIT)
            </a>
          </nav>
        </div>
      </footer>
    </div>
  )
}
