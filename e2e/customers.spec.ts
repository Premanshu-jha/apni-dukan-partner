import { WA_WORDS } from './growPro/walkInsMock'
import { MockApi } from './mockApi'
import { atSalon, expect, test } from './helpers'

const DAY = 86_400_000
/** An instant `days` ago at 11:30 India time (06:00 UTC), as the backend sends it. */
function daysAgo(days: number): string {
  const d = new Date(Date.now() - days * DAY)
  d.setUTCHours(6, 0, 0, 0)
  return d.toISOString()
}

function customer(id: string, over: Record<string, unknown> = {}) {
  return {
    id,
    kind: 'ONLINE',
    name: `Customer ${id}`,
    phone: null,
    visits: 1,
    firstVisitAt: daysAgo(20),
    lastVisitAt: daysAgo(20),
    usual: ['Haircut'],
    regular: false,
    newCustomer: false,
    away: false,
    ...over,
  }
}

/** The design's sample salon: regulars, a new customer, a walk-in with a number, one who hasn't come lately. */
function sample(api: MockApi) {
  api.customers = [
    customer('c1', { name: 'Srinivas Reddy', visits: 7, firstVisitAt: daysAgo(180), lastVisitAt: daysAgo(2), usual: ['Haircut', 'Beard trim'], regular: true }),
    customer('c2', { name: 'Mohammed Irfan', visits: 4, firstVisitAt: daysAgo(90), lastVisitAt: daysAgo(5), usual: ['Clean shave'], regular: true }),
    customer('c3', { name: 'Venkata Satya Narayana Murthy Chowdary', visits: 1, firstVisitAt: daysAgo(7), lastVisitAt: daysAgo(7), usual: ['Haircut', 'Head massage'], newCustomer: true }),
    customer('c4', { name: 'Raju', kind: 'WALK_IN', phone: '9848012345', visits: 3, firstVisitAt: daysAgo(60), lastVisitAt: daysAgo(8), regular: true }),
    customer('c5', { name: null, visits: 2, firstVisitAt: daysAgo(70), lastVisitAt: daysAgo(44), usual: ['Haircut', 'Beard trim'], away: true }),
  ]
  api.unnamedWalkInVisits = 9
  api.customerVisits.c1 = [
    { id: 'v1', at: daysAgo(2), services: ['Haircut', 'Beard trim'], barber: 'Ravi' },
    { id: 'v2', at: daysAgo(24), services: ['Haircut'], barber: 'Imran' },
  ]
  api.customerVisits.c4 = [{ id: 'v9', at: daysAgo(8), services: ['Haircut'], barber: 'Ravi' }]
}

