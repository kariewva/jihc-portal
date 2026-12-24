import type { ReactNode } from 'react'
import { Activity, BarChart3, GraduationCap, Layers, Presentation, DoorOpen, Users } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { useOp } from '@/features/work/ui'
import { adminService } from '@/services/admin.service'
import { contentService } from '@/services/content.service'
import { Card, CardHeader } from '@/components/ui/Card'
import { DemoBadge } from '@/components/ui/Badge'
import { Skeleton } from '@/components/ui/Feedback'
import { Stagger, StaggerItem } from '@/components/shared/Reveal'
import { Chip, WelcomeBanner } from '@/features/dashboard/WelcomeBanner'
import { AnnouncementsWidget } from '@/features/dashboard/StudentWidgets'
import { useI18n } from '@/locales'
import { ActivityChart, GroupPerformanceChart } from '@/features/admin/charts'

function Kpi({ icon, label, value, loading }: { icon: ReactNode; label: string; value?: number; loading: boolean }) {
  return (
    <Card className="h-full p-5">
      <span className="flex size-9 items-center justify-center rounded-[10px] bg-ice text-primary [&_svg]:size-[18px]">{icon}</span>
      <p className="mt-4 text-[13px] text-muted">{label}</p>
      {loading ? <Skeleton className="mt-1.5 h-8 w-16" /> : <p className="tabular mt-0.5 text-[30px] leading-none font-semibold tracking-[-0.035em]">{value}</p>}
    </Card>
  )
}

export default function AdminDashboard() {
  const { t } = useI18n()
  const { user } = useAuth()
  const rooms = useOp('rooms')
  const overview = useAsync(() => adminService.getOverview(), [])
  const activity = useAsync(() => adminService.getActivity(), [])
  const perf = useAsync(() => adminService.getPerformanceByGroup(), [])
  const news = useAsync(() => contentService.getAnnouncements({ category: 'all' }), [])
  const o = overview.data

  return (
    <Stagger className="grid grid-cols-2 gap-4 lg:grid-cols-12 lg:gap-5">
      <StaggerItem className="col-span-2 lg:col-span-12">
        <WelcomeBanner
          name={user?.firstName ?? ''}
          chips={
            <>
              <Chip icon={<Activity />}>{t.admin.overviewChip}</Chip>
              <Chip icon={<BarChart3 />}>{t.admin.demoDataChip}</Chip>
            </>
          }
        >
          {t.admin.overviewText}
        </WelcomeBanner>
      </StaggerItem>

      {[
        [<GraduationCap key="s" />, t.ui.students, o?.students],
        [<Presentation key="t" />, t.ui.teachers, o?.teachers],
        [<Users key="g" />, t.ui.groups, o?.groups],
        [<Layers key="d" />, t.ui.subjects, o?.subjects],
        [<Activity key="a" />, t.admin.activeToday, o?.activeToday],
        [<DoorOpen key="r" />, t.nav.rooms, rooms.data?.length],
      ].map(([icon, label, value]) => (
        <StaggerItem key={label as string} className="lg:col-span-2">
          <Kpi icon={icon} label={label as string} value={value as number | undefined} loading={overview.loading} />
        </StaggerItem>
      ))}

      <StaggerItem className="col-span-2 lg:col-span-7">
        <Card className="h-full">
          <CardHeader icon={<Activity />} title={t.admin.activityWeek} subtitle={t.admin.uniqueLogins} action={<DemoBadge />} />
          <div className="h-[280px] px-3 pb-4">{activity.data && <ActivityChart data={activity.data} />}</div>
        </Card>
      </StaggerItem>

      <StaggerItem className="col-span-2 lg:col-span-5">
        <AnnouncementsWidget items={news.data} loading={news.loading} />
      </StaggerItem>

      <StaggerItem className="col-span-2 lg:col-span-12">
        <Card>
          <CardHeader icon={<BarChart3 />} title={t.admin.perfByGroup} to="/app/admin/analytics" toLabel={t.admin.analytics} />
          <div className="h-[300px] px-3 pb-4">{perf.data && <GroupPerformanceChart data={perf.data} />}</div>
        </Card>
      </StaggerItem>
    </Stagger>
  )
}
