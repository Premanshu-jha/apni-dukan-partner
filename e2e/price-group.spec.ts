import type { BrowserContext, Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { expect, languageKept, signedIn, test } from './helpers'

/**
 * The salon's price group (backend SalonPriceGroups): Check and send, Services and prices, and Today. Who has which group,
 * when it moves and what is missing is worked out by e2e/priceGroupMock.ts as the backend does; the clock is clock.ts's
 * Wednesday 23 December 2026, so the 7 and 30 days are the same every time.
 */
const DAY = 86_400_000
const service = (id: string, name: string, durationMinutes: number, rupees: number, priceIsFrom = false) =>
  ({ id, name, durationMinutes, pricePaise: rupees * 100, priceIsFrom, active: true, sortOrder: 0, returnAfterDays: 21, version: 0 })
const LIST = () => [service('v1', 'Haircut', 30, 250), service('v2', 'Beard trim', 20, 150), service('v3', 'Facial', 45, 900), service('v4', 'Eyebrow threading', 15, 50)]

/** A salon about to be sent. */
async function draft(context: BrowserContext, api: MockApi, services = LIST(), over: Record<string, unknown> = {}) {
  await signedIn(context, api)
  await languageKept(context)
  api.shop = MockApi.shopOf({ status: 'DRAFT', category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5', ...over })
  api.insidePhotoIds = ['f-in1', 'f-in2']
  api.services = services
}
/** A live salon in the middle group, `days` days after its group was first shown. */
async function live(context: BrowserContext, api: MockApi, { days = 40, services = LIST(), over = {} as Record<string, unknown>, role = 'OWNER' as 'OWNER' | 'HELPER' } = {}) {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon(role, { category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5', ...over })
  api.services = services
  for (const s of api.staff) s.serviceIds = services.map((v) => v.id)
  api.priceGroups.state = { group: 'MID', followsUntil: Date.now() + (7 - days) * DAY }
}
/** Our words as they are read: a group's name is kept on one line by a joiner between its signs and hyphens that don't break. */
const said = (words: string) => new RegExp(words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/₹(?=₹)/g, '₹\u2060?').replace(/-/g, '[-\u2011]').replace(/ /g, '\\s'))
const group = (page: Page) => page.getByRole('region', { name: 'Price group' })
const past = (page: Page) => page.evaluate(() => [...document.querySelectorAll('main *, [role=dialog] *')].filter((e) => !e.closest('[data-scroll-x], .leaflet-container, .sr-only') && e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 90)))
const calls = (api: MockApi, end: string) => api.calls.filter((c) => c.path.endsWith(end) && c.method !== 'GET').length
/** A new price for the first service of the list. */
async function price(page: Page, name: RegExp, rupees: string) {
  await page.getByRole('button', { name }).click()
  await page.getByRole('textbox', { name: /^Price/ }).fill(rupees)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
}

test.describe('before the salon is sent (Check and send)', () => {
  test('the group from her own prices; "How?" shows each price, why, and the middle one ringed; its title is read first and Escape closes it', async ({ page, context, api }) => {
    await draft(context, api)
    await page.goto('/register/review')
    await expect(group(page)).toContainText(said('₹₹Mid-range'))
    await expect(group(page)).toContainText('Worked out from your prices. Customers see it.')
    await group(page).getByRole('button', { name: 'How?' }).click()
    const sheet = page.getByRole('dialog', { name: 'How we work it out' })
    await expect(sheet.getByRole('heading')).toBeFocused()
    await expect(sheet.getByRole('listitem')).toHaveCount(4)
    await expect(sheet.getByRole('listitem').filter({ hasText: "Haircut (men's)" })).toContainText(said('₹200 to ₹499 is ₹₹ Mid-range'))
    await expect(sheet.getByRole('listitem').filter({ hasText: 'Facial' })).toContainText(said('up to ₹999 is ₹ Pocket-friendly'))
    // Of four, the lower of the two in the middle
    await expect(sheet.locator('[data-middle]')).toHaveCount(1)
    await expect(sheet.locator('[data-middle]')).toHaveText('₹₹')
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
  })

  test('sent before the question was there: the number is what is missing, Send leads to it, and once chosen the salon goes', async ({ page, context, api }) => {
    await draft(context, api)
    api.page.number = null
    await page.goto('/register/review')
    const send = page.getByRole('button', { name: /Send to Clozest/ })
    await expect(page.locator('#review-number')).toContainText('Customers need a number to call.')
    await send.click()
    await expect(page.locator('#review-number')).toBeFocused()
    expect(api.shop!.status).toBe('DRAFT')
    await page.getByRole('link', { name: 'Change: Number customers can call' }).click()
    await page.getByText('The one you sign in with', { exact: true }).click()
    await page.getByRole('button', { name: 'Save and continue' }).click()
    await expect(page).toHaveURL(/\/register\/review$/)
    await expect(page.locator('#review-number')).toContainText('+91 98480 12345')
    await send.click()
    await expect.poll(() => api.shop!.status).toBe('PENDING_VISIT')
  })

  test('"A price is typed wrong" opens her services and prices', async ({ page, context, api }) => {
    await draft(context, api)
    await page.goto('/register/review')
    await group(page).getByRole('button', { name: 'Is this wrong? Tell us' }).click()
    await page.getByRole('dialog', { name: "What's wrong?" }).getByRole('button', { name: /A price is typed wrong/ }).click()
    await expect(page).toHaveURL(/\/register\/services/)
  })

  test('"My prices are right, the group isn\'t": tapped empty it marks the box; offline her words stay; then it is sent once, and the salon can still be sent', async ({ page, context, api }) => {
    await draft(context, api)
    await page.goto('/register/review')
    await group(page).getByRole('button', { name: 'Is this wrong? Tell us' }).click()
    await page.getByRole('button', { name: "My prices are right, the group isn't" }).click()
    const box = page.getByLabel('Tell us why')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(box).toBeFocused()
    expect(calls(api, '/note')).toBe(0)
    await box.fill('My facial is a small one, 30 minutes.')
    api.offline = true
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByText('Not sent. What you wrote is still here. Try again.')).toBeVisible()
    await expect(box).toHaveValue('My facial is a small one, 30 minutes.')
    api.offline = false
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(group(page).getByText('Sent. You can still send your salon to us for checking.')).toBeVisible()
    await expect(group(page).getByRole('button')).toHaveCount(0)
    expect(api.priceGroups.note!.words).toBe('My facial is a small one, 30 minutes.')
    await page.getByRole('button', { name: 'Send to Clozest' }).click()
    await expect.poll(() => api.shop!.status).toBe('PENDING_VISIT')
  })

  for (const [kind, words, list] of [
    ['UNISEX_SALON', 'If you do it, add Haircut with its price, and customers can find you by price too.', []],
    ['MENS_SALON', 'If you do it, add Haircut with its price, and customers can find you by price too.', []],
    ['BEAUTY_PARLOUR', 'Add two of these if you do them:', ["Women's haircut", 'Eyebrow threading', 'Face clean-up', 'Facial']],
    ['SPA_WELLNESS', 'If you do it, add “Body massage, 60 minutes” with its price, and customers can find you by price too.', []],
  ] as const) {
    test(`no group yet, ${kind}: exactly what to add, by the names in our list`, async ({ page, context, api }) => {
      await draft(context, api, [service('v5', 'Hair colour', 90, 1200, true)], { category: kind })
      await page.goto('/register/review')
      await expect(group(page)).toContainText('No price group yet')
      await expect(group(page)).toContainText(words)
      await expect(group(page).getByRole('listitem')).toHaveText([...list])
      await expect(group(page).getByRole('button', { name: 'How?' })).toHaveCount(0)
    })
  }

  test('no group yet: "Add services" goes straight there', async ({ page, context, api }) => {
    await draft(context, api, [service('v1', 'Waxing', 30, 400)])
    await page.goto('/register/review')
    await expect(group(page)).toContainText('No price group yet')
    await group(page).getByRole('button', { name: 'Add services' }).click()
    await expect(page).toHaveURL(/\/register\/services/)
  })

  test('a parlour with one of them already: add one more of the others', async ({ page, context, api }) => {
    await draft(context, api, [service('v3', 'Facial', 45, 900)], { category: 'BEAUTY_PARLOUR' })
    await page.goto('/register/review')
    await expect(group(page)).toContainText('Add one of these if you do it:')
    await expect(group(page).getByRole('listitem')).toHaveText(["Women's haircut", 'Eyebrow threading', 'Face clean-up'])
  })

  test('only bridal work: found by searching Bridal, nothing to add and nothing to complain about', async ({ page, context, api }) => {
    await draft(context, api, [service('b1', 'Bridal make-up', 180, 12000, true)], { category: 'BEAUTY_PARLOUR' })
    await page.goto('/register/review')
    await expect(group(page)).toContainText('Customers find you by searching Bridal.')
    await expect(group(page).getByRole('button')).toHaveCount(0)
  })

  test('the group can\'t be read: said in one line, the salon can still be sent, and Try again brings it', async ({ page, context, api }) => {
    await draft(context, api)
    api.priceGroups.busy = 99
    await page.goto('/register/review')
    await expect(page.getByText("Couldn't load your price group.")).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'Send to Clozest' })).toBeEnabled()
    api.priceGroups.busy = 0
    await page.getByRole('status').filter({ hasText: "Couldn't load" }).getByRole('button', { name: 'Try again' }).click()
    await expect(group(page)).toContainText(said('Mid-range'))
  })

  test('a backend without price groups yet (404): the screen is as before, with nothing about them', async ({ page, context, api }) => {
    await draft(context, api)
    api.priceGroups.missing = true
    await page.goto('/register/review')
    await expect(page.getByRole('button', { name: 'Send to Clozest' })).toBeVisible()
    await expect(group(page)).toHaveCount(0)
    await expect(page.getByText("Couldn't load your price group.")).toHaveCount(0)
  })
})