test('the owner finds Customers in the Salon tab, filters and searches, opens one and comes back to the same list', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  sample(api)
  await page.getByRole('link', { name: 'Salon', exact: true }).click()
  await expect(page.getByTestId('first-time-hint')).toContainText('Your salon on Clozest: what customers see, and who comes to you.')
  const rows = page.getByRole('main').getByRole('listitem')
  await expect(rows.nth(0)).toContainText('Share your salon')
  await expect(rows.nth(1)).toContainText('My own card')
  // Under its own heading, "Your customers", after what brings customers in
  const customers = page.getByRole('region', { name: 'Your customers' }).getByRole('listitem').first()
  await expect(customers).toContainText('CustomersWho visits your salon, and when they last came')
  await customers.getByRole('link').click()

  await expect(page.getByRole('heading', { level: 1, name: 'Customers' })).toBeVisible()
  await expect(page.getByText('5 customers', { exact: true })).toBeVisible()
  await expect(page.locator('p[aria-live="polite"]')).toHaveText('5 customers shown')
  const list = page.getByRole('region', { name: 'Customers' })
  const srini = list.getByRole('link', { name: /Srinivas Reddy/ })
  await expect(srini).toContainText('Regular')
  await expect(srini).toContainText('7 visits')
  await expect(srini).toContainText('Usually: Haircut, Beard trim')
  // One visit isn't a habit
  await expect(list.getByRole('link', { name: /Venkata/ })).toContainText('Last time: Haircut, Head massage')
  await expect(list.getByRole('link', { name: /Venkata/ })).toContainText('New')
  // A walk-in's number typed at the counter shows; an online customer's never does
  await expect(list.getByRole('link', { name: /Raju/ })).toContainText('98480 12345')
  await expect(list.getByRole('link', { name: /Raju/ })).toContainText('Walk-in')
  await expect(list).not.toContainText('92000')
  // A deleted account: "Customer"
  await expect(list.getByRole('link', { name: /^Customer Last visit/ })).toBeVisible()
  await expect(page.getByText('Walk-ins without a name: 9 visits')).toBeVisible()
  // No plan locks in this round
  await expect(page.getByText('Available on')).toHaveCount(0)

  // Chips
  await page.getByRole('button', { name: 'Regulars' }).click()
  await expect(page.getByText('3 customers', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Regulars' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: "Haven't come lately" }).click()
  await expect(page.getByText('1 customer', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'All' }).click()
  await expect(page.getByText('5 customers', { exact: true })).toBeVisible()

  // Search: one request after typing pauses, and the words stay through a customer and back
  const lists = () => api.calls.filter((c) => c.path.startsWith('/api/v1/salon/customers?') || c.path === '/api/v1/salon/customers').length
  const before = lists()
  await page.getByLabel('Search by name').pressSequentially('sriniv', { delay: 40 })
  await expect(page.getByLabel('Search by name')).toHaveValue('sriniv')
  // The list for the search, settled: exactly Srinivas
  await expect(list.getByRole('link')).toHaveCount(1)
  await expect(list.getByRole('link')).toContainText('Srinivas Reddy')
  await expect(page.getByText('1 customer', { exact: true })).toBeVisible()
  // Six letters, one request once typing paused (not one per letter)
  expect(lists() - before).toBe(1)
  expect(api.calls.at(-1)?.path).toContain('q=sriniv')
  await list.getByRole('link', { name: /Srinivas Reddy/ }).click()
  await expect(page.getByRole('heading', { name: 'Srinivas Reddy' })).toBeVisible()
  await expect(page.getByText('with Imran')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Visits' })).toBeVisible()
  await expect(page.getByText("Numbers of customers who book on Clozest aren't shown here yet.")).toBeVisible()
  await expect(page.getByRole('link', { name: /Call/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByLabel('Search by name')).toHaveValue('sriniv')
  await expect(page.getByText('1 customer', { exact: true })).toBeVisible()
  // A reload keeps the search too
  await page.reload()
  await expect(page.getByLabel('Search by name')).toHaveValue('sriniv')
  await expect(page.getByText('1 customer', { exact: true })).toBeVisible()

  // Nobody by that name: shown, and said to screen readers by the polite line that is always there
  await page.getByLabel('Search by name').fill('Zzz')
  await expect(page.getByRole('paragraph').filter({ hasText: 'No customer named “Zzz”' }).first()).toBeVisible()
  await expect(page.locator('p[aria-live="polite"]')).toHaveText('No customer named “Zzz”')
})

test('a walk-in with a number can be called from their page', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  sample(api)
  await page.goto('/salon/customers')
  await page.getByRole('link', { name: /Raju/ }).click()
  await expect(page.getByRole('heading', { name: 'Raju' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Call 98480 12345' })).toHaveAttribute('href', 'tel:+919848012345')
  await expect(page.getByText('No number for this customer.')).toHaveCount(0)
  await expect(page.getByText("Numbers of customers who book on Clozest aren't shown here yet.")).toHaveCount(0)
})

test('walk-ins without a name are one card, on All with nothing typed only; a walk-in without a number says so', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  sample(api)
  api.customers.push(customer('c6', { name: 'Venu', kind: 'WALK_IN', phone: null, lastVisitAt: daysAgo(50) }))
  api.customerVisits.c6 = [{ id: 'v6', at: daysAgo(50), services: ['Haircut'], barber: 'Ravi' }]
  await page.goto('/salon/customers')
  const card = page.getByText('Walk-ins without a name: 9 visits')
  await expect(card).toBeVisible()
  await page.getByRole('button', { name: 'Regulars' }).click()
  await expect(page.getByText('3 customers', { exact: true })).toBeVisible()
  await expect(card).toHaveCount(0)
  await page.getByRole('button', { name: 'All' }).click()
  await expect(card).toBeVisible()
  await page.getByLabel('Search by name').fill('raj')
  await expect(page.getByText('1 customer', { exact: true })).toBeVisible()
  await expect(card).toHaveCount(0)
  await page.goto('/salon/customers/c6')
  await expect(page.getByText('No number for this customer.')).toBeVisible()
})

test('every empty chip says why; a new salon is sent to Share instead', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/salon/customers')
  await expect(page.getByText('No customers yet').first()).toBeVisible()
  await expect(page.getByLabel('Search by name')).toHaveCount(0)
  await page.getByRole('link', { name: 'Share your salon' }).click()
  await expect(page).toHaveURL(/\/salon\/share/)

  api.customers = [customer('c1', { visits: 1 })]
  await page.goto('/salon/customers?filter=REGULAR')
  await expect(page.getByText('No regulars yet: customers with 3 or more visits show here.').first()).toBeVisible()
  await expect(page.locator('p[aria-live="polite"]')).toHaveText('No regulars yet: customers with 3 or more visits show here.')
  await page.getByRole('button', { name: 'New' }).click()
  await expect(page.getByText('No new customers in the last 30 days.').first()).toBeVisible()
  await page.getByRole('button', { name: "Haven't come lately" }).click()
  await expect(page.getByText('Everyone has come back as usual.').first()).toBeVisible()
})

test('more than one page at 360 px with long Telugu names: Show more, focus on the first new one, nothing lost or repeated', async ({ page, context, api }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await atSalon(page, context, api)
  // 31: two pages; two share the same last visit across the page end (the id breaks the tie)
  api.customers = Array.from({ length: 31 }, (_, i) =>
    customer(`c${String(i).padStart(2, '0')}`, {
      name: i % 2 ? `వెంకట సత్యనారాయణ మూర్తి చౌదరి ${i}` : `Customer ${i}`,
      lastVisitAt: i >= 29 ? daysAgo(40) : daysAgo(1 + i),
      usual: ['Haircut', 'Beard trim'],
      visits: 12,
      regular: true,
    }),
  )
  await page.goto('/salon/customers')
  await expect(page.getByText('31 customers', { exact: true })).toBeVisible()
  await expect(page.locator('[data-index]')).toHaveCount(30)
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(page.locator('[data-index]')).toHaveCount(31)
  await expect(page.locator('[data-index="30"] a')).toBeFocused()
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0)
  const ids = await page.locator('[data-index] a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
  expect(new Set(ids).size).toBe(31)
  // Nothing wider than the phone
  const wide = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(wide).toBeLessThanOrEqual(360)

  // Exactly one full page: no Show more
  api.customers = api.customers.slice(0, 30)
  await page.reload()
  await expect(page.locator('[data-index]')).toHaveCount(30)
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0)
})

test("a customer's visits come 30 at a time", async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.customers = [customer('c1', { name: 'Srinivas Reddy', visits: 31, regular: true })]
  api.customerVisits.c1 = Array.from({ length: 31 }, (_, i) => ({ id: `v${String(99 - i)}`, at: daysAgo(1 + i * 3), services: ['Haircut'], barber: i % 2 ? 'Imran' : 'Ravi' }))
  await page.goto('/salon/customers/c1')
  await expect(page.getByText('31 visits')).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(30)
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(31)
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0)
})

test('a server error and offline each say what to do; a gone customer says so', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  sample(api)
  api.customersDown = true
  await page.goto('/salon/customers')
  await expect(page.getByText('Something went wrong on our side.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Write to us' })).toBeVisible()
  // The search field stays, so what was typed isn't lost
  await expect(page.getByLabel('Search by name')).toBeVisible()
  api.customersDown = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('5 customers', { exact: true })).toBeVisible()

  // A customer's page offline: the network words and Try again
  api.offline = true
  await page.goto('/salon/customers/c1')
  await expect(page.getByText("You're offline or the server can't be reached. Try again.")).toBeVisible()
  api.offline = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'Srinivas Reddy' })).toBeVisible()

  // Every visit gone (an account deleted, a walk-in renamed)
  await page.goto('/salon/customers/nobody')
  await expect(page.getByText('No visits to show for this customer now.').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)
})

