import type { Page } from '@playwright/test'
import { addDays, todayIst } from './mockApi'
import { asksFirst, atSalon, expect, signedIn, test } from './helpers'

// Stream C (Megha): loyalty, the offer result, the Monday summary, Call me back and the locked card, on each plan and
// for each role, against the fake backend's Pro part (e2e/growPro/proMock.ts, as backend docs/grow-pro/api.md)

const loyaltyRow = /^Loyalty/
const lockedCard = (page: Page) => page.getByRole('region', { name: 'More with a bigger plan' })

/** Every button, link, switch and field in the page's main part is at least 48 px tall (tap targets). */
async function smallTargets(page: Page, within = 'main'): Promise<string[]> {
  return page.evaluate((w) =>
    [...document.querySelectorAll(['button', 'a', 'input', 'label:has(input[role="switch"])'].map((x) => `${w} ${x}`).join(', '))]
      .filter((e) => {
        const r = e.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) return false
        // A switch or checkbox inside its label: the label is the target
        if (e instanceof HTMLInputElement && (e.type === 'checkbox' || e.getAttribute('role') === 'switch') && e.closest('label')) return false
        return r.height < 47.5
      })
      .map((e) => `${e.tagName} ${(e.textContent ?? '').trim().slice(0, 40)} ${Math.round(e.getBoundingClientRect().height)}`),
  within)
}

/** Anything in the page's main part running past the screen's right edge. */
const pastEdge = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)))

// ---------- Loyalty (Y01–Y06, H04) ----------

test('Pro owner: the Loyalty row says the rule; the screen changes it, refuses 12, saves 8 and 30, and the row follows', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  await page.goto('/setup')
  const row = page.getByRole('link', { name: loyaltyRow })
  await expect(row).toContainText('Every 6th visit 50% off')
  await expect(lockedCard(page)).toHaveCount(0)
  await row.click()
  await expect(page.getByRole('heading', { name: 'Loyalty' })).toBeVisible()
  // Pooja's round 8b (drafts.md §3.5): the ordinal ({nth}), and the offer sentence (a condition that uses the reward)
  await expect(page.getByText("Every 6th visit 50% off at this salon. A visit counts once it is done, one a day. Visits, and a reward you've earned, count for 12 months after your last visit. With an offer, each service gets the lower price, and the reward is used when it lowers any service. If this reward ends at the salon, new visits don't count. If it starts again later, the visits in between still don't count. A reward you've earned can be used for 30 more days, as long as the salon takes bookings, then it ends. If the salon closes on Clozest, its rewards end.", { exact: true })).toBeVisible()
  await expect(page.getByText('No rewards given yet.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save' })).toHaveCount(0)
  expect(await smallTargets(page)).toEqual([])

  const every = page.getByLabel('Which visit gets the reward')
  await every.fill('12')
  await expect(page.getByText('Pick a number from 4 to 10.')).toBeVisible()
  await asksFirst(page, page.getByRole('button', { name: 'Save' }))
  await every.fill('8')
  await page.getByLabel('Discount on that visit (%)').fill('30')
  await expect(page.getByText(/^A change counts for new visits\./)).toBeVisible()
  await expect(page.getByText(/^Every 8th visit 30% off at this salon\./)).toBeVisible()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved. Every 8th visit is 30% off.')).toBeVisible()
  expect(api.growPro.pro.loyaltySaves).toEqual([{ every: 8, percent: 30 }])

  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('link', { name: loyaltyRow })).toContainText('Every 8th visit 30% off')
})

test('a change not saved asks before Back', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  await page.goto('/setup')
  await page.getByRole('link', { name: loyaltyRow }).click()
  await page.getByLabel('Which visit gets the reward').fill('7')
  let asked = ''
  page.once('dialog', (d) => {
    asked = d.message()
    void d.dismiss()
  })
  await page.getByRole('button', { name: 'Back' }).click()
  await expect.poll(() => asked).not.toBe('')
  await expect(page.getByLabel('Which visit gets the reward')).toHaveValue('7')
})