test.describe('Services and prices', () => {
  test('after the first 7 days a dearer list moves in 30 days, with the date; the old prices back, it stays', async ({ page, context, api }) => {
    await live(context, api, { services: [service('v1', 'Haircut', 30, 250)] })
    await page.goto('/setup/services')
    await expect(page.getByText(said('Price group: ₹₹ Mid-range'))).toBeVisible()
    await price(page, /^Haircut/, '600')
    // 23 December and 30 days
    await expect(page.getByText(said('Keep these prices and you move to ₹₹₹ Higher-priced on 22 January. Customers see your new prices now.'))).toBeVisible()
    await expect(page.getByText(said('Price group: ₹₹ Mid-range'))).toBeVisible()   // not yet
    await price(page, /^Haircut/, '400')
    await expect(page.getByText(said('Your price group stays ₹₹ Mid-range.'))).toBeVisible()
    await expect(page.getByText(/Keep these prices/)).toHaveCount(0)
  })

  test('within the first 7 days the group changes at once', async ({ page, context, api }) => {
    await live(context, api, { days: 6, services: [service('v1', 'Haircut', 30, 250)] })
    await page.goto('/setup/services')
    await price(page, /^Haircut/, '600')
    await expect(page.getByText(said('Your price group is now ₹₹₹ Higher-priced.'))).toBeVisible()
    await expect(page.getByText(said('Price group: ₹₹₹ Higher-priced'))).toBeVisible()
  })

  test('a coming move is still said after the app is closed and opened again; leaving a group is said too', async ({ page, context, api }) => {
    await live(context, api)
    api.priceGroups.state = { ...api.priceGroups.state!, next: 'POCKET', nextSince: Date.now() - 10 * DAY }
    await page.goto('/setup/services')
    await expect(page.getByText(said('Keep these prices and you move to ₹ Pocket-friendly on 12 January.'))).toBeVisible()
    api.priceGroups.state = { ...api.priceGroups.state!, next: null, nextSince: Date.now() }
    await page.reload()
    await expect(page.getByText('With these services you have no price group from 22 January.')).toBeVisible()
  })

  test('told from "How?", and our answer comes back here once, with the reason', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto('/setup/services')
    await page.getByRole('button', { name: 'How?' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Is this wrong? Tell us' }).click()
    await page.getByRole('button', { name: "My prices are right, the group isn't" }).click()
    await page.getByLabel('Tell us why').fill('Most people come for haircuts.')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByText("Sent. We'll answer you here.")).toBeVisible()
    api.priceGroups.note = { ...api.priceGroups.note!, answer: 'RIGHT', reason: 'Three of your four prices are in the middle.' }
    await page.reload()
    await expect(page.getByText('We looked: your group is right. Three of your four prices are in the middle.')).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await page.reload()
    await expect(page.getByText(said('Price group: ₹₹ Mid-range'))).toBeVisible()
    await expect(page.getByText(/We looked/)).toHaveCount(0)
  })

  test('a bridal trial just added: what it is for, and a break for the wedding day', async ({ page, context, api }) => {
    await live(context, api)
    api.staff = api.staff.slice(0, 1)
    await page.goto('/setup/services')
    await page.getByRole('button', { name: '+ Add a service' }).click()
    await page.getByRole('dialog').getByLabel(/name/i).first().fill('Bridal trial')
    await page.getByRole('textbox', { name: /^Price/ }).fill('2000')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const sheet = page.getByRole('dialog', { name: 'Bridal trial' })
    await expect(sheet).toContainText('For a wedding day, block the time with a Break, up to 90 days ahead.')
    await sheet.getByRole('button', { name: 'Add a break' }).click()
    await expect(page).toHaveURL(/\/salon\/time-off$/)
  })

  test('a helper sees the services as before and is never asked about the group', async ({ page, context, api }) => {
    await live(context, api, { role: 'HELPER' })
    api.priceGroups.suggestions = [{ id: 'q1', serviceId: 'v1', oldPaise: 25000, newPaise: 20000 }]
    await page.goto('/setup/services')
    await expect(page.getByText('Beard trim')).toBeVisible()
    await expect(page.getByText(/Price group/)).toHaveCount(0)
    await page.goto('/salon/day')
    await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
    await expect(page.getByText(/typed wrong/)).toHaveCount(0)
    expect(api.calls.filter((c) => c.path.includes('price-group'))).toEqual([])
  })
})

