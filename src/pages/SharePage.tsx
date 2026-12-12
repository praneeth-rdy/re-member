import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Wordmark } from '../components/Logo'
import { Button, ButtonLink } from '../components/Button'
import { ShuffleLoader } from '../components/ShuffleLoader'
import { useDocumentTitle } from '../lib/hooks'
import { decodeShare, type SharedStack } from '../lib/share'
import { useStore } from '../lib/store'

export function SharePage() {
  useDocumentTitle('Shared stack')
  const navigate = useNavigate()
  const [state, setState] = useState<{ stack?: SharedStack; error?: boolean }>({})
  useEffect(() => {
    const frag = location.hash.slice(1)
    if (!frag) return setState({ error: true })
    decodeShare(frag)
      .then((stack) => setState({ stack }))
      .catch(() => setState({ error: true }))
  }, [])

  const copy = () => {
    const s = state.stack!
    const { stacks, createStack, addCards } = useStore.getState()
    const existing = Object.values(stacks).find((x) => x.name.toLowerCase() === s.name.toLowerCase())
    const id = existing?.id ?? createStack(s.name)
    const r = addCards(id, s.cards)
    toast(`${r.added} ${r.added === 1 ? 'card' : 'cards'} added to ${s.name}.${r.skipped ? ` ${r.skipped} duplicates skipped.` : ''}`)
    navigate(`/app/stacks/${id}`)
  }

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-3xl items-center px-5 sm:px-8">
        <Link to="/" aria-label="remember home" className="tap rounded-lg">
          <Wordmark className="h-7" />
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-5 pt-8 pb-24 sm:px-8">
        {!state.stack && !state.error && <ShuffleLoader />}
        {state.error && (
          <div className="py-16 text-center">
            <h1 className="font-display text-3xl font-extrabold tracking-tight">Couldn't read this link.</h1>
            <p className="mt-2 text-muted">It may have been cut off when it was copied. Ask for the link again.</p>
            <ButtonLink to="/app" size="lg" className="mt-8">
              Open remember
            </ButtonLink>
          </div>
        )}
        {state.stack && (
          <>
            <p className="font-mono text-xs font-medium text-muted">someone shared a stack with you</p>
            <h1 className="mt-2 font-display text-[clamp(2.2rem,7vw,3.4rem)] leading-[1] font-extrabold tracking-[-0.03em] break-words">{state.stack.name}</h1>
            <p className="mt-3 text-muted">
              <span className="font-mono text-fg">{state.stack.cards.length}</span> cards. Copy them into your own remember; your progress stays yours.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button size="lg" onClick={copy} disabled={!state.stack.cards.length}>
                Copy into my remember
              </Button>
            </div>
            <ul className="mt-10 grid gap-2.5">
              {state.stack.cards.slice(0, 12).map((c, i) => (
                <li key={i} className="relative overflow-hidden rounded-[18px] bg-card py-3.5 pr-4 pl-9 ring-2 ring-line ring-inset">
                  <span aria-hidden="true" className="absolute inset-y-0 left-5 w-[2px] bg-forgot/60" />
                  <p className="font-bold">{c.question}</p>
                  <p className="text-[15px] text-muted">{c.answer}</p>
                </li>
              ))}
            </ul>
            {state.stack.cards.length > 12 && <p className="mt-4 text-center text-muted">…and {state.stack.cards.length - 12} more.</p>}
          </>
        )}
      </main>
    </div>
  )
}
