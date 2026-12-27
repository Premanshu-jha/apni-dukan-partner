import { CLOCK_OFFSET_MS, pinClock } from './clock'   // the fixed clock first, before anything reads the time
import { test as base, expect, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { FakeMap } from './fakeMap'
import { MockApi, type Role } from './mockApi'

/**
 * Every test gets its own fake backend, attached to the browser context, and fails if the page's
 * Content-Security-Policy blocked anything (`vite preview` sends the production headers, so the tests run under it).
 */
export const test = base.extend<{ api: MockApi; map: FakeMap; cspClean: void; orangePlacement: void }>({
  // A sheet takes no tap in its first half second (ui.tsx Scrim). A person hasn't found the button by then; Playwright has: it waits
  page: async ({ page }, use) => {
    await page.addLocatorHandler(page.locator('[data-opening]'), async () => {})
    await use(page)
  },
  api: async ({ context }, use) => {
    // The page's clock is the test's: 11 am India time on the fixed day (clock.ts)
    await context.addInitScript(pinClock, CLOCK_OFFSET_MS)
    const api = new MockApi()
    await api.attach(context)
    await use(api)
  },
  // Google's map, answered here on every test: nothing of it is fetched, and no key is needed
  map: [
    async ({ context }, use) => {
      const map = new FakeMap()
      await map.attach(context)
      await use(map)
    },
    { auto: true },
  ],
  cspClean: [
    async ({ context }, use) => {
      const blocked: string[] = []
      context.on('console', (m) => {
        if (/Content Security Policy/i.test(m.text())) blocked.push(m.text())
      })
      await use()
      expect(blocked, 'blocked by the Content-Security-Policy').toEqual([])
    },
    { auto: true },
  ],
  // Where each orange goes (design-spec "Where each orange goes"), checked on the screen every test ends on; specs call
  // expectOrangePlacement(page) on the screens the rules name
  orangePlacement: [
    async ({ context }, use) => {
      await use()
      for (const page of context.pages()) await expectOrangePlacement(page, { soft: true })
    },
    { auto: true },
  ],
})
export { expect }

/**
 * Where each orange goes (design-spec "Where each orange goes"), on the screen as it is now: at most one element filled
 * with the main orange (action #f58a07) on top, the light orange (accent #ffbe7b) never filling anything bigger than an
 * 18 px badge, and only navy text on it. `soft`: report and carry on (the end-of-test check).
 */
export async function expectOrangePlacement(page: Page, { soft = false }: { soft?: boolean } = {}) {
  if (page.isClosed() || !page.url().startsWith('http')) return
  const found = await page
    .evaluate(async () => {
      // A button on its way from orange to outlined (150 ms) counts as what it becomes
      await Promise.all(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished.catch(() => {})))
      const onTop = (el: Element) => {
        const r = el.getBoundingClientRect()
        if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false
        const x = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1)
        const y = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1)
        const hit = document.elementFromPoint(x, y)
        return hit !== null && (hit === el || el.contains(hit))
      }
      const all = Array.from(document.querySelectorAll('body *'))
      const label = (el: Element) => (el.textContent ?? '').trim().slice(0, 40) || el.tagName
      // A pair of equal choices marked data-orange-pair (the kirana counter's Cash and UPI) is one action
      // (only marked pairs are merged: two unmarked buttons with the same words still count twice)
      const fills = all.filter((el) => getComputedStyle(el).backgroundColor === 'rgb(245, 138, 7)' && onTop(el))
      const pairs = new Set(fills.filter((el) => el.hasAttribute('data-orange-pair')).map((el) => `the pair "${el.getAttribute('data-orange-pair')}"`))
      const main = [...fills.filter((el) => !el.hasAttribute('data-orange-pair')).map(label), ...pairs]
      const bigLight = all
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return getComputedStyle(el).backgroundColor === 'rgb(255, 190, 123)' && (r.width > 40 || r.height > 18) && onTop(el)
        })
        .map(label)
      // Peach is never behind white or light text: anything on it is navy (rgb 10, 31, 68)
      const lightOnPeach = all
        // (a dot under 12 px carries only screen-reader text, never visible letters)
        .filter((el) => getComputedStyle(el).backgroundColor === 'rgb(255, 190, 123)' && el.getBoundingClientRect().height >= 12 && (el.textContent ?? '').trim() !== '' && getComputedStyle(el).color !== 'rgb(10, 31, 68)')
        .map(label)
      return { main, bigLight, lightOnPeach }
    })
    .catch(() => null)
  if (!found) return
  const check = soft ? expect.soft : expect
  check(found.main.length, `more than one main-orange fill on ${page.url()}: ${found.main.join(' | ')}`).toBeLessThanOrEqual(1)
  check(found.bigLight, `light orange used as a large fill on ${page.url()}`).toEqual([])
  check(found.lightOnPeach, `light text on the light orange on ${page.url()}`).toEqual([])
}


