import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import { call, resetDemoCore } from '@/services/core.service'
import DirectorPage from '@/pages/work/DirectorPage'

const WAIT = { timeout: 4000 }
const timetable = async () => (await call('summary')).approvals.find((a) => a.kind === 'timetable')

describe('the director’s summary', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-23T05:35:00Z'))
    localStorage.clear()
    sessionStorage.clear()
    resetDemoCore()
    signInDemo('director')
    renderScreen(<DirectorPage />, { locale: 'en' })
  })
  afterEach(() => vi.useRealTimers())

  it('approves what waits and the block says there is nothing left', async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }, WAIT))
    expect(await screen.findByText('Nothing is waiting for your decision', {}, WAIT)).toBeInTheDocument()
    expect(await timetable()).toMatchObject({ status: 'approved' })
  })

  it('returns a document only with a reason', async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Return' }, WAIT))
    const send = screen.getByRole('button', { name: 'Return for changes' })
    expect(send).toBeDisabled()
    await userEvent.type(screen.getByLabelText('What to change'), 'Two lessons in one room')
    await userEvent.click(send)
    expect(await screen.findByText(/you returned it .*Two lessons in one room/, {}, WAIT)).toBeInTheDocument()
    expect(await timetable()).toMatchObject({ status: 'returned', note: 'Two lessons in one room' })
  })

  it('puts the group that needs attention first, and the debt can lead instead', async () => {
    const table = await screen.findByRole('table', {}, WAIT)
    const first = () => within(table).getAllByRole('row')[1]
    const { groups } = await call('summary')
    expect(first()).toHaveTextContent([...groups].sort((a, b) => a.attendance - b.attendance)[0].name)
    const top = (await call('payOverview')).groups[0].group
    await userEvent.click(within(table).getByRole('button', { name: /Due/ }))
    await waitFor(() => expect(first()).toHaveTextContent(top), WAIT)
  })
  it('keeps the college risk total consistent with the grade report and group breakdown', async () => {
    const summary = await call('summary')
    const report = await call('runReport', {dataset:'grades', min:70})
    expect(summary.lowGrades).toBe(report.rows.length)
    expect(summary.groups.reduce((n,g)=>n+g.lowGrades,0)).toBe(summary.lowGrades)
    expect(summary.courses.reduce((n,c)=>n+c.students,0)).toBe(summary.students)
    const group = summary.groups[0]
    await userEvent.click(await screen.findByRole('button',{name:group.name},WAIT))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('link',{name:'Below 70 report'})).toHaveAttribute('href', `/app/reports?dataset=grades&group=${encodeURIComponent(group.id)}`)
    expect((await call('runReport',{dataset:'grades',min:70,groupId:group.id})).rows.length).toBe(group.lowGrades)
  })

  it('can publish an academic announcement but not a group-category post', async () => {
    const input = {title:'Director test announcement',body:'This is an isolated test of the director announcement.',category:'academic' as const,audience:'All students',pinned:false}
    expect(await call('createAnnouncement', input)).toMatchObject({title:input.title})
    await expect(call('createAnnouncement',{...input,category:'group'})).rejects.toMatchObject({status:403})
  })

})

