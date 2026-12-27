import type { BrowserContext, Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { MockApi, Role } from './mockApi'
import { atSalon, expect, signedIn, test } from './helpers'

/** "Booked by phone": somebody calls, and the salon writes the time down. Now is Wednesday 23 December 2026, 11 AM. */
const HOURS = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, start: '10:00', end: '20:00' }))
const at = (hhmm: string, day = '2026-12-26') => new Date(`${day}T${hhmm}:00+05:30`).toISOString()
const text = (lang: string, key: string) => {
  const [area, name] = key.split('.')
  return (JSON.parse(readFileSync(`src/i18n/${lang}/${area}.json`, 'utf8')) as Record<string, string>)[name]
}
const added = (api: MockApi) => api.appointments.filter((a) => a.byPhone === true)

async function calls(page: Page, context: BrowserContext, api: MockApi, role: Role = 'OWNER') {
  for (const s of api.staff) s.hours = HOURS
  await signedIn(context, api)
  api.approvedSalon(role)
  api.walkIns = true
  await page.goto('/salon/day')
  await page.getByRole('button', { name: /^\+ Walk-in/ }).click()
  await page.getByRole('button', { name: 'On the phone' }).click()
}
const day = (page: Page, name: string) => page.getByRole('region', { name: 'Which day?' }).getByRole('button', { name })
const time = (page: Page, name: string) => page.getByRole('region', { name: 'Which time?' }).getByRole('button', { name, exact: true })
const who = (page: Page, name: string) => page.getByRole('region', { name: 'Who does it' }).getByRole('button', { name })

test('service, day, time, name: kept on its day, by phone, and nothing but that is sent', async ({ page, context, api }) => {
  await calls(page, context, api)
  await expect(page.getByText("For somebody who calls. We don't send them the day and time: tell them yourself.")).toBeVisible()
  await page.getByLabel(/Haircut/).check()
  // Today first, from now on; nobody has to be picked
  await expect(day(page, 'Today')).toHaveAttribute('aria-pressed', 'true')
  await expect(who(page, 'Anyone free')).toHaveAttribute('aria-pressed', 'true')
  await expect(time(page, '10:45 AM')).toHaveCount(0)
  await expect(time(page, '11:15 AM')).toBeVisible()
  await day(page, 'Sat 26 Dec').click()
  await time(page, '5:00 PM').click()
  // The other times fold away, and the name is next
  await expect(page.getByLabel('Their name')).toBeFocused()
  await expect(time(page, '5:15 PM')).toHaveCount(0)
  // No WhatsApp question, no "their number counts": nobody on the phone sees a tick
  await page.getByLabel("Customer's mobile number (optional)").fill('98480 12345')
  await expect(page.getByText(/WhatsApp thank-you/)).toHaveCount(0)
  await expect(page.getByText('Only if you want to call them.', { exact: false })).toBeVisible()
  await page.getByLabel('Their name').fill('Suresh')
  await page.getByRole('button', { name: 'Keep Sat 26 Dec, 5:00 PM with Ravi' }).click()

  await expect(page).toHaveURL(/\/salon\/day\?date=2026-12-26$/)
  await expect(page.getByText("Kept Sat 26 Dec, 5:00 PM with Ravi. We don't send the customer the day and time: tell them yourself.")).toBeVisible()
  await expect(page.getByRole('button', { name: /5:00 PM.*Suresh.*By phone.*Haircut/ })).toBeVisible()
  expect(api.walkInRequests).toEqual([
    { serviceIds: ['v1'], staffId: 'st1', name: 'Suresh', phone: '9848012345', expectedPricePaise: 20000, startAt: at('17:00'), byPhone: true },
  ])
  expect(api.calls.filter((c) => c.path.endsWith('/walk-ins/number'))).toHaveLength(0)
  await page.goto('/salon/bookings')
  await expect(page.getByRole('button', { name: /Suresh.*By phone/ })).toBeVisible()
})

