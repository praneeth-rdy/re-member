/*
 * The logo-build splash lives in index.html so it paints before any JavaScript. It plays once per page
 * load. We wait for its last animation to end (or for the time it takes, if the event was missed) and
 * for the app to have painted, then fade it out and remove it. Only after it is gone do screens run their
 * entrance animations (whenSplashDone), so nothing from the splash overlaps the next screen.
 */
const BUILD_MS = 900 // card .55s, then "member" slides out .45s from .45s
const HOLD_MS = 280 // a beat on the finished logo
const FADE_MS = 240

type W = Window & { __splashStart?: number; __splashAnimDone?: boolean }

let done = false
let resolveDone: () => void
const donePromise = new Promise<void>((r) => (resolveDone = r))

export const splashIsDone = () => done
export const whenSplashDone = () => donePromise

function finish() {
  performance.mark('splash:removed')
  done = true
  resolveDone()
}

export function dismissSplash() {
  const el = document.getElementById('splash')
  if (!el) return finish()
  const w = window as W
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let left = false
  const leave = (delay: number) => {
    if (left) return
    left = true
    setTimeout(() => {
      performance.mark('splash:fade-start')
      el.classList.add('out')
      setTimeout(() => {
        el.remove()
        finish()
      }, reduced ? 130 : FADE_MS + 20)
    }, Math.max(0, delay))
  }
  if (reduced) return leave(350 - (performance.now() - (w.__splashStart ?? 0)))
  if (w.__splashAnimDone) return leave(HOLD_MS)
  // still building: leave a beat after the last animation ends; the timeout only guards a missed event
  el.querySelector('.rm-sm')?.addEventListener('animationend', () => leave(HOLD_MS), { once: true })
  setTimeout(() => leave(0), BUILD_MS + HOLD_MS + 1200 - (performance.now() - (w.__splashStart ?? 0)))
}
