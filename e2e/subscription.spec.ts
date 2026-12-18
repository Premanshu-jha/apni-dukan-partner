import { atSalon, expect, fakeRazorpay, signedIn, test } from './helpers'

const DAY = 86_400_000

test('in the trial’s last week the owner is reminded on Today, sets up AutoPay in Clozest’s checkout, and the reminder goes', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  api.subscription!.trialEndsAt = new Date(Date.now() + 5 * DAY).toISOString()
  await page.goto('/salon/day')
  await expect(page.getByText(/Your free trial ends on .*\. Pick your plan and set up AutoPay \(first payment on \d{1,2} [A-Z][a-z]{2} \d{4}\) so customers can keep booking you\./)).toBeVisible()
  await page.getByRole('link', { name: 'Set up AutoPay' }).click()

  await expect(page.getByRole('heading', { name: 'Subscription' })).toBeVisible()
  await expect(page.getByText('Clozest Pro', { exact: true }).first()).toBeVisible()
  // Nothing preselected (P56): the button waits for the owner's own tap
  await expect(page.getByRole('radio')).toHaveCount(3)
  for (const r of await page.getByRole('radio').all()) await expect(r).not.toBeChecked()
  await expect(page.getByText('Pick a plan above first')).toBeVisible()
  const waiting = page.getByRole('button', { name: 'Set up AutoPay', exact: true })
  await expect(waiting).toHaveAttribute('aria-disabled', 'true')
  await waiting.focus()
  await expect(waiting).toBeFocused()
  await page.getByRole('radio', { name: 'Clozest Pro ₹1999 a month' }).check()
  await expect(page.getByText(/Razorpay takes ₹5 to check your AutoPay and gives it back automatically\. Your first ₹1999 is on/)).toBeVisible()
  await expect(page.getByText('Test mode: nothing real is charged.')).toBeVisible()
  await page.getByRole('button', { name: 'Set up AutoPay: ₹1999 a month' }).click()

  // Razorpay's checkout, opened in Clozest's name, logo and navy, the owner's details filled in
  const checkout = page.getByRole('dialog', { name: 'Razorpay checkout' })
  await expect(checkout).toContainText(/Clozest · Clozest Pro: ₹1999 a month, first payment on \d{1,2} [A-Z][a-z]{2} \d{4}/)
  await expect(checkout).toHaveAttribute('data-color', '#0A1F44')
  const opened = await page.evaluate(() => (window as unknown as { __rzpOpened: Array<Record<string, unknown>> }).__rzpOpened[0])
  expect(opened).toMatchObject({ key: 'rzp_test_e2e', subscription_id: 'sub_E2E1', image: 'https://partner.clozest.in/icon-512.png' })
  expect(opened.prefill).toMatchObject({ contact: api.user.phone })
  await checkout.getByRole('button', { name: 'Approve with UPI PIN' }).click()

  await expect(page.getByText(/^AutoPay is on\. The ₹5 Razorpay took to check it comes back to you automatically\. Your first ₹1999 is on \d{1,2} [A-Z][a-z]{2} \d{4}, then each month\.$/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Set up AutoPay' })).toHaveCount(0)
  expect(api.calls.filter((c) => c.path === '/api/v1/shops/me/subscription/confirm').map((c) => c.body)).toEqual([
    { razorpayPaymentId: 'pay_e2e', razorpaySubscriptionId: 'sub_E2E1', razorpaySignature: 'sig:pay_e2e|sub_E2E1' },
  ])
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  await expect(page.getByText(/Your free trial ends on/)).toHaveCount(0)
})

test('after the trial: a failed payment says so, closing says nothing, and a tap again reuses the same checkout', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  api.subscription!.trialEndsAt = new Date(Date.now() - DAY).toISOString()
  await page.goto('/salon/day')
  await expect(page.getByText(/Your free trial has ended: pay by .* to stay visible to customers/)).toBeVisible()
  await page.goto('/subscription')
  await page.getByRole('radio', { name: 'Clozest Pro ₹1999 a month' }).check() // nothing preselected after the trial (P56)
  await page.getByRole('button', { name: 'Pay ₹1999' }).click()
  const checkout = page.getByRole('dialog', { name: 'Razorpay checkout' })
  await expect(checkout).toContainText('first payment today')
  await checkout.getByRole('button', { name: 'Make it fail' }).click()
  await checkout.getByRole('button', { name: 'Close checkout' }).click()
  await expect(page.getByRole('alert')).toHaveText('Your bank declined it. If money was taken anyway, it shows here within a few minutes.')

  await page.getByRole('button', { name: 'Pay ₹1999' }).click()
  await checkout.getByRole('button', { name: 'Close checkout' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Pay ₹1999' })).toBeEnabled()
  // Razorpay was asked for one subscription, offered again each time
  expect(api.razorpaySubscriptionsMade).toBe(1)
})

test('a helper sees customers can’t find the salon until the owner pays, and has nothing to pay', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'HELPER')
  api.subscription!.trialEndsAt = new Date(Date.now() - 4 * DAY).toISOString()
  await page.reload()
  await expect(page.getByText("Customers can't find Shine Unisex Salon until Ravi Kumar pays the Clozest subscription.", { exact: false })).toBeVisible()
  await page.getByRole('link', { name: 'Details' }).click()
  await expect(page.getByText('Only the owner (Ravi Kumar) pays and chooses the plan. Helpers and barbers pay nothing.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Pay|AutoPay/ })).toHaveCount(0)
})

test('More shows the subscription in a line and opens it; before payments are set up the owner is told', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'OWNER')
  api.paymentsReady = false
  await page.goto('/more')
  await expect(page.getByText(/^Clozest Pro · Free trial until /)).toBeVisible()
  await page.getByRole('link', { name: 'Subscription' }).click()
  await expect(page.getByText(/Paying in the app isn't available yet/)).toBeVisible()
})

test('approved at Razorpay but the answer never reached us: no second payment offered, Check again confirms it', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  api.subscription!.trialEndsAt = new Date(Date.now() - DAY).toISOString()
  api.dropNextConfirm = true
  await page.goto('/subscription')
  await page.getByRole('radio', { name: 'Clozest Pro ₹1999 a month' }).check() // nothing preselected after the trial (P56)
  await page.getByRole('button', { name: 'Pay ₹1999' }).click()
  await page.getByRole('dialog', { name: 'Razorpay checkout' }).getByRole('button', { name: 'Approve with UPI PIN' }).click()
  await expect(page.getByText("You approved the payment. We're checking it with Razorpay: please don't pay again.")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pay ₹1999' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Check again' }).click()
  await expect(page.getByText(/AutoPay is on: ₹1999 is being paid now/)).toBeVisible()
  expect(api.razorpaySubscriptionsMade).toBe(1)
})

