import { readFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import type { MockApi } from './mockApi'
import { expect, languageKept, signedIn, test } from './helpers'

/**
 * A sheet opens right under the finger. The second half of a double tap must not answer it: "Somebody else" signs an employee out
 * for good. Real touches (page.touchscreen), which don't wait for the sheet as the other tests' taps do (helpers.ts).
 */
const sheet = (page: Page) => page.getByRole('dialog')
const sent = (api: MockApi) => api.calls.filter((c) => c.method === 'PATCH' && c.path.endsWith('/salon/staff/st1')).map((c) => c.body)
const save = (page: Page) => page.locator('main button').first()

async function doubleTap(page: Page, between: number) {
  await save(page).scrollIntoViewIfNeeded()
  const b = (await save(page).boundingBox())!
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
  await page.touchscreen.tap(x, y)
  await page.waitForTimeout(between)
  await page.touchscreen.tap(x, y)
}

const SCREENS = [
  { height: 640, size: '130%' },
  { height: 740, size: '130%' },
  // About what a phone's keyboard leaves
  { height: 440, size: '100%' },
]
for (const lang of ['en', 'te', 'ta'] as const)
  for (const { height, size } of SCREENS)
    test(`${lang}, 360 x ${height}, ${size} text: "Save name" tapped twice: nothing is answered, the question stands there, and its edge says the tap was seen`, async ({ page, context, api }) => {
      await page.setViewportSize({ width: 360, height })
      await context.addInitScript(([l, s]) => {
        localStorage.setItem('language', l)
        document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = s })
      }, [lang, size] as const)
      await signedIn(context, api)
      api.approvedSalon('OWNER', { category: 'UNISEX_SALON' })
      api.page.women.ids = ['st1']
      Object.assign(api.staff[0], { name: 'Priya', loginPhone: '9900011223' })
      await page.goto('/setup/staff/st1')
      await page.locator('#staff-edit-name').fill('Meena')
      // The sign is there for less than a second, and the tests' own waiting for a sheet could miss it: the page notes it
      await page.evaluate(() => {
        new MutationObserver(() => {
          const lit = document.querySelector('[data-too-soon] [role=dialog]')
          if (lit) document.body.dataset.sawSign = getComputedStyle(lit).outlineStyle
        }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-too-soon'] })
      })
      await doubleTap(page, 150)
      await expect(sheet(page)).toBeVisible()
      await expect(page.locator('body')).toHaveAttribute('data-saw-sign', 'solid')
      // Past the half second the sheet is still there and nothing went out
      await expect(page.locator('[data-opening]')).toHaveCount(0)
      await expect(page.locator('[data-too-soon]')).toHaveCount(0)
      await expect(sheet(page)).toBeVisible()
      expect(sent(api)).toEqual([])
      expect(api.staff[0]).toMatchObject({ name: 'Priya', loginPhone: '9900011223' })
      // An ordinary tap then counts, the first time
      const same = (await sheet(page).getByRole('button').first().boundingBox())!
      await page.touchscreen.tap(same.x + same.width / 2, same.y + same.height / 2)
      await expect(sheet(page)).toHaveCount(0)
      await expect.poll(() => api.staff[0].name).toBe('Meena')
      expect(sent(api)).toEqual([{ version: 0, name: 'Meena', samePerson: true }])
    })

test('the keyboard counts at once: Tab and Enter answer, Escape closes', async ({ page, context, api }) => {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('OWNER', { category: 'UNISEX_SALON' })
  api.page.women.ids = ['st1']
  await page.goto('/setup/staff/st1')
  await page.locator('#staff-edit-name').fill('Meena')
  await save(page).focus()
  // The whole of it inside the first half second, whatever this machine does: the sheet says it is still opening
  const inTime = await page.evaluate(async () => {
    const button = document.querySelector<HTMLButtonElement>('main button:focus')!
    const opened = () => new Promise<void>((r) => { const look = () => (document.querySelector('[role=dialog]') ? r() : requestAnimationFrame(look)); look() })
    button.click()   // as Enter on it, and as a screen reader does: a click without a pointer
    await opened()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await new Promise((r) => setTimeout(r, 30))
    const closed = document.querySelector('[role=dialog]') === null
    button.click()
    await opened()
    const opening = document.querySelector('[data-opening]') !== null
    document.querySelector<HTMLButtonElement>('[role=dialog] button')!.click()
    return { closed, opening }
  })
  expect(inTime).toEqual({ closed: true, opening: true })
  await expect.poll(() => api.staff[0].name).toBe('Meena')
  await expect(page.locator('[data-too-soon]')).toHaveCount(0)
})

