import { readFileSync } from 'node:fs'
import type { BrowserContext, Page } from '@playwright/test'
import { BarcodeFormat, BinaryBitmap, DecodeHintType, HybridBinarizer, MultiFormatReader, RGBLuminanceSource } from '@zxing/library'
import sharp from 'sharp'
import { MockApi } from './mockApi'
import { atSalon, expect, languageKept, signedIn, test } from './helpers'

/** "Show my QR", the poster at a far-off camera's size, the link on Google, the day of the approval, and how to reach us. */
const LINK = 'https://clozest.in/s/k7m2p9x'

/** Reads the QR as a phone's camera would from a picture `width` pixels wide, without colours. */
async function readQr(png: Buffer, width: number): Promise<string> {
  const { data, info } = await sharp(png).resize({ width }).greyscale().raw().toBuffer({ resolveWithObject: true })
  const reader = new MultiFormatReader()
  reader.setHints(new Map<DecodeHintType, unknown>([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.QR_CODE]]]))
  return reader.decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(new Uint8ClampedArray(data), info.width, info.height)))).getText()
}
const words = (lang: string) => JSON.parse(readFileSync(new URL(`../src/i18n/${lang}/share.json`, import.meta.url), 'utf8')) as Record<string, string>
const past = (page: Page) => page.evaluate(() => [...document.querySelectorAll('main *, [role=dialog] *')].filter((e) => !e.closest('[data-scroll-x], .leaflet-container, .sr-only') && e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 90)))
/** A salon our team is checking, on this phone. */
async function waiting(context: BrowserContext, api: MockApi) {
  await signedIn(context, api)
  await languageKept(context)
  api.shop = MockApi.shopOf({ status: 'PENDING_VISIT', category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5', updatedAt: '2026-12-23T04:42:00Z' })
}

test.describe('"Show my QR"', () => {
  test('one tap from Share: as large as the phone, read by a scanner also small and grey, "Not for payment"; Back, X and Escape close it', async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 720 })
    await atSalon(page, context, api)
    await page.goto('/salon/share')
    await page.getByRole('button', { name: 'Show my QR' }).click()
    const qr = page.getByRole('dialog', { name: 'Shine Unisex Salon' })
    await expect(qr.getByRole('heading')).toBeFocused()
    await expect(qr).toContainText('Kondapur')
    await expect(qr).toContainText('See our prices and free times')
    await expect(qr).toContainText('Not for payment')
    const box = (await qr.getByRole('img', { name: /QR/ }).boundingBox())!
    expect(box.width).toBeGreaterThanOrEqual(320)
    const shot = await page.screenshot()
    expect(await readQr(shot, 720)).toBe(LINK)
    expect(await readQr(shot, 240)).toBe(LINK)   // across the room
    await page.goBack()
    await expect(qr).toHaveCount(0)
    await expect(page).toHaveURL(/\/salon\/share$/)
    await page.getByRole('button', { name: 'Show my QR' }).click()
    await expect(qr.getByRole('heading')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(qr).toHaveCount(0)
    await page.getByRole('button', { name: 'Show my QR' }).click()
    await qr.getByRole('button', { name: 'Close' }).click()
    await expect(qr).toHaveCount(0)
  })

  // What stands on the page behind it can widen everything, the code too, and window.innerWidth grows with it: measured against the phone
  for (const lang of ['en', 'hi', 'te', 'ta', 'kn', 'mr'])
    test(`${lang}: whole on every phone, 320 to 390 px, with ordinary and large text, and read by a scanner; the page and the poster keep inside too`, async ({ page, context, api }) => {
      await context.addInitScript((l) => localStorage.setItem('language', l), lang)
      await signedIn(context, api)
      api.approvedSalon('OWNER')
      await page.setViewportSize({ width: 390, height: 780 })
      await page.goto('/salon/share')
      await expect(page.locator('section img[src^="blob:"]')).toBeVisible({ timeout: 15_000 })   // drawing it takes a slow phone a while
      for (const size of ['100%', '130%'])
        for (const width of [320, 360, 390]) {
          await page.setViewportSize({ width, height: 780 })
          await page.evaluate((s) => { document.documentElement.style.fontSize = s }, size)
          const at = `${width} px, ${size}`
          expect(await page.evaluate(() => document.documentElement.scrollWidth), at).toBeLessThanOrEqual(width)
          const runs = await page.evaluate((w) => [...document.querySelectorAll('main *')].filter((e) => !e.closest('.sr-only, [data-scroll-x]') && e.getBoundingClientRect().right > w + 0.5).map((e) => e.outerHTML.slice(0, 90)), width)
          expect(runs, at).toEqual([])
          await page.locator('button:has(svg)', { hasText: words(lang).showQr }).click()
          const qr = page.getByRole('dialog')
          for (const part of [qr.getByRole('img', { name: /QR/ }), qr.getByRole('button')]) {
            const box = (await part.boundingBox())!
            expect(box.x, at).toBeGreaterThanOrEqual(0)
            expect(box.x + box.width, at).toBeLessThanOrEqual(width)
          }
          await qr.getByRole('img', { name: /QR/ }).scrollIntoViewIfNeeded()
          expect(await readQr(await page.screenshot(), width), at).toBe(LINK)
          await page.keyboard.press('Escape')
          await expect(qr).toHaveCount(0)
          await page.locator('section button:has(img[src^="blob:"])').click()
          const poster = (await qr.getByRole('img').boundingBox())!
          expect(poster.x + poster.width, at).toBeLessThanOrEqual(width)
          await qr.getByRole('img').scrollIntoViewIfNeeded()
          expect(await readQr(await page.screenshot({ scale: 'device' }), width * 2), `poster, ${at}`).toBe(LINK)
          await page.keyboard.press('Escape')
          await expect(qr).toHaveCount(0)
        }
    })

  test('no internet once the screen was open: the code still shows', async ({ page, context, api }) => {
    await atSalon(page, context, api)
    await page.goto('/salon/share')
    await expect(page.getByRole('img', { name: /QR/ })).toBeVisible()
    api.offline = true
    await page.getByRole('button', { name: 'Show my QR' }).click()
    await expect(page.getByRole('dialog').getByRole('img', { name: /QR/ })).toBeVisible()
    expect(await readQr(await page.screenshot(), 412)).toBe(LINK)
  })

  test('a branch of a brand says which branch', async ({ page, context, api }) => {
    await signedIn(context, api)
    api.approvedSalon('OWNER', { level: 'CITY_BRAND', brandName: 'Mint & Rose', branchName: 'AS Rao Nagar' })
    await page.goto('/salon/share?qr=1')
    await expect(page.getByRole('dialog')).toContainText('AS Rao Nagar')
  })

  test('not approved yet: no code to scan, and it says when it comes', async ({ page, context, api }) => {
    await waiting(context, api)
    await page.goto('/salon/share?qr=1')
    await expect(page.getByRole('heading', { name: "Your QR code is ready the day you're approved." })).toBeVisible()
    await expect(page.getByRole('img', { name: /QR/ })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Show my QR' })).toHaveCount(0)
  })
})

test('the poster: its code is read from the whole poster at a phone photo\'s size and as a small grey copy', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon('OWNER', { name: 'శ్రీ వెంకటేశ్వర యూనిసెక్స్ సెలూన్ అండ్ బ్యూటీ పార్లర్' })
  await page.goto('/salon/share')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download poster' }).click()])
  const png = await sharp((await download.path())!).png().toBuffer()
  expect(await readQr(png, 1748)).toBe(LINK)
  expect(await readQr(png, 420)).toBe(LINK)
})