test('a busy server (503 SERVICE_BUSY with Retry-After) once: the app waits, tries again and shows the list, still signed in', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  sample(api)
  api.customersBusy = 1
  const lists = () => api.calls.filter((c) => c.path === '/api/v1/salon/customers').map((c) => c.at)
  await page.goto('/salon/customers')
  await expect(page.getByText('5 customers', { exact: true })).toBeVisible()
  const tries = lists()
  expect(tries).toHaveLength(2)
  // It waited as Retry-After said (2 s) before trying again
  expect(tries[1] - tries[0]).toBeGreaterThanOrEqual(1900)
  await expect(page.getByRole('heading', { level: 1, name: 'Customers' })).toBeVisible()
  // Still signed in (a 503 never ends the session)
  expect(await page.evaluate(() => localStorage.getItem('adp.session'))).not.toBeNull()
})

test('offline on the list: the network words and Try again; what was typed stays', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  sample(api)
  await page.getByRole('link', { name: 'Salon', exact: true }).click()
  // The phone drops the network, then the owner opens Customers and types a name
  api.offline = true
  await page.getByRole('link', { name: /^Customers/ }).click()
  await expect(page.getByText("You're offline or the server can't be reached. Try again.")).toBeVisible()
  await page.getByLabel('Search by name').fill('raj')
  await expect(page.getByLabel('Search by name')).toHaveValue('raj')
  api.offline = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('1 customer', { exact: true })).toBeVisible()
})