test.describe('our team asks about a price', () => {
  const ask = (api: MockApi) => {
    api.services[0].pricePaise = 200000
    api.priceGroups.suggestions = [{ id: 'q1', serviceId: 'v1', oldPaise: 200000, newPaise: 20000 }]
  }
  const question = 'We think Haircut ₹2,000 is typed wrong. Change it to ₹200?'

  test('on Today: Yes changes the price, says so, and the question is gone; it is the one orange button', async ({ page, context, api }) => {
    await live(context, api)
    ask(api)
    await page.goto('/salon/day')
    await expect(page.getByRole('heading', { name: question })).toBeVisible()
    await page.getByRole('button', { name: 'Yes, change it' }).click()
    await expect(page.getByText('Haircut is now ₹200.')).toBeVisible()
    await expect(page.getByRole('heading', { name: question })).toHaveCount(0)
    expect(api.services[0].pricePaise).toBe(20000)
  })

  test('on Services: No keeps it; a lost connection keeps the question', async ({ page, context, api }) => {
    await live(context, api)
    ask(api)
    await page.goto('/setup/services')
    await expect(page.getByRole('heading', { name: question })).toBeVisible()
    api.offline = true
    await page.getByRole('button', { name: "No, it's right" }).click()
    await expect(page.locator('section').filter({ hasText: question }).getByRole('alert')).toBeVisible()
    api.offline = false
    await page.getByRole('button', { name: "No, it's right" }).click()
    await expect(page.getByText('OK. Haircut stays ₹2,000.')).toBeVisible()
    await expect(page.getByRole('heading', { name: question })).toHaveCount(0)
    expect(api.services[0].pricePaise).toBe(200000)
  })

  test('"It\'s another price": the service opens, and the question stays until another price is saved', async ({ page, context, api }) => {
    await live(context, api)
    ask(api)
    await page.goto('/salon/day')
    await page.getByRole('button', { name: "It's another price" }).click()
    await expect(page).toHaveURL(/\/setup\/services$/)   // said once: not again on a reload
    const box = page.getByRole('textbox', { name: /^Price/ })
    await expect(box).toHaveValue('2000')
    // Closed without a price: still asked, here and on Today
    await page.keyboard.press('Escape')
    await expect(page.getByRole('heading', { name: question })).toBeVisible()
    await page.getByRole('button', { name: "It's another price" }).click()
    await box.fill('250')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await page.getByRole('button', { name: 'Yes, ₹250 is right' }).click()   // less than half of before: asked as always
    await expect(page.getByRole('heading', { name: question })).toHaveCount(0)
    expect(api.services[0].pricePaise).toBe(25000)
    expect(calls(api, '/answer')).toBe(0)
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page).toHaveURL(/\/salon\/day$/)
    await expect(page.getByRole('heading', { name: question })).toHaveCount(0)
  })

  test('answered on another phone meanwhile: that is said, and the question goes', async ({ page, context, api }) => {
    await live(context, api)
    ask(api)
    await page.goto('/salon/day')
    await expect(page.getByRole('heading', { name: question })).toBeVisible()
    api.priceGroups.suggestions[0].answered = true
    await page.getByRole('button', { name: 'Yes, change it' }).click()
    await expect(page.getByText('This question is answered already.')).toBeVisible()
    await expect(page.getByRole('heading', { name: question })).toHaveCount(0)
    expect(api.services[0].pricePaise).toBe(200000)
  })
})

