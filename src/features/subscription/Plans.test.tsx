import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import type { PlansView, PlanWaiting, SubscriptionView } from '../../api/types'
import { ApiError } from '../../api/errors'
import { CheckoutStopped } from '../../lib/razorpay'
import { ChangePlanPage } from './ChangePlanPage'
import { refusalText, settled } from './planChange'
import { featureHow } from './PlanParts'
import { exact, quote } from './plans'
import { SubscriptionPage } from './SubscriptionPage'
import { dayIst, summary } from './text'

const state = vi.hoisted(() => ({
  sub: null as SubscriptionView | null,
  role: 'OWNER' as 'OWNER' | 'HELPER',
  app: false,
  change: vi.fn(),
  difference: vi.fn(),
  approval: vi.fn(),
  checkout: vi.fn(),
  pay: vi.fn(),
  payOrder: vi.fn(),
  changeInPlay: vi.fn(),
  changeExternal: vi.fn(),
  googlePlay: vi.fn(),
}))

vi.mock('../../lib/platform', () => ({ isApp: () => state.app }))
vi.mock('../../lib/playBilling', async (orig) => ({
  ...(await orig<typeof import('../../lib/playBilling')>()),
  unconfirmedPurchases: async () => [],
  onLatePurchase: () => () => {},
  changeInPlay: (...a: unknown[]) => state.changeInPlay(...a),
  changeExternal: (...a: unknown[]) => state.changeExternal(...a),
}))
vi.mock('../../api/shop', async (orig) => ({
  ...(await orig<typeof import('../../api/shop')>()),
  useShop: () => ({ id: 'shop1', name: 'Style Studio', ownerName: 'Ravi Kumar', myRole: state.role, status: 'APPROVED' }),
}))
vi.mock('../../api/subscription', async (orig) => {
  const { useQuery } = await import('@tanstack/react-query')
  return {
    ...(await orig<typeof import('../../api/subscription')>()),
    useSubscription: () => useQuery({ queryKey: ['shop', 'subscription'], queryFn: async () => state.sub, initialData: state.sub ?? undefined }),
    readSubscription: async () => state.sub,
    startCheckout: (...a: unknown[]) => state.checkout(...a),
    changePlan: (...a: unknown[]) => state.change(...a),
    confirmDifference: (a: unknown) => state.difference(a),
    confirmPlanApproval: (a: unknown) => state.approval(a),
    confirmGooglePlay: (token: string) => state.googlePlay(token),
  }
})
vi.mock('../../lib/razorpay', async (orig) => ({
  ...(await orig<typeof import('../../lib/razorpay')>()),
  payWithRazorpay: (c: unknown) => state.pay(c),
  payOrderWithRazorpay: (c: unknown) => state.payOrder(c),
}))

// The spec's month: paid 29 Nov 2026, next payment 29 Dec 2026 at 10:00 AM India time; today 16 Dec, 11:00 AM
const NEXT = '2026-12-29T04:30:00Z'
const BY = '2026-12-28T03:30:00Z'
const TODAY = new Date('2026-12-16T05:30:00Z')

function plans(over: Partial<PlansView> = {}): PlansView {
  return {
    plan: 'GROW', trialPlan: 'PRO', prices: { START: 499, GROW: 999, PRO: 1999 }, autoPayPlan: 'GROW', scheduledPlan: null, scheduledFrom: null,
    inAppProducts: {}, change: null, changeBlocked: null, changesFrom: null, ...over,
  }
}

const waiting = (over: Partial<PlanWaiting>): PlanWaiting => ({
  id: 'c1', plan: 'PRO', status: 'PAID', amountRupees: 433, daysLeft: 13, cycleDays: 30, from: NEXT, approveBy: BY, startedAt: '2026-12-16T10:42:00Z', card: false, ...over,
})

/** AutoPay on, Grow, a paid month (29 Nov to 29 Dec), unless changed. */
function sub(over: Partial<SubscriptionView> = {}, p: Partial<PlansView> = {}): SubscriptionView {
  return {
    state: 'AUTOPAY', trialEndsAt: '2026-11-29T04:30:00Z', paidUntil: NEXT, accessUntil: NEXT, hiddenFrom: '2027-01-01T18:30:00Z',
    razorpayStatus: 'ACTIVE', pricePerMonth: 999, enforced: true, canPay: false, paymentsReady: true, testMode: false,
    plans: plans(p), ...over,
  }
}

/** In the free trial, which gives Clozest Pro (Premanshu, 18 Dec; the backend's plans.trialPlan PRO). */
const trialSub = (p: Partial<PlansView> = {}) =>
  sub({ state: 'TRIAL', trialEndsAt: NEXT, paidUntil: null, accessUntil: NEXT, razorpayStatus: null, canPay: true }, { plan: 'PRO', trialPlan: 'PRO', autoPayPlan: null, changeBlocked: 'PLAN_CHANGE_NEEDS_AUTOPAY', ...p })

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

const NO_GST = 'Prices are the full amount: no GST is added.'

/** The big line at the top of the page */
const top = () => document.querySelector('p.text-2xl')?.textContent

function show(path = '/subscription') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/subscription', path]} initialIndex={1}>
        <Routes>
          <Route path="/subscription" element={<SubscriptionPage />} />
          <Route path="/subscription/plan" element={<ChangePlanPage />} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function checkout(over: Record<string, unknown> = {}) {
  return {
    changeId: 'c1', plan: 'PRO', kind: 'UPGRADE', step: 'PAY_DIFFERENCE', amountRupees: 433, diffRupees: 1000, daysLeft: 13, cycleDays: 30, exact: '433.33',
    from: NEXT, priceRupees: 1999, approveBy: BY, difference: { keyId: 'k', orderId: 'order_1', amountPaise: 43300 }, autoPay: null, ...over,
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(TODAY)
  state.app = false
  state.role = 'OWNER'
  for (const f of [state.change, state.difference, state.approval, state.checkout, state.pay, state.payOrder, state.changeInPlay, state.changeExternal, state.googlePlay]) f.mockReset()
})
afterEach(() => vi.useRealTimers())

describe('the upgrade amount (the backend’s PlanQuote)', () => {
  it('is the spec’s four examples: 13 of 30 days, and 1 day left', () => {
    expect(quote(999, 1999, NEXT, TODAY.getTime())).toEqual({ amount: 433, diff: 1000, daysLeft: 13, cycle: 30, exact: '433.33' })
    expect(quote(499, 999, NEXT, TODAY.getTime())).toMatchObject({ amount: 216, exact: '216.67' })
    expect(quote(499, 1999, NEXT, TODAY.getTime())).toMatchObject({ amount: 650, exact: '650.00' })
    expect(quote(999, 1999, NEXT, Date.parse('2026-12-28T03:00:00Z'))).toMatchObject({ amount: 33, daysLeft: 1, exact: '33.33' })
  })

  it('counts today in India time (past midnight IST is the next day), and the month its own length', () => {
    expect(quote(999, 1999, NEXT, Date.parse('2026-12-16T18:15:00Z')).daysLeft).toBe(13)
    expect(quote(999, 1999, NEXT, Date.parse('2026-12-16T18:35:00Z')).daysLeft).toBe(12)
    // Next payment 31 Mar 2027: the month is 28 Feb to 31 Mar (Java's minusMonths), 31 days; 1 Mar: from 1 Feb, 28
    expect(quote(999, 1999, '2027-03-31T04:30:00Z', Date.parse('2027-03-30T04:30:00Z')).cycle).toBe(31)
    expect(quote(999, 1999, '2027-03-01T04:30:00Z', Date.parse('2027-02-27T04:30:00Z')).cycle).toBe(28)
  })

  it('nothing to pay for a smaller plan; the exact sum rounds half up as the backend', () => {
    expect(quote(1999, 999, NEXT, TODAY.getTime()).amount).toBe(0)
    expect(exact(1000, 1, 8)).toBe('125.00')
    expect(exact(1, 1, 8)).toBe('0.13')
  })
})