test('a failed Show more keeps the list and says so; tapping again works', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.customers = Array.from({ length: 31 }, (_, i) => customer(`c${String(i).padStart(2, '0')}`, { lastVisitAt: daysAgo(1 + i) }))
  await page.goto('/salon/customers')
  await expect(page.locator('[data-index]')).toHaveCount(30)
  api.customersDown = true
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.locator('[data-index]')).toHaveCount(30)
  api.customersDown = false
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(page.locator('[data-index]')).toHaveCount(31)
})

test('a helper sees Customers too; a barber has no way in', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'HELPER')
  sample(api)
  await page.getByRole('link', { name: 'Salon', exact: true }).click()
  // The helper's hint names Customers too
  await expect(page.getByTestId('first-time-hint')).toContainText('staff and customers')
  await page.getByRole('link', { name: /^Customers/ }).click()
  await expect(page.getByText('5 customers', { exact: true })).toBeVisible()
  await expect(page.getByText('Available on')).toHaveCount(0)
})

test('a barber is turned away from Customers', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'BARBER')
  sample(api)
  await page.goto('/salon/customers')
  await expect(page.getByRole('heading', { level: 1, name: 'Customers' })).toHaveCount(0)
  expect(api.calls.filter((c) => c.path.startsWith('/api/v1/salon/customers'))).toHaveLength(0)
})

test('Customers in Telugu: the words come from the Telugu texts', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  sample(api)
  await page.evaluate(() => localStorage.setItem('language', 'te'))
  await page.goto('/salon/customers')
  await expect(page.getByRole('heading', { name: 'కస్టమర్లు' })).toBeVisible()
  await expect(page.getByLabel('పేరుతో వెతకండి')).toBeVisible()
})

test('a walk-in keeps the number and the WhatsApp yes only when typed; a wrong number is caught before sending', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/salon/walk-in')
  await page.getByLabel('Haircut').check()
  await page.getByRole('button', { name: /Ravi/ }).click()
  await page.getByLabel("Customer's name (optional)").fill('Venu')
  const tick = page.getByRole('checkbox', { name: /Customer is 18 or older and OK with one WhatsApp thank-you from Clozest for this salon/ })
  await expect(tick).toHaveCount(0)
  // Pooja's M5: under the number, ask first and how long it is kept (read with the field)
  await expect(page.getByLabel("Customer's mobile number (optional)")).toHaveAccessibleDescription('Ask before you type it. Clozest keeps it for your salon until 12 months after their last visit (clozest.in/privacy#walk-in).')
  await page.getByLabel("Customer's mobile number (optional)").fill('12345')
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page.getByText('Enter a 10-digit Indian mobile number')).toBeVisible()
  expect(api.walkInRequests).toHaveLength(0)
  await expect(page.getByLabel("Customer's mobile number (optional)")).toBeFocused()

  await page.getByLabel("Customer's mobile number (optional)").fill('+91 98480 12345')
  await expect(page.getByText(/^Ask: "Can Clozest send you one WhatsApp thank-you/)).toBeVisible()
  await expect(tick).not.toBeChecked()
  // A changed number unticks it (the yes was for the number they gave)
  await tick.check()
  await page.getByLabel("Customer's mobile number (optional)").fill('+91 98480 12346')
  await expect(tick).not.toBeChecked()
  await page.getByLabel("Customer's mobile number (optional)").fill('+91 98480 12345')
  await tick.check()
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(api.walkInRequests.at(-1)).toMatchObject({ name: 'Venu', phone: '9848012345', whatsappOk: true, waWords: WA_WORDS })
})

test('a walk-in without a number sends neither field', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/salon/walk-in')
  await page.getByLabel('Haircut').check()
  await page.getByRole('button', { name: /Ravi/ }).click()
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  const sent = api.walkInRequests.at(-1)!
  expect('phone' in sent).toBe(false)
  expect('whatsappOk' in sent).toBe(false)
})
