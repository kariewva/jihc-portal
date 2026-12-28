import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import { call, resetDemoCore } from '@/services/core.service'
import PaymentsPage from '@/pages/work/PaymentsPage'

const WAIT = { timeout: 4000 }
const people = () => [...document.querySelectorAll<HTMLButtonElement>('[data-person]')]

describe('the accountant’s desk', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-23T05:35:00Z'))
    localStorage.clear()
    sessionStorage.clear()
    resetDemoCore()
  })
  afterEach(() => vi.useRealTimers())

  it('starts with the overview and allows filtering debtors by deadline', async () => {
    signInDemo('accountant')
    renderScreen(<PaymentsPage />, { locale: 'en' })
    await userEvent.click(await screen.findByRole('button', { name: /Record cash payment/ }, WAIT))
    await waitFor(() => expect(people().length).toBeGreaterThan(0), WAIT)
    const rows = await call('payList')
    expect(people()).toHaveLength(rows.filter((r) => r.debt).length)
    expect(screen.getAllByRole('heading').some(h=>/Year \d/.test(h.textContent??''))).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: /Past the date/ }))
    expect(people()).toHaveLength(rows.filter((r) => r.status === 'overdue').length)
  })

  it('search finds a student who owes nothing', async () => {
    signInDemo('accountant')
    renderScreen(<PaymentsPage />, { locale: 'en' })
    await userEvent.click(await screen.findByRole('button', { name: /Record cash payment/ }, WAIT))
    await waitFor(() => expect(people().length).toBeGreaterThan(0), WAIT)
    const settled = (await call('payList')).find((r) => r.status === 'paid' && r.contractNo)!
    await userEvent.type(screen.getByRole('textbox', { name: 'Search' }), settled.contractNo!)
    await waitFor(() => expect(people()).toHaveLength(1), WAIT)
  })

  it('a payment is recorded once and leaves a receipt instead of the form', async () => {
    signInDemo('accountant')
    renderScreen(<PaymentsPage />, { locale: 'en' })
    await userEvent.click(await screen.findByRole('button', { name: /Record cash payment/ }, WAIT))
    await waitFor(() => expect(people().length).toBeGreaterThan(0), WAIT)
    const before = (await call('payJournal')).length
    await userEvent.click(screen.getByRole('button', {name:/Past the date/}))
    await userEvent.click(people().find(p=>p.textContent?.includes('days late')) ?? people()[0])
    const card = within(await screen.findByRole('dialog'))
    const sum = await card.findByLabelText(/Amount/, {}, WAIT)
    await userEvent.clear(sum)
    await userEvent.type(sum, '40000')
    await userEvent.click(card.getByRole('radio', {name:'Kaspi QR'}))
    await userEvent.dblClick(card.getByRole('button', { name: /^Take 40/ }))
    expect(await card.findByText('Payment recorded', {}, WAIT)).toBeInTheDocument()
    expect(card.queryByRole('button', { name: /^Take \d/ })).not.toBeInTheDocument()
    const log = await call('payJournal')
    expect(log).toHaveLength(before + 1)
    expect(log[0].amount).toBe(40000)
    expect(log[0].method).toBe("kaspi")
  })

  it('asks for confirmation before sending reminders', async () => {
    signInDemo('accountant')
    renderScreen(<PaymentsPage />, { locale: 'en' })
    await userEvent.click(await screen.findByRole('button', {name:'Remind about debts'}, WAIT))
    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByText(/Once per day/)).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button',{name:'Cancel'}))
    await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), WAIT)
  })

  it('the director sees the debts and cannot take money', async () => {
    signInDemo('director')
    renderScreen(<PaymentsPage />, { locale: 'en' })
    await waitFor(() => expect(people().length).toBeGreaterThan(0), WAIT)
    expect(screen.queryByRole('button', { name: /Add a charge|Load a file|Remind/ })).not.toBeInTheDocument()
    await userEvent.click(people()[0])
    const card = within(await screen.findByRole('dialog'))
    await card.findByText('All charges', {}, WAIT)
    expect(card.queryByRole('button', { name: /Take|Refund|Cancel/ })).not.toBeInTheDocument()
  })
})

