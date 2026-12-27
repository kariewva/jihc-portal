import { ButtonLink } from '@/components/ui/Button'
import { Link } from 'react-router-dom'
import { useAsync } from '@/hooks/useAsync'
import { Section, Stats, useOp } from '@/features/work/ui'
import { adminService } from '@/services/admin.service'
import { contentService } from '@/services/content.service'
import { AnnouncementsWidget } from '@/features/dashboard/StudentWidgets'
import { MoreLink } from '@/features/dashboard/LessonWidgets'
import { useI18n } from '@/locales'
import { ActivityChart, GroupPerformanceChart } from '@/features/admin/charts'

export default function AdminDashboard() {
  const { t } = useI18n()
  const rooms = useOp('rooms')
  const overview = useAsync(() => adminService.getOverview(), [])
  const activity = useAsync(() => adminService.getActivity(), [])
  const perf = useAsync(() => adminService.getPerformanceByGroup(), [])
  const news = useAsync(() => contentService.getAnnouncements({ category: 'all' }), [])
  const o = overview.data
  const figure = (n: number | undefined, to: string) => (
    <Link to={to} className="hover:text-primary">
      {n ?? '…'}
    </Link>
  )

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2"><ButtonLink to="/app/admin/users">{t.nav.users}</ButtonLink><ButtonLink to="/app/admin/groups" variant="outline">{t.nav.groups}</ButtonLink><ButtonLink to="/app/week" variant="outline">{t.nav.week}</ButtonLink><ButtonLink to="/app/audit" variant="outline">{t.nav.rights}</ButtonLink><ButtonLink to="/app/admin/analytics" variant="outline">{t.nav.analytics}</ButtonLink></div>
      <Stats
        items={[
          [t.ui.students, figure(o?.students, '/app/admin/users')],
          [t.ui.teachers, figure(o?.teachers, '/app/admin/users')],
          [t.ui.groups, figure(o?.groups, '/app/admin/groups')],
          [t.ui.subjects, figure(o?.subjects, '/app/admin/subjects')],
          [t.nav.rooms, figure(rooms.data?.length, '/app/rooms')],
          [t.admin.activeToday, o?.activeToday ?? '…'],
        ]}
      />
      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[3fr_2fr]">
        <Section title={t.admin.activityWeek} hint={t.admin.uniqueLogins}>
          <div className="h-[300px] pt-4">{activity.data && <ActivityChart data={activity.data} />}</div>
        </Section>
        <AnnouncementsWidget items={news.data} loading={news.loading} />
      </div>
      <Section title={t.admin.perfByGroup} action={<MoreLink to="/app/admin/analytics">{t.admin.analytics}</MoreLink>}>
        <div className="h-[300px] pt-4">{perf.data && <GroupPerformanceChart data={perf.data} />}</div>
      </Section>
    </div>
  )
}