test.describe('"Levels are gone" on Today', () => {
  test('what customers see now and 7 days to correct; it stays until closed, then never again', async ({ page, context, api }) => {
    await live(context, api, { days: 1 })
    api.priceGroups.state!.levelCard = true
    await page.goto('/salon/day')
    const card = page.getByRole('region', { name: 'Levels are gone.' })
    await expect(card).toContainText(said('Customers now see your price group: ₹₹ Mid-range. It comes from your own prices.'))
    await expect(card).toContainText('Correct it within 7 days and your group changes at once.')
    await card.getByRole('button', { name: 'How?' }).click()
    await page.getByRole('dialog', { name: 'How we work it out' }).getByRole('button', { name: 'Close', exact: true }).last().click()
    await page.reload()
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: 'Close' }).click()
    await expect(card).toHaveCount(0)
    await expect.poll(() => calls(api, '/levels-gone-seen')).toBe(1)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
    await expect(card).toHaveCount(0)
  })

  test('at 360 x 740 with the booking alerts off: this news and the alerts only, no tip, and "+ Walk-in" without scrolling', async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await live(context, api, { days: 8 })
    api.priceGroups.state!.levelCard = true
    await page.goto('/salon/day')
    await expect(page.getByRole('region', { name: 'Levels are gone.' })).toBeVisible()
    await expect(page.getByText('Booking alerts are off. You may miss bookings.')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Tips for using the app' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Get your salon ready' })).toHaveCount(0)
    const bar = (await page.getByRole('navigation').last().boundingBox())!
    const walkIn = (await page.getByRole('button', { name: /Walk-in/ }).boundingBox())!
    expect(walkIn.y + walkIn.height).toBeLessThanOrEqual(bar.y)
  })

  test('told us from the card: said in the card; after the 7 days nothing is promised about changing at once', async ({ page, context, api }) => {
    await live(context, api, { days: 8 })
    api.priceGroups.state!.levelCard = true
    await page.goto('/salon/day')
    const card = page.getByRole('region', { name: 'Levels are gone.' })
    await expect(card).toBeVisible()
    await expect(card.getByText(/within 7 days/)).toHaveCount(0)
    await card.getByRole('button', { name: 'Is this wrong? Tell us' }).click()
    await page.getByRole('button', { name: "My prices are right, the group isn't" }).click()
    await page.getByLabel('Tell us why').fill('Most people come for haircuts.')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(card.getByText("Sent. We'll answer you here.")).toBeVisible()
  })
})

