import { readFileSync } from 'node:fs'
import type { Page, Route } from '@playwright/test'
import { atSalon, expect, languageKept, signedIn, test } from './helpers'

// DPDP: nobody uses the partner app before agreeing (18 or over) to the privacy policy in force; a changed policy is
// asked again, of owners, helpers and barbers alike.

test('the policy changed since this owner agreed: asked again with the date, then back to the salon', async ({ page, context, api }) => {
  await languageKept(context)
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  api.agreed.set(api.user.id, '2026-11-15')
  await page.goto('/salon/day')
  await expect(page).toHaveURL(/\/welcome\/agree$/)
  await expect(page.getByRole('heading', { name: 'Our privacy policy changed' })).toBeVisible()
  await expect(page.getByText(/It changed on 27 December 2026/)).toBeVisible()

  // Read it first: the policy opens, Back comes back with the tick kept
  await page.getByRole('checkbox', { name: /I am 18 or older/ }).check()
  await page.getByRole('link', { name: 'Privacy policy' }).first().click()
  await expect(page).toHaveURL(/\/privacy$/)
  await expect(page.getByRole('heading', { name: "Customers' data you see" })).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(/\/welcome\/agree$/)
  await expect(page.getByRole('checkbox', { name: /I am 18 or older/ })).toBeChecked()

  await page.getByRole('button', { name: 'Agree and continue' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(api.agreed.get(api.user.id)).toBe('2026-12-27')
})

test('a barber is asked too; the policy changing meanwhile clears the tick and asks again', async ({ page, context, api }) => {
  await languageKept(context)
  await signedIn(context, api)
  api.approvedSalon('BARBER')
  api.agreed.set(api.user.id, '2026-11-15')
  await page.goto('/')
  await expect(page).toHaveURL(/\/welcome\/agree$/)
  await page.getByRole('checkbox', { name: /I am 18 or older/ }).check()
  api.policyVersion = '2030-01-05'
  await page.getByRole('button', { name: 'Agree and continue' }).click()
  await expect(page.getByText('The policy changed just now. Please read it again, then agree.')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /I am 18 or older/ })).not.toBeChecked()
  await page.getByRole('checkbox', { name: /I am 18 or older/ }).check()
  await page.getByRole('button', { name: 'Agree and continue' }).click()
  await expect(page).not.toHaveURL(/\/welcome\//)
  const agreed = api.calls.filter((c) => c.path.endsWith('/auth/me/consent')).map((c) => c.body)
  expect(agreed).toEqual([{ version: '2026-12-27', adult: true }, { version: '2030-01-05', adult: true }])
})

test('a new phone: nothing else opens before agreeing, not even the email step; "Not now" signs out', async ({ page, context, api }) => {
  await languageKept(context)
  await page.goto('/signin')
  await expect(page.getByText(/Clozest is for people aged 18 or over/)).toBeVisible()
  await page.getByLabel('Mobile number').fill('98480 12345')
  await page.getByRole('button', { name: 'Send code' }).click()
  // The partner app names itself, so the SMS carries its hash (SMS Retriever fills the code in)
  await expect.poll(() => api.calls.find((c) => c.path.endsWith('/auth/otp/send'))?.body).toMatchObject({ phone: '9848012345', app: 'PARTNER' })
  await page.getByLabel('Code').fill('123456')
  await expect(page).toHaveURL(/\/welcome\/agree$/)
  for (const typed of ['/register', '/welcome/email', '/welcome/name']) {
    await page.goto(typed)
    await expect(page).toHaveURL(/\/welcome\/agree$/)
  }
  // Never a dead end: how to reach us from here
  await expect(page.getByRole('link', { name: 'Contact us' })).toBeVisible()
  await page.getByRole('button', { name: 'Not now: sign out' }).click()
  await expect(page).toHaveURL(/\/signin$/)
  expect(api.calls.some((c) => c.path.endsWith('/auth/me/consent'))).toBe(false)
})

test('the agree screen on a 360px phone in Kannada: readable, nothing sideways, the button reachable', async ({ page, context, api }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await context.addInitScript(() => {
    if (!localStorage.getItem('language')) localStorage.setItem('language', 'kn')
  })
  await page.goto('/signin')
  await page.locator('#phone').fill('98480 12345')
  await page.locator('form button[type="submit"]').click()
  await page.locator('#code').fill('123456')
  await expect(page).toHaveURL(/\/welcome\/agree$/)
  await expect(page.getByRole('heading', { name: 'ಆರಂಭಿಸುವ ಮೊದಲು' })).toBeVisible()
  await page.getByRole('checkbox').check()
  const agree = page.getByRole('button', { name: 'ಸಮ್ಮತಿಸಿ ಮುಂದುವರಿಯಿರಿ' })
  await agree.scrollIntoViewIfNeeded()
  await expect(agree).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await agree.click()
  await expect(page).toHaveURL(/\/welcome\/email$/)
  expect(api.agreed.get(api.user.id)).toBe('2026-12-27')
})

test('the policy changes while the app is open: agreeing once is enough', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/salon/day')
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  api.agreed.set(api.user.id, api.policyVersion)
  api.policyVersion = '2030-01-05'
  // The day board reads again by itself, so the agree screen may be there before this tap lands
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click({ timeout: 3000 }).catch(() => {})
  await expect(page).toHaveURL(/\/welcome\/agree$/)
  await page.getByRole('checkbox', { name: /I am 18 or older/ }).check()
  await page.getByRole('button', { name: 'Agree and continue' }).click()
  await expect(page).not.toHaveURL(/\/welcome\/agree$/)
  expect(api.calls.filter((c) => c.path.endsWith('/auth/me/consent')).map((c) => (c.body as { version: string }).version)).toEqual(['2030-01-05'])
})

