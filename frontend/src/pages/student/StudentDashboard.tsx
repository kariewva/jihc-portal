import { ErrorState } from '@/components/ui/Feedback'
import { Link } from 'react-router-dom'
import { belowThreshold } from '@/utils/gradePlan'
import { clockNow } from '@/utils/clock'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { contentService } from '@/services/content.service'
import { NextLessonCard, TodaySchedule } from '@/features/dashboard/LessonWidgets'
import { AnnouncementsWidget, EventsWidget, RecentGrades, StudentFigures } from '@/features/dashboard/StudentWidgets'
import { TonightWidget } from '@/features/dashboard/TonightWidget'
import { useI18n } from '@/locales'
import { addDays, toISODate } from '@/utils'

export default function StudentDashboard() {
  const { user } = useAuth()
  const { t } = useI18n()
  const today = toISODate(clockNow())

  // today + next 7 days, so "next lesson" works on weekends / evenings
  const schedule = useAsync(() => academicService.getSchedule({ from: today, to: toISODate(addDays(clockNow(), 7)) }), [today])
  const grades = useAsync(() => academicService.getGrades('sem-1'), [])
  const trend = useAsync(() => academicService.getGradeTrend('sem-1'), [])
  const attendance = useAsync(() => academicService.getAttendanceSummary({ from: toISODate(addDays(clockNow(), -30)), to: today }), [today])
  const news = useAsync(() => contentService.getAnnouncements({ category: 'all' }), [])
  const events = useAsync(() => contentService.getEvents(), [])

  const failed = [schedule, grades, trend, attendance, news, events].filter((request) => request.error)
  const todayLessons = schedule.data?.filter((l) => l.date === today)
  const low = belowThreshold(grades.data ?? [])

  return (
    <div className="space-y-12">
      {failed.length > 0 && (
        <div role="alert">
          <ErrorState message={t.common.error} onRetry={() => failed.forEach((request) => request.reload())} />
        </div>
      )}
      <NextLessonCard name={user?.firstName} lessons={schedule.data} loading={schedule.loading} />

      <div>
        <StudentFigures grades={grades.data} trend={trend.data} summary={attendance.data} />
        {low.length > 0 && (
          <Link to="/app/grades" className="mt-5 inline-block text-[15px] font-medium text-error hover:underline">
            {t.journal.below70}: {low.map((s) => `${s.subject} ${s.average}`).join(', ')}
          </Link>
        )}
      </div>

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[3fr_2fr]">
        <TodaySchedule lessons={todayLessons} loading={schedule.loading} to="/app/schedule" />
        <TonightWidget groupId={user?.groupId} today={today} tomorrow={toISODate(addDays(clockNow(), 1))} />
        <RecentGrades grades={grades.data} loading={grades.loading} />
        <EventsWidget items={events.data} loading={events.loading} />
      </div>

      <AnnouncementsWidget items={news.data} loading={news.loading} />
    </div>
  )
}
