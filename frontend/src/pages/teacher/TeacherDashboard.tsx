import { CalendarClock, Layers, Users } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { contentService } from '@/services/content.service'
import { teacherService } from '@/services/teacher.service'
import { integrationsService } from '@/services/integrations.service'
import { Chip, WelcomeBanner } from '@/features/dashboard/WelcomeBanner'
import { NextLessonCard, TodaySchedule } from '@/features/dashboard/LessonWidgets'
import { AnnouncementsWidget } from '@/features/dashboard/StudentWidgets'
import { IntegrationCenter, MyGroups, MySubjects, QuickActions } from '@/features/dashboard/TeacherWidgets'
import { Stagger, StaggerItem } from '@/components/shared/Reveal'
import { useI18n } from '@/locales'
import { addDays, fmt, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'

export default function TeacherDashboard() {
  const { user } = useAuth()
  const { t } = useI18n()
  const today = toISODate(clockNow())

  const schedule = useAsync(() => academicService.getSchedule({ from: today, to: toISODate(addDays(clockNow(), 7)) }), [today])
  const groups = useAsync(() => teacherService.getMyGroups(), [])
  const subjects = useAsync(() => teacherService.getMySubjects(), [])
  const status = useAsync(() => integrationsService.getStatus(), [])
  const history = useAsync(() => integrationsService.getHistory(), [])
  const news = useAsync(() => contentService.getAnnouncements({ category: 'all' }), [])

  const todayLessons = schedule.data?.filter((l) => l.date === today)
  const students = groups.data?.reduce((a, g) => a + g.studentsCount, 0)

  return (
    <Stagger className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12 lg:gap-5">
      <StaggerItem className="md:col-span-2 lg:col-span-8">
        <WelcomeBanner
          name={user?.firstName ?? ''}
          chips={
            <>
              {groups.data && (
                <Chip icon={<Users />}>
                  {fmt(t.teacherDash.groupsChip, { n: groups.data.length, s: students ?? 0 })}
                </Chip>
              )}
              {subjects.data && <Chip icon={<Layers />}>{fmt(t.teacherDash.subjectsChip, { n: subjects.data.length })}</Chip>}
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
        <NextLessonCard lessons={schedule.data} loading={schedule.loading} showGroup />
      </StaggerItem>

      {/* lg (1024–1279): two columns, schedule beside quick actions and integrations; xl: three columns */}
      <StaggerItem className="md:col-span-2 lg:col-span-6 lg:row-span-2 xl:col-span-5">
        <TodaySchedule lessons={todayLessons} loading={schedule.loading} to="/app/schedule" showGroup />
      </StaggerItem>

      <StaggerItem className="lg:col-span-6 xl:col-span-3">
        <QuickActions />
      </StaggerItem>

      <StaggerItem className="lg:col-span-6 xl:col-span-4">
        <IntegrationCenter status={status.data} history={history.data} />
      </StaggerItem>

      <StaggerItem className="md:col-span-2 lg:col-span-12 xl:col-span-7">
        <MyGroups groups={groups.data} loading={groups.loading} />
      </StaggerItem>

      <StaggerItem className="md:col-span-1 lg:col-span-5">
        <MySubjects subjects={subjects.data} groups={groups.data} loading={subjects.loading} />
      </StaggerItem>

      <StaggerItem className="md:col-span-1 lg:col-span-7">
        <AnnouncementsWidget items={news.data} loading={news.loading} />
      </StaggerItem>
    </Stagger>
  )
}
