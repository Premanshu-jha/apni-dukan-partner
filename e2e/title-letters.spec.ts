import { expect, signedIn, test } from './helpers'

/**
 * The title in the top bar: no letter loses its bottom (Telugu, Kannada, Tamil, Hindi and Marathi hang lower than English), and the
 * bar is as high as ever, on one line or two. Cut or not is read from the picture: the same with the box's edge cutting and not cutting.
 */
const SCREENS = [
  '/setup/staff', '/setup/staff/st1', '/setup/services', '/setup/hours', '/setup/rules', '/setup/number', '/setup/photos', '/setup/details',
  '/subscription', '/salon/customers', '/salon/ratings', '/salon/offers', '/salon/loyalty', '/salon/closures', '/salon/walk-in', '/team', '/help', '/shop/close',
]
for (const lang of ['te', 'kn', 'ta', 'hi', 'mr'] as const)
  for (const size of [100, 130])
    test(`${lang}, ${size}% text, 360 px: no title in the top bar is cut, and the bar's height is the same on all`, async ({ page, context, api }) => {
      test.slow()
      await page.setViewportSize({ width: 360, height: 640 })
      await context.addInitScript(([l, s]) => {
        localStorage.setItem('language', String(l))
        document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = `${s}%` })
      }, [lang, size])
      await signedIn(context, api)
      api.approvedSalon('OWNER')
      const cut: string[] = []
      const bars = new Set<number>()
      for (const path of SCREENS) {
        await page.goto(path)
        const title = page.locator('.page-title')
        await expect(title).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        const bar = (await page.locator('header').boundingBox())!
        bars.add(Math.round(bar.height))
        const b = (await title.boundingBox())!
        // Two lines at most: longer ones end there on purpose, and what follows isn't "cut"
        const long = await title.evaluate((el) => el.scrollHeight > el.clientHeight + parseFloat(getComputedStyle(el).lineHeight) / 2)
        if (long) continue
        const clip = { x: b.x, y: Math.max(0, bar.y - 4), width: b.width, height: bar.height + 4 }
        const shot = async (overflow: string) => {
          await title.evaluate((el, o) => { el.style.overflow = o }, overflow)
          return page.screenshot({ clip, animations: 'disabled' })
        }
        // Something still loading under the bar changes the picture too: only a difference that comes and goes with the edge is a cut
        const differs = async () => !(await shot('')).equals(await shot('visible'))
        if ((await differs()) && (await differs())) cut.push(`${path} ${await title.textContent()}`)
      }
      expect(cut).toEqual([])
      expect([...bars]).toEqual([Math.round(56 * (size / 100))])
    })

test('Telugu: the folded tip on Today is whole too', async ({ page, context, api }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await context.addInitScript(() => localStorage.setItem('language', 'te'))
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  await page.goto('/salon/day')
  const fold = page.locator('section button[aria-expanded=false]').first()
  const words = fold.locator('.truncate')
  await expect(words).toBeVisible()
  expect((await fold.boundingBox())!.height).toBe(48)
  const b = (await fold.boundingBox())!
  const as = await page.screenshot({ clip: b, animations: 'disabled' })
  // More room inside the cutting edge, at the same place: nothing more may come into sight
  await words.evaluate((el) => { el.style.paddingBlock = '8px'; el.style.marginBlock = '-8px' })
  expect((await page.screenshot({ clip: b, animations: 'disabled' })).equals(as)).toBe(true)
})