test('one tap gives the time back: no reason asked, nobody told; a tap that opened the card never does it', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  const b = api.addBooking({ kind: 'WALK_IN', byPhone: true, guestName: 'Suresh', customerPhone: '9848012345', customerName: null, bookingNo: null, startsAt: at('17:00') })
  await page.goto('/salon/day?date=2026-12-26')
  await page.getByRole('button', { name: /Suresh/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Suresh' })
  await expect(sheet.getByText('By phone · Booked')).toBeVisible()
  await expect(sheet.getByRole('link', { name: /Call/ })).toHaveAttribute('href', 'tel:+919848012345')
  await expect(sheet.getByRole('button', { name: 'Cancel walk-in' })).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Take it off, free the time' }).click()
  await expect(sheet.getByText('Taken off. The time is free again. Nobody was told.')).toBeVisible()
  expect(b.status).toBe('CANCELLED_BY_SALON')
  expect(api.calls.filter((c) => c.path.endsWith('/cancel')).map((c) => c.body)).toEqual([{ reason: 'Taken off' }])
  // The mark sent for it isn't words for him
  await expect(sheet.getByText(/Reason/)).toHaveCount(0)
})

test('somebody books the time at that very moment: said over the times, who else is free is one tap away; nothing typed is lost', async ({ page, context, api }) => {
  await calls(page, context, api)
  await page.getByLabel(/Haircut/).check()
  await day(page, 'Sat 26 Dec').click()
  await time(page, '5:00 PM').click()
  await page.getByLabel('Their name').fill('Suresh')
  api.phoneTaken = true
  await page.getByRole('button', { name: 'Keep Sat 26 Dec, 5:00 PM with Ravi' }).click()
  await expect(page.getByText("5:00 PM with Ravi isn't free any more. Imran is free then.")).toBeInViewport()
  expect(added(api)).toHaveLength(0)
  await expect(page.getByLabel('Their name')).toHaveValue('Suresh')
  await page.getByRole('button', { name: 'Keep Sat 26 Dec, 5:00 PM with Imran' }).click()
  await expect(page).toHaveURL(/date=2026-12-26$/)
  expect(added(api).map((a) => [a.staffId, a.guestName])).toEqual([['st2', 'Suresh']])
})

test('he asked for Ravi, and Ravi has just been taken: another time of Ravi, the name still there', async ({ page, context, api }) => {
  await calls(page, context, api)
  await page.getByLabel(/Haircut/).check()
  await day(page, 'Sat 26 Dec').click()
  await who(page, 'Ravi').click()
  await time(page, '5:00 PM').click()
  await page.getByLabel('Their name').fill('Suresh')
  api.phoneTaken = true
  await page.getByRole('button', { name: /^Keep Sat 26 Dec, 5:00 PM/ }).click()
  await expect(page.getByText("5:00 PM with Ravi isn't free any more. Pick another time.")).toBeInViewport()
  await expect(time(page, '5:00 PM')).toHaveCount(0)
  await time(page, '5:30 PM').click()
  await expect(page.getByText(/isn't free any more/)).toHaveCount(0)
  await expect(page.getByLabel('Their name')).toHaveValue('Suresh')
  await page.getByRole('button', { name: 'Keep Sat 26 Dec, 5:30 PM with Ravi' }).click()
  await expect.poll(() => added(api).length).toBe(1)
})

test('the owner takes bookings for fewer days meanwhile, on another phone: said, back on days that can be booked, the name still there', async ({ page, context, api }) => {
  await calls(page, context, api)
  await page.getByLabel(/Haircut/).check()
  await day(page, 'Sat 26 Dec').click()
  await time(page, '5:00 PM').click()
  await page.getByLabel('Their name').fill('Suresh')
  api.settings = { ...api.settings, maxDaysAhead: 1 }
  await page.getByRole('button', { name: /^Keep Sat 26 Dec, 5:00 PM/ }).click()
  // It is the day that is gone, not only the time: Today is chosen in its place, and that is said
  const said = page.getByText("Sat 26 Dec can't be booked any more. Today is chosen now.")
  await expect(said).toBeInViewport()
  await expect(page.getByText(/isn't free any more/)).toHaveCount(0)
  await expect(day(page, 'Today')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('region', { name: 'Which day?' }).getByRole('button')).toHaveCount(2)
  expect(added(api)).toHaveLength(0)
  await time(page, '5:00 PM').click()
  await expect(said).toHaveCount(0)
  await expect(page.getByLabel('Their name')).toHaveValue('Suresh')
})

test('fewer days meanwhile, with a day chosen and no time yet: Today comes in its place, and that is said', async ({ page, context, api }) => {
  await calls(page, context, api)
  await page.getByLabel(/Haircut/).check()
  await day(page, 'Sat 26 Dec').click()
  await expect(time(page, '5:00 PM')).toBeVisible()
  api.settings = { ...api.settings, maxDaysAhead: 1 }
  // The next read of that day's times: one more service
  await page.getByLabel(/Beard/).check()
  await expect(page.getByText("Sat 26 Dec can't be booked any more. Today is chosen now.")).toBeInViewport()
  await expect(day(page, 'Today')).toHaveAttribute('aria-pressed', 'true')
  await day(page, 'Tomorrow').click()
  await expect(page.getByText(/can't be booked any more/)).toHaveCount(0)
})

test('the answer is lost on the way: held as it was, and the second tap never makes a second one', async ({ page, context, api }) => {
  await calls(page, context, api)
  await page.getByLabel(/Haircut/).check()
  await time(page, '5:00 PM').click()
  await page.getByLabel('Their name').fill('Suresh')
  api.loseAnswers = 1
  api.loseAnswersOf = /walk-ins$/
  await page.getByRole('button', { name: 'Keep Today, 5:00 PM with Ravi' }).click()
  await expect(page.getByText("We couldn't tell if it was added. Try again: it won't be added twice.")).toBeVisible()
  // Its own time looks taken now: that is this very booking
  await page.waitForTimeout(500)
  await expect(page.getByText(/isn't free any more/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Keep Today, 5:00 PM with Ravi' }).click()
  await expect(page).toHaveURL(/date=2026-12-23$/)
  expect(added(api)).toHaveLength(1)
})

test('a name is needed, and the button leads to it; a full day says so; from the door to the phone nothing ticked or typed is lost', async ({ page, context, api }) => {
  for (const s of ['st1', 'st2']) api.addBooking({ kind: 'BLOCK', blockType: 'LEAVE', status: 'BLOCKED', staffId: s, startsAt: at('00:00', '2026-12-24'), endsAt: at('00:00', '2026-12-25'), serviceIds: [] })
  await calls(page, context, api)
  await page.getByLabel(/Haircut/).check()
  await day(page, 'Tomorrow').click()
  await expect(page.getByText('No free time that day. Try another day.')).toBeVisible()
  await day(page, 'Today').click()
  await time(page, '5:00 PM').click()
  await page.getByRole('button', { name: 'Another time' }).focus()
  await page.getByRole('button', { name: /^Keep Today/ }).click()
  await expect(page.getByLabel('Their name')).toBeFocused()
  expect(api.walkInRequests).toHaveLength(0)
  await page.getByLabel('Their name').fill('Suresh')
  await page.getByRole('button', { name: 'At the door' }).click()
  await expect(page.getByLabel(/Haircut/)).toBeChecked()
  await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
  await expect(page.getByLabel("Customer's name (optional)")).toHaveValue('Suresh')
  await page.getByRole('button', { name: 'Start now with Ravi' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(api.walkInRequests[0]).not.toHaveProperty('byPhone')
})

test('the price is that of the time picked, before it the usual one; changed meanwhile, the new one is said', async ({ page, context, api }) => {
  api.offerNow = { serviceIds: ['v1'], percentOff: 20 }
  await calls(page, context, api)
  await page.getByLabel(/Haircut/).check()
  const total = page.getByRole('status', { name: 'Total' })
  await expect(total).toContainText('₹200')
  await day(page, 'Sat 26 Dec').click()
  await time(page, '5:00 PM').click()
  await expect(total).toContainText('₹160')
  expect(api.calls.filter((c) => c.path.endsWith('/walk-ins/prices')).at(-1)?.body).toEqual({ at: at('17:00') })
  await page.getByLabel('Their name').fill('Suresh')
  api.offerNow = null
  await page.getByRole('button', { name: /^Keep Sat/ }).click()
  await expect(page.getByText("The price at that time changed just now: it's ₹200. Tap the button again.")).toBeVisible()
  await page.getByRole('button', { name: /^Keep Sat/ }).click()
  await expect.poll(() => added(api).length).toBe(1)
})

test('a barber who may add walk-ins writes one down and takes it off again; the number is not shown to him', async ({ page, context, api }) => {
  await calls(page, context, api, 'BARBER')
  await page.getByLabel(/Haircut/).check()
  await who(page, 'Ravi').click()
  await time(page, '5:00 PM').click()
  await page.getByLabel('Their name').fill('Suresh')
  await page.getByLabel("Customer's mobile number (optional)").fill('98480 12345')
  await page.getByRole('button', { name: /^Keep Today/ }).click()
  await page.getByRole('button', { name: /Suresh.*By phone/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Suresh' })
  await expect(sheet.getByRole('link', { name: /Call/ })).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Take it off, free the time' }).click()
  await expect.poll(() => added(api)[0].status).toBe('CANCELLED_BY_SALON')
})

test('they come: Start without a code; too late: as a walk-in, with the name', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  const now = Date.now()
  api.addBooking({ kind: 'WALK_IN', byPhone: true, guestName: 'Suresh', customerPhone: null, customerName: null, bookingNo: null, startsAt: new Date(now + 5 * 60_000).toISOString() })
  api.addBooking({ kind: 'WALK_IN', byPhone: true, guestName: 'Mahesh', customerPhone: null, customerName: null, bookingNo: null, staffId: 'st2', startsAt: new Date(now - 12 * 60_000).toISOString() })
  await page.goto('/salon/day')
  await page.getByRole('button', { name: /Suresh/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByRole('dialog').getByText('Started.')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /Mahesh/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Add as walk-in' }).click()
  await expect(page.getByLabel("Customer's name (optional)")).toHaveValue('Mahesh')
})

test('the caller comes late: the number comes along with the name, so the visit counts and a reward is found', async ({ page, context, api }) => {
  api.growPro.pro.numbers['9848012345'] = { count: 0, reward: 50 }
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  api.onPlan('PRO')
  api.addBooking({ kind: 'WALK_IN', byPhone: true, guestName: 'Mahesh', customerPhone: '9848012345', customerName: null, bookingNo: null, startsAt: new Date(Date.now() - 12 * 60_000).toISOString() })
  await page.goto('/salon/day')
  await page.getByRole('button', { name: /Mahesh/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Add as walk-in' }).click()
  await expect(page.getByLabel("Customer's name (optional)")).toHaveValue('Mahesh')
  await expect(page.getByLabel("Customer's mobile number (optional)")).toHaveValue('9848012345')
  await expect(page.getByText('Loyalty reward: 50% off this visit.')).toBeVisible()
  // Never in the address
  expect(page.url()).not.toContain('98480')
  await page.getByRole('button', { name: /^Start now with/ }).click()
  await expect.poll(() => api.walkInRequests.length).toBe(1)
  expect(api.walkInRequests[0]).toMatchObject({ name: 'Mahesh', phone: '9848012345' })
})

test('back from another step, "Take it off" comes right under the finger: a tap in its first half second does nothing', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  const b = api.addBooking({ kind: 'WALK_IN', byPhone: true, guestName: 'Suresh', customerPhone: null, customerName: null, bookingNo: null, startsAt: at('17:00') })
  await page.goto('/salon/day?date=2026-12-26')
  await page.getByRole('button', { name: /Suresh/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Suresh' })
  const off = sheet.getByRole('button', { name: 'Take it off, free the time' })
  await expect(page.locator('[data-opening]')).toHaveCount(0)
  const box = (await off.boundingBox())!
  await sheet.getByRole('button', { name: 'Give to someone else' }).click()
  await expect(off).toHaveCount(0)
  // Back, and a tap where the button comes, in the same moment (the page's own clicks: Playwright would wait the half second out)
  await page.evaluate(async ([x, y]) => {
    ;[...document.querySelectorAll<HTMLElement>('[role=dialog] button')].find((el) => el.textContent === 'Back')!.click()
    await new Promise(requestAnimationFrame)
    const el = [...document.querySelectorAll<HTMLElement>('[role=dialog] button')].find((e) => e.textContent === 'Take it off, free the time')!
    for (const type of ['pointerdown', 'pointerup', 'click']) el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y }))
  }, [box.x + 5, box.y + 5])
  await page.waitForTimeout(300)
  expect(api.calls.filter((c) => c.path.endsWith('/cancel'))).toHaveLength(0)
  expect(b.status).toBe('CONFIRMED')
  await off.click()
  await expect.poll(() => b.status).toBe('CANCELLED_BY_SALON')
})

test("today's live server: a walk-in as before, and no phone", async ({ page, context, api }) => {
  api.growPro.pro.beforeSwitch = true
  await atSalon(page, context, api)
  await page.getByRole('button', { name: /^\+ Walk-in/ }).click()
  await page.getByLabel(/Haircut/).check()
  await expect(page.getByRole('button', { name: /Ravi.*Free now/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'On the phone' })).toHaveCount(0)
  await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
  await page.getByRole('button', { name: 'Start now with Ravi' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(api.walkInRequests).toHaveLength(1)
})

/** Saturday 26 December on Today: an owner looks how full it is before he answers. */
async function saturday(page: Page, context: BrowserContext, api: MockApi, role: Role = 'OWNER') {
  for (const s of api.staff) s.hours = HOURS
  await signedIn(context, api)
  api.approvedSalon(role)
  await page.goto('/salon/day?date=2026-12-26')
  await expect(page.getByRole('heading', { name: 'Sat 26 Dec' })).toBeVisible()
}
const phoneButton = (page: Page) => page.getByRole('button', { name: '+ Phone booking' })

test('looking at Saturday: "+ Phone booking" beside "Add break" opens with that day; today has none, nor a day customers cannot book', async ({ page, context, api }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  // A full day, longer than the screen
  for (let i = 0; i < 12; i++) api.addBooking({ staffId: i % 2 ? 'st2' : 'st1', startsAt: at(`${10 + Math.floor(i / 2)}:00`), customerName: `Guest ${i}` })
  await saturday(page, context, api)
  const [a, b] = [(await phoneButton(page).boundingBox())!, (await page.getByRole('button', { name: 'Add break' }).boundingBox())!]
  expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1)
  await phoneButton(page).click()
  await expect(page.getByRole('heading', { name: 'New phone booking' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'On the phone' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel(/Haircut/).check()
  await expect(day(page, 'Sat 26 Dec')).toHaveAttribute('aria-pressed', 'true')
  await expect(day(page, 'Sat 26 Dec')).toBeInViewport()
  await time(page, '5:00 PM').click()
  await page.getByLabel('Their name').fill('Suresh')
  await page.getByRole('button', { name: 'Keep Sat 26 Dec, 5:00 PM with Ravi' }).click()
  await expect(page.getByRole('button', { name: /5:00 PM.*Suresh.*By phone/ })).toBeVisible()
  expect(added(api).map((x) => x.startsAt)).toEqual([at('17:00')])
  // What to tell the caller is in sight, once: not again after a reload
  await expect(page.getByText(/^Kept Sat 26 Dec/)).toBeInViewport({ ratio: 1 })
  await page.reload()
  await expect(page.getByRole('button', { name: /Suresh/ })).toBeVisible()
  await expect(page.getByText(/^Kept Sat 26 Dec/)).toHaveCount(0)
  // Today it is behind + Walk-in; 14 days ahead is the last day customers can book here
  await page.goto('/salon/day')
  await expect(page.getByRole('button', { name: /^\+ Walk-in/ })).toBeVisible()
  await expect(phoneButton(page)).toHaveCount(0)
  await page.goto('/salon/day?date=2027-01-06')
  await expect(phoneButton(page)).toBeVisible()
  await page.getByRole('button', { name: 'Next day' }).click()
  await expect(page.getByRole('heading', { name: 'Thu 7 Jan' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add break' })).toBeVisible()
  await expect(phoneButton(page)).toHaveCount(0)
  // At the door is still there, one tap away, with its own title
  await page.goto('/salon/day?date=2026-12-26')
  await phoneButton(page).click()
  await page.getByRole('button', { name: 'At the door' }).click()
  await expect(page.getByRole('heading', { name: 'New walk-in' })).toBeVisible()
})

test('"+ Phone booking" is there for a barber who may add walk-ins, and for nobody else, nor with today\'s live server', async ({ page, context, api }) => {
  await saturday(page, context, api, 'BARBER')
  await expect(page.getByText('Imran').first()).toBeVisible()
  await expect(phoneButton(page)).toHaveCount(0)
  api.walkIns = true
  await page.reload()
  await expect(phoneButton(page)).toBeVisible()
  api.growPro.pro.beforeSwitch = true
  await page.reload()
  await expect(page.getByText('Imran').first()).toBeVisible()
  await expect(phoneButton(page)).toHaveCount(0)
})

test('twenty services: after the tick "Choose day and time" brings "Which day?" up; a time picked, and the button is the last one', async ({ page, context, api }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  for (let i = 0; i < 17; i++) {
    api.services.push({ ...api.services[0], id: `x${i}`, name: `Facial ${i + 1}` })
    for (const s of api.staff) (s.serviceIds as string[]).push(`x${i}`)
  }
  await calls(page, context, api)
  const choose = page.getByRole('button', { name: 'Choose day and time' })
  await expect(choose).toHaveCount(0)
  await page.getByLabel(/Haircut/).check()
  await expect(page.getByText('Which day?')).not.toBeInViewport()
  await choose.click()
  const title = page.getByText('Which day?')
  await expect(title).toBeInViewport()
  // Right under the header, with the days and the first times on the same screen
  await expect.poll(async () => (await title.boundingBox())!.y).toBeLessThan(140)
  await expect(time(page, '11:15 AM')).toBeInViewport()
  await time(page, '5:00 PM').click()
  await expect(choose).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Keep Today, 5:00 PM/ })).toBeVisible()
  await page.getByRole('button', { name: 'Another time' }).click()
  await expect(choose).toBeVisible()
})

test('midnight passes while he is on the phone: the day he picked stays that day, and "Today" is the new one', async ({ page, context, api }) => {
  const start = Date.parse('2026-12-23T23:57:00+05:30')
  await page.clock.install({ time: start })
  api.nowMs = start
  await calls(page, context, api)
  await page.getByLabel(/Haircut/).check()
  await expect(page.getByText('No free time that day. Try another day.')).toBeVisible()
  await day(page, 'Tomorrow').click()
  await time(page, '5:00 PM').click()
  await page.getByLabel('Their name').fill('Suresh')
  await expect(page.getByRole('button', { name: /^Keep Thu 24 Dec, 5:00 PM/ })).toBeVisible()
  api.nowMs = Date.parse('2026-12-24T00:00:02+05:30')
  await page.clock.runFor(182_000)
  // The same time, by its new name; nothing typed is lost
  await expect(page.getByRole('button', { name: /^Keep Today, 5:00 PM/ })).toBeVisible()
  await expect(day(page, 'Today')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('region', { name: 'Which day?' }).getByRole('button', { name: /23 Dec/ })).toHaveCount(0)
  await expect(page.getByLabel('Their name')).toHaveValue('Suresh')
  await page.getByRole('button', { name: /^Keep Today, 5:00 PM/ }).click()
  await expect.poll(() => added(api).map((x) => x.startsAt)).toEqual([at('17:00', '2026-12-24')])
})

test('midnight passes with "Today" chosen: a moment later the times are the new day\'s, under the new "Today"', async ({ page, context, api }) => {
  const start = Date.parse('2026-12-23T23:59:50+05:30')
  await page.clock.install({ time: start })
  api.nowMs = start
  await calls(page, context, api)
  await page.getByLabel(/Haircut/).check()
  await expect(page.getByText('No free time that day. Try another day.')).toBeVisible()
  api.nowMs = Date.parse('2026-12-24T00:00:02+05:30')
  await page.clock.runFor(12_000)
  await expect(time(page, '5:00 PM')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Which day?' }).getByRole('button').nth(1)).toHaveText('Tomorrow')
})

test('fifty people and thirty days: the day he came from is in sight, names on one line, and the times right under them', async ({ page, context, api }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  api.settings = { ...api.settings, maxDaysAhead: 30 }
  while (api.staff.length < 50) api.staff.push({ ...api.staff[0], id: `st${api.staff.length + 1}`, name: `Venkata Satyanarayana ${api.staff.length + 1}` })
  await saturday(page, context, api)
  await page.goto('/salon/day?date=2027-01-22')
  await phoneButton(page).click()
  await page.getByLabel(/Haircut/).check()
  await page.getByRole('button', { name: 'Choose day and time' }).click()
  const last = day(page, 'Fri 22 Jan')
  await expect(last).toHaveAttribute('aria-pressed', 'true')
  await expect(last).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('region', { name: 'Which day?' }).getByRole('button')).toHaveCount(31)
  await expect(time(page, '10:00 AM')).toBeInViewport()
  const names = page.getByRole('region', { name: 'Who does it' })
  expect((await names.boundingBox())!.height).toBeLessThan(110)
  await names.getByRole('button', { name: 'Venkata Satyanarayana 50' }).click()
  await time(page, '5:00 PM').click()
  await page.getByLabel('Their name').fill('Suresh')
  await page.getByRole('button', { name: 'Keep Fri 22 Jan, 5:00 PM with Venkata Satyanarayana 50' }).click()
  await expect.poll(() => added(api).map((x) => x.staffId)).toEqual(['st50'])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})

for (const lang of ['en', 'hi', 'te', 'ta', 'kn', 'mr']) {
  test(`at 360 px with 130% text in ${lang}: nothing runs past the edge, and the button is whole`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await context.addInitScript((l) => localStorage.setItem('language', l), lang)
    for (const s of api.staff) s.hours = HOURS
    api.staff[1].name = 'Venkata Satyanarayana'
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    await page.goto('/salon/walk-in')
    await page.addStyleTag({ content: 'html { font-size: 130% }' })
    await page.getByRole('button', { name: text(lang, 'day.onPhone'), exact: true }).click()
    await page.getByRole('checkbox').first().check()
    await page.getByRole('region', { name: text(lang, 'day.barber') }).getByRole('button').nth(2).click()
    const slots = page.getByRole('region', { name: text(lang, 'day.phoneTime') }).getByRole('button')
    await expect(slots.nth(20)).toBeVisible()
    expect(await slots.evaluateAll((all) => all.filter((b) => b.scrollWidth > b.clientWidth + 1).length)).toBe(0)
    await slots.nth(20).click()
    await expect(page.locator('#guest-name')).toBeFocused()
    await expect(page.locator('#guest-name')).toBeInViewport()
    const past = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    expect(past).toBeLessThanOrEqual(0)
    const keep = page.locator('button.bg-action').last()
    await expect(keep).toBeInViewport({ ratio: 1 })
    // However many lines its words take: at least 8 px free over and under them (Padma's 4)
    const room = await keep.evaluate((el) => {
      const words = document.createRange()
      words.selectNodeContents(el)
      const [box, w] = [el.getBoundingClientRect(), words.getBoundingClientRect()]
      return Math.min(w.top - box.top, box.bottom - w.bottom)
    })
    expect(room).toBeGreaterThanOrEqual(8)
  })

  test(`"+ Phone booking" and "Choose day and time" at 360 px with 130% text in ${lang}: whole, nothing past the edge`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await context.addInitScript((l) => localStorage.setItem('language', l), lang)
    for (const s of api.staff) s.hours = HOURS
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    await page.goto('/salon/day?date=2026-12-26')
    const button = page.getByRole('button', { name: text(lang, 'day.addPhone'), exact: true })
    await expect(button).toBeVisible()
    const whole = (b: typeof button) => b.evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight)
    for (const size of ['100%', '130%']) {
      await page.evaluate((s) => { document.documentElement.style.fontSize = s }, size)
      expect(await whole(button)).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    }
    await button.click()
    await expect(page.getByRole('heading', { name: text(lang, 'day.phoneTitle') })).toBeVisible()
    await page.getByRole('checkbox').first().check()
    const choose = page.getByRole('button', { name: text(lang, 'day.phoneChooseTime'), exact: true })
    await expect(choose).toBeInViewport({ ratio: 1 })
    expect(await whole(choose)).toBe(true)
  })
}
