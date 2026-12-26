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

test('two customers can\'t find the salon: once the first is answered, the one still waiting is on top, with the focus; the last one answered: on what became of it', async ({ page, context, api }) => {
  await live(context, api)
  lost(api, 'Kiran', 5)
  lost(api, 'Arjun', 6)
  await page.goto('/salon/day')
  await page.getByRole('region', { name: "Kiran can't find your salon." }).getByRole('button', { name: "I'm coming out" }).click()
  await expect(page.getByRole('heading', { name: "Arjun can't find your salon." })).toBeFocused()
  const names = await page.getByRole('main').locator('section').evaluateAll((all) => all.map((s) => s.getAttribute('aria-label')).filter(Boolean))
  expect(names.slice(0, 2)).toEqual(["Arjun can't find your salon.", 'Kiran knows.'])
  await page.waitForTimeout(900)   // past what still counts as a second tap
  await page.getByRole('region', { name: "Arjun can't find your salon." }).getByRole('button', { name: "I'm coming out" }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Arjun knows.' })).toBeFocused()
})

for (const [lang, size] of [['en', '100%'], ['te', '130%']] as const)
  test(`${lang} at ${size}, three can't find the salon: after each answer the next one is in sight with the focus, and a quick second tap answers nobody else`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await context.addInitScript(([l, s]) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = s })
    }, [lang, size])
    await signedIn(context, api)
    api.approvedSalon('OWNER', { category: 'UNISEX_SALON' })
    const ids = [lost(api, 'Kiran', 5), lost(api, 'Arjun', 6), lost(api, 'Meena', 7)]
    ids.forEach((id, i) => api.sendLost(id, { at: Date.now() - (3 - i) * 60_000 }))
    await page.goto('/salon/day')
    const first = page.locator('#lost')
    await expect(first).toContainText('Kiran')
    // The second tap of an impatient finger: on both answers of the next card, the moment it stands in the first one's place
    const tapAgain = () => page.evaluate(() => {
      const card = () => document.querySelector<HTMLElement>('#lost')
      const was = card()!.dataset.lostWaits
      const w = window as unknown as { tapped?: number }
      w.tapped = 0
      new MutationObserver((_, o) => {
        if (!card() || card()!.dataset.lostWaits === was) return
        o.disconnect()
        for (const e of card()!.querySelectorAll<HTMLElement>('button, a[href^="tel:"]')) if (!/booking|బుకింగ్/i.test(e.textContent!)) { e.click(); w.tapped!++ }
      }).observe(document.body, { childList: true, subtree: true, attributes: true })
    })
    for (const [who, next, left] of [['Kiran', 'Arjun', 2], ['Arjun', 'Meena', 1]] as const) {
      await expect(first).toContainText(who)
      await page.waitForTimeout(900)
      await tapAgain()
      await first.locator('button').first().click()
      await expect(first).toContainText(next)
      expect(await page.evaluate(() => (window as unknown as { tapped: number }).tapped)).toBe(2)
      await expect(first.locator('h2')).toBeFocused()
      const title = (await first.locator('h2').boundingBox())!
      expect(title.y).toBeGreaterThanOrEqual(48)
      expect(title.y + title.height).toBeLessThanOrEqual(640 - 60)
      await page.waitForTimeout(400)
      expect(ids.filter((id) => !api.lost.get(id)!.answer)).toHaveLength(left)
    }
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

