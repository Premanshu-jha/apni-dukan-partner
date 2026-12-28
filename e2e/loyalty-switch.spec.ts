import { readFileSync } from 'node:fs'
import type { BrowserContext, Page } from '@playwright/test'
import type { MockApi, Role } from './mockApi'
import { expect, languageKept, signedIn, test } from './helpers'

/** Loyalty is the salon's own money: its owner switches it off, and on again. Now is Wednesday 23 December 2026: 30 days are 22 January. */
const LANGS = ['en', 'hi', 'te', 'ta', 'kn', 'mr'] as const
const text = (lang: string, key: string) => {
  const [area, name] = key.split('.')
  return (JSON.parse(readFileSync(`src/i18n/${lang}/${area}.json`, 'utf8')) as Record<string, string>)[name]
}
/** A day never breaks in two: a no-break space in it */
const plain = (s: string) => s.replace(/\u00a0/g, ' ')

async function onPro(page: Page, context: BrowserContext, api: MockApi, path: string, role: Role = 'OWNER') {
  await signedIn(context, api)
  api.approvedSalon(role)
  api.onPlan('PRO')
  await page.goto(path)
}
const pro = (api: MockApi) => api.growPro.pro
const body = async (page: Page) => plain(await page.locator('main').innerText())

test('off: what stops, what he still owes and until which day, before he confirms; then the screen, the Salon tab, Today and a helper say so', async ({ page, context, api }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await languageKept(context)
  await onPro(page, context, api, '/salon/loyalty')
  // Right under the two numbers, without scrolling on a small phone
  const off = page.getByRole('button', { name: 'Switch loyalty off' })
  await expect(off).toBeInViewport({ ratio: 1 })
  await off.click()
  const sheet = page.getByRole('dialog', { name: 'Switch loyalty off?' })
  expect(plain(await sheet.innerText())).toContain(
    "From now on, visits don't count and nobody earns a new reward. If a customer has already earned one, you still give it until 22 Jan 2027. Bookings already made with a reward keep their price.",
  )
  await expect(sheet.getByText("We usually tell customers with a reward once, in the app. Others hear it from you.")).toBeVisible()
  await sheet.getByRole('button', { name: 'Keep it on' }).click()
  expect(pro(api).switches).toEqual([])
  await off.click()
  await sheet.getByRole('button', { name: 'Switch off' }).click()
  await expect(page.getByRole('heading', { name: 'Loyalty is off' })).toBeFocused()
  expect(pro(api).switches).toEqual([{ on: false }])
  const now = await body(page)
  expect(now).toContain('Rewards already earned are good until 22 Jan 2027.')
  expect(now).toContain("When you switch it on, visits counted before go on. Visits while it was off don't count.")
  // No rule is told while none stands
  expect(now).not.toContain('The rule for your customers')
  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /^Loyalty/ })).toContainText('Off')
  await page.goto('/salon/day')
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  await expect(page.getByText(/Loyalty is on/)).toHaveCount(0)
})

test('a double tap on the button opens the question and answers nothing', async ({ page, context, api }) => {
  await onPro(page, context, api, '/salon/loyalty')
  const off = page.getByRole('button', { name: 'Switch loyalty off' })
  const box = (await off.boundingBox())!
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.getByRole('dialog', { name: 'Switch loyalty off?' })).toBeVisible()
  expect(pro(api).switches).toEqual([])
})

test('on again with the numbers he sees, in one save; over: ended rewards don\'t come back', async ({ page, context, api }) => {
  pro(api).offUntil = '2026-12-20'
  await onPro(page, context, api, '/salon/loyalty')
  await expect(page.getByText("Rewards that ended don't come back.")).toBeVisible()
  await page.getByLabel('Which visit gets the reward').fill('3')
  await page.getByRole('button', { name: 'Switch loyalty on' }).click()
  await expect(page.getByLabel('Which visit gets the reward')).toBeFocused()
  expect(pro(api).switches).toEqual([])
  await page.getByLabel('Which visit gets the reward').fill('8')
  await page.getByLabel('Discount on that visit (%)').fill('30')
  await page.getByRole('button', { name: 'Switch loyalty on' }).click()
  await expect(page.getByText('Saved. Every 8th visit is 30% off.')).toBeVisible()
  expect(pro(api).switches).toEqual([{ on: true, every: 8, percent: 30 }])
  await expect(page.getByRole('button', { name: 'Switch loyalty off' })).toBeVisible()
})