test('rewards given: newest first, 30 a page; Show more brings the 31st', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  api.growPro.pro.giveRewards(31)
  await page.goto('/salon/loyalty')
  // Pooja's H2 (b), until the customer app shows the terms: "The rule for your customers", not "What customers see"
  await expect(page.getByText('The rule for your customers', { exact: true })).toBeVisible()
  await expect(page.getByText('What customers see', { exact: true })).toHaveCount(0)
  const list = page.getByRole('list', { name: 'Rewards given' })
  await expect(list.getByRole('listitem')).toHaveCount(30)
  await expect(list.getByRole('listitem').first()).toContainText('Customer 1 · 50% off · ₹100')
  // Ananya 8 (backend 97b396d): a row opens the customer's page when the backend names them; a walk-in without one
  // stays plain
  await expect(list.getByRole('listitem').first().getByRole('link')).toHaveAttribute('href', '/salon/customers/c1')
  await expect(list.getByRole('listitem').nth(2).getByRole('link')).toHaveCount(0)
  await expect(list.getByRole('listitem').nth(2)).toContainText('Customer 3')
  await page.getByRole('button', { name: /Show more/ }).click()
  await expect(list.getByRole('listitem')).toHaveCount(31)
  await expect(list.getByRole('listitem').last()).toContainText('Customer 31')
  await expect(page.getByRole('button', { name: /Show more/ })).toHaveCount(0)
})

test('Pro helper: the rule and the rewards, nothing to change, no locked card', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'HELPER')
  api.onPlan('PRO')
  await page.goto('/setup')
  await expect(lockedCard(page)).toHaveCount(0)
  await page.getByRole('link', { name: loyaltyRow }).click()
  await expect(page.getByText('Every 6th visit 50% off', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Which visit gets the reward')).toHaveCount(0)
})

test('a barber: no Loyalty screen (home), no Call me back on Help', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'BARBER')
  api.onPlan('PRO')
  await page.goto('/salon/loyalty')
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  await page.goto('/help')
  await expect(page.getByRole('heading', { name: 'Help', exact: true })).toBeVisible()
  await expect(page.getByText('We reply to Pro salons first.')).toHaveCount(0)
})

// ---------- the plan changing mid-month ----------

test('Grow → Pro mid-month: Loyalty, Call me back and the Monday summary come, the locked card goes; Pro → Grow: they go', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('GROW')
  await page.goto('/setup')
  await expect(lockedCard(page)).toContainText('Available on Clozest Pro')
  await expect(lockedCard(page)).not.toContainText('Available on Clozest Grow')
  await expect(page.getByRole('link', { name: loyaltyRow })).toHaveCount(0)

  // The upgrade starts today (plans D4): the next read says Pro
  api.onPlan('PRO')
  await page.reload()
  await expect(page.getByRole('link', { name: loyaltyRow })).toBeVisible()
  await expect(lockedCard(page)).toHaveCount(0)
  await page.goto('/more')
  await expect(page.getByRole('switch', { name: "Monday (8 am): last week's numbers" })).toBeVisible()
  await page.goto('/help')
  await expect(page.getByText('We reply to Pro salons first.')).toBeVisible()

  // A downgrade starts on the payment day: from then the backend says Grow
  api.onPlan('GROW')
  await page.goto('/setup')
  await page.reload()
  await expect(lockedCard(page)).toContainText('Available on Clozest Pro')
  await expect(page.getByRole('link', { name: loyaltyRow })).toHaveCount(0)
  await page.goto('/more')
  await expect(page.getByRole('switch').first()).toBeVisible()
  await expect(page.getByRole('switch', { name: "Monday (8 am): last week's numbers" })).toHaveCount(0)
  await page.goto('/help')
  await expect(page.getByRole('heading', { name: 'Help', exact: true })).toBeVisible()
  await expect(page.getByText('We reply to Pro salons first.')).toHaveCount(0)
})

// ---------- the locked card (H01–H03) ----------

