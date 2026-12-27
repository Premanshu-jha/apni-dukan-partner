import type { Location } from 'react-router'
import type { User } from '../api/types'
import { mayLeave, useLeaveGuard } from '../lib/leaveGuard'
import { renderHook } from '@testing-library/react'
import { heldScreen, holdScreen, letGo, placeAfter } from './heldScreen'
import { useSession } from './session'

const user = { id: 'u1', phone: '9848012345', name: 'Ravi', email: 'r@x.in', emailVerified: true, consentNeeded: false } as unknown as User
const at = (pathname: string): Location => ({ pathname, search: '?a=1', hash: '', state: { from: '/setup' }, key: 'k', unstable_mask: undefined }) as Location

beforeEach(() => {
  letGo()
  useSession.setState({ status: 'signedIn', user })
})

describe('the screen held while the privacy policy is asked', () => {
  it('is where the yes leads back to, with what it was opened with; not while something is still missing, nor for somebody else', () => {
    holdScreen(at('/setup/services'), 'u1')
    expect(placeAfter(user)).toEqual({ to: '/setup/services?a=1', state: { from: '/setup' } })
    expect(placeAfter({ ...user, consentNeeded: true }).to).toBe('/welcome/agree')
    expect(placeAfter({ ...user, id: 'u2' }).to).toBe('/')
  })

  it('goes with the session: signed out, or somebody else signed in', () => {
    holdScreen(at('/salon/walk-in'), 'u1')
    useSession.setState({ user: { ...user, consentNeeded: true } })
    expect(heldScreen()).not.toBeNull()
    useSession.setState({ user: { ...user, id: 'u2' } })
    expect(heldScreen()).toBeNull()
    holdScreen(at('/salon/walk-in'), 'u2')
    useSession.setState({ status: 'signedOut', user: null })
    expect(heldScreen()).toBeNull()
  })

  it('the phone\'s Back on the policy asks nothing about what is typed on it', () => {
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { unmount } = renderHook(() => useLeaveGuard(true, 'Leave?'))
    expect(mayLeave()).toBe(false)
    holdScreen(at('/salon/walk-in'), 'u1')
    expect(mayLeave()).toBe(true)
    expect(ask).toHaveBeenCalledTimes(1)
    unmount()
  })
})
