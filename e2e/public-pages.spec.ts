import { readFileSync } from 'node:fs'
import { expect, languageKept, signedIn, test } from './helpers'

const te = (area: string) => JSON.parse(readFileSync(`src/i18n/te/${area}.json`, 'utf8')) as Record<string, string>

test('a first-time visitor chooses the language first, then sees About (for salons, with the price), with Sign in on it; sign-in links back to every page', async ({ page }) => {
  await page.goto('/')
  // A new phone: the language screen comes first, each language in its own script
  await expect(page).toHaveURL(/\/language$/)
  await expect(page.getByRole('heading', { name: 'Choose your language' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'తెలుగు, Telugu' })).toBeVisible()
  await page.getByRole('button', { name: /^English/ }).click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(page.getByRole('heading', { name: 'Clozest for salons' })).toBeVisible()
  await expect(page.getByText('Clozest is operated by Clozest Network Private Limited.')).toBeVisible()
  await expect(page.getByRole('definition')).toHaveText(['₹499 a month', '₹999 a month', '₹1,999 a month'])
  // The front page has no Back (nothing before it)
  await expect(page.getByRole('button', { name: 'Back' })).toHaveCount(0)

  await page.getByRole('link', { name: 'Sign in or sign up' }).click()
  await expect(page).toHaveURL(/\/signin$/)
  await page.getByRole('navigation', { name: 'About Clozest' }).getByRole('link', { name: 'Refund policy' }).click()
  await expect(page.getByText(/Subscription payments are not refunded/)).toBeVisible()
  // Back goes to the screen before it
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/signin$/)
})

test('a first-time visitor picks Telugu on the first screen: About is in Telugu, and so is the sign-in screen after it', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/language$/)
  await page.getByRole('button', { name: /^తెలుగు/ }).click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(page.getByRole('heading', { level: 1, name: te('about').title })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'te')
  // The amounts are the same figures, in Telugu words
  await expect(page.getByRole('heading', { name: te('about').priceFree.replace('{days}', '30') })).toBeVisible()
  await expect(page.getByRole('definition')).toHaveText(['499', '999', '1,999'].map((price) => te('subscription').priceAMonth.replace('{price}', price)))
  await expect(page.getByRole('heading', { name: 'Clozest for salons' })).toHaveCount(0)

  await page.getByRole('link', { name: te('about').signInOrUp }).click()
  await expect(page).toHaveURL(/\/signin$/)
  await expect(page.getByRole('button', { name: te('auth').phoneSendCode })).toBeVisible()
  // Sign-in says which language it is in, with Change
  await expect(page.getByText('తెలుగు', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: te('language').change })).toBeVisible()
  // A real choice, kept on this phone
  await page.reload()
  await expect(page.getByRole('button', { name: te('auth').phoneSendCode })).toBeVisible()
  // The policies keep their English text, and say so in Telugu
  await page.getByRole('navigation', { name: te('misc').legalNavAria }).getByRole('link', { name: te('misc').legalRefunds }).click()
  await expect(page.getByRole('heading', { level: 1, name: te('about').refundsTitle })).toBeVisible()
  await expect(page.getByText(te('about').englishApplies)).toBeVisible()
  await expect(page.getByText(/Subscription payments are not refunded/)).toBeVisible()
})

test('someone who has signed in on this browser goes straight to sign-in at /, even after a reload (not About)', async ({ page, context, api }) => {
  await languageKept(context)
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  await page.goto('/more')
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/signin$/)
  // A fresh load later (the installed app opens at /): still sign-in
  await page.goto('/')
  await expect(page).toHaveURL(/\/signin$/)
})

test('a saved session whose refresh is refused (expired, or from before this release): sign-in at /, even after a reload', async ({ page, context, api }) => {
  await languageKept(context)
  await signedIn(context, api)
  // The backend no longer knows the saved token (expired, or ended elsewhere)
  for (const t of api.refreshTokens.keys()) api.refreshTokens.set(t, 'revoked')
  await page.goto('/')
  await expect(page).toHaveURL(/\/signin$/)
  await page.goto('/')
  await expect(page).toHaveURL(/\/signin$/)
})

