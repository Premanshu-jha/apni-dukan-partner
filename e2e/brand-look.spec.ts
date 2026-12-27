import { readFileSync } from 'node:fs'
import type { BrowserContext, Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { expect, signedIn, test } from './helpers'

/** Zoya's last look (26 Dec 2026): what she asked for on the owner's screens, in six languages, at 360 px, also with 130% text. */
const LANGS = ['en', 'hi', 'te', 'mr', 'ta', 'kn']
const words = (lang: string, file: string) => JSON.parse(readFileSync(`src/i18n/${lang}/${file}.json`, 'utf8')) as Record<string, string>
const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()

async function open(page: Page, context: BrowserContext, api: MockApi, { lang = 'en', big = false, role = 'OWNER' as 'OWNER' | 'HELPER' | 'BARBER' } = {}) {
  await page.setViewportSize({ width: 360, height: 740 })
  await signedIn(context, api)
  await context.addInitScript(([l, size]) => {
    localStorage.setItem('language', l)
    document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = size })
  }, [lang, big ? '130%' : '100%'])
  api.approvedSalon(role, { category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5', addressLocked: true })
}
const settled = async (page: Page) => {
  await expect(page.getByRole('main')).toBeVisible()
  await expect(page.locator('main .animate-spin')).toHaveCount(0)
  await page.waitForTimeout(300)
}
/** Times on the screen that may break, or are broken, between the number and AM or PM. */
const brokenTimes = (page: Page) =>
  page.evaluate(() => {
    const bad: string[] = []
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let times = 0
    for (let n = walk.nextNode(); n; n = walk.nextNode())
      for (const m of n.textContent!.matchAll(/\d(\s)[ap]m\b/gi)) {
        times++
        const r = document.createRange()
        r.setStart(n, m.index)
        r.setEnd(n, m.index + m[0].length)
        const tops = new Set([...r.getClientRects()].map((x) => Math.round(x.top)))
        if (m[1] !== '\u00a0' || tops.size > 1) bad.push(n.textContent!.trim().slice(0, 60))
      }
    return { times, bad }
  })
const pastTheEdge = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

for (const lang of LANGS)
  test(`${lang}: a time never breaks before AM or PM, on any screen that has one, and nothing runs past the edge (130% text)`, async ({ page, context, api }) => {
    test.setTimeout(120_000)
    await open(page, context, api, { lang, big: true })
    api.addBooking({ startsAt: at(-20), customerName: 'Arjun Reddy', serviceIds: ['v1'], status: 'IN_SERVICE' })
    const id = api.addBooking({ startsAt: at(35), customerName: 'Kiran Kumar', serviceIds: ['v1', 'v2'] }).id as string
    api.addBooking({ startsAt: at(-26 * 60), customerName: 'Meena', serviceIds: ['v2'], status: 'COMPLETED' })
    api.inbox.unshift({ id: 'm1', type: 'SALON_NEW_BOOKING', title: 'New booking at 4:30 PM', body: 'Kiran booked Haircut on Fri 7 Nov, 4:30 PM with Ravi.', url: '/salon/day', sentAt: at(-3000), read: false })
    let times = 0
    for (const path of ['/salon/day', `/salon/day?open=${id}`, '/salon/bookings', '/salon/bookings?tab=history', '/salon/dashboard', '/notifications', '/setup', '/setup/hours', '/salon/closures', '/salon/week', '/setup/staff/st1', '/salon/time-off', '/salon/walk-in', '/salon/offers/new', '/setup/page/as-customer', '/more', '/help', '/contact', '/subscription']) {
      await page.goto(path)
      await settled(page)
      const found = await brokenTimes(page)
      expect(found.bad, path).toEqual([])
      expect(await pastTheEdge(page), path).toBeLessThanOrEqual(0)
      times += found.times
    }
    expect(times).toBeGreaterThan(20)   // else the screens had nothing to prove
  })

for (const lang of LANGS)
  for (const big of [false, true])
    test(`${lang}${big ? ' at 130%' : ''}: "+ Walk-in" stands whole in the middle of its button, as high as "Add break"`, async ({ page, context, api }) => {
      await open(page, context, api, { lang, big })
      await page.goto('/salon/day')
      const button = page.locator('[data-walk-in]')
      // The button changes its place once the day's news is read: measured whole, on the one that stays
      await expect(async () => {
        const m = await button.evaluate((e) => {
          const at = (x: Element) => { const r = x.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: r.height } }
          return { box: at(e), name: at(e.children[0]), sub: at(e.children[1]), rest: at(e.nextElementSibling!) }
        })
        expect(m.box.height).toBeGreaterThanOrEqual(56)
        expect(m.name.top - m.box.top).toBeGreaterThanOrEqual(8)
        expect(m.box.bottom - m.sub.bottom).toBeGreaterThanOrEqual(8)
        expect(Math.abs(m.sub.top - m.name.bottom)).toBeLessThanOrEqual(1)
        if (Math.abs(m.rest.top - m.box.top) < 1) expect(Math.abs(m.rest.height - m.box.height)).toBeLessThan(1)   // else on a line of its own
      }).toPass({ timeout: 5000 })
    })

