import { useMemo, useState } from 'react'
import { ArrowRight, CalendarDays, ClipboardCheck, MessageSquare, Search, Users } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Input, Select } from '@/components/ui/Input'
import { ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { useL, useOp, Table } from '@/features/work/ui'
import { useI18n } from '@/locales'
import { attendanceLabel } from '@/locales/enums'
import { useNow } from '@/hooks/useNow'
import { cn, formatDate, fromISODate, toISODate } from '@/utils'
import { isSchoolDay } from '@/utils/schoolDays'
import { dailyMarks, dailySummary, demoStudentAverages, groupMetrics, studentMetrics } from '@/features/overview/curator'
import { USE_MOCKS } from '@/services/config'
import { demoMarksForGroup, demoScoresForGroup } from '@/features/staff/academicEdits'
import { buildFullSeed } from '@/core/seedStudy'
import type { OpResult } from '@/core/routes'
import type { AsyncState } from '@/hooks/useAsync'
import type { ReactNode } from 'react'

type Props = {
  rows: OpResult<'curatorGroup'>
  appeals: AsyncState<OpResult<'appeals'>>
  selectedGroup: string
  onGroup: (name: string) => void
  openStudents: () => void
  openAppeals: () => void
}

function Panel({ title, icon, action, children }: {title:string;icon:ReactNode;action?:ReactNode;children:ReactNode}) {
  return <Card className="min-w-0 rounded-xl border border-line bg-surface shadow-none">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-4 py-3 sm:px-5">
      <h3 className="flex items-center gap-2 text-[15px] font-semibold">{icon}{title}</h3>{action}
    </div>
    {children}
  </Card>
}
const linkClass='inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline'
const dateText = (n: number | null, digits: number) => n === null ? '—' : n.toFixed(digits)

export default function CuratorOverview({rows, appeals, selectedGroup, onGroup, openStudents, openAppeals}:Props) {
  const L = useL()
  const { locale, t } = useI18n()
  const today = toISODate(useNow())
  const names = [...new Set(rows.map(r=>r.groupName))].filter(Boolean).sort()
  const name = names.includes(selectedGroup) ? selectedGroup : names[0] ?? ''
  const scoped = rows.filter(r=>r.groupName===name)
  const [query, setQuery] = useState('')
  const [order, setOrder] = useState('name')
  const schedule = useOp('mySchedule',{from:today,to:today,groupName:name},!name)
  const day = (schedule.data ?? []).filter(l=>l.date===today&&l.groupName===name).sort((a,b)=>a.start.localeCompare(b.start))
  const live = day.filter(l=>!l.cancelled)
  const ready = !schedule.loading && !schedule.error && !!name
  const edits = USE_MOCKS && scoped[0]?.groupId ? demoMarksForGroup(scoped[0].groupId,today) : []
  const demo = useMemo(()=>USE_MOCKS?buildFullSeed(fromISODate(today)).grades:[],[today])
  const scores = USE_MOCKS && scoped[0]?.groupId ? demoScoresForGroup(scoped[0].groupId) : []
  const academicRows = scoped.map(r=>USE_MOCKS?{...r, academic:{subjectAverages:demoStudentAverages(demo.filter(g=>g.groupId===r.groupId),scores,r.studentId,today),marks:r.academic?.marks??[]}}:r)
  const metrics = groupMetrics(academicRows)
  const markedAvailable = academicRows.every(r=>r.academic !== undefined)
  const students = academicRows.map(r=>({ ...r, metrics: studentMetrics(r.academic), daily: dailyMarks(r.academic?.marks??[], edits.filter(m=>m.studentId===r.studentId), day) }))
  const stats = dailySummary(students.map(r=>r.daily),day)
  const ids = new Set(scoped.map(r=>r.studentId))
  const requests = (appeals.data??[]).filter(a=>ids.has(a.studentId)&&a.status==='new')
  const shown = students.filter(r=>r.fullName.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>order==='average'?(a.metrics.average??101)-(b.metrics.average??101):order==='attendance'?b.daily.filter(m=>m.status==='absent').length-a.daily.filter(m=>m.status==='absent').length:a.fullName.localeCompare(b.fullName))
  const unavailable = L('Данные пока недоступны','Деректер әзірге қолжетімсіз','Data is not available yet')
  if(!names.length) return <p className="py-6 text-sm text-muted">{L('Нет закреплённых студентов','Бекітілген студенттер жоқ','No assigned students')}</p>
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-semibold tracking-tight">{L('Моя группа','Менің тобым','My group')} {name}</h2><p className="mt-1 text-xs text-muted first-letter:uppercase">{formatDate(today,locale,{weekday:'long',day:'numeric',month:'long'})}</p></div>
      {names.length>1&&<div className="w-full sm:w-44"><Select aria-label={L('Группа','Топ','Group')} value={name} onChange={e=>onGroup(e.target.value)}>{names.map(g=><option key={g}>{g}</option>)}</Select></div>}
    </div>
    <Card className="rounded-xl border border-line bg-surface shadow-none">
      <dl className="grid grid-cols-2 divide-x-0 md:grid-cols-4 md:divide-x md:divide-line-soft">
        {[
          [L('Студентов','Студенттер','Students'),scoped.length],
          [L('Средний балл','Орташа балл','Average score'),dateText(metrics.average,1)],
          [L('Средний GPA · демо','Орташа GPA · демо','Average GPA · demo'),dateText(metrics.gpa,2)],
          [L('Новые обращения','Жаңа өтініштер','New requests'),appeals.loading||appeals.error?'—':requests.length],
        ].map(([label,value])=><div key={label} className="px-4 py-4 sm:px-5"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd></div>)}
      </dl>
      <p className="border-t border-line-soft px-4 py-2.5 text-xs text-muted sm:px-5">{L('Текущий семестр: '+metrics.graded+' из '+scoped.length+' студентов с оценками. GPA — среднее по предметам без учёта кредитов; шкала предварительная.','Ағымдағы семестр: '+scoped.length+' студенттің '+metrics.graded+'-інде баға бар. GPA кредиттерсіз есептеледі; шкала алдын ала.','Current semester: '+metrics.graded+' of '+scoped.length+' students have grades. GPA is the mean across subjects without credit weighting; scale is provisional.')}</p>
    </Card>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel title={L('Расписание на сегодня','Бүгінгі сабақ кестесі','Today’s timetable')} icon={<CalendarDays className="size-[17px] text-muted"/>}>
        {schedule.error?<ErrorState message={t.common.error} onRetry={schedule.reload}/>:schedule.loading?<SkeletonRows className="p-4" rows={3}/>:!day.length?<p className="px-4 py-5 text-sm text-muted sm:px-5">{isSchoolDay(today)?L('Сегодня занятий нет','Бүгін сабақ жоқ','No classes today'):L('Сегодня выходной','Бүгін демалыс','Today is a day off')}</p>:
        <ol className="divide-y divide-line-soft">{day.map(l=><li key={l.id} className="grid grid-cols-[66px_minmax(0,1fr)_auto] items-start gap-2 px-4 py-2.5 sm:px-5">
          <p className="text-xs tabular-nums"><strong className="block text-sm">{l.start}</strong><span className="text-muted">{l.end}</span></p><div className="min-w-0"><p className={cn('text-sm font-medium break-words',l.cancelled&&'line-through text-muted')}>{l.subject}</p><p className="mt-1 text-xs text-muted">{l.teacher}</p>{l.substitution&&!l.cancelled&&<p className="text-xs text-warning">{l.substitution.note}</p>}</div><div className="text-right text-xs text-muted">{l.room}{l.cancelled&&<p className="mt-1 text-error">{L('Отменена','Болдырылмады','Cancelled')}</p>}</div>
        </li>)}</ol>}
      </Panel>
      <Panel title={L('Посещаемость сегодня','Бүгінгі қатысу','Attendance today')} icon={<ClipboardCheck className="size-[17px] text-muted"/>}>
        {!ready?<p className="px-4 py-5 text-sm text-muted sm:px-5">{schedule.error?unavailable:L('Загрузка расписания…','Кесте жүктелуде…','Loading timetable…')}</p>:!markedAvailable?<p className="px-4 py-5 text-sm text-muted sm:px-5">{unavailable}</p>:!live.length?<p className="px-4 py-5 text-sm text-muted sm:px-5">{L('Нет занятий для отметки','Белгілейтін сабақ жоқ','No lessons to mark')}</p>:
        <div className="space-y-3 px-4 py-4 sm:px-5">
          <div className="flex justify-between gap-2 text-xs text-muted"><span>{L('Отметки по всем парам дня','Күндегі барлық сабақ белгілері','Marks across all lessons today')}</span><strong className="tabular-nums text-ink">{stats.marked} / {stats.expected}</strong></div>
          <div role="progressbar" aria-label={L('Заполнение посещаемости','Қатысу белгілерінің толтырылуы','Attendance completion')} aria-valuemin={0} aria-valuemax={stats.expected} aria-valuenow={stats.marked} className="h-1.5 overflow-hidden rounded-full bg-line-soft"><div className="h-full rounded-full bg-primary" style={{width:stats.expected?stats.marked/stats.expected*100+'%':'0%'}}/></div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {(['present','absent','late','excused'] as const).map(status=><div className="flex items-center justify-between gap-2" key={status}><dt className="text-xs text-muted">{attendanceLabel[locale][status]}</dt><dd className={cn('font-semibold tabular-nums',status==='absent'&&stats[status]>0?'text-error':status==='late'&&stats[status]>0?'text-warning':'text-ink')}>{stats[status]}</dd></div>)}
          </dl>
          <p className="border-t border-line-soft pt-2 text-xs text-muted">{L('Не отмечено: ','Белгіленбеген: ','Unmarked: ')}{stats.unmarked}. {L('Отсутствие отметки не считается пропуском.','Белгі жоқ болса, сабақ босатылды деп есептелмейді.','An unmarked lesson is not an absence.')}</p>
        </div>}
      </Panel>
    </div>
    <Panel title={L('Новые обращения','Жаңа өтініштер','New requests')} icon={<MessageSquare className="size-[17px] text-muted"/>} action={<button type="button" className={linkClass} onClick={()=>{onGroup(name);openAppeals()}}>{L('Все обращения','Барлық өтініштер','All requests')}<ArrowRight className="size-3.5"/></button>}>
      {appeals.error?<ErrorState message={t.common.error} onRetry={appeals.reload}/>:appeals.loading?<SkeletonRows className="p-4" rows={2}/>:!requests.length?<p className="px-4 py-4 text-sm text-muted sm:px-5">{L('Новых обращений нет','Жаңа өтініштер жоқ','No new requests')}</p>:
        <ul className="divide-y divide-line-soft">{requests.slice(0,2).map(a=><li key={a.id} className="px-4 py-3 sm:px-5"><button type="button" className="block w-full text-left hover:text-primary" onClick={()=>{onGroup(name);openAppeals()}}><span className="text-xs text-muted">{a.fullName} · {formatDate(a.createdAt,locale,{day:'numeric',month:'short'})}</span><span className="mt-1 block line-clamp-2 text-sm font-medium">{a.body}</span></button></li>)}</ul>}
    </Panel>
    <Panel title={L('Студенты группы','Топ студенттері','Group students')} icon={<Users className="size-[17px] text-muted"/>} action={<button type="button" className={linkClass} onClick={()=>{onGroup(name);openStudents()}}>{L('Подробнее','Толығырақ','Details')}<ArrowRight className="size-3.5"/></button>}>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-5">
        <div className="min-w-0 flex-1"><Input icon={<Search/>} value={query} onChange={e=>setQuery(e.target.value)} placeholder={L('Найти студента','Студентті табу','Find a student')} aria-label={L('Найти студента','Студентті табу','Find a student')}/></div>
        <div className="w-full sm:w-48"><Select aria-label={L('Сортировка','Сұрыптау','Sort')} value={order} onChange={e=>setOrder(e.target.value)}><option value="name">{L('По имени','Аты бойынша','Name')}</option><option value="average">{L('По среднему баллу','Орташа балл бойынша','Average score')}</option><option value="attendance">{L('По пропускам сегодня','Бүгінгі босатулар бойынша','Absences today')}</option></Select></div>
      </div>
      <div className="px-4 pb-3 sm:px-5">
        <Table stack head={[L('Студент','Студент','Student'),L('Балл','Балл','Score'),'GPA',L('Отметки сегодня','Бүгінгі белгілер','Marks today')]}>
          {shown.map(r=><tr key={r.studentId}>
            <td className="font-medium">{r.fullName}</td>
            <td className={cn('tabular-nums',r.metrics.average!==null&&r.metrics.average<70&&'text-error font-medium')}><span className="font-normal text-muted sm:hidden">{L('Балл','Балл','Score')} </span>{dateText(r.metrics.average,1)}</td>
            <td className="tabular-nums"><span className="text-muted sm:hidden">GPA </span>{dateText(r.metrics.gpa,2)}</td>
            <td className="max-sm:ml-auto">{!ready||!markedAvailable||!live.length?'—':<div className="flex flex-wrap items-center gap-1.5">{live.map(l=>{const m=r.daily.find(x=>x.pair===l.pair&&x.subjectId===l.subjectId);const label=m?attendanceLabel[locale][m.status]:L('Не отмечено','Белгіленбеген','Unmarked');return <span key={l.id} title={l.pair+' · '+l.subject+' · '+label} aria-label={l.pair+' · '+l.subject+' · '+label} className={cn('inline-flex size-7 items-center justify-center rounded-md border text-xs font-medium tabular-nums',!m?'border-line text-faint':m.status==='absent'?'border-error/30 bg-error/10 text-error':m.status==='late'?'border-warning/30 bg-warning/10 text-warning':m.status==='excused'?'border-line bg-bg text-muted':'border-primary/25 bg-ice text-primary')}>{l.pair}</span>})}</div>}</td>
          </tr>)}
        </Table>
        {!shown.length&&<p className="py-4 text-sm text-muted">{L('Ничего не найдено','Ештеңе табылмады','No matching students')}</p>}
        {ready&&markedAvailable&&live.length>0&&<p className="mt-3 text-xs text-muted">{L('Номер пары: синий — присутствовал, красный — пропуск, жёлтый — опоздание, серый фон — уважительная причина, пустой — нет отметки.','Сабақ нөмірі: көк — қатысты, қызыл — босатты, сары — кешікті, сұр — дәлелді, бос — белгі жоқ.','Period number: blue — present, red — absent, yellow — late, gray — excused, outline — unmarked.')}</p>}
      </div>
    </Panel>
  </div>
}
