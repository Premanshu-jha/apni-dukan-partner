import type { Page } from '@playwright/test'
import { asksFirst, atSalon, expect, fakeRazorpay, signedIn, test } from './helpers'
import { MockApi } from './mockApi'

const DAY = 86_400_000
const HOUR = 3_600_000
const IST = 5.5 * HOUR

/** 10:00 AM India time, {@code days} from today (the test's clock is 11:00 AM India time). */
function tenAm(days: number): string {
  const d = new Date(Date.now() + IST)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days, 10, 0) - IST).toISOString()
}
const day = (iso: string) => new Date(Date.parse(iso) + IST).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** AutoPay on Grow (UPI), a paid month whose next payment is {@code nextIn} days away. */
function onGrow(api: MockApi, nextIn = 13, over: Partial<NonNullable<MockApi['subscription']>> = {}) {
  api.subscription = {
    trialEndsAt: new Date(Date.now() - 40 * DAY).toISOString(), paidUntil: tenAm(nextIn), status: 'ACTIVE', subscriptionId: 'sub_LIVE',
    madeAt: Date.now() - 41 * DAY, plan: 'GROW', paidPlan: 'GROW', card: false, ...over,
  }
}

/** On Change plan: a plan opened, then "Choose Clozest …", which brings what it costs. */
async function choosePlan(page: Page, plan: RegExp) {
  await page.getByRole('radio', { name: plan }).check()
  await page.getByRole('button', { name: /^Choose Clozest/ }).click()
}

test('UPI upgrade Grow → Pro: the quote, step 1 pays the difference, step 2 the new AutoPay, Done once Razorpay confirms; Back never returns to Change plan', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  onGrow(api)
  const next = api.subscription!.paidUntil!
  const q = MockApi.planQuote(999, 1999, next)
  await page.goto('/more')
  await page.getByRole('link', { name: /Subscription/ }).click()
  await expect(page.getByText('Clozest Grow', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'More with a bigger plan' })).toContainText('Available on Clozest Pro')
  await page.getByRole('button', { name: 'Change plan' }).click()

  await expect(page.getByRole('heading', { name: 'Change plan' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Clozest Grow ₹999 a month' })).toBeChecked()
  await choosePlan(page, /^Clozest Pro /)
  await expect(page.getByText(`Pay ₹${q.amount} now: the difference for the ${q.left} days left until ${day(next)}.`)).toBeVisible()
  await expect(page.getByText(`That is ₹1,000 a month more, for ${q.left} of this month's ${q.cycle} days: ₹${q.exact}, rounded down.`)).toBeVisible()
  await page.getByRole('button', { name: `Step 1 of 2: pay ₹${q.amount}` }).click()

  // Step 1: our own one-off payment (an order), then its signed answer
  const sheet = page.getByRole('dialog', { name: 'Razorpay checkout' })
  await expect(sheet).toContainText(`Upgrade to Clozest Pro: ₹${q.amount} for the rest of this month`)
  await sheet.getByRole('button', { name: 'Pay' }).click()
  await expect(page.getByText(`₹${q.amount} paid: you're on Clozest Pro from today. One more step: approve the new AutoPay to stay on Clozest Pro from ${day(next)}.`)).toBeVisible()
  await expect(page.getByText(new RegExp(`^Approve by 9:00\\sAM on ${day(new Date(Date.parse(next) - 25 * HOUR).toISOString())}\\.$`))).toBeVisible()

  // Step 2: the new AutoPay, first payment on the old next payment date
  await page.getByRole('button', { name: 'Step 2 of 2: set up AutoPay: ₹1,999 a month' }).click()
  await expect(sheet).toContainText(`Clozest Pro: ₹1999 a month, first payment on ${day(next)}`)
  await sheet.getByRole('button', { name: 'Approve with UPI PIN' }).click()
  await expect(page.getByRole('heading', { name: 'Subscription' })).toBeVisible()
  await expect(page.getByText("Changing to Clozest Pro: we're checking your approval with Razorpay. Please don't approve again.")).toBeVisible()
  // The old AutoPay is cancelled only once the new one is confirmed
  expect(api.razorpayCancelled).toEqual([])
  api.razorpayConfirmsChange()
  await expect(page.getByText(`Done: you're on Clozest Pro from today. ₹${q.amount} paid now; the next ₹1,999 on ${day(next)}. Your old AutoPay is stopped.`)).toBeVisible({ timeout: 15_000 })
  expect(api.razorpayCancelled).toEqual(['sub_LIVE'])
  await expect(page.getByText('More with a bigger plan')).toHaveCount(0)

  // Only what the backend takes was sent
  const sent = (path: string) => api.calls.filter((c) => c.path === `/api/v1/shops/me/subscription${path}`).map((c) => c.body)
  expect(sent('/plan')).toEqual([{ plan: 'PRO' }, { plan: 'PRO' }])
  const id = api.planChange!.id
  expect(sent('/plan/difference')).toEqual([{ changeId: id, razorpayPaymentId: 'pay_e2e_order', razorpayOrderId: 'order_E2E1', razorpaySignature: 'sig:pay_e2e_order|order_E2E1' }])
  expect(sent('/plan/confirm')).toEqual([{ changeId: id, razorpayPaymentId: 'pay_e2e', razorpaySubscriptionId: 'sub_E2EP1', razorpaySignature: 'sig:pay_e2e|sub_E2EP1' }])

  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('heading', { name: 'Change plan' })).toHaveCount(0)
})

