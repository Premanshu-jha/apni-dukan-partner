import type { Locator, Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { atSalon, expect, test } from './helpers'

/** How a service's row is drawn, as on the salon's web page: its circle, name, the line under it, and its price. */
async function look(row: Locator, price: string, size = '40px', icon = '22') {
  const css = (l: Locator, ...props: string[]) => l.evaluate((e, p) => p.map((x) => getComputedStyle(e).getPropertyValue(x)), props)
  const circle = row.locator('span:has(> svg[data-icon])')
  expect(await css(circle, 'width', 'height', 'background-color', 'color')).toEqual([size, size, 'rgb(255, 226, 194)', 'rgb(10, 31, 68)'])
  expect(parseFloat((await css(circle, 'border-top-left-radius'))[0])).toBeGreaterThanOrEqual(parseFloat(size) / 2)
  await expect(circle.locator('svg')).toHaveAttribute('width', icon)
  const text = circle.locator('xpath=following::span[1]')
  expect(await css(text.locator('> span').nth(0), 'font-weight', 'color')).toEqual(['600', 'rgb(238, 243, 255)'])
  expect(await css(text.locator('> span').nth(1), 'font-weight', 'font-size', 'color')).toEqual(['400', '13px', 'rgb(169, 185, 218)'])
  expect(await css(row.getByText(price, { exact: true }).first(), 'font-weight', 'color')).toEqual(['700', 'rgb(238, 243, 255)'])
}

/** The box to tick a service: 24 px, 6 px corners; navy with a clear edge, or the brand's blue with a navy tick. */
async function box(b: Locator, ticked: boolean) {
  await expect(b).toHaveCSS('width', '24px')
  await expect(b).toHaveCSS('height', '24px')
  await expect(b).toHaveCSS('border-top-left-radius', '6px')
  await expect(b).toHaveCSS('border-top-width', '2px')
  await expect(b).toHaveCSS('background-color', ticked ? 'rgb(61, 155, 255)' : 'rgb(10, 31, 68)')
  await expect(b).toHaveCSS('border-top-color', ticked ? 'rgb(61, 155, 255)' : 'rgb(169, 185, 218)')
  const mark = await b.evaluate((e) => { const c = getComputedStyle(e, '::before'); return [c.content, c.backgroundColor] })
  if (ticked) expect(mark).toEqual(['""', 'rgb(10, 31, 68)'])
  else expect(mark[0]).toBe('none')
}

/** A picked row: the brand's edge, 2 px, and a light blue fill. */
async function pickedRow(row: Locator) {
  await expect(row).toHaveCSS('border-top-color', 'rgb(61, 155, 255)')
  await expect(row).toHaveCSS('border-top-width', '2px')
  expect(await row.evaluate((e) => { const c = document.createElement('canvas').getContext('2d')!; c.fillStyle = getComputedStyle(e).backgroundColor; c.fillRect(0, 0, 1, 1); return Math.round((c.getImageData(0, 0, 1, 1).data[3] / 255) * 100) })).toBe(20)
}

/** A row that can't be picked now: quiet, its name and price grey (4.5:1), its picture not cream. */
async function quietRow(row: Locator, name: string) {
  await expect(row.locator('span:has(> svg[data-icon])')).toHaveCSS('background-color', 'rgb(21, 48, 95)')
  await expect(row.getByText(name, { exact: true })).toHaveCSS('color', 'rgb(169, 185, 218)')
  await expect(row).toHaveCSS('opacity', '1')
  await expect(row.getByRole('checkbox')).toBeDisabled()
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
  // Services: the name and the price on one line, the rest under them
  await page.goto('/setup/services')
  const own = page.locator('li', { hasText: 'Haircut' })
  await expect(own.locator('span:has(> svg[data-icon])')).toHaveCSS('background-color', 'rgb(255, 226, 194)')
  await expect(own.getByText('Haircut', { exact: true })).toHaveCSS('font-weight', '600')
  await expect(own.getByText('₹200', { exact: true })).toHaveCSS('font-weight', '700')
  expect(Math.abs((await own.getByText('Haircut', { exact: true }).boundingBox())!.y - (await own.getByText('₹200', { exact: true }).boundingBox())!.y)).toBeLessThan(12)
  await page.goto('/salon/info')
  await look(page.locator('li', { hasText: 'Haircut' }), '₹200')
  api.shop = MockApi.shopOf({ status: 'DRAFT' })
  await page.goto('/register/services')
  await look(page.locator('li', { hasText: 'Haircut' }).first(), '₹200', '32px', '18')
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

test('New walk-in: our own tick box, the picked row in the brand blue without moving; at 10 the rest are quiet', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  const many = Array.from({ length: 9 }, (_, i) => ({ id: `m${i}`, name: `Facial ${i + 1}`, durationMinutes: 10, pricePaise: 10000, priceIsFrom: false, active: true, sortOrder: 9, returnAfterDays: 0, version: 0 }))
  api.services.push(...many)
  await page.goto('/salon/walk-in')
  const row = page.locator('label', { hasText: 'Beard trim' })
  const tick = row.getByRole('checkbox')
  await box(tick, false)
  const before = await row.boundingBox()
  await tick.focus()
  await page.keyboard.press('Space')
  await expect(tick).toHaveCSS('outline-style', 'solid')
  await box(tick, true)
  await pickedRow(row)
  const after = await row.boundingBox()
  for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(after![side] - before![side]), side).toBeLessThan(0.5)
  for (const m of many) await page.getByRole('checkbox', { name: m.name }).check()
  const rest = page.locator('label', { hasText: 'Hair colour' })
  await quietRow(rest, 'Hair colour')
  await expect(rest.getByText('from ₹800')).toHaveCSS('color', 'rgb(169, 185, 218)')
  await tick.uncheck()
  await look(rest, 'from ₹800')
  await page.emulateMedia({ forcedColors: 'active' })
  await expect(tick).toHaveCSS('appearance', 'auto')
})

