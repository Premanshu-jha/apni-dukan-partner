import { atSalon, expect, test } from './helpers'

// The final wording round, 21 Dec: the barber's photo can be taken off, "My requests" is gone, the policy says where
// chat files and emails are kept, and the Terms hold the salon's two obligations.

test('a barber with a photo: the hint says to remove it if he changes his mind, and Remove photo does', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.staff[0].photoFileId = 'f-ravi'
  await page.goto('/setup/staff/st1')
  await expect(page.getByText('Customers see this photo when they choose who they want. Add it only if Ravi is 18 or older and says yes. If Ravi says no later, remove it.')).toBeVisible()
  await page.getByRole('button', { name: 'Remove photo' }).click()
  await expect.poll(() => api.staff[0].photoFileId).toBeNull()
  await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(0)
  await expect(page.getByText('Customers choose by photo. Add one for Ravi.')).toBeVisible()
})

test('More: one place to write, no "My requests" link, and the words say replies come in the chat', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/more')
  await expect(page.getByText('reply in the chat.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Write to support' })).toBeVisible()
  await expect(page.getByRole('link', { name: /My requests/ })).toHaveCount(0)
  await page.goto('/contact')
  await expect(page.getByText("Signed in? Write to us in the chat: it's quicker.")).toBeVisible()
  await expect(page.getByText('resolve it within 7 days')).toBeVisible()
})

test('Privacy and Terms: chat files and emails are kept as said, the check of cards is named, and the Terms obligations', async ({ page }) => {
  await page.goto('/privacy')
  await expect(page.getByText(/removed from Clozest 6 months after your request is resolved/)).toBeVisible()
  await expect(page.getByText(/Emails to our support are kept in our support mailbox \(Gmail\)/)).toBeVisible()
  await expect(page.getByText(/Anthropic, a company in the USA, for an automatic check of the pictures and words/)).toBeVisible()
  await page.goto('/terms')
  await expect(page.getByText(/Tick the WhatsApp box only when the customer has said yes/)).toBeVisible()
  await expect(page.getByText(/add your own words, pictures and one social media link.*They are your\s+responsibility/)).toBeVisible()
})