test('step 1 paid, then he left: Subscription offers step 2 with its deadline; another phone’s step 1 is never paid twice', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  onGrow(api)
  await page.goto('/subscription/plan')
  await choosePlan(page, /^Clozest Pro /)
  await page.getByRole('button', { name: /^Step 1 of 2: pay/ }).click()
  await page.getByRole('dialog', { name: 'Razorpay checkout' }).getByRole('button', { name: 'Pay' }).click()
  await expect(page.getByRole('button', { name: 'Step 2 of 2: set up AutoPay: ₹1,999 a month' })).toBeVisible()

  await page.goto('/salon/day')
  await page.goto('/subscription')
  await expect(page.getByText(/^₹\d+ paid\. One more step: approve the new AutoPay to stay on Clozest Pro from /)).toBeVisible()
  await expect(page.getByText(/^Approve by 9:00\sAM on /)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Change plan' })).toHaveCount(0)
  // Change plan from an old link: step 2 here, no second step 1
  await page.goto('/subscription/plan')
  await expect(page.getByText(/was paid for Clozest Pro at .* on another phone\. Finish step 2 to stay on Clozest Pro\./)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Step 1/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Step 2 of 2: set up AutoPay: ₹1,999 a month' }).click()
  await page.getByRole('dialog', { name: 'Razorpay checkout' }).getByRole('button', { name: 'Close checkout' }).click()
  await expect(page.getByText("Nothing changed: you're still on Clozest Pro, and your AutoPay is as before.")).toBeVisible()
  expect(api.planOrdersMade).toBe(1)
})

test('step 2 approved after its deadline: the backend cancels it, and the page says so', async ({ page, context, api }) => {
  await page.clock.install()
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  // The next payment 26.5 hours away: a two-step upgrade can still start; step 2's deadline is 1.5 hours away
  onGrow(api, 13, { paidUntil: new Date(Date.now() + 26.5 * HOUR).toISOString() })
  await page.goto('/subscription/plan')
  await choosePlan(page, /^Clozest Pro /)
  await page.getByRole('button', { name: /^Step 1 of 2: pay/ }).click()
  await page.getByRole('dialog', { name: 'Razorpay checkout' }).getByRole('button', { name: 'Pay' }).click()
  await page.getByRole('button', { name: /^Step 2 of 2/ }).click()
  await page.getByRole('dialog', { name: 'Razorpay checkout' }).getByRole('button', { name: 'Approve with UPI PIN' }).click()
  await expect(page.getByText(/^Changing to Clozest Pro/)).toBeVisible()
  // Razorpay's word comes two hours later, past the deadline: the backend cancels the new AutoPay
  const realNow = Date.now
  Date.now = () => realNow() + 2 * HOUR
  try {
    api.razorpayConfirmsChange()
    await page.clock.fastForward('02:00:00')
    await expect(page.getByText(/^Your AutoPay approval came after .*, too close to the next payment, so we cancelled it: it won't take any payment, and the ₹5 check comes back to you automatically\. Clozest Pro stays until /)).toBeVisible({ timeout: 15_000 })
  } finally {
    Date.now = realNow
  }
  expect(api.razorpayCancelled).toEqual(['sub_E2EP1'])
})

test('a card AutoPay upgrades in one step: the card words before the first tap, our payment, then Done; no UPI lines', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  onGrow(api, 13, { card: true })
  const q = MockApi.planQuote(999, 1999, api.subscription!.paidUntil!)
  await page.goto('/subscription/plan')
  await choosePlan(page, /^Clozest Start /)
  await expect(page.getByText("Your card's AutoPay changes to the new price: there is no new AutoPay to approve.")).toBeVisible()
  await choosePlan(page, /^Clozest Pro /)
  await expect(page.getByText(/^You pay the difference on the next screen, like any payment/)).toBeVisible()
  await expect(page.getByText(/^Two steps/)).toHaveCount(0)
  await page.getByRole('button', { name: `Upgrade: pay ₹${q.amount}` }).click()
  await page.getByRole('dialog', { name: 'Razorpay checkout' }).getByRole('button', { name: 'Pay' }).click()
  await expect(page.getByText(`Done: you're on Clozest Pro from today. ₹${q.amount} paid now; your card's AutoPay now takes ₹1,999 from ${day(api.subscription!.paidUntil!)}.`)).toBeVisible()
  expect(api.cardUpdates).toEqual(['PRO'])
  expect(api.razorpayCancelled).toEqual([])
})

test('the difference paid, its answer lost on the way: "checking", and Check again sends the same answer, then step 2', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  onGrow(api)
  await page.goto('/subscription/plan')
  await choosePlan(page, /^Clozest Pro /)
  api.loseAnswers = 1
  api.loseAnswersOf = /\/plan\/difference$/
  await page.getByRole('button', { name: /^Step 1 of 2: pay/ }).click()
  await page.getByRole('dialog', { name: 'Razorpay checkout' }).getByRole('button', { name: 'Pay' }).click()
  await expect(page.getByRole('heading', { name: 'Subscription' })).toBeVisible()
  await expect(page.getByText("You approved the payment. We're checking it with Razorpay: please don't pay again.")).toBeVisible()
  await page.getByRole('button', { name: 'Check again' }).click()
  await expect(page.getByText(/^₹\d+ paid\. One more step: approve the new AutoPay to stay on Clozest Pro from /)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Step 2 of 2: set up AutoPay: ₹1,999 a month' })).toBeVisible()
  const sent = api.calls.filter((c) => c.path.endsWith('/plan/difference'))
  expect(sent).toHaveLength(2)
  expect(sent[0].body).toEqual(sent[1].body)
  expect(api.planOrdersMade).toBe(1)
})

test('closing the difference’s payment: nothing changed yet, and if he paid it shows here', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  onGrow(api)
  await page.goto('/subscription/plan')
  await choosePlan(page, /^Clozest Pro /)
  await page.getByRole('button', { name: /^Step 1 of 2: pay/ }).click()
  await page.getByRole('dialog', { name: 'Razorpay checkout' }).getByRole('button', { name: 'Close checkout' }).click()
  await expect(page.getByText("Nothing changed: you're still on Clozest Grow, and your AutoPay is as before.")).toBeVisible()
  await expect(page.getByText('If you paid, it shows here in a minute.')).toBeVisible()
})

test('downgrade Grow → Start: nothing today, one approval, then the "From" row, the next ₹499, and the You line', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  onGrow(api)
  const next = day(api.subscription!.paidUntil!)
  await page.goto('/subscription/plan')
  await choosePlan(page, /^Clozest Start /)
  await expect(page.getByText(`From ${next}: ₹499 a month by AutoPay.`, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: `Change from ${next}` }).click()
  await page.getByRole('dialog', { name: 'Razorpay checkout' }).getByRole('button', { name: 'Approve with UPI PIN' }).click()
  await expect(page.getByText(/^Changing to Clozest Start/)).toBeVisible()
  api.razorpayConfirmsChange()
  await expect(page.getByText(`Done: Clozest Start from ${next}, ₹499 a month. Until then you keep Clozest Grow. Your old AutoPay is stopped.`)).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText(`From ${next}`, { exact: true })).toBeVisible()
  await expect(page.getByText('Clozest Start, ₹499 a month')).toBeVisible()
  await expect(page.getByText(`AutoPay is on: nothing to do. The next ₹499 is taken on ${next}.`)).toBeVisible()
  await page.goto('/more')
  await expect(page.getByText(`Clozest Grow until ${next}, then Clozest Start: ₹499 a month by AutoPay`)).toBeVisible()
})

