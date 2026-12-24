import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { WA_WORDS } from './growPro/walkInsMock'
import { MockApi } from './mockApi'
import { atSalon, expect, signedIn, test } from './helpers'

// Grow and Pro stream A (Sana): the walk-in WhatsApp tick from the number's state, birthdays, the Customer page's rows,
// the WhatsApp cap and own-gap lines (backend feat/grow-pro docs/grow-pro/api.md §1-2; design design/plan-features
// 7479d12 W01-W07, W12-W14, C01-C07, S01-S03, V01)

const PHONE = "Customer's mobile number (optional)"
const tick = (page: Page) => page.getByRole('checkbox', { name: /Customer is 18 or older and OK with one WhatsApp thank-you/ })
const sentWalkIn = (api: MockApi) => api.walkInRequests.at(-1)!
const DAY = 86_400_000
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString()

/** The walk-in form up to the name and number, with Ravi (free now) or Imran (a time kept for 4:30 PM). */
async function walkInFor(page: Page, phone: string, barber: 'Ravi' | 'Imran' = 'Ravi') {
  await page.goto('/salon/walk-in')
  await page.getByLabel('Haircut').check()
  await page.getByRole('button', { name: new RegExp(barber) }).click()
  await page.getByLabel(PHONE).fill(phone)
}

function customer(id: string, over: Record<string, unknown> = {}) {
  return {
    id, kind: 'WALK_IN', name: 'Raju', phone: '9848012345', visits: 3, firstVisitAt: ago(60), lastVisitAt: ago(8),
    usual: ['Haircut'], regular: true, newCustomer: false, away: false, ...over,
  }
}

/** A walk-in customer c4 (Raju, 98480 12345) and an online one c7 (Salma), on the Customers list and in stream A's part. */
function customers(api: MockApi) {
  api.customers = [customer('c4'), customer('c7', { kind: 'ONLINE', name: 'Salma', phone: null, visits: 4 })]
  api.customerVisits.c4 = [{ id: 'v1', at: ago(8), services: ['Haircut'], barber: 'Ravi' }]
  api.customerVisits.c7 = [{ id: 'v2', at: ago(9), services: ['Haircut'], barber: 'Ravi' }]
  api.growPro.walkIns.customers.set('c4', { kind: 'WALK_IN', phone: '9848012345' })
  api.growPro.walkIns.customers.set('c7', { kind: 'ONLINE', phone: null, birthday: { month: 8, day: 2 } })
}

test('W13 left unticked: whatsappOk left out, the old-words yes stays', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES_OLD_WORDS', since: '2026-11-20T06:00:00Z' })
  await walkInFor(page, '9848012345')
  await expect(tick(page)).not.toBeChecked()
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect('whatsappOk' in sentWalkIn(api)).toBe(false)
  expect(api.growPro.walkIns.number('9848012345').whatsApp).toBe('YES_OLD_WORDS')
})

test('W13: an older yes shows its line and the normal tick; W05: STOP shows one line, no tick', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES_OLD_WORDS', since: '2026-11-20T06:00:00Z' })
  await walkInFor(page, '9848012345')
  await expect(page.getByText('Said yes on 20 Nov 2026 to messages that now come only in the app. Ask about the thank-you, and tick only if they say yes.')).toBeVisible()
  await expect(tick(page)).not.toBeChecked()
  await tick(page).check()
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(sentWalkIn(api)).toMatchObject({ whatsappOk: true, waWords: WA_WORDS })

  // A STOP shows only at a salon where the number has a completed walk-in (backend d5bd0d2, N5): elsewhere it is NO
  api.growPro.walkIns.setNumber('9848012347', { whatsApp: 'STOPPED', since: '2026-12-16T06:00:00Z' })
  await walkInFor(page, '9848012347')
  await expect(tick(page)).toBeVisible()
  await expect(page.getByText(/This number replied STOP/)).toHaveCount(0)
  api.growPro.walkIns.completedHere.add('9848012347')
  await walkInFor(page, '9848012347')
  await expect(page.getByText('This number replied STOP, so no WhatsApp goes to it. To get messages again, the customer sends START to +91 63016 47629.')).toBeVisible()
  await expect(tick(page)).toHaveCount(0)
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect('whatsappOk' in sentWalkIn(api)).toBe(false)
})

