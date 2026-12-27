import { expect, atSalon, test } from './helpers'

/** Seeing everything on the salon's side: prices, barbers, old days, and nothing lost when a page fails. */

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString()
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString()

test("a booking made at the salon's offer shows the offer price alone and says so, so it is charged", async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.addBooking({ startsAt: new Date(Date.now() + 2 * 3600_000).toISOString(), offerPercent: 20 })
  await page.goto('/salon/bookings')
  const card = page.getByRole('button', { name: /Riya Sharma/ }).first()
  await expect(card).toContainText('₹160')
  await expect(card).toContainText('offer price')
  await expect(card).not.toContainText('₹200')
  await expect(card.locator('s')).toHaveCount(0)
})

test('the price stays visible on a card with many services; the barber is named in Coming up', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.addBooking({ startsAt: new Date(Date.now() + 2 * 3600_000).toISOString(), serviceIds: ['v1', 'v2', 'v3'], staffId: 'st2' })
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/salon/bookings')
  const card = page.getByRole('button', { name: /Riya Sharma/ }).first()
  await expect(card.getByText('from ₹1,100', { exact: true })).toBeVisible()
  await expect(card).toContainText('Imran')
})

test('History keeps its tab and days after opening a booking and coming back, and an old booking opens on its own day', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.addBooking({ startsAt: daysAgo(40), status: 'COMPLETED', customerName: 'Old Visit' })
  await page.goto('/salon/bookings')
  await page.getByRole('button', { name: 'History' }).click()
  const from = new Date(Date.now() - 45 * 86_400_000 + 5.5 * 3600_000).toISOString().slice(0, 10)
  const to = new Date(Date.now() - 20 * 86_400_000 + 5.5 * 3600_000).toISOString().slice(0, 10)
  await page.getByLabel('From').fill(from)
  await page.getByLabel('To').fill(to)
  await page.getByRole('button', { name: /Old Visit/ }).click()
  // Its own day, not today with a wrong "moved or cancelled"
  await expect(page).toHaveURL(new RegExp(`date=${new Date(Date.parse(daysAgo(40)) + 5.5 * 3600_000).toISOString().slice(0, 10)}`))
  await expect(page.getByText(/isn't on this day's board any more/)).toHaveCount(0)
  await page.goBack()
  await expect(page.getByRole('button', { name: 'History' })).toHaveAttribute('aria-pressed', 'true')
  // Shown day first (dd/mm/yyyy), whatever the phone's own date format
  await expect(page.getByLabel('From')).toHaveValue(from.split('-').reverse().join('/'))
  await expect(page.getByText('Old Visit')).toBeVisible()
})

test('History: two dates changed before the screen is drawn again: both count', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/salon/bookings?tab=history')
  await expect(page.getByLabel('From')).toBeVisible()
  await page.evaluate(() => {
    for (const [id, text] of [['history-from', '01/12/2026'], ['history-to', '10/12/2026']]) {
      const box = document.getElementById(id) as HTMLInputElement
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, text)
      box.dispatchEvent(new Event('input', { bubbles: true }))
    }
  })
  await expect(page).toHaveURL(/tab=history&from=2026-12-01&to=2026-12-10$/)
})

test('messages stay on screen when "Show older" fails, with a note', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.inbox = Array.from({ length: 35 }, (_, i) => ({ id: `n${i}`, type: 'SALON_NEW_BOOKING', title: `Booking ${i}`, body: 'x', url: '/salon/day', sentAt: hoursAgo(i), read: true }))
  await page.goto('/notifications')
  await expect(page.getByText('Booking 0', { exact: true })).toBeVisible()
  await page.route('**/me/notifications?*cursor=*', (r) => r.abort())
  await page.getByRole('button', { name: 'Show older' }).click()
  await expect(page.getByText("Couldn't load older messages", { exact: false })).toBeVisible()
  await expect(page.getByText('Booking 0', { exact: true })).toBeVisible()
})

test('a single day with more than 1,000 bookings in History says so and opens that day on the board', async ({ page, context, api }) => {
  test.setTimeout(120_000) // ten pages of 100 cards on one screen
  await atSalon(page, context, api)
  const day = new Date(Date.now() - 2 * 86_400_000 + 5.5 * 3600_000).toISOString().slice(0, 10)
  const at = (i: number) => new Date(Date.parse(`${day}T04:00:00Z`) + i * 1000).toISOString()
  for (let i = 0; i < 1001; i++) api.addBooking({ startsAt: at(i), status: 'COMPLETED', customerName: `Walk ${i}` })
  await page.goto('/salon/bookings')
  await page.getByRole('button', { name: 'History' }).click()
  await page.getByLabel('From', { exact: true }).fill(day)
  await page.getByLabel('To', { exact: true }).fill(day)
  const banner = page.getByText(/Showing the latest 1000 of this day/)
  for (let i = 0; i < 12 && !(await banner.isVisible()); i++) {
    const more = page.getByRole('button', { name: 'Show more' })
    if (await more.isVisible()) await more.click()
    await page.waitForTimeout(300)
  }
  await expect(banner).toBeVisible()
  // The way to see them all: that day on the board (Today), which has no cap
  await expect(page.getByRole('link', { name: /Open this day/ })).toHaveAttribute('href', `/salon/day?date=${day}`)
})

test('Mark all read that fails says so and keeps the messages unread', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.inbox = [{ id: 'n1', type: 'SALON_NEW_BOOKING', title: 'New booking', body: 'x', url: '/salon/day', sentAt: hoursAgo(1), read: false }]
  await page.goto('/notifications')
  await expect(page.getByText('New booking', { exact: true })).toBeVisible()
  await page.route('**/me/notifications/read*', (r) => r.abort())
  await page.getByRole('button', { name: 'Mark all read' }).click()
  await expect(page.getByText("Couldn't mark them read. Try again.")).toBeVisible()
  expect(api.inbox[0].read).toBe(false)
})

test('messages stay on screen when a refresh fails, with a note', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.inbox = [{ id: 'n1', type: 'SALON_NEW_BOOKING', title: 'New booking', body: 'x', url: '/salon/day', sentAt: hoursAgo(1), read: true }]
  await page.clock.install()
  await page.goto('/notifications')
  await expect(page.getByText('New booking', { exact: true })).toBeVisible()
  await page.route('**/me/notifications?*', (r) => r.abort())
  // Back into view after a while: the list is read again, and fails (after its own retries)
  await page.clock.runFor(61_000)
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    window.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    window.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.runFor(30_000)
  await expect(page.getByText("Couldn't refresh your messages.", { exact: false })).toBeVisible()
  await expect(page.getByText('New booking', { exact: true })).toBeVisible()
})