test('within about 25 hours of the next charge: no change starts; it says from when', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'OWNER')
  onGrow(api, 1)
  await page.goto('/subscription/plan')
  await expect(page.getByText(/^Your next ₹999 is taken on .*, so a plan change can't start now\. You can change your plan after that payment, from /)).toBeVisible()
  await page.getByRole('radio', { name: /^Clozest Pro / }).check()
  await expect(page.getByRole('button', { name: /^Step|^Upgrade|^Change from/ })).toHaveCount(0)
})

test('offline at the tap, and a change approved on another phone: each says so, nothing changed, the pick stays', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  onGrow(api)
  await page.goto('/subscription/plan')
  await choosePlan(page, /^Clozest Pro /)
  api.offline = true
  await page.getByRole('button', { name: /^Step 1 of 2: pay/ }).click()
  await expect(page.getByText(/offline/)).toBeVisible()
  api.offline = false
  // Another phone approved a downgrade a moment ago, Razorpay hasn't confirmed it yet
  api.planChange = {
    id: '00000000-0000-4000-8000-000000000099', fromPlan: 'GROW', toPlan: 'START', status: 'APPROVED', amountPaise: 0, daysLeft: 13, cycleDays: 30,
    periodEnd: api.subscription!.paidUntil!, orderId: null, subscriptionId: 'sub_OTHER', startedAt: new Date(Date.now() - 60_000).toISOString(), createdAt: Date.now() - 120_000, card: false,
  }
  await page.getByRole('button', { name: /^Step 1 of 2: pay/ }).click()
  await expect(page.getByText(/^A change to Clozest Start was made at .* on another phone, and Razorpay is still confirming it\./)).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Clozest Pro ₹1,999 a month' })).toBeChecked()
})

