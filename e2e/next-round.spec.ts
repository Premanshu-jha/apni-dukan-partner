import { readFileSync } from 'node:fs'
import type { BrowserContext, Page } from '@playwright/test'
import type { MockApi } from './mockApi'
import { atSalon, expect, languageKept, signedIn, test } from './helpers'

/** The round after 27 December 2026: what is typed outlives the agree question, honest words about money, the pause beside the break. */
const LANGS = ['en', 'hi', 'te', 'ta', 'kn', 'mr'] as const
const text = (lang: string, key: string, fill: Record<string, string> = {}) => {
  const [area, name] = key.split('.')
  const raw = (JSON.parse(readFileSync(`src/i18n/${lang}/${area}.json`, 'utf8')) as Record<string, string>)[name]
  return Object.entries(fill).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), raw)
}
const posts = (api: MockApi, path: string) => api.calls.filter((c) => c.method === 'POST' && c.path === `/api/v1${path}`)

/** The policy changes now: the next thing the app asks the server is refused until it is agreed to. */
function policyChanges(api: MockApi) {
  api.agreed.set(api.user.id, api.policyVersion)
  api.policyVersion = '2030-01-05'
}
const asked = (page: Page) => expect(page.getByRole('heading', { name: 'Our privacy policy changed' })).toBeVisible()
async function agree(page: Page) {
  await page.getByRole('checkbox', { name: /I am 18 or older/ }).check()
  await page.getByRole('button', { name: 'Agree and continue' }).click()
  await expect(page.getByRole('heading', { name: 'Our privacy policy changed' })).toHaveCount(0)
}

