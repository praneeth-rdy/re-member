import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'

type Variant = 'primary' | 'secondary' | 'ghost' | 'ink' | 'danger' | 'highlight'
type Size = 'sm' | 'md' | 'lg'

const base = 'tap inline-flex items-center justify-center gap-2 rounded-full font-bold whitespace-nowrap select-none disabled:opacity-45 disabled:cursor-not-allowed'
const variants: Record<Variant, string> = {
  primary: 'bg-ballpoint text-white hover:bg-ballpoint-dark paper',
  secondary: 'bg-card text-fg ring-2 ring-inset ring-fg/15 hover:ring-fg/35',
  ghost: 'text-fg hover:bg-fg/6',
  ink: 'bg-fg text-bg hover:opacity-90 paper',
  danger: 'bg-card text-danger-text ring-2 ring-inset ring-forgot/50 hover:bg-forgot/10',
  highlight: 'bg-nailed text-ink hover:brightness-95 paper',
}
const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-5 text-[15px]',
  lg: 'h-14 px-7 text-base',
}

export const buttonClass = (variant: Variant = 'primary', size: Size = 'md', extra = '') => `${base} ${variants[variant]} ${sizes[size]} ${extra}`

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  busy?: boolean
  icon?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button({ variant = 'primary', size = 'md', busy, icon, className = '', children, disabled, ...rest }, ref) {
  return (
    <button ref={ref} className={buttonClass(variant, size, className)} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {busy ? <span className="rm-wait" aria-hidden="true" /> : icon}
      {children}
    </button>
  )
})

export function ButtonLink({ variant = 'primary', size = 'md', className = '', icon, children, ...rest }: LinkProps & { variant?: Variant; size?: Size; icon?: ReactNode }) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {icon}
      {children}
    </Link>
  )
}