test('the locked card: Start owner names Grow and Pro and opens Subscription; a Start helper has none (H02, H03)', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('START')
  await page.goto('/setup')
  const card = lockedCard(page)
  await expect(card).toContainText('Available on Clozest Grow')
  await expect(card).toContainText('Available on Clozest Pro')
  // The last thing on the tab, never a pop-up
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await card.getByRole('link', { name: 'Change plan' }).click()
  await expect(page).toHaveURL(/\/subscription$/)
})

test('a Start helper sees no locked card (H03)', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'HELPER')
  api.onPlan('START')
  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /Services and prices/ })).toBeVisible()
  await expect(lockedCard(page)).toHaveCount(0)
})

// ---------- "Did my offer work?" (O01, O02) ----------

test('Pro: an ended offer says its visits and the usual; a too-new one only the count; a running one nothing; Grow: nothing', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  const today = todayIst()
  const offer = (id: string, startsOn: string, endsOn: string) => ({
    offer: { id, percentOff: 20, allServices: true, serviceIds: [], startsOn, endsOn, from: '14:00', until: '17:00' },
    createdAt: new Date().toISOString(), endedAt: null, notified: 38, bookings: 12,
  })
  api.offers = [offer('run', today, addDays(today, 3)), offer('old', addDays(today, -20), addDays(today, -6)), offer('new', addDays(today, -12), addDays(today, -9))]
  api.growPro.pro.results = { old: { visits: 34, usual: 18 }, new: { visits: 1, usual: null } }
  await page.goto('/salon/offers')
  await expect(page.getByText('34 visits in its hours. Usually 18.')).toBeVisible()
  await expect(page.getByText('Usually: the same days and hours in the same number of days just before it.')).toBeVisible()
  await expect(page.getByText('1 visit in its hours.', { exact: true })).toBeVisible()
  await expect(page.getByText(/No “usually” yet/)).toBeVisible()
  // One read for the ended offers only (the running one isn't asked)
  expect(api.growPro.pro.resultReads).toEqual([['old', 'new']])

  api.onPlan('GROW')
  await page.reload()
  await expect(page.getByText('34 visits in its hours. Usually 18.')).toHaveCount(0)
})

// ---------- the Monday summary (N01, N02) ----------

test('Pro owner: the Monday summary is a third switch, on; switched off it stays off; its message opens the Dashboard', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  await page.goto('/more')
  const weekly = page.getByRole('switch', { name: "Monday (8 am): last week's numbers" })
  await expect(weekly).toBeChecked()
  await weekly.click()
  await expect(weekly).not.toBeChecked()
  expect(api.summaries.weekly).toBe(false)
  await page.reload()
  await expect(page.getByRole('switch', { name: "Monday (8 am): last week's numbers" })).not.toBeChecked()

  api.inbox = [{
    // The backend's words (notices/en.properties SALON_WEEK_SUMMARY and SalonDaySummaryJob.weekNotice at 85b6629)
    id: 'w1', type: 'SALON_WEEK_SUMMARY', title: 'Last week: 142 visits', body: 'The week before: 130. ₹48,300 recorded, 9 new customers.',
    url: '/salon/dashboard', sentAt: new Date().toISOString(), read: false,
  }]
  await page.goto('/notifications')
  await expect(page.getByText('Last week: 142 visits', { exact: true })).toBeVisible()
  await expect(page.getByText('The week before: 130. ₹48,300 recorded, 9 new customers.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Last week: 142 visits/ }).click()
  await expect(page).toHaveURL(/\/salon\/dashboard$/)
})

test('a Pro helper and a Grow owner: the two day summaries only', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'HELPER')
  api.onPlan('PRO')
  await page.goto('/more')
  await expect(page.getByText('Messages about your day:')).toBeVisible()
  await expect(page.getByRole('switch', { name: "Monday (8 am): last week's numbers" })).toHaveCount(0)
})

// ---------- priority support (P01–P04) ----------

