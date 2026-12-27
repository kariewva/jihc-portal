import type { Homework, Submission } from '@/features/study/model'
export type PublishedWork = Homework & { groupId: string; groupName: string; authorId: string; instructions: string }
export type WorkResponse = { userId: string; groupId: string; name: string; submission: Submission; feedback?: string; reviewedAt?: string }
type Store = { works: PublishedWork[]; responses: Record<string, WorkResponse[]> }
const key = 'jihc.study.published.v1'
const blank = (): Store => ({works:[],responses:{}})
export function readWorkStore(): Store {
  try { const s=JSON.parse(localStorage.getItem(key)??'null'); return s && Array.isArray(s.works) && s.responses && typeof s.responses==='object' ? s : blank() } catch { return blank() }
}
function persist(s: Store){localStorage.setItem(key,JSON.stringify(s));return s}
export function validWork(w: PublishedWork){return !!(w.authorId&&w.groupId&&w.subjectId&&w.topic.trim()&&w.instructions.trim()&&w.assigned<=w.due&&/^\d{4}-\d{2}-\d{2}$/.test(w.due))}
export function publishWork(w: PublishedWork) {
  if(!validWork(w))throw Error('Invalid assignment')
  const s=readWorkStore()
  if(s.works.some(a=>a.id===w.id&&a.authorId!==w.authorId))throw Error('Not authorized')
  return persist({...s,works:[...s.works.filter(a=>a.id!==w.id),w]})
}
export function worksForGroup(groupId?:string,from?:string,to?:string){return groupId?readWorkStore().works.filter(w=>w.groupId===groupId&&(!from||w.due>=from)&&(!to||w.assigned<=to)):[]}
export function respondToWork(id:string,response:WorkResponse){
  const s=readWorkStore(), w=s.works.find(a=>a.id===id)
  if(!w||w.groupId!==response.groupId||!response.userId)throw Error('Not authorized')
  const rows=s.responses[id]??[]
  const rest=rows.filter(r=>r.userId!==response.userId)
  return persist({...s,responses:{...s.responses,[id]:response.submission.submittedAt?[...rest,response]:rest}})
}
export function reviewWork(id:string,authorId:string,userId:string,feedback:string){
  const s=readWorkStore(), w=s.works.find(a=>a.id===id)
  if(!w||w.authorId!==authorId||!feedback.trim()||!s.responses[id]?.some(r=>r.userId===userId))throw Error('Not authorized')
  return persist({...s,responses:{...s.responses,[id]:s.responses[id].map(r=>r.userId===userId?{...r,feedback:feedback.trim(),reviewedAt:new Date().toISOString()}:r)}})
}
export function responseFor(id:string,userId:string){return readWorkStore().responses[id]?.find(r=>r.userId===userId)}
