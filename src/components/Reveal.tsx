import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react'
import { useSplashDone } from '../lib/hooks'

/** fades and lifts content in once it scrolls into view, and never while the splash is still up */
export function Reveal({ delay = 0, y = 18, children, ...rest }: HTMLMotionProps<'div'> & { delay?: number; y?: number }) {
  const reduce = useReducedMotion()
  const ready = useSplashDone()
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y }}
      whileInView={ready ? { opacity: 1, y: 0 } : undefined}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
      {...rest}
    >
      {children}
    </motion.div>
  )
}