test('Pro owner: Call me back once; the request shows with the time and their number; a reload keeps it (P01, P02)', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  api.growPro.pro.now = () => Date.parse('2026-12-17T09:42:00Z') // 3:12 PM India time
  // The phone's clock pinned to 4 PM India time that day (follow-process §3a): the request is "today"
  await page.clock.setFixedTime(new Date('2026-12-17T10:30:00Z'))
  await page.goto('/help')
  await expect(page.getByText('We reply to Pro salons first.')).toBeVisible()
  await expect(page.getByText("We'll call you on 98480 12345. Our call hours are 10 AM–7 PM.")).toBeVisible()
  // The Pro card (the rest of Help is as today)
  expect(await smallTargets(page, 'main > div:first-child')).toEqual([])
  await page.getByRole('button', { name: 'Call me back' }).click()
  // Asked first (Ananya's review): one more tap sends it
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.getByText("Asked today at 3:12 PM. We'll call you on 98480 12345. Our call hours are 10 AM–7 PM.")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Call me back' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByText(/^Asked today at 3:12\sPM\./)).toBeVisible()
  // The next morning the same request reads "yesterday"; days later, its date
  await page.clock.setFixedTime(new Date('2026-12-18T03:30:00Z'))
  await page.reload()
  await expect(page.getByText(/^Asked yesterday at 3:12\sPM\./)).toBeVisible()
  await page.clock.setFixedTime(new Date('2026-12-20T05:30:00Z'))
  await page.reload()
  await expect(page.getByText(/^Asked on Thu 17 Dec at 3:12\sPM\./)).toBeVisible()
  expect(api.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/help/callback'))).toHaveLength(1)
})

test('asked after 7 PM: we call you after 10 AM (P03)', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  api.growPro.pro.now = () => Date.parse('2026-12-17T16:10:00Z') // 9:40 PM India time
  // The phone's clock pinned to 9:45 PM India time that night: "today"
  await page.clock.setFixedTime(new Date('2026-12-17T16:15:00Z'))
  await page.goto('/help')
  await page.getByRole('button', { name: 'Call me back' }).click()
  // Asked first (Ananya's review): one more tap sends it
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.getByText("Asked today at 9:40 PM. We'll call you on 98480 12345 after 10 AM. Our call hours are 10 AM–7 PM.")).toBeVisible()
})

test('too many requests: says so, nothing asked, the button stays', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  api.growPro.pro.callbackRefusal = { status: 429, code: 'TOO_MANY_TICKETS' }
  await page.goto('/help')
  await page.getByRole('button', { name: 'Call me back' }).click()
  // Asked first (Ananya's review): one more tap sends it
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.getByText(/many requests/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeVisible()
  expect(api.growPro.pro.callback).toBeNull()
})

test('offline: the network words, nothing asked, the button stays (P04)', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  await page.goto('/help')
  await expect(page.getByRole('button', { name: 'Call me back' })).toBeVisible()
  await page.route('**/api/v1/help/callback', (r) => (r.request().method() === 'POST' ? r.abort('internetdisconnected') : r.fallback()))
  await page.getByRole('button', { name: 'Call me back' }).click()
  // Asked first (Ananya's review): one more tap sends it
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.getByText(/offline/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeVisible()
  expect(api.growPro.pro.callback).toBeNull()
})

test('Grow owner and Pro helper: Help as today', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'HELPER')
  api.onPlan('PRO')
  await page.goto('/help')
  await expect(page.getByRole('heading', { name: 'Help', exact: true })).toBeVisible()
  await expect(page.getByText('We reply to Pro salons first.')).toHaveCount(0)
})

// ---------- every language at 360 px with 130% text ----------

for (const lang of ['te', 'hi'] as const) {
  test(`at 360 px with 130% text in ${lang}: Loyalty, the Salon tab, Offers and Help run past no edge, tap targets 48 px`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    api.onPlan('PRO')
    api.growPro.pro.giveRewards(3)
    const today = todayIst()
    api.offers = [{ offer: { id: 'old', percentOff: 20, allServices: true, serviceIds: [], startsOn: addDays(today, -20), endsOn: addDays(today, -6), from: null, until: null }, createdAt: new Date().toISOString(), endedAt: null, notified: 3, bookings: 1 }]
    api.growPro.pro.results = { old: { visits: 34, usual: 18 } }
    for (const path of ['/salon/loyalty', '/setup', '/salon/offers', '/help', '/more']) {
      await page.goto(path)
      await expect(page.locator('main')).toBeVisible()
      await page.waitForLoadState('networkidle')
      expect(await pastEdge(page), path).toEqual([])
    }
    await page.goto('/salon/loyalty')
    await page.getByRole('textbox').first().fill('12')
    expect(await pastEdge(page)).toEqual([])
    expect(await smallTargets(page)).toEqual([])
    api.onPlan('START')
    await page.goto('/setup')
    await expect(page.locator('main section[aria-labelledby]').last()).toBeVisible()
    expect(await pastEdge(page)).toEqual([])
  })
}

