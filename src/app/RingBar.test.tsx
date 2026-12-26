import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { ring, stopRinging } from '../lib/ring'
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
})
