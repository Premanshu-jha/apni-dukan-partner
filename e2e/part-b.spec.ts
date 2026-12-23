import { calendar, nextQuiet } from './dashboardMock'
import { atSalon, expect, expectOrangePlacement, test } from './helpers'
import type { Page } from '@playwright/test'

async function openDashboard(page: Page) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
}
const card = (page: Page) => page.getByRole('region', { name: 'New on Clozest this month' })
const busy = (page: Page) => page.getByRole('region', { name: 'Busy hours' })
const quiet = nextQuiet({ weekday: 2, from: 13, to: 15 })

test('New on Clozest: the number, who uses the app, the saved line, and the list by month, 30 at a time', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  const month = calendar().thisMonth
  api.newCustomers = Array.from({ length: 31 }, (_, i) => ({
    id: `new-${i}`, name: `Kiran ${i}`, at: `${month}-01T05:30:${String(59 - i).padStart(2, '0')}Z`, services: ['Haircut'],
  }))
  await openDashboard(page)
  await expect(card(page)).toContainText('4 people booked your salon on Clozest for the first time, and came.')
  await expect(card(page)).toContainText('12 of your 80 customers use Clozest.')
  await expect(card(page)).toContainText('Fewer than 5 people saved your salon')
  await expect(card(page).getByRole('link', { name: 'Send your link to the others' })).toBeVisible()

  await card(page).getByRole('link', { name: /people booked your salon/ }).click()
  await expect(page.getByRole('heading', { name: 'New on Clozest' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Kiran / })).toHaveCount(30)
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(page.getByRole('link', { name: /^Kiran / })).toHaveCount(31)
  await page.getByRole('button', { name: 'Last month' }).click()
  await expect(page.getByText('Nobody new last month.')).toBeVisible()
})

test('nobody new, a first month and few app customers are said plainly', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.dashboard.fresh = { thisMonth: 0, lastMonth: null, since: '2026-12-08', onClozest: 2, customers: 40 }
  await openDashboard(page)
  await expect(card(page)).toContainText('Nobody new yet this month. Your link brings the first ones.')
  await expect(card(page)).toContainText('Your first month on Clozest, since 8 December.')
  await expect(card(page)).toContainText('Few of your customers use Clozest yet.')
  await expect(card(page).getByRole('button', { name: 'Share your salon' })).toBeVisible()
})

test('the quiet time: share its free times (the link for that day), or an offer filled in at 10%', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openDashboard(page)
  await expect(busy(page)).toContainText('Next quiet time: Tuesday')
  await expect(busy(page)).toContainText('1 PM to 3 PM')
  await busy(page).getByRole('button', { name: 'Share free times' }).click()
  await expect(page.getByText(/We have free times on \w+day morning, \d/)).toBeVisible()
  await page.getByRole('button', { name: 'Copy the words and link' }).click()
  await expect(page.getByText('Copied. Paste it where you like.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/https:\/\/clozest\.in\/s\/k7m2p9x\?day=\d{4}-\d{2}-\d{2}\n/)
  await expectOrangePlacement(page)
  await page.getByRole('button', { name: 'Today' }).click()
  await expect(page.getByText('We have free times today.', { exact: false })).toBeVisible()

  await page.getByRole('button', { name: 'Back' }).click()
  await busy(page).getByRole('button', { name: 'Make an offer' }).click()
  await expect(page.getByText(/^Filled in for your emptiest time: Tuesday.*1 PM to 3 PM/)).toBeVisible()
  await expect(page.getByLabel('Or another discount (5 to 50%)')).toHaveValue('10')
  await expect(page.getByLabel('First day')).toHaveValue(quiet.date.split('-').reverse().join('/'))
  await expect(page.getByLabel('Last day')).toHaveValue(quiet.date.split('-').reverse().join('/'))
  await expect(page.getByLabel('From', { exact: true })).toHaveValue('13:00')
  await expect(page.getByLabel('Until', { exact: true })).toHaveValue('15:00')
})

test('a backend from before short links: the free times message carries the long link', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  delete (api.shop as Record<string, unknown>).linkCode
  await page.goto('/salon/free-times')
  await expect(page.getByText(/https:\/\/clozest\.in\/salons\/shop-1\?day=\d{4}-\d{2}-\d{2}/)).toBeVisible()
})

test('a full day, a closed day skipped, an offer there already, and paused bookings', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.dashboard.next = { closedOn: quiet.date }
  api.freeDays = { takingBookings: true, days: [
    { kind: 'TOMORROW', date: '2030-01-01', from: null, until: null, free: true, link: '/salons/shop-1?day=x' },
    { kind: 'EMPTIEST', date: quiet.date, from: '10:00', until: '12:00', free: false, link: '/salons/shop-1?day=x' },
  ] }
  await openDashboard(page)
  await expect(busy(page)).toContainText("You're closed on Tuesday")
  await busy(page).getByRole('button', { name: 'Share free times' }).click()
  await expect(page.getByText(/is full already\. There is nothing free to share\./)).toBeVisible()
  await page.getByRole('button', { name: "Share tomorrow's free times" }).click()
  await expect(page.getByText('We have free times tomorrow.', { exact: false })).toBeVisible()

  api.dashboard.next = { offerId: 'of-1' }
  api.freeDays = { takingBookings: false, days: [] }
  await page.goto('/salon/dashboard')
  await expect(busy(page)).toContainText('You already have an offer then')
  await expect(busy(page).getByRole('button', { name: 'See the offer' })).toBeVisible()
  await busy(page).getByRole('button', { name: 'Share free times' }).click()
  await expect(page.getByText('Bookings are paused, so there are no free times to share.')).toBeVisible()
})

test('a backend from before part B: no new card, and the old Run an offer', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.dashboard.fresh = null
  await openDashboard(page)
  await expect(busy(page).getByRole('button', { name: 'Run an offer' })).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await expect(page.getByText('Fewer than 5 people saved your salon')).toBeVisible()
})