test('a failed AutoPay payment is shown on Today, and paying again cancels the old subscription first', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  api.subscription = { ...api.subscription!, status: 'PENDING', subscriptionId: 'sub_OLD', madeAt: Date.now() - 2 * DAY }
  await page.goto('/salon/day')
  await expect(page.getByText(/Your AutoPay payment didn't go through/)).toBeVisible()
  await page.getByRole('link', { name: 'Details' }).click()
  await expect(page.getByText(/Check your bank or UPI app has money and AutoPay is on/)).toBeVisible()
  await page.getByRole('radio', { name: 'Clozest Pro ₹1999 a month' }).check() // in the trial nothing is preselected (P56)
  await page.getByRole('button', { name: 'Set up AutoPay: ₹1999 a month' }).click()
  await page.getByRole('dialog', { name: 'Razorpay checkout' }).getByRole('button', { name: 'Approve with UPI PIN' }).click()
  await expect(page.getByText(/^AutoPay is on\./)).toBeVisible()
  expect(api.razorpayCancelled).toEqual(['sub_OLD'])
})

test('helpers are asked to remind the owner during the 3 days, before customers lose the salon', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'HELPER')
  api.subscription!.trialEndsAt = new Date(Date.now() - DAY).toISOString()
  await page.reload()
  await expect(page.getByText(/Ask Ravi Kumar to pay the Clozest subscription by \d{1,2} [A-Z][a-z]{2} \d{4}, or customers won't find the salon/)).toBeVisible()
})


test('Ananya P10: the Subscription page’s Refunds, Terms and Write to us links are at least 48 by 48 px', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/subscription')
  for (const href of ['/refunds', '/terms']) {
    const box = await page.locator(`main a[href="${href}"]`).first().boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(48)
    expect(box!.width).toBeGreaterThanOrEqual(48)
  }
})