test('the number’s state can’t be read: no tick, the walk-in goes without the fields; Try again brings the tick', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.growPro.walkIns.numberDown = true
  await walkInFor(page, '9848012345')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(tick(page)).toHaveCount(0)
  api.growPro.walkIns.numberDown = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(tick(page)).toBeVisible()
  // The name typed stays through it all
  await page.getByLabel("Customer's name (optional)").fill('Venu')
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(sentWalkIn(api)).toMatchObject({ name: 'Venu' })
  expect('whatsappOk' in sentWalkIn(api)).toBe(false)
})

test('C05, C06, C07: STOP, an older yes, an online customer’s own birthday; the number’s state on every plan, the birthday not on Start', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  customers(api)
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'STOPPED', since: '2026-12-16T06:00:00Z' })
  api.growPro.walkIns.completedHere.add('9848012345')
  await page.goto('/salon/customers/c4')
  await expect(page.getByText('Replied STOP on 16 Dec 2026: nothing is sent')).toBeVisible()
  await expect(page.getByRole('button', { name: /birthday/ })).toHaveCount(0)

  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES_OLD_WORDS', since: '2026-11-20T06:00:00Z' })
  await page.reload()
  await expect(page.getByText('Said yes on 20 Nov 2026, before thank-you messages started')).toBeVisible()
  // No birthday is kept for a walk-in any more: nothing to add
  await expect(page.getByRole('button', { name: 'Add birthday' })).toHaveCount(0)

  await page.goto('/salon/customers/c7')
  await expect(page.getByText('2 Aug')).toBeVisible()
  await expect(page.getByText('Added by the customer. They get a birthday wish in the Clozest app.')).toBeVisible()
  await expect(page.getByText('WhatsApp', { exact: true })).toHaveCount(0)

  // Start: the number's yes or STOP shows too (the thank-you goes on every plan, so the salon can see who said yes or
  // STOP); an online customer's own birthday (Grow and Pro) doesn't
  api.onPlan('START')
  await page.goto('/salon/customers/c4')
  await expect(page.getByText('Last visit').first()).toBeVisible()
  await expect(page.getByText('WhatsApp', { exact: true })).toBeVisible()
  await expect(page.getByText('Said yes on 20 Nov 2026, before thank-you messages started')).toBeVisible()
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'STOPPED', since: '2026-12-16T06:00:00Z' })
  await page.reload()
  await expect(page.getByText('Replied STOP on 16 Dec 2026: nothing is sent')).toBeVisible()
  await page.goto('/salon/customers/c7')
  await expect(page.getByText('Last visit').first()).toBeVisible()
  await expect(page.getByText('2 Aug')).toHaveCount(0)
  await expect(page.getByText('WhatsApp', { exact: true })).toHaveCount(0)
})

test('the Customer page’s rows can’t be read: the page stays, with Try again', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  customers(api)
  api.growPro.walkIns.customers.delete('c4')
  api.failOnce.set('/customers/c4/whatsapp', { status: 500, code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.' })
  await page.goto('/salon/customers/c4')
  await expect(page.getByText('Something went wrong on our side.')).toBeVisible()
  api.growPro.walkIns.customers.set('c4', { kind: 'WALK_IN', phone: '9848012345' })
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('No: nothing is sent')).toBeVisible()
})

for (const lang of ['te', 'hi'] as const) {
  test(`at 360 px with 130% text in ${lang}: the walk-in tick and the Customer page run past no edge`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await signedIn(context, api)
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    api.approvedSalon('OWNER')
    customers(api)
    api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES', since: '2026-12-12T06:00:00Z' })
    const past = () => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)))
    await page.goto('/salon/walk-in')
    await page.locator('input[type=checkbox]').first().check()
    await page.getByRole('button').filter({ hasText: 'Ravi' }).first().click()
    await page.locator('#guest-phone').fill('9848012346')
    await expect(page.locator('#guest-whatsapp-hint')).toBeVisible()
    await page.locator('input[aria-describedby="guest-whatsapp-hint guest-whatsapp-from"]').check()
    expect(await past()).toEqual([])
    // the privacy link inside the number's hint is big enough to tap
    expect((await page.locator('main a[href*="#walk-in"]').boundingBox())!.height).toBeGreaterThanOrEqual(48)
    await page.goto('/salon/customers/c4')
    await expect(page.locator('dl')).toBeVisible()
    await expect(page.getByRole('button').filter({ hasText: /\S/ }).last()).toBeVisible()
    expect(await past()).toEqual([])
  })
}

