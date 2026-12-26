/** Photographs today's real partner app with its fake backend (e2e/mockApi.ts): the "before" pictures. P10's new one too: the same screen with the ad's part taken out. */
import { CLOCK_OFFSET_MS, pinClock } from '../../e2e/clock'
import { mkdirSync } from 'node:fs'
import { test, type Page } from '@playwright/test'
import { front } from './src/data'
import { noUnifont } from './fonts.mjs'
import { MockApi, SERVICES, istInstant, todayIst } from '../../e2e/mockApi'

const OUT = process.env.SHOTS!
mkdirSync(OUT, { recursive: true })
const SHOP = { name: 'Sree Style Salon', ownerName: 'Anitha Rao', addressLine: 'Shop 4, Main Road', area: 'Yapral', city: 'Hyderabad', pincode: '500087', latitude: 17.503, longitude: 78.541, category: 'UNISEX_SALON', staffCount: 'OVER_10', level: 'PREMIUM', shopCode: 48213 }
for (const width of [360, 390]) {
  test.describe(`${width}`, () => {
    test.use({ viewport: { width, height: width === 360 ? 720 : 844 } })
    let api: MockApi
    const shot = async (page: Page, name: string, tall = false, tag = 'today.en') => {
      await page.waitForTimeout(700)
      await noUnifont(await page.context().newCDPSession(page), name)
      await page.screenshot({ path: `${OUT}/${name}.${tag}.${width}.png`, animations: 'disabled' })
      if (!tall) return
      const h = await page.evaluate(() => document.documentElement.scrollHeight), was = page.viewportSize()!
      await page.setViewportSize({ width, height: Math.min(3000, h) }); await page.waitForTimeout(400)
      await page.screenshot({ path: `${OUT}/${name}.${tag}.${width}.tall.png`, animations: 'disabled' }); await page.setViewportSize(was)
    }
    test.beforeEach(async ({ context }) => {
      await context.addInitScript(pinClock, CLOCK_OFFSET_MS)
      api = new MockApi(); await api.attach(context)
      api.user = { ...MockApi.completeUser(), name: 'Anitha' }
      Object.assign(SERVICES[0], { pricePaise: 25000 }); Object.assign(SERVICES[1], { pricePaise: 15000, durationMinutes: 20 }); Object.assign(SERVICES[2], { pricePaise: 120000, durationMinutes: 90 })
      const s = api.savedSession()
      await context.addInitScript(([x]) => {
        localStorage.setItem('language', 'en'); if (!localStorage.getItem('adp.session')) localStorage.setItem('adp.session', x); localStorage.setItem('adp.pushPromptDismissed', String(Date.now()))
        for (const k of ['hint.salon', 'hint.services', 'hint.bookings', 'tips.OWNER']) localStorage.setItem(`adp.guide.${k}.u1`, '1')
        localStorage.setItem('adp.guide.skips.u1.shop1', JSON.stringify(['allBarbers', 'notifications', 'team', 'share', 'offer'])); localStorage.setItem('adp.guide.ready.shop1.u1', '1'); localStorage.setItem('clozest.servicePictures2.noted', '1')
      }, [s] as const)
    })
    /** The salon's photo in the cards: our drawn salon (the fake backend's is a red square). */
    const drawnSalon = async (page: Page) => {
      const p = await page.context().newPage(); await p.setViewportSize({ width: 800, height: 560 })
      await p.setContent(`<body style="margin:0"><img src="${front}" style="display:block;width:800px">`); await p.waitForTimeout(200)
      const body = await p.screenshot(); await p.close()
      api.cards.photos = [{ fileId: 'f-shop', url: `data:image/png;base64,${body.toString('base64')}`, front: true }]
    }
    const live = (over = {}) => { api.approvedSalon('OWNER', { ...SHOP, ...over }); api.onPlan('PRO'); api.hours = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, open: '09:00', close: '21:00' })); for (const x of api.staff) Object.assign(x, { hours: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, start: '09:00', end: '21:00' })), serviceIds: ['v1', 'v2', 'v3'] }) }
    test('start, before you start', async ({ page }) => {
      await page.goto('/start'); await shot(page, 'p1-start')
      await page.getByRole('button', { name: 'Register my salon' }).click(); await shot(page, 'p1-ready', true)
    })
    test('registering', async ({ page }) => {
      api.shop = MockApi.shopOf({ ...SHOP, status: 'DRAFT' }); api.hours = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, open: '09:00', close: '21:00' }))
      await page.goto('/register'); await shot(page, 'p3-details', true)
      await page.goto('/register/salon'); await shot(page, 'p2-kind', true)
      await page.goto('/register/salon?part=level'); await shot(page, 'p2-level', true)
      await page.goto('/register/review'); await shot(page, 'p4-review', true)
    })
    test('waiting', async ({ page }) => { live({ status: 'PENDING_VISIT', updatedAt: new Date(Date.now() - 3_000_000).toISOString() }); await page.goto('/'); await shot(page, 'p5-waiting', true) })
    test('salon tab, prices, cards, share', async ({ page }) => {
      live(); await drawnSalon(page); await page.goto('/setup'); await page.getByText('Share your salon').first().waitFor(); await shot(page, 'p6-salon-tab')
      await page.goto('/setup/services'); await shot(page, 'p9-prices')
      await page.goto('/salon/cards'); await shot(page, 'p10-cards', true)
      await page.evaluate(() => {
        for (const x of document.querySelectorAll('section[aria-label]')) if (x.textContent?.includes('To new people nearby')) x.remove()
        for (const x of document.querySelectorAll('main > *')) if (/ad stops|the ad|your ad/i.test(x.textContent ?? '') && x.textContent!.length < 200) x.remove()
        const n = document.createElement('div'); n.setAttribute('role', 'status'); n.className = 'flex items-start gap-2 rounded-xl border border-line bg-raised py-2 pr-1 pl-4 text-[0.9375rem]'
        n.innerHTML = '<p class="min-w-0 flex-1 py-1.5 leading-snug">We removed ads and outside links for every salon. Your cards still go out.</p><button class="min-h-11 shrink-0 px-3 font-semibold text-link underline">Got it</button>'
        document.querySelector('main')!.prepend(n)
      })
      await shot(page, 'p10-01-cards', true, 'en')
      await page.goto('/salon/share'); await page.waitForTimeout(900); await shot(page, 'p11-share', true)
    })
    test('today, give to someone else', async ({ page }) => {
      live(); const at = (t: string) => istInstant(todayIst(), t)
      Object.assign(api.staff[0], { name: 'Lakshmi' }); Object.assign(api.staff[1], { name: 'Ravi' })
      api.addBooking({ startsAt: at('10:30'), serviceIds: ['v3'], staffId: 'st1', status: 'IN_SERVICE', startedAt: at('10:30'), customerName: 'Deepa' })
      api.addBooking({ startsAt: at('11:05'), serviceIds: ['v1', 'v2'], staffId: 'st2', customerName: 'Kiran' })
      api.addBooking({ startsAt: at('12:15'), serviceIds: ['v2'], staffId: 'st1', customerName: 'Meena', requestedStaffId: 'st1', requestedStaffName: 'Lakshmi' })
      await page.goto('/salon/day'); await page.getByText('Meena').first().waitFor(); await shot(page, 'p8-today')
      await page.getByRole('button', { name: /Meena/ }).click(); await shot(page, 'p8-booking'); await page.getByRole('button', { name: 'Give to someone else' }).click(); await shot(page, 'p8-give')
    })
    test('help, plans, ratings, contact', async ({ page }) => {
      live(); api.ratings = [{ bookingId: 'b1', bookingNo: 'K7M2QX', customerName: 'Mahesh', services: ['Haircut'], stars: 2, tags: [], comment: 'I waited 40 minutes and paid more than the app said.', ratedAt: new Date(Date.now() - 2 * 864e5).toISOString(), visitAt: new Date(Date.now() - 2 * 864e5).toISOString() }]; api.ratingSummary = { count: 120, average: 4.6, tags: [] }
      await page.goto('/help'); await shot(page, 'p13-help'); await page.goto('/salon/ratings'); await shot(page, 'p13-ratings'); await page.goto('/subscription/plan'); await shot(page, 'p13-plans', true); await page.goto('/contact'); await shot(page, 'p13-contact', true)
    })
    test('code', async ({ page }) => {
      await page.addInitScript(() => localStorage.removeItem('adp.session')); await page.goto('/signin'); await page.getByLabel('Mobile number').fill('9848012345'); await page.getByRole('button', { name: 'Send code' }).click(); await page.waitForTimeout(500); await shot(page, 'p13-code')
    })
    test('agree again', async ({ page }) => { live(); (api.user as any).consentNeeded = true; api.agreed.set('u1', '2026-11-01'); await page.goto('/'); await shot(page, 'p13-agree', true) })
  })
}
