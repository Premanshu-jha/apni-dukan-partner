import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserContext, Locator, Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { expect, signedIn, test } from './helpers'

/**
 * Ananya H1 (21 Dec): the shared bottom sheet has a maximum height and scrolls. On a 360x640 phone with the text at
 * 130% in Telugu, each sheet this round added opens with its top (title) in view, and its last button can be reached.
 */

const words = (lang: string, area: string) => JSON.parse(readFileSync(join(process.cwd(), 'src/i18n', lang, `${area}.json`), 'utf8')) as Record<string, string>

async function tightPhone(page: Page, context: BrowserContext, lang: string) {
  await page.setViewportSize({ width: 360, height: 640 })
  await context.addInitScript((l) => {
    localStorage.setItem('language', l)
    document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
  }, lang)
}

/** The sheet's top is on the screen, the title is in view, and scrolling the sheet brings its last control into view. */
async function topVisibleAndScrollable(dialog: Locator) {
  const box = (await dialog.boundingBox())!
  expect(box.y, 'the sheet runs off the top of the screen').toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(640 + 0.5)
  await expect(dialog.getByRole('heading').first()).toBeInViewport()
  const last = dialog.locator('button, a[href]').last()
  await last.scrollIntoViewIfNeeded()
  await expect(last).toBeInViewport()
  // Scrolling the sheet back up, the title is there again
  await dialog.evaluate((el) => el.scrollTo(0, 0))
  await expect(dialog.getByRole('heading').first()).toBeInViewport()
}

for (const lang of ['te', 'en']) {
  test(`the thank-you message sheet (walk-in), at 360x640 with 130% text in ${lang}: its top is in view and it scrolls`, async ({ page, context, api }) => {
    await tightPhone(page, context, lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    await page.goto('/salon/walk-in')
    await page.getByRole('checkbox').first().check()
    await page.getByRole('button', { name: /Ravi/ }).click()
    await page.getByLabel(words(lang, 'day').walkInPhoneLabel).fill('9848012345')
    await page.getByRole('button', { name: words(lang, 'remind').seeMessages }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading', { name: words(lang, 'remind').msgTitle })).toBeVisible()
    await topVisibleAndScrollable(dialog)
  })

  test(`the inside-photo sheet (sign-up), at 360x640 with 130% text in ${lang}: its top is in view and it scrolls`, async ({ page, context, api }) => {
    await tightPhone(page, context, lang)
    await signedIn(context, api)
    api.shop = MockApi.shopOf({ status: 'DRAFT', category: 'BEAUTY_PARLOUR', staffCount: 'FROM_3_TO_5', level: 'PREMIUM' })
    for (const id of ['f-in1', 'f-in2', 'f-in3']) api.files.push({ id, purpose: 'SHOP_PHOTO', contentType: 'image/jpeg', sizeBytes: 1000, originalName: null, createdAt: new Date().toISOString(), duplicate: false })
    api.insidePhotoIds = ['f-in1', 'f-in2', 'f-in3']
    await page.goto('/register/photos?part=inside')
    await page.getByRole('group').getByRole('button').nth(1).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading', { name: words(lang, 'sign').managePhoto })).toBeVisible()
    await topVisibleAndScrollable(dialog)
  })

  test(`the camera trouble sheet (sign-up), at 360x640 with 130% text in ${lang}: its top is in view and it scrolls`, async ({ page, context, api }) => {
    await tightPhone(page, context, lang)
    await context.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('no', 'NotAllowedError')
      }
    })
    await signedIn(context, api)
    api.shop = MockApi.shopOf({ status: 'DRAFT', shopPhotoFileId: null, category: 'BEAUTY_PARLOUR', staffCount: 'FROM_3_TO_5', level: 'PREMIUM' })
    await page.goto('/register/photos?part=front')
    await page.getByRole('button', { name: words(lang, 'sign').openCamera }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading', { name: words(lang, 'sign').camTitle })).toBeVisible()
    await topVisibleAndScrollable(dialog)
  })

  test(`the microphone sheet (chat), at 360x640 with 130% text in ${lang}: its top is in view and it scrolls`, async ({ page, context, api }) => {
    await tightPhone(page, context, lang)
    await context.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('no', 'NotAllowedError')
      }
    })
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    await page.goto('/help/chat')
    await page.getByRole('button', { name: words(lang, 'chat').speak }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading', { name: words(lang, 'chat').micTitle })).toBeVisible()
    await topVisibleAndScrollable(dialog)
  })
}
