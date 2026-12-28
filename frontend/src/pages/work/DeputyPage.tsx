import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowRightLeft, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, DoorOpen, GraduationCap, Megaphone, RefreshCw, UserX } from 'lucide-react'
import type { Lesson } from '@/types'
import type { OpResult } from '@/core/routes'
import { isoDay, mondayOf, plusDays } from '@/core/kit'
import { clockNow } from '@/utils/clock'
import { Button, ButtonLink, IconButton } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Select, Field } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Loaded, useFormat, useL, useOp } from '@/features/work/ui'
import { cn } from '@/utils'
import { AbsenceForm, LessonForm, Timetable } from './WeekPage'

type Week = OpResult<'week'>
type Data = OpResult<'deputyOverview'>
type ChangeKind = 'substitute' | 'room'
const today = () => isoDay(clockNow())

export default function DeputyPage() {
  const L = useL()
  const { day } = useFormat()
  const [monday,setMonday] = useState(()=>mondayOf(today()))
  const [group,setGroup] = useState('')
  const [quick,setQuick] = useState<ChangeKind|null>(null)
  const [selected,setSelected] = useState<{lesson:Lesson;kind:ChangeKind}|null>(null)
  const [absence,setAbsence] = useState(false)
  const week = useOp('week',{monday})
  const overview = useOp('deputyOverview',{monday})
  const refresh = () => {week.reload();overview.reload()}
  const current = week.data?.monday === monday ? week.data : undefined
  const groups = [...new Set(current?.lessons.map(l=>l.groupName)??[])].sort((a,b)=>a.localeCompare(b,'ru',{numeric:true}))
  const picked = groups.includes(group)||group==='all' ? group : groups[0]??''
  const calendar = (value:string) => setMonday(value)
  const selectLesson = (lesson:Lesson,kind:ChangeKind='substitute') => {setQuick(null);setSelected({lesson,kind})}
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center gap-2">
      <Button icon={<ArrowRightLeft className="size-4"/>} onClick={()=>setQuick('substitute')} disabled={!current?.lessons.some(l=>l.date>=today()&&!l.cancelled)}>{L('Назначить замену','Ауыстыру тағайындау','Assign substitution')}</Button>
      <Button variant="outline" icon={<CalendarDays className="size-4"/>} onClick={()=>setQuick('room')} disabled={!current?.lessons.some(l=>l.date>=today())}>{L('Изменить расписание','Кестені өзгерту','Change timetable')}</Button>
      <ButtonLink variant="outline" icon={<Megaphone className="size-4"/>} to="/app/announcements?new=1">{L('Учебное объявление','Оқу хабарландыруы','Academic announcement')}</ButtonLink>
      <ButtonLink variant="outline" icon={<ClipboardList className="size-4"/>} to="/app/reports">{L('Сформировать отчёт','Есеп жасау','Create report')}</ButtonLink>
    </div>
    <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-semibold text-lg">{L('Расписание на неделю','Апта кестесі','Weekly timetable')}</h2><p className="text-sm text-muted">{L('Понедельник – пятница','Дүйсенбі – жұма','Monday – Friday')}</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-line">
            <IconButton label={L('Предыдущая неделя','Алдыңғы апта','Previous week')} onClick={()=>calendar(plusDays(monday,-7))}><ChevronLeft className="size-4"/></IconButton>
            <span className="font-medium text-sm whitespace-nowrap">{day(monday)} – {day(plusDays(monday,4))}</span>
            <IconButton label={L('Следующая неделя','Келесі апта','Next week')} onClick={()=>calendar(plusDays(monday,7))}><ChevronRight className="size-4"/></IconButton>
          </div>
          <Button size="sm" variant="ghost" onClick={()=>calendar(mondayOf(today()))}>{L('Эта неделя','Осы апта','This week')}</Button>
          <Select className="w-auto min-w-28" aria-label={L('Группа','Топ','Group')} value={picked} onChange={e=>setGroup(e.target.value)}><option value="all">{L('Все группы','Барлық топтар','All groups')}</option>{groups.map(g=><option key={g}>{g}</option>)}</Select>
        </div>
      </div>
      <Loaded state={week}>{w=>w.monday!==monday ? <p className="py-6 text-sm text-muted">{L('Загрузка недели…','Апта жүктелуде…','Loading week…')}</p> : <>
        <div className="my-3 flex flex-wrap items-center gap-2 text-xs">
          <Badge tone={w.confirmed?'success':w.blocking?'warning':'neutral'}>{w.confirmed?L('Подтверждена','Бекітілген','Confirmed'):L('Предварительная','Алдын ала','Preliminary')}</Badge>
          {w.blocking>0&&<span className="text-warning">{L(`Нерешённых конфликтов: ${w.blocking}`,`Шешілмеген: ${w.blocking}`,`Unresolved conflicts: ${w.blocking}`)}</span>}
          <span className="text-muted">{L('Нажмите на занятие, чтобы внести изменение','Өзгерту үшін сабақты басыңыз','Click a lesson to make a change')}</span>
        </div>
        {picked==='all'?<AllGroups week={w} groups={groups} onGroup={setGroup}/>:<Timetable compact lessons={w.lessons.filter(l=>l.groupName===picked)} monday={monday} canEdit onPick={selectLesson}/>}
        <div className="mt-3 flex justify-end"><Link className="flex items-center gap-1 text-sm font-medium text-primary hover:underline" to={`/app/week?monday=${monday}&group=${encodeURIComponent(picked)}`}>{L('Управление всей неделей','Аптаны басқару','Manage full week')}<ArrowRight className="size-4"/></Link></div>
      </>}</Loaded>
    </section>
    <Loaded state={overview}>{data=><Academic data={data}/>}</Loaded>
    <div className="grid gap-4 xl:grid-cols-2">
      <Loaded state={week}>{w=><Changes week={w} onPick={selectLesson}/>}</Loaded>
      <Loaded state={overview}>{data=><Absences data={data} onAdd={()=>setAbsence(true)}/>}</Loaded>
    </div>
    <Loaded state={overview}>{data=><RoomStatus data={data} onRefresh={overview.reload}/>}</Loaded>
    {quick&&current&&<LessonPicker key={`${quick}:${monday}`} week={current} kind={quick} onClose={()=>setQuick(null)} onPick={selectLesson}/>}
    {selected&&current&&<LessonForm key={selected.lesson.id} lesson={selected.lesson} initialKind={selected.kind} week={current} onClose={()=>setSelected(null)} onDone={refresh}/>}
    {absence&&current&&<AbsenceForm teachers={[...new Set(current.lessons.map(l=>l.teacher))].sort()} onClose={()=>setAbsence(false)} onDone={refresh}/>}
  </div>
}

