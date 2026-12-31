import { readFileSync } from 'node:fs'
import type { BrowserContext, Page } from '@playwright/test'
import { pinClock } from './clock'
import { atSalon, expect, languageKept, signedIn, test } from './helpers'
import { addDays, istInstant, minutesFromNow, todayIst, type MockApi } from './mockApi'

/**
 * The salon app's eight movements, by what owners and barbers will obviously try (Padma's table; docs/scenarios.md PM10 to PM71). Every
 * movement the page starts is noted (`moved`), so that "nothing plays" can be told from "too quick to see". Real touches where a finger
 * matters. How smooth it is, a real phone and TalkBack aren't tested here.
 */
interface Seen {
  what: string
  ms: number
}
declare global {
  interface Window {
    moved: Seen[]
    /** How often a sheet's edge lit up for a tap that came too early */
    lit: number
    /** How often a picture was got ready */
    decoded: number
    native: { calls: string[]; fire: (event: string, data: unknown) => void }
  }
}

/** Notes every movement: what it was on, and for how long. */
async function watch(context: BrowserContext) {
  await context.addInitScript(() => {
    window.moved = []
    window.lit = 0
    window.decoded = 0
    const decode = HTMLImageElement.prototype.decode
    HTMLImageElement.prototype.decode = function () {
      window.decoded++
      return decode.call(this)
    }
    new MutationObserver((list) => { for (const m of list) if ((m.target as Element).hasAttribute('data-too-soon')) window.lit++ }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-too-soon'] })
    const real = Element.prototype.animate
    Element.prototype.animate = function (...a) {
      const names: [string, string][] = [['[data-marker]', 'marker'], ['[data-photo-copy], [data-photo-copy] *', 'photo'], ['[data-roll] *', 'roll'], ['[data-fill]', 'hold'], ['[data-loader]', 'loader'], ['[data-tick]', 'tick'], ['[data-screen]', 'screen'], ['[role=dialog], [data-leaving] *', 'panel'], ['main, main *', 'content']]
      window.moved.push({ what: names.find(([css]) => this.matches(css))?.[1] ?? this.tagName, ms: Number((a[1] as KeyframeAnimationOptions).duration) })
      return real.apply(this, a)
    }
  })
}
const moved = (page: Page, what?: string) => page.evaluate((w) => window.moved.filter((m) => !w || m.what === w).length, what)
const forget = (page: Page) => page.evaluate(() => void (window.moved = []))
/** Nothing moves any more (a spinner may turn). */
const quiet = (page: Page) => expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition) && a.playState === 'running').length)).toBe(0)
/** Nor is anything drawn for a movement left behind. */
async function atRest(page: Page) {
  await quiet(page)
  await expect(page.locator('[data-photo-copy], [data-leaving], [data-roll] > *, [data-behind], [data-gap]')).toHaveCount(0)
}
async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  return { down: (x: number, y: number) => send('touchStart', [{ x, y }]), move: (x: number, y: number) => send('touchMove', [{ x, y }]), up: () => send('touchEnd', []) }
}
const middle = (b: { x: number; y: number; width: number; height: number } | null) => [b!.x + b!.width / 2, b!.y + b!.height / 2] as const
/** Its answer waits until it is let go. */
async function hold(context: BrowserContext, url: RegExp, method = 'GET') {
  let go!: () => void
  const waits = new Promise<void>((r) => (go = r))
  await context.route(url, async (route) => {
    if (route.request().method() === method) await waits
    await route.fallback()
  })
  return go
}

/** The Play Store app, as far as the screens see it: Capacitor's bridge with the light tick, messages and the phone's Back. */
async function asApp(context: BrowserContext) {
  await context.addInitScript(() => {
    const heard = new Map<string, ((data: unknown) => void)[]>()
    window.native = { calls: [], fire: (event, data) => heard.get(event)?.forEach((f) => f(data)) }
    const method = (name: string, rtype = 'promise') => ({ name, rtype })
    const listen = [method('addListener', 'callback'), method('removeListener', 'callback')]
    Object.assign(window, {
      androidBridge: { postMessage() {} },
      Capacitor: {
        PluginHeaders: [
          { name: 'Tick', methods: [method('tick')] },
          { name: 'App', methods: [...listen, method('minimizeApp')] },
          { name: 'PushNotifications', methods: [...listen, method('checkPermissions'), method('register')] },
        ],
        nativePromise: (plugin: string, name: string) => {
          window.native.calls.push(`${plugin}.${name}`)
          return Promise.resolve(name === 'checkPermissions' ? { receive: 'denied' } : {})
        },
        nativeCallback: (_plugin: string, name: string, options: { eventName: string }, callback: (data: unknown) => void) => {
          if (name === 'addListener') heard.set(options.eventName, [...(heard.get(options.eventName) ?? []), callback])
          return Promise.resolve('1')
        },
      },
    })
  })
}
const ticks = (page: Page) => page.evaluate(() => window.native.calls.filter((c) => c === 'Tick.tick').length)
const ring = (page: Page, name = 'Kiran') =>
  page.evaluate((title) => window.native.fire('pushNotificationReceived', { id: '1', title, body: '', data: { type: 'SALON_CANT_FIND', url: '/salon/day', title } }), `${name} can't find your salon`)

const cancels = (api: MockApi) => api.calls.filter((c) => c.path.endsWith('/cancel'))
const puts = (api: MockApi, end: string) => api.calls.filter((c) => c.method === 'PUT' && c.path.endsWith(end)).length
const REASON = 'Our staff member is unwell today'
const TOLD = 'Cancelled. The customer has been told.'
const sheet = (page: Page) => page.getByRole('dialog')
const ready = (page: Page) => expect(page.locator('[data-opening]')).toHaveCount(0)
const red = (page: Page) => sheet(page).getByRole('button', { name: 'Cancel booking' })
/** A booking's sheet, at its last step of cancelling, with a reason. */
async function toCancel(page: Page, name = 'Riya Sharma', reason = REASON) {
  await page.getByText(name, { exact: true }).click()
  await red(page).click()
  await page.getByLabel('Reason (sent to the customer)').fill(reason)
  await ready(page)
  await quiet(page)
}
const day = async (page: Page, context: BrowserContext, api: MockApi, role?: 'OWNER' | 'HELPER' | 'BARBER') => {
  await languageKept(context)
  // Until the board has its first answer: else that one, still without what the test adds next, is taken for the refresh
  const first = page.waitForResponse(/\/salon\/day\?/)
  await atSalon(page, context, api, role)
  await first
}
/** Today's board as the 30 seconds bring it: what came to its answer is on the screen. */
async function refreshed(page: Page) {
  const answer = page.waitForResponse(/\/salon\/day\?/)
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await answer
}
/** A full day: 60 bookings, three an hour for the two barbers. */
function sixty(api: MockApi) {
  for (let i = 0; i < 60; i++) api.addBooking({ startsAt: istInstant(todayIst(), `${String(12 + Math.floor(i / 10)).padStart(2, '0')}:${String((i % 10) * 6).padStart(2, '0')}`), staffId: i % 2 ? 'st1' : 'st2', customerName: `Customer ${i + 1}` })
}

/** The first days' tips, and the setup card's steps one after the other (`steps`). */
async function putAway(page: Page, steps: boolean) {
  await page.getByText(/^Tip 1 of/).click()
  await page.getByRole('button', { name: 'Skip' }).first().click()
  const skip = page.getByRole('button', { name: 'Skip', exact: true })
  for (let i = 0; steps && i < 6; i++) {
    await page.waitForTimeout(400)
    if (!(await skip.count())) return
    await skip.first().click()
  }
}

test.beforeEach(async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await watch(context)
})

