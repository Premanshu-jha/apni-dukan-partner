import type { BrowserContext, Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { expect, languageKept, signedIn, test, myDoor } from './helpers'

/** "Which number can customers call?" (P3): in sign-up's first step, later under Salon, and on Today while something has to be done. */
async function live(context: BrowserContext, api: MockApi, over: Record<string, unknown> = {}, role: 'OWNER' | 'HELPER' = 'OWNER') {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon(role, over)
}
const unanswered = (api: MockApi, over: Partial<MockApi['page']> = {}) => Object.assign(api.page, { number: null, agreed: false, liveBefore: true, who: 'NEW_SALONS', everybodyFrom: '2027-01-03', ...over })
const card = (page: Page) => page.getByRole('region', { name: 'Number to call' })
const past = (page: Page) => page.evaluate(() => [...document.querySelectorAll('main *, header *')].filter((e) => !e.closest('[data-scroll-x], .sr-only') && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 110)))

test.describe('a salon from before', () => {
  test('told on Today what stops and from which day; one tap to the fix, then nothing more is said', async ({ page, context, api }) => {
    await live(context, api)
    unanswered(api, { everybodyFrom: '2027-01-09' })   // the day is the server's, whatever it is
    await page.goto('/salon/day')
    await expect(card(page)).toContainText("From 9 January, customers can't find you in the list or book you online if you have no number to call. Bookings you already have stay, and walk-ins go on.")
    await expect(page.getByRole('region', { name: 'New online bookings are off' })).toHaveCount(0)
    await card(page).getByRole('button', { name: 'Choose the number' }).click()
    await expect(page).toHaveURL(/\/setup\/number$/)
    await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0)
    await page.getByText('The one you sign in with', { exact: true }).click()
    api.page.agreed = true
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByText('Saved. Customers see +91 98480 12345 now.')).toBeVisible()
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page).toHaveURL(/\/salon\/day$/)
    await expect(page.getByRole('button', { name: /Walk-in/ })).toBeVisible()
    await expect(card(page)).toHaveCount(0)
  })

  test('the day has come: bookings are off, said first, with the walk-in still there; a landline doesn\'t start them at once and says so', async ({ page, context, api }) => {
    await live(context, api)
    unanswered(api, { who: 'EVERYBODY', everybodyFrom: null })
    api.priceGroups.state = { group: 'MID', followsUntil: Date.now(), levelCard: true } as never
    await page.goto('/salon/day')
    await expect(card(page)).toContainText('New online bookings are off')
    await expect(card(page)).toContainText("Customers can't find you in the list or book you online, because you have no number to call. Choose a number, and both are on again at once.")
    await expect(page.getByRole('region', { name: 'Levels are gone.' })).toHaveCount(0)   // one piece of news at a time
    await expect(page.getByRole('button', { name: /Walk-in/ })).toBeVisible()
    await card(page).getByRole('button', { name: 'Choose the number' }).click()
    await page.getByText('Another number', { exact: true }).click()
    await page.getByLabel('The number customers can call').fill('40 2345 6789')
    await expect(page.getByText("We'll call this number once to check it. Customers see it after that.")).toBeVisible()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByText("We'll call 04023456789 once to check it. Until then, customers can't find you in the list or book you online. To start at once, use the number you sign in with.")).toBeVisible()
    expect(api.page.codesSent).toEqual([])
    expect(api.calls.findLast((c) => c.method === 'PUT' && c.path.endsWith('/public-number'))!.body).toMatchObject({ landline: true })
    // Our team didn't reach the salon: said, and asked again
    Object.assign(api.page.number!, { next: null, nextLandline: false, refused: true })
    await page.reload()
    await expect(page.getByText("We called your landline and didn't reach your salon. Choose the number again.")).toBeVisible()
  })

  test('wants no number at all: what it costs is said, and the message to us starts by itself', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto('/setup/number')
    await expect(page.getByText('Want no number on your page? Write to us. New online bookings then stop.')).toBeVisible()
    await page.getByRole('link', { name: 'Write to us' }).click()
    await expect(page).toHaveURL(/\/help\/chat/)
    await expect(page.getByRole('textbox')).toHaveValue(/I want no number on my salon's page/)
  })

  for (const lang of ['en', 'te', 'hi', 'ta', 'kn', 'mr']) {
    test(`${lang} at 360 px: with the number card, + Walk-in still ends above the bottom bar`, async ({ page, context, api }) => {
      await page.setViewportSize({ width: 360, height: 720 })
      await context.addInitScript((l) => localStorage.setItem('language', l), lang)
      await live(context, api)
      unanswered(api)
      api.staff.push({ ...api.staff[0], id: 'st7', name: 'Lakshmi', loginPhone: null })   // several barbers: a row to choose from
      await page.goto('/salon/day')
      const button = page.locator('[data-walk-in]')
      await expect(button).toBeVisible()
      const nav = await page.locator('nav').last().boundingBox()
      const at = await button.boundingBox()
      expect(at!.y + at!.height).toBeLessThanOrEqual(nav!.y)
    })
  }

  test('"Show my number" from an earlier card still shows it: turned off here, on any plan, and nothing on the screen shows it any more', async ({ page, context, api }) => {
    await live(context, api)
    unanswered(api)
    api.cards.has('NEXT_VISIT', { showPhone: true })
    await page.goto('/setup/number')
    await expect(page.getByText('“Show my number” from your earlier card is still on, for the number you sign in with.')).toBeVisible()
    api.offline = true
    await page.getByRole('button', { name: 'Stop showing it' }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Stop showing it' })).toBeEnabled()
    api.offline = false
    await page.getByRole('button', { name: 'Stop showing it' }).click()
    await expect(page.getByRole('button', { name: 'Stop showing it' })).toHaveCount(0)
    expect(api.calls.findLast((c) => c.method === 'PUT')).toMatchObject({ path: '/api/v1/salon/cards/NEXT_VISIT/phone', body: { showPhone: false } })
  })
})