function AllGroups({week,groups,onGroup}:{week:Week;groups:string[];onGroup:(name:string)=>void}){
  const L=useL();const {day}=useFormat()
  const days=Array.from({length:5},(_,i)=>plusDays(week.monday,i))
  return <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm text-left"><thead><tr className="border-b border-line text-muted"><th className="p-2">{L('Группа','Топ','Group')}</th>{days.map(d=><th className={cn('p-2 font-medium',d===today()&&'text-primary')} key={d}>{day(d)}</th>)}</tr></thead><tbody className="divide-y divide-line-soft">{groups.map(g=><tr key={g}><th className="p-2 font-medium"><button className="text-primary hover:underline" onClick={()=>onGroup(g)}>{g}</button></th>{days.map(d=>{const lessons=week.lessons.filter(l=>l.groupName===g&&l.date===d);const changes=lessons.filter(l=>l.cancelled||l.substitution).length;return <td key={d} className="p-2"><button onClick={()=>onGroup(g)} className="block w-full rounded-md bg-line-soft/60 p-2 text-left hover:bg-light"><span>{lessons.filter(l=>!l.cancelled).length} {L('пар','жұп','pairs')}</span>{changes>0&&<span className="block text-xs text-warning">{changes} {L('изм.','өзг.','changes')}</span>}</button></td>})}</tr>)}</tbody></table></div>
}

function Academic({data}:{data:Data}){
  const L=useL()
  return <div className="grid gap-3 sm:grid-cols-2">
    <Link to="/app/reports?dataset=grades" className="rounded-xl border border-line bg-surface p-4 hover:border-primary/50">
      <div className="flex items-center justify-between text-sm text-muted">{L('Успеваемость','Үлгерім','Academic performance')}<GraduationCap className="size-5 text-primary"/></div>
      <div className="mt-2 flex items-baseline gap-2"><strong className="text-2xl font-semibold tabular">{data.average??'—'}</strong><span className="text-xs text-muted">{L('средний балл','орташа балл','average grade')}</span></div>
      <p className="mt-2 flex items-center justify-between text-sm"><span className="text-muted">{L(`Ниже 70: ${data.lowGrades} студ.`,`70-тен төмен: ${data.lowGrades}`,`Below 70: ${data.lowGrades} students`)}</span><ArrowRight className="size-4 text-primary"/></p>
    </Link>
    <Link to="/app/reports?dataset=attendance" className="rounded-xl border border-line bg-surface p-4 hover:border-primary/50">
      <div className="flex items-center justify-between text-sm text-muted">{L('Посещаемость','Қатысу','Attendance')}<ClipboardList className="size-5 text-primary"/></div>
      <div className="mt-2 flex items-baseline gap-2"><strong className="text-2xl font-semibold tabular">{data.attendance===null?'—':`${data.attendance}%`}</strong><span className="text-xs text-muted">{L('в среднем по колледжу','колледж бойынша','college average')}</span></div>
      <p className="mt-2 flex items-center justify-between text-sm"><span className="text-muted">{L(`Пропустили от 15%: ${data.lowAttendance} студ.`,`15% және одан көп: ${data.lowAttendance}`,`Missed 15% or more: ${data.lowAttendance} students`)}</span><ArrowRight className="size-4 text-primary"/></p>
    </Link>
  </div>
}

