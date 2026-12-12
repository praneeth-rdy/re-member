import { useStore } from './store'

/** a soft tap; does nothing where the browser has no vibration (iOS Safari) or haptics are off */
export function haptic(pattern: number | number[] = 10) {
  if (!useStore.getState().settings.haptics) return
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* not supported */
  }
}