for (const lang of ['en', 'te', 'hi', 'ta', 'kn', 'mr'] as const) {
  test(`the poster in ${lang}, with a short, a long and a Telugu name: every line whole, and the code read back`, async ({ page, context, api }) => {
    // What is really written on the poster, with the fonts it is really drawn in
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      const w = window as unknown as { written: string[] }
      w.written = []
      const fill = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (...a: Parameters<typeof fill>) {
        w.written.push(a[0])
        return fill.apply(this, a)
      }
    }, lang)
    const words = JSON.parse(readFileSync(new URL(`../src/i18n/${lang}/share.json`, import.meta.url), 'utf8')) as Record<string, string>
    await signedIn(context, api)
    for (const name of ['Ravi', 'Sri Venkateswara Unisex Salon and Beauty Parlour', 'శ్రీ వెంకటేశ్వర యూనిసెక్స్ సెలూన్ అండ్ బ్యూటీ పార్లర్']) {
      api.approvedSalon('OWNER', { name })
      await page.goto('/salon/share')
      const [download] = await Promise.all([page.waitForEvent('download'), page.locator('a[download]').click()])
      const written = await page.evaluate(() => (window as unknown as { written: string[] }).written)
      expect(written.filter((x) => x.includes('…')), name).toEqual([])
      for (const line of [name, words.posterScanLook, words.notPayment]) expect(written.join(' ')).toContain(line)
      expect(await readQr(await sharp((await download.path())!).png().toBuffer(), 874)).toBe(LINK)
    }
  })
}

