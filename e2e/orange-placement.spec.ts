import type { BrowserContext, Page } from '@playwright/test'
import { addDays, istInstant, MockApi, todayIst } from './mockApi'
import { atSalon, expect, expectOrangePlacement, languageKept, signedIn, test } from './helpers'

/** Where each orange goes (design-spec), on every salon screen scenario row R.19a names, at 360 px. */
test.use({ viewport: { width: 360, height: 800 } })

/** The setup card's steps and the first-time tips put away, so Today shows its growth card. */
async function setupDone(page: Page, context: BrowserContext, api: MockApi) {
  await languageKept(context)
  const key = `adp.guide.skips.${api.user.id}.${(api.shop as { id: string }).id}`
  const tips = `adp.guide.tips.OWNER.${api.user.id}`
  await context.addInitScript(([k, seen]) => {
    localStorage.setItem(k, JSON.stringify(['allBarbers', 'notifications', 'page', 'team', 'share', 'offer']))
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

test('Today on a quiet day: the share card\'s Share my salon is secondary beside + Walk-in', async ({ page, context, api }) => {
  // 11 am, whatever the hour the test runs at: the share card is put away after 6 pm
  const t = new Date(istInstant(todayIst(), '11:00'))
  await page.clock.setFixedTime(t)
  api.nowMs = t.getTime()
  await atSalon(page, context, api)
  await setupDone(page, context, api)
  await expect(page.getByText('Few bookings today?')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Share my salon' })).not.toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expectOrangePlacement(page)
})

test('a walk-in at the offer price: one main-orange fill', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.offerNow = { percentOff: 25, serviceIds: ['v1'], until: null }
  await page.goto('/salon/walk-in')
  await page.getByRole('checkbox', { name: /Haircut/ }).check()
  await expect(page.getByText('₹150').first()).toBeVisible()
  await expectOrangePlacement(page)
})

test('the not-yet-live Home with an invitation showing: its Accept is the one orange, Check again steps back', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', myRole: 'HELPER' })
  api.role = 'HELPER'
  api.offerInvite('HELPER')
  await page.goto('/')
  await expect(page.getByText("Your salon isn't live yet")).toBeVisible()
  await expect(page.getByText('Join Style Point?')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Accept', exact: true })).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expectOrangePlacement(page)
})

test('the not-yet-live Home while the invitations load: Check again never flashes orange beside the Accept', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', myRole: 'HELPER' })
  api.role = 'HELPER'
  api.offerInvite('HELPER')
  // The invitations answer late (a slow phone network): until they do, nobody knows whether an Accept is coming
  await page.route('**/api/v1/me/invites', async (r) => {
    await new Promise((done) => setTimeout(done, 800))
    await r.fallback()
  })
  await page.goto('/')
  await expect(page.getByText("Your salon isn't live yet")).toBeVisible()
  const checkAgain = page.getByRole('button', { name: 'Check again' })
  // Read at once, while the invitations are still on their way (a retrying assertion would wait for them)
  expect(await page.getByText('Join Style Point?').count()).toBe(0)
  expect(await checkAgain.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe('rgb(245, 138, 7)')
  await expectOrangePlacement(page)
  await expect(page.getByText('Join Style Point?')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Accept', exact: true })).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expect(checkAgain).not.toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expectOrangePlacement(page)
})

test('the not-yet-live Home with no invitation: once the lists have answered, Check again is the one orange', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', myRole: 'HELPER' })
  api.role = 'HELPER'
  await page.goto('/')
  await expect(page.getByText("Your salon isn't live yet")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Check again' })).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expectOrangePlacement(page)
})

test('Register, the address step until a pin is set: Use my location is the one orange, Save and continue steps back', async ({ page, context, api }) => {
  await signedIn(context, api)
  await page.goto('/register')
  await page.getByLabel('Salon name').fill('Shine Unisex Salon')
  await expect(page.getByRole('button', { name: 'Use my location' })).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expect(page.getByRole('button', { name: 'Save and continue' })).not.toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expectOrangePlacement(page)
})

test('Start with two invitations: only the first one\'s Accept is orange', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.offerInvite('BARBER')
  api.offerInvite('HELPER', { id: 'shop7', name: 'Hair Studio', ownerName: 'Kiran' })
  await page.goto('/')
  await expect(page).toHaveURL(/\/start$/)
  const accepts = page.getByRole('button', { name: 'Accept', exact: true })
  await expect(accepts).toHaveCount(2)
  await expect(accepts.nth(0)).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expect(accepts.nth(1)).not.toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expectOrangePlacement(page)
})
