import type { Page } from '@playwright/test'
import { atSalon, expect, languageKept, test } from './helpers'
import type { MockApi } from './mockApi'

/** The internet drops and comes back: what is on the screen is read again at once (not at the next poll), and each thing once. */
const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()
const tell = (page: Page, what: 'online' | 'offline') => page.evaluate((w) => dispatchEvent(new Event(w)), what)
const reads = (api: MockApi, from: number) => api.calls.slice(from).filter((c) => c.method === 'GET').map((c) => c.path)

for (const [where, path] of [['Today', '/salon/day'], ['the bookings', '/salon/bookings']] as const) {
  test(`${where}: fresh again as soon as the internet is back, without a burst`, async ({ page, context, api }) => {
    await languageKept(context)
    api.addBooking({ startsAt: at(60), customerName: 'Deepa' })
    await atSalon(page, context, api)
    await page.goto(path)
    await expect(page.getByText('Deepa').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
    api.offline = true
    await tell(page, 'offline')
    api.addBooking({ startsAt: at(90), customerName: 'Mahesh' })
    await page.waitForTimeout(500)
    await expect(page.getByText('Mahesh')).toHaveCount(0)
    api.offline = false
    const from = api.calls.length
    await tell(page, 'online')
    // Well before the next poll (30 and 60 seconds)
    await expect(page.getByText('Mahesh').first()).toBeVisible({ timeout: 5_000 })
    await page.waitForTimeout(1_500)
    const asked = reads(api, from)
    expect(asked.filter((p, i) => asked.indexOf(p) !== i), 'asked for more than once').toEqual([])
    expect(asked.length).toBeLessThan(20)
  })
}
