import { readFileSync } from 'node:fs'
import { useWriteToUsHref } from './HelpButton'
import { join } from 'node:path'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import type { Shop, ShopRole } from '../../api/types'
import { ErrorBanner, ErrorState, Page } from '../../components/ui'
import { ShopContext } from '../../api/shop'
import { useSession } from '../../store/session'
import { EARLY_HOWTOS, HOWTOS, KIRANA_HOWTOS, howToFor, matches, noBookings, untilTheyCanBook } from './howto'
import { AskedHere, HowToAnswers } from './HowTo'
import { BUSINESS, planPrice } from '../../lib/business'
import { isApp } from '../../lib/platform'
import { helpHref, isHelpPage, safeFrom, topicFor } from './links'

const state = vi.hoisted(() => ({ mine: vi.fn(), kirana: false }))
vi.mock('../../lib/config', async (orig) => ({
  ...(await orig<typeof import('../../lib/config')>()),
  kiranaOn: () => state.kirana,
}))
// GET /helpdesk/chat/state (the dot on Help); nothing else is asked for here
vi.mock('../../lib/platform', () => ({ isApp: vi.fn(() => false) }))
vi.mock('../../api/client', async (orig) => ({
  ...(await orig<typeof import('../../api/client')>()),
  api: (method: string, path: string) => (method === 'GET' && path === '/api/v1/helpdesk/chat/state' ? state.mine() : Promise.reject(new Error(path))),
}))

const USER = { id: 'u1', phone: '9876543210', name: 'Ravi', email: 'ravi@example.com', emailVerified: true, admin: false }

/** The chat's short state, as GET /helpdesk/chat/state answers it */
const chatState = (unread: number) => ({ unread, readSeq: 0, lastReply: unread ? { seq: 4, supportName: 'Meena', preview: 'Done', at: '2026-11-02T10:00:00Z', hasFiles: false } : null, request: null })

function Where() {
  const l = useLocation()
  return <p data-testid="where">{l.pathname + l.search}</p>
}

function renderAt(path: string, ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={<>{ui}<Where /></>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  state.mine.mockReset()
  state.mine.mockResolvedValue(chatState(0))
  useSession.setState({ status: 'signedOut', user: null })
})

describe('where Help goes', () => {
  it('puts what it knows in the address, and only paths of this app come back', () => {
    expect(helpHref()).toBe('/help')
    expect(helpHref({ from: '/salon/walk-in', topic: 'Walk-in' })).toBe('/help?from=%2Fsalon%2Fwalk-in&topic=Walk-in')
    expect(helpHref({ about: 'Booking SB1', text: 'x', write: true })).toBe('/help?about=Booking+SB1&text=x&write=1')
    expect(safeFrom('/setup/services')).toBe('/setup/services')
    expect(safeFrom('//evil.example')).toBeNull()
    expect(safeFrom('https://evil.example')).toBeNull()
    expect(safeFrom('/\\evil.example')).toBeNull()
    // The browser drops a tab or a line break inside an address: "/<tab>/host" is "//host", another site
    expect(safeFrom('/\t/evil.example')).toBeNull()
    expect(safeFrom('/\n/evil.example')).toBeNull()
    expect(safeFrom('/salon/day?date=2026-11-21')).toBe('/salon/day?date=2026-11-21')
    expect(safeFrom(null)).toBeNull()
  })

  it('knows each screen by its address (a kirana\'s too), and which are help screens', () => {
    expect(topicFor('/salon/walk-in')).toBe('Walk-in')
    expect(topicFor('/setup/staff/s1')).toBe('Staff')
    expect(topicFor('/register')).toBe('Registering: salon details')
    // A kirana registering: a shop's details, never a salon's
    expect(topicFor('/register', 'KIRANA')).toBe('Registering: shop details')
    expect(topicFor('/register', 'SALON')).toBe('Registering: salon details')
    expect(topicFor('/register/photos')).toBe('Registering: photos and papers')
    expect(topicFor('/more')).toBeNull()
    expect(isHelpPage('/help')).toBe(true)
    expect(isHelpPage('/help/requests/t1')).toBe(true)
    expect(isHelpPage('/contact')).toBe(true)
    expect(isHelpPage('/helpers')).toBe(false)
    // A kirana's screens have their own subjects now that Help shows on them (their names as the tabs and More say)
    expect(topicFor('/kirana/counter')).toBe('Counter')
    expect(topicFor('/kirana/bills/b1')).toBe('Bills')
    expect(topicFor('/kirana/khata/c1')).toBe('Khata')
    expect(topicFor('/kirana/licences')).toBe('Licences: FSSAI, trade licence')
    expect(topicFor('/register/upi')).toBe('UPI ID for the counter QR')
    // The product setup's steps: one subject (not an empty one, nor "Screen: /kirana/setup/lines" on WhatsApp)
    expect(topicFor('/kirana/setup')).toBe('Setting up products')
    expect(topicFor('/kirana/setup/lines')).toBe('Setting up products')
  })
})

