import type { ReactNode } from 'react'
import { cn } from '@/utils'

export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'error' | 'demo'

/** a status is a coloured word: a filled pill beside every row pulls the eye from the row itself */
const tones: Record<Tone, string> = {
  neutral: 'text-muted',
  primary: 'text-deep',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error',
  demo: 'text-ink',
}

export function Badge({
  tone = 'neutral',
  children,
  className,
  dot,
}: {
  tone?: Tone
  children: ReactNode
  className?: string
  dot?: boolean
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 text-[14px] font-medium',
        tones[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

/** Clear, consistent marker for anything that is not real yet */
export function DemoBadge({ label = 'Demo', className }: { label?: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center text-[13px] font-medium text-muted',
        className,
      )}
    >
      {label}
    </span>
  )
}
