import { MapPin, Moon } from 'lucide-react'
import type { PlannedActivity, Space } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { activitiesService } from '@/services/activities.service'
import { spacesService } from '@/services/spaces.service'
import { activityLook } from '@/features/activities/activityLook'
import { Card, CardHeader } from '@/features/studentHome/Card'
import { SkeletonRows } from '@/components/ui/Feedback'
import { useI18n } from '@/locales'
import { cn } from '@/utils'

/** The student's group evening: tonight's activity, and tomorrow's as a hint */
export function TonightWidget({ groupId, today, tomorrow }: { groupId?: string; today: string; tomorrow: string }) {
  const { t } = useI18n()
  const plan = useAsync<PlannedActivity[]>(() => (groupId ? activitiesService.getPlan({ groupId, from: today, to: tomorrow }) : Promise.resolve([])), [groupId, today])
  const spaces = useAsync<Space[]>(() => spacesService.getSpaces(), [])
  const place = (p: PlannedActivity) => (p.place === 'classroom' ? t.plan.classroom : (spaces.data?.find((s) => s.id === p.spaceId)?.name ?? t.plan.hiddenSpace))
  const tonight = (plan.data ?? []).filter((p) => p.date === today)
  const next = (plan.data ?? []).filter((p) => p.date === tomorrow)

  return (
    <Card className="h-full">
      <CardHeader title={t.plan.tonight} subtitle={t.plan.lightsOut} icon={<Moon />} to="/app/activities" toLabel={t.plan.openWeek} />
      <div className="space-y-3 px-5 pb-5">
        {plan.loading && !plan.data ? (
          <SkeletonRows rows={2} />
        ) : tonight.length === 0 ? (
          <p className="rounded-[14px] bg-ice px-4 py-3.5 text-[14px] text-muted">{t.plan.noneTonight}</p>
        ) : (
          tonight.map((p) => {
            const L = activityLook[p.activity]
            return (
              <div key={p.id} className="flex items-center gap-3.5 rounded-[14px] bg-ice/70 px-3.5 py-3">
                <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-[12px]', L.tone)}>
                  <L.icon className="size-5" strokeWidth={1.8} />
                </span>
                <div className="min-w-0">
                  <p className="text-[16px] font-semibold tracking-[-0.01em]">{t.spaces.activities[p.activity]}</p>
                  <p className="text-[13px] text-muted">
                    <span className="tabular">
                      {p.start}–{p.end}
                    </span>
                  </p>
                  <p className="flex items-center gap-1 truncate text-[12.5px] text-muted">
                    <MapPin className="size-3.5 shrink-0" /> {place(p)}
                  </p>
                  {p.note && <p className="mt-0.5 text-[12.5px] text-ink/80">{p.note}</p>}
                </div>
              </div>
            )
          })
        )}
        {next.length > 0 && (
          <p className="text-[13px] text-muted">
            <span className="font-medium text-ink">{t.plan.tomorrow}:</span> {next.map((p) => `${t.spaces.activities[p.activity]} ${p.start}`).join(', ')}
          </p>
        )}
      </div>
    </Card>
  )
}