describe('a screen\'s own "Write to us" link', () => {
  function WriteLink() {
    return <a href={useWriteToUsHref()}>Write to us</a>
  }
  it('opens the form itself, about the screen it is on, and comes back there after sending', () => {
    renderAt('/subscription?x=1', <WriteLink />)
    const href = screen.getByRole('link', { name: 'Write to us' }).getAttribute('href')!
    const q = new URLSearchParams(href.split('?')[1])
    expect(href.startsWith('/help?')).toBe(true)
    expect(q.get('write')).toBe('1')
    expect(q.get('from')).toBe('/subscription?x=1')
    expect(q.get('topic')).toBeTruthy()
  })
  it('a screen with no topic still opens the form', () => {
    renderAt('/', <WriteLink />)
    const q = new URLSearchParams(screen.getByRole('link', { name: 'Write to us' }).getAttribute('href')!.split('?')[1])
    expect(q.get('write')).toBe('1')
    expect(q.get('topic')).toBeNull()
  })
})

describe('the how-to answers', () => {
  const en = JSON.parse(readFileSync(join(process.cwd(), 'src/i18n/en/howto.json'), 'utf8')) as Record<string, string>
  const enAll = (area: string) => JSON.parse(readFileSync(join(process.cwd(), `src/i18n/en/${area}.json`), 'utf8')) as Record<string, unknown>
  const shop = (myRole: ShopRole, status: Shop['status'] = 'APPROVED', type: Shop['type'] = 'SALON') => ({ myRole, status, type, name: 'Style Studio' }) as Shop

  it('every answer has its question and answer, and every button name it uses is a real text with a blank for it', () => {
    for (const h of [...HOWTOS, ...EARLY_HOWTOS, ...KIRANA_HOWTOS, noBookings(false), noBookings(true), ...[...HOWTOS, ...EARLY_HOWTOS].map((x) => untilTheyCanBook(x, false)),
      ...howToFor({ ...shop('OWNER', 'PENDING_VISIT'), addressLocked: true } as Shop)]) {
      expect(en[`${h.id}Q`], h.id).toBeTruthy()
      const answer = en[`${h.answer ?? h.id}A`]
      expect(answer, h.id).toBeTruthy()
      const blanks = [...new Set([...answer.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort()
      expect(blanks, h.id).toEqual([...Object.keys(h.words ?? {}), ...Object.keys(h.numbers ?? {})].sort())
      for (const key of Object.values(h.words ?? {})) {
        const [area, k] = key.split('.')
        expect(enAll(area)[k], key).toBeTruthy()
      }
    }
  })

  it('shows each role only the screens it can open (the routes in App.tsx)', () => {
    const ids = (role: ShopRole) => howToFor(shop(role)).map((h) => h.id)
    // What owners ask about the number, the price group and a hidden photo; everybody: why a missed booking isn't counted
    expect(ids('OWNER')).toEqual(expect.arrayContaining(['numberSeen', 'priceGroup', 'workHidden', 'notMissed']))
    for (const role of ['HELPER', 'BARBER'] as const) {
      expect(ids(role)).toContain('notMissed')
      expect(ids(role).filter((id) => ['numberSeen', 'priceGroup', 'workHidden'].includes(id))).toEqual([])
    }
    expect(ids('OWNER')).toEqual(expect.arrayContaining(['services', 'closedDays', 'inviteHelper', 'leave', 'handover', 'close']))
    expect(ids('OWNER')).not.toContain('leaveSalon')
    expect(ids('HELPER')).toEqual(expect.arrayContaining(['services', 'hours', 'pause', 'offers', 'leaveSalon']))
    expect(ids('HELPER')).not.toEqual(expect.arrayContaining(['closedDays']))
    for (const ownerOnly of ['closedDays', 'inviteBarber', 'inviteHelper', 'leave', 'details', 'handover', 'close']) expect(ids('HELPER')).not.toContain(ownerOnly)
    for (const notBarber of ['services', 'hours', 'addBarbers', 'rules', 'pause', 'reassign', 'offers', 'ratings']) expect(ids('BARBER')).not.toContain(notBarber)
    expect(ids('BARBER')).toEqual(expect.arrayContaining(['startCode', 'walkIn', 'breaks', 'customersSee', 'leaveSalon']))
    // A barber's break starts from his own column on Today
    expect(howToFor(shop('BARBER')).find((h) => h.id === 'breaks')!.to).toBeTypeOf('function')
  })

  const FIRST_WEEK = ['whyHalf', 'replaceStaff', 'noBookings', 'whoPaysMe', 'notPaying', 'mustPro']

  it('what owners ask in their first week: the owner has every answer, approval only while waiting; a helper only the half price', () => {
    const ids = (role: ShopRole, status?: Shop['status']) => howToFor(shop(role, status)).map((h) => h.id)
    expect(ids('OWNER')).toEqual(expect.arrayContaining(FIRST_WEEK))
    expect(ids('OWNER')).not.toContain('whenApproved')
    expect(ids('OWNER', 'PENDING_VISIT')).toEqual(expect.arrayContaining(['whenApproved', ...FIRST_WEEK]))
    expect(ids('HELPER').filter((id) => [...FIRST_WEEK, 'whenApproved'].includes(id))).toEqual(['whyHalf'])
    expect(ids('BARBER').filter((id) => [...FIRST_WEEK, 'whenApproved'].includes(id))).toEqual([])
  })

  it('no bookings yet: until our customers\' app is on Google Play it says that nobody can book, never how long it takes', () => {
    expect(en[`${noBookings(false).answer}A`]).toContain('Customers can book once our Android app is out.')
    expect(noBookings(true).answer).toBeUndefined()
    expect(en.noBookingsA).toContain('can take time')
  })

  it('sharing, and what happens after sending: without "and then customers can book you" until they can', () => {
    for (const [id, list] of [['share', HOWTOS], ['regAfter', EARLY_HOWTOS]] as const) {
      const h = list.find((x) => x.id === id)!
      expect(en[`${untilTheyCanBook(h, false).answer}A`]).not.toMatch(/book/i)
      expect(untilTheyCanBook(h, true)).toBe(h)
    }
    // As this build has them (not on Google Play yet)
    expect(howToFor(shop('OWNER')).find((h) => h.id === 'share')!.answer).toBe('shareSoon')
    expect(howToFor(null).find((h) => h.id === 'regAfter')!.answer).toBe('regAfterSoon')
  })

  it('the plans and prices in "Must I pay for Clozest Pro?" are those of the plans, and the free days those of the policy', () => {
    renderAt('/subscription', (
      <ShopContext.Provider value={shop('OWNER')}>
        <AskedHere ids={['mustPro', 'notPaying']} />
      </ShopContext.Provider>
    ))
    expect(screen.getByText(`No. For ${BUSINESS.trialDays} days you have everything in Clozest Pro for free. Then you choose: Clozest Start ₹${planPrice('start')}, Clozest Grow ₹${planPrice('grow')} or Clozest Pro ₹${planPrice('pro')} a month. Every plan takes online bookings.`)).toBeInTheDocument()
    expect(screen.getByText(/^You have 3 more days to pay\./)).toBeInTheDocument()
    // Asked on the very screen it is about: no way to where they are
    expect(screen.queryByRole('link', { name: /Take me there/ })).toBeNull()
  })

  it('a question where it comes up is nothing for somebody Help wouldn\'t show it to', () => {
    renderAt('/salon/day', (
      <ShopContext.Provider value={shop('BARBER')}>
        <AskedHere ids={['whyHalf', 'whoPaysMe']} />
      </ShopContext.Provider>
    ))
    expect(document.querySelector('details')).toBeNull()
  })

  it.each([['half', 'Why did a customer pay half, or less than my price?'], ['1,999', 'Must I pay for Clozest Pro?'], ['1999', 'Must I pay for Clozest Pro?'], ['new person', 'Someone left and a new person came: what do I do?']])('search "%s" finds "%s"', (typed, question) => {
    renderAt('/help', <HowToAnswers shop={shop('OWNER')} from={null} onAsk={() => {}} />)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: typed } })
    expect(screen.getByText(question)).toBeVisible()
  })

  it('in the Play Store app the poster is shared (it has no Download button there)', () => {
    vi.mocked(isApp).mockReturnValue(true)
    try {
      expect(howToFor(shop('OWNER')).find((h) => h.id === 'share')!.words!.poster).toBe('share.sharePoster')
    } finally {
      vi.mocked(isApp).mockReturnValue(false)
    }
    expect(howToFor(shop('OWNER')).find((h) => h.id === 'share')!.words!.poster).toBe('share.download')
  })

  it('before the salon is live: registering for its owner, joining for its staff, both with no shop; none for a kirana', () => {
    const ids = (s: Shop | null) => howToFor(s).map((h) => h.id)
    expect(ids(shop('OWNER', 'DRAFT'))).toEqual(['regVideo', 'regPin', 'regAfter', 'regSentBack'])
    expect(ids(shop('HELPER', 'PENDING_VISIT'))).toEqual(['joinWhere', 'joinWrong', 'joinOwnerNotOn'])
    expect(ids(shop('BARBER', 'DRAFT'))).toEqual(['joinWhere', 'joinWrong', 'joinOwnerNotOn'])
    // No shop yet (the start screen): how to register, and how joining works; nothing to leave
    expect(ids(null)).toEqual(['regVideo', 'regPin', 'regAfter', 'regSentBack', 'joinWhere', 'joinOwnerNotOn'])
    // Past registration: the salon's own answers, as before
    expect(howToFor(shop('OWNER', 'PENDING_VISIT')).some((h) => h.id === 'services')).toBe(true)
    expect(howToFor(shop('OWNER', 'PENDING_VISIT')).some((h) => h.group === 'registering')).toBe(false)
    expect(howToFor(shop('OWNER', 'APPROVED', 'KIRANA'))).toEqual([])
    expect(howToFor(shop('OWNER', 'DRAFT', 'KIRANA'))).toEqual([])
  })

  it('a kirana\'s own answers (switch on), from the day its counter works; owner-only screens for the owner only', () => {
    state.kirana = true
    try {
      const ids = (s: Shop) => howToFor(s).map((h) => h.id)
      expect(ids(shop('OWNER', 'PENDING_VISIT', 'KIRANA'))).toEqual(['kSetup', 'kAddProduct', 'kCount', 'kHelper', 'kLicences', 'kNoBarcode', 'kUpi', 'kReturn', 'kKhata'])
      expect(ids(shop('HELPER', 'APPROVED', 'KIRANA'))).toEqual(['kSetup', 'kAddProduct', 'kCount', 'kNoBarcode', 'kUpi', 'kReturn', 'kKhata'])
      // Still registering: its steps have their own guides
      expect(ids(shop('OWNER', 'DRAFT', 'KIRANA'))).toEqual([])
      // A salon's are as they were
      expect(ids(shop('OWNER', 'APPROVED'))).toContain('services')
    } finally {
      state.kirana = false
    }
  })

  it('search still finds by "barber" the articles that say it no longer', () => {
    const found = HOWTOS.filter((h) => matches('barber', h.find ?? '')).map((h) => h.id)
    expect(found).toEqual(expect.arrayContaining(['addBarbers', 'barberHours', 'inviteBarber', 'reassign', 'leave']))
  })

  it('search finds every typed word, in any order and case, in Indian scripts too', () => {
    expect(matches('barber HOURS', "How do I set a barber's hours and services?")).toBe(true)
    expect(matches('hours barber', "How do I set a barber's hours")).toBe(true)
    expect(matches('price holiday', 'How do I change a price?')).toBe(false)
    expect(matches('  ', 'anything')).toBe(true)
    expect(matches('छुट्टी', 'बार्बर को पूरे दिनों की छुट्टी कैसे दें?')).toBe(true)
  })
})