test.describe('1. grey shapes', () => {
  test('PM10, PM11 Today: shapes, then the bookings, tapped the moment they come; a refresh and a return play nothing', async ({ page, context, api }) => {
    await languageKept(context)
    await signedIn(context, api)
    api.approvedSalon()
    const a = api.addBooking({ startsAt: minutesFromNow(60) })
    const go = await hold(context, /\/salon\/day\?/)
    await page.goto('/salon/day')
    await expect(page.locator('main .animate-pulse').first()).toBeVisible()
    await page.waitForTimeout(300)
    expect(await moved(page, 'content')).toBe(0)
    // A tap in the crossing's first frames opens it
    const tapped = page.evaluate(() => new Promise<string>((done) => {
      const look = () => {
        const card = Array.from(document.querySelectorAll<HTMLElement>('main button')).find((b) => b.textContent!.includes('Riya Sharma'))
        if (!card) return requestAnimationFrame(look)
        card.scrollIntoView({ block: 'center' })
        const r = card.getBoundingClientRect()
        const under = document.elementFromPoint(r.left + 40, r.top + 20) as HTMLElement
        // The shapes still lie over it
        const over = document.querySelector('main [inert] .animate-pulse') !== null
        under.click()
        done(`${over} ${card.contains(under)}`)
      }
      look()
    }))
    go()
    expect(await tapped).toBe('true true')
    await expect(sheet(page)).toHaveAccessibleName('Riya Sharma')
    expect(await moved(page, 'content')).toBeGreaterThan(0)
    await page.keyboard.press('Escape')
    await atRest(page)
    await expect(page.locator('main .animate-pulse')).toHaveCount(0)
    // The board is read again: what changed is simply there
    await forget(page)
    a.customerName = 'Meena'
    await refreshed(page)
    await expect(page.getByText('Meena', { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Bookings', exact: true }).click()
    await expect(page.getByText('1 booking coming up')).toBeVisible()
    await atRest(page)
    await forget(page)
    await page.getByRole('link', { name: 'Today', exact: true }).click()
    await expect(page.getByText('Meena', { exact: true })).toBeVisible()
    await atRest(page)
    expect(await moved(page, 'content')).toBe(0)
  })

  for (const [who, lang] of [['OWNER', 'en'], ['OWNER', 'te'], ['HELPER', 'en'], ['BARBER', 'en']] as const)
    test(`PM60 ${who}, ${lang}: the shapes stand where the day will, from their first frame on; the tips come with it, not before`, async ({ page, context, api }) => {
      await context.addInitScript((l) => localStorage.setItem('language', l), lang)
      await context.addInitScript(() => {
        const w = window as unknown as { places: Record<string, number[]> }
        w.places = { shapes: [], row: [], cards: [], tips: [] }
        const look = () => {
          const main = document.querySelector('main')
          const top = (el: Element | null | undefined) => Math.round(el!.getBoundingClientRect().top)
          const shapes = main?.querySelector('[class*="h-[7.375rem]"]')
          const row = main?.querySelector('[data-walk-in]')
          const greyRow = main?.querySelector('[data-action-shapes]')
          if (shapes && !shapes.closest('[inert]')) w.places.shapes.push(top(shapes))
          if (greyRow && !greyRow.closest('[inert]')) w.places.row.push(top(greyRow))
          if (row) w.places.cards.push(top(row))
          if (shapes && !shapes.closest('[inert]') && /Tip 1 of|1 \/ /.test(main?.textContent ?? '')) w.places.tips.push(1)
          requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      })
      await signedIn(context, api)
      api.approvedSalon(who)
      api.addBooking({ startsAt: minutesFromNow(60), staffId: who === 'BARBER' ? 'st2' : 'st1' })
      const go = await hold(context, /\/salon\/day\?/)
      await page.goto('/salon/day')
      await expect(page.locator('main .animate-pulse').first()).toBeVisible()
      await page.waitForTimeout(1200)
      go()
      await expect(page.getByText('Riya Sharma', { exact: true })).toBeVisible()
      const places = await page.evaluate(() => (window as unknown as { places: Record<string, number[]> }).places)
      expect(places.shapes.length).toBeGreaterThan(5)
      expect(new Set(places.shapes).size, places.shapes.join()).toBe(1)
      expect(new Set(places.row).size).toBeLessThanOrEqual(1)
      if (who === 'OWNER') expect(places.row.length).toBeGreaterThan(5)
      expect(places.tips).toEqual([])
      // The next first read on this phone knows what this person's day has, and nothing stands elsewhere after it
      await page.waitForTimeout(300)
      await page.evaluate(() => sessionStorage.clear())
    })

  for (const [who, left] of [['OWNER', 'a setup step left'], ['OWNER', 'setup done'], ['HELPER', 'setup done'], ['BARBER', '']] as const)
    test(`PM67 ${who}, ${left}: from the second opening on, the first booking stands where its shape stood, within 8 px`, async ({ page, context, api }) => {
      await languageKept(context)
      await context.addInitScript(() => {
        const w = window as unknown as { tops: number[] }
        w.tops = []
        const look = () => {
          const first = document.querySelector('main [class*="h-[7.375rem]"]:not([inert] *)') ?? [...document.querySelectorAll('main li button')].find((b) => b.textContent!.includes('Riya Sharma'))
          if (first) w.tops.push(Math.round(first.getBoundingClientRect().top + scrollY))
          requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      })
      await signedIn(context, api)
      api.approvedSalon(who)
      api.addBooking({ startsAt: minutesFromNow(60), staffId: who === 'BARBER' ? 'st2' : 'st1' })
      // A slow network: the day, and then the setup, later than everything else
      await context.route(/\/salon\/day\?/, async (r) => { await new Promise((x) => setTimeout(x, 700)); await r.fallback() })
      await context.route(/\/salon\/(services|hours)$/, async (r) => { await new Promise((x) => setTimeout(x, 1000)); await r.fallback() })
      const opens = async () => {
        await page.goto('/salon/day')
        await expect(page.getByText('Riya Sharma', { exact: true })).toBeVisible()
        await page.waitForTimeout(1200)
        await quiet(page)
        return page.evaluate(() => { const { tops } = window as unknown as { tops: number[] }; return { most: Math.max(...tops) - Math.min(...tops), frames: tops.length, tops: [...new Set(tops)].join() } })
      }
      await opens()
      // The first days' tips put away, and the steps he doesn't want
      await putAway(page, left === 'setup done')
      await quiet(page)
      // "Your salon is ready" is said this once
      if (left === 'setup done') await opens()
      const second = await opens()
      const third = await opens()
      for (const o of [second, third]) {
        expect(o.frames).toBeGreaterThan(20)
        expect(o.most, o.tops).toBeLessThanOrEqual(8)
      }
    })

  test('PM67 only an ordinary day’s room is remembered: not that of a customer who waits outside, of a pause, or of the evening', async ({ page, context, api }) => {
    await day(page, context, api, 'HELPER')
    const id = api.addBooking({ startsAt: minutesFromNow(5), customerName: 'Kiran' }).id as string
    await refreshed(page)
    await expect(page.getByText('Kiran', { exact: true })).toBeVisible()
    // With the tips put away, the day at a glance stands there
    await putAway(page, true)
    await expect(page.getByText(/still to come/)).toBeVisible()
    const room = () => page.evaluate(() => (JSON.parse(localStorage.getItem('adp.dayLook')!) as { above?: { height: number } }).above?.height)
    await expect.poll(room).toBeGreaterThan(50)
    await atRest(page)
    const usual = await room()
    api.sendLost(id)
    await refreshed(page)
    await expect(page.locator('#lost')).toBeVisible()
    await page.waitForTimeout(300)
    expect(await room()).toBe(usual)
    api.lost.clear()
    await page.goto('/salon/day')
    await page.getByRole('button', { name: 'Pause bookings' }).click()
    await sheet(page).getByRole('button', { name: 'Pause', exact: true }).click()
    await expect(page.getByText(/^Online bookings paused until/)).toBeVisible()
    await page.waitForTimeout(300)
    expect(await room()).toBe(usual)
    api.pausedUntil = null
    await context.addInitScript(pinClock, 8 * 3_600_000)
    await page.goto('/salon/day')
    await expect(page.getByText(/tomorrow/i).first()).toBeVisible()
    await page.waitForTimeout(300)
    expect(await room()).toBe(usual)
  })

  test('PM60 the row isn’t promised where it won’t be: a suspended salon, a past day', async ({ page, context, api }) => {
    await languageKept(context)
    await signedIn(context, api)
    api.approvedSalon()
    const shapes = page.locator('main .animate-pulse').first()
    const row = page.locator('[data-action-shapes]')
    let go = await hold(context, /v1\/salon\/day\?/)
    await page.goto('/salon/day?date=2026-12-21')
    await expect(shapes).toBeVisible()
    await expect(row).toHaveCount(0)
    go()
    api.shop!.status = 'SUSPENDED'
    go = await hold(context, /v1\/salon\/day\?/)
    await page.goto('/salon/day')
    await expect(shapes).toBeVisible()
    await expect(row).toHaveCount(0)
    go()
  })

  // (on its own: the phone remembers this person's last day, and the owner above is the same person)
  test('PM60 a barber without walk-ins, on a phone that hasn’t seen his day: "Add break" alone', async ({ page, context, api }) => {
    await languageKept(context)
    await signedIn(context, api)
    api.approvedSalon('BARBER')
    const row = page.locator('[data-action-shapes]')
    const go = await hold(context, /v1\/salon\/day\?/)
    await page.goto('/salon/day')
    await expect(row).toBeVisible()
    await expect(row.locator('> span')).toHaveCount(1)
    go()
    await expect(page.getByRole('button', { name: 'Add break' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Walk-in/ })).toHaveCount(0)
  })

  test('PM12 five days ahead quickly: the last one asked for, and nothing left over; a day that fails has its error at once', async ({ page, context, api }) => {
    await day(page, context, api)
    api.addBooking({ startsAt: istInstant(addDays(todayIst(), 5), '12:00'), customerName: 'Fifth Day' })
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Next day' }).click()
    await expect(page.getByText('Fifth Day')).toBeVisible()
    await atRest(page)
    await expect(page.locator('main .animate-pulse')).toHaveCount(0)
    await context.route(/\/salon\/day\?/, (r) => r.fulfill({ status: 500, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"code":"INTERNAL_ERROR","message":"Something went wrong","details":{}}' }))
    await page.getByRole('button', { name: 'Next day' }).click()
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible({ timeout: 15_000 })
    await expect(page.locator('main .animate-pulse')).toHaveCount(0)
  })

  for (const [name, path, url, there] of [
    ['Coming up', '/salon/bookings', /\/salon\/upcoming/, 'Riya Sharma'],
    ['History', '/salon/bookings?tab=history', /\/salon\/history/, 'Done Devi'],
    ['Dashboard', '/salon/dashboard', /\/api\/v1\/salon\/dashboard(\?|$)/, 'Recorded income'],
  ] as const)
    test(`PM13 ${name}: shapes, then the content; never both, never again`, async ({ page, context, api }) => {
      await languageKept(context)
      await signedIn(context, api)
      api.approvedSalon()
      api.addBooking({ startsAt: minutesFromNow(60) })
      api.addBooking({ startsAt: istInstant(addDays(todayIst(), -1), '12:00'), status: 'COMPLETED', customerName: 'Done Devi' })
      const go = await hold(context, url)
      await page.goto(path)
      await expect(page.locator('main .animate-pulse').first()).toBeVisible()
      await page.waitForTimeout(300)
      go()
      await expect(page.getByText(there).first()).toBeVisible()
      expect(await moved(page, 'content')).toBeGreaterThan(0)
      await atRest(page)
      await expect(page.locator('main .animate-pulse')).toHaveCount(0)
      await forget(page)
      await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
      await page.waitForTimeout(600)
      expect(await moved(page, 'content')).toBe(0)
    })
})

test('PM14, PM15 one line under the tabs: Bookings, Today, Salon quickly, and Back; measured again without sliding', async ({ page, context, api }) => {
  await day(page, context, api)
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav.getByRole('link', { name: 'Dashboard' })).toBeVisible()
  await atRest(page)
  expect(await moved(page, 'marker')).toBe(0)
  for (const name of ['Bookings', 'Today', 'Salon']) await nav.getByRole('link', { name, exact: true }).tap()
  const under = async (tab: string) => {
    const [line, place] = await Promise.all([nav.locator('[data-marker]').boundingBox(), nav.locator(`[data-mark="${tab}"]`).boundingBox()])
    return Math.max(Math.abs(line!.x + line!.width / 2 - place!.x - place!.width / 2), Math.abs(line!.width - 28), Math.abs(line!.y - place!.y))
  }
  await expect(page).toHaveURL(/\/setup$/)
  await expect.poll(() => under('/setup')).toBeLessThan(0.6)
  await page.goBack()
  await expect.poll(() => under('/salon/day')).toBeLessThan(0.6)
  await atRest(page)
  await forget(page)
  await page.evaluate(() => { document.documentElement.style.fontSize = '130%' })
  await expect.poll(() => under('/salon/day')).toBeLessThan(0.6)
  await page.setViewportSize({ width: 640, height: 400 })
  await expect.poll(() => under('/salon/day')).toBeLessThan(0.6)
  expect(await moved(page, 'marker')).toBe(0)
})

for (const role of ['OWNER', 'BARBER'] as const)
  test(`PM71 ${role}: another tab opens at its top from far down a full day, on the first visit and later; Back, a refresh and the open tab keep the place`, async ({ page, context, api }) => {
    await languageKept(context)
    await signedIn(context, api)
    api.approvedSalon(role)
    sixty(api)
    await page.goto('/salon/day')
    await expect(page.getByText(/^Customer \d+$/).first()).toBeVisible()
    const nav = page.getByRole('navigation', { name: 'Main' })
    const at = () => page.evaluate(() => Math.round(scrollY))
    /** Jumped to a place, Chrome still draws the cards passed over, and each moves the page a little: until nothing has for half a second. */
    const stands = () => page.evaluate(async () => {
      for (let was = '', same = 0; same < 30; ) {
        await new Promise(requestAnimationFrame)
        const now = `${scrollY} ${document.documentElement.scrollHeight}`
        same = now === was ? same + 1 : 0
        was = now
      }
    })
    const down = async (to: number) => {
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(to)
      await page.evaluate((y) => scrollTo(0, y), to)
      await stands()
      expect(await at()).toBeGreaterThanOrEqual(to)
      return at()
    }
    /** The first booking under the top bar, and where it stands: what she sees. */
    const sees = () => page.evaluate(() => {
      const first = [...document.querySelectorAll('main li button')].find((b) => b.getBoundingClientRect().top > 60)!
      return `${/Customer \d+/.exec(first.textContent!)![0]} at ${Math.round(first.getBoundingClientRect().top)}`
    })
    // The grey shapes stand in the place of the list first, as tall as the screen before
    const others = role === 'OWNER' ? [['Dashboard', 'Dashboard', /\/salon\/dashboard(\?|$)/], ['Bookings', 'Bookings', /\/salon\/upcoming/]] as const : [['Bookings', 'Bookings', /\/salon\/upcoming/]] as const
    for (const [tab, title, read] of others) {
      const go = await hold(context, read)
      await atRest(page)
      const [left, saw] = [await down(2400), await sees()]
      await nav.getByRole('link', { name: tab, exact: true }).tap()
      await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible()
      await expect(page.locator('main .animate-pulse').first()).toBeVisible()
      expect(await at()).toBe(0)
      go()
      await expect(page.locator('main .animate-pulse')).toHaveCount(0)
      await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeInViewport()
      expect(await at()).toBe(0)
      // Back: the day where it was left, the same booking in the same place
      await page.goBack()
      await expect(page.getByRole('heading', { level: 1, name: 'Today', exact: true })).toBeAttached()
      await atRest(page)
      await stands()
      expect(`${await at()} ${await sees()}`).toBe(`${left} ${saw}`)
      // Read before
      await nav.getByRole('link', { name: tab, exact: true }).tap()
      await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeInViewport()
      expect(await at()).toBe(0)
      await down(300)
      await nav.getByRole('link', { name: 'Today', exact: true }).tap()
      await expect(page.getByRole('heading', { level: 1, name: 'Today', exact: true })).toBeInViewport()
      expect(await at()).toBe(0)
    }
    const place = await down(700)
    await refreshed(page)
    await nav.getByRole('link', { name: 'Today', exact: true }).tap()
    await atRest(page)
    expect(await at()).toBe(place)
  })

test('PM71 a booking under "Coming up", the other list, and a message: each opens at its top too', async ({ page, context, api }) => {
  await languageKept(context)
  await signedIn(context, api)
  api.approvedSalon()
  sixty(api)
  api.addBooking({ startsAt: istInstant(addDays(todayIst(), 1), '12:00') })
  api.inbox = Array.from({ length: 12 }, (_, i) => ({ id: `n${i}`, type: 'BOOKING_NEW', title: `New booking ${i}`, body: 'Riya Sharma', url: '/salon/bookings', sentAt: new Date(Date.now() - i * 60_000).toISOString(), read: true }))
  const at = () => page.evaluate(() => Math.round(scrollY))
  const shapes = page.locator('main .animate-pulse')
  await page.goto('/notifications')
  await page.getByText('New booking 11').scrollIntoViewIfNeeded()
  expect(await at()).toBeGreaterThan(200)
  let go = await hold(context, /\/salon\/upcoming/)
  await page.getByText('New booking 11').tap()
  await expect(shapes.first()).toBeVisible()
  expect(await at()).toBe(0)
  go()
  await expect(shapes).toHaveCount(0)
  expect(await at()).toBe(0)
  // The other list, tapped with the title just out of sight
  go = await hold(context, /\/salon\/history/)
  await page.evaluate(() => scrollTo(0, 60))
  await page.getByRole('button', { name: 'History', exact: true }).tap()
  await expect(shapes.first()).toBeVisible()
  expect(await at()).toBe(0)
  go()
  await expect(shapes).toHaveCount(0)
  await atRest(page)
  await page.getByRole('button', { name: 'Coming up', exact: true }).tap()
  // (History has today's customers too)
  await expect(page.getByText(/bookings coming up$/)).toBeVisible()
  await atRest(page)
  // A day not read yet, from its booking far down the list
  go = await hold(context, /\/salon\/day\?/)
  await page.getByText('Customer 9', { exact: true }).scrollIntoViewIfNeeded()
  expect(await at()).toBeGreaterThan(200)
  await page.getByText('Customer 9', { exact: true }).tap()
  await expect(shapes.first()).toBeVisible()
  expect(await at()).toBe(0)
  go()
  await expect(shapes).toHaveCount(0)
  expect(await at()).toBe(0)
})

test('PM15 the Dashboard’s tab comes late: the line is under Bookings again, without sliding', async ({ page, context, api }) => {
  await languageKept(context)
  await signedIn(context, api)
  api.approvedSalon()
  const go = await hold(context, /\/salon\/dashboard\/status/)
  await page.goto('/salon/bookings')
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav.locator('[data-marker]')).toBeVisible()
  await expect(nav.getByRole('link')).toHaveCount(4)
  await atRest(page)
  await forget(page)
  go()
  await expect(nav.getByRole('link')).toHaveCount(5)
  const [line, place] = await Promise.all([nav.locator('[data-marker]').boundingBox(), nav.locator('[data-mark="/salon/bookings"]').boundingBox()])
  expect(Math.abs(line!.x + line!.width / 2 - place!.x - place!.width / 2)).toBeLessThan(0.6)
  expect(await moved(page, 'marker')).toBe(0)
})

test.describe('4. a photo of "Our work" grows', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#5a7"/></svg>'
  async function photos(page: Page, context: BrowserContext, api: MockApi, slow?: Promise<void>) {
    api.page.photos = Array.from({ length: 6 }, (_, i) => ({ id: `w${i + 1}`, fileId: `fw${i + 1}`, serviceId: 'v1', state: 'ON' as const, reason: null, hiddenFor: null, reply: null, repliedAt: null }))
    await context.route(/blob\.png/, async (r) => {
      await slow
      await r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' }, body: svg })
    })
    await languageKept(context)
    await signedIn(context, api)
    api.approvedSalon()
    await page.goto('/setup/page/work')
    await expect(page.locator('#photo-w5')).toBeVisible()
  }
  const complete = (page: Page) => expect.poll(() => page.locator('#photo-w5 img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true)

  test('PM16, PM17 grows once and goes back into its tile; a double tap never presses a button; Back midway leaves nothing', async ({ page, context, api }) => {
    await photos(page, context, api)
    await complete(page)
    const tile = page.locator('#photo-w5')
    const at = middle(await tile.boundingBox())
    // Got ready when the finger comes down, a good moment before that is a tap
    const f = await finger(page)
    await page.evaluate(() => void (window.decoded = 0))
    await f.down(...at)
    await expect.poll(() => page.evaluate(() => window.decoded)).toBe(1)
    await expect(page.locator('[data-large]')).toHaveCount(0)
    /** One picture at a time, in every frame: an image, or a drawing of it where the phone hasn't kept it */
    const copies = page.evaluate(() => new Promise<number[]>((done) => {
      const seen: number[] = []
      const from = performance.now()
      const look = () => {
        seen.push(document.querySelectorAll('[data-photo-copy] img, [data-photo-copy] canvas').length)
        if (performance.now() - from < 700) requestAnimationFrame(look)
        else done([...new Set(seen)].sort())
      }
      look()
    }))
    await f.up()
    await expect(page.locator('[data-large] img')).toHaveCSS('opacity', '1')
    expect(await copies).toEqual([0, 1])
    expect(await moved(page, 'photo')).toBeGreaterThan(0)
    await atRest(page)
    await forget(page)
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(tile).toBeFocused()
    await atRest(page)
    expect(await moved(page, 'photo')).toBeGreaterThan(0)
    for (const w of await tile.locator(':scope > span').all()) await expect(w).toHaveCSS('opacity', '1')
    // The second tap of a double tap, right where "Remove" comes
    await tile.click()
    await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible()
    const remove = middle(await page.getByRole('button', { name: 'Remove' }).boundingBox())
    await page.goBack()
    await atRest(page)
    await tile.tap()
    await page.touchscreen.tap(...remove)
    await page.waitForTimeout(400)
    await expect(sheet(page)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible()
    // After that moment it works
    await page.getByRole('button', { name: 'Remove' }).tap()
    await expect(sheet(page)).toBeVisible()
    await expect(page.locator('[data-behind]')).toHaveCount(0)   // a photo behind it only gets dark
    await ready(page)
    await page.keyboard.press('Escape')
    await page.goBack()
    await atRest(page)
    // Back while it grows
    await tile.tap()
    await page.goBack()
    await expect(tile).toBeVisible()
    await atRest(page)
  })

  test('PM47 from the large photo to another screen than the list: no picture of it stays over that one', async ({ page, context, api }) => {
    await photos(page, context, api)
    await page.goto('/setup/page')
    await page.getByRole('link', { name: /Our work/ }).click()
    await complete(page)
    await page.locator('#photo-w5').click()
    await expect(page.locator('[data-large] img')).toHaveCSS('opacity', '1')
    await atRest(page)
    await page.evaluate(() => history.go(-2))
    await expect(page).toHaveURL(/\/setup\/page$/)
    await expect(page.locator('#photo-w5')).toHaveCount(0)
    await expect(page.locator('[data-photo-copy]')).toHaveCount(0, { timeout: 1000 })
  })

  for (const which of ['the large photo never comes', 'on its way back to its tile'] as const)
    test(`PM61 the privacy policy asked over "Our work", ${which}: nothing lies over its text, and the page is there again after it`, async ({ page, context, api }) => {
      await photos(page, context, api)
      await complete(page)
      if (which === 'the large photo never comes') {
        await page.evaluate(() => {
          const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete')!
          Object.defineProperty(HTMLImageElement.prototype, 'complete', { configurable: true, get(this: HTMLImageElement) { return this.closest('[data-large]') ? false : (src.get!.call(this) as boolean) } })
          document.addEventListener('load', (e) => (e.target as Element).closest?.('[data-large]') && e.stopImmediatePropagation(), true)
        })
      }
      await page.locator('#photo-w5').tap()
      await expect(page.locator('[data-large]')).toBeVisible()
      if (which === 'the large photo never comes') {
        await page.waitForTimeout(400)
        await expect(page.locator('[data-photo-copy]')).toHaveCount(1)   // it stands for the photo that doesn't come
      } else await atRest(page)
      api.agreed.set(api.user.id, api.policyVersion)
      api.policyVersion = '2030-01-05'
      if (which === 'on its way back to its tile') await page.getByRole('button', { name: 'Close' }).click()
      await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
      await expect(page.getByRole('heading', { name: 'Our privacy policy changed' })).toBeVisible()
      // At once, not when a photo has loaded
      expect(await page.locator('[data-photo-copy]').count()).toBe(0)
      // The whole text, read from its top to its foot: every line is what is seen there
      const hidden = await page.evaluate(() => {
        const lines = Array.from(document.querySelectorAll<HTMLElement>('main h1, main h2, main p, main li, main label, main button')).filter((e) => !e.closest('[inert]') && e.getBoundingClientRect().height > 0)
        return lines.filter((e) => {
          e.scrollIntoView({ block: 'center' })
          const r = e.getBoundingClientRect()
          const on = document.elementsFromPoint(r.left + Math.min(r.width / 2, 100), r.top + Math.min(r.height / 2, 10))
          // (a copy takes no taps, so it is looked for by its place)
          const over = Array.from(document.querySelectorAll('[data-photo-copy] *')).some((c) => { const q = c.getBoundingClientRect(); return q.bottom > r.top && q.top < r.bottom })
          return over || !on.some((x) => e.contains(x) || x.contains(e))
        }).map((e) => e.textContent)
      })
      expect(hidden).toEqual([])
      await page.getByRole('checkbox', { name: /I am 18 or older/ }).check()
      await page.getByRole('button', { name: 'Agree and continue' }).click()
      await expect(which === 'the large photo never comes' ? page.locator('[data-large]') : page.locator('#photo-w5')).toBeVisible()
      if (which === 'the large photo never comes') await expect(page.locator('[data-large] img')).toHaveCSS('opacity', '1')
      await expect(page.locator('[data-photo-copy]')).toHaveCount(0)
    })

  test('PM18 not loaded yet: opens as before; "Remove animations": nothing moves', async ({ page, context, api }) => {
    let go!: () => void
    await photos(page, context, api, new Promise((r) => (go = r)))
    await page.locator('#photo-w5').click()
    await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible()
    expect(await moved(page, 'photo')).toBe(0)
    go()
    await page.goBack()
    await complete(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await atRest(page)
    await forget(page)
    await page.locator('#photo-w5').click()
    await expect(page.locator('[data-large] img')).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page.locator('#photo-w5')).toBeFocused()
    expect(await moved(page)).toBe(0)
  })
})

test('PM19, PM20 the light tick (app): another barber, a phone booking’s time, never for the same one, never while it rings', async ({ page, context, api }) => {
  await asApp(context)
  await day(page, context, api)
  await page.getByRole('button', { name: '+ Walk-in' }).click()
  await page.getByLabel(/Haircut/).check()
  const ravi = page.getByRole('button', { name: /Ravi.*Free now/ })
  await ravi.click()
  await expect(ravi).toHaveAttribute('aria-pressed', 'true')
  expect(await ticks(page)).toBe(1)
  await ravi.click()
  expect(await ticks(page)).toBe(1)
  // It rings: the bar is over the screen, the choice counts, and no tick cuts the ring
  await ring(page)
  await expect(page.getByRole('alert').filter({ hasText: "Kiran can't find your salon" })).toBeVisible()
  const imran = page.getByRole('button', { name: /Imran.*Keep this time/ })
  await imran.click()
  await expect(imran).toHaveAttribute('aria-pressed', 'true')
  expect(await ticks(page)).toBe(1)
  await page.waitForTimeout(2_100)
  await ravi.click()
  expect(await ticks(page)).toBe(2)
  await page.getByRole('button', { name: 'On the phone' }).click()
  await page.getByRole('region', { name: 'Which time?' }).getByRole('group').getByRole('button').first().click()
  await expect(page.locator('#picked-time')).toBeVisible()
  expect(await ticks(page)).toBe(3)
})

test.describe('7. changed digits roll', () => {
  async function dashboard(page: Page, context: BrowserContext, api: MockApi, now: { paise: number }) {
    await context.addInitScript(() => {
      // The page's own answers, with the income the test says
      const real = window.fetch
      window.fetch = async (...a) => {
        const r = await real(...a)
        const url = String(a[0] instanceof Request ? a[0].url : a[0])
        if (!/\/salon\/dashboard(\?|$)/.test(url) || r.status !== 200) return r
        const body = await r.json()
        const paise = Number(localStorage.getItem('e2e.income'))
        const fresh = Number(localStorage.getItem('e2e.fresh'))
        if (fresh && body.newOnClozest) body.newOnClozest.thisMonth = fresh
        if (body.income) body.income.months.at(-1).paise = paise
        return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
    })
    await day(page, context, api)
    const says = (paise: number) => page.evaluate((p) => localStorage.setItem('e2e.income', String(p)), paise)
    await says(now.paise)
    await page.getByRole('link', { name: 'Dashboard' }).click()
    await expect(page.getByText(/so far this month/)).toBeVisible()
    await atRest(page)
    return { says, again: () => page.evaluate(() => { const at = Date.now.bind(Date); Date.now = () => at() + 60_000; window.dispatchEvent(new Event('visibilitychange')) }) }
  }

  test('PM21, PM22 the first opening stands still; read again, only the changed digit rolls; another week and the year don’t', async ({ page, context, api }) => {
    const { says, again } = await dashboard(page, context, api, { paise: 1_845_000 })
    const line = page.getByText(/so far this month/)
    await expect(line).toHaveText('₹18,450 so far this month, ₹7,650 less than by this day last month')
    expect(await moved(page, 'roll')).toBe(0)
    await says(1_875_000)
    await again()
    await expect(line).toHaveText('₹18,750 so far this month, ₹7,350 less than by this day last month')
    // One digit: the old one out, the new one in
    expect(await moved(page, 'roll')).toBe(2)
    await atRest(page)
    await forget(page)
    await page.getByRole('button', { name: 'Previous week' }).click()
    await expect(page.getByRole('button', { name: 'Next week' })).not.toHaveAttribute('aria-disabled', 'true')
    await page.getByRole('region', { name: 'Recorded income' }).getByRole('button', { name: 'Year', exact: true }).click()
    await expect(page.getByText(/so far in 2026/)).toBeVisible()
    await page.getByRole('button', { name: 'Previous year' }).click()
    await expect(page.getByText(/ in 2025$/)).toBeVisible()
    expect(await moved(page, 'roll')).toBe(0)
  })

  test('PM21 "New on Clozest": one more came, only the changed digit rolls', async ({ page, context, api }) => {
    await page.addInitScript(() => localStorage.setItem('e2e.fresh', '17'))
    const { again } = await dashboard(page, context, api, { paise: 1_845_000 })
    const count = page.locator('section[aria-labelledby=g-new] a').first()
    await expect(count).toContainText('17')
    expect(await moved(page, 'roll')).toBe(0)
    await page.evaluate(() => localStorage.setItem('e2e.fresh', '18'))
    await again()
    await expect(count).toContainText('18')
    expect(await moved(page, 'roll')).toBeGreaterThan(0)
    await atRest(page)
  })

  test('PM23 in Telugu at 360 px and 130% text: the amount whole, on one line, where that language has it', async ({ page, context, api }) => {
    await context.addInitScript(() => {
      localStorage.setItem('language', 'te')
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
      localStorage.setItem('e2e.income', '184500000')
    })
    await signedIn(context, api)
    api.approvedSalon()
    await page.goto('/salon/dashboard')
    const amount = page.locator('section[aria-labelledby=g-income] [data-amount]')
    await expect(amount).toHaveText(/^₹[\d,]+$/)
    await expect(page.locator('section[aria-labelledby=g-income] p').filter({ has: page.locator('[data-amount]') })).toHaveText(/^ఈ నెల ఇప్పటివరకు ₹[\d,]+, గత నెల/)
    const [box, line] = await amount.evaluate((el) => [el.getBoundingClientRect().height, parseFloat(getComputedStyle(el).lineHeight)])
    expect(box).toBeLessThan(line * 1.5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  })
})

test.describe('8. the day steps back', () => {
  for (const where of ['in the middle', 'at the very bottom'] as const)
    test(`PM24, PM25 a day of 60 bookings, ${where}: the scroll place never moves, the next card is tapped at once, nothing is left`, async ({ page, context, api }) => {
      sixty(api)
      await day(page, context, api)
      await expect(page.getByText('Customer 60', { exact: true })).toBeAttached()
      await page.evaluate((w) => window.scrollTo(0, w === 'in the middle' ? 3000 : 1e6), where)
      await page.waitForTimeout(200)
      const y = await page.evaluate(() => window.scrollY)
      const places: number[] = []
      const look = async () => void places.push(await page.evaluate(() => window.scrollY))
      const seen = await page.evaluate(() => Array.from(document.querySelectorAll('main li button')).map((b) => b.getBoundingClientRect()).filter((r) => r.top > 80 && r.bottom < innerHeight - 80).map((r) => [r.left + 100, r.top + 30]))
      await page.touchscreen.tap(seen[0][0], seen[0][1])
      await look()
      await expect(sheet(page)).toBeVisible()
      await expect(page.locator('[data-behind]')).toHaveCSS('transform', /matrix\(0\.96,/)
      await look()
      const first = await sheet(page).getAttribute('aria-label')
      await ready(page)
      // The refresh lands on the day behind it
      await refreshed(page)
      await look()
      await page.keyboard.press('Escape')
      expect(await page.evaluate(() => document.querySelector('[role="dialog"], [aria-modal]'))).toBeNull()
      // Before the day is back at its full size
      await page.touchscreen.tap(seen[1][0], seen[1][1])
      await expect(sheet(page)).toBeVisible()
      expect(await sheet(page).getAttribute('aria-label')).not.toBe(first)
      await look()
      await ready(page)
      await page.keyboard.press('Escape')
      await atRest(page)
      await look()
      expect(places).toEqual(places.map(() => y))
      expect(await page.evaluate(() => [document.body.style.height, document.querySelector('[data-screen]')!.getAttribute('style') ?? '', document.querySelector('[data-gap]') !== null])).toEqual(['', '', false])
    })

  test('PM26 the phone’s Back (app): closes the sheet, then leaves the screen; "can’t find you" stands over an open sheet, whole, and is tapped', async ({ page, context, api }) => {
    await asApp(context)
    await day(page, context, api)
    api.addBooking({ startsAt: minutesFromNow(60) })
    await refreshed(page)
    await page.getByRole('link', { name: 'Bookings', exact: true }).click()
    await page.getByRole('button', { name: /^Language/ }).click()
    await expect(sheet(page)).toBeVisible()
    const back = () => page.evaluate(() => window.native.fire('backButton', { canGoBack: true }))
    await back()
    await expect(sheet(page)).toHaveCount(0)
    await expect(page).toHaveURL(/\/salon\/bookings$/)
    await back()
    await expect(page).toHaveURL(/\/salon\/day$/)
    await page.getByText('Riya Sharma').click()
    await ready(page)
    await ring(page)
    const bar = page.getByRole('alert').filter({ hasText: "Kiran can't find your salon" })
    await expect(bar).toBeVisible()
    await atRestBut(page)
    expect((await bar.boundingBox())!.width).toBe(344)
    expect(await bar.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + 40, r.top + r.height / 2)) })).toBe(true)
    // Put away with its cross: the sheet is as it was
    await bar.getByRole('button', { name: 'Close' }).tap()
    await expect(bar).toHaveCount(0)
    await expect(sheet(page)).toBeVisible()
  })
  const atRestBut = quiet

  test('PM27 the privacy policy asked while a sheet is open: the sheet goes out of sight with its screen, and is there again as it was', async ({ page, context, api }) => {
    await asApp(context)
    await day(page, context, api)
    api.addBooking({ startsAt: minutesFromNow(60) })
    await refreshed(page)
    await toCancel(page)
    api.agreed.set(api.user.id, api.policyVersion)
    api.policyVersion = '2030-01-05'
    await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
    await expect(page.getByRole('heading', { name: 'Our privacy policy changed' })).toBeVisible()
    await expect(sheet(page)).toHaveCount(0)
    await expect(page.locator('body > [inert] [role=dialog]')).toHaveCount(1)
    expect(await page.evaluate(() => [document.body.style.height, document.querySelector('[data-gap]') !== null])).toEqual(['', false])
    // Back isn't for the sheet that nobody sees: it is the agree screen's own
    await page.evaluate(() => window.native.fire('backButton', { canGoBack: false }))
    expect(await page.evaluate(() => window.native.calls.at(-1))).toBe('App.minimizeApp')
    await expect(page.locator('body > [inert] [role=dialog]')).toHaveCount(1)
    await expect(page.getByRole('heading', { name: 'Our privacy policy changed' })).toBeVisible()
    await page.getByRole('checkbox', { name: /I am 18 or older/ }).check()
    await page.getByRole('button', { name: 'Agree and continue' }).click()
    await expect(sheet(page)).toBeVisible()
    await expect(page.getByLabel('Reason (sent to the customer)')).toHaveValue(REASON)
    await quiet(page)
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    await atRest(page)
  })
})

test.describe('9. cancelling an online booking', () => {
  test('PM28, PM29 a tap or let go early asks, with the name and the time; slid off, nothing; Back keeps the reason; yes sends once', async ({ page, context, api }) => {
    await day(page, context, api)
    api.addBooking({ startsAt: istInstant(todayIst(), '16:30') })
    await refreshed(page)
    await page.getByText('Riya Sharma').click()
    await red(page).click()
    await expect(red(page)).toBeDisabled()
    await page.getByLabel('Reason (sent to the customer)').fill(REASON)
    await expect(sheet(page).getByText('Hold for 1 second, or tap once and confirm.')).toBeVisible()
    await ready(page)
    await quiet(page)
    const ask = sheet(page).getByText("Cancel Riya Sharma's booking, 4:30\u00a0PM? They are told now, with your reason.")
    const [x, y] = middle(await red(page).boundingBox())
    await page.touchscreen.tap(x, y)
    await expect(ask).toBeVisible()
    // The lift of that very tap isn't a tap too early on what came: the sheet's edge doesn't light up
    await page.waitForTimeout(100)
    expect(await page.evaluate(() => window.lit)).toBe(0)
    await expect(sheet(page).getByText(`Reason: ${REASON}`)).toBeVisible()
    await ready(page)
    await sheet(page).getByRole('button', { name: 'Back' }).click()
    await expect(page.getByLabel('Reason (sent to the customer)')).toHaveValue(REASON)
    const f = await finger(page)
    await f.down(x, y)
    await page.waitForTimeout(500)
    await f.up()
    await expect(ask).toBeVisible()
    await ready(page)
    await sheet(page).getByRole('button', { name: 'Back' }).click()
    await f.down(x, y)
    await f.move(x, y - 60)
    await page.waitForTimeout(1200)
    await f.up()
    await expect(ask).toHaveCount(0)
    expect(cancels(api)).toHaveLength(0)
    await page.touchscreen.tap(x, y)
    await ready(page)
    await sheet(page).getByRole('button', { name: 'Yes, cancel booking' }).evaluate((b: HTMLButtonElement) => { b.click(); b.click() })
    await expect(page.getByText(TOLD)).toBeVisible()
    expect(cancels(api).map((c) => c.body)).toEqual([{ reason: REASON }])
  })

  test('PM48 two taps on "Cancel booking" near its foot, where "Yes" comes: the question, and nothing is sent', async ({ page, context, api }) => {
    await day(page, context, api)
    api.addBooking({ startsAt: minutesFromNow(60) })
    await refreshed(page)
    for (const part of [0.5, 0.9]) {
      await toCancel(page)
      const b = (await red(page).boundingBox())!
      const at = [b.x + b.width / 2, b.y + b.height * part] as const
      await page.touchscreen.tap(...at)
      await page.waitForTimeout(200)
      // Whatever stands there now, "Yes" is under the finger
      // (asked of the page: Playwright's own look at it would wait until the half second is over)
      const [under, early] = await page.evaluate(([x, y]) => [document.elementFromPoint(x, y)?.closest('button')?.textContent, document.querySelector('[data-opening]') !== null], at)
      if (part === 0.9) expect([under, early]).toEqual(['Yes, cancel booking', true])
      await page.touchscreen.tap(...at)
      await page.waitForTimeout(400)
      await expect(page.locator('#cancel-ask')).toBeVisible()
      expect(cancels(api)).toHaveLength(0)
      await page.keyboard.press('Escape')
      await atRest(page)
    }
  })

  test('PM53 "Yes" is red from its first frame; the question has the focus; the hold’s line is said with the button; "Cancelled." has the focus; nothing jumps while it is sent', async ({ page, context, api }) => {
    await day(page, context, api)
    api.addBooking({ startsAt: minutesFromNow(60) })
    await refreshed(page)
    await toCancel(page)
    await expect(red(page)).toHaveAccessibleDescription('Hold for 1 second, or tap once and confirm.')
    const colours = page.evaluate(() => new Promise<string[]>((done) => {
      const seen: string[] = []
      const look = () => {
        const yes = Array.from(document.querySelectorAll('[role=dialog] button')).find((b) => b.textContent === 'Yes, cancel booking')
        if (yes) seen.push(`${getComputedStyle(yes).color} ${getComputedStyle(yes).backgroundColor}`)
        if (seen.length < 15) requestAnimationFrame(look)
        else done([...new Set(seen)])
      }
      look()
    }))
    await page.touchscreen.tap(...middle(await red(page).boundingBox()))
    expect(await colours).toHaveLength(1)
    await expect(page.locator('#cancel-ask')).toBeFocused()
    await ready(page)
    // A stray Enter answers nothing
    await page.keyboard.press('Enter')
    const go = await hold(context, /\/cancel$/, 'POST')
    const place = async () => [await sheet(page).boundingBox(), await sheet(page).getByRole('heading').first().boundingBox()]
    const before = await place()
    await sheet(page).getByRole('button', { name: 'Yes, cancel booking' }).click()
    await expect(sheet(page).getByRole('button', { name: 'Back' })).toBeDisabled()
    expect(await place()).toEqual(before)
    await expect(sheet(page).getByRole('button', { name: /Problem with this/ })).toHaveCount(0)   // out of use meanwhile
    expect(cancels(api)).toHaveLength(0)
    go()
    await expect(page.getByText(TOLD)).toBeVisible()
    await expect(sheet(page).locator(':focus')).toHaveText(TOLD)
  })

  test('PM54 200% text: the question is in sight from its first line, with the name; no line about holding that nobody sees', async ({ page, context, api }) => {
    await context.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '200%' }))
    await day(page, context, api)
    const a = api.addBooking({ startsAt: minutesFromNow(60), customerName: 'Venkata Lakshmi Narasimha' })
    await page.goto(`/salon/day?open=${a.id as string}`)
    await red(page).click()
    await page.getByLabel('Reason (sent to the customer)').fill(REASON)
    await expect(sheet(page).getByText(/Hold for 1 second/)).toHaveCount(0)
    await ready(page)
    // (with a key: at this size the test browser's page is wider than its window, and its taps land beside what they aim at)
    await red(page).press('Enter')
    const ask = page.locator('#cancel-ask')
    await expect(ask).toBeFocused()
    await quiet(page)
    const [name, room] = await ask.evaluate((p) => {
      const words = document.createRange()
      const text = p.firstChild!
      words.setStart(text, 0)
      words.setEnd(text, text.textContent!.indexOf("'s"))
      const list = p.closest('.overflow-y-auto')!.getBoundingClientRect()
      const r = words.getBoundingClientRect()
      return [[r.top, r.bottom], [list.top, list.bottom]]
    })
    expect(name[0]).toBeGreaterThanOrEqual(room[0] - 1)
    expect(name[1]).toBeLessThanOrEqual(room[1] + 1)
  })

  for (const lang of ['en', 'hi', 'te', 'ta', 'kn', 'mr'] as const)
    test(`PM55 ${lang}, 100% and 130% text, a long name: the hold and its line are both whole, or neither is there`, async ({ page, context, api }) => {
      await context.addInitScript((l) => localStorage.setItem('language', l), lang)
      await signedIn(context, api)
      api.approvedSalon()
      const a = api.addBooking({ startsAt: minutesFromNow(60), customerName: 'Venkata Lakshmi Narasimha' })
      for (const size of ['100%', '130%']) {
        await page.goto(`/salon/day?open=${a.id as string}`)
        await expect(sheet(page)).toBeVisible()
        await page.evaluate((s) => { document.documentElement.style.fontSize = s }, size)
        await sheet(page).locator('button.text-bad').click()
        await page.locator('#cancel-reason').fill(REASON)
        await quiet(page)
        const holds = sheet(page).locator('[data-fill]')
        if (size === '100%') await expect(holds).toHaveCount(1)
        if (await holds.count()) {
          const line = (await sheet(page).locator('button.text-bad + p').boundingBox())!
          const list = (await sheet(page).locator('.overflow-y-auto').boundingBox())!
          expect(line.y + line.height).toBeLessThanOrEqual(list.y + list.height + 1)
        }
        // The question: from its first line, and both answers in sight with it
        await ready(page)
        await sheet(page).locator('button.text-bad').click()
        const ask = page.locator('#cancel-ask')
        await expect(ask).toBeFocused()
        await expect(ask).toBeInViewport({ ratio: 0.99 })
        const list = (await sheet(page).locator('.overflow-y-auto').boundingBox())!
        for (const b of await sheet(page).locator('.overflow-y-auto button').all()) {
          const box = (await b.boundingBox())!
          expect(box.y + box.height).toBeLessThanOrEqual(list.y + list.height + 1)
        }
        expect((await ask.boundingBox())!.y).toBeGreaterThanOrEqual(list.y - 1)
      }
    })

  test('PM56 the keyboard open (380 px left): two letters, and the red button is in sight with what is typed; the hold stays', async ({ page, context, api }) => {
    await day(page, context, api)
    api.addBooking({ startsAt: minutesFromNow(60) })
    await refreshed(page)
    await page.getByText('Riya Sharma', { exact: true }).click()
    await red(page).click()
    await page.setViewportSize({ width: 360, height: 380 })
    const reason = page.getByLabel('Reason (sent to the customer)')
    await reason.pressSequentially('Un')
    await expect(red(page)).toBeInViewport({ ratio: 1 })
    await expect(reason).toBeInViewport({ ratio: 1 })
    await expect(sheet(page).locator('[data-fill]')).toHaveCount(1)
    // Back from the question, the keyboard comes up again
    await page.setViewportSize({ width: 360, height: 640 })
    await page.setViewportSize({ width: 360, height: 380 })
    await expect(red(page)).toBeInViewport({ ratio: 1 })
  })

  test('PM30 held for a second: sent once, one tick, no question; the lift does nothing', async ({ page, context, api }) => {
    await asApp(context)
    await day(page, context, api)
    api.addBooking({ startsAt: minutesFromNow(60) })
    await refreshed(page)
    await toCancel(page)
    const f = await finger(page)
    await f.down(...middle(await red(page).boundingBox()))
    // A refresh with nothing new for this booking, in the middle of it
    await refreshed(page)
    await expect(page.getByText(TOLD)).toBeVisible()
    await f.up()
    await page.waitForTimeout(300)
    await expect(page.getByText(TOLD)).toBeVisible()
    await expect(sheet(page).getByText(/They are told now/)).toHaveCount(0)
    expect(cancels(api)).toHaveLength(1)
    expect(await ticks(page)).toBe(1)
    await expect(sheet(page).locator('[data-tick] svg')).toHaveCount(0)
  })

  test('PM31 the customer cancels during the hold: it stops, nothing is sent; the same when the app is left', async ({ page, context, api }) => {
    await day(page, context, api)
    const a = api.addBooking({ startsAt: minutesFromNow(60) })
    await refreshed(page)
    await toCancel(page)
    const f = await finger(page)
    const at = middle(await red(page).boundingBox())
    await f.down(...at)
    await page.waitForTimeout(300)
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))   // a call comes in
    await page.waitForTimeout(1100)
    await f.up()
    expect(cancels(api)).toHaveLength(0)
    await f.down(...at)
    a.status = 'CANCELLED_BY_CUSTOMER'
    await refreshed(page)
    await expect(sheet(page).getByText(/Cancelled by customer/)).toBeVisible()
    await page.waitForTimeout(1100)
    await f.up()
    expect(cancels(api)).toHaveLength(0)
  })

  test('PM32 held without internet: today’s words, the reason kept, and both ways work again', async ({ page, context, api }) => {
    await day(page, context, api)
    api.addBooking({ startsAt: minutesFromNow(60) })
    await refreshed(page)
    await toCancel(page)
    await context.route(/\/cancel$/, (r) => r.abort('failed'), { times: 1 })
    const f = await finger(page)
    await f.down(...middle(await red(page).boundingBox()))
    await expect(sheet(page).getByRole('alert')).toBeVisible()
    await f.up()
    await expect(page.getByText(TOLD)).toHaveCount(0)
    await expect(page.getByLabel('Reason (sent to the customer)')).toHaveValue(REASON)
    await red(page).click()
    await sheet(page).getByRole('button', { name: 'Yes, cancel booking' }).click()
    await expect(page.getByText(TOLD)).toBeVisible()
    expect(cancels(api)).toHaveLength(1)
  })

  for (const way of ['held', 'tapped'] as const)
    test(`PM42 ${way}, on a slow network: "Back" is off while it is sent, and on again when that fails`, async ({ page, context, api }) => {
      await day(page, context, api)
      api.addBooking({ startsAt: minutesFromNow(60) })
      await refreshed(page)
      await toCancel(page)
      let [go, fail] = [() => {}, true]
      const waits = new Promise<void>((r) => (go = r))
      await context.route(/\/cancel$/, async (r) => {
        if (r.request().method() !== 'POST' || !fail) return r.fallback()
        await waits
        fail = false
        await r.abort('failed')
      })
      const back = sheet(page).getByRole('button', { name: 'Back' })
      const send = async () => {
        if (way === 'tapped') return sheet(page).getByRole('button', { name: 'Yes, cancel booking' }).click()
        const f = await finger(page)
        await f.down(...middle(await red(page).boundingBox()))
        await page.waitForTimeout(1_100)
        await f.up()
      }
      if (way === 'tapped') await red(page).click()
      await expect(back).toBeEnabled()
      await send()
      await expect(back).toBeDisabled()
      // Said too, as the loader is only drawn
      await expect(sheet(page).getByRole('button', { name: way === 'held' ? 'Cancel booking' : 'Yes, cancel booking' }).getByRole('status')).toHaveText('Loading')
      go()
      await expect(sheet(page).getByRole('alert')).toBeVisible()
      await expect(back).toBeEnabled()
      await send()
      await expect(page.getByText(TOLD)).toBeVisible()
      expect(cancels(api)).toHaveLength(1)
    })

  test('PM33 the keyboard, and Enter held down: only ever asks; "Remove animations": no hold, no line about it', async ({ page, context, api }) => {
    await day(page, context, api)
    api.addBooking({ startsAt: minutesFromNow(60) })
    await refreshed(page)
    await toCancel(page)
    await red(page).focus()
    await page.keyboard.down('Enter')
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(150)
      await page.keyboard.down('Enter')   // the key repeats
    }
    await page.keyboard.up('Enter')
    await expect(sheet(page).getByText(/They are told now/)).toBeVisible()
    expect(cancels(api)).toHaveLength(0)
    await sheet(page).getByRole('button', { name: 'Back' }).click()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await forget(page)
    await expect(sheet(page).getByText(/Hold for 1 second/)).toHaveCount(0)
    const f = await finger(page)
    await f.down(...middle(await red(page).boundingBox()))
    await page.waitForTimeout(1200)
    await f.up()
    expect(cancels(api)).toHaveLength(0)
    await page.keyboard.press('Escape')
    await toCancel(page)
    await red(page).click()
    await sheet(page).getByRole('button', { name: 'Yes, cancel booking' }).click()
    await expect(page.getByText(TOLD)).toBeVisible()
    expect(cancels(api)).toHaveLength(1)
    expect(await moved(page)).toBe(0)
  })

  test('PM34 a walk-in in the chair keeps its one tap; a barber has no Cancel', async ({ page, context, api }) => {
    await day(page, context, api)
    api.addBooking({ kind: 'WALK_IN', status: 'IN_SERVICE', startsAt: minutesFromNow(-3), startedAt: minutesFromNow(-3), customerName: null, guestName: 'Sunil', bookingNo: null })
    await refreshed(page)
    await page.getByText('Sunil').click()
    await sheet(page).getByRole('button', { name: 'Cancel walk-in' }).click()
    await page.getByLabel('Reason', { exact: true }).fill('A mistake')
    await expect(sheet(page).getByText(/Hold for 1 second/)).toHaveCount(0)
    await sheet(page).getByRole('button', { name: 'Cancel walk-in' }).click()
    await expect(sheet(page).getByText('Cancelled.', { exact: true })).toBeVisible()
    expect(cancels(api)).toHaveLength(1)
  })

  for (const lang of ['en', 'te'] as const)
    test(`PM35 ${lang}, 130% text at 360 x 640: the red button, its line, the question and Back can all be reached`, async ({ page, context, api }) => {
      await context.addInitScript((l) => {
        localStorage.setItem('language', l)
        document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
      }, lang)
      await signedIn(context, api)
      api.approvedSalon()
      const a = api.addBooking({ startsAt: minutesFromNow(60) })
      await page.goto(`/salon/day?open=${a.id as string}`)
      await sheet(page).locator('button.text-bad').click()
      await page.locator('#cancel-reason').fill(REASON)
      await ready(page)
      const reach = async (n: number) => {
        for (let i = 0; i < n; i++) {
          const b = sheet(page).locator('.overflow-y-auto button').nth(i)
          await b.scrollIntoViewIfNeeded()
          await expect(b).toBeInViewport({ ratio: 0.99 })
          const box = (await b.boundingBox())!
          expect(box.height).toBeGreaterThanOrEqual(48)
          expect(box.x + box.width).toBeLessThanOrEqual(360)
        }
      }
      await reach(2)
      await sheet(page).locator('button.text-bad').click()
      await expect(page.locator('#cancel-ask')).toContainText('Riya Sharma')
      await reach(2)
      expect(cancels(api)).toHaveLength(0)
    })
})

