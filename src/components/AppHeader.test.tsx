import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import type { Shop } from '../api/types'

// The kirana switch, both ways (its own reading of VITE_KIRANA_ENABLED is in lib/config.test.ts)
const sw = vi.hoisted(() => ({ on: false }))
vi.mock('../lib/config', async (orig) => ({
  ...(await orig<typeof import('../lib/config')>()),
  kiranaOn: () => sw.on,
  shopTypeOn: (type: string) => type === 'SALON' || (type === 'KIRANA' && sw.on),
}))

const { ShopContext } = await import('../api/shop')
const { Bare, Shell } = await import('../app/Shell')
const { useSession } = await import('../store/session')
const { Page } = await import('./ui')

function at(path: string, role: Shop['myRole'] = 'OWNER', type: Shop['type'] = 'SALON') {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ShopContext.Provider value={{ name: 'Shine Salon', type, status: 'ACTIVE', myRole: role } as unknown as Shop}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route element={<Shell />}>
              <Route path="/salon/day" element={<p>Today screen</p>} />
              <Route path="/salon/bookings" element={<p>Bookings screen</p>} />
              <Route path="/setup" element={<p>Salon screen</p>} />
              <Route path="/more" element={<p>You screen</p>} />
              <Route path="/kirana/counter" element={<p>Counter screen</p>} />
            </Route>
            <Route element={<Bare />}>
              <Route path="/salon/walk-in" element={<p>Walk-in screen</p>} />
              <Route path="/salon/info" element={<Page title="Salon details" back>Details</Page>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ShopContext.Provider>
    </QueryClientProvider>,
  )
}

describe('AppHeader, the top bar of the tab screens', () => {
  beforeEach(() => {
    // The bell and Help's reply dot ask the backend: never answered here
    vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}))
    useSession.setState({ status: 'signedIn', user: { id: 'u1', name: 'Ravi Kumar' } } as never)
  })
  afterEach(() => {
    vi.restoreAllMocks()
    sw.on = false
  })

  it.each(['/salon/day', '/salon/bookings', '/setup', '/more'])('is on the tab screen %s, with PARTNER under the logo', (path) => {
    at(path)
    const bar = screen.getByRole('banner')
    expect(bar.querySelector('img[src="/brand/logo-on-dark.svg"]')).toBeInTheDocument()
    expect(bar).toHaveTextContent('Partner')
  })

  it('is not on inner screens (they keep their own bar)', () => {
    at('/salon/walk-in')
    expect(screen.getByText('Walk-in screen')).toBeInTheDocument()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
  })

  it('has the language, Help and the bell, each named for screen readers', () => {
    at('/salon/bookings')
    const bar = screen.getByRole('banner')
    expect(bar.querySelector('button[aria-label="Language: English"]')).toHaveTextContent('EN')
    expect(screen.getByRole('link', { name: 'Help' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Messages' })).toHaveAttribute('href', '/notifications')
  })

  it('the logo opens the first tab (Today)', async () => {
    at('/more')
    await userEvent.click(screen.getByRole('link', { name: /Clozest Partner/ }))
    expect(screen.getByText('Today screen')).toBeInTheDocument()
  })

  it.each([
    ['no name yet', null, '◉'],
    ['a blank name', '   ', '◉'],
    ['a very long name', 'Venkata Satyanarayana Murthy Garu Of Kondapur', 'V'],
    ['a name in Hindi', 'सत्यनारायण', 'स'],
    ['a name starting with an emoji', '😀 Ravi', '😀'],
  ])('the initial with %s', (_, name, initial) => {
    useSession.setState({ status: 'signedIn', user: { id: 'u1', name } } as never)
    const { container } = at('/salon/day')
    expect(container.querySelector('header a[href="/more"]')).toHaveTextContent(initial)
  })

  it('a helper: the top bar and the Salon tab; a barber: the top bar, no Salon tab', () => {
    at('/salon/day', 'HELPER')
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Salon' })).toBeInTheDocument()
    cleanup()
    at('/salon/day', 'BARBER')
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Salon' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Today' })).toBeInTheDocument()
  })

  it('a kirana with the switch on: the logo opens the counter, the kirana tabs below', async () => {
    sw.on = true
    at('/more', 'OWNER', 'KIRANA')
    expect(screen.getByRole('link', { name: 'Counter' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: /Clozest Partner/ }))
    expect(screen.getByText('Counter screen')).toBeInTheDocument()
  })

  it('a kirana with the switch off: the salon tabs, and the logo opens Today', async () => {
    at('/more', 'OWNER', 'KIRANA')
    expect(screen.queryByRole('link', { name: 'Counter' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: /Clozest Partner/ }))
    expect(screen.getByText('Today screen')).toBeInTheDocument()
  })

  it('an inner screen keeps its own bar with Help, and no top bar', () => {
    at('/salon/info')
    expect(screen.getByRole('heading', { name: 'Salon details' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Help' })).toHaveLength(1)
    expect(screen.queryByRole('banner', { name: undefined })?.querySelector('img[src="/brand/logo-on-dark.svg"]')).toBeFalsy()
  })

  it('one Help and one bell on a tab screen', () => {
    at('/salon/day')
    expect(screen.getAllByRole('link', { name: 'Help' })).toHaveLength(1)
    expect(screen.getAllByRole('link', { name: 'Messages' })).toHaveLength(1)
  })

  it('shows the initial of the name, a shortcut to You that screen readers skip (the You tab is theirs)', () => {
    const { container } = at('/salon/day')
    const avatar = container.querySelector('header a[href="/more"]')!
    expect(avatar).toHaveTextContent(/^R$/)
    expect(avatar).toHaveAttribute('aria-hidden', 'true')
    expect(avatar).toHaveAttribute('tabindex', '-1')
  })

  it('the active tab is in bold, and the one line of the bar is its own', () => {
    at('/salon/bookings')
    const active = screen.getByRole('link', { name: 'Bookings' })
    expect(active).toHaveClass('font-semibold', 'text-link')
    const line = document.querySelectorAll('nav .bg-link')
    expect(line).toHaveLength(1)
    expect(line[0]).toBeVisible()
    expect(line[0]).toHaveAttribute('data-marker', active.querySelector('[data-mark]')!.getAttribute('data-mark'))
  })
})