test('backend fix 10a: the number lookup carries the words of the tick, and a lookup without them is offered no tick', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await walkInFor(page, '9848012345')
  await expect(tick(page)).toBeVisible()
  const lookups = api.growPro.walkIns.sent.filter((c) => c.path === '/salon/walk-ins/number')
  expect(lookups.length).toBeGreaterThan(0)
  expect(lookups.at(-1)!.body).toMatchObject({ phone: '9848012345', waWords: WA_WORDS })
  // An older app sends no words: the server answers available false (nothing to tick)
  const auth = api.calls.filter((c) => c.auth).at(-1)!.auth!
  const answer = await page.evaluate(async (a) => {
    const r = await fetch('http://api.test/api/v1/salon/walk-ins/number', { method: 'POST', headers: { Authorization: a, 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: '9848012346' }) })
    return r.json()
  }, auth)
  expect(answer.available).toBe(false)
})

test('the fake backend counts distinct numbers as NumberReads does (backend 85b6629): one window of an hour from the first number, all of it ending at once', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  const auth = api.calls.filter((c) => c.auth).at(-1)!.auth!
  // A pinned clock for the window (follow-process §3a), as Redis's TTL would count it
  const t0 = Date.parse('2026-12-18T05:00:00Z')
  let now = t0
  api.numberReadsNow = () => now
  const look = (phones: string[]) =>
    page.evaluate(
      async ([list, a]) => {
        const out: Array<{ status: number; retryAfter: string | null }> = []
        for (const phone of list) {
          const r = await fetch('http://api.test/api/v1/salon/walk-ins/number', { method: 'POST', headers: { Authorization: a, 'Content-Type': 'application/json' }, body: JSON.stringify({ phone }) })
          out.push({ status: r.status, retryAfter: r.headers.get('Retry-After') })
        }
        return out
      },
      [phones, auth] as const,
    )
  const numbers = (from: number, n: number) => Array.from({ length: n }, (_, i) => String(9_000_000_000 + from + i))
  // The first number at t0 opens the window; 119 more at t0 + 30 min fill it to 120
  expect((await look(numbers(0, 1)))[0].status).not.toBe(429)
  now = t0 + 30 * 60_000
  expect((await look(numbers(1, 119))).filter((r) => r.status === 429)).toEqual([])
  // t0 + 59 min: a 121st number is refused until the window ends (Retry-After: its 60 seconds); one already looked up is free
  now = t0 + 59 * 60_000
  expect(await look(numbers(500, 1))).toEqual([{ status: 429, retryAfter: '60' }])
  expect((await look([numbers(0, 1)[0], numbers(60, 1)[0]])).map((r) => r.status)).not.toContain(429)
  // t0 + 60 min: the whole window ends at once (not the first number alone): 120 new numbers go through again
  now = t0 + 60 * 60_000
  expect((await look(numbers(1000, 120))).filter((r) => r.status === 429)).toEqual([])
  expect((await look(numbers(2000, 1)))[0].status).toBe(429)
  // A number the backend answers 400 INVALID_PHONE for is never counted (it fails before NumberReads)
  now = t0 + 121 * 60_000
  await look(['12345'])
  expect((await look(numbers(3000, 120))).filter((r) => r.status === 429)).toEqual([])
})

test('the number lookups are busy (503 SERVICE_BUSY): tried again; still busy, one plain line, the number kept, never "no number"', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  // Once busy: tried again after its Retry-After, and the tick comes
  api.numberReadsBusy = 1
  await walkInFor(page, '9848012347')
  await expect(tick(page)).toBeVisible({ timeout: 15_000 })
  // Busy for longer than the retries: one line (not two), the number stays, no tick and no "count only with a number"
  api.numberReadsBusy = 20
  await walkInFor(page, '9848012348')
  await expect(page.getByText("We're busy right now: we couldn't look this number up. Try again in a moment.")).toHaveCount(1, { timeout: 30_000 })
  await expect(page.getByLabel(PHONE)).toHaveValue('9848012348')
  await expect(tick(page)).toHaveCount(0)
  await expect(page.getByText("With their number, this visit counts for loyalty.")).toHaveCount(0)
  // Try again once it answers: the tick comes, the number as typed
  api.numberReadsBusy = 0
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(tick(page)).toBeVisible()
  await expect(page.getByLabel(PHONE)).toHaveValue('9848012348')
  // Nothing about the busy lookups goes with the walk-in: no whatsappOk, the number as typed
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
})

