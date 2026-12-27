import { useState } from 'react'
import { ArrowRight, ArrowRightLeft, CalendarDays } from 'lucide-react'
import { useI18n } from '@/locales'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Select } from '@/components/ui/Input'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { addDays, formatDate, startOfWeek, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'
import { timetableChanges, type ChangeKind } from '@/features/study/model'
import { studyCopy } from '@/features/study/copy'
import { PeriodHeader, Stats } from '@/features/study/ui'
import { USE_MOCKS } from '@/services/config'

export default function SubstitutionsPage() {
  const { locale, t } = useI18n()
  const w = studyCopy[locale]
  const [week,setWeek] = useState(() => startOfWeek(clockNow()))
  const [kind,setKind] = useState<ChangeKind | 'all'>('all')
  const from = toISODate(week), to = toISODate(addDays(week,4))
  const data = useAsync(async () => {
    const [current, regular] = await Promise.all([academicService.getSchedule({from,to}),academicService.getSchedule({from,to,regular:true})])
    return timetableChanges(current,regular)
  },[from,to])
  const labels: Record<ChangeKind,string> = { cancelled:w.cancelled, teacher:w.teacher, room:w.room, subject:w.subject, other:w.other }
  const list = data.data ?? []
  const shown = list.filter(c => kind === 'all' || c.kinds.includes(kind))
  const count = (k: ChangeKind) => list.filter(c => c.kinds.includes(k)).length
  return <div className="space-y-5">
    <PeriodHeader title={formatDate(from,locale,{day:'numeric',month:'short'})+' – '+formatDate(to,locale,{day:'numeric',month:'short',year:'numeric'})} onPrev={()=>setWeek(d=>addDays(d,-7))} onNext={()=>setWeek(d=>addDays(d,7))} onToday={()=>setWeek(startOfWeek(clockNow()))} right={USE_MOCKS && <Badge tone="demo">{t.common.demo}</Badge>}/>
    <Stats items={[{label:w.allChanges,value:data.loading?'—':list.length},{label:w.teacher,value:count('teacher'),color:'text-primary'},{label:w.room,value:count('room')},{label:w.cancellations,value:count('cancelled'),color:'text-error'}]}/>
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">{w.changes}</h2><div className="w-full sm:w-56"><Select aria-label={t.ui.status} value={kind} onChange={e=>setKind(e.target.value as ChangeKind|'all')}><option value="all">{w.allChanges}</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Select></div></div>
    {data.error?<ErrorState message={t.common.error} onRetry={data.reload}/>:data.loading?<SkeletonRows rows={5}/>:!shown.length?<Card className="p-5"><EmptyState icon={<CalendarDays/>} title={kind==='all'?w.noChanges:w.noData}/></Card>:<div className="space-y-3">
      {shown.map(({key,lesson:l,before,kinds})=><Card className="p-4 sm:p-5" key={key}>
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium text-muted">{formatDate(l.date,locale,{weekday:'long',day:'numeric',month:'long'})} · {l.pair} {w.pair} · {l.start}–{l.end}</p><div className="flex flex-wrap gap-2">{kinds.map(k=><Badge key={k} tone={k==='cancelled'?'error':'warning'}>{labels[k]}</Badge>)}</div></div>
        <h3 className="mt-2 text-lg font-semibold">{l.subject}</h3>
        {l.cancelled?<p className="mt-3 text-error">{w.cancelled}</p>:<div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          <div className="rounded-lg bg-bg p-3"><p className="mb-1 text-xs text-muted">{w.original}</p><p>{before?.subject??l.substitution?.originalSubject??l.subject}</p><p className="text-sm text-muted">{before?.teacher??l.substitution?.originalTeacher??'—'} · {w.room} {before?.room??'—'}</p></div>
          <ArrowRight className="hidden size-5 text-muted sm:block"/>
          <div className="rounded-lg border border-primary/20 bg-ice p-3"><p className="mb-1 text-xs text-primary">{w.updated}</p><p>{l.subject}</p><p className="text-sm text-muted">{l.teacher} · {w.room} {l.room}</p></div>
        </div>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">{l.substitution?.note&&<p className="flex gap-1.5 text-sm text-muted"><ArrowRightLeft className="size-4 shrink-0"/>{l.substitution.note}</p>}<ButtonLink variant="outline" size="sm" to={'/app/schedule?date='+l.date}>{w.openSchedule}</ButtonLink></div>
      </Card>)}
    </div>}
  </div>
}