import type { Page } from '@playwright/test'
import { expect, expectOrangePlacement, signedIn, test } from './helpers'
import type { MockApi } from './mockApi'

/* "My own card": the owner's cards with their reminders and birthday wishes (part C contract). */

async function open(page: Page, api: MockApi, path = '/salon/cards') {
  await signedIn(page.context(), api)
  await page.goto(path)
}
const owner = (api: MockApi, over: Record<string, unknown> = {}) => api.approvedSalon('OWNER', over)
const next = (page: Page) => page.getByRole('region', { name: 'For their next visit' })
const birthday = (page: Page) => page.getByRole('region', { name: 'On their birthday' })
/** The card drawn on the screen, with its letters in */
const drawn = (page: Page) => expect(page.locator('[data-card]:not([data-ready])')).toHaveCount(0)

test('the Salon tab has My own card under Share your salon; choosing a card turns it on', async ({ page, api }) => {
  owner(api)
  await open(page, api, '/setup')
  const rows = page.locator('main li a')
  await expect(rows.nth(1)).toContainText('My own card')
  await expect(page.getByText('Your own line in messages')).toHaveCount(0)
  await rows.nth(1).click()
  await expect(page.getByText('Send your own card or picture with your reminders and birthday wishes.')).toBeVisible()
  await expect(page.getByText('12 of your 80 customers use Clozest.')).toBeVisible()
  await expect(next(page)).toContainText('Now it goes without a picture.')
  await drawn(page)
  await expectOrangePlacement(page)
  await next(page).getByRole('button', { name: 'Choose this card' }).click()
  await expect(page.getByRole('heading', { name: 'For their next visit' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Barber pole card, 1 of 4' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Your chair is waiting.' })).toHaveAttribute('aria-pressed', 'true')
  await drawn(page)
  await expectOrangePlacement(page)
  await page.getByRole('switch', { name: 'Show my number' }).click()
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(page.getByText("We send it when it's time for their next visit.")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Put it on your WhatsApp Status' })).toBeVisible()
  await expectOrangePlacement(page)
  expect(api.cards.saved.at(-1)).toMatchObject({ design: 1, line: 'CHAIR', words: null, photoFileId: 'f-shop', showPhone: true, link: null, on: true })
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(next(page)).toContainText('Shown to 120+, 10+ opened')
  await expect(next(page)).toContainText('5+ have booked')
})

test('a link is read, shown and saved; a wrong one is said at once', async ({ page, api }) => {
  owner(api)
  await open(page, api, '/salon/cards/next-visit/choose')
  await page.getByRole('button', { name: /Add your video or page link/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Add your video or page link' })
  const box = sheet.getByLabel('Your link or Instagram name')
  await box.fill('https://example.com/video')
  await expect(sheet.getByText('Only social media links work here, like YouTube, Instagram or Facebook.')).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Paste another link' })).toBeVisible()
  await box.fill('@newlook')
  await expect(sheet.getByText('Your Instagram page')).toBeVisible()
  await expect(sheet.getByText("If your Instagram is private, customers can't see this. Make it public.")).toBeVisible()
  await box.fill('https://youtu.be/k3XvR8mNq2s')
  await expect(sheet.getByText('Customers see "Opens YouTube". Tap the row above to check it is the right one.')).toBeVisible()
  await sheet.getByRole('button', { name: 'Use this link' }).click()
  await expect(page.getByRole('heading', { name: 'Under the card' })).toBeVisible()
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(page.getByRole('button', { name: 'See it as a customer' })).toBeVisible()
  expect(api.cards.saved.at(-1)).toMatchObject({ link: 'https://youtu.be/k3XvR8mNq2s' })
})

test('own words: a phone number and a link are refused with the way out; leaving asks first', async ({ page, api }) => {
  owner(api)
  await open(page, api, '/salon/cards/next-visit/choose')
  await page.getByRole('button', { name: 'Write my own' }).click()
  const box = page.getByLabel('Your words')
  await box.fill('Call for bridegroom packages: 90000 12345')
  await expect(page.getByRole('alert')).toContainText('the number you signed up with')
  await page.getByRole('button', { name: 'Show my number instead' }).click()
  await expect(box).toHaveValue('Call for bridegroom packages')
  await expect(page.getByRole('switch', { name: 'Show my number' })).toBeChecked()
  await box.fill('See my work: newlookcuts.example.com')
  await expect(page.getByRole('alert')).toContainText('No links in the words.')
  await page.getByRole('button', { name: 'Take the link out' }).click()
  await expect(box).toHaveValue('See my work')
  await page.getByRole('button', { name: 'Back' }).click()
  const leave = page.getByRole('dialog', { name: 'Leave without saving?' })
  await leave.getByRole('button', { name: 'Stay here' }).click()
  await expect(box).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await leave.getByRole('button', { name: 'Leave' }).click()
  await expect(next(page)).toBeVisible()
  expect(api.cards.saved).toEqual([])
})

test('the line written before is filled in; with no salon photo only drawn cards come', async ({ page, api }) => {
  owner(api)
  api.messageLines = { comeBack: 'Beard trim free with every haircut this month.', birthday: null }
  api.cards.photos = []
  await open(page, api, '/salon/cards/next-visit/choose')
  await expect(page.getByLabel('Your words')).toHaveValue('Beard trim free with every haircut this month.')
  await expect(page.getByText('These are the words you wrote before.')).toBeVisible()
  await expect(page.getByText('With a photo of your salon there are more cards.')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Pick a card' }).getByRole('button')).toHaveCount(3)
})

test("a card's own page: the counts, stop, and on again", async ({ page, api }) => {
  owner(api)
  api.cards.has('NEXT_VISIT', { link: { site: 'YOUTUBE', page: 'VIDEO', url: 'https://youtu.be/k3XvR8mNq2s' } })
  api.cards.has('BIRTHDAY')
  api.cards.counts.BIRTHDAY = { shownTo: { count: null, fewerThan5: true }, opened: { count: null, fewerThan5: true }, openedLink: null, tappedCall: null, booked: null }
  await open(page, api)
  await expect(birthday(page)).toContainText('Shown to fewer than 5')
  await expect(next(page)).toContainText("Make sure your page is public, or customers can't see it.")
  await next(page).getByRole('link').click()
  await expect(page.getByText('On since 18 Nov')).toBeVisible()
  await expect(page.getByText('Opened your video or page')).toBeVisible()
  await expect(page.getByText('120+')).toBeVisible()
  await drawn(page)
  await expectOrangePlacement(page)
  await page.getByRole('button', { name: 'Stop' }).click()
  await page.getByRole('dialog', { name: 'Stop this card?' }).getByRole('button', { name: 'Stop the card' }).click()
  await expect(next(page)).toContainText('Your reminder goes with words only.')
  await next(page).getByRole('button', { name: 'Turn it on again' }).click()
  await expect(next(page)).toContainText('See more, or stop')
  await next(page).getByRole('button', { name: 'Take the link off' }).click()
  await expect(next(page).getByRole('button', { name: 'Take the link off' })).toHaveCount(0)
  expect(api.cards.saved.at(-1)).toMatchObject({ design: 1, link: null, on: true })
})

test('see it as a customer: the salon page, then the card; nothing is counted and nothing can be tapped', async ({ page, api }) => {
  owner(api)
  api.cards.has('NEXT_VISIT', { showPhone: true, link: { site: 'YOUTUBE', page: 'VIDEO', url: 'https://youtu.be/k3XvR8mNq2s' } })
  await open(page, api, '/salon/cards/next-visit/look')
  await expect(page.getByText('This is what your customer sees')).toBeVisible()
  await expect(page.getByText('From the salon')).toBeVisible()
  await page.getByRole('button', { name: /When they tap the card/ }).click()
  await expect(page.getByText('Watch the video')).toBeVisible()
  await expect(page.locator('main').getByText('Opens YouTube')).toBeVisible()
  await expect(page.locator('main').getByText('Call the salon')).toBeVisible()
  await expect(page.locator('[inert]')).toHaveCount(1)
  expect(api.calls.filter((c) => c.path.includes('/me/cards'))).toEqual([])
})

test('the states: not live, off the app, reminders off, Start, taken off, failed to load', async ({ page, api }) => {
  owner(api, { status: 'PENDING_VISIT' })
  api.cards.has('NEXT_VISIT')
  await open(page, api)
  await expect(page.getByText("Your salon isn't live yet.")).toBeVisible()
  await expect(next(page)).toContainText('Starts when your salon is live.')
  await expect(birthday(page)).toContainText('No card yet.')

  owner(api, { status: 'SUSPENDED' })
  await page.reload()
  await expect(page.getByText('Your salon is off the app for now.').first()).toBeVisible()
  await expect(next(page)).toContainText('Saved, not going out')

  owner(api)
  api.cards.remindersOff = true
  await page.reload()
  await expect(next(page)).toContainText('your come-back reminders are off')
  await expect(next(page).getByRole('button', { name: 'Turn on reminders' })).toBeVisible()

  api.cards.remindersOff = false
  api.cards.kept.NEXT_VISIT.takenOff = { at: '2026-12-01T00:00:00Z', reason: 'LINK' }
  await page.reload()
  await expect(next(page)).toContainText("the link isn't right to show")
  await expect(next(page).getByRole('button', { name: 'Choose another one' })).toBeVisible()

  api.cards.kept.NEXT_VISIT.takenOff = null
  api.onPlan('START')
  await page.reload()
  await expect(page.getByText("You're on Clozest Start", { exact: false })).toBeVisible()
  await expect(next(page)).toContainText('Saved, not going out')
  await expect(page.getByRole('button', { name: 'Change plan' })).toBeVisible()

  api.cards.down = 10
  await page.reload()
  await expect(page.getByRole('heading', { name: "We couldn't load your cards." })).toBeVisible({ timeout: 15_000 })
})

test('offline while choosing: the button waits for internet', async ({ page, api, context }) => {
  owner(api)
  await open(page, api, '/salon/cards/next-visit/choose')
  await expect(page.getByRole('button', { name: 'Use this' })).toBeEnabled()
  await context.setOffline(true)
  await expect(page.getByText("You're offline. This button works again when you're online.")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Use this' })).toBeDisabled()
  await context.setOffline(false)
  await expect(page.getByRole('button', { name: 'Use this' })).toBeEnabled()
})

test('an older backend: no row, the old line stays, and the address goes home', async ({ page, api }) => {
  owner(api)
  api.cards.missing = true
  await open(page, api, '/setup')
  await expect(page.getByText('Your own line in messages')).toBeVisible()
  await expect(page.getByText('My own card')).toHaveCount(0)
  await page.goto('/salon/cards')
  await expect(page).not.toHaveURL(/salon\/cards/)
})

test('WhatsApp Status: the picture goes to the share sheet with the salon link in the text', async ({ page, api }) => {
  owner(api)
  api.cards.has('NEXT_VISIT')
  await page.addInitScript(() => {
    const sent: unknown[] = []
    Object.assign(window, { sent })
    navigator.canShare = () => true
    navigator.share = async (data?: ShareData) => void sent.push({ type: data?.files?.[0]?.type, size: data?.files?.[0]?.size, text: data?.text })
  })
  await open(page, api, '/salon/cards/next-visit/done')
  await page.getByRole('button', { name: 'Put it on your WhatsApp Status' }).click()
  await expect(page.getByRole('button', { name: 'Open WhatsApp again' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Done' })).toBeVisible()
  const sent = await page.evaluate(() => (window as unknown as { sent: { type: string; size: number; text: string }[] }).sent)
  expect(sent).toHaveLength(1)
  expect(sent[0].type).toBe('image/png')
  expect(sent[0].size).toBeGreaterThan(10_000)
  expect(sent[0].text).toMatch(/on Clozest\. See our services, prices and free times: https:\/\/clozest\.in\/s\/k7m2p9x$/)
})
