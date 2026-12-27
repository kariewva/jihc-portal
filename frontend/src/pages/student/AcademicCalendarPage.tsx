import { worksForGroup } from '@/features/staff/publishedWork'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BookOpen, CalendarDays, ClipboardList, GraduationCap, CalendarHeart } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/locales'
import { weekdayShort } from '@/locales/enums'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { contentService } from '@/services/content.service'
import { USE_MOCKS } from '@/services/config'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { addDays, cn, formatDate, fromISODate, startOfWeek, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'
import { isSchoolDay } from '@/utils/schoolDays'
import { demoHomework, homeworkStatus, readSubmissions } from '@/features/study/model'
import { studyCopy } from '@/features/study/copy'
import { PeriodHeader } from '@/features/study/ui'
import { readBookings, storageKey, type Bookings } from '@/features/life/booking'

type Kind='exam'|'deadline'|'event'|'lesson'
type CalendarItem={id:string;date:string;time?:string;title:string;sub?:string;kind:Kind;href:string}
const icons={exam:GraduationCap,deadline:ClipboardList,event:CalendarHeart,lesson:BookOpen}
const colors={exam:'bg-error',deadline:'bg-warning',event:'bg-primary',lesson:'bg-success'}
export default function AcademicCalendarPage(){
  const {locale,t}=useI18n(),w=studyCopy[locale]
  const {user}=useAuth()
  const [params]=useSearchParams()
  const date=params.get('date')??''
  const initial=isSchoolDay(date)?fromISODate(date):clockNow()
  const [month,setMonth]=useState(()=>new Date(initial.getFullYear(),initial.getMonth(),1))
  const [selected,setSelected]=useState(isSchoolDay(date)?date:'')
  const [kind,setKind]=useState<Kind|'all'>('all')
  const [bookings,setBookings]=useState<Bookings>({})
  useEffect(()=>{const sync=()=>{try{setBookings(readBookings())}catch{setBookings({})}};sync();const changed=(e:StorageEvent)=>{if(!e.key||e.key===storageKey)sync()};window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed)},[])
  const today=toISODate(clockNow()),monthStart=toISODate(month),monthEnd=toISODate(new Date(month.getFullYear(),month.getMonth()+1,0))
  const from=toISODate(addDays(startOfWeek(month),-7)),to=toISODate(addDays(fromISODate(monthEnd),7))
  const schedule=useAsync(()=>academicService.getSchedule({from,to}),[from,to])
  const events=useAsync(()=>contentService.getEvents(),[])
  const submissions=USE_MOCKS&&user?readSubmissions(user.id):{}
  const lessons=(schedule.data??[]).filter(l=>!l.cancelled)
  const items:CalendarItem[]=[
    ...lessons.map(l=>({id:l.id,date:l.date,time:l.start,title:l.subject,sub:l.teacher+' · '+w.room+' '+l.room,kind:(l.type==='exam'?'exam':'lesson') as Kind,href:'/app/journal?date='+l.date+'&lesson='+encodeURIComponent(l.id)})),
    ...(USE_MOCKS?[...demoHomework(lessons,locale),...worksForGroup(user?.groupId,from,to)].filter(a=>homeworkStatus(a,submissions[a.id],today)!=='submitted').map(a=>({id:'hw-'+a.id,date:a.due,time:undefined,title:a.topic,sub:a.subject,kind:'deadline' as const,href:'/app/homework?id='+encodeURIComponent(a.id)})):[]),
    ...(events.data??[]).map(e=>({id:'event-'+e.id,date:e.date,time:e.time,title:e.title,sub:e.place+(user&&bookings[e.id]?.includes(user.id)?' · '+w.registered:''),kind:'event' as const,href:'/app/registration?event='+encodeURIComponent(e.id)})),
  ].sort((a,b)=>(a.date+(a.time??'23:59')).localeCompare(b.date+(b.time??'23:59')))
  const current=items.filter(i=>i.date>=monthStart&&i.date<=monthEnd&&(kind==='all'?i.kind!=='lesson':i.kind===kind))
  const byDay=new Map<string,CalendarItem[]>()
  current.forEach(i=>byDay.set(i.date,[...(byDay.get(i.date)??[]),i]))
  const offset=(month.getDay()+6)%7, days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate()
  const cells=[...Array.from({length:offset},()=>null),...Array.from({length:days},(_,i)=>toISODate(new Date(month.getFullYear(),month.getMonth(),i+1)))]
  const visible=selected?byDay.get(selected)??[]:current.filter(i=>monthEnd<today || i.date>=today)
  const move=(n:number)=>{setMonth(m=>new Date(m.getFullYear(),m.getMonth()+n,1));setSelected('')}
  const todayMonth=()=>{const d=clockNow();setMonth(new Date(d.getFullYear(),d.getMonth(),1));setSelected(isSchoolDay(today)?today:'')}
  const fail=schedule.error||events.error
  return <div className="space-y-5">
    <PeriodHeader title={formatDate(month,locale,{month:'long',year:'numeric'})} onPrev={()=>move(-1)} onNext={()=>move(1)} onToday={todayMonth} right={USE_MOCKS&&<Badge tone="demo">{t.common.demo}</Badge>}/>
    <div className="flex flex-wrap gap-2">{(['all','exam','deadline','event','lesson'] as const).map(k=><button key={k} aria-pressed={kind===k} onClick={()=>setKind(k)} className={cn('rounded-lg border px-3 py-2 text-sm',kind===k?'border-primary bg-ice text-primary':'border-line bg-surface text-muted')}>{k==='all'?w.all:w[k]}</button>)}</div>
    {fail&&<ErrorState message={t.common.error} onRetry={()=>{schedule.reload();events.reload()}}/>}
    <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <Card className="min-w-0 p-3 sm:p-5">
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted sm:text-sm">{weekdayShort[locale].map(d=><div key={d} className="py-2">{d}</div>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d,i)=>{if(!d)return <span key={'empty'+i}/>;const school=isSchoolDay(d),list=byDay.get(d)??[];return <button key={d} disabled={!school} aria-label={formatDate(d,locale,{day:'numeric',month:'long'})+' · '+list.length+' '+w.event} aria-pressed={selected===d} onClick={()=>setSelected(selected===d?'':d)} className={cn('relative flex h-14 min-w-0 flex-col items-center justify-start gap-1 rounded-md border border-line p-1.5 text-sm sm:h-20 sm:items-start sm:p-2',!school?'bg-bg text-faint cursor-default':selected===d?'border-primary bg-ice font-semibold text-primary':'hover:bg-line-soft',d===today&&'ring-1 ring-primary')}>
            <span className="tabular">{Number(d.slice(-2))}</span><div className="flex flex-wrap justify-center gap-0.5">{[...new Set(list.map(e=>e.kind))].map(k=><span key={k} className={cn('size-1.5 rounded-full',colors[k])}/>)}</div>{list.length>0&&<span className="hidden text-xs text-muted sm:block">{list.length}</span>}
          </button>})}
        </div><div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">{(['exam','deadline','event','lesson'] as const).map(k=><span key={k} className="flex items-center gap-1.5"><span className={cn('size-2 rounded-full',colors[k])}/>{w[k]}</span>)}</div><p className="mt-3 text-xs text-muted">{w.weekend}</p>
      </Card>
      <Card className="min-w-0 p-4 sm:p-5"><h2 className="flex items-center gap-2 font-semibold"><CalendarDays className="size-5 text-primary"/>{selected?formatDate(selected,locale,{day:'numeric',month:'long'}):w.upcomingEvents}</h2>
        {(schedule.loading||events.loading)?<SkeletonRows rows={4} className="mt-4"/>:!visible.length?<EmptyState title={w.noEvents}/>:<div className="mt-3 divide-y divide-line-soft">{visible.map(i=>{const Icon=icons[i.kind];return <div key={i.id} className="flex gap-3 py-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-bg"><Icon className="size-4 text-primary"/></span><div className="min-w-0 flex-1"><p className="text-xs text-muted">{formatDate(i.date,locale,{day:'numeric',month:'short'})}{i.time?' · '+i.time:''} · {w[i.kind]}</p><p className="mt-1 text-sm font-semibold break-words">{i.title}</p>{i.sub&&<p className="mt-1 text-xs text-muted">{i.sub}</p>}<ButtonLink className="mt-2" size="sm" variant="outline" to={i.href}>{i.kind==='event'?w.registration:w.details}</ButtonLink></div></div>})}</div>}
      </Card>
    </div>
  </div>
}