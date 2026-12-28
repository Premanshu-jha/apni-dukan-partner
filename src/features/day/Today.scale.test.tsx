import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import type { Appointment, DayView } from '../../api/types'
import { addDays, istInstant, todayIst } from '../../lib/ist'
import { msToIstMidnight } from '../../lib/useNow'

/**
 * The day board of a big salon: 50 barbers, 40 appointments each (2,000 cards). Only the board is real; the queries
 * and the side panels are stubbed. Card draws are counted through totalPaise, which every card calls once per draw.
 */
const state = vi.hoisted(() => ({ board: null as DayView | null, cardDraws: 0, dayCalls: [] as string[] }))

vi.mock('../../api/salon', async (orig) => ({
  ...(await orig<typeof import('../../api/salon')>()),
  useDay: (date: string) => {
    state.dayCalls.push(date)
    return { isPending: false, isError: false, data: state.board ?? undefined, refetch: vi.fn() }
  },
  useServices: () => ({ data: undefined }),
  useStaff: () => ({ data: undefined }),
}))
vi.mock('../../api/shop', async (orig) => ({
  ...(await orig<typeof import('../../api/shop')>()),
  useShop: () => ({ id: 'shop1', name: 'Kumar Salon', myRole: 'OWNER', status: 'APPROVED', statusReason: null }),
}))
// The price group and our team's question have their own tests (setup/priceGroup.test.ts, e2e/price-group.spec.ts)
vi.mock('../../api/priceGroup', async (orig) => ({ ...(await orig<typeof import('../../api/priceGroup')>()), usePriceGroup: () => ({ data: undefined }) }))
vi.mock('../../api/publicNumber', () => ({ usePublicNumber: () => ({ data: null }) }))
vi.mock('../setup/PriceGroup', () => ({ PriceQuestions: () => null, LevelsGone: () => null }))
vi.mock('./status', async (orig) => {
  const real = await orig<typeof import('./status')>()
  return {
    ...real,
    totalPaise: (a: Appointment) => {
      state.cardDraws++
      return real.totalPaise(a)
    },
  }
})
vi.mock('../notifications/Bell', () => ({ Bell: () => null }))
// The day glance's cards have their own tests (DayGlance.test.tsx): left out of the big board's render budget
vi.mock('./DayGlance', () => ({ AlertsLine: () => null, DaySummary: () => null, GoogleListingCard: () => null, SlowDayShare: () => null, useGoogleCard: () => ({ data: undefined }) }))
vi.mock('../shop/HandoverOffers', () => ({ HandoverOffers: () => null }))
vi.mock('../shop/InviteOffers', () => ({ InviteOffers: () => null }))
// "Can't find your salon" has its own tests (e2e/cant-find.spec.ts)
vi.mock('./LostCards', () => ({ LostCards: () => null }))
// "+ Phone booking" has its own (e2e/by-phone.spec.ts)
vi.mock('./phoneTimes', async (orig) => ({ ...(await orig<typeof import('./phoneTimes')>()), usePhoneBookable: () => false }))
vi.mock('./Pause', () => ({ besideWalkIn: () => '', usePausedUntil: () => null, PausedBanner: () => null, PauseButton: () => null }))
// Barbers' week's parts on Today (their own tests: roster, grow-pro e2e)
vi.mock('../roster/LeaveRequestsCard', () => ({ LeaveRequestsCard: () => null, useLeaveWaiting: () => 0 }))
vi.mock('../loyalty/LoyaltyOnCard', () => ({ LoyaltyOnCard: () => null }))
vi.mock('../roster/AskLeaveParts', () => ({ AskLeaveButton: () => null, LeaveSentBanner: () => null, LeaveWaitingOnToday: () => null }))
// The setup card has its own tests (Today.guide.test.tsx); held at "loading" here, so the tips wait too
vi.mock('../guide/SetupChecklist', () => ({ SetupChecklist: () => null }))
vi.mock('../../api/subscription', () => ({ useSubscription: () => ({ data: undefined }) }))
vi.mock('../subscription/SubscriptionBanner', () => ({ useSubscriptionNews: () => null }))
vi.mock('./AppointmentSheet', () => ({
  AppointmentSheet: ({ a, gone }: { a: Appointment; gone: boolean }) => (
    <div role="dialog" aria-label="Appointment">
      {a.id}
      {gone ? ' (gone)' : ''}
    </div>
  ),
}))

const { Today, MANY_BARBERS, cardTimes, openingColumn, AppointmentCard } = await import('./Today')
const { provideForTests, resetLanguageForTests, setLanguage } = await import('../../i18n')

