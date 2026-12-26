import { calendar } from './dashboardMock'
import { atSalon, expect, expectOrangePlacement, signedIn, test } from './helpers'
import type { Page } from '@playwright/test'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
const dm = (date: string) => `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`
/** The week's name as the app says it for 2 or more weeks back: "7–13 Dec", "30 Nov–6 Dec". */
const weekRange = (monday: string) => {
  const sunday = addDays(monday, 6)
  return monday.slice(5, 7) === sunday.slice(5, 7) ? `${Number(monday.slice(8, 10))}–${dm(sunday)}` : `${dm(monday)}–${dm(sunday)}`
}
const shiftMonth = (month: string, by: number) =>
  new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + by, 1)).toISOString().slice(0, 7)
const monthShort = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1]

/** The sample's this-week numbers (dashboardMock): earlier days done, today 5 + 4 booked, later days booked, Sunday off. */
function thisWeekNumbers() {
  const { weekday } = calendar()
  const doneBefore = [9, 6, 8, 7, 10, 12, 0]
  const bookedAfter = [3, 5, 9, 7, 4, 6, 0]
  let done = 5
  let booked = 4
  for (let i = 0; i < 7; i++) {
    if (i < weekday) done += doneBefore[i]
    if (i > weekday && i !== 6) booked += bookedAfter[i]
  }
  return { done, booked }
}

async function openDashboard(page: Page) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
}

const visits = (page: Page) => page.getByRole('region', { name: 'Visits' })

test('the owner finds the Dashboard second in the bar, with Visits, Busy hours and the graphs higher plans add', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  // A Start salon (the trial salon atSalon makes is on Pro: see "in the free trial…" below)
  api.dashboard.plan = 'START'
  const tabs = page.getByRole('navigation', { name: 'Main' }).getByRole('link')
  await expect(tabs).toHaveText(['Today', 'Dashboard', 'Bookings', 'Salon', 'You'])
  await openDashboard(page)
  await expect(page.getByText(/^Updated .* · India time$/)).toBeVisible()

  // Visits: one sentence for the week, one number per bar (today: done and still booked together)
  const { done, booked } = thisWeekNumbers()
  await expect(visits(page)).toContainText(`${done} visits so far this week, and ${booked} more booked`)
  await expect(visits(page)).toContainText('This week')
  await expect(visits(page).locator(`g[data-day="${calendar().today}"] text`).first()).toHaveText('9')
  await expect(visits(page).getByText('Bookings and walk-ins done in the app, Monday to Sunday. Tap a day to open it on Today.')).toBeVisible()

  // Busy hours: the emptiest time by the spec's rule, the busiest, and the one orange button
  const busy = page.getByRole('region', { name: 'Busy hours' })
  await expect(busy).toContainText('Tuesday afternoons are your emptiest time')
  await expect(busy).toContainText('Emptiest: Tue 1:00 PM–3:00 PM')
  await expect(busy).toContainText('Busiest: Sat 6:00 PM–8:00 PM')
  await expect(busy).toContainText('Visits starting in each hour, on the last 4 days of each weekday the salon was open.')
  await expect(busy.getByText('The day and hours are filled in. You check it before anything is sent.')).toBeVisible()
  await expectOrangePlacement(page)

  // Start: each graph Grow and Pro add is a preview where it would stand: its title, its shape blurred, a lock and the
  // plan; no figure in it at all (nothing to mistake for the salon's own), no button, no pop-up
  const previews = page.locator('[data-preview]')
  await expect(previews.getByRole('heading', { level: 2 })).toHaveText([
    'Your customers', 'Due in the next 7 days', 'Who comes back', 'Recorded income', 'Best services', 'Each staff member',
  ])
  for (const [i, plan] of ['Grow', 'Grow', 'Grow', 'Pro', 'Pro', 'Pro'].entries()) {
    const card = previews.nth(i)
    await expect(card).toHaveText(new RegExp(`Available on Clozest ${plan}$`))
    // The drawn shape holds no words or figures at all (the title may have a number, as "7 days")
    const art = card.locator('[aria-hidden="true"]').filter({ has: page.locator('svg') })
    await expect(art).toHaveText('')
    await expect(card.locator('svg text')).toHaveCount(0)
    await expect(art).toHaveCSS('filter', /blur/)
    await expect(card.getByRole('button')).toHaveCount(0)
    // The plan line is a plain link to the plans (no pop-up)
    await expect(card.getByRole('link')).toHaveText([`Available on Clozest ${plan}`])
    await expect(card.getByRole('link')).toHaveAttribute('href', '/subscription')
  }
  // Then one plain card with See plans, at the end
  const more = page.getByRole('region', { name: 'More graphs' })
  await expect(more.getByRole('link')).toHaveText(['See plans'])
  await more.getByRole('link', { name: 'See plans' }).click()
  await expect(page).toHaveURL(/\/subscription$/)
  await page.goBack()

  // Make an offer: New offer with the quiet time filled in (part-b.spec)
  await page.getByRole('button', { name: 'Make an offer' }).click()
  await expect(page).toHaveURL(/\/salon\/offers\/new$/)
})

