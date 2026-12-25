import type { ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { cn } from '@/utils'
import { Button } from './Button'
import { useI18n } from '@/locales'

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-[10px]', className)} aria-hidden />
}

export function SkeletonRows({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('space-y-3', className)} aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-10 shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  text,
  action,
  className,
}: {
  icon?: ReactNode
  title: ReactNode
  text?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('py-8', className)}>
      {icon && <span className="mb-2 block [&_svg]:size-5">{icon}</span>}
      <p className="text-[15px] text-ink">{title}</p>
      {text && <p className="mt-1 max-w-md text-[14px] text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry, retryLabel }: { message: string; onRetry?: () => void; retryLabel?: string }) {
  const { t } = useI18n()
  return (
    <EmptyState
      icon={<AlertTriangle className="text-error" />}
      title={message}
      action={
        onRetry && (
          <Button variant="outline" size="sm" icon={<RotateCcw className="size-4" />} onClick={onRetry}>
            {retryLabel ?? t.common.retry}
          </Button>
        )
      }
    />
  )
}

/** Circular progress used for attendance / average */
export function ProgressRing({
  value,
  size = 88,
  stroke = 8,
  tone = 'primary',
  track = '#EDF1F7',
  children,
}: {
  value: number
  size?: number
  stroke?: number
  tone?: 'primary' | 'success' | 'warning' | 'error'
  /** colour of the empty part, for a ring on a coloured block */
  track?: string
  children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const color = { primary: '#2563EB', success: '#15803D', warning: '#B45309', error: '#DC2626' }[tone]
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(100, Math.max(0, value)) / 100)}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.22,1,0.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}

export function Bar({ value, tone = 'primary', className }: { value: number; tone?: 'primary' | 'success' | 'warning' | 'error'; className?: string }) {
  const color = { primary: 'bg-primary', success: 'bg-success', warning: 'bg-warning', error: 'bg-error' }[tone]
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-[2px] bg-line-soft', className)}>
      <div className={cn('h-full transition-[width] duration-700 ease-out', color)} style={{ width: `${value}%` }} />
    </div>
  )
}
