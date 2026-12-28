import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import { call, resetDemoCore } from '@/services/core.service'
import { contentService } from '@/services/content.service'
import { isoDay, mondayOf, plusDays } from '@/core/kit'
import DeputyPage from '@/pages/work/DeputyPage'
import ReportsPage from '@/pages/work/ReportsPage'
import AnnouncementsPage from '@/pages/AnnouncementsPage'

const WAIT={timeout:4000}
const monday=()=>mondayOf(isoDay(new Date()))
describe('deputy academic overview',()=>{
  beforeEach(()=>{
    vi.useFakeTimers({toFake:['Date']})
    vi.setSystemTime(new Date('2026-12-23T05:35:00Z'))
    localStorage.clear();sessionStorage.clear();resetDemoCore();signInDemo('deputy')
  })
  afterEach(()=>vi.useRealTimers())
  it('shows the week, academic metrics, room availability and absences with all groups selectable',async()=>{
    renderScreen(<DeputyPage/>,{locale:'en'})
    expect(await screen.findByRole('heading',{name:'Weekly timetable'},WAIT)).toBeInTheDocument()
    await screen.findByRole('heading',{name:'Rooms now'},WAIT)
    expect(screen.getByRole('link',{name:/Academic performance/})).toHaveAttribute('href','/app/reports?dataset=grades')
    expect(screen.getByRole('link',{name:/Attendance/})).toHaveAttribute('href','/app/reports?dataset=attendance')
    const group=screen.getByRole('combobox',{name:'Group'})
    await userEvent.selectOptions(group,'all')
    expect(screen.getByRole('table')).toHaveTextContent('3F-1')
    await userEvent.click(screen.getByRole('button',{name:'Next week'}))
    const absences=screen.getByRole('heading',{name:'Absent teachers'}).closest('section')!
    expect(await within(absences).findByText(/Kasymova/,{selector:'p'},WAIT)).toBeInTheDocument()
  })
  it('opens a lesson from the quick action and records a substitution in the weekly timetable',async()=>{
    renderScreen(<DeputyPage/>,{locale:'en'})
    await waitFor(()=>expect(screen.getByRole('button',{name:'Assign substitution'})).toBeEnabled(),WAIT)
    await userEvent.click(screen.getByRole('button',{name:'Assign substitution'}))
    const chooser=within(await screen.findByRole('dialog'))
    await userEvent.click(chooser.getByRole('button',{name:'Continue'}))
    await waitFor(()=>expect(screen.getByLabelText('Who teaches')).toBeInTheDocument(),WAIT)
    expect(screen.getByLabelText('What to do')).toHaveValue('substitute')
    await waitFor(()=>expect(screen.getByRole('button',{name:'Apply'})).toBeEnabled(),WAIT)
    await userEvent.click(screen.getByRole('button',{name:'Apply'}))
    expect(await screen.findByText('Changed, the group is notified',{},WAIT)).toBeInTheDocument()
    const w=await call('week',{monday:monday()})
    expect(w.lessons.some(l=>l.substitution?.originalTeacher && l.date>=isoDay(new Date()))).toBe(true)
  })
  it('deep links directly to the grades report and opens the academic announcement composer',async()=>{
    const reports=renderScreen(<ReportsPage/>,{locale:'en',path:'/reports',at:'/reports?dataset=grades'})
    expect(screen.getByLabelText('About')).toHaveValue('grades')
    reports.unmount()
    renderScreen(<AnnouncementsPage/>,{locale:'en',path:'/announcements',at:'/announcements?new=1'})
    const dialog=within(await screen.findByRole('dialog'))
    expect(dialog.getByRole('option',{name:/Academic/})).toBeInTheDocument()
  })
  it('publishes a scoped academic announcement, and student access to deputy metrics is denied',async()=>{
    const post=await contentService.createAnnouncement({title:'Academic test announcement',body:'The next lesson follows the updated timetable.',category:'academic',audience:'All students',pinned:false})
    expect((await contentService.getAnnouncements()).some(a=>a.id===post.id)).toBe(true)
    await expect(contentService.createAnnouncement({title:'Wrong category',body:'The next lesson follows the updated timetable.',category:'group',audience:'All students',pinned:false})).rejects.toMatchObject({status:403})
    signInDemo('student')
    expect((await contentService.getAnnouncements()).some(a=>a.id===post.id)).toBe(true)
    await expect(call('deputyOverview',{monday:plusDays(monday(),7)})).rejects.toMatchObject({status:403})
  })
})
