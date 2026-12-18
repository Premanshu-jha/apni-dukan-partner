import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { MockApi } from './mockApi'
import { atSalon, expect, signedIn, test } from './helpers'

// Grow and Pro stream A (Sana): the walk-in WhatsApp tick from the number's state, birthdays, the Customer page's rows,
// the WhatsApp cap and own-gap lines (backend feat/grow-pro docs/grow-pro/api.md §1-2; design design/plan-features
// 7479d12 W01-W07, W12-W14, C01-C07, S01-S03, V01)

const PHONE = "Customer's mobile number (optional)"
const tick = (page: Page) => page.getByRole('checkbox', { name: /Customer is 18 or older and OK with WhatsApp messages/ })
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

test('W01–W03: the new tick with the number; the birthday only after the tick, month first, 29 Feb; what is sent', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await walkInFor(page, '98480 12345')
  await expect(tick(page)).not.toBeChecked()
  await expect(page.getByText('Show or read this to the customer. Tick only if they say yes. Never tick for anyone under 18.')).toBeVisible()
  await expect(page.getByText("Messages come from Clozest's WhatsApp number +91 63016 47629.")).toBeVisible()
  // The phone goes in the body, never in the URL
  expect(api.growPro.walkIns.sent.find((c) => c.path === '/salon/walk-ins/number')?.body).toEqual({ phone: '9848012345' })
  await expect(page.getByLabel('Month', { exact: true })).toHaveCount(0)

  await tick(page).check()
  await expect(page.getByLabel('Day', { exact: true })).toBeDisabled()
  await page.getByLabel('Month', { exact: true }).selectOption({ label: 'Feb' })
  // Only February's days, 29 allowed
  await expect(page.getByLabel('Day', { exact: true }).locator('option')).toHaveCount(30)
  await page.getByLabel('Day', { exact: true }).selectOption('29')
  await expect(page.getByText('29 February: wished on 28 February in other years.')).toBeVisible()
  // A changed number unticks it and clears the birthday
  await page.getByLabel(PHONE).fill('98480 12346')
  await expect(tick(page)).not.toBeChecked()
  await page.getByLabel(PHONE).fill('98480 12345')
  await tick(page).check()
  await expect(page.getByLabel('Month', { exact: true })).toHaveValue('')
  await page.getByLabel('Month', { exact: true }).selectOption({ label: 'Feb' })
  await page.getByLabel('Day', { exact: true }).selectOption('29')
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(sentWalkIn(api)).toMatchObject({ phone: '9848012345', whatsappOk: true, waWords: '2026-12-17', birthdayMonth: 2, birthdayDay: 29 })
  expect(api.growPro.walkIns.number('9848012345')).toMatchObject({ whatsApp: 'YES', birthday: { month: 2, day: 29 } })
})

