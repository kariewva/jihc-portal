import type { PlannedActivity, Space } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { activitiesService } from '@/services/activities.service'
import { spacesService } from '@/services/spaces.service'
import { MoreLink } from '@/features/dashboard/LessonWidgets'
import { Section } from '@/features/work/ui'
import { SkeletonRows } from '@/components/ui/Feedback'
import { useI18n } from '@/locales'

/** The student's group evening: tonight's activity, and tomorrow's as a hint */
export function TonightWidget({ groupId, today, tomorrow }: { groupId?: string; today: string; tomorrow: string }) {
  const { t } = useI18n()
  const plan = useAsync<PlannedActivity[]>(() => (groupId ? activitiesService.getPlan({ groupId, from: today, to: tomorrow }) : Promise.resolve([])), [groupId, today])
  const spaces = useAsync<Space[]>(() => spacesService.getSpaces(), [])
  const place = (p: PlannedActivity) => (p.place === 'classroom' ? t.plan.classroom : (spaces.data?.find((s) => s.id === p.spaceId)?.name ?? t.plan.hiddenSpace))
  const tonight = (plan.data ?? []).filter((p) => p.date === today)
  const next = (plan.data ?? []).filter((p) => p.date === tomorrow)

  return (
    <Section title={t.plan.tonight} action={<MoreLink to="/app/activities">{t.plan.openWeek}</MoreLink>}>
      {plan.loading && !plan.data ? (
        <SkeletonRows rows={2} className="pt-3" />
      ) : (
        <ul className="divide-y divide-line-soft text-[15px]">
          {tonight.length === 0 && <li className="py-3 text-muted">{t.plan.noneTonight}</li>}
          {tonight.map((p) => (
            <li key={p.id} className="py-3">
              <p className="font-medium">
                <span className="tabular">
                  {p.start}–{p.end}
                </span>{' '}
                {t.spaces.activities[p.activity]}
              </p>
              <p className="text-[14px] text-muted">
                {place(p)}
                {p.note && `, ${p.note}`}
              </p>
            </li>
          ))}
          {next.length > 0 && (
            <li className="py-3 text-[14px] text-muted">
              {t.plan.tomorrow}: {next.map((p) => `${t.spaces.activities[p.activity]} ${p.start}`).join(', ')}
            </li>
          )}
        </ul>
      )}
      <p className="pt-1 text-[14px] text-muted">{t.plan.lightsOut}</p>
    </Section>
  )
}