function appt(staff: number, i: number, date: string): Appointment {
  const minutes = 9 * 60 + i * 15
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  return {
    id: `a-${staff}-${i}`,
    kind: 'BOOKING',
    blockType: null,
    staffId: `st${staff}`,
    status: 'CONFIRMED',
    startsAt: istInstant(date, hhmm(minutes)),
    endsAt: istInstant(date, hhmm(minutes + 15)),
    startedAt: null,
    startedWithCode: null,
    services: [{ serviceId: 'v1', name: 'Haircut', durationMinutes: 15, pricePaise: 20000, priceIsFrom: false }],
    bookingNo: `B${staff}x${i}`,
    customerName: `Customer ${staff}-${i}`,
    customerPhone: null,
    guestName: null,
    cancelReason: null,
    closureId: null,
    notStarted: false,
    noShowFrom: null,
    addedByMe: false,
  } as Appointment
}

function bigBoard(date: string, barbers = 50, each = 40): DayView {
  return {
    date,
    myStaffId: null,
    barbers: Array.from({ length: barbers }, (_, s) => ({
      staffId: `st${s}`,
      name: `Barber ${s}`,
      hours: [{ start: '09:00', end: '21:00' }],
      appointments: Array.from({ length: each }, (_, i) => appt(s, i, date)),
    })),
  } as DayView
}

