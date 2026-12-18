import type { Page } from '@playwright/test'
import { addDays, istInstant, todayIst, type MockApi } from './mockApi'
import { atSalon, expect, signedIn, test } from './helpers'

// Stream B (Varun): Barbers' week (R01–R06) and leave requests (L01–L04), against e2e/growPro/rosterMock.ts, which
// answers as backend feat/grow-pro docs/grow-pro/api.md §3. The trial (approvedSalon) is Pro, so it has Barbers' week.

/** The Monday of a date's week (weeks start Monday 00:00 India time) */
function mondayOf(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return addDays(date, -((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7))
}
/** "Mon 14 Dec", as the screen writes a day in English */
function short(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const at = new Date(Date.UTC(y, m - 1, d, 6))
  return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][at.getUTCDay()]} ${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`
}
const shifts = (days: number[], ...times: Array<[string, string]>) => days.flatMap((weekday) => times.map(([start, end]) => ({ weekday, start, end })))

/**
 * The design's salon: open Monday to Saturday (Sunday its weekly closed day); Raju 10–8 (off Wednesday), Imran two
 * shifts (off Tuesday; st2, who signs in as the barber), Suresh 12–9 (off Friday).
 */
function designSalon(api: MockApi) {
  api.hours = [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, open: '09:00', close: '22:00' }))
  const base = { active: true, serviceIds: ['v1', 'v2'], loginPhone: null, photoFileId: null, version: 0, invitedPhone: null }
  api.staff = [
    { ...base, id: 'st1', name: 'Raju', hours: shifts([1, 2, 4, 5, 6], ['10:00', '20:00']) },
    { ...base, id: 'st2', name: 'Imran', hours: shifts([1, 3, 4, 5, 6], ['10:00', '14:00'], ['17:00', '21:00']), loginPhone: api.role === 'BARBER' ? api.user.phone : '9000000002' },
    { ...base, id: 'st3', name: 'Suresh', hours: shifts([1, 2, 3, 4, 6], ['12:00', '21:00']) },
  ]
}
function block(api: MockApi, staffId: string, type: 'LEAVE' | 'BREAK', startsAt: string, endsAt: string) {
  api.appointments.push({ id: `x${api.appointments.length + 1}`, kind: 'BLOCK', blockType: type, staffId, status: 'BLOCKED', startsAt, endsAt, services: [], startedAt: null, startedWithCode: null, bookingNo: null, customerName: null, guestName: null, cancelReason: null, closureId: null, createdBy: 'u1' })
}
const dayCard = (page: Page, date: string) => page.getByRole('link', { name: new RegExp(`^${short(date)}`) })

test('R01: this week, a card per day: two shifts, Off, breaks, Leave, Closed, Today, the busy line; a card opens that day', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  designSalon(api)
  const mon = mondayOf(todayIst())
  block(api, 'st1', 'BREAK', istInstant(addDays(mon, 1), '13:00'), istInstant(addDays(mon, 1), '13:30'))
  block(api, 'st3', 'LEAVE', istInstant(addDays(mon, 5), '00:00'), istInstant(addDays(mon, 6), '00:00'))
  api.growPro.roster.busy = { day: 'SATURDAY', from: '17:00', to: '19:00', working: 2, total: 3 }
  await page.goto('/setup')
  await page.getByRole('link', { name: /Barbers' week.*Who works which day/ }).click()

  await expect(page.getByRole('heading', { name: "Barbers' week" })).toBeVisible()
  await expect(page.getByText('This week', { exact: true })).toBeVisible()
  await expect(page.getByText(`${short(mon)} – ${short(addDays(mon, 6))}`)).toBeVisible()
  await expect(page.getByText('Saturday 5:00 PM–7:00 PM is your busiest time. Only 2 of your 3 barbers work then.')).toBeVisible()
  await expect(page.locator('main a[href^="/salon/day?date="]')).toHaveCount(7)

  const monday = dayCard(page, mon)
  await expect(monday).toContainText('Raju10:00 AM–8:00 PM')
  await expect(monday).toContainText('Imran10:00 AM–2:00 PM, 5:00 PM–9:00 PM')
  await expect(dayCard(page, addDays(mon, 1))).toContainText('Raju10:00 AM–8:00 PM · 1 break')
  await expect(dayCard(page, addDays(mon, 1))).toContainText('ImranOff')
  await expect(dayCard(page, addDays(mon, 5))).toContainText('SureshLeave')
  await expect(dayCard(page, addDays(mon, 6))).toContainText('Closed')
  await expect(dayCard(page, addDays(mon, 6))).not.toContainText('Raju')
  await expect(dayCard(page, todayIst())).toContainText('Today')

  await dayCard(page, addDays(mon, 2)).click()
  await expect(page).toHaveURL(new RegExp(`/salon/day\\?date=${addDays(mon, 2)}$`))
})

test('R04, R05: › next week, ‹ last week (only Leave and breaks), a holiday is Closed; the ends grey; Back keeps the week', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  designSalon(api)
  const mon = mondayOf(todayIst())
  const last = addDays(mon, -7)
  block(api, 'st1', 'BREAK', istInstant(addDays(last, 1), '13:00'), istInstant(addDays(last, 1), '13:30'))
  block(api, 'st1', 'BREAK', istInstant(addDays(last, 1), '16:00'), istInstant(addDays(last, 1), '16:15'))
  block(api, 'st3', 'LEAVE', istInstant(addDays(last, 4), '00:00'), istInstant(addDays(last, 5), '00:00'))
  api.closures = [{ closureId: 'c1', date: addDays(mon, 7 + 4), barbers: 0 }]
  await page.goto('/salon/week')

  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(page.getByText('Next week', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`monday=${addDays(mon, 7)}`))
  await expect(dayCard(page, addDays(mon, 11))).toContainText('Closed')

  await page.getByRole('button', { name: 'Previous week' }).click()
  await page.getByRole('button', { name: 'Previous week' }).click()
  await expect(page.getByText('Last week', { exact: true })).toBeVisible()
  await expect(dayCard(page, addDays(last, 1))).toContainText('Raju2 breaks')
  // Who was off isn't known for a past week (backend #114): only leave and breaks
  await expect(page.getByRole('main')).not.toContainText('Off')
  await expect(dayCard(page, addDays(last, 4))).toContainText('SureshLeave')
  // Weekly hours keep no history: no times in a past week
  await expect(page.getByRole('main')).not.toContainText('AM–')

  // A day of last week on Today, and Back to the same week
  await dayCard(page, addDays(last, 2)).click()
  await expect(page).toHaveURL(new RegExp(`date=${addDays(last, 2)}`))
  await page.goBack()
  await expect(page.getByText('Last week', { exact: true })).toBeVisible()

  // 12 weeks back, then the arrow is greyed; the range is read out
  await page.goto(`/salon/week?monday=${addDays(mon, -7 * 12)}`)
  await expect(page.getByText(`${short(addDays(mon, -84))} – ${short(addDays(mon, -78))}`)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Previous week' })).toBeDisabled()
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: short(addDays(mon, -84)) })).toBeVisible()
  // The last Monday within 90 days: › greyed
  const latest = mondayOf(addDays(todayIst(), 90))
  await page.goto(`/salon/week?monday=${latest}`)
  await expect(page.getByText(short(latest), { exact: false }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next week' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Previous week' })).toBeEnabled()
})

test('24a: open Sunday 11:59 PM, look again at Monday 12:01 AM India time: "This week" is the new week', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  designSalon(api)
  const sunday = addDays(mondayOf(todayIst()), 6)
  const before = new Date(istInstant(sunday, '23:59'))
  await page.clock.install({ time: before })
  api.nowMs = before.getTime()
  await page.goto('/salon/week')
  await expect(page.getByText(`${short(addDays(sunday, -6))} – ${short(sunday)}`)).toBeVisible()
  await expect(dayCard(page, sunday)).toContainText('Today')

  api.nowMs = before.getTime() + 2 * 60_000
  await page.clock.runFor(2 * 60_000)
  await expect(page.getByText(`${short(addDays(sunday, 1))} – ${short(addDays(sunday, 7))}`)).toBeVisible()
  await expect(page.getByText('This week', { exact: true })).toBeVisible()
  await expect(dayCard(page, addDays(sunday, 1))).toContainText('Today')
  await expect(page.getByRole('button', { name: 'Previous week' })).toBeEnabled()
})

test('R02, R03: the owner approves a request; bookings in the way first (nothing saved), then the leave shows on its days', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  designSalon(api)
  api.hours = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, open: '09:00', close: '22:00' }))
  api.staff[0].hours = shifts([1, 2, 3, 4, 5, 6, 7], ['10:00', '20:00'])
  const first = addDays(todayIst(), 3)
  api.growPro.roster.ask('st1', 'Raju', first, addDays(first, 2))
  const booked = api.addBooking({ startsAt: istInstant(addDays(first, 1), '11:00'), staffId: 'st1' })
  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /Barbers' week/ })).toContainText('1 leave request to answer')
  await page.getByRole('link', { name: /Barbers' week/ }).click()

  await expect(page.getByText('Raju asks for leave')).toBeVisible()
  await expect(page.getByText(`${short(first)} to ${short(addDays(first, 2))} (3 days)`)).toBeVisible()
  await expect(page.getByText(`Asked ${short(todayIst())}`)).toBeVisible()
  await page.getByRole('button', { name: 'Approve' }).click()
  await expect(page.getByText('1 already booked in this time')).toBeVisible()
  await expect(page.getByText(/Give these to another barber or cancel them/)).toBeVisible()
  expect(api.appointments.filter((a) => a.blockType === 'LEAVE')).toHaveLength(0)
  expect(api.growPro.roster.requests[0].status).toBe('WAITING')

  // Moved to another barber on the day board; then Approve again
  booked.staffId = 'st3'
  await page.getByRole('button', { name: 'Approve' }).click()
  await expect(page.getByText('Leave saved for Raju. They get a message.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0)
  expect(api.growPro.roster.sent.at(-1)).toEqual({ to: 'st1', type: 'SALON_LEAVE_APPROVED', url: '/salon/leave' })
  if (mondayOf(first) !== mondayOf(todayIst())) await page.getByRole('button', { name: 'Next week' }).click()
  await expect(dayCard(page, first)).toContainText('RajuLeave')

  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /Barbers' week/ })).toContainText('Who works which day')
})

test('R06 and Say no: a request taken back meanwhile says so; Say no tells the barber; the next request comes after', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  designSalon(api)
  const first = addDays(todayIst(), 10)
  const raju = api.growPro.roster.ask('st1', 'Raju', first, first)
  api.growPro.roster.ask('st3', 'Suresh', addDays(first, 1), addDays(first, 4))
  await page.goto('/salon/week')
  await expect(page.getByText('Raju asks for leave')).toBeVisible()
  await expect(page.getByText('Suresh asks for leave')).toHaveCount(0)

  raju.status = 'TAKEN_BACK'
  await page.getByRole('button', { name: 'Approve' }).click()
  await expect(page.getByText('Raju took this request back.')).toBeVisible()
  expect(api.appointments.filter((a) => a.blockType === 'LEAVE')).toHaveLength(0)

  await expect(page.getByText('Suresh asks for leave')).toBeVisible()
  await expect(page.getByText(`${short(addDays(first, 1))} to ${short(addDays(first, 4))} (4 days)`)).toBeVisible()
  await page.getByRole('button', { name: 'Say no' }).click()
  await expect(page.getByText("Suresh gets a message that it's a no.")).toBeVisible()
  expect(api.growPro.roster.sent.at(-1)).toEqual({ to: 'st3', type: 'SALON_LEAVE_DECLINED', url: '/salon/leave' })
})

test('offline: the week can be tried again; an answer that fails keeps the request on screen', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  designSalon(api)
  api.growPro.roster.ask('st1', 'Raju', addDays(todayIst(), 2), addDays(todayIst(), 2))
  await page.route('**/api/v1/salon/week*', (route) => route.abort('internetdisconnected'))
  await page.goto('/salon/week')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible({ timeout: 20_000 })
  await page.unroute('**/api/v1/salon/week*')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('Raju asks for leave')).toBeVisible()

  await page.route('**/api/v1/salon/leave-requests/*/approve', (route) => route.abort('internetdisconnected'))
  await page.getByRole('button', { name: 'Approve' }).click()
  await expect(page.getByText(/offline/i)).toBeVisible()
  await expect(page.getByText('Raju asks for leave')).toBeVisible()
  expect(api.growPro.roster.requests[0].status).toBe('WAITING')
})

test('25: no barbers yet: today’s empty state and Add barbers', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.staff = []
  await page.goto('/salon/week')
  await expect(page.getByText('No barbers yet')).toBeVisible()
  await page.getByRole('link', { name: 'Add barbers' }).click()
  await expect(page).toHaveURL(/\/setup\/staff$/)
})

test('26 and helpers: a barber who switched off "Working here" isn’t listed; a helper sees the week, no requests to answer', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'HELPER')
  designSalon(api)
  api.staff[2].active = false
  api.growPro.roster.ask('st1', 'Raju', addDays(todayIst(), 2), addDays(todayIst(), 2))
  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /Barbers' week/ })).toContainText('Who works which day')
  await page.getByRole('link', { name: /Barbers' week/ }).click()
  await expect(dayCard(page, mondayOf(todayIst()))).toContainText('Raju')
  await expect(page.getByRole('main')).not.toContainText('Suresh')
  await expect(page.getByText('Raju asks for leave')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0)
})

test('Start: no Barbers’ week row, its address goes home', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  // The trial's Today reads the week for its leave-requests card: wait for that read before the salon drops to Start
  await expect.poll(() => api.calls.some((c) => c.path.startsWith('/api/v1/salon/week'))).toBe(true)
  api.onPlan('START')
  // From here on Start: the week is never read
  const before = api.calls.length
  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /Services and prices/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Barbers' week/ })).toHaveCount(0)
  await page.goto('/salon/week')
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  await expect(page.getByRole('link', { name: /leave request/ })).toHaveCount(0)
  expect(api.calls.slice(before).filter((c) => c.path.startsWith('/api/v1/salon/week'))).toHaveLength(0)
})

// ---------- the barber: Ask for leave (L01–L04) ----------

test('L01–L04: Ask for leave beside Add break; too long; sent and waiting on Today (one at a time); take back', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'BARBER')
  const actions = page.getByRole('button', { name: 'Add break' }).locator('..')
  await expect(actions.getByRole('button', { name: 'Ask for leave' })).toBeVisible()
  await page.getByRole('button', { name: 'Ask for leave' }).click()
  await expect(page).toHaveURL(/\/salon\/leave$/)
  await expect(page.getByRole('heading', { name: 'Ask for leave' })).toBeVisible()
  await expect(page.getByText('The owner says yes or no. Until they say yes, customers can still book you on these days.')).toBeVisible()
  await expect(page.getByText(/reason/i)).toHaveCount(0)

  const first = addDays(todayIst(), 5)
  await page.getByLabel('First day').fill(first)
  await page.getByLabel('Last day').fill(addDays(first, 30))
  await page.getByRole('button', { name: 'Send to the owner' }).click()
  await expect(page.locator('#leave-to-error')).toHaveText('Leave can be at most 30 days at a time.')
  expect(api.growPro.roster.requests).toHaveLength(0)

  await page.getByLabel('Last day').fill(addDays(first, 2))
  await page.getByRole('button', { name: 'Send to the owner' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  await expect(page.getByText('Sent to the owner. You get a message when they answer.')).toBeVisible()
  await expect(page.getByText(`You asked for leave ${short(first)} to ${short(addDays(first, 2))}. Waiting for the owner.`)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ask for leave' })).toHaveCount(0)
  expect(api.growPro.roster.requests[0]).toMatchObject({ staffId: 'st2', from: first, to: addDays(first, 2), status: 'WAITING' })
  expect(api.growPro.roster.sent).toEqual([{ to: 'OWNER', type: 'SALON_LEAVE_REQUESTED', url: '/salon/week' }])
  expect(api.calls.find((c) => c.method === 'POST' && c.path === '/api/v1/salon/leave-requests')?.body).toEqual({ from: first, to: addDays(first, 2) })

  // One at a time: the screen itself says so, with the waiting card
  await page.goto('/salon/leave')
  await expect(page.getByText('One request at a time: take back the one you sent to ask for other days.')).toBeVisible()
  await page.goto('/salon/day')
  await expect(page.getByText('Sent to the owner.')).toHaveCount(0)   // said once

  await page.getByRole('button', { name: 'Take back request' }).click()
  await expect(page.getByRole('button', { name: 'Ask for leave' })).toBeVisible()
  expect(api.growPro.roster.requests[0].status).toBe('TAKEN_BACK')
})

test('the barber: the owner’s answer is said on Ask for leave; a request closed when the salon dropped to Start', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'BARBER')
  const first = addDays(todayIst(), 4)
  const r = api.growPro.roster.ask('st2', 'Imran', first, addDays(first, 1))
  r.status = 'APPROVED'
  await page.goto('/salon/leave')
  await expect(page.getByText('Your leave is approved')).toBeVisible()
  await expect(page.getByText(`${short(first)} to ${short(addDays(first, 1))} (2 days)`)).toBeVisible()

  // Another waiting one, then the salon goes to Start: the request closes, the button and the screen go
  api.growPro.roster.ask('st2', 'Imran', addDays(first, 10), addDays(first, 10))
  api.onPlan('START')
  await page.goto('/salon/day')
  await expect(page.getByRole('button', { name: 'Add break' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ask for leave' })).toHaveCount(0)
  await page.goto('/salon/leave')
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  // Back on Grow: the closed request is said
  api.onPlan('GROW')
  await page.goto('/salon/leave')
  await expect(page.getByText('Your leave request was closed. Ask the owner.')).toBeVisible()
  expect(api.growPro.roster.sent.at(-1)).toEqual({ to: 'st2', type: 'SALON_LEAVE_CLOSED', url: '/salon/leave' })
})

test('31: a request whose days passed while waiting lapses; the barber is told and can ask again', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'BARBER')
  api.growPro.roster.ask('st2', 'Imran', addDays(todayIst(), -3), addDays(todayIst(), -1))
  await page.goto('/salon/leave')
  await expect(page.getByLabel('First day')).toBeVisible()
  await expect(page.getByText("Your leave request wasn't answered in time. Ask the owner.")).toBeVisible()
  expect(api.growPro.roster.requests[0].status).toBe('LAPSED')
  expect(api.growPro.roster.sent).toEqual([{ to: 'st2', type: 'SALON_LEAVE_LAPSED', url: '/salon/leave' }])
})

test('a barber never reads the week: no Salon tab row, /salon/week goes home', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'BARBER')
  await page.goto('/salon/week')
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  expect(api.calls.filter((c) => c.path.startsWith('/api/v1/salon/week'))).toHaveLength(0)
})

// ---------- 360 / 390 / 412 px, 130% text, en / te / hi: nothing cut, a time range on one line, 48 px taps ----------

for (const lang of ['en', 'te', 'hi'] as const) {
  for (const width of [360, 390, 412]) {
    test(`${lang} at ${width} px with 130% text: Barbers' week and Ask for leave run past no edge`, async ({ page, context, api }) => {
      await page.setViewportSize({ width, height: 800 })
      await signedIn(context, api)
      await context.addInitScript((l) => {
        localStorage.setItem('language', l)
        document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
      }, lang)
      api.approvedSalon('OWNER')
      designSalon(api)
      api.growPro.roster.busy = { day: 'SATURDAY', from: '17:00', to: '19:00', working: 2, total: 3 }
      api.growPro.roster.ask('st1', 'Raju', addDays(todayIst(), 7), addDays(todayIst(), 9))
      const past = () => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)))
      await page.goto('/salon/week')
      await expect(page.locator('main li').first()).toBeVisible()
      expect(await past()).toEqual([])
      // Every time range stays on one line (two shifts wrap between them, never inside one)
      const broken = await page.evaluate(() =>
        [...document.querySelectorAll('main li .whitespace-nowrap')].filter((e) => e.getClientRects().length > 1 || e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).lineHeight) * 1.5).map((e) => e.textContent))
      expect(broken).toEqual([])
      // Tap targets at least 48 px
      for (const b of await page.locator('main button, main a[href^="/salon/day"]').all()) {
        const box = (await b.boundingBox())!
        expect(box.height, await b.textContent() ?? '').toBeGreaterThanOrEqual(47.5)
      }
      await page.screenshot({ path: test.info().outputPath(`${lang}-${width}-week.png`), fullPage: true })
    })
  }
  test(`${lang} at 360 px with 130% text: the barber's Today and Ask for leave run past no edge`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await signedIn(context, api)
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    api.approvedSalon('BARBER')
    const past = () => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)))
    await page.goto('/salon/leave')
    await expect(page.locator('#leave-from')).toBeVisible()
    expect(await past()).toEqual([])
    await page.screenshot({ path: test.info().outputPath(`${lang}-360-leave.png`), fullPage: true })
    api.growPro.roster.ask('st2', 'Imran', addDays(todayIst(), 7), addDays(todayIst(), 9))
    await page.goto('/salon/day')
    await expect(page.locator('main').getByRole('button').filter({ hasText: /.+/ }).first()).toBeVisible()
    expect(await past()).toEqual([])
    await page.screenshot({ path: test.info().outputPath(`${lang}-360-today.png`), fullPage: true })
  })
}

