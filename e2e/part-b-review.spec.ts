import type { Page } from '@playwright/test'
import { calendar, nextQuiet } from './dashboardMock'
import { atSalon, expect, expectOrangePlacement, test } from './helpers'
import { addDays, todayIst, type MockApi } from './mockApi'

const allWeek = (api: MockApi) => {
  api.hours = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, open: '00:00', close: '23:45' }))
}
/** An India time today, for the page's clock. */
const at = (hhmm: string) => new Date(`${todayIst()}T${hhmm}:00+05:30`)
const nineTomorrow = () => `${addDays(todayIst(), 1)}T03:30:00Z`
const published = (api: MockApi) => api.calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/salon/offers').length

async function preview(page: Page) {
  await page.goto('/salon/offers/new')
  const day = addDays(todayIst(), 1)
  await page.getByLabel('Last day').fill(day)
  await page.getByLabel('First day').fill(day)
  await page.getByRole('button', { name: 'See preview' }).click()
  // The preview is on screen before a test moves the clock or the backend: the page notes when it read it
  await expect(page.getByRole('button', { name: /^Publish/ })).toBeVisible()
}

test.describe('publishing asks again when what he read may be old', () => {
  test.beforeEach(async ({ page, context, api }) => {
    await atSalon(page, context, api)
    allWeek(api)
    api.offerCustomers = 34
  })

  test('after 8:35 PM the message waits till morning, said before he publishes', async ({ page, api }) => {
    await page.clock.setFixedTime(at('20:30'))
    await preview(page)
    await expect(page.getByText('The message goes now to 30 or more customers.')).toBeVisible()
    api.offerMessageAt = nineTomorrow()
    await page.clock.setFixedTime(at('20:36'))
    await page.getByRole('button', { name: 'Publish and send' }).click()
    await expect(page.getByText("It's after 8:35 PM now, so the message goes tomorrow at 9 AM.")).toBeVisible()
    expect(published(api)).toBe(0)
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page).toHaveURL(/\/salon\/offers$/)
    expect(published(api)).toBe(1)
  })

  test('an offer over before the message could go is not published "and sent"', async ({ page, api }) => {
    await page.clock.setFixedTime(at('20:30'))
    await preview(page)
    api.offerWhy = 'OVER_BEFORE'
    await page.clock.setFixedTime(at('20:36'))
    await page.getByRole('button', { name: 'Publish and send' }).click()
    await expect(page.getByText('No message goes this time. The offer is over before the message could go.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeVisible()
    expect(published(api)).toBe(0)
  })

  test('a preview more than 10 minutes old is read again', async ({ page, api }) => {
    await page.clock.setFixedTime(at('11:00'))
    await preview(page)
    api.offerMessageAt = nineTomorrow()
    await page.clock.setFixedTime(at('11:11'))
    await page.getByRole('button', { name: 'Publish and send' }).click()
    await expect(page.getByText('The message goes tomorrow at 9 AM to 30 or more customers.')).toBeVisible()
    expect(published(api)).toBe(0)
  })

  test("after another offer's message the button is Publish, not \"and send\"", async ({ page, api }) => {
    api.offerAfterAnother = true
    await preview(page)
    await expect(page.getByText("Your other offer's message goes first.", { exact: false })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Publish and send' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeVisible()
  })
})

test('"Share free times instead" asks first when the form was changed, then opens them', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.lowest = Object.fromEntries(api.services.map((s) => [s.id as string, { paise: Math.floor(((s.pricePaise as number) * 80) / 10000) * 100, on: todayIst() }]))
  await preview(page)
  let asked = ''
  page.once('dialog', (d) => { asked = d.message(); void d.dismiss() })
  await page.getByRole('button', { name: 'Share free times instead' }).click()
  expect(asked).not.toBe('')
  await expect(page).toHaveURL(/\/salon\/offers\/new$/)
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Share free times instead' }).click()
  await expect(page).toHaveURL(/\/salon\/free-times$/)
})

test('"Make it tomorrow" only when today is the last day', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  allWeek(api)
  api.closures = [0, 1, 2].map((n) => ({ date: addDays(todayIst(), n), reason: null }))
  await page.goto('/salon/offers/new')
  await page.getByRole('button', { name: 'See preview' }).click()
  await expect(page.getByText("isn't open at any time left", { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Make it tomorrow' })).toHaveCount(0)
  await page.getByLabel('Last day').fill(todayIst())
  await page.getByRole('button', { name: 'See preview' }).click()
  await expect(page.getByRole('button', { name: 'Make it tomorrow' })).toBeVisible()
  // "See preview" gives up the orange by a colour change that takes a moment
  await page.waitForTimeout(400)
  await expectOrangePlacement(page)
})

test('the dates and hours are whole at 360 px, also with large text', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/salon/offers/new')
  await page.getByRole('switch', { name: 'Only some hours' }).click()
  await page.getByLabel('From', { exact: true }).fill('12:00')
  await page.getByLabel('Until', { exact: true }).fill('16:00')
  const cut = () => page.evaluate(() => [...document.querySelectorAll('input')]
    .filter((i) => /^(offer-starts|offer-ends|offer-from|offer-until)$/.test(i.id) && i.scrollWidth > i.clientWidth + 1).map((i) => i.id))
  await expect(page.locator('#offer-from')).toBeVisible()
  expect(await cut()).toEqual([])
  await page.evaluate(() => { document.documentElement.style.fontSize = '20.8px' })
  expect(await cut()).toEqual([])
})

test('a quiet time till midnight fills "00:00" as the end', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.dashboard.next = { from: '22:00', until: '24:00' }
  await page.goto('/salon/dashboard')
  await page.getByRole('region', { name: 'Busy hours' }).getByRole('button', { name: 'Make an offer' }).click()
  await expect(page.getByLabel('Until', { exact: true })).toHaveValue('00:00')
})

test('Due says Clozest reminds app users, with no count', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/salon/dashboard')
  const line = page.getByText('Clozest reminds the customers who use the app.')
  await expect(line).toHaveText('Clozest reminds the customers who use the app.')
  await expect(page.getByText(/get Clozest's reminder|\d+ (of them )?(are|get) reminded/)).toHaveCount(0)
})

test('one date with two names is one chip, and a full day offers the free quiet time', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  const quiet = nextQuiet({ weekday: 2, from: 13, to: 15 }).date
  const link = '/salons/shop-1?day=x'
  api.freeDays = { takingBookings: true, days: [
    { kind: 'TODAY', date: calendar().today, from: null, until: null, free: false, link },
    { kind: 'TOMORROW', date: quiet, from: null, until: null, free: true, link },
    { kind: 'EMPTIEST', date: quiet, from: '10:00', until: '12:00', free: true, link },
  ] }
  await page.goto('/salon/free-times')
  const chips = page.getByRole('group').getByRole('button')
  await expect(chips).toHaveCount(2)
  await chips.first().click()
  await page.getByRole('button', { name: /^Share free times on \w+day morning/ }).click()
  await expect(page.getByText(/We have free times on \w+day morning.*See them and book yours:/)).toBeVisible()
  await expect(page.getByText('The link always shows what is free at that moment. Booked times go away by themselves.')).toBeVisible()
})

test('quiet hours tomorrow full, the rest of tomorrow free: "Tomorrow" is still offered', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  const date = addDays(todayIst(), 1)
  const link = '/salons/shop-1?day=x'
  api.freeDays = { takingBookings: true, days: [
    { kind: 'TODAY', date: calendar().today, from: null, until: null, free: false, link },
    { kind: 'TOMORROW', date, from: null, until: null, free: true, link },
    { kind: 'EMPTIEST', date, from: '10:00', until: '12:00', free: false, link },
  ] }
  await page.goto('/salon/free-times')
  await expect(page.getByRole('group').getByRole('button')).toHaveCount(3)
  await page.getByRole('button', { name: /^Share .*tomorrow/i }).click()
  await expect(page.getByText(/We have free times tomorrow\./)).toBeVisible()
})