describe('the Help button in every screen', () => {
  it('signed out: the help page too (Contact is there for everyone), and no call for requests', async () => {
    renderAt('/signin/code', <Page title="Enter the code" back="/signin"><p>code</p></Page>)
    expect(screen.getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/help?from=%2Fsignin%2Fcode')
    expect(state.mine).not.toHaveBeenCalled()
  })

  it('a screen with no title bar gets it too (Today, sign-in)', () => {
    renderAt('/signin', <Page><p>sign in</p></Page>)
    expect(screen.getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/help?from=%2Fsignin')
  })

  it('on the email step (email not verified): the help page, never back to the step', () => {
    useSession.setState({ status: 'signedIn', user: { ...USER, emailVerified: false } })
    renderAt('/welcome/email', <Page title="Your email"><p /></Page>)
    expect(screen.getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/help?from=%2Fwelcome%2Femail')
    expect(state.mine).not.toHaveBeenCalled()
  })

  it('a kirana\'s screens have it too, about that screen; a salon\'s are as they were', () => {
    useSession.setState({ status: 'signedIn', user: USER })
    renderAt('/kirana/counter', (
      <ShopContext.Provider value={{ type: 'KIRANA', myRole: 'OWNER', status: 'APPROVED', name: 'Ravi Kirana' } as Shop}>
        <Page title="Counter"><p /></Page>
      </ShopContext.Provider>
    ))
    expect(screen.getByRole('link', { name: /^Help/ })).toHaveAttribute('href', '/help?from=%2Fkirana%2Fcounter&topic=Counter')
  })

  it('signed in: the help page with this screen and its subject; a dot while a chat answer is unread', async () => {
    useSession.setState({ status: 'signedIn', user: USER })
    state.mine.mockResolvedValue(chatState(2))
    renderAt('/salon/walk-in', <Page title="New walk-in" back="/salon/day"><p>walk-in</p></Page>)
    const link = await screen.findByRole('link', { name: /^Help ?\(Support replied\)$/ })
    expect(link).toHaveAttribute('href', '/help?from=%2Fsalon%2Fwalk-in&topic=Walk-in')
    expect(screen.getByTestId('help-replied-dot')).toBeInTheDocument()
    expect(state.mine).toHaveBeenCalledTimes(1)
  })

  it('no dot once everything in the chat is read', async () => {
    useSession.setState({ status: 'signedIn', user: USER })
    renderAt('/salon/day', <Page title="Today"><p /></Page>)
    await waitFor(() => expect(state.mine).toHaveBeenCalledTimes(1))
    expect(screen.queryByTestId('help-replied-dot')).not.toBeInTheDocument()
  })

  it('moving between screens asks for the chat\'s state only once', async () => {
    useSession.setState({ status: 'signedIn', user: USER })
    const qc = new QueryClient()
    const { rerender } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/salon/day']}><Page title="A"><p /></Page></MemoryRouter>
      </QueryClientProvider>,
    )
    await waitFor(() => expect(state.mine).toHaveBeenCalledTimes(1))
    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/setup']}><Page title="B"><p /></Page></MemoryRouter>
      </QueryClientProvider>,
    )
    await screen.findByRole('link', { name: 'Help' })
    expect(state.mine).toHaveBeenCalledTimes(1)
  })

  it('not on the help pages themselves', () => {
    useSession.setState({ status: 'signedIn', user: USER })
    renderAt('/help/chat', <Page title="Clozest support" back="/"><p /></Page>)
    expect(screen.queryByRole('link', { name: /^Help/ })).not.toBeInTheDocument()
  })

  it('asks first when the screen warns about leaving (an upload under way)', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderAt('/register/photos', <Page title="Photos" back="/register" leaveWarning="A photo is still uploading."><p /></Page>)
    fireEvent.click(screen.getByRole('link', { name: 'Help' }))
    expect(confirm).toHaveBeenCalledWith('A photo is still uploading.')
    expect(screen.getByTestId('where')).toHaveTextContent('/register/photos')
    confirm.mockRestore()
  })
})