test.describe('the privacy policy asked in the middle of typing', () => {
  test('a new service: read the policy, come back, agree; the sheet is open with every word, and one more tap saves it once', async ({ page, context, api }) => {
    await atSalon(page, context, api)
    await page.goto('/setup/services')
    await page.getByRole('button', { name: 'Add a service' }).click()
    await page.getByLabel('Name', { exact: true }).fill('Head massage')
    await page.getByLabel('Minutes').fill('25')
    await page.getByLabel('Price (₹)').fill('180')
    policyChanges(api)
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
    await asked(page)
    // Nothing of the screen behind can be reached, by hand or by a screen reader
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByLabel('Name', { exact: true })).toBeHidden()
    await page.keyboard.press('Escape')
    await page.getByRole('link', { name: 'Privacy policy' }).first().click()
    await expect(page).toHaveURL(/\/privacy$/)
    await page.goBack()
    await asked(page)
    await agree(page)
    await expect(page).toHaveURL(/\/setup\/services$/)
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByLabel('Name', { exact: true })).toHaveValue('Head massage')
    await expect(sheet.getByLabel('Minutes')).toHaveValue('25')
    await expect(sheet.getByLabel('Price (₹)')).toHaveValue('180')
    await expect(sheet.getByText("That didn't go through yet. Please tap once more.")).toBeVisible()
    await sheet.getByRole('button', { name: 'Save' }).click()
    await expect.poll(() => api.services.filter((s) => s.name === 'Head massage').length).toBe(1)
  })

  test('a walk-in: what is ticked, who does it, the name and the number are there; added once', async ({ page, context, api }) => {
    await atSalon(page, context, api)
    await page.getByRole('button', { name: '+ Walk-in' }).click()
    await page.getByLabel(/Haircut/).check()
    await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
    await page.getByLabel("Customer's name (optional)").fill('Sunil')
    await page.getByLabel("Customer's mobile number (optional)").fill('98480 55555')
    await expect(page.getByRole('button', { name: 'Start now with Ravi' })).toBeEnabled()
    policyChanges(api)
    await page.getByRole('button', { name: 'Start now with Ravi' }).click()
    await asked(page)
    await agree(page)
    await expect(page).toHaveURL(/\/salon\/walk-in$/)
    await expect(page.getByLabel(/Haircut/)).toBeChecked()
    await expect(page.getByLabel("Customer's name (optional)")).toHaveValue('Sunil')
    await expect(page.getByLabel("Customer's mobile number (optional)")).toHaveValue('98480 55555')
    await page.getByRole('button', { name: 'Start now with Ravi' }).click()
    await expect(page).toHaveURL(/\/salon\/day$/)
    expect(api.appointments.filter((a) => a.kind === 'WALK_IN' && a.guestName === 'Sunil')).toHaveLength(1)
  })

  // Every other form by the same way: one kept nowhere else (a break), one on a screen of several forms (a name)
  test('a break and somebody\'s name: each is there after the yes', async ({ page, context, api }) => {
    await atSalon(page, context, api)
    await page.goto('/salon/time-off?staff=st1&date=2026-12-24')
    await page.getByLabel('From').fill('15:00')
    await page.getByLabel('To', { exact: true }).fill('15:45')
    policyChanges(api)
    await page.getByRole('button', { name: 'Save break' }).click()
    await asked(page)
    await agree(page)
    await expect(page).toHaveURL(/time-off\?staff=st1&date=2026-12-24$/)
    await expect(page.getByLabel('From')).toHaveValue('15:00')
    await expect(page.getByLabel('To', { exact: true })).toHaveValue('15:45')

    await page.goto('/setup/staff/st1')
    await page.getByLabel('Name', { exact: true }).fill('Ravi Teja')
    api.policyVersion = '2030-02-05'
    await page.getByRole('button', { name: 'Save name' }).click()
    await asked(page)
    await agree(page)
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Ravi Teja')
  })

  test('Back on the agree screen asks again; "Not now" leaves nothing for the next person', async ({ page, context, api }) => {
    await languageKept(context)
    await atSalon(page, context, api)
    await page.getByRole('button', { name: '+ Walk-in' }).click()
    await page.getByLabel(/Haircut/).check()
    await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
    await page.getByLabel("Customer's name (optional)").fill('Sunil')
    policyChanges(api)
    await page.getByRole('button', { name: 'Start now with Ravi' }).click()
    await asked(page)
    await page.goBack()
    await asked(page)
    await page.getByRole('button', { name: 'Not now: sign out' }).click()
    await expect(page).toHaveURL(/\/signin$/)
    await expect(page.locator('[data-held]')).toHaveCount(0)
    expect(await page.content()).not.toContain('Sunil')
  })

  test('the place on the page is the same after the yes', async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await atSalon(page, context, api)
    await page.goto('/setup/staff/st1')
    await page.getByRole('button', { name: 'Remove from staff' }).click()
    await page.getByRole('button', { name: 'Remove Ravi' }).scrollIntoViewIfNeeded()
    const before = await page.evaluate(() => window.scrollY)
    expect(before).toBeGreaterThan(300)
    policyChanges(api)
    await page.getByRole('button', { name: 'Remove Ravi' }).click()
    await asked(page)
    await expect(page.getByRole('heading', { name: 'Our privacy policy changed' })).toBeInViewport()
    await agree(page)
    await expect(page.getByRole('button', { name: 'Remove Ravi' })).toBeInViewport()
    expect(api.staff.some((s) => s.id === 'st1')).toBe(true)
  })
})

test('"Number to call" right after the yes: never what was so before it, not for a moment; on that very screen too', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.page.number = { same: true, number: null, landline: false, next: null, nextLandline: false, refused: false }
  api.page.who = 'EVERYBODY'
  api.page.agreed = false   // chosen, and the policy that says customers see it not agreed to yet
  const old = page.getByText(/^Customers can't find you in the list or book you online/)
  const title = page.getByRole('heading', { name: 'Number to call' })
  await page.goto('/setup')
  await page.getByRole('link', { name: /Number to call/ }).click()
  await expect(old).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(/\/setup$/)
  policyChanges(api)
  await page.getByRole('link', { name: /^Services/ }).click()
  await asked(page)
  // A slow phone: whatever is said before the answer is what this phone kept
  await page.route('**/api/v1/salon/public-number', async (r) => { await new Promise((f) => setTimeout(f, 1200)); await r.fallback() })
  await agree(page)
  await page.goBack()
  await page.getByRole('link', { name: /Number to call/ }).click()
  await expect(title).toBeVisible()
  expect(await old.count()).toBe(0)
  await expect(page.getByRole('radio', { name: /The one you sign in with/ })).toBeVisible()
  expect(await old.count()).toBe(0)

  // Asked on that screen itself
  api.page.agreed = false
  await page.reload()
  await expect(old).toBeVisible()
  api.policyVersion = '2030-02-05'
  await page.getByText('Another number', { exact: true }).click()
  await page.getByLabel('The number customers can call').fill('98480 77777')
  await page.getByRole('button', { name: 'Send a code to this number' }).click()
  await asked(page)
  await agree(page)
  await expect(page).toHaveURL(/\/setup\/number$/)
  expect(await old.count()).toBe(0)
  await expect(page.getByLabel('The number customers can call')).toHaveValue('98480 77777')
})

