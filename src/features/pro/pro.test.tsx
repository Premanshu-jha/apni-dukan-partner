import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { ApiError } from '../../api/errors'
import type { Customer, PlanName, ServiceItem, Shop, ShopRole, SubscriptionView, WalkInPrice } from '../../api/types'
import { resetLanguageForTests } from '../../i18n'
import { useSession } from '../../store/session'
import { CounterLoyaltyLine, CustomerLoyaltyRow, rewardPricePaise, withReward } from '../loyalty/counter'
import { Loyalty, ruleNumber } from '../loyalty/Loyalty'
import { useLoyaltyRow } from '../loyalty/rows'
import { SummariesRow } from '../profile/Notifications'
import { OfferResultLine } from './OfferResult'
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
      ? { plan: state.plan, trialPlan: 'GROW', prices: { START: 499, GROW: 999, PRO: 1999 }, autoPayPlan: state.plan, scheduledPlan: null, scheduledFrom: null, inAppProducts: {}, change: null, changeBlocked: null, changesFrom: null }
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

function wrap(children: ReactNode, path = '/') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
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
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })

  it('Y04: 3, 12 and 120 are refused in the field before saving; the terms keep the saved rule; Save is disabled', async () => {
    wrap(<Loyalty />, '/salon/loyalty')
    const every = await screen.findByLabelText('Which visit gets the reward')
    for (const v of ['3', '12']) {
      fireEvent.change(every, { target: { value: v } })
      expect(screen.getByText('Pick a number from 4 to 10.')).toBeInTheDocument()
    }
    expect(screen.getByText(/^Every 6th visit 50% off at this salon\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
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
  it('not shown: no row, nothing asked', async () => {
    wrap(<Row shown={false} />)
    expect(screen.getByTestId('row')).toHaveTextContent('none')
    expect(state.calls.some((c) => c.path === '/api/v1/salon/loyalty')).toBe(false)
  })
})

// ---------- the counter (W08–W11) and the Customer page (C08, C09) ----------

const haircut = { id: 's1', name: 'Haircut', pricePaise: 20_000, priceIsFrom: false, durationMinutes: 30, active: true } as ServiceItem
const beard = { id: 's2', name: 'Beard trim', pricePaise: 10_000, priceIsFrom: false, durationMinutes: 15, active: true } as ServiceItem

describe('the reward price', () => {
  it('as the backend prices an offer: to the nearest rupee, half up, never below ₹1; 100% is free', () => {
    expect(rewardPricePaise(20_000, 50)).toBe(10_000)
    expect(rewardPricePaise(14_900, 50)).toBe(7_500) // ₹74.50 → ₹75
    expect(rewardPricePaise(150, 90)).toBe(100) // never below ₹1
    expect(rewardPricePaise(20_000, 100)).toBe(0)
    expect(rewardPricePaise(0, 50)).toBe(0)
  })

  it('W09: no offer: every picked service gets the reward price, its own price struck', () => {
    const r = withReward([haircut, beard], undefined, [haircut], 50)
    expect(r.prices?.find((p) => p.serviceId === 's1')).toMatchObject({ pricePaise: 10_000, listPricePaise: 20_000 })
    expect(r.loyaltyIds.has('s1')).toBe(true)
    expect(r.kept).toBe(false)
  })

  it('W10: an offer lower than the reward: the offer price, and the reward stays for the next visit', () => {
    const prices: WalkInPrice[] = [{ serviceId: 's1', pricePaise: 14_000, listPricePaise: 20_000, priceIsFrom: false, offerUntil: '17:00' }]
    const r = withReward([haircut], prices, [haircut], 20)
    expect(r.prices?.[0]).toMatchObject({ pricePaise: 14_000, offerUntil: '17:00' })
    expect(r.loyaltyIds.size).toBe(0)
    expect(r.kept).toBe(true)
  })

  it('never both: a reward better than the offer is taken from the own price, not the offer price', () => {
    const prices: WalkInPrice[] = [{ serviceId: 's1', pricePaise: 16_000, listPricePaise: 20_000, priceIsFrom: false, offerUntil: null }]
    const r = withReward([haircut], prices, [haircut], 50)
    expect(r.prices?.[0]).toMatchObject({ pricePaise: 10_000, listPricePaise: 20_000 })
    expect(r.kept).toBe(false)
  })

  it('no reward: the prices exactly as read', () => {
    const prices: WalkInPrice[] = [{ serviceId: 's1', pricePaise: 20_000, listPricePaise: null, priceIsFrom: false }]
    expect(withReward([haircut], prices, [haircut], null).prices).toBe(prices)
  })
})

describe('the counter’s loyalty line', () => {
  it('W08: a regular with 3 counted visits: this is visit 4 of 6', () => {
    wrap(<CounterLoyaltyLine counter number={{ available: true, count: 3, every: 6, percent: 50, reward: null }} reward={null} kept={false} typed />)
    expect(screen.getByText('Loyalty: this is visit 4 of 6. Visit 6 is 50% off.')).toBeInTheDocument()
  })
  it('W09 and W10: the reward this visit, or kept for the next', () => {
    const { unmount } = wrap(<CounterLoyaltyLine counter number={null} reward={50} kept={false} typed />)
    expect(screen.getByText('Loyalty reward: 50% off this visit.')).toBeInTheDocument()
    unmount()
    wrap(<CounterLoyaltyLine counter number={null} reward={20} kept typed />)
    expect(screen.getByText('The offer price is lower today, so the loyalty reward stays for the next visit.')).toBeInTheDocument()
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

  it('C08: 5 of 6 visits, next visit is 50% off; the number in the body, never the address', async () => {
    state.routes['POST /api/v1/salon/loyalty/number'] = () => ({ available: true, count: 5, every: 6, percent: 50, reward: { percent: 50 } })
    dl(customer({}))
    expect(await screen.findByText('5 of 6 visits')).toBeInTheDocument()
    expect(screen.getByText('Next visit is 50% off')).toBeInTheDocument()
    expect(state.calls.find((c) => c.method === 'POST')).toMatchObject({ path: '/api/v1/salon/loyalty/number', body: { phone: '9848012345' } })
  })
  it('C09: a walk-in by name only: they count only with their number; nothing asked', async () => {
    dl(customer({ phone: null, name: 'Raju (walk-in)' }))
    expect(await screen.findByText('Walk-ins count for loyalty only with their number.')).toBeInTheDocument()
    expect(state.calls.some((c) => c.method === 'POST')).toBe(false)
  })
  it('Grow: no Loyalty row; an online customer: none either', async () => {
    state.plan = 'GROW'
    const { unmount } = dl(customer({}))
    await act(async () => {})
    expect(screen.queryByText('Loyalty')).toBeNull()
    unmount()
    state.plan = 'PRO'
    dl(customer({ kind: 'ONLINE', phone: null }))
    await act(async () => {})
    expect(screen.queryByText('Loyalty')).toBeNull()
  })
  it('a helper without walk-in access is refused the read: no row, no error', async () => {
    state.role = 'HELPER'
    state.routes['POST /api/v1/salon/loyalty/number'] = fail(403, 'WALK_INS_NOT_ALLOWED')
    dl(customer({}))
    await waitFor(() => expect(state.calls.some((c) => c.method === 'POST')).toBe(true))
    expect(screen.queryByText('Loyalty')).toBeNull()
  })
})

// ---------- "Did my offer work?" (O01, O02) ----------

describe('the offer result', () => {
  it('O01: visits in its hours and the usual, with what usual means', async () => {
    state.routes['GET /api/v1/salon/offers/o1/result'] = () => ({ visits: 34, usual: 18 })
    wrap(<OfferResultLine offerId="o1" />)
    expect(await screen.findByText('34 visits in its hours. Usually 18.')).toBeInTheDocument()
    expect(screen.getByText('Usually: the same days and hours in the same number of days just before it.')).toBeInTheDocument()
  })
  it('O02: too early for usually: only the count, never a made-up comparison; one visit is singular', async () => {
    state.routes['GET /api/v1/salon/offers/o1/result'] = () => ({ visits: 1, usual: null })
    wrap(<OfferResultLine offerId="o1" />)
    expect(await screen.findByText('1 visit in its hours.')).toBeInTheDocument()
    expect(screen.getByText(/No “usually” yet/)).toBeInTheDocument()
    expect(screen.queryByText(/Usually \d/)).toBeNull()
  })
  it('offline: the network words and Try again', async () => {
    state.routes['GET /api/v1/salon/offers/o1/result'] = () => {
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
    expect(state.calls.some((c) => c.path.includes('/result'))).toBe(false)
  })
})

// ---------- the Monday summary (N01) ----------

describe('the summaries', () => {
  it('N01: the Pro owner gets the third switch, and it sends only weekly', async () => {
    state.routes['GET /api/v1/salon/summaries'] = () => ({ morning: true, evening: true, weekly: true })
    state.routes['PUT /api/v1/salon/summaries'] = (b) => ({ morning: true, evening: true, weekly: (b as { weekly: boolean }).weekly })
    wrap(<SummariesRow />)
    const weekly = await screen.findByRole('switch', { name: "Monday (8 am): last week's numbers" })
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
    const weekly = await screen.findByRole('switch', { name: "Monday (8 am): last week's numbers" })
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
  })

  it('P01, P02: Pro owner: we reply to Pro salons first; one tap asks; the time and their number, no button again', async () => {
    state.routes['POST /api/v1/help/callback'] = () => ({ askedAt: '2026-12-17T09:42:00Z', phone: '9848055555', inCallHours: true })
    wrap(<ProHelpCard shop={shop('OWNER')} myPhone="9848055555" />)
    expect(await screen.findByText('We reply to Pro salons first.')).toBeInTheDocument()
    expect(await screen.findByText('We call you on 98480 55555 in call hours, 10 AM–7 PM.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Call me back' }))
    expect(await screen.findByText('Asked at 3:12 PM. We call you on 98480 55555 in call hours, 10 AM–7 PM.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Call me back' })).toBeNull()
    expect(state.calls.find((c) => c.method === 'POST')?.body).toEqual({})
  })

  it('P03: asked after 7 PM: we call you after 10 AM', async () => {
    state.routes['GET /api/v1/help/callback'] = () => ({ askedAt: '2026-12-17T16:10:00Z', phone: '9848055555', inCallHours: false })
    wrap(<ProHelpCard shop={shop('OWNER')} myPhone="9848055555" />)
    expect(await screen.findByText('Asked at 9:40 PM. We call you on 98480 55555 after 10 AM.')).toBeInTheDocument()
  })

  it('a second phone already asked (409 CALLBACK_WAITING): that one shows, nothing asked twice', async () => {
    state.routes['POST /api/v1/help/callback'] = fail(409, 'CALLBACK_WAITING', { askedAt: '2026-12-17T09:42:00Z', phone: '9848055555', inCallHours: true })
    wrap(<ProHelpCard shop={shop('OWNER')} myPhone="9848055555" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Call me back' }))
    expect(await screen.findByText(/^Asked at 3:12 PM\./)).toBeInTheDocument()
  })

  it('P04: offline: the network words; the button stays to try again', async () => {
    state.routes['POST /api/v1/help/callback'] = () => {
      throw ApiError.network()
    }
    wrap(<ProHelpCard shop={shop('OWNER')} myPhone="9848055555" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Call me back' }))
    expect(await screen.findByText(/offline/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Call me back' })).toBeInTheDocument()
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
