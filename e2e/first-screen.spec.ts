import { istInstant, todayIst } from './mockApi'
import { expect, signedIn, test } from './helpers'

// Today on a small phone (360 × 640): + Walk-in and the day's first bookings on the first screen, without scrolling,
// with the first-time tips up (folded to one line) and in the long languages too. At 11 am, on the page and in the fake
// backend, whatever the hour the test runs at (after closing, the day shows more above the bookings).

test.use({ viewport: { width: 360, height: 640 } })

for (const lang of ['en', 'hi', 'te'] as const) {
  test(`360 × 640 in ${lang}: + Walk-in and the first booking show without scrolling, the tips one line`, async ({ page, context, api }) => {
    const now = new Date(istInstant(todayIst(), '11:00'))
    await page.clock.setFixedTime(now)
    api.nowMs = now.getTime()
    await signedIn(context, api)
    api.approvedSalon()
    await context.addInitScript((l) => localStorage.setItem('language', l), lang)
    api.addBooking({ startsAt: istInstant(todayIst(), '11:30'), customerName: 'Riya Sharma' })
    api.addBooking({ startsAt: istInstant(todayIst(), '12:30'), customerName: 'Arjun' })
    await page.goto('/salon/day')
    const first = page.getByRole('button', { name: /Riya Sharma/ }).first()
    await expect(first).toBeVisible()
    // The tips are up, folded to one line
    await expect(page.locator('section button[aria-expanded="false"]').first()).toBeVisible()
    const bar = await page.getByRole('navigation').last().boundingBox()
    const walkIn = await page.getByRole('button', { name: /^\+ / }).first().boundingBox()
    const card = await first.boundingBox()
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    // + Walk-in whole above the tab bar; the first booking's name and time too (its top 48 px)
    expect(walkIn!.y + walkIn!.height).toBeLessThanOrEqual(bar!.y)
    expect(card!.y + 48).toBeLessThanOrEqual(bar!.y)
  })
}

test('the language offer shows once: after the first time, never again (the globe and You → Language have it)', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon()
  await page.goto('/salon/day')
  const offer = page.getByRole('region', { name: 'Use the app in your language' })
  await expect(offer).toBeVisible()
  // Not answered: the next open doesn't ask again
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  await expect(offer).toBeHidden()
})
