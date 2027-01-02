import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { ApiError } from '../../api/errors'
import type { Customer, PlanName, Shop, ShopRole, SubscriptionView } from '../../api/types'
import { resetLanguageForTests } from '../../i18n'
import { useSession } from '../../store/session'
import { byReward, CounterLoyaltyLine, CustomerLoyaltyRow } from '../loyalty/counter'
import { Loyalty, ruleNumber } from '../loyalty/Loyalty'
import { useLoyaltyRow } from '../loyalty/rows'
import { SummariesRow } from '../profile/Notifications'
import { batchOf, OfferResultLine } from './OfferResult'
import { ProHelpCard } from './ProHelp'
import { SalonLockedCard } from './SalonLocked'

// Stream C (Megha): loyalty, the offer result, the Monday summary, Call me back and the locked card, against the
// backend's answers as docs/grow-pro/api.md writes them (backend feat/grow-pro fd60680)

type Handler = (body: unknown) => unknown
const state = vi.hoisted(() => ({
  role: 'OWNER' as ShopRole,
  plan: 'PRO' as PlanName | null,
  subState: 'AUTOPAY' as SubscriptionView['state'],
  status: 'APPROVED' as Shop['status'],
  routes: {} as Record<string, Handler>,
  calls: [] as { method: string; path: string; body: unknown }[],
}))

vi.mock('../../api/client', async (orig) => ({
  ...(await orig<typeof import('../../api/client')>()),
  api: async (method: string, path: string, opts: { body?: unknown } = {}) => {
    state.calls.push({ method, path, body: opts.body })
    const h = state.routes[`${method} ${path}`]
    if (!h) throw new Error(`not mocked: ${method} ${path}`)
    return h(opts.body)
  },
}))
vi.mock('../../api/shop', async (orig) => ({
  ...(await orig<typeof import('../../api/shop')>()),
  useShop: () => ({ id: 'shop1', name: 'Style Studio', myRole: state.role, status: state.status, type: 'SALON' }),
}))

function subView(): SubscriptionView {
  return {
    state: state.subState, trialEndsAt: '2026-11-29T04:30:00Z', paidUntil: '2026-12-29T04:30:00Z', accessUntil: '2026-12-29T04:30:00Z',
    hiddenFrom: null, razorpayStatus: 'ACTIVE', pricePerMonth: 1999, enforced: true, canPay: false, paymentsReady: true, testMode: false,
    plans: state.plan
      ? { plan: state.plan, trialPlan: 'PRO', prices: { START: 499, GROW: 999, PRO: 1999 }, autoPayPlan: state.plan, scheduledPlan: null, scheduledFrom: null, inAppProducts: {}, change: null, changeBlocked: null, changesFrom: null }
      : undefined,
  } as unknown as SubscriptionView
}

const fail = (status: number, code: string, details: Record<string, unknown> = {}) => () => {
  throw new ApiError(status, { code, message: code, details })
}

const VIEW = { available: true, every: 6, percent: 50, proFrom: '2026-12-01T00:00:00Z', rewards: [] as unknown[], rewardsNext: null as unknown }

function Where() {
  const l = useLocation()
  return <p data-testid="where">{l.pathname}</p>
}

let lastQc: QueryClient
function wrap(children: ReactNode, path = '/') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  lastQc = qc
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={path} element={children} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  resetLanguageForTests()
  state.role = 'OWNER'
  state.plan = 'PRO'
  state.subState = 'AUTOPAY'
  state.status = 'APPROVED'
  state.calls = []
  state.routes = {
    'GET /api/v1/shops/me/subscription': () => subView(),
    'GET /api/v1/salon/loyalty': () => ({ ...VIEW }),
  }
})

// ---------- Loyalty (Y01–Y06) ----------

