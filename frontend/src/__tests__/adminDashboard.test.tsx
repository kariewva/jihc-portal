import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import { call, resetDemoCore } from '@/services/core.service'
import AdminDashboard from '@/pages/admin/AdminDashboard'
import PeoplePage from '@/pages/work/PeoplePage'

describe('administrator workspace',()=>{
  beforeEach(()=>{
    vi.useFakeTimers({toFake:['Date']})
    vi.setSystemTime(new Date('2026-12-28T08:00:00Z'))
    sessionStorage.clear(); localStorage.clear();resetDemoCore();signInDemo('admin')
  })
  afterEach(()=>vi.useRealTimers())
  it('shows account metrics, seven-day activity and matching academic structure',async()=>{
    renderScreen(<AdminDashboard/>,{locale:'en'})
    const people=await call('people')
    const all=await screen.findByRole('link',{name:/All accounts/})
    expect(all).toHaveTextContent(String(people.length))
    expect(screen.getByRole('link',{name:/Awaiting activation/})).toHaveAttribute('href','/app/admin/users?status=invited')
    expect(screen.getByRole('link',{name:/Reset password/})).toHaveAttribute('href','/app/admin/users?action=reset')
    const days=await call('adminActivity')
    expect(days).toHaveLength(7)
    expect(days.at(-1)?.total).toBe((await call('adminOverview')).activeToday)
    expect(await screen.findByRole('heading',{name:'Academic structure'})).toBeInTheDocument()
    expect(await screen.findByRole('list',{name:'Visitors by day'})).toBeInTheDocument()
  })
  it('filters invited accounts and activates one via confirmation',async()=>{
    renderScreen(<PeoplePage/>,{path:'/app/admin/users',at:'/app/admin/users?status=invited&action=access',locale:'en'})
    const table=await screen.findByRole('table')
    expect(within(table).getAllByRole('row')).toHaveLength(2)
    await userEvent.click(within(table).getByRole('button',{name:'Activate'}))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button',{name:'Confirm'}))
    await waitFor(async()=>expect((await call('people')).find(u=>u.id==='u-demo-invited')?.status).toBe('active'))
    expect(await screen.findByText('No accounts match the filters')).toBeInTheDocument()
  })
  it('gives a temporary password once and keeps it out of the log',async()=>{
    renderScreen(<PeoplePage/>,{path:'/app/admin/users',at:'/app/admin/users?action=reset&role=teacher',locale:'en'})
    await userEvent.click(await screen.findByRole('button',{name:'Reset password'}))
    const dialog=await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('signed out on every device')
    await userEvent.click(within(dialog).getByRole('button',{name:'Create password'}))
    const password=(await within(dialog).findByRole('status')).textContent!
    expect(password).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/)
    const log=await call('auditLog')
    expect(log.some(a=>a.action==='user.password')).toBe(true)
    expect(JSON.stringify(log)).not.toContain(password)
    signInDemo('teacher')
    await expect(call('resetPassword',{id:'u-demo-invited'})).rejects.toMatchObject({status:403})
  })
  it('offers a first password right after a person is added',async()=>{
    renderScreen(<PeoplePage/>,{path:'/app/admin/users',at:'/app/admin/users',locale:'en'})
    await userEvent.click(await screen.findByRole('button',{name:'Add'}))
    await userEvent.type(screen.getByLabelText('Last name'),'Test')
    await userEvent.type(screen.getByLabelText('First name'),'Person')
    await userEvent.type(screen.getByLabelText('Email'),'new.person@college.test')
    await userEvent.click(screen.getByRole('button',{name:'Save'}))
    expect(await screen.findByText(/has no password yet/)).toBeInTheDocument()
  })
})