test.describe('"can’t find you" over an open sheet (app): one tap, and that customer’s card is in front with the focus', () => {
  const bar = (page: Page) => page.getByRole('alert').filter({ hasText: "Kiran can't find your salon" }).getByRole('button', { name: /find your salon/ })
  const card = (page: Page) => page.getByRole('region', { name: "Kiran can't find your salon." })
  /** On Today with Riya's booking and Kiran's, who stands outside once it rings. */
  async function start(page: Page, context: BrowserContext, api: MockApi) {
    await asApp(context)
    await day(page, context, api)
    const riya = api.addBooking({ startsAt: minutesFromNow(60) }).startsAt as string
    const id = api.addBooking({ startsAt: minutesFromNow(5), customerName: 'Kiran' }).id as string
    await refreshed(page)
    await expect(page.getByText('Riya Sharma', { exact: true })).toBeVisible()
    return Object.assign(async () => {
      api.sendLost(id)
      await ring(page)
      await expect(bar(page)).toBeVisible()
    }, { riya: new Date(riya).toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }) })
  }
  async function inFront(page: Page) {
    await expect(sheet(page)).toHaveCount(0)
    await expect(card(page)).toBeFocused()
    // Nothing lies over what helps him
    const out = card(page).getByRole('button', { name: "I'm coming out" })
    await expect(out).toBeInViewport({ ratio: 1 })
    expect(await out.evaluate((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) })).toBe(true)
    await expect(bar(page)).toHaveCount(0)
    await atRest(page)
    await expect(card(page)).toBeFocused()
  }

  test('PM49 over a booking, opened from far down a full day', async ({ page, context, api }) => {
    sixty(api)
    const rings = await start(page, context, api)
    await page.getByText('Customer 40', { exact: true }).click()
    await ready(page)
    await rings()
    await bar(page).tap()
    await inFront(page)
  })

  test('PM49 over "Pause bookings"', async ({ page, context, api }) => {
    const rings = await start(page, context, api)
    // One waits already, answered by nobody yet: the row with "Pause bookings" stays where it is when the next one comes
    api.sendLost(api.addBooking({ startsAt: minutesFromNow(7), customerName: 'Meena' }).id as string)
    await refreshed(page)
    await page.getByRole('button', { name: 'Pause bookings' }).click()
    await ready(page)
    await rings()
    await bar(page).tap()
    await expect(sheet(page)).toHaveCount(0)
    await expect(page.locator('#lost')).toBeFocused()
    await expect(card(page)).toBeVisible()
    expect(api.pausedUntil).toBeNull()
    await atRest(page)
  })

  test('PM50 over a half-typed reason: asked first; "no" keeps the sheet and the words, "yes" shows the card; asked once', async ({ page, context, api }) => {
    const rings = await start(page, context, api)
    await toCancel(page, 'Riya Sharma', 'Our staff mem')
    await rings()
    const asked: string[] = []
    page.once('dialog', (d) => { asked.push(d.message()); void d.dismiss() })
    await bar(page).tap()
    await expect.poll(() => asked).toEqual(['Leave without saving? Your changes will be lost.'])
    await expect(page.getByLabel('Reason (sent to the customer)')).toHaveValue('Our staff mem')
    await expect(bar(page)).toBeVisible()
    page.on('dialog', (d) => { asked.push(d.message()); void d.accept() })
    await bar(page).tap()
    await inFront(page)
    expect(asked).toHaveLength(2)
    expect(cancels(api)).toHaveLength(0)
  })

  test('PM50 the same message opened from the phone’s own list: asked too, and kept words stay in front', async ({ page, context, api }) => {
    const rings = await start(page, context, api)
    await toCancel(page, 'Riya Sharma', 'Our staff mem')
    await rings()
    const asked: string[] = []
    page.once('dialog', (d) => { asked.push(d.message()); void d.dismiss() })
    await page.evaluate(() => { history.pushState({}, '', '/salon/day?lost=1'); dispatchEvent(new PopStateEvent('popstate')) })
    await expect.poll(() => asked.length).toBe(1)
    await expect(page.getByLabel('Reason (sent to the customer)')).toHaveValue('Our staff mem')
    await expect(card(page)).not.toBeFocused()
  })

  for (const ends of ['works', 'fails'] as const)
    test(`PM51 while a cancel is being sent, and it ${ends}: nothing is asked, the card is there at once, the cancel is never sent twice`, async ({ page, context, api }) => {
      const rings = await start(page, context, api)
      await toCancel(page)
      let sent = 0
      let go!: () => void
      const waits = new Promise<void>((r) => (go = r))
      await context.route(/\/cancel$/, async (r) => {
        if (r.request().method() !== 'POST') return r.fallback()
        sent++
        await waits
        return ends === 'fails' && sent === 1 ? r.abort('failed') : r.fallback()
      })
      await red(page).click()
      await sheet(page).getByRole('button', { name: 'Yes, cancel booking' }).click()
      await rings()
      page.on('dialog', () => { throw new Error('asked') })
      await bar(page).tap()
      await inFront(page)
      go()
      const told = page.locator('[data-cancel-failed]')
      if (ends === 'works') {
        await expect.poll(() => cancels(api).length).toBe(1)
        await expect(page.getByText('Riya Sharma', { exact: true })).toBeHidden()   // among those that are over
        await expect(told).toHaveCount(0)
        return
      }
      // While he waits outside, nothing else is said; once he is answered, it is
      await page.waitForTimeout(600)
      await expect(told).toHaveCount(0)
      await expect(card(page)).toBeFocused()
      await card(page).getByRole('button', { name: "I'm coming out" }).click()
      await expect(told).toContainText(`Not cancelled: Riya Sharma, ${rings.riya}`)
      await expect(told).toContainText("You're offline or the server can't be reached. Try again.")
      await told.getByRole('button', { name: /Riya Sharma/ }).click()
      await expect(told).toHaveCount(0)
      await expect(sheet(page).getByText(`Reason: ${REASON}`)).toBeVisible()
      await expect(sheet(page).getByRole('alert')).toBeVisible()
      await sheet(page).getByRole('button', { name: 'Yes, cancel booking' }).click()
      await expect(page.getByText(TOLD)).toBeVisible()
      expect([sent, cancels(api).length]).toEqual([2, 1])
    })
})