test('a11y (Ananya P1, P2): ‹ › keep focus while a week loads; after an answer focus goes to the next request, then to the week', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  designSalon(api)
  const first = addDays(todayIst(), 10)
  api.growPro.roster.ask('st1', 'Raju', first, first)
  api.growPro.roster.ask('st3', 'Suresh', addDays(first, 1), addDays(first, 2))
  await page.goto('/salon/week')
  await expect(page.getByRole('heading', { name: 'Raju asks for leave' })).toBeVisible()

  // A slow week: the arrow is aria-disabled while it loads, and keeps the focus
  await page.route('**/api/v1/salon/week?monday=*', async (r) => {
    await new Promise((done) => setTimeout(done, 800))
    await r.fallback()
  })
  const next = page.getByRole('button', { name: 'Next week' })
  await next.focus()
  await next.press('Enter')
  await expect(next).toHaveAttribute('aria-disabled', 'true')
  await expect(next).toBeFocused()
  await expect(page.getByText('Next week', { exact: true })).toBeVisible()
  await expect(next).not.toHaveAttribute('aria-disabled', 'true')
  await expect(next).toBeFocused()

  await page.getByRole('button', { name: 'Approve' }).click()
  await expect(page.getByText('Leave saved for Raju. They get a message.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Suresh asks for leave' })).toBeFocused()
  await page.getByRole('button', { name: 'Say no' }).click()
  await expect(page.getByText("Suresh gets a message that it's a no.")).toBeVisible()
  // None left: the week's heading
  await expect(page.getByRole('heading', { name: /Next week/ })).toBeFocused()
})