/** Change plan: opens the plan and, where it can be changed to, taps its "Choose Clozest Pro" (which only brings the summary). */
function choose(plan: string) {
  fireEvent.click(screen.getByRole('radio', { name: plan }))
  const button = screen.queryByRole('button', { name: /^Choose / })
  if (button) fireEvent.click(button)
}

describe('the Subscription page', () => {
  it('before approval: the three plans to read, "From ₹499", nothing to pay', () => {
    state.sub = sub({ state: 'NONE', trialEndsAt: null, paidUntil: null, accessUntil: null, hiddenFrom: null }, { plan: 'START', autoPayPlan: null })
    show()
    expect(screen.getByText('From ₹499 a month')).toBeInTheDocument()
    // Beside the first price he ever sees, and again under the three
    expect(screen.getByText('From ₹499 a month').parentElement).toHaveTextContent(NO_GST)
    expect(screen.getByRole('region', { name: 'Plan' })).toHaveTextContent(NO_GST)
    expect(screen.getAllByText(/^Clozest (Start|Grow|Pro)$/)).toHaveLength(3)
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByRole('button', { name: /Pay|AutoPay|Change plan/ })).toBeNull()
  })

  it('in the trial (Pro): one radio group, nothing preselected (P56), Pro carries "In your free trial"; picking Start changes the price in and under the button', async () => {
    state.sub = trialSub()
    state.checkout.mockResolvedValue({ keyId: 'k', subscriptionId: 'sub_1', firstChargeAt: NEXT })
    state.pay.mockRejectedValue(new CheckoutStopped('CLOSED', 'Closed'))
    show()
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(3)
    expect(new Set(radios.map((r) => r.getAttribute('name'))).size).toBe(1)
    // Nothing preselected (P56): no radio checked, the button waits, no price under it
    radios.forEach((r) => expect(r).not.toBeChecked())
    // What to do as plain text at full contrast (not inside a faded button); the button waits but Tab still reaches it
    const line = screen.getByText('Pick a plan above first')
    expect(line.tagName).toBe('P')
    expect(line.className).not.toMatch(/opacity|text-muted/)
    const waiting = screen.getByRole('button', { name: 'Set up AutoPay' })
    expect(waiting).toBeEnabled()
    expect(waiting).toHaveAccessibleDescription('Pick a plan above first')
    // Tapped too early: it leads to the plans, picks none and pays nothing
    fireEvent.click(waiting)
    expect(radios[0]).toHaveFocus()
    radios.forEach((r) => expect(r).not.toBeChecked())
    expect(state.checkout).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /Set up AutoPay:|Pay ₹/ })).toBeNull()
    // In the trial the pill keeps the brand tone
    expect(screen.getByText('In your free trial').className).toContain('bg-brand/15')
    expect(screen.queryByText(/Razorpay takes ₹5/)).toBeNull()
    expect(screen.getByText('In your free trial')).toBeInTheDocument()
    expect(screen.getByText('Pick the plan to pay for after your trial. Until 29 Dec 2026 you keep everything in Clozest Pro.')).toBeInTheDocument()
    // Pooja's condition: the three cards equal in size and emphasis (the one pill apart), and Pro never "recommended"
    expect(new Set(radios.map((r) => r.closest('label')!.className)).size).toBe(1)
    expect(document.body).not.toHaveTextContent(/recommend/i)
    // Pooja's L1: under the picker, the prices are the full amount
    expect(screen.getByRole('group', { name: 'Choose your plan' })).toHaveTextContent(NO_GST)
    fireEvent.click(screen.getByRole('radio', { name: 'Clozest Pro ₹1,999 a month' }))
    expect(screen.getByRole('radio', { name: 'Clozest Pro ₹1,999 a month' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Set up AutoPay: ₹1,999 a month' })).toBeEnabled()
    expect(screen.queryByText('Pick a plan above first')).toBeNull()
    expect(screen.getByRole('button', { name: 'Set up AutoPay: ₹1,999 a month' })).not.toHaveAttribute('aria-disabled')
    fireEvent.click(screen.getByRole('radio', { name: 'Clozest Start ₹499 a month' }))
    expect(screen.getByText(/Razorpay takes ₹5 to check your AutoPay and gives it back automatically\. Your first ₹499 is on 29 Dec 2026/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Set up AutoPay: ₹499 a month' }))
    await waitFor(() => expect(state.checkout).toHaveBeenCalledWith(undefined, 'START'))
    expect(screen.queryByText('More with a bigger plan')).toBeNull()
  })

  it('the free trial begins with until when it is free, then the lowest price there is and that he chooses; never the price of the plan the trial gives', () => {
    state.sub = trialSub()
    const { unmount } = show()
    const said = () => document.querySelector('p.text-2xl')!.parentElement!
    expect(top()).toBe(`Free until ${dayIst(state.sub.trialEndsAt!)}`)
    expect(said()).toHaveTextContent(`Then from ₹499 a month. You choose the plan.${NO_GST}`)
    expect(said()).toHaveTextContent('Clozest Pro · Free trial')
    expect(said()).not.toHaveTextContent('1,999')
    // Every plan is there, alike, and none is chosen
    expect(screen.getAllByRole('radio').map((r) => (r as HTMLInputElement).checked)).toEqual([false, false, false])
    unmount()
    // The server's prices, whatever they are: the lowest of them, never one written here
    state.sub = { ...trialSub(), plans: { ...trialSub().plans, prices: { GROW: 1099, PRO: 2199 } } }
    show()
    expect(said()).toHaveTextContent('Then from ₹1,099 a month.')
    expect(said()).not.toHaveTextContent('499')
  })

  it('a helper in the trial: the same truth, nothing to choose', () => {
    state.role = 'HELPER'
    try {
      state.sub = trialSub()
      show()
      expect(top()).toBe(`Free until ${dayIst(state.sub.trialEndsAt!)}`)
      expect(screen.queryByRole('radio')).toBeNull()
    } finally {
      state.role = 'OWNER'
    }
  })

  it('never had a trial (not approved yet): from the lowest price, free once approved; a salon that pays: its plan and price', () => {
    state.sub = sub({ state: 'NONE', trialEndsAt: null, paidUntil: null, accessUntil: null, hiddenFrom: null, razorpayStatus: null }, { plan: 'START', autoPayPlan: null, prices: { START: 499, GROW: 999, PRO: 1999 } })
    const { unmount } = show()
    expect(top()).toBe('From ₹499 a month')
    expect(screen.getByText('Free for 30 days once our team approves your salon.')).toBeInTheDocument()
    expect(screen.queryByText(/^Free until/)).toBeNull()
    unmount()
    state.sub = sub({ state: 'PAID' }, { autoPayPlan: null })
    show()
    expect(top()).toBe('Clozest Grow')
    expect(screen.queryByText(/^Free until|^Then /)).toBeNull()
  })

  it('AutoPay on Grow: the plan, Change plan, What’s in Grow, the change line, the locked card at the end', () => {
    state.sub = sub()
    show()
    expect(screen.getByText('Clozest Grow', { selector: 'p.text-2xl' })).toBeInTheDocument()
    expect(screen.getByText('AutoPay is on: nothing to do. The next ₹999 is taken on 29 Dec 2026.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Change plan' })).toBeInTheDocument()
    expect(screen.getByText("What's in Clozest Grow")).toBeInTheDocument()
    expect(screen.getByText(/^Change plan any time: a bigger plan starts today/)).toBeInTheDocument()
    const locked = screen.getByRole('region', { name: 'More with a bigger plan' })
    expect(within(locked).getByText('Available on Clozest Pro')).toBeInTheDocument()
    expect(within(locked).getByRole('link', { name: 'Change plan' })).toHaveAttribute('href', '/subscription/plan')
  })

  it('on Pro: no locked card', () => {
    state.sub = sub({}, { plan: 'PRO', autoPayPlan: 'PRO' })
    show()
    expect(screen.queryByText('More with a bigger plan')).toBeNull()
  })

  it('a downgrade waiting: the "From" row, the next charge at the lower price; the You line names both', () => {
    state.sub = sub({}, { autoPayPlan: 'START', scheduledPlan: 'START', scheduledFrom: NEXT })
    show()
    expect(screen.getByText('From 29 Dec 2026')).toBeInTheDocument()
    expect(screen.getByText('Clozest Start, ₹499 a month')).toBeInTheDocument()
    expect(screen.getByText('AutoPay is on: nothing to do. The next ₹499 is taken on 29 Dec 2026.')).toBeInTheDocument()
    expect(summary(state.sub)).toBe('Clozest Grow until 29 Dec 2026, then Clozest Start: ₹499 a month by AutoPay')
    expect(summary(sub())).toBe('Clozest Grow · AutoPay on: ₹999 a month, next on 29 Dec 2026')
  })

  it('the trial (Pro) with AutoPay set for Grow: Pro now, Grow from the trial’s end; no locked card (Pro has everything)', () => {
    state.sub = sub({ trialEndsAt: NEXT, paidUntil: null }, { plan: 'PRO', trialPlan: 'PRO', autoPayPlan: 'GROW', scheduledPlan: 'GROW', scheduledFrom: NEXT })
    show()
    expect(top()).toBe('Free until 29 Dec 2026')
    // He chose: that plan and its price, no "from" and no "you choose"
    expect(screen.getByText('Then Clozest Grow, ₹999 a month.')).toBeInTheDocument()
    expect(screen.queryByText(/You choose the plan/)).toBeNull()
    expect(screen.getByText('Clozest Pro · Free trial · AutoPay on')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'More with a bigger plan' })).toBeNull()
    expect(screen.queryByText(/^Change plan any time/)).toBeNull()
  })

  it('a trial on the old plan (Grow) with AutoPay set for Pro: the locked card still says when Pro comes, no link', () => {
    state.sub = sub({ trialEndsAt: NEXT, paidUntil: null }, { autoPayPlan: 'PRO', scheduledPlan: 'PRO', scheduledFrom: NEXT })
    show()
    const locked = screen.getByRole('region', { name: 'More with a bigger plan' })
    expect(within(locked).getByText('Comes with your Clozest Pro from 29 Dec 2026')).toBeInTheDocument()
    expect(within(locked).queryByRole('link')).toBeNull()
  })

  it('an AutoPay stop Razorpay hasn’t confirmed yet: "being stopped", never "stopped"', () => {
    state.sub = sub({ state: 'PAID', razorpayStatus: 'ACTIVE', autoPayStopPending: true }, { autoPayPlan: null })
    show()
    expect(screen.getByText("Your AutoPay is being stopped. Razorpay hasn't confirmed it yet.")).toBeInTheDocument()
  })

  it('a Google Play renewal stop Google hasn’t confirmed yet: "being stopped", never "stopped"', () => {
    state.sub = sub({ state: 'PAID', googlePlay: true, googlePlayStopPending: true }, { autoPayPlan: null })
    show()
    expect(screen.getByText("Your Google Play renewal is being stopped. Google hasn't confirmed it yet.")).toBeInTheDocument()
    expect(screen.queryByText("Your AutoPay is being stopped. Razorpay hasn't confirmed it yet.")).toBeNull()
  })

  it('each of his plan words keeps its heading, with one plain line under it of what it gives; the everyday tools under Start', () => {
    state.sub = trialSub()
    show()
    for (const [word, how] of [
      ['Digital business profile', 'Your salon page with photos, services and prices, and a poster to share'],
      ['Customer database', 'Everyone who came, with their visits'],
      ['Online appointments', 'Customers book you in the Clozest app; each day is on Today'],
      ['Basic visit history', "Each customer's past visits; visits per day and busy hours on the Dashboard"],
      ['Staff scheduling', "Staff week and leave requests"],
      ['Customer analytics', "See regulars, new customers, who hasn't come lately and who's due"],
      ['Advanced insights', 'Recorded income by month, service and staff member; how your offers did; every Monday, a summary of last week'],
      ['Loyalty management', 'A reward every 6th visit, 50% off to start. You can change it or switch it off. Rewards already earned stay good for 30 days after it ends.'],
      ['Priority support', 'We answer Pro salons first, and the owner can ask us to call back'],
    ]) {
      expect(screen.getAllByText(how)[0].closest('li')).toHaveTextContent(word)
    }
    expect(screen.getAllByText('In every plan: offers, walk-ins, ratings and closed days.').length).toBeGreaterThan(0)
    // WhatsApp not known to go out here: Smart reminders promises no WhatsApp
    expect(screen.getAllByText("Come-back reminders timed to each customer's own gap once they have come 3 times, and birthday wishes, in the Clozest app.")[0].closest('li')).toHaveTextContent('Smart reminders')
    expect(screen.queryByText(/WhatsApp reminders and birthday wishes/)).toBeNull()
  })

  it('Smart reminders never names WhatsApp: reminders and birthday wishes come in the app (21 Dec)', () => {
    expect(featureHow('plans.fReminders')).toBe('plans.fRemindersHow')
    expect(featureHow('plans.fLoyalty')).toBe('plans.fLoyaltyHow')
  })

  it('a renewal failed: pay first; no Change plan anywhere and no change line', () => {
    state.sub = sub({ state: 'PAID', autoPayFailed: true, razorpayStatus: 'HALTED', canPay: true }, { changeBlocked: 'PLAN_CHANGE_UNPAID' })
    show()
    expect(screen.queryByRole('button', { name: 'Change plan' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Change plan' })).toBeNull()
    expect(screen.queryByText(/^Change plan any time/)).toBeNull()
    expect(screen.getByRole('region', { name: 'More with a bigger plan' })).toBeInTheDocument()
  })

  it('a paid month without AutoPay: Set up AutoPay at the plan’s price, and Change plan', () => {
    state.sub = sub({ state: 'PAID', razorpayStatus: null, canPay: true }, { autoPayPlan: null })
    show()
    expect(screen.getByRole('button', { name: 'Set up AutoPay: ₹999 a month' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Change plan' })).toBeInTheDocument()
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('after the trial (Pro) ended unpaid (website): Start’s features, data kept; nothing preselected (P56), Pro carries "Your trial plan"; Pay ₹1,999 after the tap', () => {
    state.sub = sub(
      { state: 'GRACE', paidUntil: null, trialEndsAt: '2026-12-13T04:30:00Z', accessUntil: '2026-12-13T04:30:00Z', hiddenFrom: '2026-12-16T18:30:00Z', razorpayStatus: null, canPay: true },
      { plan: 'START', trialPlan: 'PRO', autoPayPlan: null, changeBlocked: 'PLAN_CHANGE_UNPAID' },
    )
    show()
    // No plan was chosen: what it costs from, not "Clozest Start" as if that were his
    expect(top()).toBe('From ₹499 a month')
    expect(screen.getByText('Not paid yet: pay by 16 Dec 2026')).toBeInTheDocument()
    expect(screen.getByText('Until you pay, your salon has the features of Clozest Start. Nothing is deleted.')).toBeInTheDocument()
    screen.getAllByRole('radio').forEach((r) => expect(r).not.toBeChecked())
    // After the trial the pill is muted: no brand accent pushing one plan (Ananya)
    expect(screen.getByText('Your trial plan').className).toContain('bg-raised text-muted')
    expect(screen.getByText('Your trial plan').className).not.toContain('bg-brand')
    expect(screen.getByText('Pick a plan above first').tagName).toBe('P')
    expect(screen.getByRole('button', { name: 'Pay now' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: /^Pay ₹/ })).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Clozest Pro ₹1,999 a month' }))
    expect(screen.getByRole('button', { name: 'Pay ₹1,999' })).toBeEnabled()
  })

  it('a helper: the plan to read and one owner line; no radios, no Change plan, no locked card', () => {
    state.role = 'HELPER'
    state.sub = sub()
    show()
    expect(screen.getByText('Only the owner (Ravi Kumar) pays and chooses the plan. Staff and helpers pay nothing.')).toBeInTheDocument()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Change plan' })).toBeNull()
    expect(screen.queryByText('More with a bigger plan')).toBeNull()
  })

  it('paying not set up yet: the plans to read only, today’s line in place of the button', () => {
    state.sub = { ...trialSub(), paymentsReady: false }
    show()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByRole('button', { name: /AutoPay|Pay/ })).toBeNull()
    expect(screen.getByRole('region', { name: 'Plan' })).toBeInTheDocument()
  })

  it('the Play Store app in the trial: the plans to read, and from which day it can pay', () => {
    state.app = true
    state.sub = { ...trialSub({ inAppProducts: { GROW: 'clozest_grow' } }), inAppProductId: 'clozest_grow', inAppPayFrom: '2026-12-29T04:15:00Z' }
    show()
    // 13 days before the end: AutoPay is off (our team may have stopped it for more free days), and we remind him (Neha's S2)
    expect(screen.getByText("AutoPay is off and nothing is due now. We'll remind you a week before your free trial ends. You can pay here from 29 Dec 2026.")).toBeInTheDocument()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.getByRole('region', { name: 'Plan' })).toHaveTextContent(NO_GST)
  })

  it('the Play Store app, no reminder promised where none is to come: the trial\'s last week, a paid month, an AutoPay still being stopped', () => {
    state.app = true
    const app = { inAppProductId: 'clozest_grow', inAppPayFrom: '2026-12-29T04:15:00Z' }
    const plans = { inAppProducts: { GROW: 'clozest_grow' } }
    for (const s of [
      { ...trialSub(plans), ...app, accessUntil: '2026-12-22T04:30:00Z', trialEndsAt: '2026-12-22T04:30:00Z' },
      { ...sub({ state: 'PAID' }, { autoPayPlan: null, ...plans }), ...app },
      { ...trialSub(plans), ...app, autoPayStopPending: true },
    ]) {
      state.sub = s
      const { unmount } = show()
      expect(screen.getByText('Nothing to pay now. You can pay here from 29 Dec 2026.')).toBeInTheDocument()
      expect(screen.queryByText(/remind you/)).toBeNull()
      unmount()
    }
  })

  it('a Google Play subscriber on the website: no Change plan, it says where', () => {
    state.sub = sub({ googlePlay: true, inAppProductId: 'clozest_grow' }, { changeBlocked: 'PLAN_CHANGE_IN_GOOGLE_PLAY', inAppProducts: { GROW: 'clozest_grow' } })
    show()
    expect(screen.getByText(/To change your plan, open the Clozest Partner app on your phone, or the Play Store\./)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Change plan' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Change plan' })).toBeNull()
  })

  it('step 1 paid, step 2 waiting (came back later): the banner, the deadline and the Step 2 button', async () => {
    state.sub = sub({}, { plan: 'PRO', change: waiting({}) })
    state.change.mockResolvedValue(checkout({ step: 'APPROVE_AUTOPAY', difference: null, autoPay: { keyId: 'k', subscriptionId: 'sub_new' } }))
    state.pay.mockRejectedValue(new CheckoutStopped('CLOSED', 'Closed'))
    show()
    expect(screen.getByText('₹433 paid. One more step: approve the new AutoPay to stay on Clozest Pro from 29 Dec 2026.')).toBeInTheDocument()
    expect(screen.getByText('Approve by 9:00 AM on 28 Dec 2026.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Change plan' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Step 2 of 2: set up AutoPay: ₹1,999 a month' }))
    await waitFor(() => expect(state.change).toHaveBeenCalledWith('PRO'))
    expect(await screen.findByText("Nothing changed: you're still on Clozest Pro, and your AutoPay is as before.")).toBeInTheDocument()
  })

  it('a change approved (another phone, or left mid-way), being confirmed: says so; no Change plan meanwhile', () => {
    state.sub = sub({}, { change: waiting({ status: 'APPROVED', amountRupees: 0 }) })
    show()
    expect(screen.getByText("Changing to Clozest Pro: we're checking your approval with Razorpay. Please don't approve again.")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Change plan' })).toBeNull()
    expect(screen.queryByText('More with a bigger plan')).toBeNull()
  })
})

describe('Change plan', () => {
  it('opens on his own plan, "Your plan", with no button until another is picked', () => {
    state.sub = sub()
    show('/subscription/plan')
    expect(screen.getByRole('heading', { name: 'Change plan' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Clozest Grow ₹999 a month' })).toBeChecked()
    expect(screen.getByText('Your plan')).toBeInTheDocument()
    expect(screen.getByText('This is your plan. Pick another to see what changes.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Choose|Step|Change from|Upgrade/ })).toBeNull()
  })

  it('another plan opens in blue with one orange "Choose": it only brings what is paid now and from when, never a payment', () => {
    state.sub = sub()
    show('/subscription/plan')
    fireEvent.click(screen.getByRole('radio', { name: 'Clozest Pro ₹1,999 a month' }))
    expect(screen.getByText('Priority support')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/Featured nearby/)
    expect(screen.getByText('Prices are the full amount: no GST is added.')).toBeInTheDocument()
    expect(screen.queryByText('Upgrade to Clozest Pro today')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Choose Clozest Pro' }))
    expect(screen.getByText('Upgrade to Clozest Pro today')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Choose Clozest Pro' })).toBeNull()
    expect(state.change).not.toHaveBeenCalled()
    // Another plan opened: the summary of the first is gone
    fireEvent.click(screen.getByRole('radio', { name: 'Clozest Start ₹499 a month' }))
    expect(screen.queryByText('Upgrade to Clozest Pro today')).toBeNull()
  })

  it('UPI upgrade Grow → Pro: ₹433 for 13 of 30 days; step 1 pays it and step 2 follows on the same screen', async () => {
    state.sub = sub()
    state.change.mockResolvedValue(checkout())
    state.payOrder.mockResolvedValue({ razorpay_payment_id: 'pay_1', razorpay_order_id: 'order_1', razorpay_signature: 'sig' })
    state.difference.mockImplementation(async () => (state.sub = sub({}, { plan: 'PRO', change: waiting({ startedAt: '2026-12-16T05:31:00Z' }) })))
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    const region = screen.getByText('Upgrade to Clozest Pro today').closest('[aria-live="polite"]') as HTMLElement
    expect(within(region).getByText('Pay ₹433 now: the difference for the 13 days left until 29 Dec 2026.')).toBeInTheDocument()
    expect(within(region).getByText("That is ₹1,000 a month more, for 13 of this month's 30 days: ₹433.33, rounded down.")).toBeInTheDocument()
    expect(within(region).getByText('From 29 Dec 2026: ₹1,999 a month by AutoPay.')).toBeInTheDocument()
    expect(within(region).getByText(/^Two steps: first pay the difference now/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Step 1 of 2: pay ₹433' }))
    await waitFor(() => expect(state.difference).toHaveBeenCalledWith({ changeId: 'c1', razorpayPaymentId: 'pay_1', razorpayOrderId: 'order_1', razorpaySignature: 'sig' }))
    expect(await screen.findByText("₹433 paid: you're on Clozest Pro from today. One more step: approve the new AutoPay to stay on Clozest Pro from 29 Dec 2026.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Step 2 of 2: set up AutoPay: ₹1,999 a month' })).toBeInTheDocument()
    expect(screen.getByText('Approve by 9:00 AM on 28 Dec 2026.')).toBeInTheDocument()
    expect(screen.getByText("If you don't, your old AutoPay goes on at ₹999 a month, and you're back on Clozest Grow from 29 Dec 2026.")).toBeInTheDocument()
  })

  it('step 1 was paid on another phone: no second step 1; step 2 continues here', () => {
    state.sub = sub({}, { plan: 'PRO', change: waiting({}) })
    show('/subscription/plan')
    expect(screen.getByText('₹433 was paid for Clozest Pro at 4:12 PM on another phone. Finish step 2 to stay on Clozest Pro.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Step 2 of 2: set up AutoPay: ₹1,999 a month' })).toBeInTheDocument()
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('the backend’s quote differs from the one shown (past midnight): no payment opens; its figure shows, tap again', async () => {
    state.sub = sub()
    state.change.mockResolvedValue(checkout({ amountRupees: 400, daysLeft: 12, exact: '400.00' }))
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    fireEvent.click(screen.getByRole('button', { name: 'Step 1 of 2: pay ₹433' }))
    expect(await screen.findByRole('button', { name: 'Step 1 of 2: pay ₹400' })).toBeInTheDocument()
    expect(state.payOrder).not.toHaveBeenCalled()
  })

  it('closed, declined, offline, or approved on another phone: each says so, the pick stays, nothing changed', async () => {
    state.sub = sub()
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    const tap = () => fireEvent.click(screen.getByRole('button', { name: 'Step 1 of 2: pay ₹433' }))
    state.change.mockResolvedValue(checkout())

    state.payOrder.mockRejectedValueOnce(new CheckoutStopped('CLOSED', 'Closed'))
    tap()
    expect(await screen.findByText("Nothing changed: you're still on Clozest Grow, and your AutoPay is as before.")).toBeInTheDocument()

    state.payOrder.mockRejectedValueOnce(new CheckoutStopped('FAILED', 'Your bank declined it.'))
    tap()
    expect(await screen.findByText(/^Your bank declined it\. If money was taken anyway/)).toBeInTheDocument()

    state.change.mockRejectedValueOnce(ApiError.network())
    tap()
    expect(await screen.findByText(/offline/)).toBeInTheDocument()

    state.change.mockRejectedValueOnce(new ApiError(409, { code: 'PLAN_CHANGE_WAITING', message: 'x', details: { plan: 'PRO', status: 'APPROVED', startedAt: '2026-12-16T10:42:00Z' } }))
    tap()
    expect(await screen.findByText('A change to Clozest Pro was made at 4:12 PM on another phone, and Razorpay is still confirming it. Wait a few minutes, then try again.')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Clozest Pro ₹1,999 a month' })).toBeChecked()
  })

  it('a card upgrade is one step: our own payment, then Done on Subscription in place of Change plan', async () => {
    state.sub = sub({}, { autoPayCard: true })
    state.change.mockResolvedValue(checkout())
    state.payOrder.mockResolvedValue({ razorpay_payment_id: 'pay_1', razorpay_order_id: 'order_1', razorpay_signature: 'sig' })
    state.difference.mockImplementation(async () => (state.sub = sub({}, { plan: 'PRO', autoPayPlan: 'PRO' })))
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    expect(screen.getByText(/^You pay the difference on the next screen, like any payment/)).toBeInTheDocument()
    expect(screen.queryByText(/Two steps/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Upgrade: pay ₹433' }))
    expect(await screen.findByText("Done: you're on Clozest Pro from today. ₹433 paid now; your card's AutoPay now takes ₹1,999 from 29 Dec 2026.")).toBeInTheDocument()
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/subscription$/)
  })

  it('a UPI downgrade: nothing today, Grow until the day; approved, then being confirmed on Subscription', async () => {
    state.sub = sub()
    state.change.mockResolvedValue(checkout({ plan: 'START', kind: 'DOWNGRADE', step: 'APPROVE_AUTOPAY', amountRupees: 0, priceRupees: 499, difference: null, autoPay: { keyId: 'k', subscriptionId: 'sub_2' } }))
    state.pay.mockResolvedValue({ razorpay_payment_id: 'pay_2', razorpay_subscription_id: 'sub_2', razorpay_signature: 'sig2' })
    state.approval.mockImplementation(async () => (state.sub = sub({}, { change: waiting({ plan: 'START', status: 'APPROVED', amountRupees: 0 }) })))
    show('/subscription/plan')
    choose('Clozest Start ₹499 a month')
    expect(screen.getByText('Change to Clozest Start from 29 Dec 2026')).toBeInTheDocument()
    expect(screen.getByText('Until then you keep everything in Clozest Grow. Nothing is refunded.')).toBeInTheDocument()
    expect(screen.getByText('From 29 Dec 2026: ₹499 a month by AutoPay.')).toBeInTheDocument()
    // Razorpay's ₹5 check for a new AutoPay starting later (support ticket 22411531, Tanvi's P5): said, and that it comes back
    expect(screen.getByText('Your UPI app asks you to approve a new AutoPay once, with your UPI PIN. Your old AutoPay stops only after the new one is approved. Razorpay takes ₹5 to check it and gives it back automatically.')).toBeInTheDocument()
    expect(screen.queryByText(/[Nn]othing is taken/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Change from 29 Dec 2026' }))
    await waitFor(() => expect(state.approval).toHaveBeenCalledWith({ changeId: 'c1', razorpayPaymentId: 'pay_2', razorpaySubscriptionId: 'sub_2', razorpaySignature: 'sig2' }))
    expect(await screen.findByText(/^Changing to Clozest Start: we're checking your approval/)).toBeInTheDocument()
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/subscription$/)
  })

  it('a waiting downgrade, then an upgrade: the downgrade is cancelled, and says so', () => {
    state.sub = sub({}, { autoPayPlan: 'START', scheduledPlan: 'START', scheduledFrom: NEXT })
    show('/subscription/plan')
    expect(screen.getByRole('radio', { name: 'Clozest Start ₹499 a month' })).toBeChecked()
    expect(screen.getByText('From 29 Dec 2026')).toBeInTheDocument()
    choose('Clozest Pro ₹1,999 a month')
    expect(screen.getByText('This also cancels your change to Clozest Start from 29 Dec 2026.')).toBeInTheDocument()
  })

  it('within about 25 hours of the next charge: no change starts, it says from when', () => {
    vi.setSystemTime(new Date('2026-12-28T08:00:00Z'))
    state.sub = sub({}, { changeBlocked: 'PLAN_CHANGE_TOO_CLOSE', changesFrom: '2026-12-30T04:30:00Z' })
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    expect(screen.getByText("Your next ₹999 is taken on 29 Dec 2026, so a plan change can't start now. You can change your plan after that payment, from 30 Dec 2026.")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Step|Upgrade|Change from/ })).toBeNull()
  })

  it('in the trial with AutoPay set: the switch says when it is paid, never that nothing is taken (a new AutoPay’s ₹5 check, P5)', () => {
    state.sub = sub({ trialEndsAt: NEXT, paidUntil: null })
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    expect(screen.getByText('Your free trial goes on as now until 29 Dec 2026; then ₹1,999 a month by AutoPay.')).toBeInTheDocument()
    expect(screen.getByText(/Razorpay takes ₹5 to check it and gives it back automatically/)).toBeInTheDocument()
    expect(screen.queryByText(/[Nn]othing is taken/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Change to Clozest Pro' })).toBeInTheDocument()
  })

  it('not for a helper, nor while a month is unpaid: back to Subscription', () => {
    state.role = 'HELPER'
    state.sub = sub()
    const { unmount } = show('/subscription/plan')
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/subscription$/)
    unmount()
    state.role = 'OWNER'
    state.sub = sub({ state: 'PAID', autoPayFailed: true }, { changeBlocked: 'PLAN_CHANGE_UNPAID' })
    const second = show('/subscription/plan')
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/subscription$/)
    second.unmount()
    // Google Play retrying a failed renewal (backend #149): the backend doesn't block a change, but none starts here
    state.sub = sub({ state: 'PAID', autoPayFailed: true, googlePlay: false, razorpayStatus: null }, { changeBlocked: null, autoPayPlan: null })
    show('/subscription/plan')
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/subscription$/)
  })

  it('a Google Play subscriber in the app: Google Play’s own sheet, never our figure', async () => {
    state.app = true
    state.sub = sub({ googlePlay: true, inAppProductId: 'clozest_grow' }, { changeBlocked: 'PLAN_CHANGE_IN_GOOGLE_PLAY', inAppProducts: { START: 'clozest_start', GROW: 'clozest_grow', PRO: 'clozest_pro' } })
    state.changeInPlay.mockResolvedValue({ choice: 'GOOGLE_PLAY', purchaseToken: 'tok2' })
    state.googlePlay.mockResolvedValue(sub({ googlePlay: true }, { plan: 'PRO', autoPayPlan: 'PRO', changeBlocked: 'PLAN_CHANGE_IN_GOOGLE_PLAY' }))
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    expect(screen.getByText('Google Play shows the new price, and anything to pay today, before you confirm.')).toBeInTheDocument()
    expect(screen.queryByText(/₹433/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Change to Clozest Pro' }))
    await waitFor(() => expect(state.changeInPlay).toHaveBeenCalledWith('clozest_pro', 'shop1', ['clozest_start', 'clozest_grow'], true))
    expect(state.googlePlay).toHaveBeenCalledWith('tok2')
  })
})

describe('how a change waiting for Razorpay’s word ended', () => {
  const made = { kind: 'UPGRADE' as const, plan: 'PRO' as const, amount: 433, price: 1999, from: NEXT, current: 'GROW' as const, card: false, approveBy: BY }
  it('through, too late, or not at all', () => {
    expect(settled(made, sub({}, { plan: 'PRO', autoPayPlan: 'PRO' }))).toBe("Done: you're on Clozest Pro from today. ₹433 paid now; the next ₹1,999 on 29 Dec 2026. Your old AutoPay is stopped.")
    expect(settled(made, sub({}, { plan: 'PRO', autoPayPlan: 'GROW', changesFrom: '2026-12-30T04:30:00Z' }), Date.parse('2026-12-28T04:00:00Z'))).toBe(
      "Your AutoPay approval came after 9:00\u00a0AM on 28 Dec 2026, too close to the next payment, so we cancelled it: it won't take any payment, and the ₹5 check comes back to you automatically. Clozest Pro stays until 29 Dec 2026; you can upgrade again from 30 Dec 2026.",
    )
    expect(settled(made, sub())).toBe("Nothing changed: you're still on Clozest Grow, and your AutoPay is as before.")
    expect(settled(made, sub({}, { change: waiting({ status: 'APPROVED' }) })) ).toBeNull()
  })
})

describe('the review round (Neha, Ananya)', () => {
  it('a card AutoPay says so before the first tap: the downgrade has the card line, no UPI approval', () => {
    state.sub = sub({}, { autoPayCard: true })
    show('/subscription/plan')
    choose('Clozest Start ₹499 a month')
    expect(screen.getByText("Your card's AutoPay changes to the new price: there is no new AutoPay to approve.")).toBeInTheDocument()
    expect(screen.queryByText(/^Your UPI app asks you/)).toBeNull()
  })

  it('each refusal at the tap says why in words, and the subscription is read again', async () => {
    state.sub = sub()
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    const cases: Array<[string, Record<string, unknown>, string | RegExp]> = [
      ['PAYMENT_NOT_CONFIRMED', {}, "We couldn't confirm that payment. If money was taken, it shows here within a few minutes."],
      ['PLAN_UNCHANGED', {}, 'This is your plan already.'],
      ['PLAN_CHANGE_UNPAID', {}, 'Please pay this month first; then you can change your plan.'],
      ['PLAN_CHANGE_NEEDS_AUTOPAY', {}, 'Set up AutoPay with the plan you pick.'],
      ['PAYMENT_STARTING', {}, 'The payment screen is opening. Please wait a moment.'],
      ['TOO_MANY_REQUESTS', {}, "You've picked a plan many times in the last hour. Please try again a little later."],
      ['SUBSCRIPTIONS_OFF', {}, "Payments aren't set up yet. Please try again later."],
      ['PLAN_NOT_OFFERED', {}, "This plan isn't available yet."],
      ['PLAN_CHANGE_TOO_CLOSE', { chargeOn: NEXT, changesFrom: '2026-12-30T04:30:00Z' }, "Your next ₹999 is taken on 29 Dec 2026, so a plan change can't start now. You can change your plan after that payment, from 30 Dec 2026."],
    ]
    for (const [code, details, words] of cases) {
      state.change.mockRejectedValueOnce(new ApiError(409, { code, message: 'English words', details }))
      fireEvent.click(screen.getByRole('button', { name: 'Step 1 of 2: pay ₹433' }))
      expect(await screen.findByText(words)).toBeInTheDocument()
    }
    expect(state.payOrder).not.toHaveBeenCalled()
  })

  it('step 2 never opens an AutoPay for another price than shown', async () => {
    state.sub = sub({}, { plan: 'PRO', change: waiting({}) })
    state.change.mockResolvedValue(checkout({ step: 'APPROVE_AUTOPAY', amountRupees: 433, priceRupees: 2099, difference: null, autoPay: { keyId: 'k', subscriptionId: 'sub_new' } }))
    show('/subscription/plan')
    fireEvent.click(screen.getByRole('button', { name: 'Step 2 of 2: set up AutoPay: ₹1,999 a month' }))
    expect(await screen.findByRole('button', { name: 'Step 2 of 2: set up AutoPay: ₹2,099 a month' })).toBeInTheDocument()
    expect(state.pay).not.toHaveBeenCalled()
  })

  it('a downgrade whose answer asks for a payment (the plan changed meanwhile) opens nothing', async () => {
    state.sub = sub()
    state.change.mockResolvedValue(checkout({ plan: 'START', kind: 'DOWNGRADE', step: 'PAY_DIFFERENCE', amountRupees: 10, priceRupees: 499 }))
    show('/subscription/plan')
    choose('Clozest Start ₹499 a month')
    fireEvent.click(screen.getByRole('button', { name: 'Change from 29 Dec 2026' }))
    await waitFor(() => expect(state.change).toHaveBeenCalled())
    expect(state.payOrder).not.toHaveBeenCalled()
    expect(state.pay).not.toHaveBeenCalled()
  })

  it('the difference’s payment closed: nothing changed yet, if he paid it shows here', async () => {
    state.sub = sub()
    state.change.mockResolvedValue(checkout())
    state.payOrder.mockRejectedValue(new CheckoutStopped('CLOSED', 'Closed'))
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    fireEvent.click(screen.getByRole('button', { name: 'Step 1 of 2: pay ₹433' }))
    expect(await screen.findByText('If you paid, it shows here in a minute.')).toBeInTheDocument()
    // Between the plans and the summary
    const note = screen.getByText('If you paid, it shows here in a minute.')
    const summary = screen.getByText('Upgrade to Clozest Pro today')
    expect(note.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('the difference paid, its answer lost: Subscription checks with the same answer, never a second payment', async () => {
    state.sub = sub()
    state.change.mockResolvedValue(checkout())
    state.payOrder.mockResolvedValue({ razorpay_payment_id: 'pay_1', razorpay_order_id: 'order_1', razorpay_signature: 'sig' })
    state.difference.mockRejectedValueOnce(ApiError.network())
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    fireEvent.click(screen.getByRole('button', { name: 'Step 1 of 2: pay ₹433' }))
    expect(await screen.findByText("You approved the payment. We're checking it with Razorpay: please don't pay again.")).toBeInTheDocument()
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/subscription$/)
    state.difference.mockImplementation(async () => (state.sub = sub({}, { plan: 'PRO', change: waiting({}) })))
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }))
    await waitFor(() => expect(state.difference).toHaveBeenCalledTimes(2))
    expect(state.difference.mock.calls[0][0]).toEqual(state.difference.mock.calls[1][0])
    expect(state.payOrder).toHaveBeenCalledTimes(1)
  })

  it('Google Play charged but our confirm failed: Subscription checks that same purchase, never "change on the website"', async () => {
    state.app = true
    state.sub = sub({ googlePlay: true, inAppProductId: 'clozest_grow' }, { changeBlocked: 'PLAN_CHANGE_IN_GOOGLE_PLAY', inAppProducts: { START: 'clozest_start', GROW: 'clozest_grow', PRO: 'clozest_pro' } })
    state.changeInPlay.mockResolvedValue({ choice: 'GOOGLE_PLAY', purchaseToken: 'tok2' })
    state.googlePlay.mockRejectedValueOnce(ApiError.network())
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    fireEvent.click(screen.getByRole('button', { name: 'Change to Clozest Pro' }))
    expect(await screen.findByRole('button', { name: 'Check again' })).toBeInTheDocument()
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/subscription$/)
    expect(screen.queryByText(/open the Clozest Partner app on your phone/)).toBeNull()
    state.googlePlay.mockResolvedValue(sub({ googlePlay: true }, { plan: 'PRO', autoPayPlan: 'PRO' }))
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }))
    await waitFor(() => expect(state.googlePlay).toHaveBeenLastCalledWith('tok2'))
  })

  it('the cutoff passed after step 1 (38p): what was paid and what happens now, also without AutoPay (38q)', () => {
    vi.setSystemTime(new Date('2026-12-28T08:00:00Z'))
    const dropped = { plan: 'PRO' as const, paidRupees: 433, paidAt: '2026-12-16T05:31:00Z', money: 'KEPT' as const, until: NEXT }
    state.sub = sub({}, { plan: 'PRO', scheduledPlan: 'GROW', scheduledFrom: NEXT, changeBlocked: 'PLAN_CHANGE_TOO_CLOSE', changesFrom: '2026-12-30T04:30:00Z', dropped })
    const { unmount } = show('/subscription/plan')
    expect(screen.getByText('₹433 paid: Clozest Pro until 29 Dec 2026, then Clozest Grow at ₹999 a month. You can upgrade again from 30 Dec 2026.')).toBeInTheDocument()
    expect(screen.queryByText(/^This is your plan/)).toBeNull()
    unmount()
    state.sub = sub({ state: 'PAID', razorpayStatus: null }, { plan: 'PRO', autoPayPlan: null, changeBlocked: 'PLAN_CHANGE_TOO_CLOSE', changesFrom: '2026-12-30T04:30:00Z', dropped })
    show()
    expect(screen.getByText('₹433 paid: Clozest Pro until 29 Dec 2026, when your paid month ends. Nothing more is taken.')).toBeInTheDocument()
  })

  it('a two-step upgrade in the hour before the cutoff: refused before the tap; a downgrade can still start', () => {
    state.sub = sub({}, { upgradeBlocked: 'PLAN_CHANGE_TOO_CLOSE' })
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    expect(screen.queryByRole('button', { name: /^Step 1/ })).toBeNull()
    expect(screen.getByText('Your next ₹999 is taken on 29 Dec 2026, so an upgrade can’t start now. You can upgrade after that payment, from 30 Dec 2026.'.replace('’', "'"))).toBeInTheDocument()
    choose('Clozest Start ₹499 a month')
    expect(screen.getByRole('button', { name: 'Change from 29 Dec 2026' })).toBeInTheDocument()
  })

  it('a difference paid after the change had ended (one replaced too): it is refunded in full, and says so', () => {
    const dropped = { plan: 'PRO' as const, paidRupees: 433, paidAt: '2026-12-16T05:31:00Z', money: 'REFUNDING' as const, until: NEXT }
    state.sub = sub({}, { dropped })
    const { unmount } = show()
    expect(screen.getByText('₹433 paid for Clozest Pro came after the change had ended, so all of it is being refunded. You stay on Clozest Grow.')).toBeInTheDocument()
    unmount()
    state.sub = sub({}, { dropped: { ...dropped, money: 'REFUNDED' }, changeBlocked: 'PLAN_CHANGE_TOO_CLOSE', changesFrom: '2026-12-30T04:30:00Z' })
    show('/subscription/plan')
    expect(screen.getByText('₹433 paid for Clozest Pro came after the change had ended, so all of it was refunded. You stay on Clozest Grow.')).toBeInTheDocument()
    expect(screen.getByText(/so a plan change can't start now/)).toBeInTheDocument()
  })

  it('in the Play Store app, paying with Razorpay there: Google Play’s token for the change goes with the pick', async () => {
    state.app = true
    state.sub = sub({}, { inAppProducts: { START: 'clozest_start', GROW: 'clozest_grow', PRO: 'clozest_pro' }, originalExternalTransactionId: 's-sub_1' })
    state.changeExternal.mockResolvedValue({ choice: 'RAZORPAY', externalTransactionToken: 'ext-change-1' })
    state.change.mockResolvedValue(checkout())
    state.payOrder.mockRejectedValue(new CheckoutStopped('CLOSED', 'closed'))
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    fireEvent.click(screen.getByRole('button', { name: /^Step 1/ }))
    await waitFor(() => expect(state.change).toHaveBeenCalledWith('PRO', 'ext-change-1'))
    expect(state.changeExternal).toHaveBeenCalledWith('clozest_pro', 'shop1', 's-sub_1')
  })

  it('Google Play’s sheet closed for the token: nothing is asked of the backend; an older app: the pick goes without one', async () => {
    state.app = true
    state.sub = sub({}, { inAppProducts: { PRO: 'clozest_pro' }, originalExternalTransactionId: 's-sub_1' })
    state.changeExternal.mockResolvedValue({ choice: 'CANCELLED' })
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    fireEvent.click(screen.getByRole('button', { name: /^Step 1/ }))
    expect(await screen.findByText(/Nothing changed/)).toBeInTheDocument()
    expect(state.change).not.toHaveBeenCalled()
    state.changeExternal.mockRejectedValue(Object.assign(new Error('not implemented'), { code: 'UNIMPLEMENTED' }))
    state.change.mockResolvedValue(checkout())
    state.payOrder.mockRejectedValue(new CheckoutStopped('CLOSED', 'closed'))
    fireEvent.click(screen.getByRole('button', { name: /^Step 1/ }))
    await waitFor(() => expect(state.change).toHaveBeenCalledWith('PRO'))
  })

  it('in the app, step 2 of a change waiting for that plan asks Google for no new token (the change keeps its own)', async () => {
    state.app = true
    state.sub = sub({}, { plan: 'PRO', change: waiting({}), inAppProducts: { PRO: 'clozest_pro' }, originalExternalTransactionId: 'd-pay_K1' })
    state.change.mockResolvedValue(checkout({ step: 'APPROVE_AUTOPAY', difference: null, autoPay: { keyId: 'k', subscriptionId: 'sub_new' } }))
    state.pay.mockRejectedValue(new CheckoutStopped('CLOSED', 'Closed'))
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Step 2 of 2: set up AutoPay: ₹1,999 a month' }))
    await waitFor(() => expect(state.change).toHaveBeenCalledWith('PRO'))
    expect(state.changeExternal).not.toHaveBeenCalled()
  })

  it('on the website, or without the id from the backend: no token is asked for', async () => {
    state.sub = sub({}, { inAppProducts: { PRO: 'clozest_pro' }, originalExternalTransactionId: 's-sub_1' })
    state.change.mockResolvedValue(checkout())
    state.payOrder.mockRejectedValue(new CheckoutStopped('CLOSED', 'closed'))
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    fireEvent.click(screen.getByRole('button', { name: /^Step 1/ }))
    await waitFor(() => expect(state.change).toHaveBeenCalledWith('PRO'))
    expect(state.changeExternal).not.toHaveBeenCalled()
  })

  it('the radios: the pills in each description; the trial row gone once paid past it; one live region always there', () => {
    state.sub = sub({}, { autoPayPlan: 'START', scheduledPlan: 'START', scheduledFrom: NEXT })
    const { unmount } = show('/subscription/plan')
    expect(screen.getByRole('radio', { name: 'Clozest Grow ₹999 a month' })).toHaveAccessibleDescription(/^Your plan /)
    expect(screen.getByRole('radio', { name: 'Clozest Start ₹499 a month' })).toHaveAccessibleDescription(/^From 29 Dec 2026 /)
    expect(document.querySelectorAll('[aria-live="polite"]').length).toBeGreaterThanOrEqual(1)
    unmount()
    state.sub = sub()
    show()
    expect(screen.queryByText('Free trial')).toBeNull()
    expect(screen.getByText('29 Dec 2026', { selector: 'dd' })).toHaveClass('font-medium')
  })
})

describe('Razorpay’s ₹5 check (Pooja’s H1): before the approve button wherever AutoPay starts on a later day, never for a card’s change in place or Pay now', () => {
  const FIVE = /Razorpay takes ₹5 to check (your AutoPay|it) and gives it back automatically/
  /** The ₹5 line comes before the button in the page's order (read first, and above it on screen). */
  const before = (line: HTMLElement, button: HTMLElement) => expect(line.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

  it('the trial, once a plan is picked', () => {
    state.sub = trialSub()
    show()
    choose('Clozest Pro ₹1,999 a month')
    before(screen.getByText('Approve once with your UPI PIN. Razorpay takes ₹5 to check your AutoPay and gives it back automatically. Your first ₹1,999 is on 29 Dec 2026, then every month.'), screen.getByRole('button', { name: 'Set up AutoPay: ₹1,999 a month' }))
  })

  it('setting up AutoPay early, before a paid month ends', () => {
    state.sub = sub({ state: 'PAID', razorpayStatus: null, canPay: true }, { autoPayPlan: null })
    show()
    before(screen.getByText(/^Approve once with your UPI PIN\. Razorpay takes ₹5 .* Your first ₹999 is on 29 Dec 2026/), screen.getByRole('button', { name: 'Set up AutoPay: ₹999 a month' }))
  })

  it('a UPI or netbanking upgrade’s step 2: on Subscription, and on Change plan (paid here or on another phone)', () => {
    state.sub = sub({}, { plan: 'PRO', change: waiting({}) })
    const page = show()
    before(screen.getByText(/^Approve once with your UPI PIN\. Razorpay takes ₹5 .* Your first ₹1,999 is on 29 Dec 2026/), screen.getByRole('button', { name: 'Step 2 of 2: set up AutoPay: ₹1,999 a month' }))
    page.unmount()
    show('/subscription/plan')
    before(screen.getByText(/^Approve once with your UPI PIN\. Razorpay takes ₹5 .* Your first ₹1,999 is on 29 Dec 2026/), screen.getByRole('button', { name: 'Step 2 of 2: set up AutoPay: ₹1,999 a month' }))
  })

  it('a UPI downgrade and a trial’s change of plan', () => {
    state.sub = sub()
    const page = show('/subscription/plan')
    choose('Clozest Start ₹499 a month')
    before(screen.getByText(FIVE), screen.getByRole('button', { name: 'Change from 29 Dec 2026' }))
    page.unmount()
    state.sub = sub({ trialEndsAt: NEXT, paidUntil: null })
    show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    before(screen.getByText(FIVE), screen.getByRole('button', { name: 'Change to Clozest Pro' }))
  })

  it('not for a card’s change in place (no new AutoPay), nor an upgrade’s step 1, nor Pay now', () => {
    state.sub = sub({}, { autoPayCard: true })
    const card = show('/subscription/plan')
    choose('Clozest Start ₹499 a month')
    expect(screen.getByText(/^Your card's AutoPay changes to the new price/)).toBeInTheDocument()
    expect(screen.queryByText(/₹5/)).toBeNull()
    choose('Clozest Pro ₹1,999 a month')
    expect(screen.queryByText(/₹5/)).toBeNull()
    card.unmount()
    state.sub = sub()
    const upi = show('/subscription/plan')
    choose('Clozest Pro ₹1,999 a month')
    expect(screen.getByRole('button', { name: 'Step 1 of 2: pay ₹433' })).toBeInTheDocument()
    expect(screen.queryByText(/₹5/)).toBeNull()
    upi.unmount()
    // After the trial, unpaid: the month is paid now, nothing to check
    state.sub = sub(
      { state: 'GRACE', paidUntil: null, trialEndsAt: '2026-12-13T04:30:00Z', accessUntil: '2026-12-13T04:30:00Z', hiddenFrom: '2026-12-16T18:30:00Z', razorpayStatus: null, canPay: true },
      { plan: 'START', autoPayPlan: null, changeBlocked: 'PLAN_CHANGE_UNPAID' },
    )
    vi.setSystemTime(new Date('2026-12-14T05:30:00Z'))
    show()
    choose('Clozest Pro ₹1,999 a month')
    expect(screen.getByRole('button', { name: 'Pay ₹1,999' })).toBeInTheDocument()
    expect(screen.queryByText(/₹5/)).toBeNull()
  })
})

describe('a plan change refused while Google Play retries the renewal (Arjun’s 409 PLAN_CHANGE_NEEDS_PAYMENT)', () => {
  it('says to pay this month another way first', () => {
    expect(refusalText(new ApiError(409, { code: 'PLAN_CHANGE_NEEDS_PAYMENT', message: 'Pay for this month another way first' }), sub())).toBe('Pay for this month another way first; then you can change your plan.')
    // Sneha M3: a checkout naming no plan (only an old app): the backend's 409 PLAN_NEEDED, in the app's words
    expect(refusalText(new ApiError(409, { code: 'PLAN_NEEDED', message: 'Update the app to pick your plan.' }), sub())).toBe('Update the app to pick your plan.')
  })
})
