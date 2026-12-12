import { motion, useReducedMotion } from 'motion/react'

/** memory strength ring: fills to the score with a spring */
export function StrengthRing({ value, size = 44, stroke = 5, label = true, className = '' }: { value: number; size?: number; stroke?: number; label?: boolean; className?: string }) {
  const reduce = useReducedMotion()
  const r = (size - stroke) / 2
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={`relative inline-grid shrink-0 place-items-center ${className}`} style={{ width: size, height: size }} role="img" aria-label={`Memory strength ${v}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-wash dark:stroke-white/10" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeOpacity={v === 0 ? 0 : 1}
          pathLength={100}
          className="stroke-ballpoint dark:stroke-[#7d93ff]"
          initial={{ strokeDasharray: reduce ? `${v} 100` : '0 100' }}
          animate={{ strokeDasharray: `${Math.max(v, 0.001)} 100` }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 60, damping: 14, delay: 0.1 }}
        />
      </svg>
      {label && (
        <span className="absolute font-mono font-medium tabular-nums" style={{ fontSize: Math.max(10, size * 0.27) }}>
          {v}
        </span>
      )}
    </div>
  )
}
