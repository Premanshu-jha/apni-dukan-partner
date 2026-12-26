import { CLOCK_OFFSET_MS, pinClock } from './clock'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { test, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { MockApi, SERVICES, TIMES, addDays, istInstant, todayIst } from './mockApi'
import { LANGS, NAMES, SALON, sampleServices, type Lang } from './playSample'

/** The customer app's real screens for the store pictures. RAW: the folder they go to. */
const RAW = process.env.RAW!
sampleServices(SERVICES)
// A real day offers more start times than the tests' six
TIMES.splice(0, TIMES.length, '10:00', '11:30', '12:00', '13:00', '14:30', '15:45', '17:15', '18:00', '18:30')

async function customer(context: BrowserContext, lang: Lang): Promise<MockApi> {
  await context.addInitScript(pinClock, CLOCK_OFFSET_MS)
  const api = new MockApi()
  await api.attach(context)
  api.user = { ...MockApi.completeUser(), name: NAMES[lang].kiran, email: 'kiran@example.com', language: lang }
  api.salonName = SALON.name
  api.salonLevel = null
  const session = api.savedSession()
  await context.addInitScript(([s, l]) => {
    localStorage.setItem('language', l)
    if (!localStorage.getItem('ad.session')) localStorage.setItem('ad.session', s)
    localStorage.setItem('ad.pushPromptDismissed', String(Date.now()))
    for (const k of ['hint.salon', 'hint.pickTime', 'hint.booking', 'howItWorks', 'visitTip', 'saveHome']) localStorage.setItem(`ad.guide.u1.${k}`, '1')
    localStorage.setItem('ad.location', JSON.stringify({ lat: 17.503, lng: 78.541, accuracy: 20, at: Date.now() }))
  }, [session, lang] as const)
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

// The Home picture waits: its list is being changed (whole city, no ads)..
for (const lang of LANGS) {
  test(`${lang} services, time`, async ({ page, context }) => {
    const api = await customer(context, lang)
    const today = todayIst()
    api.dayLevels = { [today]: 'FILLING', [addDays(today, 1)]: 'MANY', [addDays(today, 2)]: 'MANY', [addDays(today, 3)]: 'FILLING', [addDays(today, 4)]: 'FULL' }
    await page.goto('/salons/s1')
    await page.waitForTimeout(600)
    const tick = page.locator('main input[type=checkbox]')
    const rows = page.locator('main label').filter({ has: page.locator('input[type=checkbox]') })
    await tick.nth(0).check()
    await tick.nth(1).check()
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await under(page, rows.nth(0), 96)
    await shot(page, lang, 'services', [page.getByRole('heading', { name: text(lang, 'salon', 'services') }).first(), rows.nth(0), rows.nth(1), rows.nth(2)], { pad: 9 })
    await page.locator('button').last().click()
    await page.waitForTimeout(800)
    await page.locator('main button').filter({ has: page.locator('span') }).nth(1).click()
    await page.waitForTimeout(500)
    const five = page.getByRole('button', { name: /5:15 PM/ }).first()
    await five.click()
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await shot(page, lang, 'time', [page.getByText(text(lang, 'salon', 'evening'), { exact: true }).first(), five, page.getByRole('button', { name: /6:30 PM/ }).first()], { pad: 10 })
  })
  test(`${lang} code`, async ({ page, context }) => {
    const api = await customer(context, lang)
    api.bookings.push({ ...api.makeBooking('b1', ['v1', 'v2'], istInstant(addDays(todayIst(), 1), '17:15')), code: '4821' })
    await page.setViewportSize({ width: 360, height: 690 })
    await page.goto('/bookings/b1')
    await page.waitForTimeout(600)
    const digits = page.getByText(/^4\s*8\s*2\s*1$/).last()
    const card = digits.locator('xpath=ancestor::*[contains(@class,"border")][1]')
    await under(page, card, 14)
    await shot(page, lang, 'code', [card], { height: 690 })
  })
  test(`${lang} language`, async ({ page, context }) => {
    await customer(context, lang)
    await page.goto('/language')
    const own = { en: 'English', hi: 'हिन्दी', te: 'తెలుగు' }[lang]
    await shot(page, lang, 'language', [page.getByRole('button').filter({ hasText: own }).first()])
  })
}
