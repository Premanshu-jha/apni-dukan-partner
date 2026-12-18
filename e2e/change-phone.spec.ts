import { atSalon, expect, test, languageKept } from './helpers'

test('the owner changes the mobile number with both codes; the shop stays theirs and this phone stays signed in', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.takenPhones.add('9700000005')
  await page.goto('/more')
  await page.getByRole('link', { name: 'Change mobile number' }).click()
  const number = page.getByLabel('New mobile number')
  await number.fill('9848012345')
  await expect(page.getByText('This is already your number.')).toBeVisible()
  await number.fill('9700000005')
  await page.getByRole('button', { name: 'Send codes' }).click()
  await expect(page.getByText('This number already has its own Clozest account. Use another number.')).toBeVisible()
  await number.fill('97000 00003')
  await page.getByRole('button', { name: 'Send codes' }).click()
  await expect(page.getByText('We sent a code to +91 97000 00003 and one to r***@example.com.')).toBeVisible()
  await page.getByLabel('Code sent to the new number').fill('123456')
  await page.getByLabel(/Code sent to your email/).fill('000000')
  await page.getByRole('button', { name: 'Change number' }).click()
  await expect(page.getByText("One of the codes isn't right. 4 tries left.")).toBeVisible()
  await page.getByLabel(/Code sent to your email/).fill('654321')
  await page.getByRole('button', { name: 'Change number' }).click()

  await expect(page).toHaveURL(/\/more$/)
  await expect(page.getByText(/Your mobile number is now \+91 97000 00003\. Other devices were signed out/)).toBeVisible()
  await page.reload()
  await expect(page).toHaveURL(/\/more$/)
  await expect(page.getByText('+91 97000 00003', { exact: true })).toBeVisible()
  await expect(page.getByText(/Your mobile number is now/)).toHaveCount(0)
})

test('the number taken meanwhile goes back to the number step; a lost answer leads to sign-in with the new number', async ({ page, context, api }) => {
  await languageKept(context)
  await atSalon(page, context, api)
  await page.goto('/profile/phone')
  await page.getByLabel('New mobile number').fill('9700000006')
  await page.getByRole('button', { name: 'Send codes' }).click()
  await page.getByLabel('Code sent to the new number').fill('123456')
  await page.getByLabel(/Code sent to your email/).fill('654321')
  api.takenPhones.add('9700000006')
  await page.getByRole('button', { name: 'Change number' }).click()
  await expect(page.getByText('This number got its own Clozest account meanwhile. Use another number.')).toBeVisible()

  await page.getByLabel('New mobile number').fill('9700000007')
  await page.getByRole('button', { name: 'Send codes' }).click()
  await page.getByLabel('Code sent to the new number').fill('123456')
  await page.getByLabel(/Code sent to your email/).fill('654321')
  api.loseNextPhoneChange = true
  await page.getByRole('button', { name: 'Change number' }).click()
  await expect(page).toHaveURL(/\/signin/)
  await expect(page.getByText('Your number was probably changed to +91 97000 00007. Sign in with that number to keep your account.')).toBeVisible()
})

for (const lang of ['en', 'hi', 'te']) {
  test(`not settled yet (409 PHONE_CHANGE_TOO_SOON, backend 795da3f): our words with the time from retryAt, at both steps, no Add email; 360 px with 130% text in ${lang}`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    const { readFileSync } = await import('node:fs')
    const text = (key: string) => (JSON.parse(readFileSync(`src/i18n/${lang}/profile.json`, 'utf8')) as Record<string, string>)[key]
    await atSalonIn(page, context, api)
    api.phoneChangeTooSoonUntil = '2026-12-19T10:15:00Z'
    await page.goto('/profile/phone')
    await page.locator('#new-phone').fill('9700000007')
    await page.getByRole('button', { name: text('sendCodes') }).click()
    // The app's own words, the time from retryAt in India time (19 Dec, 3:45 PM)
    const [before] = text('phoneChangeTooSoon').split('{time}')
    const line = page.getByText(before.trim(), { exact: false })
    await expect(line).toBeVisible()
    await expect(line).toContainText(/19/)
    await expect(line).toContainText(/3:45/)
    await expect(page.getByRole('link', { name: /email/i })).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    // Step 2 too: the codes asked for while it was settled, the rule applying when the number is changed
    api.phoneChangeTooSoonUntil = null
    await page.getByRole('button', { name: text('sendCodes') }).click()
    await page.locator('#new-phone-code').fill('123456')
    await page.locator('#phone-change-second-code').fill('654321')
    api.phoneChangeTooSoonUntil = '2026-12-19T10:15:00Z'
    await page.getByRole('button', { name: text('changeNumber') }).click()
    await expect(line).toBeVisible()
    await expect(line).toContainText(/3:45/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  })
}

/** Signed in at a salon, in the language already set (atSalon waits for the English heading). */
async function atSalonIn(page: import('@playwright/test').Page, context: import('@playwright/test').BrowserContext, api: Parameters<typeof atSalon>[2]) {
  const { signedIn } = await import('./helpers')
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  await page.goto('/salon/day')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}
