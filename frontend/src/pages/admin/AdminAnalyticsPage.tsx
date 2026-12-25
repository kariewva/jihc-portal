import { useAsync } from '@/hooks/useAsync'
import { adminService } from '@/services/admin.service'
import { Section, Table } from '@/features/work/ui'
import { ActivityChart } from '@/features/admin/charts'
import { cn } from '@/utils'
import { useI18n } from '@/locales'

export default function AdminAnalyticsPage() {
  const { t } = useI18n()
  const perf = useAsync(() => adminService.getPerformanceByGroup(), [])
  const activity = useAsync(() => adminService.getActivity(), [])
  const sorted = [...(perf.data ?? [])].sort((a, b) => a.attendance - b.attendance)
  // the bar and the number together: the worst groups are read first, from the top
  const meter = (value: number, low: number) => (
    <span className="flex items-center gap-3">
      <span className={cn('tabular w-14 shrink-0 font-semibold', value < low && 'text-warning')}>{value}</span>
      <span className="h-1.5 flex-1 bg-line-soft">
        <span className={cn('block h-full', value < low ? 'bg-warning' : 'bg-primary')} style={{ width: `${value}%` }} />
      </span>
    </span>
  )
  return (
    <div className="space-y-12">
      <p className="max-w-2xl text-[15px] text-muted">{t.admin.analyticsNote}</p>
      <Section title={t.admin.groupsPerf} hint={t.admin.curatorsSub}>
        <Table min={480} head={[t.common.group, t.admin.attendancePct, t.common.average]}>
          {sorted.map((g) => (
            <tr key={g.group}>
              <td className="w-28 font-semibold">{g.group}</td>
              <td className="w-[42%] pr-10!">{meter(g.attendance, 80)}</td>
              <td className="w-[42%]">{meter(g.average, 70)}</td>
            </tr>
          ))}
        </Table>
      </Section>
      <Section title={t.admin.activityDays}>
        <div className="h-[300px] pt-4">{activity.data && <ActivityChart data={activity.data} />}</div>
      </Section>
    </div>
  )
}
