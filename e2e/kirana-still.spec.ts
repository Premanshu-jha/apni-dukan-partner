import { expect, languageKept, signedIn, test } from './helpers'

/** The salon's movements aren't a kirana's: its screens stay as they were (docs/scenarios.md PM43). */
test('PM43 the counter, a tab and the Language panel: no line that slides, no step back, nothing moves', async ({ page, context, api }) => {
  await context.addInitScript(() => {
    const w = window as unknown as { started: string[] }
    w.started = []
    const real = Element.prototype.animate
    Element.prototype.animate = function (...a) {
      w.started.push(this.className || this.tagName)
      return real.apply(this, a)
    }
  })
  const started = () => page.evaluate(() => (window as unknown as { started: string[] }).started)
  await languageKept(context)
  await signedIn(context, api, null)
  api.kiranaShop('OWNER')
  await page.goto('/')
  await expect(page).toHaveURL(/\/kirana\/counter$/)
  const nav = page.getByRole('navigation', { name: 'Main' })
  const counter = nav.getByRole('link', { name: 'Counter' })
  await expect(counter).toBeVisible()
  await expect(page.locator('[data-marker]')).toHaveCount(0)
  // Each tab has its own line, the open one's in colour
  await expect(counter.locator('span[aria-hidden].bg-link')).toHaveCount(1)
  const bills = nav.getByRole('link', { name: 'Bills' })
  await bills.click()
  await expect(page).toHaveURL(/\/kirana\/bills$/)
  await expect(bills.locator('span[aria-hidden].bg-link')).toHaveCount(1)
  await expect(page.locator('[data-marker]')).toHaveCount(0)
  await page.getByRole('button', { name: /^Language/ }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.locator('[data-behind]')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('[data-leaving]')).toHaveCount(0)
  expect(await started()).toEqual([])
})

/** Only a salon's tab opens at its top (PM71): a kirana's keep the scroll place, as before. */
test('PM71 a tab read before, from far down More: the same place as before', async ({ page, context, api }) => {
  await page.setViewportSize({ width: 360, height: 420 })
  await languageKept(context)
  await signedIn(context, api, null)
  api.kiranaShop('OWNER')
  await page.goto('/kirana/products')
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(page.getByRole('heading', { name: 'Products' }).first()).toBeVisible()
  await nav.getByRole('link', { name: 'You' }).click()
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  await page.evaluate(() => scrollTo(0, 150))
  expect(await page.evaluate(() => Math.round(scrollY))).toBe(150)
  await nav.getByRole('link', { name: 'Products' }).click()
  await expect(page.getByRole('heading', { name: 'Products' }).first()).toBeVisible()
  expect(await page.evaluate(() => Math.round(scrollY))).toBe(150)
})
