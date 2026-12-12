import { Link } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { Wordmark } from '../components/Logo'
import { PrivacyPoints } from '../components/PrivacyContent'
import { useDocumentTitle } from '../lib/hooks'
import { Reveal } from '../components/Reveal'

export function Privacy() {
  useDocumentTitle('Privacy')
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-3xl items-center px-5 sm:px-8">
        <Link to="/" aria-label="remember home" className="tap rounded-lg">
          <Wordmark className="h-7" />
        </Link>
        <Link to="/app" className="ml-auto text-sm font-bold text-accent-text hover:underline">
          Open the app
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-5 pt-10 pb-24 sm:px-8">
        <Link to="/" className="tap -ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-bold text-muted hover:text-fg">
          <ArrowLeft className="size-4" /> Back
        </Link>
        <Reveal>
          <p className="mt-6 font-mono text-xs font-medium text-muted">privacy</p>
          <h1 className="mt-2 font-display text-[clamp(2.2rem,7vw,3.6rem)] leading-[1] font-extrabold tracking-[-0.03em]">
            Your cards never leave your <span className="hl">browser</span>.
          </h1>
          <p className="mt-5 text-lg text-muted">remember is a front-end-only app: there is no account and no server that stores what you make. Here is exactly what happens to your data.</p>
        </Reveal>
        <Reveal delay={0.1} className="mt-10">
          <PrivacyPoints />
        </Reveal>
        <p className="mt-12 text-sm text-muted">
          Questions? Open an issue on{' '}
          <a className="font-bold text-accent-text hover:underline" href="https://github.com/praneeth-rdy/re-member/issues" rel="noopener">
            GitHub
          </a>
          . The code is open source under the MIT license, so you can check all of this yourself.
        </p>
      </main>
    </div>
  )
}
