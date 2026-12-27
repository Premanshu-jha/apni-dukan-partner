import { act, render } from '@testing-library/react'
import { BrowserRouter, MemoryRouter, useLocation, useNavigate, type NavigateFunction } from 'react-router'
import { leftAlready } from './nav'

/** The screen still drawn while the tab's history has moved on (Back tapped at once): it must not change the address any more. */
describe('leftAlready', () => {
  let location: ReturnType<typeof useLocation>
  let navigate: NavigateFunction
  function Here() {
    location = useLocation()
    navigate = useNavigate()
    return null
  }
  it('says so as soon as the history shows another screen, before this one is drawn anew; never on the first screen or without a history', () => {
    const { unmount } = render(<BrowserRouter><Here /></BrowserRouter>)
    expect(leftAlready(location)).toBe(false)
    act(() => void navigate('/bookings'))
    const bookings = window.history.state
    expect(leftAlready(location)).toBe(false)
    act(() => void navigate('/day?open=a'))
    expect(leftAlready(location)).toBe(false)
    // The browser is back on the bookings; the router hasn't drawn it yet
    window.history.replaceState(bookings, '', '/bookings')
    expect(leftAlready(location)).toBe(true)
    // Back on the very first screen, which has no key
    window.history.replaceState({ idx: 0 }, '', '/')
    expect(leftAlready(location)).toBe(true)
    unmount()
    window.history.replaceState(null, '', '/')
    render(<MemoryRouter initialEntries={['/day?open=a']}><Here /></MemoryRouter>)
    expect(leftAlready(location)).toBe(false)
  })
})