describe('Loyalty', () => {
  it('Y01: on from the first day of Pro, 6th visit 50% off; the terms customers see before anything counts; no rewards yet; no Save until a change', async () => {
    wrap(<Loyalty />, '/salon/loyalty')
    expect(await screen.findByLabelText('Which visit gets the reward')).toHaveValue('6')
    expect(screen.getByLabelText('Discount on that visit (%)')).toHaveValue('50')
    expect(screen.getByText(/^Every 6th visit 50% off at this salon\. A visit counts once it is done, one a day\./)).toBeInTheDocument()
    expect(screen.getByText('Visits count from the day your salon is on Pro. Walk-ins count only when their number is typed.')).toBeInTheDocument()
    expect(screen.getByText('No rewards given yet.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })

  it('Y02: rewards newest first, who, how much off, which day and barber; Show more brings the next 30', async () => {
    const reward = (i: number) => ({ name: `Customer ${i}`, percent: 50, offPaise: 10_000, day: '2026-12-15', barber: 'Raju' })
    state.routes['GET /api/v1/salon/loyalty'] = () => ({ ...VIEW, rewards: Array.from({ length: 30 }, (_, i) => reward(i + 1)), rewardsNext: { afterAt: '2026-11-16T10:00:00Z', afterId: 'r30' } })
    state.routes['GET /api/v1/salon/loyalty/rewards?afterAt=2026-11-16T10%3A00%3A00Z&afterId=r30'] = () => ({ rewards: [reward(31)], rewardsNext: null })
    wrap(<Loyalty />, '/salon/loyalty')
    const list = await screen.findByRole('list', { name: 'Rewards given' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(30)
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('Customer 1 · 50% off · ₹100')
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('with Raju')
    fireEvent.click(screen.getByRole('button', { name: /Show more/ }))
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(31))
    expect(screen.queryByRole('button', { name: /Show more/ })).toBeNull()
  })

  it('Y03, Y05: a change shows the note, the new terms and Save; saving sends only every and percent and says the new rule', async () => {
    state.routes['PUT /api/v1/salon/loyalty'] = (b) => ({ ...VIEW, ...(b as object) })
    wrap(<Loyalty />, '/salon/loyalty')
    fireEvent.change(await screen.findByLabelText('Which visit gets the reward'), { target: { value: '8' } })
    fireEvent.change(screen.getByLabelText('Discount on that visit (%)'), { target: { value: '30' } })
    expect(screen.getByText(/^A change counts for new visits\./)).toBeInTheDocument()
    expect(screen.getByText(/^Every 8th visit 30% off at this salon\./)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Saved. Every 8th visit is 30% off.')).toBeInTheDocument()
    expect(state.calls.find((c) => c.method === 'PUT')?.body).toEqual({ every: 8, percent: 30 })
    // The button says "Saved." for a moment, and goes
    expect(screen.getByRole('button', { name: 'Save' }).querySelector('[data-ch="Saved."]')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).toBeNull(), { timeout: 3000 })
  })

  it('a rule saved on another phone comes in while nothing is typed; what the owner typed is kept', async () => {
    wrap(<Loyalty />, '/salon/loyalty')
    await screen.findByLabelText('Which visit gets the reward')
    state.routes['GET /api/v1/salon/loyalty'] = () => ({ ...VIEW, every: 8, percent: 30 })
    await act(async () => {
      await lastQc.refetchQueries({ queryKey: ['salon', 'loyalty'] })
    })
    await waitFor(() => expect(screen.getByLabelText('Which visit gets the reward')).toHaveValue('8'))
    expect(screen.getByLabelText('Discount on that visit (%)')).toHaveValue('30')
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
    fireEvent.change(screen.getByLabelText('Which visit gets the reward'), { target: { value: '5' } })
    state.routes['GET /api/v1/salon/loyalty'] = () => ({ ...VIEW, every: 9, percent: 40 })
    await act(async () => {
      await lastQc.refetchQueries({ queryKey: ['salon', 'loyalty'] })
    })
    await waitFor(() => expect(screen.getByText(/^Every 5th visit 50% off|^Every 5th visit 30% off/)).toBeInTheDocument())
    expect(screen.getByLabelText('Which visit gets the reward')).toHaveValue('5')
  })

  it('Y04: 3, 12 and 120 are refused in the field before saving; the terms keep the saved rule; Save leads to the field', async () => {
    wrap(<Loyalty />, '/salon/loyalty')
    const every = await screen.findByLabelText('Which visit gets the reward')
    for (const v of ['3', '12']) {
      fireEvent.change(every, { target: { value: v } })
      expect(screen.getByText('Pick a number from 4 to 10.')).toBeInTheDocument()
    }
    expect(screen.getByText(/^Every 6th visit 50% off at this salon\./)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(every).toHaveFocus()
    fireEvent.change(every, { target: { value: '6' } })
    fireEvent.change(screen.getByLabelText('Discount on that visit (%)'), { target: { value: '120' } })
    expect(screen.getByText('Pick a discount from 10 to 100.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Discount on that visit (%)'), { target: { value: '5' } })
    expect(screen.getByText('Pick a discount from 10 to 100.')).toBeInTheDocument()
    expect(state.calls.some((c) => c.method === 'PUT')).toBe(false)
  })

  it('the backend’s VALIDATION_FAILED shows on its field; another refusal sits by Save and the typing stays', async () => {
    state.routes['PUT /api/v1/salon/loyalty'] = fail(400, 'VALIDATION_FAILED', { percent: 'must be from 10 to 100' })
    wrap(<Loyalty />, '/salon/loyalty')
    fireEvent.change(await screen.findByLabelText('Discount on that visit (%)'), { target: { value: '40' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Pick a discount from 10 to 100.')).toBeInTheDocument()
    state.routes['PUT /api/v1/salon/loyalty'] = () => {
      throw ApiError.network()
    }
    fireEvent.change(screen.getByLabelText('Discount on that visit (%)'), { target: { value: '45' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(/offline/)).toBeInTheDocument()
    expect(screen.getByLabelText('Discount on that visit (%)')).toHaveValue('45')
  })

  it('Y06: a helper sees the rule and the rewards, no fields and no Save', async () => {
    state.role = 'HELPER'
    wrap(<Loyalty />, '/salon/loyalty')
    expect(await screen.findByText('Every 6th visit 50% off')).toBeInTheDocument()
    expect(screen.getByText('Only the owner can change these.', { exact: false })).toBeInTheDocument()
    expect(screen.queryByLabelText('Which visit gets the reward')).toBeNull()
    expect(screen.getByText('No rewards given yet.')).toBeInTheDocument()
  })

  it('loading, then a failed read with Try again', async () => {
    state.routes['GET /api/v1/salon/loyalty'] = () => {
      throw ApiError.network()
    }
    wrap(<Loyalty />, '/salon/loyalty')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
    state.routes['GET /api/v1/salon/loyalty'] = () => ({ ...VIEW })
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByLabelText('Which visit gets the reward')).toBeInTheDocument()
  })

  it('the salon left Pro meanwhile (available false): back to the Salon tab', async () => {
    state.routes['GET /api/v1/salon/loyalty'] = () => ({ available: false, every: null, percent: null, proFrom: null, rewards: [], rewardsNext: null })
    wrap(<Loyalty />, '/salon/loyalty')
    expect(await screen.findByTestId('where')).toHaveTextContent('/setup')
  })

  it('switched off with no day left: ended rewards don\'t come back; a server from before the switch shows none', async () => {
    state.routes['GET /api/v1/salon/loyalty'] = () => ({ ...VIEW, available: false, proFrom: null, off: true, lastDay: null, lastDayIfOff: null })
    const { unmount } = wrap(<Loyalty />, '/salon/loyalty')
    expect(await screen.findByRole('heading', { name: 'Loyalty is off' })).toBeInTheDocument()
    expect(screen.getByText("Rewards that ended don't come back.")).toBeInTheDocument()
    expect(screen.queryByText(/^Every 6th visit 50% off at this salon/)).toBeNull()
    unmount()
    state.routes['GET /api/v1/salon/loyalty'] = () => ({ ...VIEW })
    wrap(<Loyalty />, '/salon/loyalty')
    await screen.findByLabelText('Which visit gets the reward')
    expect(screen.queryByRole('button', { name: 'Switch loyalty off' })).toBeNull()
  })

  it('loyalty.terms: the three sentences of the customer app, word for word (Pooja)', async () => {
    wrap(<Loyalty />, '/salon/loyalty')
    expect(await screen.findByText(/If this reward ends at the salon, new visits don't count\. If it starts again later, the visits in between still don't count\. A reward you've earned can be used for 30 more days, as long as the salon takes bookings, then it ends\. If the salon closes/)).toBeInTheDocument()
  })

  it('ruleNumber: whole numbers within the limits only', () => {
    const every = { min: 4, max: 10 }
    expect(ruleNumber('4', every)).toBe(4)
    expect(ruleNumber('10', every)).toBe(10)
    expect(ruleNumber('3', every)).toBeNull()
    expect(ruleNumber('', every)).toBeNull()
    expect(ruleNumber('6.5', every)).toBeNull()
  })
})

describe('the Salon tab’s Loyalty row (H04)', () => {
  function Row({ shown }: { shown: boolean }) {
    const r = useLoyaltyRow(shown)
    return <p data-testid="row">{r ? r.sub : 'none'}</p>
  }
  it('says the rule once read; nothing (and no call) when not shown', async () => {
    wrap(<Row shown />)
    await waitFor(() => expect(screen.getByTestId('row')).toHaveTextContent('Every 6th visit 50% off'))
  })
  it('says Off while the owner has it switched off', async () => {
    state.routes['GET /api/v1/salon/loyalty'] = () => ({ ...VIEW, available: false, off: true, lastDay: '2027-01-22', lastDayIfOff: null })
    wrap(<Row shown />)
    await waitFor(() => expect(screen.getByTestId('row').textContent).toBe('Off'))
  })
  it('not shown: no row, nothing asked', async () => {
    wrap(<Row shown={false} />)
    expect(screen.getByTestId('row')).toHaveTextContent('none')
    expect(state.calls.some((c) => c.path === '/api/v1/salon/loyalty')).toBe(false)
  })
})

// ---------- the counter (W08–W11) and the Customer page (C08, C09) ----------

describe('the backend’s prices at the counter', () => {
  it('a service priced with the reward is the backend’s LOYALTY line; the app computes no money', () => {
    const prices = [
      { serviceId: 's1', pricePaise: 10_000, listPricePaise: 20_000, priceIsFrom: false, offerUntil: null, pricedAs: 'LOYALTY' as const },
      { serviceId: 's2', pricePaise: 8_000, listPricePaise: 10_000, priceIsFrom: false, offerUntil: '17:00', pricedAs: 'OFFER' as const },
    ]
    expect(byReward(prices, 's1')).toBe(true)
    expect(byReward(prices, 's2')).toBe(false)
    expect(byReward(undefined, 's1')).toBe(false)
  })
})

describe('the counter’s loyalty line', () => {
  it('UX5: counted since the day the backend sends (backend ecb8e57), this year without the year, another year with it', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-18T06:30:00Z'))
    try {
      const { unmount } = wrap(<CounterLoyaltyLine counter number={{ available: true, count: 3, every: 6, percent: 50, reward: null, countedSince: '2026-12-01' }} reward={null} kept={false} typed />)
      expect(screen.getByText('Loyalty: this is visit 4 of 6, counted since 1 Dec. Visit 6 is 50% off.')).toBeInTheDocument()
      unmount()
      wrap(<CounterLoyaltyLine counter number={{ available: true, count: 3, every: 6, percent: 50, reward: null, countedSince: '2025-11-03' }} reward={null} kept={false} typed />)
      expect(screen.getByText('Loyalty: this is visit 4 of 6, counted since 3 Nov 2025. Visit 6 is 50% off.')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
  it('W08: a regular with 3 counted visits: this is visit 4 of 6', () => {
    wrap(<CounterLoyaltyLine counter number={{ available: true, count: 3, every: 6, percent: 50, reward: null }} reward={null} kept={false} typed />)
    expect(screen.getByText('Loyalty: this is visit 4 of 6. Visit 6 is 50% off.')).toBeInTheDocument()
  })
  it('a busy lookup (503 SERVICE_BUSY): one plain line with Try again, never the "no number" line', () => {
    const retry = vi.fn()
    wrap(<CounterLoyaltyLine counter number={null} reward={null} kept={false} typed busy retry={retry} />)
    expect(screen.getByText("We're busy right now: we couldn't look this number up. Try again in a moment.")).toBeInTheDocument()
    expect(screen.queryByText('With their number, this visit counts for loyalty.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalled()
  })
  it('W09 and W10: the reward this visit, or kept for the next', () => {
    const { unmount } = wrap(<CounterLoyaltyLine counter number={null} reward={50} kept={false} typed />)
    expect(screen.getByText('Loyalty reward: 50% off this visit.')).toBeInTheDocument()
    unmount()
    wrap(<CounterLoyaltyLine counter number={null} reward={20} kept typed />)
    expect(screen.getByText("Today's price is already lower than with the reward, so the reward stays for the next visit.")).toBeInTheDocument()
  })
  it('W11: no number typed on Pro: a number makes the visit count; Start or Grow: nothing', () => {
    const { unmount } = wrap(<CounterLoyaltyLine counter number={null} reward={null} kept={false} typed={false} />)
    expect(screen.getByText('With their number, this visit counts for loyalty.')).toBeInTheDocument()
    unmount()
    const { container } = wrap(<CounterLoyaltyLine counter={false} number={null} reward={null} kept={false} typed={false} />)
    expect(container).toHaveTextContent('')
  })
  it('after leaving Pro (30 days): an earned reward still shows, no counting line', () => {
    wrap(<CounterLoyaltyLine counter={false} number={{ available: false, count: null, every: null, percent: null, reward: { percent: 50 } }} reward={50} kept={false} typed />)
    expect(screen.getByText('Loyalty reward: 50% off this visit.')).toBeInTheDocument()
  })
})

describe('the Customer page’s Loyalty row', () => {
  const customer = (over: Partial<Customer>) =>
    ({ id: 'c1', name: 'Ravi', kind: 'WALK_IN', phone: '9848012345', visits: 7, regular: true, newCustomer: false, usual: [], firstVisitAt: '2026-06-02T06:00:00Z', lastVisitAt: '2026-12-12T06:00:00Z', ...over }) as Customer
  const dl = (c: Customer) => wrap(<dl><CustomerLoyaltyRow customer={c} /></dl>)

  it('C08: the reward earned: next visit is 50% off and the rewards given (no "0 of 6")', async () => {
    state.routes['GET /api/v1/salon/customers/c1/loyalty'] = () => ({ countsForLoyalty: true, count: 0, every: 6, percent: 50, reward: { percent: 50 }, given: 1 })
    dl(customer({}))
    expect(await screen.findByText('Next visit is 50% off')).toBeInTheDocument()
    expect(screen.getByText('1 reward given')).toBeInTheDocument()
    expect(screen.queryByText('0 of 6 visits')).toBeNull()
  })
  it('on the way: 4 of 6 visits, 2 rewards given; an online customer too', async () => {
    state.routes['GET /api/v1/salon/customers/c1/loyalty'] = () => ({ countsForLoyalty: true, count: 4, every: 6, percent: 50, reward: null, given: 2 })
    dl(customer({ kind: 'ONLINE', phone: null }))
    expect(await screen.findByText('4 of 6 visits')).toBeInTheDocument()
    expect(screen.getByText('2 rewards given')).toBeInTheDocument()
  })
  it('UX5: on the way, counted since the day the backend sends: 4 of 6 visits, counted since 1 Dec', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-18T06:30:00Z'))
    try {
      state.routes['GET /api/v1/salon/customers/c1/loyalty'] = () => ({ countsForLoyalty: true, count: 4, every: 6, percent: 50, reward: null, given: 2, countedSince: '2026-12-01' })
      dl(customer({}))
      expect(await screen.findByText('4 of 6 visits, counted since 1 Dec')).toBeInTheDocument()
      expect(screen.queryByText('4 of 6 visits')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
  it('switched off: a walk-in\'s reward until its day; an app customer\'s only in the app; nothing about counting', async () => {
    const off = { countsForLoyalty: true, count: null, every: null, percent: null, reward: { percent: 50, lastDay: '2027-01-22' }, given: 1, countedSince: null, off: true }
    state.routes['GET /api/v1/salon/customers/c1/loyalty'] = () => off
    const walkIn = dl(customer({}))
    expect(await screen.findByText(/^Next visit is 50% off, until 22.Jan/)).toBeInTheDocument()
    expect(screen.getByText('1 reward given')).toBeInTheDocument()
    walkIn.unmount()
    const online = dl(customer({ kind: 'ONLINE', phone: null }))
    expect(await screen.findByText(/^50% off if they book in the app by 22.Jan/)).toBeInTheDocument()
    online.unmount()
    state.routes['GET /api/v1/salon/customers/c1/loyalty'] = () => ({ ...off, countsForLoyalty: false, reward: null, given: null })
    dl(customer({ phone: null }))
    await waitFor(() => expect(state.calls.filter((c) => c.path.endsWith('/customers/c1/loyalty'))).toHaveLength(3))
    expect(screen.queryByText('Loyalty')).toBeNull()
  })
  it('C09: a walk-in by name only: they count only with their number', async () => {
    state.routes['GET /api/v1/salon/customers/c1/loyalty'] = () => ({ countsForLoyalty: false, count: null, every: null, percent: null, reward: null, given: null })
    dl(customer({ phone: null, name: 'Raju (walk-in)' }))
    expect(await screen.findByText('Walk-ins count for loyalty only with their number.')).toBeInTheDocument()
  })
  it('Grow: no Loyalty row and nothing asked; a refusal (409 PLAN_FEATURE): no row', async () => {
    state.plan = 'GROW'
    const { unmount } = dl(customer({}))
    await act(async () => {})
    expect(screen.queryByText('Loyalty')).toBeNull()
    expect(state.calls.some((c) => c.path.endsWith('/loyalty'))).toBe(false)
    unmount()
    state.plan = 'PRO'
    state.routes['GET /api/v1/salon/customers/c1/loyalty'] = fail(409, 'PLAN_FEATURE')
    dl(customer({}))
    await waitFor(() => expect(state.calls.some((c) => c.path.endsWith('/c1/loyalty'))).toBe(true))
    expect(screen.queryByText('Loyalty')).toBeNull()
  })
})

// ---------- "Did my offer work?" (O01, O02) ----------

describe('the offer result', () => {
  const ended = (id: string) => ({ offer: { id, percentOff: 20, allServices: true, serviceIds: [], startsOn: '2026-12-01', endsOn: '2026-12-07', from: null, until: null }, state: 'ENDED', createdAt: '2026-11-30T00:00:00Z', endedAt: null, notified: 3, bookings: 1 })
  const running = (id: string) => ({ ...ended(id), state: 'RUNNING' })
  const results = (r: unknown[]) => () => ({ results: r })
  beforeEach(() => {
    state.routes['GET /api/v1/salon/offers'] = () => [running('r1'), ended('o1'), ended('o2')]
  })
  it('O01: visits in its hours and the usual; one batch read for the ended offers only', async () => {
    state.routes['GET /api/v1/salon/offers/results?ids=o1,o2'] = results([{ offerId: 'o1', visits: 34, usual: 18 }, { offerId: 'o2', visits: 1, usual: null }])
    wrap(<><OfferResultLine offerId="o1" /><OfferResultLine offerId="o2" /><OfferResultLine offerId="r1" /></>)
    expect(await screen.findByText('34 visits in its hours. Usually 18.')).toBeInTheDocument()
    expect(screen.getByText('Usually: the same days and hours in the same number of days just before it.')).toBeInTheDocument()
    // O02: too early for usually: only the count, never a made-up comparison; one visit is singular
    expect(screen.getByText('1 visit in its hours.')).toBeInTheDocument()
    expect(screen.getByText(/No “usually” yet/)).toBeInTheDocument()
    expect(state.calls.filter((c) => c.path.includes('/results'))).toHaveLength(1)
  })
  it('31 ended offers: two batches, 30 and 1', () => {
    const ids = Array.from({ length: 31 }, (_, i) => `o${i}`)
    expect(batchOf(ids, 'o0')).toHaveLength(30)
    expect(batchOf(ids, 'o29')).toEqual(ids.slice(0, 30))
    expect(batchOf(ids, 'o30')).toEqual(['o30'])
    expect(batchOf(ids, 'nope')).toEqual([])
  })
  it('an offer the backend leaves out: no line', async () => {
    state.routes['GET /api/v1/salon/offers/results?ids=o1,o2'] = results([{ offerId: 'o2', visits: 5, usual: 4 }])
    wrap(<><OfferResultLine offerId="o1" /><OfferResultLine offerId="o2" /></>)
    expect(await screen.findByText('5 visits in its hours. Usually 4.')).toBeInTheDocument()
    expect(screen.queryAllByText(/visits? in its hours/)).toHaveLength(1)
  })
  it('offline: the network words and Try again', async () => {
    state.routes['GET /api/v1/salon/offers/results?ids=o1,o2'] = () => {
      throw ApiError.network()
    }
    wrap(<OfferResultLine offerId="o1" />)
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
  it('Grow: nothing shown, nothing asked', async () => {
    state.plan = 'GROW'
    const { container } = wrap(<OfferResultLine offerId="o1" />)
    await act(async () => {})
    expect(container).toHaveTextContent('')
    expect(state.calls.some((c) => c.path.includes('/results'))).toBe(false)
  })
})

// ---------- the Monday summary (N01) ----------

describe('the summaries', () => {
  it('N01: the Pro owner gets the third switch, and it sends only weekly', async () => {
    state.routes['GET /api/v1/salon/summaries'] = () => ({ morning: true, evening: true, weekly: true })
    state.routes['PUT /api/v1/salon/summaries'] = (b) => ({ morning: true, evening: true, weekly: (b as { weekly: boolean }).weekly })
    wrap(<SummariesRow />)
    const weekly = await screen.findByRole('switch', { name: "Monday (8\u00a0am): last week's numbers" })
    expect(weekly).toBeChecked()
    fireEvent.click(weekly)
    await waitFor(() => expect(weekly).not.toBeChecked())
    expect(state.calls.find((c) => c.method === 'PUT')?.body).toEqual({ weekly: false })
  })
  it('Grow, or a helper (weekly null): the two day summaries only', async () => {
    state.plan = 'GROW'
    state.routes['GET /api/v1/salon/summaries'] = () => ({ morning: true, evening: false, weekly: null })
    wrap(<SummariesRow />)
    expect(await screen.findAllByRole('switch')).toHaveLength(2)
  })
  it('a failed save says so and leaves the switch as it was', async () => {
    state.routes['GET /api/v1/salon/summaries'] = () => ({ morning: true, evening: true, weekly: true })
    state.routes['PUT /api/v1/salon/summaries'] = () => {
      throw ApiError.network()
    }
    wrap(<SummariesRow />)
    const weekly = await screen.findByRole('switch', { name: "Monday (8\u00a0am): last week's numbers" })
    fireEvent.click(weekly)
    expect(await screen.findByText(/offline/)).toBeInTheDocument()
    expect(weekly).toBeChecked()
  })
})

// ---------- priority support (P01–P04) ----------

describe('Call me back', () => {
  const shop = (myRole: ShopRole) => ({ myRole, type: 'SALON', status: 'APPROVED' }) as Shop
  beforeEach(() => {
    useSession.setState({ status: 'signedIn', user: { id: 'u1', phone: '9848055555', name: 'Ravi', email: 'r@x.in', emailVerified: true, admin: false } as never })
    state.routes['GET /api/v1/help/callback'] = () => null
    // A fixed clock (follow-process §3a): 4 PM India time on 17 Dec 2026, unless a case moves it
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-17T10:30:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('P01, P02: Pro owner: we reply to Pro salons first; one tap asks; the time and their number, no button again', async () => {
    state.routes['POST /api/v1/help/callback'] = () => ({ askedAt: '2026-12-17T09:42:00Z', phone: '9848055555', inCallHours: true })
    wrap(<ProHelpCard shop={shop('OWNER')} myPhone="9848055555" />)
    expect(await screen.findByText('We reply to Pro salons first.')).toBeInTheDocument()
    expect(await screen.findByText("We'll call you on 98480 55555. Our call hours are 10 AM–7 PM.")).toBeInTheDocument()
    // Asked first (Ananya's review): Cancel sends nothing; Send asks
    fireEvent.click(screen.getByRole('button', { name: 'Call me back' }))
    expect(screen.getByText("We'll call you back on 98480 55555. Send?")).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(state.calls.filter((c) => c.method === 'POST')).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Call me back' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText("Asked today at 3:12 PM. We'll call you on 98480 55555. Our call hours are 10 AM–7 PM.")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Call me back' })).toBeNull()
    expect(state.calls.find((c) => c.method === 'POST')?.body).toEqual({})
  })

  it('P03: asked after 7 PM: we call you after 10 AM; read the next morning it was "yesterday"', async () => {
    // 9 AM India time on 18 Dec, the morning after
    vi.setSystemTime(new Date('2026-12-18T03:30:00Z'))
    state.routes['GET /api/v1/help/callback'] = () => ({ askedAt: '2026-12-17T16:10:00Z', phone: '9848055555', inCallHours: false })
    wrap(<ProHelpCard shop={shop('OWNER')} myPhone="9848055555" />)
    expect(await screen.findByText("Asked yesterday at 9:40 PM. We'll call you on 98480 55555 after 10 AM. Our call hours are 10 AM–7 PM.")).toBeInTheDocument()
  })

  it('when a call-back was asked reads naturally: today, yesterday, or on its day (India time)', async () => {
    const { askedWhen } = await import('./ProHelp')
    const now = new Date('2026-12-17T10:00:00Z')
    expect(askedWhen('2026-12-17T09:42:00Z', now)).toBe('today at 3:12\u00a0PM')
    expect(askedWhen('2026-12-16T16:10:00Z', now)).toBe('yesterday at 9:40\u00a0PM')
    expect(askedWhen('2026-12-14T09:42:00Z', now)).toBe('on Mon 14 Dec at 3:12\u00a0PM')
    // 11:50 PM India time on the 16th is yesterday, though it is the 16th in UTC too; 12:10 AM on the 17th is today
    expect(askedWhen('2026-12-16T18:40:00Z', now)).toBe('today at 12:10\u00a0AM')
  })

  it('a request from days ago says its day as well as its time (Deepak: a bare time reads like a broken promise)', async () => {
    state.routes['GET /api/v1/help/callback'] = () => ({ askedAt: '2026-12-14T09:42:00Z', phone: '9848055555', inCallHours: true })
    wrap(<ProHelpCard shop={shop('OWNER')} myPhone="9848055555" />)
    expect(await screen.findByText("Asked on Mon 14 Dec at 3:12 PM. We'll call you on 98480 55555. Our call hours are 10 AM–7 PM.")).toBeInTheDocument()
  })

  it('a second phone already asked (409 CALLBACK_WAITING): that one shows, nothing asked twice', async () => {
    state.routes['POST /api/v1/help/callback'] = fail(409, 'CALLBACK_WAITING', { askedAt: '2026-12-17T09:42:00Z', phone: '9848055555', inCallHours: true })
    wrap(<ProHelpCard shop={shop('OWNER')} myPhone="9848055555" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Call me back' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText(/^Asked today at 3:12 PM\./)).toBeInTheDocument()
  })

  it('P04: offline: the network words; the button stays to try again', async () => {
    state.routes['POST /api/v1/help/callback'] = () => {
      throw ApiError.network()
    }
    wrap(<ProHelpCard shop={shop('OWNER')} myPhone="9848055555" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Call me back' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText(/offline/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument()
  })

  it('too many requests (429 TOO_MANY_TICKETS): says so, nothing asked', async () => {
    state.routes['POST /api/v1/help/callback'] = fail(429, 'TOO_MANY_TICKETS')
    wrap(<ProHelpCard shop={shop('OWNER')} myPhone="9848055555" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Call me back' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText(/TOO_MANY_TICKETS/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument()
  })

  it('Grow, a helper, no shop: Help as today (no card, no call-back read)', async () => {
    state.plan = 'GROW'
    const a = wrap(<ProHelpCard shop={shop('OWNER')} myPhone="9848055555" />)
    await act(async () => {})
    expect(screen.queryByText('We reply to Pro salons first.')).toBeNull()
    a.unmount()
    state.plan = 'PRO'
    const b = wrap(<ProHelpCard shop={shop('HELPER')} myPhone="9848055555" />)
    await act(async () => {})
    expect(screen.queryByText('We reply to Pro salons first.')).toBeNull()
    b.unmount()
    wrap(<ProHelpCard shop={null} myPhone={null} />)
    await act(async () => {})
    expect(state.calls.some((c) => c.path === '/api/v1/help/callback')).toBe(false)
  })
})

// ---------- the locked card (H01–H03) ----------

describe('the Salon tab’s locked card', () => {
  const region = () => screen.queryByRole('region', { name: 'More with a bigger plan' })
  it('H02: Start owner: names Grow and Pro, Change plan opens Subscription', async () => {
    state.plan = 'START'
    wrap(<SalonLockedCard />)
    const card = await screen.findByRole('region', { name: 'More with a bigger plan' })
    expect(within(card).getByText('Available on Clozest Grow')).toBeInTheDocument()
    expect(within(card).getByText('Available on Clozest Pro')).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'Change plan' })).toHaveAttribute('href', '/subscription')
  })
  it('H01: Grow owner: names Pro only', async () => {
    state.plan = 'GROW'
    wrap(<SalonLockedCard />)
    const card = await screen.findByRole('region', { name: 'More with a bigger plan' })
    expect(within(card).queryByText('Available on Clozest Grow')).toBeNull()
    expect(within(card).getByText('Available on Clozest Pro')).toBeInTheDocument()
  })
  it('Pro: no card; H03: a helper on Start: no card; a suspended salon: none', async () => {
    const a = wrap(<SalonLockedCard />)
    await act(async () => {})
    expect(region()).toBeNull()
    a.unmount()
    state.plan = 'START'
    state.role = 'HELPER'
    const b = wrap(<SalonLockedCard />)
    await act(async () => {})
    expect(region()).toBeNull()
    b.unmount()
    state.role = 'OWNER'
    state.status = 'SUSPENDED'
    wrap(<SalonLockedCard />)
    await act(async () => {})
    expect(region()).toBeNull()
  })
})