test('Our work: a hidden photo removed: the focus is on the count', async ({ page, context, api }) => {
  await live(context, api)
  api.page.photos = [['w1', 'ON', null], ['w2', 'HIDDEN', 'PERSON']].map(([id, state, hiddenFor]) => ({ id, fileId: `f${id}`, serviceId: 'v1', state, reason: null, hiddenFor, reply: null, repliedAt: null })) as never
  await page.goto('/setup/page/work')
  await page.getByRole('button', { name: 'Remove' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByText('1 of 12')).toBeFocused()
})

test('the number saved: the focus is on what is said about it', async ({ page, context, api }) => {
  await live(context, api)
  Object.assign(api.page, { number: null, who: 'EVERYBODY' })
  await page.goto('/setup/number')
  await page.getByText('The one you sign in with', { exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('#number-said')).toBeFocused()
  await expect(page.locator('#number-said')).toHaveText('Saved. Customers see +91 98480 12345 now.')
  // A landline: nothing is "saved" yet, so the question has it, with our call under it
  await page.getByText('Another number', { exact: true }).click()
  await page.getByLabel('The number customers can call').fill('40 2345 6789')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('#public-number-title')).toBeFocused()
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

  test('Check and send: "Change" address or number opens a screen with an arrow, back to it; in sign-up itself it has none', async ({ page, context, api }) => {
    await signedIn(context, api)
    api.shop = MockApi.shopOf({ status: 'DRAFT', category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' })
    await page.goto('/register/review')
    await page.getByRole('link', { name: 'Change: Number customers can call' }).click()
    await expect(page).toHaveURL(/\/register\?from=review/)
    await arrow(page).click()
    await expect(page).toHaveURL(/\/register\/review$/)
    await page.goto('/register')
    await expect(page.getByLabel('Salon name')).toBeVisible()
    await expect(arrow(page)).toHaveCount(0)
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

/** Buttons and links that stand alone and are less than 48 px tall or wide; a link inside a sentence is part of its text. */
const small = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a[href], summary')]
      .filter((e) => {
        const r = e.getBoundingClientRect()
        if (r.width < 2 || r.height < 2 || e.closest('.sr-only, [aria-hidden=true], [role=application]') || getComputedStyle(e).visibility === 'hidden') return false
        const inText = getComputedStyle(e).display === 'inline' && [...e.parentElement!.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim().length > 1)
        return !inText && (r.height < 47.5 || r.width < 47.5)
      })
      .map((e) => `${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`),
  )

test.describe('48 px to tap: every button and link that stands alone', () => {
  // One test a screen: all of them in one ran close to its time limit on a slow machine
  const LIVE = ['/salon/day', '/salon/bookings', '/setup', '/more', '/setup/services', '/setup/staff', '/setup/page', '/setup/page/work', '/setup/page/good-to-know', '/setup/page/stand-for', '/setup/number', '/setup/kind', '/salon/share', '/salon/google', '/notifications', '/salon/walk-in', '/help']
  const DRAFT = ['/register', '/register/salon', '/register/services', '/register/hours', '/register/review']
  for (const [status, path] of [...LIVE.map((p) => ['APPROVED', p]), ['PENDING_VISIT', '/salon/day'], ...DRAFT.map((p) => ['DRAFT', p])]) {
    test(`${path} (${status})`, async ({ page, context, api }) => {
      await live(context, api)
      await page.setViewportSize({ width: 360, height: 740 })
      lost(api, 'Kiran', 5)
      if (status !== 'APPROVED') api.shop = MockApi.shopOf({ status, category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' })
      await page.goto(path)
      await expect(page.getByRole('main')).toBeVisible()
      await expect(page.getByRole('main').getByRole('status', { name: 'Loading' })).toHaveCount(0)
      await page.waitForTimeout(400)
      expect(await small(page)).toEqual([])
    })
  }
})

test('"Woman" under her name: the way to take it off stands in You, also without the message, and only while it is shown', async ({ page, context, api }) => {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('BARBER')
  await page.goto('/more')
  const row = page.getByRole('link', { name: 'Customers see “Woman” under your name' })
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible()
  await expect(row).toHaveCount(0)
  api.page.me = api.myStaffId
  api.page.women.ids = [api.myStaffId!]
  await page.reload()
  await row.click()
  await page.getByRole('button', { name: 'Take it off' }).click()
  await expect(page.getByText("Customers don't see it.")).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible()
  await expect(row).toHaveCount(0)
})

test("your salon's page with the services and the photos not read: never \"Add\" over what she has", async ({ page, context, api }) => {
  await live(context, api)
  api.page.knownFor = ['v1']
  api.page.photos = [{ id: 'w1', fileId: 'fw1', serviceId: 'v1', state: 'ON', reason: null, hiddenFor: null, reply: null, repliedAt: null }]
  await context.route(/\/salon\/(services|page\/photos)$/, (r) => (r.request().method() === 'GET' ? r.abort() : r.fallback()))
  await page.goto('/setup/page')
  for (const name of [/^Known for/, /^Our work/]) {
    const row = page.getByRole('main').getByRole('link', { name })
    await expect(row).toContainText('…')
    await expect(row).not.toContainText('Add')
  }
})

test('sign-up with 130% text at 360 px: no step name is broken inside a word, and the title is whole', async ({ page, context, api }) => {
  await signedIn(context, api)
  await context.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' }))
  api.shop = MockApi.shopOf({ status: 'DRAFT', category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' })
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/register/photos')
  const names = page.getByRole('list', { name: 'Steps' }).getByRole('listitem')
  await expect(names).toHaveCount(5)
  for (const pill of await names.all()) expect((await pill.locator('span[class*=rounded-full]').boundingBox())!.height).toBeLessThan(30)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  const title = page.getByRole('heading', { level: 1 })
  expect(await title.evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1)).toBe(true)
})