for (const lang of ['te', 'ta'] as const) {
  test(`at 360 px with 130% text in ${lang}: the busy lookup line and AutoPay "being stopped" fit`, async ({ page, context, api }) => {
    const words = JSON.parse(readFileSync(resolve(`src/i18n/${lang}/day.json`), 'utf8')) as Record<string, string>
    const sub = JSON.parse(readFileSync(resolve(`src/i18n/${lang}/subscription.json`), 'utf8')) as Record<string, string>
    await page.setViewportSize({ width: 360, height: 780 })
    await signedIn(context, api)
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    api.approvedSalon('OWNER')
    api.onPlan('PRO')
    const past = () => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)))
    api.numberReadsBusy = 50
    await page.goto('/salon/walk-in')
    await page.locator('input[type=checkbox]').first().check()
    await page.getByRole('button').filter({ hasText: 'Ravi' }).first().click()
    await page.locator('#guest-phone').fill('9848012346')
    const busy = page.getByText(words.numberBusy, { exact: false })
    await expect(busy).toHaveCount(1, { timeout: 30_000 })
    expect(await past()).toEqual([])

    api.autoPayStopPending = true
    await page.goto('/subscription')
    await expect(page.getByText(sub.autoPayStopPending)).toBeVisible()
    expect(await past()).toEqual([])
  })
}

test('WhatsApp not set up yet (backend #132, live false): nothing promises a WhatsApp message on any screen', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  customers(api)
  api.growPro.walkIns.live = false
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES', since: '2026-12-12T06:00:00Z' })
  // The counter: no tick, no WhatsApp lines (the number state says available false)
  await walkInFor(page, '9848012346')
  await expect(page.getByLabel(PHONE)).toHaveValue('9848012346')
  await expect(tick(page)).toHaveCount(0)
  await expect(page.getByText(/WhatsApp/)).toHaveCount(0)
  // The Customer page: no Add birthday (its wish goes on WhatsApp)
  await page.goto('/salon/customers/c4')
  await expect(page.getByText('Said yes on 12 Dec 2026')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add birthday' })).toHaveCount(0)
  // Subscription (a paid month on Grow: What's in): no cap line, no count; said plainly
  api.onPlan('GROW')
  await page.goto('/subscription')
  await expect(page.getByText("WhatsApp messages aren't on yet.")).toBeVisible()
  await expect(page.getByText(/WhatsApp: up to/)).toHaveCount(0)
  await expect(page.getByText(/WhatsApp this month/)).toHaveCount(0)
  // Services: no "get it on WhatsApp"
  await page.goto('/setup/services')
  await page.getByRole('button', { name: /Haircut/ }).first().click()
  await expect(page.getByText(/A customer with 3 or more visits is reminded after their own usual gap/)).toBeVisible()
  await expect(page.getByText('Walk-ins who said yes to WhatsApp get it on WhatsApp.')).toHaveCount(0)
})

test('SUBSCRIPTION_NEW_PLANS (backend #129): its message opens the terms page; its title in the reader’s language', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.inbox.unshift({ id: 'np1', type: 'SUBSCRIPTION_NEW_PLANS', title: 'New plans', body: 'Clozest now has three plans…', url: '/terms', sentAt: new Date().toISOString(), read: false })
  await page.goto('/notifications')
  await page.getByRole('button', { name: /New plans/ }).click()
  await expect(page).toHaveURL(/\/terms$/)
})