for (const sheetIs of ['closed', 'open'] as const)
  test(`PM62 a cancel's answer is lost, but the server has cancelled; the sheet is ${sheetIs}: it is done, and nobody is told that it failed`, async ({ page, context, api }) => {
    await day(page, context, api)
    api.addBooking({ startsAt: minutesFromNow(60) })
    await refreshed(page)
    await toCancel(page)
    const go = await hold(context, /\/cancel$/, 'POST')
    api.loseAnswers = 1
    api.loseAnswersOf = /\/cancel$/
    const failures = page.evaluate(() => new Promise<number>((done) => {
      let seen = 0
      const until = performance.now() + 4000
      const look = () => {
        if (document.querySelector('[data-cancel-failed], [role=dialog] [role=alert]')) seen++
        if (performance.now() < until) requestAnimationFrame(look)
        else done(seen)
      }
      look()
    }))
    await red(page).click()
    await sheet(page).getByRole('button', { name: 'Yes, cancel booking' }).click()
    if (sheetIs === 'closed') await page.keyboard.press('Escape')
    go()
    if (sheetIs === 'open') await expect(page.getByText(TOLD)).toBeVisible()
    else await expect(page.getByText('Riya Sharma', { exact: true })).toBeHidden()   // among those that are over
    expect(await failures).toBe(0)
    expect(cancels(api)).toHaveLength(1)
  })

