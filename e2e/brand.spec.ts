import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, signedIn, test } from './helpers'

/**
 * The new Clozest brand on a 360px phone, in English, Hindi and Telugu: the top bar on every tab screen (the logo,
 * PARTNER, the language, Help, the bell, the initial), the underlined active tab, the orange main button, and the
 * support number in every call and WhatsApp link.
 */

/** A text of the app in a language, from its own files (so a wording change doesn't break the test). */
function text(lang: string, key: string): string {
  const [area, name] = key.split('.')
  return (JSON.parse(readFileSync(join(process.cwd(), 'src/i18n', lang, `${area}.json`), 'utf8')) as Record<string, string>)[name]
}

const SHORT = { en: 'EN', hi: 'हि', te: 'తె' } as const
const NAMES = { en: 'English', hi: 'हिन्दी', te: 'తెలుగు' } as const

for (const lang of ['en', 'hi', 'te'] as const) {
  test(`${lang}: the top bar on every tab screen fits a 360px phone, the active tab is underlined`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    // A long name in the language's own script: only its first letter is drawn
    api.user = { ...api.user, name: lang === 'te' ? 'వెంకటసత్యనారాయణమూర్తి గారు' : lang === 'hi' ? 'सत्यनारायण शर्मा' : 'Ravi Kumar' }
    await context.addInitScript((l) => localStorage.setItem('language', l), lang)
    for (const [path, tab] of [
      ['/salon/day', 'app.tabToday'],
      ['/salon/bookings', 'app.tabBookings'],
      ['/setup', 'app.tabSalon'],
      ['/more', 'app.tabMore'],
    ] as const) {
      await page.goto(path)
      const top = page.getByRole('banner')
      await expect(top.locator('img[src="/brand/logo-on-dark.svg"]')).toBeVisible()
      await expect(top.getByText(text(lang, 'auth.brandPartner'), { exact: true })).toBeVisible()
      await expect(top.getByRole('button', { name: text(lang, 'language.button').replace('{name}', NAMES[lang]) })).toHaveText(SHORT[lang])
      await expect(top.getByRole('link', { name: text(lang, 'help.button') })).toBeVisible()
      await expect(top.getByRole('link', { name: text(lang, 'notifications.bell') })).toBeVisible()
      await expect(top.locator('a[href="/more"][aria-hidden="true"]')).toHaveText(api.user.name!.charAt(0))
      for (const b of await top.locator('a, button').all()) {
        const box = (await b.boundingBox())!
        expect(box.x + box.width).toBeLessThanOrEqual(360)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
      const active = page.getByRole('navigation').getByRole('link', { name: text(lang, tab), exact: true })
      await expect(active).toHaveClass(/font-semibold/)
      await expect(active.locator('.bg-link')).toBeVisible()
    }
    // The logo goes to the first tab
    await page.getByRole('banner').getByRole('link', { name: /Clozest/ }).click()
    await expect(page).toHaveURL(/\/salon\/day$/)
  })

  test(`${lang}: the support number in every call and WhatsApp link, and on Contact`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    await context.addInitScript((l) => localStorage.setItem('language', l), lang)
    await page.goto('/help?from=%2Fsalon%2Fday')
    await expect(page.getByRole('link', { name: text(lang, 'help.callUs') }).first()).toHaveAttribute('href', 'tel:+916301647629')
    await expect(page.getByRole('link', { name: text(lang, 'help.whatsappUs') }).first()).toHaveAttribute('href', /^https:\/\/wa\.me\/916301647629(\?text=|$)/)
    await page.goto('/contact')
    // The phone line and the grievance officer's line
    const calls = page.getByRole('link', { name: '+91 63016 47629' })
    await expect(calls).toHaveCount(2)
    for (const a of await calls.all()) await expect(a).toHaveAttribute('href', 'tel:+916301647629')
    expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/93812|9381251613/)
  })
}

test('the main button is orange with navy text, flat', async ({ page, context, api }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  await context.addInitScript(() => localStorage.setItem('language', 'en'))
  await page.goto('/salon/offers')
  const add = page.getByRole('link', { name: text('en', 'offers.newOffer') })
  await expect(add).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expect(add).toHaveCSS('color', 'rgb(10, 31, 68)')
  await expect(add).toHaveCSS('background-image', 'none')
})

