import type { BrowserContext, Page } from '@playwright/test'
import { addDays, todayIst, type MockApi } from './mockApi'
import { atSalon, expect, expectOrangePlacement, languageKept, signedIn, test } from './helpers'

/** Where each orange goes (design-spec), on every salon screen scenario row R.19a names, at 360 px. */
test.use({ viewport: { width: 360, height: 800 } })

/** The setup card's steps and the first-time tips put away, so Today shows its growth card. */
async function setupDone(page: Page, context: BrowserContext, api: MockApi) {
  await languageKept(context)
  const key = `adp.guide.skips.${api.user.id}.${(api.shop as { id: string }).id}`
  const tips = `adp.guide.tips.OWNER.${api.user.id}`
  await context.addInitScript(([k, seen]) => {
    localStorage.setItem(k, JSON.stringify(['allBarbers', 'notifications', 'team', 'share', 'offer']))
    localStorage.setItem(seen, '1')
  }, [key, tips])
  await page.reload()
}

test('Today with a booking at the offer price, an unread message and the Google card: + Walk-in is the one main-orange fill', async ({ page, context, api }) => {
  api.googleMissing = true
  await atSalon(page, context, api)
  api.addBooking({ startsAt: new Date(Date.now() + 2 * 3600_000).toISOString(), offerPercent: 20 })
  api.inbox = [{ id: 'n1', type: 'SALON_NEW_BOOKING', title: 'New booking', body: 'Riya Sharma at 4:30 PM', url: '/salon/day', sentAt: new Date().toISOString(), read: false }]
  await setupDone(page, context, api)
  await expect(page.getByText('Get found on Google Maps too')).toBeVisible()
  await expect(page.getByRole('button', { name: /Walk-in/ })).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expectOrangePlacement(page)
})

test('Today for a helper with a hand-over request: Accept is secondary beside + Walk-in', async ({ page, context, api }) => {
  await atSalon(page, context, api, 'HELPER')
  api.offerHandover()
  await page.reload()
  await expect(page.getByText('Take over Royal Cuts?')).toBeVisible()
  await expectOrangePlacement(page)
})

test('Offers: New offer is the one main-orange fill; "% off" in peach under it', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.offers = [
    { offer: { id: 'of1', percentOff: 25, allServices: false, serviceIds: ['v1'], startsOn: todayIst(), endsOn: addDays(todayIst(), 2), from: null, until: null }, createdAt: new Date().toISOString(), endedAt: null, notified: 12, bookings: 4 },
    { offer: { id: 'of2', percentOff: 10, allServices: true, serviceIds: [], startsOn: addDays(todayIst(), 5), endsOn: addDays(todayIst(), 6), from: '12:00', until: '16:00' }, createdAt: new Date().toISOString(), endedAt: null, notified: 0, bookings: 0 },
  ]
  await page.goto('/salon/offers')
  await expect(page.getByRole('list', { name: 'Offers' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'New offer' })).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expectOrangePlacement(page)
})

test('Start with a hand-over request: its Accept is the one main-orange fill, Register my salon steps back', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.offerHandover()
  await page.goto('/')
  await expect(page).toHaveURL(/\/start$/)
  await expect(page.getByText('Take over Royal Cuts?')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Accept', exact: true })).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expectOrangePlacement(page)
})

test('Start with an invitation and a hand-over request: one main-orange fill (the invitation\'s Accept)', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.offerHandover()
  api.offerInvite('HELPER')
  await page.goto('/')
  await expect(page).toHaveURL(/\/start$/)
  await expect(page.getByText('Take over Royal Cuts?')).toBeVisible()
  await expectOrangePlacement(page)
})
