import type { BrowserContext, Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { expect, languageKept, signedIn, test } from './helpers'
import { MockApi } from './mockApi'

/** An owner never finds out by accident that customers see his new number (backend 6f2e24eb, `customersSeePhone`). */
const SEEN = 'Customers will see your new number.'
const MAYBE = "If your salon's page shows the number you sign in with, customers will see the new one."
const TITLE = 'Customers see your new number'
const ME = /\/auth\/me$/
const sent = (api: MockApi) => api.calls.filter((c) => /me\/phone\/send-code$/.test(c.path))

async function owner(context: BrowserContext, api: MockApi) {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('OWNER')
  api.page.who = 'EVERYBODY'
}
async function change(page: Page, phone: string) {
  await page.getByLabel('New mobile number').fill(phone)
  await page.getByRole('button', { name: 'Send codes' }).click()
  await page.getByLabel('Code sent to the new number').fill('123456')
  await page.getByLabel(/Code sent to your email/).fill('654321')
  await page.getByRole('button', { name: 'Change number' }).click()
  await expect(page.getByText(/Your mobile number is now/)).toBeVisible()
}

test('Change number: said before any code when customers see the number he signs in with, with the way to another; not when they see another one', async ({ page, context, api }) => {
  await owner(context, api)
  await page.goto('/profile/phone')
  await expect(page.getByText(SEEN)).toBeVisible()
  expect(sent(api)).toEqual([])
  await page.getByRole('link', { name: 'Choose the number' }).click()
  await expect(page).toHaveURL(/\/setup\/number$/)
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(/\/profile\/phone$/)
  await change(page, '9700000003')
  // Told before: not a second time over the screen
  await expect(page.getByRole('dialog')).toHaveCount(0)
  Object.assign(api.page.number!, { same: false, number: '9848099999' })
  const asked = api.calls.length
  await page.goto('/profile/phone')
  await expect.poll(() => api.calls.slice(asked).filter((c) => c.method === 'GET' && ME.test(c.path)).length).toBeGreaterThan(0)
  await expect(page.getByRole('button', { name: 'Send codes' })).toBeVisible()
  await expect(page.getByText(/customers will see/i)).toHaveCount(0)
})

test('Change number, "Show my number" of an earlier card, no answer yet: said too; and also when the number itself can\'t be read', async ({ page, context, api }) => {
  await owner(context, api)
  Object.assign(api.page, { who: 'NEW_SALONS', liveBefore: true, number: null })
  api.cards.has('NEXT_VISIT', { showPhone: true })
  await context.route(/\/salon\/public-number$/, (r) => (r.request().method() === 'GET' ? r.abort() : r.fallback()))
  await page.goto('/profile/phone')
  await expect(page.getByText(SEEN)).toBeVisible()
})

for (const how of ['fails', 'never comes'] as const)
  test(`the answer ${how}: what is so for sure is said, the change goes on, and then he is told`, async ({ page, context, api }) => {
    await owner(context, api)
    await context.route(ME, (r) => (r.request().method() !== 'GET' ? r.fallback() : how === 'fails' ? r.abort() : undefined))
    await page.goto('/profile/phone')
    await page.getByLabel('New mobile number').fill('9700000003')
    // 4 seconds from when the screen opened (ASK_MS; to the millisecond in numberSeen.test.tsx)
    await expect(page.getByText(MAYBE)).toBeVisible({ timeout: 7_000 })
    await expect(page.getByText(SEEN)).toHaveCount(0)
    await change(page, '9700000003')
    await expect(page.getByRole('dialog', { name: TITLE })).toContainText('+91 97000 00003')
  })

test('the answer is on its way: no code goes out before it', async ({ page, context, api }) => {
  await owner(context, api)
  let answer = () => {}
  const waits = new Promise<void>((done) => { answer = done })
  await context.route(ME, async (r) => {
    if (r.request().method() === 'GET') await waits
    await r.fallback()
  })
  await page.goto('/profile/phone')
  await page.getByLabel('New mobile number').fill('9700000003')
  const send = page.getByRole('button', { name: 'Send codes' })
  await expect(send).toHaveAttribute('aria-busy', 'true')
  await send.click({ force: true })
  expect(sent(api)).toEqual([])
  answer()
  await expect(page.getByText(SEEN)).toBeVisible()
  await expect(send).not.toHaveAttribute('aria-busy', 'true')
})

test('a barber whose answer can\'t be read: nothing about a number that isn\'t his', async ({ page, context, api }) => {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('BARBER')
  let failed = 0
  await context.route(ME, (r) => {
    if (r.request().method() !== 'GET') return r.fallback()
    failed++
    return r.abort()
  })
  await page.goto('/profile/phone')
  await expect.poll(() => failed).toBeGreaterThan(0)
  // While the screen is open: the answer is in ("Send codes" no longer waits), and nothing is said
  await page.getByLabel('New mobile number').fill('9700000003')
  await expect(page.getByRole('button', { name: 'Send codes' })).not.toHaveAttribute('aria-busy', 'true')
  await expect(page.getByText(/customers will see/i)).toHaveCount(0)
  await change(page, '9700000003')
  await expect(page.getByText(/customers will see/i)).toHaveCount(0)
})

async function lostPhone(page: Page, phone: string) {
  await page.goto('/signin/recover')
  await page.locator('#recover-email').fill('ravi@example.com')
  await page.locator('#recover-phone').fill(phone)
  await page.locator('button[type=submit]').click()
  await page.locator('#recover-email-code').fill('654321')
  // Nothing before the codes are right: it would tell a stranger whose number it is
  await expect(page.getByText(/customers/i)).toHaveCount(0)
  await page.locator('#recover-phone-code').fill('123456')
  await page.locator('main button.bg-action').click()
}
/** Signed out, his salon as it is */
function away(api: MockApi) {
  api.user = MockApi.completeUser()
  api.approvedSalon('OWNER')
  api.page.who = 'EVERYBODY'
}

test('Lost phone: said once, from that answer itself, and it stays until he has read it (a tap beside it, Escape, loading again)', async ({ page, context, api }) => {
  await languageKept(context)
  away(api)
  await lostPhone(page, '9700000009')
  const told = page.getByRole('dialog', { name: TITLE })
  await expect(told).toContainText('+91 97000 00009')
  await expect(told).toContainText("The number on your salon's page is the one you sign in with, so it changed too. To show another one: Salon → Number to call.")
  expect(api.calls.filter((c) => c.method === 'GET' && ME.test(c.path))).toEqual([])
  await expect(page.locator('[data-opening]')).toHaveCount(0)
  await page.mouse.click(20, 20)
  await page.keyboard.press('Escape')
  await expect(told).toBeVisible()
  await page.reload()
  await expect(told).toBeVisible()
  await told.getByRole('button', { name: 'Got it' }).click()
  await expect(told).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('navigation').first()).toBeVisible()
  await expect(told).toHaveCount(0)
})