test('earlier weeks by the arrows: the ends are aria-disabled but focusable, a closed day says so, a day opens on Today', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await openDashboard(page)
  const { thisWeek } = calendar()
  const prev = visits(page).getByRole('button', { name: 'Previous week' })
  const next = visits(page).getByRole('button', { name: 'Next week' })
  // › can't go past this week: it says so, stays focusable, and a tap does nothing
  await expect(next).toHaveAttribute('aria-disabled', 'true')
  await expect(next).not.toHaveAttribute('disabled')
  await next.focus()
  await expect(next).toBeFocused()
  const before = api.calls.filter((c) => c.path.startsWith('/api/v1/salon/dashboard?')).length
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/salon\/dashboard$/)
  expect(api.calls.filter((c) => c.path.startsWith('/api/v1/salon/dashboard?')).length).toBe(before)

  // Last week: its own sentence, no booked bars, legend or column; the name and sentence are one polite region
  await prev.click()
  await expect(page).toHaveURL(new RegExp(`week=${addDays(thisWeek, -7)}`))
  const live = visits(page).locator('[aria-live="polite"]')
  await expect(live).toContainText('Last week')
  await expect(live).toContainText('53 visits that week')
  await expect(next).not.toHaveAttribute('aria-disabled', 'true')
  await visits(page).getByText('See the numbers').click()
  await expect(visits(page).getByRole('columnheader')).toHaveText(['Day', 'Done'])

  // Two weeks back: named by its days; the closed Thursday is "Closed" and opens nothing
  await prev.click()
  const twoBack = addDays(thisWeek, -14)
  await expect(live).toContainText(weekRange(twoBack))
  // Only the dated closed day: Sunday is today's weekly off, but the weekly hours keep no history, so a past Sunday
  // shows its visits as they were (none: 0, with its link), never "Closed"
  await expect(visits(page).getByRole('row').filter({ hasText: 'Closed' })).toHaveCount(1)
  const sunday = visits(page).getByRole('row').filter({ hasText: `Sun ${dm(addDays(twoBack, 6))}` })
  await expect(sunday).toContainText('0')
  await expect(sunday.getByRole('link')).toHaveCount(1)
  const thursday = visits(page).getByRole('row').filter({ hasText: `Thu ${dm(addDays(twoBack, 3))}` })
  await expect(thursday).toContainText('Closed')
  await expect(thursday.getByRole('link')).toHaveCount(0)

  // A day opens on Today
  await visits(page).getByRole('row').nth(1).getByRole('link').click()
  await expect(page).toHaveURL(new RegExp(`/salon/day\\?date=${twoBack}$`))
  // Back: the same week
  await page.goBack()
  await expect(visits(page).locator('[aria-live="polite"]')).toContainText(weekRange(twoBack))

  // The furthest week back (12): ‹ stops
  await page.goto(`/salon/dashboard?week=${addDays(thisWeek, -84)}`)
  await expect(visits(page).getByRole('button', { name: 'Previous week' })).toHaveAttribute('aria-disabled', 'true')
})

