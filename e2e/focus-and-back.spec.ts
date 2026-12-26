import type { BrowserContext, Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { expect, languageKept, myDoor, signedIn, test } from './helpers'

/** Where she lands after a tap: the focus, and the arrow as the phone's Back. */
const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()
const pushed = (page: Page, type: string) => page.evaluate((x) => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { kind: 'push', type: x } })), type)
const lost = (api: MockApi, name: string, minutes: number) => {
  const id = api.addBooking({ startsAt: at(minutes), customerName: name, customerPhone: '9811122233', serviceIds: ['v1'] }).id as string
  api.sendLost(id)
  return id
}
async function live(context: BrowserContext, api: MockApi, over: Record<string, unknown> = {}) {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('OWNER', { category: 'UNISEX_SALON', ...over })
}
const arrow = (page: Page) => page.getByRole('button', { name: 'Back', exact: true })

test('approved while Today is open: it says so at once, with the QR code; "Later" leaves the focus on the day', async ({ page, context, api }) => {
  await live(context, api, { status: 'PENDING_VISIT', approvedAt: null })
  await page.goto('/salon/day')
  await expect(page.getByRole('region', { name: "We're checking your salon" })).toBeVisible()
  api.shop = { ...api.shop!, status: 'APPROVED' }
  await pushed(page, 'SHOP_APPROVED')
  await expect(page.getByRole('region', { name: /is on Clozest/ })).toBeVisible()
  await expect(page.getByText('Tip 1 of 6')).toHaveCount(0)
  await page.getByRole('button', { name: 'Later' }).click()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeFocused()
})

test('waiting, at 360 x 640: the alerts box has no empty space, and its button stands above the bottom bar', async ({ page, context, api }) => {
  await context.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>
    w.PushManager ??= class {}
    w.Notification ??= class { static permission = 'default' }
  })
  await live(context, api, { status: 'PENDING_VISIT' })
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/salon/day')
  const button = page.getByRole('button', { name: 'Turn on booking alerts' })
  await expect(button).toBeVisible()
  const words = (await page.getByText('Booking alerts are off', { exact: false }).last().locator('xpath=..').boundingBox())!
  const box = (await button.boundingBox())!
  expect(box.y - (words.y + words.height)).toBeLessThan(20)
  expect(words.height).toBeLessThan(80)
  const bar = (await page.getByRole('navigation', { name: 'Main' }).boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y)
})