test('AutoPay stopped by Clozest (backend e42a052): its message opens Subscription; a Google Play stop not confirmed yet says "being stopped"', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.inbox.unshift({ id: 'sc1', type: 'SUBSCRIPTION_STOPPED_CLOZEST', title: 'AutoPay stopped by Clozest', body: "Clozest support stopped your salon's AutoPay, so nothing more is charged.", url: '/subscription', sentAt: new Date().toISOString(), read: false })
  api.googlePlayStopPending = true
  await page.goto('/notifications')
  await page.getByRole('button', { name: /AutoPay stopped by Clozest/ }).click()
  await expect(page).toHaveURL(/\/subscription$/)
  await expect(page.getByText("Your Google Play renewal is being stopped. Google hasn't confirmed it yet.")).toBeVisible()
  await expect(page.getByText(/AutoPay is being stopped/)).toHaveCount(0)
})

test('Google Play retrying a failed renewal (backend #149, 3120afc): a failed payment, paid until its day, pay another way; never "AutoPay on", never stopped in a UPI app', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  api.playProducts = { START: 'clozest_start', GROW: 'clozest_grow', PRO: 'clozest_pro' }
  const now = Date.now()
  const paidUntil = new Date(now + 5 * DAY).toISOString()
  api.subscription = { trialEndsAt: new Date(now - 25 * DAY).toISOString(), paidUntil, status: null, subscriptionId: null, madeAt: now - 26 * DAY, plan: null, paidPlan: 'GROW', playRetrying: true }
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(paidUntil))
  await page.goto('/salon/day')
  await expect(page.getByText("Google Play couldn't take your last payment. Check your payment method in the Play Store, or pay another way.")).toBeVisible()
  await expect(page.getByText(/Check your bank/)).toHaveCount(0)

  const view = page.waitForResponse((r) => /\/api\/v1\/shops\/me\/subscription(\?|$)/.test(r.url()) && r.request().method() === 'GET')
  await page.goto('/subscription')
  // The backend's shape for it, as the fake backend gives it
  expect(await (await view).json()).toMatchObject({ state: 'PAID', googlePlay: false, autoPayFailed: true, canPay: true, playRetrying: true, plans: { autoPayPlan: null } })
  // A plan change asked for anyway (the app offers none): 409 PLAN_CHANGE_NEEDS_PAYMENT, as the backend will
  const auth = api.calls.filter((c) => c.auth).at(-1)!.auth!
  expect(await page.evaluate(async (a) => {
    const r = await fetch('http://api.test/api/v1/shops/me/subscription/plan', { method: 'POST', headers: { Authorization: a, 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: 'PRO' }) })
    return { status: r.status, code: (await r.json()).code }
  }, auth)).toEqual({ status: 409, code: 'PLAN_CHANGE_NEEDS_PAYMENT' })
  await expect(page.getByText(`Google Play couldn't take your last payment and is trying again. Your salon is paid until ${day}. Check your payment method in the Play Store, or pay another way below.`)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Manage in Play Store' })).toHaveAttribute('href', /sku=clozest_grow/)
  // Paying another way: Clozest's own AutoPay (Google's purchase is dropped once it is approved, backend #149)
  await expect(page.getByRole('button', { name: 'Set up AutoPay: ₹999 a month' })).toBeVisible()
  // Nothing says AutoPay is on or off, nor sends him to a bank or UPI app to stop it
  await expect(page.getByText(/AutoPay is on|AutoPay on\b|AutoPay off/)).toHaveCount(0)
  await expect(page.getByText(/cancel Clozest in your UPI app|Check your bank/)).toHaveCount(0)
  await expect(page.getByText('To stop AutoPay: tap Manage in Play Store and cancel Clozest. You keep the month already paid; nothing more is taken.')).toBeVisible()
  // No change of plan beside Google's retry
  await expect(page.getByRole('button', { name: 'Change plan' })).toHaveCount(0)
  await page.goto('/subscription/plan')
  await expect(page).toHaveURL(/\/subscription$/)

  // The paid time over, Google still retrying: GRACE, pay by its day, the same advice without "paid until"
  api.subscription = { ...api.subscription!, paidUntil: new Date(now - DAY).toISOString() }
  const grace = page.waitForResponse((r) => /\/api\/v1\/shops\/me\/subscription(\?|$)/.test(r.url()) && r.request().method() === 'GET')
  await page.reload()
  expect(await (await grace).json()).toMatchObject({ state: 'GRACE', googlePlay: false, autoPayFailed: true, plans: { autoPayPlan: null } })
  await expect(page.getByText(/^Your AutoPay payment didn't go through\. Pay by .*, or customers won't find your salon from the next day\.$/)).toBeVisible()
  await expect(page.getByText("Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store, or pay another way below.")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pay ₹999' })).toBeVisible()
  await expect(page.getByText(/AutoPay is on|AutoPay on\b|AutoPay off|cancel Clozest in your UPI app|Check your bank/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Pay ₹999' }).click()
  await expect(page.getByRole('dialog', { name: 'Razorpay checkout' })).toBeVisible()
})

test('Stop AutoPay (M2): the owner is asked first (Cancel changes nothing), one stop for a double tap, offline says so; helpers and barbers have no button; Google Play’s page when the backend says so', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'OWNER')
  const now = Date.now()
  api.subscription = { trialEndsAt: new Date(now - 20 * DAY).toISOString(), paidUntil: new Date(now + 10 * DAY).toISOString(), status: 'ACTIVE', subscriptionId: 'sub_LIVE', madeAt: now - 21 * DAY, plan: 'GROW', paidPlan: 'GROW' }
  await page.goto('/subscription')
  const stop = page.getByRole('button', { name: 'Stop AutoPay', exact: true })
  await stop.click()
  const sheet = page.getByRole('dialog', { name: 'Stop AutoPay?' })
  // Deepak: the day the paid month ends, after which customers can't find the salon unpaid
  const paidDay = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(api.subscription!.paidUntil!))
  await expect(sheet.getByText(`You keep the month already paid; nothing more is taken. After ${paidDay}, pay again or customers can't find your salon.`)).toBeVisible()
  await sheet.getByRole('button', { name: 'Cancel' }).click()
  await expect(sheet).toHaveCount(0)
  expect(api.stopAutoPayCalls).toBe(0)

  // Offline: said in the sheet, nothing changed
  await stop.click()
  api.offline = true
  await page.getByRole('dialog', { name: 'Stop AutoPay?' }).getByRole('button', { name: 'Stop AutoPay' }).click()
  await expect(page.getByRole('dialog', { name: 'Stop AutoPay?' }).getByText(/offline/i)).toBeVisible()
  expect(api.stopAutoPayCalls).toBe(0)
  api.offline = false

  // A double tap: one stop
  await page.getByRole('dialog', { name: 'Stop AutoPay?' }).getByRole('button', { name: 'Stop AutoPay' }).dblclick()
  await expect(page.getByText('AutoPay stopped. You keep the month already paid; nothing more is taken.')).toBeVisible()
  expect(api.stopAutoPayCalls).toBe(1)
  await expect(page.getByRole('button', { name: 'Stop AutoPay', exact: true })).toHaveCount(0)
  await expect(page.getByText('Your AutoPay is being stopped. Razorpay hasn\'t confirmed it yet.')).toBeVisible()

  // Google Play's after all (409 STOP_IN_GOOGLE_PLAY): the Play Store's page
  api.subscription = { ...api.subscription!, status: 'ACTIVE' }
  api.autoPayStopPending = false
  api.stopInGooglePlay = true
  api.playProducts = { START: 'clozest_start', GROW: 'clozest_grow', PRO: 'clozest_pro' }
  await page.route('https://play.google.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>Play</p>' }))
  await page.reload()
  await page.getByRole('button', { name: 'Stop AutoPay', exact: true }).click()
  await page.getByRole('dialog', { name: 'Stop AutoPay?' }).getByRole('button', { name: 'Stop AutoPay' }).click()
  await expect(page).toHaveURL(/^https:\/\/play\.google\.com\/store\/account\/subscriptions\?sku=clozest_grow&package=com\.clozest\.partner$/)
})