function Changes({week,onPick}:{week:Week;onPick:(l:Lesson,kind?:ChangeKind)=>void}){
  const L=useL();const {day}=useFormat()
  const [showAll,setShowAll]=useState(false)
  const issues=week.issues.filter(i=>i.kind!=='hours')
  const resolved=week.lessons.filter(l=>l.substitution||l.cancelled)
  const rows=[...issues.map(i=>({lesson:i.lesson,kind:i.kind,reason:i.kind==='absent'?L('Нужна замена','Ауыстыру қажет','Substitution needed'):L('Конфликт расписания','Кесте қақтығысы','Timetable conflict'),needs:true})),...resolved.map(l=>({lesson:l,kind:'resolved' as const,reason:l.cancelled?L('Отменено','Болдырылмады','Cancelled'):l.substitution!.note,needs:false}))]
  return <section className="rounded-xl border border-line p-4 sm:p-5">
    <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{L('Замены и изменения','Ауыстырулар мен өзгерістер','Substitutions and changes')}</h2><Badge tone={issues.length?'warning':'neutral'}>{issues.length} {L('к решению','шешу керек','to resolve')}</Badge></div>
    {!rows.length&&<p className="py-4 text-sm text-muted">{L('На этой неделе изменений нет','Осы аптада өзгеріс жоқ','No changes this week')}</p>}
    <ul className="mt-2 divide-y divide-line">{rows.slice(0,showAll?undefined:4).map(({lesson:l,reason,needs,kind},i)=><li className="py-3" key={`${l.id}:${i}`}><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="font-medium text-sm">{l.groupName} · {l.subject}</p><p className="mt-1 text-xs text-muted">{day(l.date)} · {l.start} · {l.substitution?.originalTeacher ? `${l.substitution.originalTeacher} → ${l.teacher}` : l.teacher}</p><p className={cn('text-xs mt-1',needs?'text-warning':'text-muted')}>{reason}</p></div>{l.date>=today()&&needs&&<Button size="sm" variant="outline" onClick={()=>onPick(l,kind==='room'?'room':'substitute')}>{L('Решить','Шешу','Resolve')}</Button>}</div></li>)}</ul>
    {rows.length>4&&<button className="mt-2 text-sm font-medium text-primary" onClick={()=>setShowAll(v=>!v)}>{showAll?L('Свернуть','Жию','Show less'):L(`Все изменения (${rows.length})`,`Барлық өзгерістер (${rows.length})`,`All changes (${rows.length})`)}</button>}
  </section>
}

function Absences({data,onAdd}:{data:Data;onAdd:()=>void}){
  const L=useL();const {day}=useFormat()
  return <section className="rounded-xl border border-line p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold flex items-center gap-2"><UserX className="size-4 text-primary"/>{L('Отсутствующие преподаватели','Жоқ оқытушылар','Absent teachers')}</h2><Button size="sm" variant="outline" onClick={onAdd}>{L('Отметить','Белгілеу','Record absence')}</Button></div>
    <p className="mt-2 text-xs text-muted">{day(data.monday)} – {day(plusDays(data.monday,4))}</p>
    {!data.absences.length&&<p className="py-4 text-sm text-muted">{L('Отсутствия не зарегистрированы','Жоқтық тіркелмеген','No absences recorded')}</p>}
    <ul className="mt-2 divide-y divide-line">{data.absences.map(a=><li key={a.id} className="py-3"><p className="text-sm font-medium">{a.teacher}</p><p className="mt-1 text-xs text-muted">{day(a.from)} – {day(a.to)} · {a.reason}</p></li>)}</ul>
  </section>
}