test.describe('waiting for our team, and the day it is approved', () => {
  test('one blue card: nobody can book yet, when it was sent, staff first, the QR later; no yellow bar over it', async ({ page, context, api }) => {
    await waiting(context, api)
    api.staff = []
    await page.goto('/salon/day')
    const card = page.getByRole('region', { name: "We're checking your salon" })
    await expect(card).toContainText("Customers can't book you yet.")
    await expect(card).toContainText('Sent Wed 23 Dec, 10:12 AM')
    await expect(page.getByText('Waiting for approval')).toHaveCount(0)
    await expect(page.getByText("Your QR code is ready the day you're approved.")).toBeVisible()
    // One list: the next step, with "Add me too" for a one-chair barber; no second "Add staff" anywhere
    await expect(page.getByRole('heading', { name: 'While you wait' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add me too' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Add staff' })).toHaveCount(1)
    await expect(page.getByText('No staff added yet')).toHaveCount(0)
    await page.getByRole('link', { name: 'Add staff' }).click()
    await expect(page).toHaveURL(/\/setup\/staff$/)
    // Everywhere else the one line says it
    await expect(page.getByText('Waiting for approval')).toBeVisible()
  })

  test('approved: said once on the phone that waited, one tap to the code; then never again', async ({ page, context, api }) => {
    await waiting(context, api)
    await page.goto('/salon/day')
    await expect(page.getByRole('region', { name: "We're checking your salon" })).toBeVisible()
    api.shop = { ...api.shop!, status: 'APPROVED', addressLocked: true, version: 4 }
    await page.reload()
    const card = page.getByRole('region', { name: 'Shine Unisex Salon is on Clozest.' })
    await expect(card).toContainText('Your QR code is ready.')
    await card.getByRole('button', { name: 'Show my QR' }).click()
    await expect(page.getByRole('dialog', { name: 'Shine Unisex Salon' })).toBeVisible()
    await page.goto('/salon/day')
    await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
    await expect(card).toHaveCount(0)
  })

  test('a salon approved long ago is told nothing', async ({ page, context, api }) => {
    await atSalon(page, context, api)
    await expect(page.getByText(/is on Clozest\.$/)).toHaveCount(0)
  })
})

