import type { BrowserContext, Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { addDays, todayIst } from './mockApi'
import { atSalon, expect, signedIn, test } from './helpers'
import { ordinal } from '../src/features/loyalty/ordinal'

/** Ananya's full review (18 Dec), the partner app: each fix as the owner, helper or barber meets it. */

const DAY = 86_400_000

/** "Fri 18 Dec", as the app writes a day. */
function short(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d, 6))).replace(',', '')
}

/** An app text in a language, from its own files, its blanks filled. */
function text(lang: string, key: string, fill: Record<string, string | number> = {}): string {
  const [area, name] = key.split('.')
  const raw = (JSON.parse(readFileSync(join(process.cwd(), 'src/i18n', lang, `${area}.json`), 'utf8')) as Record<string, string>)[name]
  return Object.entries(fill).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, String(v)), raw)
}

/** A salon's owner on Today, in the language already set (atSalon waits for the English heading). */
async function atSalonIn(page: Page, context: BrowserContext, api: Parameters<typeof atSalon>[2]) {
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  await page.goto('/salon/day')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

async function phone(page: Page, context: BrowserContext, lang: string) {
  await page.setViewportSize({ width: 360, height: 780 })
  await context.addInitScript((l) => {
    localStorage.setItem('language', l)
    document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
  }, lang)
}

/** Nothing past the phone's right edge (sideways lists of chips aside: they scroll inside themselves). */
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
}

for (const lang of ['en', 'hi', 'te']) {
  test(`1. Today after the free trial (no paid month): no price, pick the plan; at 360 px with 130% text in ${lang}`, async ({ page, context, api }) => {
    await phone(page, context, lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    api.subscriptionsEnforced = false
    api.subscription!.trialEndsAt = new Date(Date.now() - DAY).toISOString()
    await page.goto('/salon/day')
    const line = text(lang, 'subscription.bannerEndedPick', { what: text(lang, 'subscription.endedTrial') })
    await expect(page.getByText(line, { exact: false })).toBeVisible()
    await expect(page.getByText(/₹1999|₹1,999/)).toHaveCount(0)
    await fits(page)
  })

  test(`3. A plan-locked link: Today names the plan, with See plans; at 360 px with 130% text in ${lang}`, async ({ page, context, api }) => {
    await phone(page, context, lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    api.onPlan('START')
    await page.goto('/salon/loyalty')
    await expect(page).toHaveURL(/\/salon\/day$/)
    await expect(page.getByText(text(lang, 'day.refusedPlan', { plan: text(lang, 'plans.pro') }))).toBeVisible()
    await page.getByRole('link', { name: text(lang, 'customers.seePlans') }).click()
    await expect(page).toHaveURL(/\/subscription$/)
  })
}

test('3. A plan the salon has, a role that hasn’t: who may open it, as the role guard says', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'BARBER')
  api.onPlan('PRO')
  await page.goto('/salon/loyalty')
  await expect(page).toHaveURL(/\/salon\/day$/)
  await expect(page.getByText(/^Only the owner( or a helper)? can open that screen\./)).toBeVisible()
  await expect(page.getByText(/That screen comes with/)).toHaveCount(0)
})

test('4. Ask for leave: the days asked for, with their weekdays, under the fields', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'BARBER')
  api.onPlan('GROW')
  await page.goto('/salon/leave')
  const first = addDays(todayIst(), 5)
  await page.getByLabel('First day').fill(first)
  await page.getByLabel('Last day').fill(addDays(first, 2))
  await expect(page.getByText(`${short(first)} to ${short(addDays(first, 2))} (3 days)`, { exact: true })).toBeVisible()
  await page.getByLabel('Last day').fill(first)
  await expect(page.getByText(`${short(first)} (1 day)`, { exact: true })).toBeVisible()
})

