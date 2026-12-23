import type { Page } from '@playwright/test'
import { expect, signedIn, test } from './helpers'
import type { MockApi } from './mockApi'

/* The screen review of 23 Dec (M1 to M11, L2 to L9): each finding, shown not to happen. */

const next = (page: Page) => page.getByRole('region', { name: 'For their next visit' })
const sheet = (page: Page) => page.getByRole('dialog', { name: 'My own photo' })
const words = (page: Page) => page.getByLabel('Your words')
const number = (page: Page) => page.getByRole('switch', { name: 'Show my number' })
const link = { site: 'INSTAGRAM' as const, page: 'PAGE' as const, url: 'https://www.instagram.com/newlook/' }

async function open(page: Page, api: MockApi, path = '/salon/cards/next-visit/choose') {
  await signedIn(page.context(), api)
  await page.goto(path)
}
async function pick(page: Page) {
  const data = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 600
    c.height = 750
    const g = c.getContext('2d')!
    g.fillStyle = '#e8d8b0'
    g.fillRect(0, 0, 600, 750)
    return c.toDataURL('image/png').split(',')[1]
  })
  await page.getByLabel('Pick a photo', { exact: true }).setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') })
}

test.beforeEach(async ({ page, api }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  api.approvedSalon('OWNER', {})
})