test.describe('another number', () => {
  test('a code by SMS once; the old one shows until then; a wrong code, no internet and a closed app lose nothing', async ({ page, context, api }) => {
    await live(context, api)
    api.page.who = 'EVERYBODY'
    await page.goto('/setup')
    const row = page.getByRole('link', { name: /^Number to call/ })
    await expect(row).toContainText('+91 98480 12345')
    await row.click()
    await page.getByText('Another number', { exact: true }).click()
    const box = page.getByLabel('The number customers can call')
    await box.fill('12345')
    await page.getByRole('button', { name: 'Send a code to this number' }).click()
    await expect(page.getByText('Enter a 10-digit mobile number, or a landline with its area code.')).toBeVisible()
    await expect(box).toBeFocused()
    await box.fill('+91 90000 11111')
    api.offline = true
    await page.getByRole('button', { name: 'Send a code to this number' }).click()
    await expect(page.getByText("You're offline. Your number is still here: try again when you're online.")).toBeVisible()
    await expect(box).toHaveValue('+91 90000 11111')
    api.offline = false
    await page.getByRole('button', { name: 'Send a code to this number' }).click()
    await expect(page.getByText('We sent a code to +91 90000 11111.')).toBeVisible()
    await expect(page.getByText('Customers still see +91 98480 12345 until the new number is confirmed.')).toBeVisible()
    expect(api.page.codesSent).toEqual(['9000011111'])
    await page.reload()   // she closed the app to read the SMS
    await expect(page.getByText('We sent a code to +91 90000 11111.')).toBeVisible()
    await page.getByLabel('Code').fill('000000')
    await expect(page.getByText("That code isn't right. Check the SMS and try again.")).toBeVisible()
    await page.getByLabel('Code').fill('123456')
    await expect(page.getByText('Saved. Customers see +91 90000 11111 now.')).toBeVisible()
    await expect(page.getByText('Confirmed', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(row).toContainText('+91 90000 11111')
  })

  test('too many codes: until when, and the way round it; a landline typed with its 0 that reads as a mobile', async ({ page, context, api }) => {
    await live(context, api)
    api.page.tooManyCodes = 3600
    api.page.who = 'EVERYBODY'
    await page.goto('/setup/number')
    await page.getByText('Another number', { exact: true }).click()
    const box = page.getByLabel('The number customers can call')
    await box.fill('080 2345 6789')
    await page.getByRole('button', { name: 'Send a code to this number' }).click()
    await expect(page.getByText(/^We've sent too many codes\. Try again at .+, or use the number you sign in with for now\./)).toBeVisible()
    await page.getByRole('button', { name: "It's a landline" }).click()
    await expect(page.getByText("We'll call this number once to check it. Customers see it after that.")).toBeVisible()
    expect(api.page.number).toMatchObject({ next: '08023456789', nextLandline: true })
    // Back to the sign-in number: the call isn't needed any more
    await page.getByText('The one you sign in with', { exact: true }).click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByText('Saved. Customers see +91 98480 12345 now.')).toBeVisible()
    expect(api.page.number).toMatchObject({ same: true, next: null })
  })

  for (const [lang, words] of [
    ['en', /^You changed your landline a few times today\. Try again at .+, or use the number you sign in with for now\.$/],
    ['te', /^ఈ రోజు మీరు ల్యాండ్‌లైన్‌ను చాలాసార్లు మార్చారు\. .+/],
  ] as const)
    test(`the fourth landline of a day, in ${lang}: our own words, until when, and what she typed stays`, async ({ page, context, api }) => {
      await context.addInitScript((l) => localStorage.setItem('language', l), lang)
      await signedIn(context, api)
      api.approvedSalon('OWNER')
      api.page.who = 'EVERYBODY'
      api.page.landlines = 3
      await page.goto('/setup/number')
      await page.getByRole('radio').last().check({ force: true })
      await page.locator('#public-number').fill('40 2345 6789')
      await page.locator('main ~ div button').click()
      await expect(page.getByText(words)).toBeVisible()
      await expect(page.locator('#public-number')).toHaveValue('40 2345 6789')
    })

  test('typed and not saved: leaving asks; a helper can\'t open it; couldn\'t be loaded says so', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto('/setup')
    await page.getByRole('link', { name: /^Number to call/ }).click()
    await page.getByText('Another number', { exact: true }).click()
    await page.getByLabel('The number customers can call').fill('90000 11111')
    let asked = ''
    page.once('dialog', (d) => { asked = d.message(); void d.dismiss() })
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    expect(asked).not.toBe('')
    await expect(page.getByLabel('The number customers can call')).toHaveValue('90000 11111')
    api.approvedSalon('HELPER')
    page.on('dialog', (d) => void d.accept())
    await page.goto('/setup/number')
    await expect(page).toHaveURL(/\/salon\/day$/)
    await expect(card(page)).toHaveCount(0)
  })
})

test.describe('sign-up', () => {
  async function details(page: Page) {
    await page.goto('/register')
    await page.getByLabel('Salon name').fill('Shine')
    await page.getByLabel('Owner’s name').fill('Ravi Kumar')
    await page.getByLabel('Shop number, building, street').fill('Shop 12')
    await page.getByLabel('Area').fill('Sector 62')
    await page.getByLabel('City').fill('Noida')
    await page.getByLabel('Pincode').fill('201309')
    await page.getByRole('button', { name: 'Use my location' }).click()
    await myDoor(page)
    await expect(page.getByText('GPS was accurate to about 30 m.')).toBeVisible()
  }

  test('another number: the salon is saved, the code asked on the same screen, and the right one goes on by itself; typed before the first save, it survives a closed app', async ({ page, context, api }) => {
    await signedIn(context, api)
    await languageKept(context)
    await details(page)
    await page.getByText('Another number', { exact: true }).click()
    await page.getByLabel('The number customers can call').fill('90000 11111')
    await page.reload()
    await expect(page.getByLabel('The number customers can call')).toHaveValue('90000 11111')
    await page.getByRole('button', { name: 'Use my location' }).click()
    await myDoor(page)
    await expect(page.getByText('GPS was accurate to about 30 m.')).toBeVisible()
    await page.getByRole('button', { name: 'Save and continue' }).click()
    await expect(page.getByText('We sent a code to +91 90000 11111.')).toBeVisible()
    await expect(page).toHaveURL(/\/register$/)
    await page.getByLabel('Code', { exact: true }).fill('123456')
    await expect(page).toHaveURL(/\/register\/salon$/)
    expect(api.page.number).toMatchObject({ number: '9000011111', next: null })
    expect(api.calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/shops')).toHaveLength(1)
  })

  test('a landline goes on at once: we call it, and nothing holds her up', async ({ page, context, api }) => {
    await signedIn(context, api)
    await languageKept(context)
    await details(page)
    await page.getByText('Another number', { exact: true }).click()
    await page.getByLabel('The number customers can call').fill('040 2345 6789')
    await expect(page.getByText("We'll call this number once to check it. You can still send your salon to us for checking.")).toBeVisible()
    await page.getByRole('button', { name: 'Save and continue' }).click()
    await expect(page).toHaveURL(/\/register\/salon$/)
    expect(api.page.number).toMatchObject({ next: '04023456789', nextLandline: true })
  })
})

for (const lang of ['en', 'te', 'hi', 'ta', 'kn', 'mr'] as const) {
  test(`${lang} at 360 px with 130% text: the number runs past no edge, on Today and on its own screen`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 720 })
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    await live(context, api)
    unanswered(api, { who: 'EVERYBODY', everybodyFrom: null })
    await page.goto('/salon/day')
    await expect(page.locator('main section .border-l-warn, main section.border-l-warn').first()).toBeVisible()
    expect(await past(page), lang).toEqual([])
    await page.goto('/setup/number')
    await page.locator('label:has(input[type=radio])').nth(1).click()   // waits until it stands still
    await page.locator('#public-number').fill('90000 11111')
    expect(await past(page), `${lang} number`).toEqual([])
  })
}

