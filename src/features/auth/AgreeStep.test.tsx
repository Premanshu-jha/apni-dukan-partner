import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { authApi } from '../../api/auth'
import { ApiError } from '../../api/errors'
import type { User } from '../../api/types'
import { type Lang, resetLanguageForTests, setLanguage } from '../../i18n'
import { useSession } from '../../store/session'
import { AgreeStep } from './AgreeStep'

const user: User = {
  id: 'u1', phone: '9848012345', name: null, email: null, emailVerified: false, admin: false,
  consentNeeded: true, policyVersion: '2026-12-03',
}

/** The policy screen, standing in: its Back returns to the agree screen (drawn again). */
function Back() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>back from privacy</button>
}

function open(who: User = user) {
  useSession.setState({ status: 'signedIn', user: who })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/welcome/agree']}>
        <Routes>
          <Route path="/welcome/agree" element={<AgreeStep />} />
          <Route path="/welcome/email" element={<p>email screen</p>} />
          <Route path="/" element={<p>home screen</p>} />
          <Route path="/signin" element={<p>sign-in screen</p>} />
          <Route path="/privacy" element={<Back />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AgreeStep', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    resetLanguageForTests()
  })

  it('needs the 18+ tick, then agrees to the version the backend gave and goes on to the email', async () => {
    const agree = vi.spyOn(authApi, 'agree').mockResolvedValue({ ...user, consentNeeded: false })
    open()
    expect(screen.getByRole('heading', { name: 'Before you start' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy')
    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms')
    const go = screen.getByRole('button', { name: 'Agree and continue' })
    // Tapped before the tick: nothing is agreed to, the tick is shown
    await userEvent.click(go)
    expect(agree).not.toHaveBeenCalled()
    expect(screen.getByRole('checkbox', { name: /I am 18 or older/ })).toHaveFocus()
    await userEvent.click(screen.getByRole('checkbox', { name: /I am 18 or older/ }))
    await userEvent.click(go)
    expect(agree).toHaveBeenCalledWith('2026-12-03')
    expect(await screen.findByText('email screen')).toBeInTheDocument()
    expect(useSession.getState().user?.consentNeeded).toBe(false)
  })

  it('someone who already uses Clozest is told the policy changed, and when; agreeing goes Home', async () => {
    const done = { ...user, name: 'Riya', email: 'r@x.in', emailVerified: true }
    vi.spyOn(authApi, 'agree').mockResolvedValue({ ...done, consentNeeded: false })
    open(done)
    expect(screen.getByRole('heading', { name: 'Our privacy policy changed' })).toBeInTheDocument()
    expect(screen.getByText(/It changed on 3 December 2026/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox'))
    await userEvent.click(screen.getByRole('button', { name: 'Agree and continue' }))
    expect(await screen.findByText('home screen')).toBeInTheDocument()
  })

  it('409 POLICY_CHANGED: reads the new version, clears the tick and asks again', async () => {
    const agree = vi.spyOn(authApi, 'agree')
      .mockRejectedValueOnce(new ApiError(409, { code: 'POLICY_CHANGED', message: 'The privacy policy changed.', details: { version: '2026-12-28' } }))
      .mockResolvedValueOnce({ ...user, consentNeeded: false })
    vi.spyOn(authApi, 'me').mockResolvedValue({ ...user, policyVersion: '2026-12-28' })
    open()
    await userEvent.click(screen.getByRole('checkbox'))
    await userEvent.click(screen.getByRole('button', { name: 'Agree and continue' }))
    expect(await screen.findByText(/The policy changed just now/)).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    await userEvent.click(screen.getByRole('checkbox'))
    await userEvent.click(screen.getByRole('button', { name: 'Agree and continue' }))
    expect(agree).toHaveBeenLastCalledWith('2026-12-28')
    expect(await screen.findByText('email screen')).toBeInTheDocument()
  })

  it('keeps the tick while the person reads the policy and comes back', async () => {
    open()
    await userEvent.click(screen.getByRole('checkbox'))
    await userEvent.click(screen.getByRole('link', { name: 'Privacy policy' }))
    await userEvent.click(await screen.findByRole('button', { name: 'back from privacy' }))
    expect(await screen.findByRole('checkbox')).toBeChecked()
    expect(screen.getByRole('button', { name: 'Agree and continue' })).toBeEnabled()
  })

  it('a tick is never carried to another version of the policy, or past a sign-out', async () => {
    open()
    await userEvent.click(screen.getByRole('checkbox'))
    cleanup()
    open({ ...user, policyVersion: '2026-12-28' })
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    await userEvent.click(screen.getByRole('checkbox'))
    cleanup()
    useSession.setState({ status: 'signedOut', user: null })
    open({ ...user, policyVersion: '2026-12-28' })
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })

  it('"Not now" that fails (offline) says why and can be tapped again', async () => {
    vi.spyOn(authApi, 'logout').mockResolvedValue(undefined)
    const signOut = await import('../profile/signOut')
    vi.spyOn(signOut, 'signOutHere').mockRejectedValueOnce(new ApiError(0, { code: 'NETWORK', message: '' }))
    open()
    await userEvent.click(screen.getByRole('button', { name: 'Not now: sign out' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Not now: sign out' })).toBeEnabled()
  })

  it('"Not now" signs out', async () => {
    vi.spyOn(authApi, 'logout').mockResolvedValue(undefined)
    open()
    await userEvent.click(screen.getByRole('button', { name: 'Not now: sign out' }))
    expect(await screen.findByText('sign-in screen')).toBeInTheDocument()
    expect(useSession.getState().status).toBe('signedOut')
  })

  it.each(['en', 'hi', 'te', 'ta', 'kn', 'mr'] as Lang[])('in %s, five points in this order: the number everyone sees, the page open to anyone, how we use it, what staff should know, and what is kept', async (lang) => {
    const read = (area: string) =>
      JSON.parse(readFileSync(join(process.cwd(), `src/i18n/${lang}/${area}.json`), 'utf8')) as Record<string, string>
    await act(async () => {
      await setLanguage(lang)
    })
    open()
    const auth = read('auth')
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([read('number').agreePoint, auth.agreePoint2, auth.agreePoint1, auth.agreeStaff, auth.agreePoint3])
  })

  it('in Hindi, the words are Hindi', async () => {
    const read = (area: string) =>
      JSON.parse(readFileSync(join(process.cwd(), `src/i18n/hi/${area}.json`), 'utf8')) as Record<string, string>
    await act(async () => {
      await setLanguage('hi')
    })
    open()
    expect(screen.getByRole('button', { name: read('auth').agreeButton })).toBeInTheDocument()
    expect(screen.getByText(read('auth').agreePoint3)).toBeInTheDocument()
  })
})