test.describe('the link on Google', () => {
  test('from Share: copy the link, then three steps to the Website field; no profile yet: how to add the salon first', async ({ page, context, api }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await atSalon(page, context, api)
    await page.goto('/salon/share')
    await page.getByRole('link', { name: /Put your link on Google/ }).click()
    await expect(page).toHaveURL(/\/salon\/google$/)
    await page.getByRole('button', { name: 'Copy link' }).click()
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(LINK)
    await expect(page.getByText('Your Google profile must be verified first.')).toBeVisible()
    await expect(page.locator('main ol').first().getByRole('listitem')).toHaveText([
      /^1?Open your salon on Google/,
      /Tap Edit profile, then WebsiteDo you already have your own website there\? Keep it\.$/,
      /Paste your link and tap SaveGoogle checks it first, so it can take some time to show\.$/,
    ])
    // Never Google's booking link: ours isn't one
    await expect(page.locator('main')).not.toContainText(/booking/i)
    await page.getByRole('button', { name: /No Google profile yet\?/ }).click()
    await expect(page.getByRole('heading', { name: 'Add your salon to Google first' })).toBeVisible()
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page).toHaveURL(/\/salon\/share$/)
  })

  test('copying refused: the link itself is there to mark', async ({ page, context, api }) => {
    await atSalon(page, context, api)
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('no') } } }))
    await page.goto('/salon/google')
    await page.getByRole('button', { name: 'Copy link' }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByText('clozest.in/s/k7m2p9x')).toBeVisible()
  })

  test('a helper or a barber isn\'t sent to the salon\'s Google profile', async ({ page, context, api }) => {
    await atSalon(page, context, api, 'BARBER')
    await page.goto('/salon/share')
    await expect(page.getByRole('button', { name: 'Show my QR' })).toBeVisible()
    await expect(page.getByRole('link', { name: /Put your link on Google/ })).toHaveCount(0)
  })
})

test.describe('how to reach us', () => {
  test('signed out: the number and the email as text to copy, and nothing that calls or opens WhatsApp', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await languageKept(context)
    await page.goto('/contact')
    await expect(page.getByText("Can't sign in? Write or call us with your mobile number, and we'll help.")).toBeVisible()
    await page.getByRole('button', { name: 'Copy: Customer care' }).click()
    await expect(page.getByText('Copied')).toBeVisible()
    expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\s/g, '')).toMatch(/^\+91\d{10}$/)
    await expect(page.locator('a[href^="tel:"], a[href*="wa.me"], a[href^="mailto:"]')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Write to us' })).toHaveCount(0)
  })

  test('signed in: the chat first', async ({ page, context, api }) => {
    await atSalon(page, context, api)
    await page.goto('/contact')
    await expect(page.getByText("Signed in? Write to us in the chat: it's quicker.")).toBeVisible()
    await page.getByRole('link', { name: 'Write to us' }).click()
    await expect(page).toHaveURL(/\/(chat|help)/)
  })
})

for (const lang of ['te', 'hi'] as const) {
  for (const large of [false, true]) {
    test(`${lang} at 360 px${large ? ' with 130% text' : ''}, a long name: the QR, sharing, Google, waiting and Contact run past no edge`, async ({ page, context, api }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await context.addInitScript(([l, big]) => {
        localStorage.setItem('language', l as string)
        if (big) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
      }, [lang, large] as const)
      await signedIn(context, api)
      api.approvedSalon('OWNER', { name: 'శ్రీ వెంకటేశ్వర యూనిసెక్స్ సెలూన్ అండ్ బ్యూటీ పార్లర్', area: 'दिलसुखनगर चैतन्यपुरी कॉलोनी' })
      for (const path of ['/salon/share', '/salon/share?qr=1', '/salon/google', '/contact']) {
        await page.goto(path)
        await expect(page.getByRole('heading').first()).toBeVisible()
        await page.waitForTimeout(300)
        expect(await past(page), path).toEqual([])
      }
      api.shop = { ...api.shop!, status: 'PENDING_VISIT' }
      for (const path of ['/salon/day', '/salon/share']) {
        await page.goto(path)
        await expect(page.getByRole('heading').first()).toBeAttached()
        await page.waitForTimeout(300)
        expect(await past(page), path).toEqual([])
      }
    })
  }
}
