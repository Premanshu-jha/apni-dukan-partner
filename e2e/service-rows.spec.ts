import type { Locator, Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { atSalon, expect, test } from './helpers'

/** How a service's row is drawn, as on the salon's web page: its circle, name, the line under it, and its price. */
async function look(row: Locator, price: string) {
  const css = (l: Locator, ...props: string[]) => l.evaluate((e, p) => p.map((x) => getComputedStyle(e).getPropertyValue(x)), props)
  const circle = row.locator('span:has(> svg[data-icon])')
  expect(await css(circle, 'width', 'height', 'background-color', 'color')).toEqual(['40px', '40px', 'rgb(255, 226, 194)', 'rgb(10, 31, 68)'])
  expect(parseFloat((await css(circle, 'border-top-left-radius'))[0])).toBeGreaterThanOrEqual(20)
  await expect(circle.locator('svg')).toHaveAttribute('width', '22')
  const text = circle.locator('xpath=following::span[1]')
  expect(await css(text.locator('> span').nth(0), 'font-weight', 'color')).toEqual(['600', 'rgb(238, 243, 255)'])
  expect(await css(text.locator('> span').nth(1), 'font-weight', 'font-size', 'color')).toEqual(['400', '13px', 'rgb(169, 185, 218)'])
  expect(await css(row.getByText(price, { exact: true }).first(), 'font-weight', 'color')).toEqual(['700', 'rgb(238, 243, 255)'])
}

/** Every word of the service names on one line, and nothing wider than the phone. */
async function wordsWhole(page: Page, spacing = '0') {
  // Wider letters stand for a phone with a wider font
  await page.evaluate((s) => { document.body.style.letterSpacing = s }, spacing)
  const broken = await page.locator('span:has(> svg[data-icon]) + span > span:first-child').evaluateAll((names) =>
    names.flatMap((n) => {
      const text = n.firstChild as Text
      return [...text.data.matchAll(/\S+/g)].filter((m) => {
        const r = document.createRange()
        r.setStart(text, m.index)
        r.setEnd(text, m.index + m[0].length)
        return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1
      }).map((m) => m[0])
    }))
  expect(broken).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
}

test("a service looks as on the salon's web page: New walk-in, Services, Salon info and registration", async ({ page, context, api }) => {
  await atSalon(page, context, api)
  await page.goto('/salon/walk-in')
  await look(page.locator('label', { hasText: 'Haircut' }), '₹200')
  await page.getByLabel(/Beard trim/).check()
  await look(page.locator('label', { hasText: 'Beard trim' }), '₹100')
  await page.goto('/setup/services')
  await look(page.locator('li', { hasText: 'Haircut' }), '₹200')
  await page.goto('/salon/info')
  await look(page.locator('li', { hasText: 'Haircut' }), '₹200')
  api.shop = MockApi.shopOf({ status: 'DRAFT' })
  await page.goto('/register/services')
  await look(page.locator('li', { hasText: 'Haircut' }).first(), '₹200')
})

test('"Best at": picked, free and quiet tiles are told apart by their pictures too', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.services.push({ id: 'v4', name: 'Head massage', durationMinutes: 20, pricePaise: 15000, priceIsFrom: false, active: true, sortOrder: 3, returnAfterDays: 14, version: 0 })
  api.staff[0].serviceIds = ['v1', 'v2', 'v3', 'v4']
  api.staff[0].bestAt = ['v1', 'v2']
  await page.goto('/setup/staff/st1')
  const tile = (name: string) => page.getByRole('group', { name: 'Best at' }).getByRole('button', { name })
  const circle = (name: string) => tile(name).locator('span:has(> svg[data-icon])')
  await expect(circle('Haircut')).toHaveCSS('background-color', 'rgb(255, 226, 194)')
  await expect(tile('Haircut')).toHaveCSS('background-color', 'rgb(28, 99, 196)')
  await expect(circle('Head massage')).toHaveCSS('background-color', 'rgb(255, 226, 194)')
  await expect(tile('Head massage')).toHaveCSS('background-color', 'rgb(10, 31, 68)')
  await tile('Hair colour').click()
  // Three picked: the rest is quiet, no cream
  await expect(circle('Head massage')).toHaveCSS('background-color', 'rgb(21, 48, 95)')
  await expect(circle('Head massage')).toHaveCSS('color', 'rgb(169, 185, 218)')
})

for (const lang of ['en', 'te', 'ta'])
  test(`a long service name with a "from" price on New walk-in at 360 px: no word broken, nothing off the screen (${lang})`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await atSalon(page, context, api)
    api.services.push({ id: 'v4', name: 'Hair straightening', durationMinutes: 150, pricePaise: 350000, priceIsFrom: true, active: true, sortOrder: 3, returnAfterDays: 60, version: 0 })
    await context.addInitScript((l) => localStorage.setItem('language', l), lang)
    await page.goto('/salon/walk-in')
    await expect(page.locator('label svg[data-icon]')).toHaveCount(4)
    await wordsWhole(page)
    await wordsWhole(page, '0.08em')
  })