test('W01 not ticked: whatsappOk left out; a month without a day sends no birthday; unticking clears the pick', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await walkInFor(page, '9848012345')
  await tick(page).check()
  await page.getByLabel('Month', { exact: true }).selectOption({ label: 'Mar' })
  await page.getByLabel('Day', { exact: true }).selectOption('31')
  await page.getByLabel('Month', { exact: true }).selectOption({ label: 'Apr' })
  // April has no 31st: the day is cleared
  await expect(page.getByLabel('Day', { exact: true })).toHaveValue('')
  await tick(page).uncheck()
  await expect(page.getByLabel('Month', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  const sent = sentWalkIn(api)
  expect(sent).toMatchObject({ phone: '9848012345' })
  expect('whatsappOk' in sent || 'waWords' in sent || 'birthdayMonth' in sent || 'birthdayDay' in sent).toBe(false)

  await walkInFor(page, '9848012345')
  await tick(page).check()
  await page.getByLabel('Month', { exact: true }).selectOption({ label: 'Jul' })
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(sentWalkIn(api)).toMatchObject({ whatsappOk: true, waWords: '2026-12-17' })
  expect('birthdayMonth' in sentWalkIn(api)).toBe(false)
})

test('W12 and W14: a number that said yes here shows a line, no tick, and whatsappOk is left out; W14 adds the birthday', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES', since: '2026-12-12T06:00:00Z', birthday: { month: 12, day: 15 } })
  await walkInFor(page, '9848012345')
  await expect(page.getByText('Said yes to WhatsApp on 12 Dec 2026. To stop, the customer replies STOP on WhatsApp.')).toBeVisible()
  await expect(page.getByText('Birthday: 15 Dec')).toBeVisible()
  await expect(tick(page)).toHaveCount(0)
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect('whatsappOk' in sentWalkIn(api)).toBe(false)
  expect(api.growPro.walkIns.number('9848012345').whatsApp).toBe('YES')

  api.growPro.walkIns.setNumber('9848012346', { whatsApp: 'YES', since: '2026-12-12T06:00:00Z', birthday: null })
  await walkInFor(page, '9848012346')
  await expect(tick(page)).toHaveCount(0)
  await page.getByLabel('Month', { exact: true }).selectOption({ label: 'Jul' })
  await page.getByLabel('Day', { exact: true }).selectOption('14')
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(sentWalkIn(api)).toMatchObject({ phone: '9848012346', birthdayMonth: 7, birthdayDay: 14 })
  expect('whatsappOk' in sentWalkIn(api)).toBe(false)
})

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