test('refused words: written again with everything else still chosen', async ({ page, api }) => {
  await open(page, api)
  await page.getByRole('button', { name: /, 4 of/ }).click()
  await page.getByRole('button', { name: 'Write my own' }).click()
  // L2: the box has the focus and is above the button bar
  await expect(words(page)).toBeFocused()
  await words(page).fill('Better than Style Point')
  await number(page).click()
  await page.getByRole('button', { name: /Add your video or page link/ }).click()
  await page.getByLabel('Your link or Instagram name').fill('@newlook')
  await page.getByRole('button', { name: 'Use this link' }).click()
  // M7: after the link sheet the link's row has the focus
  await expect(page.getByRole('heading', { name: 'Under the card' })).toBeFocused()
  await page.getByRole('button', { name: 'Use this', exact: true }).click()
  await expect(next(page)).toContainText('Checking your words')
  api.cards.decide('NEXT_VISIT', { part: 'WORDS', reason: 'OTHER_SALON' })
  await page.reload()
  await next(page).getByRole('button', { name: 'Write other words' }).click()
  await expect(words(page)).toHaveValue('Better than Style Point')
  await expect(words(page)).toBeFocused()
  await expect(page.getByRole('button', { name: /, 4 of/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(number(page)).toBeChecked()
  await expect(page.getByText('instagram.com/newlook')).toBeVisible()
})

test('a refused photo: My own stays picked with its words and switches, and the sheet with both drawings is open', async ({ page, api }) => {
  await open(page, api)
  await page.getByRole('button', { name: 'My own', exact: true }).click()
  // M11: the good and the bad drawing, with their words
  await expect(sheet(page).locator('figure img')).toHaveCount(2)
  await expect(sheet(page)).toContainText('Too dark, too far')
  await pick(page)
  await page.getByRole('button', { name: 'Write my own' }).click()
  await words(page).fill('Come and see the new chairs')
  await number(page).click()
  await page.getByRole('button', { name: 'Use this', exact: true }).click()
  // M5: his words are under his photo on the list too
  await expect(next(page)).toContainText('Come and see the new chairs')
  api.cards.decide('NEXT_VISIT', { part: 'PICTURE', reason: 'TOO_DARK' })
  await page.reload()
  await next(page).getByRole('button', { name: 'Pick another photo' }).click()
  await expect(sheet(page)).toBeVisible()
  await sheet(page).getByRole('button', { name: 'Close' }).last().click()
  await expect(page.getByRole('button', { name: 'My own', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(words(page)).toHaveValue('Come and see the new chairs')
  await expect(number(page)).toBeChecked()
})

test('today’s limit is said before a photo is taken or a word typed; a no at the end stands above the button', async ({ page, api }) => {
  api.cards.own = 'DAY_LIMIT'
  await open(page, api)
  await page.getByRole('button', { name: 'My own', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
  await expect(page.getByLabel('Pick a photo', { exact: true })).not.toBeFocused()
  await expect(page.getByRole('dialog')).not.toContainText('Take a photo')
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Write my own' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect(words(page)).toHaveCount(0)
  api.cards.own = 'YES'
  await page.reload()
  await page.getByRole('button', { name: 'Write my own' }).click()
  await words(page).fill('New chairs today')
  api.cards.own = 'STOPPED'
  await page.getByRole('button', { name: 'Use this', exact: true }).click()
  await expect(page.getByRole('alert')).toBeInViewport()
  await expect(words(page)).toHaveValue('New chairs today')
})

test('Make an offer and back: nothing he chose is lost; left closed halfway, the list says a card was started', async ({ page, api }) => {
  await open(page, api)
  await page.getByRole('button', { name: 'Write my own' }).click()
  await words(page).fill('Haircut only ₹99 for my dear friends')
  await number(page).click()
  await page.getByRole('button', { name: 'Use this', exact: true }).click()
  await expect(words(page)).toBeFocused()
  await page.getByRole('button', { name: 'Make an offer' }).click()
  await expect(page).toHaveURL(/offers\/new/)
  await page.goBack()
  await expect(words(page)).toHaveValue('Haircut only ₹99 for my dear friends')
  await expect(number(page)).toBeChecked()
  // L9: without a photo too
  await page.goto('/salon/cards')
  await expect(next(page)).toContainText('You started a new card.')
  await next(page).getByRole('button', { name: 'Finish it' }).click()
  await expect(words(page)).toHaveValue('Haircut only ₹99 for my dear friends')
})

test('a photo that did not send says so only while his own photo is picked', async ({ page, api }) => {
  await open(page, api)
  await page.getByRole('button', { name: 'My own', exact: true }).click()
  await pick(page)
  api.offlineUploads = true
  await page.getByRole('button', { name: 'Use this', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Send again' })).toBeVisible()
  await page.getByRole('button', { name: /, 1 of/ }).click()
  await expect(page.getByRole('button', { name: 'Send again' })).toHaveCount(0)
  await expect(page.getByText("Didn't finish sending")).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Use this', exact: true })).toBeVisible()
})

test('a salon photo that never arrives does not hold the drawn cards back', async ({ page, api }) => {
  api.cards.photos = [{ fileId: 'f-shop', url: 'http://api.test/never.jpg', front: true }]
  await signedIn(page.context(), api)
  await page.route('**/never.jpg', () => {})
  await page.goto('/salon/cards/next-visit/choose')
  await expect(page.getByRole('button', { name: 'Use this', exact: true })).toBeVisible({ timeout: 6000 })
})

test('with our team: no wheel; answered, the focus goes to the card’s name', async ({ page, api }) => {
  api.cards.has('NEXT_VISIT')
  await open(page, api)
  await page.getByRole('button', { name: 'My own', exact: true }).click()
  await pick(page)
  await page.getByRole('button', { name: 'Use this', exact: true }).click()
  await expect(next(page).locator('.animate-spin')).toHaveCount(1)
  api.cards.decide('NEXT_VISIT', { part: 'PICTURE', reason: 'COPIED' })
  await page.reload()
  await next(page).getByRole('button', { name: 'Is this a mistake? Tell us' }).click()
  await expect(next(page)).toContainText('With our team')
  await expect(next(page).locator('.animate-spin')).toHaveCount(0)
  await expect(next(page).getByText('For their next visit', { exact: true })).toBeFocused()
})

test('stopping a card with his number on it says so, with the switch there', async ({ page, api }) => {
  api.cards.has('NEXT_VISIT', { showPhone: true })
  await open(page, api, '/salon/cards/next-visit')
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  const stop = page.getByRole('dialog')
  await expect(stop).toContainText('Cards already sent keep your number.')
  await stop.getByRole('switch', { name: 'Show my number' }).click()
  await expect(stop).toContainText('Your number is off, on old cards too.')
  // Only the number is changed, by its own call: nothing is saved again
  expect(api.cards.kept.NEXT_VISIT.card).toMatchObject({ showPhone: false })
  expect(api.cards.saved).toEqual([])
})

test('a stopped card can be changed first, and does not say when it is sent', async ({ page, api }) => {
  api.cards.has('NEXT_VISIT', {}, false)
  await open(page, api, '/salon/cards')
  await expect(next(page).getByRole('button', { name: 'Change' })).toBeVisible()
  await expect(next(page)).not.toContainText('We send it when')
})

test('the preview: a page is called a page, and the phone’s Back returns to the salon page', async ({ page, api }) => {
  api.cards.has('NEXT_VISIT', { link })
  await open(page, api, '/salon/cards/next-visit/look')
  await expect(page.locator('main')).toContainText('Page')
  await expect(page.locator('main')).not.toContainText('Video')
  await page.getByRole('button', { name: /When they tap the card/ }).click()
  await expect(page.getByText('See their page')).toBeVisible()
  await page.goBack()
  await expect(page.getByText('From the salon')).toBeVisible()
})

test('a card with the same was taken off while this one was checked: said, with the way out', async ({ page, api }) => {
  await open(page, api)
  await page.getByRole('button', { name: 'My own', exact: true }).click()
  await pick(page)
  await expect(page.locator('[data-card="own"] img').first()).toBeVisible()
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(next(page)).toContainText('Checking your photo')
  api.cards.decide('NEXT_VISIT', { part: 'CARD', reason: 'LINK' })
  await page.reload()
  await expect(next(page)).toContainText("We couldn't use your card")
  await expect(next(page)).toContainText('Our team took off a card with the same link.')
  await expect(next(page).getByTestId('refused-card')).toBeVisible()
  await expect(next(page).getByRole('button', { name: 'Choose another one' })).toBeVisible()
  await expect(next(page).getByRole('button', { name: 'Write to us' })).toBeVisible()
  await expect(next(page).getByRole('button', { name: /mistake/ })).toHaveCount(0)
  await next(page).getByRole('button', { name: "Don't use this card" }).click()
  await expect(next(page).getByText("We couldn't use your card")).toHaveCount(0)
})

/* The second look and the test review of 24 Dec. */

test('taken off for its link: the link is left out and said, so another card goes on', async ({ page, api }) => {
  api.cards.has('NEXT_VISIT', { link })
  api.cards.kept.NEXT_VISIT.takenOff = { at: new Date().toISOString(), reason: 'LINK' } as never
  await open(page, api)
  await expect(page.getByText("The link you had can't be used.")).toBeVisible()
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect.poll(() => api.cards.saved.at(-1)?.link).toBeNull()
})

test('taken off as against our rules: nothing of it is filled in', async ({ page, api }) => {
  api.cards.has('NEXT_VISIT', { design: 3, line: null, words: 'Old words', link })
  api.cards.kept.NEXT_VISIT.takenOff = { at: new Date().toISOString(), reason: 'RULES' } as never
  await open(page, api)
  await expect(page.getByLabel('Your words')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Under your card' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /, 1 of/ })).toHaveAttribute('aria-pressed', 'true')
})

test('stopped at the end: write to us stands once', async ({ page, api }) => {
  await open(page, api)
  await page.getByRole('button', { name: 'Write my own' }).click()
  await words(page).fill('Best in town')
  api.cards.own = 'STOPPED'
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(page.getByText("Some of your pictures or words couldn't be used.").first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Write to us' })).toHaveCount(1)
})

test('at the limit, Write my own is titled so', async ({ page, api }) => {
  api.cards.own = 'DAY_LIMIT'
  await open(page, api)
  await page.getByRole('button', { name: 'Write my own' }).click()
  await expect(page.getByRole('dialog', { name: 'Write my own' })).toBeVisible()
})

test('refused words sent again unchanged: the reason stands above the button', async ({ page, api }) => {
  await open(page, api)
  await page.getByRole('button', { name: 'Write my own' }).click()
  await words(page).fill('Best in town')
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(next(page)).toContainText('Checking your words')
  api.cards.decide('NEXT_VISIT', { part: 'WORDS', reason: 'UNSURE' })
  await page.reload()
  await next(page).getByRole('button', { name: 'Write other words' }).click()
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(page.getByRole('alert')).toContainText("We couldn't use your words:")
  await expect(page.getByRole('button', { name: 'Write other words' })).toBeVisible()
})

test('while a photo is checked the page reads again by itself, and says when it will not go out', async ({ page, api }) => {
  await page.clock.install()
  await open(page, api)
  await page.getByRole('button', { name: 'My own', exact: true }).click()
  await pick(page)
  await page.clock.runFor(3000)
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(next(page)).toContainText('Checking your photo')
  api.cards.kept.NEXT_VISIT.next!.on = false
  await page.clock.runFor(16_000)
  await expect(next(page)).toContainText("It won't go out until you turn it on.")
  api.cards.decide('NEXT_VISIT')
  await page.clock.runFor(16_000)
  await expect(next(page)).not.toContainText('Checking your photo')
})