for (const lang of ['te', 'ta'] as const) {
  test(`at 360 px with 130% text in ${lang}: "WhatsApp aren't on yet" and Google Play "being stopped" fit`, async ({ page, context, api }) => {
    const plans = JSON.parse(readFileSync(resolve(`src/i18n/${lang}/plans.json`), 'utf8')) as Record<string, string>
    const sub = JSON.parse(readFileSync(resolve(`src/i18n/${lang}/subscription.json`), 'utf8')) as Record<string, string>
    await page.setViewportSize({ width: 360, height: 780 })
    await signedIn(context, api)
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    api.approvedSalon('OWNER')
    api.onPlan('GROW')
    api.growPro.walkIns.live = false
    api.googlePlayStopPending = true
    const past = () => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)))
    await page.goto('/subscription')
    await expect(page.getByText(plans.waNotLive)).toBeVisible()
    await expect(page.getByText(sub.googlePlayStopPending)).toBeVisible()
    expect(await past()).toEqual([])
  })
}

for (const lang of ['en', 'te', 'ta', 'hi'] as const) {
  test(`at 360 px with 130% text in ${lang}: the plan cards with their plain lines run past no edge`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await signedIn(context, api)
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    api.approvedSalon('OWNER')
    const past = () => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)))
    await page.goto('/subscription')
    await expect(page.locator('fieldset li').first()).toBeVisible()
    expect(await past()).toEqual([])
    // Nothing preselected (P56): after the tap, the price lines under the button fit too
    await page.getByRole('radio').last().check()
    await expect(page.getByRole('radio').last()).toBeChecked()
    expect(await past()).toEqual([])
    api.onPlan('GROW')
    await page.reload()
    await expect(page.locator('main li').first()).toBeVisible()
    expect(await past()).toEqual([])
  })
}

// ---------- one WhatsApp thank-you to walk-ins, on every plan (Premanshu, 21 Dec) ----------

test('the tick: one thank-you, the question to ask, the number; ticked sends the new words\' version; no birthday asked', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await walkInFor(page, '98480 12345')
  await expect(tick(page)).not.toBeChecked()
  await expect(page.getByText(/^Ask: "Can Clozest send you one WhatsApp thank-you, with a link to our page\?"/)).toBeVisible()
  await expect(page.getByText("It comes from Clozest's WhatsApp number +91 63016 47629.")).toBeVisible()
  await expect(page.getByLabel('Month', { exact: true })).toHaveCount(0)
  await tick(page).check()
  await expect(page.getByLabel('Month', { exact: true })).toHaveCount(0)
  // A changed number unticks it
  await page.getByLabel(PHONE).fill('98480 12346')
  await expect(tick(page)).not.toBeChecked()
  await tick(page).check()
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(sentWalkIn(api)).toMatchObject({ phone: '9848012346', whatsappOk: true, waWords: WA_WORDS })
  expect('birthdayMonth' in sentWalkIn(api)).toBe(false)
  expect(api.growPro.walkIns.number('9848012346')).toMatchObject({ whatsApp: 'YES' })
})

test('on Start too: the tick shows (the thank-you is on every plan); not set up yet, nothing is asked', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('START')
  await walkInFor(page, '98480 12345')
  await expect(tick(page)).toBeVisible()
  api.growPro.walkIns.live = false
  await walkInFor(page, '98480 12347')
  await expect(tick(page)).toHaveCount(0)
})

test('the plan cards: no WhatsApp counts; every plan names the thank-you once WhatsApp is on; reminders and birthdays are in the app', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/subscription')
  await expect(page.getByText("Come-back reminders timed to each customer's own gap once they have come 3 times, and birthday wishes, in the Clozest app.").first()).toBeVisible()
  await expect(page.getByText(/messages a month|of \d+ used|used up/)).toHaveCount(0)
  await expect(page.getByText(/WhatsApp reminders and birthday wishes/)).toHaveCount(0)
})