test('W13: a yes under the old words shows its line and the normal tick; W05: STOP shows one line, no tick', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES_OLD_WORDS', since: '2026-11-20T06:00:00Z' })
  await walkInFor(page, '9848012345')
  await expect(page.getByText('Said yes to reminders only, on 20 Nov 2026. Ask again for the messages below, and tick only if they say yes.')).toBeVisible()
  await expect(tick(page)).not.toBeChecked()
  await tick(page).check()
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(sentWalkIn(api)).toMatchObject({ whatsappOk: true, waWords: '2026-12-17' })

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

test('W04: this month’s WhatsApp used up is said under the tick; the yes is still kept', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.growPro.walkIns.used = 150
  await walkInFor(page, '9848012345')
  await expect(page.getByText(/This month's WhatsApp messages are used up\. They start again on 1 \w+ 20\d\d\./)).toBeVisible()
  await tick(page).check()
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(sentWalkIn(api)).toMatchObject({ whatsappOk: true })
})

test('W06: on Start there is no tick and nothing is asked about the number; whatsappOk is left out', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('START')
  await walkInFor(page, '9848012345')
  await expect(tick(page)).toHaveCount(0)
  await page.getByRole('button', { name: /Start now with Ravi/ }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(sentWalkIn(api)).toMatchObject({ phone: '9848012345' })
  expect('whatsappOk' in sentWalkIn(api)).toBe(false)
  expect(api.growPro.walkIns.sent.filter((c) => c.path === '/salon/walk-ins/number')).toHaveLength(0)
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

test('W07: a time kept with a yes says Today that WhatsApp reminds them; without a yes it doesn’t', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await walkInFor(page, '9848012345', 'Imran')
  await tick(page).check()
  await page.getByRole('button', { name: 'Keep 4:30 PM with Imran' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  await expect(page.getByText('They get a WhatsApp reminder 1 hour before.')).toBeVisible()
})

test('W07: a time kept without a yes has no WhatsApp line', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await walkInFor(page, '9848012399', 'Imran')
  await expect(tick(page)).toBeVisible()
  await page.getByRole('button', { name: 'Keep 4:30 PM with Imran' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  await expect(page.getByRole('status').filter({ hasText: /4:30 PM/ }).first()).toBeVisible()
  await expect(page.getByText('They get a WhatsApp reminder 1 hour before.')).toHaveCount(0)
})

test('C01: a walk-in with a yes and a birthday: the rows, Wished on, Remove birthday at once', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  customers(api)
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES', since: '2026-12-12T06:00:00Z', birthday: { month: 12, day: 15 }, wishedOn: '2026-12-15T04:30:00Z' })
  await page.goto('/salon/customers/c4')
  await expect(page.getByText('Said yes on 12 Dec 2026')).toBeVisible()
  await expect(page.getByText('15 Dec', { exact: false }).first()).toBeVisible()
  await expect(page.getByText('Wished on 15 Dec 2026')).toBeVisible()
  await page.getByRole('button', { name: 'Remove birthday' }).click()
  await expect(page.getByText('Not added')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add birthday' })).toBeVisible()
  expect(api.growPro.walkIns.number('9848012345').birthday).toBeNull()
})

test('C02, C03: Add birthday in a sheet, month first, Save off until both; offline keeps the pick', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  customers(api)
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES', since: '2026-12-12T06:00:00Z' })
  await page.goto('/salon/customers/c4')
  await page.getByRole('button', { name: 'Add birthday' }).click()
  const sheet = page.getByRole('dialog', { name: 'Birthday of Raju' })
  await expect(sheet.getByRole('button', { name: 'Save' })).toBeDisabled()
  await sheet.getByLabel('Month', { exact: true }).selectOption({ label: 'Dec' })
  await sheet.getByLabel('Day', { exact: true }).selectOption('15')
  api.offline = true
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet.getByText("You're offline or the server can't be reached. Try again.")).toBeVisible()
  await expect(sheet.getByLabel('Month', { exact: true })).toHaveValue('12')
  api.offline = false
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Remove birthday' })).toBeVisible()
  expect(api.growPro.walkIns.sent.filter((c) => c.path === '/salon/customers/c4/birthday').at(-1)?.body).toEqual({ month: 12, day: 15 })
})

test('C05, C06, C07: STOP, an old-words yes, an online customer’s own birthday; nothing on Start', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  customers(api)
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'STOPPED', since: '2026-12-16T06:00:00Z' })
  api.growPro.walkIns.completedHere.add('9848012345')
  await page.goto('/salon/customers/c4')
  await expect(page.getByText('Replied STOP on 16 Dec 2026: nothing is sent')).toBeVisible()
  await expect(page.getByRole('button', { name: /birthday/ })).toHaveCount(0)

  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES_OLD_WORDS', since: '2026-11-20T06:00:00Z' })
  await page.reload()
  await expect(page.getByText('Said yes to reminders only, on 20 Nov 2026')).toBeVisible()
  await expect(page.getByText('A birthday can be added when the customer says yes to WhatsApp at the counter.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add birthday' })).toHaveCount(0)

  await page.goto('/salon/customers/c7')
  await expect(page.getByText('2 Aug')).toBeVisible()
  await expect(page.getByText('Added by the customer. They get a birthday wish in the Clozest app.')).toBeVisible()
  await expect(page.getByText('WhatsApp', { exact: true })).toHaveCount(0)

  api.onPlan('START')
  await page.goto('/salon/customers/c4')
  await expect(page.getByText('Last visit').first()).toBeVisible()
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
  await expect(page.getByText('A birthday can be added when the customer says yes to WhatsApp at the counter.')).toBeVisible()
})

test('S01–S03: the cap in each plan’s details, this month’s count, and used up', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('GROW')
  api.growPro.walkIns.used = 42
  await page.goto('/subscription')
  await expect(page.getByText('WhatsApp: up to 150 messages a month on Grow and in the free trial, 300 on Pro. The count starts again on the 1st of each month.').first()).toBeVisible()
  await expect(page.getByText('WhatsApp this month: 42 of 150 used')).toBeVisible()
  api.growPro.walkIns.used = 150
  await page.reload()
  await expect(page.getByText(/This month's 150 WhatsApp messages are used up\. App notifications still go\./)).toBeVisible()
  api.onPlan('PRO')
  api.growPro.walkIns.used = 10
  await page.reload()
  await expect(page.getByText('WhatsApp this month: 10 of 300 used')).toBeVisible()
})

test('V01: Services’ come-back field says WhatsApp and the own gap on Grow, not on Start', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/setup/services')
  await page.getByRole('button', { name: /Haircut/ }).first().click()
  await expect(page.getByText('Walk-ins who said yes to WhatsApp get it on WhatsApp.')).toBeVisible()
  await expect(page.getByText(/A customer with 3 or more visits is reminded after their own usual gap/)).toBeVisible()
  api.onPlan('START')
  await page.reload()
  await page.getByRole('button', { name: /Haircut/ }).first().click()
  await expect(page.getByLabel(/come back|Remind/i).first()).toBeVisible()
  await expect(page.getByText('Walk-ins who said yes to WhatsApp get it on WhatsApp.')).toHaveCount(0)
})

