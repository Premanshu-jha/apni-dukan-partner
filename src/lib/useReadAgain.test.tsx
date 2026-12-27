import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/errors'
import { salonKeys } from '../api/salon'
import { forgetThisPerson } from '../features/profile/signOut'
import { shopChanged } from '../features/shop/ownership'
import { useNotKnown, useReadAgain } from './useReadAgain'

const KEY = salonKeys.pause
const read = vi.fn<() => Promise<string>>()
const always = vi.fn()
const here = vi.fn()
let lost: (e: unknown) => void

function Screen() {
  const q = useQuery({ queryKey: KEY, queryFn: read, retry: false })
  const truth = useReadAgain(KEY, always, here)
  lost = truth.lost
  return <p>{truth.notKnown ? 'not known' : (q.data ?? 'loading')}</p>
}
function Row() {
  return <p>{useNotKnown(KEY) ? 'row: not known' : 'row: known'}</p>
}

let qc: QueryClient
const show = (screenOpen: boolean) => (
  <QueryClientProvider client={qc}>
    {screenOpen && <Screen />}
    <Row />
  </QueryClientProvider>
)
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

/** The screen is open, the answer is lost, and nothing can be read. */
async function lostWithoutInternet() {
  read.mockResolvedValueOnce('before')
  const view = render(show(true))
  await pass(10)
  expect(screen.getByText('before')).toBeInTheDocument()
  read.mockRejectedValue(ApiError.network())
  act(() => lost(ApiError.network()))
  await pass(10)
  expect(screen.getByText('not known')).toBeInTheDocument()
  return view
}

describe('what is not known after a lost answer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetAllMocks()
    qc = new QueryClient()
  })
  afterEach(() => {
    qc.clear()
    vi.useRealTimers()
  })

  it('stays not known, and is read on, when the screen is left; known, everybody says it, and nothing reads any more', async () => {
    const view = await lostWithoutInternet()
    view.rerender(show(false))
    const reads = read.mock.calls.length
    await pass(11_000)
    expect(read.mock.calls.length).toBe(reads + 2)
    expect(screen.getByText('row: not known')).toBeInTheDocument()
    view.rerender(show(true))
    expect(screen.getByText('not known')).toBeInTheDocument()
    view.rerender(show(false))
    read.mockResolvedValue('after')
    await pass(5_000)
    expect(screen.getByText('row: known')).toBeInTheDocument()
    expect(always).toHaveBeenCalledTimes(1)
    // The screen that sent it is gone: nothing of it happens on another one
    expect(here).not.toHaveBeenCalled()
    const then = read.mock.calls.length
    await pass(60_000)
    expect(read.mock.calls.length).toBe(then)
    expect(qc.getQueryData(KEY)).toBe('after')
  })

  it.each([
    ['signed out, or another person', () => forgetThisPerson(qc)],
    ['another salon', () => shopChanged(qc, null)],
  ])('%s: over, nothing is read for them', async (_, change) => {
    const view = await lostWithoutInternet()
    view.rerender(show(false))
    act(change)
    expect(screen.getByText('row: known')).toBeInTheDocument()
    const reads = read.mock.calls.length
    await pass(30_000)
    expect(read.mock.calls.length).toBe(reads)
    expect(always).not.toHaveBeenCalled()
  })

  it('an answer lost after somebody else signed in is not theirs', async () => {
    read.mockResolvedValue('before')
    const view = render(show(true))
    await pass(10)
    const old = lost
    view.rerender(show(false))
    act(() => forgetThisPerson(qc))
    view.rerender(show(true))
    await pass(10)
    act(() => old(ApiError.network()))
    expect(screen.getByText('row: known')).toBeInTheDocument()
  })

  it('may not read it any more (taken out of the salon): over', async () => {
    await lostWithoutInternet()
    read.mockRejectedValue(new ApiError(403, { code: 'NO_SHOP', message: 'No shop' }))
    await pass(5_000)
    expect(screen.getByText('row: known')).toBeInTheDocument()
  })
})
