import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { ApiError } from '../../api/errors'
import { dayApi, salonKeys } from '../../api/salon'
import { useSession } from '../../store/session'
import { forgetThisPerson } from '../profile/signOut'
import { PauseButton, PausedBanner } from './Pause'

const PAUSED = { pausedUntil: '2099-01-01T00:00:00Z' } as never

afterEach(() => vi.restoreAllMocks())

describe('pausing and resuming', () => {
  it('reads the offers again: a waiting offer message moves with the pause', async () => {
    vi.spyOn(dayApi, 'pause').mockResolvedValue({ pausedUntil: new Date(Date.now() + 3600_000).toISOString() })
    vi.spyOn(dayApi, 'resume').mockResolvedValue({ pausedUntil: null })
    const qc = new QueryClient()
    const reread = vi.spyOn(qc, 'invalidateQueries')
    render(
      <QueryClientProvider client={qc}>
        <PausedBanner />
      </QueryClientProvider>,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Resume' }))
    await waitFor(() => expect(reread).toHaveBeenCalledWith({ queryKey: ['salon', 'offers'] }))
  })
})

// "Paused until" of one salon is nothing for the next person on this phone
it.each(['the answer comes', 'the answer is lost, and the read after it comes'] as const)('signed out while a pause is being sent, and then %s: nothing is kept', async (how) => {
  useSession.setState({ status: 'signedIn', user: { id: 'u1' } } as never)
  let send!: { yes: (v: never) => void; no: (e: unknown) => void }
  let read!: (v: never) => void
  vi.spyOn(dayApi, 'pauseUntil').mockImplementation(() => new Promise((yes, no) => (send = { yes, no })))
  vi.spyOn(dayApi, 'pause').mockResolvedValueOnce({ pausedUntil: null } as never).mockImplementation(() => new Promise((r) => (read = r)))
  const qc = new QueryClient()
  render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <PauseButton three={false} />
      </QueryClientProvider>
    </MemoryRouter>,
  )
  await act(async () => {})
  fireEvent.click(screen.getByRole('button', { name: 'Pause bookings' }))
  await act(() => new Promise((r) => setTimeout(r, 600)))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Pause' })))
  const lost = how !== 'the answer comes'
  if (lost) {
    fireEvent.keyDown(document, { key: 'Escape' })
    await act(async () => send.no(ApiError.network()))
  }
  useSession.setState({ status: 'signedOut', user: null })
  forgetThisPerson(qc)
  const kept = vi.spyOn(qc, 'setQueryData')
  await act(async () => (lost ? read(PAUSED) : send.yes(PAUSED)))
  await act(async () => {})
  expect(kept.mock.calls.filter(([key]) => JSON.stringify(key) === JSON.stringify(salonKeys.pause))).toEqual([])
})