test.describe('Subscription in the free trial', () => {
  for (const lang of LANGS)
    test(`${lang}, 360 px, 130% text: free until when, then from the lowest price, he chooses; three plans alike, none chosen; nobody can book yet is said`, async ({ page, context, api }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await context.addInitScript((l) => localStorage.setItem('language', l), lang)
      await signedIn(context, api)
      api.approvedSalon('OWNER')
      await page.goto('/subscription')
      const day = '12 Jan 2027'   // 20 days from the test's Wednesday
      const top = page.locator('main > div > div').filter({ hasText: text(lang, 'plans.freeUntil', { day }) }).first()
      await expect(top).toContainText(text(lang, 'plans.thenFrom', { price: '499' }))
      await expect(top).not.toContainText('1,999')
      await expect(page.getByRole('radio')).toHaveCount(3)
      await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
      await expect(page.getByText(text(lang, 'plans.notYetApp'))).toBeVisible()
      await page.evaluate(() => { document.documentElement.style.fontSize = '130%' })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    })
})

/** Today as an owner knows it: the tips seen. */
async function today(page: Page, context: BrowserContext, api: MockApi, lang = 'en', role: 'OWNER' | 'HELPER' | 'BARBER' = 'OWNER') {
  await languageKept(context)
  await context.addInitScript(([l, r]) => {
    localStorage.setItem('language', l)
    localStorage.setItem(`adp.guide.tips.${r}.u1`, '1')
  }, [lang, role] as const)
  await signedIn(context, api)
  api.approvedSalon(role)
  await page.goto('/salon/day')
}

