import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { authService } from '@/services/auth.service'
import { STORAGE_KEYS } from '@/services/config'
import { demoUsers } from '@/mocks/data'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { ToastProvider } from '@/components/ui/Toast'
import { I18nProvider } from '@/locales'
import { AppRouter } from '@/routes'

describe('temporary password', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem(STORAGE_KEYS.locale, 'en')
    sessionStorage.setItem(STORAGE_KEYS.session, JSON.stringify({ accessToken: 'x', expiresAt: new Date(Date.now() + 3600000).toISOString(), user: demoUsers.librarian, isDemo: false, mustChangePassword: true }))
    history.replaceState(null, '', '/app/library')
  })
  it('shows nothing but the form until a new password is chosen', async () => {
    const change = vi.spyOn(authService, 'changePassword').mockResolvedValue()
    render(<I18nProvider><ToastProvider><AuthProvider><AppRouter /></AuthProvider></ToastProvider></I18nProvider>)
    expect(await screen.findByRole('heading', { name: 'Choose a new password' }, { timeout: 5000 })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Temporary password'), 'abcd-efgh-jkmn')
    await userEvent.type(screen.getByLabelText('New password, at least 8 characters'), 'new-password-1')
    await userEvent.type(screen.getByLabelText('New password once more'), 'other-password')
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }))
    expect(screen.getByRole('alert')).toHaveTextContent('do not match')
    expect(change).not.toHaveBeenCalled()
    await userEvent.clear(screen.getByLabelText('New password once more'))
    await userEvent.type(screen.getByLabelText('New password once more'), 'new-password-1')
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }))
    expect(change).toHaveBeenCalledWith('abcd-efgh-jkmn', 'new-password-1')
    await vi.waitFor(() => expect(screen.queryByRole('heading', { name: 'Choose a new password' })).toBeNull())
    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEYS.session)!).mustChangePassword).toBe(false)
  })
})