test('Grow: your customers (each once), the 14-day line once, who is due, who comes back; More graphs names Pro only', async ({ page, context, api }) => {
  api.dashboard.plan = 'GROW'
  api.dashboard.default14 = true
  await atSalon(page, context, api)
  await openDashboard(page)
  const ring = page.getByRole('region', { name: 'Your customers' })
  await expect(ring).toContainText("63 customers haven't come lately")
  await expect(ring.getByRole('listitem')).toHaveText(['New21', "Haven't come lately63", 'Regulars, coming as usual54', 'Now and then48'])
  await ring.getByText('See the numbers').click()
  await expect(ring.getByRole('table')).toContainText('Each customer is counted once, in this order')
  // The 14-day line: once, on Your customers, with the way to fix it
  await expect(page.getByText('Counted with “come back after 14 days” for every service.')).toHaveCount(1)
  await expect(ring.getByRole('link', { name: 'Set real times in Services and prices' })).toHaveAttribute('href', '/setup/services')

  const due = page.getByRole('region', { name: 'Due in the next 7 days' })
  await expect(due).toContainText('9 customers are due for a visit in the next 7 days')
  await expect(due.getByRole('listitem')).toHaveCount(4)
  await expect(due.getByRole('listitem').nth(0)).toContainText('Srinivas Reddy')
  await expect(due.getByRole('listitem').nth(3)).toContainText('Customer')
  // Who is reminded is never shown (it would tell who turned the reminders off): only how many
  await expect(due.getByText("Gets Clozest's reminder")).toHaveCount(0)
  await expect(due).toContainText('Clozest reminds the customers who use the app.')
  await expect(due).not.toContainText('of them get')
  await expect(due.getByRole('link', { name: '5 more' })).toHaveAttribute('href', '/salon/customers?filter=DUE')

  const back = page.getByRole('region', { name: 'Who comes back' })
  await expect(back).toContainText('6 in 10 new customers came back for a second visit')
  const { thisMonth } = calendar()
  // Oldest month first
  await expect(back.getByRole('listitem').nth(0)).toContainText(`${monthShort(shiftMonth(thisMonth, -5))}14 of 22`)

  // Pro's graphs as previews; none of Grow's
  await expect(page.locator('[data-preview]').getByRole('heading', { level: 2 })).toHaveText(['Recorded income', 'Best services', 'Each staff member'])
  await expect(page.locator('[data-preview]').filter({ hasText: 'Clozest Grow' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'More graphs' }).getByRole('link', { name: 'See plans' })).toBeVisible()

  // See them: Customers, on Haven't come lately
  await ring.getByRole('button', { name: 'See them' }).click()
  await expect(page).toHaveURL(/\/salon\/customers\?filter=AWAY$/)
})

test('Due: the card and "N more" show the same people: Customers on the due people (no new screen), and Back comes to the Dashboard', async ({ page, context, api }) => {
  api.dashboard.plan = 'GROW'
  const iso = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
  const person = (id: string, name: string, days: number) => ({
    id, kind: 'ONLINE', name, phone: null, visits: 2, firstVisitAt: iso(60), lastVisitAt: iso(days), usual: ['Haircut'],
    regular: false, newCustomer: false, away: false,
  })
  const names = ['Srinivas Reddy', 'Raju', 'Mohammed Irfan', 'Lakshmi Devi', 'Venu', 'Gopal']
  api.customers = [...names.map((n, i) => person(`c${i + 1}`, n, 20 + i)), person('c9', 'Not due', 1)]
  api.dueCustomerIds = names.map((_, i) => `c${i + 1}`)
  await atSalon(page, context, api)
  await openDashboard(page)
  // The card: the first 4 of those 6, and "2 more"
  const card = page.getByRole('region', { name: 'Due in the next 7 days' })
  await expect(card).toContainText('6 customers are due for a visit in the next 7 days')
  await expect(card.getByRole('listitem')).toHaveText(names.slice(0, 4).map((n) => new RegExp(n)))
  await card.getByRole('link', { name: '2 more' }).click()
  await expect(page).toHaveURL(/\/salon\/customers\?filter=DUE$/)
  // The due chip is the one selected, with the card's title; the list holds only the due people, with their count
  // A plain label with the card's title says what this list is (not a button); no chip is pressed
  const chips = page.getByRole('group', { name: 'Show' })
  await expect(chips.locator('[data-due-label]')).toHaveText('Due in the next 7 days')
  await expect(chips.getByRole('button', { name: 'Due in the next 7 days' })).toHaveCount(0)
  await expect(chips.getByRole('button', { pressed: true })).toHaveCount(0)
  for (const n of names) await expect(page.getByText(n, { exact: true })).toBeVisible()
  await expect(page.getByText('Not due')).toHaveCount(0)
  await expect(page.getByText('6 customers shown')).toBeVisible()
  // Back from the due list: the Dashboard
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/salon\/dashboard$/)
  // Another chip leaves it (and the due chip goes)
  await page.getByRole('region', { name: 'Due in the next 7 days' }).getByRole('link', { name: '2 more' }).click()
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'All' }).click()
  await expect(page.getByText('Not due')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Show' }).locator('[data-due-label]')).toHaveCount(0)
})

