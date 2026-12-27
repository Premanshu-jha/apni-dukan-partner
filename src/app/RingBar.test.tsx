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

  /** His card as LostCards draws it, its title `top` px down the screen (640 px high). */
  const card = (name: string, top: number, sending = `${name} 1`) => {
    const box = document.createElement('section')
    box.dataset.lostWaits = sending
    box.dataset.lostName = name
    const title = box.appendChild(document.createElement('h2'))
    title.getBoundingClientRect = () => ({ top, bottom: top + 40, height: 40 }) as DOMRect
    document.body.append(box)
    return box
  }
  describe('on Today', () => {
    beforeEach(() => {
      vi.useFakeTimers({ now: new Date('2026-12-26T05:30:00Z') })
      window.innerHeight = 640
    })
    afterEach(() => {
      document.body.innerHTML = ''
      vi.useRealTimers()
    })
    const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))
    const bar = () => screen.queryByRole('alert')

    it.each(['/salon/day', '/salon/day?date=2026-12-26'])('%s: only the sound, as its card comes there; and none when that card scrolls away later', (at) => {
      app(at)
      act(() => ring(KIRAN))
      expect(bar()).toBeNull()
      const his = card('Kiran', 120)
      pass(300)
      his.remove()
      pass(5_000)
      expect(bar()).toBeNull()
    })

    it.each(['2026-12-24', '2026-12-27'])('another day is on the screen (%s): the bar says who, and stays until it is tapped', (date) => {
      app(`/salon/day?date=${date}`)
      act(() => ring(KIRAN))
      expect(bar()).toHaveTextContent("Kiran can't find your salon")
      pass(60_000)
      fireEvent.click(screen.getByRole('button', { name: "Kiran can't find your salon" }))
      expect(screen.getByTestId('at')).toHaveTextContent(KIRAN.path)
      expect(bar()).toBeNull()
    })

    it('his card is scrolled away, behind the bottom bar, under a sheet, or never came: the bar, until the card is in sight', () => {
      app('/salon/day')
      act(() => ring(KIRAN))
      pass(1_600)
      expect(bar()).not.toBeNull()   // no card came
      const up = card('Kiran', -300)
      pass(300)
      expect(bar()).not.toBeNull()
      up.remove()
      const down = card('Kiran', 590)
      pass(300)
      expect(bar()).not.toBeNull()
      down.remove()
      card('Kiran', 120)
      const sheet = document.createElement('div')
      sheet.setAttribute('role', 'dialog')
      sheet.setAttribute('aria-modal', 'true')
      document.body.append(sheet)
      pass(300)
      expect(bar()).not.toBeNull()
      sheet.remove()
      pass(300)
      expect(bar()).toBeNull()
    })

    it('another customer’s card in sight is not his; a customer without a name: the card that came with the message', () => {
      const arjun = card('Arjun', 120)
      app('/salon/day')
      act(() => ring(KIRAN))
      const his = card('Kiran', 900)
      pass(1_600)
      expect(bar()).not.toBeNull()
      act(stopRinging)
      his.remove()
      act(() => ring({ ...KIRAN, title: 'ఒక కస్టమర్‌కు మీ సెలూన్ కనిపించడం లేదు' }))
      pass(1_600)
      expect(bar()).not.toBeNull()   // only Arjun's is there, and it was before
      card('A customer', 300)
      pass(300)
      expect(bar()).toBeNull()
      arjun.remove()
    })
  })

  it('put away with Close', () => {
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
