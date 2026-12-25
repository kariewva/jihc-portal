import { ErrorState } from '@/components/ui/Feedback'
import { Link } from 'react-router-dom'
import { belowThreshold } from '@/utils/gradePlan'
import { clockNow } from '@/utils/clock'
import { CalendarClock, GraduationCap, Users } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { contentService } from '@/services/content.service'
import { Chip, WelcomeBanner } from '@/features/studentHome/WelcomeBanner'
import { NextLessonCard, TodaySchedule } from '@/features/studentHome/Lessons'
import { AnnouncementsWidget, AttendanceCard, AverageCard, EventsWidget, RecentGrades } from '@/features/studentHome/Cards'
import { TonightWidget } from '@/features/studentHome/Tonight'
import { Stagger, StaggerItem } from '@/components/shared/Reveal'
import { useI18n } from '@/locales'
import { addDays, fmt, toISODate } from '@/utils'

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
    <Stagger className="tinted grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12 lg:gap-5">
      {failed.length > 0 && (
        <div className="col-span-full" role="alert">
          <ErrorState message={t.common.error} onRetry={() => failed.forEach((request) => request.reload())} />
        </div>
      )}
      {low.length > 0 && (
        <Link to="/app/grades" className="col-span-full flex flex-wrap items-center gap-3 rounded-2xl bg-error-soft p-4 text-sm text-error">
          <strong>{t.journal.below70}</strong>
          {low.map((s) => (
            <span key={s.subjectId}>
              {s.subject} · {s.average}
            </span>
          ))}
          <span className="ml-auto font-semibold">{t.nav.grades} →</span>
        </Link>
      )}
      <StaggerItem className="md:col-span-2 lg:col-span-8">
        <WelcomeBanner
          name={user?.firstName ?? ''}
          chips={
            <>
              <Chip icon={<Users />}>
                {t.common.group} {user?.groupName}
              </Chip>
              <Chip icon={<GraduationCap />}>{fmt(t.ui.course, { n: 3 })}</Chip>
              {todayLessons && (
                <Chip icon={<CalendarClock />}>
                  {t.shell.classes}: {todayLessons.length}
                </Chip>
              )}
            </>
          }
        >
          {todayLessons && (todayLessons.length ? fmt(t.ui.daySpan, { from: todayLessons[0].start, to: todayLessons[todayLessons.length - 1].end }) : t.ui.dayFree)}
        </WelcomeBanner>
      </StaggerItem>

      <StaggerItem className="md:col-span-2 lg:col-span-4">
        <NextLessonCard lessons={schedule.data} loading={schedule.loading} />
      </StaggerItem>

      <StaggerItem className="md:col-span-2 lg:col-span-5 lg:row-span-2">
        <TodaySchedule lessons={todayLessons} loading={schedule.loading} to="/app/schedule" />
      </StaggerItem>

      <StaggerItem className="lg:col-span-3">
        <AverageCard grades={grades.data} trend={trend.data} loading={grades.loading} />
      </StaggerItem>

      <StaggerItem className="lg:col-span-4">
        <AttendanceCard summary={attendance.data} loading={attendance.loading} />
      </StaggerItem>

      <StaggerItem className="md:col-span-2 lg:col-span-7">
        <TonightWidget groupId={user?.groupId} today={today} tomorrow={toISODate(addDays(clockNow(), 1))} />
      </StaggerItem>

      <StaggerItem className="md:col-span-2 lg:col-span-7">
        <RecentGrades grades={grades.data} loading={grades.loading} />
      </StaggerItem>

      <StaggerItem className="md:col-span-2 lg:col-span-5">
        <EventsWidget items={events.data} loading={events.loading} />
      </StaggerItem>

      <StaggerItem className="md:col-span-2 lg:col-span-12">
        <AnnouncementsWidget items={news.data} loading={news.loading} />
      </StaggerItem>
    </Stagger>
  )
}
