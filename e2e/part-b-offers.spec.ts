import type { Page } from '@playwright/test'
import { addDays, todayIst, type MockApi } from './mockApi'
import { atSalon, expect, test } from './helpers'

const allWeek = (api: MockApi) => {
  api.hours = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, open: '00:00', close: '23:45' }))
}

/** An offer for tomorrow, up to its check before publishing. */
async function preview(page: Page) {
  await page.goto('/salon/offers/new')
  const day = addDays(todayIst(), 1)
  await page.getByLabel('Last day').fill(day)
  await page.getByLabel('First day').fill(day)
  await page.getByRole('button', { name: 'See preview' }).click()
}

/** 9 AM India time, `days` from today. */
const nine = (days: number) => `${addDays(todayIst(), days)}T03:30:00Z`

test('a message held for the morning says when, publishes, and ending it says nobody gets it', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  allWeek(api)
  api.offerCustomers = 34
  api.offerMessageAt = nine(1)
  await preview(page)

  // Not before our customers' app is on Google Play (this build)
  await expect(page.getByText('People can book the offer price now.')).toHaveCount(0)
  await expect(page.getByText('The message goes tomorrow at 9 AM to 30 or more customers.')).toBeVisible()
  await expect(page.getByText('Nobody gets more than one offer message a week from your salon.')).toBeVisible()
  await page.getByRole('button', { name: 'Publish', exact: true }).click()

  await expect(page.getByText('Published. The message goes tomorrow at 9 AM to 30 or more customers.')).toBeVisible()
  await expect(page.getByText(/at most one a week from you/)).toBeVisible()
  await expect(page.getByRole('list', { name: 'Offers' })).toContainText('Message tomorrow at 9 AM to 30 or more customers · 0 bookings')
  await page.getByRole('button', { name: 'End offer now' }).click()
  await expect(page.getByText(/The message hasn't gone yet, so nobody will get it\./)).toBeVisible()
})

test('below 5 it says "fewer than 5", sent or not, and never a count of who already had one', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  allWeek(api)
  api.offerCustomers = 0 + 2
  await preview(page)
  await expect(page.getByText('The message goes now to fewer than 5 customers, maybe none.')).toBeVisible()
  await expect(page.getByText(/already had/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Publish and send' }).click()
  await expect(page.getByRole('list', { name: 'Offers' })).toContainText('Message sent to fewer than 5 customers, maybe none')
  await page.getByRole('button', { name: 'End offer now' }).click()
  await expect(page.getByText(/The message has already gone\./)).toBeVisible()
})

test('nobody has visited through the app: said so, with no message to send', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  allWeek(api)
  api.offerCustomers = 0
  await preview(page)
  await expect(page.getByText('No message goes yet: nobody has visited through the app.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Publish and send' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeVisible()
})

test('a price changed after publishing: the offer price stays, and the card says so', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  allWeek(api)
  await preview(page)
  await page.getByRole('button', { name: 'Publish and send' }).click()
  await expect(page.getByRole('list', { name: 'Offers' })).not.toContainText('You changed')
  api.services[0].pricePaise = (api.services[0].pricePaise as number) + 25000
  await page.reload()
  await expect(page.getByRole('list', { name: 'Offers' })).toContainText(/You changed Haircut to ₹450\. Your offer price stays ₹\d+, and customers still see/)
})

test('an older backend (no message) is said as before', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  allWeek(api)
  api.offersOld = true
  await preview(page)
  await expect(page.getByRole('status')).toHaveText('The message goes now to 3 past customers.')
  await page.getByRole('button', { name: 'Publish and send' }).click()
  await expect(page.getByText('Published. 3 past customers were sent the offer.')).toBeVisible()
  await expect(page.getByText(/your past customers get a message straight away/)).toBeVisible()
  await expect(page.getByRole('list', { name: 'Offers' })).toContainText('Sent to 3 customers · 0 bookings')
})

test('nothing open left today: offers to make tomorrow the last day', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.hours = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, open: '00:00', close: '23:45' }))
  await page.goto('/salon/offers/new')
  await page.getByLabel('Last day').fill(todayIst())
  await page.getByRole('switch', { name: 'Only some hours' }).click()
  await page.getByLabel('From', { exact: true }).fill('00:00')
  await page.getByLabel('Until', { exact: true }).fill('00:15')
  await page.clock.setFixedTime(new Date(`${todayIst()}T15:00:00Z`))
  await page.getByRole('button', { name: 'See preview' }).click()
  await expect(page.getByText("There's no open time left today.", { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Make it tomorrow' }).click()
  await expect(page.getByLabel('Last day')).toHaveValue(addDays(todayIst(), 1).split('-').reverse().join('/'))
})
