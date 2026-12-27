import { Fragment, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowRightLeft, CalendarDays, Coffee, MapPin, X, Moon, CalendarHeart, ClipboardList, BookOpenCheck, Megaphone } from 'lucide-react'
import type { Lesson } from '@/types'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { useNow } from '@/hooks/useNow'
import { useI18n } from '@/locales'
import { academicService } from '@/services/academic.service'
import { contentService } from '@/services/content.service'
import { activitiesService } from '@/services/activities.service'
import { spacesService } from '@/services/spaces.service'
import { USE_MOCKS } from '@/services/config'
import { Card } from '@/components/ui/Card'
import { ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { addDays, cn, formatDate, startOfWeek, toISODate, minutesOf } from '@/utils'
import { isSchoolDay } from '@/utils/schoolDays'
import { lunchBetween } from '@/utils/bells'
import { lessonStatus } from '@/features/schedule/lessonStatus'
import { demoHomework, readSubmissions, timetableChanges } from '@/features/study/model'
import { worksForGroup } from '@/features/staff/publishedWork'
import { studyCopy } from '@/features/study/copy'
import { overviewCopy } from '@/features/overview/copy'
import { academicNotices, homeAssignments, lessonsToday, nextStudyDate, recentGrades, upcomingEvents } from '@/features/overview/model'

function Surface({title,icon,to,label,children,className}:{title:string;icon?:ReactNode;to?:string;label?:string;children:ReactNode;className?:string}){
  return <Card className={cn('min-w-0 rounded-xl border border-line bg-surface shadow-none',className)}>
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-4 py-3 sm:px-5">
      <h3 className="flex min-w-0 items-center gap-2 text-[15px] font-semibold leading-snug text-ink">{icon&&<span className="shrink-0 text-muted [&_svg]:size-[17px]">{icon}</span>}{title}</h3>
      {to&&<Link to={to} className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline">{label}<ArrowRight className="size-3.5"/></Link>}
    </div>
    {children}
  </Card>
}
const Quiet=({children}:{children:ReactNode})=><p className="px-4 py-5 text-sm text-muted sm:px-5">{children}</p>
function Timetable({lessons,now}:{lessons:Lesson[];now:Date}){
  const {locale,t}=useI18n(),w=overviewCopy[locale]
  const active=lessons.filter(l=>!l.cancelled)
  return <ol className="divide-y divide-line-soft">
    {lessons.map((l,i)=>{
      const previous=lessons.slice(0,i).reverse().find(x=>!x.cancelled)
      const lunch=previous&&!l.cancelled?lunchBetween(l.course,previous.end,l.start):undefined
      const st=lessonStatus(l,active,now)
      const status=l.cancelled?w.cancelled:st==='now'?w.now:st==='next'?w.next:st==='lunch'?w.lunch:undefined
      return <Fragment key={l.id}>
        {lunch&&<li className="flex items-center gap-3 bg-bg px-4 py-2 text-xs text-muted sm:px-5"><Coffee className="size-4 shrink-0 text-primary"/><strong className="text-ink">{w.lunch}</strong><span className="tabular-nums">{lunch.start}–{lunch.end} · {minutesOf(lunch.end)-minutesOf(lunch.start)} {t.dashboard.min}</span></li>}
        <li className={cn('grid grid-cols-[68px_minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 sm:grid-cols-[104px_minmax(0,1fr)_minmax(0,0.65fr)_120px] sm:gap-5 sm:px-5',!l.cancelled&&(st==='now'||st==='lunch')&&'bg-ice/70 border-l-2 border-l-primary')}>
          <div className="text-xs tabular-nums leading-relaxed"><strong className={cn('block text-sm font-semibold',st==='done'?'text-muted':'text-ink')}>{l.start}</strong><span className="text-muted">{l.end}</span></div>
          <div className="min-w-0">
            <p className={cn('break-words text-[14px] font-semibold leading-snug',l.cancelled?'line-through text-muted':st==='done'?'text-muted':'text-ink')}>{l.subject}</p>
            <p className="mt-1 text-xs text-muted break-words sm:hidden">{l.teacher}</p>
            {l.lunch&&<p className="mt-1.5 flex items-center gap-1 text-xs text-primary"><Coffee className="size-3.5"/>{w.lunch} {l.lunch.start}–{l.lunch.end}</p>}
            {l.substitution&&!l.cancelled&&<p className="mt-1 text-xs font-medium text-warning">{l.substitution.note}</p>}
          </div>
          <p className="hidden break-words text-sm text-muted sm:block">{l.teacher}</p><div className="text-right text-xs text-muted">
            <span className="inline-flex items-center gap-1"><MapPin className="size-3 shrink-0"/>{l.room}</span>
            {status&&<span className={cn('mt-1 block font-medium',l.cancelled?'text-error':st==='now'?'text-primary':'text-muted')}>{status}</span>}
          </div>
        </li>
      </Fragment>
    })}
  </ol>
}
export default function StudentDashboard(){
  const {user}=useAuth(),{locale,t}=useI18n(),w=overviewCopy[locale],s=studyCopy[locale]
  const now=useNow(),today=toISODate(now),tomorrow=toISODate(addDays(now,1)),end=toISODate(addDays(now,7))
  const greetingKey='jihc.overview.greeting:'+(user?.id??'')+':'+today
  const [dismissed,setDismissed]=useState<string|null>(null)
  let hidden=dismissed===greetingKey
  try{hidden=hidden||localStorage.getItem(greetingKey)==='1'}catch{/* browser storage optional */}
  const closeGreeting=()=>{setDismissed(greetingKey);try{localStorage.setItem(greetingKey,'1')}catch{/* session fallback */}}
  const schedule=useAsync(()=>academicService.getSchedule({from:today,to:end}),[today,end])
  const regular=useAsync(()=>academicService.getSchedule({from:today,to:end,regular:true}),[today,end])
  const hwFrom=toISODate(addDays(startOfWeek(now),-21)),hwTo=toISODate(addDays(startOfWeek(now),18))
  const hw=useAsync(()=>USE_MOCKS?academicService.getSchedule({from:hwFrom,to:hwTo}):Promise.resolve([]),[hwFrom,hwTo])
  const grades=useAsync(()=>academicService.getGrades('sem-1'),[])
  const news=useAsync(()=>contentService.getAnnouncements({category:'all'}),[])
  const events=useAsync(()=>contentService.getEvents(),[])
  const activities=useAsync(()=>user?.groupId?activitiesService.getPlan({groupId:user.groupId,from:today,to:tomorrow}):Promise.resolve([]),[user?.groupId,today,tomorrow])
  const spaces=useAsync(()=>spacesService.getSpaces(),[])
  const day=lessonsToday(schedule.data??[],today),nextDate=nextStudyDate(schedule.data??[],today)
  const preview=day.length===0&&nextDate?lessonsToday(schedule.data??[],nextDate):[]
  const changes=regular.data&&schedule.data?timetableChanges(schedule.data,regular.data):[]
  const tasks=homeAssignments(USE_MOCKS?[...worksForGroup(user?.groupId,hwFrom,hwTo),...demoHomework(hw.data??[],locale)]:[],user?readSubmissions(user.id):{},today)
  const marks=recentGrades(grades.data??[]),notices=academicNotices(news.data??[]),upcoming=upcomingEvents(events.data??[],now)
  const evening=(activities.data??[]).filter(p=>p.date===today).sort((a,b)=>a.start.localeCompare(b.start))
  const next=(activities.data??[]).filter(p=>p.date===tomorrow).sort((a,b)=>a.start.localeCompare(b.start))
  const place=(p:(typeof evening)[number])=>p.place==='classroom'?t.plan.classroom:spaces.data?.find(x=>x.id===p.spaceId)?.name??t.plan.hiddenSpace
  const retrySchedule=()=>{schedule.reload();regular.reload()}
  return <div className="mx-auto max-w-[1240px] space-y-6 pb-5">
    {!hidden&&<div className="group flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-2.5">
      <p className="text-sm text-muted"><strong className="font-medium text-ink">{w.hello}{user?.firstName?', '+user.firstName:''}!</strong> <span className="ml-1">{user?.groupName}</span></p>
      <button type="button" className="rounded-md p-1.5 text-muted hover:bg-bg hover:text-ink focus-visible:opacity-100 focus-visible:outline-primary sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 [@media(hover:none)]:opacity-100" aria-label={w.dismiss} onClick={closeGreeting}><X className="size-4"/></button>
    </div>}
    <section aria-labelledby="student-academics" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="student-academics" className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{w.study}</h2>
        <p className="text-sm capitalize text-muted">{formatDate(today,locale,{weekday:'long',day:'numeric',month:'long'})}</p>
      </div>
          <Surface title={w.today} icon={<CalendarDays/>} to="/app/schedule" label={w.week} className="border-t-2 border-t-primary">
            {schedule.error?<ErrorState message={t.common.error} onRetry={schedule.reload}/>:schedule.loading?<SkeletonRows className="p-4" rows={4}/>:day.length?<Timetable lessons={day} now={now}/>:<>
              <div className="px-4 py-4 sm:px-5"><p className="font-semibold text-ink">{isSchoolDay(today)?w.noLessons:w.weekend}</p>{!isSchoolDay(today)&&<p className="mt-1 text-xs text-muted">{w.weekendHint}</p>}</div>
              {preview.length>0&&<div className="border-t border-line-soft"><p className="bg-bg px-4 py-2 text-xs font-medium text-muted sm:px-5">{w.nextDay} · {formatDate(nextDate!,locale,{weekday:'long',day:'numeric',month:'short'})}</p><Timetable lessons={preview} now={now}/></div>}
            </>}
          </Surface>
      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Surface title={w.changes} icon={<ArrowRightLeft/>} to="/app/substitutions" label={w.all}>
            {schedule.error||regular.error?<ErrorState message={t.common.error} onRetry={retrySchedule}/>:schedule.loading||regular.loading?<SkeletonRows className="p-4" rows={2}/>:!changes.length?<Quiet>{w.noChanges}</Quiet>:<ul className="divide-y divide-line-soft">{changes.slice(0,3).map(c=><li key={c.key} className="px-4 py-3 sm:px-5"><Link to="/app/substitutions" className="block hover:text-primary"><p className="text-xs text-muted">{formatDate(c.lesson.date,locale,{weekday:'short',day:'numeric',month:'short'})} · {c.lesson.start}</p><p className="mt-1 text-sm font-medium">{c.lesson.subject}</p><p className="mt-1 text-xs text-warning">{c.kinds.map(k=>({cancelled:s.cancelled,teacher:s.teacher,room:s.room,subject:s.subject,other:s.other})[k]).join(' · ')}{c.lesson.substitution?.note?' — '+c.lesson.substitution.note:''}</p></Link></li>)}</ul>}
          </Surface>
          <Surface title={w.homework} icon={<ClipboardList/>} to="/app/homework" label={w.all}>
            {!USE_MOCKS?<Quiet>{w.unavailable}</Quiet>:hw.error?<ErrorState message={t.common.error} onRetry={hw.reload}/>:hw.loading?<SkeletonRows className="p-4" rows={2}/>:<>
              <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2 text-xs text-muted sm:px-5"><span>{w.pending}: <strong className="text-ink tabular-nums">{tasks.pending.length}</strong></span>{tasks.overdue.length>0&&<span className="text-error">{w.overdue}: <strong>{tasks.overdue.length}</strong></span>}<span className="ml-auto text-faint">{w.demo}</span></div>
              {!tasks.preview.length?<Quiet>{w.noTasks}</Quiet>:<ul className="divide-y divide-line-soft border-t border-line-soft">{tasks.preview.map(a=><li key={a.id}><Link to={'/app/homework?id='+encodeURIComponent(a.id)} className="block px-4 py-3 hover:bg-bg sm:px-5"><p className="text-xs text-muted">{a.subject}</p><p className="mt-1 text-sm font-medium text-ink line-clamp-2">{a.topic}</p><p className={cn('mt-1 text-xs',a.due<today?'text-error':'text-muted')}>{a.due<today?w.overdue+' · ':a.due===today?w.todayDue+' · ':w.due+' '}{formatDate(a.due,locale,{day:'numeric',month:'short'})}</p></Link></li>)}</ul>}
            </>}
          </Surface>
          <Surface title={w.grades} icon={<BookOpenCheck/>} to="/app/grades" label={w.all}>
            {grades.error?<ErrorState message={t.common.error} onRetry={grades.reload}/>:grades.loading?<SkeletonRows className="p-4" rows={2}/>:!marks.length?<Quiet>{w.noGrades}</Quiet>:<ul className="divide-y divide-line-soft">{marks.map(g=><li key={g.id}><Link to="/app/grades" className="flex items-center gap-3 px-4 py-3 hover:bg-bg sm:px-5"><div className={cn('min-w-10 rounded-lg bg-bg px-2 py-1.5 text-center text-lg font-semibold tabular-nums',g.value/g.maxValue<.7?'text-error':'text-ink')}>{g.value}</div><div className="min-w-0 flex-1"><p className="text-sm font-medium leading-snug">{g.subject}</p><p className="mt-0.5 text-xs text-muted line-clamp-1">{g.title} · {formatDate(g.date,locale,{day:'numeric',month:'short'})}</p></div></Link></li>)}</ul>}
          </Surface>
      </div>
          <Surface title={w.announcements} icon={<Megaphone/>} to="/app/announcements" label={w.all}>
            {news.error?<ErrorState message={t.common.error} onRetry={news.reload}/>:news.loading?<SkeletonRows className="p-4" rows={2}/>:!notices.length?<Quiet>{w.noNews}</Quiet>:<ul className="divide-y divide-line-soft">{notices.map(a=><li key={a.id}><Link className="block px-4 py-3 hover:bg-bg sm:px-5" to={'/app/announcements?id='+encodeURIComponent(a.id)}><p className="flex flex-wrap items-center gap-2 text-xs text-muted">{(a.pinned||a.category==='important')&&<strong className="text-error">{w.important}</strong>}{formatDate(a.publishedAt,locale,{day:'numeric',month:'short'})}</p><p className="mt-1 font-medium leading-snug text-ink text-sm">{a.title}</p><p className="mt-1 line-clamp-1 text-xs text-muted">{a.excerpt}</p></Link></li>)}</ul>}
          </Surface>
    </section>
    <section aria-labelledby="student-life" className="space-y-3 border-t border-line pt-5">
      <div className="flex items-center justify-between gap-3"><h2 id="student-life" className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{w.life}</h2><Link to="/app/life" className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary">{w.viewLife}<ArrowRight className="size-4"/></Link></div>
      <div className="grid gap-4 md:grid-cols-2">
        <Surface title={w.evening} icon={<Moon/>} to="/app/activities" label={w.all}>
          {activities.error?<ErrorState message={t.common.error} onRetry={activities.reload}/>:activities.loading?<SkeletonRows className="p-4" rows={2}/>:<div className="space-y-2 px-4 py-3 sm:px-5">{!evening.length?<p className="py-2 text-sm text-muted">{w.noEvening}</p>:evening.slice(0,3).map(p=><div key={p.id} className="flex justify-between gap-3 border-b border-line-soft pb-2 last:border-0"><div><p className="text-sm font-medium">{t.spaces.activities[p.activity]}</p><p className="mt-1 text-xs text-muted">{place(p)}</p></div><p className="text-xs text-muted tabular-nums shrink-0">{p.start}–{p.end}</p></div>)}{next.length>0&&<p className="border-t border-line-soft pt-3 text-xs text-muted"><strong className="font-medium text-ink">{w.tomorrow}:</strong> {next.slice(0,2).map(p=>t.spaces.activities[p.activity]+' '+p.start).join(' · ')}</p>}</div>}
        </Surface>
        <Surface title={w.events} icon={<CalendarHeart/>} to="/app/registration" label={w.all}>
          {events.error?<ErrorState message={t.common.error} onRetry={events.reload}/>:events.loading?<SkeletonRows className="p-4" rows={2}/>:!upcoming.length?<Quiet>{w.noEvents}</Quiet>:<ul className="divide-y divide-line-soft">{upcoming.map(e=><li key={e.id}><Link to={'/app/registration?event='+encodeURIComponent(e.id)} className="flex items-center gap-3 px-4 py-3 hover:bg-bg sm:px-5"><div className="w-11 shrink-0 rounded-lg bg-ice py-1.5 text-center text-primary"><strong className="block text-lg leading-none tabular-nums">{Number(e.date.slice(8))}</strong><span className="text-[11px]">{formatDate(e.date,locale,{month:'short'})}</span></div><div className="min-w-0 flex-1"><p className="text-sm font-medium leading-snug">{e.title}</p><p className="mt-1 text-xs text-muted">{e.time} · {e.place}</p></div><ArrowRight className="size-4 shrink-0 text-faint"/></Link></li>)}</ul>}
        </Surface>
      </div>
    </section>
  </div>
}
