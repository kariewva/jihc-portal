import { worksForGroup, respondToWork, responseFor } from '@/features/staff/publishedWork'
import { staffCopy } from '@/features/staff/copy'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ClipboardList, Paperclip, ChevronRight } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/locales'
import { useAsync } from '@/hooks/useAsync'
import { academicService } from '@/services/academic.service'
import { USE_MOCKS } from '@/services/config'
import { Card } from '@/components/ui/Card'
import { Badge, type Tone } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { addDays, formatDate, fromISODate, startOfWeek, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'
import { isSchoolDay } from '@/utils/schoolDays'
import { demoHomework, homeworkStatus, readSubmissions, saveSubmission, type Homework, type HomeworkStatus, type Submission } from '@/features/study/model'
import { studyCopy } from '@/features/study/copy'
import { PeriodHeader, Stats } from '@/features/study/ui'

const tones:Record<HomeworkStatus,Tone>={pending:'primary',overdue:'error',submitted:'success',planned:'neutral'}
export default function HomeworkPage(){
  const {locale,t}=useI18n(),w=studyCopy[locale]
  const {user}=useAuth()
  const uid=user?.id??''
  const [params]=useSearchParams()
  const initial=params.get('id')??'',initialWeek=initial.split(':')[0]
  const [week,setWeek]=useState(()=>startOfWeek(isSchoolDay(initialWeek)?fromISODate(initialWeek):clockNow()))
  const [subject,setSubject]=useState('')
  const [status,setStatus]=useState<HomeworkStatus|'all'>('all')
  const [query,setQuery]=useState('')
  const [selected,setSelected]=useState<string|null>(initial||null)
  const [submissions,setSubmissions]=useState(()=>uid?readSubmissions(uid):{})
  const [draft,setDraft]=useState<Submission>(()=>submissions[initial]??{text:''})
  const [message,setMessage]=useState('')
  const [reading,setReading]=useState(false)
  const today=toISODate(clockNow()),from=toISODate(addDays(week,-21)),to=toISODate(addDays(week,18))
  const schedule=useAsync(()=>USE_MOCKS?academicService.getSchedule({from,to}):Promise.resolve([]),[from,to])
  const published=worksForGroup(user?.groupId,from,to)
  const sw=staffCopy[locale]
  const works=[...published,...demoHomework(schedule.data??[],locale)]
  const subjects=[...new Map(works.map(a=>[a.subjectId,a.subject])).entries()]
  const getStatus=(a:Homework)=>homeworkStatus(a,submissions[a.id],today)
  const filters=works.filter(a=>(!subject||a.subjectId===subject)&&(status==='all'||status===getStatus(a))&&(!query||[a.subject,a.topic,a.teacher].some(s=>s.toLowerCase().includes(query.toLowerCase()))))
  const list=filters.sort((a,b)=>Number(getStatus(a)==='submitted')-Number(getStatus(b)==='submitted')||a.due.localeCompare(b.due))
  const detail=works.find(a=>a.id===selected)
  const publishedDetail=published.find(a=>a.id===selected)
  const reviewed=publishedDetail?responseFor(publishedDetail.id,uid):undefined
  const open=(a:Homework)=>{setSelected(a.id);setDraft(submissions[a.id]??{text:''});setMessage('')}
  const save=(submit:boolean)=>{if(!detail||!uid)return;if(submit&&!draft.text.trim()&&!draft.file){setMessage(w.required);return}
    try{const next={...draft,submittedAt:submit?new Date().toISOString():undefined};if(publishedDetail&&user?.groupId)respondToWork(detail.id,{userId:uid,groupId:user.groupId,name:user.lastName+' '+user.firstName,submission:next});setSubmissions(saveSubmission(uid,detail.id,next));setDraft(next);setMessage(w.saved)}catch{setMessage(w.failure)}}
  if(!USE_MOCKS)return <Card className="p-5"><EmptyState title={w.unavailable}/></Card>
  return <div className="space-y-5">
    <PeriodHeader title={formatDate(from,locale,{day:'numeric',month:'short'})+' – '+formatDate(to,locale,{day:'numeric',month:'short',year:'numeric'})} onPrev={()=>{setWeek(d=>addDays(d,-42));setSelected(null)}} onNext={()=>{setWeek(d=>addDays(d,42));setSelected(null)}} onToday={()=>{setWeek(startOfWeek(clockNow()));setSelected(null)}} right={<Badge tone="demo">{t.common.demo}</Badge>}/>
    <p className="rounded-lg bg-ice p-3 text-sm text-muted">{sw.demoShared}</p>
    <Stats items={(['pending','overdue','submitted','planned'] as HomeworkStatus[]).map(k=>({label:w[k],value:schedule.loading?'—':works.filter(a=>getStatus(a)===k).length,color:k==='overdue'?'text-error':k==='submitted'?'text-success':undefined}))}/>
    <div className="grid gap-3 sm:grid-cols-3"><Input aria-label={w.search} placeholder={w.search} value={query} onChange={e=>setQuery(e.target.value)}/><Select aria-label={w.subject} value={subject} onChange={e=>setSubject(e.target.value)}><option value="">{w.subjectAll}</option>{subjects.map(([id,name])=><option key={id} value={id}>{name}</option>)}</Select><Select aria-label={t.ui.status} value={status} onChange={e=>setStatus(e.target.value as HomeworkStatus|'all')}><option value="all">{w.allWorks}</option>{(['pending','overdue','submitted','planned'] as HomeworkStatus[]).map(k=><option key={k} value={k}>{w[k]}</option>)}</Select></div>
    {schedule.error?<ErrorState message={t.common.error} onRetry={schedule.reload}/>:schedule.loading?<SkeletonRows rows={5}/>:!list.length?<Card className="p-4"><EmptyState icon={<ClipboardList/>} title={w.noWorks}/></Card>:<Card className="divide-y divide-line">
      {list.map(a=><button key={a.id} onClick={()=>open(a)} aria-label={w.details+': '+a.topic+', '+a.due} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-2 px-4 py-4 text-left hover:bg-line-soft sm:grid-cols-[minmax(0,1fr)_180px_130px_auto] sm:items-center">
        <div className="min-w-0"><p className="text-xs text-muted">{a.subject}</p><p className="mt-1 font-semibold break-words">{a.topic}</p>{published.some(p=>p.id===a.id)&&<Badge tone="primary">{sw.teacherWork}</Badge>}<p className="mt-1 text-xs text-muted">{a.teacher}</p></div>
        <div className="col-start-1 text-xs text-muted sm:col-start-auto"><span>{w.due}: </span><strong className={getStatus(a)==='overdue'?'text-error':'text-ink'}>{formatDate(a.due,locale,{day:'numeric',month:'short'})}</strong></div>
        <Badge className="col-start-2 row-start-1 sm:col-start-auto sm:row-start-auto" tone={tones[getStatus(a)]}>{w[getStatus(a)]}</Badge><ChevronRight className="hidden size-4 text-muted sm:block"/>
      </button>)}
    </Card>}
    <Modal open={!!detail&&!schedule.loading} onClose={()=>{if(!reading)setSelected(null)}} title={detail?.topic} description={detail?.subject} size="lg">
      {detail&&<div className="space-y-4"><div className="rounded-xl border border-line p-4"><Badge tone={tones[getStatus(detail)]}>{w[getStatus(detail)]}</Badge><p className="mt-3 text-sm">{publishedDetail?.instructions??w.workHint}</p>{reviewed?.feedback&&<div className="mt-3 rounded-lg bg-ice p-3 text-sm"><strong>{sw.feedback}</strong><p className="whitespace-pre-wrap">{reviewed.feedback}</p></div>}<p className="mt-3 text-sm text-muted">{w.assigned}: {formatDate(detail.assigned,locale)} · {w.due}: {formatDate(detail.due,locale)} · {detail.teacher}</p>{draft.submittedAt&&toISODate(new Date(draft.submittedAt))>detail.due&&<p className="text-sm text-warning">{w.lateSubmission}</p>}</div>
        {getStatus(detail)==='planned'?<p className="text-sm text-muted">{w.planned}</p>:<><label className="block text-sm font-semibold" htmlFor="hw-answer">{w.draft}</label><Textarea id="hw-answer" value={draft.text} maxLength={2000} disabled={!!draft.submittedAt} onChange={e=>{setDraft(d=>({...d,text:e.target.value}));setMessage('')}}/>
          {!draft.submittedAt&&<label className="block text-sm font-medium">{w.attach}<input className="mt-2 block w-full text-sm file:mr-2 file:rounded-lg file:border-0 file:bg-ice file:p-2 file:text-primary" type="file" accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.zip,.pptx,.xlsx" disabled={reading} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;if(f.size>1024*1024){setMessage(w.fileError);return}setReading(true);const reader=new FileReader();reader.onload=()=>{setDraft(d=>({...d,file:{name:f.name,data:String(reader.result),size:f.size}}));setMessage('')};reader.onerror=()=>setMessage(w.fileError);reader.onloadend=()=>setReading(false);reader.readAsDataURL(f)}}/></label>}
          {draft.file&&<div className="flex flex-wrap items-center gap-2 rounded-lg bg-bg p-3 text-sm"><Paperclip className="size-4"/><a className="min-w-0 flex-1 break-all text-primary" download={draft.file.name} href={draft.file.data}>{draft.file.name} ({Math.ceil(draft.file.size/1024)} KB)</a>{!draft.submittedAt&&<Button variant="ghost" size="sm" onClick={()=>setDraft(d=>({...d,file:undefined}))}>{w.removeFile}</Button>}</div>}
          <div className="flex flex-wrap gap-2">{draft.submittedAt?<Button variant="outline" onClick={()=>save(false)}>{w.withdraw}</Button>:<><Button variant="outline" disabled={reading} onClick={()=>save(false)}>{w.saveDraft}</Button><Button disabled={reading||(!draft.text.trim()&&!draft.file)} onClick={()=>save(true)}>{w.submit}</Button></>}</div><p className="text-sm text-muted" role="status">{message}</p></>}
        <div className="flex flex-wrap gap-2">{detail.lessonId&&<ButtonLink size="sm" variant="outline" to={'/app/journal?date='+detail.assigned+'&lesson='+encodeURIComponent(detail.lessonId)}>{w.viewJournal}</ButtonLink>}<ButtonLink size="sm" variant="outline" to={'/app/calendar?date='+detail.due}>{w.calendar}</ButtonLink></div><p className="text-xs text-muted">{sw.demoShared}</p>
      </div>}
    </Modal>
  </div>
}