function RoomStatus({data,onRefresh}:{data:Data;onRefresh:()=>void}){
  const L=useL();const {day}=useFormat();const [filter,setFilter]=useState('all')
  const names={free:L('Свободен','Бос','Free'),occupied:L('Занят','Бос емес','Occupied'),pending:L('Бронь на согласовании','Бронь келісілуде','Booking pending'),closed:L('Закрыт','Жабық','Closed')}
  const counts=Object.keys(names).map(status=>({status,count:data.rooms.filter(r=>r.status===status).length}))
  return <section className="rounded-xl border border-line p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold flex items-center gap-2"><DoorOpen className="size-4 text-primary"/>{L('Кабинеты сейчас','Кабинеттер қазір','Rooms now')}</h2><p className="text-xs text-muted mt-1">{day(data.date)} · {data.time} · {L('По расписанию и броням','Кесте және бронь бойынша','Timetable and bookings')}</p></div><div className="flex items-center gap-2"><IconButton label={L('Обновить занятость','Жаңарту','Refresh availability')} onClick={onRefresh}><RefreshCw className="size-4"/></IconButton><ButtonLink variant="outline" size="sm" to="/app/rooms">{L('Все кабинеты','Барлық кабинеттер','All rooms')}</ButtonLink></div></div>
    <div className="mt-4 flex flex-wrap gap-2">{counts.map(({status,count})=><button key={status} aria-pressed={filter===status} onClick={()=>setFilter(v=>v===status?'all':status)} disabled={!count} className={cn('rounded-lg border px-3 py-2 text-sm disabled:opacity-50',filter===status?'border-primary bg-ice text-deep':'border-line hover:bg-line-soft')}><b className="mr-1 tabular">{count}</b>{names[status as keyof typeof names]}</button>)}</div>
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">{data.rooms.filter(r=>filter==='all'||r.status===filter).map(r=><Link key={r.id} to={`/app/rooms?room=${encodeURIComponent(r.id)}`} className="min-w-0 rounded-lg border border-line px-3 py-2.5 hover:border-primary/40"><p className="text-sm font-medium truncate">{r.name}</p><p className={cn('text-xs mt-1',r.status==='free'?'text-success':r.status==='occupied'||r.status==='pending'?'text-warning':'text-muted')}>{names[r.status as keyof typeof names]}{r.until?` · ${r.until}`:''}</p>{r.detail&&<p className="text-xs text-muted truncate mt-1">{r.detail}</p>}</Link>)}</div>
  </section>
}

function LessonPicker({week,kind,onClose,onPick}:{week:Week;kind:ChangeKind;onClose:()=>void;onPick:(l:Lesson,kind:ChangeKind)=>void}){
  const L=useL();const {day}=useFormat()
  const lessons=week.lessons.filter(l=>l.date>=today()&&(kind==='room'||!l.cancelled))
  const dates=[...new Set(lessons.map(l=>l.date))]
  const urgent=kind==='substitute'?week.issues.find(i=>i.kind==='absent'&&i.lesson.date>=today()):undefined
  const first=urgent&&urgent.kind==='absent'?urgent.lesson:undefined
  const [date,setDate]=useState(first?.date??dates[0]??'')
  const [group,setGroup]=useState(first?.groupName??'')
  const [id,setId]=useState(first?.id??'')
  const shown=lessons.filter(l=>l.date===date&&(!group||l.groupName===group))
  const chosen=shown.find(l=>l.id===id)??shown[0]
  return <Modal open onClose={onClose} title={kind==='substitute'?L('Назначить замену','Ауыстыру тағайындау','Assign substitution'):L('Изменить расписание','Кестені өзгерту','Change timetable')}>
    <div className="space-y-4"><Field label={L('Дата','Күні','Date')} htmlFor="dp-date"><Select id="dp-date" value={date} onChange={e=>{setDate(e.target.value);setId('')}}>{dates.map(d=><option key={d} value={d}>{day(d)}</option>)}</Select></Field>
    <Field label={L('Группа','Топ','Group')} htmlFor="dp-group"><Select id="dp-group" value={group} onChange={e=>{setGroup(e.target.value);setId('')}}><option value="">{L('Все группы','Барлық топтар','All groups')}</option>{[...new Set(lessons.map(l=>l.groupName))].sort().map(g=><option key={g}>{g}</option>)}</Select></Field>
    <Field label={L('Занятие','Сабақ','Lesson')} htmlFor="dp-lesson"><Select id="dp-lesson" value={chosen?.id??''} onChange={e=>setId(e.target.value)}>{!shown.length&&<option value="">{L('Нет занятий','Сабақ жоқ','No lessons')}</option>}{shown.map(l=><option key={l.id} value={l.id}>{l.start} · {l.groupName} · {l.subject}</option>)}</Select></Field>
    <Button disabled={!chosen} onClick={()=>chosen&&onPick(chosen,kind)}>{L('Продолжить','Жалғастыру','Continue')}</Button>{kind==='room'&&<ButtonLink variant="outline" to={`/app/week?monday=${week.monday}`}>{L('Загрузить новое расписание','Жаңа кесте жүктеу','Import timetable')}</ButtonLink>}</div>
  </Modal>
}