test('approved, but the answer never reached us: "checking", and Check again sends the same answer (no second approval)', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  onGrow(api)
  await page.goto('/subscription/plan')
  await choosePlan(page, /^Clozest Start /)
  api.loseAnswers = 1
  api.loseAnswersOf = /\/plan\/confirm$/
  await page.getByRole('button', { name: /^Change from/ }).click()
  await page.getByRole('dialog', { name: 'Razorpay checkout' }).getByRole('button', { name: 'Approve with UPI PIN' }).click()
  await expect(page.getByText(/^Changing to Clozest Start: we're checking your approval/)).toBeVisible()
  await page.getByRole('button', { name: 'Check again' }).click()
  api.razorpayConfirmsChange()
  await expect(page.getByText(/^Done: Clozest Start from /)).toBeVisible({ timeout: 15_000 })
  const confirms = api.calls.filter((c) => c.path.endsWith('/plan/confirm'))
  expect(confirms).toHaveLength(2)
  expect(confirms[0].body).toEqual(confirms[1].body)
  expect(api.planOrdersMade).toBe(1)
})

test('in the trial the owner picks Start: the checkout is for Start, and the trial keeps Pro', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  await page.goto('/subscription')
  await expect(page.getByRole('radio', { name: 'Clozest Pro ₹1,999 a month' })).not.toBeChecked()
  await expect(page.getByText('Pick a plan above first')).toBeVisible()
  await asksFirst(page, page.getByRole('button', { name: 'Set up AutoPay', exact: true }))
  await page.getByRole('radio', { name: /^Clozest Start / }).check()
  await page.getByRole('button', { name: 'Set up AutoPay: ₹499 a month' }).click()
  await expect(page.getByRole('dialog', { name: 'Razorpay checkout' })).toContainText('Clozest Start: ₹499 a month, first payment on')
  await page.getByRole('dialog', { name: 'Razorpay checkout' }).getByRole('button', { name: 'Approve with UPI PIN' }).click()
  await expect(page.getByText(/^AutoPay is on\. The ₹5 Razorpay took to check it comes back to you automatically\. Your first ₹499 is on /)).toBeVisible()
  expect(api.calls.filter((c) => c.path.endsWith('/subscription/checkout')).map((c) => c.body)).toEqual([{ plan: 'START' }])
  // Pro until the trial ends, Start from then
  await expect(page.getByText('Clozest Pro · Free trial · AutoPay on')).toBeVisible()
  await expect(page.getByText('Then Clozest Start, ₹499 a month.')).toBeVisible()
})