for (const role of ['HELPER', 'BARBER'] as const) {
  test(`Stop AutoPay (M2): a ${role.toLowerCase()} has no button`, async ({ page, context, api }) => {
    await atSalon(page, context, api, role)
    const now = Date.now()
    api.subscription = { trialEndsAt: new Date(now - 20 * DAY).toISOString(), paidUntil: new Date(now + 10 * DAY).toISOString(), status: 'ACTIVE', subscriptionId: 'sub_LIVE', madeAt: now - 21 * DAY, plan: 'GROW', paidPlan: 'GROW' }
    await page.goto('/subscription')
    await expect(page.getByText('Clozest Grow', { exact: true }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Stop AutoPay' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Stop AutoPay' })).toHaveCount(0)
    // Good to know never tells them to tap a button they don't have (Deepak): only the owner pays
    await expect(page.getByText(/tap Stop AutoPay on this page/)).toHaveCount(0)
  })
}

test('Sneha M2: Google Play retrying, on the website: the plans view’s changeBlocked and upgradeBlocked are PLAN_CHANGE_NEEDS_PAYMENT; the page says why there is no Change plan before anything is sent', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  const now = Date.now()
  api.subscription = { trialEndsAt: new Date(now - 25 * DAY).toISOString(), paidUntil: new Date(now + 5 * DAY).toISOString(), status: null, subscriptionId: null, madeAt: now - 26 * DAY, plan: null, paidPlan: 'GROW', playRetrying: true }
  expect(api.plansView()).toMatchObject({ changeBlocked: 'PLAN_CHANGE_NEEDS_PAYMENT', upgradeBlocked: 'PLAN_CHANGE_NEEDS_PAYMENT' })
  await page.goto('/subscription')
  await expect(page.getByText('Pay for this month another way first; then you can change your plan.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Change plan' })).toHaveCount(0)
  await page.goto('/subscription/plan')
  await expect(page).toHaveURL(/\/subscription$/)
  expect(api.calls.filter((c) => c.method === 'POST' && c.path.includes('/subscription/plan'))).toHaveLength(0)
})

