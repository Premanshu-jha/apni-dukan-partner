import type { Page } from '@playwright/test'
import { expect, expectOrangePlacement, signedIn, test } from './helpers'
import type { MockApi } from './mockApi'

/* His own photo and own words, checked first (part C contract, part 9). */

const next = (page: Page) => page.getByRole('region', { name: 'For their next visit' })
const sheet = (page: Page) => page.getByRole('dialog', { name: 'My own photo' })
const fits = () => document.documentElement.scrollWidth <= innerWidth
/** A small photo with light and dark in it, as a phone's gallery hands it over. */
async function pick(page: Page) {
  const data = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 600
    c.height = 750
    const g = c.getContext('2d')!
    g.fillStyle = '#e8d8b0'
    g.fillRect(0, 0, 600, 750)
    g.fillStyle = '#7a2430'
    g.fillRect(180, 250, 240, 400)
    return c.toDataURL('image/png').split(',')[1]
  })
  await page.getByLabel('Pick a photo', { exact: true }).setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') })
}

async function choose(page: Page, api: MockApi, kind = 'next-visit') {
  await signedIn(page.context(), api)
  await page.goto(`/salon/cards/${kind}/choose`)
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
})

test('his own photo: the rules, the AI tick, sent, checked, then on', async ({ page, api }) => {
  api.approvedSalon('OWNER', {})
  await choose(page, api)
  await page.getByRole('button', { name: 'My own', exact: true }).click()
  await expect(sheet(page)).toContainText('For a child, ask a parent.')
  await pick(page)
  await expect(page.locator('[data-card="own"] img').first()).toBeVisible()
  await expect(page.getByText('We check it before customers see it. An AI service in the USA helps us. Usually a few minutes.')).toBeVisible()
  await page.getByRole('checkbox', { name: /made with AI/ }).check()
  await expect(page.getByText('Made with AI').first()).toBeVisible()
  expect(await page.evaluate(fits)).toBe(true)
  await expectOrangePlacement(page)
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(next(page)).toContainText('Checking your photo')
  await expect(next(page)).toContainText('Until then your reminder goes with words only.')
  expect(api.cards.saved.at(-1)).toMatchObject({ design: 0, line: null, words: null, madeWithAi: true })
  // The page reads again by itself while it is being checked
  api.cards.decide('NEXT_VISIT')
  await page.reload()
  await expect(next(page)).toContainText('✓ On')
})

test('refused: the reason, the way out, and asking our team', async ({ page, api }) => {
  api.approvedSalon('OWNER', {})
  api.cards.has('NEXT_VISIT')
  await choose(page, api)
  await page.getByRole('button', { name: 'My own', exact: true }).click()
  await pick(page)
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(next(page)).toContainText('Your earlier card stays on till then.')
  api.cards.decide('NEXT_VISIT', { part: 'PICTURE', reason: 'TOO_DARK' })
  await page.reload()
  await expect(next(page)).toContainText("We couldn't use your new photo: it's too dark for us to be sure what it shows.")
  await expect(next(page)).toContainText('Earlier card is on')
  await expectOrangePlacement(page)
  expect(await page.evaluate(fits)).toBe(true)
  await next(page).getByRole('button', { name: 'Is this a mistake? Tell us' }).click()
  await expect(next(page)).toContainText('Our team looks at it, by tomorrow.')
  await next(page).getByRole('button', { name: "Don't use this photo" }).click()
  await expect(next(page)).not.toContainText('Our team looks at it')
})

test('words refused on a first card: write other words; a reason the app does not know', async ({ page, api }) => {
  api.approvedSalon('OWNER', {})
  await choose(page, api)
  await page.getByRole('button', { name: 'Write my own' }).click()
  await page.getByLabel('Your words').fill('Best in town')
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(next(page)).toContainText('Checking your words')
  api.cards.decide('NEXT_VISIT', { part: 'WORDS', reason: 'SOMETHING_NEW' })
  await page.reload()
  await expect(next(page)).toContainText("We couldn't use your words: it isn't right to show on a card.")
  await next(page).getByRole('button', { name: 'Write other words' }).click()
  await expect(page.getByRole('heading', { name: 'For their next visit' })).toBeVisible()
})