test('PM62 nor could the day be read: told as a failure; back online, the day says it is cancelled, and what was told goes', async ({ page, context, api }) => {
  await day(page, context, api)
  api.addBooking({ startsAt: minutesFromNow(60) })
  await refreshed(page)
  await toCancel(page)
  const go = await hold(context, /\/cancel$/, 'POST')
  api.loseAnswers = 1
  api.loseAnswersOf = /\/cancel$/
  await red(page).click()
  await sheet(page).getByRole('button', { name: 'Yes, cancel booking' }).click()
  await page.keyboard.press('Escape')
  const offline = /v1\/salon\/day\?/
  await context.route(offline, (r) => r.abort('failed'))
  go()
  const told = page.locator('[data-cancel-failed]')
  await expect(told).toContainText('Not cancelled: Riya Sharma')
  await context.unroute(offline)
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await expect(told).toHaveCount(0)
  expect(cancels(api)).toHaveLength(1)
})

for (const ends of ['refused', 'answer lost, but paused', 'no internet'] as const)
  test(`PM63 "can’t find you" closed "Pause bookings" while it was being sent, and then: ${ends}`, async ({ page, context, api }) => {
    await asApp(context)
    await day(page, context, api)
    const id = api.addBooking({ startsAt: minutesFromNow(5), customerName: 'Kiran' }).id as string
    await refreshed(page)
    await page.getByRole('button', { name: 'Pause bookings' }).click()
    await ready(page)
    let off = false
    await context.route(/\/salon\/pause$/, (r) => (off ? r.abort('failed') : r.fallback()))
    const go = await hold(context, /\/salon\/pause$/, 'POST')
    if (ends === 'refused') api.failOnce.set('/salon/pause', { status: 409, code: 'NOT_ALLOWED', message: "You can't do this now.", details: {} })
    if (ends === 'answer lost, but paused') Object.assign(api, { loseAnswers: 1, loseAnswersOf: /salon\/pause$/ })
    await sheet(page).getByRole('button', { name: 'Pause', exact: true }).click()
    api.sendLost(id)
    await ring(page)
    await page.getByRole('alert').filter({ hasText: "Kiran can't find your salon" }).getByRole('button', { name: /find your salon/ }).tap()
    await expect(sheet(page)).toHaveCount(0)
    await expect(page.locator('#lost')).toBeFocused()
    off = ends === 'no internet'
    await page.evaluate(() => {
      const w = window as unknown as { toldOnce: boolean }
      w.toldOnce = false
      new MutationObserver(() => { if (document.querySelector('[data-cancel-failed]')) w.toldOnce = true }).observe(document.body, { subtree: true, childList: true })
    })
    go()
    const told = page.locator('[data-cancel-failed]')
    if (ends === 'answer lost, but paused') {
      // Not for a moment either
      await expect(page.getByText(/^Online bookings paused until/)).toBeVisible()
      await expect(told).toHaveCount(0)
      expect(await page.evaluate(() => (window as unknown as { toldOnce: boolean }).toldOnce)).toBe(false)
      return
    }
    // Not while he waits outside
    await page.waitForTimeout(600)
    await expect(told).toHaveCount(0)
    await expect(page.locator('#lost')).toBeFocused()
    await page.locator('#lost').getByRole('button', { name: "I'm coming out" }).click()
    await expect(told).toContainText('Bookings not paused')
    await expect(page.getByText(/offline or the server/)).toHaveCount(ends === 'no internet' ? 1 : 0)   // said once
    expect(api.pausedUntil).toBeNull()
    // From another tab too: to the button, in sight and with the focus
    if (ends === 'refused') await page.getByRole('link', { name: 'Bookings', exact: true }).click()
    await told.getByRole('button', { name: /Bookings not paused/ }).click()
    await expect(told).toHaveCount(0)
    const pause = page.getByRole('button', { name: 'Pause bookings', exact: true })
    await expect(pause).toBeFocused()
    await expect(pause).toBeInViewport({ ratio: 1 })
  })