test('nothing booked: our calendar and the words; the headings of Today and Dashboard are in the brand\'s letters', async ({ page, context, api }) => {
  await open(page, context, api)
  await page.goto('/salon/day')
  const line = page.getByText('Nothing booked today yet.')
  await expect(line.locator('xpath=preceding-sibling::span//*[name()="svg"]')).toHaveCount(1)
  for (const [path, name] of [['/salon/day', 'Today'], ['/salon/dashboard', 'Dashboard']]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name })).toHaveCSS('font-family', /^Poppins/)
  }
})

for (const lang of LANGS)
  test(`${lang}: the tick of the chosen kind of salon stands in the picture, never on its word`, async ({ page, context, api }) => {
    await open(page, context, api, { lang })
    api.shop = MockApi.shopOf({ status: 'DRAFT', category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' })
    await page.goto('/register/salon')
    const tiles = page.locator('.kind-tile')
    await expect(tiles).toHaveCount(5)
    for (let i = 0; i < 5; i++) {
      await tiles.nth(i).click()
      const [tile, picture, word, tick] = await tiles.nth(i).evaluate((e) => [e, e.children[0], e.children[1], e.children[2]].map((x) => { const r = x.getBoundingClientRect(); return { top: r.top, right: r.right, bottom: r.bottom } }))
      expect(tick.top).toBeGreaterThanOrEqual(tile.top + 8)
      expect(tick.right).toBeLessThanOrEqual(tile.right - 8)
      expect(tick.bottom).toBeLessThanOrEqual(picture.bottom)
      expect(word.top).toBeGreaterThanOrEqual(tick.bottom)
    }
  })

for (const lang of LANGS)
  test(`${lang}: Check and send ends with two links and one plain line`, async ({ page, context, api }) => {
    const w = words(lang, 'register')
    await open(page, context, api, { lang })
    api.shop = MockApi.shopOf({ status: 'DRAFT', category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' })
    await page.goto('/register/review')
    const boxes = []
    for (const [name, href] of [[w.draftExitsHandover, '/shop/handover'], [w.draftExitsClose, '/shop/close']]) {
      const link = page.getByRole('main').getByRole('link', { name, exact: true })
      await expect(link).toHaveAttribute('href', href)
      const box = (await link.boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(48)
      boxes.push(box)
    }
    if (boxes[0].y === boxes[1].y) expect(boxes[1].x - boxes[0].x - boxes[0].width).toBeCloseTo(24, 0)
    await expect(page.getByText(w.draftExitsDelete, { exact: true })).toBeVisible()
    expect(await pastTheEdge(page)).toBeLessThanOrEqual(0)
  })

test('You: every way out of the salon\'s card is still there, as rows 56 px high; "Edit" stands on the name\'s line', async ({ page, context, api }) => {
  await open(page, context, api)
  await page.goto('/more')
  const main = page.getByRole('main')
  for (const [name, href] of [
    ['Photos and video', '/setup/photos'],
    ['Request address change', '/setup/address'],
    ['Remove the trade licence', '/setup/document'],
    ['Write to support', /^\/help\?.*write=1/],
    ['How do I…? Answers', /^\/help/],
  ] as const) {
    const row = main.getByRole('link', { name, exact: true })
    await expect(row).toHaveAttribute('href', href)
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(56)
  }
  const pin = main.getByRole('button', { name: 'See the pin on the map' })
  await expect(pin).toHaveAttribute('aria-expanded', 'false')
  await pin.click()
  await expect(main.getByRole('button', { name: 'Hide the map' })).toHaveAttribute('aria-expanded', 'true')
  const name = (await main.getByText('Shine Unisex Salon', { exact: true }).boundingBox())!
  const edit = (await main.getByRole('link', { name: 'Edit salon details' }).boundingBox())!
  expect(Math.abs(edit.y + edit.height / 2 - (name.y + name.height / 2))).toBeLessThanOrEqual(3)
  await expect(main.getByRole('button', { name: 'Copy shop code 10234' })).toBeVisible()
})

test('a helper is told what they are here, an owner isn\'t', async ({ page, context, api }) => {
  await open(page, context, api, { role: 'HELPER' })
  await page.goto('/more')
  await expect(page.getByText('You are the helper', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Photos and video' })).toHaveCount(0)
})

test('plans before one is chosen: none picked, all three set alike, each benefit with a tick', async ({ page, context, api }) => {
  await open(page, context, api)
  await page.goto('/subscription')
  const plans = page.locator('#pick-plan label')
  await expect(plans).toHaveCount(3)
  await expect(page.locator('#pick-plan input:checked')).toHaveCount(0)
  const looks = await plans.evaluateAll((all) =>
    all.map((e) => {
      const css = getComputedStyle(e)
      const [name, price] = ['n', 'p'].map((end) => getComputedStyle(e.querySelector(`[id$="${end}"]`)!))
      const amount = getComputedStyle(e.querySelector('[id$="p"] .font-display')!)
      return [css.backgroundColor, css.borderColor, css.borderWidth, css.padding, name.font, price.font, amount.font, name.color].join(' | ')
    }),
  )
  expect(new Set(looks).size).toBe(1)
  await expect(plans.locator('[id$="p"]')).toHaveText(['₹499 a month', '₹999 a month', '₹1,999 a month'])
  for (const plan of await plans.all()) expect(await plan.locator('li svg').count()).toBe(await plan.locator('li').count())
})

for (const lang of LANGS)
  test(`${lang} at 130%: a plan's card keeps its place, 16 px from the edge, however long its words`, async ({ page, context, api }) => {
    await open(page, context, api, { lang, big: true })
    await page.goto('/subscription')
    const plans = page.locator('#pick-plan label')
    await expect(plans).toHaveCount(3)
    const main = await page.getByRole('main').evaluate((e) => e.getBoundingClientRect().right - parseFloat(getComputedStyle(e).paddingRight))
    for (const plan of await plans.all()) {
      const [card, inside] = await plan.evaluate((e) => [e.getBoundingClientRect().right, Math.max(...[...e.querySelectorAll('span, p')].map((x) => x.getBoundingClientRect().right))])
      expect(card).toBeLessThanOrEqual(main + 0.5)
      expect(inside).toBeLessThanOrEqual(card)
    }
  })

test('the Salon tab: four headings, a picture on every row, and every row there was', async ({ page, context, api }) => {
  await open(page, context, api)
  await page.goto('/setup')
  await expect(page.getByRole('link', { name: /^Registration/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Loyalty/ })).toBeVisible()
  const groups = await page.locator('main section[aria-labelledby^="salon-group"]').evaluateAll((all) =>
    all.map((g) => [g.querySelector('h2')!.textContent, ...[...g.querySelectorAll('a')].map((a) => a.getAttribute('href'))]),
  )
  expect(groups).toEqual([
    ['Bring customers', '/salon/share', '/salon/cards', '/salon/offers', '/salon/loyalty'],
    ['Your customers', '/salon/customers', '/salon/ratings'],
    ['Your salon', '/setup/details', '/setup/number', '/setup/photos', '/setup/kind', '/setup/services', '/setup/document', '/setup/registration'],
    ['Days and people', '/setup/hours', '/salon/closures', '/setup/staff', '/salon/week', '/team', '/setup/rules'],
  ])
  const icons = await page.locator('main section[aria-labelledby^="salon-group"] a').evaluateAll((all) => all.map((a) => a.querySelector('.row-icon')?.getBoundingClientRect().width))
  expect(new Set(icons)).toEqual(new Set([40]))
})