/**
 * Inside an open sheet the next step's button comes where the one before was: these can't be taken back, or tell the customer. The
 * first tap brings the step, the second must do nothing; then one tap counts.
 */
const at = (m: number) => new Date(Date.now() + m * 60_000).toISOString()
const NO_SHOW_TA = (JSON.parse(readFileSync('src/i18n/ta/day.json', 'utf8')) as Record<string, string>).markNoShow
const STEPS: { what: string; put: (api: MockApi) => void; path?: string; to?: (page: Page) => Promise<void>; tap: (page: Page) => Locator; yes: string | RegExp; sent: RegExp; gap?: number; first?: number; lang?: string }[] = [
  {
    // In Tamil, whose longer words put the button right under the finger
    what: 'a missed visit', yes: NO_SHOW_TA, sent: /\/no-show$/, lang: 'ta',
    put: (api) => api.addBooking({ id: 'x', startsAt: at(-12), endsAt: at(18), staffId: 'st1', customerName: 'Kiran' }),
    tap: (page) => sheet(page).getByRole('button', { name: NO_SHOW_TA }),
  },
  {
    what: '"Done early"', yes: 'Done early', sent: /\/finish$/,
    // Nobody else there to give it to: the two buttons stand at the very same place
    put: (api) => { api.staff = api.staff.slice(0, 1); api.onPlan('PRO'); api.addBooking({ id: 'x', startsAt: at(-12), endsAt: at(18), staffId: 'st1', customerName: 'Kiran', status: 'IN_SERVICE', startedAt: at(-12) }) },
    tap: (page) => sheet(page).getByRole('button', { name: 'Done early' }),
  },
  {
    what: 'a break taken away', yes: 'Remove break', sent: /\/blocks\/x$/,
    put: (api) => Object.assign(api.addBooking({ id: 'x', startsAt: at(30), endsAt: at(60), staffId: 'st1' }), { kind: 'BLOCK', blockType: 'BREAK', status: 'BLOCKED', bookingNo: null, customerName: null, services: [] }),
    tap: (page) => sheet(page).getByRole('button', { name: 'Remove break' }),
  },
  {
    what: 'a booking given to another woman', yes: 'Give to Imran', sent: /\/reassign$/,
    put: (api) => { api.page.women.ids = ['st1', 'st2']; api.addBooking({ id: 'x', startsAt: at(60), endsAt: at(90), staffId: 'st1', customerName: 'Meena', requestedStaffId: 'st1', requestedStaffName: 'Ravi', choseWoman: true }) },
    to: (page) => sheet(page).getByRole('button', { name: 'Give to someone else' }).click(),
    tap: (page) => sheet(page).getByRole('list').getByRole('button', { name: 'Imran' }),
  },
  {
    // The question comes with the server's answer: an impatient second tap meets it
    what: 'half the price', yes: /^Yes, ₹250/, sent: /\/services\/v1$/, gap: 450, first: 1, path: '/setup/services',
    put: (api) => Object.assign(api.services[0], { pricePaise: 200_000 }),
    to: async (page) => { await page.getByRole('button', { name: /^Haircut/ }).click(); await page.getByLabel('Price (₹)').fill('250') },
    tap: (page) => sheet(page).getByRole('button', { name: 'Save', exact: true }),
  },
]
for (const { what, put, path = '/salon/day?open=x', to, tap, yes, sent: calls, gap = 150, first = 0, lang = 'en' } of STEPS)
  test(`a step inside an open sheet, ${what}: the second half of a double tap does nothing; then one tap counts`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER', { category: 'UNISEX_SALON' })
    put(api)
    const done = () => api.calls.filter((c) => c.method !== 'GET' && calls.test(c.path)).length
    await page.goto(path)
    await to?.(page)
    const button = tap(page)
    await expect(button).toBeVisible()
    await expect(page.locator('[data-opening]')).toHaveCount(0)
    await button.scrollIntoViewIfNeeded()
    const b = (await button.boundingBox())!
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
    await page.touchscreen.tap(x, y)
    await page.waitForTimeout(gap)
    await page.touchscreen.tap(x, y)
    await page.waitForTimeout(700)
    expect(done(), 'sent by the second tap').toBe(first)
    const y2 = sheet(page).getByRole('button', { name: yes })
    await expect(y2).toBeVisible()
    const r = (await y2.boundingBox())!
    await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2)
    await expect.poll(done).toBe(first + 1)
  })
