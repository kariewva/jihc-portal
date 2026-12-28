import { useState, type ReactNode } from 'react'
import { ArrowRight, CalendarDays, ClipboardCheck, DoorOpen, Megaphone, MessageSquare, Search, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Booking, Group, GroupBusy, PlannedActivity, Space, Student } from '@/types'
import type { OpResult } from '@/core/routes'
import type { AsyncState } from '@/hooks/useAsync'
import { Card } from '@/components/ui/Card'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { useAsync } from '@/hooks/useAsync'
import { useNow } from '@/hooks/useNow'
import { activitiesService } from '@/services/activities.service'
import { spacesService } from '@/services/spaces.service'
import { tutorService } from '@/services/tutor.service'
import { lifeService } from '@/services/life.service'
import { call } from '@/services/core.service'
import { InvitationsCard } from '@/features/spaces/InvitationsCard'
import { Loaded, useAct, useL, useOp } from '@/features/work/ui'
import { useI18n } from '@/locales'
import { useAuth } from '@/features/auth/AuthProvider'
import { addDays, cn, formatDate, startOfWeek, toISODate } from '@/utils'
import { findConflicts } from '@/utils/conflicts'
import { eveningCounts } from '@/features/tutor/overview'

interface Desk {
  groups: Group[]
  roster: Student[]
  plan: PlannedActivity[]
  busy: GroupBusy[]
  bookings: Booking[]
  spaces: Space[]
}
async function loadDesk(from: string, to: string, today: string, horizon: string): Promise<Desk> {
  const groups = await tutorService.getTutorGroups()
  const ids = groups.map(g => g.id)
  const [plans, rosters, busy, bookings, spaces] = await Promise.all([
    Promise.all(ids.map(groupId => activitiesService.getPlan({ groupId, from, to }))),
    Promise.all(ids.map(id => call('groupStudents', { id }))),
    ids.length ? spacesService.getGroupBusy({ groupIds: ids, from, to }) : Promise.resolve([]),
    spacesService.getBookings({ from: today, to: horizon }),
    spacesService.getSpaces(),
  ])
  return { groups, roster: rosters.flat(), plan: plans.flat(), busy, bookings, spaces }
}
const linkClass = 'inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline'
function Panel({title, icon, action, children}: {title:string;icon:ReactNode;action?:ReactNode;children:ReactNode}) {
  return <Card className="min-w-0 rounded-xl border border-line bg-surface shadow-none">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-4 py-3 sm:px-5">
      <h3 className="flex items-center gap-2 text-[15px] font-semibold">{icon}{title}</h3>{action}
    </div>{children}
  </Card>
}
function Go({to, children}: {to:string; children:ReactNode}) {
  return <Link to={to} className={linkClass}>{children}<ArrowRight className="size-3.5"/></Link>
}
const iconClass = 'size-[17px] text-muted'
const emptyClass = 'px-4 py-4 text-sm text-muted sm:px-5'
type Appeal = OpResult<'appeals'>[number]