test.describe('"Pause bookings"', () => {
  test('a helper without walk-ins: beside "Add break", above the bookings; until when is said for each choice before it is confirmed; one way to end it', async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await today(page, context, api, 'en', 'HELPER')
    const pause = page.getByRole('button', { name: 'Pause bookings' })
    const rest = page.getByRole('button', { name: 'Add break' })
    await expect(pause).toHaveCount(1)
    const [a, b] = [(await rest.boundingBox())!, (await pause.boundingBox())!]
    expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1)
    expect(Math.abs(a.height - b.height)).toBeLessThanOrEqual(1)
    expect(a.height).toBeGreaterThanOrEqual(56)
    await pause.click()
    const sheet = page.getByRole('dialog')
    // The day's last minute, never midnight of "tomorrow"
    await expect(sheet.getByRole('status')).toHaveText(/^No new online bookings until Wed 23 Dec, 11:59\sPM\. Then they start again by themselves\.$/)
    await sheet.getByRole('button', { name: 'For 1 hour' }).click()
    // An hour from this moment: the tests' clock runs on, so it is asked, never a fixed minute
    const inAnHour = [59, 60, 61].map((m) => new Date(Date.now() + m * 60_000).toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).replace(/\s/g, '\\s'))
    await expect(sheet.getByRole('status')).toHaveText(new RegExp(`until Wed 23 Dec, (${inAnHour.join('|')})\\.`))
    await sheet.getByRole('button', { name: 'Till end of tomorrow' }).click()
    await expect(sheet.getByRole('status')).toHaveText(/until Thu 24 Dec, 11:59\sPM/)
    expect(posts(api, '/salon/pause')).toHaveLength(0)
    await sheet.getByRole('button', { name: 'Pause', exact: true }).click()
    // What was said is what it is
    await expect(page.getByText(/^Online bookings paused until Thu 24 Dec, 11:59\sPM\.$/)).toBeVisible()
    expect(Date.parse(api.pausedUntil!)).toBe(Date.parse('2026-12-25T00:00:00+05:30'))
    await expect(pause).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Resume' })).toHaveCount(1)
    await page.getByRole('button', { name: 'Resume' }).click()
    await expect(pause).toBeVisible()
    expect(api.pausedUntil).toBeNull()
  })

  test('no internet: nothing is paused, it is said in the sheet, and the choice stands', async ({ page, context, api }) => {
    await today(page, context, api)
    await page.getByRole('button', { name: 'Pause bookings' }).click()
    await page.getByRole('button', { name: 'Till end of tomorrow' }).click()
    api.offline = true
    await page.getByRole('dialog').getByRole('button', { name: 'Pause', exact: true }).click()
    await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Till end of tomorrow' })).toHaveAttribute('aria-pressed', 'true')
    api.offline = false
    expect(api.pausedUntil).toBeNull()
  })

  test('the answer is lost on the way, but it is paused: read again, the question closes and Today says so; Resume the same', async ({ page, context, api }) => {
    await today(page, context, api)
    const pause = page.getByRole('button', { name: 'Pause bookings' })
    await pause.click()
    api.loseAnswers = 1
    api.loseAnswersOf = /salon\/pause$/
    await page.getByRole('dialog').getByRole('button', { name: 'Pause', exact: true }).click()
    await expect(page.getByText(/^Online bookings paused until Wed 23 Dec, 11:59\sPM\.$/)).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(pause).toHaveCount(0)
    api.loseAnswers = 1
    api.loseAnswersOf = /salon\/resume$/
    await page.getByRole('button', { name: 'Resume' }).click()
    await expect(pause).toBeVisible()
    await expect(page.getByText(/^Online bookings paused/)).toHaveCount(0)
    expect(api.pausedUntil).toBeNull()
    // Paused again: nothing of the lost answer is left in it
    await pause.click()
    await page.getByRole('dialog').getByRole('button', { name: 'Pause', exact: true }).click()
    await expect(page.getByText(/^Online bookings paused until/)).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  })

  test('the answer is lost and the internet stays away: said on Today too once the question is closed; back online, it says paused', async ({ page, context, api }) => {
    await today(page, context, api)
    await page.getByRole('button', { name: 'Pause bookings' }).click()
    await page.route('**/api/v1/salon/pause', (r) => (r.request().method() === 'GET' ? r.abort('failed') : r.fallback()))
    api.loseAnswers = 1
    api.loseAnswersOf = /salon\/pause$/
    const sheet = page.getByRole('dialog')
    await sheet.getByRole('button', { name: 'Pause', exact: true }).click()
    await expect(sheet.getByRole('alert')).toContainText(/offline/)
    await sheet.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText(/offline/)
    // Longer than one read's own three tries: what finds it later is the reading again
    await page.waitForTimeout(10_000)
    await expect(page.getByRole('alert')).toContainText(/offline/)
    await page.unroute('**/api/v1/salon/pause')
    await expect(page.getByText(/^Online bookings paused until/)).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('alert')).toHaveCount(0)
  })

  test('he turns to tomorrow and back while it is not known: still said, and "paused" by itself once there is internet', async ({ page, context, api }) => {
    await today(page, context, api)
    await page.getByRole('button', { name: 'Pause bookings' }).click()
    await page.route('**/api/v1/salon/pause', (r) => (r.request().method() === 'GET' ? r.abort('failed') : r.fallback()))
    api.loseAnswers = 1
    api.loseAnswersOf = /salon\/pause$/
    const sheet = page.getByRole('dialog')
    await sheet.getByRole('button', { name: 'Pause', exact: true }).click()
    await expect(sheet.getByRole('alert')).toContainText(/offline/)
    await sheet.getByRole('button', { name: 'Back', exact: true }).click()
    await page.getByRole('button', { name: 'Next day' }).click()
    await expect(page.getByRole('heading', { name: 'Tomorrow' })).toBeVisible()
    await page.waitForTimeout(5_000)
    await page.getByRole('button', { name: 'Previous day' }).click()
    await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
    await expect(page.getByRole('alert')).toContainText(/offline/)
    await page.unroute('**/api/v1/salon/pause')
    await expect(page.getByText(/^Online bookings paused until/)).toBeVisible({ timeout: 12_000 })
    await expect(page.getByRole('button', { name: 'Pause bookings' })).toHaveCount(0)
    await expect(page.getByRole('alert')).toHaveCount(0)
  })

  test('another day than today has no "Pause bookings"', async ({ page, context, api }) => {
    await today(page, context, api)
    await expect(page.getByRole('button', { name: 'Pause bookings' })).toBeVisible()
    await page.getByRole('button', { name: 'Next day' }).click()
    await expect(page.getByRole('heading', { name: 'Tomorrow' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add break' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Pause bookings' })).toHaveCount(0)
  })

  test('a barber has none', async ({ page, context, api }) => {
    await today(page, context, api, 'en', 'BARBER')
    await expect(page.getByRole('button', { name: 'Add break' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Pause bookings' })).toHaveCount(0)
  })

  for (const lang of LANGS)
    test(`${lang}, 360 px, 100% and 130%: the three buttons whole, nothing past the edge`, async ({ page, context, api }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await today(page, context, api, lang)
      const pause = page.getByRole('button', { name: text(lang, 'day.pauseShort') })
      await expect(pause).toBeVisible()
      // All three on one line: the first booking stays on a small phone's first screen (first-screen.spec)
      const walkIn = (await page.locator('[data-walk-in]').boundingBox())!
      expect(Math.abs(walkIn.y - (await pause.boundingBox())!.y)).toBeLessThanOrEqual(1)
      for (const size of ['100%', '130%']) {
        await page.evaluate((s) => { document.documentElement.style.fontSize = s }, size)
        for (const b of [pause, page.getByRole('button', { name: text(lang, 'day.addBreak'), exact: true })])
          expect(await b.evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight)).toBe(true)
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
      }
    })
})