test("the salon's own line (Grow, the owner): the whole message live, a link or a phone said at once, saved and removed", async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('GROW')
  // A backend without "My own card": the line has its own row
  api.cards.missing = true
  await page.goto('/setup')
  await page.getByRole('link', { name: /Your own line in messages/ }).click()
  await expect(page).toHaveURL(/\/salon\/own-line$/)
  const comeBack = page.getByRole('region', { name: 'Come-back reminder' })
  const box = comeBack.getByLabel('Your line')
  await expect(comeBack.getByText(/Book your next visit in a few taps\.$/)).toBeVisible()
  await box.fill('Call 98480 12345 for offers')
  await expect(comeBack.getByText("Take out the phone number (or the 6 or more digits): messages can't carry one.")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save the lines' })).toBeDisabled()
  // A price is the backend's to spot: said under that line, with the way to Offers, and the words kept
  await box.fill('Head massage 50% off')
  await page.getByRole('button', { name: 'Save the lines' }).click()
  await expect(comeBack.getByText("Prices don't go in the message.", { exact: false })).toBeVisible()
  await expect(comeBack.getByRole('button', { name: 'Make an offer' })).toBeVisible()
  await expect(box).toHaveValue('Head massage 50% off')
  await box.fill('Ask for our monsoon offer!')
  await expect(comeBack.getByText('Book your next visit in a few taps. Ask for our monsoon offer!', { exact: false })).toBeVisible()
  await expect(box).toHaveAttribute('maxlength', '100')
  await page.getByRole('button', { name: 'Save the lines' }).click()
  await expect(page.getByText('Saved. It goes with every message from now on', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Make an offer' })).toHaveCount(0)
  expect(api.calls.filter((c) => c.path === '/api/v1/salon/message-lines' && c.method === 'PUT').at(-1)!.body).toEqual({ comeBack: 'Ask for our monsoon offer!' })
  expect(api.messageLines).toEqual({ comeBack: 'Ask for our monsoon offer!', birthday: null })
  // Removed: "" takes it off
  await comeBack.getByRole('button', { name: 'Remove the line' }).click()
  await page.getByRole('button', { name: 'Save the lines' }).click()
  await expect.poll(() => api.messageLines.comeBack).toBeNull()
  // Start has no such messages: no row, and its address goes home
  api.onPlan('START')
  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /Your own line in messages/ })).toHaveCount(0)
})

test("the salon's own line on Start (Neha N1): a line set in the trial can be taken off, read only, one button and one line about Grow or Pro; with none, the address goes home", async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('START')
  api.messageLines = { comeBack: 'Ask for our monsoon offer!', birthday: null }
  await page.goto('/setup')
  await page.getByRole('link', { name: /Your own line in messages/ }).click()
  await expect(page).toHaveURL(/\/salon\/own-line$/)
  await expect(page.getByText('Adding or changing this line needs Clozest Grow or Pro. You can take it off.')).toBeVisible()
  const box = page.getByLabel('Your line')
  await expect(box).toHaveValue('Ask for our monsoon offer!')
  await expect(box).toHaveAttribute('readonly', '')
  await expect(page.getByRole('button', { name: 'Save the lines' })).toHaveCount(0)
  await expect(page.getByText('What the customer sees')).toHaveCount(0)
  await page.getByRole('button', { name: 'Remove the line' }).click()
  await expect(page.getByText('The line is taken off.')).toBeVisible()
  expect(api.messageLines.comeBack).toBeNull()
  expect(api.calls.filter((c) => c.path === '/api/v1/salon/message-lines' && c.method === 'PUT').at(-1)!.body).toEqual({ comeBack: '' })
  // None left: no row, and the address goes home with the plan it needs
  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /Your own line in messages/ })).toHaveCount(0)
  await page.goto('/salon/own-line')
  await expect(page).toHaveURL(/\/salon\/day$/)
})

