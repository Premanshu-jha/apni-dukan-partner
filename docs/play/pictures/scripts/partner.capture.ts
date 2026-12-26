import { CLOCK_OFFSET_MS, pinClock } from './clock'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { test, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { MockApi, SERVICES, addDays, istInstant, todayIst } from './mockApi'
import { LANGS, NAMES, SALON, sampleServices, type Lang } from './playSample'

/** The partner app's real screens for the store pictures. RAW: the folder they go to. */
const RAW = process.env.RAW!
sampleServices(SERVICES)

const week = (days: number[], start: string, end: string) => days.map((weekday) => ({ weekday, start, end }))

async function salon(context: BrowserContext, lang: Lang): Promise<MockApi> {
  const n = NAMES[lang]
  await context.addInitScript(pinClock, CLOCK_OFFSET_MS)
  const api = new MockApi()
  await api.attach(context)
  api.user = { ...MockApi.completeUser(), name: n.owner, email: 'owner@example.com', language: lang }
  const session = api.savedSession()
  await context.addInitScript(([s, l]) => {
    localStorage.setItem('language', l)
    if (!localStorage.getItem('adp.session')) localStorage.setItem('adp.session', s)
    localStorage.setItem('adp.pushPromptDismissed', String(Date.now()))
    // Booking alerts are on, as on an owner's phone
    PushManager.prototype.getSubscription = async () => ({ endpoint: 'https://push.invalid/1', toJSON: () => ({ endpoint: 'https://push.invalid/1', keys: { p256dh: 'x', auth: 'x' } }) }) as unknown as PushSubscription
    // The first-time tips, already read (as on a phone used for a week)
    for (const k of ['hint.walkIn', 'hint.offers', 'tips.OWNER']) localStorage.setItem(`adp.guide.${k}.u1`, '1')
    // Nothing left on its "Get your salon ready" list
    localStorage.setItem('adp.guide.skips.u1.shop1', JSON.stringify(['allBarbers', 'notifications', 'team', 'share', 'offer']))
    localStorage.setItem('adp.guide.ready.shop1.u1', '1')
  }, [session, lang] as const)
  api.approvedSalon('OWNER', { ...SALON, ownerName: n.owner, latitude: 17.503, longitude: 78.541 })
  api.onPlan('PRO')
  api.hours = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, open: '09:00', close: '21:00' }))
  Object.assign(api.staff[0], { name: n.ravi, hours: week([1, 3, 4, 5, 6, 7], '09:00', '21:00') })
  Object.assign(api.staff[1], { name: n.imran, hours: week([1, 2, 3, 4, 5, 6], '09:00', '19:00') })
  return api
}

/**
 * The screen as the phone shows it, and its key part (`lift`), which the picture shows larger: photographed on its own
 * from the same screen (so it is whole even where it runs past the phone's edge), with its place in css pixels.
 * `cover`: what the larger part should hide whole, not half.
 */