/** Somebody signs in on this phone, whoever was before (the session as it is kept on the phone). */
async function signsIn(page: Page, api: MockApi, user: MockApi['user']) {
  api.user = user
  await page.evaluate((s) => localStorage.setItem('adp.session', s), api.savedSession())
  await page.reload()
  await expect(page.getByRole('navigation').first()).toBeVisible()
}

test("Lost phone, left unread: never shown to the next person on this phone, and there again for him", async ({ page, context, api }) => {
  await languageKept(context)
  away(api)
  await lostPhone(page, '9700000009')
  const told = page.getByRole('dialog', { name: TITLE })
  await expect(told).toBeVisible()
  const him = api.user
  await signsIn(page, api, { ...MockApi.completeUser(), id: 'u2', phone: '9848055555', name: 'Suresh', email: 'suresh@example.com' })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await signsIn(page, api, him)
  await expect(told).toContainText('+91 97000 00009')
})

test('Lost phone, left unread: shown again it asks whether it is still so; no answer: it stays; another number chosen meanwhile: gone for good', async ({ page, context, api }) => {
  await languageKept(context)
  away(api)
  await lostPhone(page, '9700000009')
  const told = page.getByRole('dialog', { name: TITLE })
  await expect(told).toBeVisible()
  // On another phone
  Object.assign(api.page.number!, { same: false, number: '9848099999' })
  let failed = 0
  await context.route(ME, (r) => {
    if (r.request().method() !== 'GET') return r.fallback()
    failed++
    return r.abort()
  })
  await page.reload()
  await expect.poll(() => failed).toBeGreaterThan(0)
  await expect(told).toBeVisible()
  await context.unroute(ME)
  await page.reload()
  await expect(page.getByRole('navigation').first()).toBeVisible()
  await expect(told).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('adp.numberSeen'))).toBeNull()
})

test('Lost phone: one tap to another number; the message is in the list, in his language, with the phone', async ({ page, context, api }) => {
  await context.addInitScript(() => localStorage.setItem('language', 'te'))
  const words = (area: string) => JSON.parse(readFileSync(`src/i18n/te/${area}.json`, 'utf8')) as Record<string, string>
  away(api)
  api.inbox.unshift({ id: 'off', type: 'SALON_NUMBER_OFF', title: "Your number is off your salon's page", body: '', url: '/setup/number', sentAt: new Date().toISOString(), read: true })
  await lostPhone(page, '9700000009')
  const told = page.getByRole('dialog', { name: words('notifications').typeSALON_NUMBER_CHANGED })
  await told.getByRole('button', { name: words('number').choose }).click()
  await expect(told).toHaveCount(0)
  await expect(page).toHaveURL(/\/setup\/number$/)
  await page.goto('/notifications')
  const row = page.getByRole('button', { name: new RegExp(words('notifications').typeSALON_NUMBER_CHANGED) })
  await expect(row).toBeVisible()
  const picture = (at: typeof row) => at.locator('svg').first().innerHTML()
  expect(await picture(row)).toBe(await picture(page.getByRole('button', { name: new RegExp(words('notifications').typeSALON_NUMBER_OFF) })))
})

test('Lost phone with the number he has already, or while customers see another one: nothing is said', async ({ page, context, api }) => {
  await languageKept(context)
  away(api)
  await lostPhone(page, '9848012345')
  await expect(page.getByRole('navigation').first()).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(api.inbox.filter((m) => m.type === 'SALON_NUMBER_CHANGED')).toEqual([])
  await page.evaluate(() => localStorage.removeItem('adp.session'))
  Object.assign(api.page.number!, { same: false, number: '9848099999' })
  await lostPhone(page, '9700000009')
  await expect(page.getByRole('navigation').first()).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

for (const lang of ['en', 'hi', 'te', 'ta', 'kn', 'mr'])
  test(`${lang}, 360 px, 130% text: the sheet after and the line before the codes are whole`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    const words = JSON.parse(readFileSync(`src/i18n/${lang}/profile.json`, 'utf8')) as Record<string, string>
    away(api)
    await lostPhone(page, '9700000009')
    const told = page.getByRole('dialog')
    await expect(told).toContainText(words.numberSeenBody)
    for (const button of await told.getByRole('button').all()) await expect(button).toBeInViewport({ ratio: 1 })
    await told.getByRole('button').first().click()
    await page.goto('/profile/phone')
    await expect(page.getByText(words.newNumberSeen)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  })