/**
 * Starts the test already signed in with a complete profile. `registering`: what "What do you run?" was answered
 * with on this phone (a salon unless said otherwise, as the salon tests start at step 1; null: not answered yet).
 */
export async function signedIn(
  context: BrowserContext,
  api: MockApi,
  registering: 'SALON' | 'KIRANA' | null = 'SALON',
  /** "Before you start" already answered "I'm at my shop" (the tests that start at step 1); false: not yet. */
  ready = registering !== null,
) {
  api.user = MockApi.completeUser()
  const session = api.savedSession()
  await context.addInitScript(([s, kind, userId, atShop]) => {
    // Once per test (shared by all its tabs), so a reload or a second tab doesn't put the old token back.
    if (localStorage.getItem('e2e.seeded')) return
    localStorage.setItem('e2e.seeded', '1')
    localStorage.setItem('adp.session', s as string)
    if (kind) localStorage.setItem('adp.registerKind', JSON.stringify({ userId, kind }))
    if (atShop) localStorage.setItem('adp.registerReady', JSON.stringify({ userId }))
  }, [session, registering, api.user.id, ready] as const)
}

/**
 * A language already chosen on this phone (English), so the language offer at the top of the tabs isn't open: what a
 * returning person sees. Without it, the offer is the first thing on Today and the guide's cards wait for it.
 */
export async function languageKept(context: BrowserContext) {
  await context.addInitScript(() => {
    if (!localStorage.getItem('language')) localStorage.setItem('language', 'en')
  })
}

/** Signed in as someone in an approved salon, on the day board. */
export async function atSalon(page: Page, context: BrowserContext, api: MockApi, role: Role = 'OWNER') {
  await signedIn(context, api)
  api.approvedSalon(role)
  await page.goto('/salon/day')
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
}

/** A button tapped too early isn't grey: what it still needs is marked and gets the focus, and a line says so. */
export async function asksFirst(page: Page, button: Locator) {
  await button.click()
  await expect(page.getByRole('alert').filter({ hasText: 'Do this first.' })).toBeVisible()
}

/** A tiny real JPEG, for the photo pickers. */
export const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
)

/**
 * The browser reads a picked video's length from its file; the tests' videos are only a header, so the length is
 * stubbed: any video given a blob: address reports `seconds` (window.__videoSeconds, changeable mid-test).
 */
export async function stubVideoLength(context: BrowserContext, seconds = 30) {
  await context.addInitScript((s) => {
    const w = window as unknown as { __videoSeconds: number }
    w.__videoSeconds = s
    const src = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src')!
    Object.defineProperty(HTMLMediaElement.prototype, 'src', {
      configurable: true,
      get() {
        return src.get!.call(this)
      },
      set(value: string) {
        if (typeof value === 'string' && value.startsWith('blob:')) {
          Object.defineProperty(this, 'duration', { configurable: true, get: () => w.__videoSeconds })
          // NaN: a file whose length can't be read (the browser gives up with an error)
          const event = Number.isNaN(w.__videoSeconds) ? 'error' : 'loadedmetadata'
          setTimeout(() => (this as HTMLMediaElement).dispatchEvent(new Event(event)), 0)
          return
        }
        src.set!.call(this, value)
      },
    })
  }, seconds)
}

/** A video file's first bytes as a phone's MP4 starts (an "ftyp" box); the rest doesn't matter to the tests. */
export function fakeMp4(size = 4096): Buffer {
  const bytes = Buffer.alloc(size, 7)
  bytes.writeUInt32BE(0x20, 0)
  bytes.write('ftypisom', 4, 'latin1')
  return bytes
}

/**
 * A stand-in for Razorpay's checkout (window.Razorpay, which the app uses before loading the real script): a dialog
 * showing the name, description and colour it was opened with, and buttons to approve (signs the answer as the fake
 * backend expects: "sig:<payment>|<subscription>"), make the payment fail, or close it. The options it was opened
 * with are kept in window.__rzpOpened.
 */