test('Ananya P6, P7: the owner’s next-step card on Today and the Dashboard opens Barbers’ week; Back from a message goes to Notifications', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  designSalon(api)
  api.growPro.roster.ask('st1', 'Raju', addDays(todayIst(), 3), addDays(todayIst(), 3))
  await page.goto('/salon/day')
  const card = page.getByRole('link', { name: /1 leave request is waiting for your answer/ })
  await expect(card).toBeVisible()
  await card.click()
  await expect(page).toHaveURL(/\/salon\/week$/)
  await page.getByRole('button', { name: 'Back' }).first().click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  await page.goto('/salon/dashboard')
  await expect(page.getByRole('link', { name: /1 leave request is waiting for your answer/ })).toBeVisible()

  // Opened from Notifications: Back goes back there
  api.inbox.unshift({ id: 'nlx', type: 'SALON_LEAVE_REQUESTED', title: 'Raju asked for leave', body: 'Open Barbers’ week to answer.', url: '/salon/week', sentAt: new Date().toISOString(), read: false })
  await page.goto('/notifications')
  await page.getByRole('button', { name: /Raju asked for leave/ }).click()
  await expect(page).toHaveURL(/\/salon\/week$/)
  await page.getByRole('button', { name: 'Back' }).first().click()
  await expect(page).toHaveURL(/\/notifications$/)
})