test('two customers can\'t find the salon: once the first is answered, the one still waiting is on top, and the focus is on "Kiran knows."', async ({ page, context, api }) => {
  await live(context, api)
  lost(api, 'Kiran', 5)
  lost(api, 'Arjun', 6)
  await page.goto('/salon/day')
  await page.getByRole('region', { name: "Kiran can't find your salon." }).getByRole('button', { name: "I'm coming out" }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Kiran knows.' })).toBeFocused()
  const names = await page.getByRole('main').locator('section').evaluateAll((all) => all.map((s) => s.getAttribute('aria-label')).filter(Boolean))
  expect(names.slice(0, 2)).toEqual(["Arjun can't find your salon.", 'Kiran knows.'])
})

test('a booking opens on the customer\'s name: Enter neither calls nor starts it; its steps still take the focus', async ({ page, context, api }) => {
  await live(context, api)
  const id = api.addBooking({ startsAt: at(5), customerName: 'Kiran', customerPhone: '9811122233', serviceIds: ['v1'] }).id as string
  await page.goto('/salon/day')
  await page.getByRole('button', { name: /Kiran/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Kiran' })
  await expect(sheet.getByRole('heading', { name: 'Kiran' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(sheet.getByRole('heading', { name: 'Kiran' })).toBeFocused()
  expect(api.appointments.find((a) => a.id === id)!.status).toBe('CONFIRMED')
  await sheet.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(sheet.getByRole('textbox').first()).toBeFocused()
})

test('closed, the QR code and the large poster give the focus back to their button', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/salon/share')
  const show = page.getByRole('button', { name: 'Show my QR' })
  await show.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect(show).toBeFocused()
  await show.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await expect(show).toBeFocused()
  const poster = page.getByRole('button', { name: /^Poster for/ })
  await poster.click()
  await page.getByRole('dialog').getByRole('button').click()
  await expect(poster).toBeFocused()
})

test('sign-up: after "Yes, this is my door" the focus is on the line that says so', async ({ page, context, api }) => {
  await signedIn(context, api)
  await page.goto('/register')
  await page.getByRole('button', { name: 'Use my location' }).click()
  await myDoor(page)
  await expect(page.locator('#door-done')).toBeFocused()
})

test('Our work: a photo closed, and one removed: the focus is on it, and then on the count', async ({ page, context, api }) => {
  await live(context, api)
  api.page.photos = ['w1', 'w2'].map((id) => ({ id, fileId: `f${id}`, serviceId: 'v1', state: 'ON' as const, reason: null, hiddenFor: null, reply: null, repliedAt: null }))
  await page.goto('/setup/page/work')
  const second = page.locator('#photo-w2')
  await second.click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(second).toBeFocused()
  await second.click()
  await page.getByRole('button', { name: 'Remove' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByText('1 of 12')).toBeFocused()
})

test.describe('the arrow does what the phone\'s Back does', () => {
  test('Today, your page, Our work: two arrows lead back to Today, and so does Back', async ({ page, context, api }) => {
    await live(context, api, { status: 'PENDING_VISIT' })
    for (const back of [() => arrow(page).click(), () => page.goBack()]) {
      await page.goto('/salon/day')
      await page.getByRole('region', { name: 'Next step' }).getByRole('link', { name: 'Open your page' }).click()
      await page.getByRole('main').getByRole('link', { name: /^Our work/ }).click()
      await expect(page).toHaveURL(/\/work$/)
      await back()
      await expect(page).toHaveURL(/\/setup\/page$/)
      await back()
      await expect(page).toHaveURL(/\/salon\/day$/)
    }
  })

  test('Check and send: "Change" services or hours, and the arrow or Save leads back to it, once', async ({ page, context, api }) => {
    await signedIn(context, api)
    api.shop = MockApi.shopOf({ status: 'DRAFT', category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' })
    await page.goto('/register/hours')
    await page.getByRole('link', { name: 'Keep these hours' }).or(page.getByRole('link', { name: /hours/i }).last()).first().click()
    await expect(page).toHaveURL(/\/register\/review$/)
    const change = (what: string) => page.getByRole('link', { name: `Change: ${what}` }).or(page.getByRole('link', { name: new RegExp(`change.*${what}`, 'i') })).first()
    await change('services').click()
    await expect(page).toHaveURL(/\/register\/services/)
    await arrow(page).click()
    await expect(page).toHaveURL(/\/register\/review$/)
    await change('services').click()
    await page.getByRole('button', { name: 'Back to the review' }).click()
    await expect(page).toHaveURL(/\/register\/review$/)
    await change('hours').click()
    await page.getByRole('button', { name: 'Save and continue' }).click()
    await expect(page).toHaveURL(/\/register\/review$/)
    // Not a pile of the same screen behind it
    await arrow(page).click()
    await expect(page).toHaveURL(/\/register\/hours$/)
  })

  test('Check and send without an answer for the photos or the number: nothing is called missing, it can\'t be sent, and Try again reads them', async ({ page, context, api }) => {
    await signedIn(context, api)
    api.shop = MockApi.shopOf({ status: 'DRAFT', category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' })
    let down = true
    await context.route(/\/(shops\/me\/photos|salon\/public-number)$/, (r) => (down && r.request().method() === 'GET' ? r.abort() : r.fallback()))
    await page.goto('/register/review')
    const again = page.getByRole('button', { name: 'Try again' })
    await expect(again.last()).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('Add at least 1 photo of the inside')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Send/ })).toBeDisabled()
    down = false
    await again.last().click()
    await expect(again).toHaveCount(0)
  })
})
