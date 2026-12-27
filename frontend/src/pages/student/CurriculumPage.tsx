import { useState } from 'react'
import { BookOpen, ChevronDown, GraduationCap } from 'lucide-react'
import { useI18n } from '@/locales'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { USE_MOCKS } from '@/services/config'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Select, Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { lessonTopic } from '@/features/classJournal/model'
import { studyCopy } from '@/features/study/copy'
import { PeriodHeader } from '@/features/study/ui'
import { addDays, formatDate, startOfWeek, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'

export default function CurriculumPage() {
  const {locale,t}=useI18n()
  const w=studyCopy[locale]
  const [week,setWeek]=useState(()=>startOfWeek(clockNow()))
  const [subject,setSubject]=useState('')
  const [query,setQuery]=useState('')
  const [expanded,setExpanded]=useState<string|null>(null)
  const from=toISODate(addDays(week,-14)),to=toISODate(addDays(week,18))
  const schedule=useAsync(()=>academicService.getSchedule({from,to}),[from,to])
  const now=clockNow(),today=toISODate(now)
  const lessons=(schedule.data??[]).filter(l=>!l.cancelled)
  const subjects=[...new Map(lessons.map(l=>[l.subjectId,l.subject])).entries()].sort((a,b)=>a[1].localeCompare(b[1]))
  const ended=(l:typeof lessons[number])=>l.date<today||(l.date===today&&l.end<=now.toTimeString().slice(0,5))
  return <div className="space-y-5">
    <PeriodHeader title={formatDate(from,locale,{day:'numeric',month:'short'})+' – '+formatDate(to,locale,{day:'numeric',month:'short',year:'numeric'})} onPrev={()=>setWeek(d=>addDays(d,-35))} onNext={()=>setWeek(d=>addDays(d,35))} onToday={()=>setWeek(startOfWeek(clockNow()))} right={USE_MOCKS&&<Badge tone="demo">{t.common.demo}</Badge>}/>
    <div className="flex gap-3 rounded-xl border border-line bg-bg p-4 text-sm text-muted"><GraduationCap className="size-5 shrink-0 text-primary"/>{w.planHint}</div>
    <div className="grid gap-3 sm:grid-cols-2"><Select aria-label={w.subject} value={subject} onChange={e=>setSubject(e.target.value)}><option value="">{w.subjectAll}</option>{subjects.map(([id,name])=><option key={id} value={id}>{name}</option>)}</Select><Input aria-label={w.search} placeholder={w.search} value={query} onChange={e=>setQuery(e.target.value)}/></div>
    {schedule.error?<ErrorState message={t.common.error} onRetry={schedule.reload}/>:schedule.loading?<SkeletonRows rows={5}/>:!subjects.length?<EmptyState title={w.noData}/>:<div className="space-y-3">
      {subjects.filter(([id,name])=>(!subject||subject===id)&&(!query||name.toLowerCase().includes(query.toLowerCase())||lessons.some(l=>l.subjectId===id&&lessonTopic(l,locale,USE_MOCKS)?.toLowerCase().includes(query.toLowerCase())))).map(([id,name])=>{
        const own=lessons.filter(l=>l.subjectId===id).sort((a,b)=>a.date.localeCompare(b.date)||a.pair-b.pair)
        const past=own.filter(ended),future=own.filter(l=>!ended(l))
        const open=expanded===id||subject===id
        const pct=own.length?Math.round(past.length/own.length*100):0
        const topics=[...new Set(own.map(l=>lessonTopic(l,locale,USE_MOCKS)??w.noTopic))]
        return <Card key={id} className="overflow-hidden">
          <button className="flex w-full items-start gap-3 p-4 text-left hover:bg-line-soft sm:p-5" aria-expanded={open} onClick={()=>{setSubject('');setExpanded(open?null:id)}}>
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-ice text-primary"><BookOpen className="size-5"/></div>
            <div className="min-w-0 flex-1"><h2 className="font-semibold">{name}</h2><p className="mt-1 text-sm text-muted">{[...new Set(own.map(l=>l.teacher))].join(', ')}</p><div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-muted"><span>{w.passed}: {past.length}/{own.length}</span><span>{w.upcoming}: {future.length}</span></div><div className="mt-1.5 h-1.5 rounded-full bg-line-soft"><div className="h-full rounded-full bg-primary" style={{width:pct+'%'}}/></div></div><ChevronDown className={'mt-2 size-5 shrink-0 text-muted '+(open?'rotate-180':'')}/>
          </button>
          {open&&<div className="border-t border-line px-4 py-3 sm:px-5"><h3 className="mb-3 text-sm font-semibold">{w.modules}</h3>
            <div className="space-y-3">{topics.map(topic=>{const items=own.filter(l=>(lessonTopic(l,locale,USE_MOCKS)??w.noTopic)===topic);return <div className="rounded-lg border border-line p-3" key={topic}><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">{topic}</strong><span className="text-xs text-muted">{items.length} {w.lessons}</span></div><div className="mt-2 flex flex-wrap gap-2">{items.map(l=><ButtonLink variant="outline" size="sm" key={l.id} to={'/app/journal?date='+l.date+'&lesson='+encodeURIComponent(l.id)}><span className={ended(l)?'text-muted':'text-primary'}>{formatDate(l.date,locale,{day:'numeric',month:'short'})} · {l.pair}</span></ButtonLink>)}</div></div>})}</div>
          </div>}
        </Card>
      })}
    </div>}
  </div>
}