export async function fakeRazorpay(context: BrowserContext) {
  await context.addInitScript(() => {
    type Options = Record<string, unknown> & { subscription_id?: string; order_id?: string; handler: (a: unknown) => void; modal: { ondismiss: () => void }; theme: { color: string } }
    const w = window as unknown as { Razorpay: unknown; __rzpOpened: Options[] }
    w.__rzpOpened = []
    w.Razorpay = class {
      private failed: Array<(e: unknown) => void> = []
      constructor(private o: Options) {}
      on(event: string, fn: (e: unknown) => void) {
        if (event === 'payment.failed') this.failed.push(fn)
      }
      open() {
        w.__rzpOpened.push(this.o)
        const box = document.createElement('div')
        box.setAttribute('role', 'dialog')
        box.setAttribute('aria-label', 'Razorpay checkout')
        box.dataset.color = this.o.theme.color
        // Over the page, as Razorpay's own sheet (the page may be taller than the screen)
        box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;background:#fff;color:#000;padding:12px'
        const title = document.createElement('p')
        title.textContent = `${String(this.o.name)} · ${String(this.o.description)}`
        box.appendChild(title)
        const button = (label: string, fn: () => void) => {
          const b = document.createElement('button')
          b.textContent = label
          b.onclick = fn
          box.appendChild(b)
        }
        if (this.o.order_id) {
          // A one-off payment (an order: an upgrade's difference)
          button('Pay', () => {
            box.remove()
            this.o.handler({ razorpay_payment_id: 'pay_e2e_order', razorpay_order_id: this.o.order_id, razorpay_signature: `sig:pay_e2e_order|${this.o.order_id}` })
          })
        } else {
          button('Approve with UPI PIN', () => {
            box.remove()
            this.o.handler({ razorpay_payment_id: 'pay_e2e', razorpay_subscription_id: this.o.subscription_id, razorpay_signature: `sig:pay_e2e|${this.o.subscription_id}` })
          })
        }
        button('Make it fail', () => this.failed.forEach((fn) => fn({ error: { description: 'Your bank declined it.' } })))
        button('Close checkout', () => {
          box.remove()
          this.o.modal.ondismiss()
        })
        document.body.appendChild(box)
      }
    }
  })
}

/**
 * Takes a photo with the app's own camera (Chromium's made-up one): opens it with `open`, waits for the picture, taps
 * the shutter and keeps it, whatever the phone's check said (the made-up picture may read as shaky).
 */
export async function takePhoto(page: Page, open: Locator) {
  await open.click()
  const camera = page.getByRole('dialog').last()
  const shutter = camera.getByRole('button', { name: 'Take the photo' })
  await expect(shutter).toBeEnabled()
  await shutter.click()
  await camera.getByRole('button', { name: /^(Use this photo|Use it anyway)$/ }).click()
  await expect(camera).toBeHidden()
}

/**
 * Records the salon video in the app: Start recording, `seconds` pass on the page's clock (Date.now jumps; the camera
 * runs for real), Stop and Keep this video. At 45 seconds or more it stops by itself.
 */
export async function recordVideo(page: Page, seconds = 30, { opened = false } = {}) {
  // The test clock (page.clock) stands for the seconds of filming: the length is exact, however slow this machine is.
  // A test that installed its own clock first keeps it.
  const installed = await page.clock.install().then(() => true, () => false)
  if (!opened) await page.getByRole('button', { name: 'Start recording' }).click()
  const recorder = page.getByRole('dialog', { name: 'A short video for our team' })
  // The clock stands still while filming, so it never runs at real speed (a slow runner could round 30 seconds up to 31):
  // it moves only by fastForward below. The page needs its timers again once Stop is tapped.
  if (installed) await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000))
  await recorder.getByRole('button', { name: 'Start recording' }).click()
  await expect(recorder.getByRole('button', { name: 'Stop' })).toBeVisible()
  await page.clock.fastForward(seconds * 1000)
  if (seconds < 45) {
    await expect(recorder.getByRole('button', { name: 'Stop' })).not.toHaveAttribute('aria-disabled', 'true')
    await recorder.getByRole('button', { name: 'Stop' }).click()
  }
  if (installed) await page.clock.resume()
  await recorder.getByRole('button', { name: 'Keep this video' }).click()
  await expect(recorder).toBeHidden()
}

/** After the pin is placed: "Is this your door?", asked every time before it can be saved. */
export const myDoor = (page: Page) => page.getByRole('button', { name: 'Yes, this is my door' }).click()
