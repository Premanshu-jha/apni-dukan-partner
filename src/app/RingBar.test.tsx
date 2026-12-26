import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { QueryClient } from '@tanstack/react-query'
import { forgetThisPerson } from '../features/profile/signOut'
import { ring, stopRinging } from '../lib/ring'
import { useSession } from '../store/session'
import { RingBar } from './RingBar'

const Where = () => <p data-testid="at">{useLocation().pathname + useLocation().search}</p>
const app = (at: string) =>
  render(
    <MemoryRouter initialEntries={[at]}>
      <RingBar />
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  )
const KIRAN = { title: "Kiran can't find your salon", path: '/salon/day?date=2026-12-23&lost=1' }
beforeEach(() => useSession.setState({ user: { id: 'u1' } as never }))
afterEach(() => act(stopRinging))

describe('a customer who can’t find the salon, while the app is open', () => {
  it('rings, and says who over any other screen; a tap opens Today', () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    app('/salon/bookings')
    expect(screen.queryByRole('alert')).toBeNull()
    act(() => ring(KIRAN))
    expect(vibrate).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alert')).toHaveTextContent("Kiran can't find your salon")
    fireEvent.click(screen.getByRole('button', { name: "Kiran can't find your salon" }))
    expect(screen.getByTestId('at')).toHaveTextContent(KIRAN.path)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('on Today only the sound: its card says it there; put away with Close elsewhere', () => {
    const { unmount } = app('/salon/day')
    act(() => ring(KIRAN))
    expect(screen.queryByRole('alert')).toBeNull()
    unmount()
    app('/more')
    act(() => ring(KIRAN))
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('signed out: the customer’s name goes and the sound stops; a message that still arrives (signed out offline) says and plays nothing', () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    const close = vi.fn(async () => {})
    const node = () => ({ frequency: {}, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: () => node(), start() {}, stop() {} })
    vi.stubGlobal('AudioContext', class { currentTime = 0; state = 'running'; destination = {}; close = close; createOscillator = node; createGain = node })
    app('/more')
    act(() => ring(KIRAN))
    expect(screen.getByRole('alert')).toBeInTheDocument()
    act(() => {
      useSession.setState({ user: null })
      forgetThisPerson(new QueryClient())
    })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(close).toHaveBeenCalledTimes(1)
    vibrate.mockClear()
    act(() => ring(KIRAN))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(vibrate).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
