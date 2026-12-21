import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import type { Shop, ShopRole } from '../../api/types'
import { provideForTests, resetLanguageForTests, setLanguage } from '../../i18n'
import { useSession } from '../../store/session'
import { NeedHelp } from './NeedHelp'

const state = vi.hoisted(() => ({ mine: vi.fn(), shop: null as Shop | null }))
// GET /helpdesk/chat/state (the chat card); nothing else is asked for here
vi.mock('../../api/client', async (orig) => ({
  ...(await orig<typeof import('../../api/client')>()),
  api: (method: string, path: string) => (method === 'GET' && path === '/api/v1/helpdesk/chat/state' ? state.mine() : Promise.reject(new Error(path))),
}))
vi.mock('../../api/shop', async (orig) => ({
  ...(await orig<typeof import('../../api/shop')>()),
  useMyShop: (enabled = true) => (enabled ? { data: state.shop, isSuccess: true } : { data: undefined, isSuccess: false }),
}))

const USER = { id: 'u1', phone: '9876543210', name: 'Ravi', email: 'ravi@example.com', emailVerified: true, admin: false }
const shop = (myRole: ShopRole, status: Shop['status'] = 'APPROVED') => ({ myRole, status, type: 'SALON', name: 'Style Studio' }) as Shop
const noChat = { unread: 0, readSeq: 0, lastReply: null, request: null }
const answered = { unread: 1, readSeq: 3, lastReply: { seq: 4, supportName: 'Meena', preview: 'Your new front photo is approved.', at: '2026-12-16T05:00:00Z', hasFiles: false }, request: { id: 'r1', number: 'CLZ-1190', status: 'WAITING', dueBy: null, resolvedAt: null, writingReopens: false } }

function Where() {
  const l = useLocation()
  return <p data-testid="where">{l.pathname + l.search}</p>
}

function open(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/help" element={<><NeedHelp /><Where /></>} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  resetLanguageForTests()
  state.mine.mockReset()
  state.mine.mockResolvedValue(noChat)
  state.shop = shop('OWNER')
  useSession.setState({ status: 'signedIn', user: USER })
})

