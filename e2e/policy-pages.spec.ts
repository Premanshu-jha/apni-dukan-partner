import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './helpers'

type Texts = Record<string, string>
const read = (lang: string, area: string) => JSON.parse(readFileSync(`src/i18n/${lang}/${area}.json`, 'utf8')) as Texts

/** A first-time visitor's phone: this language picked, and Android's font size at 130% when `big`. */
async function phone(page: Page, lang: string, big: boolean) {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.context().addInitScript(
    ({ lang, big }) => {
      localStorage.setItem('language', lang)
      if (big) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    },
    { lang, big },
  )
}

/** Nothing on the page runs past the phone's right edge, and no element is wider than what holds it. */
async function nothingOverflows(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  const wide = await page.evaluate(() =>
    Array.from(document.querySelectorAll('main *, article *, section *'))
      .filter((el) => (el as HTMLElement).offsetParent !== null && el.scrollWidth - el.clientWidth > 1 && getComputedStyle(el).overflowX === 'visible')
      .map((el) => `${el.tagName} ${(el.textContent ?? '').slice(0, 40)}`),
  )
  expect(wide).toEqual([])
}

for (const lang of ['en', 'te', 'hi']) {
  for (const big of [false, true]) {
    test(`the policy pages in ${lang}${big ? ' at 130% text' : ''}: the new words, nothing past the edge at 360 px`, async ({ page }) => {
      await phone(page, lang, big)
      const about = read(lang, 'about')
      const privacy = read(lang, 'privacy')
      await page.goto('/about')
      await expect(page.getByText(about.priceLine.replace('{start}', '499').replace('{grow}', '999').replace('{pro}', '1,999').replace('{days}', '30'))).toBeVisible()
      await expect(page.getByText(about.priceChange)).toBeVisible()
      await expect(page.getByText(about.priceNoGst)).toBeVisible()
      await nothingOverflows(page)
      await page.screenshot({ path: `test-results/policy/partner-about-${lang}${big ? '-130' : ''}.png`, fullPage: true })

      await page.goto('/privacy')
      await expect(page.getByText(privacy.ownerSees)).toBeVisible()
      await expect(page.getByText(privacy.customers)).toBeVisible()
      await nothingOverflows(page)
      await page.screenshot({ path: `test-results/policy/partner-privacy-${lang}${big ? '-130' : ''}.png`, fullPage: true })

      // Terms and Refunds are English only, whatever the language
      await page.goto('/terms')
      await expect(page.getByText(/Clozest Start ₹499 a month, Clozest Grow ₹999 a month or Clozest Pro ₹1,999 a month/)).toBeVisible()
      await nothingOverflows(page)
      await page.screenshot({ path: `test-results/policy/partner-terms-${lang}${big ? '-130' : ''}.png`, fullPage: true })

      await page.goto('/refunds')
      await expect(page.getByRole('heading', { name: 'Changing plan' })).toBeVisible()
      await expect(page.getByText("Paid through Google Play? Cancel in the Play Store (Subscriptions).")).toBeVisible()
      await nothingOverflows(page)
      await page.screenshot({ path: `test-results/policy/partner-refunds-${lang}${big ? '-130' : ''}.png`, fullPage: true })
    })
  }
}

test('in Tamil at 360 px with 130% text, "Call us" and "WhatsApp us" fit inside their buttons, on at most two lines each', async ({ page }) => {
  await phone(page, 'ta', true)
  const help = read('ta', 'help')
  await page.goto('/contact')
  const call = page.getByRole('link', { name: help.callUs })
  const whatsapp = page.getByRole('link', { name: help.whatsappUs })
  await expect(call).toBeVisible()
  for (const button of [call, whatsapp]) {
    const box = await button.evaluate((a) => {
      const r = a.getBoundingClientRect()
      const style = getComputedStyle(a)
      // The words' own box (the text, not the icon), against the button's box inside its padding
      const range = document.createRange()
      range.selectNodeContents(a.lastChild as Node)
      const words = range.getBoundingClientRect()
      return {
        left: r.left,
        right: r.right,
        own: a.scrollWidth - a.clientWidth,
        intoPaddingRight: words.right - (r.right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth)),
        intoPaddingLeft: r.left + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth) - words.left,
        lines: Math.round(words.height / parseFloat(style.lineHeight)),
      }
    })
    expect(box.own, 'the words run out of the button').toBeLessThanOrEqual(1)
    expect(box.intoPaddingRight, 'the words run into the right padding').toBeLessThanOrEqual(0.5)
    expect(box.intoPaddingLeft, 'the words run into the left padding').toBeLessThanOrEqual(0.5)
    expect(box.lines, 'the words break onto more than two lines').toBeLessThanOrEqual(2)
    expect(box.left).toBeGreaterThanOrEqual(0)
    expect(box.right).toBeLessThanOrEqual(360)
  }
  await expect(call).toHaveText(help.callUs)
  await expect(whatsapp).toHaveText(help.whatsappUs)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await call.screenshot({ path: 'test-results/policy/partner-help-buttons-ta-130.png' })
  await page.getByRole('region', { name: read('ta', 'help').talkToUs }).first().screenshot({ path: 'test-results/policy/partner-help-ta-130.png' })
})

test('in English at 360 px, "Call us" and "WhatsApp us" stay side by side', async ({ page }) => {
  await phone(page, 'en', false)
  await page.goto('/contact')
  const call = await page.getByRole('link', { name: 'Call us' }).boundingBox()
  const whatsapp = await page.getByRole('link', { name: 'WhatsApp us' }).boundingBox()
  expect(Math.abs(call!.y - whatsapp!.y)).toBeLessThanOrEqual(1)
  expect(whatsapp!.x).toBeGreaterThan(call!.x + call!.width)
})