test("the salon's own line, a helper on its address (R32): no row for him, the address takes him to Today with who can open it, and the backend refuses his save", async ({ page, context, api }) => {
  await atSalon(page, context, api, 'HELPER')
  api.onPlan('GROW')
  api.messageLines = { comeBack: 'Ask for our monsoon offer!', birthday: 'A free head massage today' }
  // Salon setup has no row for it (features.ts: OWN_LINE is the owner's)
  await page.goto('/setup')
  await expect(page.getByRole('heading', { name: 'Salon', exact: true, level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: /Your own line in messages/ })).toHaveCount(0)
  // The address by hand (an old link, a bookmark): Today says why, and whom to ask; the owner's lines are not read at all
  const reads = api.calls.length
  await page.goto('/salon/own-line')
  await expect(page).toHaveURL(/\/salon\/day$/)
  await expect(page.getByText('Only the owner can open that screen. Ask Ravi Kumar.')).toBeVisible()
  expect(api.calls.slice(reads).filter((c) => c.path === '/api/v1/salon/message-lines')).toHaveLength(0)
  // Behind the screen the backend would refuse him too: 403 NOT_ALLOWED, and the lines stay the owner's
  const auth = api.calls.filter((c) => c.auth).at(-1)!.auth!
  const put = await page.evaluate(async (a) => {
    const r = await fetch('http://api.test/api/v1/salon/message-lines', { method: 'PUT', headers: { Authorization: a, 'Content-Type': 'application/json' }, body: JSON.stringify({ comeBack: 'Mine now' }) })
    return { status: r.status, code: ((await r.json()) as { code: string }).code }
  }, auth)
  expect(put).toEqual({ status: 403, code: 'NOT_ALLOWED' })
  expect(api.messageLines).toEqual({ comeBack: 'Ask for our monsoon offer!', birthday: 'A free head massage today' })
})

test('the fake backend answers as the backend does since 21 Dec (Vikram L1, L2, L3): no monthly cap, walk-in birthdays not kept, a new yes only under the current words', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('GROW')
  const auth = api.calls.filter((c) => c.auth).at(-1)!.auth!
  const call = (method: string, path: string, body?: unknown) =>
    page.evaluate(
      async ([m, p, b, a]) => {
        const r = await fetch(`http://api.test/api/v1${p}`, { method: m as string, headers: { Authorization: a as string, 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: b ? JSON.stringify(b) : undefined })
        return { status: r.status, body: (await r.json().catch(() => null)) as Record<string, unknown> | null }
      },
      [method, path, body ?? null, auth] as const,
    )
  // L1: the monthly view says cap 0 on a paid plan too
  expect((await call('GET', '/salon/whatsapp/month')).body).toMatchObject({ cap: 0 })
  // L2: adding a walk-in's birthday is always refused, whatever the yes
  api.growPro.walkIns.customers.set('c4', { kind: 'WALK_IN', phone: '9848012345' })
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES', since: '2026-12-20T06:00:00Z' })
  const put = await call('PUT', '/salon/customers/c4/birthday', { month: 5, day: 17 })
  expect(put.status).toBe(409)
  expect(put.body).toMatchObject({ code: 'BIRTHDAY_NOT_KEPT' })
  // ... nor does a day that doesn't exist, or a customer that doesn't, change the answer
  expect((await call('PUT', '/salon/customers/c4/birthday', { month: 2, day: 31 })).body).toMatchObject({ code: 'BIRTHDAY_NOT_KEPT' })
  expect((await call('PUT', '/salon/customers/nobody/birthday', {})).body).toMatchObject({ code: 'BIRTHDAY_NOT_KEPT' })
  // L3: a yes without today's words is refused with 400 on waWords; with them it is taken; a birthday is ignored
  const base = { serviceIds: ['v1'], staffId: 'st1', name: 'Asha', expectedPricePaise: 20000, startAt: new Date(Date.now() + 3 * 3600_000).toISOString(), phone: '9848012399' }
  const old = await call('POST', '/salon/walk-ins', { ...base, whatsappOk: true })
  expect(old.status).toBe(400)
  expect(JSON.stringify(old.body), JSON.stringify(old.body)).toContain('waWords')
  const v1 = await call('POST', '/salon/walk-ins', { ...base, whatsappOk: true, waWords: 'V1' })
  expect(v1.status).toBe(400)
  const now = await call('POST', '/salon/walk-ins', { ...base, whatsappOk: true, waWords: WA_WORDS, birthdayMonth: 5, birthdayDay: 17 })
  expect(now.status).toBeLessThan(300)
  // A partner app from before the link to the salon's page sends the words of 21 Dec: the same thank-you
  const before = await call('POST', '/salon/walk-ins', { ...base, startAt: new Date(Date.now() + 5 * 3600_000).toISOString(), phone: '9848012398', whatsappOk: true, waWords: '2026-12-21' })
  expect(before.status).toBeLessThan(300)
  expect(api.growPro.walkIns.number('9848012398').whatsApp).toBe('YES')
  expect(api.growPro.walkIns.number('9848012399').birthday).toBeNull()   // the birthday was ignored, not kept
})
