import { minutesFromNow } from './mockApi'
import { atSalon, expect, test } from './helpers'

// Round 2026-12, item 2 on the salon's side: "Best at", the barber's photo, and "Asked for {name}" on bookings.

const tile = (page: import('@playwright/test').Page, name: string) => page.getByRole('group', { name: 'Best at' }).getByRole('button', { name })

test('"Best at": up to 3 of his services, saved as tapped; a 4th is quiet and says why; taking one off frees a place', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.services.push({ id: 'v4', name: 'Head massage', durationMinutes: 20, pricePaise: 15000, priceIsFrom: false, active: true, sortOrder: 3, returnAfterDays: 14, version: 0 })
  api.staff[0].serviceIds = ['v1', 'v2', 'v3', 'v4']
  await page.goto('/setup/staff/st1')
  await expect(page.getByText('0 of 3')).toBeVisible()
  for (const name of ['Haircut', 'Beard trim', 'Hair colour']) {
    await tile(page, name).click()
    await expect(tile(page, name)).toHaveAttribute('aria-pressed', 'true')
  }
  await expect(page.getByText('3 of 3')).toBeVisible()
  expect(api.staff[0].bestAt).toEqual(['v1', 'v2', 'v3'])
  await tile(page, 'Head massage').click()
  await expect(page.getByText("That's 3. Tap one to take it off first.")).toBeVisible()
  await expect(tile(page, 'Head massage')).toHaveAttribute('aria-pressed', 'false')
  expect(api.staff[0].bestAt).toEqual(['v1', 'v2', 'v3'])
  await tile(page, 'Beard trim').click()
  await expect(page.getByText('2 of 3')).toBeVisible()
  await tile(page, 'Head massage').click()
  await expect.poll(() => api.staff[0].bestAt).toEqual(['v1', 'v3', 'v4'])
})

test('two phones: the second "Best at" save is refused and the page shows the list as it is now', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/setup/staff/st1')
  await expect(page.getByText('0 of 3')).toBeVisible()
  // Another phone picked Hair colour meanwhile
  Object.assign(api.staff[0], { bestAt: ['v3'], version: (api.staff[0].version as number) + 1 })
  await tile(page, 'Haircut').click()
  await expect(page.getByText('Someone changed this page meanwhile. It now shows the latest; try again.')).toBeVisible()
  await expect(tile(page, 'Hair colour')).toHaveAttribute('aria-pressed', 'true')
  await expect(tile(page, 'Haircut')).toHaveAttribute('aria-pressed', 'false')
})

test('no services yet: "Best at" says to tick them first; no photo: why to add one, and to ask him first', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.staff[1].serviceIds = []
  api.staff[1].name = 'వెంకట సుబ్రహ్మణ్యేశ్వరరావు'
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/setup/staff/st2')
  await expect(page.getByText('First tick the services వెంకట సుబ్రహ్మణ్యేశ్వరరావు does, above.')).toBeVisible()
  await expect(page.getByText('Customers choose by photo. Add one for వెంకట సుబ్రహ్మణ్యేశ్వరరావు.')).toBeVisible()
  await expect(page.getByText('Customers see this photo when they choose who they want. Add it only if వెంకట సుబ్రహ్మణ్యేశ్వరరావు is 18 or older and says yes. If వెంకట సుబ్రహ్మణ్యేశ్వరరావు says no later, remove it.')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})

test('a helper sees "Best at" but only the owner changes it', async ({ page, context, api }) => {
  api.staff[0].bestAt = ['v1']
  await atSalon(page, context, api, 'HELPER')
  await page.goto('/setup/staff/st1')
  await expect(tile(page, 'Haircut')).toHaveAttribute('aria-pressed', 'true')
  await expect(tile(page, 'Beard trim')).toBeDisabled()
})

test('"Asked for Ravi" on the booking card and in its sheet; giving it away says the customer will be told', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.addBooking({ startsAt: minutesFromNow(90), requestedStaffId: 'st1', requestedStaffName: 'Ravi' })
  api.addBooking({ startsAt: minutesFromNow(150), customerName: 'Kiran', staffId: 'st2' })
  await page.reload()
  await expect(page.getByText('Asked for Ravi')).toHaveCount(1)
  await page.getByText('Riya Sharma').click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('The customer asked for Ravi')).toBeVisible()
  await sheet.getByRole('button', { name: 'Give to someone else' }).click()
  await expect(sheet.getByText("Riya Sharma asked for Ravi. We'll tell Riya Sharma, who can keep the booking, pick another time or cancel it.")).toBeVisible()
})