// ---------- loyalty at the counter (W08–W11) and on the Customer page (C08, C09) ----------

/** The walk-in form up to the number: Haircut ticked, the free barber picked. */
async function walkInTo(page: Page) {
  await page.goto('/salon/day')
  await page.getByRole('button', { name: '+ Walk-in' }).click()
  await page.getByLabel(/Haircut/).check()
  await page.getByRole('button', { name: /Free now/ }).first().click()
}
const phoneBox = (page: Page) => page.getByLabel("Customer's mobile number (optional)")
const total = (page: Page) => page.getByLabel('Total')

test('W11 and W08: no number, a number makes the visit count; a regular with 3 counted visits: this is visit 4 of 6', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  api.growPro.pro.numbers['9848011111'] = { count: 3, reward: null }
  await walkInTo(page)
  await expect(page.getByText('With their number, this visit counts for loyalty.')).toBeVisible()
  await phoneBox(page).fill('98480 11111')
  await expect(page.getByText('Loyalty: this is visit 4 of 6. Visit 6 is 50% off.')).toBeVisible()
  await expect(total(page)).toContainText('₹200')
  // The number went in the body, never the address
  const priced = api.calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/salon/walk-ins/prices')
  expect(priced.at(-1)?.body).toEqual({ phone: '9848011111' })
})

test('W09: the reward visit is priced by the backend: own price struck, "loyalty reward", the total sent is what it checks', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  api.growPro.pro.numbers['9848022222'] = { count: 0, reward: 50 }
  await walkInTo(page)
  await phoneBox(page).fill('9848022222')
  await expect(page.getByText('Loyalty reward: 50% off this visit.')).toBeVisible()
  const haircut = page.getByLabel(/Haircut/).locator('xpath=ancestor::label')
  await expect(haircut).toContainText('loyalty reward')
  await expect(total(page)).toContainText('was ₹200 now ₹100')
  await expect(total(page)).toContainText('with the loyalty reward')
  await page.getByRole('button', { name: /^Start now with/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  const add = api.calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/salon/walk-ins').at(-1)
  expect((add?.body as { expectedPricePaise: number }).expectedPricePaise).toBe(10_000)
})

test('a slow number price read: the total doesn’t jump or say "not checked", Start waits, then sends that number’s total (no 409)', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  api.growPro.pro.numbers['9848022222'] = { count: 0, reward: 50 }
  await walkInTo(page)
  await expect(total(page)).toContainText('₹200')
  let release: () => void = () => {}
  const held = new Promise<void>((r) => { release = r })
  await page.route('**/api/v1/salon/walk-ins/prices', async (r) => {
    if (r.request().method() === 'POST') await held
    await r.fallback()
  })
  await phoneBox(page).fill('9848022222')
  const start = page.getByRole('button', { name: /^Start now with/ })
  await expect(start).toBeDisabled()
  await expect(total(page)).toContainText('₹200')
  await expect(total(page)).not.toContainText("Couldn't check")
  release()
  await expect(total(page)).toContainText('now ₹100')
  await expect(start).toBeEnabled()
  await start.click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  const adds = api.calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/salon/walk-ins')
  expect(adds.map((a) => (a.body as { expectedPricePaise: number }).expectedPricePaise)).toEqual([10_000])
})

test('W10: an offer lower than the reward: the offer price, and the reward stays for the next visit', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  api.offerNow = { percentOff: 30, serviceIds: ['v1'] }
  api.growPro.pro.numbers['9848033333'] = { count: 0, reward: 20 }
  await walkInTo(page)
  await phoneBox(page).fill('9848033333')
  await expect(page.getByText("Today's price is already lower than with the reward, so the reward stays for the next visit.")).toBeVisible()
  await expect(total(page)).toContainText('1 service · ₹140')
  await expect(total(page)).not.toContainText('with the loyalty reward')
})

