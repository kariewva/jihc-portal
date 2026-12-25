import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { cn } from '@/utils'

type Variant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger' | 'glass' | 'glow'
type Size = 'sm' | 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium select-none transition-[background,color,box-shadow,transform,border-color] duration-200 ease-out active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100'

const variants: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:bg-deep',
  /** only for the public pages: the portal itself stays flat */
  glow: 'bg-accent text-white shadow-glow hover:brightness-[1.06] hover:shadow-[0_14px_34px_-10px_rgb(37_99_235/0.65)]',
  secondary: 'border border-[#c3cddb] bg-surface text-ink hover:border-[#9fb0c6] hover:bg-line-soft',
  outline: 'border border-[#c3cddb] bg-surface text-ink hover:border-[#9fb0c6] hover:bg-line-soft',
  ghost: 'text-muted hover:text-ink hover:bg-line-soft',
  danger: 'bg-error text-white hover:brightness-110',
  glass: 'glass text-ink shadow-xs hover:bg-white/90',
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-[14px] rounded-[8px]',
  md: 'h-11 px-5 text-[15px] rounded-[10px]',
  lg: 'h-13 px-7 text-[15px] rounded-[14px]',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
  iconRight?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, iconRight, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(base, variants[variant], sizes[size], className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  )
})

interface ButtonLinkProps extends LinkProps {
  variant?: Variant
  size?: Size
  icon?: ReactNode
  iconRight?: ReactNode
}

export function ButtonLink({ variant = 'primary', size = 'md', icon, iconRight, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={cn(base, variants[variant], sizes[size], className)} {...rest}>
      {icon}
      {children}
      {iconRight}
    </Link>
  )
}

export function IconButton({
  className,
  label,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        'relative inline-flex size-10 items-center justify-center rounded-[8px] text-muted transition-colors duration-150 hover:bg-line-soft hover:text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