test('no network while sending: the photo stays, also after the app is closed, and goes on the next tap', async ({ page, api }) => {
  api.approvedSalon('OWNER', {})
  await choose(page, api)
  await page.getByRole('button', { name: 'My own', exact: true }).click()
  await pick(page)
  await page.getByRole('checkbox', { name: /made with AI/ }).check()
  api.offlineUploads = true
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(page.getByText("Didn't finish sending. Your photo is still here.")).toBeVisible()
  await page.goto('/salon/cards')
  await expect(next(page)).toContainText("Didn't finish sending.")
  api.offlineUploads = false
  await next(page).getByRole('button', { name: 'Send again' }).click()
  await expect(page.locator('[data-card="own"] img').first()).toBeVisible()
  await page.getByRole('button', { name: 'Send again' }).click()
  await expect(next(page)).toContainText('Checking your photo')
  // The AI mark he ticked before the app was closed went with it
  expect(api.cards.saved.at(-1)).toMatchObject({ design: 0, madeWithAi: true })
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('clozest-card-own:')))).toEqual([])
})

test('checking is off: no own photo and no own words, ready cards work', async ({ page, api }) => {
  api.approvedSalon('OWNER', {})
  api.cards.own = 'OFF'
  await choose(page, api)
  await expect(page.getByRole('button', { name: 'Your chair is waiting.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'My own', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Write my own' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(page.getByRole('button', { name: 'Put it on your WhatsApp Status' })).toBeVisible()
})

test('stopped, and the day limit: said plainly, ready cards work', async ({ page, api }) => {
  api.approvedSalon('OWNER', {})
  api.cards.own = 'STOPPED'
  await choose(page, api, 'birthday')
  await expect(page.getByText("Some of your pictures or words couldn't be used. Write to us.").first()).toBeVisible()
  api.cards.own = 'DAY_LIMIT'
  await page.reload()
  await expect(page.getByText('Try again tomorrow.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(page.getByRole('button', { name: 'Done' })).toBeVisible()
})

test('the camera refused in a browser says what to do', async ({ page, api }) => {
  api.approvedSalon('OWNER', {})
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'))
  })
  await choose(page, api)
  await page.getByRole('button', { name: 'My own', exact: true }).click()
  await page.getByRole('button', { name: 'Take a photo' }).click()
  await expect(page.getByRole('dialog')).toContainText(/camera/i)
})

test('a price in his words: said with the way to Offers, the words kept', async ({ page, api }) => {
  api.approvedSalon('OWNER', {})
  await choose(page, api)
  await page.getByRole('button', { name: 'Write my own' }).click()
  await page.getByLabel('Your words').fill('Haircut only ₹99')
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(page.getByRole('alert')).toContainText("Prices don't go on the card.")
  await expect(page.getByRole('button', { name: 'Make an offer' })).toBeVisible()
  await expect(page.getByLabel('Your words')).toHaveValue('Haircut only ₹99')
  expect(await page.evaluate(fits)).toBe(true)
})

test('refused for a price: the reason and Make an offer; a salon not yet live is told when we look', async ({ page, api }) => {
  api.approvedSalon('OWNER', {})
  await choose(page, api)
  await page.getByRole('button', { name: 'My own', exact: true }).click()
  await pick(page)
  api.cards.afterApproval = true
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(next(page)).toContainText('We check it when your salon is live.')
  api.cards.afterApproval = false
  api.cards.decide('NEXT_VISIT', { part: 'PICTURE', reason: 'PRICE' })
  await page.reload()
  await expect(next(page)).toContainText("Customers see your prices on your salon's page.")
  await next(page).getByRole('button', { name: 'Make an offer' }).click()
  await expect(page).toHaveURL(/\/salon\/offers\/new$/)
})
