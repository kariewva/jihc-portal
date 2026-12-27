import { useState } from 'react'
import { ClipboardList, Plus } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { useI18n } from '@/locales'
import { teacherService } from '@/services/teacher.service'
import { USE_MOCKS } from '@/services/config'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Input, Select, Textarea, Field } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { clockNow } from '@/utils/clock'
import { toISODate, addDays, formatDate } from '@/utils'
import { schoolDay, isSchoolDay } from '@/utils/schoolDays'
import { publishWork, readWorkStore, reviewWork, type PublishedWork } from '@/features/staff/publishedWork'
import { staffCopy } from '@/features/staff/copy'
export default function TeacherHomeworkPage(){
  const {locale,t}=useI18n(), w=staffCopy[locale], {user}=useAuth()
  const groups=useAsync(()=>teacherService.getMyGroups(),[]),subjects=useAsync(()=>teacherService.getMySubjects(),[])
  const [gid,setGid]=useState(''),[sid,setSid]=useState(''),[q,setQ]=useState('')
  const group=groups.data?.find(g=>g.id===gid)??groups.data?.[0]
  const options=subjects.data?.filter(s=>s.groupIds.includes(group?.id??''))??[]
  const subject=options.find(s=>s.id===sid)??options[0]
  const [store,setStore]=useState(readWorkStore),[active,setActive]=useState<string|null>(null),[creating,setCreating]=useState(false)
  const [title,setTitle]=useState(''),[instructions,setInstructions]=useState(''),[due,setDue]=useState(toISODate(schoolDay(addDays(clockNow(),3))))
  const [feedback,setFeedback]=useState<Record<string,string>>({}),[msg,setMsg]=useState('')
  const today=toISODate(clockNow())
  const all=store.works.filter(a=>a.authorId===user?.id)
  const list=all.filter(a=>a.groupId===group?.id&&(!q||a.topic.toLowerCase().includes(q.toLowerCase()))).sort((a,b)=>b.assigned.localeCompare(a.assigned))
  const detail=all.find(a=>a.id===active)
  const roster=useAsync(()=>detail?teacherService.getGroupStudents(detail.groupId):Promise.resolve([]),[detail?.groupId])
  function create(){if(!group||!subject||!user||!title.trim()||!instructions.trim()||due<today||!isSchoolDay(due))return
    const work:PublishedWork={id:today+':teacher:'+crypto.randomUUID(),subjectId:subject.id,subject:subject.name,teacher:user.lastName+' '+user.firstName,assigned:today,due,topic:title.trim(),lessonId:'',groupId:group.id,groupName:group.name,authorId:user.id,instructions:instructions.trim()}
    try{setStore(publishWork(work));setCreating(false);setTitle('');setInstructions('');setActive(work.id);setMsg('')}catch{setMsg(w.saveError)}
  }
  if(!USE_MOCKS)return <EmptyState title={w.notConnected}/>
  return <div className="space-y-5">
    <div className="flex flex-wrap justify-between gap-3 items-center"><p className="text-sm text-muted">{w.demoShared}</p><Button disabled={!group||!subject} icon={<Plus size={16}/>} onClick={()=>{setMsg('');setCreating(true)}}>{w.newWork}</Button></div>
    <div className="grid gap-3 sm:grid-cols-3"><Select aria-label={t.common.group} value={group?.id??''} onChange={e=>{setGid(e.target.value);setActive(null)}}>{groups.data?.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</Select><Select aria-label={t.ui.subject} value={subject?.id??''} onChange={e=>setSid(e.target.value)}>{options.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</Select><Input aria-label={w.search} placeholder={w.search} value={q} onChange={e=>setQ(e.target.value)}/></div>
    {groups.error||subjects.error?<ErrorState message={t.common.error} onRetry={()=>{groups.reload();subjects.reload()}}/>:groups.loading||subjects.loading?<SkeletonRows rows={4}/>:<Card className="divide-y divide-line">{!list.length?<EmptyState icon={<ClipboardList/>} title={w.noWork}/>:list.map(a=><button key={a.id} className="block w-full p-4 text-left hover:bg-line-soft" onClick={()=>{setActive(a.id);setMsg('')}}><div className="flex justify-between gap-3"><strong>{a.topic}</strong><Badge tone="primary">{(store.responses[a.id]??[]).length} {w.responses}</Badge></div><p className="mt-1 text-sm text-muted">{a.subject} · {a.groupName} · {w.due}: {formatDate(a.due,locale)}</p></button>)}</Card>}
    <Modal open={creating} onClose={()=>setCreating(false)} title={w.newWork}><form className="space-y-4" onSubmit={e=>{e.preventDefault();create()}}><p className="text-sm text-muted">{group?.name} · {subject?.name}</p><Field label={w.title} htmlFor="work-title"><Input id="work-title" required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></Field><Field label={w.instructions} htmlFor="work-text"><Textarea id="work-text" required maxLength={2500} rows={5} value={instructions} onChange={e=>setInstructions(e.target.value)}/></Field><Field label={w.due} htmlFor="work-due"><Input id="work-due" type="date" required min={today} value={due} onChange={e=>setDue(e.target.value)}/></Field>{!isSchoolDay(due)&&<p className="text-error text-sm">{w.weekday}</p>}<Button type="submit" disabled={!title.trim()||!instructions.trim()||due<today||!isSchoolDay(due)}>{w.publish}</Button><p role="status">{msg}</p></form></Modal>
    <Modal open={!!detail} onClose={()=>setActive(null)} title={detail?.topic} size="lg">{detail&&<div className="space-y-4"><p className="whitespace-pre-wrap text-sm">{detail.instructions}</p><p className="text-sm text-muted">{w.due}: {formatDate(detail.due,locale)}</p><div className="flex gap-2 flex-wrap"><Badge>{(store.responses[detail.id]??[]).length} / {roster.data?.length??'–'} {w.responses}</Badge><ButtonLink variant="outline" size="sm" to={'/app/teacher/journal?group='+detail.groupId}>{w.journal}</ButtonLink></div>{!(store.responses[detail.id]??[]).length?<EmptyState title={w.noResponses}/>: (store.responses[detail.id]??[]).map(r=><Card key={r.userId} className="p-4 space-y-3"><div className="flex items-center justify-between gap-2"><strong>{r.name}</strong>{r.feedback&&<Badge tone="success">{w.reviewed}</Badge>}</div><p className="text-sm whitespace-pre-wrap break-words">{r.submission.text}</p>{r.submission.file&&<a className="text-primary text-sm break-all" download={r.submission.file.name} href={r.submission.file.data}>{r.submission.file.name}</a>}<Textarea aria-label={w.feedback} placeholder={w.feedback} value={feedback[r.userId]??r.feedback??''} maxLength={1000} onChange={e=>setFeedback(v=>({...v,[r.userId]:e.target.value}))}/><Button size="sm" disabled={!(feedback[r.userId]??r.feedback??'').trim()} onClick={()=>{try{setStore(reviewWork(detail.id,user!.id,r.userId,feedback[r.userId]??r.feedback??''));setMsg(w.reviewed)}catch{setMsg(w.saveError)}}}>{w.review}</Button></Card>)}<p role="status">{msg}</p></div>}</Modal>
  </div>
}