test('taps, each with one plain result: a busy hour, a group of customers, a due person, an income month, a day (and back to the Dashboard)', async ({ page, context, api }) => {
  api.dashboard.plan = 'PRO'
  api.customers = [{
    id: 'due-1', kind: 'ONLINE', name: 'Srinivas Reddy', phone: null, visits: 3, firstVisitAt: new Date(Date.now() - 90 * 86_400_000).toISOString(),
    lastVisitAt: new Date(Date.now() - 20 * 86_400_000).toISOString(), usual: ['Haircut'], regular: true, newCustomer: false, away: false,
  }]
  await atSalon(page, context, api)
  await openDashboard(page)

  // Busy hours: a cell shows its hour and visits in one line under the strip; the hour labels say am/pm
  const busy = page.getByRole('region', { name: 'Busy hours' })
  await busy.locator('[data-cell="2-13"]').click()
  await expect(busy.getByText(/^Tue 1:00\sPM–2:00\sPM: \d+ visits? on the last 4 days the salon was open$/)).toBeVisible()
  await expect(busy.locator('svg text').filter({ hasText: /^\d+[ap]$/ }).first()).toBeAttached()

  // Your customers: a group opens Customers on its chip; Back comes back; "Now and then" has no chip and no link
  const ring = page.getByRole('region', { name: 'Your customers' })
  await expect(ring.getByRole('link', { name: /Now and then/ })).toHaveCount(0)
  await ring.getByRole('link', { name: /^New/ }).click()
  await expect(page).toHaveURL(/\/salon\/customers\?filter=NEW$/)
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/salon\/dashboard$/)
  // See them, the same way back
  await page.getByRole('region', { name: 'Your customers' }).getByRole('button', { name: 'See them' }).click()
  await expect(page).toHaveURL(/\/salon\/customers\?filter=AWAY$/)
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/salon\/dashboard$/)

  // Due: a person opens their page; Back comes back
  await page.getByRole('region', { name: 'Due in the next 7 days' }).getByRole('link', { name: /Srinivas Reddy/ }).click()
  await expect(page).toHaveURL(/\/salon\/customers\/due-1$/)
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/salon\/dashboard$/)

  // Recorded income: a month's bar sets the month below to it
  const { thisMonth } = calendar()
  const twoBack = shiftMonth(thisMonth, -2)
  await page.getByRole('region', { name: 'Recorded income' }).locator(`g[data-month="${twoBack}"] rect[fill="transparent"]`).click()
  await expect(page).toHaveURL(new RegExp(`month=${twoBack}`))
  const longMonths = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  await expect(page.locator('#month-bar')).toContainText(`${longMonths[Number(twoBack.slice(5, 7)) - 1]} ${twoBack.slice(0, 4)}`)

  // Visits: a day opens Today with "‹ Dashboard", which comes back to the same week and month
  await visits(page).getByRole('button', { name: 'Previous week' }).click()
  await expect(page).toHaveURL(/week=/)
  const here = new URL(page.url())
  await visits(page).getByText('See the numbers').click()
  await visits(page).getByRole('row').nth(1).getByRole('link').click()
  await expect(page).toHaveURL(/\/salon\/day\?date=/)
  await page.locator('main').getByRole('link', { name: /Dashboard/ }).first().click()
  await expect(page).toHaveURL(`${here.pathname}${here.search}`)
})

test('nobody due says so plainly', async ({ page, context, api }) => {
  api.dashboard.plan = 'GROW'
  api.dashboard.dueNone = true
  await atSalon(page, context, api)
  await openDashboard(page)
  const due = page.getByRole('region', { name: 'Due in the next 7 days' })
  await expect(due).toContainText('Nobody is due for a visit in the next 7 days')
  await expect(due.getByRole('listitem')).toHaveCount(0)
})

