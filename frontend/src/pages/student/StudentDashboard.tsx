import type { GroupBusy, PlannedActivity, Space } from '@/types'
import { ErrorState } from '@/components/ui/Feedback'
import { useAuth } from '@/features/auth/AuthProvider'
import { DayHeading, DayLine } from '@/features/dashboard/DayLine'
import { buildDay } from '@/features/dashboard/studentDay'
import { AttendanceTile, AverageTile, EventsTile, GradesTile, NewsTile, TonightTile } from '@/features/dashboard/StudentTiles'
import { focusLesson } from '@/features/schedule/lessonStatus'
import { useAsync } from '@/hooks/useAsync'
import { useI18n } from '@/locales'
import { academicService } from '@/services/academic.service'
import { activitiesService } from '@/services/activities.service'
import { contentService } from '@/services/content.service'
import { spacesService } from '@/services/spaces.service'
import { addDays, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'

/** The student's day from the first lesson to lights-out, and how the studies are going */
export default function StudentDashboard() {
  const { user } = useAuth()
  const { t } = useI18n()
  const groupId = user?.groupId
  const today = toISODate(clockNow())
  const tomorrow = toISODate(addDays(clockNow(), 1))

  // a week ahead, so on an evening or a weekend the next lesson is known
  const schedule = useAsync(() => academicService.getSchedule({ from: today, to: toISODate(addDays(clockNow(), 7)) }), [today])
  const plan = useAsync<PlannedActivity[]>(() => (groupId ? activitiesService.getPlan({ groupId, from: today, to: tomorrow }) : Promise.resolve([])), [groupId, today])
  const busy = useAsync<GroupBusy[]>(() => (groupId ? spacesService.getGroupBusy({ groupIds: [groupId], from: today, to: today }) : Promise.resolve([])), [groupId, today])
  const spaces = useAsync<Space[]>(() => spacesService.getSpaces(), [])
  const grades = useAsync(() => academicService.getGrades('sem-1'), [])
  const trend = useAsync(() => academicService.getGradeTrend('sem-1'), [])
  const attendance = useAsync(() => academicService.getAttendanceSummary({ from: toISODate(addDays(clockNow(), -30)), to: today }), [today])
  const news = useAsync(() => contentService.getAnnouncements({ category: 'all' }), [])
  const events = useAsync(() => contentService.getEvents(), [])

  const failed = [schedule, plan, busy, spaces, grades, trend, attendance, news, events].filter((request) => request.error)
  const tonight = (plan.data ?? []).filter((p) => p.date === today)
  const place = (p: PlannedActivity) => (p.place === 'classroom' ? t.plan.classroom : (spaces.data?.find((s) => s.id === p.spaceId)?.name ?? t.plan.hiddenSpace))
  const waiting = [schedule, plan, busy, spaces].some((r) => r.loading && !r.data)
  const day = buildDay(
    (schedule.data ?? []).filter((l) => l.date === today),
    busy.data,
    tonight,
  )

  const next = focusLesson(schedule.data ?? [])?.lesson

  return (
    <div className="tinted space-y-4">
      {failed.length > 0 && (
        <div role="alert">
          <ErrorState message={t.common.error} onRetry={() => failed.forEach((request) => request.reload())} />
        </div>
      )}
      <div className="pb-2">
        <DayHeading name={user?.firstName} items={day} upcoming={next?.date === today ? undefined : next} loading={waiting} place={place} />
      </div>
      <DayLine items={day} loading={waiting} place={place} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <AverageTile grades={grades.data} trend={trend.data} loading={grades.loading} />
        <AttendanceTile summary={attendance.data} loading={attendance.loading} />
        <div className="grid md:max-xl:col-span-2">
          <TonightTile tonight={tonight} tomorrow={(plan.data ?? []).filter((p) => p.date === tomorrow)} loading={waiting} place={place} />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-12">
        <GradesTile className="xl:col-span-7" grades={grades.data} loading={grades.loading} />
        <EventsTile className="xl:col-span-5" items={events.data} loading={events.loading} />
      </div>
      <NewsTile items={news.data} loading={news.loading} />
    </div>
  )
}