describe('the help page', () => {
  it('opens with the chat first: Start chat, a person reads every message, the hours', async () => {
    open('/help?from=%2Fsalon%2Fwalk-in&topic=Walk-in')
    expect(screen.getByRole('heading', { name: 'Chat with us' })).toBeInTheDocument()
    expect(screen.getByText(/A person reads every message · Our team replies 10 AM–7 PM/)).toBeInTheDocument()
    // The chat knows the screen it was opened from (a key for support); calling and WhatsApp come after it
    const start = screen.getByRole('link', { name: 'Start chat' })
    expect(start).toHaveAttribute('href', '/help/chat?from=salon%2Fwalk-in')
    expect(start.compareDocumentPosition(screen.getByRole('link', { name: 'Call us' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByRole('link', { name: /My requests/ })).not.toBeInTheDocument()
  })

  it('an answer not read yet shows itself on the card, with who wrote it; Open chat', async () => {
    state.mine.mockResolvedValue(answered)
    open('/help')
    expect(await screen.findByText('Your new front photo is approved.')).toBeInTheDocument()
    expect(screen.getByText('Clozest support · Meena')).toBeInTheDocument()
    expect(screen.getByText('New reply')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open chat' })).toHaveAttribute('href', '/help/chat')
  })

  it('a screen\'s "Write to us" opens the chat with its words in the box, and the screen it came from', () => {
    open('/help?write=1&about=Walk-in&text=The+app+said%3A+%E2%80%9COffline%E2%80%9D&from=%2Fsalon%2Fwalk-in')
    const where = new URL(`http://x${screen.getByTestId('where').textContent}`)
    expect(where.pathname).toBe('/help/chat')
    expect(where.searchParams.get('text')).toBe('The app said: “Offline”')
    expect(where.searchParams.get('from')).toBe('salon/walk-in')
  })

  it('the screen it came from comes first, and only answers for screens this role can open', () => {
    state.shop = shop('BARBER')
    open('/help?from=%2Fsalon%2Fday')
    const here = screen.getByRole('heading', { name: 'About this screen' }).parentElement!
    expect(within(here).getByText("What is the customer's 4-digit code?")).toBeInTheDocument()
    expect(screen.queryByText('How do I add or change a service, its price or picture?')).not.toBeInTheDocument()
    expect(screen.queryByText('Too busy: how do I stop online bookings for a while?')).not.toBeInTheDocument()
  })

  it('search narrows the answers as they type; each answer says the screen\'s own button words and goes there', () => {
    open('/help')
    fireEvent.change(screen.getByLabelText('Search the answers'), { target: { value: 'holiday' } })
    expect(screen.getByText('1 answer')).toBeInTheDocument()
    expect(screen.getByText(/^Salon › “Closed days”\. Pick the date/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Take me there: How do I close the salon for a festival or holiday?' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/salon/closures')
  })

  it('a helper is told the owner changes it; nothing matching offers to ask us with the words typed', async () => {
    state.shop = shop('HELPER')
    open('/help')
    fireEvent.change(screen.getByLabelText('Search the answers'), { target: { value: 'opening hours' } })
    expect(screen.getAllByText('Only the owner can change this; you can see it there.').length).toBeGreaterThan(0)
    fireEvent.change(screen.getByLabelText('Search the answers'), { target: { value: 'gst invoice' } })
    expect(screen.getByText('No answer for “gst invoice” yet.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ask us instead' }))
    // What they searched for starts their words in the chat
    expect(screen.getByTestId('where')).toHaveTextContent('/help/chat?text=gst+invoice')
  })

  it('in another language, the English words find an answer too', async () => {
    provideForTests('hi', { howto: { closedDaysQ: 'त्योहार पर सैलून कैसे बंद करें?', closedDaysA: '{salon} › “{closed}”' } })
    await act(() => setLanguage('hi'))
    open('/help')
    fireEvent.change(screen.getByLabelText('Search the answers'), { target: { value: 'holiday' } })
    expect(screen.getByText('त्योहार पर सैलून कैसे बंद करें?')).toBeInTheDocument()
  })

  it('"Show the app tips again" is right under the search box, and first in "About this screen" from Today', () => {
    const first = open('/help?from=%2Fsetup')
    const search = screen.getByLabelText('Search the answers')
    const tips = screen.getByRole('link', { name: 'Show the app tips again' })
    expect(search.parentElement!.nextElementSibling).toBe(tips)
    first.unmount()
    open('/help?from=%2Fsalon%2Fday')
    const here = screen.getByRole('heading', { name: 'About this screen' }).parentElement!
    expect(here.children[1]).toBe(screen.getByRole('link', { name: 'Show the app tips again' }))
    expect(screen.getAllByRole('link', { name: 'Show the app tips again' })).toHaveLength(1)
  })

  it('the share answer says where it is and the buttons by their names', () => {
    open('/help')
    fireEvent.change(screen.getByLabelText('Search the answers'), { target: { value: 'share' } })
    // The owner and helpers find it in the Salon tab (a barber, who has none, on his You tab)
    expect(screen.getByText(/Salon › “Share your salon”\. Tap “Share on WhatsApp”.*“Download poster”/)).toBeInTheDocument()
  })

  it('while the salon is still a draft: the answers about registering (what the video shows, the licence, the pin)', () => {
    state.shop = shop('OWNER', 'DRAFT')
    open('/help')
    expect(screen.getByRole('link', { name: 'Start chat' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Registering your salon' })).toBeInTheDocument()
    expect(screen.getByText('What should the salon video show?')).toBeInTheDocument()
    expect(screen.getByText(/tap “Use my location”/)).toBeInTheDocument()
    // No Today yet: no "tips again"
    expect(screen.queryByRole('link', { name: 'Show the app tips again' })).not.toBeInTheDocument()
  })

  it('a helper waiting for approval, or someone with no shop yet: the answers about joining', () => {
    state.shop = shop('HELPER', 'PENDING_VISIT')
    const first = open('/help')
    expect(screen.getByRole('heading', { name: 'Joining a salon' })).toBeInTheDocument()
    expect(screen.getByText('I joined the wrong salon: how do I leave?')).toBeInTheDocument()
    expect(screen.getByText(/Tap “Leave Style Studio” on your first screen/)).toBeInTheDocument()
    first.unmount()
    state.shop = null
    open('/help')
    expect(screen.getByText('My owner invited me: where is the invitation?')).toBeInTheDocument()
    expect(screen.getByText(/tap “Accept”/)).toBeInTheDocument()
    expect(screen.getByText('What should the salon video show?')).toBeInTheDocument()
    expect(screen.queryByText('I joined the wrong salon: how do I leave?')).not.toBeInTheDocument()
  })
})

describe('Call us and WhatsApp us, for everyone', () => {
  it('only the name missing: says the name (not the email), "Add my name"', () => {
    useSession.setState({ status: 'signedIn', user: { ...USER, name: null } })
    open('/help')
    expect(screen.getByText('Writing to us needs your name')).toBeInTheDocument()
    expect(screen.queryByText('Writing to us needs your email')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add my name' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/welcome/name')
  })

  it('without a verified email the answers still show (they need no email; no shop is read)', () => {
    useSession.setState({ status: 'signedIn', user: { ...USER, emailVerified: false } })
    open('/help')
    expect(screen.getByText('What should the salon video show?')).toBeInTheDocument()
    expect(screen.getByText('My owner invited me: where is the invitation?')).toBeInTheDocument()
    expect(state.mine).not.toHaveBeenCalled()
  })

  const call = () => screen.getByRole('link', { name: 'Call us' })
  const whatsapp = () => screen.getByRole('link', { name: 'WhatsApp us' })
  const typed = () => new URL(whatsapp().getAttribute('href')!).searchParams.get('text')

  it('right under the chat; the WhatsApp message names the screen and the shop code', () => {
    state.shop = { ...shop('OWNER'), shopCode: 482913 } as Shop
    open('/help?from=%2Fsalon%2Fwalk-in&topic=Walk-in')
    expect(call()).toHaveAttribute('href', 'tel:+916301647629')
    expect(whatsapp().getAttribute('href')!.startsWith('https://wa.me/916301647629?text=')).toBe(true)
    expect(typed()).toBe('Hello Clozest, I need help. Screen: Walk-in. Shop code: 482913')
    expect(screen.getByRole('link', { name: 'Start chat' }).compareDocumentPosition(call()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('Tell us your shop code: 482913')).toBeInTheDocument()
  })

  it('email not verified: Write to us says why it needs one, one tap to add it (and back here after); Call us stays', () => {
    useSession.setState({ status: 'signedIn', user: { ...USER, emailVerified: false } })
    open('/help?from=%2Fwelcome%2Femail')
    expect(call()).toBeInTheDocument()
    expect(screen.getByText('Writing to us needs your email')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Start chat' })).not.toBeInTheDocument()
    // Nothing is asked of the backend for someone who can't use it yet
    expect(state.mine).not.toHaveBeenCalled()
    expect(screen.queryByRole('link', { name: /My requests/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add my email' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/welcome/email')
    // After the email step: the chat (through Write to us), not the step again
    expect(localStorage.getItem('adp.returnTo')).toBe('/help?from=%2Fwelcome%2Femail&write=1')
  })

  it('a link straight to the chat while the email isn\'t verified: no chat, the reason, and Call us', () => {
    useSession.setState({ status: 'signedIn', user: { ...USER, emailVerified: false } })
    open('/help?write=1&about=Walk-in')
    expect(screen.getByTestId('where')).toHaveTextContent('/help?write=1')
    expect(screen.getByText('Writing to us needs your email')).toBeInTheDocument()
    expect(typed()).toBe('Hello Clozest, I need help. Screen: Walk-in')
  })

  it('signed out: Call us and WhatsApp us, and Sign in to write', () => {
    useSession.setState({ status: 'signedOut', user: null })
    open('/help?from=%2Fsignin')
    expect(call()).toBeInTheDocument()
    expect(screen.getByText('Writing to us needs a sign-in')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/signin')
    expect(state.mine).not.toHaveBeenCalled()
  })
})