test('Pro: recorded income against this day last month, one month bar for services and barbers, no More graphs', async ({ page, context, api }) => {
  api.dashboard.plan = 'PRO'
  await atSalon(page, context, api)
  await openDashboard(page)
  await expect(page.getByRole('region', { name: 'Recorded income' })).toContainText('₹28,450 so far this month, ₹2,350 more than by this day last month')
  const services = page.getByRole('region', { name: 'Best services' })
  await expect(services).toContainText('Haircut brings in the most: ₹14,200 this month')
  await expect(services).toContainText('Other services · 14 times')
  const barbers = page.getByRole('region', { name: 'Each staff member' })
  await expect(barbers).toContainText('Ravi did the most this month: 58 visits')
  // Added on the 10th of this month
  await expect(barbers).toContainText(`Suresh · 31 visits · from 10 ${monthShort(calendar().thisMonth)}`)
  await expect(page.getByRole('region', { name: 'More graphs' })).toHaveCount(0)
  await expect(page.locator('[data-preview]')).toHaveCount(0)

  // One month bar for both cards: its live region carries the month and both sentences
  const nextMonth = page.getByRole('button', { name: 'Next month' })
  await expect(nextMonth).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('button', { name: 'Previous month' }).click()
  await expect(page).toHaveURL(new RegExp(`month=${shiftMonth(calendar().thisMonth, -1)}`))
  await expect(services).toContainText('Haircut brought in the most: ₹24,800 that month')
  await expect(barbers).toContainText('Ravi did the most that month: 101 visits')
  const monthLive = page.locator('[aria-live="polite"]').filter({ hasText: 'Last month' })
  await expect(monthLive).toContainText('Haircut brought in the most: ₹24,800 that month. Ravi did the most that month: 101 visits.')
  // Visits stayed on this week
  await expect(visits(page)).toContainText('This week')
})

test('a salon with nothing yet: the empty state with Share your salon, and no More graphs', async ({ page, context, api }) => {
  api.dashboard.empty = true
  await atSalon(page, context, api)
  await openDashboard(page)
  await expect(page.getByText('Your graphs start with your first visit')).toBeVisible()
  await expect(page.getByText('Every booking and walk-in done in the app shows here: visits each day, then your busy hours.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'More graphs' })).toHaveCount(0)
  await expect(page.locator('[data-preview]')).toHaveCount(0)
  await expectOrangePlacement(page)
  await page.getByRole('button', { name: 'Share your salon' }).click()
  await expect(page).toHaveURL(/\/salon\/share$/)
})

test('busy hours wait for 4 weeks and 100 visits, saying how many so far', async ({ page, context, api }) => {
  api.dashboard.busyWaiting = 42
  await atSalon(page, context, api)
  await openDashboard(page)
  await expect(page.getByText('Busy hours show after 4 weeks and 100 visits. 42 visits so far.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Run an offer' })).toHaveCount(0)
})

test('offline: nothing kept says so with Try again; kept graphs stay with their time; an arrow offline stays put', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' })).toBeVisible()
  api.offline = true
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByText("You're offline or the server can't be reached. Try again.")).toBeVisible()
  api.offline = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(visits(page)).toContainText('This week')

  // The server can't be reached for another week: the graphs on screen stay, with the time they were read
  const updated = (await page.getByText(/^Updated .* · India time$/).textContent()) ?? ''
  const time = updated.replace(/^Updated /, '').replace(/ · India time$/, '')
  api.offline = true
  await visits(page).getByRole('button', { name: 'Previous week' }).click()
  await expect(page.getByText(`You're offline. These are the graphs from ${time}.`)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Busy hours' })).toContainText('Tuesday afternoons are your emptiest time')
  api.offline = false

  // The phone itself offline: the arrow says so and asks nothing
  await page.goto('/salon/dashboard')
  await expect(visits(page)).toContainText('This week')
  const dashboardReads = () => api.calls.filter((c) => c.path.startsWith('/api/v1/salon/dashboard')).length
  const asked = dashboardReads()
  await context.setOffline(true)
  await visits(page).getByRole('button', { name: 'Previous week' }).click()
  await expect(visits(page).getByText("You're offline. Connect to the internet and tap Previous week again.")).toBeVisible()
  await expect(page).toHaveURL(/\/salon\/dashboard$/)
  expect(dashboardReads()).toBe(asked)
  await context.setOffline(false)
})

test('a walk-in added marks the Dashboard out of date: it is read again when it opens', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await openDashboard(page)
  // Counted once the first read is in (the heading is drawn while it loads)
  await expect(visits(page)).toContainText('This week')
  const reads = () => api.calls.filter((c) => c.path === '/api/v1/salon/dashboard').length
  const first = reads()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Today' }).click()
  await page.getByRole('button', { name: '+ Walk-in' }).click()
  await page.getByLabel(/Haircut/).check()
  await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
  await page.getByRole('button', { name: 'Start now with Ravi' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  await openDashboard(page)
  await expect(visits(page)).toContainText('This week')
  await expect.poll(reads).toBe(first + 1)
})

test('helpers and barbers have no Dashboard', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'HELPER')
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link')).toHaveText(['Today', 'Bookings', 'Salon', 'You'])
  // Not even by its address: the owner's screen (Home says who can open it)
  await page.goto('/salon/dashboard')
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toHaveCount(0)
  expect(api.calls.some((c) => c.path.startsWith('/api/v1/salon/dashboard'))).toBe(false)
})

