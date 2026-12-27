import { act, renderHook } from '@testing-library/react'
import { authApi } from '../api/auth'
import type { User } from '../api/types'
import { useSession } from '../store/session'
import { useNumberSeen, useSeenByCustomers, useStillSeen } from './numberSeen'

const me = (customersSeePhone: boolean | null) => ({ id: 'u1', customersSeePhone }) as unknown as User
/** GET /auth/me, answered when the test says so */
function waits() {
  let answer!: (u: User) => void
  vi.spyOn(authApi, 'me').mockReturnValue(new Promise<User>((done) => { answer = done }))
  return async (seen: boolean) => act(async () => answer(me(seen)))
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  act(() => useNumberSeen.getState().done())
})

describe('before he changes his number', () => {
  beforeEach(() => void vi.useFakeTimers())

  it('waits 4 seconds for the answer, not less and not more', () => {
    waits()
    const { result } = renderHook(() => useSeenByCustomers())
    act(() => void vi.advanceTimersByTime(3999))
    expect(result.current).toBe('asking')
    act(() => void vi.advanceTimersByTime(1))
    expect(result.current).toBe('unknown')
  })

  it.each([[true, 'yes'], [false, 'unknown']])('a late answer %s: %s', async (seen, now) => {
    const answer = waits()
    const { result } = renderHook(() => useSeenByCustomers())
    act(() => void vi.advanceTimersByTime(4000))
    await answer(seen)
    expect(result.current).toBe(now)
  })
})

describe('the sheet, shown again', () => {
  const tell = () => act(() => useNumberSeen.getState().tell('u1'))
  const later = () => act(() => useNumberSeen.setState({ fresh: false }))

  it('just said by the server: not asked', () => {
    const asked = vi.spyOn(authApi, 'me')
    tell()
    renderHook(() => useStillSeen(true))
    expect(asked).not.toHaveBeenCalled()
  })

  it.each([[false, null], [true, 'u1'], [null, 'u1']])('customersSeePhone %s: kept for %s', async (seen, kept) => {
    vi.spyOn(authApi, 'me').mockResolvedValue(me(seen))
    tell()
    later()
    await act(async () => void renderHook(() => useStillSeen(true)))
    expect(useNumberSeen.getState().userId).toBe(kept)
  })

  it('a no from before he was told anew takes nothing away', async () => {
    const answer = waits()
    tell()
    later()
    renderHook(() => useStillSeen(true))
    tell()
    await answer(false)
    expect(useNumberSeen.getState().userId).toBe('u1')
  })

  it('signed out and in again: asked', () => {
    tell()
    act(() => useSession.getState().signOut())
    expect(useNumberSeen.getState().fresh).toBe(false)
  })
})
