import { useId, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '@/utils'

export interface TabItem<T extends string> {
  value: T
  label: ReactNode
  count?: number
}

/** Words on a line, the open one underlined */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
  size = 'md',
}: {
  items: TabItem<T>[]
  value: T
  onChange: (v: T) => void
  className?: string
  size?: 'sm' | 'md'
}) {
  const id = useId()
  return (
    <div
      role="tablist"
      className={cn('no-scrollbar inline-flex max-w-full gap-x-5 overflow-x-auto', className)}
    >
      {items.map((it) => {
        const active = it.value === value
        return (
          <button
            key={it.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(it.value)}
            className={cn(
              'relative shrink-0 whitespace-nowrap transition-colors duration-150',
              size === 'sm' ? 'h-9 text-[14px]' : 'h-10 text-[15px]',
              active ? 'font-semibold text-ink' : 'text-muted hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={`tab-${id}`}
                className="absolute inset-x-0 bottom-0 h-0.5 bg-ink"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {it.label}
              {it.count !== undefined && (
                <span className={"tabular font-normal text-muted"}>
                  {it.count}
                </span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