test('Services: one switched off has a grey picture and price; tapping the picture opens the service', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.services[1].active = false
  await page.goto('/setup/services')
  await expect(page.locator('li', { hasText: 'Hair colour' })).toContainText('from ₹800')   // never the bare number
  const off = page.locator('li', { hasText: 'Beard trim' })
  await expect(off.locator('span:has(> svg[data-icon])')).toHaveCSS('background-color', 'rgb(21, 48, 95)')
  await expect(off.getByText('₹100', { exact: true })).toHaveCSS('color', 'rgb(169, 185, 218)')
  await page.locator('li', { hasText: 'Haircut' }).locator('svg[data-icon]').click()
  await expect(page.getByRole('dialog').getByLabel('Name')).toHaveValue('Haircut')
})

test('Salon info says the time as everywhere else: "2 h 30 min"', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.services.push({ id: 'v4', name: 'Hair straightening', durationMinutes: 150, pricePaise: 350000, priceIsFrom: true, active: true, sortOrder: 3, returnAfterDays: 60, version: 0 })
  await page.goto('/salon/info')
  await expect(page.locator('li', { hasText: 'Hair straightening' })).toContainText('2 h 30 min')
})

test('registration: "back in 3 weeks" on its own line, the row no taller than its three lines', async ({ page, context, api }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await atSalon(page, context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT' })
  await page.goto('/register/services')
  const row = page.locator('li', { hasText: 'Haircut' }).first()
  await expect(row.getByText('back in 3 weeks', { exact: true })).toHaveCSS('display', 'block')
  // It was 64 px before the pictures' circles
  expect((await row.boundingBox())!.height).toBeLessThanOrEqual(64)
})

for (const lang of ['en', 'te', 'ta'])
  test(`"Best at" at 360 px: no word of a name is broken; with wider letters two tiles stand in a row (${lang})`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await atSalon(page, context, api)
    api.services.push({ id: 'v4', name: 'Hair straightening', durationMinutes: 150, pricePaise: 350000, priceIsFrom: true, active: true, sortOrder: 3, returnAfterDays: 60, version: 0 })
    api.staff[0].serviceIds = ['v1', 'v2', 'v3', 'v4']
    await context.addInitScript((l) => localStorage.setItem('language', l), lang)
    await page.goto('/setup/staff/st1')
    const names = page.locator('button[aria-pressed] [data-name]')
    await expect(names).toHaveCount(4)
    const broken = () => names.evaluateAll((all) => all.flatMap((n) => {
      const text = n.firstChild as Text
      return [...text.data.matchAll(/\S+/g)].filter((m) => {
        const r = document.createRange()
        r.setStart(text, m.index)
        r.setEnd(text, m.index + m[0].length)
        return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1
      }).map((m) => m[0])
    }))
    expect(await broken()).toEqual([])
    // A phone with wider letters: from the start, as its font is
    await context.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.body.style.letterSpacing = '0.12em' }))
    await page.reload()
    await expect(names).toHaveCount(4)
    expect(await broken()).toEqual([])
    if (lang === 'en') await expect(page.getByRole('group', { name: 'Best at' })).toHaveAttribute('data-two', '')
  })