test('Ananya P4, P5: a refusal is read out and focus goes to its field; the past says why; taking back says so and focus lands there', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'BARBER')
  await page.goto('/salon/leave')
  await page.getByLabel('First day').fill(addDays(todayIst(), -1))
  await page.getByLabel('Last day').fill(addDays(todayIst(), 1))
  await page.getByRole('button', { name: 'Send to the owner' }).click()
  await expect(page.getByRole('alert').filter({ hasText: "The first day can't be in the past." })).toBeAttached()
  await expect(page.getByLabel('First day')).toBeFocused()

  const first = addDays(todayIst(), 5)
  await page.getByLabel('First day').fill(first)
  await page.getByLabel('Last day').fill(addDays(first, 30))
  await page.getByRole('button', { name: 'Send to the owner' }).click()
  await expect(page.getByLabel('Last day')).toBeFocused()

  await page.getByLabel('Last day').fill(first)
  await page.getByRole('button', { name: 'Send to the owner' }).click()
  await expect(page.getByText('Sent to the owner. You get a message when they answer.')).toBeVisible()
  await page.getByRole('button', { name: 'Take back request' }).click()
  await expect(page.getByText('Sent to the owner. You get a message when they answer.')).toHaveCount(0)
  const done = page.getByText('Request taken back.')
  await expect(done).toBeVisible()
  await expect(done.locator('xpath=ancestor::div[@tabindex="-1"][1]')).toBeFocused()
})