for (const lang of ['te', 'hi'] as const) {
  for (const large of [false, true]) {
    test(`${lang} at 360 px${large ? ' with 130% text' : ''}, long names and big prices: the group's screens run past no edge`, async ({ page, context, api }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await context.addInitScript(([l, big]) => {
        localStorage.setItem('language', l as string)
        if (big) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
      }, [lang, large] as const)
      const services = [service('v1', 'Haircut', 30, 125000), service('v2', 'Beard trim', 20, 99999), service('v3', 'Facial', 45, 250000, true), service('v7', 'శ్రీ వెంకటేశ్వర ప్రత్యేక పెళ్లికూతురు అలంకరణ మరియు జుట్టు సింగారం', 180, 450000, true)]
      const names = { name: 'శ్రీ వెంకటేశ్వర యూనిసెక్స్ సెలూన్ అండ్ బ్యూటీ పార్లర్', area: 'दिलसुखनगर चैतन्यपुरी कॉलोनी' }
      await draft(context, api, services, names)
      await page.goto('/register/review')
      await expect(page.locator('section[aria-label]').filter({ hasText: '₹₹₹' }).first()).toBeVisible()
      expect(await past(page)).toEqual([])
      await page.locator('section[aria-label] button').first().click()
      await expect(page.getByRole('dialog')).toBeVisible()
      expect(await past(page)).toEqual([])

      await live(context, api, { days: 1, services, over: names })
      api.priceGroups.state = { group: 'MID', followsUntil: Date.now() - DAY, next: 'HIGHER', nextSince: Date.now(), levelCard: true }
      api.priceGroups.suggestions = [{ id: 'q1', serviceId: 'v7', oldPaise: 45000000, newPaise: 4500000 }]
      for (const path of ['/setup/services', '/salon/day']) {
        await page.goto(path)
        await expect(page.locator('#price-question')).toBeVisible()
        expect(await past(page), path).toEqual([])
      }
      // The question first, then what is new about levels
      await page.locator('section[aria-labelledby=price-question] button').nth(1).click()
      await expect(page.locator('#levels-gone')).toBeVisible()
      expect(await past(page)).toEqual([])
    })
  }
}

