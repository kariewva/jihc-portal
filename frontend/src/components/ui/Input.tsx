import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/utils'

const field =
  'w-full rounded-[10px] border border-[#c3cddb] bg-surface text-[15px] text-ink placeholder:text-faint transition-[border-color,box-shadow] duration-150 outline-none hover:border-[#9fb0c6] focus:border-bright focus:ring-3 focus:ring-bright/15 disabled:bg-bg disabled:text-muted aria-[invalid=true]:border-error aria-[invalid=true]:focus:ring-error/10'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: ReactNode
  trailing?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, icon, trailing, ...rest }, ref) {
  return (
    <div className="relative">
      {icon && (
        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-faint [&_svg]:size-[18px]">{icon}</span>
      )}
      <input ref={ref} className={cn(field, 'h-11 px-3.5', icon && 'pl-10', trailing && 'pr-11', className)} {...rest} />
      {trailing && <span className="absolute top-1/2 right-1.5 -translate-y-1/2">{trailing}</span>}
    </div>
  )
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...rest },
  ref,
) {
  return <textarea ref={ref} className={cn(field, 'min-h-28 px-3.5 py-3 leading-relaxed', className)} {...rest} />
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...rest },
  ref,
) {
  return (
    <div className="relative">
      <select ref={ref} className={cn(field, 'h-11 appearance-none pr-10 pl-3.5', className)} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" />
    </div>
  )
})

export function Field({
  label,
  error,
  hint,
  htmlFor,
  children,
  className,
  aside,
}: {
  label: ReactNode
  error?: string
  hint?: ReactNode
  htmlFor?: string
  children: ReactNode
  className?: string
  aside?: ReactNode
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between">
        <label htmlFor={htmlFor} className="text-[14px] font-medium text-ink">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {error ? (
        <p className="text-[13px] font-medium text-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[13px] text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

export function Checkbox({
  checked,
  onChange,
  label,
  description,
  className,
  id,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: ReactNode
  description?: ReactNode
  className?: string
  id?: string
}) {
  return (
    <label htmlFor={id} className={cn('group flex cursor-pointer items-start gap-2.5 select-none', className)}>
      <input id={id} type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        className={cn(
          'mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-[6px] border transition-all duration-150 peer-focus-visible:ring-4 peer-focus-visible:ring-bright/20',
          checked ? 'border-primary bg-primary text-white' : 'border-[#c7d2e2] bg-surface group-hover:border-bright',
        )}
      >
        <Check className={cn('size-3 transition-transform', checked ? 'scale-100' : 'scale-0')} strokeWidth={3} />
      </span>
      <span>
        <span className="block text-[14px] text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-[13px] text-muted">{description}</span>}
      </span>
    </label>
  )
}