async function shot(page: Page, lang: Lang, name: string, lift: Locator[], { pad = 0, height = 640, cover }: { pad?: number; height?: number; cover?: Locator } = {}) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  const area = async () => {
    const boxes = (await Promise.all(lift.map((l) => l.boundingBox()))).map((b) => b!)
    const x = Math.min(...boxes.map((b) => b.x)) - pad
    const y = Math.min(...boxes.map((b) => b.y)) - pad
    return { x, y, width: Math.max(...boxes.map((b) => b.x + b.width)) + pad - x, height: Math.max(...boxes.map((b) => b.y + b.height)) + pad - y }
  }
  mkdirSync(`${RAW}/${lang}`, { recursive: true })
  const place = await area()
  // A card on its own keeps its own corners
  const radius = pad ? 16 : await lift[0].evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius) || 12)
  writeFileSync(`${RAW}/${lang}/${name}.json`, JSON.stringify({ height, lift: { ...place, radius }, coverFrom: cover ? (await cover.boundingBox())!.y : null }))
  // Its place on the phone is left empty, as it is lifted out (else it would show twice)
  const all = await Promise.all(lift.map((l) => l.elementHandle()))
  for (const e of all) await e!.evaluate((x) => { (x as HTMLElement).style.visibility = 'hidden' })
  await page.screenshot({ path: `${RAW}/${lang}/${name}.png`, animations: 'disabled' })
  for (const e of all) await e!.evaluate((x) => { (x as HTMLElement).style.visibility = '' })
  await page.setViewportSize({ width: 360, height: 1800 })
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${RAW}/${lang}/${name}.lift.png`, clip: await area(), animations: 'disabled' })
  await page.setViewportSize({ width: 360, height: 640 })
}
/** The app's own words (src/i18n) */
const text = (lang: Lang, file: string, key: string) => (JSON.parse(readFileSync(`src/i18n/${lang}/${file}.json`, 'utf8')) as Record<string, string>)[key]
/** Scrolls so that `el` starts `gap` px under the app's bar */
async function under(page: Page, el: Locator, gap = 10) {
  await el.evaluate((e, g) => {
    const bar = document.querySelector('header')?.getBoundingClientRect().height ?? 0
    scrollBy(0, e.getBoundingClientRect().top - bar - g)
    // Screens that scroll inside a box
    for (let p = e.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 4) { p.scrollTop += e.getBoundingClientRect().top - bar - g; break }
  }, gap)
}

for (const lang of LANGS) {
  const n = NAMES[lang]
  test(`${lang} today`, async ({ page, context }) => {
    const api = await salon(context, lang)
    const today = todayIst()
    const at = (t: string) => istInstant(today, t)
    api.addBooking({ startsAt: at('10:00'), serviceIds: ['v1'], staffId: 'st1', status: 'COMPLETED', startedAt: at('10:00'), customerName: n.anil })
    api.addBooking({ startsAt: at('10:45'), serviceIds: ['v1', 'v2'], staffId: 'st1', status: 'IN_SERVICE', startedAt: at('10:45'), customerName: n.suresh })
    api.addBooking({ startsAt: at('10:50'), serviceIds: ['v1'], staffId: 'st2', kind: 'WALK_IN', status: 'IN_SERVICE', startedAt: at('10:50'), customerName: null, guestName: n.farid, customerPhone: null, bookingNo: null })
    api.addBooking({ startsAt: at('11:45'), serviceIds: ['v3'], staffId: 'st1', customerName: n.kiran })
    api.addBooking({ startsAt: at('12:30'), serviceIds: ['v2'], staffId: 'st2', customerName: n.mahesh })
    await page.goto('/salon/day')
    await page.waitForTimeout(600)
    const rows = page.getByRole('main').getByRole('listitem')
    await under(page, page.locator('main a[href="/salon/walk-in"], main button').filter({ hasText: '+' }).first(), 12)
    await shot(page, lang, 'today', [rows.filter({ hasText: n.suresh }), rows.filter({ hasText: n.farid })], { pad: 7 })
  })
  test(`${lang} walk-in`, async ({ page, context }) => {
    await salon(context, lang)
    await page.goto('/salon/walk-in')
    const tick = page.locator('main input[type=checkbox]')
    await tick.nth(0).check()
    await tick.nth(1).check()
    await page.getByRole('button').filter({ hasText: n.ravi }).first().click()
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    const rows = page.locator('main label').filter({ has: page.locator('input[type=checkbox]') })
    const asks = page.locator('main').getByText(text(lang, 'day', 'walkInWhat')).first()
    await under(page, asks, 54)
    await shot(page, lang, 'walk-in', [asks, rows.nth(0), rows.nth(1), rows.nth(2)], { pad: 9 })
  })
  test(`${lang} offer`, async ({ page, context }) => {
    const api = await salon(context, lang)
    api.offerCustomers = 24
    await page.goto('/salon/offers/new')
    await page.getByRole('button', { name: /^20/ }).first().click()
    await page.getByRole('switch').first().click()
    await page.locator('main input[type=checkbox]').nth(0).check()
    await page.locator('main input[type=checkbox]').nth(1).check()
    const dates = page.locator('main input[type=date]')
    await dates.nth(0).fill(addDays(todayIst(), 1))
    await dates.nth(1).fill(addDays(todayIst(), 2))
    await page.getByRole('switch').nth(1).click()
    await page.locator('main input[type=time]').nth(0).fill('13:00')
    await page.locator('main input[type=time]').nth(1).fill('16:00')
    await page.locator('main button').last().click()
    await page.waitForTimeout(700)
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await shot(page, lang, 'offer', [page.locator('main [role=status]')], { pad: 12 })
  })
  test(`${lang} share`, async ({ page, context }) => {
    await salon(context, lang)
    await page.goto('/salon/share')
    await page.waitForTimeout(1500)
    const poster = page.locator('main [role=img], main img').last().locator('xpath=..')
    await under(page, page.getByRole('link').filter({ hasText: 'WhatsApp' }), 14)
    await shot(page, lang, 'share', [poster])
  })
  test(`${lang} busy hours`, async ({ page, context }) => {
    await salon(context, lang)
    await page.goto('/salon/dashboard')
    await page.waitForTimeout(800)
    const map = page.locator('main svg[viewBox="0 0 300 200"]')
    const card = page.locator('main section').filter({ has: page.locator('svg[viewBox="0 0 300 200"]') }).last()
    await under(page, card, 10)
    await shot(page, lang, 'busy-hours', [map, map.locator('xpath=../following-sibling::div[1]'), map.locator('xpath=../following-sibling::ul[1]')], { pad: 10, cover: card.getByRole('button').first() })
  })
  test(`${lang} staff week`, async ({ page, context }) => {
    const api = await salon(context, lang)
    const thursday = addDays(todayIst(), 1)
    api.appointments.push({ id: 'x1', kind: 'BLOCK', blockType: 'LEAVE', staffId: 'st2', status: 'BLOCKED', startsAt: istInstant(thursday, '00:00'), endsAt: istInstant(addDays(thursday, 1), '00:00'), services: [], startedAt: null, startedWithCode: null, bookingNo: null, customerName: null, guestName: null, cancelReason: null, closureId: null, createdBy: 'u1' })
    await page.goto('/salon/week')
    await page.waitForTimeout(500)
    await shot(page, lang, 'staff-week', [page.locator(`main a[href$="date=${todayIst()}"]`)])
  })
}