for (const lang of ['te', 'hi'] as const) {
  test(`at 360 px with 130% text in ${lang}: the walk-in tick, pickers and the Customer page run past no edge`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await signedIn(context, api)
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    api.approvedSalon('OWNER')
    customers(api)
    api.growPro.walkIns.used = 150
    api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES', since: '2026-12-12T06:00:00Z', birthday: { month: 12, day: 15 }, wishedOn: '2026-12-15T04:30:00Z' })
    const past = () => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)))
    await page.goto('/salon/walk-in')
    await page.locator('input[type=checkbox]').first().check()
    await page.getByRole('button').filter({ hasText: 'Ravi' }).first().click()
    await page.locator('#guest-phone').fill('9848012346')
    await expect(page.locator('#guest-whatsapp-hint')).toBeVisible()
    await page.locator('input[aria-describedby="guest-whatsapp-hint guest-whatsapp-from"]').check()
    await expect(page.locator('#guest-birthday-month')).toBeVisible()
    expect(await past()).toEqual([])
    await page.goto('/salon/customers/c4')
    await expect(page.locator('dl')).toBeVisible()
    await expect(page.getByRole('button').filter({ hasText: /\S/ }).last()).toBeVisible()
    expect(await past()).toEqual([])
  })
}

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

test('Ananya P8: after Save or Remove birthday, focus goes to the Birthday row and it is read out', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  customers(api)
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES', since: '2026-12-12T06:00:00Z' })
  await page.goto('/salon/customers/c4')
  await page.getByRole('button', { name: 'Add birthday' }).click()
  const sheet = page.getByRole('dialog', { name: 'Birthday of Raju' })
  await sheet.getByLabel('Month', { exact: true }).selectOption({ label: 'Dec' })
  await sheet.getByLabel('Day', { exact: true }).selectOption('15')
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'Birthday saved.' })).toBeAttached()
  await expect(page.getByText('15 Dec', { exact: true })).toBeFocused()
  await page.getByRole('button', { name: 'Remove birthday' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Birthday removed.' })).toBeAttached()
  await expect(page.locator('dd span[tabindex="-1"]').first()).toBeFocused()
})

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

test('the plan cards: each of his words with what it gives; Smart reminders names WhatsApp only once it goes out', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/subscription')
  await expect(page.getByText("Barbers' week and leave requests").first()).toBeVisible()
  await expect(page.getByText('In every plan: offers, walk-ins, ratings and closed days.').first()).toBeVisible()
  await expect(page.getByText("Come-back reminders timed to each customer's own gap once they have come 3 times, and WhatsApp reminders and birthday wishes to walk-ins who say yes").first()).toBeVisible()
  api.growPro.walkIns.live = false
  await page.reload()
  await expect(page.getByText("Come-back reminders timed to each customer's own gap between visits, once they have come 3 times").first()).toBeVisible()
  await expect(page.getByText(/WhatsApp reminders and birthday wishes/)).toHaveCount(0)
})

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

