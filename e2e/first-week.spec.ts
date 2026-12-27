import { readFileSync } from 'node:fs'
import type { BrowserContext, Page } from '@playwright/test'
import type { MockApi } from './mockApi'
import { expect, languageKept, signedIn, test } from './helpers'
import { ordinal } from '../src/features/loyalty/ordinal'

/** What Padma saw an owner stumble over in the first week: half price said on the day of approval, and seven questions answered where they come up. */
type Lang = Parameters<typeof ordinal>[1]
const LANGS = ['en', 'te', 'hi', 'ta', 'kn', 'mr'] as const
const text = (lang: string, key: string, fill: Record<string, string | number> = {}) => {
  const [area, name] = key.split('.')
  const raw = (JSON.parse(readFileSync(`src/i18n/${lang}/${area}.json`, 'utf8')) as Record<string, string>)[name]
  return Object.entries(fill).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, String(v)), raw)
}
async function live(context: BrowserContext, api: MockApi, over: Record<string, unknown> = {}) {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('OWNER', over)
}
/** This phone saw the salon waiting for our team: its approval is news. */
const waited = (context: BrowserContext) => context.addInitScript(() => localStorage.setItem('adp.guide.waited.shop1.u1', '1'))
const question = (page: Page, q: string) => page.locator('summary').filter({ hasText: q })

test('the day of approval: what loyalty gives, with the server\'s numbers, and "Change" beside it; the card is still there after', async ({ page, context, api }) => {
  await live(context, api)
  await waited(context)
  await page.goto('/salon/day')
  const card = page.getByRole('region', { name: /is on Clozest\.$/ })
  await expect(card).toContainText('From the start, every 6th visit is 50% off for your customers.')
  // Said once on the screen
  await expect(page.getByText('Loyalty is on:')).toHaveCount(0)
  await expect(question(page, 'No bookings yet.')).toHaveCount(0)
  await card.getByRole('link', { name: 'Change' }).click()
  await expect(page).toHaveURL(/\/salon\/loyalty$/)
  await page.getByLabel('Which visit gets the reward').fill('10')
  await page.getByLabel('Discount on that visit (%)').fill('10')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Saved. Every 10th visit is 10% off.')).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(card).toContainText('every 10th visit is 10% off')
  // He has seen and changed it: the small card doesn't come after this one
  await card.getByRole('button', { name: 'Later' }).click()
  await expect(card).toHaveCount(0)
  await expect(page.getByText('Loyalty is on:')).toHaveCount(0)
})

test('the day of approval, loyalty can\'t be read: the QR code is there all the same, and nothing is said of a rule', async ({ page, context, api }) => {
  await live(context, api)
  await waited(context)
  await page.route('**/api/v1/salon/loyalty', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ code: 'SERVICE_BUSY', message: 'Busy', details: {} }) }))
  await page.goto('/salon/day')
  const card = page.getByRole('region', { name: /is on Clozest\.$/ })
  await expect(card.getByRole('button', { name: 'Show my QR' })).toBeVisible()
  await expect(card).not.toContainText('off for your customers')
})

test('the day of approval with a step left, our customers\' app not on Google Play: how many are left, no word of customers booking', async ({ page, context, api }) => {
  await live(context, api)
  await waited(context)
  api.services = []
  await page.goto('/salon/day')
  const card = page.getByRole('region', { name: /is on Clozest\.$/ })
  await expect(card.getByText(/^(One step|\d steps) left\.$/)).toBeVisible()
  await expect(card).not.toContainText(/customers can book/)
})

test('waiting for our team: "When will my salon be approved?", answered on the spot, without a promise', async ({ page, context, api }) => {
  await live(context, api, { status: 'PENDING_VISIT', approvedAt: null })
  await page.goto('/salon/day')
  await question(page, 'When will my salon be approved?').click()
  await expect(page.getByText("We can't promise a time; you get a notification here when it's done. Your 30 free days start only then.")).toBeVisible()
})