test('an older backend without the Dashboard (404 on /status): no tab, and the bar exactly as before', async ({ page, context, api }) => {
  api.dashboardMissing = true
  await atSalon(page, context, api)
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav.getByRole('link')).toHaveText(['Today', 'Bookings', 'Salon', 'You'])
  // The switch off: the bar's columns as before the Dashboard (equal widths), not the five-tab layout
  await expect(nav).toHaveCSS('grid-template-columns', /^(\d+(\.\d+)?px ?){4}$/)
  const widths = await nav.getByRole('link').evaluateAll((links) => links.map((a) => Math.round(a.getBoundingClientRect().width)))
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1)
})

test('at 360 px with 130% text in Tamil, the five tabs fit, 4 px apart, and the Dashboard runs past no edge', async ({ page, context, api }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  api.dashboard.plan = 'PRO'
  await signedIn(context, api)
  await context.addInitScript(() => {
    localStorage.setItem('language', 'ta')
    // Android's font size at 130%: every text (and what is sized by it) 1.3 times
    document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
  })
  api.approvedSalon('OWNER')
  await page.goto('/salon/day')
  const nav = page.getByRole('navigation').last()
  const tabs = nav.getByRole('link')
  await expect(tabs).toHaveCount(5)
  await expect(tabs.nth(1)).toHaveText('நிலவரம்')
  const boxes = await tabs.evaluateAll((links) =>
    links.map((a) => {
      const r = a.getBoundingClientRect()
      const label = a.querySelector('span') as HTMLElement
      return { left: r.left, right: r.right, overflow: label.scrollWidth - label.clientWidth, own: a.scrollWidth - a.clientWidth }
    }),
  )
  expect(boxes[0].left).toBeGreaterThanOrEqual(3.5)
  expect(boxes[4].right).toBeLessThanOrEqual(360 - 3.5)
  for (let i = 0; i < boxes.length; i++) {
    expect(boxes[i].overflow, `tab ${i} label runs out of its column`).toBeLessThanOrEqual(1)
    expect(boxes[i].own, `tab ${i} runs out of its column`).toBeLessThanOrEqual(1)
    if (i > 0) expect(boxes[i].left - boxes[i - 1].right, `tabs ${i - 1} and ${i} touch`).toBeGreaterThanOrEqual(3.5)
  }
  await tabs.nth(1).click()
  await expect(page.getByRole('heading', { name: 'நிலவரம்', level: 1 })).toBeVisible()
  await expect(page.getByRole('region').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})

test('in the free trial (Pro, Ananya’s review): the Dashboard has every graph, no locked preview', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  // The trial salon: the plan in effect is Pro, and the Dashboard follows it (as the backend's SalonDashboard does)
  expect(api.plansView().plan).toBe('PRO')
  await openDashboard(page)
  await expect(page.getByText(/^Updated .* · India time$/)).toBeVisible()
  for (const name of ['Your customers', 'Recorded income', 'Best services', 'Each staff member']) {
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible()
  }
  await expect(page.locator('[data-preview]')).toHaveCount(0)
  await expect(page.getByText(/^Available on Clozest (Grow|Pro)$/)).toHaveCount(0)
})

test('how many saved the salon: never who, no number under 5, also before the first visit', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.dashboard.saved = 9
  await openDashboard(page)
  await expect(page.getByText('5 or more people saved your salon')).toBeVisible()
  await expect(page.getByText('Your salon stays at the top of their Home.')).toBeVisible()

  api.dashboard.saved = 4
  await page.reload()
  await expect(page.getByText('Fewer than 5 people saved your salon')).toBeVisible()
  await expect(page.getByText('Your salon stays at the top of their Home.')).toHaveCount(0)

  api.dashboard.empty = true
  api.dashboard.saved = 5
  await page.reload()
  await expect(page.getByText('Your graphs start with your first visit')).toBeVisible()
  await expect(page.getByText('5 or more people saved your salon')).toBeVisible()
})

test('a backend from before saving: the Dashboard says nothing about it', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.dashboard.saved = null
  await openDashboard(page)
  await expect(visits(page)).toBeVisible()
  await expect(page.getByText(/saved your salon/)).toHaveCount(0)
})
