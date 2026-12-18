import { atSalon, expect, test } from './helpers'

// The shared pieces of the Grow and Pro round (Kavya): which plan and role sees which Salon tab row and screen
// (src/features/subscription/features.ts), the routes, and the fake backend's parts (e2e/growPro)

const week = /Barbers' week/

test('the trial is Pro (18 Dec): Barbers’ week under Barbers and Loyalty next to Offers; its screen opens', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.getByRole('link', { name: 'Salon', exact: true }).click()
  await expect(page.getByRole('link', { name: week })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Loyalty/ })).toBeVisible()
  await page.getByRole('link', { name: week }).click()
  await expect(page).toHaveURL(/\/salon\/week$/)
  await expect(page.getByRole('heading', { name: week })).toBeVisible()
})

test('Pro: Loyalty next to Offers; Start: neither row, and their links go home', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /^Loyalty/ })).toBeVisible()
  await expect(page.getByRole('link', { name: week })).toBeVisible()

  api.onPlan('START')
  await page.goto('/salon/loyalty')
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /Services and prices/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Loyalty/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: week })).toHaveCount(0)
})

test('a helper on Pro sees both rows; Ask for leave is a barber’s, not a helper’s', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'HELPER')
  api.onPlan('PRO')
  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /^Loyalty/ })).toBeVisible()
  await expect(page.getByRole('link', { name: week })).toBeVisible()
  await page.goto('/salon/leave')
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
})
