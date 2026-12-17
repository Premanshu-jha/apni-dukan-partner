import type { Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { expect, signedIn, test } from './helpers'

// Screenshots of stream A's screens for review (not run in CI): SHOTS=<folder> npx playwright test grow-pro-a-shots
// 360 / 390 / 412 px and 360 px at 130% text, in en, te, hi. Each also checks nothing runs past the right edge and
// every button and field is at least 48 px tall (the first-time hint's own Got it aside: not this stream's).

const out = process.env.SHOTS
test.skip(!out, 'SHOTS=<folder> to take them')

const sizes = [
  { name: '360', width: 360, big: false },
  { name: '390', width: 390, big: false },
  { name: '412', width: 412, big: false },
  { name: '360-130', width: 360, big: true },
]

function seed(api: MockApi) {
  api.approvedSalon('OWNER')
  api.customers = [{ id: 'c4', kind: 'WALK_IN', name: 'Venkata Satya Narayana', phone: '9848012345', visits: 7, firstVisitAt: '2026-06-02T06:00:00Z', lastVisitAt: '2026-12-12T06:00:00Z', usual: ['Haircut'], regular: true, newCustomer: false, away: false }]
  api.customerVisits.c4 = [{ id: 'v1', at: '2026-12-12T12:00:00Z', services: ['Haircut'], barber: 'Ravi' }]
  api.growPro.walkIns.customers.set('c4', { kind: 'WALK_IN', phone: '9848012345' })
  api.growPro.walkIns.setNumber('9848012345', { whatsApp: 'YES', since: '2026-12-12T06:00:00Z', birthday: { month: 12, day: 15 }, wishedOn: '2026-12-15T04:30:00Z' })
  api.growPro.walkIns.setNumber('9848012347', { whatsApp: 'STOPPED', since: '2026-12-16T06:00:00Z' })
  api.growPro.walkIns.used = 42
}

async function check(page: Page) {
  const past = await page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)))
  expect(past).toEqual([])
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main select, main input:not([type=checkbox]):not([type=radio]), main a[href]')]
      .filter((e) => (e as HTMLElement).offsetParent !== null && !e.closest('[data-testid=first-time-hint]') && e.getBoundingClientRect().height < 47.5)
      .map((e) => e.outerHTML.slice(0, 80)),
  )
  expect(small).toEqual([])
}

for (const lang of ['en', 'te', 'hi'] as const) {
  for (const size of sizes) {
    test(`stream A screens, ${lang} ${size.name}`, async ({ page, context, api }) => {
      await page.setViewportSize({ width: size.width, height: 900 })
      await signedIn(context, api)
      await context.addInitScript(([l, big]) => {
        localStorage.setItem('language', l as string)
        if (big) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
      }, [lang, size.big] as const)
      seed(api)
      const shot = async (id: string) => {
        await check(page)
        await page.screenshot({ path: `${out}/${size.name}/${lang}-${id}.png`, fullPage: true })
      }
      // W02: a new number, ticked, a birthday picked
      await page.goto('/salon/walk-in')
      await page.locator('main input[type=checkbox]').first().check()
      await page.getByRole('button').filter({ hasText: 'Ravi' }).first().click()
      await page.locator('#guest-phone').fill('9848012346')
      await page.locator('input[aria-describedby="guest-whatsapp-hint guest-whatsapp-from"]').check()
      await page.locator('#guest-birthday-month').selectOption('2')
      await page.locator('#guest-birthday-day').selectOption('29')
      await shot('W03')
      // W12: a regular who said yes
      await page.locator('#guest-phone').fill('9848012345')
      await expect(page.locator('#guest-whatsapp-hint')).toHaveCount(0)
      await page.waitForTimeout(300)
      await shot('W12')
      // W05: STOP
      await page.locator('#guest-phone').fill('9848012347')
      await page.waitForTimeout(300)
      await shot('W05')
      // C01: the Customer page
      await page.goto('/salon/customers/c4')
      await expect(page.locator('dl')).toBeVisible()
      await page.waitForTimeout(300)
      await shot('C01')
      // S01: Subscription, Grow
      api.onPlan('GROW')
      await page.goto('/subscription')
      await page.waitForTimeout(800)
      await shot('S01')
    })
  }
}
