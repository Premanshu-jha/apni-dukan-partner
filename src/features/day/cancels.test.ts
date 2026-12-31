import { QueryClient } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import { ApiError } from '../../api/errors'
import { dayApi } from '../../api/salon'
import type { Appointment, DayView } from '../../api/types'
import { useSession } from '../../store/session'
import { forgetThisPerson } from '../profile/signOut'
import { cancelFailed, cancelGoing, forgetCancels, lookAtCancel, pauseSent, sendCancel, settleFailed, useFailed } from './cancels'

const A = { id: 'a1', kind: 'BOOKING', status: 'CONFIRMED', startsAt: '2026-12-23T12:00:00+05:30' } as Appointment
const day = (status: string) => ({ date: '2026-12-23', barbers: [{ staffId: 'st1', name: 'Ravi', hours: [], appointments: [{ ...A, status }] }] }) as unknown as DayView
const signIn = (id: string | null) => useSession.setState({ status: id ? 'signedIn' : 'signedOut', user: id ? ({ id } as never) : null })
const told = () => renderHook(() => useFailed()).result.current
const REFUSED = new ApiError(409, { code: 'WRONG_STATUS', message: 'x' })

/** A cancel whose answer the test gives. */
function sent() {
  let fail!: (e: unknown) => void
  let yes!: () => void
  vi.spyOn(dayApi, 'cancel').mockImplementation(() => new Promise((ok, no) => { yes = () => ok({} as never); fail = no }))
  const answer = sendCancel(A, 'Our staff member is unwell', 'cancel').then(() => 'done', () => 'failed')
  return { answer, fail: (e: unknown) => fail(e), yes: () => yes() }
}

beforeEach(() => signIn('owner'))
afterEach(() => {
  forgetCancels()
  vi.restoreAllMocks()
})

describe('a cancel belongs to the person who sent it', () => {
  it('failed and not told yet: gone at sign-out', async () => {
    const c = sent()
    c.fail(REFUSED)
    expect(await c.answer).toBe('failed')
    expect([cancelFailed('a1')?.reason, told().length]).toEqual(['Our staff member is unwell', 1])
    signIn(null)
    forgetThisPerson(new QueryClient())
    signIn('owner')
    expect([cancelFailed('a1'), told()]).toEqual([null, []])
  })

  it('sent, signed out, somebody else signs in, and then it fails: that one finds nothing, and no day is read as them', async () => {
    const read = vi.spyOn(dayApi, 'day').mockResolvedValue(day('CONFIRMED'))
    const c = sent()
    signIn(null)
    forgetThisPerson(new QueryClient())
    signIn('barber')
    expect(cancelGoing('a1')).toBeNull()
    c.fail(ApiError.network())
    expect(await c.answer).toBe('failed')
    expect([cancelGoing('a1'), cancelFailed('a1'), told()]).toEqual([null, null, []])
    expect(read).not.toHaveBeenCalled()
    // Nor does the first one, back again: it was forgotten
    signIn('owner')
    expect([cancelGoing('a1'), cancelFailed('a1'), told()]).toEqual([null, null, []])
  })

  it('even without a sign-out in between, nobody else finds it, on its way or failed', async () => {
    const c = sent()
    signIn('barber')
    expect(cancelGoing('a1')).toBeNull()
    c.fail(REFUSED)
    await c.answer
    expect([cancelFailed('a1'), told()]).toEqual([null, []])
  })
})

describe('the answer never came', () => {
  it('the day says it is cancelled: done, and nobody is told that it failed', async () => {
    vi.spyOn(dayApi, 'day').mockResolvedValue(day('CANCELLED_BY_SALON'))
    const c = sent()
    c.fail(ApiError.network())
    expect(await c.answer).toBe('done')
    expect(told()).toEqual([])
  })

  it.each([['still booked', () => Promise.resolve(day('CONFIRMED'))], ['not readable either', () => Promise.reject(ApiError.network())]] as const)('%s: told as a failure', async (_what, read) => {
    vi.spyOn(dayApi, 'day').mockImplementation(read)
    const c = sent()
    c.fail(ApiError.network())
    expect(await c.answer).toBe('failed')
    expect(told()).toHaveLength(1)
    // The board, read later, says that it is cancelled after all
    settleFailed(day('CONFIRMED'))
    expect(told()).toHaveLength(1)
    settleFailed(day('CANCELLED_BY_SALON'))
    expect(told()).toEqual([])
  })

  it('a late customer was added as a walk-in meanwhile: closed as cancelled by the salon too, but nobody told them, so it failed', async () => {
    const late = day('CANCELLED_BY_SALON')
    late.barbers![0].appointments[0].cancelReasonCode = 'CAME_LATE'
    vi.spyOn(dayApi, 'day').mockResolvedValue(late)
    const c = sent()
    c.fail(ApiError.network())
    expect(await c.answer).toBe('failed')
  })

  it('a clear no is believed: no day is read', async () => {
    const read = vi.spyOn(dayApi, 'day')
    const c = sent()
    c.fail(REFUSED)
    await c.answer
    expect(read).not.toHaveBeenCalled()
  })
})

it('fails with its sheet open: the sheet says it, and nobody else', async () => {
  const away = lookAtCancel('a1')
  const c = sent()
  c.fail(REFUSED)
  expect(await c.answer).toBe('failed')
  expect(told()).toEqual([])
  away()
})

it('a pause that fails: kept only when its question has closed, and only for the person who sent it', () => {
  const away = lookAtCancel(null)
  pauseSent().keep(REFUSED)
  expect(told()).toEqual([])
  const sentPause = pauseSent()
  away()
  sentPause.keep(REFUSED)
  expect(told()).toMatchObject([{ a: null, error: REFUSED }])
  const late = pauseSent()
  signIn(null)
  forgetThisPerson(new QueryClient())
  signIn('barber')
  late.keep(REFUSED)
  expect(told()).toEqual([])
})