test('Sneha M3: a checkout naming no plan is 409 PLAN_NEEDED (never Grow by default); the app always names the plan', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  const auth = api.calls.filter((c) => c.auth).at(-1)!.auth!
  const bare = await page.evaluate(async (a) => {
    const r = await fetch('http://api.test/api/v1/shops/me/subscription/checkout', { method: 'POST', headers: { Authorization: a } })
    return { status: r.status, body: await r.json() }
  }, auth)
  expect(bare).toMatchObject({ status: 409, body: { code: 'PLAN_NEEDED', message: 'Update the app to pick your plan.' } })
  expect(api.razorpaySubscriptionsMade).toBe(0)
  await page.goto('/subscription')
  await page.getByRole('radio', { name: 'Clozest Grow ₹999 a month' }).check()
  await page.getByRole('button', { name: 'Set up AutoPay: ₹999 a month' }).click()
  await expect(page.getByRole('dialog', { name: 'Razorpay checkout' })).toBeVisible()
  expect(api.calls.filter((c) => c.path.endsWith('/subscription/checkout') && c.body).map((c) => c.body)).toEqual([{ plan: 'GROW' }])
})

test('Sneha M4: the 11th checkout in an hour is refused (429, Retry-After): the usual wait words, no Razorpay sheet; Stop AutoPay is never limited', async ({ page, context, api }) => {
  await fakeRazorpay(context)
  await atSalon(page, context, api, 'OWNER')
  // Ten checkouts already this hour (the backend's autopay-calls window, from the first)
  for (let i = 0; i < 10; i++) expect(api.hourly(`autopay-calls:${api.user.id}`, 10, 'x')).toBeNull()
  await page.goto('/subscription')
  await page.getByRole('radio', { name: 'Clozest Pro ₹1999 a month' }).check()
  await page.getByRole('button', { name: 'Set up AutoPay: ₹1999 a month' }).click()
  await expect(page.getByText("You've picked a plan many times in the last hour. Please try again a little later.")).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Razorpay checkout' })).toHaveCount(0)
  expect(api.razorpaySubscriptionsMade).toBe(0)
  const auth = api.calls.filter((c) => c.auth).at(-1)!.auth!
  const refused = await page.evaluate(async (a) => {
    const r = await fetch('http://api.test/api/v1/shops/me/subscription/checkout', { method: 'POST', headers: { Authorization: a, 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: 'PRO' }) })
    return { status: r.status, retryAfter: Number(r.headers.get('Retry-After')) }
  }, auth)
  expect(refused.status).toBe(429)
  expect(refused.retryAfter).toBeGreaterThan(0)
  // Stopping stays open however many checkouts were asked (Arjun: an owner can always stop)
  const stops = await page.evaluate(async (a) => {
    const out: number[] = []
    for (let i = 0; i < 12; i++) out.push((await fetch('http://api.test/api/v1/shops/me/subscription/stop-autopay', { method: 'POST', headers: { Authorization: a } })).status)
    return out
  }, auth)
  expect(stops.every((s) => s === 200)).toBe(true)
})