/** Riya's booking, its cancel tapped and the sheet closed; fails once `go` is called. */
async function failing(page: Page, context: BrowserContext, name = 'Riya Sharma') {
  await toCancel(page, name)
  let go!: () => void
  const waits = new Promise<void>((r) => (go = r))
  await context.route(/\/cancel$/, async (r) => (r.request().method() === 'POST' ? (await waits, r.abort('failed')) : r.fallback()))
  await red(page).click()
  await sheet(page).getByRole('button', { name: 'Yes, cancel booking' }).click()
  await page.keyboard.press('Escape')
  return go
}

test('PM68 tomorrow’s booking, its cancel fails while today is on the screen: the message names the day', async ({ page, context, api }) => {
  await day(page, context, api)
  const tomorrow = addDays(todayIst(), 1)
  api.addBooking({ startsAt: istInstant(tomorrow, '16:30') })
  await page.goto(`/salon/day?date=${tomorrow}`)
  const go = await failing(page, context)
  await page.getByRole('button', { name: 'Previous day' }).click()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  go()
  const date = new Date(`${tomorrow}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '')
  await expect(page.locator('[data-cancel-failed]')).toContainText(`Not cancelled: Riya Sharma, ${date}, 4:30 PM`)
})

test('PM69 the privacy policy is asked while a failed cancel is told: it doesn’t lie over that screen, and is there again after it', async ({ page, context, api }) => {
  await day(page, context, api)
  api.addBooking({ startsAt: minutesFromNow(60) })
  await refreshed(page)
  ;(await failing(page, context))()
  const told = page.locator('[data-cancel-failed]')
  await expect(told).toBeVisible()
  api.agreed.set(api.user.id as string, api.policyVersion)
  api.policyVersion = '2030-01-05'
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByRole('heading', { name: 'Our privacy policy changed' })).toBeVisible()
  await expect(told).toHaveCount(0)
  const agree = page.getByRole('checkbox')
  if (await agree.count()) await agree.first().check()
  await page.getByRole('button', { name: 'Agree and continue' }).click()
  await expect(told).toBeVisible()
})

for (const lang of ['en', 'hi', 'te', 'ta', 'kn', 'mr'])
  test(`PM70 ${lang}, 100% and 130% text at 360 px, a long name: both failure lines whole, nothing wider than the screen`, async ({ page, context, api }) => {
    const words = JSON.parse(readFileSync(`src/i18n/${lang}/day.json`, 'utf8')) as Record<string, string>
    const name = 'Venkata Lakshmi Narasimha Rao'
    await context.addInitScript((l) => localStorage.setItem('language', l), lang)
    await signedIn(context, api)
    api.approvedSalon()
    api.addBooking({ startsAt: istInstant(addDays(todayIst(), 1), '16:30'), customerName: name })
    await page.goto(`/salon/day?date=${addDays(todayIst(), 1)}`)
    await page.getByText(name, { exact: true }).click()
    await ready(page)
    await context.route(/\/(cancel|pause)$/, (r) => (r.request().method() === 'POST' ? r.fulfill({ status: 409, json: { code: 'WRONG_STATUS', message: 'x' } }) : r.fallback()))
    await sheet(page).getByRole('button', { name: words.cancelBooking }).click()
    await page.locator('#cancel-reason').fill(REASON)
    await quiet(page)
    await sheet(page).getByRole('button', { name: words.cancelBooking }).click()
    const go = await hold(context, /\/cancel$/, 'POST')
    await sheet(page).getByRole('button', { name: words.cancelYes }).click()
    await page.keyboard.press('Escape')
    go()
    const told = page.locator('[data-cancel-failed]')
    const whole = async (line: RegExp | string) => {
      await expect(told).toContainText(line)
      for (const size of ['100%', '130%']) {
        await page.evaluate((s) => { document.documentElement.style.fontSize = s }, size)
        expect(await told.evaluate((e) => {
          const r = e.getBoundingClientRect()
          return [document.documentElement.scrollWidth <= innerWidth, r.left >= 0 && r.right <= innerWidth && r.top >= 0, [...e.querySelectorAll('span, button')].every((x) => x.scrollWidth <= x.clientWidth + 1 || getComputedStyle(x).display === 'inline')]
        }), size).toEqual([true, true, true])
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = '' })
    }
    await whole(words.cancelFailed.split('{customer}')[0] + name)
    await told.getByRole('button').last().click()
    await page.getByRole('button', { name: words.backToToday }).click()
    await page.getByRole('button', { name: words.pauseShort, exact: true }).click()
    await ready(page)
    const paused = await hold(context, /\/pause$/, 'POST')
    await sheet(page).getByRole('button', { name: words.pause, exact: true }).click()
    await page.keyboard.press('Escape')
    paused()
    await whole(words.pauseFailed)
  })

test('PM52 the sheet closed while a cancel is being sent: the same booking opened again shows that it still is; one request; then what became of it', async ({ page, context, api }) => {
  await day(page, context, api)
  api.addBooking({ startsAt: minutesFromNow(60) })
  await refreshed(page)
  await toCancel(page)
  const go = await hold(context, /\/cancel$/, 'POST')
  const sent: string[] = []
  page.on('request', (r) => r.method() === 'POST' && r.url().endsWith('/cancel') && sent.push(r.url()))
  const f = await finger(page)
  await f.down(...middle(await red(page).boundingBox()))
  await page.waitForTimeout(1100)
  await f.up()
  await page.keyboard.press('Escape')
  await atRest(page)
  await page.getByText('Riya Sharma', { exact: true }).click()
  await ready(page)
  await expect(page.getByLabel('Reason (sent to the customer)')).toHaveValue(REASON)
  await expect(red(page)).toHaveAttribute('aria-busy', 'true')
  await expect(red(page).locator('[data-loader]')).toHaveCSS('opacity', '1')
  await expect(sheet(page).getByRole('button', { name: 'Back' })).toBeDisabled()
  await page.touchscreen.tap(...middle(await red(page).boundingBox()))
  await f.down(...middle(await red(page).boundingBox()))
  await page.waitForTimeout(1100)
  await f.up()
  expect(sent).toHaveLength(1)
  go()
  await expect(page.getByText(TOLD)).toBeVisible()
  expect(sent).toHaveLength(1)
  expect(cancels(api)).toHaveLength(1)
})

test.describe('10. "Saved." where the thumb is', () => {
  const save = (page: Page) => page.getByRole('button', { name: 'Save hours' })
  const shown = (page: Page) => save(page).locator('[data-tick]')
  const word = (page: Page) => page.locator('[data-tick] [data-ch="Saved."]')

  test('PM36, PM37 opening hours: loader, tick, itself again, never another size or place; a change during the tick has Save back at once', async ({ page, context, api }) => {
    // Closed on Sundays, the barbers too: opening then is no question
    api.hours = api.hours.filter((d) => d.weekday !== 7)
    for (const s of api.staff) s.hours = (s.hours as { weekday: number }[]).filter((h) => h.weekday !== 7)
    await day(page, context, api)
    await page.goto('/setup/hours')
    await page.getByRole('switch', { name: 'Sun open' }).click()
    await save(page).scrollIntoViewIfNeeded()
    const go = await hold(context, /\/salon\/hours$/, 'PUT')
    const before = await save(page).boundingBox()
    await save(page).evaluate((b: HTMLButtonElement) => { b.click(); b.click() })
    await expect(save(page).locator('[data-loader]')).toHaveCSS('opacity', '1')
    await expect(shown(page)).toHaveCSS('opacity', '0')
    await page.waitForTimeout(1300)
    // Slow: the words are back beside the loader
    await expect(save(page).getByText('Save hours')).toHaveCSS('opacity', '1')
    expect(await save(page).boundingBox()).toEqual(before)
    go()
    await expect(word(page)).toBeVisible()
    await expect(shown(page)).toHaveCSS('opacity', '1')
    // "Saved." came at the top of the page: the button hasn't moved under the thumb
    const after = (await save(page).boundingBox())!
    expect([after.width, after.height]).toEqual([before!.width, before!.height])
    expect(Math.abs(after.y - before!.y)).toBeLessThan(1.5)
    expect(puts(api, '/salon/hours')).toBe(1)
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toHaveCount(1)
    // Sunday again, during the tick
    await page.getByRole('switch', { name: 'Sun open' }).evaluate((b: HTMLButtonElement) => b.click())
    // Because of the change, long before the tick is over by itself (1.5 s)
    await expect(word(page)).toHaveCount(0, { timeout: 500 })
    await expect(save(page).getByText('Save hours')).toHaveCSS('opacity', '1', { timeout: 500 })
    await save(page).click()
    await expect(word(page)).toBeVisible()
    expect(puts(api, '/salon/hours')).toBe(2)
    await expect(word(page)).toHaveCount(0, { timeout: 3000 })
    await expect(save(page).getByText('Save hours')).toHaveCSS('opacity', '1')
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toHaveCount(1)
  })

  test('PM38 refused, or no internet: never a tick', async ({ page, context, api }) => {
    await day(page, context, api)
    await page.goto('/setup/hours')
    await page.getByRole('switch', { name: 'Sun open' }).click()
    api.failOnce.set('/salon/hours', { status: 409, code: 'STAFF_HOURS_OUTSIDE', message: 'x', details: { staff: [{ staffId: 'st1', name: 'Ravi' }] } })
    await save(page).click()
    await expect(page.getByText('Ravi', { exact: true })).toBeVisible()
    await context.route(/\/salon\/hours$/, (r) => (r.request().method() === 'PUT' ? r.abort('failed') : r.fallback()))
    await save(page).click()
    await expect(page.getByRole('alert').first()).toBeVisible()
    await expect(save(page).getByText('Save hours')).toHaveCSS('opacity', '1')
    await expect(word(page)).toHaveCount(0)
  })

  test('PM39 a barber’s name, services and hours: the button says "Saved." and goes; a tap on it meanwhile sends nothing', async ({ page, context, api }) => {
    await day(page, context, api)
    await page.goto('/setup/staff/st1')
    await page.getByLabel('Name', { exact: true }).fill('Ravi Teja')
    const name = page.getByRole('button', { name: 'Save name' })
    await name.evaluate((b: HTMLButtonElement) => { b.click(); b.click() })
    await expect(word(page)).toBeVisible()
    await page.waitForTimeout(900)
    await name.evaluate((b: HTMLButtonElement) => b.click())
    await expect(name).toHaveCount(0)
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toHaveCount(1)
    expect(api.calls.filter((c) => c.method !== 'GET' && /\/staff\/st1$/.test(c.path))).toHaveLength(1)
    await page.getByRole('checkbox', { name: 'Beard trim' }).click()
    const services = page.getByRole('button', { name: 'Save services' })
    await services.click()
    await expect(word(page)).toBeVisible()
    await expect(services).toHaveCount(0)
    // His hours: "Saved." only once the server has said so
    const go = await hold(context, /\/staff\/st1\/hours$/, 'PUT')
    await page.getByRole('button', { name: 'Remove Sat shift' }).first().click()
    const hours = page.getByRole('button', { name: 'Save hours' })
    await hours.click()
    await page.waitForTimeout(400)
    // (asked once, and first: waiting for anything here would wait until a tick that came too early is over)
    expect(await word(page).count()).toBe(0)
    await expect(hours.locator('[data-loader]')).toHaveCSS('opacity', '1')
    go()
    await expect(word(page)).toBeVisible()
    await expect(hours).toHaveCount(0)
  })

  test('PM57 a barber’s name, services, and the own message: "Saved." is seen once and said once, and nothing under it moves, at the save or after it', async ({ page, context, api }) => {
    await day(page, context, api)
    /** How often a place under the button moved, and how many green lines were seen beside a button that says it. */
    const watchUnder = (css: string) => page.evaluate((c) => {
      const w = window as unknown as { tops: number[]; both: number }
      w.tops = []
      w.both = 0
      const look = () => {
        const el = document.querySelector(c)
        if (el) w.tops.push(el.getBoundingClientRect().top + scrollY)
        const line = document.querySelector('[data-saved-line]')
        if (line && line.getBoundingClientRect().height > 10 && document.querySelector('[data-tick] [data-ch]')) w.both++
        requestAnimationFrame(look)
      }
      look()
    }, css)
    const seen = () => page.evaluate(() => { const w = window as unknown as { tops: number[]; both: number }; return { moved: Math.max(...w.tops) - Math.min(...w.tops), both: w.both } })
    const once = async (button: string) => {
      await expect(word(page)).toBeVisible()
      await expect(page.getByRole('button', { name: button })).toHaveCount(0)
      await page.waitForTimeout(200)
      await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toHaveCount(1)
      const box = (await page.locator('[data-saved-line]').boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(48)
    }
    await page.goto('/setup/staff/st1')
    await page.getByLabel('Name', { exact: true }).fill('Ravi Teja')
    await watchUnder('[role=switch]')
    await page.getByRole('button', { name: 'Save name' }).click()
    await once('Save name')
    let is = await seen()
    expect(is.moved).toBeLessThan(2)
    expect(is.both).toBe(0)
    // Typed again: Save has its place back, and the green line isn't true any more
    await page.getByLabel('Name', { exact: true }).fill('Ravi')
    await expect(page.getByRole('button', { name: 'Save name' })).toBeVisible()
    expect((await page.locator('[data-saved-line]').boundingBox())!.height).toBeLessThan(3)
    is = await seen()
    expect(is.moved).toBeLessThan(2)
    await page.goto('/setup/staff/st1')
    await page.getByRole('checkbox', { name: 'Beard trim' }).click()
    await watchUnder('h2')   // "Best at", the card under it
    await page.getByRole('button', { name: 'Save services' }).click()
    await once('Save services')
    is = await seen()
    expect(is.both).toBe(0)
    expect(is.moved).toBeLessThan(2)
    // The own message: its button is the last on the page
    api.onPlan('GROW')
    await page.goto('/salon/own-line')
    await page.getByLabel('Your line').first().fill('Ask for our monsoon offer!')
    const lines = page.getByRole('button', { name: 'Save the lines' })
    await lines.scrollIntoViewIfNeeded()
    const before = (await lines.boundingBox())!
    await watchUnder('h1')
    await lines.click()
    await expect(word(page)).toBeVisible()
    await expect(lines).toHaveCount(0)
    await page.waitForTimeout(200)
    const line = (await page.locator('[data-saved-line]').boundingBox())!
    expect(Math.abs(line.y - before.y)).toBeLessThan(2)
    expect((await seen()).both).toBe(0)
    await expect(page.locator('[data-saved-line]').getByRole('status')).toHaveCount(1)
  })

  test('PM58 booking rules: the button stays under the thumb; the green line comes under it', async ({ page, context, api }) => {
    await day(page, context, api)
    await page.goto('/setup/rules')
    await page.locator('#max-ahead').fill('20')
    const rules = page.getByRole('main').getByRole('button', { name: 'Save', exact: true })
    const before = await rules.boundingBox()
    await rules.click()
    await expect(word(page)).toBeVisible()
    expect(await rules.boundingBox()).toEqual(before)
    await expect(word(page)).toHaveCount(0, { timeout: 3000 })
    expect(await rules.boundingBox()).toEqual(before)
    expect((await page.locator('[data-saved-line]').boundingBox())!.y).toBeGreaterThan(before!.y + before!.height)
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toHaveCount(1)
  })

  test('PM59 two different saves of one barber, the second while the first is on its way: both are saved, nobody else is blamed; somebody else’s change still is', async ({ page, context, api }) => {
    await day(page, context, api)
    await page.goto('/setup/staff/st1')
    await page.getByLabel('Name', { exact: true }).fill('Ravi Teja')
    await page.getByRole('checkbox', { name: 'Beard trim' }).click()
    // The barbers aren't read again before the second save
    const go = await hold(context, /\/salon\/staff\/st1$/, 'PATCH')
    const reads = await hold(context, /\/salon\/staff$/)
    await page.getByRole('button', { name: 'Save name' }).click()
    await page.getByRole('button', { name: 'Save services' }).click()
    go()
    await expect(page.getByRole('button', { name: 'Save services' })).toHaveCount(0, { timeout: 5000 })
    await expect(page.getByText(/changed this page/)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Save name' })).toHaveCount(0)   // saved: it doesn't come back on a slow network
    const ravi = api.staff.find((s) => s.id === 'st1')!
    expect([ravi.name, (ravi.serviceIds as string[]).includes('v2')]).toEqual(['Ravi Teja', false])
    expect(api.calls.filter((c) => c.method !== 'GET' && /\/staff\/st1/.test(c.path))).toHaveLength(2)
    reads()
    await page.goto('/setup/staff/st1')
    await page.getByLabel('Name', { exact: true }).fill('Ravi')
    // On another phone, after this page was read
    Object.assign(ravi, { version: (ravi.version as number) + 1 })
    await page.getByRole('button', { name: 'Save name' }).click()
    await expect(page.getByText(/changed this page/)).toBeVisible()
    await expect(word(page)).toHaveCount(0)
    expect(ravi.name).toBe('Ravi Teja')
  })

  test('PM59 two saves of one barber, and a helper changes him while the second waits, the list read again: both refused, and the helper’s change stays', async ({ page, context, api }) => {
    await day(page, context, api)
    await page.goto('/setup/staff/st1')
    const ravi = api.staff.find((s) => s.id === 'st1')!
    await page.getByLabel('Name', { exact: true }).fill('Ravi Teja')
    await page.getByRole('checkbox', { name: 'Beard trim' }).click()
    const go = await hold(context, /\/salon\/staff\/st1$/, 'PATCH')
    await page.getByRole('button', { name: 'Save name' }).click()
    await page.getByRole('button', { name: 'Save services' }).click()
    Object.assign(ravi, { serviceIds: ['v1'], version: (ravi.version as number) + 1 })
    const read = page.waitForResponse(/\/salon\/staff$/)
    await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
    await read
    go()
    await expect(page.getByText(/changed this page/)).toHaveCount(2)
    await expect(word(page)).toHaveCount(0)
    expect([ravi.name, ravi.serviceIds]).toEqual(['Ravi', ['v1']])
  })

  test('PM40 booking rules, and loyalty switched on: "Saved.", and only then "Switch loyalty off" in that place', async ({ page, context, api }) => {
    await day(page, context, api)
    await page.goto('/setup/rules')
    await page.locator('#max-ahead').fill('20')
    const rules = page.getByRole('main').getByRole('button', { name: 'Save', exact: true })
    // No internet first: Save works again after it
    await context.route(/\/salon\/settings$/, (r) => (r.request().method() === 'GET' ? r.fallback() : r.abort('failed')), { times: 1 })
    await rules.click()
    await expect(page.getByRole('main').getByRole('alert').first()).toBeVisible()
    await expect(word(page)).toHaveCount(0)
    await rules.click()
    await expect(word(page)).toBeVisible()
    await page.goto('/salon/loyalty')
    await page.getByRole('button', { name: 'Switch loyalty off' }).click()
    await sheet(page).getByRole('button', { name: 'Switch off' }).click()
    const on = page.getByRole('button', { name: 'Switch loyalty on' })
    await expect(on).toBeVisible()
    await atRest(page)
    await on.click()
    await expect(word(page)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Switch loyalty off' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Switch loyalty off' })).toBeVisible()
  })
})

test('PM41 the phone on the counter for two refreshes: nothing moves, nothing ticks, the scroll stays', async ({ page, context, api }) => {
  test.setTimeout(110_000)
  await asApp(context)
  sixty(api)
  await day(page, context, api)
  await expect(page.getByText('Customer 60', { exact: true })).toBeAttached()
  await page.evaluate(() => window.scrollTo(0, 2500))
  await atRest(page)
  await page.waitForTimeout(300)
  await forget(page)
  const y = await page.evaluate(() => window.scrollY)
  const reads = api.deltas.length
  api.appointments[59].customerName = 'Changed Meanwhile'
  await expect.poll(() => api.deltas.length, { timeout: 75_000 }).toBeGreaterThanOrEqual(reads + 2)
  await expect(page.getByText('Changed Meanwhile')).toBeAttached()
  expect([await moved(page), await ticks(page), await page.evaluate(() => window.scrollY)]).toEqual([0, 0, y])
})