describe('every error offers support', () => {
  it('signed in: the form at once, with the screen as subject and the error in the message', () => {
    useSession.setState({ status: 'signedIn', user: USER })
    renderAt('/setup/services', <ErrorState message="You're offline." onRetry={() => {}} />)
    const link = screen.getByRole('link', { name: 'Write to us' })
    const q = new URLSearchParams(link.getAttribute('href')!.split('?')[1])
    expect(q.get('about')).toBe('Services and prices')
    expect(q.get('text')).toBe('The app said: “You\'re offline.”\nWhat I was doing: ')
    expect(q.get('write')).toBe('1')
    expect(q.get('from')).toBe('/setup/services')
  })

  it('signed out: the help page too (it says why writing needs an email, and leads to Contact)', () => {
    renderAt('/signin', <ErrorState message="No internet" />)
    const q = new URLSearchParams(screen.getByRole('link', { name: 'Write to us' }).getAttribute('href')!.split('?')[1])
    expect(q.get('write')).toBe('1')
    expect(q.get('text')).toBe('The app said: “No internet”\nWhat I was doing: ')
  })

  it('on a kirana\'s screen too, about that screen', () => {
    useSession.setState({ status: 'signedIn', user: USER })
    renderAt('/kirana/bills', (
      <ShopContext.Provider value={{ type: 'KIRANA', myRole: 'OWNER', status: 'APPROVED', name: 'Ravi Kirana' } as Shop}>
        <ErrorState message="Busy" />
      </ShopContext.Provider>
    ))
    const q = new URLSearchParams(screen.getByRole('link', { name: 'Write to us' }).getAttribute('href')!.split('?')[1])
    expect(q.get('about')).toBe('Bills')
  })

  it('a failed save (ErrorBanner): the red line, and "Write to us" with its words', () => {
    useSession.setState({ status: 'signedIn', user: USER })
    renderAt('/setup/rules', <ErrorBanner message="Couldn't save." />)
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't save.")
    const q = new URLSearchParams(screen.getByRole('link', { name: 'Write to us' }).getAttribute('href')!.split('?')[1])
    expect(q.get('text')).toBe('The app said: “Couldn\'t save.”\nWhat I was doing: ')
    expect(q.get('from')).toBe('/setup/rules')
  })
})
