import { useEffect, useState } from 'react'

/** the brand's page loader: three index cards, the front one slides out and tucks behind. */
export function ShuffleStack({ className = '' }: { className?: string }) {
  return (
    <div className={`rm-shuffle ${className}`} aria-hidden="true">
      <div className="rm-c rm-c1">
        <b />
        <i />
        <i />
      </div>
      <div className="rm-c rm-c2">
        <i />
        <i />
      </div>
      <div className="rm-c rm-c3">
        <i />
        <i />
      </div>
    </div>
  )
}

/** shown only after 300ms so fast loads never flash */
export function ShuffleLoader({ delay = 300, label = 'Shuffling...' }: { delay?: number; label?: string }) {
  const [show, setShow] = useState(delay === 0)
  useEffect(() => {
    const t = setTimeout(() => setShow(true), delay)
    return () => clearTimeout(t)
  }, [delay])
  if (!show) return <div className="min-h-[60vh]" />
  return (
    <div role="status" aria-live="polite" className="grid min-h-[60vh] place-items-center content-center gap-[18px] text-sm font-medium text-muted">
      <ShuffleStack />
      <p>{label}</p>
    </div>
  )
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** wrap a lazy import so that, once the loader has shown (after 300ms), it stays for one full 1.5s loop */
export function withMinLoop<T>(load: () => Promise<T>): () => Promise<T> {
  return async () => {
    const start = performance.now()
    const mod = await load()
    const took = performance.now() - start
    if (took > 300) await sleep(300 + 1500 - took)
    return mod
  }
}