test.describe('a "from" price doesn\'t count', () => {
  const only = () => [service('v1', 'Haircut', 30, 99, true)]
  const LINE = 'Prices with “from” don\'t count for your price group. Give Haircut one fixed price, and customers can find you by price too.'

  test('Services: said only then, with the way to that service; one fixed price, and there is a group', async ({ page, context, api }) => {
    await live(context, api, { services: only() })
    api.priceGroups.state = { group: null, followsUntil: Date.now() }
    await page.goto('/setup/services')
    await expect(group(page)).toContainText(LINE)
    await expect(group(page)).not.toContainText('add Haircut')   // she has it
    await group(page).getByRole('button', { name: 'Change Haircut' }).click()
    const sheet = page.getByRole('dialog')
    await sheet.getByRole('checkbox').uncheck()
    await sheet.getByRole('textbox', { name: /^Price/ }).fill('250')
    await sheet.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByText(said('Price group: ₹₹ Mid-range'))).toBeVisible()
    await expect(page.getByText('Prices with “from”')).toHaveCount(0)
  })

  test('Check and send: the same, and the button opens that service in the sign-up step', async ({ page, context, api }) => {
    await draft(context, api, only())
    await page.goto('/register/review')
    await expect(group(page)).toContainText(LINE)
    await group(page).getByRole('button', { name: 'Change Haircut' }).click()
    await expect(page).toHaveURL(/\/register\/services\?from=review$/)
    await expect(page.locator('#svc-name')).toHaveValue('Haircut')
  })

  test('with a group: only the first sentence, under "How?"; none left out: nothing', async ({ page, context, api }) => {
    await live(context, api, { services: [...LIST().slice(0, 3), service('v4', 'Eyebrow threading', 15, 50, true)] })
    await page.goto('/setup/services')
    await expect(page.getByText('Prices with “from”')).toHaveCount(0)
    await page.getByRole('button', { name: 'How?' }).click()
    const how = page.getByRole('dialog', { name: 'How we work it out' })
    await expect(how).toContainText("Prices with “from” don't count for your price group.")
    await expect(how).not.toContainText('one fixed price')
    await expect(how.getByRole('listitem')).toHaveCount(3)
    api.services[3].priceIsFrom = false
    await page.goto('/setup/services')
    await page.getByRole('button', { name: 'How?' }).click()
    await expect(how.getByRole('listitem')).toHaveCount(4)
    await expect(how).not.toContainText('Prices with “from”')
  })

  test('a live salon keeps its group until the date shown; a new service never comes with "from" ticked', async ({ page, context, api }) => {
    await live(context, api, { services: only() })
    api.priceGroups.state = { group: 'POCKET', followsUntil: 0, next: null, nextSince: Date.now() }
    await page.goto('/setup/services')
    await expect(page.getByText(/With these services you have no price group from 22 January\./)).toBeVisible()
    await page.getByRole('button', { name: '+ Add a service' }).click()
    await expect(page.getByRole('dialog').getByRole('checkbox')).not.toBeChecked()
  })
})
