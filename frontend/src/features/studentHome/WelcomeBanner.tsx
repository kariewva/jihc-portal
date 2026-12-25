import { clockNow } from '@/utils/clock'
import type { ReactNode } from 'react'
import { CalendarDays } from 'lucide-react'
import { GlassScene } from '@/components/shared/GlassScene'
import { useI18n } from '@/locales'
import { formatDate } from '@/utils'

function greetingKey(now = clockNow()): 'morning' | 'day' | 'evening' {
  const h = now.getHours()
  if (h < 12) return 'morning'
  if (h < 18) return 'day'
  return 'evening'
}

/** The greeting of the student's home page */
export function WelcomeBanner({ name, chips, children }: { name: string; chips?: ReactNode; children?: ReactNode }) {
  const { t, locale } = useI18n()
  const now = clockNow()
  return (
    <section className="relative h-full min-h-[230px] overflow-hidden rounded-[22px] border border-white bg-hero shadow-card">
      <div className="grid-bg grid-fade absolute inset-0" aria-hidden />
      <div className="absolute top-0 right-[-60px] bottom-0 hidden w-[400px] sm:block" aria-hidden>
        <GlassScene variant="compact" />
      </div>
      <div className="relative flex h-full flex-col justify-between gap-6 p-6 md:p-8">
        <div className="max-w-[min(520px,100%)] sm:max-w-[60%]">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-[12.5px] font-medium text-muted ring-1 ring-white">
            <CalendarDays className="size-3.5 text-primary" />
            {formatDate(now, locale, { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h2 className="text-[clamp(26px,3vw,38px)] leading-[1.08] font-semibold tracking-[-0.035em]">
            {t.dashboard[greetingKey(now)]}, <span className="text-gradient">{name}!</span>
          </h2>
          {children && <div className="mt-3 text-[14.5px] leading-relaxed text-muted">{children}</div>}
        </div>
        {chips && <div className="flex flex-wrap gap-2">{chips}</div>}
      </div>
    </section>
  )
}

export function Chip({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex h-9 items-center gap-2 rounded-[11px] bg-white/80 px-3 text-[13px] font-medium text-ink shadow-xs ring-1 ring-white backdrop-blur [&_svg]:size-4 [&_svg]:text-primary">
      {icon}
      {children}
    </span>
  )
}
