import { ButtonLink } from '../components/Button'
import { useDocumentTitle } from '../lib/hooks'

export function NotFound({ inApp }: { inApp?: boolean }) {
  useDocumentTitle('Not found')
  return (
    <div className={`grid place-items-center px-6 text-center ${inApp ? 'min-h-[60vh]' : 'min-h-dvh'}`}>
      <div>
        <div aria-hidden="true" className="relative mx-auto h-28 w-40">
          <div className="absolute inset-0 rotate-6 rounded-2xl bg-ballpoint" />
          <div className="absolute inset-0 -rotate-3 rounded-2xl bg-card card-edge">
            <span className="absolute inset-y-0 left-6 w-[2px] bg-forgot/70" />
            <span className="absolute inset-0 grid place-items-center font-mono text-3xl font-medium">404</span>
          </div>
        </div>
        <h1 className="mt-8 font-display text-3xl font-extrabold tracking-tight">{inApp ? "This stack isn't here." : 'Nothing on this card.'}</h1>
        <p className="mt-2 text-muted">{inApp ? 'It may have been deleted, or it lives in another browser.' : "That page doesn't exist."}</p>
        <ButtonLink to={inApp ? '/app' : '/'} size="lg" className="mt-8">
          {inApp ? 'Back home' : 'Go to remember'}
        </ButtonLink>
      </div>
    </div>
  )
}