/** No network for this request until the returned function is called. */
async function noNetworkFor(page: Page, path: string) {
  const cut = (route: Route) => route.abort('internetdisconnected')
  await page.route(path, cut)
  return () => page.unroute(path, cut)
}

for (const lang of ['te', 'ta'])
  test(`a new policy in ${lang} at 360 px: readable, the new words are in it; no network keeps the tick; "Not now" agrees to nothing`, async ({ page, context, api }) => {
    const read = (area: string) => JSON.parse(readFileSync(`src/i18n/${lang}/${area}.json`, 'utf8')) as Record<string, string>
    const auth = read('auth')
    await page.setViewportSize({ width: 360, height: 740 })
    await context.addInitScript((l) => localStorage.setItem('language', l), lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    api.agreed.set(api.user.id, '2026-11-15')
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    await page.goto('/salon/day')
    await expect(page).toHaveURL(/\/welcome\/agree$/)
    await expect(page.getByRole('heading', { name: auth.agreeChangedTitle })).toBeVisible()
    await fits()

    // The policy, with what is new in it, and back
    await page.getByRole('checkbox').check()
    await page.getByRole('link', { name: auth.agreePrivacyLink }).first().click()
    await expect(page.getByText(read('privacy').publicPage)).toBeVisible()
    await fits()
    await page.goBack()
    await expect(page.getByRole('checkbox')).toBeChecked()

    // No network: said, the tick stays, and nothing is agreed
    const back = await noNetworkFor(page, '**/auth/me/consent')
    const agree = page.getByRole('button', { name: auth.agreeButton })
    await agree.click()
    await expect(page.getByText(read('error').NETWORK)).toBeVisible()
    await expect(page).toHaveURL(/\/welcome\/agree$/)
    await expect(page.getByRole('checkbox')).toBeChecked()
    expect(api.agreed.get(api.user.id)).toBe('2026-11-15')
    await back()
    await agree.click()
    await expect(page).not.toHaveURL(/\/welcome\//)
    expect(api.agreed.get(api.user.id)).toBe(api.policyVersion)

    // Asked again for a later one: "Not now" signs out, also without network, and agrees to nothing
    api.policyVersion = '2030-01-05'
    await page.goto('/salon/day')
    await expect(page).toHaveURL(/\/welcome\/agree$/)
    await noNetworkFor(page, '**/auth/logout')
    await page.getByRole('button', { name: auth.agreeNotNow }).click()
    await expect(page).toHaveURL(/\/signin$/)
    expect(api.agreed.get(api.user.id)).not.toBe('2030-01-05')
  })

for (const lang of ['en', 'hi', 'te', 'ta', 'kn', 'mr'])
  test(`${lang}, 360 px, 100% and 130% text: the title is whole in the bar, all five points are there, nothing past the edge`, async ({ page, context, api }) => {
    const read = (area: string) => JSON.parse(readFileSync(`src/i18n/${lang}/${area}.json`, 'utf8')) as Record<string, string>
    const auth = read('auth')
    await page.setViewportSize({ width: 360, height: 740 })
    await context.addInitScript((l) => localStorage.setItem('language', l), lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    api.agreed.set(api.user.id, '2026-11-15')
    await page.goto('/salon/day')
    const title = page.getByRole('heading', { name: auth.agreeChangedTitle })
    await expect(title).toBeVisible()
    for (const size of ['100%', '130%']) {
      await page.evaluate((s) => { document.documentElement.style.fontSize = s }, size)
      // Two lines at most: a third would be cut off
      expect(await title.evaluate((e) => e.scrollHeight - e.clientHeight), size).toBeLessThanOrEqual(1)
      for (const point of [read('number').agreePoint, auth.agreePoint2, auth.agreePoint1, auth.agreeStaff, auth.agreePoint3]) await expect(page.getByText(point, { exact: true })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    }
  })