const SIGN_IN = async (page: import('@playwright/test').Page, context: import('@playwright/test').BrowserContext, api: import('./mockApi').MockApi) => { void page; await signedIn(context, api); api.approvedSalon('OWNER') }
const TAB = '/salon/bookings'
const HELP_KEY = 'help.button'

// ——— Every language, both phone widths: the short language name, the bar's and the logo's height, nothing off the side
const ALL = { en: ['EN', 'English'], hi: ['हि', 'हिन्दी'], te: ['తె', 'తెలుగు'], mr: ['म', 'मराठी'], ta: ['த', 'தமிழ்'], kn: ['ಕ', 'ಕನ್ನಡ'] } as const

for (const [width, height, bar, logo] of [[360, 780, 56, 28], [390, 844, 60, 32]] as const)
  for (const [l, [short, name]] of Object.entries(ALL)) {
    test(`${l} at ${width} px: the top bar is ${bar} px with a ${logo} px logo, the language says ${short}, Help ${width >= 390 ? 'shows its word' : 'is a "?"'}`, async ({ page, context, api }) => {
      await page.setViewportSize({ width, height })
      await SIGN_IN(page, context, api)
      await context.addInitScript((x) => localStorage.setItem('language', x), l)
      await page.goto(TAB)
      const top = page.getByRole('banner')
      await expect(top.locator('img[src="/brand/logo-on-dark.svg"]')).toBeVisible()
      expect((await top.boundingBox())!.height).toBe(bar)
      expect((await top.locator('img').boundingBox())!.height).toBe(logo)
      await expect(top.getByRole('button', { name: text(l, 'language.button').replace('{name}', name) })).toHaveText(short)
      const help = top.getByRole('link', { name: text(l, HELP_KEY) })
      // The word is drawn from 390 px (a "?" alone below), and is always read out
      const word = help.getByText(text(l, HELP_KEY), { exact: true })
      if (width >= 390) await expect(word).toBeInViewport()
      else expect((await word.boundingBox())!.width).toBeLessThanOrEqual(1)
      for (const b of await top.locator('a, button').all()) {
        const box = (await b.boundingBox())!
        expect(box.x + box.width, await b.getAttribute('href') ?? '').toBeLessThanOrEqual(width)
        expect(box.height).toBeGreaterThanOrEqual(44)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    })
  }

// ——— The offline page: in every language, with the logo (cached by the service worker), the number, a wide Try again
for (const l of Object.keys(ALL)) {
  test(`the offline page in ${l}: the logo, the language, Try again full width up to 320 px, the new number`, async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await context.addInitScript((x) => localStorage.setItem('language', x), l)
    await page.goto('/offline.html')
    await expect(page.locator('html')).toHaveAttribute('lang', l)
    await expect(page.locator('img[src="/brand/logo-on-dark.svg"]')).toBeVisible()
    const retry = (await page.locator('#offline-retry').boundingBox())!
    expect(retry.height).toBeGreaterThanOrEqual(48)
    expect(retry.width).toBe(320)
    await expect(page.locator('#offline-call')).toHaveAttribute('href', 'tel:+916301647629')
    expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/93812|9381251613/)
    if (l !== 'en') await expect(page.locator('#offline-retry')).not.toHaveText('Try again')
  })
}

// ——— + Walk-in keeps its name on one line at 360 px, in every language (what it is for goes under it)
for (const l of Object.keys(ALL)) {
  test(`${l} at 360 px: + Walk-in on one line, Add break beside or under it`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    await context.addInitScript((x) => localStorage.setItem('language', x), l)
    await page.goto('/salon/day')
    const walkIn = page.getByRole('button', { name: `${text(l, 'day.addWalkIn')}, ${text(l, 'day.addWalkInSub')}` })
    const name = walkIn.getByText(text(l, 'day.addWalkIn'), { exact: true })
    const line = await name.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight))
    expect((await name.boundingBox())!.height).toBeLessThanOrEqual(line + 1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  })
}
