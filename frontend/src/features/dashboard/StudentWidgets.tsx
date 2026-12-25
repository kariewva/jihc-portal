import { Link } from 'react-router-dom'
import type { Announcement } from '@/types'
import { SkeletonRows } from '@/components/ui/Feedback'
import { Section } from '@/features/work/ui'
import { MoreLink } from '@/features/dashboard/LessonWidgets'
import { useI18n } from '@/locales'
import { categoryLabel } from '@/locales/enums'
import { cn, relativeTime, scoreTone } from '@/utils'

const scoreColor = { success: 'text-ink', primary: 'text-ink', warning: 'text-warning', error: 'text-error' }

/** A score as a number; only low ones are coloured */
export function ScorePill({ value, max = 100, className }: { value: number; max?: number; className?: string }) {
  return <span className={cn('tabular text-[17px] font-semibold', scoreColor[scoreTone((value / max) * 100)], className)}>{value}</span>
}

export function AnnouncementsWidget({ items, loading }: { items?: Announcement[]; loading: boolean }) {
  const { t, locale } = useI18n()
  return (
    <Section title={t.dashboard.collegeNews} action={<MoreLink to="/app/announcements">{t.common.viewAll}</MoreLink>}>
      {loading ? (
        <SkeletonRows rows={3} className="pt-3" />
      ) : !items?.length ? (
        <p className="py-3.5 text-[15px] text-muted">{t.common.empty}</p>
      ) : (
        <ul className="divide-y divide-line-soft">
          {items.slice(0, 3).map((a) => (
            <li key={a.id}>
              <Link to={`/app/announcements?id=${a.id}`} className="block py-3.5 hover:text-primary">
                <p className="text-[15px] leading-snug font-medium">{a.title}</p>
                <p className="mt-1 text-[14px] text-muted">
                  <span className={cn((a.pinned || a.category === 'important') && 'text-error')}>{categoryLabel[locale][a.category]}</span>, {relativeTime(a.publishedAt, locale)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
