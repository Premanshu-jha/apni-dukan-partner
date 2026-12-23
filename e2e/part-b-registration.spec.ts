import { atSalon, expect, test } from './helpers'

test('asked on the Dashboard, answered once, and shown on the Salon tab', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.registrationAnswer = { kind: null, number: null }
  await page.goto('/salon/dashboard')
  await page.getByRole('link', { name: 'Answer' }).click()
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled()
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  await page.getByRole('radio', { name: /^GST/ }).check()
  await expect(page.getByText(/your PAN is inside it/)).toBeVisible()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Enter the number.')).toBeVisible()
  await page.getByLabel('GST number').fill('36abcps1234f1z5')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved. Customers see: "Business registration: GST, 36ABCPS1234F1Z5"')).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/salon\/dashboard$/)
  await expect(page.getByRole('link', { name: 'Answer' })).toHaveCount(0)
  await page.goto('/setup')
  await expect(page.getByText('Customers see: "Business registration: GST, 36ABCPS1234F1Z5"')).toBeVisible()
  await page.getByRole('link', { name: /^Registration/ }).click()
  await page.getByRole('radio', { name: /^Not sure/ }).check()
  await expect(page.getByText("That's fine. We ask you again in 30 days.")).toBeVisible()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText(/^Saved\. Customers see:.*hasn't told us yet/)).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByText(/^Customers see:.*hasn't told us yet/)).toBeVisible()
})

test('a backend from before it: no row and no card', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.registrationMissing = true
  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /Share your salon/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Registration/ })).toHaveCount(0)
})