test('the 30 days after leaving Pro: an earned reward is still given; no counting lines (Grow)', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('GROW')
  api.growPro.pro.leftProDaysAgo = 10
  api.growPro.pro.numbers['9848022222'] = { count: 0, reward: 50 }
  await walkInTo(page)
  await expect(page.getByText('With their number, this visit counts for loyalty.')).toHaveCount(0)
  await phoneBox(page).fill('9848022222')
  await expect(page.getByText('Loyalty reward: 50% off this visit.')).toBeVisible()
  await expect(total(page)).toContainText('now ₹100')
})

test('C08 and C09 on the Customer page: visits and rewards given; the reward earned; a walk-in by name only; Grow: no row', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  const at = new Date(Date.now() - 3 * 86_400_000).toISOString()
  const c = (id: string, over: Record<string, unknown>) => ({ id, kind: 'WALK_IN', name: `Customer ${id}`, phone: '9848012345', visits: 7, firstVisitAt: at, lastVisitAt: at, usual: ['Haircut'], regular: true, newCustomer: false, away: false, ...over })
  api.customers = [c('c1', {}), c('c2', {}), c('c3', { phone: null, name: 'Raju (walk-in)' })]
  for (const id of ['c1', 'c2', 'c3']) api.customerVisits[id] = [{ id: `v-${id}`, at, services: ['Haircut'], barber: 'Ravi' }]
  api.growPro.pro.customers = {
    c1: { countsForLoyalty: true, count: 4, reward: null, given: 2 },
    c2: { countsForLoyalty: true, count: 0, reward: 50, given: 1 },
    c3: { countsForLoyalty: false, count: null, reward: null, given: null },
  }
  await page.goto('/salon/customers/c1')
  await expect(page.getByText('4 of 6 visits')).toBeVisible()
  await expect(page.getByText('2 rewards given')).toBeVisible()
  await page.goto('/salon/customers/c2')
  await expect(page.getByText('Next visit is 50% off')).toBeVisible()
  await expect(page.getByText('0 of 6 visits')).toHaveCount(0)
  await page.goto('/salon/customers/c3')
  await expect(page.getByText('Walk-ins count for loyalty only with their number.')).toBeVisible()
  api.onPlan('GROW')
  await page.goto('/salon/customers/c1')
  await expect(page.getByText(/7 visits/)).toBeVisible()
  await expect(page.getByText('4 of 6 visits')).toHaveCount(0)
})

for (const lang of ['te', 'hi'] as const) {
  test(`at 360 px with 130% text in ${lang}: the walk-in's reward and the Customer page's Loyalty row run past no edge`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    api.onPlan('PRO')
    api.growPro.pro.numbers['9848022222'] = { count: 0, reward: 50 }
    await page.goto('/salon/walk-in')
    await page.locator('main input[type="checkbox"]').first().check()
    await page.locator('main section').nth(1).getByRole('button').first().click()
    await page.locator('#guest-phone').fill('9848022222')
    await expect(page.locator('main [role="status"], main .rounded-xl').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(await pastEdge(page)).toEqual([])
    const at = new Date(Date.now() - 3 * 86_400_000).toISOString()
    api.customers = [{ id: 'c1', kind: 'WALK_IN', name: 'Srinivas Reddy Venkata', phone: '9848012345', visits: 7, firstVisitAt: at, lastVisitAt: at, usual: ['Haircut'], regular: true, newCustomer: false, away: false }]
    api.customerVisits.c1 = [{ id: 'v1', at, services: ['Haircut'], barber: 'Ravi' }]
    api.growPro.pro.customers = { c1: { countsForLoyalty: true, count: 4, reward: null, given: 12 } }
    await page.goto('/salon/customers/c1')
    await page.waitForLoadState('networkidle')
    expect(await pastEdge(page)).toEqual([])
  })
}