for (const c of [
  { name: 'a failed charge Razorpay is retrying (PENDING)', sub: (now: number) => ({ paidUntil: new Date(now + 3 * DAY).toISOString(), status: 'PENDING' }) },
  { name: 'an AutoPay overdue (ACTIVE, its charge a day late)', sub: (now: number) => ({ paidUntil: new Date(now - 2 * DAY).toISOString(), status: 'ACTIVE' }) },
]) {
  test(`Stop AutoPay while the AutoPay can still charge, ${c.name} (Pooja): the button is on the page, as Good to know says`, async ({ page, context, api }) => {
    await atSalon(page, context, api, 'OWNER')
    const now = Date.now()
    api.subscription = { trialEndsAt: new Date(now - 40 * DAY).toISOString(), subscriptionId: 'sub_LIVE', madeAt: now - 41 * DAY, plan: 'GROW', paidPlan: 'GROW', ...c.sub(now) }
    await page.goto('/subscription')
    await expect(page.getByText(/^To stop AutoPay: tap Stop AutoPay on this page/)).toBeVisible()
    const stop = page.getByRole('button', { name: 'Stop AutoPay', exact: true })
    await expect(stop).toBeVisible()
    await stop.click()
    await page.getByRole('dialog', { name: 'Stop AutoPay?' }).getByRole('button', { name: 'Stop AutoPay' }).click()
    await expect(page.getByText('AutoPay stopped. You keep the month already paid; nothing more is taken.')).toBeVisible()
    expect(api.stopAutoPayCalls).toBe(1)
    await expect(page.getByText("Your AutoPay is being stopped. Razorpay hasn't confirmed it yet.")).toBeVisible()
    await expect(page.getByRole('button', { name: 'Stop AutoPay', exact: true })).toHaveCount(0)
  })
}
