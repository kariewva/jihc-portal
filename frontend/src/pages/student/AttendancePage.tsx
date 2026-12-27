import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarCheck2, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import type { AttendanceRecord, AttendanceStatus } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { Card } from '@/components/ui/Card'
import { Tabs } from '@/components/ui/Tabs'
import { Badge, type Tone } from '@/components/ui/Badge'
import { Button, ButtonLink, IconButton } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { useI18n } from '@/locales'
import { attendanceLabel, weekdayShort } from '@/locales/enums'
import { addDays, cn, formatDate, fromISODate, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'
import { isSchoolDay } from '@/utils/schoolDays'
import { attendanceHistory, attendanceStats } from '@/features/study/model'
import { studyCopy } from '@/features/study/copy'
import { USE_MOCKS } from '@/services/config'

type Period='30'|'90'|'all'
const statuses:AttendanceStatus[]=['present','absent','late','excused']
const tones:Record<AttendanceStatus,Tone>={present:'success',absent:'error',late:'warning',excused:'primary'}
const colors:Record<AttendanceStatus,string>={present:'bg-success-soft text-success',absent:'bg-error-soft text-error',late:'bg-warning-soft text-warning',excused:'bg-ice text-primary'}
function dayStatus(list:AttendanceRecord[]){return (['absent','late','excused','present'] as AttendanceStatus[]).find(s=>list.some(r=>r.status===s))}
export default function AttendancePage(){
  const {t,locale}=useI18n(),w=studyCopy[locale]
  const [params]=useSearchParams(),initial=params.get('date')??''
  const [period,setPeriod]=useState<Period>('30')
  const [filter,setFilter]=useState<AttendanceStatus|'all'>('all')
  const [subject,setSubject]=useState('')
  const [query,setQuery]=useState('')
  const [limit,setLimit]=useState(30)
  const [month,setMonth]=useState(()=>{const d=isSchoolDay(initial)?fromISODate(initial):clockNow();return new Date(d.getFullYear(),d.getMonth(),1)})
  const [selected,setSelected]=useState(isSchoolDay(initial)?initial:'')
  const now=clockNow(),today=toISODate(now),from=period==='all'?undefined:toISODate(addDays(now,-Number(period)))
  const data=useAsync(()=>academicService.getAttendance({}),[])
  const records=(data.data??[]).filter(r=>r.date<=today)
  const periodRecords=records.filter(r=>!from||r.date>=from)
  const stats=attendanceStats(periodRecords)
  const subjects=[...new Set(periodRecords.map(r=>r.subject))].sort((a,b)=>a.localeCompare(b))
  const history=attendanceHistory(periodRecords,subject,filter,query)
  const dayRecords=records.filter(r=>r.date===selected).sort((a,b)=>a.pair-b.pair)
  const byDate=new Map<string,AttendanceRecord[]>()
  records.forEach(r=>byDate.set(r.date,[...(byDate.get(r.date)??[]),r]))
  const offset=(month.getDay()+6)%7,days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate()
  const cells=[...Array.from({length:offset},()=>null),...Array.from({length:days},(_,i)=>toISODate(new Date(month.getFullYear(),month.getMonth(),i+1)))]
  const move=(n:number)=>{setMonth(m=>new Date(m.getFullYear(),m.getMonth()+n,1));setSelected('')}
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">{t.attendance.intro}</p><div className="flex flex-wrap gap-2">{USE_MOCKS&&<Badge tone="demo">{t.common.demo}</Badge>}<Tabs<Period> value={period} onChange={v=>{setPeriod(v);setSubject('');setLimit(30)}} items={[{value:'30',label:t.attendance.days30},{value:'90',label:t.attendance.months3},{value:'all',label:t.attendance.allTime}]}/></div></div>
    {data.error?<ErrorState message={t.common.error} onRetry={data.reload}/>:data.loading?<SkeletonRows rows={6}/>:<>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[220px_minmax(0,1fr)]">
        <Card className="p-5"><p className="text-sm text-muted">{w.rate}</p><p className="mt-2 text-[34px] font-semibold tabular">{stats.rate===null?'—':stats.rate+'%'}</p><p className="text-sm text-muted">{stats.total} {w.lessons}</p><div className="mt-4 h-2 overflow-hidden rounded-full bg-line-soft"><div className="h-full rounded-full bg-primary" style={{width:(stats.rate??0)+'%'}}/></div></Card>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{statuses.map(s=><button key={s} aria-pressed={filter===s} onClick={()=>{setFilter(s===filter?'all':s);setLimit(30)}} className={cn('rounded-[10px] border p-4 text-left',filter===s?'border-primary bg-ice':'border-line bg-surface hover:bg-line-soft')}><Badge tone={tones[s]} dot>{attendanceLabel[locale][s]}</Badge><p className="mt-3 text-2xl font-semibold tabular">{stats[s]}</p></button>)}</div>
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="min-w-0 p-4 sm:p-5"><div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-semibold"><CalendarCheck2 className="size-5 text-primary"/>{formatDate(month,locale,{month:'long',year:'numeric'})}</h2><div className="flex"><IconButton label={w.previous} onClick={()=>move(-1)}><ChevronLeft className="size-5"/></IconButton><IconButton label={w.next} onClick={()=>move(1)}><ChevronRight className="size-5"/></IconButton></div></div>
          <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs text-muted">{weekdayShort[locale].map(d=><span key={d}>{d}</span>)}</div>
          <div className="mt-2 grid grid-cols-7 gap-1">{cells.map((d,i)=>{if(!d)return <span key={'blank'+i}/>;const s=dayStatus(byDate.get(d)??[]),disabled=!isSchoolDay(d)||d>today;return <button key={d} disabled={disabled} aria-label={formatDate(d,locale,{day:'numeric',month:'long'})+(s?' · '+attendanceLabel[locale][s]:'')} aria-pressed={selected===d} onClick={()=>setSelected(d)} className={cn('h-10 rounded-lg text-sm tabular',disabled?'text-faint bg-bg':s?colors[s]:'hover:bg-line-soft',selected===d&&'ring-2 ring-primary',today===d&&'font-bold')}>{Number(d.slice(-2))}</button>})}</div>
          <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted">{statuses.map(s=><span key={s} className="flex items-center gap-1.5"><span className={cn('size-3 rounded',colors[s])}/>{attendanceLabel[locale][s]}</span>)}</div>
        </Card>
        <Card className="p-4 sm:p-5"><h2 className="font-semibold">{selected?formatDate(selected,locale,{weekday:'long',day:'numeric',month:'long'}):t.attendance.pickDay}</h2>{!selected?<EmptyState title={t.attendance.pickDayText}/>:<>{!dayRecords.length?<EmptyState title={w.noRecords}/>:<ul className="mt-3 divide-y divide-line-soft">{dayRecords.map(r=><li key={r.id} className="flex items-start gap-3 py-3"><span className="shrink-0 text-sm text-muted">{r.pair} {w.pair}</span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{r.subject}</p><p className="text-xs text-muted">{r.teacher}{r.note?' · '+r.note:''}</p></div><Badge tone={tones[r.status]}>{attendanceLabel[locale][r.status]}</Badge></li>)}</ul>}<ButtonLink size="sm" variant="outline" className="mt-3" to={'/app/journal?date='+selected}>{w.openJournal}</ButtonLink></>}</Card>
      </div>
      <Card className="overflow-hidden"><div className="border-b border-line px-4 py-3 font-semibold">{w.bySubject}</div><div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-bg text-xs text-muted"><tr><th className="p-3">{w.subject}</th><th className="p-3">{w.total}</th>{statuses.map(s=><th key={s} className="p-3">{attendanceLabel[locale][s]}</th>)}<th className="p-3">{w.rate}</th></tr></thead><tbody className="divide-y divide-line">{subjects.map(s=>{const v=attendanceStats(periodRecords.filter(r=>r.subject===s));return <tr key={s} className={subject===s?'bg-ice':''}><th className="p-3 font-medium"><button className="text-left text-primary hover:underline" onClick={()=>{setSubject(subject===s?'':s);setLimit(30)}}>{s}</button></th><td className="p-3">{v.total}</td>{statuses.map(k=><td key={k} className="p-3 tabular">{v[k]}</td>)}<td className="p-3 font-semibold tabular">{v.rate}%</td></tr>})}</tbody></table></div>{!subjects.length&&<div className="p-4 text-sm text-muted">{w.noRecords}</div>}</Card>
      <Card className="overflow-hidden"><div className="space-y-3 border-b border-line p-4"><div className="flex justify-between gap-2"><h2 className="font-semibold">{w.history}</h2><span className="text-sm text-muted">{history.length}</span></div><div className="grid gap-2 sm:grid-cols-3"><Input icon={<Search/>} aria-label={w.search} placeholder={w.search} value={query} onChange={e=>{setQuery(e.target.value);setLimit(30)}}/><Select aria-label={w.subject} value={subject} onChange={e=>{setSubject(e.target.value);setLimit(30)}}><option value="">{w.subjectAll}</option>{subjects.map(s=><option key={s}>{s}</option>)}</Select><Select aria-label={t.ui.status} value={filter} onChange={e=>{setFilter(e.target.value as AttendanceStatus|'all');setLimit(30)}}><option value="all">{w.statusAll}</option>{statuses.map(s=><option key={s} value={s}>{attendanceLabel[locale][s]}</option>)}</Select></div></div>
        {!history.length?<div className="p-4"><EmptyState title={w.noRecords}/></div>:<div className="divide-y divide-line-soft">{history.slice(0,limit).map(r=><div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 p-4 sm:grid-cols-[100px_minmax(0,1fr)_auto] sm:items-center"><span className="text-xs text-muted tabular">{formatDate(r.date,locale,{day:'numeric',month:'short'})} · {r.pair} {w.pair}</span><div className="col-start-1 row-start-2 min-w-0 sm:col-start-auto sm:row-start-auto"><ButtonLink size="sm" variant="ghost" className="!h-auto !p-0 !justify-start !whitespace-normal text-left font-semibold text-ink" to={'/app/journal?date='+r.date}>{r.subject}</ButtonLink><p className="mt-1 text-xs text-muted">{r.teacher}{r.note?' · '+r.note:''}</p></div><Badge className="col-start-2 row-start-1 sm:col-start-auto sm:row-start-auto" tone={tones[r.status]}>{attendanceLabel[locale][r.status]}</Badge></div>)}</div>}
        {history.length>limit&&<div className="border-t border-line p-3 text-center"><Button variant="outline" size="sm" onClick={()=>setLimit(n=>n+30)}>{w.showMore} ({history.length-limit})</Button></div>}
      </Card>
    </>}
  </div>
}