test('suspended once, and waiting for our team again: no word of free days that come only once', async ({ page, context, api }) => {
  await live(context, api, { status: 'PENDING_VISIT', addressLocked: true })
  api.subscription!.trialEndsAt = new Date(Date.now() - 40 * 86_400_000).toISOString()
  await page.goto('/salon/day')
  await question(page, 'When will my salon be approved?').click()
  await expect(page.getByText("We can't promise a time; you get a notification here when it's done.")).toBeVisible()
  await expect(page.getByText('free days start')).toHaveCount(0)
  await page.goto('/help')
  await question(page, 'When will my salon be approved?').click()
  await expect(page.getByText("We can't promise a time;")).toBeVisible()
  await expect(page.getByText('free days start')).toHaveCount(0)
})

test('after Pro: "Why did a customer pay half" sends nobody to a Loyalty that isn\'t there', async ({ page, context, api }) => {
  await live(context, api)
  const at = (m: number) => new Date(Date.now() + m * 60_000).toISOString()
  api.addBooking({ id: 'half', startsAt: at(5), endsAt: at(35), staffId: 'st1', customerName: 'Kiran', services: [{ serviceId: 'v1', name: 'Haircut', durationMinutes: 30, priceIsFrom: false, pricePaise: 7_500, listPricePaise: 15_000, pricedAs: 'LOYALTY' }] })
  for (const plan of ['START', 'GROW'] as const) {
    api.onPlan(plan)
    await page.goto('/salon/day?open=half')
    await question(page, 'Why did a customer pay half, or less than my price?').click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toContainText('It was your loyalty reward or your own offer. If your salon leaves Pro (also when the free trial ends), rewards customers have earned can be used for 30 days, then end.')
    await expect(sheet).not.toContainText('both are in')
    await sheet.getByRole('link', { name: /^Take me there: Why did/ }).click()
    await expect(page).toHaveURL(/\/salon\/offers$/)
  }
})

test('Help on not paying: in the three days the day itself, hidden: what is so now, never "3 more days"', async ({ page, context, api }) => {
  await live(context, api)
  const DAY = 86_400_000
  const ask = async (ago: number) => {
    api.subscription!.trialEndsAt = new Date(Date.now() - ago * DAY).toISOString()
    await page.goto('/help')
    await question(page, "What if I don't pay when the free days are over?").click()
  }
  await ask(1)
  await expect(page.getByText(/^Your free trial has ended\. Pay by .+, or customers won't find your salon from the next day\.$/)).toBeVisible()
  await expect(page.getByText('3 more days to pay')).toHaveCount(0)
  await ask(5)
  await expect(page.getByText("Customers can't find your salon on Clozest and it takes no new online bookings until it's paid. Bookings already made stay.")).toBeVisible()
  await expect(page.getByText('3 more days to pay')).toHaveCount(0)
  // On Subscription neither is asked any more: it says itself how things are
  await page.goto('/subscription')
  await expect(page.getByText("Customers can't find your salon").first()).toBeVisible()
  await expect(question(page, "What if I don't pay")).toHaveCount(0)
  await expect(question(page, 'Must I pay')).toHaveCount(0)
})

test('a needed setup step open: no "No bookings yet", the step says what stops them', async ({ page, context, api }) => {
  await live(context, api)
  api.staff.forEach((s) => (s.hours = []))
  await page.goto('/salon/day')
  await expect(page.getByRole('progressbar')).toBeVisible()
  await expect(page.getByText('Nothing booked today yet.')).toBeVisible()
  await expect(question(page, 'No bookings yet.')).toHaveCount(0)
})

test('"Do I get my money from Clozest?" stands on a booking in the free trial only', async ({ page, context, api }) => {
  await live(context, api)
  const at = (m: number) => new Date(Date.now() + m * 60_000).toISOString()
  api.addBooking({ id: 'full', startsAt: at(40), endsAt: at(70), staffId: 'st1', customerName: 'Suresh' })
  api.onPlan('PRO')
  await page.goto('/salon/day?open=full')
  await expect(page.getByRole('dialog')).toContainText('Suresh')
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true })).toBeVisible()
  await expect(question(page, 'Do I get my money')).toHaveCount(0)
})

