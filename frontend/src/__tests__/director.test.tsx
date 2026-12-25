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
})
