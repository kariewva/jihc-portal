import type { Announcement, CollegeEvent, Lesson, SubjectGrades } from '@/types'
import type { Homework, Submissions } from '@/features/study/model'
import { homeworkStatus } from '@/features/study/model'
export const lessonsToday=(lessons:Lesson[],date:string)=>lessons.filter(l=>l.date===date).sort((a,b)=>a.start.localeCompare(b.start))
export function nextStudyDate(lessons:Lesson[],today:string){
  return lessons.filter(l=>l.date>today&&!l.cancelled).map(l=>l.date).sort()[0]
}
export function homeAssignments(works:Homework[],submissions:Submissions,today:string){
  const pending=works.filter(w=>homeworkStatus(w,submissions[w.id],today)==='pending').sort((a,b)=>a.due.localeCompare(b.due))
  const overdue=works.filter(w=>homeworkStatus(w,submissions[w.id],today)==='overdue').sort((a,b)=>b.due.localeCompare(a.due))
  return {pending,overdue,preview:[...overdue.slice(0,1),...pending,...overdue.slice(1)].slice(0,3)}
}
export function recentGrades(grades:SubjectGrades[]){
  return grades.flatMap(g=>g.entries.map(e=>({...e,subject:g.subject}))).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3)
}
export function academicNotices(items:Announcement[]){
  return items.filter(a=>['important','academic','group'].includes(a.category)).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||Number(b.category==='important')-Number(a.category==='important')||b.publishedAt.localeCompare(a.publishedAt)).slice(0,3)
}
export function upcomingEvents(items:CollegeEvent[],now:Date){
  return items.filter(e=>Date.parse(e.date+'T'+e.time+':00+05:00')>now.getTime()).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).slice(0,3)
}