function Where() {
  const l = useLocation()
  return <p data-testid="where">{l.pathname + l.search}</p>
}

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/salon/day"
          element={
            <>
              <Today />
              <Where />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

// Counted from the DOM (role queries over 2,000 buttons are slow in jsdom, not in the app)
const cards = () => document.querySelectorAll('li > button')

beforeEach(() => {
  state.cardDraws = 0
  state.board = null
  state.dayCalls = []
})
afterEach(() => vi.useRealTimers())

describe('the day board of a big salon (2,000 appointments)', () => {
  it('opens on one barber’s column, draws everyone within budget, and redraws only what changed', () => {
    const today = todayIst()
    state.board = bigBoard(today)
    let t = performance.now()
    const view = renderAt('/salon/day')
    // 50 barbers: one column at first
    expect(50).toBeGreaterThan(MANY_BARBERS)
    expect(cards()).toHaveLength(40)
    expect(state.cardDraws).toBe(40)
    expect(performance.now() - t).toBeLessThan(2000)

    t = performance.now()
    fireEvent.click(screen.getByRole('button', { name: 'Everyone' }))
    const everyone = performance.now() - t
    expect(cards()).toHaveLength(2000)
    expect(state.cardDraws).toBe(40 + 2000)
    // jsdom on a CI runner; a real phone draws only what is near the screen (content-visibility)
    expect(everyone).toBeLessThan(10_000)

    // A refresh with one changed appointment: the query keeps every other object (structural sharing / applyDelta)
    const before = state.board
    const changed = { ...before.barbers[3].appointments[5], status: 'IN_SERVICE' as const }
    state.board = {
      ...before,
      barbers: before.barbers.map((c, i) =>
        i === 3 ? { ...c, appointments: c.appointments.map((a, j) => (j === 5 ? changed : a)) } : c,
      ),
    }
    state.cardDraws = 0
    t = performance.now()
    view.rerender(
      <MemoryRouter initialEntries={['/salon/day']}>
        <Routes>
          <Route
            path="/salon/day"
            element={
              <>
                <Today />
                <Where />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    )
    expect(state.cardDraws).toBe(1)
    expect(performance.now() - t).toBeLessThan(2000)
    expect(screen.getAllByText('In chair').length).toBeGreaterThan(0)
  }, 30_000)

  it('nothing ticks: the board is not drawn again every 30 seconds, only when the date changes at midnight', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
    // 11:59:00 PM in India
    const today = todayIst()
    vi.setSystemTime(new Date(istInstant(today, '23:59')))
    state.board = bigBoard(today, 2, 10)
    renderAt('/salon/day')
    const calls = state.dayCalls.length
    act(() => {
      vi.advanceTimersByTime(30_000)
    })
    expect(state.dayCalls.length).toBe(calls)
    // Past midnight: the board moves on to the new day by itself
    state.board = bigBoard(addDays(today, 1), 2, 10)
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(state.dayCalls.at(-1)).toBe(addDays(today, 1))
    expect(screen.getByRole('heading', { name: 'Today' })).toBeInTheDocument()
  })

  it('works out a card’s times once per appointment object', () => {
    const a = appt(1, 1, todayIst())
    expect(cardTimes(a)).toBe(cardTimes(a))
    expect(cardTimes({ ...a })).not.toBe(cardTimes(a))
    expect(cardTimes(a).start).toMatch(/AM|PM/)
  })

  it('knows how long until midnight in India', () => {
    expect(msToIstMidnight(Date.parse('2026-11-07T18:29:00Z'))).toBe(60_000)
    expect(msToIstMidnight(Date.parse('2026-11-07T18:30:00Z'))).toBe(86_400_000)
  })
})

describe('a link that opens one appointment (?open=)', () => {
  it('opens it on load, in its barber’s column, and takes it out of the address', () => {
    const today = todayIst()
    state.board = bigBoard(today, 10, 3)
    renderAt(`/salon/day?date=${today}&open=a-7-2`)
    expect(screen.getByRole('dialog', { name: 'Appointment' })).toHaveTextContent('a-7-2')
    expect(screen.getByRole('button', { name: 'Barber 7' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('where')).toHaveTextContent(`/salon/day?date=${today}`)
    expect(screen.getByTestId('where')).not.toHaveTextContent('open=')
  })

  it('says so when it is no longer on that day', () => {
    const today = todayIst()
    state.board = bigBoard(today, 2, 3)
    renderAt(`/salon/day?date=${today}&open=moved-away`)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText(/isn't on this day's board any more/)).toBeInTheDocument()
  })
})

describe('the column the board opens on', () => {
  const block = (a: Appointment): Appointment => ({ ...a, kind: 'BLOCK', blockType: 'BREAK' })
  it('is everyone with up to MANY_BARBERS barbers', () => {
    expect(openingColumn(bigBoard(todayIst(), MANY_BARBERS, 0).barbers)).toBe('all')
  })
  it('with more, is the first barber with a booking or walk-in (a break alone does not count)', () => {
    const board = bigBoard(todayIst(), MANY_BARBERS + 3, 2)
    board.barbers[0].appointments = []
    board.barbers[1].appointments = board.barbers[1].appointments.map(block)
    expect(openingColumn(board.barbers)).toBe('st2')
  })
  it('is everyone when nobody has a booking that day', () => {
    const board = bigBoard(todayIst(), MANY_BARBERS + 3, 1)
    for (const b of board.barbers) b.appointments = b.appointments.map(block)
    expect(openingColumn(board.barbers)).toBe('all')
  })
  it('opens the board on that column, not an empty one', () => {
    state.board = bigBoard(todayIst(), MANY_BARBERS + 1, 3)
    state.board.barbers[0].appointments = []
    renderAt('/salon/day')
    expect(cards()).toHaveLength(3)
    expect(screen.getByText('Customer 1-0')).toBeInTheDocument()
  })
})

describe('a booking card', () => {
  afterEach(() => resetLanguageForTests())

  it('shows each service\'s picture (the salon\'s own choice first), at most 3, hidden from screen readers', () => {
    const a = appt(1, 0, todayIst())
    a.services = [
      { serviceId: 'v1', name: 'Haircut', durationMinutes: 15, pricePaise: 20000, priceIsFrom: false },
      { serviceId: 'v2', name: 'Beard trim', durationMinutes: 15, pricePaise: 10000, priceIsFrom: false },
      { serviceId: 'v3', name: 'Something new', durationMinutes: 15, pricePaise: 10000, priceIsFrom: false },
    ]
    render(<MemoryRouter><AppointmentCard a={a} barber={null} onOpen={() => {}} icons={new Map([['v3', 'FACIAL']])} /></MemoryRouter>)
    const icons = [...screen.getByTestId('card-service-icons').querySelectorAll('svg')]
    expect(icons.map((i) => i.getAttribute('data-icon'))).toEqual(['HAIRCUT', 'BEARD', 'FACIAL'])
    expect(icons.every((i) => i.getAttribute('aria-hidden') === 'true')).toBe(true)
  })

  it('a break has no service pictures', () => {
    const a = { ...appt(1, 0, todayIst()), kind: 'BLOCK', blockType: 'BREAK', status: 'BLOCKED' } as Appointment
    render(<MemoryRouter><AppointmentCard a={a} barber={null} onOpen={() => {}} /></MemoryRouter>)
    expect(screen.queryByTestId('card-service-icons')).toBeNull()
  })

  it('its status pill never wraps or shrinks (short words), and the name beside it wraps instead of being cut', async () => {
    provideForTests('hi', { day: { pillCancelledByCustomer: 'ग्राहक ने कैंसल', statusCancelledByCustomer: 'ग्राहक ने कैंसल किया' } })
    await setLanguage('hi')
    const a = { ...appt(1, 0, todayIst()), status: 'CANCELLED_BY_CUSTOMER', customerName: 'Venkata Satyanarayana Murthy Garu' } as Appointment
    render(<MemoryRouter><AppointmentCard a={a} barber={null} onOpen={() => {}} /></MemoryRouter>)
    const pill = screen.getByText('ग्राहक ने कैंसल')
    expect(pill.className).toContain('whitespace-nowrap')
    expect(pill.className).toContain('shrink-0')
    const name = screen.getByText('Venkata Satyanarayana Murthy Garu')
    expect(name.className).not.toContain('truncate')
    expect(name.className).toContain('min-w-0')
  })
})