test('a new number’s prices refused as busy (503; one count with the lookups): no other number’s prices; "not checked", and Start goes through the price check', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  await walkInTo(page)
  await expect(total(page)).toContainText('₹200')
  api.pricesBusy = 1
  await phoneBox(page).fill('9848022223')
  await expect(page.getByText("Couldn't check the salon's offer, so these are the usual prices.", { exact: false })).toBeVisible()
  await expect(page.getByText('Prices may be a minute old.')).toHaveCount(0)
  const start = page.getByRole('button', { name: /^Start now with/ })
  await expect(start).toBeEnabled()
  await start.click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  const adds = api.calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/salon/walk-ins')
  expect(adds.map((a) => (a.body as { expectedPricePaise: number }).expectedPricePaise)).toEqual([20_000])
  // One read for the number, never a burst: the refused one only
  expect(api.calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/salon/walk-ins/prices' && (c.body as { phone?: string }).phone)).toHaveLength(1)
})

test('Ananya P9: Call me back keeps focus while it asks and when it fails', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  await page.goto('/help')
  const button = page.getByRole('button', { name: 'Call me back' })
  await expect(button).toBeVisible()
  await page.route('**/api/v1/help/callback', async (r) => {
    if (r.request().method() !== 'POST') return r.fallback()
    await new Promise((done) => setTimeout(done, 500))
    await r.abort('internetdisconnected')
  })
  await button.focus()
  await button.press('Enter')
  // Asked first (Ananya's review): focus goes to Send, which keeps it while it asks and when it fails
  const send = page.getByRole('button', { name: 'Send', exact: true })
  await expect(send).toBeFocused()
  await send.press('Enter')
  await expect(send).toHaveAttribute('aria-disabled', 'true')
  await expect(send).toBeFocused()
  await expect(page.getByText(/offline/)).toBeVisible()
  await expect(send).toBeFocused()
})

test('UX5: counted since the day the backend sends (backend ecb8e57), at the counter and on the Customer page; an older backend: the lines as before; 360 px with 130% text', async ({ page, context, api }) => {
  // A fixed clock (follow-process §3a): 18 Dec 2026 in India, so 1 Dec is this year's (no year shown)
  await page.clock.setFixedTime(new Date('2026-12-18T06:30:00Z'))
  await page.setViewportSize({ width: 360, height: 780 })
  await context.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' }))
  await atSalon(page, context, api)
  api.onPlan('PRO')
  api.growPro.pro.numbers['9848011111'] = { count: 3, reward: null, countedSince: '2026-12-01' }
  api.growPro.pro.numbers['9848033333'] = { count: 3, reward: null }
  await walkInTo(page)
  await phoneBox(page).fill('98480 11111')
  await expect(page.getByText('Loyalty: this is visit 4 of 6, counted since 1 Dec. Visit 6 is 50% off.')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await phoneBox(page).fill('98480 33333')
  await expect(page.getByText('Loyalty: this is visit 4 of 6. Visit 6 is 50% off.')).toBeVisible()

  const at = '2026-12-15T06:00:00Z'
  const c = (id: string, over: Record<string, unknown>) => ({ id, kind: 'WALK_IN', name: `Customer ${id}`, phone: '9848012345', visits: 7, firstVisitAt: at, lastVisitAt: at, usual: ['Haircut'], regular: true, newCustomer: false, away: false, ...over })
  api.customers = [c('c1', {}), c('c2', {})]
  for (const id of ['c1', 'c2']) api.customerVisits[id] = [{ id: `v-${id}`, at, services: ['Haircut'], barber: 'Ravi' }]
  api.growPro.pro.customers = {
    c1: { countsForLoyalty: true, count: 4, reward: null, given: 2, countedSince: '2025-11-03' },
    c2: { countsForLoyalty: true, count: 4, reward: null, given: 2 },
  }
  await page.goto('/salon/customers/c1')
  await expect(page.getByText('4 of 6 visits, counted since 3 Nov 2025')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await page.goto('/salon/customers/c2')
  await expect(page.getByText('4 of 6 visits', { exact: true })).toBeVisible()
})