test('switched off on another phone while he types new numbers: nothing saved, said, and what he typed stays', async ({ page, context, api }) => {
  await onPro(page, context, api, '/salon/loyalty')
  await page.getByLabel('Which visit gets the reward').fill('8')
  pro(api).offUntil = '2027-01-22'
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Loyalty is switched off. Switch it on first.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Loyalty is off' })).toBeVisible()
  await expect(page.getByLabel('Which visit gets the reward')).toHaveValue('8')
  expect(pro(api).loyaltySaves).toEqual([])
})

test('no internet: said in the question, which stays open, and the next tap works', async ({ page, context, api }) => {
  await onPro(page, context, api, '/salon/loyalty')
  await page.getByRole('button', { name: 'Switch loyalty off' }).click()
  const sheet = page.getByRole('dialog')
  await page.route('**/loyalty/switch', (r) => r.abort('failed'), { times: 1 })
  await sheet.getByRole('button', { name: 'Switch off' }).click()
  await expect(sheet.getByRole('alert')).toContainText(/offline/)
  await sheet.getByRole('button', { name: 'Switch off' }).click()
  await expect(page.getByRole('heading', { name: 'Loyalty is off' })).toBeVisible()
})

test('the answer is lost on the way, but it is off: read again, the question closes and the screen says off', async ({ page, context, api }) => {
  await onPro(page, context, api, '/salon/loyalty')
  await page.getByRole('button', { name: 'Switch loyalty off' }).click()
  api.loseAnswers = 1
  api.loseAnswersOf = /loyalty\/switch$/
  await page.getByRole('dialog').getByRole('button', { name: 'Switch off' }).click()
  await expect(page.getByRole('heading', { name: 'Loyalty is off' })).toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  // On again, the answer lost too: said as saved, and the question doesn't come back by itself
  await page.getByLabel('Which visit gets the reward').fill('8')
  api.loseAnswers = 1
  await page.getByRole('button', { name: 'Switch loyalty on' }).click()
  await expect(page.getByText('Saved. Every 8th visit is 50% off.')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  // A new rule, the answer lost
  await page.getByLabel('Which visit gets the reward').fill('7')
  api.loseAnswers = 1
  api.loseAnswersOf = /loyalty$/
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Saved. Every 7th visit is 50% off.')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(pro(api).loyaltySaves).toHaveLength(1)
})

test('the answer is lost and the internet stays away: "Keep it on" doesn\'t bring back that it is on; back online, it says off', async ({ page, context, api }) => {
  await onPro(page, context, api, '/salon/loyalty')
  await page.getByRole('button', { name: 'Switch loyalty off' }).click()
  await page.route('**/api/v1/salon/loyalty', (r) => r.abort('failed'))
  api.loseAnswers = 1
  api.loseAnswersOf = /loyalty\/switch$/
  await page.getByRole('dialog').getByRole('button', { name: 'Switch off' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(/offline/)
  await page.getByRole('button', { name: 'Keep it on' }).click()
  await expect(page.getByRole('alert')).toContainText(/offline/)
  await expect(page.getByText('The rule for your customers')).toHaveCount(0)
  // Longer than one read's own three tries: what finds it later is the reading again
  await page.waitForTimeout(10_000)
  // (by then the list of rewards says too that it couldn't be read again)
  await expect(page.getByRole('alert').first()).toContainText(/offline/)
  await page.unroute('**/api/v1/salon/loyalty')
  await expect(page.getByRole('heading', { name: 'Loyalty is off' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('he leaves while it is not known: the Salon tab and the screen itself say neither; back online, "Off" by itself', async ({ page, context, api }) => {
  await languageKept(context)
  await onPro(page, context, api, '/setup')
  const row = page.getByRole('link', { name: /^Loyalty/ })
  await expect(row).toContainText('50% off')
  await row.click()
  await page.getByRole('button', { name: 'Switch loyalty off' }).click()
  await page.route('**/api/v1/salon/loyalty', (r) => r.abort('failed'))
  api.loseAnswers = 1
  api.loseAnswersOf = /loyalty\/switch$/
  await page.getByRole('dialog').getByRole('button', { name: 'Switch off' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(/offline/)
  await page.getByRole('button', { name: 'Keep it on' }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(row).toContainText('…')
  await expect(row).not.toContainText('50% off')
  await row.click()
  await expect(page.getByRole('alert').first()).toContainText(/offline/)
  await expect(page.getByText('The rule for your customers')).toHaveCount(0)
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.waitForTimeout(5_000)
  await expect(row).toContainText('…')
  await page.unroute('**/api/v1/salon/loyalty')
  await expect(row).toContainText('Off', { timeout: 12_000 })
})

test('switched on with other numbers on the owner\'s other phone: "on" here, with nothing typed, leaves those as they are and says them', async ({ page, context, api }) => {
  pro(api).offUntil = '2027-01-22'
  await onPro(page, context, api, '/salon/loyalty')
  await expect(page.getByLabel('Which visit gets the reward')).toHaveValue('6')
  pro(api).offUntil = null
  pro(api).loyalty = { every: 8, percent: 30 }
  await page.getByRole('button', { name: 'Switch loyalty on' }).click()
  await expect(page.getByText('Saved. Every 8th visit is 30% off.')).toBeVisible()
  await expect(page.getByLabel('Which visit gets the reward')).toHaveValue('8')
  expect(pro(api).switches).toEqual([{ on: true }])
  expect(pro(api).loyalty).toEqual({ every: 8, percent: 30 })
})

test('switched off on his other phone with a number typed at the counter: the count goes with the next prices', async ({ page, context, api }) => {
  await page.clock.install({ time: Date.parse('2026-12-23T11:00:00+05:30') })
  pro(api).numbers['9848055555'] = { count: 3, reward: null }
  await onPro(page, context, api, '/salon/walk-in')
  await page.getByLabel(/Haircut/).check()
  await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
  await page.getByLabel("Customer's mobile number (optional)").fill('98480 55555')
  await expect(page.getByText(/this is visit 4 of 6/)).toBeVisible()
  pro(api).offUntil = '2027-01-22'
  await page.clock.runFor(61_000)
  await expect(page.getByText(/this is visit/)).toHaveCount(0)
  await expect(page.getByLabel("Customer's mobile number (optional)")).toHaveValue('98480 55555')
})

test('right after his own switch the counter reads its prices again: no "this visit counts" from a moment ago', async ({ page, context, api }) => {
  await onPro(page, context, api, '/salon/walk-in')
  await page.getByLabel(/Haircut/).check()
  await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
  const counts = page.getByText('With their number, this visit counts for loyalty.')
  await expect(counts).toBeVisible()
  // Within the app, so that what was read stays in hand (a reload would read everything anyway)
  const go = (to: string) => page.evaluate((path) => { history.pushState({}, '', path); dispatchEvent(new PopStateEvent('popstate', { state: {} })) }, to)
  await page.getByLabel(/Haircut/).uncheck()
  await go('/salon/loyalty')
  await page.getByRole('button', { name: 'Switch loyalty off' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Switch off' }).click()
  await expect(page.getByRole('heading', { name: 'Loyalty is off' })).toBeVisible()
  await go('/salon/walk-in')
  await page.getByLabel(/Haircut/).check()
  await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
  await expect(page.getByLabel("Customer's mobile number (optional)")).toBeVisible()
  await expect(counts).toHaveCount(0)
})

test('a helper reads that it is off and until when, with nothing to press', async ({ page, context, api }) => {
  pro(api).offUntil = '2027-01-22'
  await onPro(page, context, api, '/salon/loyalty', 'HELPER')
  await expect(page.getByRole('heading', { name: 'Loyalty is off' })).toBeVisible()
  expect(await body(page)).toContain('Rewards already earned are good until 22 Jan 2027.')
  await expect(page.getByText('Only the owner can change these.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: /Switch loyalty/ })).toHaveCount(0)
})

test('at the counter while it is off: nobody is told that a visit counts; an earned reward still lowers the price, or stays until its day', async ({ page, context, api }) => {
  pro(api).numbers['9848012345'] = { count: 0, reward: 50 }
  pro(api).numbers['9848055555'] = { count: 3, reward: null }
  await onPro(page, context, api, '/salon/walk-in')
  await page.getByLabel(/Haircut/).check()
  await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
  const counts = page.getByText('With their number, this visit counts for loyalty.')
  await expect(counts).toBeVisible()
  pro(api).offUntil = '2027-01-22'
  await page.reload()
  await page.getByLabel(/Haircut/).check()
  await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
  await expect(page.getByLabel("Customer's mobile number (optional)")).toBeVisible()
  await expect(counts).toHaveCount(0)
  await page.getByLabel("Customer's mobile number (optional)").fill('98480 55555')
  await expect(page.getByText(/this is visit/)).toHaveCount(0)
  await page.getByLabel("Customer's mobile number (optional)").fill('98480 12345')
  await expect(page.getByText('Loyalty reward: 50% off this visit.')).toBeVisible()
  await expect(page.getByRole('status', { name: 'Total' })).toContainText('₹100')
  api.offerNow = { serviceIds: ['v1'], percentOff: 60 }
  await page.reload()
  await page.getByLabel(/Haircut/).check()
  await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
  await page.getByLabel("Customer's mobile number (optional)").fill('98480 12345')
  await expect(page.getByText(/so the reward stays\. It is good until 22.Jan.2027\./)).toBeVisible()
})

test("today's live server: the rule and its two numbers as before, and no switch; one price call falls back once", async ({ page, context, api }) => {
  pro(api).beforeSwitch = true
  await onPro(page, context, api, '/salon/loyalty')
  await expect(page.getByLabel('Which visit gets the reward')).toHaveValue('6')
  await expect(page.getByText('The rule for your customers')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Switch loyalty off' })).toHaveCount(0)
  await page.goto('/salon/walk-in')
  await page.getByLabel(/Haircut/).check()
  await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
  await expect(page.getByText('With their number, this visit counts for loyalty.')).toBeVisible()
  await expect(page.getByRole('status', { name: 'Total' })).toContainText('₹200')
  await expect(page.getByText("Couldn't check the salon's offer", { exact: false })).toHaveCount(0)
  expect(api.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/walk-ins/prices'))).toHaveLength(1)
})

test('thirty more free days: Subscription says the new day', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  api.subscription!.trialEndsAt = '2027-02-19T06:30:00Z'
  await page.goto('/subscription')
  await expect(page.getByText('Free until 19 Feb 2027')).toBeVisible()
})

for (const lang of LANGS) {
  test(`at 360 px with 130% text in ${lang}: the question is whole, with both answers in sight; off, nothing past the edge`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await context.addInitScript((l) => localStorage.setItem('language', l), lang)
    await onPro(page, context, api, '/salon/loyalty')
    await page.addStyleTag({ content: 'html { font-size: 130% }' })
    await page.getByRole('button', { name: text(lang, 'loyalty.switchOff'), exact: true }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByRole('button', { name: text(lang, 'loyalty.offNo'), exact: true })).toBeInViewport({ ratio: 1 })
    await sheet.getByRole('button', { name: text(lang, 'loyalty.offYes'), exact: true }).click()
    await expect(page.getByRole('button', { name: text(lang, 'loyalty.switchOn'), exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })
}