test('an empty day in the free trial: "No bookings yet. Is something wrong?"; not once he pays', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/salon/day')
  await question(page, 'No bookings yet. Is something wrong?').click()
  // This build is from before our customers' app is on Google Play
  await expect(page.getByText("Customers can book once our Android app is out.")).toBeVisible()
  await page.getByRole('link', { name: /^Take me there: No bookings yet/ }).click()
  await expect(page).toHaveURL(/\/salon\/share$/)
  api.onPlan('START')
  await page.goto('/salon/day')
  await expect(page.getByText('Nothing booked today yet.')).toBeVisible()
  await expect(question(page, 'No bookings yet.')).toHaveCount(0)
})

test('a booking: why the price is lower, only with a reward; who pays him, in the free trial', async ({ page, context, api }) => {
  await live(context, api)
  const at = (m: number) => new Date(Date.now() + m * 60_000).toISOString()
  const service = { serviceId: 'v1', name: 'Haircut', durationMinutes: 30, priceIsFrom: false }
  api.addBooking({ id: 'half', startsAt: at(5), endsAt: at(35), staffId: 'st1', customerName: 'Kiran', services: [{ ...service, pricePaise: 7_500, listPricePaise: 15_000, pricedAs: 'LOYALTY' }] })
  api.addBooking({ id: 'full', startsAt: at(40), endsAt: at(70), staffId: 'st1', customerName: 'Suresh', services: [{ ...service, pricePaise: 15_000, listPricePaise: null, pricedAs: 'LIST' }] })
  await page.goto('/salon/day?open=half')
  const sheet = page.getByRole('dialog')
  await question(page, 'Why did a customer pay half, or less than my price?').click()
  await expect(sheet).toContainText('It was your loyalty reward or your own offer: both are in the Salon tab.')
  await page.goto('/salon/day?open=full')
  await expect(sheet).toContainText('Suresh')
  await expect(question(page, 'Why did a customer pay half')).toHaveCount(0)
  await question(page, 'Do I get my money from Clozest?').click()
  await expect(sheet).toContainText('No. Customers pay you, at the salon.')
})

test('Staff, and a person: "Someone left and a new person came"', async ({ page, context, api }) => {
  await live(context, api)
  for (const path of ['/setup/staff', '/setup/staff/st1']) {
    await page.goto(path)
    await question(page, 'Someone left and a new person came: what do I do?').click()
    await expect(page.getByText('tap the name of the one who left, then “Remove from staff”. Then tap “+ Add staff” for the new person.')).toBeVisible()
  }
})

test('Subscription in the free trial: not paying, and must it be Pro, with the prices of the plans under it; gone once he pays', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/subscription')
  await question(page, 'Must I pay for Clozest Pro?').click()
  await expect(page.getByText('Then you choose: Clozest Start ₹499, Clozest Grow ₹999 or Clozest Pro ₹1,999 a month.')).toBeVisible()
  await question(page, "What if I don't pay when the free days are over?").click()
  await expect(page.getByText('You have 3 more days to pay.')).toBeVisible()
  api.onPlan('PRO')
  await page.reload()
  await expect(page.getByText("What's in Clozest Pro")).toBeVisible()
  await expect(question(page, 'Must I pay')).toHaveCount(0)
})

for (const lang of LANGS)
  test(`${lang} at 360 px with 130% text: loyalty on the approval card, and the answers opened, run past no edge`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    await waited(context)
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    const past = () => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => !e.closest('[data-scroll-x], .sr-only') && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > 360.5).map((e) => e.outerHTML.slice(0, 110)))
    await page.goto('/salon/day')
    await expect(page.getByText(text(lang, 'loyalty.approved', { nth: ordinal(6, lang as Lang), percent: 50 }))).toBeVisible()
    expect(await past()).toEqual([])
    for (const [path, ids] of [['/setup/staff', ['replaceStaff']], ['/subscription', ['notPaying', 'mustPro']]] as const) {
      await page.goto(path)
      for (const id of ids) await question(page, text(lang, `howto.${id}Q`)).click()
      expect(await past()).toEqual([])
    }
  })