test('a visit to / drops a path saved by an earlier visit, so signing up from About ends at the start', async ({ page, context }) => {
  await languageKept(context)
  await page.goto('/salon/day')
  await expect(page).toHaveURL(/\/signin$/)
  await page.goto('/')
  await expect(page).toHaveURL(/\/about$/)
  expect(await page.evaluate(() => localStorage.getItem('adp.returnTo'))).toBeNull()
})

for (const [path, title] of [
  ['/about', 'Clozest for salons'],
  ['/contact', 'Contact us'],
  ['/terms', 'Terms of service'],
  ['/privacy', 'Privacy policy'],
  ['/refunds', 'Refunds and cancellation'],
  ['/delivery', 'Shipping and delivery'],
] as const) {
  test(`opened straight from a link while signed out, ${path} shows (no sign-in first)`, async ({ page, api }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    // Nothing asks the backend for anything to show a public page (no session needed)
    expect(api.calls.filter((c) => !c.path.includes('/auth/refresh'))).toEqual([])
    if (path === '/about') {
      await expect(page.getByRole('button', { name: 'Back' })).toHaveCount(0)
    } else {
      // Nothing before it: Back goes to the front page, in its place, so the phone's Back doesn't loop back
      await page.getByRole('button', { name: 'Back' }).click()
      await expect(page).toHaveURL(/\/about$/)
      expect(await page.evaluate(() => (history.state as { idx?: number } | null)?.idx ?? 0)).toBe(0)
    }
  })
}

test('signed in: More links to the same pages, and Back returns to More', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  await page.goto('/more')
  await page.getByRole('navigation', { name: 'About Clozest' }).getByRole('link', { name: 'Privacy' }).click()
  await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/more$/)
})

test('signed in and opened from a link, Back from a public page goes to the start', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  await page.goto('/terms')
  await expect(page.getByRole('heading', { name: 'Terms of service' })).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  // The start (`/`), which the salon screens then take over: never sign-in, never the page again
  await expect(page).not.toHaveURL(/\/(terms|signin|about)$/)
  expect(await page.evaluate(() => (history.state as { idx?: number } | null)?.idx ?? 0)).toBe(0)
})

test('Contact and Privacy say who runs Clozest: the company, its CIN and registered office, and the grievance officer by name', async ({ page, context }) => {
  await languageKept(context)
  await page.goto('/contact')
  await expect(page.getByRole('heading', { name: 'Contact us' })).toBeVisible()
  await expect(page.getByText('Clozest is operated by Clozest Network Private Limited.')).toBeVisible()
  await expect(page.getByText('U62099TS2026PTC226997')).toBeVisible()
  await expect(page.getByText(/^10-3-1 3 13, Flat No 303, Nirmal Towers, East Maredpally, Nehrunagar, Secunderabad, Hyderabad 500026, Telangana$/)).toBeVisible()
  await expect(page.getByText('Contact address')).toBeVisible()
  await expect(page.getByText(/^Clozest Network Private Limited \(Clozest\), G-10, A Block, G\.K\. Habitat Royale, Yapral/)).toBeVisible()
  await expect(page.getByText(/write to Premanshu Jha, Director, at/)).toBeVisible()
  await expect(page.getByText('We acknowledge a complaint within 24 hours, with its number and a copy of what you told us, and resolve it within 7 days. By email, the copy comes once we know that the email address is yours.')).toBeVisible()

  await page.goto('/privacy')
  await expect(page.getByText(/Clozest Network Private Limited is the data fiduciary/)).toBeVisible()
  await expect(page.getByText(/Clozest Network Private Limited is a private limited company \(CIN U62099TS2026PTC226997\), with its registered office at 10-3-1 3 13, Flat No 303/)).toBeVisible()
  await expect(page.getByText(/when Clozest was run by Premanshu Jha as a sole proprietor, is now held by Clozest Network Private Limited, under this same policy/)).toBeVisible()
})
