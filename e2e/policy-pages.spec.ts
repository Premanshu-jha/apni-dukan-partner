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
      await expect(page.getByRole('heading', { name: about.priceFree.replace('{days}', '30') })).toBeVisible()
      await expect(page.getByText(about.priceThen)).toBeVisible()
      await expect(page.getByRole('definition')).toHaveText([/₹499/, /₹999/, /₹1,999/])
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

test('in Tamil at 360 px with 130% text, the number and the email on Contact, each with Copy, fit on the phone', async ({ page }) => {
  await phone(page, 'ta', true)
  await page.goto('/contact')
  await expect(page.getByText('+91 63016 47629').first()).toBeVisible()
  const copy = page.getByRole('button', { name: new RegExp(`^${read('ta', 'ui').copyCopy}`) })
  await expect(copy).toHaveCount(2)
  for (const b of await copy.all()) {
    const box = (await b.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(47.5)
    expect(box.x + box.width).toBeLessThanOrEqual(360)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})