test.describe('the registration question', () => {
  test.beforeEach(async ({ page, context, api }) => {
    await atSalon(page, context, api)
  })

  test("a number typed for one paper goes when another is chosen; leaving asks first; the problem takes the focus", async ({ page, api }) => {
    api.registrationAnswer = { kind: null, number: null }
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('/setup/registration')
    await page.getByRole('radio', { name: /^GST/ }).check()
    await expect(page.getByRole('button', { name: 'Save' })).toBeInViewport()
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByLabel('GST number')).toBeFocused()
    await page.getByLabel('GST number').fill('36ABCPS1234F1Z')
    let asked = ''
    page.once('dialog', (d) => { asked = d.message(); void d.dismiss() })
    await page.getByRole('button', { name: 'Back' }).click()
    expect(asked).not.toBe('')
    await expect(page.getByLabel('GST number')).toHaveValue('36ABCPS1234F1Z')
    await page.getByRole('radio', { name: /^Udyam/ }).check()
    await expect(page.getByLabel('Udyam number')).toHaveValue('')
  })

  test('asked again after "Not sure": nothing is chosen beforehand', async ({ page, api }) => {
    api.registrationAnswer = { kind: 'NOT_SURE', number: null }
    api.registrationAskAgain = true
    await page.goto('/setup/registration')
    await expect(page.getByRole('radio', { name: /^Not sure/ })).toBeVisible()
    await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  })

  test('before the salon is live, opened by its address: said in the app language', async ({ page, context, api }) => {
    await context.addInitScript(() => localStorage.setItem('language', 'te'))
    api.shop!.status = 'PENDING'
    await page.goto('/setup/registration')
    await expect(page.getByText('మీ సెలూన్ లైవ్ అయ్యాక దీనికి జవాబు ఇవ్వవచ్చు.')).toBeVisible()
  })
})
