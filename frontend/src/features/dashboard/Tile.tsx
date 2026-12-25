import type { ReactNode } from 'react'
import { cn } from '@/utils'

/** A flat coloured block of the student's home page */
export function Tile({ title, action, className, children }: { title: ReactNode; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn('min-w-0 rounded-[18px] p-[18px] sm:p-[22px]', className)}>
      <div className="mb-3.5 flex items-baseline justify-between gap-4">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
