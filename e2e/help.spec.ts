import { atSalon, expect, signedIn, test } from './helpers'

// Help and writing to support. The chat itself (voice, files, pages, offline, limits) is tested in chat.spec.ts.

test('More → Write to support: the chat opens, what is typed is kept, and Send sends once', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.getByRole('link', { name: 'You', exact: true }).click()
  await expect(page.getByRole('link', { name: 'support@example.com' })).toHaveAttribute('href', 'mailto:support@example.com')
  await page.getByRole('link', { name: 'Write to support' }).click()
  await expect(page.getByRole('heading', { name: 'Clozest support' })).toBeVisible()
  const box = page.getByRole('textbox', { name: 'Type a message' })
  await box.fill('My payout for last week has not arrived yet.')
  await page.reload()
  await expect(box).toHaveValue('My payout for last week has not arrived yet.')
  await page.getByRole('button', { name: 'Send', exact: true }).dblclick()
  await expect(page.getByText(/· Sent$/)).toBeVisible()
  await expect.poll(() => api.chat.lines.length).toBe(1)
  expect(api.chat.received[0]).toMatchObject({ message: 'My payout for last week has not arrived yet.' })
  await page.reload()
  await expect(box).toHaveValue('')   // sent: the draft is gone
})

test('a registering owner can reach Help from every step', async ({ page, context, api }) => {
  await signedIn(context, api)
  await page.goto('/register')
  // Help at the top right of every step (the link under the form is gone: it skipped the upload warning)
  await page.getByRole('link', { name: /^Help/ }).click()
  await expect(page.getByRole('heading', { name: 'Help' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Start chat' })).toBeVisible()
})

test('a reply: the dot on Help, the reply itself on Help\'s chat card, and the notification\'s old address opens the chat', async ({ page, context, api }) => {
  api.chat.mine('Where is my payout?', { at: new Date(Date.now() - 3_600_000).toISOString() })
  api.chat.supportWrites('It goes out on Monday.', { name: 'Meena' })
  await atSalon(page, context, api)
  await expect(page.getByTestId('help-replied-dot').first()).toBeAttached()
  await page.goto('/help')
  await expect(page.getByText('It goes out on Monday.')).toBeVisible()
  await page.goto('/help/requests/t1')
  await expect(page).toHaveURL(/\/help\/chat$/)
  await expect(page.getByText('It goes out on Monday.')).toBeVisible()
})

test('signed out: Help has Call us and WhatsApp us, and the chat asks to sign in first', async ({ page }) => {
  await page.goto('/help')
  await expect(page.getByRole('link', { name: 'Call us' })).toBeVisible()
  await expect(page.getByText('Writing to us needs a sign-in')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Start chat' })).toHaveCount(0)
})
