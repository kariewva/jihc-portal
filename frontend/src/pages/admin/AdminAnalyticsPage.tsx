import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { ErrorState, SkeletonRows, EmptyState } from '@/components/ui/Feedback'
import { downloadCsv } from '@/utils/sheet'
import { useL } from '@/features/work/ui'
import { useAsync } from '@/hooks/useAsync'
import { adminService } from '@/services/admin.service'
import { Section, Table } from '@/features/work/ui'
import { ActivityChart } from '@/features/admin/charts'
import { cn } from '@/utils'
import { useI18n } from '@/locales'

export default function AdminAnalyticsPage() {
  const { t } = useI18n()
  const L=useL(),[query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[sort,setSort]=useState('attendance')
  const perf = useAsync(() => adminService.getPerformanceByGroup(), [])
  const activity = useAsync(() => adminService.getActivity(), [])
  const all=perf.data??[]
  const sorted=all.filter(g=>g.group.toLowerCase().includes(query.toLowerCase())&&(filter==='all'||(filter==='average'?g.average<70:g.attendance<80))).sort((a,b)=>sort==='average'?a.average-b.average:sort==='name'?a.group.localeCompare(b.group):a.attendance-b.attendance)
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
      <Section title={t.admin.groupsPerf} hint={t.admin.curatorsSub} action={<Button size="sm" variant="outline" disabled={!sorted.length} onClick={()=>downloadCsv('group-analytics.csv',[[t.common.group,t.admin.attendancePct,t.common.average],...sorted.map(g=>[g.group,g.attendance,g.average])])}>{L('Скачать CSV','CSV жүктеу','Download CSV')}</Button>}>
        <div className="grid gap-3 sm:grid-cols-3"><Input aria-label={L('Поиск группы','Топты іздеу','Find group')} placeholder={L('Поиск группы','Топты іздеу','Find group')} value={query} onChange={e=>setQuery(e.target.value)}/>
          <Select aria-label={L('Фильтр','Сүзгі','Filter')} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{L('Все группы','Барлық топтар','All groups')}</option><option value="average">{L('Средний балл ниже 70','Орташа балл 70-тен төмен','Average below 70')}</option><option value="attendance">{L('Посещаемость ниже 80%','Қатысу 80%-дан төмен','Attendance below 80%')}</option></Select>
          <Select aria-label={L('Сортировка','Сұрыптау','Sort')} value={sort} onChange={e=>setSort(e.target.value)}><option value="attendance">{t.admin.attendancePct}</option><option value="average">{t.common.average}</option><option value="name">{t.common.group}</option></Select></div>
        {perf.error?<ErrorState message={t.common.error} onRetry={perf.reload}/>:perf.loading?<SkeletonRows rows={4}/>:!sorted.length?<EmptyState title={t.ui.nothingFound}/>:null}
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
        {activity.error?<ErrorState message={t.common.error} onRetry={activity.reload}/>:activity.loading?<SkeletonRows rows={4}/>:<div className="h-[300px] pt-4">{activity.data && <ActivityChart data={activity.data} />}</div>}
      </Section>
    </div>
  )
}