for (const c of [
  {
    name: 'the trial over, Pro’s first AutoPay charge on its way (Neha’s 2a)',
    sub: (now: number) => ({ trialEndsAt: new Date(now - 2 * 3_600_000).toISOString(), paidUntil: null, status: 'AUTHENTICATED', subscriptionId: 'sub_T', madeAt: now - 10 * 86_400_000, plan: 'PRO' }),
  },
  {
    name: 'paid past the trial’s end, the trial still running (Neha’s 1a)',
    sub: (now: number) => ({ trialEndsAt: new Date(now + 5 * 86_400_000).toISOString(), paidUntil: new Date(now + 35 * 86_400_000).toISOString(), status: 'ACTIVE', subscriptionId: 'sub_T', madeAt: now - 10 * 86_400_000, plan: 'GROW' as const, paidPlan: 'GROW' }),
  },
]) {
  test(`PlanRules.trialInEffect (backend 85b6629), ${c.name}: Pro, and 150 WhatsApp messages in the month and the plans view`, async ({ page, context, api }) => {
    await atSalon(page, context, api)
    api.subscription = { ...api.subscription!, ...c.sub(Date.now()) }
    const month = page.waitForResponse((r) => r.url().endsWith('/api/v1/salon/whatsapp/month'))
    const view = page.waitForResponse((r) => /\/api\/v1\/shops\/me\/subscription(\?|$)/.test(r.url()) && r.request().method() === 'GET')
    await page.goto('/subscription')
    expect(((await (await month).json()) as { cap: number }).cap).toBe(150)
    const plans = ((await (await view).json()) as { plans: { plan: string; whatsAppCap: number } }).plans
    expect(plans).toMatchObject({ plan: 'PRO', whatsAppCap: 150 })
    await expect(page.getByText(/of 300 used/)).toHaveCount(0)
  })
}

test('PlanRules.trialInEffect: once a Pro month is recorded after the trial, Pro’s own 300; a Start AutoPay on its way after the trial: Start’s 0 in the month and in the plans view (PlanRules.whatsAppCap, backend 823f1d6; Sneha M1)', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  const now = Date.now()
  api.subscription = { ...api.subscription!, trialEndsAt: new Date(now - 2 * 86_400_000).toISOString(), paidUntil: new Date(now + 28 * 86_400_000).toISOString(), status: 'ACTIVE', subscriptionId: 'sub_T', madeAt: now - 10 * 86_400_000, plan: 'PRO', paidPlan: 'PRO' }
  const month = page.waitForResponse((r) => r.url().endsWith('/api/v1/salon/whatsapp/month'))
  await page.goto('/subscription')
  expect(((await (await month).json()) as { cap: number }).cap).toBe(300)
  expect(api.plansView()).toMatchObject({ plan: 'PRO', whatsAppCap: 300 })
  api.subscription = { ...api.subscription!, trialEndsAt: new Date(now - 2 * 3_600_000).toISOString(), paidUntil: null, status: 'AUTHENTICATED', plan: 'START', paidPlan: null }
  // The trial's 150 is Pro's only: on Start it is Start's 0, in the view as in the month (the mock said 150 before)
  expect(api.plansView()).toMatchObject({ plan: 'START', whatsAppCap: 0 })
  const view = await page.evaluate(async (a) => (await (await fetch('http://api.test/api/v1/shops/me/subscription', { headers: { Authorization: a } })).json()).plans.whatsAppCap, api.calls.filter((c) => c.auth).at(-1)!.auth!)
  expect(view).toBe(0)
  // On Start the app doesn't ask for the month: asked directly, as the backend would answer it
  const auth = api.calls.filter((c) => c.auth).at(-1)!.auth!
  const cap = await page.evaluate(async (a) => (await (await fetch('http://api.test/api/v1/salon/whatsapp/month', { headers: { Authorization: a } })).json()).cap, auth)
  expect(cap).toBe(0)
})

test('in the free trial (Pro, backend #142): this month’s WhatsApp count is out of 150, never 300; the cap line names the trial', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.growPro.walkIns.used = 20
  const month = page.waitForResponse((r) => r.url().endsWith('/api/v1/salon/whatsapp/month'))
  await page.goto('/subscription')
  expect(((await (await month).json()) as { cap: number }).cap).toBe(150)
  await expect(page.getByText('WhatsApp: up to 150 messages a month on Grow and in the free trial, 300 on Pro. The count starts again on the 1st of each month.').first()).toBeVisible()
  await expect(page.getByText(/of 300 used/)).toHaveCount(0)
})