test('loading, a failed read with Try again, and before approval the plans to read', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  api.slow.set('/shops/me/subscription', 1500)
  await page.goto('/subscription')
  await expect(page.getByRole('status').first()).toBeVisible()
  api.slow.delete('/shops/me/subscription')
  await expect(page.getByRole('radio', { name: 'Clozest Grow ₹999 a month' })).toBeVisible()

  let failing = true
  await page.route('**/shops/me/subscription', (route) => (failing ? route.fulfill({ status: 500, body: '{"code":"INTERNAL","message":"x"}' }) : route.fallback()))
  await page.goto('/subscription/plan')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible({ timeout: 20_000 })
  failing = false
  await page.getByRole('button', { name: 'Try again' }).click()
  // In the trial without AutoPay there is nothing to change: Subscription has the pick
  await expect(page.getByRole('heading', { name: 'Subscription' })).toBeVisible()
})

test('a helper sees the plan and one owner line; no radios, no Change plan, no locked card', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'HELPER')
  onGrow(api)
  await page.goto('/subscription')
  await expect(page.getByText(/^Only the owner \(.*\) pays and chooses the plan\./)).toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Change plan' })).toHaveCount(0)
  await expect(page.getByText('More with a bigger plan')).toHaveCount(0)
  await page.goto('/subscription/plan')
  await expect(page.getByRole('heading', { name: 'Subscription' })).toBeVisible()
})

for (const lang of ['en', 'te', 'hi'] as const) {
  test(`at 360 px with 130% text in ${lang}: Subscription (in the trial, after it, on Grow) and Change plan run past no edge`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await signedIn(context, api)
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    api.approvedSalon('OWNER')
    const past = () => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)))
    // In the trial and after it (nothing picked: the pick-first line and the waiting button; then a plan picked)
    for (const ended of [false, true]) {
      if (ended) api.subscription!.trialEndsAt = new Date(Date.now() - DAY).toISOString()
      await page.goto('/subscription')
      await expect(page.getByRole('radio')).toHaveCount(3)
      expect(await past()).toEqual([])
      // Tapped before a plan is picked: the plans are marked
      await page.locator('main button[aria-describedby]').last().click()
      await expect(page.locator('#pick-plan[data-asked]')).toBeVisible()
      expect(await past()).toEqual([])
      await page.getByRole('radio').last().check()
      await expect(page.locator('[data-asked]')).toHaveCount(0)
      expect(await past()).toEqual([])
    }
    onGrow(api)
    await page.goto('/subscription')
    await expect(page.getByRole('region').last()).toBeVisible()
    expect(await past()).toEqual([])
    await page.goto('/subscription/plan')
    await page.getByRole('radio').last().check()
    expect(await past()).toEqual([])
    await page.locator('#pick-plan button').click()
    await expect(page.locator('[aria-live="polite"]').last()).toBeVisible()
    expect(await past()).toEqual([])
  })
}