/** Two things that stop bookings by themselves (Neha's S3), and paying while nobody can book (her S2). */
test.describe('no number, and the subscription', () => {
  const DAY = 86_400_000
  const order = async (page: Page) => {
    const number = (await card(page).boundingBox())!.y
    const pay = (await page.getByRole('main').getByRole('link', { name: /Pay now|Details/ }).first().boundingBox())!.y
    return pay < number ? 'payment first' : 'number first'
  }
  test('both show on Today: bookings are off for the number, the payment is due; the alerts take one line, and one button is orange', async ({ page, context, api }) => {
    await context.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>
      w.PushManager ??= class {}
      w.Notification ??= class { static permission = 'default' }
    })
    await live(context, api)
    unanswered(api, { who: 'EVERYBODY', everybodyFrom: null })
    api.subscription!.trialEndsAt = new Date(Date.now() - DAY).toISOString()
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('/salon/day')
    await expect(card(page)).toContainText('New online bookings are off')
    await expect(page.getByText(/Your free trial has ended: pay by/)).toBeVisible()
    expect(await order(page)).toBe('number first')
    await expect(page.getByText('Booking alerts are off', { exact: true })).toBeVisible()
    expect((await page.getByText('Booking alerts are off', { exact: true }).boundingBox())!.height).toBeLessThan(30)
    await expect(page.getByRole('button', { name: /Walk-in/ })).not.toHaveCSS('background-color', 'rgb(245, 138, 7)')
    expect(await past(page)).toEqual([])
  })

  test('hidden for an unpaid month, the number only from 3 January: the payment first, the number under it', async ({ page, context, api }) => {
    await live(context, api)
    unanswered(api)
    api.subscription!.trialEndsAt = new Date(Date.now() - 5 * DAY).toISOString()
    await page.goto('/salon/day')
    await expect(card(page)).toContainText("From 3 January, customers can't find you")
    await expect(page.getByRole('main').getByRole('link', { name: 'Pay now' })).toBeVisible()
    expect(await order(page)).toBe('payment first')
  })

  test('before paying: that nobody can book yet and what to do, for the number, the landline, a pause; he can pay all the same', async ({ page, context, api }) => {
    await live(context, api)
    api.subscription!.trialEndsAt = new Date(Date.now() - DAY).toISOString()
    await page.goto('/subscription')
    await expect(page.getByRole('radio', { name: /Clozest Pro/ })).toBeVisible()
    // Nothing of his own stands in the way: only that our customers' app isn't out (this build)
    await expect(page.getByText(/Customers can't book you online/)).toHaveText("Customers can't book you online yet: booking opens with our Android app.")
    unanswered(api, { who: 'EVERYBODY', everybodyFrom: null })
    await page.reload()
    await expect(page.getByText("Customers can't book you online yet, because you have no number they can call.")).toBeVisible()
    await page.getByRole('radio', { name: /Clozest Pro/ }).check()
    await expect(page.getByRole('button', { name: 'Pay ₹1,999' })).toBeEnabled()
    await page.getByRole('link', { name: 'Choose the number' }).click()
    await expect(page).toHaveURL(/\/setup\/number$/)
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page).toHaveURL(/\/subscription$/)
    Object.assign(api.page, { number: { same: false, number: null, landline: false, next: '04023456789', nextLandline: true, refused: false } })
    await page.reload()
    await expect(page.getByText(/until we have called your landline once/)).toBeVisible()
    Object.assign(api.page, { number: { same: true, number: null, landline: false, next: null, nextLandline: false, refused: false }, agreed: true, liveBefore: false })
    api.pausedUntil = new Date(Date.now() + 3 * 3_600_000).toISOString()
    await page.reload()
    await expect(page.getByText(/you paused online bookings until/)).toBeVisible()
  })

  test('changing the plan says it too', async ({ page, context, api }) => {
    await live(context, api)
    unanswered(api, { who: 'EVERYBODY', everybodyFrom: null })
    api.onPlan('GROW')
    await page.goto('/subscription/plan')
    await expect(page.getByRole('heading', { name: 'Change plan' })).toBeVisible()
    await expect(page.getByText("Customers can't book you online yet, because you have no number they can call.")).toBeVisible()
  })
})
