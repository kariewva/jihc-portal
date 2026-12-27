import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { contentService } from '@/services/content.service'
import { teacherService } from '@/services/teacher.service'
import { ButtonLink } from '@/components/ui/Button'
import { NextLessonCard, TodaySchedule } from '@/features/dashboard/LessonWidgets'
import { AnnouncementsWidget } from '@/features/dashboard/StudentWidgets'
import { CuratorCard, MyGroups, MySubjects } from '@/features/dashboard/TeacherWidgets'
import { useI18n } from '@/locales'
import { addDays, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'

export default function TeacherDashboard() {
  const { user } = useAuth()
  const { t } = useI18n()
  const today = toISODate(clockNow())

  const schedule = useAsync(() => academicService.getSchedule({ from: today, to: toISODate(addDays(clockNow(), 7)) }), [today])
  const groups = useAsync(() => teacherService.getMyGroups(), [])
  const subjects = useAsync(() => teacherService.getMySubjects(), [])
  const curator = !!user?.curatorOf?.length
  const news = useAsync(() => contentService.getAnnouncements({ category: 'all' }), [])

  const todayLessons = schedule.data?.filter((l) => l.date === today)

  return (
    <div className="space-y-12">
      <NextLessonCard name={user?.firstName} lessons={schedule.data} loading={schedule.loading} showGroup>
        <ButtonLink to="/app/teacher/attendance">{t.dashboard.markAttendance}</ButtonLink>
        <ButtonLink to="/app/teacher/journal" variant="outline">
          {t.dashboard.openJournal}
        </ButtonLink>
        <ButtonLink to="/app/teacher/homework" variant="outline">{t.nav.studyHomework}</ButtonLink>
      </NextLessonCard>

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[3fr_2fr]">
        <TodaySchedule lessons={todayLessons} loading={schedule.loading} to="/app/schedule" showGroup />
        {curator ? <CuratorCard /> : <MySubjects subjects={subjects.data} groups={groups.data} loading={subjects.loading} />}
      </div>

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[3fr_2fr]">
        <MyGroups groups={groups.data} loading={groups.loading} />
        {curator && <MySubjects subjects={subjects.data} groups={groups.data} loading={subjects.loading} />}
      </div>

      <AnnouncementsWidget items={news.data} loading={news.loading} />
    </div>
  )
}
