import type { Page } from '@playwright/test'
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