export default function TutorPage() {
  const { t, locale } = useI18n()
  const L = useL()
  const { user } = useAuth()
  const now = useNow()
  const today = toISODate(now)
  const from = toISODate(startOfWeek(now))
  const horizon = toISODate(addDays(now, 13))
  const desk = useAsync(() => loadDesk(from, horizon, today, horizon), [from, today, user?.id])
  const day = useOp('dormDay', { day: today })
  const rooms = useOp('roomBookings')
  const appeals = useOp('appeals')
  const channel = user?.gender === 'male' ? 'boys' : user?.gender === 'female' ? 'girls' : undefined
  const community = channel === 'boys' ? 'JIHC Boys' : 'JIHC Girls'
  const posts = useAsync(() => channel ? lifeService.getPosts('all', channel) : Promise.resolve([]), [channel,user?.id])
  const { act, busy } = useAct(appeals.reload)
  const [answer, setAnswer] = useState<Appeal|null>(null)
  const [reply, setReply] = useState('')
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<string[]>([])
  const [history, setHistory] = useState(false)
  const [quick, setQuick] = useState<'attendance'|'booking'|null>(null)
  const d = desk.data
  const groups = d?.groups ?? []
  const roster = (d?.roster ?? []).filter(s => !!user?.gender && s.gender === user.gender)
  const marks = day.data ?? []
  const counts = eveningCounts(marks)
  const requests = (appeals.data ?? []).filter(a => a.topic === 'dorm')
  const newRequests = requests.filter(a => a.status === 'new')
  const nowTime = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Almaty',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now)
  const mine = (d?.bookings ?? []).filter(b => b.bookedById === user?.id && (b.date > today || b.date === today && b.end > nowTime))
  const roomMine = (rooms.data?.mine ?? []).filter(b => (b.status==='approved'||b.status==='pending') && (b.date>today || b.date===today&&b.end>nowTime))
  const spaceName = (id?:string) => d?.spaces.find(s=>s.id===id)?.name ?? t.plan.hiddenSpace
  const plans = (d?.plan ?? []).filter(p => !p.gender || p.gender === user?.gender)
  const on = (id:string) => plans.filter(p=>p.groupId===id&&p.date===today).sort((a,b)=>a.start.localeCompare(b.start))
  const short = (iso:string) => formatDate(iso,locale,{day:'numeric',month:'short'})
  const markLabel = (status:string|null|undefined) => status==='present'?L('На месте','Орнында','Present'):status==='absent'?L('Отсутствует','Жоқ','Absent'):L('Не отмечено','Белгіленбеген','Unmarked')
  const pendingLabel = L('Ожидает согласования','Келісуді күтуде','Awaiting approval')
  const openAnswer = (a:Appeal) => {setAnswer(a);setReply('')}
  const noData = L('Данные пока недоступны','Деректер әзірге қолжетімсіз','Data not available yet')
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-semibold tracking-tight">{L('Мой вечерний день','Менің кешкі күнім','My evening')}</h2><p className="mt-1 text-xs text-muted first-letter:uppercase">{formatDate(today,locale,{weekday:'long',day:'numeric',month:'long'})}</p></div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={()=>setQuick('attendance')}>{L('Отметить посещаемость','Қатысуды белгілеу','Mark attendance')}</Button>
        <Button size="sm" variant="outline" onClick={()=>setQuick('booking')}>{L('Забронировать помещение','Бөлме брондау','Book a room')}</Button>
        <ButtonLink to="/app/activities" size="sm" variant="outline">{L('Запланировать активность','Іс-шара жоспарлау','Plan activity')}</ButtonLink>
      </div>
    </div>
    <Card className="rounded-xl border border-line bg-surface shadow-none">
      <dl className="grid grid-cols-2 md:grid-cols-4 md:divide-x md:divide-line-soft">
        {[[L('Мои группы','Менің топтарым','My groups'),desk.loading||desk.error?'—':groups.length],
          [L('Студенты под опекой','Қамқорлықтағы студенттер','Assigned students'),desk.loading||desk.error?'—':roster.length],
          [L('Живут в общежитии','Жатақханада тұрады','Dorm residents'),day.loading||day.error?'—':marks.length],
          [L('Новые обращения','Жаңа өтініштер','New requests'),appeals.loading||appeals.error?'—':newRequests.length]].map(([label,value])=><div key={label} className="px-4 py-4 sm:px-5"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd></div>)}
      </dl>
    </Card>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel title={L('Вечерняя посещаемость','Кешкі қатысу','Evening attendance')} icon={<ClipboardCheck className={iconClass}/>} action={<Go to="/app/dorm">{L('Открыть отметку','Белгілеуді ашу','Open check')}</Go>}>
        {day.error?<ErrorState message={t.common.error} onRetry={day.reload}/>:day.loading?<SkeletonRows className="p-4" rows={3}/>:!marks.length?<p className={emptyClass}>{L('Нет закреплённых проживающих','Бекітілген тұрғындар жоқ','No assigned residents')}</p>:<div className="space-y-3 px-4 py-4 sm:px-5">
          <div className="flex justify-between gap-2 text-xs text-muted"><span>{L('Сохранено отметок','Сақталған белгілер','Saved marks')}</span><strong className="text-ink tabular-nums">{counts.marked} / {counts.total}</strong></div>
          <div role="progressbar" aria-label={L('Заполнение отметки','Белгілеу барысы','Check completion')} aria-valuemin={0} aria-valuemax={counts.total} aria-valuenow={counts.marked} className="h-1.5 overflow-hidden rounded-full bg-line-soft"><div className="h-full bg-primary" style={{width:counts.marked/counts.total*100+'%'}}/></div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {[[L('На месте','Орнында','Present'),counts.present],[L('Отсутствуют','Жоқ','Absent'),counts.absent],[L('Не отмечено','Белгіленбеген','Unmarked'),counts.unmarked],[L('Отпуск домой','Үйге демалыс','On leave'),counts.away]].map(([label,value])=><div key={label} className="flex justify-between gap-2"><dt className="text-xs text-muted">{label}</dt><dd className="font-semibold tabular-nums">{value}</dd></div>)}
          </dl><p className="border-t border-line-soft pt-2 text-xs text-muted">{L('Отпуск показывается отдельно. Без отметки студент не считается присутствующим или отсутствующим.','Үйге демалыс бөлек көрсетіледі. Белгі болмаса, студент келді не келмеді деп есептелмейді.','Leave is shown separately; an unmarked resident is not counted as present or absent.')}</p>
        </div>}
      </Panel>
      <Panel title={L('Активности на сегодня','Бүгінгі іс-шаралар','Today’s activities')} icon={<CalendarDays className={iconClass}/>} action={<Go to="/app/activities">{L('Весь план','Бүкіл жоспар','Full plan')}</Go>}>
        {desk.error?<ErrorState message={t.common.error} onRetry={desk.reload}/>:desk.loading?<SkeletonRows className="p-4" rows={3}/>:!groups.length?<p className={emptyClass}>{L('Нет закреплённых групп','Бекітілген топтар жоқ','No assigned groups')}</p>:<ul className="divide-y divide-line-soft">{groups.map(g=><li key={g.id} className="grid grid-cols-[52px_minmax(0,1fr)] gap-2 px-4 py-3 sm:px-5"><span className="text-sm font-semibold">{g.name}</span><div className="min-w-0">{on(g.id).length?on(g.id).map(p=><div key={p.id} className="mb-1 last:mb-0"><p className="text-sm font-medium"><span className="tabular-nums">{p.start}–{p.end}</span> · {t.spaces.activities[p.activity]}</p><p className="text-xs text-muted">{p.place==='classroom'?t.plan.classroom:spaceName(p.spaceId)}{p.pending?' · '+pendingLabel:''}</p>{findConflicts({...p,groupIds:[p.groupId]},d?.busy??[]).warnings.length>0&&<Link to={'/app/activities?group='+g.id} className="text-xs text-warning hover:underline">{L('Проверить пересечения','Қиылысуларды тексеру','Review conflicts')}</Link>}</div>):<div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">{L('Не запланировано','Жоспарланбаған','Not planned')}<Go to={'/app/activities?group='+g.id}>{t.plan.add}</Go></div>}</div></li>)}</ul>}
      </Panel>
    </div>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel title={L('Обращения студентов','Студенттердің өтініштері','Student requests')} icon={<MessageSquare className={iconClass}/>} action={<button type="button" className={linkClass} onClick={()=>setHistory(v=>!v)}>{history?L('Только новые','Тек жаңа','New only'):L('Все обращения','Барлық өтініштер','All requests')}<ArrowRight className="size-3.5"/></button>}>
        {appeals.error?<ErrorState message={t.common.error} onRetry={appeals.reload}/>:appeals.loading?<SkeletonRows className="p-4" rows={2}/>:!(history?requests:newRequests).length?<p className={emptyClass}>{history?L('Обращений нет','Өтініштер жоқ','No requests'):L('Новых обращений нет','Жаңа өтініштер жоқ','No new requests')}</p>:<ul className="divide-y divide-line-soft">{(history?requests:newRequests).map(a=><li key={a.id} className="px-4 py-3 sm:px-5"><p className="text-xs text-muted">{a.fullName} · {a.groupName} · {short(a.createdAt)}</p><p className="mt-1 break-words text-sm">{a.body}</p>{a.answer&&<p className="mt-2 text-xs text-muted">{L('Ответ: ','Жауап: ','Reply: ')}{a.answer}</p>}{a.status==='new'&&<Button className="mt-2" size="sm" variant="outline" onClick={()=>openAnswer(a)}>{L('Ответить','Жауап беру','Reply')}</Button>}</li>)}</ul>}
      </Panel>
      <Panel title={channel?community:L('Объявления общежития','Жатақхана хабарландырулары','Dorm notices')} icon={<Megaphone className={iconClass}/>} action={channel&&<Go to={'/app/'+channel}>{L('Все объявления','Барлық хабарландырулар','All notices')}</Go>}>
        {!channel?<p className={emptyClass}>{noData}</p>:posts.error?<ErrorState message={t.common.error} onRetry={posts.reload}/>:posts.loading?<SkeletonRows className="p-4" rows={2}/>:!posts.data?.length?<p className={emptyClass}>{L('Объявлений пока нет','Әзірге хабарландыру жоқ','No notices yet')}</p>:<ul className="divide-y divide-line-soft">{posts.data.slice(0,3).map(p=><li key={p.id} className="px-4 py-3 sm:px-5"><Link className="block hover:text-primary" to={'/app/'+channel}><p className="text-xs text-muted">{short(p.publishedAt)} · {p.author}</p><p className="mt-1 text-sm font-medium">{p.title}</p><p className="mt-1 line-clamp-2 text-xs text-muted">{p.text}</p></Link></li>)}</ul>}
      </Panel>
    </div>
    <Panel title={L('Мои бронирования','Менің брондауларым','My bookings')} icon={<DoorOpen className={iconClass}/>} action={<div className="flex flex-wrap gap-3"><Go to="/app/rooms">{t.nav.rooms}</Go><Go to="/app/spaces">{t.nav.spaces}</Go></div>}>
      <div className="grid gap-0 lg:grid-cols-2 lg:divide-x lg:divide-line-soft">
        <div className="px-4 py-3 sm:px-5"><h4 className="text-xs font-medium text-muted">{t.nav.spaces}</h4>{desk.error?<p className="py-2 text-xs text-muted">{noData}</p>:desk.loading?<SkeletonRows rows={2}/>:!mine.length?<p className="py-2 text-sm text-muted">{t.spaces.noMine}</p>:<ul className="divide-y divide-line-soft">{mine.slice(0,4).map(b=><li className="py-2" key={b.id}><p className="text-sm font-medium">{spaceName(b.spaceId)} · {t.spaces.activities[b.activity]}</p><p className="mt-1 text-xs text-muted">{short(b.date)} · {b.start}–{b.end} · {b.groupNames.join(', ')}{b.guest?.status==='pending'?' · '+pendingLabel:''}</p></li>)}</ul>}</div>
        <div className="border-t border-line-soft px-4 py-3 sm:px-5 lg:border-t-0"><h4 className="text-xs font-medium text-muted">{t.nav.rooms}</h4>{rooms.error?<ErrorState message={t.common.error} onRetry={rooms.reload}/>:rooms.loading?<SkeletonRows rows={2}/>:!roomMine.length?<p className="py-2 text-sm text-muted">{L('Предстоящих броней нет','Алдағы брондаулар жоқ','No upcoming bookings')}</p>:<ul className="divide-y divide-line-soft">{roomMine.slice(0,4).map(b=><li key={b.id} className="py-2"><p className="text-sm font-medium">{b.roomName} · {b.purpose}</p><p className="mt-1 text-xs text-muted">{short(b.date)} · {b.start}–{b.end} · {b.status==='pending'?pendingLabel:L('Подтверждено','Расталды','Confirmed')}</p></li>)}</ul>}</div>
      </div>
    </Panel>
    <InvitationsCard spaces={d?.spaces} onAnswered={desk.reload}/>
    <Panel title={L('Мои группы и студенты','Менің топтарым және студенттер','My groups and students')} icon={<Users className={iconClass}/>} action={<Go to="/app/dorm">{L('Общежитие','Жатақхана','Dormitory')}</Go>}>
      <Loaded state={desk}>{()=> <div className="px-4 py-3 sm:px-5">
        <Input icon={<Search/>} aria-label={L('Найти студента','Студентті іздеу','Find student')} placeholder={L('Имя или группа','Аты немесе топ','Name or group')} value={query} onChange={e=>setQuery(e.target.value)}/>
        {!groups.length&&<p className="py-4 text-sm text-muted">{L('Нет закреплённых групп','Бекітілген топтар жоқ','No assigned groups')}</p>}
        <div className="mt-3 grid items-start gap-3 lg:grid-cols-2">{groups.map(g=>{
          const all=roster.filter(s=>s.groupId===g.id).sort((a,b)=>a.fullName.localeCompare(b.fullName))
          const visible=all.filter(s=>(s.fullName+' '+g.name).toLowerCase().includes(query.trim().toLowerCase()))
          const full=expanded.includes(g.id)||!!query.trim()
          return <section key={g.id} className="min-w-0 rounded-lg border border-line">
            <div className="flex items-center justify-between gap-2 border-b border-line-soft px-3 py-2.5"><h4 className="font-semibold text-sm">{g.name}</h4><span className="text-xs text-muted">{all.length} · {L('общежитие','жатақхана','dorm')}: {day.error||day.loading?'—':marks.filter(m=>m.groupName===g.name).length}</span></div>
            {!visible.length?<p className="p-3 text-xs text-muted">{L('Студенты не найдены','Студенттер табылмады','No students found')}</p>:<ul className="divide-y divide-line-soft">{visible.slice(0,full?visible.length:5).map(s=>{const m=marks.find(m=>m.studentId===s.id);return <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"><span className="text-sm font-medium break-words">{s.fullName}</span><span className={cn('text-xs text-muted',m?.status==='absent'&&'text-error',m?.status==='present'&&'text-primary')}>{day.loading||day.error?'—':m?'№'+m.room+' · '+markLabel(m.status):L('Не проживает','Тұрмайды','Commuter')}</span></li>})}</ul>}
            {visible.length>5&&!query.trim()&&<button type="button" className="w-full border-t border-line-soft px-3 py-2 text-left text-xs font-medium text-primary" onClick={()=>setExpanded(v=>v.includes(g.id)?v.filter(id=>id!==g.id):[...v,g.id])}>{full?L('Свернуть список','Тізімді жинау','Collapse list'):L('Все студенты','Барлық студенттер','All students')+' ('+all.length+')'}</button>}
          </section>
        })}</div>
      </div>}</Loaded>
    </Panel>
    {quick==='attendance'&&<QuickAttendance date={today} rows={day} onClose={()=>setQuick(null)}/>}
    {quick==='booking'&&<QuickBooking today={today} onClose={()=>setQuick(null)} onBooked={rooms.reload}/>}
    {answer&&<Modal open onClose={()=>setAnswer(null)} title={L('Ответить студенту','Студентке жауап беру','Reply to student')}>
      <form className="space-y-4" onSubmit={async e=>{e.preventDefault();if(await act('answerAppeal',{id:answer.id,answer:reply},L('Ответ отправлен','Жауап жіберілді','Reply sent')))setAnswer(null)}}>
        <p className="text-sm font-medium">{answer.fullName} · {answer.groupName}</p><p className="text-sm text-muted">{answer.body}</p>
        <Field label={L('Ответ','Жауап','Reply')} htmlFor="tutor-reply"><Textarea id="tutor-reply" required value={reply} onChange={e=>setReply(e.target.value)} rows={4}/></Field>
        <Button type="submit" loading={busy} disabled={!reply.trim()}>{L('Отправить','Жіберу','Send')}</Button>
      </form>
    </Modal>}
  </div>
}

function QuickAttendance({date, rows, onClose}: {date:string; rows:AsyncState<OpResult<'dormDay'>>; onClose:()=>void}) {
  const L=useL()
  const {act,busy}=useAct(rows.reload)
  const [id,setId]=useState('')
  const [status,setStatus]=useState<'present'|'absent'|''>('')
  const [reason,setReason]=useState('')
  return <Modal open title={L('Вечерняя отметка','Кешкі белгілеу','Evening check')} onClose={onClose}>
    <Loaded state={rows} empty={L('Нет проживающих','Тұрғындар жоқ','No residents')}>{list=><form className="space-y-4" onSubmit={async e=>{
      e.preventDefault()
      if(!id||!status||!list.some(r=>r.studentId===id))return
      if(await act('markDorm',{day:date,marks:[{studentId:id,status,reason:status==='absent'?reason:undefined}]},L('Отметка сохранена','Белгі сақталды','Mark saved')))onClose()
    }}>
      <Field label={L('Студент','Студент','Student')} htmlFor="quick-resident"><Select id="quick-resident" required value={id} onChange={e=>{setId(e.target.value);setStatus('');setReason('')}}><option value="">{L('Выберите студента','Студентті таңдаңыз','Choose resident')}</option>{list.map(r=><option key={r.studentId} value={r.studentId}>{r.groupName} · {r.fullName} · №{r.room}</option>)}</Select></Field>
      <Field label={L('Отметка','Белгі','Status')} htmlFor="quick-status"><Select id="quick-status" required value={status} onChange={e=>setStatus(e.target.value as typeof status)}><option value="">{L('Выберите отметку','Белгіні таңдаңыз','Choose status')}</option><option value="present">{L('На месте','Орнында','Present')}</option><option value="absent">{L('Отсутствует','Жоқ','Absent')}</option></Select></Field>
      {status==='absent'&&<Field label={L('Причина','Себебі','Reason')} htmlFor="quick-reason"><Input id="quick-reason" value={reason} onChange={e=>setReason(e.target.value)} maxLength={160}/></Field>}
      <div className="flex flex-wrap gap-2"><Button type="submit" loading={busy} disabled={!id||!status}>{L('Сохранить','Сақтау','Save')}</Button><ButtonLink variant="outline" to="/app/dorm">{L('Отметить всю группу','Бүкіл топты белгілеу','Check the full roster')}</ButtonLink></div>
    </form>}</Loaded>
  </Modal>
}

function QuickBooking({today,onClose,onBooked}:{today:string;onClose:()=>void;onBooked:()=>void}) {
  const L=useL()
  const rooms=useOp('rooms')
  const {act,busy}=useAct(onBooked)
  const [roomId,setRoomId]=useState('')
  const [date,setDate]=useState(today)
  const [start,setStart]=useState('')
  const [end,setEnd]=useState('')
  const [purpose,setPurpose]=useState('')
  const [result,setResult]=useState<'approved'|'pending'|null>(null)
  return <Modal open title={L('Бронирование помещения','Бөлме брондау','Book a room')} onClose={onClose}>
    <Loaded state={rooms} empty={L('Помещений нет','Бөлмелер жоқ','No rooms')}>{list=><form className="space-y-4" onSubmit={async e=>{
      e.preventDefault()
      if(result||!roomId||!date||!start||!end||end<=start||purpose.trim().length<3)return
      const r=await act('bookRoom',{roomId,date,start,end,purpose},undefined)
      if(r)setResult(r.status)
    }}>
      <Field label={L('Помещение','Бөлме','Room')} htmlFor="quick-room"><Select id="quick-room" required value={roomId} onChange={e=>setRoomId(e.target.value)}><option value="">{L('Выберите помещение','Бөлмені таңдаңыз','Choose room')}</option>{list.map(r=><option key={r.id} value={r.id}>{r.name} · {r.opens}–{r.closes}</option>)}</Select></Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={L('Дата','Күні','Date')} htmlFor="quick-date"><Input id="quick-date" type="date" min={today} required value={date} onChange={e=>setDate(e.target.value)}/></Field>
        <Field label={L('С','Бастап','From')} htmlFor="quick-start"><Input id="quick-start" type="time" required value={start} onChange={e=>setStart(e.target.value)}/></Field>
        <Field label={L('До','Дейін','To')} htmlFor="quick-end"><Input id="quick-end" type="time" required value={end} onChange={e=>setEnd(e.target.value)}/></Field>
      </div>
      <Field label={L('Цель','Мақсат','Purpose')} htmlFor="quick-purpose"><Input id="quick-purpose" required minLength={3} maxLength={250} value={purpose} onChange={e=>setPurpose(e.target.value)}/></Field>
      {result?<div role="status" className="rounded-lg bg-ice p-3 text-sm text-primary">{result==='approved'?L('Бронь подтверждена','Брондау расталды','Booking confirmed'):L('Запрос отправлен на согласование','Сұрау келісуге жіберілді','Request sent for approval')}<Button size="sm" className="ml-2" type="button" onClick={onClose}>{L('Закрыть','Жабу','Close')}</Button></div>:<div className="flex flex-wrap gap-2"><Button type="submit" loading={busy} disabled={!roomId||!start||!end||end<=start||purpose.trim().length<3}>{L('Забронировать','Брондау','Book')}</Button><ButtonLink variant="outline" to="/app/spaces">{L('Площадки общежития','Жатақхана алаңдары','Dorm spaces')}</ButtonLink></div>}
    </form>}</Loaded>
  </Modal>
}