test('6. The walk-in number’s hint: clozest.in/privacy#walk-in is a link to the customers’ privacy policy there, the words as before', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/salon/walk-in')
  await page.getByLabel('Haircut').check()
  await page.getByRole('button', { name: /Ravi/ }).click()
  await expect(page.getByLabel("Customer's mobile number (optional)")).toHaveAccessibleDescription('Ask before you type it. Clozest keeps it for your salon until 12 months after their last visit (clozest.in/privacy#walk-in).')
  await expect(page.getByRole('link', { name: 'clozest.in/privacy#walk-in' })).toHaveAttribute('href', 'https://clozest.in/privacy#walk-in')
})

test('6. In Hindi the hint links its own address (Lakshmi’s ?lang=hi)', async ({ page, context, api }) => {
  await context.addInitScript(() => localStorage.setItem('language', 'hi'))
  await atSalonIn(page, context, api)
  await page.goto('/salon/walk-in')
  await page.locator('input[type="checkbox"]').first().check()
  await page.getByRole('button', { name: /Ravi/ }).click()
  await expect(page.getByRole('link', { name: 'clozest.in/privacy?lang=hi#walk-in' })).toHaveAttribute('href', 'https://clozest.in/privacy?lang=hi#walk-in')
})

test('7. The walk-in birthday’s label names the month first, as the picker', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('GROW')
  await page.goto('/salon/walk-in')
  await page.getByLabel('Haircut').check()
  await page.getByRole('button', { name: /Ravi/ }).click()
  await page.getByLabel("Customer's mobile number (optional)").fill('9848012345')
  await page.getByRole('checkbox', { name: /Customer is 18 or older and OK with WhatsApp messages/ }).check()
  await expect(page.getByRole('group', { name: 'Birthday (month and day, optional)' })).toBeVisible()
  await expect(page.getByLabel('Month', { exact: true })).toBeVisible()
})

for (const lang of ['en', 'hi', 'te']) {
  test(`9. The plan cards: no WhatsApp counts, "All of Start (see above)"; at 360 px with 130% text in ${lang}`, async ({ page, context, api }) => {
    await phone(page, context, lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    await page.goto('/subscription')
    await expect(page.getByRole('radio')).toHaveCount(3)
    // No WhatsApp counts any more (one thank-you per new walk-in, on every plan, 21 Dec)
    await expect(page.getByText(/150|300/)).toHaveCount(0)
    await expect(page.getByText(text(lang, 'plans.fAllStartAbove'))).toBeVisible()
    await expect(page.getByText(text(lang, 'plans.fAllGrowAbove'))).toBeVisible()
    await fits(page)
  })
}

test('9. A single plan’s card (What’s in…) keeps its own caps line and the plain "All of Grow, plus:"', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  await page.goto('/subscription')
  await expect(page.getByText("What's in Clozest Pro")).toBeVisible()
  await expect(page.getByText('All of Grow, plus:')).toBeVisible()
  await expect(page.getByText(/see above/)).toHaveCount(0)
})

for (const lang of ['en', 'hi', 'te']) {
  test(`11. Loyalty is on: one card on Today for the owner, Change opens Loyalty, gone for good once closed; at 360 px with 130% text in ${lang}`, async ({ page, context, api }) => {
    await phone(page, context, lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    api.onPlan('PRO')
    await page.goto('/salon/day')
    const card = page.getByText(text(lang, 'loyalty.onCard', { nth: ordinal(6, lang as Parameters<typeof ordinal>[1]), percent: 50 }), { exact: true })
    await expect(card).toBeVisible()
    await fits(page)
    await page.getByRole('link', { name: text(lang, 'loyalty.onCardChange') }).click()
    await expect(page).toHaveURL(/\/salon\/loyalty$/)
    await page.goto('/salon/day')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(card).toHaveCount(0)
  })
}

test('11. The loyalty card: closed stays closed; never for a helper', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('PRO')
  await page.reload()
  const card = page.getByText('Loyalty is on: every 6th visit 50% off', { exact: true })
  await expect(card).toBeVisible()
  await page.getByRole('button', { name: 'Got it', exact: true }).click()
  await expect(card).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(card).toHaveCount(0)
  api.role = 'HELPER'
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(card).toHaveCount(0)
})