test('PlanRules.inEffect (backend 85b6629): Pro until the trial ends even when paid past it, then the month paid for', async ({ context, api }) => {
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  const now = Date.now()
  api.subscription = { ...api.subscription!, trialEndsAt: new Date(now + 5 * DAY).toISOString(), paidUntil: new Date(now + 35 * DAY).toISOString(), status: 'ACTIVE', subscriptionId: 'sub_T', madeAt: now - 10 * DAY, plan: 'GROW', paidPlan: 'GROW' }
  expect(api.planRules().inEffect).toBe('PRO')
  expect(api.plansView()).toMatchObject({ plan: 'PRO', autoPayPlan: 'GROW', scheduledPlan: 'GROW', whatsAppCap: 150 })
  api.subscription = { ...api.subscription!, trialEndsAt: new Date(now - DAY).toISOString() }
  expect(api.planRules().inEffect).toBe('GROW')
  expect(api.plansView()).toMatchObject({ plan: 'GROW', whatsAppCap: 150 })
})

test('no subscription yet: the plans view has every field the backend sends (SubscriptionService.view at 85b6629), nulls included', async ({ context, api }) => {
  await signedIn(context, api)
  api.subscription = null
  expect(api.plansView()).toEqual({
    plan: 'START', trialPlan: 'PRO', prices: api.planPrices, autoPayPlan: null, scheduledPlan: null, scheduledFrom: null, inAppProducts: {}, change: null,
    changeBlocked: 'PLAN_CHANGE_NEEDS_AUTOPAY', changesFrom: null, autoPayCard: null, dropped: null, upgradeBlocked: 'PLAN_CHANGE_NEEDS_AUTOPAY',
    upgradesUntil: null, originalExternalTransactionId: null, whatsAppCaps: { START: 0, GROW: 150, PRO: 300 }, trialWhatsAppCap: 150, whatsAppCap: 0,
  })
  // The same set of fields as a salon's with a subscription (only the values differ)
  const none = Object.keys(api.plansView()).sort()
  api.approvedSalon('OWNER')
  expect(Object.keys(api.plansView()).sort()).toEqual(none)
})

test('the website never gets the Play Store app’s id and sends no Google token with a change (P49)', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  onGrow(api)
  // An AutoPay opened in the Play Store app: only ?app=play reads its id
  api.playOriginalId = 's-sub_LIVE'
  // Today, still open, reads the subscription too; its answer would be taken for the plans screen's, and the browser throws it away with Today
  await page.goto('about:blank')
  const view = page.waitForResponse((r) => r.url().endsWith('/api/v1/shops/me/subscription') && r.request().method() === 'GET')
  await page.goto('/subscription/plan')
  expect(((await (await view).json()) as { plans: { originalExternalTransactionId: unknown } }).plans.originalExternalTransactionId).toBeNull()
  await choosePlan(page, /^Clozest Pro /)
  await page.getByRole('button', { name: /^Step 1/ }).click()
  await expect.poll(() => api.planTokens.length).toBe(1)
  const sent = api.calls.find((c) => c.method === 'POST' && c.path.startsWith('/api/v1/shops/me/subscription/plan'))!
  expect(sent.path).toBe('/api/v1/shops/me/subscription/plan')
  expect(sent.body).toEqual({ plan: 'PRO' })
  expect(api.planTokens).toEqual([null])
})