test('"No bookings yet": the button is "Send my link"', async ({ page, context, api }) => {
  await today(page, context, api)
  await page.locator('summary').filter({ hasText: 'No bookings yet.' }).click()
  await expect(page.getByRole('link', { name: /Take me there/ })).toHaveCount(0)
  await page.getByRole('link', { name: 'Send my link' }).click()
  await expect(page).toHaveURL(/\/salon\/share$/)
})

test.describe('bookings in the way', () => {
  const at = (days: number, i: number) => new Date(Date.now() + days * 86_400_000 + i * 60_000).toISOString()

  test('of "Remove": one tap to theirs only, open one, back, and back to the person; none left, and it goes', async ({ page, context, api }) => {
    await atSalon(page, context, api)
    api.addBooking({ id: 'mine', startsAt: at(1, 0), staffId: 'st2', customerName: 'Kiran' })
    api.addBooking({ id: 'other', startsAt: at(1, 60), staffId: 'st1', customerName: 'Suresh' })
    await page.goto('/setup/staff/st2')
    await page.getByRole('button', { name: 'Remove from staff' }).click()
    await page.getByRole('button', { name: 'Remove Imran' }).click()
    await page.getByRole('link', { name: "See Imran's bookings" }).click()
    await expect(page).toHaveURL(/\/salon\/bookings\?staff=st2$/)
    await expect(page.getByText('Kiran')).toBeVisible()
    await expect(page.getByText('Suresh')).toHaveCount(0)
    await page.getByRole('button', { name: /Kiran/ }).click()
    await expect(page.getByRole('dialog')).toContainText('Kiran')
    api.appointments.find((a) => a.id === 'mine')!.status = 'CANCELLED_BY_SALON'
    await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()
    await page.getByRole('link', { name: 'Bookings', exact: true }).first().click()
    await expect(page).toHaveURL(/\/salon\/bookings\?staff=st2$/)
    await expect(page.getByText('Nothing booked ahead with Imran')).toBeVisible()
    await page.getByRole('link', { name: 'Imran', exact: true }).click()
    await expect(page).toHaveURL(/\/setup\/staff\/st2$/)
    await page.getByRole('button', { name: 'Remove from staff' }).click()
    await page.getByRole('button', { name: 'Remove Imran' }).click()
    await expect(page).toHaveURL(/\/setup\/staff$/)
  })

  test('of "Working here" off: the same way; theirs far down a long list are found, and "Everyone" shows all', async ({ page, context, api }) => {
    await atSalon(page, context, api)
    // More than one page of the salon's bookings before the only one of Imran's
    for (let i = 0; i < 120; i++) api.addBooking({ startsAt: at(1, i), staffId: 'st1', customerName: `Guest ${i}` })
    api.addBooking({ id: 'a9001', startsAt: at(5, 0), staffId: 'st2', customerName: 'Kiran' })
    await page.goto('/setup/staff/st2')
    await page.getByRole('switch', { name: /Working here/ }).click()
    await page.getByRole('link', { name: "See Imran's bookings" }).click()
    await expect(page.getByText('Kiran')).toBeVisible()
    await expect(page.getByText('1 booking coming up')).toBeVisible()
    await page.getByRole('button', { name: 'Everyone' }).click()
    await expect(page.getByText('Guest 0', { exact: true })).toBeVisible()
  })
})
